import './style.css';
import { Bake, ENDLESS, ORDERS, TIER_H, starsFor, type Order } from './engine';
import { View, type Piece, type Pop } from './render';
import { getPrefs, setMusic, setSfx, sfx, unlock } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type Mode = { kind: 'endless' } | { kind: 'order'; index: number };

const store = {
  get best() { return Number(localStorage.getItem('tiertop.best') || 0); },
  set best(v: number) { localStorage.setItem('tiertop.best', String(v)); },
  get stars(): number[] { try { return JSON.parse(localStorage.getItem('tiertop.stars') || '[]'); } catch { return []; } },
  set stars(v: number[]) { localStorage.setItem('tiertop.stars', JSON.stringify(v)); },
};

const canvas = $<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;
const view = new View();
let cw = 0, ch = 0, dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cw = window.innerWidth; ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
  view.layout(cw, ch);
}
window.addEventListener('resize', resize);
resize();

let mode: Mode = { kind: 'endless' };
let bake = new Bake(ENDLESS);
let running = false, paused = false, over = false, startedBest = 0;
let pieces: Piece[] = [], pops: Pop[] = [];
let lastDrop = 0;
view.camY = view.target(bake);

const order = (): Order => (mode.kind === 'endless' ? ENDLESS : ORDERS[mode.index]);

