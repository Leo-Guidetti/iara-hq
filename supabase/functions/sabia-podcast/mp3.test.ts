// deno test sabia-podcast/mp3.test.ts
import { duracaoMp3, juntar, semId3 } from './mp3.ts';

function quadros(n: number): Uint8Array {
  // MPEG-1 Layer III, 32 kbps, 24 kHz não existe em MPEG-1; usa MPEG-2 (24 kHz, 32 kbps): 72*32000/24000 = 96 bytes, 576 amostras.
  const tam = 96, out = new Uint8Array(n * tam);
  for (let k = 0; k < n; k++) {
    out[k * tam] = 0xff; out[k * tam + 1] = 0xf3; // sync + MPEG-2 + Layer III + sem CRC
    out[k * tam + 2] = (4 << 4) | (1 << 2); // bitrate índice 4 (32 kbps), sample rate índice 1 (24 kHz)
  }
  return out;
}

Deno.test('duração de quadros MPEG-2 a 24 kHz', () => {
  const d = duracaoMp3(quadros(1000)); // 1000 * 576 / 24000 = 24 s
  if (Math.abs(d - 24) > 0.01) throw new Error(`esperava 24, veio ${d}`);
});

Deno.test('ID3 sai e a junção soma as durações', () => {
  const id3 = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 5, 1, 2, 3, 4, 5]);
  const a = new Uint8Array([...id3, ...quadros(500)]);
  if (semId3(a).length !== 500 * 96) throw new Error('ID3 não saiu');
  const d = duracaoMp3(juntar([a, quadros(250)]));
  if (Math.abs(d - 18) > 0.01) throw new Error(`esperava 18, veio ${d}`);
});
