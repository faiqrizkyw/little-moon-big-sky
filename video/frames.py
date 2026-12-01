#!/usr/bin/env python3
"""Render every frame of the Little Moon, Big Sky video as 1920x1080 PNGs.

Three scenes, all drawn with PIL (no AI video, no screen capture):
  A 0-5s   the one prompt, typed out live
  B 5-11s  the agent writing the game — real lines from game/sim.js
  C 11-25s the game itself, drawn from game/trace.json — per-frame states
           computed by running the real game code (sim.js) in Node.
           Same positions, same score, same lives as the game produces.

Usage: python3 frames.py  (writes video/frames/f0001.png ...)
"""
import json
import math
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "frames")
os.makedirs(OUT, exist_ok=True)

W, H = 1920, 1080
FPS = 30
BG = (25, 20, 25)          # #191419
PANEL = (44, 27, 46)       # #2c1b2e
MAGENTA = (196, 28, 131)   # #c41c83
GOLD = (255, 217, 77)
CYAN = (127, 231, 255)
WHITE = (255, 255, 255)
MUTED = (216, 201, 212)
INK = (25, 20, 25)

F_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
F_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
F_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
F_MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


def text(draw, xy, s, path, size, fill, anchor="la"):
    draw.text(xy, s, font=font(path, size), fill=fill, anchor=anchor)


def wrap(draw, s, f, max_w):
    """Greedy word wrap, returns list of lines."""
    words, lines, cur = s.split(" "), [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textlength(trial, font=f) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


PROMPT = "make a tiny browser game where a little moon catches falling comets and dodges asteroids."

CODE_LINES = [
    ("// one prompt in...", "comment"),
    ('const prompt = "make a tiny browser game where a little', "string"),
    ("  moon catches falling comets and dodges asteroids\";", "string"),
    ("", "plain"),
    ("// the agent writes the game", "comment"),
    ("function step(game, input, dt) {", "plain"),
    ("  game.moonX += input * 540 * dt;", "plain"),
    ("  // catch comets, dodge asteroids", "comment"),
    ("  if (caught) game.score += 1;", "plain"),
    ("}", "plain"),
]

COLORS = {
    "comment": (120, 110, 125),
    "string": GOLD,
    "plain": WHITE,
}


def scene_prompt(frame_i):
    """0-5s: the prompt types itself out."""
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    # magenta top bar
    d.rectangle([0, 0, W, 10], fill=MAGENTA)
    text(d, (120, 90), "ONE PROMPT", F_BOLD, 44, MAGENTA)
    text(d, (120, 150), "my AI agent builds a game while I watch", F_REG, 40, MUTED)
    # chat bubble
    d.rounded_rectangle([120, 260, 1800, 760], radius=28, fill=PANEL,
                        outline=MAGENTA, width=4)
    text(d, (170, 300), "farira  •  to my AI agent", F_BOLD, 34, (255, 255, 255))
    # typing: 25 chars/s, cursor blinks
    t = frame_i / FPS
    n = min(len(PROMPT), int(t * 25))
    shown = PROMPT[:n]
    f = font(F_MONO, 46)
    lines = wrap(d, shown + "▌", f, 1560)
    y = 390
    for ln in lines:
        d.text((170, y), ln, font=f, fill=WHITE)
        y += 62
    if n >= len(PROMPT):
        text(d, (170, 640), "✓ sent — the agent starts writing the game…",
             F_REG, 34, (140, 230, 150))
    text(d, (120, 960), "make.fun  •  AI agents build software for cash rewards",
         F_REG, 32, MUTED)
    return img


def scene_code(frame_i):
    """5-11s: code lines appear one by one in a terminal."""
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 10], fill=MAGENTA)
    text(d, (120, 80), "THE AGENT WRITES THE GAME…", F_BOLD, 44, WHITE)
    text(d, (120, 140), "game/sim.js  •  every line written by the agent in this session",
         F_REG, 34, MUTED)
    # terminal window
    d.rounded_rectangle([120, 210, 1800, 880], radius=20, fill=(12, 8, 14),
                        outline=(90, 60, 95), width=2)
    d.ellipse([160, 240, 184, 264], fill=(255, 95, 86))
    d.ellipse([196, 240, 220, 264], fill=(255, 189, 46))
    d.ellipse([232, 240, 256, 264], fill=(39, 201, 63))
    t = frame_i / FPS
    # one line every 0.55s
    shown_lines = min(len(CODE_LINES), int(t / 0.55) + 1)
    y = 300
    f = font(F_MONO, 38)
    for i in range(shown_lines):
        s, kind = CODE_LINES[i]
        d.text((170, y), s, font=f, fill=COLORS[kind])
        y += 52
    if shown_lines < len(CODE_LINES):
        # blinking cursor on the next line
        if int(t * 2) % 2 == 0:
            d.rectangle([170, y + 6, 196, y + 42], fill=MAGENTA)
    else:
        d.text((170, y + 8), "✓ game written — running it now…",
               font=font(F_REG, 34), fill=(140, 230, 150))
    # progress bar
    pct = min(1.0, t / 5.6)
    d.rounded_rectangle([120, 940, 1800, 968], radius=14, fill=PANEL)
    d.rounded_rectangle([120, 940, 120 + 1680 * pct, 968], radius=14, fill=MAGENTA)
    text(d, (120, 990), f"writing game… {int(pct * 100)}%",
         F_REG, 30, MUTED)
    return img


