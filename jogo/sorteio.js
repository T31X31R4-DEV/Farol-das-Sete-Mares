'use strict';
// Sorteios e geradores de enigmas. Todo enigma gerado aqui tem uma única solução (ou aceita qualquer uma que funcione).
const { randomInt } = require('node:crypto');
const ate = n => randomInt(n);                                   // 0 .. n-1
const entre = (a, b) => a + ate(b - a + 1);
const um = v => v[ate(v.length)];
function embaralha(v) {
  v = v.slice();
  for (let i = v.length - 1; i > 0; i--) { const j = ate(i + 1); [v[i], v[j]] = [v[j], v[i]]; }
  return v;
}
function permutacoes(v) {
  if (v.length < 2) return [v];
  return v.flatMap((x, i) => permutacoes([...v.slice(0, i), ...v.slice(i + 1)]).map(p => [x, ...p]));
}

/** Pistas de ordem que deixam uma só arrumação possível. nomes: {id: 'o cabo vermelho'}; diretas: permite "é o 3º". */
function pistasDeOrdem(ordem, nomes, { diretas = 0, lugar = 'posição', coisa = '' } = {}) {
  const c = [], pos = Object.fromEntries(ordem.map((x, i) => [x, i])), N = ordem.length;
  const M = id => nomes[id][0].toUpperCase() + nomes[id].slice(1);
  for (const a of ordem) {
    if (diretas) c.push({ t: `${M(a)} fica na ${lugar} ${pos[a] + 1}.`, f: p => p.indexOf(a) === pos[a], peso: 3 });
    if (pos[a] > 0 && pos[a] < N - 1) c.push({ t: `${M(a)} não fica em nenhuma das pontas.`, f: p => p.indexOf(a) > 0 && p.indexOf(a) < N - 1 });
    for (const b of ordem) {
      if (a === b) continue;
      const d = pos[b] - pos[a];
      if (d === 1) c.push({ t: `${M(a)} fica logo à esquerda de ${nomes[b]}.`, f: p => p.indexOf(b) - p.indexOf(a) === 1 });
      if (d > 1) c.push({ t: `${M(a)} fica em algum lugar à esquerda de ${nomes[b]}.`, f: p => p.indexOf(b) > p.indexOf(a) });
      if (a < b && Math.abs(d) > 1) {
        c.push({ t: `${M(a)} e ${nomes[b]} não se encostam.`, f: p => Math.abs(p.indexOf(a) - p.indexOf(b)) > 1 });
        const k = Math.abs(d) - 1;
        c.push({ t: `Entre ${nomes[a]} e ${nomes[b]} há exatamente ${k} ${coisa}${k > 1 ? 's' : ''}.`, f: p => Math.abs(p.indexOf(a) - p.indexOf(b)) === k + 1 });
      }
    }
  }
  const todas = permutacoes(ordem.slice().sort());
  let resta = todas, usa = [], direta = 0;
  for (const p of embaralha(c)) {
    if (p.peso && direta >= diretas) continue;
    const n = resta.filter(p.f);
    if (n.length < resta.length) { resta = n; usa.push(p); if (p.peso) direta++; }
    if (resta.length === 1) break;
  }
  for (const p of usa.slice()) {                                 // tira as que sobram
    const sem = usa.filter(x => x !== p);
    if (todas.filter(o => sem.every(x => x.f(o))).length === 1) usa = sem;
  }
  return { textos: usa.map(p => p.t.replace(/ de ([oa]) /g, ' d$1 ')), confere: o => usa.every(p => p.f(o)) };
}

/** Seis válvulas e uma pressão-alvo que só uma combinação (de 3 ou 4 abertas) alcança. */
function valvulas(min = 3, max = 4) {
  for (;;) {
    const v = embaralha(Array.from({ length: 23 }, (_, i) => i + 3)).slice(0, 6);
    const certas = embaralha([0, 1, 2, 3, 4, 5]).slice(0, entre(min, max));
    const alvo = certas.reduce((s, i) => s + v[i], 0);
    let n = 0;
    for (let m = 0; m < 64; m++) if (v.reduce((s, x, i) => s + (m >> i & 1 ? x : 0), 0) === alvo) n++;
    if (n === 1) return { v, alvo, certas: certas.sort() };
  }
}

/** Frequência de 3 algarismos e as pistas que só ela cumpre. */
function frequencia() {
  const primo = n => [2, 3, 5, 7].includes(n);
  for (;;) {
    const n = entre(120, 987), [a, b, c] = String(n).split('').map(Number);
    if (!a || !b || !c || new Set([a, b, c]).size < 3) continue;
    const cand = [
      [`Os três algarismos somam ${a + b + c}.`, (x, y, z) => x + y + z === a + b + c],
      [`O primeiro algarismo é ${a > c ? 'maior' : 'menor'} que o último, e a diferença é ${Math.abs(a - c)}.`, (x, y, z) => x - z === a - c],
      [`O algarismo do meio ${primo(b) ? 'é' : 'não é'} um número primo.`, (x, y) => primo(y) === primo(b)],
      [`Multiplicando o primeiro pelo do meio dá ${a * b}.`, (x, y) => x * y === a * b],
      [`O número inteiro é ${n % 2 ? 'ímpar' : 'par'}.`, (x, y, z) => z % 2 === n % 2],
    ];
    let usa = [];
    const conta = u => { let k = 0; for (let i = 100; i < 1000; i++) { const d = String(i).split('').map(Number); if (d.every(Boolean) && new Set(d).size === 3 && u.every(p => p[1](...d))) k++; } return k; };
    for (const p of embaralha(cand)) { if (conta([...usa, p]) < conta(usa)) usa.push(p); if (conta(usa) === 1) break; }
    if (conta(usa) === 1 && usa.length >= 3) return { n, pistas: ['Os três algarismos são diferentes e nenhum é zero.', ...usa.map(p => p[0])] };
  }
}

