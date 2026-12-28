import { h, $, tempo, leTempo, tamanho, avisa, pergunta } from './plataforma/tela.js?v=6';
import { guarda, le, temMicrofone, pedeGuardar, espaco, eCelular, naPrevia, comoLiberar } from './plataforma/plataforma.js?v=6';
import { atualiza } from './plataforma/atualiza.js?v=6';
import { JOGO } from './versao.js?v=6';
import { sons, mudaSom, ligaSom, toca, canal, ac } from './audio/som.js?v=6';
import { Tocador } from './audio/tocador.js?v=6';
import { fazDemo } from './audio/demo.js?v=6';
import { NIVEIS } from './nucleo/pontos.js?v=6';
import { nomeNota, midiDe } from './nucleo/detector.js?v=6';
import { Cantores } from './palco/cantores.js?v=6';
import { calibra } from './palco/calibra.js?v=6';
import { Cena } from './palco/cena.js?v=6';
import { Letra } from './palco/letra.js?v=6';
import { Marcador } from './editor/marcar.js?v=6';
import * as banco from './biblioteca/banco.js?v=6';
import { reduzCapa } from './biblioteca/arquivo.js?v=6';
import { LIMITE, LIMITE_MB } from './biblioteca/leitura.js?v=6';
import { oferece, recebe, codigoPassa } from './biblioteca/passa.js?v=6';
import { Criar, refazLetra } from './telas/criar.js?v=6';
import { Show, recorde } from './telas/show.js?v=6';
import { Sincronizar } from './telas/sincronizar.js?v=6';
import { aplica, prepara as preparaSinc, refaz as refazSinc } from './nucleo/sincronia.js?v=6';
import { versosSemVoz, corrige } from './ia/letra.js?v=6';

const video = $('video'), toc = new Tocador(video), cena = new Cena($('cena')), letra = new Letra($('letra')), cantores = new Cantores(), cel = eCelular(), android = /Android/i.test(navigator.userAgent);
let tela = 'menu', musicas = [], voltaDosMicros = 'menu', soFav = false, ouvinte = null, demo = null;
const app = { toc, cena, letra, cantores, get tela() { return tela; }, vai, micros, painelSom, abreMusica, naoAbriu, ligaLocal, instala, salva, guardaNova, refaz, pronta, sincroniza: (...a) => sinc.abre(...a) }, show = new Show(app), criar = new Criar(app), sinc = new Sincronizar(app);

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
  if (tela === 'show') show.pausa(); else if (tela === 'musicas') vai('menu'); else if (tela === 'micros') vai(voltaDosMicros); else if (tela === 'fim') vai('musicas');
});
function micros(de) { voltaDosMicros = de; vai('micros'); if (!eCelular() && !naPrevia() && location.protocol === 'https:' || new URLSearchParams(location.search).has('sinal')) cantores.sala.abre(); }

/* som */
function painelSom(naPausa) {
  const p0 = toc.pos; if (naPausa) toc.toca().catch(() => {});
  const linha = (nome, q, com) => {
    const s = h('output', {}, ''), r = h('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Volume: ' + nome }), b = h('button', { class: 'b liso' });
    r.value = sons[q]; r.oninput = () => { mudaSom({ [q]: +r.value, [com]: true }); pinta(); }; r.onchange = () => { if (q === 'efeitos') toca.boa(); }; b.onclick = () => { mudaSom({ [com]: !sons[com] }); pinta(); };
    const pinta = () => { s.textContent = sons[q] + '%'; b.textContent = sons[com] ? 'Ligado' : 'Desligado'; b.setAttribute('aria-pressed', sons[com]); dois.textContent = sons.comEfeitos || sons.comMusica ? 'Desligar tudo' : 'Ligar tudo'; }; pintas.push(pinta);
    return h('div', { class: 'som' }, h('span', {}, nome), r, s, b);
  };
  const pintas = [], dois = h('button', { class: 'b', onclick: () => { const v = !(sons.comEfeitos || sons.comMusica); mudaSom(v ? { comEfeitos: true, comMusica: true } : { comEfeitos: false, comMusica: false, comGuia: false }); pintas.forEach(f => f()); } });
  const d = h('dialog', {}, h('h2', {}, 'Som'), linha('Efeitos', 'efeitos', 'comEfeitos'), linha('Música', 'musica', 'comMusica'), linha('Voz original', 'guia', 'comGuia'), h('div', { class: 'linha' }, dois, h('button', { class: 'b forte', onclick: () => d.close() }, 'Pronto')));
  pintas.forEach(f => f()); return mostra(d).then(() => { if (naPausa) { toc.pausa(); toc.vai(p0); } });
}
const mostra = d => new Promise(ok => { d.addEventListener('close', () => { d.remove(); ok(d.returnValue); }); document.body.append(d); d.showModal(); });

