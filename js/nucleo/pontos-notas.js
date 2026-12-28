// Pontos por afinação: cada nota da música vale pelo tempo que a pessoa ficou nela.
import { midiDe } from './detector.js?v=5';
import { titulo } from './pontos.js?v=5';
export const AFINA = { facil: 2.1, medio: 1.3, dificil: .75 }; // erro aceito em semitons, em qualquer oitava
const FOLGA = .07;
export const dobra = (m, alvo) => alvo + ((((m - alvo + 6) % 12) + 12) % 12) - 6; // leva a voz para a oitava da música
export function notasDosVersos(versos) {
  const r = []; versos.forEach((v, k) => v.s.forEach((s, q) => { if (s[4].length) s[4].forEach((n, j) => r.push({ m: n[0], i: n[1], f: Math.max(n[2], n[1] + .06), k, q, s: j ? '' : s[0] })); else r.push({ m: 0, i: s[2], f: Math.max(s[3], s[2] + .06), k, q, s: s[0] }); })); return r.sort((a, b) => a.i - b.i);
}
export class PontuadorNotas {
  constructor({ notas, versos, inicio = 0, fim = 1e9, nivel = 'facil', limiar = -40 }) {
    Object.assign(this, { inicio, fim, versos, limiar, limiarBase: limiar, tol: AFINA[nivel] || AFINA.facil }); this.N = notas.filter(n => n.f > inicio && n.i < fim).map(n => ({ ...n, ok: 0, a: [] }));
    this.lista = versos.map((v, k) => ({ i: v.i, f: v.f, k, n: this.N.filter(n => n.k === k) })).filter(v => v.n.length); this.peso = this.N.reduce((s, n) => s + n.f - n.i, 0) || 1;
    this.melodia = this.N.some(n => n.m); this.vez = 0; this.soma = 0; this.combo = 0; this.maiorCombo = 0; this.notas = []; this.longa = 0; this.presa = null; this.ultV = -9; this.ultP = -9; this.previa = []; this.c = 0;
  }
  acha(p) { let a = 0, b = this.N.length - 1, r = null; while (a <= b) { const m = a + b >> 1; if (this.N[m].i - FOLGA <= p) { r = m; a = m + 1; } else b = m - 1; } for (let k = r; k != null && k >= 0 && k > r - 3; k--) if (p <= this.N[k].f + FOLGA) { const n = this.N[k]; return k === r && p < n.i && k && p <= this.N[k - 1].f ? this.N[k - 1] : n; } return null; }
  // devolve { voz, m: nota na oitava da música, certo }
  entra(p, db, f, c) {
    if (!isFinite(p) || p < this.inicio - 2 || p > this.fim + 2) return { voz: false, m: 0, certo: false };
    const pri = this.N[0]?.i; if (pri && p < pri - 1.3) { this.previa.push(db); if (this.previa.length >= 60 && this.previa.length % 30 === 0) { const v = [...this.previa].sort((a, b) => a - b); this.limiar = Math.max(this.limiarBase, Math.min(v[Math.floor(v.length * .6)] + 6, this.limiarBase + 10)); } }
    const alto = db > this.limiar, claro = c >= .6 && f > 0; if (alto && claro) this.ultV = p; const voz = alto && (claro || Math.abs(p - this.ultV) < .12), dt = Math.max(0, Math.min(.07, p - this.ultP)); this.ultP = p;
    const n = this.acha(p); let m = voz && claro ? midiDe(f) : 0, certo = false;
    if (n) {
      if (!n.m) certo = alto && voz; else if (m) { m = dobra(m, n.m); certo = Math.abs(m - n.m) <= this.tol; }
      if (certo) { n.ok += dt; const u = n.a[n.a.length - 1], x = Math.min(n.f, Math.max(n.i, p)), y = Math.max(n.i, x - dt); if (u && y - u[1] < .09) u[1] = x; else n.a.push([y, x]); const l = this.presa; if (l && l.n === n && p - l.p < .12) { l.p = p; this.longa = Math.max(this.longa, p - l.i); } else this.presa = { n, i: p, p }; }
    } else if (m) { const z = this.N.find(q => q.f > p && q.m) || this.N[this.N.length - 1]; if (z?.m) m = dobra(m, z.m); }
    return { voz, m, certo };
  }
  anda(p, acabou = false) {
    const r = []; while (this.vez < this.lista.length && (acabou || p > this.lista[this.vez].f + .6)) {
      const v = this.lista[this.vez], d = v.n.reduce((s, n) => s + n.f - n.i, 0), ok = v.n.reduce((s, n) => s + Math.min(n.ok, n.f - n.i), 0), total = Math.round(100 * Math.min(1, ok / d / .8));
      if (total >= 60) this.maiorCombo = Math.max(this.maiorCombo, ++this.combo); else this.combo = 0; this.soma += total * d; this.notas.push(total); r.push({ total, n: this.vez, k: v.k, combo: this.combo }); this.vez++;
    } return r;
  }
  get pontos() { return Math.round(this.soma / this.peso * 10); }
  final() {
    this.anda(1e9, true); const p = this.pontos, melhor = this.notas.length ? this.notas.indexOf(Math.max(...this.notas)) : -1, com = this.N.filter(n => n.m);
    return { pontos: p, estrelas: p >= 850 ? 5 : p >= 700 ? 4 : p >= 500 ? 3 : p >= 280 ? 2 : 1, melhor: this.lista[melhor]?.k ?? -1, melhorNota: this.notas[melhor] || 0, maiorCombo: this.maiorCombo, longa: this.longa, certas: com.length ? Math.round(com.filter(n => n.ok >= (n.f - n.i) * .5).length / com.length * 100) : null, titulo: titulo(p, this), livre: false };
  }
}
