// deno test -A sabia-trilha/resumo.test.ts (sem rede: só a extração de texto)
Deno.env.set('SUPABASE_DB_URL', 'postgres://x:y@localhost:1/z');
Deno.env.set('SUPABASE_URL', 'http://localhost:1');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'x');
const { extrairTexto } = await import('./resumo.ts');

Deno.test('extrai os parágrafos do <article> e ignora menu, script e rodapé', () => {
  const p = 'O Copom manteve a Selic em 13,75% e sinalizou cautela com a inflação de serviços nos próximos meses.';
  const html = `<html><nav><p>${'Menu do site com muitos links e coisas que não importam nada.'.repeat(2)}</p></nav>
    <script>var x = "<p>não</p>";</script><article><h1>T</h1><p>${p}</p><p>Curto.</p><p>${p}</p>
    <p>Segundo o comunicado, a decis&atilde;o foi un&acirc;nime &amp; o texto cita &#8220;riscos&#8221; externos relevantes.</p></article>
    <footer><p>${'Rodapé com direitos reservados e outras informações legais.'.repeat(2)}</p></footer></html>`;
  const t = extrairTexto(html);
  if (!t.startsWith(p)) throw new Error(t);
  if (t.split(p).length !== 2) throw new Error('parágrafo repetido não saiu');
  if (/Menu|Rodapé|não<\/p>|Curto/.test(t)) throw new Error(t);
  if (!t.includes('decisão foi unânime & o texto cita "riscos"')) throw new Error(t);
});
