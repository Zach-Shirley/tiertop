import { describe, expect, it } from 'vitest';
import { Bake, BASE_W, ENDLESS, GROW, ORDERS, PERFECT, W, starsFor } from '../src/engine';

/** Slide until the tier sits at `x` (within one small step), then drop. */
function dropAt(b: Bake, x: number) {
  for (let i = 0; i < 20000; i++) {
    if (Math.abs(b.x - x) < 1.5) break;
    b.step(1 / 600);
  }
  b.drop();
}

describe('stacking', () => {
  it('a perfect drop keeps the full width', () => {
    const b = new Bake(ENDLESS);
    dropAt(b, b.top.x);
    expect(b.tiers).toBe(1);
    expect(b.top.w).toBe(BASE_W);
    expect(b.drain()).toContain('perfect');
  });
  it('an off-centre drop trims the overhang and remembers the cut piece', () => {
    const b = new Bake(ENDLESS);
    const tx = b.top.x;
    dropAt(b, tx + 40);
    expect(b.top.w).toBeGreaterThan(BASE_W - 42);
    expect(b.top.w).toBeLessThan(BASE_W - 38);
    expect(Math.abs(b.top.x - (b.stack[0].x + 40))).toBeLessThan(2);
    expect(b.cut!.w).toBeCloseTo(BASE_W - b.top.w, 5);
    expect(b.drain()).toContain('trim');
    // the next tier is as wide as the trimmed one
    expect(b.w).toBe(b.top.w);
  });
  it('missing the cake entirely ends the order', () => {
    const b = new Bake(ENDLESS);
    b.x = b.top.x + b.top.w + 5;
    b.drop();
    expect(b.over).toBe(true);
    expect(b.won).toBe(false);
    expect(b.drain()).toContain('miss');
  });
  it('three perfect drops in a row start growing the tier back', () => {
    const b = new Bake(ENDLESS);
    dropAt(b, b.top.x + 30);           // trim first
    const w0 = b.top.w;
    for (let i = 0; i < 4; i++) dropAt(b, b.top.x);
    expect(b.combo).toBe(4);
    expect(b.top.w).toBeCloseTo(w0 + GROW * 2, 5);
    expect(b.drain()).toContain('grow');
  });
  it('the slide stays in range and alternates sides', () => {
    const b = new Bake(ENDLESS);
    expect(b.dir).toBe(1);
    let minX = 1e9, maxX = -1e9;
    for (let i = 0; i < 3000; i++) { b.step(1 / 120); minX = Math.min(minX, b.x); maxX = Math.max(maxX, b.x); }
    // it travels from fully clear of the cake on one side to fully clear on the other
    expect(minX + b.w).toBeLessThan(b.top.x);
    expect(maxX).toBeGreaterThan(b.top.x + b.top.w);
    expect(minX).toBeGreaterThanOrEqual(b.top.x - b.w - 8.5);
    dropAt(b, b.top.x);
    expect(b.dir).toBe(-1);
  });
  it('perfect means within a few pixels', () => {
    const b = new Bake(ENDLESS);
    b.x = b.top.x + PERFECT - 1; b.drop();
    expect(b.drain()).toContain('perfect');
    b.x = b.top.x + PERFECT + 3; b.drop();
    expect(b.drain()).toContain('trim');
  });
});

describe('orders', () => {
  for (const O of ORDERS) {
    it(`${O.name}: a steady hand finishes it`, () => {
      const b = new Bake(O);
      // drop a little off each time, like a decent player: alternate small errors
      let k = 0;
      while (!b.over) { dropAt(b, b.top.x + ((k++ % 3) - 1) * 2); }
      expect(b.won).toBe(true);
      expect(b.tiers).toBe(O.goal);
      expect(starsFor(O, b)).toBe(3);
    });
    it(`${O.name}: sloppy drops (12 px off) still get a long way`, () => {
      const b = new Bake(O);
      let k = 0;
      while (!b.over) dropAt(b, b.top.x + (k++ % 2 ? 12 : -12));
      // 12px off trims 12px a drop: starting widths allow at least 8 tiers
      expect(b.tiers).toBeGreaterThanOrEqual(Math.min(O.goal, 8));
    });
  }
  it('wobbly orders change speed during a slide', () => {
    const b = new Bake(ORDERS[2]);
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) { b.step(1 / 60); seen.add(Math.round(b.speed / 20)); }
    expect(seen.size).toBeGreaterThan(3);
  });
  it('endless speeds up with height but stays under the cap', () => {
    const b = new Bake(ENDLESS);
    const s0 = b.speed;
    for (let i = 0; i < 80; i++) dropAt(b, b.top.x);
    expect(b.speed).toBeGreaterThan(s0);
    expect(b.speed).toBeLessThanOrEqual(ENDLESS.maxSpeed);
  });
});
