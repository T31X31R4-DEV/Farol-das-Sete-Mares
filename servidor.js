'use strict';
// Farol das Sete Marés: jogo de fuga em equipes, pela web. Só Node.js, sem dependências.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const { Partidas, Falha } = require('./jogo/partidas'), { EquipeKia, leConfig, leRedes } = require('./jogo/kia');
const VERSAO = '2.0.1';
const PORTA = Number(process.env.PORTA || 8200), DADOS = process.env.DADOS || path.join(__dirname, 'dados'), PUB = path.join(__dirname, 'publico');

// No contêiner começa como root só para acertar o dono da pasta de dados; depois larga o privilégio.
fs.mkdirSync(DADOS, { recursive: true });
if (process.getuid?.() === 0 && process.env.USUARIO) {
  const u = Number(process.env.USUARIO); fs.chownSync(DADOS, u, u);
  for (const f of ['partidas.json', 'placar.json', 'times.json', 'recorde.json', 'recordes.json']) try { fs.chownSync(path.join(DADOS, f), u, u); } catch {}
  process.setgroups([]); process.setgid(u); process.setuid(u);
}
const le = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DADOS, f), 'utf8')); } catch { return d; } };
const grava = (f, v) => { const a = path.join(DADOS, f); try { fs.writeFileSync(a + '.novo', JSON.stringify(v)); fs.renameSync(a + '.novo', a); } catch (e) { console.error(`não gravei ${f}: ${e.message}`); } };
// times.json: os últimos 100 times que terminaram, do mais antigo ao mais novo. Na 1ª vez aproveita os recordes da 1.0/1.1.
let times = le('times.json', null) || le('placar.json', []).map(x => ({ ...x, escapou: true, salas: 6 })).sort((a, b) => a.quando - b.quando), sujo = false;
// recordes.json: o melhor tempo de cada nível [fácil, normal, difícil]. Times de antes da 1.3 valem como normal.
const nivelDo = x => x.nivel ?? 1, velho = le('recorde.json', null);
let recordes = le('recordes.json', null) || [0, 1, 2].map(n => [...times.filter(x => x.escapou), ...(velho ? [velho] : [])].filter(x => nivelDo(x) === n).sort((a, b) => a.tempo - b.tempo)[0] || null);
/** Os últimos 10 times, do melhor para o pior: quem escapou, pela dificuldade e pelo tempo; depois, quem passou de mais salas. */
const ranking = () => ({ recordes, times: times.slice(-10).map(x => ({ ...x, nivel: nivelDo(x) })).sort((a, b) => b.escapou - a.escapou || (a.escapou ? b.nivel - a.nivel || a.tempo - b.tempo : b.salas - a.salas || b.nivel - a.nivel || a.tempo - b.tempo) || a.dicas - b.dicas) });

const ligacoes = new Map();                                      // token → Set de respostas SSE
const manda = (tk, ev, d) => { for (const r of ligacoes.get(tk) || []) r.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); };
const jogo = new Partidas({
  aoMudar(p, equipe) { sujo = true; for (const j of Object.values(p.jogadores)) if (ligacoes.has(j.token) && (!equipe || j.equipe === equipe)) manda(j.token, 'estado', jogo.ve(p, j)); },
  aoChat(p, m) { sujo = true; for (const j of Object.values(p.jogadores)) if (!m.equipe || m.equipe === j.equipe) manda(j.token, 'chat', m); },
  aoFim(r) { times.push(r); times = times.slice(-100); grava('times.json', times); if (r.escapou && !(recordes[r.nivel]?.tempo <= r.tempo)) { recordes[r.nivel] = r; grava('recordes.json', recordes); } },
  aoSom(p, equipe, tom) { for (const j of Object.values(p.jogadores)) if (j.equipe === equipe) manda(j.token, 'som', { tom }); },
});
for (const p of le('partidas.json', [])) { for (const j of Object.values(p.jogadores)) j.online = j.kia ? 1 : 0; jogo.todas.set(p.codigo, p); }
const kia = new EquipeKia(jogo, leConfig(process.env.KIA_URLS, process.env.KIA_TOKEN), { ritmo: Number(process.env.KIA_RITMO_S || 20), token: process.env.KIA_TOKEN || '', redes: leRedes(process.env.KIA_REDES), porta: Number(process.env.KIA_PORTA || 9080), maximo: Number(process.env.KIA_PARTIDAS || 3) });
const salva = () => { if (sujo) { sujo = false; grava('partidas.json', [...jogo.todas.values()]); } };
setInterval(salva, 3000).unref();
setInterval(() => { jogo.tique(); kia.vigia(); }, 1000);
setInterval(() => { for (const s of ligacoes.values()) for (const r of s) r.write(': vivo\n\n'); }, 20000).unref();

