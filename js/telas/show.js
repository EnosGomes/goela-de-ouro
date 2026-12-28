// O show: de 1 a 4 pessoas cantando a mesma música, cada uma com a sua cor, a sua voz na pista e os seus pontos
import { h, $, avisa, tempo } from '../plataforma/tela.js?v=5';
import { guarda, le, telaAcesa, naPrevia, eCelular } from '../plataforma/plataforma.js?v=5';
import { toca, sons, mudaSom } from '../audio/som.js?v=5';
import { NIVEIS, Pontuador } from '../nucleo/pontos.js?v=5';
import { PontuadorNotas, notasDosVersos } from '../nucleo/pontos-notas.js?v=5';
import { midiDe } from '../nucleo/detector.js?v=5';
import { desenhaTrilha } from '../palco/trilha.js?v=5';
import { desenhaPista } from '../palco/pista.js?v=5';
const mostra = d => new Promise(ok => { d.addEventListener('close', () => { d.remove(); ok(d.returnValue); }); document.body.append(d); d.showModal(); });
const espera = ms => new Promise(r => setTimeout(r, ms));
const FALAS = { boa: ['Boa!', 'Afinou a goela!', 'Que voz!', 'Olha ela!'], otima: ['Goela de Ouro!', 'Arrasou!', 'Parou o bairro!', 'Perfeito!'], ruim: ['Tomate!', 'Ai, meu ouvido!', 'Cadê a voz?'] };

