// Passa UMA música do computador para o celular, direto entre os dois, só quando a pessoa pede.
// Vai com letra, capa e hora de cantar. Não passa por servidor de arquivos.
import { PREFIXO, opcoes, biblioteca, num } from '../rede/config.js?v=6';
import { aleatorio } from '../plataforma/plataforma.js?v=6';
const PEDACO = 16384, dorme = ms => new Promise(r => setTimeout(r, ms));
const manda = (c, m) => { try { if (c.open) c.send(JSON.stringify(m)); } catch {} };
const le = d => { if (typeof d !== 'string' || d.length > 3e6) return null; try { const m = JSON.parse(d); return m && typeof m === 'object' ? m : null; } catch { return null; } };
export const codigoPassa = /^[A-Z2-9]{12}$/;

// computador: devolve { codigo, fecha }. diz(estado, parte de 0 a 1)
export async function oferece(m, partes, diz) {
  const lista = Object.entries(partes).filter(x => x[1]), blob = new Blob(lista.map(x => x[1]));
  await biblioteca(); const codigo = aleatorio(12), p = new window.Peer(PREFIXO + 'm-' + codigo, opcoes()); let dono = null, fim = false;
  p.on('open', () => diz('pronto')); p.on('error', e => { if (!fim && !dono && e.type !== 'peer-unavailable') diz('erro'); });
  p.on('connection', c => {
    if (dono) return void setTimeout(() => c.close(), 200); dono = c; let indo = false;
    c.on('data', async d => {
      const x = le(d); if (!x) return;
      if (x.k === 'quero') manda(c, { k: 'info', tam: blob.size, partes: lista.map(([n, b]) => ({ n, tam: b.size, mime: b.type })), m: { ...m, recorde: 0 } });
      else if (x.k === 'manda' && !indo) {
        indo = true; const b = await blob.arrayBuffer(), canal = c.dataChannel;
        for (let i = 0; i < b.byteLength; i += PEDACO) { while (canal.bufferedAmount > 1e6) { if (!c.open || fim) return; await dorme(8); } if (!c.open || fim) return; canal.send(b.slice(i, i + PEDACO)); if (i % (PEDACO * 16) === 0) diz('indo', i / b.byteLength); }
      } else if (x.k === 'guardei') { fim = true; diz('guardou', 1); }
      else if (x.k === 'nao') { dono = null; c.close(); diz('pronto'); }
    });
    c.on('close', () => { if (dono === c && !fim) { dono = null; diz('caiu'); } });
  });
  return { codigo, fecha: () => { fim = true; p.destroy(); } };
}

