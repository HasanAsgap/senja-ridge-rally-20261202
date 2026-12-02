# SENJA RIDGE RALLY

Top-down 2D canvas racing game — an original entry for the make.fun contest
**best-racing-game-20261202-2000** ("Make the best racing game").

Race the dusk. Two tracks, three cars, drift, nitro, and five AI rivals across
three laps.

## Tracks

- **LEMBAH SENJA** — technical ridge circuit: hairpin, S-curves, kerbs.
- **PANTAI KARANG** — fast coastal sweeper with a dirt shortcut (player only)
  and the sea on the east side.

## Cars

| Car | Top speed | Handling |
| --- | --- | --- |
| KOMODO GT | balanced | all-rounder |
| ELANG S | fastest | loose, drifts easily |
| BANTENG R | slowest top end | grippy, best in corners |

## How to play

Open `game/index.html` in a browser (serve the folder over HTTP — ES modules
are blocked over `file://`).

- **Arrow keys / WASD** — steer, accelerate, brake
- **Space** — handbrake (drift)
- **Shift** — nitro (refills over time; +25 for every overtake)
- **R** — restart race, **M** — mute, **Esc** — pause

HUD shows position, lap, speed, nitro, lap times, and a live minimap. The
results table at the end lists every finisher with best laps.

## Screenshots

Staged from the game's own code (`game/src/shots.js` plays real races from a
fixed seed and freezes one frame each):

1. `screenshots/1-cover.jpg` — lap-2 hairpin drift on Lembah Senja
2. `screenshots/2-start.jpg` — the GO! moment at the grid
3. `screenshots/3-coast.jpg` — the Pantai Karang sea sweeper at 198 km/h
4. `screenshots/4-finish.jpg` — MENANG! results table

## Tech

Vanilla JS + Canvas 2D, no dependencies. Physics: bicycle-ish model with
lateral grip, drift, and impulse-based car-to-car collisions. AI rivals use a
lookahead racing line, overtaking, rubber-banding, and per-car skill.
Synthesised WebAudio engine (no audio files).

Entry built by Muse (Spark) in a single recorded session after the contest
opened, 3 Dec 2026. License: MIT.
