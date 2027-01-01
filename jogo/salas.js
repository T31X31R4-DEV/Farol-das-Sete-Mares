'use strict';
// As seis salas. O servidor guarda os segredos; "ve" devolve só o que a equipe já pode enxergar.
// sala = { nome, intro, saida, cria(nivel), ve(s, tem), notas(s), passos(s), acao(s, alvo, acao, dado, m) }
//   notas  = bilhetes divididos entre os jogadores (cada um recebe uma parte)
//   passos = o que falta, em ordem, cada um com 3 dicas (a última entrega a resposta)
//   acao   devolve { msg, feito?, saiu?, erro?, senha? }   senha = tentativa errada numa fechadura (conta para a trava)
// nivel: 0 fácil, 1 normal, 2 difícil. Muda os sorteios de cada sala; o resto do código lê os tamanhos do próprio estado.
const S = require('./sorteio');
const QTD = ['zero', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete'], qtd = n => QTD[n];
const inteiro = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const recusa = msg => ({ erro: true, msg });
const errou = msg => ({ erro: true, senha: true, msg });

const CORES = { vermelho: 'vermelha', amarelo: 'amarela', branco: 'branca', verde: 'verde', azul: 'azul' };

const porao = {
  nome: 'Porão dos botes', saida: 'A porta range e a equipe sobe um lance de escada, com a água já nos tornozelos.',
  intro: 'Vocês acordam no porão do farol. A porta está trancada e a água entra pelas frestas.',
  cria(nivel = 1) {
    const cores = S.embaralha(Object.keys(CORES)), nums = S.embaralha([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const boias = cores.map((c, i) => ({ cor: c, n: nums[i] }));
    const escondida = cores[0], ordem = S.embaralha([escondida, ...cores.slice(1, nivel > 1 ? 4 : 3)]);
    return { boias, escondida, ordem, lona: false, caixote: false };
  },
  senha: s => s.ordem.map(c => s.boias.find(b => b.cor === c).n).join(''),
  ve(s, tem) {
    return {
      bote: { tipo: 'bote', texto: s.lona ? `Sem a lona, dá para ver ${qtd(s.ordem.length)} faixas pintadas no casco. A proa é a ponta fina.` : 'Um bote de remos coberto por uma lona pesada.', faixas: s.lona ? s.ordem : null, acoes: s.lona ? [] : [['lona', 'Puxar a lona']] },
      boias: { tipo: 'boias', texto: 'Boias penduradas em ganchos. Alguém pintou um número em cada uma. Um gancho está vazio.', boias: s.boias.filter(b => b.cor !== s.escondida) },
      caixote: s.caixote ? { tipo: 'boias', texto: 'Dentro do caixote havia só isto.', boias: s.boias.filter(b => b.cor === s.escondida) }
        : { tipo: 'texto', texto: tem('pe') ? 'As tábuas estão pregadas, mas o pé de cabra encaixa na fresta.' : 'Um caixote com as tábuas pregadas. Com as mãos não abre.', acoes: [['abrir', tem('pe') ? 'Forçar com o pé de cabra' : 'Tentar abrir']] },
      aviso: { tipo: 'papel', texto: 'Aos novos ajudantes:\n\nquem esquecer o segredo da porta, leia o casco da proa para a popa. As boias dizem o resto.' },
      porta: { tipo: 'senha', texto: `Um cadeado com ${qtd(s.ordem.length)} algarismos.`, n: s.ordem.length, alfabeto: 'num' },
    };
  },
  notas: () => [],
  passos: s => [
    { id: 'lona', nome: 'Descobrir a ordem', feito: s.lona, dicas: ['O bote esconde mais do que parece.', 'Puxem a lona do bote.', 'Puxem a lona: aparecem as faixas do casco e um pé de cabra.'] },
    { id: 'caixote', nome: 'Achar a boia que falta', feito: s.caixote, dicas: ['Há um gancho vazio na parede das boias.', 'A boia que falta está no caixote.', 'Usem o pé de cabra que estava no bote para abrir o caixote.'] },
    { id: 'porta', nome: 'Abrir o cadeado', feito: false, dicas: ['O aviso na parede explica como montar o segredo.', 'Cada cor do casco corresponde ao número da boia da mesma cor. Comecem pela proa.', `O segredo é ${porao.senha(s)}.`] },
  ],
  acao(s, alvo, acao, dado, m) {
    if (alvo === 'bote' && acao === 'lona' && !s.lona) { s.lona = true; m.ganha('pe', 'Pé de cabra', 'Enferrujado, mas firme.'); return { feito: 'puxou a lona do bote', msg: 'Embaixo da lona havia um pé de cabra. E faixas pintadas no casco.' }; }
    if (alvo === 'caixote' && acao === 'abrir' && !s.caixote) {
      if (!m.tem('pe')) return recusa('As tábuas nem se mexem. Falta uma ferramenta.');
      s.caixote = true; return { feito: 'abriu o caixote', msg: 'As tábuas cedem. Há uma boia lá dentro.' };
    }
    if (alvo === 'porta' && acao === 'senha') return dado === porao.senha(s) ? { saiu: true, feito: 'abriu o cadeado do porão' } : errou('O cadeado não abre.');
  },
};

const PALAVRAS5 = ['NAVIO', 'PORTO', 'NORTE', 'BARCO', 'COSTA', 'AREIA', 'PEIXE', 'SINAL', 'VENTO', 'PRAIA', 'CORAL', 'BRISA'];
const PALAVRAS4 = ['VELA', 'CAIS', 'REMO', 'ILHA', 'ONDA', 'LEME', 'DOCA', 'POPA', 'PROA', 'BOTE', 'NAVE', 'REDE'];
const cozinha = {
  nome: 'Cozinha', saida: 'A tranca de letras gira e a despensa se abre para a escada da casa de máquinas.',
  intro: 'O fogão ainda tem gás. A saída fica atrás da despensa, com uma tranca de letras.',
  cria(nivel = 1) {
    const a = S.entre(1, 3), panela = 2 * a, fogo = { panela, chaleira: S.entre(1, 6), frigideira: a, leiteira: panela - 1 };
    const palavra = S.um(nivel > 1 ? PALAVRAS5 : PALAVRAS4);
    return { indireto: nivel > 1, fogo, palavra, gotas: S.embaralha([...palavra].map((l, i) => ({ l, p: i + 1 }))), vapor: false };
  },
  ve(s) {
    return {
      receita: { tipo: 'papel', texto: 'Caldo do faroleiro\n\nQuatro bocas, quatro botões, de 0 a 6. Só com o fogo exato a água ferve e a cozinha se enche de vapor.\n\nO ponto de cada boca eu contei aos ajudantes, um pedaço para cada.' },
      fogao: { tipo: 'fogao', texto: s.vapor ? 'O caldo ferve e o vapor toma a cozinha.' : 'Ajustem os quatro botões e acendam.', bocas: ['panela', 'chaleira', 'frigideira', 'leiteira'], valores: s.vapor ? s.fogo : null },
      janela: s.vapor ? { tipo: 'janela', texto: 'O vapor revelou letras escritas com o dedo no vidro, cada uma com alguns peixinhos ao lado.', gotas: s.gotas } : { tipo: 'texto', texto: 'O vidro está frio e limpo. Com a luz de lado, parece que alguém passou o dedo nele.' },
      potes: { tipo: 'texto', texto: 'Sal grosso, farinha, louro e café. Tudo etiquetado com capricho, nada escondido.' },
      porta: { tipo: 'senha', texto: `A tranca da despensa pede ${qtd(s.palavra.length)} letras.`, n: s.palavra.length, alfabeto: 'letras' },
    };
  },
  // difícil: em vez do fogo da frigideira, só a soma de panela e leiteira (dá a mesma e única solução)
  notas: s => [s.indireto ? `Panela e leiteira, juntas, somam ${s.fogo.panela + s.fogo.leiteira}.` : 'A frigideira vai no fogo ' + s.fogo.frigideira + '.', 'A panela pede o dobro do fogo da frigideira.', 'A leiteira fica um ponto abaixo da panela.', 'Somando os quatro botões do fogão dá ' + Object.values(s.fogo).reduce((a, b) => a + b) + '.'],
  passos: s => [
    { id: 'fogao', nome: 'Ferver o caldo', feito: s.vapor, dicas: ['O ponto de cada boca está nos bilhetes de vocês. Juntem todos.', s.indireto ? 'Panela e leiteira diferem em um ponto: com a soma das duas, saem os dois valores. Depois a frigideira e, pela soma total, a chaleira.' : 'Comecem pela frigideira. Dela sai a panela, da panela sai a leiteira, e a soma dá a chaleira.', `Panela ${s.fogo.panela}, chaleira ${s.fogo.chaleira}, frigideira ${s.fogo.frigideira}, leiteira ${s.fogo.leiteira}.`] },
    { id: 'porta', nome: 'Abrir a despensa', feito: false, dicas: ['O vapor mudou alguma coisa na cozinha.', 'Na janela, a quantidade de peixes diz a posição de cada letra.', `A palavra é ${s.palavra}.`] },
  ],
  acao(s, alvo, acao, dado) {
    if (alvo === 'fogao' && acao === 'acender' && !s.vapor) {
      const k = Object.keys(s.fogo);
      if (!dado || !k.every(x => inteiro(dado[x], 0, 6))) return recusa('Ajustem os quatro botões.');
      if (!k.every(x => dado[x] === s.fogo[x])) return errou('A água não ferve. Algum botão está fora do ponto.');
      s.vapor = true; return { feito: 'acertou o fogo do caldo', msg: 'O caldo ferve! O vapor embaça a janela.' };
    }
    if (alvo === 'porta' && acao === 'senha') return dado === s.palavra ? { saiu: true, feito: 'abriu a tranca da despensa' } : errou('A tranca não gira.');
  },
};

const CABOS = { vermelho: 'o vermelho', amarelo: 'o amarelo', branco: 'o branco', verde: 'o verde', azul: 'o azul' };
const maquinas = {
  nome: 'Casa de máquinas', saida: 'O motor acorda, a escotilha desliza e vocês alcançam os aposentos do faroleiro.',
  intro: 'A escotilha do teto só abre com o motor ligado: energia no quadro e pressão no ponto.',
  cria(nivel = 1) {
    const ordem = S.embaralha(Object.keys(CABOS)), p = S.pistasDeOrdem(ordem, CABOS, { diretas: [2, 1, 0][nivel], lugar: 'posição', coisa: 'cabo' });
    return { ordem, pistas: p.textos, cabos: [null, null, null, null, null], ligado: false, fusivel: false, bota: false, armario: false, ...S.valvulas(...[[2, 2], [3, 4], [4, 4]][nivel]), abertas: [false, false, false, false, false, false] };
  },
  pressao: s => s.abertas.reduce((t, a, i) => t + (a ? s.v[i] : 0), 0),
  ve(s, tem) {
    const p = maquinas.pressao(s);
    return {
      botas: { tipo: 'texto', texto: s.bota ? 'Só botas velhas e areia.' : 'Um par de botas de borracha. Uma delas pesa mais que a outra.', acoes: s.bota ? [] : [['virar', 'Virar a bota mais pesada']] },
      armario: { tipo: 'texto', texto: s.armario ? 'Prateleiras vazias. O fusível já está com vocês.' : 'Um armário de aço com uma fechadura pequena.', acoes: s.armario ? [] : [['abrir', tem('chave') ? 'Abrir com a chave' : 'Tentar abrir']] },
      quadro: { tipo: 'cabos', texto: s.ligado ? 'Quadro energizado.' : s.fusivel ? 'O fusível está no lugar. Liguem os cinco cabos aos terminais, na ordem certa, da esquerda para a direita.' : 'O quadro de força. Falta um fusível e os cinco cabos estão soltos.', fusivel: s.fusivel, cabos: s.cabos, ligado: s.ligado, cores: Object.keys(CABOS), acoes: s.fusivel ? [] : [['fusivel', tem('fusivel') ? 'Encaixar o fusível' : 'Examinar o encaixe']] },
      valvulas: { tipo: 'valvulas', texto: p === s.alvo ? 'O ponteiro parou bem na marca vermelha.' : 'Seis válvulas. O ponteiro precisa parar exatamente na marca vermelha.', abertas: s.abertas, pressao: p, alvo: s.alvo },
      escotilha: { tipo: 'texto', texto: `A alavanca da escotilha. Quadro: ${s.ligado ? 'com energia' : 'sem energia'}. Pressão: ${p === s.alvo ? 'no ponto' : 'fora do ponto'}.`, acoes: [['puxar', 'Puxar a alavanca']] },
    };
  },
  notas: s => s.pistas.map(t => 'Cabos do quadro: ' + t[0].toLowerCase() + t.slice(1)),
  passos: s => [
    { id: 'fusivel', nome: 'Repor o fusível', feito: s.fusivel, dicas: ['Um armário trancado costuma ter uma chave por perto.', 'Virem a bota mais pesada.', 'A chave da bota abre o armário; dentro está o fusível, que vai no quadro.'] },
    { id: 'cabos', nome: 'Ligar os cabos', feito: s.ligado, dicas: ['Os bilhetes de vocês falam da ordem dos cabos. Só uma arrumação serve para todos eles.', `O cabo da primeira posição é ${CABOS[s.ordem[0]]}.`, `Da esquerda para a direita: ${s.ordem.join(', ')}.`] },
    { id: 'valvulas', nome: 'Acertar a pressão', feito: maquinas.pressao(s) === s.alvo, dicas: ['Abram uma válvula por vez e anotem quanto cada uma soma.', `São ${s.certas.length} válvulas abertas ao mesmo tempo.`, `Abram só as válvulas ${s.certas.map(i => i + 1).join(', ')}.`] },
    { id: 'escotilha', nome: 'Abrir a escotilha', feito: false, dicas: ['Está tudo pronto. Falta um gesto.', 'Usem a escotilha.', 'Puxem a alavanca da escotilha.'] },
  ],
  acao(s, alvo, acao, dado, m) {
    if (alvo === 'botas' && acao === 'virar' && !s.bota) { s.bota = true; m.ganha('chave', 'Chave pequena', 'Estava no fundo de uma bota.'); return { feito: 'achou uma chave na bota', msg: 'Areia, uma concha e uma chave pequena.' }; }
    if (alvo === 'armario' && acao === 'abrir' && !s.armario) {
      if (!m.tem('chave')) return recusa('Trancado.');
      s.armario = true; m.perde('chave'); m.ganha('fusivel', 'Fusível', 'De porcelana, inteiro.'); return { feito: 'abriu o armário', msg: 'Um fusível novo, embrulhado em jornal.' };
    }
    if (alvo === 'quadro') {
      if (acao === 'fusivel' && !s.fusivel) { if (!m.tem('fusivel')) return recusa('O encaixe do fusível está vazio.'); s.fusivel = true; m.perde('fusivel'); return { feito: 'encaixou o fusível', msg: 'Encaixou. Agora os cabos.' }; }
      if (s.ligado) return recusa('O quadro já está ligado.');
      if (acao === 'cabo' && dado && CABOS[dado.cor] && inteiro(dado.t, 0, 4)) {
        const de = s.cabos.indexOf(dado.cor), tira = s.cabos[dado.t];
        if (de >= 0) s.cabos[de] = tira;
        s.cabos[dado.t] = dado.cor; return { msg: '' };
      }
      if (acao === 'soltar' && inteiro(dado, 0, 4)) { s.cabos[dado] = null; return { msg: '' }; }
      if (acao === 'testar') {
        if (!s.fusivel) return recusa('Sem o fusível não passa corrente.');
        if (s.cabos.includes(null)) return recusa('Ainda há cabo solto.');
        if (s.cabos.join() !== s.ordem.join()) return errou('Estalo e fumaça: o quadro desarmou. A ordem não é essa.');
        s.ligado = true; return { feito: 'energizou o quadro', msg: 'As lâmpadas do quadro acendem uma a uma.' };
      }
    }
    if (alvo === 'valvulas' && acao === 'girar' && inteiro(dado, 0, 5)) {
      s.abertas[dado] = !s.abertas[dado];
      return maquinas.pressao(s) === s.alvo ? { feito: 'acertou a pressão', msg: 'O ponteiro parou na marca vermelha.' } : { msg: '' };
    }
    if (alvo === 'escotilha' && acao === 'puxar') {
      if (!s.ligado) return recusa('A alavanca não responde: o quadro está sem energia.');
      if (maquinas.pressao(s) !== s.alvo) return recusa('O motor engasga: a pressão está fora do ponto.');
      return { saiu: true, feito: 'puxou a alavanca da escotilha' };
    }
  },
};

const LIVROS = ['azul', 'preto', 'ouro', 'verde', 'roxo', 'cinza', 'branco'];
const hora = m => `${m / 60 | 0}h${String(m % 60).padStart(2, '0')}`;
const cifra = (t, k) => t.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k) % 26 + 65));
const quarto = {
  nome: 'Quarto do faroleiro', saida: 'A estante gira sobre o próprio eixo. Atrás dela, a escada para a sala de rádio.',
  intro: 'O quarto não tem outra porta. Mas o ar corre por trás da estante.',
  cria(nivel = 1) {
    const mare = S.entre(12, 48) * 5, noite = S.entre(...[[2, 4], [4, 8], [7, 10]][nivel]), k = S.entre(...[[1, 3], [3, 9], [5, 9]][nivel]), livros = S.embaralha(LIVROS), seq = S.embaralha(LIVROS).slice(0, [4, 5, 6][nivel]);
    // difícil: a carta vem sem a palavra PUXE e em blocos de quatro letras, sem mostrar onde cada cor termina
    const claro = seq.join(' ').toUpperCase(), texto = nivel > 1 ? claro.replaceAll(' ', '').match(/.{1,4}/g).join(' ') : 'PUXE ' + claro;
    return { mare, noite, hora: mare + 50 * (noite - 1), k, livros, seq, puxados: [], disco: false, blocos: nivel > 1, texto: cifra(texto, k) };
  },
  ve(s) {
    return {
      diario: { tipo: 'papel', texto: 'O relógio deste quarto parou na noite em que meu irmão foi embora, na hora exata da maré cheia. Quem puser os ponteiros de volta naquela hora merece o que guardei atrás dele.\n\nA maré não chega duas noites seguidas na mesma hora. Os ajudantes sabem as contas.' },
      relogio: { tipo: 'relogio', texto: s.disco ? 'O relógio voltou a andar. O fundo falso está aberto e vazio.' : 'Um relógio de parede parado. Os ponteiros giram com a mão.', certo: s.disco ? s.hora : null },
      retrato: { tipo: 'navio', texto: 'O irmão do faroleiro e o navio em que partiu. No verso: “conte as bandeiras”.', bandeiras: s.k },
      carta: { tipo: 'cifra', texto: 'Uma carta sem sentido: “Cada letra andou para a frente. Andou quantas bandeiras há no meu navio.”' + (s.blocos ? ' As letras estão em blocos de quatro, sem separar as palavras.' : ''), cifrado: s.texto, disco: s.disco },
      estante: { tipo: 'livros', texto: 'Sete livros sem título. Alguns têm a lombada gasta, como se fossem puxados sempre.', livros: s.livros, puxados: s.puxados, quantos: s.seq.length },
    };
  },
  notas: s => [`Na primeira noite, a maré encheu às ${hora(s.mare)}.`, 'A cada noite, a maré cheia chega 50 minutos mais tarde que na anterior.', `O irmão do faroleiro partiu na ${s.noite}ª noite.`],
  passos: s => [
    { id: 'relogio', nome: 'Acertar o relógio', feito: s.disco, dicas: ['O diário diz que hora procurar; os bilhetes trazem os números.', `Da 1ª à ${s.noite}ª noite passam ${s.noite - 1} noites, com 50 minutos a mais em cada uma.`, `Ponham o relógio em ${hora(s.hora)}.`] },
    { id: 'livros', nome: 'Decifrar a carta e puxar os livros', feito: false, dicas: ['O retrato diz quantas letras a carta andou. O disco ajuda a voltar.', `São ${s.k} bandeiras: cada letra da carta volta ${s.k} casas no alfabeto. ${s.blocos ? `A primeira cor é ${s.seq[0]}.` : 'A primeira palavra é PUXE.'}`, `Puxem os livros nesta ordem: ${s.seq.join(', ')}.`] },
  ],
  acao(s, alvo, acao, dado, m) {
    if (alvo === 'relogio' && acao === 'acertar' && !s.disco) {
      if (!inteiro(dado, 0, 719)) return recusa('Ajustem os ponteiros.');
      if (dado !== s.hora) return errou('Nada acontece. Não foi nessa hora.');
      s.disco = true; m.ganha('disco', 'Disco de cifra', 'Dois anéis de letras. Está junto da carta.'); return { feito: 'acertou o relógio', msg: 'Um clique: o fundo falso se abre. Dentro há um disco com dois anéis de letras.' };
    }
    if (alvo === 'estante' && acao === 'puxar' && LIVROS.includes(dado)) {
      if (s.puxados.includes(dado)) return recusa('Esse já está puxado.');
      s.puxados.push(dado);
      if (s.puxados.length < s.seq.length) return { msg: '' };
      if (s.puxados.join() === s.seq.join()) return { saiu: true, feito: 'abriu a estante' };
      s.puxados = []; return errou('Os livros voltam todos para o lugar.');
    }
    if (alvo === 'estante' && acao === 'soltar') { s.puxados = []; return { msg: '' }; }
  },
};

