// Draws a small example set with pixel-kit: three planets, a hand-mapped
// rocket, two 9-slice frames, a contact sheet and a dithering study.
//
//   node examples/showcase.mjs [output-folder]     (default: ./pixel-sprites-out)
//
// Every image is deterministic, so re-running changes nothing.

import {
  Canvas,
  LIGHT,
  clamp,
  dot,
  fbm,
  fromMap,
  frame,
  hex,
  normalize,
  ramp,
  random,
  rimTone,
  shade,
  sphere,
  spin,
} from "../scripts/pixel-kit.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const OUT = pathToFileURL(`${resolve(process.argv[2] ?? "pixel-sprites-out")}/`);

// Hue-shifted ramps, darkest first: shadows lean indigo, highlights lean warm.
const P = {
  moon: ramp("#100f1f", "#22213a", "#3a3a54", "#585a70", "#7d7f8f", "#a5a6ad", "#cfcdc8", "#f2eee2"),
  mars: ramp("#170b1f", "#33122a", "#5c1d2c", "#8a2e2c", "#b54a31", "#d8723f", "#efa463", "#fbd59a"),
  ice: ramp("#0c0b2a", "#142455", "#1b4486", "#236bb4", "#3c98d6", "#74c6ea", "#c2ecf7", "#f2fdff"),
  polar: ramp("#3b3f6b", "#7d8fbd", "#c8d8ef", "#f6fbff"),
};

/* ---------- Craters: the wall facing the light is in shadow ---------- */

function craters(seed, count, minSize, maxSize) {
  const next = random(seed);
  return Array.from({ length: count }, () => {
    const z = next() * 2 - 1;
    const angle = next() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    return { centre: [r * Math.cos(angle), r * Math.sin(angle), z], size: minSize + (maxSize - minSize) * next() ** 2.2 };
  });
}

function craterTone(n, list) {
  for (const { centre, size } of list) {
    if (centre[2] < -0.2) continue;
    const angle = Math.acos(clamp(dot(n, centre), -1, 1));
    if (angle > size * 1.3) continue;
    const offset = [n[0] - centre[0], n[1] - centre[1], n[2] - centre[2]];
    const towardsLight = dot(offset, LIGHT) / Math.sin(size);
    if (angle <= size) return towardsLight > 0.1 ? -0.3 : towardsLight < -0.5 ? 0.12 : -0.1;
    return towardsLight > 0.25 ? -0.08 : towardsLight < -0.2 ? 0.16 : 0;
  }
  return 0;
}

/* ---------- Planets ---------- */

function moon(size, seed) {
  const canvas = new Canvas(size, size);
  const list = craters(seed, 16, 0.1, 0.34);
  sphere(canvas, {
    cx: size / 2,
    cy: size / 2,
    r: size / 2 - 0.5,
    surface: ({ n, x, y, light, lambert, edge }) => {
      const p = spin(n, 1.7);
      let tone = light + craterTone(p, list);
      if (fbm(p.map((v) => v * 1.8), seed, 4) > 0.56) tone -= 0.13; // dark maria
      return shade(P.moon, rimTone(tone, lambert, edge), x, y);
    },
  });
  return canvas.cleanOrphans();
}

function mars(size, seed) {
  const canvas = new Canvas(size, size);
  const list = craters(seed + 9, 9, 0.06, 0.16);
  sphere(canvas, {
    cx: size / 2,
    cy: size / 2,
    r: size / 2 - 0.5,
    surface: ({ n, x, y, light, lambert, edge }) => {
      const p = spin(n, 2.4);
      // The pole leans towards the viewer so the ice cap reads as a cap.
      const pole = dot(n, normalize([0.18, -0.82, 0.55]));
      const capEdge = 0.955 + (fbm(p.map((v) => v * 5), seed + 3, 3) - 0.5) * 0.08;
      if (pole > capEdge) return shade(P.polar, rimTone(light - 0.05, lambert, edge), x, y);
      const terrain = fbm(p.map((v) => v * 2.2), seed, 5);
      let tone = light + craterTone(p, list);
      if (terrain > 0.58) tone -= 0.17;
      else if (terrain > 0.53) tone -= 0.08;
      else if (terrain < 0.36) tone += 0.07;
      return shade(P.mars, rimTone(tone, lambert, edge), x, y);
    },
  });
  return canvas.cleanOrphans();
}

