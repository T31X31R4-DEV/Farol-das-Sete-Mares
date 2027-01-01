'use strict';
// Partidas: uma partida tem várias equipes, que recebem os MESMOS enigmas e correm para sair primeiro.
const { randomBytes, randomInt } = require('node:crypto');
const SALAS = require('./salas');
const MAX_EQUIPES = 6, MAX_JOGADORES = 8, DURACOES = [45, 60, 90];
const NIVEIS = [{ nome: 'Fácil', dica: 60, trava: 5 }, { nome: 'Normal', dica: 120, trava: 15 }, { nome: 'Difícil', dica: 240, trava: 30 }];   // segundos por dica e por trava
const nivelDe = p => NIVEIS[p.nivel ?? 1];
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codigo = n => Array.from({ length: n }, () => LETRAS[randomInt(LETRAS.length)]).join('');
const limpa = (t, n) => String(t ?? '').replace(/[\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
class Falha extends Error {}
const falha = m => { throw new Falha(m); };

class Partidas {
  // Uma equipe com kia: true é jogada por K-ias (kia.js); os jogadores dela têm j.kia e não contam como gente.
  /** aoMudar(partida, equipeId|null): alguém precisa receber o estado novo. aoChat(partida, msg). aoFim(registro).
   *  aoSom(partida, equipeId, tom): a trilha da equipe reage (certo, errado, dica, sala, vitoria, derrota). */
  constructor({ aoMudar = () => {}, aoChat = () => {}, aoFim = () => {}, aoSom = () => {} } = {}) { this.todas = new Map(); Object.assign(this, { aoMudar, aoChat, aoFim, aoSom }); }

  cria({ nome, equipe, duracao, nivel }) {
    nome = limpa(nome, 20) || falha('Escreva o seu nome.');
    if (this.todas.size >= 500) falha('Há partidas demais abertas. Tente mais tarde.');
    let c; do c = codigo(5); while (this.todas.has(c));
    const p = { codigo: c, fase: 'espera', duracao: DURACOES.includes(duracao) ? duracao : 60, nivel: NIVEIS[nivel] ? nivel : 1, equipes: [], jogadores: {}, chat: [], seq: 0, criada: Date.now(), mexida: Date.now(), dono: null };
    this.todas.set(c, p);
    const e = this.novaEquipe(p, equipe || `Equipe de ${nome}`), j = this.poeJogador(p, nome, e);
    p.dono = j.id; this.mudou(p);
    return { codigo: c, token: j.token };
  }
  acha(c) { return this.todas.get(String(c || '').trim().toUpperCase().slice(0, 5)) || falha('Não existe partida com esse código.'); }
  novaEquipe(p, nome) {
    nome = limpa(nome, 24) || falha('Escreva o nome da equipe.');
    if (p.equipes.length >= MAX_EQUIPES) falha(`A partida já tem ${MAX_EQUIPES} equipes.`);
    if (p.equipes.some(e => e.nome.toLowerCase() === nome.toLowerCase())) falha('Já existe uma equipe com esse nome.');
    const cor = [0, 1, 2, 3, 4, 5].find(i => !p.equipes.some(e => e.cor === i));
    const e = { id: codigo(6), convite: codigo(4), nome, cor, sala: 0, estado: null, itens: [], penal: 0, dicas: {}, travas: {}, situacao: 'jogando', tempo: null, chegou: [] };
    p.equipes.push(e); return e;
  }
  membros(p, e) { return Object.values(p.jogadores).filter(j => j.equipe === e.id); }
  poeJogador(p, nome, e) {
    if (this.membros(p, e).length >= MAX_JOGADORES) falha(`Essa equipe já tem ${MAX_JOGADORES} jogadores.`);
    const usados = Object.values(p.jogadores).map(j => j.nome.toLowerCase());
    let n = nome, k = 2; while (usados.includes(n.toLowerCase())) n = `${nome} ${k++}`;
    const j = { id: codigo(6), token: randomBytes(18).toString('base64url'), nome: n, equipe: e.id, online: 0, visto: Date.now(), vendo: null };
    p.jogadores[j.token] = j; return j;
  }
  entra({ codigo: c, nome, equipe, nova }) {
    const [cp, conv] = String(c || '').trim().toUpperCase().split('-'), p = this.acha(cp);
    nome = limpa(nome, 20) || falha('Escreva o seu nome.');
    if (p.fase === 'fim') falha('Essa partida já terminou.');
    let e = conv ? p.equipes.find(x => x.convite === conv) || falha('Convite de equipe inválido.') : null;
    // com o jogo andando só entra quem tem o convite da equipe: assim ninguém espia a adversária
    if (!e && p.fase !== 'espera') falha('A partida já começou. Peça à sua equipe o convite dela (código com traço).');
    if (!e) e = nova ? this.novaEquipe(p, nova) : p.equipes.find(x => x.id === equipe) || falha('Escolha uma equipe ou crie outra.');
    if (e.kia) falha('Essa é a equipe da K-ia. Escolha outra.');
    if (e.situacao !== 'jogando') falha('Essa equipe já terminou.');
    let j; try { j = this.poeJogador(p, nome, e); } catch (x) { this.tiraVazias(p); throw x; }
    this.diz(p, null, null, `${j.nome} entrou na equipe ${e.nome}.`);
    this.mudou(p); return { codigo: p.codigo, token: j.token };
  }
  resumo(c) {
    const [cp, conv] = String(c || '').trim().toUpperCase().split('-'), p = this.acha(cp), e = conv && (p.equipes.find(x => x.convite === conv) || falha('Convite de equipe inválido.'));
    return { codigo: p.codigo, fase: p.fase, duracao: p.duracao, nivel: p.nivel ?? 1, convite: e ? { id: e.id, nome: e.nome } : null, equipes: p.equipes.map(x => ({ id: x.id, nome: x.nome, cor: x.cor, n: this.membros(p, x).length, kia: !!x.kia, cheia: x.kia || this.membros(p, x).length >= MAX_JOGADORES })) };
  }
  /** Só entra quando não há outra equipe de gente para competir. */
  chamaKia(p, j, ks) {
    if (p.dono !== j.id || p.fase !== 'espera') falha('Só quem abriu a partida chama a K-ia, e antes de começar.');
    if (p.equipes.some(e => e.kia)) falha('A K-ia já está na partida.');
    if (p.equipes.length > 1) falha('Já há outra equipe para competir.');
    const e = this.novaEquipe(p, 'Equipe K-ia'); e.kia = true;
    for (const k of ks) this.poeKia(p, k, e);
    const nomes = ks.map(k => k.nome);
    this.diz(p, null, null, `${nomes.join(', ')} ${nomes.length > 1 ? 'entraram' : 'entrou'} para competir.`); this.mudou(p); return {};
  }
  poeKia(p, { nome, url }, e) { const j = this.poeJogador(p, limpa(nome, 20) || 'K-ia', e); Object.assign(j, { kia: nome, kiaUrl: url || null, online: 1 }); return j; }
  /** Uma K-ia como companheira de um time de gente (uma por time). */
  convidaKia(p, j, k) {
    const e = p.equipes.find(x => x.id === j.equipe);
    if (p.fase !== 'espera') falha('A K-ia só entra no time antes de a partida começar.');
    if (this.membros(p, e).some(x => x.kia)) falha('O seu time já tem uma K-ia.');
    if (Object.values(p.jogadores).some(x => x.kia && (x.kia === k.nome || (k.url && x.kiaUrl === k.url)))) falha(`${k.nome} já está nesta partida, em outro time.`);
    const n = this.poeKia(p, k, e); e.kiaModo = 'joga';
    this.diz(p, null, null, `${n.nome} entrou na equipe ${e.nome}.`); this.mudou(p); return {};
  }
  gente(p) { return Object.values(p.jogadores).filter(j => !j.kia); }
  tiraVazias(p) {                                            // K-ia sozinha num time de gente também sai
    p.equipes = p.equipes.filter(e => this.membros(p, e).some(j => e.kia || !j.kia));
    for (const [t, j] of Object.entries(p.jogadores)) if (j.kia && !p.equipes.some(e => e.id === j.equipe)) delete p.jogadores[t];
  }
  mudou(p, e = null) { p.mexida = Date.now(); this.aoMudar(p, e); }
  diz(p, e, j, texto) {
    const m = { n: ++p.seq, q: Date.now(), canal: e ? 'equipe' : 'todos', equipe: e ? e.id : null, de: j ? j.nome : null, deId: j ? j.id : null, cor: j ? p.equipes.find(x => x.id === j.equipe)?.cor : null, texto };
    p.chat.push(m); if (p.chat.length > 600) p.chat.splice(0, 100);
    this.aoChat(p, m);
  }
  historico(p, j) { return p.chat.filter(m => !m.equipe || m.equipe === j.equipe).slice(-150); }

  usado(p, e, agora = Date.now()) { return e.tempo ?? (p.inicio ? (agora - p.inicio) / 1000 + e.penal : 0); }

  age(p, j, a) {
    const e = p.equipes.find(x => x.id === j.equipe), dono = p.dono === j.id;
    switch (a.tipo) {
      case 'chat': {
        const t = limpa(a.texto, 300); if (!t) return {};
        const agora = Date.now(); j.falas = (j.falas || []).filter(x => agora - x < 8000);
        if (j.falas.length >= 6) falha('Devagar: espere alguns segundos para mandar mais mensagens.');
        j.falas.push(agora); this.diz(p, a.canal === 'todos' ? null : e, j, t); return {};
      }
      case 'olhar': { const v = typeof a.alvo === 'string' ? a.alvo.slice(0, 20) : null; if (v !== j.vendo) { j.vendo = v; this.mudou(p, e.id); } return {}; }
      case 'equipe': {
        if (p.fase !== 'espera') falha('As equipes não mudam depois que a partida começa.');
        const nova = a.nova ? this.novaEquipe(p, a.nova) : p.equipes.find(x => x.id === a.id) || falha('Essa equipe não existe mais.');
        if (nova.kia) falha('Essa é a equipe da K-ia.');
        if (nova.id !== j.equipe && this.membros(p, nova).length >= MAX_JOGADORES) falha('Essa equipe está cheia.');
        j.equipe = nova.id; this.tiraVazias(p); this.mudou(p); return { recarrega: true };
      }
      case 'remover': {
        if (!dono || p.fase !== 'espera') falha('Só quem criou a partida pode remover, e antes de começar.');
        const alvo = Object.values(p.jogadores).find(x => x.id === a.id && x.id !== j.id) || falha('Jogador não encontrado.');
        delete p.jogadores[alvo.token]; this.tiraVazias(p); this.mudou(p); return {};
      }
      case 'dispensarKia': if (!dono || p.fase !== 'espera') falha('Só quem abriu a partida dispensa a K-ia.'); for (const [t, k] of Object.entries(p.jogadores)) if (k.kia && p.equipes.find(x => x.id === k.equipe)?.kia) delete p.jogadores[t]; this.tiraVazias(p); this.mudou(p); return {};
      case 'tirarKia': { const k = this.membros(p, e).find(x => x.kia) || falha('O seu time não tem K-ia.'); delete p.jogadores[k.token]; this.diz(p, e, null, `${j.nome} dispensou ${k.nome}.`); this.mudou(p); return {}; }
      case 'modoKia': if (!['joga', 'conversa'].includes(a.modo) || !this.membros(p, e).some(x => x.kia)) return {}; e.kiaModo = a.modo; this.mudou(p, e.id); return {};
      case 'duracao': if (!dono || p.fase !== 'espera') falha('Só quem criou a partida muda o tempo.'); if (DURACOES.includes(a.valor)) { p.duracao = a.valor; this.mudou(p); } return {};
      case 'nivel': if (!dono || p.fase !== 'espera') falha('Só quem criou a partida muda a dificuldade.'); if (Number.isInteger(a.valor) && NIVEIS[a.valor]) { p.nivel = a.valor; this.mudou(p); } return {};
      case 'iniciar': if (!dono) falha('Só quem criou a partida pode começar.'); if (p.fase !== 'espera') return {}; this.comeca(p); return {};
      case 'sair': this.sai(p, j); return {};
      case 'denovo': if (!dono || p.fase !== 'fim') falha('Só quem criou a partida pode abrir outra.'); this.denovo(p); return {};
      case 'dica': return this.dica(p, e, j, a);
      case 'jogo': return this.joga(p, e, j, a);
      default: return falha('Ação desconhecida.');
    }
  }
  comeca(p) {
    this.tiraVazias(p);
    p.fase = 'jogo'; p.inicio = Date.now(); p.segredos = SALAS.map(s => s.cria(p.nivel ?? 1));
    for (const e of p.equipes) { Object.assign(e, { sala: 0, itens: [], penal: 0, dicas: {}, travas: {}, situacao: 'jogando', tempo: null, chegou: [0] }); e.estado = structuredClone(p.segredos[0]); }
    this.diz(p, null, null, 'A água começou a subir. Boa sorte!'); this.mudou(p);
  }
  sai(p, j) {
    delete p.jogadores[j.token];
    if (p.dono === j.id) p.dono = this.gente(p).sort((a, b) => !!b.online - !!a.online)[0]?.id || null;
    if (p.fase === 'espera') this.tiraVazias(p);
    else for (const e of p.equipes) if (e.situacao === 'jogando' && !this.membros(p, e).some(x => e.kia || !x.kia)) this.termina(p, e, 'desistiu');
    if (!this.gente(p).length) this.todas.delete(p.codigo); else this.mudou(p);
  }
  denovo(p) { p.fase = 'espera'; p.inicio = null; p.segredos = null; this.tiraVazias(p); for (const e of p.equipes) { e.situacao = 'jogando'; e.estado = null; e.tempo = null; e.sala = 0; e.chegou = []; e.penal = 0; } this.mudou(p); }

  joga(p, e, j, a) {
    if (p.fase !== 'jogo' || e.situacao !== 'jogando') return { erro: true, msg: 'A sua equipe já terminou.' };
    if (a.sala !== e.sala) return { erro: true, msg: 'A equipe já saiu daquela sala.' };
    const sala = SALAS[e.sala], alvo = String(a.alvo || ''), t = Object.hasOwn(e.travas, alvo) ? e.travas[alvo] : { n: 0, ate: 0 };
    const dado = typeof a.dado === 'string' ? a.dado.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 20) : a.dado;
    const falta = Math.ceil((t.ate - Date.now()) / 1000);
    if (falta > 0 && ['senha', 'acender', 'testar', 'acertar', 'sintonizar', 'marcar', 'travar'].includes(a.acao)) return { erro: true, msg: `Tentativas demais. Esperem ${falta} s.` };
    const m = { tem: i => e.itens.some(x => x.id === i), ganha: (id, nome, desc) => e.itens.push({ id, nome, desc }), perde: id => { e.itens = e.itens.filter(x => x.id !== id); } };
    // cores e chaves de grade vêm em minúsculas; só as senhas usam maiúsculas
    const r = sala.acao(e.estado, alvo, String(a.acao || ''), a.acao === 'senha' ? dado : a.dado, m);
    if (!r) return { erro: true, msg: 'Nada acontece.' };
    if (r.senha) { t.n++; if (t.n >= 3) { t.ate = Date.now() + nivelDe(p).trava * 1000; r.msg += ` Esperem ${nivelDe(p).trava} s para tentar de novo.`; } e.travas[alvo] = t; }
    if (r.feito) this.diz(p, e, null, `${j.nome} ${r.feito}.`);
    const tom = r.saiu ? (e.sala === SALAS.length - 1 ? 'vitoria' : 'sala') : r.feito ? 'certo' : r.senha ? 'errado' : null; if (tom) this.aoSom(p, e.id, tom);
    if (r.saiu) this.passa(p, e, sala); else this.mudou(p, e.id);
    return { erro: !!r.erro, senha: !!r.senha, msg: r.msg || '', saiu: !!r.saiu };
  }
  passa(p, e, sala) {
    e.ultimaSaida = sala.saida; e.travas = {}; e.itens = [];
    for (const j of this.membros(p, e)) j.vendo = null;
    if (e.sala === SALAS.length - 1) return this.termina(p, e, 'escapou');
    e.sala++; e.chegou[e.sala] = Math.round(this.usado(p, e)); e.estado = structuredClone(p.segredos[e.sala]);
    this.diz(p, null, null, `${e.nome} chegou à sala ${e.sala + 1}: ${SALAS[e.sala].nome}.`); this.mudou(p);
  }
  termina(p, e, situacao) {
    e.tempo = Math.min(Math.round(this.usado(p, e)), p.duracao * 60); e.situacao = situacao;
    this.diz(p, null, null, situacao === 'escapou' ? `${e.nome} acendeu a lanterna e escapou!` : situacao === 'desistiu' ? `${e.nome} saiu da partida.` : `A maré alcançou a equipe ${e.nome}.`);
    // vai para o ranking quem jogou até o fim: escapou ou foi alcançado pela maré (quem sai no meio não entra)
    if (situacao === 'afogou') this.aoSom(p, e.id, 'derrota');
    if (situacao !== 'desistiu') this.aoFim({ nivel: p.nivel ?? 1, equipe: e.nome, tempo: e.tempo, escapou: situacao === 'escapou', salas: situacao === 'escapou' ? SALAS.length : e.sala, jogadores: this.membros(p, e).length, kia: !!e.kia, comKia: !e.kia && this.membros(p, e).some(j => j.kia), dicas: Object.values(e.dicas).flat().length, duracao: p.duracao, quando: Date.now() });
    if (p.equipes.every(x => x.situacao !== 'jogando')) p.fase = 'fim';
    this.mudou(p);
  }
  dica(p, e, j, a) {
    if (p.fase !== 'jogo' || e.situacao !== 'jogando') return {};
    const ps = SALAS[e.sala].passos(e.estado).find(x => x.id === a.passo); if (!ps || ps.feito || a.sala !== e.sala) falha('Essa etapa já foi resolvida.');
    const k = `${e.sala}:${ps.id}`, ja = e.dicas[k] || (e.dicas[k] = []);
    if (a.n !== ja.length) return {};                            // dois pediram juntos: cobra uma vez só
    if (ja.length >= 3) falha('Não há mais dicas para esta etapa.');
    ja.push(ps.dicas[ja.length]); e.penal += nivelDe(p).dica; this.aoSom(p, e.id, 'dica');
    this.diz(p, e, null, `${j.nome} pediu uma dica (${ps.nome}): ${ja.at(-1)}`); this.mudou(p); this.confere(p); return {};
  }
  confere(p) { if (p.fase === 'jogo') for (const e of p.equipes) if (e.situacao === 'jogando' && this.usado(p, e) >= p.duracao * 60) this.termina(p, e, 'afogou'); }
  tique() {
    const agora = Date.now();
    for (const p of this.todas.values()) {
      this.confere(p);
      const vivos = this.gente(p).some(j => j.online);
      if (!vivos && agora - p.mexida > (p.fase === 'jogo' ? 6 : 3) * 3600e3) this.todas.delete(p.codigo);
    }
  }

  /** Classificação: quem escapou, pelo tempo; depois, quem foi mais longe e chegou lá antes. */
  ordem(p) {
    return p.equipes.slice().sort((a, b) => (b.situacao === 'escapou') - (a.situacao === 'escapou') || (a.situacao === 'escapou' ? a.tempo - b.tempo : b.sala - a.sala || (a.chegou[a.sala] ?? 0) - (b.chegou[b.sala] ?? 0)));
  }
  /** Bilhetes de um jogador: divididos entre quem está on-line (quem cai por mais de 20 s passa os dele adiante). */
  bilhetes(p, e, j) {
    const agora = Date.now(), n = SALAS[e.sala].notas(e.estado);
    const vivos = this.membros(p, e).filter(x => x.online || agora - x.visto < 20000 || x.id === j.id), i = vivos.findIndex(x => x.id === j.id);
    return { meus: n.filter((_, k) => k % vivos.length === i), total: n.length };
  }
  ve(p, j) {
    const e = p.equipes.find(x => x.id === j.equipe), agora = Date.now();
    const v = {
      codigo: p.codigo, fase: p.fase, duracao: p.duracao, nivel: p.nivel ?? 1, custo: nivelDe(p).dica, agora, inicio: p.inicio, kiaModo: e.kiaModo || null, eu: { id: j.id, nome: j.nome, dono: p.dono === j.id }, equipe: e.id, convite: `${p.codigo}-${e.convite}`, salas: SALAS.map(s => s.nome),
      equipes: (p.fase === 'espera' ? p.equipes : this.ordem(p)).map(x => ({ id: x.id, nome: x.nome, cor: x.cor, kia: !!x.kia, sala: x.sala, situacao: x.situacao, tempo: x.tempo, penal: x.penal, dicas: Object.values(x.dicas).flat().length, chegou: x.chegou,
        jogadores: this.membros(p, x).map(k => ({ id: k.id, nome: k.nome, online: !!k.online, dono: k.id === p.dono, kia: !!k.kia, ...(x === e ? { vendo: k.vendo, pensa: !!k.pensa } : {}) })) })),
    };
    if (p.fase !== 'espera' && e.situacao === 'jogando') {
      const s = SALAS[e.sala];
      v.sala = { i: e.sala, nome: s.nome, intro: s.intro, chegada: e.sala ? e.ultimaSaida : null, objetos: s.ve(e.estado, i => e.itens.some(x => x.id === i)), itens: e.itens, bilhetes: this.bilhetes(p, e, j), custo: nivelDe(p).dica,
        passos: s.passos(e.estado).map(x => ({ id: x.id, nome: x.nome, feito: x.feito, dicas: e.dicas[`${e.sala}:${x.id}`] || [] })) };
    }
    return v;
  }
}
module.exports = { Partidas, Falha, SALAS, DURACOES, NIVEIS };
