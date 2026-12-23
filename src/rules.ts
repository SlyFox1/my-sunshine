// The whole game as pure functions over plain JSON.
// Nothing here touches the screen, the clock or randomness, so the same file
// can later run on a server to referee online games.

export const SIZE = 7;
export const MAX_HEIGHT = 4;
export const LIGHT_CAP = 14;
export const START_LIGHT = 4;
export const SOW_COST = 2;
export const BLOOM_COST = 2;
export const SOW_REACH = 2;
/** Light needed to reach a height. Index = new height. */
export const GROW_COST = [0, 0, 2, 3, 5];
/** Petals a flower earns each hour it stands in sunlight. Index = height. */
export const PETALS = [0, 0, 1, 2, 4];
export const LIGHT_PER_PETAL = 3;

export interface Hour { name: string; dx: number; dy: number; drop: number }
/** The sun rises on the left, passes behind the back wall and sets on the right.
 *  dx, dy: which way shadows fall. drop: how many levels they lose per tile. */
export const HOURS: Hour[] = [
  { name: 'Dawn', dx: 1, dy: 0, drop: 1 },
  { name: 'Morning', dx: 1, dy: 1, drop: 2 },
  { name: 'Noon', dx: 0, dy: 1, drop: 3 },
  { name: 'Afternoon', dx: -1, dy: 1, drop: 2 },
  { name: 'Dusk', dx: -1, dy: 0, drop: 1 },
];

export interface Garden { id: string; name: string; rows: string[] }
/** 0-2: terrace level. a-c: the same levels with rich soil. w: water. */
export const GARDENS: Garden[] = [
  { id: 'steps', name: 'The Steps', rows: ['2211122', '21a1a12', '1100011', '10awa01', '1100011', '01b0b10', '0010100'] },
  { id: 'hills', name: 'Twin Hills', rows: ['0110110', '1221221', '12c0c21', '011w110', 'a00w00a', '0100010', '11a0a11'] },
  { id: 'pool', name: 'Sunken Pool', rows: ['2111112', '1100011', '10awa01', '1bwwwb1', '10awa01', '1100011', '111b111'] },
];

export interface Tile { level: number; rich: boolean; water: boolean }
const tileCache = new Map<string, Tile[]>();
export function tilesOf(gardenId: string): Tile[] {
  let t = tileCache.get(gardenId);
  if (!t) {
    const g = GARDENS.find(x => x.id === gardenId);
    if (!g) throw new Error(`Unknown garden ${gardenId}`);
    t = [...g.rows.join('')].map(c => ({
      water: c === 'w',
      rich: 'abc'.includes(c),
      level: c === 'w' ? 0 : 'abc'.includes(c) ? 'abc'.indexOf(c) : Number(c),
    }));
    tileCache.set(gardenId, t);
  }
  return t;
}

export interface Plant { owner: number; height: number; flower: boolean; /** already acted this hour */ used: boolean }
export interface Gain { at: number; owner: number; light: number; petals: number }
export interface Game {
  version: 1;
  garden: string;
  days: number;
  players: number;
  plants: (Plant | null)[];
  light: number[];
  petals: number[];
  phase: 'plant' | 'play' | 'over';
  /** Hours since the game began. */
  time: number;
  /** Turns taken in the current phase or hour. */
  step: number;
  turn: number;
  /** What the last finished hour gave, for the interface to show. */
  gains: Gain[];
}
export type Action =
  | { type: 'sow' | 'grow' | 'bloom' | 'clear'; at: number }
  | { type: 'end' };

export function newGame(players: number, garden = 'steps', days = 3): Game {
  if (players < 2 || players > 4) throw new Error('2 to 4 players');
  tilesOf(garden);
  return {
    version: 1, garden, days, players,
    plants: Array(SIZE * SIZE).fill(null),
    light: Array(players).fill(START_LIGHT), petals: Array(players).fill(0),
    phase: 'plant', time: 0, step: 0, turn: 0, gains: [],
  };
}

export const hourOf = (g: Game) => g.time % HOURS.length;
export const dayOf = (g: Game) => Math.min(g.days, Math.floor(g.time / HOURS.length) + 1);
/** Hours still to come after this one. */
export const hoursLeft = (g: Game) => g.days * HOURS.length - g.time - 1;

/** Height the shadow reaches above each tile, from the taller of ground and plants. */
export function shadowMap(g: Pick<Game, 'garden' | 'plants'>, hour: number): number[] {
  const { dx, dy, drop } = HOURS[hour];
  const tiles = tilesOf(g.garden);
  const out = Array(SIZE * SIZE).fill(-1);
  for (let i = 0; i < out.length; i++) {
    let x = i % SIZE + dx, y = Math.floor(i / SIZE) + dy;
    let top = tiles[i].level + (g.plants[i]?.height ?? 0) - drop;
    while (top > 0 && x >= 0 && x < SIZE && y < SIZE) {
      const j = y * SIZE + x;
      if (top > out[j]) out[j] = top;
      x += dx; y += dy; top -= drop;
    }
  }
  return out;
}
/** Would something this tall on this tile stand in the sun? */
export const inSun = (g: Pick<Game, 'garden'>, shadows: number[], at: number, height: number) =>
  shadows[at] < tilesOf(g.garden)[at].level + height;