const PASSO = { N: [0, -1], S: [0, 1], L: [1, 0], O: [-1, 0] };
/** Caminho na carta 8×8: trechos de direção e distância, sem sair do mapa. */
function rota(trechos = 6) {
  for (;;) {
    let x = entre(1, 6), y = entre(1, 6); const ini = [x, y], passos = []; let ant = '';
    for (let i = 0; i < trechos; i++) {
      const ops = [];
      for (const d of 'NSLO') for (let k = 1; k <= 5; k++) {
        const nx = x + PASSO[d][0] * k, ny = y + PASSO[d][1] * k;
        if (nx >= 0 && ny >= 0 && nx < 8 && ny < 8 && !(ant && ('NS'.includes(ant) === 'NS'.includes(d)))) ops.push([d, k, nx, ny]);
      }
      const o = um(ops); passos.push([o[0], o[1]]); [ant, , x, y] = o;
    }
    if (new Set(passos.map(p => p[0])).size === 4 && Math.abs(x - ini[0]) + Math.abs(y - ini[1]) > 2) return { ini, passos, fim: [x, y] };
  }
}

/** Trajeto da luz numa grade com espelhos. esp: {"x,y": '/' ou '\\'} */
function raio(n, linha, esp) {
  let x = -1, y = linha, dx = 1, dy = 0; const cam = [[x, y]];
  for (let i = 0; i < 200; i++) {
    x += dx; y += dy; cam.push([x, y]);
    if (x < 0 || y < 0 || x >= n || y >= n) return cam;
    const e = esp[`${x},${y}`];
    if (e === '/') [dx, dy] = [-dy, -dx]; else if (e === '\\') [dx, dy] = [dy, dx];
  }
  return cam;
}
function espelhos(voltas = 7, iscas = 6, n = 7) {
  for (;;) {
    const linha = entre(1, n - 2), certo = {}, passou = new Set();
    let x = -1, y = linha, dx = 1, dy = 0, bom = true;
    for (let i = 0; i < voltas && bom; i++) {
      const op = [];
      for (let k = i ? 1 : 2; k < n; k++) {
        const cx = x + dx * k, cy = y + dy * k;
        if (cx < 0 || cy < 0 || cx >= n || cy >= n || certo[`${cx},${cy}`]) break;
        if (!passou.has(`${cx},${cy}`)) op.push(k);
      }
      if (!op.length) { bom = false; break; }
      const k = um(op);
      for (let j = 0; j < k; j++) { passou.add(`${x},${y}`); x += dx; y += dy; }
      const e = um(['/', '\\']); certo[`${x},${y}`] = e;
      [dx, dy] = e === '/' ? [-dy, -dx] : [dy, dx];
    }
    if (!bom) continue;
    const cam = raio(n, linha, certo), alvo = cam[cam.length - 1];
    if (cam.length > 100 || Object.keys(certo).some(k => !cam.some(c => c.join() === k)) || (alvo[0] < 0 && alvo[1] === linha)) continue;
    const livres = []; for (let i = 0; i < n * n; i++) { const k = `${i % n},${i / n | 0}`; if (!certo[k] && !cam.some(c => c.join() === k)) livres.push(k); }
    if (livres.length < iscas) continue;
    const atual = {};
    for (const k of [...Object.keys(certo), ...embaralha(livres).slice(0, iscas)]) atual[k] = um(['/', '\\']);
    const f = raio(n, linha, atual).at(-1);
    if (Object.keys(certo).filter(k => certo[k] !== atual[k]).length < Math.min(3, voltas - 1) || f.join() === alvo.join()) continue;
    return { n, linha, alvo, certo, atual };
  }
}

/** Persianas 4×4: mexer numa mexe nas vizinhas. */
const cruz = i => { let m = 1 << i; const x = i % 4, y = i >> 2; if (x) m |= 1 << (i - 1); if (x < 3) m |= 1 << (i + 1); if (y) m |= 1 << (i - 4); if (y < 3) m |= 1 << (i + 4); return m; };
const CRUZ = Array.from({ length: 16 }, (_, i) => cruz(i));
const mexe = (m, i) => m ^ CRUZ[i];
function resolvePersianas(m) {                                   // menor lista de toques que abre tudo
  let melhor = null;
  for (let s = 0; s < 65536; s++) {
    let r = m, k = 0;
    for (let i = 0; i < 16; i++) if (s >> i & 1) { r ^= CRUZ[i]; k++; }
    if (r === 0xffff && (!melhor || k < melhor.length)) melhor = Array.from({ length: 16 }, (_, i) => i).filter(i => s >> i & 1);
  }
  return melhor;
}
function persianas(toques = 6, minimo = 4) {
  for (;;) {
    let m = 0xffff;
    for (const i of embaralha([...Array(16).keys()]).slice(0, toques)) m = mexe(m, i);
    const s = resolvePersianas(m);
    if (s.length >= minimo) return m;
  }
}
module.exports = { ate, entre, um, embaralha, pistasDeOrdem, valvulas, frequencia, rota, raio, espelhos, mexe, persianas, resolvePersianas, PASSO };
