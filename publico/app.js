import { h, tempo, aviso, pede } from './base.js';
import { cena, torre, bandeira } from './cenas.js';
import { PAINEIS, calaMorse } from './paineis.js';
import * as som from './som.js';
const NIVEIS = ['Fácil', 'Normal', 'Difícil'];
const VERSAO = document.querySelector('meta[name=versao]').content, versao = () => h('p', { class: 'versao' }, `Versão ${VERSAO}`);
const app = document.getElementById('app');
const guarda = { le: () => { try { return JSON.parse(localStorage.getItem('farol')) || {}; } catch { return {}; } }, poe: v => { try { localStorage.setItem('farol', JSON.stringify(v)); } catch {} } };
const SALAS = ['Porão dos botes', 'Cozinha', 'Casa de máquinas', 'Quarto do faroleiro', 'Sala de rádio', 'Lanterna'];
let silencio = 0, temKia = false, podeProcurar = false, achadas = null, eu = null, fonte = null, V = null, desvio = 0, tela = '', chat = [], canal = 'equipe', lidas = { equipe: 0, todos: 0 }, aba = 'sala', aberto = null, soltos = {}, elPainel = null, chaveCena = '', chaves = {};
const corDe = id => `--c:var(--e${V?.equipes.find(e => e.id === id)?.cor ?? 0})`;
const agora = () => Date.now() + desvio;

