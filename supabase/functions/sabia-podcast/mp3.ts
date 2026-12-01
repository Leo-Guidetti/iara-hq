// Utilidades de MP3 sem dependência: juntar trechos gerados pelo TTS e medir a duração de cada um
// (os capítulos do episódio começam no segundo exato em que o trecho entra).

const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]; // MPEG-1 Layer III, kbps
const BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]; // MPEG-2/2.5 Layer III
const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] } as Record<number, number[]>;

/** Tira a tag ID3v2 do começo, se houver (ao juntar trechos, só os quadros de áudio interessam). */
export function semId3(b: Uint8Array): Uint8Array {
  if (b.length > 10 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) {
    const tam = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    return b.subarray(10 + tam + ((b[5] & 0x10) ? 10 : 0));
  }
  return b;
}

/** Duração em segundos, somando os quadros Layer III. Pula lixo até achar a sincronia. */
export function duracaoMp3(b: Uint8Array): number {
  const a = semId3(b);
  let i = 0, seg = 0;
  while (i + 4 <= a.length) {
    if (a[i] !== 0xff || (a[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const versao = (a[i + 1] >> 3) & 3; // 3 = MPEG-1, 2 = MPEG-2, 0 = MPEG-2.5
    const camada = (a[i + 1] >> 1) & 3; // 1 = Layer III
    const bri = (a[i + 2] >> 4) & 15, sri = (a[i + 2] >> 2) & 3, pad = (a[i + 2] >> 1) & 1;
    if (versao === 1 || camada !== 1 || bri === 0 || bri === 15 || sri === 3) { i++; continue; }
    const kbps = (versao === 3 ? BR1 : BR2)[bri], sr = SR[versao][sri];
    const amostras = versao === 3 ? 1152 : 576;
    const tam = Math.floor(((versao === 3 ? 144 : 72) * kbps * 1000) / sr) + pad;
    if (tam < 4) { i++; continue; }
    seg += amostras / sr;
    i += tam;
  }
  return seg;
}

export function juntar(partes: Uint8Array[]): Uint8Array {
  const limpas = partes.map(semId3);
  const out = new Uint8Array(limpas.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of limpas) { out.set(p, o); o += p.length; }
  return out;
}