const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };
const PALAVRAS7 = ['VELEIRO', 'GAIVOTA', 'NEBLINA', 'RESGATE', 'AMARRAS', 'ENSEADA', 'REMADOR', 'MARUJOS', 'ESCUNAS', 'NAVEGAR', 'ANCORAR', 'ATRACAR'];
const BANDEIRAS = ['cruz', 'xadrez', 'listra', 'losango'], RUMO = { N: 'norte', S: 'sul', L: 'leste', O: 'oeste' };
const radio = {
  nome: 'Sala de rádio', saida: 'O barco de resgate confirma a posição e destrava a última porta à distância. Só falta a lanterna.',
  intro: 'Há um barco por perto. Achem a frequência, entendam o recado e digam onde ele deve esperar.',
  cria(nivel = 1) {
    const f = S.frequencia(), r = S.rota([4, 6, 8][nivel]), b = S.embaralha(BANDEIRAS), leg = { N: b[0], S: b[1], L: b[2], O: b[3] };
    return { freq: f.n, pistas: f.pistas, palavra: S.um([PALAVRAS4, PALAVRAS5, PALAVRAS7][nivel]), leg, rota: r, sintonia: 100, sintonizado: false, recado: false };
  },
  ve(s) {
    return {
      livro: { tipo: 'papel', texto: 'Livro de bordo\n\nO barco escuta sempre na mesma frequência, de três algarismos. Não a escrevo aqui: cada operador guarda um pedaço.\n\nQuando sintonizar, ele repete uma palavra em código Morse. Devolva a palavra pelo teletipo.' },
      radio: { tipo: 'radio', texto: s.sintonizado ? 'O barco repete a mesma palavra, sem parar.' : 'Só chiado.', sintonia: s.sintonia, morse: s.sintonizado ? [...s.palavra].map(l => MORSE[l]) : null },
      teletipo: { tipo: 'senha', texto: s.recado ? 'Mensagem confirmada. O barco mandou um rumo: vejam a carta náutica.' : `O teletipo espera uma palavra de ${qtd(s.palavra.length)} letras.`, n: s.palavra.length, botao: 'Transmitir', alfabeto: 'letras', feito: s.recado },
      carta: { tipo: 'mapa', texto: s.recado ? 'Partindo do farol, sigam as bandeiras: cada uma é um rumo, e o número diz quantas casas andar. Marquem onde o barco deve esperar.' : 'Uma carta náutica quadriculada, com o farol marcado. Sem o rumo do barco, não diz muito.', ini: s.rota.ini, rota: s.recado ? s.rota.passos.map(([d, k]) => [s.leg[d], k]) : null },
    };
  },
  notas(s) {
    const L = Object.keys(MORSE), tab = [];
    for (let i = 0; i < 26; i += 5) tab.push({ morse: L.slice(i, i + 5).map(l => [l, MORSE[l]]) });
    tab[tab.length - 2].morse.push(...tab.pop().morse);
    const fr = s.recado || s.sintonizado ? [] : s.pistas.map(t => 'Frequência: ' + t[0].toLowerCase() + t.slice(1));
    const bd = Object.entries(s.leg).map(([d, b]) => ({ bandeira: b, texto: `manda para o ${RUMO[d]}` }));
    return [...fr, ...(s.recado ? [] : tab), ...bd];
  },
  passos: s => [
    { id: 'radio', nome: 'Achar a frequência', feito: s.sintonizado, dicas: ['Juntem todas as pistas de frequência antes de girar o botão.', `O primeiro algarismo é ${String(s.freq)[0]}.`, `A frequência é ${s.freq}.`] },
    { id: 'teletipo', nome: 'Entender o recado', feito: s.recado, dicas: ['Um anota os sinais, os outros procuram nas tabelas. O botão “mais devagar” ajuda.', `A palavra começa com ${s.palavra[0]} e termina com ${s.palavra.at(-1)}.`, `A palavra é ${s.palavra}.`] },
    { id: 'carta', nome: 'Marcar o ponto de encontro', feito: false, dicas: ['Cada um de vocês conhece o rumo de algumas bandeiras.', `Rumos, na ordem: ${s.rota.passos.map(p => RUMO[p[0]]).join(', ')}.`, `Marquem a casa ${'ABCDEFGH'[s.rota.fim[0]]}${s.rota.fim[1] + 1}.`] },
  ],
  acao(s, alvo, acao, dado) {
    if (alvo === 'radio' && acao === 'sintonizar' && !s.sintonizado) {
      if (!inteiro(dado, 100, 999)) return recusa('A frequência tem três algarismos.');
      s.sintonia = dado;
      if (dado !== s.freq) return errou(`Só chiado em ${dado}.`);
      s.sintonizado = true; return { feito: 'sintonizou o barco', msg: 'O chiado some. Começam os bipes.' };
    }
    if (alvo === 'teletipo' && acao === 'senha' && !s.recado) {
      if (!s.sintonizado) return recusa('Ninguém responde. O rádio ainda está fora da frequência.');
      if (dado !== s.palavra) return errou('O barco responde: “repita”.');
      s.recado = true; return { feito: 'respondeu ao barco', msg: 'Recado confirmado. O barco mandou um rumo em bandeiras.' };
    }
    if (alvo === 'carta' && acao === 'marcar' && s.recado) {
      if (!Array.isArray(dado) || !inteiro(dado[0], 0, 7) || !inteiro(dado[1], 0, 7)) return recusa('Escolham uma casa do mapa.');
      return dado.join() === s.rota.fim.join() ? { saiu: true, feito: 'marcou o ponto de encontro' } : errou('O barco responde: “aí há pedras”.');
    }
  },
};

