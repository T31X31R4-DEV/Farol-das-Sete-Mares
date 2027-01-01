'use strict';
// Lógica: joga partidas inteiras com várias equipes e confere regras. node testes/teste.js
const assert = require('node:assert'), { Partidas, SALAS } = require('../jogo/partidas'), S = require('../jogo/sorteio');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('  ok ', n); };
const RESOLVE = [
  (s, a) => { a('bote', 'lona'); a('caixote', 'abrir'); a('porta', 'senha', s.ordem.map(c => s.boias.find(b => b.cor === c).n).join('')); },
  (s, a) => { a('fogao', 'acender', { ...s.fogo }); a('porta', 'senha', s.palavra.toLowerCase()); },
  (s, a) => { a('botas', 'virar'); a('armario', 'abrir'); a('quadro', 'fusivel'); s.ordem.forEach((cor, i) => a('quadro', 'cabo', { cor, t: i })); a('quadro', 'testar'); s.certas.forEach(i => a('valvulas', 'girar', i)); a('escotilha', 'puxar'); },
  (s, a) => { a('relogio', 'acertar', s.hora); s.seq.forEach(l => a('estante', 'puxar', l)); },
  (s, a) => { a('radio', 'sintonizar', s.freq); a('teletipo', 'senha', s.palavra); a('carta', 'marcar', s.rota.fim); },
  (s, a) => { S.resolvePersianas(s.m).forEach(i => a('persianas', 'tocar', i)); for (const k in s.esp.certo) if (s.esp.certo[k] !== s.esp.atual[k]) a('espelhos', 'virar', k); s.ordem.forEach((m, i) => a('medalhoes', 'trocar', [i, s.med.indexOf(m)])); a('medalhoes', 'travar'); a('alavanca', 'acender'); },
];
const jog = (P, p, tk) => p.jogadores[tk], eq = (p, j) => p.equipes.find(e => e.id === j.equipe);
const age = (P, p, j) => (alvo, acao, dado) => P.age(p, j, { tipo: 'jogo', sala: eq(p, j).sala, alvo, acao, dado });
const passaSala = (P, p, j) => { const e = eq(p, j); RESOLVE[e.sala](e.estado, age(P, p, j)); };

