// IARA · voz natural (01/12). Lógica pura, testável com `deno test` (sem rede, sem banco).

/** US$ por milhão de caracteres (preço de API da ElevenLabs, nov/2026). Modelo fora da lista: o mais caro, por segurança. */
export const PRECO_MILHAO: Record<string, number> = {
  eleven_v4_turbo: 40,
  eleven_v4: 80,
  eleven_flash_v2_5: 50,
  eleven_multilingual_v2: 100,
};
export const custoUsd = (modelo: string, caracteres: number) => (caracteres * (PRECO_MILHAO[modelo] ?? 100)) / 1e6;

/** Teto mensal só da voz (IARA_AI_BUDGET_USD_VOZ, padrão 15). Fica fora do teto geral de IA, que segue em US$ 10. */
export const TETO_VOZ_PADRAO = 15;
export const MAX_CARACTERES = 3000;

/** Texto pronto para falar: sem markdown, links e emojis, espaços normalizados, cortado em frase inteira. */
export function textoParaFala(bruto: unknown, max = MAX_CARACTERES): string {
  let t = String(bruto ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^[ \t]*(?:[-•*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_`#>~|]+/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[ \t]*\n{2,}\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length > max) {
    const corte = t.slice(0, max);
    const fim = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('? '), corte.lastIndexOf('! '));
    t = fim > max * 0.3 ? corte.slice(0, fim + 1) : corte;
  }
  return t;
}

/** Ordem de tentativa: o modelo escolhido e, se a API recusar, o Flash v2.5 (mesma voz, também fala português). */
export function modelos(escolhido: string | undefined): string[] {
  const m = (escolhido || 'eleven_v4_turbo').trim();
  return m === 'eleven_flash_v2_5' ? [m] : [m, 'eleven_flash_v2_5'];
}

/** Corpo da chamada. O v4 aceita language_code (ISO 639-1); o Flash ignora com segurança se não aceitar. */
export function corpoTts(texto: string, modelo: string): Record<string, unknown> {
  return {
    text: texto,
    model_id: modelo,
    language_code: 'pt',
    apply_text_normalization: 'on',
    voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 1.05 },
  };
}
