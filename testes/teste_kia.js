'use strict';
// A equipe K-ia joga de verdade contra o motor, com uma "IA" trocada por função. node testes/teste_kia.js
const assert = require('node:assert'), http = require('node:http'), { Partidas } = require('../jogo/partidas'), K = require('../jogo/kia'), S = require('../jogo/sorteio');
let ok = 0; const t = async (n, f) => { await f(); ok++; console.log('  ok ', n); };
const casa = (x, y) => 'ABCDEFGH'[x] + (y + 1), J = (alvo, acao, dado) => ({ alvo, acao, dado });
// uma jogadora perfeita: responde no formato pedido (casas, horas, listas)
const PERFEITA = [
  s => [J('bote', 'lona'), J('caixote', 'abrir'), J('porta', 'senha', s.ordem.map(c => s.boias.find(b => b.cor === c).n).join(''))],
  s => [J('fogao', 'acender', s.fogo), J('porta', 'senha', s.palavra)],
  s => [J('botas', 'virar'), J('armario', 'abrir'), J('quadro', 'fusivel'), J('quadro', 'ordenar', s.ordem), ...s.certas.map(i => J('valvulas', 'girar', i + 1)), J('escotilha', 'puxar')].slice(s.ligado ? 4 : 0),
  s => [J('relogio', 'acertar', `${s.hora / 60 | 0}h${String(s.hora % 60).padStart(2, '0')}`), J('estante', 'sequencia', s.seq)],
  s => [J('radio', 'sintonizar', s.freq), J('teletipo', 'senha', s.palavra), J('carta', 'marcar', casa(...s.rota.fim))],
  s => s.m !== 0xffff ? S.resolvePersianas(s.m).map(i => J('persianas', 'tocar', casa(i % 4, i >> 2))) : [...Object.keys(s.esp.certo).filter(k => s.esp.certo[k] !== s.esp.atual[k]).map(k => J('espelhos', 'virar', casa(...k.split(',').map(Number)))), J('medalhoes', 'ordenar', s.ordem), J('alavanca', 'acender')],
];
function monta(pede, kias = [{ nome: 'K-ia-M6' }]) {
  const falas = [], P = new Partidas({ aoChat: (p, m) => falas.push(m) }), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), ana = p.jogadores[token];
  P.chamaKia(p, ana, kias); const e = p.equipes[1], eq = new K.EquipeKia(P, kias, { ritmo: 0, passo: 0, pede: (k, txt) => pede(k, txt, e) });
  return { P, p, ana, e, eq, falas };
}
(async () => {
  await t('joga as seis salas e escapa, conversando sem travar a partida', async () => {
    for (let n = 0; n < 45; n++) {
      const m = monta(async (k, txt, e) => { assert(!/undefined|\[object|NaN/.test(txt), txt); return 'Pensando… ' + JSON.stringify({ jogadas: PERFEITA[e.sala](e.estado).slice(0, 8), fala: 'Até já lá em cima!' }) + ' pronto'; }, [{ nome: 'K-ia-M6' }, { nome: 'K-ia-mac' }]);
      m.p.nivel = n % 3; m.P.age(m.p, m.ana, { tipo: 'iniciar' }); m.eq.vigia(); m.eq.vigia(); assert.equal(m.eq.rodando.size, 1); await Promise.all(m.eq.rodando.values());
      assert.equal(m.e.situacao, 'escapou'); assert.equal(m.e.penal, 0); assert.equal(m.p.fase, 'jogo'); assert(m.falas.some(f => f.de && f.canal === 'todos'));
    }
  });
  await t('o texto que ela recebe não entrega respostas', async () => {
    let visto = 0; const m = monta(async (k, txt, e) => { const s = e.estado, nada = r => { visto++; assert(!txt.includes(r), `sala ${e.sala}: ${r}`); };
      if (e.sala === 1) nada(s.palavra); if (e.sala === 4 && !s.sintonizado) { nada(String(s.freq)); nada(s.palavra); assert(!txt.includes('Rumo:')); } if (e.sala === 3) nada(s.seq.join(', ')); if (e.sala === 2 && !s.ligado) nada(s.ordem.join(', '));
      return JSON.stringify({ jogadas: PERFEITA[e.sala](s).slice(0, 8) }); });
    m.P.age(m.p, m.ana, { tipo: 'iniciar' }); m.eq.vigia(); await Promise.all(m.eq.rodando.values()); assert(visto >= 5);
  });
  await t('quando não acerta, paga dica como todo mundo (e o tempo acaba)', async () => {
    let n = 0; const m = monta(async () => { n++; return n % 2 ? 'não sei' : '{"jogadas":[{"alvo":"porta","acao":"senha","dado":"000"},{"alvo":"x"},null]}'; });
    m.P.age(m.p, m.ana, { tipo: 'iniciar' }); m.p.inicio -= 50 * 60e3; m.eq.vigia(); await Promise.all(m.eq.rodando.values()); assert.equal(m.e.situacao, 'afogou'); assert(Object.values(m.e.dicas).flat().length >= 4);
  });
  await t('se ela cai no meio, avisa uma vez e volta a jogar', async () => {
    let n = 0; const m = monta(async (k, txt, e) => { if (n++ < 3) throw new Error('não atende neste endereço'); return JSON.stringify({ jogadas: PERFEITA[e.sala](e.estado).slice(0, 8) }); });
    m.P.age(m.p, m.ana, { tipo: 'iniciar' }); m.eq.vigia(); await Promise.all(m.eq.rodando.values()); assert.equal(m.e.situacao, 'escapou'); assert.equal(m.falas.filter(f => f.texto.includes('não atende')).length, 1);
  });
  await t('regras: só sem outra equipe, ninguém entra na equipe dela, partida acaba quando a gente sai', async () => {
    const m = monta(async () => new Promise(() => {})); assert.throws(() => m.P.chamaKia(m.p, m.ana, [{ nome: 'K' }]), /já está/); assert.throws(() => m.P.entra({ codigo: m.p.codigo, nome: 'X', equipe: m.e.id }), /da K-ia/); assert.throws(() => m.P.age(m.p, m.ana, { tipo: 'equipe', id: m.e.id }), /da K-ia/);
    m.P.age(m.p, m.ana, { tipo: 'dispensarKia' }); assert.equal(m.p.equipes.length, 1); m.P.entra({ codigo: m.p.codigo, nome: 'B', nova: 'B' }); assert.throws(() => m.P.chamaKia(m.p, m.ana, [{ nome: 'K' }]), /outra equipe/);
    const o = monta(async () => ''); o.P.age(o.p, o.ana, { tipo: 'iniciar' }); o.P.age(o.p, o.ana, { tipo: 'sair' }); assert.equal(o.P.todas.size, 0);
  });
  await t('configuração e API: token, erros claros, resposta sem IA', async () => {
    assert.deepEqual(K.leConfig('M6=http://a:9080/, http://b:9080', 'kia_x').map(k => [k.nome, k.url]), [['M6', 'http://a:9080'], ['K-ia 2', 'http://b:9080']]); assert.equal(K.leConfig('http://a', '').length, 0);
    let modo = 200; const s = http.createServer((q, r) => { let c = ''; q.on('data', d => c += d).on('end', () => { assert.equal(q.headers.authorization, 'Bearer kia_x'); r.writeHead(modo, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(q.url === '/api/perguntar' ? { resposta: 'ok ' + JSON.parse(c).texto, fonte: modo === 200 ? 'ia' : 'rede_neural' } : { resultados: [] })); }); }).listen(0); await new Promise(r => s.on('listening', r));
    const e = new K.EquipeKia(new Partidas(), K.leConfig(`M6=http://127.0.0.1:${s.address().port}`, 'kia_x')); assert.equal((await e.disponiveis()).length, 1); assert.equal(await e.pede(e.kias[0], 'oi'), 'ok oi');
    modo = 401; await assert.rejects(e.disponiveis(), /recusou o token/); modo = 403; await assert.rejects(e.pede(e.kias[0], 'x'), /pode perguntar/); modo = 201; await assert.rejects(e.pede(e.kias[0], 'x'), /sem IA/); s.close(); s.closeAllConnections(); await assert.rejects(e.disponiveis(), /não atende/);
  });
  const time = (pede, op = {}) => {
    const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), ana = p.jogadores[token]; ana.online = 1;
    const bia = p.jogadores[P.entra({ codigo, nome: 'Bia', equipe: ana.equipe }).token]; bia.online = 1; P.convidaKia(p, ana, { nome: 'K-ia-mac', url: 'http://k' }); const e = p.equipes[0], kj = P.membros(p, e).find(x => x.kia);
    return { P, p, ana, bia, e, kj, eq: new K.EquipeKia(P, [], { token: 't', ritmo: .02, passo: 0, tique: 2, pede: (k, x) => pede(x, e, k), ...op }) };
  };
  const ate = async f => { for (let i = 0; i < 1500; i++) { if (f()) return; await new Promise(r => setTimeout(r, 4)); } throw new Error('não aconteceu: ' + f); };
  const falou = (m, t) => m.p.chat.some(x => x.deId === m.kj.id && x.texto.includes(t)), sai0 = m => { const s = m.e.estado; for (const [o, a, d] of [['bote', 'lona'], ['caixote', 'abrir'], ['porta', 'senha', s.ordem.map(c => s.boias.find(b => b.cor === c).n).join('')]]) m.P.age(m.p, m.ana, { tipo: 'jogo', sala: 0, alvo: o, acao: a, dado: d }); };
  await t('no time: conta os bilhetes dela, lê a conversa e joga junto; não vê os bilhetes dos outros', async () => {
    const textos = []; const m = time(async (x, e, k) => { textos.push(x); assert.equal(k.url, 'http://k'); assert.equal(k.token, 't'); return e.sala === 1 && x.includes('a sopa é azul') ? JSON.stringify({ jogadas: [J('fogao', 'acender', e.estado.fogo)], fala: 'Acendi o fogão!' }) : '{"jogadas":[],"fala":""}'; });
    m.P.age(m.p, m.ana, { tipo: 'iniciar' }); sai0(m); m.eq.vigia(); await ate(() => falou(m, 'Meus bilhetes:'));
    const meus = m.P.bilhetes(m.p, m.e, m.kj).meus, dela = [m.ana, m.bia].flatMap(j => m.P.bilhetes(m.p, m.e, j).meus); assert(meus.length && dela.length); assert(meus.every(b => falou(m, b)));
    await ate(() => textos.length); assert(!dela.some(b => textos.at(-1).includes(b)), 'viu bilhete alheio'); m.P.age(m.p, m.bia, { tipo: 'chat', canal: 'equipe', texto: 'a sopa é azul' });
    await ate(() => m.e.estado.vapor); assert(falou(m, 'Acendi')); assert(m.p.chat.some(x => x.texto === 'K-ia-mac acertou o fogo do caldo.')); assert.equal(m.e.penal, 0); m.P.age(m.p, m.ana, { tipo: 'tirarKia' }); await Promise.all(m.eq.rodando.values());
  });
  await t('no time: "só quando chamar" fica quieta até ouvir o nome', async () => {
    let n = 0; const m = time(async x => { n++; assert(x.includes('CHAMARAM VOCÊ')); return '{"jogadas":[],"fala":"Oi, Bia!"}'; }); m.P.age(m.p, m.ana, { tipo: 'modoKia', modo: 'conversa' }); m.P.age(m.p, m.ana, { tipo: 'iniciar' }); m.eq.vigia();
    m.P.age(m.p, m.bia, { tipo: 'chat', texto: 'que porcaria de dia' }); await new Promise(r => setTimeout(r, 200)); assert.equal(n, 0); m.P.age(m.p, m.bia, { tipo: 'chat', texto: 'K-ia, o que você acha?' }); await ate(() => falou(m, 'Oi, Bia!')); assert.equal(n, 1); m.P.age(m.p, m.ana, { tipo: 'tirarKia' });
  });
  await t('no time: não mexe no objeto que outra pessoa está usando', async () => {
    let n = 0; const m = time(async () => { n++; return JSON.stringify({ jogadas: [J('bote', 'lona')], fala: '' }); }); m.P.age(m.p, m.ana, { tipo: 'iniciar' }); m.P.age(m.p, m.ana, { tipo: 'olhar', alvo: 'bote' }); m.eq.vigia(); await ate(() => n > 0); await new Promise(r => setTimeout(r, 60)); assert.equal(m.e.estado.lona, false);
    m.P.age(m.p, m.ana, { tipo: 'olhar', alvo: null }); await ate(() => m.e.estado.lona); m.P.age(m.p, m.ana, { tipo: 'tirarKia' });
  });
  await t('no time: uma por time, uma vez por partida, e sai quando a gente sai', async () => {
    const m = time(async () => ''); assert.throws(() => m.P.convidaKia(m.p, m.ana, { nome: 'Outra' }), /já tem uma/); const c = m.p.jogadores[m.P.entra({ codigo: m.p.codigo, nome: 'C', nova: 'C' }).token]; assert.throws(() => m.P.convidaKia(m.p, c, { nome: 'K-ia-mac' }), /outro time/); m.P.convidaKia(m.p, c, { nome: 'K-ia-M6', url: 'http://m' });
    m.P.age(m.p, c, { tipo: 'equipe', id: m.ana.equipe }); assert.equal(m.p.equipes.length, 1); assert.equal(Object.values(m.p.jogadores).filter(j => j.kia).length, 1);
    m.P.age(m.p, m.ana, { tipo: 'iniciar' }); for (const j of [m.ana, m.bia, c]) m.P.age(m.p, j, { tipo: 'sair' }); assert.equal(m.P.todas.size, 0);
  });
  await t('busca na rede: acha masters e slaves, sem mandar token nem mostrar endereço', async () => {
    assert.deepEqual(K.leRedes('10.14.10.0/24, 192.168.2, 8.8.8.0/24, 192.168.2.7, lixo, 172.40.1.0'), ['10.14.10', '192.168.2']);
    let papel = 'mestre', auth = []; const s = http.createServer((q, r) => { auth.push([q.url.split('?')[0], q.headers.authorization]); r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(q.url === '/api/rede/ola' ? { kia: 'kia-rede-1', id: 'abc', nome: 'K-ia-M6', versao: '6.7.56', papel } : {})); }).listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r));
    const P = new Partidas(), { codigo, token } = P.cria({ nome: 'Ana', equipe: 'A' }), p = P.acha(codigo), ana = p.jogadores[token], e = new K.EquipeKia(P, [], { token: 'kia_x', redes: ['127.0.0'], porta: s.address().port, maximo: 1 });
    const l = await e.lista(p); assert.deepEqual(l.achadas, [{ id: 'abc', nome: 'K-ia-M6', versao: '6.7.56', slave: false, ocupada: false }]); assert(auth.every(a => !a[1])); await assert.rejects(e.convida(p, ana, 'zz'), /Procure de novo/);
    await e.convida(p, ana, 'abc'); assert.deepEqual(auth.at(-1), ['/api/conhecimento', 'Bearer kia_x']); assert.equal((await e.lista(p)).achadas[0].ocupada, true); await assert.rejects(e.disponiveis(p), /já está num time/);
    const o = P.cria({ nome: 'Z', equipe: 'Z' }), q = P.acha(o.codigo); await assert.rejects(e.convida(q, q.jogadores[o.token], 'abc'), /já está em 1/); P.age(p, ana, { tipo: 'tirarKia' }); e.token = ''; await assert.rejects(e.convida(p, ana, 'abc'), /KIA_TOKEN/); e.token = 'x'; papel = 'slave'; e.quando = 0; await e.procura(); await assert.rejects(e.convida(p, ana, 'abc'), /slave/); s.close(); s.closeAllConnections();
  });
  console.log(`\n${ok} ok`); process.exit(0);
})().catch(e => { console.error('FALHOU', e); process.exit(1); });