const baldes = new Map();                                        // limite simples: n pedidos por janela
function cabe(chave, n, s) {
  const agora = Date.now(), b = baldes.get(chave);
  if (!b || agora > b.ate) { baldes.set(chave, { k: 1, ate: agora + s * 1000 }); return true; }
  return ++b.k <= n;
}
setInterval(() => { const a = Date.now(); for (const [k, b] of baldes) if (a > b.ate) baldes.delete(k); }, 60000).unref();
const CONFIA = process.env.CONFIAR_PROXY === '1';
const ip = q => (CONFIA && (q.headers['cf-connecting-ip'] || q.headers['x-real-ip'])) || q.socket.remoteAddress;

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const ARQ = {};
(function varre(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const a = path.join(d, f.name); if (f.isDirectory()) { varre(a); continue; }
    const ext = path.extname(f.name), c = f.name === 'index.html' ? Buffer.from(fs.readFileSync(a, 'utf8').replaceAll('%VERSAO%', VERSAO)) : fs.readFileSync(a);
    ARQ['/' + path.relative(PUB, a).split(path.sep).join('/')] = { c, gz: ext === '.woff2' ? null : zlib.gzipSync(c), t: TIPOS[ext] || 'application/octet-stream', e: `"${require('node:crypto').createHash('sha1').update(c).digest('hex').slice(0, 16)}"` };
  }
})(PUB);
const SEG = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'" };
const json = (r, st, v) => { r.writeHead(st, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEG }); r.end(JSON.stringify(v)); };
const corpo = q => new Promise((ok, no) => {
  let t = ''; q.setEncoding('utf8');
  q.on('data', d => { t += d; if (t.length > 8192) { no(new Falha('Pedido grande demais.')); q.destroy(); } });
  q.on('end', () => { try { const v = JSON.parse(t || '{}'); v && typeof v === 'object' ? ok(v) : no(new Falha('Pedido inválido.')); } catch { no(new Falha('Pedido inválido.')); } }); q.on('error', no);
});
function quem(c, t) {
  const p = jogo.todas.get(String(c || '').toUpperCase()), j = p && typeof t === 'string' && Object.hasOwn(p.jogadores, t) ? p.jogadores[t] : null;
  return j ? { p, j } : null;
}

