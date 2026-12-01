// The sandboxed Chromium runs in its own network namespace, so a
// localhost server in this shell is unreachable from it
// (ERR_CONNECTION_REFUSED). Serve nothing: open the page straight from
// disk, with --allow-file-access-from-files so the ES module import of
// sim.js works from file://.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const OUT = new URL("../frames-game/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const PAGE =
  "file:///home/hatch/workspace/makefun/entries/post-x-game-20261201/game/index.html";

const browser = await puppeteer.launch({
  // Sandboxed image Chromium (kept current); downloaded Chromium is
  // policy-blocked in this cell. Puppeteer needs pipe: true with it.
  executablePath: "/opt/hatch/bin/hatch-chromium-sandbox",
  pipe: true,
  headless: "new",
  args: [
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--allow-file-access-from-files",
    "--window-size=1920,1080",
    "--force-device-scale-factor=1",
  ],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.goto(PAGE, { waitUntil: "networkidle0" });
await page.waitForFunction(() => window.__comet, { timeout: 15000 });
await page.evaluate(() => {
  window.__manual = true;
  window.__comet.restart(18);
});

const FRAMES = 420;
const t0 = Date.now();
for (let i = 0; i < FRAMES; i++) {
  const state = await page.evaluate(() => window.__comet.stepOnce(1 / 30));
  await page.screenshot({ path: join(OUT, `g${String(i).padStart(4, "0")}.png`) });
  if (i % 60 === 0) {
    console.log(
      `frame ${i}: score=${state.score} lives=${state.lives} over=${state.over} ` +
        `elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`,
    );
  }
  if (state.over) break;
}
const final = await page.evaluate(() => window.__comet.stepOnce(0));
console.log(
  `done: ${FRAMES} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s, final=${JSON.stringify(final)}`,
);
await browser.close();
