// Espectrograma log-mel do Whisper: 16 kHz, janela de 400, passo de 160
import { FFT, hann } from './fft.js?v=5';
const fft = new FFT(400), W = hann(400), re = new Float64Array(400), im = new Float64Array(400);
const hz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27), mel = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) * 27 / Math.log(6.4);
const bancos = {};
function banco(n) {
  if (bancos[n]) return bancos[n]; const p = Array.from({ length: n + 2 }, (_, i) => hz(mel(8000) * i / (n + 1)));
  return bancos[n] = Array.from({ length: n }, (_, k) => { const a = p[k], b = p[k + 1], c = p[k + 2], v = []; for (let i = 0; i <= 200; i++) { const f = i * 40, x = Math.max(0, Math.min((f - a) / (b - a), (c - f) / (c - b))) * 2 / (c - a); if (x > 0) v.push([i, x]); } return v; });
}
export function logMel(x, bandas, quadros = 3000) {
  const B = banco(bandas), s = new Float32Array(bandas * quadros), P = new Float64Array(201), n = quadros * 160; let maior = -1e9;
  for (let t = 0; t < quadros; t += 2) { // dois quadros por FFT
    for (let i = 0; i < 400; i++) { let a = t * 160 + i - 200, b = a + 160; if (a < 0) a = -a; if (b >= n) b = 2 * n - 2 - b; if (a >= n) a = 2 * n - 2 - a; re[i] = (x[a] || 0) * W[i]; im[i] = (x[b] || 0) * W[i]; }
    fft.roda(re, im);
    for (const q of [0, 1]) {
      for (let f = 0; f <= 200; f++) { const g = f ? 400 - f : 0, u = q ? im[f] + im[g] : re[f] + re[g], v = q ? re[g] - re[f] : im[f] - im[g]; P[f] = (u * u + v * v) / 4; }
      for (let k = 0; k < bandas; k++) { let e = 0; for (const [i, w] of B[k]) e += P[i] * w; e = Math.log10(Math.max(e, 1e-10)); s[k * quadros + t + q] = e; if (e > maior) maior = e; }
    }
  }
  for (let i = 0; i < s.length; i++) s[i] = (Math.max(s[i], maior - 8) + 4) / 4;
  return s;
}
