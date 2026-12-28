// Lê a legenda gravada na imagem do vídeo: acha as linhas, lê o texto e vê quando cada palavra muda de cor.
const L = 640, base = new URL('../lib/ocr/', import.meta.url).href;
const claro = (d, p) => Math.max(d[p], d[p + 1], d[p + 2]);
function linhasDe(d, w, h) { // máscara de letra: traço claro com escuro bem perto
  const M = new Uint8Array(w * h), c = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) c[i] = claro(d, i * 4);
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const i = y * w + x; if (c[i] < 150) continue; const m = Math.min(c[i - 3], c[i + 3], c[i - 3 * w], c[i + 3 * w], c[i - 2], c[i + 2]); if (m < c[i] * .55) M[i] = 1; }
  const soma = new Int32Array(h); for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) s += M[y * w + x]; soma[y] = s; }
  const r = []; let ini = -1, buraco = 0; for (let y = 0; y <= h; y++) { if (y < h && soma[y] > w * .012) { if (ini < 0) ini = y; buraco = 0; } else if (ini >= 0 && (++buraco > 2 || y === h)) { const f = y - buraco + 1; if (f - ini >= 9 && f - ini <= h * .24) { const col = new Uint8Array(w / 4), px = new Set(); let n = 0; for (let x = 0; x < w; x++) for (let k = ini; k < f; k++) if (M[k * w + x]) { col[x >> 2] = 1; px.add((k >> 1) * w + (x >> 1)); } for (const v of col) n += v; if (n > w * .02) r.push({ y0: ini, y1: f, px, n }); } ini = -1; buraco = 0; } }
  return { M, r };
}
// a mesma linha continua na tela? compara o desenho das letras, não só a largura
const iou = (a, b) => { let i = 0; for (const k of a) if (b.has(k)) i++; return i / (a.size + b.size - i || 1); };

