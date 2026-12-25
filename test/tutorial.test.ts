import { expect, it } from 'vitest';
import { type Action, type Game, apply, costOf, hourOf, inSun, legalActions, newGame, problem, shadowMap } from '../src/rules.ts';
import { LESSONS, LESSON_GARDEN, RIVAL_MOVES, fits } from '../src/tutorial.ts';

/** Plays the lessons as asked and returns the garden as each one opens. */
function playThrough() {
  const rival = [...RIVAL_MOVES], seen: Game[] = [];
  let g = newGame(2, LESSON_GARDEN);
  for (const { title, want } of LESSONS) {
    while (g.turn === 1 && rival.length) g = apply(g, rival.shift()!);
    expect(g.turn, title).toBe(0);
    seen.push(g);
    if (want.type === 'next' || want.type === 'done' || want.type === 'peek') continue;
    const a = legalActions(g).find(x => fits(want, x)) as Action;
    expect(a, title).toBeDefined();
    expect(problem(g, a), title).toBeNull();
    g = apply(g, a);
  }
  expect(rival).toEqual([]);
  return (title: string) => seen[LESSONS.findIndex(l => l.title === title)];
}

it('the tutorial can be finished and its text matches the garden', () => {
  const when = playThrough();
  const mine = (g: Game, k: 'light' | 'petals') => g.gains.filter(w => w.owner === 0).map(w => w[k]).sort();
  expect(hourOf(when('Watch the shadows'))).toBe(0);
  expect(mine(when('You gathered 3 light'), 'light')).toEqual([1, 2]);
  expect(mine(when('You earned 3 petals'), 'petals')).toEqual([0, 3]);
  expect(when('You earned 3 petals').petals[0]).toBe(3);

  const shade = when('Your seedling is in the shade'), want = LESSONS.find(l => l.strip)!.want as { type: 'grow'; at: number };
  const s = shadowMap(shade, hourOf(shade));
  expect(inSun(shade, s, want.at, 1)).toBe(false);
  expect(inSun(shade, s, want.at, 2)).toBe(true);
  // It is the rival's plant that shades it, not a terrace or one of ours.
  const without = { ...shade, plants: shade.plants.map(p => p?.owner === 1 ? null : p) };
  expect(inSun(without, shadowMap(without, hourOf(shade)), want.at, 1)).toBe(true);

  const last = when('Spread out');
  expect(legalActions(last).filter(a => a.type === 'sow').length).toBeGreaterThan(5);
  expect(costOf(last, { type: 'sow', at: 0 })).toBeLessThanOrEqual(last.light[0]);
});