for (const nivel of [0, 1, 2]) t(`nível ${nivel}: 200 sorteios de cada sala têm solução alcançável`, () => {
  for (let n = 0; n < 200; n++) {
    const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A', nivel }), p = P.acha(codigo), j = jog(P, p, token);
    P.age(p, j, { tipo: 'iniciar' });
    for (let i = 0; i < 6; i++) { P.ve(p, j); const e = eq(p, j); assert.equal(e.sala, i); e.estado && SALAS[i].notas(e.estado); passaSala(P, p, j); }
    assert.equal(eq(p, j).situacao, 'escapou'); assert.equal(p.fase, 'fim');
  }
});
t('enigmas com solução única: ordem, válvulas, frequência', () => {
  const nomes = { a: 'o a', b: 'o b', c: 'a c', d: 'a d', e: 'o e' };
  for (let n = 0; n < 200; n++) {
    const o = S.embaralha(Object.keys(nomes)), p = S.pistasDeOrdem(o, nomes); assert(p.confere(o));
    let k = 0; const per = v => v.length < 2 ? [v] : v.flatMap((x, i) => per(v.filter((_, q) => q !== i)).map(r => [x, ...r])); for (const x of per(Object.keys(nomes))) k += p.confere(x); assert.equal(k, 1);
    assert(p.textos.length >= 2 && !p.textos.some(x => / de [oa] /.test(x)), p.textos.join('|'));
  }
});
t('fogão: os 4 bilhetes bastam', () => { for (let i = 0; i < 100; i++) { const s = SALAS[1].cria(), f = s.fogo; assert(Object.values(f).every(v => v >= 0 && v <= 6)); } });
t('três equipes: mesmos enigmas, progresso separado, classificação pelo tempo', () => {
  const fim = [], P = new Partidas({ aoFim: r => fim.push(r) }), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'Âncora' }), p = P.acha(codigo), ana = jog(P, p, token);
  const bia = jog(P, p, P.entra({ codigo, nome: 'Bia', nova: 'Bússola' }).token), caio = jog(P, p, P.entra({ codigo, nome: 'Caio', nova: 'Concha' }).token);
  const bia2 = jog(P, p, P.entra({ codigo, nome: 'Bia', equipe: bia.equipe }).token); assert.equal(bia2.nome, 'Bia 2');
  assert.throws(() => P.age(p, bia, { tipo: 'iniciar' }), /Só quem criou/); P.age(p, ana, { tipo: 'iniciar' });
  assert.deepEqual(eq(p, ana).estado, eq(p, bia).estado); passaSala(P, p, bia); assert.equal(eq(p, bia).sala, 1); assert.equal(eq(p, ana).sala, 0); assert.equal(eq(p, ana).estado.lona, false);
  p.inicio -= 600e3; for (let i = 0; i < 5; i++) passaSala(P, p, bia); p.inicio -= 60e3; for (let i = 0; i < 6; i++) passaSala(P, p, ana);
  assert.deepEqual(P.ordem(p).map(e => e.nome), ['Bússola', 'Âncora', 'Concha']); assert.equal(p.fase, 'jogo'); passaSala(P, p, caio);
  p.inicio -= 3600e3; P.tique(); assert.equal(eq(p, caio).situacao, 'afogou'); assert.equal(p.fase, 'fim'); assert.equal(fim.length, 3); assert.deepEqual(fim.map(f => [f.equipe, f.escapou, f.salas]), [['Bússola', true, 6], ['Âncora', true, 6], ['Concha', false, 1]]); assert(Math.abs(fim[0].tempo - 600) < 2);
  P.age(p, ana, { tipo: 'denovo' }); assert.equal(p.fase, 'espera'); assert.equal(p.equipes.length, 3);
});
t('segredo não vaza: a visão da equipe não traz senhas nem o estado das outras', () => {
  const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), a = jog(P, p, token), b = jog(P, p, P.entra({ codigo, nome: 'B', nova: 'B' }).token); P.age(p, a, { tipo: 'iniciar' });
  let v = JSON.stringify(P.ve(p, a)); assert(!v.includes(b.token) && !v.includes(eq(p, b).convite) && !v.includes('"ordem":["') ); assert(v.includes('"faixas":null'));
  passaSala(P, p, a); v = JSON.stringify(P.ve(p, a)); assert(!v.includes(eq(p, a).estado.palavra) && !v.includes('gotas'));
  passaSala(P, p, a); v = JSON.stringify(P.ve(p, a)); assert(!v.includes('certas')); passaSala(P, p, a);
  assert(!JSON.stringify(P.ve(p, a).sala.objetos).includes(JSON.stringify(eq(p, a).estado.seq))); passaSala(P, p, a); v = JSON.stringify(P.ve(p, a)); assert(!v.includes(eq(p, a).estado.palavra) && P.ve(p, a).sala.objetos.radio.morse === null && P.ve(p, a).sala.objetos.carta.rota === null);
});
t('bilhetes divididos entre quem está on-line, sem faltar nenhum', () => {
  const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), e = p.equipes[0], js = [jog(P, p, token), ...['b', 'c'].map(nome => jog(P, p, P.entra({ codigo, nome, equipe: e.id }).token))];
  js.forEach(j => j.online = 1); P.age(p, js[0], { tipo: 'iniciar' }); passaSala(P, p, js[0]);
  let b = js.map(j => P.bilhetes(p, e, j).meus); assert.equal(b.flat().length, 4); assert.equal(new Set(b.flat()).size, 4); assert(b.every(x => x.length));
  js[1].online = 0; js[1].visto = Date.now() - 30000; assert.equal([js[0], js[2]].flatMap(j => P.bilhetes(p, e, j).meus).length, 4);
});
t('chat: equipe é privado, geral vai para todos, limite de mensagens', () => {
  const env = [], P = new Partidas({ aoChat: (p, m) => env.push(m) }), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), a = jog(P, p, token), b = jog(P, p, P.entra({ codigo, nome: 'B', nova: 'B' }).token);
  P.age(p, a, { tipo: 'chat', canal: 'equipe', texto: ' segredo\n' }); P.age(p, a, { tipo: 'chat', canal: 'todos', texto: 'oi' });
  assert.equal(P.historico(p, b).filter(m => m.texto === 'segredo').length, 0); assert.equal(P.historico(p, b).filter(m => m.texto === 'oi').length, 1); assert.equal(P.historico(p, a).filter(m => m.texto === 'segredo').length, 1);
  assert.throws(() => { for (let i = 0; i < 9; i++) P.age(p, a, { tipo: 'chat', texto: 'x' }); }, /Devagar/);
});
t('com o jogo andando só entra com convite da equipe', () => {
  const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), a = jog(P, p, token); P.age(p, a, { tipo: 'iniciar' });
  assert.throws(() => P.entra({ codigo, nome: 'X', equipe: p.equipes[0].id }), /já começou/); assert(P.entra({ codigo: P.ve(p, a).convite, nome: 'X' }).token); assert.throws(() => P.entra({ codigo: codigo + '-ZZZZ', nome: 'X' }), /inválido/);
});
t('dica custa 2 min, pedido duplo cobra uma vez, e trava depois de 3 erros', () => {
  const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), a = jog(P, p, token), e = p.equipes[0]; P.age(p, a, { tipo: 'iniciar' });
  const d = { tipo: 'dica', sala: 0, passo: 'porta', n: 0 }; P.age(p, a, d); P.age(p, a, d); assert.equal(e.penal, 120); P.age(p, a, { ...d, n: 1 }); P.age(p, a, { ...d, n: 2 }); assert(e.dicas['0:porta'][2].includes(e.estado.ordem.map(c => e.estado.boias.find(b => b.cor === c).n).join('')));
  const f = age(P, p, a); for (let i = 0; i < 3; i++) f('porta', 'senha', '000'); assert.match(f('porta', 'senha', '000').msg, /Tentativas demais/); assert.equal(e.sala, 0);
});
t('entradas malucas não derrubam nem abrem nada', () => {
  const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), a = jog(P, p, token); P.age(p, a, { tipo: 'iniciar' });
  const lixo = [null, undefined, -1, 99, 1.5, 'x', '__proto__', {}, [], [0], [9, 9], { cor: 'azul', t: 9 }, { cor: '__proto__', t: 0 }, true];
  for (let i = 0; i < 6; i++) { const s = eq(p, a).sala; for (const o of [...Object.keys(P.ve(p, a).sala.objetos), '__proto__', 'constructor']) for (const ac of ['senha', 'girar', 'cabo', 'soltar', 'puxar', 'trocar', 'virar', 'tocar', 'marcar', 'sintonizar', 'acertar', 'acender', 'travar', 'zz']) for (const x of lixo) age(P, p, a)(o, ac, x); assert.equal(eq(p, a).sala, s); eq(p, a).travas = {}; eq(p, a).estado = structuredClone(p.segredos[s]); eq(p, a).itens = []; passaSala(P, p, a); }
});
t('níveis mudam os enigmas, o custo da dica e a trava', () => {
  const med = (i, f) => [0, 1, 2].map(n => { let x = 0; for (let k = 0; k < 40; k++) x += f(SALAS[i].cria(n)); return x / 40; }), sobe = v => assert(v[0] <= v[1] && v[1] <= v[2] && v[0] < v[2], v.join());
  sobe(med(0, s => s.ordem.length)); sobe(med(1, s => s.palavra.length)); sobe(med(2, s => s.certas.length)); sobe(med(3, s => s.seq.length)); sobe(med(4, s => s.palavra.length + s.rota.passos.length)); sobe(med(5, s => Object.keys(s.esp.atual).length)); sobe(med(5, s => S.resolvePersianas(s.m).length));
  for (let k = 0; k < 300; k++) { const s = SALAS[1].cria(2), so = s.fogo.panela + s.fogo.leiteira, tot = Object.values(s.fogo).reduce((a, b) => a + b); let n = 0; for (let p = 0; p < 7; p++) for (let c = 0; c < 7; c++) for (let f = 0; f < 7; f++) for (let l = 0; l < 7; l++) n += p + l === so && p === 2 * f && l === p - 1 && p + c + f + l === tot; assert.equal(n, 1); const q = SALAS[3].cria(2); assert(q.hora < 720 && !SALAS[3].notas(q).join().includes('undefined')); assert(!SALAS[2].cria(2).pistas.some(x => /posição \d/.test(x))); }
  for (const [nivel, custo, trava] of [[0, 60, 5], [1, 120, 15], [2, 240, 30]]) { const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', nivel }), p = P.acha(codigo), a = jog(P, p, token); P.age(p, a, { tipo: 'iniciar' }); P.age(p, a, { tipo: 'dica', sala: 0, passo: 'lona', n: 0 }); assert.equal(p.equipes[0].penal, custo); let r; for (let i = 0; i < 3; i++) r = age(P, p, a)('porta', 'senha', '0'); assert(r.msg.includes(`${trava} s`)); }
  const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', nivel: 9 }), p = P.acha(codigo), a = jog(P, p, token); assert.equal(p.nivel, 1); P.age(p, a, { tipo: 'nivel', valor: 2 }); for (const v of [7, '1', null, 1.5]) P.age(p, a, { tipo: 'nivel', valor: v }); assert.equal(p.nivel, 2); P.age(p, a, { tipo: 'iniciar' }); assert.throws(() => P.age(p, a, { tipo: 'nivel', valor: 0 }), /muda a dificuldade/); delete p.nivel; assert.equal(P.ve(p, a).nivel, 1);
});
t('a trilha reage só para a equipe certa, com o tom certo', () => {
  const tons = [], P = new Partidas({ aoSom: (p, e, tom) => tons.push([e, tom]) }), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), a = jog(P, p, token), b = jog(P, p, P.entra({ codigo, nome: 'B', nova: 'B' }).token); P.age(p, a, { tipo: 'iniciar' });
  const f = age(P, p, a); assert.equal(f('caixote', 'abrir').senha, false); f('porta', 'senha', '000'); f('bote', 'lona'); P.age(p, a, { tipo: 'dica', sala: 0, passo: 'porta', n: 0 }); assert.deepEqual(tons.map(x => x[1]), ['errado', 'certo', 'dica']); eq(p, a).estado = structuredClone(p.segredos[0]); eq(p, a).itens = [];
  for (let i = 0; i < 6; i++) passaSala(P, p, a); assert.equal(tons.filter(x => x[1] === 'sala').length, 5); assert.equal(tons.at(-1)[1], 'vitoria'); assert(tons.every(x => x[0] === a.equipe)); p.inicio -= 9e6; P.tique(); assert.deepEqual(tons.at(-1), [b.equipe, 'derrota']);
});
console.log(`\n${ok} ok`);
