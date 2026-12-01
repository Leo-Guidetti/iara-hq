// deno test sabia-podcast/tts.test.ts (sem rede: só a divisão dos pedidos)
Deno.env.set('SUPABASE_DB_URL', 'postgres://x:y@localhost:1/z');
Deno.env.set('SUPABASE_URL', 'http://localhost:1');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'x');
const { dividir, pedidos } = await import('./tts.ts');
const bytes = (s: string) => new TextEncoder().encode(s).length;

Deno.test('dividir respeita o limite e não perde texto', () => {
  const t = Array.from({ length: 300 }, (_, i) => `Frase número ${i} com acentuação é ótima.`).join(' ');
  const ps = dividir(t, 1000);
  if (ps.some((p) => bytes(p) > 1000)) throw new Error('pedaço acima do limite');
  if (ps.join(' ').replace(/\s+/g, ' ') !== t.replace(/\s+/g, ' ')) throw new Error('texto perdido');
});

Deno.test('chirp junta falas seguidas da mesma voz; gemini agrupa turnos', () => {
  const falas = [{ voz: 'A', texto: 'Oi.' }, { voz: 'A', texto: 'Tudo bem?' }, { voz: 'B', texto: 'Tudo.' }] as const;
  const c = pedidos([...falas], 'chirp');
  if (c.length !== 2 || c[0].texto !== 'Oi. Tudo bem?') throw new Error(JSON.stringify(c));
  const g = pedidos([...falas], 'gemini');
  if (g.length !== 1 || g[0].turnos!.length !== 3) throw new Error(JSON.stringify(g));
});
