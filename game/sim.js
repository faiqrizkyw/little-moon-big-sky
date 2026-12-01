// Little Moon, Big Sky — a tiny browser game built from one prompt.
//
// The one prompt:
//   "make a tiny browser game where a little moon slides along the bottom,
//    catches falling comets, and dodges asteroids."
//
// Pure game logic, no DOM here: the browser page (index.html) and the
// headless frame renderer (render-frames.mjs) both run this same file, so
// the gameplay in the video is the real game code running, not a mock.

export const W = 960;
export const H = 600;
export const ROUND_SECONDS = 60;

// Small deterministic RNG so a run can be replayed exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 20261201) {
  const rand = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: rand() * W,
      y: rand() * H,
      r: 0.6 + rand() * 1.6,
      tw: rand() * Math.PI * 2,
    });
  }
  return {
    time: 0,
    score: 0,
    lives: 3,
    caught: 0,
    golden: 0,
    missed: 0,
    hits: 0,
    moonX: W / 2,
    comets: [],
    asteroids: [],
    stars,
    rand,
    spawnT: 0.4,
    astT: 1.4,
    flash: 0, // >0 while a catch/hit banner shows (seconds left)
    flashText: "",
    over: false,
    overReason: "",
  };
}

function spawnComet(g) {
  const golden = g.rand() < 0.12;
  g.comets.push({
    x: 40 + g.rand() * (W - 80),
    y: -20,
    vy: 230 + g.rand() * 90 + g.time * 1.5,
    r: golden ? 16 : 12,
    golden,
    sway: g.rand() * Math.PI * 2,
    swaySpeed: 1 + g.rand() * 2,
  });
}

function spawnAsteroid(g) {
  g.asteroids.push({
    x: 40 + g.rand() * (W - 80),
    y: -26,
    vy: 300 + g.rand() * 110 + g.time * 2,
    r: 20 + g.rand() * 8,
    rot: g.rand() * Math.PI * 2,
    rotSpeed: (g.rand() - 0.5) * 3,
  });
}

// input: -1 (left), 0, or 1 (right). dt in seconds.
export function step(g, input, dt) {
  if (g.over) return;
  g.time += dt;
  if (g.flash > 0) g.flash -= dt;

  const speed = 540;
  g.moonX += input * speed * dt;
  g.moonX = Math.max(55, Math.min(W - 55, g.moonX));

  g.spawnT -= dt;
  if (g.spawnT <= 0) {
    spawnComet(g);
    g.spawnT = Math.max(0.32, 0.75 - g.time * 0.004);
  }
  g.astT -= dt;
  if (g.astT <= 0) {
    spawnAsteroid(g);
    g.astT = Math.max(0.9, 1.7 - g.time * 0.006);
  }

  const moonY = H - 62;
  const moonHalf = 55;

  for (const c of g.comets) {
    c.y += c.vy * dt;
    c.sway += c.swaySpeed * dt;
    c.x += Math.sin(c.sway) * 22 * dt;
  }
  for (const a of g.asteroids) {
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
  }

  // Catch comets that reach the moon, drop ones that fall past.
  g.comets = g.comets.filter((c) => {
    if (c.y > H + 30) {
      g.missed += 1;
      return false;
    }
    if (c.y > moonY - 26 && c.y < moonY + 30 && Math.abs(c.x - g.moonX) < moonHalf + c.r) {
      const pts = c.golden ? 3 : 1;
      g.score += pts;
      g.caught += 1;
      if (c.golden) g.golden += 1;
      g.flash = 0.7;
      g.flashText = c.golden ? `GOLDEN COMET  +${pts}` : `CAUGHT  +${pts}`;
      return false;
    }
    return true;
  });

  // Asteroids cost a life on contact.
  g.asteroids = g.asteroids.filter((a) => {
    if (a.y > H + 40) return false;
    if (a.y > moonY - 30 && a.y < moonY + 32 && Math.abs(a.x - g.moonX) < moonHalf + a.r - 8) {
      g.lives -= 1;
      g.hits += 1;
      g.flash = 0.9;
      g.flashText = g.lives > 0 ? "OUCH — ASTEROID!" : "GAME OVER";
      if (g.lives <= 0) {
        g.over = true;
        g.overReason = "The asteroids got the moon.";
      }
      return false;
    }
    return true;
  });

  if (g.time >= ROUND_SECONDS && !g.over) {
    g.over = true;
    g.overReason = "Round complete — the moon survived!";
  }
}

