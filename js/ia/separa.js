// Separa a voz da música com o modelo UVR MDX-Net Karaoke 2. Recebe e devolve 44,1 kHz estéreo.
import { FFT, hann } from './fft.js?v=5';
const NF = 5120, H = 1024, DF = 2048, DT = 256, TR = NF / 2, CH = H * (DT - 1), G = CH - 2 * TR, COMP = 1.065;
const fft = new FFT(NF), W = hann(NF), re = new Float64Array(NF), im = new Float64Array(NF);
const refl = (i, n) => { if (i < 0) i = -i; return i >= n ? 2 * n - 2 - i : i; };
// dois canais em uma FFT só: esquerda na parte real, direita na imaginária
function vai(l, r, ini, n, ent) {
  for (let t = 0; t < DT; t++) {
    const a = t * H - TR;
    for (let i = 0; i < NF; i++) { const k = ini + refl(a + i, CH), w = k >= 0 && k < n ? W[i] : 0; re[i] = w ? l[k] * w : 0; im[i] = w ? r[k] * w : 0; }
    fft.roda(re, im);
    for (let f = 0; f < DF; f++) {
      const g = f ? NF - f : 0, a1 = re[f], b1 = im[f], a2 = re[g], b2 = im[g], p = f * DT + t;
      ent[p] = (a1 + a2) / 2; ent[DF * DT + p] = (b1 - b2) / 2; ent[2 * DF * DT + p] = (b1 + b2) / 2; ent[3 * DF * DT + p] = (a2 - a1) / 2;
    }
  }
}
const nor = new Float64Array(CH + NF); for (let t = 0; t < DT; t++) for (let i = 0; i < NF; i++) nor[t * H + i] += W[i] * W[i];
const vl = new Float64Array(CH + NF), vr = new Float64Array(CH + NF);
function volta(s) {
  vl.fill(0); vr.fill(0);
  for (let t = 0; t < DT; t++) {
    re.fill(0); im.fill(0); // X = L + iR, com simetria; inversa pela troca de re e im
    for (let f = 0; f < DF; f++) {
      const p = f * DT + t, lr = s[p], li = f ? s[DF * DT + p] : 0, rr = s[2 * DF * DT + p], ri = f ? s[3 * DF * DT + p] : 0;
      re[f] = lr - ri; im[f] = li + rr; if (f) { re[NF - f] = lr + ri; im[NF - f] = rr - li; }
    }
    fft.roda(im, re);
    for (let i = 0; i < NF; i++) { vl[t * H + i] += re[i] / NF * W[i]; vr[t * H + i] += im[i] / NF * W[i]; }
  }
}
export async function separa(ort, sessao, l, r, diz = () => {}) {
  const n = l.length, il = new Float32Array(n), ir = new Float32Array(n), ent = new Float32Array(4 * DF * DT), tot = Math.ceil(n / G), nome = sessao.inputNames[0];
  for (let k = 0; k < tot; k++) {
    vai(l, r, k * G - TR, n, ent);
    const x = new ort.Tensor('float32', ent, [1, 4, DF, DT]), o = await sessao.run({ [nome]: x }), y = o[sessao.outputNames[0]];
    volta(y.data); y.dispose?.();
    for (let i = 0; i < G && k * G + i < n; i++) { const q = TR + TR + i; il[k * G + i] = vl[q] / nor[q] * COMP; ir[k * G + i] = vr[q] / nor[q] * COMP; }
    diz((k + 1) / tot);
  }
  return { l: il, r: ir };
}
