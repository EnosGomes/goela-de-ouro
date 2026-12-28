// Hora de cantar: segura enquanto canta, solta na pausa. Cada vez que segura vira um trecho.
import { h, $, tempo, avisa } from '../plataforma/tela.js?v=3';
import { salva } from '../biblioteca/banco.js?v=3';
import { versos } from '../palco/letra.js?v=3';
export class Marcador {
  constructor(tocador, volta) {
    this.toc = tocador; this.volta = volta; this.des = [];
    const s = $('segura'), solta = e => { if (this.apertou != null) this.solta(); };
    s.addEventListener('pointerdown', e => { e.preventDefault(); try { s.setPointerCapture(e.pointerId); } catch {} this.aperta(); }); for (const e of ['pointerup', 'pointercancel']) s.addEventListener(e, solta);
    s.addEventListener('contextmenu', e => e.preventDefault());
    $('m-toca').onclick = () => this.alterna(); $('m-volta').onclick = () => this.pula(-4); $('m-inicio').onclick = () => { this.toc.vai(this.m.inicio); };
    $('m-desfaz').onclick = () => this.desfaz(); $('m-limpa').onclick = () => { if (this.m.trechos.length) { this.lembra(); this.m.trechos = []; this.grava(); avisa('Marcações apagadas. Desfazer traz de volta.'); } };
    $('m-vel').onclick = () => { const v = this.toc.vel === 1 ? .75 : 1; this.toc.velocidade(v); $('m-vel').textContent = v === 1 ? 'Velocidade 1x' : 'Velocidade 0,75x'; };
    $('m-antes').onclick = () => this.desloca(-.05); $('m-depois').onclick = () => this.desloca(.05); $('m-pronto').onclick = () => this.sai();
    const l = $('linha'); l.addEventListener('pointerdown', e => { const r = l.getBoundingClientRect(); this.toc.vai(this.m.inicio + (e.clientX - r.left) / r.width * (this.m.fim - this.m.inicio)); });
    addEventListener('keydown', e => { if (!this.m || $('t-marcar').hidden || e.target.closest?.('dialog')) return; const k = e.code;
      if (k === 'Space') { e.preventDefault(); if (!e.repeat) this.aperta(); } else if (k === 'Enter' && e.target === document.body) this.alterna(); else if (k === 'ArrowLeft') this.pula(-4); else if (k === 'ArrowRight') this.pula(4); else if (k === 'KeyZ') this.desfaz(); else if (k === 'Escape') this.sai(); });
    addEventListener('keyup', e => { if (this.m && e.code === 'Space') { e.preventDefault(); solta(); } }); addEventListener('blur', solta);
  }
  abre(m, atraso) { this.m = m; this.at = atraso; this.des = []; this.apertou = null; $('m-titulo').textContent = m.titulo; $('m-vel').textContent = 'Velocidade 1x'; }
  alterna() { this.toc.tocando ? this.toc.pausa() : (this.toc.pos >= this.m.fim - .1 && this.toc.vai(this.m.inicio), this.toc.toca().catch(() => avisa('O navegador não deixou tocar. Toque de novo.'))); }
  pula(s) { this.apertou = null; this.toc.vai(Math.min(this.m.fim, Math.max(this.m.inicio, this.toc.pos + s))); }
  lembra() { this.des.push(JSON.stringify(this.m.trechos)); if (this.des.length > 60) this.des.shift(); }
  desfaz() { if (this.des.length) { this.m.trechos = JSON.parse(this.des.pop()); this.grava(); } }
  desloca(s) { if (!this.m.trechos.length) return avisa('Marque um trecho primeiro.'); this.lembra(); this.m.trechos = this.m.trechos.map(t => ({ i: +Math.max(0, t.i + s).toFixed(3), f: +(t.f + s).toFixed(3) })); this.grava(); avisa(`Todas as marcas andaram ${Math.abs(s * 1000)} ms ${s < 0 ? 'para trás' : 'para a frente'}.`); }
  aperta() { if (this.apertou != null) return; if (!this.toc.tocando) { this.alterna(); return; } this.apertou = Math.max(this.m.inicio, this.toc.pos - this.at); }
  solta() {
    const i = this.apertou, f = Math.min(this.m.fim, this.toc.pos - this.at); this.apertou = null; if (i == null || f - i < .2) return; this.lembra();
    // o novo passa por cima do que já existia ali
    const novos = []; for (const t of this.m.trechos) { if (t.f <= i || t.i >= f) novos.push(t); else { if (i - t.i > .3) novos.push({ i: t.i, f: i - .05 }); if (t.f - f > .3) novos.push({ i: f + .05, f: t.f }); } }
    novos.push({ i: +i.toFixed(3), f: +f.toFixed(3) }); this.m.trechos = novos.sort((a, b) => a.i - b.i); this.grava();
  }
  grava() { if (!this.m.demo) salva(this.m).catch(() => avisa('Não consegui guardar as marcas. O aparelho pode estar sem espaço.')); }
  sai() { this.apertou = null; this.toc.pausa(); const m = this.m; this.m = null; this.volta(m); }
  quadro() {
    const m = this.m; if (!m) return; const p = this.toc.pos, dur = m.fim - m.inicio; if (p >= m.fim && this.toc.tocando) { if (this.apertou != null) this.solta(); this.toc.pausa(); }
    $('m-toca').textContent = this.toc.tocando ? 'Pausar' : 'Tocar'; $('m-tempo').textContent = `${tempo(p - m.inicio)} de ${tempo(dur)}`; $('segura').classList.toggle('on', this.apertou != null);
    const l = $('linha'), w = l.clientWidth, H = l.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (l.width !== Math.round(w * d)) { l.width = Math.round(w * d); l.height = Math.round(H * d); }
    const g = l.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, H); const x = s => (s - m.inicio) / dur * w;
    g.fillStyle = '#ffc531'; for (const t of m.trechos) g.fillRect(x(t.i), 10, Math.max(2, x(t.f) - x(t.i)), H - 20); if (this.apertou != null) { g.fillStyle = '#ff5a3c'; g.fillRect(x(this.apertou), 10, Math.max(2, x(p) - x(this.apertou)), H - 20); }
    g.fillStyle = '#fff1d6'; g.fillRect(x(p) - 1.5, 0, 3, H);
    const v = versos(m), n = m.trechos.length, k = this.apertou != null ? m.trechos.filter(t => t.i < this.apertou).length : m.trechos.filter(t => t.f < p).length;
    $('m-conta').textContent = n ? `${n} ${n === 1 ? 'trecho marcado' : 'trechos marcados'}${v.length ? ` de ${v.length} versos` : ''}` : v.length ? `Nenhum trecho marcado. São ${v.length} versos: segure uma vez em cada um.` : 'Nenhum trecho marcado ainda.';
    const lt = $('m-letra'); lt.hidden = m.tipo === 'mp4'; const tx = v.length ? [v[k] || 'Fim da letra', v[k + 1] || ''] : ['Ouça e segure quando a voz entrar', '']; if (lt.dataset.t !== tx.join('|')) { lt.dataset.t = tx.join('|'); lt.replaceChildren(h('strong', {}, tx[0]), h('span', {}, tx[1])); }
  }
}
