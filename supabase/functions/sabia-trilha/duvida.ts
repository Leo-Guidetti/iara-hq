// @ts-nocheck -- mesmo padrão das peças da sabia-trilha (fonte sem tipos).
// "Não entendi" (pedido do Leo, 01/12): ele marca a dúvida num item (texto opcional) e a SabIA responde na hora,
// por escrito, numa pílula de 100 a 180 palavras um nível mais técnica, usando o resumo e a ficha de fatos que a
// trilha extraiu da matéria. Dúvida que não foi respondida (falha ou rede) é retomada no cron da trilha seguinte.
// Custo: ~US$ 0,005 a 0,01 por dúvida (Sonnet 5.5, effort low, sem busca).
import { fecharRun, iniciarRun, sql } from './_shared/common.ts';
import { anthropic, MODELS, textOf } from './_shared/ai.ts';

const SYSTEM = `Você é a SabIA e explica para o Leo, que trabalha com produto e IA, o que ele não entendeu de uma notícia.
- Português do Brasil, direto, sem enrolação. Markdown simples (negrito e no máximo 3 tópicos).
- Comece pela resposta. Depois vá um nível mais técnico: o conceito por trás, como funciona e um exemplo concreto.
- Use o material da matéria e conhecimento consolidado. Não invente números, nomes ou citações da matéria; se a matéria não traz um detalhe, diga isso.
- 100 a 180 palavras.`;

export async function responder(userId: string, id: number) {
  const [d] = await sql`select d.id, d.texto, d.contexto, i.titulo, i.fonte, i.resumo, i.fatos, i.takeaway, i.corpo
    from sabia.duvidas d left join sabia.itens i on i.id = d.item_id
    where d.id = ${id} and d.user_id = ${userId} and d.status = 'aberta'`;
  if (!d) return null;
  const run = await iniciarRun('sabia', userId, 'duvida', { duvida: id });
  try {
    const material = d.titulo ? `Notícia: ${d.titulo} (${d.fonte ?? '?'})
Resumo: ${d.resumo ?? d.takeaway ?? ''}
Fatos da matéria: ${d.fatos ?? '(sem ficha)'}
Contexto já dado: ${(d.corpo ?? '').replace(/\*\*Para ir além\*\*[\s\S]*$/, '').slice(0, 1500)}` : '(pergunta solta, sem notícia associada)';
    const r = await anthropic({
      model: MODELS.smart,
      max_tokens: 2500,
      system: SYSTEM,
      messages: [{ role: 'user', content: `${material}

Dúvida do Leo: ${d.texto ? `"${d.texto}"` : 'ele marcou "não entendi" sem escrever; explique melhor o conceito central desta notícia.'}` }],
      output_config: { effort: 'low' },
    }, { run, feature: 'trilha-duvida', papel: 'orquestrador' });
    const resposta = textOf(r.content).slice(0, 2500);
    if (!resposta) throw new Error('resposta vazia');
    await sql`update sabia.duvidas set status = 'respondida', resposta = ${resposta}, respondida_at = now(), run_id = ${run.id}
      where id = ${id} and status = 'aberta'`;
    await fecharRun(run, 'ok', { output: { duvida: id, caracteres: resposta.length } });
    return resposta;
  } catch (e) {
    await fecharRun(run, 'erro', { erro: String(e), descartado: true });
    throw e;
  }
}

/** Rede de segurança do cron: responde as dúvidas que ficaram abertas (até 5). */
export async function responderAbertas(userId: string) {
  const abertas = await sql`select id from sabia.duvidas where user_id = ${userId} and status = 'aberta'
    and created_at < now() - interval '5 minutes' order by created_at limit 5`;
  for (const a of abertas) {
    try { await responder(userId, Number(a.id)); } catch (e) { console.warn(`[sabia] dúvida ${a.id}: ${String(e).slice(0, 160)}`); }
  }
}
