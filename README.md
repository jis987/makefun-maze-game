# makefun-maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/jis987/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/jis987/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Hedge — The Dusk Labyrinth.** A complete original maze game in three hedge gardens at dusk. You are the keeper, lantern in hand: find the brass key hidden off the true path, unlock the iron gate, and reach the gold EXIT arch. The whole maze is on screen — gravel paths between deep green hedges — but your garden map only fills in where your feet have actually been, and unexplored ground sits under a blue dusk dim. Fireflies are worth 150, oil flasks keep the lantern bright, thorn beds slow you and add 3 seconds, and every run is timed with every step counted against par.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

Or serve `game/` with any static HTTP server and open `game/index.html`. No build step, no network requests, no install.

## Play

- **WASD / arrow keys** — walk the gravel paths
- **Mouse click** — click any path and the keeper strolls there by the shortest way (the dotted ribbon shows the route)
- **Objective** — brass key → iron gate → gold EXIT arch, in each of the three gardens
- **Fireflies** +150 · **oil flasks** refill the lantern (light shrinks as oil burns) · **thorns** slow you and add 3 s
- **P** pause · **R** restart garden (−300) · **M** mute · **H** help · **Enter** start / next garden

Scoring: key +250, gate +200, fireflies +150, garden clear +1000 plus time and step bonuses for beating par. Finish all three gardens for a keeper's grade from C to S. Sounds — gravel steps, firefly chimes, the iron gate, a dusk pad — are synthesized live with WebAudio; all art is drawn on canvas.

## Layout

- `game/index.html` — the page (canvas + module script)
- `game/style.css` — dusk-garden page chrome
- `game/src/main.js` — game state, levels, input, click-to-walk, scoring, demo scenes
- `game/src/maze.js` — seeded maze generation (backtracker + braiding), BFS pathfinding, distance fields
- `game/src/render.js` — hedges, lantern light, keeper, HUD, filling garden map, screens
- `game/src/audio.js` — synthesized WebAudio effects and pad
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game