const srv = http.createServer(async (q, r) => {
  try {
    const u = new URL(q.url, 'http://x'), rota = u.pathname;
    if (q.method === 'POST' && !String(q.headers['content-type']).startsWith('application/json')) return json(r, 415, { erro: 'Envie JSON.' });
    if (rota === '/api/saude') return json(r, 200, { ok: true, versao: VERSAO, partidas: jogo.todas.size });
    if (rota === '/api/kia') return json(r, 200, { versao: VERSAO, pronta: kia.pronta, procura: kia.procuraveis });
    if (rota === '/api/placar') return json(r, 200, ranking());
    if (q.method === 'GET' && rota.startsWith('/api/partidas/')) {
      if (!cabe('v' + ip(q), 60, 60)) return json(r, 429, { erro: 'Pedidos demais. Espere um minuto.' });
      return json(r, 200, jogo.resumo(decodeURIComponent(rota.slice(14))));
    }
    if (q.method === 'POST' && (rota === '/api/partidas' || rota === '/api/entrar')) {
      if (!cabe('n' + ip(q), 30, 60)) return json(r, 429, { erro: 'Pedidos demais. Espere um minuto.' });
      const b = await corpo(q); return json(r, 200, rota === '/api/entrar' ? jogo.entra(b) : jogo.cria(b));
    }
    if (rota === '/api/eventos') {
      const x = quem(u.searchParams.get('p'), u.searchParams.get('t'));
      if (!x) return json(r, 410, { erro: 'Essa partida não existe mais.' });
      const { p, j } = x, s = ligacoes.get(j.token) || new Set();
      if (s.size >= 5) return json(r, 429, { erro: 'Abas demais abertas.' });
      r.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
      s.add(r); ligacoes.set(j.token, s); j.online = s.size; j.visto = Date.now();
      r.write(`retry: 2000\nevent: historico\ndata: ${JSON.stringify(jogo.historico(p, j))}\n\n`); jogo.mudou(p);
      q.on('close', () => {
        s.delete(r); j.online = s.size; j.visto = Date.now();
        if (!s.size) { ligacoes.delete(j.token); j.vendo = null; setTimeout(() => { if (!j.online && jogo.todas.has(p.codigo)) jogo.mudou(p); }, 20500).unref(); }
        if (jogo.todas.has(p.codigo)) jogo.mudou(p);
      });
      return;
    }
    if (q.method === 'POST' && rota === '/api/acao') {
      const b = await corpo(q), x = quem(b.p, b.t);
      if (!x) return json(r, 410, { erro: 'Essa partida não existe mais.' });
      if (!cabe('a' + x.j.token, 40, 5)) return json(r, 429, { erro: 'Rápido demais. Respire e tente de novo.' });
      const alvoToken = b.tipo === 'remover' ? Object.values(x.p.jogadores).find(k => k.id === b.id)?.token : null;
      if (['procurarKia', 'convidarKia', 'chamarKia'].includes(b.tipo) && x.p.fase !== 'espera') throw new Falha('A K-ia só entra antes de a partida começar.');
      if (b.tipo === 'procurarKia') { if (!cabe('s' + ip(q), 10, 60)) return json(r, 429, { erro: 'Espere um minuto para procurar de novo.' }); return json(r, 200, await kia.lista(x.p, b.denovo === true)); }
      if (b.tipo === 'convidarKia') { if (!cabe('k' + ip(q), 6, 60)) return json(r, 429, { erro: 'Espere um minuto para chamar a K-ia de novo.' }); return json(r, 200, await kia.convida(x.p, x.j, String(b.id || ''))); }
      if (b.tipo === 'chamarKia') {
        if (!kia.pronta) throw new Falha('A K-ia ainda não foi configurada neste servidor (KIA_TOKEN e KIA_REDES ou KIA_URLS).');
        if (!cabe('k' + ip(q), 6, 60)) return json(r, 429, { erro: 'Espere um minuto para chamar a K-ia de novo.' });
        const ks = await kia.disponiveis(x.p); return json(r, 200, jogo.chamaKia(x.p, x.j, ks));
      }
      const v = jogo.age(x.p, x.j, b);
      if (v.recarrega) manda(x.j.token, 'historico', jogo.historico(x.p, x.j));
      const sai = b.tipo === 'sair' ? x.j.token : alvoToken;
      if (sai && !x.p.jogadores[sai]) { manda(sai, 'fora', {}); for (const c of ligacoes.get(sai) || []) c.end(); }
      return json(r, 200, v);
    }
    if (rota.startsWith('/api/')) return json(r, 404, { erro: 'Não encontrado.' });
    // /1.3.0/app.js = /app.js: o endereço muda a cada versão, então nenhum cache (navegador, Cloudflare) entrega arquivo velho
    const a = ARQ[rota === '/' ? '/index.html' : rota.replace(/^\/\d+\.\d+\.\d+(?=\/)/, '')];
    if (!a || !['GET', 'HEAD'].includes(q.method)) { r.writeHead(404, SEG); return r.end('Não encontrado'); }
    const cab = { 'Content-Type': a.t, ETag: a.e, 'Cache-Control': rota.startsWith('/fontes/') ? 'public, max-age=31536000' : rota === '/' ? 'no-store' : 'no-cache', Vary: 'Accept-Encoding', ...SEG };
    if (q.headers['if-none-match'] === a.e) { r.writeHead(304, cab); return r.end(); }
    const gz = a.gz && /\bgzip\b/.test(q.headers['accept-encoding'] || ''); if (gz) cab['Content-Encoding'] = 'gzip';
    r.writeHead(200, cab); r.end(q.method === 'HEAD' ? undefined : gz ? a.gz : a.c);
  } catch (e) {
    if (e instanceof Falha || e instanceof URIError) return json(r, 400, { erro: e.message });
    console.error(e); if (!r.headersSent) json(r, 500, { erro: 'Algo quebrou no servidor. Tente de novo.' }); else r.end();
  }
});
srv.listen(PORTA, () => console.log(`Farol das Sete Marés em http://localhost:${PORTA}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { sujo = true; salva(); process.exit(0); });