const txt = (v, n) => String(v ?? '').replace(/[\p{Cc}]/gu, c => c === '\n' ? c : '').slice(0, n);
function limpaVersos(v, dur) {
  if (!Array.isArray(v) || !v.length) return undefined; const n = x => num(x, 0, dur) ?? 0;
  return v.slice(0, 600).map(l => ({ i: n(l?.i), f: n(l?.f), t: txt(l?.t, 200), s: (Array.isArray(l?.s) ? l.s : []).slice(0, 90).map(s => [txt(s?.[0], 24), s?.[1] ? 1 : 0, n(s?.[2]), n(s?.[3]), (Array.isArray(s?.[4]) ? s[4] : []).slice(0, 12).map(z => [num(z?.[0], 20, 110) ?? 60, n(z?.[1]), n(z?.[2])])]) })).filter(l => l.s.length);
}
function limpa(m, tam) { // tudo que chega é conferido antes de guardar
  const dur = num(m?.dur, 3, 36000); if (!dur) return null; const inicio = num(m.inicio, 0, dur) ?? 0, fim = num(m.fim, inicio + 3, dur) ?? dur;
  const trechos = (Array.isArray(m.trechos) ? m.trechos : []).slice(0, 2000).map(t => ({ i: num(t?.i, 0, dur), f: num(t?.f, 0, dur) })).filter(t => t.i != null && t.f != null && t.f > t.i).sort((a, b) => a.i - b.i);
  return { id: aleatorio(12), tipo: m.tipo === 'mp4' ? 'mp4' : 'mp3', formato: txt(m.formato, 6) || undefined, titulo: txt(m.titulo, 80) || 'Música sem nome', cantor: txt(m.cantor, 60), capa: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.capa) && m.capa.length < 3e5 ? m.capa : '', dur, inicio, fim, nivel: ['facil', 'medio', 'dificil'].includes(m.nivel) ? m.nivel : 'facil', letra: txt(m.letra, 8000), trechos, versos: limpaVersos(m.versos, dur), versos0: limpaVersos(m.versos0, dur), sinc: m.sinc ? { d: num(m.sinc.d, -60, 60) ?? 0, v: num(m.sinc.v, .7, 1.4) ?? 1, a: Array.isArray(m.sinc.a) && m.sinc.a.length > 1 ? m.sinc.a.slice(0, 600).map(x => [num(x?.[0], 0, dur) ?? 0, num(x?.[1], 0, dur) ?? 0]).sort((x, y) => x[0] - y[0]) : null } : undefined, pals: (Array.isArray(m.pals) ? m.pals : []).slice(0, 6000).map(p => ({ p: txt(p?.p, 40), i: num(p?.i, 0, dur) ?? 0, f: num(p?.f, 0, dur) ?? 0 })), legenda: m.legenda === true, ia: m.ia ? { modo: m.ia.modo === 'playback' ? 'playback' : 'original' } : undefined, favorita: false, tam, quando: Date.now(), recorde: 0 };
}
// celular: aceita(musica, tamanho) pergunta; guarda(musica, blob) salva. Devolve a música ou null
export async function recebe(codigo, limite, { aceita, guarda, diz }) {
  await biblioteca(); const p = new window.Peer(opcoes());
  try {
    return await new Promise((ok, erro) => {
      let m = null, tam = 0, lista = [], veio = 0, partes = [], ultimo = performance.now(), esperando = false, recusou = false; const falha = t => { clearInterval(olho); erro(new Error(t)); };
      const olho = setInterval(() => { if (!esperando && performance.now() - ultimo > 20000) falha('O computador não respondeu. Deixe a janela com o QR code aberta e use o mesmo Wi-Fi.'); }, 1000);
      p.on('error', () => falha('Não achei o computador. Deixe a janela com o QR code aberta e tente de novo.'));
      p.on('open', () => {
        const c = p.connect(PREFIXO + 'm-' + codigo, { reliable: true, serialization: 'raw' });
        c.on('open', () => { ultimo = performance.now(); manda(c, { k: 'quero' }); });
        c.on('close', () => { if (!recusou && (!m || veio < tam)) falha('A ligação com o computador caiu no meio. Tente de novo.'); });
        c.on('data', async d => {
          ultimo = performance.now();
          if (typeof d === 'string') {
            const x = le(d); if (x?.k !== 'info' || m) return; tam = num(x.tam, 1, 1e10); m = limpa(x.m, tam); lista = (Array.isArray(x.partes) ? x.partes : []).slice(0, 3).map(q => ({ n: ['', 'voz', 'video'].includes(q?.n) ? q.n : 'x', tam: num(q?.tam, 1, tam) || 0, mime: /^(audio|video)\/[\w.+-]{1,40}$/.test(q?.mime) ? q.mime : '' }));
            if (lista[0]?.n !== '' || lista.reduce((s, q) => s + q.tam, 0) !== tam) m = null; else m.partes = lista.slice(1).map(q => q.n);
            if (!m || !tam) return falha('A música veio com defeito. Tente de novo.'); if (tam > limite) return falha('A música passa do tamanho máximo do celular.');
            esperando = true; const sim = await aceita(m); esperando = false; ultimo = performance.now(); if (!sim) { recusou = true; manda(c, { k: 'nao' }); clearInterval(olho); await dorme(250); return ok(null); }
            return manda(c, { k: 'manda' });
          }
          if (!m) return; const b = d instanceof ArrayBuffer ? d : d?.buffer instanceof ArrayBuffer ? d.slice().buffer : await d.arrayBuffer?.(); if (!b) return; veio += b.byteLength; if (veio > tam) return falha('A música veio com defeito. Tente de novo.');
          partes.push(b); diz(veio / tam); if (veio < tam) return; clearInterval(olho);
          try { const t = new Blob(partes), r = {}; let k = 0; for (const q of lista) { r[q.n] = t.slice(k, k + q.tam, q.mime); k += q.tam; } await guarda(m, r); manda(c, { k: 'guardei' }); setTimeout(() => ok(m), 400); } catch (e) { erro(e); }
        });
      });
    });
  } finally { p.destroy(); }
}
