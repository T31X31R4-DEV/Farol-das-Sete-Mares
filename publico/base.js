// Montagem de elementos: texto de jogador entra sempre como texto, nunca como HTML.
export function h(tag, at = {}, ...fs) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'svg') e.innerHTML = v;                       // só desenhos de cenas.js
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...fs.flat(9).filter(f => f != null && f !== false).map(f => f instanceof Node ? f : String(f)));
  return e;
}
export const tempo = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let t; export function aviso(m) { const a = document.getElementById('aviso'); a.textContent = m; a.classList.add('vis'); clearTimeout(t); t = setTimeout(() => a.classList.remove('vis'), 4200); }
export async function pede(rota, corpo) {
  let r; try { r = await fetch(rota, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {}); } catch { throw new Error('Sem conexão com o jogo. Verifique a internet.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || 'O servidor não respondeu.'), { st: r.status }); return j;
}
