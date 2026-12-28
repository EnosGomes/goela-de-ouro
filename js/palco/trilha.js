// Faixa de baixo: mostra quando cantar e o rastro da voz
export function desenhaTrilha(tela, { pos, trechos, rastro, cor, notas, livre }) {
  const w = tela.clientWidth, h = tela.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return;
  if (tela.width !== Math.round(w * d) || tela.height !== Math.round(h * d)) { tela.width = Math.round(w * d); tela.height = Math.round(h * d); }
  const g = tela.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const seg = Math.max(5, Math.min(11, w / 110)), px = w / seg, agora = w * .32, x = p => agora + (p - pos) * px;
  if (livre) { g.fillStyle = 'rgba(255,241,214,.07)'; g.fillRect(0, h * .16, w, h * .68); }
  trechos.forEach((t, i) => {
    const a = x(t.i), b = x(t.f); if (b < -20 || a > w + 20) return;
    const dentro = pos >= t.i && pos <= t.f, n = notas?.[i];
    g.fillStyle = n != null ? (n >= 60 ? 'rgba(255,197,49,.34)' : 'rgba(255,241,214,.1)') : dentro ? 'rgba(255,241,214,.32)' : 'rgba(255,241,214,.17)';
    g.beginPath(); g.roundRect(a, h * .14, Math.max(6, b - a), h * .72, 12); g.fill();
    if (n == null) { g.fillStyle = '#fff1d6'; g.beginPath(); g.roundRect(a, h * .14, 6, h * .72, 3); g.fill(); }
  });
  const m = rastro.filter(r => r.m).map(r => r.m).sort((a, b) => a - b), meio = m.length ? m[m.length >> 1] : 60, y = v => h * .5 - Math.max(-1, Math.min(1, (v - meio) / 11)) * h * .3;
  g.strokeStyle = cor; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(5, h * .075); g.beginPath(); let ant = null;
  for (const r of rastro) { const X = x(r.p); if (X < -20) continue; if (r.voz && r.m && ant && r.p - ant.p < .2 && Math.abs(r.m - ant.m) < 7) g.lineTo(X, y(r.m)); else if (r.voz && r.m) { g.moveTo(X, y(r.m)); g.lineTo(X + .1, y(r.m)); } if (r.m) ant = r; }
  g.stroke(); g.fillStyle = '#ffc531'; g.fillRect(agora - 1.5, 0, 3, h); g.beginPath(); g.moveTo(agora - 9, 0); g.lineTo(agora + 9, 0); g.lineTo(agora, 11); g.fill();
}
