import { assertEquals } from 'jsr:@std/assert@1';
import { custoUsd, modelos, textoParaFala } from './voz-lib.ts';

Deno.test('texto para fala tira markdown, links e emoji', () => {
  assertEquals(textoParaFala('**Bom dia!** Veja [o plano](https://x.y) 🎯\n\n- item um'), 'Bom dia! Veja o plano. item um');
});
Deno.test('texto longo corta em frase inteira', () => {
  const t = textoParaFala('Primeira frase aqui. Segunda frase bem maior que vai passar do limite.', 40);
  assertEquals(t, 'Primeira frase aqui.');
});
Deno.test('custo por caractere', () => {
  assertEquals(custoUsd('eleven_v4_turbo', 1_000_000), 40);
  assertEquals(custoUsd('desconhecido', 1000), 0.1);
});
Deno.test('cadeia de modelos tem reserva', () => {
  assertEquals(modelos(undefined), ['eleven_v4_turbo', 'eleven_flash_v2_5']);
  assertEquals(modelos('eleven_flash_v2_5'), ['eleven_flash_v2_5']);
});