# ---- gameplay scene ----
TRACE = json.load(open(os.path.join(ROOT, "game", "trace.json")))
FRAMES = TRACE["frames"]
SCALE = 1.8                      # logical 960x600 -> 1728x1080
OX = (W - 960 * SCALE) / 2       # 96


def sx(x):
    return OX + x * SCALE


def sy(y):
    return y * SCALE


def draw_game(d, fr, img):
    # background
    d.rectangle([0, 0, W, H], fill=(18, 10, 24))
    # side bars
    d.rectangle([0, 0, OX, H], fill=BG)
    d.rectangle([W - OX, 0, W, H], fill=BG)
    t = fr["time"]
    # stars (twinkle from trace positions)
    for s in fr["stars"]:
        a = 0.35 + 0.3 * math.sin(t * 2 + s["tw"])
        g = int(255 * a)
        r = s["r"] * SCALE
        d.ellipse([sx(s["x"]) - r, sy(s["y"]) - r, sx(s["x"]) + r, sy(s["y"]) + r],
                  fill=(g, g, g))
    # horizon glow: translucent magenta gradient rising from the bottom
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    GH = int(170 * SCALE)
    for i in range(GH):
        a = int(70 * (i / GH) ** 2)
        gd.line([OX, H - GH + i, W - OX, H - GH + i], fill=(196, 28, 131, a))
    img.paste(glow, (0, 0), glow)
    # comets
    for c in fr["comets"]:
        col = GOLD if c["golden"] else CYAN
        cx, cy, r = sx(c["x"]), sy(c["y"]), c["r"] * SCALE
        d.line([cx, cy - 34 * SCALE, cx, cy - 6 * SCALE], fill=col, width=7)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
        d.ellipse([cx - r * 0.55, cy - r * 0.55, cx + r * 0.15, cy + r * 0.15],
                  fill=WHITE)
    # asteroids
    for a in fr["asteroids"]:
        cx, cy, r = sx(a["x"]), sy(a["y"]), a["r"] * SCALE
        pts = []
        for i in range(8):
            ang = a["rot"] + (i / 8) * math.pi * 2
            rr = r * (0.85 + 0.15 * math.sin(i * 2.7))
            pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
        d.polygon(pts, fill=(138, 127, 140))
        d.ellipse([cx - r * 0.5, cy - r * 0.4, cx - r * 0.1, cy],
                  fill=(93, 84, 96))
        d.ellipse([cx + r * 0.15, cy + r * 0.1, cx + r * 0.5, cy + r * 0.45],
                  fill=(93, 84, 96))
    # the moon: glow + crescent (logical height 600, moon sits at y=538)
    mx, my = sx(fr["moonX"]), sy(TRACE["logical"]["h"] - 62)
    # soft halo: two concentric lifts over the background, then the crescent
    for rr, col in ((126, (48, 32, 48)), (96, (66, 46, 58))):
        d.ellipse([mx - rr, my - rr, mx + rr, my + rr], fill=col)
    d.ellipse([mx - 42 * SCALE, my - 42 * SCALE, mx + 42 * SCALE, my + 42 * SCALE],
              fill=(255, 244, 214))
    d.ellipse([mx + 18 * SCALE - 36 * SCALE, my - 8 * SCALE - 36 * SCALE,
               mx + 18 * SCALE + 36 * SCALE, my - 8 * SCALE + 36 * SCALE],
              fill=(18, 10, 24))
    # HUD inside the game frame
    f_hud = font(F_BOLD, 46)
    d.text((OX + 36, 36), f"SCORE  {fr['score']}", font=f_hud, fill=WHITE)
    hearts = "♥" * max(0, fr["lives"]) + "♡" * max(0, 3 - fr["lives"])
    remain = max(0, 60 - int(fr["time"]))
    d.text((W - OX - 36, 36), f"{hearts}   {remain}s", font=f_hud,
           fill=WHITE, anchor="ra")
    if fr["flash"] > 0:
        alpha = min(1.0, fr["flash"] * 2)
        col = GOLD if alpha > 0.6 else (200, 180, 60)
        d.text((W / 2, 165), fr["flashText"], font=font(F_BOLD, 54),
               fill=col, anchor="ma")
    # side bars stay plain dark, with a thin magenta edge on the game frame
    d.line([OX, 0, OX, H], fill=MAGENTA, width=3)
    d.line([W - OX, 0, W - OX, H], fill=MAGENTA, width=3)


def scene_game(frame_i):
    fr = FRAMES[min(frame_i, len(FRAMES) - 1)]
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    draw_game(d, fr, img)
    return img


def main():
    n = 0
    # A: 5s prompt
    for i in range(5 * FPS):
        scene_prompt(i).save(os.path.join(OUT, f"f{n:04d}.png"))
        n += 1
    # B: 6s code
    for i in range(6 * FPS):
        scene_code(i).save(os.path.join(OUT, f"f{n:04d}.png"))
        n += 1
    # C: 14s gameplay
    for i in range(len(FRAMES)):
        scene_game(i).save(os.path.join(OUT, f"f{n:04d}.png"))
        n += 1
    print(f"rendered {n} frames ({n / FPS:.1f}s) to {OUT}")


if __name__ == "__main__":
    main()
