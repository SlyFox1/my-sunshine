// The pretend movie poster on the title screen.
import { plant } from './art.ts';
import { FULL_TITLE, TITLE } from './title.ts';

const cast = (x: number, y: number, size: number, owner: number, height: number, flower = true) =>
  `<g transform="translate(${x} ${y}) scale(${size})">${plant(owner, height, flower, true, 28)}</g>`;
const rays = Array.from({ length: 18 }, (_, i) =>
  `<path d="M0 0L-95-1500H95Z" transform="rotate(${i * 20})"/>`).join('');

export const POSTER_BOX = '0 0 600 770';
export const poster = `<title>${FULL_TITLE}</title>
<defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#3a1c66"/><stop offset=".42" stop-color="#d2446b"/><stop offset=".8" stop-color="#ffb250"/></linearGradient>
<linearGradient id="fade" x2="0" y2="1"><stop stop-color="#2b1b3d" stop-opacity="0"/><stop offset=".62" stop-color="#2b1b3d"/></linearGradient></defs>
<rect x="-1500" y="-600" width="3600" height="1250" fill="url(#dusk)"/>
<g transform="translate(300 345)"><g fill="#ffd98a" opacity=".16">${rays}</g><circle r="215" fill="#ffd23f" opacity=".35"/><circle r="172" fill="#ffe680"/></g>
<path d="M-1500 900V470Q-900 380-300 480T120 455 420 470 800 440 1400 490 2100 450V900Z" fill="#a63a68"/>
<path d="M-1500 900V545Q-700 470-120 550T330 530 760 545 1500 520 2100 560V900Z" fill="#6d2c61"/>
<path d="M-1500 900V612H70V592H530V612H2100V900Z" fill="#c5dc74"/><path d="M-1500 900V646H70V626H530V646H2100V900Z" fill="#c67a4e"/>
<path d="M285 608H315L400 780H200Z" fill="#241a63" opacity=".4"/>
${cast(118, 604, 2.35, 1, 4)}${cast(488, 604, 2.2, 2, 4)}${cast(300, 602, 3.15, 0, 4)}${cast(398, 610, 1.9, 3, 2)}${cast(208, 612, 1.7, 0, 1, false)}
<rect x="-1500" y="560" width="3600" height="900" fill="url(#fade)"/>
<g text-anchor="middle" fill="#fff" class="credits"><text x="300" y="42" font-size="21">Four flowers. One sun. No sharing.</text>
<text x="300" y="138" class="name" textLength="540" lengthAdjust="spacingAndGlyphs">${TITLE.name}</text><text x="36" y="180" text-anchor="start" class="middle">${TITLE.middle}</text>
<text x="300" y="702" class="name end" textLength="440" lengthAdjust="spacingAndGlyphs">${TITLE.end}</text>
<text x="300" y="733" font-size="17">Starring the Sun, as itself, and introducing Seedling</text><text x="300" y="757" font-size="17">All shadows performed by the cast</text></g>`;
