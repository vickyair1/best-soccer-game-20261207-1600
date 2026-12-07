# Emberfall Derby

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/vickyair1/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/vickyair1/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A floodlit 11-a-side football game for make.fun's
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
Emberfall United and Northgate City — two original clubs with named squads,
ratings and benches — meet under the lights. Shape a move with passing,
through balls and support runs, press in pairs, manage stamina, work the
set pieces, and lift the Lantern Cup through a three-round knockout.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080). Everything runs offline from the game's own files.

- Move: WASD or arrow keys · Sprint: Shift
- Pass: X · Through ball: E · Switch player: C
- Shoot: hold Space to charge a rising shot, aim with the mouse, curl with A/D
- Slide tackle: Q · Tactics: T (F formation, G mentality, B substitute)
- Pause: P · Mute: M

## What is in the match

- Full 90 minutes over two halves with sides swapped, stoppage time, fouls,
  yellow and red cards, offside, throw-ins, corners, free kicks behind a wall,
  penalties, and extra time plus a shootout in drawn cup ties.
- Four formations (4-4-2, 4-3-3, 3-5-2, 4-2-3-1), four mentalities, three
  difficulties, five substitutions, and a stamina model that rewards fresh legs.
- Team AI that slides its shape toward the ball, presses in pairs with a cover
  shadow, overlaps and makes third-man runs; keepers who hold the bisector,
  rush one-on-ones, dive with real reach and distribute to start attacks.
- Live xG, a momentum bar and graph, broadcast commentary, a synthesized
  crowd that roars on goals, confetti, net ripple and a crowd wave.
- Lantern Cup mode: quarter-final, semi-final, final, with the road to the cup
  tracked between ties.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library. The simulation is
deterministic: `node test/sim-test.mjs` plays full AI-versus-AI matches
headlessly and checks kickoff, set pieces, half-time, goals and full-time.

MIT licensed. All clubs, players, art and sounds are original.
