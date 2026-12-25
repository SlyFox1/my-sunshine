// Draws the garden as SVG text. All artwork in the game is made here.
import {
  type Game, HOURS, SIZE, inSun, problem, shadowMap, tilesOf,
} from './rules.ts';

export const COLOURS = ['#ff5a4d', '#ffbe0b', '#9a5bea', '#18a9d0'];
export const FLOWERS = ['Poppy', 'Sunflower', 'Allium', 'Starlily'];
const INK = '#33203f';

export const SKIES = [
  { top: '#f58f7c', low: '#ffe3b3', far: '#dc9a98', near: '#ac7183', sun: '#fff0a8', x: 40, y: -40 },
  { top: '#69bfe8', low: '#e4f6e2', far: '#97cbbb', near: '#62a792', sun: '#fff3a0', x: 175, y: -112 },
  { top: '#2796dd', low: '#c2f0f4', far: '#74c1ab', near: '#409a83', sun: '#fffbd0', x: 350, y: -136 },
  { top: '#f0a934', low: '#fff0b8', far: '#dda558', near: '#b27d43', sun: '#fff6b8', x: 525, y: -112 },
  { top: '#54398c', low: '#f58f7c', far: '#93548c', near: '#5f3873', sun: '#ffc27a', x: 660, y: -40 },
];

const W = 100;
const petals = (n: number, d: string, fill: string) =>
  Array.from({ length: n }, (_, i) => `<path d="${d}" fill="${fill}" transform="rotate(${i * 360 / n})"/>`).join('');

/** A flower head around 0,0, about 20 units in radius. */
export function head(owner: number): string {
  const c = COLOURS[owner];
  return `<g stroke="${INK}" stroke-width="1.8" stroke-linejoin="round">${[
    () => `<path d="M-19-9Q-24 14 0 17 24 14 19-9 12-19 6-9 0-21-6-9-12-19-19-9Z" fill="${c}"/><path d="M-6-9Q-3 0 0 2 3 0 6-9" fill="none"/>`,
    () => petals(11, 'M-5-9Q-8-20 0-23 8-20 5-9Z', c) + '<circle r="12" fill="#9c5a2c"/>',
    () => petals(14, 'M-3-13Q-5-20 0-21 5-20 3-13Z', '#c79bff') + `<circle r="16" fill="${c}"/>`,
    () => petals(6, 'M-7-6Q-10-16 0-25 10-16 7-6Z', c) + '<circle r="10.5" fill="#eafaff"/>',
  ][owner]()}</g>`;
}
function face(awake: boolean, y: number, k: number, light: boolean) {
  const c = light ? '#fff' : INK;
  return `<g transform="translate(0 ${y}) scale(${k})" stroke="${c}" stroke-width="2" stroke-linecap="round" fill="none">${awake
    ? `<circle cx="-4.5" cy="-1" r="1.7" fill="${c}" stroke="none"/><circle cx="4.5" cy="-1" r="1.7" fill="${c}" stroke="none"/><path d="M-3 3.5Q0 6.5 3 3.5"/>`
    : '<path d="M-6.5-1Q-4.5 1-2.5-1M2.5-1Q4.5 1 6.5-1M-1.5 5H1.5"/>'}</g>`;
}
const LEAVES = [
  'M0 0Q10-14 21-9 15 3 0 0Z', // broad
  'M0 0Q5-16 19-17 20-3 0 0Z', // heart
  'M0 0Q14-18 15-27 3-20 0 0Z', // blade
  'M0 0Q12-8 24-3 12 5 0 0Z', // narrow
];

export function plant(owner: number, height: number, flower: boolean, awake: boolean, level: number): string {
  const top = -height * level, c = COLOURS[owner];
  const leaf = (y: number, flip: number, s = 1) =>
    `<path d="${LEAVES[owner]}" transform="translate(0 ${y}) scale(${flip * s} ${s})" fill="${flip > 0 ? '#2f9e5b' : '#24864f'}"/>`;
  let stems = '';
  for (let h = 1; h < height; h++) stems += leaf(-h * level + 10, 1, .95) + leaf(-h * level + 4, -1, .95);
  const k = .78 + height * .09;
  return `<ellipse rx="25" ry="10" cy="2" fill="${c}" stroke="${INK}" stroke-width="2"/><ellipse rx="17" ry="6" cy="1" fill="#6d3d2b"/>
    <g stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"><path d="M-2.5 1L-2 ${top + 8}H2L2.5 1Z" fill="#2f9e5b"/>${stems}${height === 1 ? leaf(-3, 1, .8) + leaf(-3, -1, .8) : ''}</g>
    ${flower ? `<g transform="translate(0 ${top}) scale(${k})">${head(owner)}${face(awake, owner ? 0 : 5, 1, owner === 1 || owner === 2)}</g>`
    : `<g transform="translate(0 ${top})"><path d="M-10 4Q-13-9 0-17 13-9 10 4 0 12-10 4Z" fill="#7ed07f" stroke="${INK}" stroke-width="1.8"/><path d="M-6-9Q0-6 6-9 4-13 0-17-4-13-6-9Z" fill="${c}" stroke="${INK}" stroke-width="1.5"/>${face(awake, 0, .85, false)}</g>`}`;
}

