// @ts-nocheck -- mesmo padrão das funções do HQ (fonte sem tipos).
// Roteiro do podcast do dia, no padrão "planeja grande, executa pequeno":
//   - plano determinístico (sem IA): um bloco por tema da trilha, palavras por bloco proporcionais aos itens;
//   - blocos independentes escritos em paralelo pelo Sonnet (effort low, structured outputs): abertura + fecho,
//     um bloco por tema e, se houver, "Você perguntou" com as dúvidas abertas;
//   - o roteiro usa só o resumo e a ficha de fatos que a sabia-trilha extraiu do texto de cada matéria.
// Custo estimado: ~US$ 0,10 a 0,15 por episódio de 35 min (≈ 5.000 palavras de saída).
import { anthropicJson, MODELS } from './_shared/ai.ts';

const PALAVRAS_MIN = 150; // fala de podcast em português, por minuto
const FALAS = { type: 'array', items: { type: 'object', properties: { voz: { type: 'string', enum: ['A', 'B'] }, texto: { type: 'string' } }, required: ['voz', 'texto'], additionalProperties: false } };
const obj = (p) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const S_ABERTURA = obj({ titulo: { type: 'string' }, abertura: FALAS, fecho: FALAS });
const S_BLOCO = obj({ titulo: { type: 'string' }, falas: FALAS });
const S_DUVIDAS = obj({ falas: FALAS, respostas: { type: 'array', items: obj({ id: { type: 'integer' }, resposta: { type: 'string' } }) } });

const TEMA = { ia: 'Inteligência artificial', negocios: 'Negócios de tecnologia', investimentos: 'Investimentos e economia', politica: 'Política', recap: 'Recap', livros: 'Livros' };

const SYSTEM = `Você escreve o roteiro do podcast diário da SabIA, que o Leo ouve no carro a caminho do trabalho.
Duas vozes: A é a SabIA, que conduz, organiza e resume; B é o Téo, que traz contexto, explica conceitos técnicos com exemplos do dia a dia, faz a pergunta que o ouvinte faria e aponta contrapontos.
Como escrever:
- Português do Brasil falado, como conversa de verdade: frases curtas, turnos de 1 a 4 frases, reações naturais ("Pois é", "Espera, deixa eu entender"), sem soar lido.
- Nada de markdown, listas, emojis, URLs ou símbolos. Números como se fala ("três vírgula cinco por cento", "duzentos milhões de dólares"). Siglas explicadas na primeira vez.
- Use só os fatos fornecidos. Se a ficha não detalha algo, diga que a matéria não detalha; nunca invente número, nome, data ou citação.
- Cite o veículo de onde veio cada notícia ("segundo a Folha").
- Política: fatos e posições dos lados, sem opinião. Investimentos: contexto e educação, nunca recomende comprar ou vender.
- Fale com o Leo de vez em quando pelo nome, sem exagero. Ele trabalha com produto e IA.`;

const falasOk = (f) => (f ?? []).filter((x) => x?.texto && (x.voz === 'A' || x.voz === 'B')).map((x) => ({ voz: x.voz, texto: String(x.texto).trim() }));

function itemTxt(i) {
  return `### ${i.titulo} (${i.fonte ?? 'fonte?'}; id ${i.id})
Resumo: ${(i.resumo ?? i.takeaway ?? '').replace(/\n+/g, ' ')}
Fatos: ${i.fatos ?? '(sem ficha: use só o resumo)'}
Contexto já escrito para ele: ${(i.corpo ?? '').replace(/\*\*Para ir além\*\*[\s\S]*$/, '').replace(/\n+/g, ' ').slice(0, 1200)}`;
}