// ------------------------------------------------------------------ entrada
async function entrada(cod = '') {
  tela = 'entrada'; V = null; document.title = 'Farol das Sete Marés';
  const nome = guarda.le().nome || '', e1 = h('p', { class: 'erro', role: 'alert' }), e2 = h('p', { class: 'erro', role: 'alert' }), esc = h('div', { class: 'escolha' });
  const quer = (t, a = {}) => h('input', { name: t, autocomplete: 'off', required: true, ...a });
  const cria = h('form', { onsubmit: async e => { e.preventDefault(); const d = new FormData(cria); e1.textContent = ''; try { vai(await pede('/api/partidas', { nome: d.get('nome'), equipe: d.get('equipe'), duracao: +d.get('duracao'), nivel: +d.get('nivel') }), d.get('nome')); } catch (x) { e1.textContent = x.message; } } },
    h('h2', {}, 'Abrir uma partida'), h('label', {}, 'Seu nome', quer('nome', { maxlength: '20', value: nome })), h('label', {}, 'Nome da sua equipe', quer('equipe', { maxlength: '24' })),
    h('label', {}, 'Dificuldade', h('select', { name: 'nivel' }, h('option', { value: '0' }, 'Fácil (enigmas curtos)'), h('option', { value: '1', selected: true }, 'Normal'), h('option', { value: '2' }, 'Difícil (enigmas longos)'))),
    h('label', {}, 'Tempo até a maré encher', h('select', { name: 'duracao' }, h('option', { value: '90' }, '90 minutos (com calma)'), h('option', { value: '60', selected: true }, '60 minutos (padrão)'), h('option', { value: '45' }, '45 minutos (apertado)'))), e1, h('button', { class: 'forte' }, 'Abrir partida'));
  const campo = quer('codigo', { maxlength: '10', value: cod, style: 'text-transform:uppercase;letter-spacing:.12em;font-weight:700', oninput: () => { clearTimeout(campo.t); campo.t = setTimeout(ve, 300); } });
  let visto = '';
  async function ve() {
    const k = campo.value.trim().toUpperCase(); if (k === visto) return; visto = k; esc.replaceChildren(); e2.textContent = ''; if (k.length < 5) return;
    try {
      const p = await pede('/api/partidas/' + encodeURIComponent(k)); if (k !== visto) return;
      if (p.convite) return esc.append(h('p', {}, 'Você vai entrar na equipe ', h('strong', {}, p.convite.nome), '.'));
      if (p.fase !== 'espera') { e2.textContent = p.fase === 'fim' ? 'Essa partida já terminou.' : 'A partida já começou. Peça à sua equipe o convite dela (código com traço).'; return; }
      const nova = h('input', { name: 'nova', maxlength: '24', 'aria-label': 'Nome da equipe nova', placeholder: 'Nome da equipe nova', oninput: () => { rn.checked = true; } }), rn = h('input', { type: 'radio', name: 'equipe', value: '', required: true });
      esc.append(h('strong', {}, 'Sua equipe'), ...p.equipes.filter(q => !q.kia).map(q => h('label', {}, h('input', { type: 'radio', name: 'equipe', value: q.id, disabled: q.cheia, required: true }), h('i', { class: 'ponto', style: `--c:var(--e${q.cor})` }), `${q.nome} (${q.n} ${q.n === 1 ? 'pessoa' : 'pessoas'}${q.cheia ? ', cheia' : ''})`)), p.equipes.length < 6 && h('label', {}, rn, nova));
    } catch (x) { if (k === visto) e2.textContent = x.message; }
  }
  const entra = h('form', { onsubmit: async e => { e.preventDefault(); const d = new FormData(entra); e2.textContent = ''; try { vai(await pede('/api/entrar', { codigo: d.get('codigo'), nome: d.get('nome'), equipe: d.get('equipe') || null, nova: d.get('equipe') ? null : d.get('nova') }), d.get('nome')); } catch (x) { e2.textContent = x.message; } } },
    h('h2', {}, 'Entrar com um código'), h('label', {}, 'Código da partida', campo), h('label', {}, 'Seu nome', quer('nome', { maxlength: '20', value: nome })), esc, e2, h('button', { class: 'forte' }, 'Entrar'));
  const rec = h('section', { class: 'pilha rank' });
  app.replaceChildren(h('div', { class: 'entrada' }, h('div', { class: 'torre', svg: torre({ salas: SALAS, largo: true, agua: .13 }) }),
    h('main', {}, h('div', { class: 'pilha' }, h('h1', {}, 'Farol das Sete Marés'), h('p', { class: 'chamada' }, 'Vocês acordaram no porão de um farol e a água está subindo. São seis salas até a lanterna, cada uma mais difícil que a de baixo. Joguem em equipe, cada um no seu aparelho, contra o relógio e contra as outras equipes.')),
      h('div', { class: 'formas' }, cod ? [entra, cria] : [cria, entra], rec), versao())));
  ve();
  pintaRanking(rec);
}
async function pintaRanking(rec) {
  let d; try { d = await pede('/api/placar'); } catch { return; }
  const hoje = x => new Date(x).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  rec.replaceChildren(h('h2', {}, 'Ranking dos últimos 10 times'), d.times.length ? h('div', { class: 'rola' }, h('table', { class: 'recordes' }, h('thead', {}, h('tr', {}, ['', 'Time', 'Nível', 'Tempo', 'Salas', 'Dicas', 'Quando'].map(t => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, d.times.map((x, i) => h('tr', {}, h('td', {}, i + 1), h('td', { class: 'time' }, x.equipe, x.comKia ? h('small', { class: 'fraco' }, ' com K-ia') : null), h('td', {}, NIVEIS[x.nivel]), h('td', {}, x.escapou ? h('strong', {}, tempo(x.tempo)) : h('span', { class: 'fraco' }, 'não saiu')), h('td', {}, `${x.salas} de 6`), h('td', {}, x.dicas), h('td', { class: 'fraco' }, hoje(x.quando))))))) : h('p', { class: 'fraco' }, 'Nenhum time terminou ainda. O primeiro pode ser o seu.'),
    d.recordes.some(Boolean) ? h('p', { class: 'marcas' }, h('strong', {}, 'Recordes'), d.recordes.map((x, n) => x && h('span', {}, `${NIVEIS[n]}: ${x.equipe}, ${tempo(x.tempo)}`))) : '');
}
function vai({ codigo, token }, nome) { eu = { p: codigo, t: token }; guarda.poe({ nome, eu }); history.replaceState(null, '', '/'); liga(); }
function esquece() { som.para(); fonte?.close(); fonte = null; eu = null; guarda.poe({ nome: guarda.le().nome }); chat = []; aberto = null; achadas = null; }
function liga() {
  fonte?.close(); chaveCena = ''; chaves = {}; soltos = {}; aberto = null;
  fonte = new EventSource(`/api/eventos?p=${encodeURIComponent(eu.p)}&t=${encodeURIComponent(eu.t)}`);
  fonte.addEventListener('historico', e => { chat = JSON.parse(e.data); lidas = { equipe: chat.length, todos: chat.length }; pintaFalas(true); });
  fonte.addEventListener('chat', e => { const m = JSON.parse(e.data); if (chat.some(x => x.n === m.n)) return; chat.push(m); pintaFalas(); });
  fonte.addEventListener('estado', e => { V = JSON.parse(e.data); desvio = V.agora - Date.now(); desenha(); });
  fonte.addEventListener('som', e => som.reage(JSON.parse(e.data).tom));
  fonte.addEventListener('fora', () => { esquece(); entrada(); aviso('Você saiu da partida.'); });
  fonte.onerror = async () => { if (!fonte) return; if (fonte.readyState === EventSource.CLOSED) { try { await pede('/api/saude'); } catch { return setTimeout(liga, 3000); } esquece(); entrada(); aviso('Essa partida não existe mais.'); } else aviso('Conexão perdida. Tentando voltar…'); };
}
async function age(a) { try { return await pede('/api/acao', { ...eu, ...a }); } catch (x) { if (x.st === 410) { esquece(); entrada(); } aviso(x.message); return null; } }
function sai() { if (confirm('Sair da partida? A sua equipe continua sem você.')) age({ tipo: 'sair' }); }

// ------------------------------------------------------------------ conversa (equipe e todos)
const conversa = { falas: null, abas: null };
function novaConversa() {
  const campo = h('input', { maxlength: '300', autocomplete: 'off', 'aria-label': 'Mensagem', placeholder: 'Escreva para a equipe' });
  conversa.campo = campo; conversa.falas = h('div', { class: 'falas', role: 'log', 'aria-live': 'polite', tabindex: '0' });
  conversa.abas = h('div', { class: 'abas', role: 'tablist' });
  conversa.kia = h('div', { class: 'kia-time' }); delete chaves.kia;
  const e = h('section', { class: 'conversa', 'aria-label': 'Conversa' }, conversa.abas, conversa.falas, conversa.kia, h('form', { onsubmit: async ev => { ev.preventDefault(); const t = campo.value.trim(); if (!t) return; campo.value = ''; if (!await age({ tipo: 'chat', canal, texto: t })) campo.value = t; } }, campo, h('button', {}, 'Enviar')));
  pintaFalas(true); return e;
}
function visivel() { return !!conversa.falas?.offsetParent; }
function pintaFalas(fim) {
  const f = conversa.falas; if (!f || !V) return;
  const perto = fim || f.scrollHeight - f.scrollTop - f.clientHeight < 60, meu = V.equipe;
  if (visivel()) lidas[canal] = chat.length;
  const novas = c => chat.slice(lidas[c]).filter(m => m.canal === c && m.deId && m.deId !== V.eu.id).length;
  conversa.abas.replaceChildren(...[['equipe', 'Equipe'], ['todos', 'Todos']].map(([k, t]) => h('button', { role: 'tab', 'aria-selected': String(canal === k), style: k === 'equipe' ? corDe(meu) : '', onclick: () => { canal = k; conversa.campo.placeholder = k === 'equipe' ? 'Escreva para a equipe' : 'Escreva para todas as equipes'; pintaFalas(true); } }, t, novas(k) ? h('span', { class: 'novas' }, novas(k)) : null)));
  f.replaceChildren(...chat.filter(m => m.canal === canal).slice(-150).map(m => h('p', { class: 'fala' + (m.de ? '' : ' sis'), style: m.cor != null ? `--c:var(--e${m.cor})` : '' }, m.de && h('b', {}, m.de + ' '), m.texto)));
  const amiga = tela === 'jogo' && V.equipes.find(q => q.id === V.equipe).jogadores.find(q => q.kia);
  if (muda('kia', [amiga && [amiga.nome, amiga.pensa], V.kiaModo])) conversa.kia.replaceChildren(...(amiga ? [h('span', {}, amiga.pensa ? `${amiga.nome} está pensando…` : V.kiaModo === 'joga' ? `${amiga.nome} joga junto. Chame pelo nome para falar com ela.` : `${amiga.nome} só responde quando chamada pelo nome.`), h('button', { onclick: () => age({ tipo: 'modoKia', modo: V.kiaModo === 'joga' ? 'conversa' : 'joga' }) }, V.kiaModo === 'joga' ? 'Só quando chamar' : 'Jogar junto')] : []));
  if (!f.childElementCount) f.append(h('p', { class: 'fala sis' }, canal === 'equipe' ? 'Só a sua equipe lê esta conversa.' : 'Todas as equipes leem esta conversa.'));
  if (perto) f.scrollTop = f.scrollHeight;
  const tot = novas('equipe') + novas('todos'), c = document.getElementById('ncel'); if (c) c.replaceChildren(tot ? h('span', { class: 'novas' }, tot) : '');
}
const muda = (k, v) => { const j = JSON.stringify(v); if (chaves[k] === j) return false; chaves[k] = j; return true; };

// ------------------------------------------------------------------ telas
function desenha() {
  const meu = V.equipes.find(e => e.id === V.equipe), qual = V.fase === 'espera' ? 'espera' : meu.situacao === 'jogando' ? 'jogo' : 'fim';
  if (qual !== tela) { tela = qual; chaves = {}; chaveCena = ''; aberto = null; calaMorse(); if (qual === 'jogo') montaJogo(); if (qual === 'espera') som.para(); if (qual === 'fim') { som.tensao(false); clearTimeout(silencio); silencio = setTimeout(() => { if (tela === 'fim') som.para(); }, 25000); } }
  document.title = qual === 'jogo' ? `${V.sala.nome} | Farol das Sete Marés` : 'Farol das Sete Marés';
  if (qual === 'espera') espera(); else if (qual === 'fim') fim(); else jogo(meu);
  pintaFalas();
}
async function procuraKia(denovo) { achadas = 'busca'; chaves = {}; espera(); const r = await age({ tipo: 'procurarKia', denovo }); achadas = r ? r.achadas : null; if (V && tela === 'espera') { chaves = {}; espera(); } }
function achaKia(e) {
  if (e.jogadores.some(j => j.kia)) return h('button', { onclick: () => { achadas = null; age({ tipo: 'tirarKia' }); } }, 'Dispensar a K-ia do time');
  if (!podeProcurar) return V.eu.dono ? h('small', { class: 'fraco' }, 'Para chamar uma K-ia para o time, falta KIA_REDES no docker-compose.yml.') : null;
  if (!achadas) return h('button', { onclick: () => procuraKia() }, 'Achar uma K-ia para o time');
  if (achadas === 'busca') return h('p', { role: 'status' }, 'Procurando K-ias na rede…');
  return h('div', { class: 'achadas', role: 'status' }, h('strong', {}, achadas.length ? 'K-ias na rede' : 'Nenhuma K-ia respondeu na rede.'),
    achadas.map(k => h('div', { class: 'linha', style: 'justify-content:space-between' }, h('span', {}, k.nome, h('small', { class: 'fraco' }, k.slave ? ' slave, não conversa' : k.ocupada ? ' já está na partida' : ` ${k.versao}`)), !k.slave && !k.ocupada && h('button', { 'aria-label': `Chamar ${k.nome}`, onclick: async ev => { const b = ev.currentTarget; b.disabled = true; b.textContent = 'Chamando…'; if (await age({ tipo: 'convidarKia', id: k.id })) achadas = null; else { b.disabled = false; b.textContent = 'Chamar'; } } }, 'Chamar'))),
    h('button', { class: 'liso', onclick: () => procuraKia(true) }, 'Procurar de novo'));
}
const copia = async (t, m) => { try { await navigator.clipboard.writeText(t); aviso(m); } catch { prompt('Copie:', t); } };
function espera() {
  if (!muda('espera', [{ ...V, agora: 0 }, achadas, podeProcurar])) return;
  const foco = document.activeElement?.name, link = `${location.origin}/?partida=${V.codigo}`, dono = V.eu.dono;
  const nova = h('input', { name: 'nova', maxlength: '24', placeholder: 'Nome da equipe nova', 'aria-label': 'Nome da equipe nova', required: true }); nova.value = document.querySelector('input[name=nova]')?.value || '';
  const cv = document.querySelector('.espera .conversa') || novaConversa();
  app.replaceChildren(h('div', { class: 'espera' }, h('main', { class: 'sala-espera' },
    h('div', { class: 'linha', style: 'justify-content:space-between' }, h('h1', {}, 'Esperando as equipes'), h('button', { class: 'liso', onclick: sai }, 'Sair da partida')),
    h('div', { class: 'linha', style: 'gap:12px 26px' }, h('div', {}, h('p', {}, 'Código da partida'), h('p', { class: 'codigo' }, V.codigo)), h('button', { onclick: () => copia(link, 'Link copiado. Mande para os jogadores.') }, 'Copiar link para convidar')),
    h('div', { class: 'equipes' }, V.equipes.map(e => h('section', { class: 'equipe', style: `--c:var(--e${e.cor})` }, h('h3', {}, e.nome), h('ul', {}, e.jogadores.map(j => h('li', { class: j.online ? '' : 'fora' }, j.nome + (j.id === V.eu.id ? ' (você)' : '') + (j.dono ? ', abriu a partida' : '') + (j.kia && !e.kia ? ', K-ia' : ''), dono && !j.kia && j.id !== V.eu.id && h('button', { class: 'liso', 'aria-label': `Remover ${j.nome}`, onclick: () => age({ tipo: 'remover', id: j.id }) }, 'remover')))), e.kia ? [h('p', { class: 'fraco' }, 'Joga sozinha, com os mesmos enigmas.'), dono && h('button', { onclick: () => age({ tipo: 'dispensarKia' }) }, 'Dispensar a K-ia')] : e.id !== V.equipe ? h('button', { onclick: () => age({ tipo: 'equipe', id: e.id }) }, 'Mudar para esta') : achaKia(e))),
      dono && temKia && V.equipes.length === 1 && h('section', { class: 'equipe', style: '--c:var(--luz)' }, h('h3', {}, 'Sem adversária?'), h('p', {}, 'A K-ia pode montar uma equipe e competir com vocês.'), h('button', { onclick: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Chamando…'; if (!await age({ tipo: 'chamarKia' })) { b.disabled = false; b.textContent = 'Chamar a K-ia'; } } }, 'Chamar a K-ia')),
      V.equipes.length < 6 && h('form', { class: 'equipe', style: '--c:var(--linha)', onsubmit: ev => { ev.preventDefault(); const t = nova.value; nova.value = ''; age({ tipo: 'equipe', nova: t }); } }, h('h3', {}, 'Outra equipe'), nova, h('button', {}, 'Criar e entrar nela'))),
    h('div', { class: 'linha' }, dono ? [h('label', { style: 'display:flex;gap:8px;align-items:center' }, 'Dificuldade', h('select', { style: 'width:auto', onchange: e => age({ tipo: 'nivel', valor: +e.target.value }) }, NIVEIS.map((n, i) => h('option', { value: String(i), selected: i === V.nivel }, n)))), h('label', { style: 'display:flex;gap:8px;align-items:center' }, 'Tempo', h('select', { style: 'width:auto', onchange: e => age({ tipo: 'duracao', valor: +e.target.value }) }, [90, 60, 45].map(m => h('option', { value: String(m), selected: m === V.duracao }, `${m} minutos`)))), h('button', { class: 'forte', onclick: () => age({ tipo: 'iniciar' }) }, V.equipes.length > 1 ? `Começar com ${V.equipes.length} equipes` : 'Começar com uma equipe')] : h('p', {}, `Dificuldade: ${NIVEIS[V.nivel].toLowerCase()}. Tempo: ${V.duracao} minutos. Quem abriu a partida dá a largada.`)),
    h('div', { class: 'pilha', style: 'max-width:62ch;gap:7px' }, h('h2', { style: 'font-size:25px' }, 'Como se joga'), h('p', {}, 'Toquem nos objetos de cada sala para examinar e mexer. Tudo o que alguém da equipe faz aparece para os outros na hora.'), h('p', {}, 'Os bilhetes são repartidos: cada jogador recebe os seus e só ele os vê. Contem uns aos outros pela conversa da equipe.'), h('p', {}, 'Todas as equipes recebem os mesmos enigmas. ' + `Neste nível, cada dica soma ${V.custo / 60} ${V.custo > 60 ? 'minutos' : 'minuto'} ao tempo da equipe. ` + 'Vence quem chegar primeiro à lanterna e acendê-la.')), versao()), cv));
  if (foco === 'nova') { nova.focus(); }
  pintaFalas(true);
}

function botaoSom() {
  const b = h('button', { onclick: () => { som.ajusta({ ligado: !som.ajuste().ligado }); pinta(); } }), v = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(som.ajuste().volume * 100)), class: 'volume some', 'aria-label': 'Volume da trilha', oninput: () => som.ajusta({ volume: v.value / 100 }) });
  const pinta = () => { const l = som.ajuste().ligado; b.textContent = l ? 'Som ligado' : 'Som desligado'; b.setAttribute('aria-pressed', String(l)); v.disabled = !l; };
  pinta(); return h('div', { class: 'linha som' }, b, v);
}
let R = {};
function montaJogo() {
  R = { nome: h('h1'), sub: h('span', { class: 'fraco some' }), rel: h('div', { class: 'relogio', role: 'timer' }), torre: h('aside', { class: 'corrida', 'aria-label': 'Corrida entre as equipes' }), chegada: h('div', { class: 'so-sala' }), cena: h('div', { class: 'cena' }), objs: h('div', { class: 'objetos' }), itens: h('div', { class: 'linha so-sala' }), bil: h('section', { class: 'bloco' }), pas: h('section', { class: 'bloco' }), abas: h('nav', { class: 'abas-cel' }) };
  R.esq = h('div', { class: 'esq' }, R.chegada, R.cena, R.objs, R.itens);
  R.meio = h('main', { class: 'meio' }, R.esq, h('div', { class: 'tira' }, R.bil, R.pas));
  R.raiz = h('div', { class: 'jogo', 'data-aba': aba }, h('header', { class: 'topo' }, h('div', {}, R.nome, R.sub), R.rel, h('button', { onclick: () => copia(V.convite, 'Convite da sua equipe copiado. Quem tiver o código entra nela.'), class: 'some' }, 'Convite da equipe'), botaoSom(), h('button', { onclick: sai }, 'Sair')), R.torre, R.meio, h('aside', { class: 'lado' }, novaConversa()), R.abas);
  app.replaceChildren(R.raiz); trocaAba('sala');
}
function trocaAba(a) {
  aba = a; R.raiz.dataset.aba = a;
  R.abas.replaceChildren(...[['sala', 'Sala'], ['bilhetes', 'Bilhetes'], ['conversa', 'Conversa'], ['corrida', 'Corrida']].map(([k, t]) => h('button', { 'aria-selected': String(k === a), onclick: () => trocaAba(k) }, t, k === 'conversa' ? h('span', { id: 'ncel' }) : null)));
  pintaFalas(true);
}
function bilhete(b) {
  if (b.morse) return h('div', { class: 'bilhete' }, h('strong', {}, 'Tabela Morse, um pedaço'), h('div', { class: 'lt' }, b.morse.map(([l, m]) => h('code', {}, `${l} ${m.replaceAll('.', '•').replaceAll('-', '–')}`))));
  if (b.bandeira) return h('div', { class: 'bilhete' }, h('span', { svg: bandeira(b.bandeira) }), b.texto);
  return h('div', { class: 'bilhete' }, b);
}
function jogo(meu) {
  const s = V.sala, nova = chaveCena !== `${V.inicio}:${s.i}`;
  if (nova) {
    chaveCena = `${V.inicio}:${s.i}`; soltos = {}; aberto = null; elPainel = null; calaMorse(); R.meio.scrollTop = 0;
    R.nome.textContent = s.nome; R.esq.querySelector('.perto')?.remove(); R.cena.innerHTML = cena(s.i);
    R.cena.querySelectorAll('.alvo').forEach(g => { const f = e => { if (e.type === 'click' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abre(g.dataset.o); } }; g.addEventListener('click', f); g.addEventListener('keydown', f); });
    R.nomes = Object.fromEntries([...R.cena.querySelectorAll('.alvo')].map(g => [g.dataset.o, g.getAttribute('aria-label')]));
    R.chegada.replaceChildren(h('div', { class: 'chegada' }, h('p', {}, s.chegada ? s.chegada + ' ' : '', h('strong', {}, s.intro)), h('button', { onclick: () => R.chegada.replaceChildren() }, 'Entendi')));
    if (aba !== 'conversa') trocaAba('sala');
  }
  R.sub.textContent = `Sala ${s.i + 1} de 6, equipe ${meu.nome}. Nível ${NIVEIS[V.nivel].toLowerCase()}. Versão ${VERSAO}`;
  som.comeca(s.i);
  const olho = meu.jogadores.filter(j => j.vendo && j.online && j.id !== V.eu.id);
  if (muda('objs', [s.i, aberto, olho.map(j => [j.nome, j.vendo])])) {
    R.objs.replaceChildren(...Object.entries(R.nomes).map(([k, n]) => { const q = olho.filter(j => j.vendo === k).map(j => j.nome); return h('button', { 'aria-pressed': String(aberto === k), onclick: () => abre(k) }, n, q.length ? h('span', { class: 'fraco' }, ` (${q.join(', ')})`) : null); }));
    R.cena.querySelectorAll('.alvo').forEach(g => { const n = olho.filter(j => j.vendo === g.dataset.o).length; g.querySelector('.olhos').innerHTML = n ? `<circle r="13" cx="8" cy="8" fill="var(--e${meu.cor})" stroke="#fff" stroke-width="2"/><text x="8" y="14" text-anchor="middle" fill="#14262F" font-size="17" font-family="Rokkitt" font-weight="700">${n}</text>` : ''; });
  }
  if (muda('itens', s.itens)) R.itens.replaceChildren(...(s.itens.length ? [h('strong', {}, 'Com a equipe:'), ...s.itens.map(i => h('span', { class: 'item' }, h('strong', {}, i.nome), ` ${i.desc}`))] : []));
  if (muda('bil', [s.i, s.bilhetes])) R.bil.replaceChildren(h('h2', {}, 'Seus bilhetes'), s.bilhetes.total ? h('div', { class: 'pilha', style: 'gap:7px' }, h('p', { class: 'fraco' }, s.bilhetes.meus.length < s.bilhetes.total ? `Você tem ${s.bilhetes.meus.length} de ${s.bilhetes.total}. Conte à equipe: só você vê estes.` : 'Todos os bilhetes estão com você.'), h('div', { class: 'bilhetes' }, s.bilhetes.meus.map(bilhete))) : h('p', { class: 'fraco' }, 'Nenhum nesta sala. Está tudo à vista.'));
  if (muda('pas', [s.i, s.passos])) R.pas.replaceChildren(h('h2', {}, 'O que falta aqui'), h('ul', { class: 'passos' }, s.passos.map(x => h('li', { class: x.feito ? 'feito' : '' }, h('div', { class: 'cab' }, h('span', {}, x.nome), !x.feito && x.dicas.length < 3 && h('button', { onclick: () => { if (confirm(`${x.dicas.length === 2 ? 'Esta dica entrega a resposta.' : 'Pedir uma dica?'} A equipe perde ${s.custo / 60} ${s.custo > 60 ? 'minutos' : 'minuto'}.`)) age({ tipo: 'dica', sala: s.i, passo: x.id, n: x.dicas.length }); } }, x.dicas.length ? 'Outra dica' : 'Dica')), x.dicas.length ? h('ol', {}, x.dicas.map(d => h('li', { style: 'border:0;padding:0' }, d))) : null))));
  painel(); bate();
}
function abre(k) { if (aberto === k) return; calaMorse(); aberto = k; elPainel?.raiz.remove(); elPainel = null; desenha(); elPainel?.raiz.querySelector('input, .folha button:not(.fecha)')?.focus({ preventScroll: true }); age({ tipo: 'olhar', alvo: k }); }
function fecha() { const k = aberto; aberto = null; calaMorse(); elPainel?.raiz.remove(); elPainel = null; desenha(); R.cena.querySelector(`[data-o="${k}"]`)?.focus({ preventScroll: true }); age({ tipo: 'olhar', alvo: null }); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && aberto) fecha(); });
function painel(forca) {
  if (!aberto) return;
  const d = V.sala.objetos[aberto], j = JSON.stringify(d), sala = V.sala.i, k = aberto; if (!d) return fecha();
  if (!elPainel) { elPainel = { corpo: h('div', { class: 'pilha' }), ret: h('p', { class: 'retorno', 'aria-live': 'assertive' }) }; elPainel.raiz = h('div', { class: 'perto', onclick: e => { if (e.target === e.currentTarget) fecha(); } }, h('section', { class: 'folha' + (d.tipo === 'papel' ? ' escrita' : ''), role: 'dialog', 'aria-label': R.nomes[k] }, h('header', {}, h('h2', {}, R.nomes[k]), h('button', { class: 'fecha', onclick: fecha }, 'Fechar')), elPainel.corpo, elPainel.ret)); R.esq.append(elPainel.raiz); }
  if (elPainel.j === j && !forca) return;
  elPainel.j = j; const loc = soltos[k] ||= {}, at = document.activeElement, idx = elPainel.corpo.contains(at) ? [...elPainel.corpo.querySelectorAll('button, input')].indexOf(at) : -1, me = elPainel;
  const faz = async (acao, dado) => { const r = await age({ tipo: 'jogo', sala, alvo: k, acao, dado }); if (r?.erro && !r.senha) som.reage('nada'); if (r?.saiu || !r) return; if (me === elPainel) { me.ret.textContent = r.msg; me.ret.className = 'retorno' + (r.erro ? ' erro' : ''); } else if (r.msg) aviso(r.msg); };
  me.corpo.replaceChildren(h('p', { class: 'recado' }, d.texto), ...[PAINEIS[d.tipo](d, loc, faz, () => painel(true))].flat(5).filter(x => x), ...(d.acoes || []).map(([a, t]) => h('button', { class: 'forte', onclick: () => faz(a) }, t)));
  if (idx >= 0) me.corpo.querySelectorAll('button, input')[idx]?.focus({ preventScroll: true });
}
function bate() {
  if (!V || tela === 'entrada' || tela === 'espera') return;
  const meu = V.equipes.find(e => e.id === V.equipe), lim = V.duracao * 60, usado = meu.tempo ?? (agora() - V.inicio) / 1000 + meu.penal, falta = lim - usado;
  if (tela === 'jogo') { R.rel.textContent = tempo(falta); R.rel.classList.toggle('pouco', falta < 300); som.tensao(falta < 300); const m = Math.round(usado / lim * 200); if (muda('torre', [m, V.sala.i, V.equipes.map(e => [e.cor, e.sala, e.situacao])])) R.torre.innerHTML = torre({ salas: V.salas, equipes: V.equipes, agua: usado / lim, sala: V.sala.i }); }
}
setInterval(bate, 500);

