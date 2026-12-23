import { describe, expect, it } from 'vitest';
import { choose } from '../src/ai.ts';
import {
  GARDENS, LIGHT_CAP, SIZE, type Game, apply, distance, finalScore, harvest, inSun, legalActions,
  newGame, problem, shadowMap, tilesOf, winners,
} from '../src/rules.ts';

const at = (x: number, y: number) => y * SIZE + x;
const plant = (owner: number, height: number, flower = false) => ({ owner, height, flower, used: false });
/** A game in play on ground we choose, so terrain does not get in the way. */
function field(plants: Record<number, ReturnType<typeof plant>>, over: Partial<Game> = {}): Game {
  const g = newGame(2, 'steps');
  g.phase = 'play';
  for (const k in plants) g.plants[k] = plants[k];
  return { ...g, light: [10, 10], ...over };
}

describe('gardens', () => {
  it.each(GARDENS)('$name is 7 by 7 and the same on both sides', ({ rows }) => {
    expect(rows).toHaveLength(SIZE);
    for (const r of rows) {
      expect(r).toMatch(/^[012abcw]{7}$/);
      expect([...r].reverse().join('')).toBe(r);
    }
  });
});

describe('shadows', () => {
  // Row 3 of The Steps is level 1, 0, rich 0, water, rich 0, 0, 1.
  it('fall right at dawn, one level lower each tile', () => {
    const s = shadowMap(field({ [at(1, 3)]: plant(0, 4) }), 0);
    expect([2, 3, 4, 5].map(x => s[at(x, 3)])).toEqual([3, 2, 1, -1]);
  });
  it('fall left at dusk and toward the viewer at noon', () => {
    const g = field({ [at(5, 3)]: plant(0, 4) });
    expect(shadowMap(g, 4)[at(4, 3)]).toBe(3);
    expect(shadowMap(g, 2)[at(5, 4)]).toBe(1);
    expect(shadowMap(g, 2)[at(5, 5)]).toBe(-1);
  });
  it('cover plants up to their own height, and taller ones escape', () => {
    const g = field({ [at(1, 3)]: plant(0, 3) });
    const s = shadowMap(g, 0);
    expect(inSun(g, s, at(2, 3), 2)).toBe(false);
    expect(inSun(g, s, at(2, 3), 3)).toBe(true);
  });
  it('do not leave the board', () => {
    const s = shadowMap(field({ [at(6, 3)]: plant(0, 4) }), 0);
    expect(s[at(0, 4)]).toBe(-1);
  });
});

describe('harvest', () => {
  it('gives light to plants and petals to flowers, with one more on rich soil', () => {
    const w = harvest(field({ [at(2, 3)]: plant(0, 3, true), [at(5, 5)]: plant(1, 2) }), 2);
    expect(w).toContainEqual({ at: at(2, 3), owner: 0, light: 0, petals: 3 });
    expect(w).toContainEqual({ at: at(5, 5), owner: 1, light: 2, petals: 0 });
  });
  it('never stores more light than the cap', () => {
    let g = field({ [at(0, 0)]: plant(0, 4) }, { light: [LIGHT_CAP, 0] });
    g = apply(apply(g, { type: 'end' }), { type: 'end' });
    expect(g.light[0]).toBe(LIGHT_CAP);
  });
});

describe('turns', () => {
  it('places two seedlings each in snake order, then starts', () => {
    let g = newGame(3);
    const order: number[] = [];
    for (let i = 0; i < 6; i++) { order.push(g.turn); g = apply(g, { type: 'sow', at: i }); }
    expect(order).toEqual([0, 1, 2, 2, 1, 0]);
    expect(g.phase).toBe('play');
    expect(g.turn).toBe(0);
  });
  it('passes the first turn on each hour', () => {
    let g = field({ [at(0, 0)]: plant(0, 1), [at(6, 6)]: plant(1, 1) });
    g = apply(apply(g, { type: 'end' }), { type: 'end' });
    expect([g.time, g.turn]).toEqual([1, 1]);
  });
  it('leaves the state it was given untouched', () => {
    const g = field({ [at(0, 0)]: plant(0, 1) }), copy = structuredClone(g);
    apply(g, { type: 'grow', at: at(0, 0) });
    expect(g).toEqual(copy);
  });
});

describe('limits', () => {
  const g = field({ [at(0, 0)]: plant(0, 1), [at(6, 0)]: plant(1, 2) });
  it('explains what is not allowed', () => {
    expect(problem(g, { type: 'sow', at: at(3, 3) })).toMatch(/water/);
    expect(problem(g, { type: 'sow', at: at(3, 0) })).toMatch(/far/);
    expect(problem(g, { type: 'grow', at: at(6, 0) })).toMatch(/Not your/);
    expect(problem(g, { type: 'bloom', at: at(0, 0) })).toMatch(/height 2/);
    expect(problem(g, { type: 'sow', at: -1 })).toBe('Not a tile');
    expect(problem({ ...g, light: [1, 0] }, { type: 'sow', at: 1 })).toBe('Needs 2 light');
    expect(() => apply(g, { type: 'grow', at: at(6, 0) })).toThrow();
  });
  it('lets a plant act once an hour', () => {
    expect(problem(apply(g, { type: 'grow', at: 0 }), { type: 'grow', at: 0 })).toMatch(/Rests/);
  });
  it('pays a petal for each neighbouring flower on blooming', () => {
    const h = field({ [at(1, 1)]: plant(0, 2), [at(1, 2)]: plant(1, 2, true), [at(2, 2)]: plant(0, 2, true), [at(3, 1)]: plant(0, 2, true) });
    expect(apply(h, { type: 'bloom', at: at(1, 1) }).petals).toEqual([2, 0]);
  });
});

describe('whole games', () => {
  it.each([[2, 'steps'], [3, 'hills'], [4, 'pool']] as const)('%i computers finish on %s', (n, garden) => {
    let g = newGame(n, garden, 2), steps = 0;
    while (g.phase !== 'over') {
      const a = choose(g, 'normal', () => 0.5);
      expect(problem(g, a)).toBeNull();
      g = apply(g, a);
      expect(++steps).toBeLessThan(2000);
      expect(Math.min(...g.light)).toBeGreaterThanOrEqual(0);
    }
    expect(g.time).toBe(9);
    expect(legalActions(g)).toEqual([]);
    expect(finalScore(g, winners(g)[0])).toBeGreaterThan(20);
    g.plants.forEach((p, i) => p && expect(tilesOf(garden)[i].water).toBe(false));
  });
  it('shares a tie', () => {
    expect(winners(field({}, { petals: [4, 4], light: [0, 2] }))).toEqual([0, 1]);
  });
  it('measures distance like a chess king', () => expect(distance(at(0, 0), at(2, 1))).toBe(2));
});
