// The guided first game. It runs on the real rules, with every move of the
// rival fixed in advance, so each lesson always shows what its text says.
// test/tutorial.test.ts plays it through and checks the numbers in the text.
import { type Action, BLOOM_COST, LIGHT_PER_PETAL, SIZE, SOW_REACH, START_LIGHT } from './rules.ts';

const at = (x: number, y: number) => y * SIZE + x;
const STAR = at(2, 3), SMALL = at(5, 5), RIVAL = at(6, 4), RIVAL_2 = at(5, 0);

/** What the player has to do to move on. `sow` with no tile allows any legal one. */
export type Want =
  | { type: 'next' }
  | { type: 'done' }
  | { type: 'peek'; hour: number }
  | { type: 'sow'; at?: number }
  | { type: 'grow' | 'bloom'; at: number }
  | { type: 'end' };
export interface Lesson {
  title: string;
  text: string;
  /** The instruction. For a plant: first how to pick it, then what to press. */
  ask?: string;
  then?: string;
  /** Show the sun and shade strip once the tile is picked. */
  strip?: boolean;
  want: Want;
}

export const LESSON_GARDEN = 'steps';

export const LESSONS: Lesson[] = [
  { title: 'Win with petals', want: { type: 'next' },
    text: 'You are Poppy, in red. Grow plants, turn them into flowers, and keep them in the sun. Flowers in the sun earn petals, and the most petals wins.' },
  { title: 'Plant your first seedling', want: { type: 'sow', at: STAR },
    text: 'Rich brown soil is a great spot. A flower here earns an extra petal.',
    ask: 'Tap the glowing tile.', then: 'Now plant your seedling.' },
  { title: 'Plant one more', want: { type: 'sow', at: SMALL },
    text: 'Your rival, Sunflower, has planted two seedlings. You get a second one too.',
    ask: 'Tap the glowing tile.', then: 'Now plant your seedling.' },
  { title: 'Watch the shadows', want: { type: 'peek', hour: 2 },
    text: 'It is dawn. The sun is low on the left, so shadows are long and fall to the right. Darkened tiles are in the shade.',
    ask: 'Tap Noon, under the garden, to look ahead.' },
  { title: 'Noon shadows are short', want: { type: 'next' },
    text: 'The sun moves every hour, and the shadows move with it. You can tap any hour, at any time, to see where its shadows will fall.' },
  { title: 'Grow taller', want: { type: 'grow', at: STAR },
    text: `You have ${START_LIGHT} light to spend. It is shown beside the little sun at the top. Tall plants gather more light and rise above shadows.`,
    ask: 'Tap your glowing plant.', then: 'Now grow it.' },
  { title: 'Let the sun shine', want: { type: 'end' },
    text: 'When everyone has taken a turn, the sun shines on the garden. Then the next hour begins.',
    ask: 'Tap End turn.' },
  { title: 'You gathered 3 light', want: { type: 'grow', at: STAR },
    text: 'A plant in the sun gives light equal to its height: 2 from your taller plant and 1 from your seedling. Spend it to grow again.',
    ask: 'Tap your glowing plant.', then: 'Now grow it.' },
  { title: 'One move per plant', want: { type: 'end' },
    text: 'Each plant can grow or bloom once an hour, so this one needs to rest.',
    ask: 'Tap End turn.' },
  { title: 'Time to bloom', want: { type: 'bloom', at: STAR },
    text: `Any plant of height 2 or more can bloom for ${BLOOM_COST} light. A flower stops growing and gathering light. It earns petals instead.`,
    ask: 'Tap your tall plant.', then: 'Now make it bloom.' },
  { title: 'Your first flower', want: { type: 'end' },
    text: 'It will earn petals every hour that it stands in the sun.',
    ask: 'Tap End turn.' },
  { title: 'You earned 3 petals', want: { type: 'next' },
    text: 'Taller flowers earn more: 2 petals at height 3, and the rich soil added 1. That is how you win.' },
  { title: 'Your seedling is in the shade', want: { type: 'grow', at: SMALL }, strip: true,
    text: 'Sunflower has grown tall, and its shadow has put your seedling to sleep. In the shade it gathers nothing.',
    ask: 'Tap your sleeping seedling.', then: 'This row shows its sunny hours. Grow it above the shadow.' },
  { title: 'Awake again', want: { type: 'end' },
    text: 'Now it is taller than the shadow, so it will gather light this hour. Your tall plants can shade your rivals in the same way.',
    ask: 'Tap End turn.' },
  { title: 'Spread out', want: { type: 'sow' },
    text: `More plants mean more flowers later. You can plant up to ${SOW_REACH} tiles from any plant of yours, on any tile with a dot.`,
    ask: 'Tap any dotted tile you like.', then: 'Plant here, or tap another dot.' },
  { title: 'You know how to play!', want: { type: 'done' },
    text: `A few last tips. Bloom early enough for your flowers to enjoy some sunny hours before the last day ends. And blooming beside other flowers earns a bonus petal for each one. At the end, every ${LIGHT_PER_PETAL} spare light becomes a petal.` },
];

/** Everything the rival does, in order. */
export const RIVAL_MOVES: Action[] = [
  { type: 'sow', at: RIVAL }, { type: 'sow', at: RIVAL_2 },
  { type: 'grow', at: RIVAL }, { type: 'end' },
  { type: 'grow', at: RIVAL }, { type: 'end' },
  { type: 'bloom', at: RIVAL }, { type: 'end' },
  { type: 'end' },
];

/** Is this the move the lesson is asking for? */
export const fits = (w: Want, a: Action) =>
  w.type === a.type && (a.type === 'end' || !('at' in w) || w.at === undefined || w.at === a.at);
