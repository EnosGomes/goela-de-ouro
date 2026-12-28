// Letra no palco. Com a IA, cada palavra acende na hora em que é cantada.
import { h } from '../plataforma/tela.js?v=5';
export const versos = m => (m.letra || '').split('\n').map(s => s.trim()).filter(Boolean);
export class Letra {
  constructor(el) { this.el = el; }
  abre(m) {
    this.m = m; this.v = versos(m); this.k = null; const V = m.versos, temV = m.partes?.includes('video') || m.tipo === 'mp4'; this.el.className = 'letra' + (V && temV ? ' sobre' : ''); this.el.hidden = m.legenda || (!V && m.tipo === 'mp4'); this.el.replaceChildren();
    this.modo = V ? 'palavra' : !this.v.length ? 'titulo' : m.trechos.length ? 'verso' : 'rolo';
    if (this.modo === 'titulo') this.el.append(m.capa ? h('img', { src: m.capa, alt: '' }) : '', h('strong', {}, m.titulo), h('span', {}, m.cantor || ''));
    if (this.modo === 'rolo') { this.el.classList.add('rolo'); this.rolo = h('div', {}, this.v.map(x => h('p', {}, x))); this.el.append(this.rolo); }
    if (this.modo === 'verso' || V) { this.a = h('strong', {}); this.b = h('span', {}); this.c = h('i', { 'aria-hidden': 'true' }); this.el.append(this.c, this.a, this.b); }
  }
  anda(p) {
    const m = this.m; if (!m || this.el.hidden) return;
    if (this.modo === 'palavra') {
      const V = m.versos; let k = V.findIndex((v, q) => p < v.f + Math.min(.5, Math.max(.05, ((V[q + 1]?.i ?? 1e9) - v.f) / 2))); if (k < 0) k = V.length; const v = V[k], falta = v ? v.i - p : 0;
      if (k !== this.k) {
        this.k = k; this.w = []; this.a.replaceChildren(); if (v) { const T = v.t.split(' '); let u = null, n = 0; for (const s of v.s) { if (!u) { u = { s: [], el: h('b', {}, T[n++] || s[0]) }; this.w.push(u); if (n > 1) this.a.append(' '); this.a.append(u.el); } u.s.push(s); if (s[1]) u = null; } } this.b.textContent = V[k + 1] && V[k + 1].i - (v?.f ?? 0) < 12 ? V[k + 1].t : '';
        this.a.classList.toggle('longo', (v?.t.length || 0) > 27);
      }
      this.a.style.opacity = falta > 6 ? 0 : 1; this.b.style.opacity = falta > 6 ? 0 : ''; this.c.textContent = falta > .1 && falta <= 4 && (k === 0 || v.i - V[k - 1].f > 3) ? '●'.repeat(Math.ceil(falta)) : '';
      for (const w of this.w) { const t = w.s.reduce((a, s) => a + s[0].length, 0); let q = 0; for (const s of w.s) q += s[0].length / t * Math.max(0, Math.min(1, (p - s[2]) / Math.max(.06, s[3] - s[2]))); if (w.q !== q) { w.q = q; w.el.style.setProperty('--q', q * 100 + '%'); w.el.classList.toggle('on', q > 0 && q < 1); } }
      return;
    }
    if (this.modo === 'rolo') { const q = (p - m.inicio) / (m.fim - m.inicio); this.rolo.style.transform = `translateY(${this.el.clientHeight * .45 - Math.max(0, Math.min(1, q)) * this.rolo.scrollHeight}px)`; return; }
    if (this.modo !== 'verso') return; let k = m.trechos.findIndex(t => p < t.f + .15); if (k < 0) k = m.trechos.length; const t = m.trechos[k];
    if (k !== this.k) { this.k = k; this.a.replaceChildren(h('b', {}, this.v[k] || (t ? '♪' : ''))); this.b.textContent = this.v[k + 1] || ''; }
    this.a.firstChild.style.setProperty('--q', (t ? Math.max(0, Math.min(1, (p - t.i) / (t.f - t.i))) * 100 : 100) + '%'); const falta = t ? t.i - p : 0; this.c.textContent = falta > .1 && falta <= 3 ? '●'.repeat(Math.ceil(falta)) : '';
  }
}
