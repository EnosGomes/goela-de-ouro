// Letra no palco. Cada verso fica preso ao trecho de mesmo número.
import { h } from '../plataforma/tela.js?v=3';
export const versos = m => (m.letra || '').split('\n').map(s => s.trim()).filter(Boolean);
export class Letra {
  constructor(el) { this.el = el; }
  abre(m) { this.m = m; this.v = versos(m); this.k = null; this.el.className = 'letra'; this.el.hidden = m.tipo === 'mp4'; this.el.replaceChildren(); this.modo = !this.v.length ? 'titulo' : m.trechos.length ? 'verso' : 'rolo';
    if (this.modo === 'titulo') this.el.append(m.capa ? h('img', { src: m.capa, alt: '' }) : '', h('strong', {}, m.titulo), h('span', {}, m.cantor || ''));
    if (this.modo === 'rolo') { this.el.className = 'letra rolo'; this.rolo = h('div', {}, this.v.map(x => h('p', {}, x))); this.el.append(this.rolo); }
    if (this.modo === 'verso') { this.a = h('strong', {}); this.b = h('span', {}); this.c = h('i', { 'aria-hidden': 'true' }); this.el.append(this.c, this.a, this.b); } }
  anda(p) {
    const m = this.m; if (!m || this.el.hidden) return;
    if (this.modo === 'rolo') { const q = (p - m.inicio) / (m.fim - m.inicio); this.rolo.style.transform = `translateY(${this.el.clientHeight * .45 - Math.max(0, Math.min(1, q)) * this.rolo.scrollHeight}px)`; return; }
    if (this.modo !== 'verso') return;
    let k = m.trechos.findIndex(t => p < t.f + .15); if (k < 0) k = m.trechos.length; const t = m.trechos[k];
    if (k !== this.k) { this.k = k; this.a.textContent = this.v[k] || (t ? '♪' : ''); this.b.textContent = this.v[k + 1] || ''; }
    this.a.style.setProperty('--q', (t ? Math.max(0, Math.min(1, (p - t.i) / (t.f - t.i))) * 100 : 100) + '%');
    const falta = t ? t.i - p : 0; this.c.textContent = falta > .1 && falta <= 3 ? '●'.repeat(Math.ceil(falta)) : '';
  }
}
