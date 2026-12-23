// Plays computer against computer to check that levels, seats and gardens are fair.
import { choose, type Level } from '../src/ai.ts';
import { GARDENS, apply, finalScore, newGame, winners } from '../src/rules.ts';

function play(levels: Level[], garden: string, days = 3) {
  let g = newGame(levels.length, garden, days), acts: Record<string, number> = {};
  while (g.phase !== 'over') {
    // A little noise in the opening keeps the games from repeating.
    const a = choose(g, g.phase === 'plant' && Math.random() < 0.6 ? 'normal' : levels[g.turn]);
    if (g.phase === 'play') acts[a.type] = (acts[a.type] ?? 0) + 1;
    g = apply(g, a);
  }
  return { g, acts };
}
const N = Number(process.argv[2] ?? 60);
for (const { id } of GARDENS) for (const lv of [['hard', 'hard'], ['normal', 'normal', 'normal'], ['normal', 'normal', 'normal', 'normal'], ['normal', 'easy'], ['easy', 'normal'], ['hard', 'normal'], ['normal', 'hard']] as Level[][]) {
  const wins = lv.map(() => 0), pts = lv.map(() => 0), acts: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const r = play(lv, id);
    const w = winners(r.g); w.forEach(x => wins[x] += 1 / w.length);
    pts.forEach((_, p) => pts[p] += finalScore(r.g, p) / N);
    for (const k in r.acts) acts[k] = (acts[k] ?? 0) + r.acts[k] / N;
  }
  console.log(id.padEnd(6), lv.join(' v ').padEnd(34), 'win%', wins.map(w => Math.round(w / N * 100)).join('/').padEnd(12),
    'pts', pts.map(p => p.toFixed(0)).join('/').padEnd(12), Object.entries(acts).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' '));
}
