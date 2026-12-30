import { describe, expect, it } from 'vitest';
import { Bake, BASE_W, ENDLESS, TOWER, WIDER } from '../src/engine';

const seeded = (n: number) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), n | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Put three of one flavor down, `off` px from the middle, on a cake of width w. */
function three(f: number, w = 120, off = 0) {
  const b = new Bake(TOWER, seeded(5));
  b.stack[0] = { x: 120, w, flavor: 0, perfect: true };
  for (let i = 0; i < 3; i++) { b.flavor = f; b.w = b.top.w; b.x = b.top.x + off; b.drop(); }
  return b;
}
/** Someone playing by eye: taps `err` px off on average, more at speed. `plan` picks the flavor. */
export function player(seed: number, err: number, plan: 'never' | 'random' | 'match') {
  const r = seeded(seed), b = new Bake(TOWER, seeded(seed + 999)), g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(6.283 * r());
  while (!b.over && b.tiers < 400) {
    if (plan === 'random' && r() < 0.5) b.swap();
    if (plan === 'match') { const want = (f: number) => (b.tiers && f === b.top.flavor && !b.top.treat ? 2 + b.run : f === b.next ? 1 : 0); if (want(b.spare) > want(b.flavor)) b.swap(); }
    b.x = b.top.x + g() * err * (0.5 + b.speed / 330); b.drop();
  }
  return b;
}
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

describe('Flavor Tower', () => {
  it('swapping trades the sliding tier with the spare plate, and the other modes have no plates', () => {
    const b = new Bake(TOWER, seeded(2)), a = b.flavor, c = b.spare, x = b.x;
    expect(a).not.toBe(c);
    expect(b.swap()).toBe(true); expect([b.flavor, b.spare]).toEqual([c, a]); expect(b.x).toBe(x);
    const e = new Bake(ENDLESS); expect(e.swap()).toBe(false);
    for (let i = 0; i < 9; i++) { e.x = e.top.x; e.drop(); }
    expect(e.treats).toBe(0); expect(e.stack.map(t => t.flavor)).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0, 1]);
  });
  it('three of a kind make a treat, once each', () => {
    const b = three(1); expect(b.treats).toBe(1); expect(b.drain()).toContain('treat'); expect(b.run).toBe(0);
    b.flavor = 1; b.x = b.top.x; b.drop(); expect(b.treats).toBe(1); expect(b.run).toBe(1);
  });
  it('strawberry widens the cake, never past its starting size', () => {
    expect(three(1, 80).top.w).toBeGreaterThanOrEqual(80 + WIDER);
    expect(three(1, 190).top.w).toBe(BASE_W);
  });
  it('chocolate saves one bad drop but not a complete miss', () => {
    const b = three(2); expect(b.saves).toBe(1); const w = b.top.w;
    b.flavor = 1; b.x = b.top.x + 50; b.drop(); expect(b.top.w).toBe(w); expect(b.saves).toBe(0); expect(b.combo).toBe(0); expect(b.drain()).toContain('saved');
    const m = three(2); m.x = m.top.x + m.top.w + 5; m.drop(); expect(m.over).toBe(true);
  });
  it('lime halves the speed for six tiers', () => {
    const m = three(3), fast = m.O.speed + m.O.ramp * m.tiers; expect(m.speed).toBeCloseTo(fast / 2, 5);
    for (let i = 0; i < 6; i++) { m.flavor = 1 + (i % 2); m.x = m.top.x; m.drop(); } expect(m.speed).toBeGreaterThan(fast * 0.9);
  });
  it('choosing flavors matters: matching beats not swapping by a clear margin, for shaky and steady hands', () => {
    for (const err of [6, 9, 14]) {
      const s = Array.from({ length: 400 }, (_, i) => i + 1), h = (p: 'never' | 'random' | 'match') => med(s.map(i => player(i, err, p).tiers));
      const [n, r, m] = [h('never'), h('random'), h('match')]; console.log(`aim ±${err}px: never swap ${n}, random ${r}, match ${m} tiers`);
      expect(m).toBeGreaterThan(n * 1.2);
    }
  });
});
