// Enviar uma música e ver a IA montar o karaokê
import { h, $, avisa, pergunta, tamanho, tempo } from '../plataforma/tela.js?v=5';
import { eCelular, guarda, le, telaAcesa, naPrevia } from '../plataforma/plataforma.js?v=5';
import { leArquivo, nomeDoArquivo } from '../biblioteca/arquivo.js?v=5';
import { leTudo, LIMITE, LIMITE_MB } from '../biblioteca/leitura.js?v=5';
import { fabrica, refazLetra, ETAPAS, temPlaca } from '../ia/fabrica.js?v=5';
import { toca } from '../audio/som.js?v=5';
const cel = eCelular(), android = /Android/i.test(navigator.userAgent), GB = { turbo: '1 GB', small: '375 MB' };
const mostra = d => new Promise(ok => { d.addEventListener('close', () => { d.remove(); ok(d.returnValue); }); document.body.append(d); d.showModal(); });
const campo = (r, ...e) => h('label', { class: 'campo' }, r, ...e);

export class Criar {
  constructor(app) { this.app = app; }
  // um lugar para escolher o arquivo, com plano B quando o Android entrega vazio
  lugar(rotulo, dica, varios) {
    const nome = h('span', { class: 'nome' }, dica), erro = h('div', { class: 'erro', hidden: true, role: 'alert' }), i = h('input', { type: 'file', hidden: true }), b = h('button', { class: 'b forte', type: 'button', onclick: () => { i.value = ''; i.click(); } }, rotulo), o = { el: h('div', { class: 'lugar' }, b, nome, i, erro), prontos: [] };
    if (!android) i.accept = 'audio/*,video/*,.mp3,.mp4'; i.multiple = !!varios && !cel;
    o.recebe = async fs => {
      erro.hidden = true; o.prontos = []; b.disabled = true; nome.textContent = 'Abrindo...';
      for (const f of fs.slice(0, i.multiple ? 30 : 1)) try {
        if (cel && f.size > LIMITE) throw new Error(`Passa de ${LIMITE_MB} MB, o máximo no celular. Escolha um arquivo menor.`);
        const g = cel || !f.size ? await leTudo(f) : f; if (cel && g.size > LIMITE) throw new Error(`Passa de ${LIMITE_MB} MB, o máximo no celular. Escolha um arquivo menor.`); o.prontos.push(await leArquivo(g));
      } catch (e) {
        erro.hidden = false; const n = nomeDoArquivo(f); erro.replaceChildren(h('p', {}, (n ? n + ': ' : '') + (e.semConteudo ? 'o Android não deixou o Chrome abrir este arquivo. Toque em Escolher de outro jeito, abra o menu ☰ e entre pela memória do celular, não por Downloads. ' + (e.message.match(/\(.*\)/)?.[0] || '') : e.message)),
          e.semConteudo ? h('div', { class: 'linha esq' }, h('button', { class: 'b', type: 'button', onclick: async () => { if (window.showOpenFilePicker && !naPrevia()) { try { const [a] = await showOpenFilePicker({ multiple: false }); return o.recebe([await a.getFile()]); } catch (x) { if (x.name === 'AbortError') return; } } i.setAttribute('accept', 'audio/mpeg,video/mp4'); i.click(); } }, 'Escolher de outro jeito'), h('button', { class: 'b liso', type: 'button', onclick: () => this.app.instala() }, 'Instalar o jogo e compartilhar')) : '');
      }
      b.disabled = false; nome.textContent = o.prontos.length > 1 ? `${o.prontos.length} músicas escolhidas` : o.prontos.length ? `${o.prontos[0].musica.titulo} (${o.prontos[0].musica.formato.toUpperCase()}, ${tempo(o.prontos[0].musica.dur)})` : dica; o.mudou?.();
    };
    i.onchange = () => i.files.length && o.recebe([...i.files]); return o;
  }
  async abre(modo, arquivos = [], ja = null) { // ja: { m, blob } para montar uma música que já está guardada
    const qualP = le('ia-qual', cel || (navigator.deviceMemory || 8) < 8 ? 'small' : 'turbo'), a = this.lugar(modo === 'original' ? 'Escolher a música' : 'Escolher o playback', modo === 'original' ? 'MP3 ou MP4, do jeito que você ouve' : 'MP3, ou MP4 com a letra na tela', modo === 'original'), b = this.lugar('Escolher a original', 'A mesma música, com o cantor');
    const li = h('select', {}, [['pt', 'Português'], ['en', 'Inglês'], ['es', 'Espanhol'], ['it', 'Italiano'], ['fr', 'Francês'], ['auto', 'Descobrir sozinha']].map(([v, t]) => h('option', { value: v, selected: v === le('ia-lingua', 'pt') }, t)));
    const qu = h('select', {}, [['turbo', 'Caprichada (entende muito melhor)'], ['small', 'Leve (mais rápida)']].map(([v, t]) => h('option', { value: v, selected: v === qualP }, t))), tx = h('textarea', { rows: 5, placeholder: 'Um verso por linha' }), peso = h('p', { class: 'fraco' }), er = h('p', { class: 'falta', role: 'alert' });
    const pinta = async () => { let tem = false; try { tem = !!(await (await caches.open('goela-modelos')).keys()).find(r => r.url.includes('whisper-' + qu.value)); } catch {} peso.textContent = (tem ? 'A IA já está guardada neste aparelho. ' : `Na primeira vez, baixa ${GB[qu.value]} de IA e guarda neste aparelho. Use Wi-Fi. `) + 'A música não sai daqui: tudo é feito neste aparelho.'; }; qu.onchange = pinta; pinta();
    const d = h('dialog', { class: 'largo' }, h('h2', {}, modo === 'original' ? 'Música original' : 'Playback pronto'),
      h('p', {}, modo === 'original' ? 'Mande a música com o cantor. A IA tira a voz, escreve a letra no tempo certo e descobre as notas.' : 'Mande a música já sem o cantor. A letra vem da legenda do vídeo ou da música original.'),
      ja ? h('p', {}, h('b', {}, ja.m.titulo)) : a.el, modo === 'playback' ? h('div', { class: 'junto' }, h('p', {}, h('b', {}, 'Para ter as notas, mande também a original. '), 'O playback não tem a voz do cantor, então é da original que a IA tira a letra, a hora e a entonação, e encaixa tudo no seu playback, mesmo em outro tom.'), b.el) : null,
      h('div', { class: 'par dois' }, campo('Língua', li), campo('IA', qu)), h('details', {}, h('summary', {}, 'Já tenho a letra'), campo('Cole aqui e a IA só acerta o tempo. Nenhuma palavra sai errada.', tx)), peso,
      cel ? h('p', { class: 'falta' }, 'No celular é pesado: pode levar mais de 10 minutos e esquentar. No computador é bem mais rápido, e depois é só usar Mandar para o celular.') : null, er,
      h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'b forte grande', onclick: () => {
        if (!ja && !a.prontos.length) er.textContent = modo === 'original' ? 'Escolha a música primeiro.' : 'Escolha o playback primeiro.';
        else if (modo === 'playback' && !b.prontos.length && !tx.value.trim() && (ja ? ja.m.tipo : a.prontos[0].musica.tipo) === 'mp3') er.textContent = 'Um playback em MP3 não traz letra nenhuma dentro. Escolha também a música original.';
        else d.close('vai'); } }, 'Criar karaokê')));
    if (arquivos.length) a.recebe(arquivos); if (await mostra(d) !== 'vai') return; guarda('ia-lingua', li.value); guarda('ia-qual', qu.value);
    const fila = ja ? [{ musica: ja.m, blob: ja.blob, ja: true }] : a.prontos; let ult = null, feitas = 0;
    for (const [k, x] of fila.entries()) { const r = await this.monta(x, { modo, qual: qu.value, lingua: li.value, texto: fila.length === 1 ? tx.value.trim() : '', original: b.prontos[0]?.blob, conta: fila.length > 1 ? `${k + 1} de ${fila.length}` : '' }); if (r === null) break; if (r) { ult = r; feitas++; } }
    if (ult && fila.length === 1) this.app.pronta(ult); else if (feitas) avisa(`${feitas} karaokês prontos.`);
  }
  async monta(x, { modo, qual, lingua, texto, original, conta }) {
    const m = x.musica, passos = modo === 'original' ? ['separa', 'notas', 'ouve', 'escreve', 'monta'] : original ? [...(m.tipo === 'mp4' ? ['legenda'] : []), 'separa', 'notas', 'ouve', 'escreve', 'casa'] : m.tipo === 'mp4' ? ['legenda', 'monta'] : ['separa', 'notas', 'ouve', 'escreve', 'monta'], ab = new AbortController(), t0 = performance.now(); let atual = '', ini = t0, fim = false;
    const li = new Map(passos.map(p => [p, h('li', {}, h('span', {}, ETAPAS[p]), h('progress', { max: 1, value: 0 }))])), baixa = h('p', { class: 'fraco' }), letra = h('div', { class: 'aovivo', 'aria-live': 'polite' }), rel = h('span', { class: 'fraco' });
    const d = h('dialog', { class: 'largo fabrica' }, h('h2', {}, m.titulo), conta ? h('p', {}, conta) : null, h('ol', {}, [...li.values()]), baixa, letra, h('div', { class: 'linha' }, rel, h('button', { class: 'b', onclick: async () => { if (await pergunta('Parar no meio?', 'O que a IA já fez nesta música se perde.', 'Parar', 'Continuar')) { ab.abort(); } } }, 'Cancelar')));
    d.addEventListener('cancel', e => e.preventDefault()); const fechou = mostra(d), sai = e => { e.preventDefault(); e.returnValue = ''; }; addEventListener('beforeunload', sai); telaAcesa(true);
    const tique = setInterval(() => { rel.textContent = tempo((performance.now() - t0) / 1000); }, 500), mapa = { guarda: 'notas' };
    const diz = (e, v) => {
      if (e === 'baixa') { baixa.textContent = v < 1 ? `Baixando a IA: ${Math.round(v * 100)}%` : ''; return; } e = mapa[e] || e; const el = li.get(e); if (!el) return; if (e !== atual) { atual = e; ini = performance.now(); baixa.textContent = ''; for (const [k, z] of li) { z.classList.toggle('agora', k === e); if (passos.indexOf(k) < passos.indexOf(e)) { z.classList.add('ok'); z.querySelector('progress').value = 1; } } }
      el.querySelector('progress').value = v; const g = (performance.now() - ini) / 1000; el.dataset.falta = v > .04 && v < 1 && g > 6 ? 'uns ' + tempo(g / v * (1 - v)) : '';
    };
    try {
      const ehVideo = m.tipo === 'mp4', raiz = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search).get('modelos') : null;
      const r = await fabrica({ blob: x.blob, original, modo, qual, lingua, texto, ehVideo, raiz, diz, trecho: t => { if (t) letra.append(h('p', {}, t)); letra.scrollTop = 1e6; }, sinal: ab.signal }); fim = true;
      const partes = { '': r.inst || x.blob }; if (r.voz) partes.voz = r.voz; if (modo === 'original' && ehVideo) partes.video = x.blob;
      if (cel) for (const p of ['video', 'voz']) if (Object.values(partes).reduce((s, b) => s + (b?.size || 0), 0) > LIMITE) delete partes[p];
      const n = { ...m, versos: r.versos, pals: r.pals, trechos: r.versos.map(v => ({ i: v.i, f: v.f })), letra: r.versos.map(v => v.t).join('\n'), partes: Object.keys(partes).filter(Boolean), legenda: modo === 'playback' && !!r.info.legenda, ia: { modo, qual, ...r.info }, tipo: modo === 'original' ? 'mp3' : m.tipo, formato: modo === 'original' && !partes.video ? 'mp3' : m.formato, tam: Object.values(partes).reduce((s, b) => s + b.size, 0), ajuste: 0 };
      if (n.partes.includes('voz') || modo === 'playback') { /* tudo que precisa para tocar */ } else if (partes.video && !partes.voz) delete n.partes;
      if (!await this.app.guardaNova(n, partes, x.ja)) return false; toca.vai(); return n;
    } catch (e) {
      fim = true; if (ab.signal.aborted) return null; console.warn(e); d.close();
      const t = e.semVoz ? (modo === 'playback' && !original ? 'Não achei legenda no vídeo nem voz no playback, então não há de onde tirar a letra. Mande também a música original.' : 'Quase não achei voz nesta música. Se ela já é um playback, use a opção Playback pronto.') : e.message === 'internet' ? 'A internet caiu enquanto baixava a IA. Tente de novo: ela continua de onde parou.' : /memory|alloc|std::|OOM|RangeError/i.test(e.message) ? 'Faltou memória neste aparelho. Feche outras abas, ou use a IA Leve.' : e.message === 'video' ? 'Não consegui abrir o vídeo.' : /^[A-ZÀ-Ú]/.test(e.message) && e.message.length < 160 ? e.message : 'A IA parou no meio. Tente de novo, ou use a IA Leve.';
      const c = h('dialog', {}, h('h2', {}, 'Não deu certo'), h('p', {}, t), h('p', { class: 'fraco' }, `(${m.titulo}, etapa: ${ETAPAS[atual] || 'início'}. ${String(e.message).slice(0, 120)})`), h('div', { class: 'linha' }, h('button', { class: 'b forte', onclick: () => c.close() }, 'Entendi'))); await mostra(c); return false;
    } finally { clearInterval(tique); removeEventListener('beforeunload', sai); telaAcesa(false); if (d.open) d.close(); await fechou; }
  }
  // corrigir a letra que a IA escreveu
  async revisa(m) {
    const tx = h('textarea', { rows: 14 }, m.letra), v = h('output', {}, ''), r = h('input', { type: 'range', min: '-600', max: '600', step: '20' }); r.value = m.ajuste || 0; const pv = () => { v.textContent = `${r.value > 0 ? '+' : ''}${r.value} ms`; }; r.oninput = pv; pv();
    const d = h('dialog', { class: 'largo' }, h('h2', {}, 'Revisar a letra'), h('p', {}, 'Corrija as palavras e as quebras de linha. O tempo se refaz sozinho.'), tx, h('div', { class: 'regua' }, 'Letra antes ou depois', r, v), h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'b forte', onclick: () => d.close('salva') }, 'Salvar')));
    if (await mostra(d) !== 'salva') return; const novo = tx.value.trim(), dif = +r.value - (m.ajuste || 0);
    if (novo && novo !== m.letra.trim()) {
      const e = h('dialog', {}, h('h2', {}, 'Acertando o tempo'), h('p', {}, 'Só alguns segundos.')); const f = mostra(e); try { const q = await this.app.refaz(m, novo); if (!q || q.acha < .3) avisa('Esta letra é muito diferente do que a IA ouviu. Deixei como estava.', 7000); else { m.versos = q.versos; m.pals = q.pals; m.letra = q.versos.map(z => z.t).join('\n'); if (m.ajuste) this.anda(m, m.ajuste / 1000, false); } } catch (x) { console.warn(x); avisa('Não consegui refazer o tempo. Deixei como estava.'); } e.close(); await f;
    }
    if (dif) { this.anda(m, dif / 1000, false); m.ajuste = +r.value; } m.trechos = m.versos.map(z => ({ i: z.i, f: z.f })); await this.app.salva(m);
  }
  anda(m, s) { const T = t => Math.round(Math.max(0, t + s) * 100) / 100; m.versos = m.versos.map(v => ({ ...v, i: T(v.i), f: T(v.f), s: v.s.map(q => [q[0], q[1], T(q[2]), T(q[3]), q[4].map(n => [n[0], T(n[1]), T(n[2])])]) })); }
}
export { refazLetra, mostra };
