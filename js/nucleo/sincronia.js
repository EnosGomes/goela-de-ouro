// Ajuste da letra sobre a música, sem mexer no que a IA extraiu: versos0 guarda o original.
// sinc: { d: segundos para depois (+) ou antes (-), v: velocidade (1 = igual), a: âncoras [[tempo original, tempo certo]] }
const arr = t => Math.round(Math.max(0, t) * 1000) / 1000;
export const NEUTRO = { d: 0, v: 1, a: null };
export function mapa(sinc, pivo) {
  const { d = 0, v = 1, a } = sinc || {};
  if (a?.length > 1) return t => { // entre dois toques, estica ou encolhe só aquele pedaço
    let k = 0; while (k < a.length - 2 && t > a[k + 1][0]) k++; const [x0, y0] = a[k], [x1, y1] = a[k + 1]; let m = (y1 - y0) / (x1 - x0); if (t < a[0][0] || t > a[a.length - 1][0]) m = 1; const [x, y] = t > a[a.length - 1][0] ? a[a.length - 1] : [x0, y0]; return arr(y + (t - x) * m + d); };
  return t => arr(pivo + (t - pivo) * v + d);
}
export function aplica(versos0, sinc) {
  if (!versos0?.length) return versos0; const T = mapa(sinc, versos0[0].i);
  return versos0.map(l => ({ ...l, i: T(l.i), f: T(l.f), s: l.s.map(s => [s[0], s[1], T(s[2]), T(s[3]), s[4].map(n => [n[0], T(n[1]), T(n[2])])]) }));
}
// prepara uma música para receber ajustes (e converte o ajuste antigo da versão 5)
export function prepara(m) { if (!m.sinc) { m.sinc = { ...NEUTRO, d: (m.ajuste || 0) / 1000 }; m.versos0 = m.ajuste ? aplica(m.versos, { d: -m.ajuste / 1000, v: 1 }) : m.versos; m.ajuste = 0; } return m; }
export const refaz = m => { m.versos = aplica(m.versos0, m.sinc); m.trechos = m.versos.map(v => ({ i: v.i, f: v.f })); return m; };
const meio = v => { const s = [...v].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
// toques: [[tempo original do verso, hora em que a pessoa tocou]]. Um toque move tudo; dois ou mais também acertam a velocidade
export function encaixaToques(toques, pivo) {
  const t = [...new Map(toques.map(x => [x[0], x])).values()].sort((a, b) => a[0] - b[0]); if (!t.length) return { ...NEUTRO };
  const larg = t[t.length - 1][0] - t[0][0]; let v = 1;
  if (t.length > 1 && larg > 20) { const m = []; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (t[j][0] - t[i][0] > larg * .4) m.push((t[j][1] - t[i][1]) / (t[j][0] - t[i][0])); v = meio(m); if (Math.abs(v - 1) < .004) v = 1; }
  if (v < .75 || v > 1.35) v = 1; const d = meio(t.map(([x, y]) => y - (pivo + (x - pivo) * v))), erro = Math.max(...t.map(([x, y]) => Math.abs(y - (pivo + (x - pivo) * v) - d)));
  if (erro > .3 && t.length > 1 && t.every((x, k) => !k || x[1] > t[k - 1][1] + .05)) return { d: 0, v: 1, a: t.map(x => [arr(x[0]), arr(x[1])]) }; // a letra anda torta: prende verso por verso
  return { d: arr(Math.abs(d)) * Math.sign(d), v: Math.round(v * 1e4) / 1e4, a: null };
}
