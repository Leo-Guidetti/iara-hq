// @ts-nocheck -- mesmo padrão das funções do HQ (fonte sem tipos).
// SabIA · podcast do dia (pedido do Leo, 01/12/2026): 30 a 40 min nos dias úteis, para ouvir no trajeto.
//   POST {action:'gerar', force?}   cron (x-iara-cron) ou usuário. Chamada pela sabia-trilha logo depois da trilha e pelo
//                                   cron sabia-podcast 10:15 UTC (rede de segurança). Idempotente: episódio pronto é pulado;
//                                   roteiro sem áudio só grava o áudio. force refaz o roteiro (o app usa para regerar).
//   POST {action:'voz', voz}        usuário: regrava o áudio do episódio de hoje com a outra voz (para comparar no piloto).
//   GET  ?t=<podcast_token>         feed RSS privado para o app Podcasts (Follow a Show by URL). Autenticado pelo token.
//   GET  ?t=<token>&ep=<id>         redireciona para a URL assinada do MP3 (o feed nunca expõe URL longa do Storage).
// Sem chave de voz (IARA_GOOGLE_KEY_PODCAST / GOOGLE_TTS_API_KEY) o episódio fica só com o roteiro em texto.
import { createClient } from 'npm:@supabase/supabase-js@2.46.1';
import { agoraSP, authenticate, CORS, DIAS, fecharRun, iniciarRun, json, perfis, sql } from './_shared/common.ts';
import { escreverRoteiro } from './roteiro.ts';
import { chaveTts, gravar } from './tts.ts';
import { duracaoMp3, juntar } from './mp3.ts';

const BUCKET = 'sabia-podcast';
const storage = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } }).storage;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method === 'GET' || req.method === 'HEAD') return feed(new URL(req.url));
  const caller = await authenticate(req);
  if (caller instanceof Response) return caller;
  const body = await req.json().catch(() => ({}));
  const lista = await perfis(caller);
  if (body.action === 'voz') {
    if (caller.kind !== 'user' || !['chirp', 'gemini'].includes(body.voz)) return json(400, { error: 'voz inválida' });
    const [ep] = await sql`select * from sabia.episodios where user_id = ${caller.userId} order by data desc limit 1`;
    if (!ep || !ep.roteiro?.length) return json(404, { error: 'Ainda não há episódio para regravar.' });
    if (!chaveTts()) return json(409, { error: 'A chave de voz ainda não foi cadastrada.' });
    // @ts-ignore EdgeRuntime existe no runtime do Supabase
    EdgeRuntime.waitUntil(audio(ep, body.voz));
    return json(202, { ok: true });
  }
  // @ts-ignore
  EdgeRuntime.waitUntil(Promise.all(lista.map((p) => gerar(p.user_id, p.config ?? {}, body.force === true).catch((e) => console.error('[podcast]', e)))));
  return json(202, { ok: true, perfis: lista.length });
});

async function gerar(userId, config, force) {
  const { data, dow } = agoraSP();
  const cfg = config.podcast ?? {};
  const dias = Array.isArray(cfg.dias) ? cfg.dias.map(Number) : [1, 2, 3, 4, 5];
  if (!force && !dias.includes(dow)) return;
  const [trilha] = await sql`select id from sabia.trilhas where user_id = ${userId} and data = ${data} and tipo in ('diaria', 'deep_dive')
    order by id desc limit 1`;
  if (!trilha) return; // a trilha chama o podcast quando sair
  let [ep] = await sql`select * from sabia.episodios where user_id = ${userId} and data = ${data}`;
  const travado = ep?.status === 'audio' && Date.now() - new Date(ep.updated_at).getTime() < 10 * 60_000;
  if (ep && !force && (ep.status === 'pronto' || travado)) return;
  if (!ep || force || !ep.roteiro?.length || ep.trilha_id !== trilha.id) ep = await roteiro(userId, config, data, dow, trilha.id);
  if (ep && chaveTts()) await audio(ep, cfg.voz === 'gemini' ? 'gemini' : 'chirp');
}

