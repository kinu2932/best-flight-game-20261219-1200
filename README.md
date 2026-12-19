# STORMWING RESCUE

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/kinu2932/best-flight-game-20261219-1200/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/kinu2932/best-flight-game-20261219-1200/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

One rescue seaplane, one erupting volcano, and a dusk storm full of people
who need you. **STORMWING RESCUE** is a complete flight game that runs
offline in a desktop browser from its own files — no network, no libraries,
pure procedural canvas art and synthesised WebAudio.

An entry for the [make.fun best flight game bounty](https://make.fun/c/best-flight-game-20261219-1200).

## The sortie

- Thread gold gates over the volcanic archipelago to prove the storm route
- Winch survivors from rafts — fly low and slow over the green beacon
- Land on the lit Port Ember runway to deliver, refuel and repair
- Drop supply crates on cut-off villages
- Finish through the CALDERA RING over the erupting crater

Fuel and hull turn the sortie into decisions: boost gulps fuel, stalls bite
below 94 km/h, storm cells shake the airframe, and stone spires, terrain
and heavy seas all damage the hull. Three difficulties (Cadet / Pilot /
Storm Ace), chase and cockpit cameras, a lit instrument panel, minimap,
compass strip, mission card, combo scoring, and win/loss debriefs.

## Controls

| Input | Action |
| --- | --- |
| W / S or Shift / Ctrl | throttle up / down |
| Arrow keys or A, D | bank, climb, dive |
| Mouse (hold button) | steer toward pointer |
| Space | drop supply crate |
| B / X | boost / air brake |
| C | chase / cockpit camera |
| H | pilot handbook |
| P / M / R | pause / mute / restart |

## Run it

Serve `game/` with any static file server and open `index.html`, or open
`game/index.html` directly in desktop Chrome.

Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/src/config.js` — palette, flight tuning, difficulties
- `game/src/world.js` — the archipelago: islands, caldera, runway, ships, spires
- `game/src/plane.js` — seaplane physics: lift, stall, turbulence, landings
- `game/src/missions.js` — the ten-mission rescue chain
- `game/src/render.js` — pseudo-3D chase renderer and the seaplane itself
- `game/src/hud.js` — instruments, minimap, banners and screens
- `game/src/audio.js` — synthesised engine, wind, chimes and thunder
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — state machine and main loop

MIT licensed. Original idea, art, sounds and names.
