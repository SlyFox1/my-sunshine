// Every sound is synthesised here, so there are no audio files to license.
let ctx: AudioContext | null = null;
let timer = 0;
let hour = 0;

function audio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { ctx = null; }
  return ctx;
}
/** A soft plucked note. `n` counts semitones from A3. */
function pluck(n: number, when = 0, volume = .12, length = .9) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + when, f = 220 * 2 ** (n / 12);
  for (const [mult, level, fade] of [[1, 1, 1], [2.01, .35, .5], [5.4, .12, .12]]) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f * mult;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume * level, t + .008);
    g.gain.exponentialRampToValueAtTime(.0001, t + length * fade);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + length * fade + .05);
  }
}
const CUES = {
  tap: [[14, 0]], sow: [[2, 0], [9, .08]], grow: [[5, 0], [9, .07], [14, .14]],
  bloom: [[9, 0], [14, .09], [18, .18], [21, .27], [26, .38]], clear: [[7, 0], [0, .1]],
  end: [[9, 0]], harvest: [[14, 0], [16, .1], [21, .2]], win: [[2, 0], [9, .14], [14, .28], [18, .42], [21, .56], [26, .8]],
} as const;
export type Cue = keyof typeof CUES;
export const settings = { sound: true, music: false };
export function cue(name: Cue) {
  if (settings.sound) for (const [n, w] of CUES[name]) pluck(n, w);
}

/** Slow wandering tune. Each hour of the day leans on different notes. */
const SCALES = [[2, 4, 9, 11, 14, 16], [2, 6, 9, 13, 14, 18], [4, 9, 11, 14, 18, 21], [-1, 2, 6, 9, 14, 16], [-3, 1, 4, 6, 9, 13]];
let spot = 2;
function bar() {
  const notes = SCALES[hour];
  pluck(notes[0] - 12, 0, .07, 3);
  for (let i = 0; i < 6; i++) {
    if (Math.random() < .35) continue;
    spot = Math.max(0, Math.min(notes.length - 1, spot + Math.floor(Math.random() * 3) - 1));
    pluck(notes[spot], i * .42 + (i % 2 ? .05 : 0), .045, 1.8);
  }
}
export function music(on: boolean) {
  clearInterval(timer); timer = 0;
  settings.music = on;
  if (on) { bar(); timer = window.setInterval(bar, 2600); }
}
export const setHour = (h: number) => { hour = h; };
/** Phones should fall silent when the app goes to the background. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearInterval(timer); timer = 0; void ctx?.suspend(); }
  else if (settings.music) music(true);
});
