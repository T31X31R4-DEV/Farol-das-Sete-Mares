// Trilha ambiente feita na hora com Web Audio (nenhum arquivo de som): mar, acordes e sinos esparsos.
// O fundo muda de humor quando a equipe acerta (abre e clareia) ou erra (escurece e desafina), e depois volta ao normal.
const guarda = (() => { try { return JSON.parse(localStorage.getItem('farol-som')) || {}; } catch { return {}; } })();
let ligado = guarda.ligado !== false, volume = Number.isFinite(guarda.volume) ? guarda.volume : .6;
let ctx = null, g = null, tocando = false, humor = 'calmo', sala = 0, tenso = false, baixo = false, volta = 0, relogio = 0, coracao = 0;
const TOM = [-5, -3, 0, 2, 4, 5];                                // cada sala sobe um pouco: a torre também sobe na música
const ACORDE = { calmo: [0, 7, 12, 15], certo: [0, 7, 16, 19], errado: [-1, 5, 11, 12] }, FILTRO = { calmo: 750, certo: 2400, errado: 320 };
const ESCALA = { calmo: [12, 15, 17, 19, 22, 24], certo: [12, 14, 16, 19, 21, 24, 28], errado: [0, 1, 6, 11] };
const hz = st => 110 * 2 ** ((TOM[sala] + st) / 12), agora = () => ctx.currentTime;
const vai = (p, v, s) => { p.cancelScheduledValues(agora()); p.setTargetAtTime(v, agora(), s); };

