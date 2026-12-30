// Drawing for Tiertop: a cosy bakery wall, a cake stand, and a growing stack of frosted tiers.
import { Bake, TIER_H, TREATS, W } from './engine';

// sponge, shade, frosting, drip
export const FLAVORS = [
  { sponge: '#f6d59a', shade: '#d9b273', frost: '#fffaf2', drip: '#fff1dc' },   // vanilla
  { sponge: '#f7aebf', shade: '#e08aa0', frost: '#ffd9e4', drip: '#ffc4d4' },   // strawberry
  { sponge: '#8c5a3c', shade: '#6d4229', frost: '#5a3322', drip: '#4a2a1b' },   // chocolate
  { sponge: '#c4df92', shade: '#a2c46e', frost: '#fff6e0', drip: '#f4e9c8' },   // lime
];
const SPRINKLES = ['#ff6f91', '#ffd36b', '#6fd3ff', '#9b7bff', '#7be07a'];

export interface Piece { x: number; w: number; y: number; vy: number; vx: number; rot: number; vr: number; flavor: number; life: number }
export interface Pop { x: number; y: number; text: string; life: number }

export class View {
  camY = 0;          // world y at the top of the screen (world y grows downward; level i sits at y = -i*TIER_H)
  scale = 1; ox = 0; view = 560;
  flash = 0;

  layout(cw: number, ch: number) {
    this.scale = Math.min(cw / W, ch / 520);
    this.ox = (cw - W * this.scale) / 2;
    this.view = ch / this.scale;
  }
  /** Where the camera wants to be so the sliding tier sits about 40% down the screen. */
  target(b: Bake) {
    // keep the counter to the bottom fifth of the screen on tall phones
    return Math.min(-(b.stack.length + 1) * TIER_H - this.view * 0.38, 34 - this.view * 0.8);
  }

