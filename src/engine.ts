// Tiertop rules: a cake tier slides back and forth above the stack. Tap to drop it.
// Whatever hangs over the edge is trimmed off. A perfect drop keeps the full width, and a run
// of perfect drops grows the tier back a little. Miss the cake completely and the order is over.

export const W = 360;          // play width (logical px)
export const TIER_H = 30;
export const BASE_W = 200;     // the bottom layer on the cake stand
export const PERFECT = 5;      // within this many px counts as perfect
export const GROW = 8;         // width regained per perfect once the combo reaches 3
export const MIN_W = 6;

export interface Tier { x: number; w: number; flavor: number; perfect: boolean }
export interface Order {
  name: string; brief: string;
  goal: number;                // tiers to stack (0 = endless)
  speed: number;               // starting slide speed (px/s)
  ramp: number;                // speed added per tier
  maxSpeed: number;
  width: number;               // starting width
  wobble?: boolean;            // speed surges and eases during each slide
}
export type Event = 'perfect' | 'trim' | 'miss' | 'grow' | 'goal';

export const ENDLESS: Order = { name: 'Endless Tower', brief: 'Stack as high as you can.', goal: 0, speed: 150, ramp: 6, maxSpeed: 430, width: BASE_W };
export const ORDERS: Order[] = [
  { name: 'Birthday Cake', brief: 'A gentle start: 10 tiers, nice and slow.', goal: 10, speed: 120, ramp: 3, maxSpeed: 200, width: BASE_W },
  { name: 'Wedding Tower', brief: 'A tall one. 18 tiers.', goal: 18, speed: 140, ramp: 4, maxSpeed: 260, width: BASE_W },
  { name: 'Jelly Wobble', brief: 'These tiers speed up and slow down as they slide.', goal: 12, speed: 150, ramp: 3, maxSpeed: 260, width: BASE_W, wobble: true },
  { name: 'Teeny Tiers', brief: 'Starts narrow. Every drop counts.', goal: 12, speed: 120, ramp: 4, maxSpeed: 240, width: 110 },
  { name: 'Speedy Bake', brief: 'The oven timer is ticking. Fast slides.', goal: 15, speed: 210, ramp: 5, maxSpeed: 320, width: BASE_W },
  { name: 'Grand Gâteau', brief: 'Everything at once. 25 tiers.', goal: 25, speed: 160, ramp: 5, maxSpeed: 320, width: 180, wobble: true },
];

export class Bake {
  stack: Tier[] = [];
  // the sliding tier
  x = 0; w = 0; dir = 1; t = 0;
  combo = 0; best = 0; perfects = 0;
  over = false; won = false;
  events: Event[] = [];
  /** The last trimmed-off piece, for the falling animation. */
  cut: { x: number; w: number; level: number } | null = null;

  constructor(public O: Order) {
    this.stack.push({ x: (W - O.width) / 2, w: O.width, flavor: 0, perfect: true });
    this.spawn();
  }

  get tiers() { return this.stack.length - 1; }
  get top() { return this.stack[this.stack.length - 1]; }
  get speed() {
    const base = Math.min(this.O.maxSpeed, this.O.speed + this.O.ramp * this.tiers);
    if (!this.O.wobble) return base;
    return base * (1 + 0.55 * Math.sin(this.t * 3.1));
  }
  /** Slide range: from fully clear of the cake on one side to fully clear on the other. */
  private range() { const t = this.top; return { lo: Math.min(-this.w * 0.35, t.x - this.w - 8), hi: Math.max(W - this.w * 0.65, t.x + t.w + 8) }; }

  private spawn() {
    const top = this.top;
    this.w = top.w;
    // alternate sides
    this.dir = this.tiers % 2 === 0 ? 1 : -1;
    const r = this.range();
    this.x = this.dir > 0 ? r.lo : r.hi;
    this.t = 0;
  }

  step(dt: number) {
    if (this.over) return;
    this.t += dt;
    this.x += this.dir * this.speed * dt;
    const r = this.range();
    if (this.x < r.lo) { this.x = r.lo + (r.lo - this.x); this.dir = 1; }
    if (this.x > r.hi) { this.x = r.hi - (this.x - r.hi); this.dir = -1; }
  }

  drop() {
    if (this.over) return;
    const top = this.top;
    const lo = Math.max(this.x, top.x), hi = Math.min(this.x + this.w, top.x + top.w);
    const overlap = hi - lo;
    this.cut = null;
    if (overlap <= 0) {
      this.cut = { x: this.x, w: this.w, level: this.stack.length };
      this.over = true; this.events.push('miss');
      return;
    }
    const flavor = (this.stack.length) % 4;
    if (Math.abs(this.x - top.x) <= PERFECT && Math.abs(this.w - top.w) < 0.5) {
      this.combo++; this.perfects++;
      let w = top.w, x = top.x;
      if (this.combo >= 3) {
        const grow = Math.min(GROW, this.O.width - w);
        if (grow > 0) { w += grow; x -= grow / 2; this.events.push('grow'); }
      }
      this.stack.push({ x, w, flavor, perfect: true });
      this.events.push('perfect');
    } else {
      this.combo = 0;
      // the part hanging over the edge falls away
      const cutX = this.x < top.x ? this.x : hi;
      this.cut = { x: cutX, w: this.w - overlap, level: this.stack.length };
      this.stack.push({ x: lo, w: overlap, flavor, perfect: false });
      this.events.push('trim');
    }
    this.best = Math.max(this.best, this.combo);
    if (this.top.w < MIN_W) { this.over = true; this.events.push('miss'); return; }
    if (this.O.goal && this.tiers >= this.O.goal) { this.over = true; this.won = true; this.events.push('goal'); return; }
    this.spawn();
  }

  drain() { const e = this.events; this.events = []; return e; }
}

/** Stars for an order: finish, plus a share of perfect drops. */
export function starsFor(O: Order, b: Bake) {
  if (!b.won) return 0;
  return 1 + (b.perfects >= Math.ceil(O.goal * 0.3) ? 1 : 0) + (b.perfects >= Math.ceil(O.goal * 0.6) ? 1 : 0);
}