async function roteiro(userId, config, data, dow, trilhaId) {
  const run = await iniciarRun('sabia', userId, 'podcast_roteiro', { data, trilha_id: trilhaId });
  try {
    const itens = await sql`select id, tema, titulo, fonte, resumo, fatos, takeaway, corpo from sabia.itens
      where trilha_id = ${trilhaId} and formato <> 'livro' order by ordem`;
    if (!itens.length) throw new Error('trilha sem itens');
    const duvidas = await sql`select id, texto, contexto from sabia.duvidas where user_id = ${userId} and status = 'aberta'
      order by created_at limit 5`;
    const minutos = Math.min(45, Math.max(15, Number(config.podcast?.minutos ?? 35)));
    const r = await escreverRoteiro(run, { data, diaSemana: DIAS[dow], perfil: String(config.contexto ?? ''), itens, duvidas, minutos });
    const chars = r.capitulos.reduce((s, c) => s + c.falas.reduce((x, f) => x + f.texto.length, 0), 0);
    const [ep] = await sql`insert into sabia.episodios (user_id, data, trilha_id, status, titulo, roteiro, capitulos, caracteres, run_id, erro,
        voz, audio_path, bytes, duracao_s, updated_at)
      values (${userId}, ${data}, ${trilhaId}, 'roteiro', ${r.titulo}, ${sql.json(r.capitulos)},
        ${sql.json(r.capitulos.map((c) => ({ titulo: c.titulo, tipo: c.tipo, inicio_s: null })))}, ${chars}, ${run.id}, null, null, null, null, null, now())
      on conflict (user_id, data) do update set trilha_id = excluded.trilha_id, status = 'roteiro', titulo = excluded.titulo,
        roteiro = excluded.roteiro, capitulos = excluded.capitulos, caracteres = excluded.caracteres, run_id = excluded.run_id,
        erro = null, voz = null, audio_path = null, bytes = null, duracao_s = null, updated_at = now()
      returning *`;
    // Dúvidas respondidas: a explicação escrita fica na dúvida; as que o modelo não respondeu seguem abertas.
    for (const [id, resposta] of r.respostas) {
      await sql`update sabia.duvidas set status = 'respondida', resposta = ${resposta}, respondida_episodio = ${ep.id}, respondida_at = now()
        where id = ${id} and user_id = ${userId} and status = 'aberta'`;
    }
    await fecharRun(run, 'ok', { output: { episodio: ep.id, capitulos: r.capitulos.length, caracteres: chars, palavras: Math.round(chars / 5.8),
      duvidas: r.respostas.size, falhas: r.falhas } });
    return ep;
  } catch (e) {
    await fecharRun(run, 'erro', { erro: String(e), descartado: true });
    await sql`insert into sabia.episodios (user_id, data, trilha_id, status, erro) values (${userId}, ${data}, ${trilhaId}, 'erro', ${String(e).slice(0, 500)})
      on conflict (user_id, data) do update set status = 'erro', erro = excluded.erro, updated_at = now()`;
    return null;
  }
}

