// Pista de notas: as notas da música chegam da direita e a voz de cada pessoa corre por cima.
export function desenhaPista(tela, { pos, notas, versos, cs, ritmo = 1 }) {
  const w = tela.clientWidth, h = tela.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return;
  if (tela.width !== Math.round(w * d) || tela.height !== Math.round(h * d)) { tela.width = Math.round(w * d); tela.height = Math.round(h * d); }
  const g = tela.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const seg = Math.max(3.4, Math.min(8, w / 150)) / ritmo, px = w / seg, ag = w * .26, x = p => ag + (p - pos) * px, melodia = notas.some(n => n.m);
  // altura: acompanha a região da melodia que está na tela, sem sacudir
  const vis = notas.filter(n => n.f > pos - 1.5 && n.i < pos + seg), ms = vis.filter(n => n.m).map(n => n.m), E = tela.est ||= { c: 0, s: 12 };
  if (ms.length) { const a = Math.min(...ms), b = Math.max(...ms), c = (a + b) / 2, s = Math.max(11, b - a + 4); if (!E.c || Math.abs(c - E.c) > 14) { E.c = c; E.s = s; } E.c += (c - E.c) * .03; E.s += (s - E.s) * .03; }
  const topo = 12, base = h - 34, Y = m => m ? base - ((m - E.c) / E.s + .5) * (base - topo) : (topo + base) / 2, al = Math.max(13, Math.min(26, (base - topo) / E.s * 1.5)), prende = y => Math.max(topo, Math.min(base, y));
  g.fillStyle = 'rgba(255,241,214,.05)'; for (let k = 0; k < 5; k++) g.fillRect(0, topo + (base - topo) * k / 4, w, 1);
  for (const v of versos) { const a = x(v.i) - 14; if (a > 0 && a < w) { g.fillStyle = 'rgba(255,241,214,.18)'; g.fillRect(a, topo, 2, base - topo + 26); } }
  g.font = `700 ${Math.max(15, Math.min(23, h * .115))}px Barlow, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let fimT = -99;
  for (const n of vis) {
    const a = x(n.i), b = Math.max(a + 7, x(n.f) - 2), y = prende(Y(n.m)), on = pos >= n.i - .03 && pos <= n.f;
    g.beginPath(); g.roundRect(a, y - al / 2, b - a, al, al / 2); g.fillStyle = on ? 'rgba(255,241,214,.72)' : pos > n.f ? 'rgba(255,241,214,.14)' : 'rgba(255,241,214,.4)'; if (!n.m) g.fillStyle = on ? 'rgba(255,241,214,.5)' : 'rgba(255,241,214,.2)'; g.fill();
    cs.forEach((c, q) => { const p = c.pont.N[n.z]; if (!p) return; const f = al / cs.length; g.fillStyle = c.c.cor; for (const [i, k] of p.a) { const A = x(i), B = Math.max(A + 3, x(k)); g.beginPath(); g.roundRect(Math.max(a, A), y - al / 2 + q * f, Math.min(b, B) - Math.max(a, A), f, cs.length > 1 ? 2 : al / 2); g.fill(); } });
    const cheia = cs.some(c => { const p = c.pont.N[n.z]; return p && pos > n.f && p.ok >= (n.f - n.i) * .6; }); if (cheia) { g.strokeStyle = '#ffc531'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(a - 2, y - al / 2 - 2, b - a + 4, al + 4, al / 2 + 2); g.stroke(); }
    if (n.s) { const X = Math.max(a, fimT + 4); g.fillStyle = on ? '#ffc531' : pos > n.f ? 'rgba(255,241,214,.35)' : '#fff1d6'; g.fillText(n.s, X, h - 9); fimT = X + g.measureText(n.s).width; }
  }
  if (melodia) for (const c of cs) { // rastro da voz e a bolinha
    g.strokeStyle = c.c.cor; g.lineWidth = Math.max(4, al * .26); g.lineCap = g.lineJoin = 'round'; g.beginPath(); let u = null; for (const r of c.rastro) { const X = x(r.p); if (X < -10) continue; if (!r.m) { u = null; continue; } const y = prende(Y(r.m)); if (u && r.p - u.p < .16 && Math.abs(r.m - u.m) < 5) g.lineTo(X, y); else g.moveTo(X, y); u = r; } g.stroke();
    const r = c.rastro[c.rastro.length - 1]; if (r?.m && pos - r.p < .35) { const y = prende(Y(r.m)), X = x(r.p); if (r.certo) { g.fillStyle = c.c.cor + '55'; g.beginPath(); g.arc(X, y, al * 1.15, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(X, y, al * .48, 0, 7); g.fill(); g.fillStyle = c.c.cor; g.beginPath(); g.arc(X, y, al * .32, 0, 7); g.fill(); }
  }
  // o que acabou de acontecer: "Perfeito!" sobe da nota, e faíscas saltam enquanto a voz está certa
  const agora = performance.now(); for (const c of cs) {
    c.pops = (c.pops || []).filter(o => agora - o.h < 800); for (const o of c.pops) { const q = (agora - o.h) / 800; g.globalAlpha = Math.min(1, 2 - q * 2); g.font = `400 ${(o.t === 'perfeita' ? 25 : 18) * (q < .15 ? .7 + q * 2 : 1)}px Cartaz, sans-serif`; g.fillStyle = o.t === 'perfeita' ? '#ffc531' : '#fff1d6'; g.strokeStyle = 'rgba(29,10,13,.85)'; g.lineWidth = 5; const t = o.t === 'perfeita' ? 'Perfeito!' : 'Boa!', X = Math.max(6, x(o.p) - 24), y = Math.max(24, prende(Y(o.m)) - al * .8 - q * 34); g.strokeText(t, X, y); g.fillText(t, X, y); } g.globalAlpha = 1;
    const r = c.rastro[c.rastro.length - 1]; c.fagulhas ||= []; if (r?.certo && pos - r.p < .4 && c.fagulhas.length < 40) for (let k = 0; k < 2; k++) c.fagulhas.push({ x: x(r.p), y: prende(Y(r.m)), vx: -40 - Math.random() * 160, vy: (Math.random() - .5) * 220, h: agora, r: 2 + Math.random() * 3 });
    c.fagulhas = c.fagulhas.filter(f => agora - f.h < 450); for (const f of c.fagulhas) { const q = (agora - f.h) / 1000; g.globalAlpha = 1 - q / .45; g.fillStyle = f.r > 3.5 ? '#ffc531' : c.c.cor; g.beginPath(); g.arc(f.x + f.vx * q, f.y + f.vy * q + 300 * q * q, f.r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  g.fillStyle = '#ffc531'; g.fillRect(ag - 1.5, 4, 3, h - 32); g.beginPath(); g.moveTo(ag - 9, 0); g.lineTo(ag + 9, 0); g.lineTo(ag, 12); g.fill();
}
