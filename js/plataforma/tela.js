// h('button', { class: 'x', onclick: f }, 'texto'): nunca usa HTML vindo de fora
export function h(nome, props = {}, ...filhos) {
  const e = document.createElement(nome);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && !['list', 'type', 'role'].includes(k) && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat().filter(f => f != null && f !== false));
  return e;
}
export const $ = id => document.getElementById(id);
export const tempo = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const leTempo = t => { const p = String(t).trim().split(':').map(Number); return p.some(isNaN) ? NaN : p.reduce((a, b) => a * 60 + b, 0); };
export const tamanho = b => b > 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';

let some;
export function avisa(texto, ms = 4500) {
  const a = $('aviso'); a.textContent = texto; a.hidden = false;
  clearTimeout(some); some = setTimeout(() => { a.hidden = true; }, ms);
}
export function pergunta(titulo, texto, sim, nao = 'Cancelar') {
  return new Promise(ok => {
    const d = h('dialog', { class: 'caixa' }, h('h2', {}, titulo), h('p', {}, texto),
      h('div', { class: 'linha' }, h('button', { class: 'b', onclick: () => d.close('nao') }, nao),
        h('button', { class: 'b forte', onclick: () => d.close('sim') }, sim)));
    d.addEventListener('close', () => { d.remove(); ok(d.returnValue === 'sim'); });
    document.body.append(d); d.showModal();
  });
}
