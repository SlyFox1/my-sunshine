import {
  type Action, type Game, HOURS, LIGHT_PER_PETAL, apply, harvest, hoursLeft, legalActions,
} from './rules.ts';

export type Level = 'easy' | 'normal' | 'hard';
const STYLE: Record<Level, { ahead: number; rivals: number; wobble: number }> = {
  easy: { ahead: 3, rivals: 0, wobble: 5 },
  normal: { ahead: 5, rivals: 0, wobble: 3 },
  hard: { ahead: 15, rivals: 0.35, wobble: 0.2 },
};

/** How good the garden looks for `me` if nobody touched it again. */
function outlook(g: Game, me: number, ahead: number, rivals: number): number {
  const left = hoursLeft(g);
  const last = Math.min(ahead - 1, left);
  // Light is worth less as the time to turn it into flowers runs out.
  const worth = (h: number) => 1 / LIGHT_PER_PETAL + 1.5 * h / 14;
  const score = g.petals.map((p, i) => p + g.light[i] * worth(left));
  const byHour = new Map<number, number[][]>();
  for (let k = 0; k <= last; k++) {
    const hour = (g.time + k) % HOURS.length;
    let sum = byHour.get(hour);
    if (!sum) {
      const s = g.petals.map(() => [0, 0]);
      for (const w of harvest(g, hour)) { s[w.owner][0] += w.light; s[w.owner][1] += w.petals; }
      byHour.set(hour, sum = s);
    }
    sum.forEach(([l, p], i) => { score[i] += l * worth(left - k) + p; });
  }
  const others = score.filter((_, i) => i !== me);
  return score[me] - rivals * Math.max(...others);
}

/** Picks one action. Call again until it returns `end`. */
export function choose(g: Game, level: Level, random: () => number = Math.random): Action {
  const s = STYLE[level], me = g.turn;
  let best: Action | null = null, top = -Infinity;
  for (const a of legalActions(g)) {
    // Judge "end" by the garden as it stands, before the hour is harvested.
    const after = a.type === 'end' ? g : apply(g, a);
    const v = outlook(after, me, s.ahead, s.rivals) + random() * s.wobble + (a.type === 'end' ? 0.05 : 0);
    if (v > top) { top = v; best = a; }
  }
  return best!;
}
