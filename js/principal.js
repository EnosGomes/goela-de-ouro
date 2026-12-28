import { h, $, tempo, leTempo, tamanho, avisa, pergunta } from './plataforma/tela.js?v=3';
import { guarda, le, temMicrofone, telaAcesa, pedeGuardar, espaco, eCelular, naPrevia, comoLiberar } from './plataforma/plataforma.js?v=3';
import { sons, mudaSom, ligaSom, toca, canal, ac } from './audio/som.js?v=3';
import { Tocador } from './audio/tocador.js?v=3';
import { fazDemo } from './audio/demo.js?v=3';
import { NIVEIS, Pontuador } from './nucleo/pontos.js?v=3';
import { nomeNota, midiDe } from './nucleo/detector.js?v=3';
import { Cantores } from './palco/cantores.js?v=3';
import { calibra } from './palco/calibra.js?v=3';
import { Cena } from './palco/cena.js?v=3';
import { desenhaTrilha } from './palco/trilha.js?v=3';
import { Letra } from './palco/letra.js?v=3';
import { Marcador } from './editor/marcar.js?v=3';
import * as banco from './biblioteca/banco.js?v=3';
import { leTudo, LIMITE, LIMITE_MB } from './biblioteca/leitura.js?v=3';
import { atualiza } from './plataforma/atualiza.js?v=3';
import { JOGO } from './versao.js?v=3';
import { leArquivo, nomeDoArquivo, reduzCapa } from './biblioteca/arquivo.js?v=3';

const video = $('video'), toc = new Tocador(video), cena = new Cena($('cena')), letra = new Letra($('letra')), cantores = new Cantores();
let tela = 'menu', musicas = [], jogo = null, voltaDosMicros = 'menu', soFav = false, ouvinte = null, demo = null;

/* telas */
function vai(nome) {
  tela = nome; for (const t of document.querySelectorAll('.tela')) t.hidden = t.id !== 't-' + nome;
  if (nome === 'musicas') lista(); if (nome === 'micros') pintaMicros();
  $('cena').hidden = nome === 'musicas' || nome === 'micros';
}
addEventListener('pointerdown', () => ligaSom(), true); addEventListener('keydown', () => ligaSom(), true);
addEventListener('click', e => { if (e.target.closest('.b')) toca.clique(); }, true);
$('i-cantar').onclick = () => vai('musicas'); $('i-micros').onclick = () => micros('menu'); $('i-som').onclick = () => painelSom();
$('b-micros').onclick = () => micros('musicas'); $('mi-volta').onclick = () => vai(voltaDosMicros); document.querySelector('[data-volta]').onclick = () => vai('menu');
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog')) return; e.preventDefault(); // senão o mesmo Esc fecha a pausa que acabou de abrir
  if (tela === 'show') pausa(); else if (tela === 'musicas') vai('menu'); else if (tela === 'micros') vai(voltaDosMicros); else if (tela === 'fim') vai('musicas');
});
function micros(de) { voltaDosMicros = de; vai('micros'); if (!eCelular() && !naPrevia() && location.protocol === 'https:' || new URLSearchParams(location.search).has('sinal')) cantores.sala.abre(); }

/* som */
function painelSom(naPausa) {
  const p0 = toc.el.currentTime; if (naPausa) toc.toca().catch(() => {});
  const linha = (nome, q, com) => {
    const s = h('output', {}, ''), r = h('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Volume: ' + nome }), b = h('button', { class: 'b liso' });
    r.value = sons[q]; r.oninput = () => { mudaSom({ [q]: +r.value, [com]: true }); pinta(); }; r.onchange = () => { if (q === 'efeitos') toca.boa(); }; b.onclick = () => { mudaSom({ [com]: !sons[com] }); pinta(); };
    const pinta = () => { s.textContent = sons[q] + '%'; b.textContent = sons[com] ? 'Ligado' : 'Desligado'; b.setAttribute('aria-pressed', sons[com]); dois.textContent = sons.comEfeitos || sons.comMusica ? 'Desligar os dois' : 'Ligar os dois'; }; pintas.push(pinta);
    return h('div', { class: 'som' }, h('span', {}, nome), r, s, b);
  };
  const pintas = [], dois = h('button', { class: 'b', onclick: () => { const v = !(sons.comEfeitos || sons.comMusica); mudaSom({ comEfeitos: v, comMusica: v }); pintas.forEach(f => f()); } });
  const d = h('dialog', {}, h('h2', {}, 'Som'), linha('Efeitos', 'efeitos', 'comEfeitos'), linha('Música', 'musica', 'comMusica'), h('div', { class: 'linha' }, dois, h('button', { class: 'b forte', onclick: () => d.close() }, 'Pronto')));
  pintas.forEach(f => f()); return mostra(d).then(() => { if (naPausa) { toc.pausa(); toc.vai(p0); } });
}
const mostra = d => new Promise(ok => { d.addEventListener('close', () => { d.remove(); ok(d.returnValue); }); document.body.append(d); d.showModal(); });