// Autopilot: steer toward the nearest catchable comet, sidestep an
// asteroid that is about to land on the moon. The browser game uses this
// for its attract/demo mode, and the video's gameplay is this same code.
export function autopilot(g) {
  let target = null;
  let bestY = -Infinity;
  for (const c of g.comets) {
    if (c.y > bestY && c.y < H - 120) {
      bestY = c.y;
      target = c;
    }
  }
  let move = 0;
  if (target) {
    const dx = target.x - g.moonX;
    if (dx > 12) move = 1;
    else if (dx < -12) move = -1;
  }
  for (const a of g.asteroids) {
    if (a.y > H - 260 && Math.abs(a.x - g.moonX) < 95) {
      // Dodge away from the incoming rock, unless a comet is right there.
      move = a.x >= g.moonX ? -1 : 1;
      break;
    }
  }
  return move;
}

// Draw the current state on a Canvas 2D context (browser).
export function draw(g, ctx) {
  ctx.fillStyle = "#120a18";
  ctx.fillRect(0, 0, W, H);

  // Starfield.
  for (const s of g.stars) {
    const a = 0.35 + 0.3 * Math.sin(g.time * 2 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Horizon glow.
  const glow = ctx.createLinearGradient(0, H - 160, 0, H);
  glow.addColorStop(0, "rgba(196,28,131,0)");
  glow.addColorStop(1, "rgba(196,28,131,0.35)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, H - 160, W, 160);

  // Comets: glowing head + tail.
  for (const c of g.comets) {
    const col = c.golden ? "#ffd94d" : "#7fe7ff";
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 34);
    ctx.lineTo(c.x, c.y - 6);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(c.x - 3, c.y - 3, c.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Asteroids: cratered rocks.
  for (const a of g.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = "#8a7f8c";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rr = a.r * (0.85 + 0.15 * Math.sin(i * 2.7));
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5d5460";
    ctx.beginPath();
    ctx.arc(-a.r * 0.3, -a.r * 0.2, a.r * 0.22, 0, Math.PI * 2);
    ctx.arc(a.r * 0.35, a.r * 0.3, a.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The moon: crescent + glow.
  const moonY = H - 62;
  const mg = ctx.createRadialGradient(g.moonX, moonY, 10, g.moonX, moonY, 70);
  mg.addColorStop(0, "rgba(255,244,214,0.55)");
  mg.addColorStop(1, "rgba(255,244,214,0)");
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(g.moonX, moonY, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff4d6";
  ctx.beginPath();
  ctx.arc(g.moonX, moonY, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#120a18";
  ctx.beginPath();
  ctx.arc(g.moonX + 18, moonY - 8, 36, 0, Math.PI * 2);
  ctx.fill();

  // HUD.
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`SCORE  ${g.score}`, 20, 40);
  ctx.textAlign = "right";
  ctx.fillText(`♥`.repeat(Math.max(0, g.lives)) + `  ${Math.max(0, Math.ceil(ROUND_SECONDS - g.time))}s`, W - 20, 40);
  ctx.textAlign = "center";
  if (g.flash > 0) {
    ctx.globalAlpha = Math.min(1, g.flash * 2);
    ctx.fillStyle = "#ffd94d";
    ctx.font = "bold 30px system-ui, sans-serif";
    ctx.fillText(g.flashText, W / 2, 92);
    ctx.globalAlpha = 1;
  }
  if (g.over) {
    ctx.fillStyle = "rgba(18,10,24,0.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.fillText(g.lives > 0 ? "ROUND COMPLETE!" : "GAME OVER", W / 2, H / 2 - 20);
    ctx.font = "26px system-ui, sans-serif";
    ctx.fillStyle = "#ffd94d";
    ctx.fillText(`Final score: ${g.score}  •  comets caught: ${g.caught}`, W / 2, H / 2 + 30);
    ctx.fillStyle = "#d8c9d4";
    ctx.font = "20px system-ui, sans-serif";
    ctx.fillText(g.overReason, W / 2, H / 2 + 66);
  }
}
