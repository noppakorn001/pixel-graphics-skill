// Draws this project's pixel graphics.
//
//   node scripts/generate-sprites.mjs
//
// Visual direction (decide these once, before drawing; every asset follows them):
//   Scale:   3 CSS px per sprite pixel (phones: 2x for everything at once)
//   Light:   upper left, slightly in front (LIGHT from pixel-kit)
//   Palette: the ramps in P below; shadows lean indigo, highlights lean warm
//   Outline: OUTLINE on small sprites over busy backgrounds; none on scenery
//
// Asset list (source size -> displayed size):
//   hero-moon.png   48x48  -> 144x144
//   icon-*.svg      32x32  -> 96x96 (and *-sm.svg 16x16 -> 48x48)
//   frame-card.png   9x9   -> border-image 4 fill / 12px
//
// Output is deterministic: the same script always draws the same pixels.

import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import {
  Canvas,
  LIGHT,
  clamp,
  cylinderTone,
  dot,
  fbm,
  frame,
  fromMap,
  hex,
  ramp,
  rimTone,
  shade,
  sphere,
  spin,
} from "./pixel-kit.mjs";

const OUT = pathToFileURL(`${resolve("public/sprites")}/`); // where the site serves sprites from
const PREVIEW = pathToFileURL(`${resolve(".sprite-preview")}/`); // contact sheets, not shipped
const SCALE = 3;
const OUTLINE = hex("#07060f");

/* ---------- Palette: one ramp per material, darkest first ---------- */

const P = {
  stone: ramp("#100f1f", "#22213a", "#3a3a54", "#585a70", "#7d7f8f", "#a5a6ad", "#cfcdc8", "#f2eee2"),
  accent: ramp("#4a1530", "#8f2a2e", "#d24a33", "#ff7a45", "#ffb07a", "#ffdcbc"),
};

/* ---------- Assets ---------- */

function heroMoon(size = 48, seed = 1) {
  const canvas = new Canvas(size, size);
  sphere(canvas, {
    cx: size / 2,
    cy: size / 2,
    r: size / 2 - 0.5,
    surface: ({ n, x, y, light, lambert, edge }) => {
      const p = spin(n, 1.2);
      let tone = light;
      if (fbm(p.map((v) => v * 1.8), seed, 4) > 0.56) tone -= 0.13;
      return shade(P.stone, rimTone(tone, lambert, edge), x, y);
    },
  });
  return canvas.cleanOrphans();
}

// Icons are drawn in 0..1 coordinates (u, v) so one drawing works at two sizes.
function iconExample(size) {
  const canvas = new Canvas(size, size);
  canvas.each((x, y, u, v) => {
    const inside = Math.hypot(u - 0.5, v - 0.5) < 0.4;
    if (!inside) return;
    const n = [(u - 0.5) / 0.4, (v - 0.5) / 0.4, 0];
    n[2] = Math.sqrt(Math.max(0, 1 - n[0] ** 2 - n[1] ** 2));
    const tone = clamp(0.1 + 0.85 * clamp(dot(n, LIGHT) + 0.2));
    canvas.set(x, y, shade(P.accent, tone * 0.78 + 0.08, x, y, 0.15));
  });
  return canvas.outline(OUTLINE);
}

const cardFrame = () => frame(9, { outline: "#3a3f52", highlight: "#2a2f3d", fill: "#111420", shadow: "#05060a" });

/* ---------- Contact sheet: look at this before integrating ---------- */

function contactSheet(name, canvases, { zoom = 5, gap = 6, background = "#0a0c13" } = {}) {
  const width = canvases.reduce((sum, c) => sum + c.width + gap, gap);
  const height = Math.max(...canvases.map((c) => c.height)) + gap * 2;
  const sheet = new Canvas(width * zoom, height * zoom).fill(hex(background));
  let left = gap;
  for (const canvas of canvases) {
    sheet.blit(canvas, left * zoom, Math.round((height - canvas.height) / 2) * zoom, zoom);
    left += canvas.width + gap;
  }
  sheet.savePng(new URL(`${name}.png`, PREVIEW));
}

/* ---------- Write everything ---------- */

const moon = heroMoon();
const icon = iconExample(32);
const iconSmall = iconExample(16);
const card = cardFrame();

moon.savePng(new URL("hero-moon.png", OUT));
icon.saveSvg(new URL("icon-example.svg", OUT), SCALE);
iconSmall.saveSvg(new URL("icon-example-sm.svg", OUT), SCALE);
card.savePng(new URL("frame-card.png", OUT));

contactSheet("sheet", [moon, icon, iconSmall, card]);

for (const [name, canvas] of Object.entries({ moon, icon, iconSmall, card })) {
  console.log(`${name}: ${canvas.width}x${canvas.height}, ${canvas.colorCount()} colours`);
}
