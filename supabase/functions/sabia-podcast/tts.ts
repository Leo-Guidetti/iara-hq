// @ts-nocheck -- mesmo padrão das funções do HQ (fonte sem tipos).
// Voz do podcast pela API Cloud Text-to-Speech do Google (uma chave do Google Cloud serve aos dois provedores).
//   chirp : Chirp 3 HD, uma voz por fala (A = SabIA, B = Téo). Grátis até 1 milhão de caracteres por mês; depois US$ 30/milhão.
//   gemini: Gemini 2.5 Flash TTS com duas vozes na mesma chamada (diálogo com entonação de conversa).
//           US$ 0,50/milhão de tokens de texto + US$ 10/milhão de tokens de áudio (25 por segundo) ≈ US$ 0,015/min.
// Chave: IARA_GOOGLE_KEY_PODCAST, com GOOGLE_TTS_API_KEY de reserva (mesma reserva da voz da IARA).
// Limites da API: Chirp 5.000 bytes por pedido; Gemini 4.000 bytes de texto e ~655 s de áudio por pedido.
import { sql } from './_shared/common.ts';
import { checkBudget } from './_shared/ai.ts';
import { duracaoMp3 } from './mp3.ts';

export type Fala = { voz: 'A' | 'B'; texto: string };
const URL_TTS = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const bytes = (s: string) => new TextEncoder().encode(s).length;

export const VOZES = {
  chirp: { A: Deno.env.get('IARA_PODCAST_VOZ_A') ?? 'pt-BR-Chirp3-HD-Kore', B: Deno.env.get('IARA_PODCAST_VOZ_B') ?? 'pt-BR-Chirp3-HD-Charon' },
  gemini: { modelo: Deno.env.get('IARA_PODCAST_GEMINI_MODELO') ?? 'gemini-2.5-flash-tts', A: 'Kore', B: 'Charon' },
};
const APELIDO = { A: 'SabIA', B: 'Teo' };
const ESTILO = 'Podcast de notícias em português do Brasil, conversa natural entre dois amigos que entendem do assunto. SabIA conduz com energia calma; Teo comenta com curiosidade. Ritmo de rádio, sem pressa, sem soar lido.';

export const chaveTts = () => Deno.env.get('IARA_GOOGLE_KEY_PODCAST') || Deno.env.get('GOOGLE_TTS_API_KEY') || '';