export class Show {
  constructor(app) {
    this.app = app; const { cantores } = app; $('s-pausa').onclick = () => this.pausa();
    cantores.addEventListener('caiu', e => { const j = this.j; if (j && ['toca', 'conta'].includes(j.estado) && j.cs.some(x => x.c === e.detail)) this.pausa(`O microfone de ${e.detail.nome} desligou. Ligue de novo ou continue sem ele.`); });
    cantores.addEventListener('voltou', e => { if (this.j?.cs.some(x => x.c === e.detail)) { avisa(`${e.detail.nome} voltou.`); this.vez(this.j.estado === 'toca' ? 'canta' : 'pausa'); } });
    cantores.situacao = t => { const j = this.j; return j && ['toca', 'fecha'].includes(j.estado) ? { p: app.toc.em(t), trechos: j.m.trechos, notas: j.notas, livre: !j.notas && !j.m.trechos.length } : app.tela === 'micros' ? null : { parado: true }; };
    addEventListener('keydown', e => { if (app.tela === 'show' && !document.querySelector('dialog') && e.code === 'KeyV') this.guia(); });
    $('s-guia').onclick = () => this.guia();
  }
  guia() { mudaSom({ comGuia: !sons.comGuia }); this.pintaGuia(); }
  pintaGuia() { const b = $('s-guia'); b.hidden = !this.j?.m.partes?.includes('voz'); b.setAttribute('aria-pressed', sons.comGuia); b.textContent = sons.comGuia ? 'Voz original ligada' : 'Voz original'; }
  quadro(c, q) { // cada som que chega de um microfone
    const j = this.j, x = j && ['toca', 'fecha'].includes(j.estado) && j.cs.find(z => z.c === c); if (!x) return;
    const p = this.app.toc.em(q.t) - c.atraso / 1000; if (!isFinite(p) || c.mudo) { x.voz = 0; return; }
    const r = x.pont.entra(p, q.db, q.f, q.c), o = typeof r === 'object' ? r : { voz: r, m: r && q.c >= .6 ? midiDe(q.f) : 0, certo: r };
    x.voz = o.voz ? Math.min(1, Math.max(.15, (q.db - x.pont.limiar) / 24)) : 0; x.rastro.push({ p, ...o }); if (x.rastro.length > 400) x.rastro.splice(0, 100);
  }
  quem(atuais, um) { // lista de quem canta, com até 4 marcados
    const { cantores } = this.app, cx = h('div', { class: 'escolha' }), sel = new Set(atuais); if (!sel.size) for (const c of cantores.lista) if (c.tipo === 'celular' && c.ligado) sel.add(c); if (!sel.size) { const g = le('cantaram', []); for (const c of cantores.lista) if (g.includes(c.slot)) sel.add(c); if (!sel.size && cantores.lista[0]) sel.add(cantores.lista[0]); } const vistos = new Set(cantores.lista);
    const pinta = () => { for (const c of cantores.lista) if (!vistos.has(c)) { vistos.add(c); sel.add(c); } for (const c of [...sel]) if (!cantores.lista.includes(c)) sel.delete(c);
      cx.replaceChildren(...cantores.lista.map(c => h('label', { style: '--cor:' + c.cor }, h('input', { type: 'checkbox', checked: sel.has(c), onchange: e => { e.target.checked ? sel.add(c) : sel.delete(c); } }), c.nome, h('small', {}, !c.ligado ? 'desligado' : !c.micro ? 'microfone fechado' : c.calibrado ? 'pronto' : 'sem calibrar'))), ...(cantores.lista.length ? [] : [h('p', {}, 'Nenhum microfone ligado.')])); };
    pinta(); cantores.addEventListener('mudou', pinta); return { cx, get sel() { return cantores.lista.filter(c => sel.has(c)); }, poe(c) { vistos.add(c); sel.add(c); pinta(); }, solta: () => cantores.removeEventListener('mudou', pinta) };
  }
  async prepara(m0) {
    const { app } = this; let m; const esp = m0.partes?.includes('voz') ? h('dialog', {}, h('p', {}, 'Abrindo a música...')) : null; if (esp) mostra(esp);
    try { m = await app.abreMusica(m0); } catch (e) { return app.naoAbriu(e); } finally { esp?.close(); }
    const q = this.quem([]), n = h('select', {}, Object.entries(NIVEIS).map(([k, v]) => h('option', { value: k, selected: k === m.nivel }, v.nome))), er = h('p', { role: 'alert', class: 'falta' }), N = m.versos ? notasDosVersos(m.versos) : null;
    const d = h('dialog', {}, h('h2', {}, m.titulo), h('p', { style: 'margin:0' }, 'Quem canta? Pode marcar mais de um.'), q.cx,
      h('div', { class: 'linha esq', style: 'margin:0 0 12px' }, h('button', { class: 'b liso', onclick: () => d.close('micros') }, eCelular() ? 'Ver microfones' : 'Ligar um celular'), naPrevia() ? null : h('button', { class: 'b liso', onclick: async () => { const c = await app.ligaLocal(); if (c) q.poe(c); } }, 'Microfone deste aparelho'), h('button', { class: 'b liso', onclick: () => { const c = app.cantores.teste(); if (c) q.poe(c); } }, 'Cantor de teste')),
      N || m.trechos.length ? h('label', { class: 'campo' }, 'Dificuldade', n) : null, N ? N.some(x => x.m) ? null : h('p', { class: 'fraco' }, 'Este playback não tem a melodia do cantor: os pontos contam o ritmo.') : h('p', { class: 'fraco' }, 'Música sem a IA: pontuação simples. Em Opções, toque em Montar com a IA para ter letra e notas.'), er,
      h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'b forte grande', onclick: () => { const s = q.sel; if (!s.length) er.textContent = 'Marque quem vai cantar.'; else if (s.some(c => !c.ligado || !c.micro)) er.textContent = 'Há um microfone desligado entre os marcados.'; else { app.toc.destrava(); d.close('vai'); } } }, 'Começar')));
    const r = await mostra(d); const s = q.sel; q.solta(); if (r === 'vai') { m.nivel = n.value; guarda('cantaram', s.map(c => c.slot)); this.comeca(m, s); } else { app.toc.para(); if (r === 'micros') app.micros('musicas'); }
  }
  vez(e, x = {}) { for (const z of this.j?.cs || []) this.app.cantores.avisa(z.c, { k: 'vez', e, t: this.j.m.titulo, ...x }); }
  async comeca(m, lista) {
    const { app } = this, notas = m.versos?.length ? notasDosVersos(m.versos).filter(n => n.f > m.inicio && n.i < m.fim).map((n, z) => ({ ...n, z })) : null, op = c => ({ inicio: m.inicio, fim: m.fim, nivel: m.nivel, limiar: c.limiar });
    this.j = { m, notas, estado: 'conta', n: 0, cs: lista.map(c => ({ c, rastro: [], voz: 0, pont: notas ? new PontuadorNotas({ ...op(c), notas, versos: m.versos }) : new Pontuador({ ...op(c), trechos: m.trechos }) })) };
    app.cena.combo = 0; app.cena.peda = []; $('trilha').est = null; telaAcesa(true); $('t-show').classList.toggle('notas', !!notas); $('s-musica').replaceChildren(h('b', {}, m.titulo), h('span', {}, m.cantor || '')); $('grito').textContent = ''; this.placar(); app.letra.abre(m); this.pintaGuia(); app.vai('show'); app.toc.vai(m.inicio); this.vez('vez'); await this.conta();
  }
  placar() { const j = this.j; $('s-placar').replaceChildren(...j.cs.map(x => { x.pe = h('b', {}, '0'); x.ce = h('small', {}, ''); return h('div', { class: 'ficha', style: '--cor:' + x.c.cor }, h('span', {}, x.c.nome), x.pe, x.ce); })); }
  async conta() {
    const { app } = this, j = this.j, vez = ++j.n; j.estado = 'conta'; const ok = () => this.j === j && j.n === vez && j.estado === 'conta';
    for (const n of [3, 2, 1]) { $('conta').textContent = n; toca.conta(); await espera(700); if (!ok()) return; }
    $('conta').textContent = ''; try { await app.toc.toca(); if (!ok()) return app.toc.pausa(); j.estado = 'toca'; this.vez('canta'); } catch { if (this.j === j) this.pausa('O navegador segurou a música. Toque em Continuar.'); }
  }
  async pausa(motivo) {
    const { app } = this, j = this.j; if (!j || !['toca', 'conta'].includes(j.estado)) return; j.estado = 'pausa'; app.toc.pausa(); $('conta').textContent = ''; this.vez('pausa');
    while (this.j === j) {
      const er = h('p', { role: 'alert', class: 'falta' }), li = h('div', { class: 'escolha' }), pinta = () => li.replaceChildren(...j.cs.map(x => h('label', { style: '--cor:' + x.c.cor }, x.c.nome, h('small', {}, x.c.ligado && x.c.micro ? `${x.pont.pontos} pontos` : 'desligado')))); pinta(); app.cantores.addEventListener('mudou', pinta);
      const vivo = () => j.cs.some(x => x.c.ligado && x.c.micro), d = h('dialog', {}, h('h2', {}, 'Pausa'), motivo ? h('p', {}, motivo) : null, li, er,
        h('div', { class: 'linha' }, h('button', { class: 'b forte grande', onclick: () => { if (vivo()) d.close('segue'); else er.textContent = 'Nenhum microfone ligado.'; } }, 'Continuar'), h('button', { class: 'b', onclick: () => d.close('denovo') }, 'Recomeçar'), h('button', { class: 'b', onclick: () => d.close('som') }, 'Som'), h('button', { class: 'b', onclick: () => d.close('sai') }, 'Sair da música')));
      d.addEventListener('cancel', e => { if (!vivo()) e.preventDefault(); }); const r = await mostra(d); app.cantores.removeEventListener('mudou', pinta); motivo = '';
      if (r === 'som') { await app.painelSom(true); this.pintaGuia(); continue; } if (r === 'sai') return this.sai();
      if (r === 'denovo') { const s = j.cs.map(x => x.c).filter(c => c.ligado && c.micro); if (!s.length) { motivo = 'Nenhum microfone ligado.'; continue; } return this.comeca(j.m, s); }
      this.vez('vez'); return this.conta();
    }
  }
  sai() { this.vez('espera'); this.j = null; this.app.toc.para(); telaAcesa(false); this.app.vai('musicas'); }
  grita(tipo) { let f; do f = FALAS[tipo][Math.floor(Math.random() * FALAS[tipo].length)]; while (f === this.ult); this.ult = f; const g = $('grito'); g.textContent = f; g.classList.remove('vai'); void g.offsetWidth; g.classList.add('vai'); }
  desenha(pos) { // devolve o que a cena precisa
    const { app } = this, j = this.j; if (!j) return {}; const p = pos - Math.min(...j.cs.map(x => x.c.atraso)) / 1000; app.letra.anda(p);
    if (j.estado === 'toca') {
      let melhor = null; for (const x of j.cs) {
        for (const t of x.pont.anda(pos - x.c.atraso / 1000)) if (!melhor || t.total > melhor.total) melhor = { ...t, x };
        if (x.pe.textContent !== String(x.pont.pontos)) x.pe.textContent = x.pont.pontos; const c = x.pont.combo > 1 ? `combo ${x.pont.combo}` : ''; if (x.ce.textContent !== c) x.ce.textContent = c;
      }
      if (melhor) { const n = melhor.total >= 85 ? 'otima' : melhor.total >= 60 ? 'boa' : melhor.total < 30 ? 'ruim' : ''; if (n && !(melhor.x.pont.livre && n === 'ruim')) { this.grita(n); if (n === 'ruim') { app.cena.joga('tomate', 2); toca.tomate(); } else { toca.boa(); if (n === 'otima') app.cena.joga('papel', 26); } } }
      app.cena.combo = Math.max(...j.cs.map(x => x.pont.combo)); if (pos >= j.m.fim - .03 || app.toc.acabou) this.acaba();
    } else for (const x of j.cs) x.voz = 0;
    if (j.notas) desenhaPista($('trilha'), { pos: p, notas: j.notas, versos: j.m.versos, cs: j.cs });
    else { const x = j.cs[0]; desenhaTrilha($('trilha'), { pos: p, trechos: j.m.trechos, rastro: x.rastro, cor: x.c.cor, notas: x.pont.livre ? null : x.pont.notas, livre: x.pont.livre }); }
    const v = j.cs.reduce((a, x) => x.voz > a.voz ? x : a, j.cs[0]); return { voz: v.voz, cor: v.c.cor };
  }
  async acaba() {
    const { app } = this, j = this.j; j.estado = 'fecha'; await espera(500); if (this.j !== j) return; app.toc.pausa(); telaAcesa(false);
    const R = j.cs.map(x => ({ x, r: x.pont.final() })).sort((a, b) => b.r.pontos - a.r.pontos); j.estado = 'fim'; const { x, r } = R[0], real = R.filter(z => z.x.c.tipo !== 'teste'), novo = !j.m.demo && real.length && real[0].r.pontos > (j.m.recorde || 0); if (novo) { j.m.recorde = real[0].r.pontos; app.salva(j.m); }
    const l = r.melhor >= 0 && j.m.versos ? j.m.versos[r.melhor]?.t : '';
    $('fim').replaceChildren(h('div', { class: 'est', role: 'img', 'aria-label': `${r.estrelas} de 5 estrelas` }, '★'.repeat(r.estrelas), h('i', {}, '★'.repeat(5 - r.estrelas))), h('h2', {}, R.length > 1 ? `${x.c.nome} venceu` : r.titulo),
      R.length > 1 ? h('ol', { class: 'podio' }, R.map(z => h('li', { style: '--cor:' + z.x.c.cor }, h('b', {}, z.x.c.nome), h('span', {}, z.r.titulo), h('strong', {}, String(z.r.pontos))))) : h('p', {}, h('b', { style: 'color:' + x.c.cor }, x.c.nome), ` fez ${r.pontos} de 1000${novo ? '. Recorde novo!' : ''}`),
      h('p', {}, [r.certas != null ? `${r.certas}% das notas certas` : '', r.melhorNota > 30 && l ? `Melhor verso: ${l}` : '', `Maior combo: ${r.maiorCombo}`].filter(Boolean).join(' · ')),
      h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => { const s = j.cs.map(z => z.c).filter(c => c.ligado && c.micro); if (!s.length) return avisa('Nenhum microfone ligado.'); app.toc.destrava(); this.comeca(j.m, s); } }, 'Cantar de novo'), h('button', { class: 'b', onclick: () => { this.j = null; app.toc.para(); app.vai('musicas'); } }, 'Outra música')));
    app.vai('fim'); toca.palmas(8 + r.estrelas * 14); if (r.estrelas >= 3) app.cena.joga('papel', 40 + r.estrelas * 16); for (const z of R) app.cantores.avisa(z.x.c, { k: 'vez', e: 'fim', t: z.r.titulo, n: z.r.pontos });
  }
}
