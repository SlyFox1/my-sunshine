import '@fontsource-variable/baloo-2/wght.css';
import '@fontsource-variable/figtree/wght.css';
import './style.css';
import { type Level, choose } from './ai.ts';
import { COLOURS, FLOWERS, SKIES, type View, describeTile, drawBoard, head, hourLabel, plant } from './art.ts';
import { buzz, load, onBack, save } from './device.ts';
import {
  type Action, BLOOM_COST, type Game, GARDENS, GROW_COST, HOURS, LIGHT_CAP, LIGHT_PER_PETAL, MAX_HEIGHT, PETALS,
  SIZE, SOW_COST, SOW_REACH, START_LIGHT, apply, costOf, dayOf, finalScore, hourOf, inSun, neighbourFlowers,
  newGame, problem, shadowMap, tilesOf, winners,
} from './rules.ts';
import { POSTER_BOX, poster } from './poster.ts';
import { cue, music, setHour, settings } from './sound.ts';
import { FULL_TITLE } from './title.ts';
import { LESSONS, LESSON_GARDEN, RIVAL_MOVES, fits } from './tutorial.ts';

type Seat = 'person' | Level;
type SeatChoice = Seat | 'none';
interface Session { game: Game; seats: Seat[]; undo: Game[] }
const SEAT_NAMES: Record<SeatChoice, string> = {
  person: 'Person', easy: 'Computer, easy', normal: 'Computer, normal', hard: 'Computer, hard', none: 'Nobody',
};

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const app = $('app'), board = $<SVGSVGElement>('board'), panel = $('panel'), help = $<HTMLDialogElement>('help');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms: number) => new Promise(r => setTimeout(r, calm.matches ? Math.min(ms, 350) : ms));

let session: Session | null = null;
/** The tutorial, while it runs. `parked` is the player's own game, to give back after. */
let lesson: { step: number; rival: Action[]; parked: Session | null } | null = null;
/** Has this player finished or skipped the tutorial? */
let taught = false;
let onTitle = true;
/** Hour being looked at, when it is not the current one. */
let peek: number | null = null;
let harvested: { game: Game; hour: number } | null = null;
/** Raised whenever a game starts or is left, so an old computer turn stops. */
let run = 0;
let busy = false;
const view: View = { hour: 1, flat: false, selected: null, focus: 24, fresh: null, hints: false, floats: false, glow: null };
let setup = { garden: 'steps', days: 3, seats: ['person', 'normal', 'none', 'none'] as SeatChoice[] };

const SUN = '<svg class="ico" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="5.5" fill="#ffd23f"/><path d="M0-11V-8M0 8V11M-11 0H-8M8 0H11M-7.8-7.8-5.7-5.700M5.7 5.7 7.8 7.800M-7.8 7.8-5.7 5.700M5.7-5.7 7.8-7.8" stroke="#ffd23f" stroke-width="2.6" stroke-linecap="round"/></svg>';
const PETAL = '<svg class="ico" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0 11C-13 2-8-10 0-10S13 2 0 11Z" fill="#ff8fc0"/><path d="M0 9V-3" stroke="#c2447f" stroke-width="2" stroke-linecap="round"/></svg>';
const badge = (o: number) => `<svg class="badge" viewBox="-26 -26 52 52" aria-hidden="true">${head(o)}</svg>`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

const mine = () => !!session && !busy && session.game.phase !== 'over' && session.seats[session.game.turn] === 'person';
const nameOf = (i: number) => {
  const people = session!.seats.filter(s => s === 'person').length;
  return session!.seats[i] === 'person' && people === 1 ? 'You' : FLOWERS[i];
};
/** What the tutorial is waiting for, once it is the player's move. */
const want = () => lesson && mine() ? LESSONS[lesson.step].want : null;
const say = (t: string) => { $('say').textContent = t; };