export interface View {
  hour: number;
  flat: boolean;
  selected: number | null;
  focus: number;
  /** Tile that just changed, to animate it. */
  fresh: number | null;
  /** Show where the person whose turn it is could plant. */
  hints: boolean;
  floats: boolean;
  /** Tile the tutorial points at. */
  glow: number | null;
}

export function describeTile(g: Game, i: number, shaded: boolean): string {
  const t = tilesOf(g.garden)[i], p = g.plants[i];
  const where = `Row ${Math.floor(i / SIZE) + 1}, column ${i % SIZE + 1}`;
  if (t.water) return `${where}: water`;
  const what = p ? `${FLOWERS[p.owner]} height ${p.height}${p.flower ? ', in flower' : ''}` : 'empty';
  return `${where}: ${what}, level ${t.level}${t.rich ? ', rich soil' : ''}, ${shaded ? 'in shade' : 'in sun'}`;
}

export function drawBoard(g: Game, v: View): string {
  const D = v.flat ? 92 : 74, E = v.flat ? 0 : 28, y0 = v.flat ? -98 : 0;
  const tiles = tilesOf(g.garden), shadows = shadowMap(g, v.hour), sky = SKIES[v.hour];
  const tops = ['#c5dc74', '#dbe88d', '#eff4ae'];
  let out = `<g aria-hidden="true"><circle cx="${sky.x}" cy="${sky.y}" r="74" fill="${sky.sun}" opacity=".3"/><circle cx="${sky.x}" cy="${sky.y}" r="50" fill="${sky.sun}" opacity=".45"/><circle cx="${sky.x}" cy="${sky.y}" r="33" fill="${sky.sun}"/>
    <path d="M-2400 1400V60Q-1500-90-760 10T-60-20 330-50 760-10 1500-30 2800 60V1400Z" fill="${sky.far}"/><path d="M-2400 1400V130Q-1300 0-500 110T190 30 820 90 1700 50 2800 130V1400Z" fill="${sky.near}"/>
    <path d="M-14 ${y0 + 20}H714V${y0 + SIZE * D + 34}Q350 ${y0 + SIZE * D + 60}-14 ${y0 + SIZE * D + 34}Z" fill="#20122c" opacity=".28"/></g>`;
  for (let y = 0; y < SIZE; y++) {
    let ground = '', plants = '';
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, t = tiles[i], p = g.plants[i];
      const py = y0 + y * D - t.level * E, h = p?.height ?? 1, lit = !t.water && inSun(g, shadows, i, h);
      const face = (y === SIZE - 1 ? 22 : 0) + t.level * E;
      const dim = !lit && !t.water || t.water && shadows[i] > 0;
      const open = v.hints && !p && !problem(g, { type: 'sow', at: i });
      ground += `<g data-at="${i}" id="tile-${i}" role="gridcell" tabindex="${i === v.focus ? 0 : -1}" aria-selected="${i === v.selected}" aria-label="${describeTile(g, i, dim)}${open ? ', you can plant here' : ''}">
        ${face ? `<path d="M${x * W} ${py + D}h${W}v${face}h-${W}Z" fill="#c67a4e"/><path d="M${x * W} ${py + D}h${W}v7h-${W}Z" fill="#e39a68"/>${t.level ? `<path d="M${x * W} ${py + D + 17}h${W}M${x * W + 34} ${py + D + 7}v10M${x * W + 70} ${py + D + 17}v11" stroke="#a45f3b" stroke-width="2"/>` : ''}` : ''}
        <rect x="${x * W}" y="${py}" width="${W}" height="${D}" fill="${t.water ? '#35bfd0' : tops[t.level]}" stroke="#7f9a4c" stroke-opacity=".5"/>
        ${t.water ? `<path d="M${x * W + 16} ${py + 24}q10-8 20 0t20 0M${x * W + 44} ${py + 50}q10-8 20 0t20 0" stroke="#c9f6f5" stroke-width="4" fill="none" stroke-linecap="round"/>` : ''}
        ${t.rich ? `<ellipse cx="${x * W + 50}" cy="${py + D / 2 + 2}" rx="42" ry="${D * .4}" fill="#8b5136"/><path d="M${x * W + 20} ${py + D / 2 - 6}h14M${x * W + 60} ${py + D / 2 - 14}h12M${x * W + 66} ${py + D / 2 + 14}h14M${x * W + 28} ${py + D / 2 + 16}h10" stroke="#b9774f" stroke-width="4" stroke-linecap="round"/>` : ''}
        ${dim ? `<rect x="${x * W}" y="${py}" width="${W}" height="${D}" fill="#241a63" opacity=".46"/>` : ''}
        ${v.flat && !t.water ? `<text x="${x * W + 9}" y="${py + 21}" class="level" fill="${dim ? '#fff' : INK}">${t.level}</text>` : ''}
        ${open ? `<circle cx="${x * W + 50}" cy="${py + D / 2}" r="7" fill="#fff" stroke="${INK}" stroke-width="2"/>` : ''}
        ${i === v.selected ? `<rect x="${x * W + 4}" y="${py + 4}" width="${W - 8}" height="${D - 8}" rx="8" fill="none" stroke="${INK}" stroke-width="9"/><rect x="${x * W + 4}" y="${py + 4}" width="${W - 8}" height="${D - 8}" rx="8" fill="none" stroke="#fff" stroke-width="5"/>` : ''}
        <rect class="ring" x="${x * W + 4}" y="${py + 4}" width="${W - 8}" height="${D - 8}" rx="8"/></g>`;
      if (!p) continue;
      const art = v.flat
        ? `<g transform="translate(${x * W + 50} ${py + D / 2})">${p.flower ? `<g transform="scale(1.75)">${head(p.owner)}</g>` : `<circle r="27" fill="${COLOURS[p.owner]}" stroke="${INK}" stroke-width="2.5"/>`}<circle r="16" fill="#fff" stroke="${INK}" stroke-width="2"/><text class="tall" text-anchor="middle" y="8">${p.height}</text></g>`
        : `<g transform="translate(${x * W + 50} ${py + D / 2 + 8})"><g class="${i === v.fresh ? 'fresh' : 'plant'}">${plant(p.owner, p.height, p.flower, lit, E)}</g></g>`;
      plants += `<g data-at="${i}" aria-hidden="true">${art}</g>`;
    }
    out += `<g role="row">${ground}</g>${plants}`;
  }
  if (v.floats) out += g.gains.map(w => {
    const n = w.light + w.petals, x = w.at % SIZE * W + 50;
    const y = y0 + Math.floor(w.at / SIZE) * D - (tiles[w.at].level + (v.flat ? 0 : g.plants[w.at]?.height ?? 0)) * E - 8;
    return n ? `<g transform="translate(${x} ${y})" aria-hidden="true"><g class="float"><circle r="21" fill="${w.petals ? '#ff8fc0' : '#fff3a0'}" stroke="${INK}" stroke-width="2.5"/><text class="tall" text-anchor="middle" y="8">+${n}</text></g></g>` : '';
  }).join('');
  if (v.glow !== null) {
    const x = v.glow % SIZE * W, y = y0 + Math.floor(v.glow / SIZE) * D - tiles[v.glow].level * E;
    const tip = y + (g.plants[v.glow] ? D / 2 - 14 - g.plants[v.glow]!.height * E : D / 2 - 6);
    out += `<g class="point" aria-hidden="true"><rect class="pulse" x="${x + 3}" y="${y + 3}" width="${W - 6}" height="${D - 6}" rx="10"/><g transform="translate(${x + 50} ${tip})"><path class="arrow" d="M0 0L-24-28H-10V-58H10V-28H24Z"/></g></g>`;
  }
  return out;
}

export const hourLabel = (h: number) => {
  const { dx, dy, drop } = HOURS[h];
  const way = dx > 0 && !dy ? 'right' : dx < 0 && !dy ? 'left' : !dx ? 'toward you' : dx > 0 ? 'toward you and right' : 'toward you and left';
  return `shadows fall ${way}, ${drop} ${drop === 1 ? 'step' : 'steps'} lower each tile`;
};
