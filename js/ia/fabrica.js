// A fábrica: recebe o arquivo e devolve o karaokê pronto. Tudo roda neste aparelho; a música não sai daqui.
import { leLegenda } from './legenda.js?v=6';
export const ETAPAS = { baixa: 'Preparando a IA', separa: 'Tirando a voz da música', notas: 'Descobrindo as notas', guarda: 'Gravando o playback', ouve: 'Ouvindo o canto', escreve: 'Escrevendo a letra', legenda: 'Lendo a legenda do vídeo', casa: 'Encaixando a original no playback', monta: 'Montando o palco' };
// Se o navegador fechar no meio do teste da placa, na próxima vez vai direto pelo processador
const marca = v => { try { v ? localStorage.setItem('goela-gpu', '1') : localStorage.removeItem('goela-gpu'); } catch {} };
const semPlaca = () => { try { return localStorage.getItem('goela-gpu') === '1'; } catch { return false; } };
class Operario {
  constructor(w, diz, trecho) { this.w = w; this.n = 0; this.q = new Map(); w.onmessage = ({ data: m }) => { if (m.k === 'diz') { if (m.etapa === 'gpu') return marca(m.v); return diz(m.etapa, m.v); } if (m.k === 'trecho') return trecho?.(m.t); const p = this.q.get(m.n ?? 0); this.q.delete(m.n ?? 0); m.k === 'ok' ? p?.ok(m.r) : p?.erro(new Error(m.m)); }; w.onerror = e => { for (const p of this.q.values()) p.erro(new Error(e.message || 'operario')); this.q.clear(); }; }
  pede(f, a, passa = []) { const n = ++this.n; return new Promise((ok, erro) => { this.q.set(n, { ok, erro }); this.w.postMessage({ n, f, a }, passa); }); }
  so(a, passa = []) { return new Promise((ok, erro) => { this.q.set(0, { ok, erro }); this.w.postMessage(a, passa); }); }
  fim() { this.w.terminate(); for (const p of this.q.values()) p.erro(new Error('cancelado')); this.q.clear(); }
}
export async function decodifica(blob, taxa = 44100) {
  const c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, taxa, taxa); let b; try { b = await c.decodeAudioData(await blob.arrayBuffer()); } catch { throw new Error('Não consegui abrir o som deste arquivo.'); }
  const l = new Float32Array(b.getChannelData(0)), r = b.numberOfChannels > 1 ? new Float32Array(b.getChannelData(1)) : l.slice(); return { l, r, dur: b.duration };
}
const mono = s => { const x = new Float32Array(s.l.length); for (let i = 0; i < x.length; i++) x[i] = (s.l[i] + s.r[i]) / 2; return x; };
export const temPlaca = async () => { try { return !!await navigator.gpu?.requestAdapter(); } catch { return false; } };

export async function fabrica({ blob, original, modo, qual, lingua, texto, ehVideo, raiz, diz, trecho, sinal }) {
  const ops = [], cria = arq => { const w = new Operario(arq === 'voz' ? new Worker(new URL('./operario-voz.js?v=6', import.meta.url), { type: 'module' }) : new Worker(new URL('./operario-letra.js?v=6', import.meta.url), { type: 'module' }), diz, trecho); ops.push(w); return w; };
  const parou = () => { if (sinal?.aborted) throw new Error('cancelado'); }, para = () => ops.forEach(o => o.fim()); sinal?.addEventListener('abort', para);
  try {
    let linhas = null; const info = {};
    if (modo === 'playback' && ehVideo) { linhas = await leLegenda(blob, { diz, sinal }); if (linhas.length < 4) linhas = null; else info.legenda = linhas.pinta ? 'cor' : 'tela'; parou(); }
    const V = cria('voz');
    if (linhas && !original) { // playback com legenda: a letra e a hora já estão na imagem. Sem cantor não há melodia
      diz('monta', 0); const M = await V.pede('legenda', { linhas, comVoz: false }); return { inst: null, voz: null, versos: M.versos, pals: M.pals, info: { ...info, notas: false } };
    }
    if (linhas && !texto) texto = linhas.map(l => l.map(w => w.p).join(' ')).join('\n'); // a legenda corrige o que a IA ouvir na original
    const alvo = modo === 'playback' && original ? original : blob; diz('separa', 0); const s = await decodifica(alvo); parou(); if (s.dur > 720) throw new Error('A música passa de 12 minutos.');
    const S = await V.pede('separa', { l: s.l, r: s.r, forca: semPlaca() }, [s.l.buffer, s.r.buffer]); parou(); info.onde = S.onde; info.cantado = Math.round(S.cantado); info.dif = Math.round(S.dif);
    const temVoz = S.cantado > Math.max(8, s.dur * .06); let M;
    {
      if (!temVoz) throw Object.assign(new Error('semvoz'), { semVoz: true });
      const W = cria('letra'), t = await W.so({ x16: S.x16, J: S.J, lingua, qual, raiz }, [S.x16.buffer]); W.fim(); parou(); info.fios = t.fios; info.lingua = t.lingua; info.certeza = t.blocos.reduce((a, b) => a + b.certeza, 0) / (t.blocos.length || 1);
      diz('monta', 0); M = await V.pede('monta', { blocos: t.blocos, texto }); info.notas = true; info.colada = M.acha; if (M.versos.length < 2) throw new Error('A IA não entendeu a letra desta música. Tente colar a letra antes de começar.');
    }
    if (modo === 'original') return { inst: S.inst, voz: S.voz, versos: M.versos, pals: M.pals, dur: s.dur, info };
    if (!original) return { inst: null, voz: null, versos: M.versos, pals: M.pals, info };
    diz('casa', 0); const b = await decodifica(blob, 11025), bm = mono(b); let c = await V.pede('casa', { b: bm }); parou();
    // a legenda do vídeo também diz a hora de cada verso: serve de prova real do encaixe
    if (linhas && M.versos.length === linhas.length) { const v = c.ok ? c.vel : 1, d = M.versos.map((x, k) => linhas[k][0].i - x.i * v).sort((x, y) => x - y), m = d[d.length >> 1], certos = d.filter(x => Math.abs(x - m) < .6).length / d.length; if (certos > .6 && (!c.ok || Math.abs(m - c.atraso) > .6)) { c = await V.pede('casa', { b: bm, fixo: { vel: v, atraso: m } }); c.pela = 'legenda'; } }
    if (!c.ok) throw new Error('A original e o playback não combinaram. Confira se são a mesma música.');
    const T = t => Math.round((t * c.vel + c.atraso) * 100) / 100, v = M.versos.map(x => ({ ...x, i: T(x.i), f: T(x.f), s: x.s.map(q => [q[0], q[1], T(q[2]), T(q[3]), q[4].map(n => [Math.round((n[0] + c.tom) * 10) / 10, T(n[1]), T(n[2])])]) })).filter(x => x.i >= 0 && x.f < b.dur);
    return { inst: null, voz: null, versos: v, pals: M.pals.map(p => ({ p: p.p, i: T(p.i), f: T(p.f) })), info: { ...info, casa: c } };
  } finally { sinal?.removeEventListener('abort', para); para(); }
}
// Depois de pronto: a pessoa corrige a letra e o tempo se refaz sozinho a partir da voz guardada
export async function refazLetra({ voz, pals, texto }) {
  const V = new Operario(new Worker(new URL('./operario-voz.js?v=6', import.meta.url), { type: 'module' }), () => {}); try { const s = await decodifica(voz); await V.pede('ouve', { voz: s.l }, [s.l.buffer]); return await V.pede('monta', { pals, texto }); } finally { V.fim(); }
}
