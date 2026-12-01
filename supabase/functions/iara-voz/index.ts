// IARA · voz natural (01/12, pedido do Leo: "a voz está robotizada, use o melhor modelo do mercado").
// POST /functions/v1/iara-voz { texto } -> audio/mpeg (ElevenLabs, padrão Eleven v4 Turbo em português).
// Só usuário logado (core.members). Sem chave, acima do teto ou com erro do provedor: 200 JSON { fallback: motivo } e o app
// fala com a voz do aparelho. Nunca expõe a chave: ela fica nos secrets do Supabase.
// Secrets: IARA_ELEVENLABS_KEY_VOZ (reserva ELEVENLABS_API_KEY); opcionais IARA_ELEVENLABS_VOZ_ID (voz escolhida na biblioteca),
// IARA_ELEVENLABS_MODELO (padrão eleven_v4_turbo) e IARA_AI_BUDGET_USD_VOZ (teto mensal só da voz, padrão 15).
// Custo: core.ai_usage feature `voz`, provider `elevenlabs`, input_tokens = caracteres.
import { authenticate, CORS, json, sql } from './_shared/common.ts';
import { corpoTts, custoUsd, modelos, TETO_VOZ_PADRAO, textoParaFala } from './voz-lib.ts';

// Voz padrão da biblioteca da ElevenLabs (multilíngue). Para sotaque brasileiro nativo, o Leo escolhe uma voz e grava o id.
const VOZ_PADRAO = 'EXAVITQu4vr4xnSDxMaL';
const fallback = (motivo: string) => json(200, { fallback: motivo });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  const caller = await authenticate(req);
  if (caller instanceof Response) return caller;
  if (caller.kind !== 'user') return json(403, { error: 'Só usuário logado.' });
  const body = await req.json().catch(() => ({}));
  const texto = textoParaFala(body.texto);
  if (!texto) return json(400, { error: 'Nada para falar.' });

  const chave = Deno.env.get('IARA_ELEVENLABS_KEY_VOZ') || Deno.env.get('ELEVENLABS_API_KEY');
  if (!chave) return fallback('sem_chave');
  const teto = Number(Deno.env.get('IARA_AI_BUDGET_USD_VOZ') ?? TETO_VOZ_PADRAO);
  const [g] = await sql`select coalesce(sum(cost_usd), 0)::float usd from core.ai_usage where feature = 'voz'
    and at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'`;
  if (teto > 0 && g.usd >= teto) return fallback('teto');

  const voz = Deno.env.get('IARA_ELEVENLABS_VOZ_ID') || VOZ_PADRAO;
  for (const modelo of modelos(Deno.env.get('IARA_ELEVENLABS_MODELO'))) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voz)}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': chave, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify(corpoTts(texto, modelo)),
    }).catch((e) => { console.error('iara-voz rede', e); return null; });
    if (!r) return fallback('erro');
    if (!r.ok) {
      const erro = (await r.text()).slice(0, 300);
      console.error('iara-voz', modelo, r.status, erro);
      if (r.status === 401 || r.status === 429) return fallback(r.status === 401 ? 'chave_invalida' : 'limite');
      continue; // modelo recusado (ex.: v4 só no Text to Dialogue): tenta o próximo
    }
    const audio = await r.arrayBuffer();
    await sql`insert into core.ai_usage (user_id, agent, feature, papel, provider, model, input_tokens, cost_usd)
      values (${caller.userId as string}, 'iara', 'voz', 'worker', 'elevenlabs', ${modelo}, ${texto.length}, ${custoUsd(modelo, texto.length)})`
      .catch((e) => console.error('iara-voz log', e));
    return new Response(audio, { headers: { ...CORS, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Iara-Modelo': modelo } });
  }
  return fallback('erro');
});