/* biblioteca */
async function carregaLista() { try { musicas = await banco.todas(); } catch { avisa('Não consegui abrir as músicas guardadas.'); } if (tela === 'musicas') lista(); }
function capa(m) { return m.capa ? h('img', { class: 'capa', src: m.capa, alt: '' }) : h('div', { class: 'capa', style: `background:${['#ffc531', '#ff5a3c', '#38c6d9', '#8fd14f', '#ff8fb0'][[...m.titulo].reduce((s, c) => s + c.charCodeAt(0), 0) % 5]}`, 'aria-hidden': 'true' }, m.titulo[0]?.toUpperCase() || '♪'); }
async function lista() {
  const sem = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = sem($('b-busca').value);
  const v = musicas.filter(m => (!soFav || m.favorita) && sem(m.titulo + ' ' + m.cantor).includes(q)).sort((a, b) => b.favorita - a.favorita || a.titulo.localeCompare(b.titulo, 'pt'));
  const item = m => h('li', {}, capa(m), h('div', {}, h('b', {}, m.titulo), h('small', {}, [m.cantor, m.demo ? '' : (m.formato || m.tipo).toUpperCase(), tempo(m.fim - m.inicio), m.recorde ? `recorde ${m.recorde}` : ''].filter(Boolean).join(' · ')), m.demo ? null : h('small', { class: m.trechos.length ? '' : 'falta' }, m.trechos.length ? `${m.trechos.length} trechos marcados` : 'Falta marcar a hora de cantar')),
    h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => prepara(m) }, 'Cantar'), m.demo ? null : [
      h('button', { class: 'b' + (m.trechos.length ? ' liso' : ''), onclick: () => marca(m) }, 'Hora de cantar'), h('button', { class: 'b liso', onclick: () => edita(m) }, 'Editar'),
      h('button', { class: 'b liso', 'aria-label': (m.favorita ? 'Tirar das favoritas: ' : 'Favoritar: ') + m.titulo, onclick: async () => { m.favorita = !m.favorita; await banco.salva(m); lista(); } }, m.favorita ? '★' : '☆')]));
  $('b-lista').replaceChildren(...(musicas.length ? [] : [h('li', { class: 'vazio', style: 'display:block;border:0' }, h('h2', {}, 'Traga a primeira música'), 'Envie um MP3 ou um MP4 com legenda. Ela fica guardada dentro deste navegador. Para experimentar antes, cante a música de teste.')]), ...v.map(item), ...(q || soFav ? [] : [item({ demo: true, titulo: 'Goela na Tomada', cantor: 'Música de teste', trechos: [], inicio: 0, fim: 44, capa: '' })]));
  if (musicas.length && !v.length) $('b-lista').prepend(h('li', { style: 'display:block;border:0' }, 'Nenhuma música encontrada.'));
  const usado = musicas.reduce((s, m) => s + (m.tam || 0), 0), e = await espaco();
  $('b-espaco').textContent = banco.soMemoria ? 'Este navegador não deixa guardar arquivos aqui: as músicas somem ao fechar a página.' : usado ? `As músicas ocupam ${tamanho(usado)}${e?.quota ? `, e ainda cabem uns ${tamanho(Math.max(0, e.quota - e.usage))}` : ''}. Ficam só neste navegador: limpar os dados dele apaga tudo. Guarde os arquivos originais.` : '';
}
$('b-busca').oninput = lista; $('b-fav').onclick = e => { soFav = !soFav; e.target.setAttribute('aria-pressed', soFav); lista(); };
// limpar só antes de escolher: limpar depois pode soltar o arquivo enquanto ele ainda está sendo lido
$('b-arquivo').onclick = e => { e.target.value = ''; }; $('b-arquivo').onchange = e => envia([...e.target.files]);
const cel = eCelular(), android = /Android/i.test(navigator.userAgent);
if (cel) { $('b-arquivo').multiple = false; if (android) $('b-arquivo').removeAttribute('accept'); $('b-enviar').textContent = `Enviar MP3 ou MP4 (até ${LIMITE_MB} MB)`; }
// outra porta do sistema para escolher o arquivo, quando a primeira entrega vazio
async function outroJeito() {
  if (window.showOpenFilePicker && !naPrevia()) { try { const [a] = await showOpenFilePicker({ multiple: false }); return envia([await a.getFile()]); } catch (e) { if (e.name === 'AbortError') return; } }
  const i = h('input', { type: 'file', accept: 'audio/mpeg,video/mp4' }); i.onchange = () => { envia([...i.files]); i.remove(); }; i.hidden = true; document.body.append(i); i.click();
} $('b-enviar').onkeydown = e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); $('b-arquivo').click(); } };
let arrasta = 0; const t = $('t-musicas');
t.addEventListener('dragenter', e => { e.preventDefault(); arrasta++; $('solte').hidden = false; }); t.addEventListener('dragleave', () => { if (--arrasta <= 0) { arrasta = 0; $('solte').hidden = true; } }); t.addEventListener('drop', e => { arrasta = 0; $('solte').hidden = true; envia([...e.dataTransfer.files]); });
for (const e of ['dragover', 'drop']) addEventListener(e, x => x.preventDefault());
let enviando = false;
async function envia(fs) {
  if (!fs.length || enviando) return; enviando = true; try { await enviaTodos(cel ? fs.slice(0, 1) : fs); } finally { enviando = false; }
}
async function enviaTodos(fs) {
  pedeGuardar(); if (cel) $('b-envios').replaceChildren(); const novas = [];
  for (const [i, f] of fs.entries()) {
    const p = h('p', {}, `Guardando ${i + 1} de ${fs.length}${nomeDoArquivo(f) ? ': ' + nomeDoArquivo(f) : ''}`); $('b-envios').append(p);
    try {
      const grande = () => new Error(`Passa de ${LIMITE_MB} MB, o máximo no celular. Escolha um arquivo menor ou envie só o áudio em MP3.`);
      if (cel && f.size > LIMITE) throw grande();
      const g = cel || !f.size ? await leTudo(f) : f; if (cel && g.size > LIMITE) throw grande();
      const { blob, musica } = await leArquivo(g); if (musicas.some(m => m.tam === g.size && Math.abs(m.dur - musica.dur) < .01)) throw new Error('Esta música já está na lista.');
      if (cel && musicas.length && !await pergunta('Trocar de música?', `No celular cabe 1 música. ${musicas.length === 1 ? `"${musicas[0].titulo}" sai` : `As ${musicas.length} guardadas saem`}, com as marcações, para entrar "${musica.titulo}".`, 'Trocar')) { p.remove(); continue; }
      if (cel) { await banco.troca(musica, blob); if ((await banco.arquivo(musica.id))?.size !== blob.size) throw new Error('O navegador não guardou a música. Feche a aba anônima ou libere espaço e tente de novo.'); musicas = [musica]; } else { await banco.nova(musica, blob); musicas.push(musica); } novas.push(musica); p.remove(); lista();
    } catch (e) {
      p.className = 'erro'; p.textContent = `${nomeDoArquivo(f) || 'Arquivo ' + (i + 1)}: ${/quota|espaco/i.test(e.name + e.message) ? 'não coube. Apague alguma música e tente de novo.' : e.message}`; if (e.semConteudo) p.append(h('br'), 'Toque no botão e, na tela de arquivos, abra o menu ☰, escolha a memória do celular e entre na pasta da música. Evite "Recentes" e "Áudio".', h('br'), h('button', { class: 'b forte', style: 'margin-top:10px', onclick: outroJeito }, 'Escolher de outro jeito'));
      else setTimeout(() => p.remove(), 14000);
    }
  }
  if (novas.length === 1) edita(novas[0], true); else if (novas.length) avisa(`${novas.length} músicas guardadas. Agora marque a hora de cantar em cada uma.`);
}
async function edita(m, nova) {
  const campo = (r, e) => h('label', { class: 'campo' }, r, e), ti = h('input', { value: m.titulo, maxlength: '80' }), ca = h('input', { value: m.cantor, maxlength: '60' }), i = h('input', { value: tempo(m.inicio), inputmode: 'numeric' }), f = h('input', { value: tempo(m.fim), inputmode: 'numeric' });
  const n = h('select', {}, Object.entries(NIVEIS).map(([k, v]) => h('option', { value: k, selected: k === m.nivel }, v.nome))), le_ = h('textarea', { rows: 6, placeholder: 'Um verso por linha' }, m.letra), cp = h('input', { type: 'file', accept: 'image/*' });
  const d = h('dialog', {}, h('h2', {}, nova ? 'Música guardada' : 'Editar música'), campo('Título', ti), campo('Cantor ou banda', ca), h('div', { class: 'par' }, campo('Começa em', i), campo('Termina em', f), campo('Dificuldade', n)),
    m.tipo === 'mp3' ? campo('Letra (opcional). Cada linha vira um trecho na hora de cantar.', le_) : h('p', { class: 'fraco' }, 'A legenda do vídeo aparece inteira no palco.'), campo('Capa (opcional)', cp),
    h('div', { class: 'linha' }, nova ? null : h('button', { class: 'b liso', onclick: () => d.close('apaga') }, 'Apagar'), h('button', { class: 'b', onclick: () => d.close('salva') }, 'Salvar'), h('button', { class: 'b forte', onclick: () => d.close('marca') }, 'Salvar e marcar a hora de cantar')));
  const r = await mostra(d);
  if (r === 'apaga') { if (await pergunta('Apagar música?', `"${m.titulo}" e as marcações dela serão apagadas deste aparelho. Não dá para desfazer.`, 'Apagar')) { await banco.apaga(m.id); musicas = musicas.filter(x => x !== m); lista(); } return; }
  if (!r) return;
  m.titulo = ti.value.trim().slice(0, 80) || m.titulo; m.cantor = ca.value.trim(); m.nivel = n.value; m.letra = le_.value.slice(0, 8000);
  if (i.value !== tempo(m.inicio) || f.value !== tempo(m.fim)) { const a = leTempo(i.value), b = leTempo(f.value); if (a >= 0 && b > a + 5 && a < m.dur) { m.inicio = a; m.fim = b >= Math.round(m.dur) ? m.dur : b; } else avisa('O início e o fim não valeram: use minutos e segundos, como 0:15 e 3:40.'); }
  if (cp.files[0]) { const c = await reduzCapa(cp.files[0]); if (c) m.capa = c; else avisa('Não consegui abrir a imagem da capa.'); }
  try { await banco.salva(m); } catch { avisa('Não consegui salvar. O aparelho pode estar sem espaço.'); } lista(); if (r === 'marca') marca(m);
}
async function abreMusica(m) {
  if (m.demo) { demo ||= await fazDemo(); await toc.carrega(demo.blob); return demo.musica; }
  const b = await banco.arquivo(m.id); if (!b) throw new Error('sumiu'); await toc.carrega(b, m.inicio); return m;
}
const naoAbriu = e => avisa(e.message === 'sumiu' ? 'O arquivo não está mais guardado neste aparelho. Envie de novo.' : 'Não consegui abrir esta música. Tente de novo.');

