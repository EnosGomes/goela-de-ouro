// Tela Sincronia: acertar a letra e as notas sobre a música já extraída
import { h, $, tempo, avisa } from '../plataforma/tela.js?v=6';
import { Letra } from '../palco/letra.js?v=6';
import { desenhaPista } from '../palco/pista.js?v=6';
import { notasDosVersos } from '../nucleo/pontos-notas.js?v=6';
import { NEUTRO, prepara, refaz, encaixaToques } from '../nucleo/sincronia.js?v=6';
import { sons, mudaSom, atrasoSaida } from '../audio/som.js?v=6';
const seg = d => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(2).replace('.', ',')} s`;
export class Sincronizar {
  constructor(app) {
    this.app = app; this.letra = new Letra($('sc-letra')); const c = (id, f) => { $(id).onclick = f; };
    for (const b of document.querySelectorAll('[data-anda]')) b.onclick = () => this.anda(+b.dataset.anda); for (const b of document.querySelectorAll('[data-vel]')) b.onclick = () => this.veloz(+b.dataset.vel);
    $('sc-bate').addEventListener('pointerdown', e => { e.preventDefault(); this.bate(); }); $('sc-bate').addEventListener('contextmenu', e => e.preventDefault());
    c('sc-toca', () => this.alterna()); c('sc-volta', () => this.pula(-8)); c('sc-vai', () => this.pula(8)); c('sc-ant', () => this.escolhe(this.k - 1)); c('sc-prox', () => this.escolhe(this.k + 1));
    c('sc-desfaz', () => { const x = this.des.pop(); if (!x) return avisa('Nada para desfazer.'); this.m.sinc = x.sinc; this.toques = x.toques; this.muda(); }); c('sc-zera', () => { this.lembra(); this.m.sinc = { ...NEUTRO }; this.toques = []; this.muda(); avisa('Voltou ao que a IA extraiu.'); }); c('sc-pronto', () => this.sai());
    addEventListener('keydown', e => { if (app.tela !== 'sinc' || document.querySelector('dialog')) return; const k = e.code; if (k === 'Space') { e.preventDefault(); if (!e.repeat) this.bate(); } else if (k === 'Enter' && e.target === document.body) this.alterna(); else if (k === 'ArrowLeft') this.anda(-.1); else if (k === 'ArrowRight') this.anda(.1); else if (k === 'KeyZ') $('sc-desfaz').click(); else if (k === 'Escape') { e.preventDefault(); this.sai(); } });
  }
  async abre(m, pos = null, volta = null) {
    try { await this.app.abreMusica(m); } catch (e) { return this.app.naoAbriu(e); }
    this.m = prepara(m); this.volta = volta; this.des = []; this.toques = []; this.guia = sons.comGuia; this.vg = sons.guia; if (m.partes?.includes('voz')) mudaSom({ comGuia: true, guia: Math.max(70, this.vg) }, false); // ouvir o cantor ajuda a acertar
    $('sc-titulo').textContent = m.titulo; this.app.vai('sinc'); this.muda(false); const t = pos ?? Math.max(m.inicio, m.versos[0].i - 4); this.app.toc.vai(t); this.perto(t); this.alterna();
  }
  lembra() { this.des.push({ sinc: structuredClone(this.m.sinc), toques: [...this.toques] }); if (this.des.length > 50) this.des.shift(); }
  muda(grava = true) { // refaz os tempos e mostra na hora
    const m = refaz(this.m), s = m.sinc; this.N = notasDosVersos(m.versos); this.letra.abre(m); $('sc-d').textContent = seg(s.d); $('sc-v').textContent = s.a ? 'por verso' : (100 / s.v).toFixed(1).replace('.', ',') + '%';
    const n = this.toques.length; $('sc-conta').textContent = s.a ? `${n} versos presos um por um. A letra desta música anda torta, então cada toque acerta o seu pedaço.` : n ? `${n} ${n === 1 ? 'toque: tudo andou junto' : 'toques: posição e velocidade acertadas'}. ${n < 3 ? 'Bata em mais um verso, lá pelo meio ou fim da música, para acertar a velocidade.' : ''}` : 'Ouça e bata no botão bem na hora em que o cantor começar o verso mostrado.';
    if (grava) { clearTimeout(this.tg); this.tg = setTimeout(() => this.app.salva(m), 400); }
  }
  anda(s) { this.lembra(); this.m.sinc = { ...this.m.sinc, d: Math.round((this.m.sinc.d + s) * 1000) / 1000 }; this.muda(); }
  veloz(p) { if (this.m.sinc.a) return avisa('Os versos estão presos um por um. Use Voltar ao original para mexer na velocidade.'); this.lembra(); this.m.sinc = { ...this.m.sinc, v: Math.max(.7, Math.min(1.4, Math.round((this.m.sinc.v + p) * 1e4) / 1e4)) }; this.muda(); }
  alterna() { const { toc } = this.app; toc.tocando ? toc.pausa() : (toc.pos >= this.m.fim - .1 && toc.vai(this.m.inicio), toc.toca().catch(() => avisa('Toque em Tocar de novo.'))); }
  pula(s) { const t = Math.max(this.m.inicio, Math.min(this.m.fim - 1, this.app.toc.pos + s)); this.app.toc.vai(t); this.perto(t); }
  perto(t) { const V = this.m.versos; let k = V.findIndex(v => v.i > t - .3); this.escolhe(k < 0 ? V.length - 1 : k); }
  escolhe(k) { const V = this.m.versos; this.k = Math.max(0, Math.min(V.length - 1, k)); this.trocou = performance.now(); $('sc-verso').textContent = V[this.k].t; $('sc-n').textContent = `Verso ${this.k + 1} de ${V.length}`; }
  bate() {
    const { toc } = this.app; if (!toc.tocando) return this.alterna(); this.lembra(); const V0 = this.m.versos0, t = toc.pos - atrasoSaida() - .07; // desconta a reação da mão
    this.toques = this.toques.filter(x => x[0] !== V0[this.k].i); this.toques.push([V0[this.k].i, t]); this.m.sinc = encaixaToques(this.toques, V0[0].i); this.muda(); const b = $('sc-bate'); b.classList.remove('vai'); void b.offsetWidth; b.classList.add('vai'); this.escolhe(this.k + 1);
  }
  quadro(pos) {
    const m = this.m; if (!m) return; const { toc } = this.app, p = pos - atrasoSaida(); if (pos >= m.fim && toc.tocando) toc.pausa(); $('sc-toca').textContent = toc.tocando ? 'Pausar' : 'Tocar'; $('sc-tempo').textContent = tempo(p);
    // se a pessoa não bateu e o verso já passou, segue para o próximo
    const v = m.versos[this.k], prox = m.versos[this.k + 1]; if (toc.tocando && prox && p > Math.max(v.i + 2.5, prox.i - .8) && performance.now() - this.trocou > 1500) this.escolhe(this.k + 1);
    this.letra.anda(p); desenhaPista($('sc-pista'), { pos: p, notas: this.N, versos: m.versos, cs: [] });
  }
  sai() { const { app } = this, m = this.m, t = app.toc.pos; app.toc.para(); mudaSom({ comGuia: this.guia, guia: this.vg }); clearTimeout(this.tg); app.salva(m); this.m = null; app.vai('musicas'); if (this.volta) this.volta(m, t); }
}