const BOARD_BOX = '-14 -178 728 730';
function drawTitle() {
  app.classList.add('title');
  app.classList.remove('lesson');
  board.setAttribute('viewBox', POSTER_BOX);
  board.setAttribute('role', 'img');
  board.setAttribute('aria-label', `Movie poster: ${FULL_TITLE}`);
  board.innerHTML = poster;
  $('players').innerHTML = $('hours').innerHTML = '';
  setHour(4);
  drawSetup();
}
function draw() {
  if (onTitle) return drawTitle();
  const g = harvested?.game ?? session!.game;
  const now = harvested?.hour ?? hourOf(g);
  view.hour = peek ?? now;
  view.floats = !!harvested;
  const w = want();
  view.hints = lesson ? w?.type === 'sow' && w.at === undefined : mine();
  view.glow = w && 'at' in w && w.at !== undefined && view.selected !== w.at ? w.at : null;
  if (view.glow !== null) view.focus = view.glow;
  const sky = SKIES[view.hour];
  for (const k of ['top', 'low', 'near'] as const) app.style.setProperty(`--${k}`, sky[k]);
  app.classList.remove('title');
  app.classList.toggle('lesson', !!lesson);
  board.setAttribute('viewBox', BOARD_BOX);
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', 'Garden board. Use the arrow keys to move between tiles.');
  const focused = document.activeElement?.id;
  board.innerHTML = drawBoard(g, lesson ? { ...view, flat: false } : view);
  setHour(view.hour);
  drawPlayers(g); drawHours(g, now);
  if (lesson) drawLesson(g); else drawPanel(g);
  view.fresh = null;
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function drawPlayers(g: Game) {
  $('players').innerHTML = g.petals.map((n, i) =>
    `<div class="player${i === g.turn && g.phase !== 'over' ? ' on' : ''}" style="--c:${COLOURS[i]}">${badge(i)}<b>${nameOf(i)}</b><span aria-label="${plural(n, 'petal')}">${PETAL}${n}</span><span aria-label="${g.light[i]} light">${SUN}${g.light[i]}</span></div>`).join('');
}

function drawHours(g: Game, now: number) {
  $('hours').innerHTML = HOURS.map((h, i) =>
    `<button id="hour-${i}" data-hour="${i}" class="${i === now ? 'now' : ''}" aria-pressed="${i === view.hour}">${h.name}<small>${i === now ? `day ${dayOf(g)} of ${g.days}` : i === view.hour ? 'looking' : '&nbsp;'}</small></button>`).join('');
}

function drawSetup() {
  const saved = session && session.game.phase !== 'over';
  const opt = (v: SeatChoice, cur: SeatChoice) => `<option value="${v}"${v === cur ? ' selected' : ''}>${SEAT_NAMES[v]}</option>`;
  const pick = (name: string, value: string | number, label: string, on: boolean) =>
    `<label><input type="radio" id="${name}-${value}" name="${name}" value="${value}"${on ? ' checked' : ''}><span>${label}</span></label>`;
  panel.innerHTML = `<h1 class="hidden">${FULL_TITLE}</h1><p class="lead">Grow tall, bloom at the right moment, and keep your flowers out of everyone’s shadow.</p>
    ${saved ? '<button id="resume" class="main">Continue your game</button>' : ''}
    ${taught ? '' : `<button id="learn" class="${saved ? '' : 'main'}">New here? Learn by playing</button>`}
    <form id="setup"><fieldset><legend>Garden</legend><div class="picks">${GARDENS.map(x => pick('garden', x.id, x.name, x.id === setup.garden)).join('')}</div></fieldset>
    <fieldset><legend>Length</legend><div class="picks">${[[2, '2 days'], [3, '3 days'], [4, '4 days']].map(([d, l]) => pick('days', d, l as string, d === setup.days)).join('')}</div></fieldset>
    <fieldset><legend>Players</legend>${setup.seats.map((s, i) => `<label class="seat" for="seat-${i}">${badge(i)}<span>${FLOWERS[i]}</span><select id="seat-${i}">${(['person', 'easy', 'normal', 'hard', ...(i > 1 ? ['none'] : [])] as SeatChoice[]).map(v => opt(v, s)).join('')}</select></label>`).join('')}</fieldset>
    <div class="row"><button id="start" class="${saved || !taught ? '' : 'main'}">${saved ? 'Start a new game' : 'Start game'}</button>${taught ? '<button type="button" id="learn">Tutorial</button>' : ''}<button type="button" id="rules">How to play</button></div></form>`;
}

function forecast(g: Game, at: number, height: number) {
  return `<div class="forecast" role="img" aria-label="${HOURS.map((h, i) => `${h.name} ${inSun(g, shadowMap(g, i), at, height) ? 'sun' : 'shade'}`).join(', ')}">${HOURS.map((h, i) => {
    const lit = inSun(g, shadowMap(g, i), at, height);
    return `<div class="${lit ? 'lit' : ''}">${lit ? SUN : '<svg class="ico" viewBox="-12 -12 24 24"><path d="M-3-9A9.5 9.5 0 1 0 9 4 10 10 0 0 1-3-9Z" fill="#a99bd6"/></svg>'}<small>${h.name}</small></div>`;
  }).join('')}</div>`;
}

function button(g: Game, a: Action & { at: number }, label: string, note: string) {
  const why = mine() ? problem(g, a) : 'Wait for your turn', cost = costOf(g, a);
  return `<button id="do-${a.type}" data-do="${a.type}" ${why ? 'disabled' : ''}><b>${label}</b>${cost ? `<span class="cost">${SUN}${cost}</span>` : ''}<small>${why ?? note}</small></button>`;
}

function tilePanel(g: Game, at: number): string {
  const t = tilesOf(g.garden)[at], p = g.plants[at];
  if (t.water) return '<h2>Water</h2><p>Nothing grows here, and nothing here casts a shadow.</p>';
  const ground = `Level ${t.level}${t.rich ? ', rich soil: flowers here earn 1 extra petal' : ''}.`;
  if (!p) return `<h2>Empty tile</h2><p>${ground} A seedling here would get:</p>${forecast(g, at, 1)}
    <div class="acts">${button(g, { type: 'sow', at }, g.phase === 'plant' ? 'Plant seedling here' : 'Plant seedling', g.phase === 'plant' ? 'One of your two starters' : 'Gathers 1 light when sunny')}</div>`;
  const rich = t.rich ? 1 : 0, own = p.owner === g.turn;
  const worth = p.flower ? `Earns ${plural(PETALS[p.height] + rich, 'petal')} each sunny hour.` : `Gathers ${p.height} light each sunny hour.`;
  const near = neighbourFlowers(g, at);
  return `<h2>${nameOf(p.owner) === 'You' ? 'Your' : FLOWERS[p.owner]} ${p.flower ? 'flower' : p.height === 1 ? 'seedling' : 'plant'}, height ${p.height}</h2><p>${worth} ${ground}</p>${forecast(g, at, p.height)}
    ${own && g.phase === 'play' ? `<div class="acts">${p.flower ? '' :
      (p.height < MAX_HEIGHT ? button(g, { type: 'grow', at }, `Grow to ${p.height + 1}`, `Then gathers ${p.height + 1} light`) : '')
      + button(g, { type: 'bloom', at }, 'Bloom', `${plural(PETALS[p.height] + rich, 'petal')} per sunny hour${near ? `, +${near} now` : ''}`)}
      ${button(g, { type: 'clear', at }, 'Dig up', 'Frees the tile, no refund')}</div>` : ''}`;
}

function drawLesson(g: Game) {
  const { step } = lesson!, l = LESSONS[step], w = want();
  const top = `<div class="steps" role="img" aria-label="Step ${step + 1} of ${LESSONS.length}">${LESSONS.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  if (!w) {
    panel.innerHTML = `${top}<div class="turn">${badge(harvested ? 0 : 1)}<div><h2>${harvested ? 'The sun shines' : `${FLOWERS[1]}’s turn`}</h2><p>${harvested ? 'Plants in the sun gather light. Flowers in the sun earn petals.' : 'Watch what your rival does.'}</p></div></div>
      <div class="tools"><button id="leave">Skip tutorial</button></div>`;
    return;
  }
  const at = view.selected, plays = w.type === 'sow' || w.type === 'grow' || w.type === 'bloom';
  const picked = plays && at !== null;
  const act = picked ? `<div class="acts">${w.type === 'sow' ? button(g, { type: 'sow', at }, 'Plant seedling', 'Gathers 1 light when sunny')
    : w.type === 'grow' ? button(g, { type: 'grow', at }, `Grow to ${g.plants[at]!.height + 1}`, `Then gathers ${g.plants[at]!.height + 1} light`)
      : button(g, { type: 'bloom', at }, 'Bloom', 'Turns this plant into a flower')}</div>` : '';
  const ask = picked ? l.then : l.ask;
  panel.innerHTML = `${top}<h2>${l.title}</h2>${picked && l.strip ? '' : `<p class="coach">${l.text}</p>`}${ask ? `<p class="ask">${ask}</p>` : ''}
    ${picked && l.strip ? forecast(g, at, g.plants[at]!.height) : ''}${act}
    ${w.type === 'next' ? '<button id="next" class="main">Next</button>' : ''}${w.type === 'end' ? '<button id="end" class="main">End turn</button>' : ''}
    ${w.type === 'done' ? `<div class="row"><button id="finish" class="main">${lesson!.parked && lesson!.parked.game.phase !== 'over' ? 'Back to your game' : 'Play an easy game'}</button><button id="leave">Menu</button></div>`
      : '<div class="tools"><button id="leave">Skip tutorial</button></div>'}`;
  // Point at the control to press, when it is not on the board.
  document.getElementById(w.type === 'peek' ? `hour-${w.hour}` : w.type === 'end' ? 'end' : picked ? `do-${w.type}` : '')?.classList.add('glow');
}

function drawPanel(g: Game) {
  const { seats, undo } = session!, over = g.phase === 'over' && !harvested;
  const tools = `<div class="tools"><button id="flat" aria-pressed="${view.flat}">Top view</button><button id="sound" aria-pressed="${settings.sound}">Sound</button><button id="music" aria-pressed="${settings.music}">Music</button><button id="rules">How to play</button><button id="leave">Menu</button></div>`;
  if (over) {
    const w = winners(g), order = g.petals.map((_, i) => i).sort((a, b) => finalScore(g, b) - finalScore(g, a));
    const best = finalScore(g, w[0]);
    panel.innerHTML = `<h1>${w.length > 1 ? 'A shared win' : nameOf(w[0]) === 'You' ? 'You win' : `${nameOf(w[0])} wins`}</h1>
      <ol class="result">${order.map(i => `<li style="--c:${COLOURS[i]};--w:${finalScore(g, i) / best * 100}%">${badge(i)}<b>${nameOf(i)}</b><strong>${finalScore(g, i)}</strong><i></i><small>${plural(g.petals[i], 'petal')}, plus ${finalScore(g, i) - g.petals[i]} from ${g.light[i]} spare light</small></li>`).join('')}</ol>
      <div class="row"><button id="again" class="main">Play again</button><button id="leave2">New set-up</button></div>${tools}`;
    return;
  }
  const you = nameOf(g.turn) === 'You';
  const who = harvested ? `${HOURS[harvested.hour].name} harvest`
    : seats[g.turn] !== 'person' ? `${FLOWERS[g.turn]} is thinking`
      : g.phase === 'plant' ? (you ? 'Place your two seedlings' : `${nameOf(g.turn)}, place a seedling`)
        : you ? 'Your turn' : `${nameOf(g.turn)}’s turn`;
  const left = g.phase === 'plant' ? 0 : 1;
  panel.innerHTML = `<div class="turn" style="--c:${COLOURS[g.turn]}">${badge(g.turn)}<div><h2>${who}</h2><p>${HOURS[view.hour].name}: ${hourLabel(view.hour)}.</p></div></div>
    <div class="tile">${view.selected === null || harvested ? `<p class="hint">${harvested ? 'Plants in the sun gather light. Flowers in the sun earn petals.' : g.phase === 'plant' ? 'Tap a tile, then plant. Look for a spot that is sunny at several hours.' : 'Tap one of your plants to grow it or make it bloom, or tap a dotted tile to plant.'}</p>` : tilePanel(g, view.selected)}</div>
    ${left ? `<div class="row go"><button id="undo" ${mine() && undo.length ? '' : 'disabled'}>Undo</button><button id="end" class="main" ${mine() ? '' : 'disabled'}>End turn</button></div>` : ''}${tools}`;
}

const keep = () => { if (session && !lesson) save('session', session); };

async function act(a: Action) {
  const s = session!, id = run, before = s.game;
  const person = s.seats[before.turn] === 'person';
  if (problem(before, a) || lesson && person && !fits(LESSONS[lesson.step].want, a)) return;
  const after = apply(before, a);
  s.game = after;
  s.undo = a.type === 'end' || before.phase === 'plant' ? [] : [...s.undo, before];
  view.fresh = a.type === 'end' ? null : a.at;
  peek = null;
  buzz(a.type === 'bloom');
  if (a.type === 'end' || before.phase === 'plant' || !person || lesson) view.selected = null;
  if (lesson && person) lesson.step++;
  const sunset = a.type === 'end' && (after.time !== before.time || after.phase === 'over');
  keep();
  if (sunset) {
    busy = true;
    harvested = { game: { ...before, light: after.light, petals: after.petals, gains: after.gains }, hour: hourOf(before) };
    cue('harvest');
    say(`${HOURS[harvested.hour].name} harvest. ${after.petals.map((p, i) => `${nameOf(i)}: ${p} petals, ${after.light[i]} light`).join('. ')}`);
    draw();
    await wait(1500);
    if (id !== run) return;
    harvested = null; busy = false;
    if (after.phase === 'over') cue('win');
  } else cue(a.type);
  draw();
  void computer();
}

async function computer() {
  const id = run;
  if (!session || busy || session.game.phase === 'over' || onTitle) return;
  const seat = session.seats[session.game.turn];
  if (lesson) {
    if (seat === 'person') return coach();
    await wait(800);
    const move = lesson?.rival[0];
    if (id !== run || !move) return;
    lesson!.rival.shift();
    return void act(move);
  }
  if (seat === 'person') { say(`${nameOf(session.game.turn)}, your turn. ${HOURS[hourOf(session.game)].name}.`); return; }
  await wait(session.game.step === 0 ? 650 : 480);
  if (id !== run) return;
  void act(choose(session.game, seat));
}

/** Reads the current lesson out for screen readers. */
function coach() {
  const l = LESSONS[lesson!.step];
  say(`${l.title}. ${l.text} ${l.ask ?? ''}`);
}
function nextLesson() {
  lesson!.step++;
  peek = null; view.selected = null;
  draw(); coach();
}
function learn() {
  const parked = lesson ? lesson.parked : session;
  if (help.open) help.close();
  open({ game: newGame(2, LESSON_GARDEN), seats: ['person', 'easy'], undo: [] },
    { step: 0, rival: [...RIVAL_MOVES], parked });
  scrollTo(0, 0);
}
/** Ends the tutorial, if it is running, and gives the player's own game back. */
function endLesson() {
  if (!lesson) return;
  session = lesson.parked;
  lesson = null; taught = true;
  savePrefs();
}

function open(s: Session, tutorial: typeof lesson = null) {
  endLesson();
  lesson = tutorial;
  run++;
  session = s; onTitle = false; busy = false; harvested = null; peek = null; view.selected = null;
  keep(); draw(); void computer();
}
function start() {
  const all = setup.seats.filter((s): s is Seat => s !== 'none');
  open({ game: newGame(all.length, setup.garden, setup.days), seats: all, undo: [] });
}
function leave() {
  endLesson();
  run++;
  onTitle = true; busy = false; harvested = null; peek = null; view.selected = null;
  draw();
  scrollTo(0, 0);
}
function peekAt(h: number) {
  peek = h === hourOf(session!.game) ? null : h;
  const w = want();
  if (w?.type === 'peek' && w.hour === h) { lesson!.step++; draw(); return coach(); }
  draw();
}
function select(at: number) {
  if (onTitle || harvested) return;
  if (lesson) {
    // Only the tiles this lesson is about, so nobody gets lost.
    const w = want();
    if (w?.type !== 'sow' && w?.type !== 'grow' && w?.type !== 'bloom') return;
    if (w.at === undefined ? problem(session!.game, { type: 'sow', at }) : at !== w.at) return;
  }
  view.focus = at;
  view.selected = view.selected === at ? null : at;
  if (view.selected !== null) say(describeTile(session!.game, at, false).replace(/, in sun$/, ''));
  draw();
}

document.addEventListener('click', e => {
  const el = e.target as Element, b = el.closest('button');
  const tile = el.closest('#board [data-at]');
  if (tile) return select(Number(tile.getAttribute('data-at')));
  if (!b || b.disabled) return;
  if (b.dataset.hour) return peekAt(Number(b.dataset.hour));
  if (b.dataset.do) return void act({ type: b.dataset.do as 'sow', at: view.selected! });
  switch (b.id) {
    case 'end': return void act({ type: 'end' });
    case 'undo': session!.game = session!.undo.pop()!; keep(); cue('clear'); return draw();
    case 'flat': view.flat = !view.flat; savePrefs(); return draw();
    case 'sound': settings.sound = !settings.sound; cue('tap'); savePrefs(); return draw();
    case 'music': music(!settings.music); savePrefs(); return draw();
    case 'learn': case 'learn2': return learn();
    case 'next': return nextLesson();
    case 'finish': {
      const back = lesson!.parked;
      return open(back && back.game.phase !== 'over' ? back : { game: newGame(2, LESSON_GARDEN, 2), seats: ['person', 'easy'], undo: [] });
    }
    case 'rules': return help.showModal();
    case 'shut': return help.close();
    case 'leave': case 'leave2': return leave();
    case 'again': run++; return open({ game: newGame(session!.seats.length, session!.game.garden, session!.game.days), seats: session!.seats, undo: [] });
    case 'resume': return open(session!);
  }
});
help.addEventListener('click', e => { if (e.target === help) help.close(); });
panel.addEventListener('submit', e => { e.preventDefault(); start(); });
panel.addEventListener('change', e => {
  const f = e.target as HTMLInputElement;
  if (f.name === 'garden') setup.garden = f.value;
  if (f.name === 'days') setup.days = Number(f.value);
  if (f.id.startsWith('seat-')) setup.seats[Number(f.id.slice(5))] = f.value as SeatChoice;
  savePrefs();
});
board.addEventListener('keydown', e => {
  const from = (e.target as Element).closest('[data-at]');
  if (!from) return;
  view.focus = Number(from.getAttribute('data-at'));
  const x = view.focus % SIZE, y = Math.floor(view.focus / SIZE);
  const to: Record<string, [number, number]> = { ArrowLeft: [x - 1, y], ArrowRight: [x + 1, y], ArrowUp: [x, y - 1], ArrowDown: [x, y + 1] };
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return select(view.focus); }
  const n = to[e.key];
  if (!n) return;
  e.preventDefault();
  if (n.some(v => v < 0 || v >= SIZE)) return;
  document.getElementById(`tile-${view.focus}`)?.setAttribute('tabindex', '-1');
  view.focus = n[1] * SIZE + n[0];
  const el = document.getElementById(`tile-${view.focus}`)!;
  el.setAttribute('tabindex', '0'); (el as unknown as SVGElement).focus();
});

const savePrefs = () => save('prefs', { setup, flat: view.flat, sound: settings.sound, music: settings.music, taught });

const pic = (o: number, h: number, f: boolean, awake = true) => `<g>${plant(o, h, f, awake, 28)}</g>`;
help.innerHTML = `<h2 id="help-title">How to play</h2>
  <svg viewBox="0 0 600 190" role="img" aria-label="A plant of height 3 shades the shorter plant beside it, while a taller one two tiles away stays in the sun">
    <rect width="600" height="190" rx="14" fill="#ffe3b3"/><circle cx="52" cy="46" r="24" fill="#ffbe0b"/><rect y="140" width="600" height="50" fill="#c5dc74"/>
    <path d="M180 56 300 84 420 112 540 140H180Z" fill="#241a63" opacity=".28"/>
    <g transform="translate(180 144)">${pic(0, 3, false)}</g><g transform="translate(300 144)">${pic(1, 1, false, false)}</g><g transform="translate(420 144)">${pic(2, 3, true)}</g></svg>
  <p>The most petals when the last day ends wins. Each day has five hours: dawn, morning, noon, afternoon and dusk.</p>
  <h3>Each hour</h3><p>Players take one turn each, then the sun shines. Every plant in sunlight gathers light equal to its height. Every flower in sunlight earns petals instead. Then the sun moves on. You begin with ${START_LIGHT} light and can hold up to ${LIGHT_CAP}.</p>
  <h3>On your turn</h3><p>Do as much as you can pay for. Each plant can act once an hour.</p>
  <ul><li><b>Plant</b> a seedling for ${SOW_COST} light, within ${SOW_REACH} tiles of one of your plants.</li>
  <li><b>Grow</b> one step taller. Reaching height 2, 3 or 4 costs ${GROW_COST.slice(2).join(', ').replace(/, (\d+)$/, ' or $1')} light.</li>
  <li><b>Bloom</b> a plant of height 2 or more for ${BLOOM_COST} light. It stops growing and gathering light, and earns ${PETALS.slice(2).join(', ').replace(/, (\d+)$/, ' or $1')} petals each sunny hour at height 2, 3 or 4. You also get 1 petal at once for every flower already touching it, whoever owns it.</li>
  <li><b>Dig up</b> one of your own plants to free its tile.</li></ul>
  <h3>Shadows</h3><p>Shadows start at the top of a plant or terrace and get lower with every tile: by 1 at dawn and dusk, by 2 in the morning and afternoon, and by 3 at noon. A plant is shaded when the shadow is at least as high as its own top. Standing on a higher terrace counts toward height. Your own plants can shade each other.</p>
  <h3>Good to know</h3><p>Flowers on rich brown soil earn 1 extra petal each sunny hour. Tap an hour to see where its shadows will fall. When the game ends, every ${LIGHT_PER_PETAL} spare light becomes 1 petal.</p>
  <div class="row"><button id="learn2">Play the tutorial</button><button id="shut" class="main">Got it</button></div>`;

onBack(() => {
  if (help.open) { help.close(); return true; }
  if (!onTitle) { leave(); return true; }
  return false;
});

const [oldSession, prefs] = await Promise.all([
  load<Session>('session'),
  load<{ setup: typeof setup; flat: boolean; sound: boolean; music: boolean; taught?: boolean }>('prefs'),
]);
if (prefs) { setup = prefs.setup; view.flat = prefs.flat; settings.sound = prefs.sound; settings.music = prefs.music; taught = !!prefs.taught; }
if (oldSession?.game?.version === 1) session = oldSession;
draw();
// Browsers allow music only after the first tap.
if (settings.music) document.addEventListener('pointerdown', () => { if (settings.music) music(true); }, { once: true });
