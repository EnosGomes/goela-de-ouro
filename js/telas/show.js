// O show: de 1 a 4 pessoas cantando a mesma música, cada uma com a sua cor, a sua voz na pista e os seus pontos
import { h, $, avisa, tempo } from '../plataforma/tela.js?v=6';
import { guarda, le, telaAcesa, naPrevia, eCelular } from '../plataforma/plataforma.js?v=6';
import { toca, sons, mudaSom, atrasoSaida } from '../audio/som.js?v=6';
import { prepara as preparaSinc, refaz as refazSinc } from '../nucleo/sincronia.js?v=6';
import { NIVEIS, Pontuador } from '../nucleo/pontos.js?v=6';
import { PontuadorNotas, notasDosVersos } from '../nucleo/pontos-notas.js?v=6';
import { midiDe } from '../nucleo/detector.js?v=6';
import { desenhaTrilha } from '../palco/trilha.js?v=6';
import { desenhaPista } from '../palco/pista.js?v=6';
const mostra = d => new Promise(ok => { d.addEventListener('close', () => { d.remove(); ok(d.returnValue); }); document.body.append(d); d.showModal(); });
const espera = ms => new Promise(r => setTimeout(r, ms));
const DEGRAUS = [[50, 'LENDA!'], [30, 'GOELA DE OURO!'], [20, 'PEGANDO FOGO!'], [10, 'QUENTE!'], [5, 'BOA!']], ptBR = n => Math.round(n).toLocaleString('pt-BR');
const FALAS = { boa: ['Boa!', 'Afinou a goela!', 'Que voz!', 'Olha ela!'], otima: ['Goela de Ouro!', 'Arrasou!', 'Parou o bairro!', 'Perfeito!'], ruim: ['Tomate!', 'Ai, meu ouvido!', 'Cadê a voz?'] };

