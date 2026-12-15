// A larger sprite: a Starship-style two-stage rocket (stainless steel ship on
// a super-heavy booster), drawn with the same steps as SKILL.md.
//
//   node examples/starship.mjs [output-folder]     (default: ./pixel-sprites-out)
//
// What the first review caught, and the fix (see "Failure patterns"):
//   - The steel used the top of its ramp everywhere and read as white paint.
//     Steel now stays in the mid ramp with one specular streak.
//   - Rounded flaps read as soft blobs. They are now angular plates with a
//     straight leading edge and a lit rim.
//
// Size:    28x132 sprite pixels (shown at 3x = 84x396 CSS px)
// Light:   upper left (LIGHT); the heat-shield tiles sit on the shadow side
// Palette: steel (cool greys, warm highlight), tiles (indigo blacks), flame (orange)
// Outline: 1 px deep indigo, then a starfield preview sheet

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Canvas, clamp, cylinderTone, hex, ramp, shade } from "../scripts/pixel-kit.mjs";

const OUT = pathToFileURL(`${resolve(process.argv[2] ?? "pixel-sprites-out")}/`);

const W = 28, H = 132, CX = 14, R = 6; // body spans x 8..19
const STEEL = ramp("#1b1d2e", "#3a3f55", "#626a80", "#8e97a8", "#bcc3cc", "#e6e9ea", "#fbf8ef");
const TILE = ramp("#0b0a16", "#17172a", "#27283d", "#3b3d55");
const FLAME = ramp("#8f2a2e", "#d24a33", "#ff7a45", "#ffb07a", "#fff1c8");
const DARK = hex("#07060f");

// Body outline: ogive nose on the ship, straight barrel everywhere else.
const NOSE = 16, SHIP_END = 54, RING_END = 57, BOOSTER_END = 114, ENGINE_END = 117;
const halfWidth = (y) => {
  if (y < NOSE) {
    const t = (y + 0.5) / NOSE;
    return R * Math.sqrt(1 - (1 - t) ** 2) ** 0.9;
  }
  if (y < ENGINE_END) return R;
  return 0;
};

const ship = new Canvas(W, H);

// Barrel and nose: steel shaded as a cylinder, tiles on the shadow (right) half of the ship.
ship.each((x, y) => {
  const hw = halfWidth(y);
  const dx = x + 0.5 - CX;
  if (!hw || Math.abs(dx) > hw) return;
  const u = (dx + hw) / (2 * hw);
  // Steel stays in the mid ramp; the top step is kept for one specular streak.
  let tone = 0.12 + cylinderTone(u) * 0.66;
  if (Math.abs(u - 0.28) < 0.5 / (2 * hw)) tone = 0.97;
  if (y < SHIP_END && u > 0.56) {
    // Heat shield: dark hex-tile texture, faint highlight row every 3 px.
    const glint = (x + (Math.floor(y / 3) % 2)) % 2 === 0 && y % 3 === 0 ? 0.25 : 0;
    ship.set(x, y, shade(TILE, tone * 0.9 + glint, x, y, 0));
    return;
  }
  if (y >= SHIP_END && y < RING_END) {
    // Hot-staging ring: vented, dark slots between steel posts.
    ship.set(x, y, x % 2 ? shade(TILE, tone * 0.6, x, y, 0) : shade(STEEL, tone - 0.15, x, y, 0));
    return;
  }
  // Weld rings on the steel every 8 rows.
  if (y > NOSE && y % 8 === 0) tone -= 0.12;
  ship.set(x, y, shade(STEEL, tone, x, y, 0.2));
});

// Flaps (side view, one on each side): angular plates with a straight leading
// edge, a flat outer edge and a lit rim on the light side.
function flap(top, bottom, reach) {
  const slope = Math.max(1, Math.floor((bottom - top) / (reach * 2)));
  for (let y = top; y <= bottom; y += 1) {
    const w = Math.min(reach, 1 + Math.floor((y - top) / slope));
    const edge = Math.round(halfWidth(y));
    for (let i = 1; i <= w; i += 1) {
      const rim = i === w || y === top;
      ship.set(CX - edge - i, y, rim ? STEEL[3] : TILE[2]); // light side
      ship.set(CX + edge - 1 + i, y, rim ? TILE[3] : TILE[1]); // shadow side
    }
  }
}
flap(10, 21, 3);
flap(38, 52, 4);

// Booster grid fins: lattice squares sticking out below the ring.
for (let y = RING_END + 1; y <= RING_END + 4; y += 1) {
  for (let i = 1; i <= 3; i += 1) {
    const lattice = (y + i) % 2 === 0;
    ship.set(CX - R - i, y, lattice ? STEEL[4] : STEEL[2]);
    ship.set(CX + R - 1 + i, y, lattice ? STEEL[2] : STEEL[1]);
  }
}

// Chines: thin aerodynamic strakes along the lower booster.
for (let y = 96; y < BOOSTER_END - 2; y += 1) {
  ship.set(CX - R - 1, y, STEEL[3]);
  ship.set(CX + R, y, STEEL[1]);
}

// Engine skirt and bells.
for (let y = BOOSTER_END; y < ENGINE_END; y += 1) {
  for (let x = CX - R; x < CX + R; x += 1) {
    const u = (x + 0.5 - (CX - R)) / (2 * R);
    ship.set(x, y, shade(STEEL, cylinderTone(u) - 0.35 - (y - BOOSTER_END) * 0.08, x, y, 0));
  }
}
for (const bx of [CX - 4, CX - 1, CX + 2]) {
  ship.set(bx, ENGINE_END, TILE[2]);
  ship.set(bx + 1, ENGINE_END, TILE[1]);
}

// Flame: a tapering plume, hottest at the centre and near the engines.
const FLAME_TOP = ENGINE_END + 1;
const flame = new Canvas(W, H);
flame.each((x, y) => {
  if (y < FLAME_TOP) return;
  const t = (y - FLAME_TOP) / (H - FLAME_TOP);
  const hw = 5.5 * (1 - t) ** 0.8 + (t < 0.15 ? 0.5 : 0);
  const dx = Math.abs(x + 0.5 - CX);
  if (dx > hw) return;
  const tone = clamp(1 - dx / (hw + 0.5) * 0.7 - t * 0.75);
  flame.set(x, y, shade(FLAME, tone, x, y, 0.42));
});

ship.cleanOrphans().outline(DARK);
flame.cleanOrphans();
const sprite = new Canvas(W, H).blit(flame, 0, 0).blit(ship, 0, 0);
sprite.savePng(new URL("sprites/starship.png", OUT));
sprite.saveSvg(new URL("sprites/starship.svg", OUT), 3);

// Preview: 4x on a starfield, plus 1x and 2x copies.
const Z = 4, PAD = 12;
const sheet = new Canvas(W * Z + PAD * 2 + 120, H * Z + PAD * 2).fill(hex("#0a0c13"));
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
for (let i = 0; i < 140; i += 1) {
  const x = Math.floor(rnd() * sheet.width), y = Math.floor(rnd() * sheet.height);
  sheet.set(x, y, rnd() > 0.85 ? hex("#f2eee2") : hex("#585a70"));
}
sheet.blit(sprite, PAD, PAD, Z);
sheet.blit(sprite, W * Z + PAD * 2 + 10, PAD);
sheet.blit(sprite, W * Z + PAD * 2 + 50, PAD, 2);
sheet.savePng(new URL("starship.png", OUT));
console.log(`starship ${sprite.width}x${sprite.height}, ${sprite.colorCount()} colours`);