export async function leLegenda(blob, { diz, sinal }) {
  const v = document.createElement('video'), u = URL.createObjectURL(blob); v.muted = true; v.playsInline = true; v.src = u; v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:.01;left:0;bottom:0;z-index:-1'; document.body.append(v);
  try {
    await new Promise((ok, erro) => { v.onloadeddata = ok; v.onerror = () => erro(new Error('video')); }); if (!v.videoWidth) return [];
    const H = Math.round(L * v.videoHeight / v.videoWidth / 2) * 2, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = L; c.height = H; const vivos = [], fim = [];
    const olha = t => {
      g.drawImage(v, 0, 0, L, H); const d = g.getImageData(0, 0, L, H).data, { M, r } = linhasDe(d, L, H);
      for (const x of r) {
        const cy = (x.y0 + x.y1) / 2; let k = vivos.find(z => Math.abs((z.y0 + z.y1) / 2 - cy) < 7 && iou(z.px, x.px) > .5);
        if (!k) { let a = 1e9, b = 0; for (const q of x.px) { const X = q % L * 2; if (X < a) a = X; if (X > b) b = X; } k = { esq: a, dir: b, y0: x.y0, y1: x.y1, px: x.px, t0: t, cor: [], n: 0 }; vivos.push(k); }
        const cel = new Float32Array(L / 8 * 3), q = new Float32Array(L / 8); for (let y = x.y0; y < x.y1; y++) for (let X = 0; X < L; X++) { const i = y * L + X; if (M[i]) { const z = X >> 3; q[z]++; cel[z * 3] += d[i * 4]; cel[z * 3 + 1] += d[i * 4 + 1]; cel[z * 3 + 2] += d[i * 4 + 2]; } }
        for (let z = 0; z < q.length; z++) if (q[z] > 2) { cel[z * 3] /= q[z]; cel[z * 3 + 1] /= q[z]; cel[z * 3 + 2] /= q[z]; } else cel[z * 3] = -1; k.cor.push([t, cel]); k.t1 = t; k.n++;
        if (k.n === 3 || k.n === 9) { const e = Math.min(3, Math.max(1, v.videoWidth / L)), p = 5, y0 = Math.max(0, k.y0 - p), y1 = Math.min(H, k.y1 + p), i = document.createElement('canvas'); i.width = L * e; i.height = (y1 - y0) * e; i.getContext('2d').drawImage(v, 0, y0 / H * v.videoHeight, v.videoWidth, (y1 - y0) / H * v.videoHeight, 0, 0, i.width, i.height); (k.imgs ||= []).push(i); k.e = e; }
      }
      for (let k = vivos.length - 1; k >= 0; k--) if (t - vivos[k].t1 > .45) fim.push(...vivos.splice(k, 1));
    };
    await new Promise((ok, erro) => {
      let ult = -1, parado = performance.now(); const passo = (_, m) => { const t = m?.mediaTime ?? v.currentTime; if (t - ult >= .09) { ult = t; olha(t); diz('legenda', t / v.duration * .7); } parado = performance.now(); if (!v.ended && !sinal?.aborted) v.requestVideoFrameCallback(passo); };
      if (!v.requestVideoFrameCallback) return erro(new Error('Este navegador não lê a legenda do vídeo. Use o Chrome.')); v.requestVideoFrameCallback(passo); v.onended = ok; v.playbackRate = 4; v.play().catch(erro);
      const g = setInterval(() => { if (v.ended || sinal?.aborted) { clearInterval(g); sinal?.aborted ? erro(new Error('cancelado')) : ok(); } else if (performance.now() - parado > 12000) { clearInterval(g); erro(new Error('O vídeo parou no meio da leitura. Deixe esta aba na frente e tente de novo.')); } else if (v.paused && !document.hidden) v.play().catch(() => {}); }, 500);
    });
    fim.push(...vivos); const T = fim.filter(k => k.imgs && k.t1 - k.t0 > .5); if (!T.length) return [];
    // onde e quando a cor virou, coluna por coluna
    for (const k of T) {
      const n = L / 8, tc = new Float32Array(n).fill(-1), base_ = k.cor.slice(0, 3); let tem = 0, virou = 0;
      for (let z = 0; z < n; z++) { const a = base_.map(b => b[1].subarray(z * 3, z * 3 + 3)).find(x => x[0] >= 0); if (!a) continue; tem++; let seg = 0; for (const [t, s] of k.cor) { if (s[z * 3] < 0) continue; const D = Math.hypot(s[z * 3] - a[0], s[z * 3 + 1] - a[1], s[z * 3 + 2] - a[2]); if (D > 75) { if (!seg) tc[z] = t; if (++seg > 2) break; } else { seg = 0; tc[z] = -1; } } if (tc[z] >= 0) virou++; }
      const x = []; for (let z = 0; z < n; z++) if (tc[z] >= 0) x.push(tc[z]); let sobe = 0; for (let i = 1; i < x.length; i++) if (x[i] >= x[i - 1] - .02) sobe++; k.tc = tc; k.pinta = virou > tem * .6 && x.length > 3 && sobe > x.length * .72 && x[x.length - 1] - x[0] > .25;
    }
    const pintam = T.filter(k => k.pinta).length, U = pintam > T.length * .35 ? T.filter(k => k.pinta) : T;
    const { createWorker } = await import('../lib/ocr/tesseract.esm.min.js').then(m => m.default || m), w = await createWorker('por', 1, { workerPath: base + 'worker.min.js', corePath: base.replace(/\/$/, ''), langPath: base.replace(/\/$/, ''), workerBlobURL: false, gzip: true, cacheMethod: 'none' });
    try {
      await w.setParameters({ tessedit_pageseg_mode: '7' }); let k = 0;
      for (const x of U) {
        if (sinal?.aborted) throw new Error('cancelado'); let bom = null;
        for (const i of x.imgs) for (const alt of [58, 44]) { // lê em dois tamanhos e fica com a leitura mais segura
          if (bom && bom.conf > 88 && bom.cobre > .85) break; const W = i.width, H2 = i.height, d = i.getContext('2d').getImageData(0, 0, W, H2).data, t = document.createElement('canvas'), q = t.getContext('2d'), o = q.createImageData(W, H2); t.width = W; t.height = H2;
          for (let j = 0; j < W * H2; j++) { const y = claro(d, j * 4), v = y < 110 ? 255 : y > 190 ? 0 : 255 - (y - 110) * 3.1; o.data[j * 4] = o.data[j * 4 + 1] = o.data[j * 4 + 2] = v; o.data[j * 4 + 3] = 255; } q.putImageData(o, 0, 0);
          const b = document.createElement('canvas'), f = alt / H2, M = 20; b.width = W * f + 2 * M; b.height = H2 * f + 2 * M; const bg = b.getContext('2d'); bg.fillStyle = '#fff'; bg.fillRect(0, 0, b.width, b.height); bg.imageSmoothingQuality = 'high'; bg.drawImage(t, M, M, W * f, H2 * f);
          const { data } = await w.recognize(b, {}, { blocks: true }), ws = (data.blocks || []).flatMap(z => z.paragraphs.flatMap(y => y.lines.flatMap(l => l.words))).filter(z => /[\p{L}\p{N}]/u.test(z.text)), pal = ws.map(z => ({ p: z.text.replace(/[|_~=<>{}\[\]\\]/g, ''), c: z.confidence, x0: (z.bbox.x0 - M) / f / x.e, x1: (z.bbox.x1 - M) / f / x.e })).filter(z => z.c > 12), conf = pal.length ? pal.reduce((s, z) => s + z.c * z.p.length, 0) / pal.reduce((s, z) => s + z.p.length, 0) : 0, vale = conf * Math.sqrt(pal.reduce((s, z) => s + z.p.length, 0)), cobre = pal.length ? (pal[pal.length - 1].x1 - pal[0].x0) / Math.max(1, (x.dir - x.esq)) : 0; if (!bom || vale > bom.vale) bom = { pal, conf, vale, cobre };
        }
        x.pal = bom.pal; x.conf = bom.conf; diz('legenda', .7 + .3 * ++k / U.length);
      }
    } finally { await w.terminate(); }
    const B = U.filter(x => x.pal.length && (x.conf > 45 || x.pinta)); let linhas = [];
    for (const x of B.filter(x => x.pinta)) { // tempo da palavra: quando a cor chegou nela
      const em = (X, dir) => { let z = Math.round(X / 8); for (let q = 0; q < 12; q++) { const a = x.tc[z + q * dir]; if (a >= 0) return Math.max(0, a - .1); } return -1; }, l = x.pal.map(p => ({ p: p.p, i: em(p.x0 + 3, 1), f: em(p.x1 - 3, -1) })); for (let k = 0; k < l.length; k++) { if (l[k].i < 0) l[k].i = l[k - 1]?.f ?? x.t0; if (l[k].f < l[k].i + .08) l[k].f = Math.max(l[k].i + .15, l[k + 1]?.i > 0 ? l[k + 1].i : 0); } linhas.push(l);
    }
    const par = B.filter(x => !x.pinta).sort((a, b) => a.t0 - b.t0 || a.y0 - b.y0); // sem cor: divide o tempo de tela entre as linhas
    for (let a = 0; a < par.length;) { let b = a; while (b + 1 < par.length && par[b + 1].t0 - par[a].t0 < .4) b++; const g = par.slice(a, b + 1).sort((x, y) => x.y0 - y.y0), t0 = g[0].t0 + .15, t1 = Math.max(...g.map(x => x.t1)) - .1, tot = g.reduce((s, x) => s + x.pal.reduce((q, p) => q + p.p.length + 1, 0), 0); let t = t0; for (const x of g) linhas.push(x.pal.map(p => { const d = (t1 - t0) * (p.p.length + 1) / tot, r = { p: p.p, i: t, f: t + d * .96 }; t += d; return r; })); a = b + 1; }
    linhas = linhas.sort((a, b) => a[0].i - b[0].i); linhas.pinta = pintam > 0; return linhas;
  } finally { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(u); }
}
