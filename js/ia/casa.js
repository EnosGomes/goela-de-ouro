// Acha onde a música original cai dentro do playback: atraso, velocidade e mudança de tom.
import { FFT, hann } from './fft.js?v=5';
const N = 4096, F = 10; // 10 quadros por segundo
function croma(x, sr, diz) {
  const h = sr / F, n = Math.floor(x.length / h), f = new FFT(N), W = hann(N), re = new Float64Array(N), im = new Float64Array(N), r = [], nota = Array.from({ length: N / 2 }, (_, k) => { const z = k * sr / N; return z < 60 || z > 2500 ? -1 : ((Math.round(69 + 12 * Math.log2(z / 440)) % 12) + 12) % 12; });
  for (let t = 0; t < n; t++) { const c = Math.round(t * h) - N / 2; for (let i = 0; i < N; i++) { re[i] = (x[c + i] || 0) * W[i]; im[i] = 0; } f.roda(re, im); const v = new Float32Array(12); for (let k = 2; k < N / 2; k++) if (nota[k] >= 0) v[nota[k]] += Math.sqrt(re[k] ** 2 + im[k] ** 2); r.push(v); if (t % 100 === 0) diz(t / n); }
  // tira a média de cada nota ao longo de 8 s: sobra o que muda, que é o que identifica o trecho
  const s = r.map((v, t) => { const m = new Float32Array(12), a = Math.max(0, t - 40), b = Math.min(n, t + 40); for (let k = a; k < b; k += 4) for (let j = 0; j < 12; j++) m[j] += r[k][j] * 4 / (b - a); const o = v.map((y, j) => y - m[j]), e = Math.hypot(...o) || 1; return o.map(y => y / e); }); return s;
}
const fluxo = (x, sr) => { const h = sr / 100, n = Math.floor(x.length / h), e = new Float32Array(n); let a = 0; for (let t = 0; t < n; t++) { let s = 0; const c = Math.round(t * h); for (let i = 1; i < h; i += 1) s += ((x[c + i] || 0) - (x[c + i - 1] || 0)) ** 2; const l = Math.log10(1e-5 + s); e[t] = Math.max(0, l - a); a = l; } const m = e.reduce((s, y) => s + y, 0) / n; return e.map(y => y - m); };
export function casa(a, b, sr, diz, fixo) {
  const A = croma(a, sr, v => diz(v * .35)), B = croma(b, sr, v => diz(.35 + v * .35)), J = 20 * F, corr = (i, d, tom, n = J, p = 1, v = 1) => { let s = 0, q = 0; for (let k = 0; k < n; k += p) { const x = A[i + k], y = B[Math.round((i + k) * v) + d]; if (!x || !y) continue; q++; for (let j = 0; j < 12; j++) s += x[j] * y[(j + tom + 12) % 12]; } return q > n / p * .6 ? s / q : -1; };
  if (fixo) { let m = -1, tom = 0; for (let t = -6; t < 6; t++) { const c = corr(0, Math.round(fixo.atraso * F), t, A.length, 1, fixo.vel); if (c > m) { m = c; tom = t; } } return { ok: true, ...fixo, tom, nota: m }; } // o lugar já é certo: só falta o tom
  const cobre = (d, v) => { const a = Math.max(0, -d / v), b = Math.min(A.length, (B.length - d) / v); return .12 * Math.max(0, 1 - (b - a) / Math.min(A.length, B.length / v)); }; // sobrou música de fora: desconta
  let tom = 0, bt = -1, V = 1, D = 0; const top = []; const lim = Math.min(120 * F, Math.max(A.length, B.length)); // tom e atraso gerais
  for (let t = -6; t < 6; t++) for (let q = 0; q <= 16; q++) { const v = 1 + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * .01; for (let d = -lim; d <= lim; d += 3) { const c = corr(0, d, t, A.length, 9, v) + (q ? 0 : .04) - cobre(d, v); if (c > bt - .15) top.push([c, t, v, d]); if (c > bt) bt = c; } }
  // refina os melhores candidatos com todos os quadros: músicas com refrão igual enganam a busca grossa
  top.sort((x, y) => y[0] - x[0]); bt = -1; for (const [, t, v, d0] of top.slice(0, 80)) for (let d = d0 - 2; d <= d0 + 2; d++) { const c = corr(0, d, t, A.length, 2, v) + (v === 1 ? .02 : 0) - cobre(d, v); if (c > bt) { bt = c; tom = t; V = v; D = d; } }
  const P = []; for (let i = 0; i + J < A.length; i += 8 * F) { let m = -1, md = 0; for (let d = D - 35; d <= D + 35; d++) { const c = corr(i, d, tom, J, 2, V); if (c > m) { m = c; md = d; } } if (m > .25) P.push([i / F + 10, md / F + (i / F + 10) * (V - 1), m]); } diz(.85);
  if (P.length < 2 || bt < .3) return { ok: false, nota: bt };
  let best = null; for (const p of P) for (const q of P) { if (q[0] - p[0] < 25 && P.length > 3 || q[0] <= p[0]) continue; const k = (q[1] - p[1]) / (q[0] - p[0]); if (Math.abs(k) > .12) continue; const o = p[1] - k * p[0], v = P.filter(z => Math.abs(z[1] - o - k * z[0]) < .25); if (!best || v.length > best.v.length || v.length === best.v.length && Math.abs(k) < Math.abs(best.k)) best = { k, o, v }; }
  if (!best || best.v.length < Math.max(2, P.length * .45)) return { ok: false, nota: bt };
  if (Math.abs(best.k) < .004) { const d = best.v.map(z => z[1]).sort((x, y) => x - y); best.k = 0; best.o = d[d.length >> 1]; }
  const fa = fluxo(a, sr), fb = fluxo(b, sr); let mv = -1e9, mo = 0; for (let o = -25; o <= 25; o++) { let s = 0; for (let t = 0; t < fa.length; t++) { const u = Math.round(t * (1 + best.k) + best.o * 100 + o); if (u >= 0 && u < fb.length) s += fa[t] * fb[u]; } if (s > mv) { mv = s; mo = o; } } diz(1);
  return { ok: true, vel: 1 + best.k, atraso: best.o + mo / 100, tom: tom > 6 ? tom - 12 : tom, nota: bt, votos: best.v.length / P.length };
}