  draw(c: CanvasRenderingContext2D, b: Bake, pieces: Piece[], pops: Pop[], t: number, cw: number, ch: number, showSlider: boolean) {
    const s = this.scale, ox = this.ox;
    wall(c, this.camY, s, cw, ch, t);
    c.save();
    c.translate(ox, -this.camY * s); c.scale(s, s);
    // counter and cake stand
    c.fillStyle = '#c98f6a'; c.fillRect(-ox / s - 10, 34, cw / s + 20, 400);
    c.fillStyle = '#b07752'; c.fillRect(-ox / s - 10, 34, cw / s + 20, 8);
    c.fillStyle = '#e9e4ef';
    c.beginPath(); c.ellipse(W / 2, 4, 132, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#cfc8da'; c.fillRect(W / 2 - 10, 4, 20, 26);
    c.beginPath(); c.ellipse(W / 2, 32, 46, 7, 0, 0, 7); c.fill();
    // stack
    const first = Math.max(0, Math.floor((-this.camY - this.view) / TIER_H) - 2);
    for (let i = first; i < b.stack.length; i++) {
      const tr = b.stack[i];
      if (i === 0) { tier(c, tr.x, 0, tr.w, 0, false, 0, true); continue; }
      tier(c, tr.x, -i * TIER_H, tr.w, tr.flavor, tr.perfect, i, false);
      if (b.O.flavors && i >= b.stack.length - b.run) badge(c, tr.x + tr.w / 2, -i * TIER_H, tr.flavor);
    }
    if (this.flash > 0 && b.stack.length > 1) {
      const tr = b.top, y = -(b.stack.length - 1) * TIER_H;
      c.strokeStyle = `rgba(255,255,255,${this.flash})`; c.lineWidth = 4;
      roundRect(c, tr.x - 3, y - TIER_H - 3, tr.w + 6, TIER_H + 6, 9); c.stroke();
    }
    if (b.won) candles(c, b.top.x + b.top.w / 2, -(b.stack.length - 1) * TIER_H - TIER_H, Math.min(5, Math.max(1, Math.floor(b.top.w / 30))), t);
    // the sliding tier
    if (showSlider && !b.over) {
      const y = -b.stack.length * TIER_H;
      c.fillStyle = 'rgba(74, 42, 32, 0.12)';
      roundRect(c, b.x + 4, y - 2, Math.max(0, b.w - 8), 4, 2); c.fill();   // a soft shadow showing where it would land
      tier(c, b.x, y - 10, b.w, b.O.flavors ? b.flavor : b.stack.length % 4, false, b.stack.length, false);
      if (b.O.flavors) badge(c, b.x + b.w / 2, y - 10, b.flavor);
    }
    // trimmed pieces tumbling away
    for (const p of pieces) {
      c.save(); c.globalAlpha = Math.min(1, p.life);
      c.translate(p.x + p.w / 2, p.y - TIER_H / 2); c.rotate(p.rot);
      tier(c, -p.w / 2, TIER_H / 2, p.w, p.flavor, false, 0, false);
      c.restore();
    }
    // score pops
    c.textAlign = 'center'; c.font = '900 18px ui-rounded, "Segoe UI", system-ui, sans-serif';
    for (const p of pops) {
      c.globalAlpha = Math.min(1, p.life * 2);
      c.lineWidth = 4; c.strokeStyle = '#7a3a3a'; c.strokeText(p.text, p.x, p.y);
      c.fillStyle = '#fff'; c.fillText(p.text, p.x, p.y);
    }
    c.globalAlpha = 1;
    c.restore();
  }
}

function wall(c: CanvasRenderingContext2D, camY: number, s: number, cw: number, ch: number, t: number) {
  const g = c.createLinearGradient(0, 0, 0, ch);
  g.addColorStop(0, '#f8e3cf'); g.addColorStop(1, '#f2d2b8');
  c.fillStyle = g; c.fillRect(0, 0, cw, ch);
  // wallpaper stripes
  c.fillStyle = 'rgba(232, 160, 160, 0.16)';
  for (let x = ((cw / 2) % 44) - 44; x < cw; x += 44) c.fillRect(x, 0, 18, ch);
  // repeating shelves and lamps with parallax
  const par = 0.35, rep = 420 * s;
  const off = ((-camY * s * par) % rep + rep) % rep;
  for (let k = -1; k < ch / rep + 2; k++) {
    const y = k * rep + off - rep * 0.3;
    const leftX = cw * 0.12, rightX = cw * 0.88;
    shelf(c, k % 2 ? rightX : leftX, y, s);
    lamp(c, k % 2 ? leftX + cw * 0.12 : rightX - cw * 0.12, y + rep * 0.45, s, t);
  }
}
function shelf(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.fillStyle = '#b98159'; c.fillRect(x - 60 * s, y, 120 * s, 7 * s);
  const jars = ['#ffb3c7', '#ffe08a', '#b6e3a1'];
  jars.forEach((col, i) => {
    const jx = x - 40 * s + i * 40 * s;
    c.fillStyle = 'rgba(255,255,255,0.55)'; roundRect(c, jx - 12 * s, y - 32 * s, 24 * s, 32 * s, 6 * s); c.fill();
    c.fillStyle = col; roundRect(c, jx - 10 * s, y - 20 * s, 20 * s, 18 * s, 4 * s); c.fill();
    c.fillStyle = '#c98f6a'; c.fillRect(jx - 13 * s, y - 36 * s, 26 * s, 6 * s);
  });
}
function lamp(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number) {
  c.strokeStyle = 'rgba(90,50,40,0.5)'; c.lineWidth = 2 * s;
  c.beginPath(); c.moveTo(x, y - 90 * s); c.lineTo(x, y - 14 * s); c.stroke();
  const glow = c.createRadialGradient(x, y, 2, x, y, 70 * s);
  glow.addColorStop(0, `rgba(255,220,150,${0.35 + 0.05 * Math.sin(t * 2)})`); glow.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(x, y, 70 * s, 0, 7); c.fill();
  c.fillStyle = '#e07a5f'; c.beginPath(); c.moveTo(x - 18 * s, y); c.lineTo(x + 18 * s, y); c.lineTo(x + 8 * s, y - 16 * s); c.lineTo(x - 8 * s, y - 16 * s); c.closePath(); c.fill();
  c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(x, y + 2 * s, 5 * s, 0, 7); c.fill();
}

/** A cake tier whose bottom edge sits at `y` (world). */
function tier(c: CanvasRenderingContext2D, x: number, y: number, w: number, flavor: number, perfect: boolean, seed: number, plate: boolean) {
  if (w <= 0.5) return;
  if (plate) {   // the bottom layer: a plain sponge base
    const f = FLAVORS[0];
    c.fillStyle = f.shade; roundRect(c, x, y - TIER_H, w, TIER_H, 8); c.fill();
    c.fillStyle = f.sponge; roundRect(c, x, y - TIER_H, w, TIER_H - 4, 8); c.fill();
    c.fillStyle = '#fffaf2'; roundRect(c, x - 2, y - TIER_H - 3, w + 4, 9, 5); c.fill();
    return;
  }
  const f = FLAVORS[flavor % FLAVORS.length];
  const r = Math.min(8, w / 2);
  c.fillStyle = f.shade; roundRect(c, x, y - TIER_H, w, TIER_H, r); c.fill();
  c.fillStyle = f.sponge; roundRect(c, x, y - TIER_H, w, TIER_H - 5, r); c.fill();
  // cream filling line
  c.fillStyle = 'rgba(255,250,240,0.7)'; c.fillRect(x + 2, y - TIER_H / 2 - 1, Math.max(0, w - 4), 3);
  // frosting with drips
  c.fillStyle = f.frost;
  c.beginPath();
  c.moveTo(x - 1, y - TIER_H + 4);
  c.lineTo(x - 1, y - TIER_H - 2);
  c.lineTo(x + w + 1, y - TIER_H - 2);
  c.lineTo(x + w + 1, y - TIER_H + 4);
  const n = Math.max(1, Math.floor(w / 14));
  for (let i = n; i >= 0; i--) {
    const px = x + (i / n) * w;
    const d = 4 + ((seed * 7 + i * 13) % 9);
    c.quadraticCurveTo(px + w / n / 2, y - TIER_H + 4 + d, px, y - TIER_H + 4);
  }
  c.closePath(); c.fill();
  if (perfect) {
    for (let i = 0; i < Math.floor(w / 9); i++) {
      const sx = x + 4 + ((i * 37 + seed * 11) % Math.max(1, Math.floor(w - 8)));
      const sy = y - TIER_H - 1 + ((i * 5 + seed) % 4);
      c.fillStyle = SPRINKLES[(i + seed) % SPRINKLES.length];
      c.save(); c.translate(sx, sy); c.rotate((i * 1.7 + seed) % 3); c.fillRect(-2.5, -1, 5, 2); c.restore();
    }
  }
}

/** The treat a tier is working towards, on a small paper tag. */
function badge(c: CanvasRenderingContext2D, x: number, y: number, flavor: number) {
  c.fillStyle = 'rgba(255, 252, 245, 0.95)'; c.beginPath(); c.arc(x, y - TIER_H / 2 + 1, 9, 0, 7); c.fill();
  c.fillStyle = '#4a1a20'; c.textAlign = 'center'; c.font = '11px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  c.fillText(TREATS[flavor].icon, x, y - TIER_H / 2 + 5);
}

function candles(c: CanvasRenderingContext2D, cx: number, y: number, n: number, t: number) {
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 14;
    c.fillStyle = ['#ff8fb1', '#8fd3ff', '#ffd36b', '#9be08a', '#c4a6ff'][i % 5];
    c.fillRect(x - 3, y - 22, 6, 20);
    const fl = 1 + Math.sin(t * 12 + i) * 0.15;
    c.fillStyle = '#ffb347'; c.beginPath(); c.ellipse(x, y - 28, 3.5 * fl, 6 * fl, 0, 0, 7); c.fill();
    c.fillStyle = '#fff3a0'; c.beginPath(); c.ellipse(x, y - 27, 1.6, 3, 0, 0, 7); c.fill();
  }
}

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