function icePlanet(size, seed) {
  const canvas = new Canvas(size, size);
  sphere(canvas, {
    cx: size / 2,
    cy: size / 2,
    r: size / 2 - 1.5,
    halo: [hex("#3c98d6aa"), hex("#c2ecf7cc")],
    surface: ({ n, x, y, light, lambert, edge }) => {
      const p = spin(n, 0.6);
      const warp = fbm(p.map((v) => v * 2.4), seed, 4) - 0.5;
      const band = Math.sin((p[1] * 7.5 + warp * 2.6) * Math.PI);
      const tone = light + (band > 0.45 ? 0.1 : band < -0.55 ? -0.09 : 0);
      return shade(P.ice, rimTone(tone, lambert, edge), x, y);
    },
  });
  return canvas.cleanOrphans();
}

/* ---------- A hand-mapped sprite, lit from above ---------- */

const rocket = () =>
  fromMap(
    [
      ".....ooo..............",
      "....oRro..............",
      "....oRrdooooooooooo...",
      "...oWWWWWWWWWWWWRRRoo.",
      "yYGGWWWWWWBBWWWWRRRRo.",
      "YYGGwwwwwwBbwwwwrrrrro",
      "yYGGssssssssssssdddo..",
      "...ossssssssssssddoo..",
      "....odrdooooooooooo...",
      "....odro..............",
      ".....ooo..............",
    ],
    {
      o: "#07060f", W: "#f6f2e6", w: "#c9cbd6", s: "#7d7f8f", R: "#ff7a57", r: "#d8473a",
      d: "#8a2e2c", B: "#9fdcff", b: "#236bb4", G: "#585a70", Y: "#ffe08a", y: "#ff9a3d",
    },
  );

/* ---------- The dithering comparison ---------- */

// The same lit sphere four ways. Only "boundary dither" is the target look.
function ditherStudy(size, mode) {
  const canvas = new Canvas(size, size);
  sphere(canvas, {
    cx: size / 2,
    cy: size / 2,
    r: size / 2 - 0.5,
    surface: ({ x, y, light }) => {
      if (mode === "smooth") {
        // A continuous gradient: dozens of colours, reads as a blurry render.
        const a = [0x10, 0x0f, 0x1f];
        const b = [0xf2, 0xee, 0xe2];
        const c = a.map((v, i) => Math.round(v + (b[i] - v) * light));
        return ((c[0] << 24) | (c[1] << 16) | (c[2] << 8) | 0xff) >>> 0;
      }
      const spread = { banded: 0, boundary: 0.42, noisy: 2.2 }[mode];
      return shade(P.moon, light, x, y, spread);
    },
  });
  return canvas;
}

/* ---------- Write files ---------- */

const sprites = {
  moon: moon(48, 11),
  mars: mars(40, 7),
  "ice-planet": icePlanet(44, 3),
  rocket: rocket(),
  "frame-card": frame(9, { outline: "#3a3f52", highlight: "#2a2f3d", fill: "#111420", shadow: "#05060a" }),
  "frame-button": frame(7, { outline: "#e8e9ee", highlight: "#ffffff", fill: "#c9cbd6", shadow: "#7d7f8f" }),
};

for (const [name, canvas] of Object.entries(sprites)) {
  canvas.savePng(new URL(`sprites/${name}.png`, OUT));
  canvas.saveSvg(new URL(`sprites/${name}.svg`, OUT), 3);
  console.log(`sprites/${name} ${canvas.width}x${canvas.height}, ${canvas.colorCount()} colours`);
}

// Contact sheet: every sprite at 5x on the dark background they are drawn for.
const SCALE = 5;
const GAP = 8;
const sheetItems = [sprites.moon, sprites.mars, sprites["ice-planet"], sprites.rocket];
const sheetWidth = sheetItems.reduce((sum, c) => sum + c.width + GAP, GAP);
const sheetHeight = Math.max(...sheetItems.map((c) => c.height)) + GAP * 2;
const sheet = new Canvas(sheetWidth * SCALE, sheetHeight * SCALE).fill(hex("#0a0c13"));
let left = GAP;
for (const canvas of sheetItems) {
  sheet.blit(canvas, left * SCALE, Math.round((sheetHeight - canvas.height) / 2) * SCALE, SCALE);
  left += canvas.width + GAP;
}
sheet.savePng(new URL("showcase.png", OUT));

// Dither study: smooth / banded / boundary dither / noisy, left to right.
const studies = ["smooth", "banded", "boundary", "noisy"].map((mode) => ditherStudy(32, mode));
const study = new Canvas((32 * 4 + GAP * 5) * SCALE, (32 + GAP * 2) * SCALE).fill(hex("#0a0c13"));
studies.forEach((canvas, i) => study.blit(canvas, (GAP + i * (32 + GAP)) * SCALE, GAP * SCALE, SCALE));
study.savePng(new URL("dither-study.png", OUT));

console.log(`wrote everything to ${OUT.pathname}`);