/* hora de cantar */
const marcador = new Marcador(toc, m => { toc.para(); vai('musicas'); if (m?.trechos.length) prepara(m); });
async function marca(m) { try { await abreMusica(m); } catch (e) { return naoAbriu(e); } marcador.abre(m, Math.min(.3, le('atraso-marcar', .06))); vai('marcar'); }

/* microfones */
const ouve = f => { ouvinte = f; return () => { ouvinte = null; }; };
function pintaMicros() {
  if (tela !== 'micros') return; const s = cantores.sala, q = $('mi-qr'), chave = s.estado + s.codigo; 
  if (q.dataset.k !== chave) {
    q.dataset.k = chave; const u = new URL('microfone.html', location.href.split(/[?#]/)[0]); u.searchParams.set('sala', s.codigo); const sinal = new URLSearchParams(location.search).get('sinal'); if (sinal) u.searchParams.set('sinal', sinal);
    if (naPrevia()) q.replaceChildren(h('h2', {}, 'Celular como microfone'), h('p', {}, 'Só funciona no site publicado, com https. Aqui na prévia, use o Cantor de teste para ver o jogo andando.'));
    else if (eCelular()) q.replaceChildren(h('h2', {}, 'Neste celular'), h('p', {}, 'Ligue o microfone ao lado e use fone de ouvido, para ele não ouvir a música. Para usar celulares como microfone, abra o jogo em um computador.'));
    else if (s.estado === 'aberta') {
      const c = window.qrcode(0, 'M'); c.addData(u.href); c.make(); const n = c.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (c.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), pa = document.createElementNS(svg.namespaceURI, 'path'); svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code da sala'); svg.setAttribute('shape-rendering', 'crispEdges'); pa.setAttribute('d', p); svg.append(pa); svg.dataset.link = u.href;
      q.replaceChildren(h('div', { class: 'qr' }, svg), h('p', {}, 'Aponte a câmera do celular para o código.'), h('div', { class: 'codigo' }, s.codigo), h('p', { class: 'fraco' }, 'Use o mesmo Wi-Fi do computador. A voz não é gravada: só a nota e o volume chegam aqui.'));
    } else if (s.estado === 'abrindo') q.replaceChildren(h('p', {}, 'Abrindo a sala...'));
    else if (location.protocol !== 'https:' && s.estado === 'fechada') q.replaceChildren(h('h2', {}, 'Celular como microfone'), h('p', {}, 'O celular só deixa usar o microfone em um site com https. Publique o jogo e abra pelo endereço publicado.'));
    else q.replaceChildren(h('p', {}, 'A sala não abriu. Confira a internet.'), h('button', { class: 'b forte', onclick: () => cantores.sala.abre() }, 'Tentar de novo'));
  }
  $('mi-lista').replaceChildren(...cantores.lista.map(c => {
    const barra = h('i'), corte = h('u'), est = h('span', { class: 'fraco' }), v = h('output', {}, c.atraso + ' ms'), r = h('input', { type: 'range', min: '0', max: '600', step: '10', 'aria-label': 'Atraso da caixa de som' }); r.value = c.atraso; r.oninput = () => { c.atraso = +r.value; v.textContent = c.atraso + ' ms'; cantores.guardaAjuste(c); };
    c.ver = () => { barra.style.width = Math.max(0, (c.db + 70) / 70 * 100) + '%'; corte.style.left = (c.limiar + 70) / 70 * 100 + '%'; const n = c.db > c.limiar && c.c > .6 ? nomeNota(midiDe(c.f)) : ''; est.textContent = !c.ligado ? 'Desligado. Abra a página no celular de novo.' : c.mudo ? 'Mudo' : !c.micro ? 'Esperando ligar o microfone' : `${n ? 'Nota ' + n + ' · ' : ''}${c.tipo === 'teste' ? 'voz simulada' : `voz chega em ${Math.round(c.demora)} ms`}${c.calibrado ? '' : ' · falta calibrar'}`; };
    c.ver(); return h('li', { style: '--cor:' + c.cor }, h('div', { class: 'cab' }, h('b', {}, c.nome), h('div', { class: 'linha' }, c.tipo === 'teste' ? null : h('button', { class: 'b' + (c.calibrado ? ' liso' : ' forte'), disabled: !c.micro, onclick: () => fazCalibra(c) }, c.calibrado ? 'Calibrar de novo' : 'Calibrar'), h('button', { class: 'b liso', onclick: () => cantores.tira(c, c.tipo === 'celular') }, 'Tirar'))), h('div', { class: 'vu' }, barra, corte), est, c.tipo === 'teste' ? null : h('div', { class: 'regua' }, 'Atraso da caixa', r, v));
  }), ...(cantores.lista.length ? [] : [h('p', {}, 'Nenhum microfone ligado ainda.')]));
  const tem = x => cantores.lista.some(c => c.tipo === x);
  $('mi-outros').replaceChildren(...[!tem('local') && !naPrevia() && h('button', { class: 'b', onclick: ligaLocal }, 'Usar o microfone deste aparelho'), !tem('teste') && h('button', { class: 'b liso', onclick: () => cantores.teste() }, 'Cantor de teste (voz simulada)')].filter(Boolean));
}
async function ligaLocal() {
  if (!temMicrofone()) { avisa('Este navegador não deixa usar o microfone aqui. Abra o jogo pelo endereço com https.'); return null; }
  try { return await cantores.local(); } catch (e) { avisa(e.name === 'NotFoundError' ? 'Não achei nenhum microfone neste aparelho.' : e.name === 'NotAllowedError' ? comoLiberar() : 'O microfone não ligou. Veja se outro programa está usando.', 9000); return null; }
}
async function fazCalibra(c) {
  let segue = true; const ti = h('h2', {}, 'Calibrar'), tx = h('p', { style: 'font-size:22px;min-height:3em' }), ba = h('progress', { max: 1, value: 0, style: 'width:100%;height:18px;accent-color:#ffc531' }), bt = h('button', { class: 'b', onclick: () => d.close() }, 'Cancelar'), d = h('dialog', {}, ti, tx, ba, h('div', { class: 'linha' }, bt));
  const fim = mostra(d).then(() => { segue = false; }); let ini = 0, dur = 1; const ti_ = setInterval(() => { ba.value = Math.min(1, (performance.now() - ini) / dur); }, 60);
  try {
    const r = await calibra(c, ouve, (a, b, ms) => { ti.textContent = a; tx.textContent = b; ini = performance.now(); dur = ms; cantores.avisa(c, { k: 'diz', t: a, x: b }); }, () => segue); ba.hidden = true; ti.textContent = r.ok ? (r.apertado ? 'Calibrado, com aperto' : 'Calibrado') : 'Não deu certo';
    if (r.ok) { c.limiar = r.limiar; if (r.atraso != null) { c.atraso = r.atraso; guarda('atraso-marcar', r.atraso / 1000); } c.calibrado = true; cantores.guardaAjuste(c); toca.vai(); }
    tx.textContent = !r.ok ? r.texto : (r.apertado ? 'O microfone ouve a caixa quase tão alto quanto você. Baixe a música ou cante com a boca mais perto. ' : '') + (r.atraso != null ? `Atraso da caixa: ${r.atraso} ms.` : 'Não consegui medir o atraso da caixa. Com fone é normal. Se os pontos de ritmo vierem baixos, ajuste o atraso na lista.'); bt.textContent = 'Pronto'; cantores.avisa(c, { k: 'diz', t: ti.textContent, x: '' });
  } catch (e) { if (segue) { ba.hidden = true; ti.textContent = 'Não deu certo'; tx.textContent = 'O microfone parou de mandar som. Veja se ele está ligado e sem mudo.'; bt.textContent = 'Fechar'; } cantores.avisa(c, { k: 'diz', t: '', x: '' }); } finally { clearInterval(ti_); }
  await fim; cantores.avisa(c, { k: 'diz', t: '', x: '' }); pintaMicros();
}
cantores.addEventListener('mudou', pintaMicros);
cantores.addEventListener('caiu', e => { if (jogo?.c === e.detail && ['toca', 'conta'].includes(jogo.estado)) pausa(`O microfone de ${e.detail.nome} desligou. Ligue de novo ou escolha outro.`); });
cantores.addEventListener('voltou', e => { if (jogo?.c === e.detail) { avisa(`${e.detail.nome} voltou.`); vezDele(jogo.estado === 'toca' ? 'canta' : 'pausa'); } });
cantores.aoQuadro = (c, q) => {
  if (ouvinte) ouvinte(c, q); if (jogo?.c !== c || !['toca', 'fecha'].includes(jogo.estado)) return;
  const p = toc.em(q.t) - c.atraso / 1000, voz = !c.mudo && jogo.pont.entra(p, q.db, q.f, q.c); if (!isFinite(p)) return;
  jogo.voz = voz ? Math.min(1, Math.max(.15, (q.db - jogo.pont.limiar) / 24)) : 0; jogo.rastro.push({ p, voz, m: voz && q.c >= .6 ? midiDe(q.f) : 0 }); if (jogo.rastro.length > 400) jogo.rastro.splice(0, 100);
};
cantores.situacao = t => jogo && ['toca', 'fecha'].includes(jogo.estado) ? { p: toc.em(t), trechos: jogo.m.trechos, livre: jogo.pont.livre } : tela === 'micros' ? null : { parado: true };

/* show solo */
function escolhaCantor(atual) {
  const cx = h('div', { class: 'escolha', role: 'radiogroup', 'aria-label': 'Quem canta' }); let sel = atual || cantores.get(le('cantou', 0)) || cantores.lista[0];
  const pinta = () => { if (!cantores.lista.includes(sel)) sel = cantores.lista[0]; cx.replaceChildren(...cantores.lista.map(c => h('label', { style: '--cor:' + c.cor }, h('input', { type: 'radio', name: 'quem', checked: c === sel, onchange: () => { sel = c; } }), c.nome, h('small', {}, !c.ligado ? 'desligado' : !c.micro ? 'microfone fechado' : c.calibrado ? 'pronto' : 'sem calibrar'))), ...(cantores.lista.length ? [] : [h('p', {}, 'Nenhum microfone ligado.')])); };
  pinta(); cantores.addEventListener('mudou', pinta); return { cx, get sel() { return sel; }, set sel(c) { sel = c; pinta(); }, solta: () => cantores.removeEventListener('mudou', pinta) };
}
async function prepara(m0) {
  let m; try { m = await abreMusica(m0); } catch (e) { return naoAbriu(e); }
  const q = escolhaCantor(), n = h('select', {}, Object.entries(NIVEIS).map(([k, v]) => h('option', { value: k, selected: k === m.nivel }, v.nome))), er = h('p', { role: 'alert', style: 'color:var(--ouro);margin:0' });
  const d = h('dialog', {}, h('h2', {}, m.titulo), h('p', { style: 'margin:0' }, 'Quem canta?'), q.cx,
    h('div', { class: 'linha esq', style: 'margin:0 0 12px' }, h('button', { class: 'b liso', onclick: () => d.close('micros') }, eCelular() ? 'Ver microfones' : 'Ligar um celular'), naPrevia() ? null : h('button', { class: 'b liso', onclick: async () => { const c = await ligaLocal(); if (c) q.sel = c; } }, 'Microfone deste aparelho'), h('button', { class: 'b liso', onclick: () => { const c = cantores.teste(); if (c) q.sel = c; } }, 'Cantor de teste')),
    m.trechos.length ? h('label', { class: 'campo' }, 'Dificuldade', n) : h('p', { class: 'fraco' }, 'Pontuação simples: esta música ainda não tem a hora de cantar marcada. Marcando, o ritmo também conta.'), er,
    h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'b forte grande', onclick: () => { if (!q.sel) er.textContent = 'Ligue um microfone primeiro.'; else if (!q.sel.ligado || !q.sel.micro) er.textContent = 'Este microfone está desligado.'; else { toc.destrava(); d.close('vai'); } } }, 'Começar')));
  const r = await mostra(d); q.solta(); if (r === 'vai') { m.nivel = n.value; guarda('cantou', q.sel.slot); comeca(m, q.sel); } else { toc.para(); if (r === 'micros') micros('musicas'); }
}
const espera = ms => new Promise(r => setTimeout(r, ms));
function vezDele(e) { if (jogo) cantores.avisa(jogo.c, { k: 'vez', e, t: jogo.m.titulo }); }
function novoJogo(m, c) { jogo = { m, c, estado: 'conta', rastro: [], voz: 0, n: 0, pont: new Pontuador({ trechos: m.trechos, inicio: m.inicio, fim: m.fim, nivel: m.nivel, limiar: c.limiar }) }; cena.combo = 0; cena.peda = []; }
async function comeca(m, c) {
  novoJogo(m, c); telaAcesa(true); $('s-musica').textContent = m.titulo + (m.cantor ? ' · ' + m.cantor : ''); $('s-nome').style.color = c.cor; $('s-nome').textContent = c.nome; $('s-pontos').textContent = '0'; $('s-combo').textContent = ''; $('grito').textContent = ''; letra.abre(m); vai('show'); toc.vai(m.inicio); vezDele('vez'); await conta();
}
async function conta() {
  const j = jogo, vez = ++j.n; j.estado = 'conta';
  for (const n of [3, 2, 1]) { $('conta').textContent = n; toca.conta(); await espera(750); if (jogo !== j || j.n !== vez || j.estado !== 'conta') return; }
  $('conta').textContent = ''; try { await toc.toca(); if (jogo !== j || j.estado !== 'conta') return toc.pausa(); j.estado = 'toca'; vezDele('canta'); } catch { if (jogo === j) pausa('O navegador segurou a música. Toque em Continuar.'); }
}
async function pausa(motivo) {
  const j = jogo; if (!j || !['toca', 'conta'].includes(j.estado)) return; j.estado = 'pausa'; toc.pausa(); $('conta').textContent = ''; vezDele('pausa');
  while (jogo === j) {
    const q = escolhaCantor(j.c), er = h('p', { role: 'alert', style: 'color:var(--ouro);margin:0' }), d = h('dialog', {}, h('h2', {}, 'Pausa'), motivo ? h('p', {}, motivo) : null, h('p', { style: 'margin:0' }, 'Microfone'), q.cx, er,
      h('div', { class: 'linha' }, h('button', { class: 'b forte grande', onclick: () => { if (!q.sel?.ligado || !q.sel.micro) er.textContent = 'Este microfone está desligado.'; else d.close('segue'); } }, 'Continuar'), h('button', { class: 'b', onclick: () => d.close('denovo') }, 'Recomeçar'), h('button', { class: 'b', onclick: () => d.close('som') }, 'Som'), h('button', { class: 'b', onclick: () => d.close('sai') }, 'Sair da música')));
    d.addEventListener('cancel', e => { if (!q.sel?.ligado || !q.sel.micro) e.preventDefault(); }); const r = await mostra(d); q.solta(); motivo = '';
    if (r === 'som') { await painelSom(true); continue; }
    if (r === 'sai') return sai();
    if (q.sel && q.sel !== j.c) { vezDele('espera'); j.c = q.sel; j.pont.limiar = j.pont.limiarBase = q.sel.limiar; $('s-nome').textContent = q.sel.nome; $('s-nome').style.color = q.sel.cor; }
    if (r === 'denovo') { if (!j.c.ligado) { motivo = 'Escolha um microfone ligado.'; continue; } return comeca(j.m, j.c); }
    vezDele('vez'); return conta();
  }
}
function sai() { vezDele('espera'); jogo = null; toc.para(); telaAcesa(false); vai('musicas'); }
$('s-pausa').onclick = () => pausa();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (tela === 'show') pausa('O jogo parou porque a tela saiu daqui.'); else if (tela === 'marcar') toc.pausa(); } });
const FALAS = { boa: ['Boa!', 'Afinou a goela!', 'Que voz!', 'Olha ela!'], otima: ['Goela de Ouro!', 'Arrasou!', 'Parou o bairro!'], ruim: ['Tomate!', 'Ai, meu ouvido!', 'Cadê a voz?'] };
let ult = ''; function grita(tipo) { let f; do f = FALAS[tipo][Math.floor(Math.random() * FALAS[tipo].length)]; while (f === ult); ult = f; const g = $('grito'); g.textContent = f; g.classList.remove('vai'); void g.offsetWidth; g.classList.add('vai'); }
async function acaba() {
  const j = jogo; j.estado = 'fecha'; await espera(500); if (jogo !== j) return; toc.pausa(); const r = j.pont.final(); j.estado = 'fim'; telaAcesa(false);
  const conta_ = j.c.tipo !== 'teste' && !j.m.demo, novo = conta_ && r.pontos > (j.m.recorde || 0); if (novo) { j.m.recorde = r.pontos; banco.salva(j.m).catch(() => {}); }
  const l = r.melhor >= 0 && !r.livre && j.m.letra ? j.m.letra.split('\n').map(s => s.trim()).filter(Boolean)[r.melhor] : '';
  $('fim').replaceChildren(h('div', { class: 'est', role: 'img', 'aria-label': `${r.estrelas} de 5 estrelas` }, '★'.repeat(r.estrelas), h('i', {}, '★'.repeat(5 - r.estrelas))), h('h2', {}, r.titulo), h('p', {}, h('b', { style: 'color:' + j.c.cor }, j.c.nome), ` fez ${r.pontos} de 1000${novo ? '. Recorde novo!' : ''}`),
    h('p', {}, [r.melhorNota > 30 && l ? `Melhor trecho: ${l}` : r.melhorNota > 30 && !r.livre ? `Melhor trecho: ${tempo(j.m.trechos[r.melhor].i - j.m.inicio)}` : '', `Maior combo: ${r.maiorCombo}`, `Nota mais longa: ${r.longa.toFixed(1).replace('.', ',')} s`].filter(Boolean).join(' · ')),
    r.livre ? h('p', { class: 'fraco' }, 'Pontuação simples, sem ritmo.') : '', h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => { if (!j.c.ligado) return avisa('O microfone está desligado.'); toc.destrava(); comeca(j.m, j.c); } }, 'Cantar de novo'), h('button', { class: 'b', onclick: () => { jogo = null; toc.para(); vai('musicas'); } }, 'Outra música')));
  vai('fim'); toca.palmas(8 + r.estrelas * 14); if (r.estrelas >= 3) cena.joga('papel', 40 + r.estrelas * 16); cantores.avisa(j.c, { k: 'vez', e: 'fim', t: r.titulo, n: r.pontos });
}

