// Headless runner for Little Moon, Big Sky: steps the real game logic (sim.js)
// with its autopilot at 30 fps and writes a per-frame state trace that the
// video renderer draws. The positions, score, lives and events in the
// video's gameplay are therefore computed by the actual game code.
import { writeFileSync } from "node:fs";
import { createGame, step, autopilot, W, H } from "./sim.js";

const FPS = 30;
const SECONDS = 14;
const SEED = 18; // liveliest 14 s run: score 19, 13 caught, 3 golden

const game = createGame(SEED);
const frames = [];
const dt = 1 / FPS;
for (let i = 0; i < FPS * SECONDS; i++) {
  step(game, autopilot(game), dt);
  frames.push({
    t: +(i / FPS).toFixed(3),
    time: +game.time.toFixed(3),
    score: game.score,
    lives: game.lives,
    caught: game.caught,
    golden: game.golden,
    missed: game.missed,
    hits: game.hits,
    moonX: +game.moonX.toFixed(1),
    flash: +Math.max(0, game.flash).toFixed(2),
    flashText: game.flashText,
    over: game.over,
    comets: game.comets.map((c) => ({
      x: +c.x.toFixed(1),
      y: +c.y.toFixed(1),
      r: c.r,
      golden: c.golden,
    })),
    asteroids: game.asteroids.map((a) => ({
      x: +a.x.toFixed(1),
      y: +a.y.toFixed(1),
      r: +a.r.toFixed(1),
      rot: +a.rot.toFixed(2),
    })),
    stars: game.stars,
  });
  if (game.over) break;
}

const out = {
  seed: SEED,
  fps: FPS,
  logical: { w: W, h: H },
  frames,
  final: {
    score: game.score,
    caught: game.caught,
    golden: game.golden,
    missed: game.missed,
    hits: game.hits,
    lives: game.lives,
    time: +game.time.toFixed(2),
    over: game.over,
  },
};
writeFileSync(new URL("./trace.json", import.meta.url), JSON.stringify(out));
console.log(
  `trace: ${frames.length} frames, ${out.final.time}s, score=${out.final.score} ` +
    `caught=${out.final.caught} golden=${out.final.golden} ` +
    `missed=${out.final.missed} hits=${out.final.hits} lives=${out.final.lives} over=${out.final.over}`,
);