/* biblioteca */
async function carregaLista() { try { musicas = await banco.todas(); } catch { avisa('Não consegui abrir as músicas guardadas.'); } if (tela === 'musicas') lista(); }
function capa(m) { return m.capa ? h('img', { class: 'capa', src: m.capa, alt: '' }) : h('div', { class: 'capa', style: `background:${['#ffc531', '#ff5a3c', '#38c6d9', '#8fd14f', '#ff8fb0'][[...m.titulo].reduce((s, c) => s + c.charCodeAt(0), 0) % 5]}`, 'aria-hidden': 'true' }, m.titulo[0]?.toUpperCase() || '♪'); }
async function lista() {
  const sem = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = sem($('b-busca').value);
  const v = musicas.filter(m => (!soFav || m.favorita) && sem(m.titulo + ' ' + m.cantor).includes(q)).sort((a, b) => b.favorita - a.favorita || a.titulo.localeCompare(b.titulo, 'pt'));
  const estado = m => m.demo ? null : m.versos ? h('small', { class: 'ouro' }, m.versos.some(v => v.s.some(x => x[4].length)) ? 'Letra e notas prontas' : 'Letra pronta') : h('small', { class: 'falta' }, 'Ainda não passou pela IA');
  const item = m => h('li', {}, capa(m), h('div', {}, h('b', {}, m.titulo), h('small', {}, [m.cantor, m.demo ? '' : m.ia?.modo === 'original' ? 'voz retirada' : m.ia ? 'playback' : (m.formato || m.tipo).toUpperCase(), tempo(m.fim - m.inicio), m.recorde ? `recorde ${recorde(m).toLocaleString('pt-BR')}` : ''].filter(Boolean).join(' · ')), estado(m)),
    h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => show.prepara(m) }, 'Cantar'), m.demo ? null : [
      m.versos ? null : h('button', { class: 'b', onclick: () => montaGuardada(m) }, 'Montar com a IA'), h('button', { class: 'b liso', onclick: () => opcoes(m) }, 'Opções'),
      h('button', { class: 'b liso', 'aria-label': (m.favorita ? 'Tirar das favoritas: ' : 'Favoritar: ') + m.titulo, onclick: async () => { m.favorita = !m.favorita; await salva(m); lista(); } }, m.favorita ? '★' : '☆')]));
  $('b-lista').replaceChildren(...(musicas.length ? [] : [h('li', { class: 'vazio', style: 'display:block;border:0' }, 'Nenhuma música ainda. Escolha uma das opções acima, ou cante a música de teste.')]), ...v.map(item), ...(q || soFav ? [] : [item({ demo: true, titulo: 'Goela na Tomada', cantor: 'Música de teste', trechos: [], inicio: 0, fim: 44, capa: '' })]));
  if (musicas.length && !v.length) $('b-lista').prepend(h('li', { style: 'display:block;border:0' }, 'Nenhuma música encontrada.'));
  const usado = musicas.reduce((s, m) => s + (m.tam || 0), 0), e = await espaco();
  $('b-espaco').textContent = banco.soMemoria ? 'Este navegador não deixa guardar arquivos aqui: as músicas somem ao fechar a página.' : usado ? `As músicas ocupam ${tamanho(usado)}${e?.quota ? `, e ainda cabem uns ${tamanho(Math.max(0, e.quota - e.usage))}` : ''}. Ficam só neste navegador: limpar os dados dele apaga tudo. Guarde os arquivos originais.` : '';
}
$('b-busca').oninput = lista; $('b-fav').onclick = e => { soFav = !soFav; e.target.setAttribute('aria-pressed', soFav); lista(); };
$('b-original').onclick = () => { if (podeIA('original')) criar.abre('original'); }; $('b-playback').onclick = () => { if (podeIA('playback')) criar.abre('playback'); };
let arrasta = 0; const t = $('t-musicas');
t.addEventListener('dragenter', e => { e.preventDefault(); arrasta++; $('solte').hidden = false; }); t.addEventListener('dragleave', () => { if (--arrasta <= 0) { arrasta = 0; $('solte').hidden = true; } }); t.addEventListener('drop', e => { arrasta = 0; $('solte').hidden = true; if (podeIA()) recebidos([...e.dataTransfer.files]); });
for (const e of ['dragover', 'drop']) addEventListener(e, x => x.preventDefault());
// instalar o jogo faz ele aparecer no Compartilhar do Android
let convite = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; });
async function instala() { if (!convite) return avisa('No Chrome, toque nos três pontinhos e em "Adicionar à tela inicial" ou "Instalar app".', 9000); convite.prompt(); const r = await convite.userChoice; convite = null; if (r.outcome === 'accepted') avisa('Instalando. Espere o ícone aparecer e compartilhe a música para o Goela.', 9000); }
// o sw.js libera todos os núcleos do processador para a IA; na primeira visita a página recarrega uma vez
if (!naPrevia() && isSecureContext && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { if (crossOriginIsolated) return; let ja = 1; try { ja = sessionStorage.getItem('goela-sw'); sessionStorage.setItem('goela-sw', 1); } catch {} if (!ja && tela === 'menu') setTimeout(() => { if (tela === 'menu') location.reload(); }, 300); }).catch(() => {});
const podeIA = porta => { if (naPrevia()) { avisa('A IA só funciona no site publicado: aqui na prévia os downloads são bloqueados. Cante a música de teste para ver o palco novo.', 8000); return false; } if (!self.crossOriginIsolated && !naPrevia() && navigator.serviceWorker?.controller) { try { if (!sessionStorage.getItem('goela-volta')) { sessionStorage.setItem('goela-volta', porta || 1); location.reload(); return false; } } catch {} } if (typeof WebAssembly === 'object' && window.Worker && window.OfflineAudioContext) { pedeGuardar(); return true; } avisa('Este navegador não roda a IA. Use o Chrome ou o Edge atualizado.'); return false; };
async function recebidos(fs) { if (!fs.length) return; const d = h('dialog', {}, h('h2', {}, 'Que música é essa?'), h('div', { class: 'linha' }, h('button', { class: 'b forte grande', onclick: () => d.close('original') }, 'Original, com o cantor'), h('button', { class: 'b grande', onclick: () => d.close('playback') }, 'Playback'))), r = await mostra(d); if (r) criar.abre(r, fs); }
async function salva(m) { if (m.demo) return; try { await banco.salva(m); } catch { avisa('Não consegui salvar. O aparelho pode estar sem espaço.'); } if (tela === 'musicas') lista(); }
async function guardaNova(m, partes, ja) {
  if (cel && musicas.some(x => x.id !== m.id) && !await pergunta('Trocar de música?', saemTexto(m.titulo), 'Trocar')) return false;
  if (cel) await guardaNoCelular(m, partes); else { await banco.nova(m, partes); musicas = [...musicas.filter(x => x.id !== m.id), m]; } if (tela === 'musicas') lista(); return true;
}
async function pronta(m) { const d = h('dialog', {}, h('h2', {}, 'Karaokê pronto'), h('p', {}, `"${m.titulo}": ${m.versos.length} versos${m.versos.some(v => v.s.some(x => x[4].length)) ? ` e ${m.versos.reduce((s, v) => s + v.s.reduce((q, x) => q + x[4].length, 0), 0)} notas` : ''}.`), m.ia.certeza < .5 && m.ia.colada == null ? h('p', { class: 'falta' }, 'A IA ficou em dúvida em várias palavras. Vale revisar a letra.') : null, h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close('sinc') }, 'Conferir a sincronia'), h('button', { class: 'b', onclick: () => d.close('letra') }, 'Corrigir as palavras'), h('button', { class: 'b forte grande', onclick: () => d.close('canta') }, 'Cantar agora'))), r = await mostra(d); if (r === 'letra') await criar.revisa(m); else if (r === 'sinc') { toc.destrava(); sinc.abre(m); } else if (r === 'canta') show.prepara(m); }
async function montaGuardada(m) { if (!podeIA()) return; const blob = await banco.arquivo(m.id); if (!blob) return naoAbriu(new Error('sumiu')); const d = h('dialog', {}, h('h2', {}, m.titulo), h('p', {}, 'Esta música tem o cantor?'), h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => d.close('original') }, 'Tem, é a original'), h('button', { class: 'b', onclick: () => d.close('playback') }, 'Não, é playback'))), r = await mostra(d); if (r) criar.abre(r, [], { m, blob }); }
async function opcoes(m) {
  const b = (t, v, c = 'b') => h('button', { class: c, onclick: () => d.close(v) }, t), d = h('dialog', {}, h('h2', {}, m.titulo), h('div', { class: 'coluna' }, m.versos ? b('Sincronia da letra', 'sinc', 'b forte') : null, m.versos ? b('Corrigir as palavras', 'letra') : b('Marcar a hora de cantar à mão', 'marca'), b('Nome, capa e dificuldade', 'edita'), cel || naPrevia() ? null : b('Mandar para o celular', 'passa'), b('Apagar', 'apaga', 'b liso'), b('Voltar', '', 'b liso'))), r = await mostra(d);
  if (r === 'letra') criar.revisa(m); else if (r === 'sinc') { toc.destrava(); sinc.abre(m); } else if (r === 'marca') marca(m); else if (r === 'edita') edita(m); else if (r === 'passa') passa(m); else if (r === 'apaga') apagaMusica(m);
}
async function refaz(m, texto) {
  if (m.partes?.includes('voz')) return refazLetra({ voz: await banco.arquivo(m.id, 'voz'), pals: m.pals, texto });
  const q = corrige(m.pals, texto); if (!q) return null; const N = (m.versos0 || m.versos).flatMap(v => v.s.flatMap(s => s[4])), V = versosSemVoz(q.linhas); // sem a voz guardada: mantém as notas de antes, pelo tempo
  for (const v of V) for (const s of v.s) s[4] = N.filter(n => (n[1] + n[2]) / 2 >= s[2] && (n[1] + n[2]) / 2 < s[3]).map(n => [n[0], Math.max(n[1], s[2]), Math.min(n[2], s[3])]); return { versos: V, pals: m.pals, acha: q.acha };
}
async function compartilhada() {
  const q = new URLSearchParams(location.search).get('recebida'); if (!q) return; history.replaceState(null, '', location.pathname); vai('musicas');
  try { const c = await caches.open('goela-recebida'), r = await c.match('musica'); await c.delete('musica'); if (q !== 'ok' || !r) throw 0; recebidos([new File([await r.arrayBuffer()], decodeURIComponent(r.headers.get('x-nome')) || 'musica', { type: r.headers.get('x-tipo') })]); }
  catch { avisa('A música compartilhada chegou vazia. Tente mandar pelo computador.', 9000); }
}
// do computador para o celular
async function passa(m) {
  if (m.tam > LIMITE && !m.partes?.includes('video')) return avisa(`Esta música passa de ${LIMITE_MB} MB, o máximo no celular.`);
  const cx = h('div', {}, 'Preparando...'), ba = h('progress', { max: 1, value: 0, hidden: true, style: 'width:100%;height:18px;accent-color:#ffc531' }), tx = h('p', { role: 'status' }), d = h('dialog', {}, h('h2', {}, 'Mandar para o celular'), cx, ba, tx, h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close() }, 'Fechar'))); const fechou = mostra(d); let of;
  const diz = (e, q) => { ba.hidden = e !== 'indo' && e !== 'guardou'; ba.value = q || 0; if (e === 'pronto') qr(); else if (e === 'indo') { cx.replaceChildren(); tx.textContent = 'Mandando. Não feche esta janela.'; } else if (e === 'guardou') { cx.replaceChildren(); tx.textContent = `"${m.titulo}" está guardada no celular.`; toca.vai(); } else if (e === 'caiu') { qr(); tx.textContent = 'A ligação caiu. Leia o código de novo.'; } else { cx.replaceChildren(); tx.textContent = 'Não consegui abrir a ligação. Confira a internet e tente de novo.'; } };
  const qr = () => { if (!of) return void setTimeout(qr, 50); const u = new URL(location.href.split(/[?#]/)[0]), s = new URLSearchParams(location.search).get('sinal'); u.searchParams.set('receber', of.codigo); if (s) u.searchParams.set('sinal', s); const g = desenhaQR(u.href, 'QR code para receber a música'); g.dataset.link = u.href; cx.replaceChildren(h('div', { class: 'qr', style: 'max-width:300px;margin:auto' }, g)); tx.textContent = `Leia com a câmera do celular, no mesmo Wi-Fi. "${m.titulo}" vai com a letra e a hora de cantar.`; };
  try { const b = await banco.partesDe(m); if (!b['']) throw 0; if (m.tam > LIMITE && b.video) { delete b.video; m = { ...m, partes: m.partes.filter(x => x !== 'video') }; } of = await oferece(m, b, diz); } catch { diz('erro'); }
  await fechou; of?.fecha();
}
const saemTexto = t => `No celular cabe 1 música. ${musicas.length === 1 ? `"${musicas[0].titulo}" sai` : `As ${musicas.length} guardadas saem`}, com as marcações, para entrar "${t}".`;
async function guardaNoCelular(m, partes) { await banco.troca(m, partes); if ((await banco.arquivo(m.id))?.size !== partes[''].size) throw new Error('O navegador não guardou a música. Feche a aba anônima ou libere espaço e tente de novo.'); musicas = [m]; }
async function recebeDoPC() {
  const q = new URLSearchParams(location.search), cod = q.get('receber'); if (!codigoPassa.test(cod || '')) return; const sinal = q.get('sinal'); vai('musicas'); pedeGuardar();
  const ba = h('progress', { max: 1, value: 0, style: 'width:100%;height:18px;accent-color:#ffc531' }), tx = h('p', { role: 'status' }, 'Procurando o computador...'), bt = h('button', { class: 'b', onclick: () => d.close() }, 'Fechar'), d = h('dialog', {}, h('h2', {}, 'Receber música'), tx, ba, h('div', { class: 'linha' }, bt)); mostra(d);
  try {
    const m = await recebe(cod, cel ? LIMITE : 1e10, { diz: v => { ba.value = v; tx.textContent = `Recebendo: ${Math.round(v * 100)}%`; }, aceita: m => pergunta(`Receber "${m.titulo}"?`, `${tamanho(m.tam)}. ${cel && musicas.length ? saemTexto(m.titulo) : 'Ela fica guardada neste navegador.'}`, 'Receber'),
      guarda: async (m, b) => { if (cel) await guardaNoCelular(m, b); else { await banco.nova(m, b); musicas.push(m); } } });
    ba.hidden = true; tx.textContent = m ? `"${m.titulo}" está guardada neste celular. Já pode cantar.` : 'Nada foi mudado.'; bt.textContent = 'Pronto'; if (m) { toca.vai(); lista(); }
    history.replaceState(null, '', location.pathname + (sinal ? '?sinal=' + sinal : ''));
  } catch (e) { ba.hidden = true; tx.textContent = /quota/i.test(e.name) ? 'Não coube no celular. Libere espaço e tente de novo.' : e.message && e.message !== 'lib' ? e.message : 'Sem internet para procurar o computador.'; }
}
async function apagaMusica(m) { if (await pergunta('Apagar música?', `"${m.titulo}" será apagada deste aparelho. Não dá para desfazer.`, 'Apagar')) { await banco.apaga(m.id); musicas = musicas.filter(x => x !== m); lista(); } }
async function edita(m) {
  const campo = (r, e) => h('label', { class: 'campo' }, r, e), ti = h('input', { value: m.titulo, maxlength: '80' }), ca = h('input', { value: m.cantor, maxlength: '60' }), i = h('input', { value: tempo(m.inicio), inputmode: 'numeric' }), f = h('input', { value: tempo(m.fim), inputmode: 'numeric' });
  const n = h('select', {}, Object.entries(NIVEIS).map(([k, v]) => h('option', { value: k, selected: k === m.nivel }, v.nome))), le_ = h('textarea', { rows: 6, placeholder: 'Um verso por linha' }, m.letra), cp = h('input', { type: 'file', accept: 'image/*' });
  const d = h('dialog', {}, h('h2', {}, 'Editar música'), campo('Título', ti), campo('Cantor ou banda', ca), h('div', { class: 'par' }, campo('Começa em', i), campo('Termina em', f), campo('Dificuldade', n)),
    m.versos ? null : m.tipo === 'mp3' ? campo('Letra (opcional). Cada linha vira um trecho na hora de cantar.', le_) : null, campo('Capa (opcional)', cp),
    h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'b forte', onclick: () => d.close('salva') }, 'Salvar')));
  const r = await mostra(d);
  if (!r) return;
  m.titulo = ti.value.trim().slice(0, 80) || m.titulo; m.cantor = ca.value.trim(); m.nivel = n.value; if (!m.versos) m.letra = le_.value.slice(0, 8000);
  if (i.value !== tempo(m.inicio) || f.value !== tempo(m.fim)) { const a = leTempo(i.value), b = leTempo(f.value); if (a >= 0 && b > a + 5 && a < m.dur) { m.inicio = a; m.fim = b >= Math.round(m.dur) ? m.dur : b; } else avisa('O início e o fim não valeram: use minutos e segundos, como 0:15 e 3:40.'); }
  if (cp.files[0]) { const c = await reduzCapa(cp.files[0]); if (c) m.capa = c; else avisa('Não consegui abrir a imagem da capa.'); }
  await salva(m);
}
async function abreMusica(m) {
  if (m.demo) { demo ||= await fazDemo(); await toc.carrega(demo.blob); return demo.musica; }
  const p = await banco.partesDe(m), b = p['']; if (!b) throw new Error('sumiu'); await toc.carrega(b, m.inicio, p); return m;
}
function naoAbriu(e) { avisa(e.message === 'sumiu' ? 'O arquivo não está mais guardado neste aparelho. Envie de novo.' : 'Não consegui abrir esta música. Tente de novo.'); }