/* laço */
let ant = performance.now(); const onda = new Uint8Array(64);
function quadro(agora) {
  requestAnimationFrame(quadro); const dt = Math.min(.25, (agora - ant) / 1000); ant = agora; const pos = toc.bate();
  if (tela === 'micros') { for (const c of cantores.lista) c.ver?.(); return; } if (tela === 'musicas') return;
  const v = $('t-' + tela).querySelector('[data-vao]').getBoundingClientRect(), pe = $('t-' + tela).querySelector('.pe'); cena.mede({ x: v.left, y: v.top, w: v.width, h: v.height }, pe ? pe.getBoundingClientRect().top : innerHeight);
  const mostraV = !!toc.url && video.videoWidth > 0 && (tela === 'show' || tela === 'marcar'); video.hidden = !mostraV;
  if (mostraV) { const r = Math.min(v.width / video.videoWidth, v.height / video.videoHeight), w = video.videoWidth * r, a = video.videoHeight * r; Object.assign(video.style, { width: w + 'px', height: a + 'px', left: v.left + (v.width - w) / 2 + 'px', top: v.top + (v.height - a) / 2 + 'px' }); }
  let som = 0; if (ac && toc.tocando) { canal.escuta.getByteFrequencyData(onda); for (let i = 0; i < 5; i++) som += onda[i] / 1275; }
  if (tela === 'marcar') marcador.quadro();
  if (tela === 'show' && jogo) {
    const j = jogo, p = pos - j.c.atraso / 1000; letra.anda(p);
    if (j.estado === 'toca') {
      for (const t of j.pont.anda(p)) { const nota = t.total >= 85 ? 'otima' : t.total >= 60 ? 'boa' : t.total < 35 ? 'ruim' : ''; if (nota && (!j.pont.livre || nota !== 'ruim')) { grita(nota); if (nota === 'ruim') { cena.joga('tomate', 2); toca.tomate(); } else { toca.boa(); if (nota === 'otima') cena.joga('papel', 26); } } }
      $('s-pontos').textContent = j.pont.pontos; $('s-combo').textContent = j.pont.combo > 1 ? `combo de ${j.pont.combo}` : j.pont.livre ? 'pontuação simples' : ''; cena.combo = j.pont.combo; if (pos >= j.m.fim - .03 || toc.acabou) acaba();
    }
    desenhaTrilha($('trilha'), { pos: p, trechos: j.m.trechos, rastro: j.rastro, cor: j.c.cor, notas: j.pont.livre ? null : j.pont.notas, livre: j.pont.livre });
    if (j.estado !== 'toca') j.voz = 0;
  }
  cena.desenha(dt, { voz: tela === 'show' && jogo ? jogo.voz : tela === 'menu' || tela === 'fim' ? .32 + .3 * Math.sin(agora / 420) * Math.sin(agora / 1300) : 0, som, cor: jogo?.c.cor, campainha: tela === 'menu' });
}
addEventListener('error', e => { if (e.message) console.warn('erro', e.message); });
$('versao').textContent = 'versão ' + JOGO; atualiza();
carregaLista(); vai('menu'); requestAnimationFrame(quadro);