async function audio(ep, voz) {
  const run = await iniciarRun('sabia', ep.user_id, 'podcast_audio', { episodio: ep.id, voz });
  await sql`update sabia.episodios set status = 'audio', erro = null, updated_at = now() where id = ${ep.id}`;
  try {
    const caps = ep.roteiro;
    const { partes, chars } = await gravar(run, caps, voz);
    let t = 0;
    const capitulos = caps.map((c, i) => {
      const inicio = Math.round(t);
      t += partes[i].reduce((s, p) => s + duracaoMp3(p), 0);
      return { titulo: c.titulo, tipo: c.tipo, inicio_s: inicio };
    });
    const mp3 = juntar(partes.flat());
    const path = `${ep.user_id}/${ep.data instanceof Date ? ep.data.toISOString().slice(0, 10) : String(ep.data).slice(0, 10)}-${voz}.mp3`;
    const { error } = await storage.from(BUCKET).upload(path, mp3, { contentType: 'audio/mpeg', upsert: true });
    if (error) throw new Error(`upload: ${error.message}`);
    await sql`update sabia.episodios set status = 'pronto', voz = ${voz}, audio_path = ${path}, bytes = ${mp3.length},
        duracao_s = ${Math.round(t)}, capitulos = ${sql.json(capitulos)}, caracteres = ${chars},
        custo_usd = custo_usd + ${Math.round(run.custo * 10000) / 10000}, updated_at = now()
      where id = ${ep.id}`;
    await fecharRun(run, 'ok', { output: { episodio: ep.id, voz, minutos: Math.round(t / 60), bytes: mp3.length } });
  } catch (e) {
    await fecharRun(run, 'erro', { erro: String(e), descartado: true });
    // Volta para 'roteiro': o texto continua disponível e o cron das 10:15 UTC tenta o áudio de novo.
    await sql`update sabia.episodios set status = 'roteiro', erro = ${String(e).slice(0, 500)}, updated_at = now() where id = ${ep.id}`;
  }
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hms = (s) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)].map((n) => String(n).padStart(2, '0')).join(':');

async function feed(url: URL): Promise<Response> {
  const token = url.searchParams.get('t') ?? '';
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response('não encontrado', { status: 404 });
  const [p] = await sql`select user_id, nome from core.perfil where config ->> 'podcast_token' = ${token}`;
  if (!p) return new Response('não encontrado', { status: 404 });
  const ep = url.searchParams.get('ep');
  if (ep) {
    const [e] = await sql`select audio_path from sabia.episodios where id = ${Number(ep) || 0} and user_id = ${p.user_id} and status = 'pronto'`;
    if (!e?.audio_path) return new Response('não encontrado', { status: 404 });
    const { data, error } = await storage.from(BUCKET).createSignedUrl(e.audio_path, 6 * 3600);
    if (error || !data?.signedUrl) return new Response('indisponível', { status: 503 });
    return new Response(null, { status: 302, headers: { Location: data.signedUrl, 'Cache-Control': 'no-store' } });
  }
  const eps = await sql`select e.id, e.data::text, e.titulo, e.bytes, e.duracao_s, e.capitulos, e.updated_at,
      (select json_agg(json_build_object('titulo', i.titulo, 'fonte', i.fonte, 'url', i.url) order by i.ordem) from sabia.itens i where i.trilha_id = e.trilha_id) itens
    from sabia.episodios e where e.user_id = ${p.user_id} and e.status = 'pronto' order by e.data desc limit 20`;
  const base = `${Deno.env.get('SUPABASE_URL')}/functions/v1/sabia-podcast?t=${token}`;
  const itens = eps.map((e) => {
    const desc = [
      ...(e.capitulos ?? []).map((c) => `${hms(c.inicio_s ?? 0)} ${c.titulo}`),
      '',
      'Fontes:',
      ...(e.itens ?? []).map((i) => `${i.titulo} (${i.fonte ?? ''}) ${i.url ?? ''}`),
    ].join('\n');
    const [a, m, d] = e.data.split('-');
    return `<item><title>${esc(`${d}/${m} · ${e.titulo ?? 'Podcast do dia'}`)}</title><guid isPermaLink="false">sabia-${e.id}-${new Date(e.updated_at).getTime()}</guid>
<pubDate>${new Date(`${a}-${m}-${d}T06:30:00-03:00`).toUTCString()}</pubDate><description>${esc(desc)}</description>
<enclosure url="${esc(`${base}&ep=${e.id}`)}" length="${e.bytes ?? 0}" type="audio/mpeg"/><itunes:duration>${e.duracao_s ?? 0}</itunes:duration></item>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
<title>SabIA · Podcast do dia</title><link>https://iara-agents-hq.vercel.app/aprender</link><language>pt-br</language>
<description>Notícias do dia em conversa, feitas pela SabIA para ${esc(p.nome ?? 'o Leo')}. Feed privado.</description>
<itunes:author>SabIA</itunes:author><itunes:block>Yes</itunes:block><itunes:explicit>false</itunes:explicit>
${itens}
</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store' } });
}
