// @ts-nocheck -- mesmo padrão das outras peças da sabia-trilha (fonte sem tipos).
// Resumo pocket (pedido do Leo, 01/12): ele quer entender a notícia sem abrir o link.
// Para cada item escolhido, baixa a página e extrai o texto (sem IA). Um Haiku por item, em paralelo
// (são independentes), devolve:
//   - resumo: 3 a 4 tópicos curtos para a tela (o que aconteceu, por que importa)
//   - termos: até 3 termos técnicos explicados em 1 frase
//   - fatos: ficha de 150 a 250 palavras com os fatos do texto (base para responder o "Não entendi")
// Página bloqueada, paywall ou texto curto: resume a chamada do feed e marca resumo_fonte = 'chamada'.
// Custo: ~US$ 0,0007 por item (Haiku 5.5, effort low), ~US$ 0,005 por trilha.
import { anthropicJson, MODELS } from './_shared/ai.ts';

const MAX_TEXTO = 12_000;

const ent = (s: string) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&#0?39;|&#8217;|&#8216;|&rsquo;|&lsquo;/g, "'").replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, '-')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([a-zA-Z])(acute|grave|circ|tilde|cedil);/g, (m, l, k) => (l + { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', cedil: '\u0327' }[k]).normalize('NFC'))
  .replace(/&[a-z]+;/gi, ' ');

/** Texto corrido de uma página HTML: parágrafos do <article> (ou do <body>) com mais de 60 caracteres. */
export function extrairTexto(html: string): string {
  let h = html.replace(/<(script|style|noscript|svg|nav|footer|header|aside|form|figure)[\s\S]*?<\/\1>/gi, ' ');
  const art = h.match(/<article[\s\S]*?<\/article>/gi);
  if (art?.length) h = art.sort((a, b) => b.length - a.length)[0];
  const pars = [...h.matchAll(/<(p|li|h2|h3|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => ent(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 60);
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const p of pars) {
    if (vistos.has(p)) continue;
    vistos.add(p);
    out.push(p);
    if (out.join('\n').length > MAX_TEXTO) break;
  }
  return out.join('\n').slice(0, MAX_TEXTO);
}

async function baixar(url: string): Promise<string> {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SabIA/1.0; resumo pessoal)', 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok || !/html/i.test(r.headers.get('content-type') ?? 'html')) return '';
    return extrairTexto((await r.text()).slice(0, 1_500_000));
  } catch {
    return '';
  }
}

const RESUMO_SCHEMA = {
  type: 'object',
  properties: {
    resumo: { type: 'array', items: { type: 'string' } },
    termos: { type: 'array', items: { type: 'object', properties: { termo: { type: 'string' }, explicacao: { type: 'string' } }, required: ['termo', 'explicacao'], additionalProperties: false } },
    fatos: { type: 'string' },
  },
  required: ['resumo', 'termos', 'fatos'],
  additionalProperties: false,
};

const RESUMO_SYSTEM = `Você resume notícias para o Leo, que quer entender o assunto sem abrir o link. Português do Brasil, frases curtas e diretas, sem jargão sem explicação, sem opinião.
Use só o que está no texto fornecido. Não invente números, nomes, datas nem citações. Se o texto for só uma chamada, resuma o que ela diz e não complete com suposições.`;

/** Preenche resumo, fatos e resumo_fonte em cada item (muta os itens). Nunca derruba a trilha. */
export async function resumir(run, itens, chamadas: Map<string, string>) {
  await Promise.all(itens.map(async (it) => {
    if (!it.url) return;
    try {
      const texto = await baixar(it.url);
      const temTexto = texto.length >= 800;
      const base = temTexto ? texto : [it.titulo, chamadas.get(it.url) ?? '', it.takeaway ?? ''].filter(Boolean).join('\n');
      const prompt = `Título: ${it.titulo}
Fonte: ${it.fonte ?? '?'}
${temTexto ? 'Texto da matéria' : 'Só temos a chamada (a página não abriu)'}:
"""
${base}
"""

Devolva:
- "resumo": 3 a 4 tópicos de até 25 palavras cada. O 1º diz o que aconteceu; os outros, os números e detalhes que importam e por que isso importa.${temTexto ? '' : ' Com só a chamada, 1 a 2 tópicos.'}
- "termos": até 3 termos técnicos que aparecem e que um leitor esperto, mas não especialista, pode não conhecer, cada um explicado em 1 frase. Lista vazia se não houver.
- "fatos": ficha de ${temTexto ? '150 a 250' : '40 a 80'} palavras com os fatos, números, nomes e argumentos do texto, para responder dúvidas depois.`;
      const s = await anthropicJson({
        model: MODELS.fast,
        max_tokens: 1500,
        system: RESUMO_SYSTEM,
        messages: [{ role: 'user', content: prompt }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: RESUMO_SCHEMA } },
      }, { run, feature: 'trilha-resumo', papel: 'worker' });
      const topicos = (s.resumo ?? []).map((t) => String(t).trim()).filter(Boolean).slice(0, 4);
      if (!topicos.length) return;
      const termos = (s.termos ?? []).filter((t) => t?.termo && t?.explicacao).slice(0, 3);
      it.resumo = [
        ...topicos.map((t) => `- ${t}`),
        ...(termos.length ? ['', ...termos.map((t) => `*${String(t.termo).trim()}*: ${String(t.explicacao).trim()}`)] : []),
      ].join('\n').slice(0, 2000);
      it.fatos = typeof s.fatos === 'string' ? s.fatos.trim().slice(0, 3000) : null;
      it.resumo_fonte = temTexto ? 'texto' : 'chamada';
    } catch (e) {
      console.warn(`[sabia] resumo falhou (${it.url}): ${String(e).slice(0, 160)}`);
    }
  }));
}
