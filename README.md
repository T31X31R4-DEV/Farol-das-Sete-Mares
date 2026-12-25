# Farol das Sete Marés

Jogo de fuga (escape room) em equipes, pela web. São seis salas dentro de um farol, cada uma mais difícil que a de baixo, enquanto a maré sobe. Várias equipes disputam a mesma partida, e cada pessoa joga no próprio aparelho.

## Subir

```sh
unzip farol-2.0.1.zip && cd farol
docker network create rede_local      # só se ainda não existir nesta máquina
docker compose up -d --build
```

Abra `http://IP:8200`. Para trocar a porta: `PORTA_FAROL=8300 docker compose up -d`. No Cloudflare Tunnel, a rota é `http://farol:8200`. Partidas em andamento e recordes ficam em `./dados` e sobrevivem a reinícios.

Para atualizar sem perder o que você preencheu no `docker-compose.yml`, rode na pasta de cima: `unzip -o farol-2.0.1.zip -x farol/docker-compose.yml`, depois `cd farol`, `sed -i 's/image: farol:.*/image: farol:2.0.1/' docker-compose.yml` e `docker compose up -d --build`.

Para conferir a versão que está no ar: `http://IP:8200/api/saude`.

Sem contêiner também roda: `node servidor.js` (Node 20 ou mais novo, nada para instalar).

## Jogar

1. Uma pessoa abre a partida, escolhe a dificuldade e o tempo (45, 60 ou 90 minutos) e manda o link.
2. Cada um entra numa equipe ou cria outra: até 6 equipes, com até 8 pessoas cada.
3. Quem abriu dá a largada. Todas as equipes recebem os mesmos enigmas, sorteados a cada partida.
4. Vence a equipe que acender a lanterna em menos tempo. Cada dica soma tempo ao relógio da equipe.

- **Bilhetes repartidos:** cada jogador recebe parte das pistas e só ele as vê. Se alguém cair, os bilhetes passam para os outros em 20 segundos.
- **Conversa:** a aba "Equipe" é privada; a aba "Todos" reúne todas as equipes.
- **Com o jogo andando**, só entra quem tem o convite da equipe (botão no topo da tela). Assim ninguém espia a adversária.
- Três erros na mesma tranca travam a tentativa por alguns segundos, conforme o nível.

| Sala | O que exige |
|---|---|
| 1. Porão dos botes | procurar e juntar duas pistas |
| 2. Cozinha | contas com bilhetes repartidos, palavra escondida |
| 3. Casa de máquinas | três sistemas, lógica de posições, pressão exata |
| 4. Quarto do faroleiro | horários da maré, carta cifrada |
| 5. Sala de rádio | dedução da frequência, código Morse, navegação |
| 6. Lanterna | três enigmas grandes em paralelo |

## Dificuldade

| | Fácil | Normal | Difícil |
|---|---|---|---|
| 1. Porão | 3 cores | 3 cores | 4 cores |
| 2. Cozinha | palavra de 4 letras | palavra de 4 letras | 5 letras e contas indiretas |
| 3. Máquinas | 2 válvulas, pistas diretas | 3 ou 4 válvulas | 4 válvulas, nenhuma pista direta |
| 4. Quarto | 4 livros, cifra curta | 5 livros | 6 livros, carta sem separar as palavras |
| 5. Rádio | Morse de 4 letras, rota de 4 trechos | 5 letras, 6 trechos | 7 letras, 8 trechos |
| 6. Lanterna | até 3 toques, 4 espelhos no caminho | 4 ou mais toques, 7 espelhos | 6 ou mais toques, 8 espelhos e 10 iscas |
| Cada dica custa | 1 min | 2 min | 4 min |
| Trava após 3 erros | 5 s | 15 s | 30 s |

## 3D

A tela inicial mostra o farol por fora, com o mar e o facho girando. No jogo, cada sala é um cômodo redondo em 3D:

