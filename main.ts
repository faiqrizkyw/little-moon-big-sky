// Little Moon, Big Sky — a working entry for make.fun's "The agent builds a game
// from one prompt" bounty (Node 22, standard library only).
//
// The entry is the X post itself: this program only copies POST.json from
// the repository root to /output/POST.json, where the gate reads the post's
// address. The house then reads the post from X through FxTwitter and
// scores its views + 10x its likes, reposts, quotes and replies.
//
// The game the video shows lives in game/: a tiny browser game built from
// one prompt — "make a tiny browser game where a little moon catches
// falling comets and dodges asteroids." Open game/index.html in a browser
// to play it (60-second rounds, arrow keys / A,D / drag).
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// The POST.json shipped here holds a placeholder address until bos posts
// the video on X; the submitted commit replaces it with the real post URL.
// Nothing else is written: the house reads the post itself from X.
const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(join(BOT_DIR, "POST.json"), join(OUTPUT_DIR, "POST.json"));
} catch (err) {
  console.error(`POST.json could not be copied from ${BOT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}
