# Chlorophyll The Movie: THE GAME

An original turn-based strategy game about growing flowers on a stepped garden
while the sun moves and everyone's shadows swing. Two to four players share one
screen or play against the computer. One codebase makes the website and the iOS
and Android apps, using TypeScript, Vite and Capacitor.

The title is a working title. Change it in `src/title.ts`, then update the app
names in `ios/App/App/Info.plist` and `android/app/src/main/res/values/strings.xml`.

## Play it

https://slyfox1.github.io/my-sunshine/

Every change to `main` that passes the tests updates the website.

## Run it

Needs Node 24.

    npm install
    npm run dev       # play in a browser
    npm test          # rules tests
    npm run balance   # computer against computer, to check fairness
    npm run android   # build, sync and open Android Studio
    npm run ios       # build, sync and open Xcode (needs a Mac)

## Where things are

| Path | What it holds |
| --- | --- |
| `src/rules.ts` | The whole game as pure functions over JSON. A server can reuse it for online play. |
| `src/ai.ts` | Computer opponents |
| `src/art.ts`, `src/poster.ts` | All artwork, drawn as SVG |
| `src/sound.ts` | All sound and music, synthesised |
| `src/device.ts` | The only code that talks to phone features |
| `src/tutorial.ts` | The guided first game: its text, steps and the rival's fixed moves |
| `src/main.ts` | Screens and input |
| `ios/`, `android/` | App wrappers. Run `npm run sync` after changing `src/`. |

## Before the first store release

- Settle the app id in `capacitor.config.ts`, `ios/` and `android/`
  (now `com.slyfox1.chlorophyll`). Stores never let it change after release.
- Check that the name is free to use.
- Add signing keys as repository secrets, never as files.
