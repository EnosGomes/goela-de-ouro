// O palco é uma boca gigante: dentes viram luzes, a campainha é de ouro e a plateia pula embaixo.
const C = { noite: '#04262b', noite2: '#0c5057', labio: '#d8321f', labio2: '#ff5a3c', labio3: '#8d1712', goela: '#3a0713', goela2: '#7a1226', dente: '#fff1d6', denteOff: '#b99f86', ouro: '#ffc531', ouro2: '#c97a0a', lingua: '#f2647a' };
const BAND = ['#ffc531', '#ff5a3c', '#38c6d9', '#8fd14f', '#ff8fb0'];
const TAU = Math.PI * 2, sg = Math.sign, ab = Math.abs;
function boca(g, cx, cy, a, b, n = 4.6, arco = 0) {
  g.beginPath();
  for (let k = 0; k <= 96; k++) {
    const t = k / 96 * TAU, c = Math.cos(t), s = Math.sin(t); let x = a * sg(c) * ab(c) ** (2 / n), y = b * sg(s) * ab(s) ** (2 / n);
    if (arco && y < 0) y += arco * Math.exp(-((x / (a * .16)) ** 2)) - arco * .55 * Math.exp(-(((ab(x) - a * .36) / (a * .24)) ** 2));
    k ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y);
  }
  g.closePath();
}
export class Cena {
  constructor(tela) {
    this.tela = tela; this.g = tela.getContext('2d'); this.voz = 0; this.luz = 0; this.combo = 0; this.batida = 0; this.peda = []; this.balanco = 0; this.vb = 0;
    this.alvo = { x: 0, y: 0, w: 10, h: 10 }; this.chao = 0; this.quali = 1; this.lentos = 0; this.calma = matchMedia('(prefers-reduced-motion: reduce)');
    this.gente = Array.from({ length: 34 }, (_, i) => ({ x: (i + .5 + Math.sin(i * 9) * .3) / 34, r: .8 + (Math.sin(i * 5.1) + 1) * .25, f: i * 1.7, braco: i % 3 === 0, fila: i % 2 }));
  }
  mede(alvo, chao) {
    const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5) * this.quali, k = [W, H, d, alvo.x, alvo.y, alvo.w, alvo.h, chao].map(Math.round).join() + d;
    if (k === this.chave) return; this.chave = k; this.W = W; this.H = H; this.d = d; this.alvo = alvo; this.chao = chao;
    this.tela.width = W * d; this.tela.height = H * d; this.pinta();
  }
  pinta() { // tudo que não se mexe é desenhado uma vez só
    const f = this.fundo = document.createElement('canvas'), { W, H, d, alvo: r } = this; f.width = W * d; f.height = H * d; const g = f.getContext('2d'); g.scale(d, d);
    const ceu = g.createLinearGradient(0, 0, 0, H); ceu.addColorStop(0, C.noite); ceu.addColorStop(1, C.noite2); g.fillStyle = ceu; g.fillRect(0, 0, W, H);
    const cx = this.cx = r.x + r.w / 2, cy = this.cy = r.y + r.h / 2, l = Math.min(W, H);
    // raios de cartaz de festa atrás da boca
    g.save(); g.translate(cx, cy); g.fillStyle = 'rgba(255,197,49,.055)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, W + H, i / 18 * TAU, (i + .5) / 18 * TAU); g.fill(); } g.restore();
    // bandeirinhas
    const cordas = W > 700 ? [[-20, H * .03, W * .5, H * .015, H * .13], [W * .5, H * .015, W + 20, H * .03, H * .13], [-20, H * .22, W * .2, -10, H * .1], [W * .8, -10, W + 20, H * .22, H * .1]] : [[-10, 6, W + 10, 6, H * .05]];
    this.lampadas = [];
    for (const [x0, y0, x1, y1, q] of cordas) {
      const p = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + q * 4 * t * (1 - t)], n = Math.max(6, Math.round(Math.hypot(x1 - x0, y1 - y0) / 44));
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(...p(i / 40)); g.stroke();
      for (let i = 0; i < n; i++) { const [x, y] = p((i + .5) / n), s = l * .02 + 5; g.fillStyle = BAND[(i + Math.round(x0)) % 5 < 0 ? 0 : (i + Math.abs(Math.round(x0))) % 5]; g.beginPath(); g.moveTo(x - s * .62, y); g.lineTo(x + s * .62, y); g.lineTo(x + s * .62, y + s * 1.7); g.lineTo(x, y + s * 1.15); g.lineTo(x - s * .62, y + s * 1.7); g.fill(); }
    }
    // boca
    const th = this.th = Math.max(16, r.h * .11), a = this.a = r.w * .56 + 8, b = this.b = r.h * .5 * 1.1 + th * .75, by = this.by = cy - th * .45, lab = this.lab = Math.max(14, Math.min(r.w * .055, r.h * .12));
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.shadowOffsetY = 18; g.fillStyle = C.labio3; boca(g, cx, by, a + lab, b + lab, 3.6, lab * .9); g.fill(); g.restore();
    const lg = g.createLinearGradient(0, by - b - lab, 0, by + b + lab); lg.addColorStop(0, C.labio); lg.addColorStop(.12, C.labio2); lg.addColorStop(.2, C.labio); lg.addColorStop(.85, C.labio); lg.addColorStop(.93, C.labio2); lg.addColorStop(1, C.labio3);
    g.fillStyle = lg; boca(g, cx, by - 2, a + lab * .93, b + lab * .9, 3.6, lab * .9); g.fill();
    g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,240,220,.5)'; g.lineWidth = lab * .13; g.beginPath(); g.ellipse(cx, by + b + lab * .1, a * .5, lab * .42, 0, Math.PI * .62, Math.PI * .84); g.stroke(); g.beginPath(); g.moveTo(cx - a * .5, by - b - lab * .62); g.quadraticCurveTo(cx - a * .4, by - b - lab * .82, cx - a * .26, by - b - lab * .8); g.stroke(); g.restore();
    const gg = g.createRadialGradient(cx, by, 10, cx, by, a); gg.addColorStop(0, '#22030b'); gg.addColorStop(.55, C.goela); gg.addColorStop(1, C.goela2);
    g.fillStyle = gg; boca(g, cx, by, a, b); g.fill(); g.save(); g.clip();
    g.strokeStyle = 'rgba(255,120,120,.07)'; g.lineWidth = lab * .5; for (let i = 1; i < 6; i++) { boca(g, cx, by, a * i / 6, b * i / 6, 3); g.stroke(); }
    const li = g.createLinearGradient(0, by + b * .55, 0, by + b); li.addColorStop(0, C.lingua); li.addColorStop(1, '#b32f4c'); g.fillStyle = li; g.beginPath(); g.ellipse(cx, by + b * 1.12, a * .72, b * .42, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(110,10,40,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, by + b * .74); g.lineTo(cx, by + b); g.stroke(); g.restore();
    const n = this.nd = Math.max(8, Math.min(20, Math.round(a * 2 / (th * 1.15)))) & ~1; this.ld = a * 1.8 / n;
  }
  joga(tipo, n = 1) {
    if (this.calma.matches) n = Math.ceil(n / 6);
    for (let i = 0; i < n; i++) if (this.peda.length < 160) {
      if (tipo === 'tomate') { const lado = Math.random() < .5 ? -1 : 1; this.peda.push({ tipo, x: this.cx + lado * this.W * .42, y: this.chao, vx: -lado * this.W * (.18 + Math.random() * .12), vy: -this.H * 1.25, r: this.lab * .5, v: 1.7, alvo: lado * (this.a + this.lab * .4), t: 0 }); }
      else this.peda.push({ tipo, x: this.cx + (Math.random() - .5) * this.a * 2.2, y: this.by - this.b - Math.random() * 40, vx: (Math.random() - .5) * 160, vy: -60 - Math.random() * 120, r: 4 + Math.random() * 5, cor: BAND[i % 5], v: 2.6, t: 0, g: Math.random() * 6 });
    }
  }
  desenha(dt, { voz = 0, som = 0, cor = C.ouro, campainha = true } = {}) {
    const { g, W, H, d, cx, by, a, b, th, lab } = this; if (!W) return;
    // se o aparelho não acompanha, baixa a qualidade
    if (dt > .028 && dt < .2) { if (++this.lentos > 90 && this.quali > .5) { this.quali -= .25; this.lentos = 0; } } else this.lentos = Math.max(0, this.lentos - 1);
    const calma = this.calma.matches, t = this.tt = (this.tt || 0) + dt;
    this.voz += (voz - this.voz) * Math.min(1, dt * 14); this.batida += (som - this.batida) * Math.min(1, dt * 12); this.luz += ((voz > .05 ? 1 : 0) - this.luz) * dt * 3;
    g.setTransform(d, 0, 0, d, 0, 0); g.drawImage(this.fundo, 0, 0, W, H);
    if (this.luz > .03) { // canhões de luz
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.luz * (.1 + Math.min(this.combo, 8) * .012);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = cx + s * W * (.5 - i * .08), y = this.chao, an = -Math.PI / 2 - s * (.35 + i * .25 + (calma ? 0 : Math.sin(t * (.9 + i * .4)) * .16)), L = H * 1.2; g.fillStyle = i ? cor : C.ouro; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an - .07) * L, y + Math.sin(an - .07) * L); g.lineTo(x + Math.cos(an + .07) * L, y + Math.sin(an + .07) * L); g.fill(); }
      g.restore();
    }
    // dentes: medidor de voz, do meio para os lados
    g.save(); boca(g, cx, by, a, b); g.clip();
    const n = this.nd, ld = this.ld, acesos = this.voz * n / 2;
    for (let i = 0; i < n; i++) {
      const k = i < n / 2 ? n / 2 - 1 - i : i - n / 2, x = cx + (i - n / 2) * ld, frente = k < 1 ? 1.16 : k < 2 ? 1.02 : k < 3 ? 1.12 : .92, on = k < acesos;
      const topo = by - b * (1 - (ab(i + .5 - n / 2) / (n / 2) * .9) ** 4.6) ** (1 / 4.6);
      g.fillStyle = on ? (k < this.combo ? C.ouro : '#fffaf0') : C.dente; g.globalAlpha = 1; if (on) { g.shadowColor = C.ouro; g.shadowBlur = this.quali > .6 ? 18 : 0; }
      g.beginPath(); g.roundRect(x + 1, topo - th, ld - 2, th * 1.75 * frente, [0, 0, ld * .34, ld * .34]); g.fill(); g.shadowBlur = 0;
      if (!on) { g.fillStyle = 'rgba(70,10,20,.32)'; g.fill(); } g.fillStyle = 'rgba(120,60,20,.13)'; g.fillRect(x + ld - 4, topo - th, 2.5, th * 1.4 * frente);
    }
    if (campainha) { // campainha de ouro
      this.vb += (-this.balanco * 60 - this.vb * 2.2) * dt + (this.voz > .1 && !calma ? Math.sin(t * 23) * this.voz * dt * 9 : 0) + (calma ? 0 : Math.sin(t * 1.3) * dt * .5); this.balanco += this.vb * dt; this.balanco = Math.max(-.5, Math.min(.5, this.balanco));
      const L = b * .3, R = Math.min(b * .115, a * .1) * (1 + this.voz * .12), ax = cx, ay = by - b + th * .3, x = ax + Math.sin(this.balanco) * L, y = ay + th * .5 + Math.cos(this.balanco) * L;
      const gr = g.createLinearGradient(x - R, y - R, x + R, y + R); gr.addColorStop(0, '#fff2b0'); gr.addColorStop(.35, C.ouro); gr.addColorStop(1, C.ouro2); g.fillStyle = gr;
      if (this.voz > .1) { g.shadowColor = C.ouro; g.shadowBlur = 40 * this.voz; }
      g.beginPath(); g.moveTo(ax - R * 1.5, ay); g.quadraticCurveTo(x - R * .4, (ay + y) / 2, x - R * .95, y); g.arc(x, y, R, Math.PI, 0, true); g.quadraticCurveTo(x + R * .4, (ay + y) / 2, ax + R * 1.5, ay); g.fill(); g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - R * .38, y - R * .1, R * .16, R * .34, .4, 0, TAU); g.fill();
    }
    g.restore();
    // plateia
    const base = this.chao, u = Math.max(9, Math.min(W, H * 1.6) / 62);
    for (const fila of [0, 1]) {
      g.fillStyle = fila ? '#021417' : '#063339';
      for (const p of this.gente) {
        if (p.fila !== fila) continue; const pulo = calma ? 0 : Math.abs(Math.sin(t * 4.2 + p.f)) * u * (.25 + this.batida * 1.3 + this.luz * .5), r = u * p.r, x = p.x * W, y = base - r * (fila ? .5 : 1.6) - pulo;
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.beginPath(); g.roundRect(x - r * 1.5, y + r * .8, r * 3, u * 6, r); g.fill();
        if (p.braco && this.luz > .25) { g.strokeStyle = g.fillStyle; g.lineWidth = r * .6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + r * 1.1, y + r * 1.4); g.lineTo(x + r * 1.9 + (calma ? 0 : Math.sin(t * 5 + p.f) * r * .7), y - r * 1.8 * this.luz); g.stroke(); }
      }
    }
    for (const p of this.peda) {
      p.t += dt; p.v -= dt; 
      if (p.tipo === 'tomate') {
        if (p.bateu) { g.globalAlpha = Math.min(1, p.v); g.fillStyle = '#ff3b22'; g.beginPath(); for (let i = 0; i < 18; i++) { const q = i / 18 * TAU, R = p.r * (i % 2 ? .95 : 1.7 + Math.sin(i * 7) * .4); g.lineTo(p.x + Math.cos(q) * R, p.y + Math.sin(q) * R); } g.fill(); g.fillStyle = '#ffb37a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(p.x + Math.cos(i * 1.3) * p.r * .5, p.y + Math.sin(i * 1.3) * p.r * .5, p.r * .1, 0, TAU); g.fill(); } g.globalAlpha = 1; }
        else { p.vy += H * 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vy > 0 || p.t > .75) { p.bateu = true; p.v = 2.2; } g.fillStyle = '#ff3b22'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.strokeStyle = '#4e9b35'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x - p.r * .5, p.y - p.r * .8); g.lineTo(p.x + p.r * .5, p.y - p.r * .8); g.stroke(); }
      } else { p.vy += 260 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.g + p.t * 4); g.fillStyle = p.cor; g.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); g.restore(); }
    }
    this.peda = this.peda.filter(p => p.v > 0 && p.y < H + 40);
  }
}
