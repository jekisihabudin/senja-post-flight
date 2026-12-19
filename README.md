# SENJA POST: Archipelago Mail Run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/jekisihabudin/senja-post-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/jekisihabudin/senja-post-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete original flight game for desktop browser, playable offline
from `game/index.html` with no network requests and no external assets.
You fly a mail seaplane through a fictional archipelago at dusk, before
the night storm closes the route.

Direction: dusk archipelago mail run. Dial: ENERGY 2 / RHYTHM 2 / MOTION 2.
Palette: dusk orange `#f28c5a` for the sky, deep teal `#1d5f63` for the
sea, wood and brass `#d9a441` for the cockpit, one gold accent `#ffd166`
reserved for target rings and landing-lane lights.

## How to play

- W/S or arrow keys: pitch. A/D or arrow keys: roll.
- Q/E: throttle down/up. Space: drop the mail parcel.
- P or Esc: pause. R: restart the sortie. M: mute.
- Mouse: click the title, hangar refit and debrief buttons.
- Keys 1/2/3 also pick a hangar refit.

## The three sorties

1. **Dusk Route**: thread 5 gold rings over Lighthouse Rock and the
   stilt villages, then drop the parcel on the mail pad.
2. **Storm Gap**: rain, gusting crosswind that really pushes the
   aircraft, drifting rings and tight fuel. Full throttle burns about
   twice cruise, so gliding the gusts matters.
3. **Night Landing**: follow the buoy lights and put the floats on the
   water lane. The landing is graded S/A/B/C/D from your actual
   touchdown: sink rate, lane offset and speed.

Between sorties the hangar offers one refit of three (Big Tank, Light
Wing, Strong Engine). Each changes fuel, burn, power and agility in the
flight model. A ring threaded through its dashed middle circle is a
perfect ring worth 250 instead of 200. Clipping a ring damages the
aircraft, which dulls roll, drags speed and trails smoke. The parcel
falls with real gravity, drag and wind drift, and a drop sight on the
water shows where it would land if released now: gold while it would
miss, green on the pad. Fuel exhaustion means a glide and a forced
water landing, which keeps the mail dry but earns no fuel bonus; the
bonus is paid only for finishing the route or landing on the lane.
The flight recorder debrief totals rings, parcel accuracy, fuel
bonus, medals and the landing grade.

The HUD shows lit ALT, SPD and HDG readouts, fuel, throttle, damage,
live wind with direction arrow, mission state, score, the next
objective with its distance, route progress, and stall, low fuel and
engine-out warnings.

## Source layout

- `game/js/flight-model.js`: corridor flight model, stall, fuel, damage.
- `game/js/terrain.js`: deterministic named islands.
- `game/js/weather.js`: gusting crosswind, rain, darkness.
- `game/js/missions.js`: the three sorties, rings, parcel, scoring.
- `game/js/landing-grader.js`: touchdown grade computation.
- `game/js/hangar.js`: refit trade-offs.
- `game/js/render.js`: chase view, seaplane, rings, lane, islands.
- `game/js/hud.js`: instrument plates and readouts.
- `game/js/screens.js`: title, hangar, debrief, pause.
- `game/js/audio.js`: synthesised engine, ring chime, splash. No files.
- `game/js/input.js`: keyboard and mouse.
- `game/js/main.js`: state machine and screenshot presets.

Classic scripts with a shared namespace, so `game/index.html` also runs
from `file://` offline. Sound is WebAudio synthesis after the first
key press or click.

## Screenshots

Four real renders of the game code: dusk ring run, storm gap, hangar
refit, flight-recorder debrief. The `?shot=` presets in `shots.json`
place the real simulation in those states; the debrief preset flies all
three sorties through the same model, so its scores are computed.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` using `vendor/makefun-game.ts` from the kit,
unchanged. Local check: `MAKEFUN_OUTPUT_DIR=out node main.ts`.
Playtest: `node serve.ts`, then open http://localhost:8080.
