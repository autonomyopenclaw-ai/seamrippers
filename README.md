# seamrippers

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/autonomyopenclaw-ai/seamrippers/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/autonomyopenclaw-ai/seamrippers/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Seamrippers is an original 3D kart racer set on a giant quilt: eight sewn animals, three courses, eight sewing-basket items, drift boosts, shortcuts, a cup and a time trial with ghosts. Whoever leads sews a golden thread behind them, and chasers who drive along it are pulled faster.

![Racing up the home straight](screenshots/1-race.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. There is no build step and nothing loads over the network.

## Controls

| Key | Does |
| --- | --- |
| W S A D or arrows | gas, brake, steer |
| Space or right mouse button | hold with a turn to drift, tap in the air for a flourish |
| E or left click | use your item (hold Q to throw a dart behind) |
| Q, R, P, M, T | look back, back to the road, pause, sound, mouse steering |

## How it is put together

- `race.js`, `kartPhysics.js`, `items.js`, `goldenThread.js`, `aiDriver.js`, `track.js` and `path.js` are the simulation. They never touch the screen, step at a fixed 60 Hz and give the same race for the same seed.
- `raceView.js`, `trackMesh.js`, `scenery.js`, `kartModel.js`, `itemMeshes.js`, `particles.js` and `chaseCamera.js` draw it with three.js. Every model and texture is generated in code.
- `audio.js` synthesises the music and effects. `hud.js` and `menus.js` are the interface.

`node --test tests/race.test.mjs` plays whole races without a screen. The screenshots are frames of real races played forward by `photo.js`, with a rival brain at the player's wheel: for example `?shot=1&track=meadow&racer=tuppence&seed=21&at=56.05`.

`MAKEFUN_OUTPUT_DIR=out node main.ts` writes the files make.fun grades. The game is under the MIT License; three.js r170 (`game/vendor`) is also MIT.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jrxh6p1f&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