/** Monta o roteiro. Devolve capítulos na ordem do episódio e as respostas em texto das dúvidas. */
export async function escreverRoteiro(run, { data, diaSemana, perfil, itens, duvidas, minutos }) {
  const temas = [...new Set(itens.map((i) => i.tema))];
  const total = minutos * PALAVRAS_MIN;
  const pAbertura = 450, pFecho = 120, pDuvidas = duvidas.length ? Math.min(900, 250 + 200 * duvidas.length) : 0;
  const porItem = Math.max(350, Math.round((total - pAbertura - pFecho - pDuvidas) / Math.max(1, itens.length)));
  const base = `Hoje é ${diaSemana}, ${data}. Sobre o Leo: ${perfil || 'trabalha com produto e IA em São Paulo'}.`;
  const chamar = (feature, schema, prompt, palavras) => anthropicJson({
    model: MODELS.smart,
    max_tokens: Math.ceil(palavras * 2.4) + 2000,
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
  }, { run, feature, papel: 'worker' });

  const pAbert = chamar('podcast-roteiro', S_ABERTURA, `${base}
Escreva a ABERTURA e o FECHO do episódio. Os blocos do meio, um por tema, outra pessoa escreve: não aprofunde nenhuma notícia.
Abertura (~${pAbertura} palavras): a SabIA dá bom dia e apresenta o Téo em uma frase, e os dois passam pelas manchetes do dia, uma ou duas frases cada, deixando um gancho para o bloco de cada tema.${duvidas.length ? ` Avise que no fim tem o "Você perguntou", com ${duvidas.length} dúvida(s) dele.` : ''}
Fecho (~${pFecho} palavras): a ideia que liga o dia, um lembrete de que ele pode tocar em "Não entendi" no app para a SabIA explicar no próximo episódio, e tchau.
"titulo": título curto do episódio (até 8 palavras), sem data.

Notícias do dia, na ordem dos blocos:
${itens.map((i) => `- [${TEMA[i.tema] ?? i.tema}] ${i.titulo} (${i.fonte ?? '?'}): ${(i.resumo ?? i.takeaway ?? '').replace(/\n+/g, ' ').slice(0, 300)}`).join('\n')}`, pAbertura + pFecho);

  const pBlocos = temas.map((t) => {
    const doTema = itens.filter((i) => i.tema === t);
    const palavras = porItem * doTema.length;
    return chamar('podcast-roteiro', S_BLOCO, `${base}
Escreva o bloco "${TEMA[t] ?? t}" do episódio, com cerca de ${palavras} palavras (≈ ${Math.round(palavras / PALAVRAS_MIN)} min). Não cumprimente nem se despeça: o bloco entra no meio do programa. Comece com uma transição curta.
Para cada notícia: o que aconteceu, os números e detalhes que importam, os conceitos por trás explicados de forma simples e, se ajudar, um nível mais técnico, por que importa para o Leo e o que observar. Ligue as notícias do bloco quando fizer sentido.
"titulo": nome do capítulo, até 6 palavras.

${doTema.map(itemTxt).join('\n\n')}`, palavras).then((r) => ({ titulo: r.titulo || TEMA[t] || t, tipo: 'tema', tema: t, item_ids: doTema.map((i) => i.id), falas: falasOk(r.falas) }));
  });

  const pDuv = duvidas.length ? chamar('podcast-roteiro', S_DUVIDAS, `${base}
Escreva o bloco "Você perguntou" (~${pDuvidas} palavras). O Leo marcou que não entendeu os trechos abaixo. Para cada um, a SabIA lê a dúvida e o Téo explica com profundidade técnica, mas com exemplo concreto; a SabIA fecha com a ideia em uma frase. Quando só houver o contexto (sem texto da dúvida), explique melhor o conceito central daquele assunto.
Além das falas, devolva em "respostas" uma explicação escrita de 80 a 150 palavras para cada dúvida (markdown simples), com o id dela.

${duvidas.map((d) => `- id ${d.id}: ${d.texto ? `"${d.texto}"` : '(sem texto: "não entendi este trecho")'}${d.contexto ? ` — sobre: ${d.contexto}` : ''}`).join('\n')}`, pDuvidas + 600) : null;

  const [ab, blocos, du] = await Promise.all([pAbert, Promise.allSettled(pBlocos), pDuv ? pDuv.catch((e) => ({ erro: e })) : null]);
  const ok = blocos.filter((b) => b.status === 'fulfilled' && b.value.falas.length).map((b) => b.value);
  const falhas = blocos.filter((b) => b.status === 'rejected').map((b) => String(b.reason).slice(0, 160));
  if (!ok.length) throw new Error(`Nenhum bloco do roteiro saiu. ${falhas.join(' | ')}`);

  const capitulos = [
    { titulo: 'Abertura e manchetes', tipo: 'abertura', item_ids: [], falas: falasOk(ab.abertura) },
    ...ok,
    ...(du && !du.erro && falasOk(du.falas).length ? [{ titulo: 'Você perguntou', tipo: 'duvidas', item_ids: [], falas: falasOk(du.falas) }] : []),
    { titulo: 'Fecho', tipo: 'fecho', item_ids: [], falas: falasOk(ab.fecho) },
  ].filter((c) => c.falas.length);
  const respostas = new Map((du && !du.erro ? du.respostas ?? [] : []).filter((r) => r?.id && r.resposta).map((r) => [Number(r.id), String(r.resposta).slice(0, 2000)]));
  return { titulo: String(ab.titulo ?? '').slice(0, 80) || 'Podcast do dia', capitulos, respostas, falhas };
}