/** O mesmo contexto serve ao Morse do rádio. Só funciona depois de um toque ou tecla (regra dos navegadores). */
export function contexto() { try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; } catch { return null; } }
function monta() {
  if (g || !contexto()) return !!g;
  const no = (v, para) => { const n = ctx.createGain(); n.gain.value = v; n.connect(para); return n; };
  const comp = ctx.createDynamicsCompressor(), an = ctx.createAnalyser(); an.fftSize = 2048; comp.connect(an); an.connect(ctx.destination);
  const mestre = no(0, comp), fundo = no(1, mestre), efeito = no(1, mestre);
  const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = FILTRO.calmo; filtro.connect(fundo);
  const vozes = ACORDE.calmo.map((st, i) => [-5, 5].map(d => { const o = ctx.createOscillator(); o.type = 'triangle'; o.detune.value = d; o.frequency.value = hz(st); o.connect(no([.07, .05, .045, .035][i], filtro)); o.start(); return o; }));
  // mar: ruído grave que vai e vem em duas ondas lentas
  const buf = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), d = buf.getChannelData(0); let u = 0;
  for (let i = 0; i < d.length; i++) { u = (u + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = u * 3.5; }
  const emenda = ctx.sampleRate / 2; for (let i = 0; i < emenda; i++) { const k = i / emenda; d[d.length - emenda + i] = d[d.length - emenda + i] * (1 - k) + d[i] * k; }
  const mar = ctx.createBufferSource(); mar.buffer = buf; mar.loop = true; mar.loopStart = .5; mar.loopEnd = 6;
  const fm = ctx.createBiquadFilter(); fm.type = 'lowpass'; fm.frequency.value = 900; const gm = no(.2, fundo); mar.connect(fm).connect(gm); mar.start();
  for (const [f, a] of [[.09, .1], [.053, .06]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.frequency.value = f; q.gain.value = a; o.connect(q).connect(gm.gain); o.start(); }
  g = { mestre, fundo, efeito, filtro, vozes, an }; return true;
}
function nota(f, quando, dura, forca, tipo = 'sine', para = g.efeito) {
  const o = ctx.createOscillator(), e = ctx.createGain(), t = agora() + quando; o.type = tipo; o.frequency.value = f;
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(forca, t + .012); e.gain.exponentialRampToValueAtTime(.0001, t + dura);
  o.connect(e).connect(para); o.start(t); o.stop(t + dura + .05);
}
function baque(f, quando, forca) { const o = ctx.createOscillator(), e = ctx.createGain(), t = agora() + quando; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 3, t + .22); e.gain.setValueAtTime(forca, t); e.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(e).connect(g.efeito); o.start(t); o.stop(t + .35); }
function poeHumor(h, segundos) {
  humor = h; clearTimeout(volta);
  ACORDE[h].forEach((st, i) => g.vozes[i].forEach(o => vai(o.frequency, hz(st), h === 'calmo' ? 1.2 : .18)));
  vai(g.filtro.frequency, FILTRO[h], h === 'calmo' ? 1.5 : .25);
  if (segundos) volta = setTimeout(() => poeHumor('calmo'), segundos * 1000);
}
const soa = () => tocando && ligado && !document.hidden;
function nivel() { if (g) { vai(g.mestre.gain, soa() ? volume : 0, .25); vai(g.fundo.gain, baixo ? .12 : 1, .2); } }
function sino() {                                                // sinos esparsos: mais juntos no acerto, graves e raros no erro
  clearTimeout(relogio); if (!tocando) return;
  if (soa() && ctx.state === 'running') { const e = ESCALA[humor]; nota(hz(e[Math.random() * e.length | 0]), 0, humor === 'certo' ? 1.4 : 2.8, humor === 'errado' ? .07 : .055, 'sine', g.fundo); }
  relogio = setTimeout(sino, humor === 'certo' ? 260 + Math.random() * 240 : humor === 'errado' ? 1500 : 1700 + Math.random() * 2600);
}
const EFEITO = {
  certo() { [12, 16, 19, 24].forEach((s, i) => nota(hz(s), i * .09, .9, .16, 'triangle')); poeHumor('certo', 6); },
  errado() { nota(hz(6), 0, .5, .16, 'sawtooth', g.filtro); nota(hz(1), .2, .9, .2, 'sawtooth', g.filtro); baque(150, 0, .5); poeHumor('errado', 5); },
  nada() { baque(210, 0, .28); },                                // porta trancada, falta uma peça: só um toque surdo
  dica() { nota(hz(19), 0, .8, .09); nota(hz(22), .16, 1, .09); },
  sala() { [0, 7, 12, 16, 19, 24, 28].forEach((s, i) => nota(hz(s), i * .13, 1.6, .15, 'triangle')); poeHumor('certo', 8); },
  vitoria() { [12, 12, 12, 19, 16, 19, 24].forEach((s, i) => nota(hz(s), [0, .16, .32, .48, .8, .96, 1.12][i], i === 6 ? 2.6 : .5, .18, 'triangle')); [12, 16, 19].forEach(s => nota(hz(s), 1.12, 2.6, .09, 'triangle')); poeHumor('certo'); },
  derrota() { [12, 11, 8, 3, 0].forEach((s, i) => nota(hz(s), i * .38, 1.5, .15, 'triangle')); baque(110, 1.9, .5); poeHumor('errado'); },
};
export function reage(tom) { if (soa() && monta() && EFEITO[tom]) EFEITO[tom](); }
export function comeca(s) { const muda = s !== sala; sala = s; if (tocando && !muda) return; tocando = true; if (g || ctx || navigator.userActivation?.hasBeenActive) if (monta()) { poeHumor(tocando && humor === 'certo' ? 'certo' : 'calmo', humor === 'certo' ? 6 : 0); nivel(); sino(); } }
export function para() { tocando = false; tensao(false); clearTimeout(relogio); clearTimeout(volta); humor = 'calmo'; nivel(); }
/** Nos últimos 5 minutos entra uma batida de coração. */
export function tensao(t) { if (t === tenso) return; tenso = t; clearInterval(coracao); if (t) coracao = setInterval(() => { if (soa() && g && ctx.state === 'running') { baque(90, 0, .38); baque(80, .24, .26); } }, 1300); }
/** O sinal Morse precisa ser ouvido: o fundo quase some enquanto ele toca. */
export function abaixa(b) { baixo = b; nivel(); }
export const ajuste = () => ({ ligado, volume });
export function ajusta(v) { if ('ligado' in v) ligado = v.ligado; if ('volume' in v) volume = Math.max(0, Math.min(1, v.volume)); try { localStorage.setItem('farol-som', JSON.stringify({ ligado, volume })); } catch {} if (ligado && tocando) destrava(); nivel(); }
function destrava() { if (!tocando || !ligado) return; const nova = !g; contexto(); if (monta() && nova) { poeHumor('calmo'); nivel(); sino(); } }
for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, destrava, { passive: true });
document.addEventListener('visibilitychange', nivel);
/** Para os testes: o que está saindo agora. */
export function medida() { if (!g) return { pronto: false }; const b = new Float32Array(2048); g.an.getFloatTimeDomainData(b); return { pronto: true, estado: ctx.state, humor, sala, tenso, rms: Math.sqrt(b.reduce((s, x) => s + x * x, 0) / b.length), pico: b.reduce((m, x) => Math.max(m, Math.abs(x)), 0), filtro: g.filtro.frequency.value }; }