export function harvest(g: Game, hour: number): Gain[] {
  const shadows = shadowMap(g, hour);
  const tiles = tilesOf(g.garden);
  const out: Gain[] = [];
  g.plants.forEach((p, at) => {
    if (!p || !inSun(g, shadows, at, p.height)) return;
    out.push(p.flower
      ? { at, owner: p.owner, light: 0, petals: PETALS[p.height] + (tiles[at].rich ? 1 : 0) }
      : { at, owner: p.owner, light: p.height, petals: 0 });
  });
  return out;
}

export const distance = (a: number, b: number) =>
  Math.max(Math.abs(a % SIZE - b % SIZE), Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)));

/** Flowers of any colour touching a tile. A new bloom earns a petal for each. */
export const neighbourFlowers = (g: Game, at: number) =>
  g.plants.filter((p, i) => p?.flower && i !== at && distance(i, at) === 1).length;

export const costOf = (g: Game, a: Action): number =>
  g.phase !== 'play' || a.type === 'end' || a.type === 'clear' ? 0
    : a.type === 'sow' ? SOW_COST
      : a.type === 'bloom' ? BLOOM_COST
        : GROW_COST[(g.plants[a.at]?.height ?? 0) + 1] ?? 0;

/** Why an action is not allowed, or null if it is. */
export function problem(g: Game, a: Action): string | null {
  const me = g.turn;
  if (g.phase === 'over') return 'The game is over';
  if (a.type === 'end') return g.phase === 'plant' ? 'Choose a tile for your seedling' : null;
  if (!Number.isInteger(a.at) || a.at < 0 || a.at >= SIZE * SIZE) return 'Not a tile';
  const p = g.plants[a.at];
  if (a.type === 'sow') {
    if (tilesOf(g.garden)[a.at].water) return 'Nothing grows on water';
    if (p) return 'Something already grows here';
    if (g.phase === 'plant') return null;
    if (!g.plants.some((q, i) => q?.owner === me && distance(i, a.at) <= SOW_REACH)) return 'Too far from your plants';
  } else {
    if (g.phase === 'plant') return 'Choose a tile for your seedling';
    if (!p || p.owner !== me) return 'Not your plant';
    if (a.type !== 'clear') {
      if (p.flower) return 'Already in flower';
      if (p.used) return 'Rests until next hour';
      if (a.type === 'grow' && p.height >= MAX_HEIGHT) return 'Fully grown';
      if (a.type === 'bloom' && p.height < 2) return 'Must be height 2 or more';
    }
  }
  const cost = costOf(g, a);
  return cost > g.light[me] ? `Needs ${cost} light` : null;
}

/** Everyone has acted: the sun shines, then moves on. */
function finishHour(g: Game) {
  g.gains = harvest(g, hourOf(g));
  for (const w of g.gains) {
    g.light[w.owner] = Math.min(LIGHT_CAP, g.light[w.owner] + w.light);
    g.petals[w.owner] += w.petals;
  }
  if (hoursLeft(g) === 0) { g.phase = 'over'; return; }
  for (const p of g.plants) if (p) p.used = false;
  g.time++;
  g.step = 0;
  g.turn = g.time % g.players;
}

export function apply(before: Game, a: Action): Game {
  const why = problem(before, a);
  if (why) throw new Error(why);
  const g: Game = {
    ...before, light: [...before.light], petals: [...before.petals],
    plants: before.plants.map(p => p && { ...p }),
  };
  const me = g.turn;
  if (a.type !== 'end') g.light[me] -= costOf(before, a);
  switch (a.type) {
    case 'sow':
      g.plants[a.at] = { owner: me, height: 1, flower: false, used: true };
      if (g.phase === 'plant') {
        // Two seedlings each, in snake order: 0 1 2 2 1 0.
        const n = g.players;
        g.step++;
        if (g.step === n * 2) { g.phase = 'play'; g.step = 0; g.turn = 0; for (const p of g.plants) if (p) p.used = false; }
        else g.turn = g.step < n ? g.step : n * 2 - 1 - g.step;
      }
      break;
    case 'grow': { const p = g.plants[a.at]!; p.height++; p.used = true; break; }
    case 'bloom': {
      const p = g.plants[a.at]!;
      g.petals[me] += neighbourFlowers(before, a.at);
      p.flower = true; p.used = true;
      break;
    }
    case 'clear': g.plants[a.at] = null; break;
    case 'end':
      g.step++;
      if (g.step < g.players) g.turn = (g.turn + 1) % g.players;
      else finishHour(g);
  }
  return g;
}

export function legalActions(g: Game): Action[] {
  const out: Action[] = [];
  for (let at = 0; at < SIZE * SIZE; at++)
    for (const type of ['sow', 'grow', 'bloom', 'clear'] as const)
      if (!problem(g, { type, at })) out.push({ type, at });
  if (!problem(g, { type: 'end' })) out.push({ type: 'end' });
  return out;
}

export const finalScore = (g: Game, player: number) =>
  g.petals[player] + Math.floor(g.light[player] / LIGHT_PER_PETAL);

export function winners(g: Game): number[] {
  const s = g.petals.map((_, i) => finalScore(g, i));
  const best = Math.max(...s);
  return s.flatMap((v, i) => v === best ? [i] : []);
}