/** Quebra um texto longo em pedaços de até `max` bytes, nas fronteiras de frase. */
export function dividir(texto: string, max: number): string[] {
  if (bytes(texto) <= max) return [texto];
  const frases = texto.match(/[^.!?…]+[.!?…]+["”']?\s*|[^.!?…]+$/g) ?? [texto];
  const out: string[] = [];
  let atual = '';
  for (const f of frases) {
    if (atual && bytes(atual + f) > max) { out.push(atual.trim()); atual = ''; }
    if (bytes(f) > max) { // frase gigante: corta por palavras
      for (const w of f.split(/\s+/)) {
        if (atual && bytes(atual + ' ' + w) > max) { out.push(atual.trim()); atual = ''; }
        atual += (atual ? ' ' : '') + w;
      }
    } else atual += f;
  }
  if (atual.trim()) out.push(atual.trim());
  return out;
}

/** Pedidos de um capítulo. Chirp: um por fala (falas seguidas da mesma voz se juntam). Gemini: turnos agrupados até ~3.600 bytes. */
export function pedidos(falas: Fala[], voz: 'chirp' | 'gemini'): Array<{ voz?: 'A' | 'B'; texto?: string; turnos?: Fala[] }> {
  const limpas = falas.map((f) => ({ voz: f.voz === 'B' ? 'B' : 'A', texto: String(f.texto ?? '').replace(/\s+/g, ' ').trim() })).filter((f) => f.texto);
  if (voz === 'chirp') {
    const unidas: Fala[] = [];
    for (const f of limpas) {
      const u = unidas.at(-1);
      if (u && u.voz === f.voz && bytes(u.texto + ' ' + f.texto) <= 4500) u.texto += ' ' + f.texto;
      else unidas.push({ ...f });
    }
    return unidas.flatMap((f) => dividir(f.texto, 4500).map((t) => ({ voz: f.voz, texto: t })));
  }
  const grupos: Fala[][] = [];
  let g: Fala[] = [], tam = 0;
  for (const f of limpas) {
    for (const t of dividir(f.texto, 3000)) {
      const b = bytes(t) + 8;
      if (g.length && tam + b > 3600) { grupos.push(g); g = []; tam = 0; }
      g.push({ voz: f.voz, texto: t }); tam += b;
    }
  }
  if (g.length) grupos.push(g);
  return grupos.map((turnos) => ({ turnos }));
}

async function sintetizar(p, voz: 'chirp' | 'gemini', key: string): Promise<Uint8Array> {
  const body = voz === 'chirp'
    ? { input: { text: p.texto }, voice: { languageCode: 'pt-BR', name: VOZES.chirp[p.voz] }, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000 } }
    : {
        input: { prompt: ESTILO, multiSpeakerMarkup: { turns: p.turnos.map((t) => ({ speaker: APELIDO[t.voz], text: t.texto })) } },
        voice: { languageCode: 'pt-BR', modelName: VOZES.gemini.modelo, multiSpeakerVoiceConfig: { speakerVoiceConfigs: [
          { speakerAlias: APELIDO.A, speakerId: VOZES.gemini.A }, { speakerAlias: APELIDO.B, speakerId: VOZES.gemini.B }] } },
        audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000 },
      };
  let ultimo;
  for (let t = 0; t < 3; t++) {
    const r = await fetch(`${URL_TTS}?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000),
    });
    if (r.ok) {
      const j = await r.json();
      return Uint8Array.from(atob(j.audioContent), (c) => c.charCodeAt(0));
    }
    ultimo = new Error(`Google TTS ${r.status}: ${(await r.text()).slice(0, 300)}`);
    if (![429, 500, 502, 503, 504].includes(r.status)) break;
    await new Promise((res) => setTimeout(res, 2000 * (t + 1)));
  }
  throw ultimo;
}

/** Executa `fn` em cada item com no máximo `n` ao mesmo tempo, mantendo a ordem. */
async function emLotes<T, R>(itens: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(itens.length);
  let prox = 0;
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, async () => {
    while (prox < itens.length) { const i = prox++; out[i] = await fn(itens[i]); }
  }));
  return out;
}

/** Grava o áudio dos capítulos. Devolve os trechos por capítulo (para medir) e o custo, já registrado em core.ai_usage. */
export async function gravar(run, capitulos: Array<{ falas: Fala[] }>, voz: 'chirp' | 'gemini') {
  const key = chaveTts();
  if (!key) throw new Error('sem chave de voz');
  await checkBudget('podcast-voz');
  const porCap = capitulos.map((c) => pedidos(c.falas ?? [], voz));
  const planos = porCap.flatMap((ps, ci) => ps.map((p) => ({ ci, p })));
  const audios = await emLotes(planos, voz === 'chirp' ? 8 : 4, ({ p }) => sintetizar(p, voz, key));
  const partes: Uint8Array[][] = capitulos.map(() => []);
  planos.forEach((x, i) => partes[x.ci].push(audios[i]));

  const chars = planos.reduce((s, { p }) => s + (p.texto ?? p.turnos.map((t) => t.texto).join(' ')).length, 0);
  const segundos = audios.reduce((s, a) => s + duracaoMp3(a), 0);
  let custo = 0, modelo = 'chirp3-hd', entrada = chars, saida = 0;
  if (voz === 'chirp') {
    const [m] = await sql`select coalesce(sum(input_tokens), 0)::float c from core.ai_usage
      where model = 'chirp3-hd' and at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'`;
    const antes = Number(m?.c ?? 0), gratis = 1_000_000;
    custo = ((Math.max(0, antes + chars - gratis) - Math.max(0, antes - gratis)) * 30) / 1e6;
  } else {
    modelo = VOZES.gemini.modelo;
    entrada = Math.ceil(chars / 4) + planos.length * Math.ceil(ESTILO.length / 4);
    saida = Math.round(segundos * 25);
    custo = (entrada * 0.5 + saida * 10) / 1e6;
  }
  run.custo += custo; run.chamadas += planos.length;
  run.uso.voz = { chamadas: planos.length, caracteres: chars, segundos: Math.round(segundos), custo_usd: Math.round(custo * 10000) / 10000 };
  // Chirp: input_tokens guarda caracteres (é a unidade de cobrança e da cota grátis). Gemini: tokens de texto e de áudio.
  await sql`insert into core.ai_usage (user_id, agent, feature, papel, run_id, provider, model, input_tokens, output_tokens,
      cache_read_tokens, cache_write_tokens, web_searches, cost_usd)
    values (${run.userId}, 'sabia', 'podcast-voz', 'worker', ${run.id}, 'google', ${modelo}, ${entrada}, ${saida}, 0, 0, 0, ${custo})`;
  return { partes, chars, custo };
}
