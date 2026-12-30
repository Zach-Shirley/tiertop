// All sound is synthesised with Web Audio: no audio files.
// Music: an original, cosy music-box waltz in F major over a soft bass.

let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musicBus: GainNode, verb: ConvolverNode;
const KEY = 'tiertop';
const prefs = { music: localStorage.getItem(`${KEY}.music`) !== '0', sfx: localStorage.getItem(`${KEY}.sfx`) !== '0' };
const MUSIC_VOL = 0.32;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.5, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
  verb.buffer = buf;
  const wet = ctx.createGain(); wet.gain.value = 0.4; verb.connect(wet).connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = prefs.sfx ? 0.8 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = prefs.music ? MUSIC_VOL : 0; musicBus.connect(master); musicBus.connect(verb);
  return ctx;
}
export function unlock() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
  if (c && !timer) startMusic();
}
export const getPrefs = () => ({ ...prefs });
export function setMusic(on: boolean) {
  prefs.music = on; localStorage.setItem(`${KEY}.music`, on ? '1' : '0');
  if (ctx) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.1);
}
export function setSfx(on: boolean) {
  prefs.sfx = on; localStorage.setItem(`${KEY}.sfx`, on ? '1' : '0');
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05);
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
function tone(bus: AudioNode, t: number, f: number, vol: number, dur: number, type: OscillatorType = 'sine', f2?: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
// music-box tine: sine plus a bright, fast-decaying overtone
function tine(bus: AudioNode, t: number, f: number, vol: number) {
  tone(bus, t, f, vol, 1.4, 'sine');
  tone(bus, t, f * 4.02, vol * 0.25, 0.25, 'sine');
}
function noiseHit(t: number, vol: number, dur: number, freq: number) {
  const c = ctx!;
  const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(); n.buffer = b;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(sfxBus); n.start(t);
}

export type Sfx = 'perfect' | 'trim' | 'miss' | 'grow' | 'goal' | 'click' | 'best' | 'land' | 'treat' | 'swap';
const SCALE = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89];
export function sfx(kind: Sfx, combo = 0) {
  const c = ensure(); if (!c || !prefs.sfx) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case 'land': noiseHit(t, 0.1, 0.12, 400); tone(sfxBus, t, 140, 0.09, 0.15, 'sine', 80); break;
    case 'perfect': { const m = SCALE[Math.min(SCALE.length - 1, combo)]; tine(sfxBus, t, mtof(m), 0.09); tine(sfxBus, t + 0.06, mtof(m + 7), 0.05); noiseHit(t, 0.05, 0.1, 500); break; }
    case 'trim': noiseHit(t, 0.12, 0.1, 400); noiseHit(t + 0.02, 0.06, 0.2, 2600); tone(sfxBus, t, 220, 0.05, 0.12, 'triangle', 150); break;
    case 'miss': [0, 1, 2].forEach(i => tone(sfxBus, t + i * 0.22, mtof(65 - i * 2), 0.08, 0.3, 'triangle', mtof(64 - i * 2))); noiseHit(t + 0.5, 0.15, 0.3, 300); break;
    case 'grow': [84, 88, 91, 96].forEach((m, i) => tone(sfxBus, t + i * 0.04, mtof(m), 0.03, 0.2, 'sine')); break;
    case 'goal': [65, 69, 72, 77, 81, 84].forEach((m, i) => tine(sfxBus, t + i * 0.09, mtof(m), 0.09)); break;
    case 'best': [77, 81, 84, 89].forEach((m, i) => tine(sfxBus, t + i * 0.1, mtof(m), 0.08)); break;
    case 'treat': [72, 76, 79, 84].forEach((m, i) => tine(sfxBus, t + 0.12 + i * 0.07, mtof(m), 0.08)); break;
    case 'swap': tine(sfxBus, t, mtof(76), 0.05); tine(sfxBus, t + 0.05, mtof(81), 0.05); break;
    case 'click': tine(sfxBus, t, mtof(84), 0.05); break;
  }
}

// ---- music: 3/4 waltz at 96 BPM, F major ----
let timer = 0, step = 0, next = 0;
const BEAT = 60 / 96;
// F – Dm – Bb – C, one bar each
const ROOTS = [41, 38, 46, 48];
const CHORD = [[0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7]];
const MEL = [
  [72, 69, 72], [74, 72, 69], [70, 74, 77], [76, 74, 72],
  [72, 77, 76], [74, 69, 72], [70, 69, 67], [65, -1, -1],
];
function scheduleStep(t: number, s: number) {
  const bar = Math.floor(s / 3), pos = s % 3;
  const r = ROOTS[bar % 4], ch = CHORD[bar % 4];
  if (pos === 0) tone(musicBus, t, mtof(r), 0.1, BEAT * 1.6, 'triangle');
  else for (const k of [1, 2]) tone(musicBus, t, mtof(r + 12 + ch[k]), 0.025, BEAT * 0.6, 'sine');
  const n = MEL[bar % 8][pos];
  if (Math.floor(bar / 8) % 2 === 1 && n > 0) tine(musicBus, t, mtof(n), 0.05);
}
function startMusic() {
  const c = ctx!;
  next = c.currentTime + 0.1;
  timer = window.setInterval(() => {
    if (c.state !== 'running') return;
    while (next < c.currentTime + 0.25) { scheduleStep(next, step++); next += BEAT; }
  }, 40);
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else { ctx.resume(); next = ctx.currentTime + 0.1; }
});
