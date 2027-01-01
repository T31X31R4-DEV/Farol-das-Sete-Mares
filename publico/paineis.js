// Cada objeto da sala vem do servidor com um "tipo"; aqui está como cada tipo aparece e responde.
import { h } from './base.js';
import { figuras as F, bandeira, TINTAS } from './cenas.js';
import { contexto, abaixa } from './som.js';
const COL = 'ABCDEFGH', pre = (e, v) => h(e, { svg: v }), fig = v => h('div', { svg: v });
let tocando = 0;
export const calaMorse = () => { tocando++; abaixa(false); };
async function morse(letras, un, lamp) {
  const eu = ++tocando, espera = ms => new Promise(r => setTimeout(r, ms));
  const som = contexto(); abaixa(true);
  try { while (eu === tocando && lamp.isConnected) {
    for (const l of letras) {
      for (const s of l) {
        if (eu !== tocando || !lamp.isConnected) return lamp.classList.remove('on');
        const d = s === '-' ? un * 3 : un; lamp.classList.add('on');
        if (som) { const o = som.createOscillator(), g = som.createGain(); o.frequency.value = 620; g.gain.setValueAtTime(0, som.currentTime); g.gain.linearRampToValueAtTime(.16, som.currentTime + .008); g.gain.setValueAtTime(.16, som.currentTime + d / 1000 - .01); g.gain.linearRampToValueAtTime(0, som.currentTime + d / 1000); o.connect(g).connect(som.destination); o.start(); o.stop(som.currentTime + d / 1000 + .02); }
        await espera(d); lamp.classList.remove('on'); await espera(un);
      }
      await espera(un * 3);
    }
    await espera(un * 9);
  } } finally { if (eu === tocando) abaixa(false); }
}
/** d = descrição, loc = estado só deste jogador, faz(acao, dado) = manda ao servidor, refaz() = redesenha */
export const PAINEIS = {
  texto: () => [], papel: () => [],
  bote: d => d.faixas ? [fig(F.bote(d.faixas))] : [],
  boias: d => [fig(F.boias(d.boias))], janela: d => [fig(F.janela(d.gotas))], navio: d => [fig(F.navio(d.bandeiras))],
  senha(d, loc, faz) {
    if (d.feito) return [];
    const i = h('input', { 'aria-label': d.alfabeto === 'num' ? `${d.n} algarismos` : `${d.n} letras`, maxlength: String(d.n), inputmode: d.alfabeto === 'num' ? 'numeric' : 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', style: `--n:${d.n}`,
      oninput: () => { i.value = i.value.normalize('NFD').toUpperCase().replace(d.alfabeto === 'num' ? /[^0-9]/g : /[^A-Z]/g, ''); loc.v = i.value; } });
    i.value = loc.v || '';
    return [h('form', { class: 'senha', onsubmit: e => { e.preventDefault(); if (i.value.length === d.n) faz('senha', i.value); else i.focus(); } }, i, h('button', { class: 'forte' }, d.botao || 'Tentar'))];
  },
  fogao(d, loc, faz, refaz) {
    const v = d.valores || (loc.v ||= Object.fromEntries(d.bocas.map(b => [b, 0]))), m = (b, k) => { v[b] = Math.max(0, Math.min(6, v[b] + k)); refaz(); };
    return [h('div', { class: 'bocas' }, d.bocas.map(b => h('div', { class: 'botao' }, h('strong', {}, b), pre('div', F.botao(v[b])), h('div', { class: 'linha' }, !d.valores && h('button', { 'aria-label': `Diminuir ${b}`, onclick: () => m(b, -1) }, '−'), h('strong', { 'aria-live': 'polite' }, v[b]), !d.valores && h('button', { 'aria-label': `Aumentar ${b}`, onclick: () => m(b, 1) }, '+'))))),
      !d.valores && h('button', { class: 'forte', onclick: () => faz('acender', v) }, 'Acender o fogo')];
  },
  cabos(d, loc, faz, refaz) {
    if (!d.fusivel) return [];
    const am = k => h('span', { style: `width:34px;height:34px;border-radius:50%;border:2px solid var(--tinta);background:${TINTAS[k]}` });
    return [h('strong', {}, 'Terminais'), h('div', { class: 'trilho', style: '--n:5' }, d.cabos.map((k, i) => h('button', { disabled: d.ligado, 'aria-label': `Terminal ${i + 1}: ${k || 'vazio'}`, onclick: () => { if (loc.cor) { faz('cabo', { cor: loc.cor, t: i }); loc.cor = null; } else if (k) faz('soltar', i); } }, h('strong', {}, i + 1), k ? am(k) : null, k || 'vazio'))),
      !d.ligado && h('strong', {}, loc.cor ? `Agora toque no terminal do cabo ${loc.cor}` : 'Escolha um cabo'),
      !d.ligado && h('div', { class: 'trilho', style: '--n:5' }, d.cores.map(k => h('button', { 'aria-pressed': String(loc.cor === k), onclick: () => { loc.cor = loc.cor === k ? null : k; refaz(); } }, am(k), k, d.cabos.includes(k) && h('small', {}, `no ${d.cabos.indexOf(k) + 1}`)))),
      !d.ligado && h('button', { class: 'forte', onclick: () => faz('testar') }, 'Ligar a chave geral')];
  },
  valvulas: (d, loc, faz) => [fig(F.manometro(d.pressao, d.alvo)), h('p', {}, `Pressão ${d.pressao}. Marca vermelha: ${d.alvo}.`), h('div', { class: 'trilho', style: '--n:6' }, d.abertas.map((a, i) => h('button', { 'aria-pressed': String(a), 'aria-label': `Válvula ${i + 1}, ${a ? 'aberta' : 'fechada'}`, onclick: () => faz('girar', i) }, pre('div', F.valvula(a)), h('strong', {}, i + 1), a ? 'aberta' : 'fechada')))],
  relogio(d, loc, faz, refaz) {
    const m = d.certo ?? (loc.m ??= 0), g = k => { loc.m = (loc.m + k + 720) % 720; refaz(); };
    return [fig(F.relogio(m)), h('p', { style: 'text-align:center;font:700 28px Rokkitt' }, `${m / 60 | 0}h${String(m % 60).padStart(2, '0')}`),
      d.certo == null && h('div', { class: 'linha', style: 'justify-content:center' }, [['−1 h', -60], ['−5 min', -5], ['+5 min', 5], ['+1 h', 60]].map(([t, k]) => h('button', { onclick: () => g(k) }, t))),
      d.certo == null && h('button', { class: 'forte', onclick: () => faz('acertar', loc.m) }, 'Soltar os ponteiros')];
  },
  cifra(d, loc, faz, refaz) {
    loc.k ??= 0; const g = k => { loc.k = (loc.k + k + 26) % 26; refaz(); };
    return [h('p', { class: 'cifrado' }, d.cifrado), !d.disco ? h('p', { class: 'fraco' }, 'De cabeça é difícil. Faz falta alguma coisa para girar as letras.') : [h('p', {}, 'No disco, procurem a letra da carta no anel de fora. A verdadeira está no anel de dentro.'), fig(F.disco(loc.k)),
      h('div', { class: 'linha', style: 'justify-content:center' }, h('button', { onclick: () => g(-1) }, 'Uma casa a menos'), h('button', { onclick: () => g(1) }, 'Uma casa a mais'))]];
  },
  livros: (d, loc, faz) => [h('div', { class: 'trilho', style: '--n:7;align-items:end' }, d.livros.map(k => h('button', { class: 'livro', style: `--l:${TINTAS[k]};${['branco', 'ouro', 'cinza'].includes(k) ? 'color:#1B2F3D' : ''}`, 'aria-pressed': String(d.puxados.includes(k)), onclick: () => faz('puxar', k) }, k))), h('p', { style: 'margin-top:14px' }, d.puxados.length ? `Puxados, na ordem: ${d.puxados.join(', ')}.` : 'Nenhum livro puxado. O mecanismo espera ' + ['quatro', 'cinco', 'seis'][d.quantos - 4] + '.'), d.puxados.length ? h('button', { onclick: () => faz('soltar') }, 'Empurrar todos de volta') : null],
  radio(d, loc, faz, refaz) {
    if (d.morse) {
      const lamp = h('div', { class: 'lampada', role: 'img', 'aria-label': 'Lâmpada que pisca com o sinal' }); loc.un ||= 170;
      const vel = u => { loc.un = u; loc.toca = true; refaz(); };
      if (loc.toca) setTimeout(() => morse(d.morse, loc.un, lamp), 60);
      return [h('div', { class: 'linha' }, lamp, h('p', { style: 'flex:1;min-width:200px' }, 'Sinal curto é ponto, sinal longo é traço. A pausa maior separa as letras; a maior de todas, o recomeço.')),
        h('div', { class: 'linha' }, !loc.toca ? h('button', { class: 'forte', onclick: () => vel(loc.un) }, 'Ouvir o sinal') : h('button', { onclick: () => { loc.toca = false; calaMorse(); refaz(); } }, 'Parar'), h('button', { 'aria-pressed': String(loc.un === 320), onclick: () => vel(loc.un === 320 ? 170 : 320) }, loc.un === 320 ? 'Velocidade normal' : 'Mais devagar'))];
    }
    const i = h('input', { type: 'text', inputmode: 'numeric', maxlength: '3', 'aria-label': 'Frequência de três algarismos', style: '--n:3', oninput: () => { i.value = i.value.replace(/\D/g, ''); loc.f = i.value; } }); i.value = loc.f ?? d.sintonia;
    return [h('form', { class: 'senha', onsubmit: e => { e.preventDefault(); faz('sintonizar', Number(i.value)); } }, i, h('button', { class: 'forte' }, 'Sintonizar'))];
  },
  mapa(d, loc, faz, refaz) {
    const terra = (x, y) => (x < 1 && y > 5) || (x > 6 && y < 1);
    return [d.rota && h('ol', { class: 'rumo', 'aria-label': 'Rumo do barco' }, d.rota.map(([b, k]) => h('li', {}, pre('span', bandeira(b)), k))), h('p', { class: 'fraco' }, 'O norte fica para cima.'),
      h('div', { class: 'grade mapa', style: '--n:8' }, h('span'), [...COL].map(c => h('strong', {}, c)), Array.from({ length: 8 }, (_, y) => [h('strong', {}, y + 1), Array.from({ length: 8 }, (_, x) => { const f = d.ini[0] === x && d.ini[1] === y; return h('button', { disabled: !d.rota, style: `opacity:1;--c:${terra(x, y) ? '#F0DC9E' : (x + y) % 5 < 2 ? '#D5E9EE' : '#E6F2F4'}`, 'aria-pressed': String(!!loc.c && loc.c[0] === x && loc.c[1] === y), 'aria-label': COL[x] + (y + 1) + (f ? ', farol' : ''), onclick: () => { loc.c = [x, y]; refaz(); } }, f ? h('strong', { style: 'color:#1F73B8;font-size:12px' }, 'farol') : ''); })])),
      d.rota && h('button', { class: 'forte', disabled: !loc.c, onclick: () => faz('marcar', loc.c) }, loc.c ? `Enviar o barco para ${COL[loc.c[0]]}${loc.c[1] + 1}` : 'Escolham uma casa')];
  },
  persianas: (d, loc, faz) => [h('div', { class: 'grade pers', style: '--n:4;max-width:300px' }, h('span'), [...'ABCD'].map(c => h('strong', {}, c)), [0, 1, 2, 3].map(y => [h('strong', {}, y + 1), [0, 1, 2, 3].map(x => { const i = y * 4 + x, a = d.m >> i & 1; return h('button', { class: a ? 'ab' : '', disabled: d.feito, style: 'opacity:1', 'aria-label': `Persiana ${COL[x]}${y + 1}, ${a ? 'aberta' : 'fechada'}`, onclick: () => faz('tocar', i) }); })])), !d.feito && h('button', { onclick: () => faz('recomecar') }, 'Voltar ao começo')],
  espelhos(d, loc, faz) {
    const n = d.n, q = 50, o = 46, W = n * q + o * 2, pt = ([x, y]) => `${o + (x + .5) * q} ${o + (y + .5) * q}`;
    const box = h('div', { svg: `<svg class="figura esp-grade" style="max-width:440px" viewBox="0 0 ${W} ${W}" role="group" aria-label="Grade de espelhos"><rect x="${o}" y="${o}" width="${n * q}" height="${n * q}" fill="#173B4D"/>${Array.from({ length: n + 1 }, (_, i) => `<path d="M${o + i * q} ${o}v${n * q}M${o} ${o + i * q}h${n * q}" stroke="#2F5D77"/>`).join('')}${Array.from({ length: n }, (_, i) => `<text x="${o + (i + .5) * q}" y="${d.alvo[1] === -1 && d.alvo[0] === i ? -20 : 30}" text-anchor="middle" font-family="Rokkitt" font-weight="700" font-size="18" fill="currentColor">${COL[i]}</text><text x="20" y="${i === d.linha || (d.alvo[0] === -1 && d.alvo[1] === i) ? -20 : o + (i + .5) * q + 6}" text-anchor="middle" font-family="Rokkitt" font-weight="700" font-size="18" fill="currentColor">${i + 1}</text>`).join('')}<path d="M${d.cam.map(pt).join('L')}" fill="none" stroke="#FFD766" stroke-width="6" stroke-linejoin="round"/><circle cx="${pt(d.alvo).split(' ')[0]}" cy="${pt(d.alvo).split(' ')[1]}" r="12" fill="${d.feito ? '#FFD766' : '#fff'}" stroke="#1F73B8" stroke-width="5"/><circle cx="${o - 20}" cy="${o + (d.linha + .5) * q}" r="10" fill="#FFD766" stroke="#1B2F3D" stroke-width="3"/>${Object.entries(d.esp).map(([k, e]) => { const [x, y] = k.split(',').map(Number), a = o + x * q, b = o + y * q; return `<g class="esp" data-k="${k}" tabindex="0" role="button" aria-label="Espelho ${COL[x]}${y + 1}" style="cursor:pointer"><rect x="${a + 1}" y="${b + 1}" width="${q - 2}" height="${q - 2}" fill="transparent"/><path d="${e === '/' ? `M${a + 9} ${b + 41}L${a + 41} ${b + 9}` : `M${a + 9} ${b + 9}L${a + 41} ${b + 41}`}" stroke="#CDE8EE" stroke-width="7" stroke-linecap="round"/></g>`; }).join('')}</svg>` });
    const f = e => { const g = e.target.closest('.esp'); if (g && !d.feito && (e.type === 'click' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); loc.foco = g.dataset.k; faz('virar', g.dataset.k); } };
    box.addEventListener('click', f); box.addEventListener('keydown', f);
    if (loc.foco) setTimeout(() => box.querySelector(`[data-k="${loc.foco}"]`)?.focus({ preventScroll: true }));
    return [box];
  },
  medalhoes(d, loc, faz, refaz) {
    const N = { ancora: 'âncora' };
    return [h('div', { class: 'trilho', style: '--n:5' }, d.ordem.map((t, i) => h('button', { disabled: d.feito, 'aria-pressed': String(loc.a === i), onclick: () => { if (loc.a == null) { loc.a = i; refaz(); } else { const a = loc.a; loc.a = null; a === i ? refaz() : faz('trocar', [a, i]); } } }, pre('div', F.medalha(t)), N[t] || t))),
      !d.feito && h('p', { class: 'fraco' }, loc.a == null ? 'Toque em dois medalhões para trocá-los de lugar.' : 'Agora toque no que vai trocar com ele.'), !d.feito && h('button', { class: 'forte', onclick: () => faz('travar') }, 'Apertar o trinco')];
  },
};