- arraste (ou use as setas ◀ ▶ e as teclas de seta) para olhar em volta; a roda do mouse aproxima;
- toque num objeto para chegar perto e abrir o painel dele. Os botões embaixo da sala fazem o mesmo;
- a sala acompanha a equipe: a lona sai do bote, o vapor sobe, os cabos aparecem ligados, o relógio anda, o facho acende. Com o tempo acabando, a água sobe no chão;
- o número ao lado de um objeto diz quantos colegas estão mexendo nele.

"Ver em 2D" volta aos desenhos, só para quem tocou. Se o navegador estiver sem acesso à placa de vídeo, o jogo abre em 2D e o botão "Por que não está em 3D?" mostra o motivo e o que fazer; em máquina lenta, a definição do 3D baixa aos poucos.

## Som de fundo

Gerado no navegador, sem arquivo de áudio: mar, acordes e uma melodia de caixinha de música, desde a tela inicial. Cada lugar tem o ruído dele: goteira no porão, fogo na cozinha, motor na casa de máquinas, tique-taque no quarto, chiado no rádio, vento e buzina de neblina na lanterna. Alguns só mudam depois que a equipe conserta a coisa.

Quando a equipe acerta, a música clareia; quando erra uma tranca, escurece e desafina. Nos últimos 5 minutos entra uma batida de coração, e durante o Morse o fundo abaixa. Cada pessoa liga, desliga e ajusta o volume só para si. Os navegadores só liberam som depois do primeiro toque na página.

**Ranking:** a tela inicial e a do fim mostram os últimos 10 times que terminaram, do melhor para o pior: quem escapou, pela dificuldade e pelo tempo; depois, quem passou de mais salas. Embaixo fica o recorde de cada nível. Quem sai no meio da partida não entra. A versão do jogo aparece no rodapé dessas telas e no topo durante a partida.

## K-ia no jogo

1. Numa K-ia master: Painel → Aplicações → nova aplicação, com **pode perguntar** ligado e **só rede neural** desligado.
2. No `docker-compose.yml`, preencha `KIA_TOKEN`, confira `KIA_REDES` e rode `docker compose up -d`.

**No seu time.** Na tela de espera, "Achar uma K-ia para o time" procura as K-ias da rede e lista as que responderam. Cada time pode ter uma. Ela:

- recebe a parte dela dos bilhetes e conta tudo na conversa da equipe;
- só sabe das outras pistas o que vocês escreverem na conversa;
- responde quando alguém a chama pelo nome ou escreve "K-ia" (com uma pessoa só no time, responde a tudo);
- joga junto no ritmo dela, sem mexer no objeto que outra pessoa está usando, e nunca pede dica por conta própria.

O botão embaixo da conversa alterna entre **Jogar junto** e **Só quando chamar**.

**Como adversária.** Sem outra equipe na partida, quem abriu pode chamar a K-ia para competir. Ela vê a mesma informação que as pessoas, erra e paga dica. Uma K-ia não joga nos dois lados da mesma partida.

Só masters conversam; as slaves aparecem na lista, mas não podem ser chamadas. A busca usa a rota aberta `/api/rede/ola`, sem token; o token só vai para a K-ia escolhida, então deixe em `KIA_REDES` apenas redes suas. Cada jogada ou resposta gasta um pedido às IAs dela.

## Testes

```sh
node testes/teste.js            # regras, enigmas e várias equipes
node testes/teste_kia.js        # K-ia adversária, no time e busca na rede
python3 testes/navegador.py     # três pessoas no navegador, em 3D (precisa do Playwright e do Chrome)
SEM3D=1 python3 testes/navegador.py   # o mesmo, sem placa de vídeo
```

Fontes Rokkitt e Alegreya Sans, licença SIL OFL (`publico/fontes/LICENCAS.txt`).

3D com [three.js](https://threejs.org) r188, licença MIT (`publico/tres-LICENCA.txt`), já dentro do pacote: nada é baixado de fora.
