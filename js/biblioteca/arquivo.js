// Lê o arquivo enviado: confere se toca, pega a duração e o nome, o cantor e a capa do MP3
import { aleatorio } from '../plataforma/plataforma.js?v=6';
const texto = (b, tipo) => { const d = tipo === 1 ? 'utf-16' : tipo === 2 ? 'utf-16be' : tipo === 3 ? 'utf-8' : 'windows-1252'; try { return new TextDecoder(d).decode(b).split('\0')[0].trim(); } catch { return ''; } };
async function etiquetas(f) {
  const r = {}, c = new Uint8Array(await f.slice(0, 10).arrayBuffer()); if (c[0] !== 73 || c[1] !== 68 || c[2] !== 51 || c[3] < 3) return r;
  const s7 = (b, p) => b[p] << 21 | b[p + 1] << 14 | b[p + 2] << 7 | b[p + 3], s8 = (b, p) => (b[p] << 24 | b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3]) >>> 0;
  const tam = Math.min(s7(c, 6), 6e6), b = new Uint8Array(await f.slice(10, 10 + tam).arrayBuffer());
  let p = c[5] & 64 ? (c[3] === 4 ? s7(b, 0) : s8(b, 0) + 4) : 0;
  while (p + 10 < b.length && b[p]) {
    const id = String.fromCharCode(...b.slice(p, p + 4)), n = c[3] === 4 ? s7(b, p + 4) : s8(b, p + 4), d = b.subarray(p + 10, p + 10 + n); p += 10 + n; if (!n) continue;
    if (id === 'TIT2') r.titulo = texto(d.subarray(1), d[0]); else if (id === 'TPE1') r.cantor = texto(d.subarray(1), d[0]);
    else if (id === 'APIC' && n < 5e6) {
      let k = 1; while (d[k]) k++; const mime = String.fromCharCode(...d.slice(1, k)); k += 2; // tipo da figura
      if (d[0] === 1 || d[0] === 2) { while (k + 1 < d.length && (d[k] || d[k + 1])) k += 2; k += 2; } else { while (d[k]) k++; k++; }
      if (/jpe?g|png/i.test(mime)) r.capa = new Blob([d.slice(k)], { type: /png/i.test(mime) ? 'image/png' : 'image/jpeg' });
    }
  }
  return r;
}
export async function reduzCapa(blob) {
  try { const i = await createImageBitmap(blob), l = Math.min(i.width, i.height), c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage(i, (i.width - l) / 2, (i.height - l) / 2, l, l, 0, 0, 320, 320); return c.toDataURL('image/jpeg', .82); } catch { return ''; }
}
function abre(f, video) {
  return new Promise((ok, erro) => {
    const e = document.createElement('video'), u = URL.createObjectURL(f); e.preload = 'metadata'; e.muted = true; e.playsInline = true;
    const fim = r => { clearTimeout(t); e.removeAttribute('src'); e.load(); URL.revokeObjectURL(u); r instanceof Error ? erro(r) : ok(r); }, t = setTimeout(() => fim(new Error('Demorou demais para abrir.')), 25000);
    e.onloadedmetadata = () => { if (video === true && !e.videoWidth) return fim(new Error('O som abre, mas o vídeo não. Converta o MP4 para H.264 com áudio AAC.')); if (!isFinite(e.duration) || e.duration < 3) return fim(new Error('O arquivo está vazio ou é curto demais.')); fim({ dur: e.duration, imagem: e.videoWidth > 0 }); };
    e.onerror = () => fim(new Error(video ? 'O navegador não abre este vídeo. Converta para MP4 em H.264 com áudio AAC.' : 'O navegador não abre este áudio. Envie em MP3.')); e.src = u;
  });
}
// O Android às vezes entrega o arquivo sem ".mp3" ou ".mp4" no nome (msf:1000442108).
// Por isso quem decide é o conteúdo; o nome e o tipo informado só desempatam.
async function queTipo(f) {
  let b; try { b = new Uint8Array(await f.slice(0, 16).arrayBuffer()); } catch { throw new Error('Não consegui ler o arquivo. Se ele está na nuvem, baixe no aparelho e envie de novo.'); }
  if (!b.length) throw new Error('O arquivo está vazio. Se ele está na nuvem, baixe no aparelho e envie de novo.');
  const t = (i, n) => String.fromCharCode(...b.slice(i, i + n)), ext = (/\.([a-z0-9]{2,4})$/i.exec(f.name)?.[1] || '').toLowerCase();
  if (t(4, 4) === 'ftyp') return /^M4[AB]/.test(t(8, 4)) ? 'm4a' : 'mp4';
  if (t(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
  if (ext === 'mp4' || f.type === 'video/mp4') return 'mp4';
  if (ext === 'mp3' || /^audio\/(mpeg|mp3)$/.test(f.type)) return 'mp3';
  return ''; // não reconheci pelo começo: quem decide é o navegador, tentando abrir
}
// Nome para mostrar. Vazio quando o aparelho só mandou um código no lugar do nome
export function nomeDoArquivo(f) {
  let n = f.name; try { n = decodeURIComponent(n); } catch {}
  n = n.split(/[\\/]/).pop();
  return /^((msf|audio|video|document|image|raw|primary|media|file):|[\d_-]+(\.\w+)?$)/i.test(n) ? '' : n;
}
export async function leArquivo(f) {
  const visto = await queTipo(f), blob = f.slice(0, f.size, { mp4: 'video/mp4', m4a: 'audio/mp4', mp3: 'audio/mpeg' }[visto] || f.type || '');
  let aberto; try { aberto = await abre(blob, visto ? visto === 'mp4' && !/^audio\//.test(f.type) : null); } catch (e) {
    if (visto) throw e;
    const b = new Uint8Array(await f.slice(0, 8).arrayBuffer()); throw new Error(`O navegador não abre este tipo de arquivo. Envie em MP3 ou MP4. (código ${f.type || 'sem tipo'} ${[...b].map(x => x.toString(16).padStart(2, '0')).join('')})`);
  }
  const { dur, imagem } = aberto, tipo = visto === 'mp4' && !imagem ? 'm4a' : visto || (imagem ? 'vídeo' : 'áudio'), video = imagem && visto !== 'mp3' && visto !== 'm4a', tag = tipo === 'mp3' ? await etiquetas(f).catch(() => ({})) : {};
  const nome = nomeDoArquivo(f).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').replace(/\s*[([](official|video|karaoke|karaokê|clipe|lyrics?|hd|4k)[^)\]]*[)\]]/gi, '').trim(), [a, ...r] = nome.split(/\s+[-–]\s+/);
  return { blob, musica: { id: aleatorio(12), tipo: video ? 'mp4' : 'mp3', formato: tipo, titulo: (tag.titulo || (r.length ? r.join(' - ') : nome) || 'Música sem nome').slice(0, 80), cantor: (tag.cantor || (r.length ? a : '')).slice(0, 60), capa: tag.capa ? await reduzCapa(tag.capa) : '', dur, inicio: 0, fim: dur, nivel: 'facil', letra: '', trechos: [], favorita: false, tam: f.size, quando: Date.now(), recorde: 0 } };
}