/* hora de cantar */
const marcador = new Marcador(toc, m => { toc.para(); vai('musicas'); if (m?.trechos.length) show.prepara(m); });
async function marca(m) { try { await abreMusica(m); } catch (e) { return naoAbriu(e); } marcador.abre(m, Math.min(.3, le('atraso-marcar', .06))); vai('marcar'); }

function desenhaQR(link, nome) {
  const c = window.qrcode(0, 'M'); c.addData(link); c.make(); const n = c.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (c.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), pa = document.createElementNS(svg.namespaceURI, 'path'); svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', nome); svg.setAttribute('shape-rendering', 'crispEdges'); pa.setAttribute('d', p); svg.append(pa);
  return svg;
}

/* microfones */
const ouve = f => { ouvinte = f; return () => { ouvinte = null; }; };
function pintaMicros() {
  if (tela !== 'micros') return; const s = cantores.sala, q = $('mi-qr'), chave = s.estado + s.codigo; 
  if (q.dataset.k !== chave) {
    q.dataset.k = chave; const u = new URL('microfone.html', location.href.split(/[?#]/)[0]); u.searchParams.set('sala', s.codigo); const sinal = new URLSearchParams(location.search).get('sinal'); if (sinal) u.searchParams.set('sinal', sinal);
    if (naPrevia()) q.replaceChildren(h('h2', {}, 'Celular como microfone'), h('p', {}, 'Só funciona no site publicado, com https. Aqui na prévia, use o Cantor de teste para ver o jogo andando.'));
    else if (eCelular()) q.replaceChildren(h('h2', {}, 'Neste celular'), h('p', {}, 'Ligue o microfone ao lado e use fone de ouvido, para ele não ouvir a música. Para usar celulares como microfone, abra o jogo em um computador.'));
    else if (s.estado === 'aberta') {
      const svg = desenhaQR(u.href, 'QR code da sala'); svg.dataset.link = u.href;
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
cantores.aoQuadro = (c, q) => { ouvinte?.(c, q); show.quadro(c, q); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (tela === 'show') show.pausa('O jogo parou porque a tela saiu daqui.'); else if (tela === 'marcar' || tela === 'sinc') toc.pausa(); } });

/* laço */
let ant = performance.now(); const onda = new Uint8Array(64);
function quadro(agora) {
  requestAnimationFrame(quadro); const dt = Math.min(.25, (agora - ant) / 1000); ant = agora; const pos = toc.bate();
  if (tela === 'micros') { for (const c of cantores.lista) c.ver?.(); return; } if (tela === 'musicas') return;
  const v = $('t-' + tela).querySelector('[data-vao]').getBoundingClientRect(), pe = $('t-' + tela).querySelector('.pe'); cena.mede({ x: v.left, y: v.top, w: v.width, h: v.height }, pe ? pe.getBoundingClientRect().top : innerHeight);
  const mostraV = toc.temVideo && ['show', 'marcar', 'sinc'].includes(tela); video.hidden = !mostraV;
  if (mostraV) { const r = Math.min(v.width / video.videoWidth, v.height / video.videoHeight), w = video.videoWidth * r, a = video.videoHeight * r; Object.assign(video.style, { width: w + 'px', height: a + 'px', left: v.left + (v.width - w) / 2 + 'px', top: v.top + (v.height - a) / 2 + 'px' }); }
  let som = 0; if (ac && toc.tocando) { canal.escuta.getByteFrequencyData(onda); for (let i = 0; i < 5; i++) som += onda[i] / 1275; }
  if (tela === 'marcar') marcador.quadro(); if (tela === 'sinc') sinc.quadro(pos);
  const x = tela === 'show' ? show.desenha(pos, dt) : {};
  cena.desenha(dt, { voz: tela === 'show' ? x.voz || 0 : tela === 'menu' || tela === 'fim' ? .32 + .3 * Math.sin(agora / 420) * Math.sin(agora / 1300) : 0, som, cor: x.cor, campainha: tela === 'menu' });
}
addEventListener('error', e => { if (e.message) console.warn('erro', e.message); });
$('versao').textContent = 'versão ' + JOGO; atualiza();
let voltou = ''; try { voltou = self.crossOriginIsolated && sessionStorage.getItem('goela-volta') || ''; if (voltou) sessionStorage.removeItem('goela-volta'); } catch {}
if (/^(localhost|127)/.test(location.hostname)) { window.__pos = () => toc.pos; window.__vai = t => toc.vai(t); window.__sinc = sinc; }
carregaLista().then(() => { recebeDoPC(); compartilhada(); if (['original', 'playback'].includes(voltou)) criar.abre(voltou); }); vai(voltou ? 'musicas' : 'menu'); requestAnimationFrame(quadro);