function fim() {
  if (!muda('fim', { ...V, agora: 0 })) return;
  const meu = V.equipes.find(e => e.id === V.equipe), todas = V.fase === 'fim', lugar = V.equipes.indexOf(meu) + 1, so = V.equipes.length === 1;
  const t = meu.situacao === 'escapou' ? (so ? 'Vocês escaparam!' : lugar === 1 ? 'Vocês saíram primeiro!' : `Vocês escaparam em ${lugar}º lugar`) : 'A maré alcançou vocês';
  const cv = document.querySelector('.fim .conversa') || novaConversa();
  const rk = h('section', { class: 'pilha rank' }); pintaRanking(rk);
  app.replaceChildren(h('main', { class: 'fim' }, h('div', { class: 'pilha result' }, h('h1', {}, t), h('p', { style: 'font-size:21px' }, meu.situacao === 'escapou' ? `A lanterna acendeu depois de ${tempo(meu.tempo)}, com ${meu.dicas} ${meu.dicas === 1 ? 'dica' : 'dicas'}.` : `Chegaram até a sala ${meu.sala + 1}, ${V.salas[meu.sala]}.`), !todas && h('p', { class: 'fraco' }, 'As outras equipes ainda estão jogando. A classificação muda ao vivo.'),
    h('ol', { class: 'podio' }, V.equipes.map((e, i) => h('li', { style: `--c:var(--e${e.cor})` }, h('span', { class: 'lugar' }, i + 1), h('div', {}, h('h2', {}, e.nome), h('p', { class: 'fraco' }, e.jogadores.map(j => j.nome).join(', '))), h('div', { class: 'tempo' }, e.situacao === 'escapou' ? tempo(e.tempo) : e.situacao === 'jogando' ? 'jogando' : 'não saiu', h('p', { class: 'fraco', style: 'font:400 17px Alegreya Sans' }, e.situacao === 'escapou' ? `${e.dicas} ${e.dicas === 1 ? 'dica' : 'dicas'}` : `sala ${e.sala + 1} de 6`))))),
    h('div', { class: 'linha' }, todas && V.eu.dono && h('button', { class: 'forte', onclick: () => age({ tipo: 'denovo' }) }, 'Jogar de novo com estas equipes'), todas && !V.eu.dono && h('p', {}, 'Quem abriu a partida pode começar outra.'), h('button', { onclick: sai }, 'Sair da partida')), versao()), rk, cv));
  pintaFalas(true);
}

pede('/api/kia').then(j => { temKia = j.pronta; podeProcurar = j.procura; if (tela === 'espera') { chaves = {}; desenha(); } }).catch(() => {});
const url = new URLSearchParams(location.search).get('partida'), salvo = guarda.le().eu;
if (salvo && (!url || url.toUpperCase().startsWith(salvo.p))) { eu = salvo; liga(); } else entrada(url || '');