export const recorde = m => (m.recorde || 0) <= 1000 ? (m.recorde || 0) * 10 : m.recorde; // até a versão 5 os pontos iam até 1000
export class Show {
  constructor(app) {
    this.app = app; const { cantores } = app; $('s-pausa').onclick = () => this.pausa();
    cantores.addEventListener('caiu', e => { const j = this.j; if (j && ['toca', 'conta'].includes(j.estado) && j.cs.some(x => x.c === e.detail)) this.pausa(`O microfone de ${e.detail.nome} desligou. Ligue de novo ou continue sem ele.`); });
    cantores.addEventListener('voltou', e => { if (this.j?.cs.some(x => x.c === e.detail)) { avisa(`${e.detail.nome} voltou.`); this.vez(this.j.estado === 'toca' ? 'canta' : 'pausa'); } });
    cantores.situacao = t => { const j = this.j; return j && ['toca', 'fecha'].includes(j.estado) ? { p: app.toc.em(t), trechos: j.m.trechos, notas: j.notas, livre: !j.notas && !j.m.trechos.length } : app.tela === 'micros' ? null : { parado: true }; };
    addEventListener('keydown', e => { if (app.tela !== 'show' || document.querySelector('dialog')) return; if (e.code === 'KeyV') this.guia(); else if (e.key === '[' || e.code === 'ArrowLeft') this.empurra(-.1); else if (e.key === ']' || e.code === 'ArrowRight') this.empurra(.1); });
    $('s-antes').onclick = () => this.empurra(-.1); $('s-depois').onclick = () => this.empurra(.1);
    $('s-guia').onclick = () => this.guia();
  }
  guia() { mudaSom({ comGuia: !sons.comGuia }); this.pintaGuia(); }
  // letra adiantada ou atrasada: acerta sem parar a música, e fica guardado
  empurra(s) {
    const j = this.j; if (!j?.notas || j.estado === 'fecha') return; preparaSinc(j.m); j.m.sinc.d = Math.round((j.m.sinc.d + s) * 1000) / 1000; refazSinc(j.m); const L = new Set([...j.notas, ...j.cs.flatMap(x => x.pont.N)]); for (const n of L) { n.i += s; n.f += s; for (const a of n.a || []) { a[0] += s; a[1] += s; } }
    this.app.letra.m = j.m; this.app.letra.k = null; clearTimeout(this.te); this.te = setTimeout(() => this.app.salva(j.m), 600); avisa(`Letra ${s < 0 ? 'mais cedo' : 'mais tarde'}. Ajuste total: ${j.m.sinc.d > 0 ? '+' : j.m.sinc.d < 0 ? '−' : ''}${Math.abs(j.m.sinc.d).toFixed(1).replace('.', ',')} s`, 1600);
  }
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
    app.cena.combo = 0; app.cena.peda = []; $('trilha').est = null; telaAcesa(true); $('t-show').classList.toggle('notas', !!notas); $('t-show').classList.toggle('varios', lista.length > 1); $('s-ajuste').hidden = !notas; $('s-musica').replaceChildren(h('b', {}, m.titulo), h('span', {}, m.cantor || '')); $('grito').textContent = ''; $('faixa').textContent = ''; this.placar(); app.letra.abre(m); this.pintaGuia(); app.vai('show'); app.toc.vai(m.inicio); this.vez('vez'); await this.conta();
  }
  // um cartão por pessoa, dos dois lados da boca. Cantando sozinho, o combo ganha o lado direito só para ele
  placar() {
    const j = this.j, L = [$('s-esq'), $('s-dir')]; for (const l of L) l.replaceChildren(); const so = j.cs.length === 1;
    j.cs.forEach((x, k) => {
      x.mostra = 0; x.combo = 0; x.pe = h('b', { class: 'pontos' }, '0'); x.barra = h('i'); x.cn = h('b', {}, ''); x.ct = h('span', {}, 'combo'); x.cx = h('div', { class: 'combo', hidden: true }, x.cn, x.ct); x.ganho = h('em', { class: 'ganho', 'aria-hidden': 'true' });
      const f = h('div', { class: 'cartao', style: '--cor:' + x.c.cor }, h('span', { class: 'quem' }, x.c.nome), h('div', { class: 'valor' }, x.pe, x.ganho), h('div', { class: 'barra5' }, x.barra, [28, 50, 70, 85].map(p => h('u', { style: `left:${p}%` }))), so ? null : x.cx); L[so ? 0 : k % 2].append(f); if (so) { x.cx.classList.add('gigante'); x.cx.style.setProperty('--cor', x.c.cor); L[1].append(x.cx); }
    });
  }
  bate(el, classe = 'pula') { el.classList.remove(classe); void el.offsetWidth; el.classList.add(classe); }
  // tudo que acontece nota por nota: soma, combo crescendo, fogo, combo perdido
  viva(x, dt, pos) {
    const j = this.j, alvo = x.pont.pontos * (j.notas ? 1 : 10); if (Math.abs(alvo - x.mostra) > .5) { x.mostra += (alvo - x.mostra) * Math.min(1, dt * 9); if (Math.abs(alvo - x.mostra) < 3) x.mostra = alvo; x.pe.textContent = ptBR(x.mostra); x.barra.style.width = Math.min(100, x.mostra / 100) + '%'; }
    const mil = Math.floor(alvo / 1000); if (mil > (x.mil || 0)) { x.mil = mil; this.bate(x.pe, 'brilha'); toca.boa(); }
    const E = x.pont.eventos ? x.pont.eventos.splice(0) : []; if (!x.pont.eventos && x.pont.combo !== x.combo) E.push({ t: x.pont.combo > x.combo ? 'boa' : 'perdeu', combo: x.pont.combo > x.combo ? x.pont.combo : x.combo });
    for (const e of E) {
      if (e.t === 'perdeu') { x.combo = 0; x.cx.hidden = false; x.cn.textContent = 'x' + e.combo; x.ct.textContent = 'perdeu o combo'; x.cx.dataset.n = 0; this.bate(x.cx, 'cai'); clearTimeout(x.tc); x.tc = setTimeout(() => { x.cx.hidden = true; }, 700); continue; }
      x.combo = e.combo; if (e.vale) { x.ganho.textContent = '+' + ptBR(e.vale); this.bate(x.ganho, 'sobe'); const u = x.pops?.[x.pops.length - 1], ag = performance.now(); if (!u || ag - u.h > 420) (x.pops ||= []).push({ p: e.n.f, m: e.n.m, t: e.t, h: ag }); }
      if (e.combo >= 2) { clearTimeout(x.tc); x.cx.hidden = false; x.cx.classList.remove('cai'); x.cn.textContent = 'x' + e.combo; x.ct.textContent = 'combo'; x.cx.dataset.n = DEGRAUS.filter(d => e.combo >= d[0]).length; this.bate(x.cx); }
      const d = DEGRAUS.find(d => d[0] === e.combo) || (e.combo > 50 && e.combo % 25 === 0 ? [e.combo, `${e.combo} NOTAS!`] : null); if (d) { const f = $('faixa'); f.replaceChildren(h('b', {}, d[1]), h('span', {}, `${j.cs.length > 1 ? x.c.nome + ', ' : ''}${e.combo} notas seguidas`)); f.style.setProperty('--cor', x.c.cor); this.bate(f, 'vai'); this.app.cena.joga('papel', 20 + d[0]); toca.vai(); }
      if (e.combo % 5 === 0 || e.combo < 3) this.app.cantores.avisa(x.c, { k: 'combo', n: e.combo });
    }
    if (E.some(e => e.t === 'perdeu')) this.app.cantores.avisa(x.c, { k: 'combo', n: 0 });
  }
  async conta() {
    const { app } = this, j = this.j, vez = ++j.n; j.estado = 'conta'; const ok = () => this.j === j && j.n === vez && j.estado === 'conta';
    for (const n of [3, 2, 1]) { $('conta').textContent = n; toca.conta(); await espera(700); if (!ok()) return; }
    $('conta').textContent = ''; try { await app.toc.toca(); if (!ok()) return app.toc.pausa(); j.estado = 'toca'; this.vez('canta'); } catch { if (this.j === j) this.pausa('O navegador segurou a música. Toque em Continuar.'); }
  }
  async pausa(motivo) {
    const { app } = this, j = this.j; if (!j || !['toca', 'conta'].includes(j.estado)) return; j.estado = 'pausa'; app.toc.pausa(); $('conta').textContent = ''; this.vez('pausa');
    while (this.j === j) {
      const er = h('p', { role: 'alert', class: 'falta' }), li = h('div', { class: 'escolha' }), pinta = () => li.replaceChildren(...j.cs.map(x => h('label', { style: '--cor:' + x.c.cor }, x.c.nome, h('small', {}, x.c.ligado && x.c.micro ? `${ptBR(x.pont.pontos * (j.notas ? 1 : 10))} pontos` : 'desligado')))); pinta(); app.cantores.addEventListener('mudou', pinta);
      const vivo = () => j.cs.some(x => x.c.ligado && x.c.micro), d = h('dialog', {}, h('h2', {}, 'Pausa'), motivo ? h('p', {}, motivo) : null, li, er,
        h('div', { class: 'linha' }, h('button', { class: 'b forte grande', onclick: () => { if (vivo()) d.close('segue'); else er.textContent = 'Nenhum microfone ligado.'; } }, 'Continuar'), h('button', { class: 'b', onclick: () => d.close('denovo') }, 'Recomeçar'), j.m.versos && !j.m.demo ? h('button', { class: 'b', onclick: () => d.close('sinc') }, 'Sincronia da letra') : null, h('button', { class: 'b', onclick: () => d.close('som') }, 'Som'), h('button', { class: 'b', onclick: () => d.close('sai') }, 'Sair da música')));
      if (j.notas) er.before(h('label', { class: 'campo' }, 'Velocidade das barrinhas', h('select', { onchange: e => { this.ritmo = +e.target.value; guarda('pista', this.ritmo); } }, [[.72, 'Devagar'], [1, 'Normal'], [1.4, 'Rápida'], [1.9, 'Muito rápida']].map(([v, t]) => h('option', { value: String(v), selected: v === (this.ritmo || 1) }, t)))));
      d.addEventListener('cancel', e => { if (!vivo()) e.preventDefault(); }); const r = await mostra(d); app.cantores.removeEventListener('mudou', pinta); motivo = '';
      if (r === 'som') { await app.painelSom(true); this.pintaGuia(); continue; } if (r === 'sai') return this.sai(); if (r === 'sinc') { const t = app.toc.pos, cs = j.cs.map(x => x.c); this.vez('pausa'); this.j = null; return app.sincroniza(j.m, Math.max(j.m.inicio, t - 6), m => { const v = cs.filter(c => c.ligado && c.micro); if (v.length) app.abreMusica(m).then(() => { app.toc.destrava(); this.comeca(m, v); }, app.naoAbriu); }); }
      if (r === 'denovo') { const s = j.cs.map(x => x.c).filter(c => c.ligado && c.micro); if (!s.length) { motivo = 'Nenhum microfone ligado.'; continue; } return this.comeca(j.m, s); }
      this.vez('vez'); return this.conta();
    }
  }
  sai() { this.vez('espera'); this.j = null; this.app.toc.para(); telaAcesa(false); this.app.vai('musicas'); }
  grita(tipo) { let f; do f = FALAS[tipo][Math.floor(Math.random() * FALAS[tipo].length)]; while (f === this.ult); this.ult = f; const g = $('grito'); g.textContent = f; g.classList.remove('vai'); void g.offsetWidth; g.classList.add('vai'); }
  desenha(pos, dt = .016) { // devolve o que a cena precisa
    const { app } = this, j = this.j; if (!j) return {}; const p = pos - atrasoSaida(); app.letra.anda(p + .06); // a letra não espera o microfone: acende junto com o som, um tiquinho antes
    if (j.estado === 'toca') {
      let melhor = null; for (const x of j.cs) { for (const t of x.pont.anda(pos - x.c.atraso / 1000)) if (!melhor || t.total > melhor.total) melhor = { ...t, x }; }
      if (melhor) { const n = melhor.total >= 85 ? 'otima' : melhor.total >= 60 ? 'boa' : melhor.total < 25 ? 'ruim' : ''; if (n && !(melhor.x.pont.livre && n === 'ruim')) { this.grita(n); if (n === 'ruim') { app.cena.joga('tomate', 2); toca.tomate(); } else if (n === 'otima') app.cena.joga('papel', 26); } }
      app.cena.combo = Math.max(...j.cs.map(x => j.notas ? Math.floor(x.pont.combo / 3) : x.pont.combo)); if (pos >= j.m.fim - .03 || app.toc.acabou) this.acaba();
    } else for (const x of j.cs) x.voz = 0;
    if (j.estado !== 'fim') for (const x of j.cs) this.viva(x, dt, p);
    if (j.notas) desenhaPista($('trilha'), { pos: p, notas: j.notas, versos: j.m.versos, cs: j.cs, ritmo: this.ritmo ||= le('pista', 1) });
    else { const x = j.cs[0]; desenhaTrilha($('trilha'), { pos: p, trechos: j.m.trechos, rastro: x.rastro, cor: x.c.cor, notas: x.pont.livre ? null : x.pont.notas, livre: x.pont.livre }); }
    const v = j.cs.reduce((a, x) => x.voz > a.voz ? x : a, j.cs[0]); return { voz: v.voz, cor: v.c.cor };
  }
  async acaba() {
    const { app } = this, j = this.j; j.estado = 'fecha'; await espera(500); if (this.j !== j) return; app.toc.pausa(); telaAcesa(false);
    const R = j.cs.map(x => { const r = x.pont.final(); if (!j.notas) r.pontos *= 10; if (x.pont.aj && Math.abs(x.pont.aj) >= .05 && x.c.tipo !== 'teste') { x.c.atraso = Math.max(0, Math.min(800, Math.round(x.c.atraso - x.pont.aj * 1000))); app.cantores.guardaAjuste(x.c); } return { x, r }; }).sort((a, b) => b.r.pontos - a.r.pontos); j.estado = 'fim'; const { x, r } = R[0], real = R.filter(z => z.x.c.tipo !== 'teste'), novo = !j.m.demo && real.length && real[0].r.pontos > recorde(j.m); if (novo) { j.m.recorde = real[0].r.pontos; app.salva(j.m); }
    const l = r.melhor >= 0 && j.m.versos ? j.m.versos[r.melhor]?.t : '';
    $('fim').replaceChildren(h('div', { class: 'est', role: 'img', 'aria-label': `${r.estrelas} de 5 estrelas` }, '★'.repeat(r.estrelas), h('i', {}, '★'.repeat(5 - r.estrelas))), h('h2', {}, R.length > 1 ? `${x.c.nome} venceu` : r.titulo),
      R.length > 1 ? h('ol', { class: 'podio' }, R.map(z => h('li', { style: '--cor:' + z.x.c.cor }, h('b', {}, z.x.c.nome), h('span', {}, z.r.titulo), h('strong', {}, ptBR(z.r.pontos))))) : h('div', { class: 'num', id: 'fim-num' }, '0'), h('p', {}, h('b', { style: 'color:' + x.c.cor }, x.c.nome), novo ? ' bateu o recorde da música!' : ''),
      h('p', {}, [r.certas != null ? `${r.certas}% das notas certas` : '', r.melhorNota > 30 && l ? `Melhor verso: ${l}` : '', `Maior combo: x${r.maiorCombo}`].filter(Boolean).join(' · ')),
      h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => { const s = j.cs.map(z => z.c).filter(c => c.ligado && c.micro); if (!s.length) return avisa('Nenhum microfone ligado.'); app.toc.destrava(); this.comeca(j.m, s); } }, 'Cantar de novo'), h('button', { class: 'b', onclick: () => { this.j = null; app.toc.para(); app.vai('musicas'); } }, 'Outra música')));
    app.vai('fim'); const num = $('fim-num'); if (num) { const t0 = performance.now(), sobe = () => { const q = Math.min(1, (performance.now() - t0) / 1400); num.textContent = ptBR(r.pontos * (1 - (1 - q) ** 3)); if (q < 1 && num.isConnected) requestAnimationFrame(sobe); }; sobe(); } toca.palmas(8 + r.estrelas * 14); if (r.estrelas >= 3) app.cena.joga('papel', 40 + r.estrelas * 16); for (const z of R) app.cantores.avisa(z.x.c, { k: 'vez', e: 'fim', t: z.r.titulo, n: z.r.pontos });
  }
}
