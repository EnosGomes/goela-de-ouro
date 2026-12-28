// Divide palavras em sílabas para a letra acender no ritmo. Regras do português; nas outras línguas, aproxima.
const V = 'aeiouáéíóúâêôãõàüäöœæy', FORTE = 'aeoáéíóúâêôãõà', JUNTO = /^(ch|lh|nh|[bcdfgkptv][lr]|qu|gu|gü|sh|th|ph)$/;
const eV = c => V.includes(c);
export function silabas(pal) {
  const s = pal.toLowerCase(), n = s.length, nuc = []; let i = 0;
  while (i < n) {
    if (!eV(s[i]) || (s[i] === 'y' && eV(s[i + 1] || ''))) { i++; continue; }
    if ((s[i] === 'u' || s[i] === 'ü') && i && 'qg'.includes(s[i - 1]) && eV(s[i + 1] || '')) { i++; continue; }
    let f = i + 1; const a = s[i], b = s[f] || '';
    if (eV(b)) {
      const cai = 'iuy'.includes(b) && !(b === 'i' && (s[f + 1] === 'n' && s[f + 2] === 'h' || 'lmnrz'.includes(s[f + 1] || '.') && !eV(s[f + 2] || '')) && !'lmnrz'.includes(''));
      if (a === 'ã' && 'oe'.includes(b) || a === 'õ' && b === 'e' || FORTE.includes(a) && cai || a === 'u' && b === 'i' || a === 'i' && b === 'u' || a === 'o' && b === 'u') f++;
    }
    nuc.push([i, f]); i = f;
  }
  if (nuc.length < 2) return [pal];
  const r = []; let ini = 0;
  for (let k = 0; k + 1 < nuc.length; k++) {
    const a = nuc[k][1], b = nuc[k + 1][0], m = s.slice(a, b); let c;
    if (!m.length) c = a; else if (m.length === 1) c = a; else { const u = m.slice(-2); c = JUNTO.test(u) ? b - 2 : b - 1; if (/[-']/.test(m)) c = a + m.search(/[-']/) + 1; }
    r.push(pal.slice(ini, c)); ini = c;
  }
  r.push(pal.slice(ini)); return r;
}