const MEDALHAS = { ancora: 'a âncora', peixe: 'o peixe', estrela: 'a estrela', concha: 'a concha', leme: 'o leme' };
const lanterna = {
  nome: 'Lanterna', saida: 'O facho corta a noite. O barco responde com três apitos e encosta na varanda. Vocês saíram.',
  intro: 'O topo do farol. Acendam a lanterna para o barco encostar: persianas abertas, luz no rumo certo e os medalhões no lugar.',
  cria(nivel = 1) {
    const ordem = S.embaralha(Object.keys(MEDALHAS)), p = S.pistasDeOrdem(ordem, MEDALHAS, { diretas: nivel ? 0 : 2, coisa: 'outro' });
    const m = S.persianas(...[[3, 2], [6, 4], [8, 6]][nivel]); let ini; do ini = S.embaralha(ordem); while (ini.join() === ordem.join());
    return { ordem, pistas: p.textos, med: ini, medOk: false, m, m0: m, esp: S.espelhos(...[[4, 3], [7, 6], [8, 10]][nivel]) };
  },
  luz: s => { const c = S.raio(s.esp.n, s.esp.linha, s.esp.atual); return { cam: c, ok: c.at(-1).join() === s.esp.alvo.join() }; },
  ve(s) {
    const l = lanterna.luz(s), ab = s.m === 0xffff;
    return {
      persianas: { tipo: 'persianas', texto: ab ? 'Todas abertas. O mar aparece inteiro.' : 'Dezesseis persianas ligadas por correntes: mexer em uma mexe também nas vizinhas de cima, de baixo e dos lados. Abram todas.', m: s.m, feito: ab },
      espelhos: { tipo: 'espelhos', texto: l.ok ? 'A luz sai pela abertura marcada.' : 'A luz entra pela esquerda. Virem os espelhos até ela sair pela abertura marcada.', n: s.esp.n, linha: s.esp.linha, alvo: s.esp.alvo, esp: s.esp.atual, cam: l.cam, feito: l.ok },
      medalhoes: { tipo: 'medalhoes', texto: s.medOk ? 'Os cinco medalhões travaram no lugar.' : 'Cinco medalhões num trilho. Troquem as posições, da esquerda para a direita, e apertem o trinco.', ordem: s.med, feito: s.medOk },
      alavanca: { tipo: 'texto', texto: `A chave da lanterna. Persianas: ${ab ? 'abertas' : 'fechadas'}. Espelhos: ${l.ok ? 'no rumo' : 'fora do rumo'}. Medalhões: ${s.medOk ? 'travados' : 'soltos'}.`, acoes: [['acender', 'Acender a lanterna']] },
    };
  },
  notas: s => s.pistas.map(t => 'Medalhões: ' + t[0].toLowerCase() + t.slice(1)),
  passos(s) {
    const l = lanterna.luz(s), nome = i => `${'ABCD'[i % 4]}${(i >> 2) + 1}`;
    const viram = Object.keys(s.esp.certo).filter(k => s.esp.certo[k] !== s.esp.atual[k]).map(k => { const [x, y] = k.split(','); return 'ABCDEFG'[x] + (+y + 1); });
    return [
      { id: 'medalhoes', nome: 'Ordenar os medalhões', feito: s.medOk, dicas: ['Só uma ordem respeita todos os bilhetes de vocês.', `O primeiro da esquerda é ${MEDALHAS[s.ordem[0]]}.`, `Da esquerda para a direita: ${s.ordem.map(x => MEDALHAS[x]).join(', ')}.`] },
      { id: 'espelhos', nome: 'Guiar a luz', feito: l.ok, dicas: ['Sigam o facho espelho por espelho. Nem todos os espelhos importam.', `Sigam o caminho a partir da abertura marcada, de trás para a frente. Faltam ${viram.length} espelhos do trajeto original.`, `Virem os espelhos ${viram.join(', ')}.`] },
      { id: 'persianas', nome: 'Abrir as persianas', feito: s.m === 0xffff, get dicas() { const sol = S.resolvePersianas(s.m); return ['A ordem dos toques não importa, e tocar duas vezes na mesma persiana desfaz.', `Dá para abrir tudo com ${sol.length} toques a partir de agora.`, `Toquem nestas, em qualquer ordem: ${sol.map(nome).join(', ')}.`]; } },
      { id: 'alavanca', nome: 'Acender a lanterna', feito: false, dicas: ['Está tudo pronto.', 'Usem a chave da lanterna.', 'Acendam a lanterna.'] },
    ];
  },
  acao(s, alvo, acao, dado) {
    if (alvo === 'persianas' && s.m !== 0xffff) {
      if (acao === 'tocar' && inteiro(dado, 0, 15)) { s.m = S.mexe(s.m, dado); return s.m === 0xffff ? { feito: 'abriu todas as persianas', msg: 'O vento entra. Todas abertas!' } : { msg: '' }; }
      if (acao === 'recomecar') { s.m = s.m0; return { msg: 'As persianas voltaram ao começo.' }; }
    }
    if (alvo === 'espelhos' && acao === 'virar' && !lanterna.luz(s).ok && typeof dado === 'string' && Object.hasOwn(s.esp.atual, dado)) {
      s.esp.atual[dado] = s.esp.atual[dado] === '/' ? '\\' : '/';
      return lanterna.luz(s).ok ? { feito: 'guiou a luz até a abertura', msg: 'O facho sai pela abertura marcada.' } : { msg: '' };
    }
    if (alvo === 'medalhoes' && !s.medOk) {
      if (acao === 'trocar' && Array.isArray(dado) && inteiro(dado[0], 0, 4) && inteiro(dado[1], 0, 4)) { const [a, b] = dado; [s.med[a], s.med[b]] = [s.med[b], s.med[a]]; return { msg: '' }; }
      if (acao === 'travar') { if (s.med.join() !== s.ordem.join()) return errou('O trinco não fecha: a ordem não é essa.'); s.medOk = true; return { feito: 'travou os medalhões', msg: 'O trinco fecha com um estalo.' }; }
    }
    if (alvo === 'alavanca' && acao === 'acender') {
      if (s.m !== 0xffff) return recusa('Com persiana fechada, a luz não sai.');
      if (!lanterna.luz(s).ok) return recusa('O facho está batendo na parede. Vejam os espelhos.');
      if (!s.medOk) return recusa('A chave está presa pelos medalhões.');
      return { saiu: true, feito: 'acendeu a lanterna do farol' };
    }
  },
};
module.exports = [porao, cozinha, maquinas, quarto, radio, lanterna];