function start(m: Mode) {
  mode = m;
  bake = new Bake(order());
  running = true; paused = false; over = false;
  pieces = []; pops = [];
  startedBest = store.best;
  hideAll();
  $('hud').hidden = false;
  $('hint').hidden = false;
  $('hint').textContent = touchy ? 'Tap anywhere to drop' : 'Click or press Space to drop';
  banner(m.kind === 'endless' ? 'Endless Tower' : `${m.index + 1}. ${order().name}`);
  hud();
}
function banner(text: string) { const b = $('banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function hud() {
  $('tiers').textContent = String(bake.tiers);
  $('goal').textContent = mode.kind === 'order' ? `/${order().goal}` : '';
  $('combo').textContent = String(bake.combo);
  $('combo-pill').classList.toggle('hot', bake.combo >= 3);
  if (mode.kind === 'endless') { $('best').textContent = `Best ${Math.max(store.best, bake.tiers)}`; $('best').classList.remove('dim'); }
  else { $('best').textContent = order().name; $('best').classList.add('dim'); }
}

function drop() {
  if (!running || paused || over) return;
  const now = performance.now();
  if (now - lastDrop < 260) return;    // ignore an accidental double tap
  lastDrop = now;
  $('hint').hidden = true;
  bake.drop();
  const cut = bake.cut;
  if (cut && cut.w > 0.5) {
    const side = cut.x < (bake.stack[bake.stack.length - 2]?.x ?? 0) + 1 ? -1 : 1;
    pieces.push({ x: cut.x, w: cut.w, y: -cut.level * TIER_H, vy: -60, vx: side * (40 + Math.random() * 40), rot: 0, vr: side * (1.5 + Math.random() * 2), flavor: cut.level % 4, life: 2.2 });
  }
  for (const ev of bake.drain()) {
    const topY = -(bake.stack.length - 1) * TIER_H - TIER_H / 2 + 6;   // over the new tier, below the slider
    const cx = bake.top.x + bake.top.w / 2;
    if (ev === 'perfect') {
      sfx('perfect', bake.combo); view.flash = 1;
      pops.push({ x: cx, y: topY, text: bake.combo >= 2 ? `Perfect ×${bake.combo}` : 'Perfect!', life: 1 });
    } else if (ev === 'trim') sfx('trim');
    else if (ev === 'grow') { sfx('grow'); pops.push({ x: cx, y: topY - 20, text: 'Grow!', life: 1 }); }
    else if (ev === 'miss') { sfx('miss'); finish(); }
    else if (ev === 'goal') { sfx('goal'); finish(); }
  }
  hud();
}

function finish() {
  over = true; running = false;
  $('hint').hidden = true;
  if (mode.kind === 'endless') {
    const sc = bake.tiers;
    const isBest = sc > startedBest;
    store.best = Math.max(startedBest, sc);
    $('end-title').textContent = isBest ? 'New best!' : 'Splat!';
    $('end-stars').textContent = '';
    $('end-text').innerHTML = `${sc} tier${sc === 1 ? '' : 's'} · ${bake.perfects} perfect drops · best streak ${bake.best}<br>Best tower: ${store.best}`;
    $('end-primary').textContent = 'Bake again'; endPrimary = () => start({ kind: 'endless' });
    $('end-secondary').textContent = 'Menu'; endSecondary = openMenu;
    if (isBest) setTimeout(() => sfx('best'), 600);
  } else {
    const idx = mode.index, O = order();
    if (bake.won) {
      const s = starsFor(O, bake);
      const all = store.stars; const prev = all[idx] || 0; all[idx] = Math.max(prev, s); store.stars = all;
      $('end-title').textContent = 'Order complete!';
      $('end-stars').innerHTML = '★'.repeat(s) + '<i>' + '★'.repeat(3 - s) + '</i>';
      $('end-text').innerHTML = `${bake.perfects} perfect drops of ${O.goal}.<br>★★ needs ${Math.ceil(O.goal * 0.3)} perfect drops, ★★★ needs ${Math.ceil(O.goal * 0.6)}.` + (prev > s ? `<br>Your best is still ${'★'.repeat(prev)}.` : prev && s > prev ? '<br>New best!' : '');
      const next = idx + 1 < ORDERS.length;
      $('end-primary').textContent = next ? 'Next order' : 'Back to orders';
      endPrimary = () => (next ? start({ kind: 'order', index: idx + 1 }) : openOrders());
    } else {
      $('end-title').textContent = 'Splat!';
      $('end-stars').textContent = '';
      $('end-text').textContent = `${O.name}: ${bake.tiers} of ${O.goal} tiers.`;
      $('end-primary').textContent = 'Try again'; endPrimary = () => start({ kind: 'order', index: idx });
    }
    $('end-secondary').textContent = 'Orders'; endSecondary = openOrders;
  }
  setTimeout(() => show('end'), bake.won ? 1400 : 1100);
}

// ---------- overlays ----------
const OVERLAYS = ['menu', 'orders', 'how', 'paused', 'end'];
const anyOpen = () => OVERLAYS.some(o => !$(o).hidden);
function show(id: string) {
  for (const o of OVERLAYS) $(o).hidden = o !== id;
  $('hint').hidden = true;
  if (id === 'end' || id === 'paused') (document.activeElement as HTMLElement | null)?.blur();
  else ($(id).querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
  ($(id).querySelector('.panel') as HTMLElement).scrollTop = 0;
}
function hideAll() { for (const o of OVERLAYS) $(o).hidden = true; }
let endPrimary = () => {}, endSecondary = () => {};

function syncToggles() {
  const p = getPrefs();
  $('music-btn').setAttribute('aria-pressed', String(p.music)); $('music-btn').textContent = `♪ Music: ${p.music ? 'On' : 'Off'}`;
  $('sfx-btn').setAttribute('aria-pressed', String(p.sfx)); $('sfx-btn').textContent = `🔊 Sound: ${p.sfx ? 'On' : 'Off'}`;
}
function openMenu() {
  running = false; paused = false; over = false;
  $('hud').hidden = true;
  const st = store.stars;
  $('stars-total').textContent = `★ ${st.reduce((a, x) => a + (x || 0), 0)}/${ORDERS.length * 3}`;
  $('records').textContent = store.best ? `Tallest tower: ${store.best} tiers` : '';
  syncToggles();
  show('menu');
}
function openOrders() {
  running = false; $('hud').hidden = true;
  const grid = $('order-grid'); grid.innerHTML = '';
  const st = store.stars;
  ORDERS.forEach((O, i) => {
    const b = document.createElement('button');
    b.className = 'level'; b.type = 'button';
    b.disabled = i > 0 && !st[i - 1] && !st[i];
    const s = st[i] || 0;
    const stars = b.disabled ? `<span class="lock">🔒 Finish order ${i}</span>` : `<span class="st">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>`;
    b.innerHTML = `<b>${i + 1}</b><span>${O.name}</span><em>${O.goal} tiers · ${O.brief}</em>${stars}`;
    if (b.disabled) b.setAttribute('aria-label', `${O.name}, locked`);
    b.addEventListener('click', () => { unlock(); sfx('click'); start({ kind: 'order', index: i }); });
    grid.appendChild(b);
  });
  show('orders');
}
function pause(on: boolean) {
  if (over || (!running && on)) return;
  paused = on;
  if (on) show('paused'); else { hideAll(); last = performance.now(); }
}

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play-endless', () => start({ kind: 'endless' }));
click('play-orders', openOrders);
click('orders-back', openMenu);
click('how-btn', () => show('how'));
click('how-close', () => { localStorage.setItem('tiertop.seenHow', '1'); openMenu(); });
click('resume', () => pause(false));
click('restart', () => start(mode));
click('quit', openMenu);
click('pause', () => pause(true));
click('end-primary', () => endPrimary());
click('end-secondary', () => endSecondary());
$('music-btn').addEventListener('click', () => { unlock(); setMusic(!getPrefs().music); syncToggles(); });
$('sfx-btn').addEventListener('click', () => { unlock(); setSfx(!getPrefs().sfx); syncToggles(); sfx('click'); });

// ---------- input ----------
const touchy = matchMedia('(pointer: coarse)').matches;
window.addEventListener('keydown', e => {
  unlock();
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') {
    if (!$('how').hidden) { localStorage.setItem('tiertop.seenHow', '1'); return openMenu(); }
    if (!$('orders').hidden) return openMenu();
    if (running || paused) pause(!paused);
    return;
  }
  if (anyOpen()) {
    if (k === 'enter' && document.activeElement === document.body) {
      if (!$('end').hidden) { e.preventDefault(); $('end-primary').click(); }
      else if (!$('paused').hidden) { e.preventDefault(); pause(false); }
    }
    return;
  }
  if ((k === ' ' || k === 'enter' || k === 'arrowdown' || k === 's') && !e.repeat) { e.preventDefault(); drop(); }
});
window.addEventListener('blur', () => { if (running && !paused) pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(true); });
canvas.addEventListener('pointerdown', e => { e.preventDefault(); unlock(); drop(); });

// ---------- loop ----------
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (running && !paused && !over) {
    const steps = Math.ceil(dt / (1 / 240));
    for (let i = 0; i < steps; i++) bake.step(dt / steps);
  } else if (!running && !over && !paused) {
    bake.step(dt * 0.6);        // idle slide behind the menus
  }
  if (!paused) {
    for (const p of pieces) { p.vy += 900 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt; p.life -= dt; }
    pieces = pieces.filter(p => p.life > 0);
    for (const p of pops) { p.y -= 30 * dt; p.life -= dt; }
    pops = pops.filter(p => p.life > 0);
    view.flash = Math.max(0, view.flash - dt * 3);
    // camera eases toward the top of the stack; after a finish it pulls back to show the whole cake
    let want = view.target(bake);
    if (over && bake.won) {
      // show the whole cake (with candles) when it fits on screen
      const cakeTop = -(bake.stack.length + 2) * TIER_H;
      if (cakeTop - 20 >= 70 - view.view) want = 70 - view.view;
    }
    view.camY += (want - view.camY) * Math.min(1, dt * 5);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.draw(ctx, bake, pieces, pops, t, cw, ch, !over);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (!localStorage.getItem('tiertop.seenHow')) show('how'); else openMenu();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}

(window as unknown as Record<string, unknown>).__tier = {
  get bake() { return bake; },
  get running() { return running; },
  drop,
  start: (i?: number) => start(i === undefined ? { kind: 'endless' } : { kind: 'order', index: i }),
};
