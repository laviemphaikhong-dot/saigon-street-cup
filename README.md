# Saigon Street Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/laviemphaikhong-dot/saigon-street-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/laviemphaikhong-dot/saigon-street-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Five-a-side street football under the Saigon lights — an original 2D top-down
browser game built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
No libraries, no network, no assets: plain canvas, plain JavaScript, and
WebAudio sounds synthesised live.

## The match

**Saigon Reds** (red) host **Cholon Blues** (blue) for two minutes of street
football. Five players a side — a keeper in yellow, two defenders, two
forwards — on a striped pitch with marked penalty areas, two goals with nets,
and a crowd that sways with the play and erupts when the ball crosses the line.

- **Move** — WASD or the arrow keys steer the ringed player.
- **Sprint** — hold Shift to run faster. Sprinting drains stamina (the green
  bar under your player); a tired player jogs slower until he recovers.
- **Pass** — J (or Z) passes to the best-placed teammate ahead of you.
- **Shoot** — K (or X) shoots at the goal; a shot rises off the grass and
  dips back down.
- **Switch player** — L (or C) takes control of the teammate nearest the ball.
- **Pause** — P or Escape. **Start / restart** — Enter or click.

Teammates hold their formation lanes and push up in support; opponents press
the ball carrier in pairs and can steal it. After every goal the crowd throws
confetti, the teams line up again, and the conceding side kicks off. At the
full-time whistle the result screen shows the final score.

## Play it

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. Nothing is loaded
over the network; the whole game is the static files under `game/`.

## Screenshots

The four scenes in `screenshots/` are real renders of the game's own code,
staged with `?shot=` (`start`, `play`, `goal`, `end`) and the same seed:

| Shot | Scene |
| ---- | ----- |
| `1-cover.jpg` | Kickoff — the whole pitch, both kits, the ball, the scoreboard and the clock |
| `2-play.jpg` | Mid-match, the ball worked up toward the goal |
| `3-goal.jpg` | The GOAL! banner and the celebrating crowd |
| `4-end.jpg` | The full-time screen with the final score |

## Layout

| File | Job |
| ---- | --- |
| `game/index.html` | The page: canvas, status line, loads the game |
| `game/src/main.js` | Boot, the fixed-step loop, screens, shot mode |
| `game/src/config.js` | Every tuning number, team colour and label |
| `game/src/random.js` | Seeded random numbers, so scenes replay exactly |
| `game/src/input.js` | Keyboard and pointer input |
| `game/src/pitch.js` | Pitch geometry: lines, goals, formations |
| `game/src/players.js` | Squads, stamina, the AI brain, passing targets, steals |
| `game/src/ball.js` | Ball physics: dribble, passes, rising shots, bounces, goals |
| `game/src/match.js` | Score, clock, kickoffs, celebrations, full time |
| `game/src/crowd.js` | The stands and the goal confetti |
| `game/src/audio.js` | Synthesised kicks, whistles and crowd roars (WebAudio) |
| `game/src/render.js` | Everything drawn: pitch, kits, ball, scoreboard, screens |
| `game/src/shots.js` | The four screenshot scenes, played forward by the AI |
| `main.ts` | Hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |
| `serve.ts` | A tiny static server for local play |

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and
writes `/output/dossier.json` with the vendored `buildDossier` library. It
runs on Node 22 with the standard library only.

## License

MIT — see [LICENSE](LICENSE).
