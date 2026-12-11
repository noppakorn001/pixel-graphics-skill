# Shading and palettes

How to build ramps and shade the common forms with `pixel-kit.mjs`.

## Contents

1. Building a ramp
2. Example ramps
3. Tone: from light to ramp step
4. Spheres (planets, moons, balls)
5. Craters and surface detail
6. Cylinders (cans, bodies, poles)
7. Flat-shaded sprites from a pixel map
8. Bevels and 9-slice frames
9. Rings, limbs and very large shapes

## 1. Building a ramp

A ramp is one material's colours from darkest to lightest. Good ramps:

- **Are short.** 5–8 steps for scenery, 3–5 for small sprites. Each extra step
  means more seams and more dithering.
- **Shift hue as they brighten.** Shadows move towards blue/indigo/purple,
  highlights towards yellow/cream. A ramp that only changes brightness looks
  flat and muddy.
- **Change saturation too.** Saturation peaks in the mid-tones; the darkest
  and lightest steps are less saturated.
- **Have even steps in brightness**, so bands look equally wide on a sphere.
- **End below pure white and above pure black.** The darkest step is a deep
  indigo (`#100f1f`), the outline even darker (`#07060f`), the brightest a warm
  off-white (`#f2eee2`). Reserve true white for sparkles and specular glints.

Materials in one scene should share their dark end (all lean the same indigo)
so they sit in the same world.

## 2. Example ramps

```js
const P = {
  // grey stone, warm-lit
  moon:  ramp("#100f1f", "#22213a", "#3a3a54", "#585a70", "#7d7f8f", "#a5a6ad", "#cfcdc8", "#f2eee2"),
  // rust desert
  mars:  ramp("#170b1f", "#33122a", "#5c1d2c", "#8a2e2c", "#b54a31", "#d8723f", "#efa463", "#fbd59a"),
  // ice / water
  ice:   ramp("#0c0b2a", "#142455", "#1b4486", "#236bb4", "#3c98d6", "#74c6ea", "#c2ecf7", "#f2fdff"),
  // vegetation
  land:  ramp("#0b1a1c", "#143323", "#1f532c", "#357a35", "#5e9c3f", "#97bd55", "#d0db82"),
  // gas giant
  gas:   ramp("#1a1029", "#33192f", "#58293a", "#83434a", "#ab6a57", "#cd9468", "#e8bf84", "#f9e5b4"),
  // sprite materials: fewer steps
  cloth: ramp("#3a3a54", "#8d8f9f", "#d9d6cf", "#f6f2e6", "#ffffff"),
  orange: ramp("#4a1530", "#8f2a2e", "#d24a33", "#ff7a45", "#ffb07a", "#ffdcbc"),
  gold:  ramp("#2b1a1c", "#5f3b1f", "#9c6524", "#d69b30", "#f4ca55", "#fff1ad"),
};
```

## 3. Tone: from light to ramp step

Work in a continuous tone (0 = darkest, 1 = lightest), add texture as small
offsets, then snap with `shade(ramp, tone, x, y, spread)`.

```js
let tone = light;          // from sphere() or cylinderTone()
tone += craterTone(p, list); // ±0.1–0.3 for features
if (noise > 0.56) tone -= 0.13; // darker regions
return shade(P.moon, rimTone(tone, lambert, edge), x, y); // spread 0.42 default
```

Offsets of about one ramp step (1/steps, ~0.12 for 8 steps) read as a clear
feature; smaller offsets mostly add dither noise. Prefer thresholds
(`noise > 0.56 ? -0.13 : 0`) over adding raw noise: thresholds give
shapes, raw noise gives grain.

For saturated materials, compress the tone range so the pale top steps are
never reached and the colour stays saturated in the light:
`shade(P.orange, tone * 0.78 + 0.08, x, y, 0.15)`.

## 4. Spheres

`sphere(canvas, { cx, cy, r, surface, halo })` calls `surface` for every pixel
inside the disc with:

- `n` — the surface normal; sample noise at `spin(n, angle)` so the texture is
  seamless and each planet shows a different face
- `light` — 0..1 with low ambient, so the night side goes properly dark
- `lambert` — raw `dot(n, LIGHT)`
- `edge` — true on the silhouette; pass through `rimTone()` for a bright lit
  rim and a dark shadow-side edge

Use `r = size / 2 - 0.5` for a disc that touches the canvas edge without
clipping, or `size / 2 - 1.5` when drawing a `halo` (a one-pixel atmosphere on
the lit limb). Run `cleanOrphans()` afterwards.

To make a feature (a polar cap, a storm) face the viewer, test it against a
tilted axis, for example `dot(n, normalize([0.18, -0.82, 0.55])) > 0.955`
for a cap leaning towards the camera. A cap at exactly the top pole is
foreshortened to a sliver and disappears.

## 5. Craters and surface detail

A crater is a dent: the wall nearer the light is in shadow and the far wall and
raised rim catch the light. `examples/showcase.mjs` has `craterTone()`, which
returns −0.3 for the shadowed inner wall, +0.12 for the lit inner wall and
±0.08–0.16 for the rim. Generate crater centres as random unit vectors with a
size distribution skewed small (`size = min + (max - min) * r ** 2.2`): a few
large craters and many small ones look natural.

Banded planets: `Math.sin((p[1] * bands + warp) * Math.PI)` with a low-frequency
`fbm` warp, thresholded into two or three tone offsets.

## 6. Cylinders

`cylinderTone(u)` gives the light across a vertical cylinder at u (0 = left
edge, 1 = right edge). Use it for cans, rocket bodies, poles and satellite
buses, adding a bright top lip (+0.18) and a dark bottom (−0.2). Low spread
(0–0.25) keeps small cylinders clean.

## 7. Flat-shaded sprites from a pixel map

For small sprites (under ~32 px) hand placement beats procedural shading. Write
the sprite as rows of characters, one palette key per pixel:

```js
const rocket = fromMap([
  ".....ooo......",
  "....oRrdooooo.",
  "...oWWWWWWWRRo",
  "yYGGwwwwwwwrrr",
  "...osssssssddo",
], { o: "#07060f", W: "#f6f2e6", w: "#c9cbd6", s: "#7d7f8f", R: "#ff7a57", r: "#d8473a", d: "#8a2e2c", G: "#585a70", Y: "#ffe08a", y: "#ff9a3d" });
```

Use capital/lower-case pairs for lit/shaded versions of one material (W/w, R/r)
so the map stays readable. Light from the top: the upper rows get the light
letters. `fromMap` throws if rows differ in width or use an unknown key.

## 8. Bevels and 9-slice frames

`frame(size, { outline, highlight, fill, shadow })` draws a tile with stepped
corners, an outline, a 1-px highlight on the top and left (towards the light)
and a 1-px shade on the bottom and right. 9×9 tiles with 2-px corners suit
cards; 7×7 with 1-px corners suit buttons. Make variants (hover, solid, glass,
dark) as separate tiles and swap `border-image-source` in CSS.

## 9. Rings, limbs and very large shapes

- **Ringed planets:** ray-trace the ring plane, then shade it as one or two
  solid bands. Many thin ringlets alias into combs. Compute both shadows: the
  planet's shadow on the ring and the ring's shadow on the planet.
- **Horizons (a planet filling the bottom of a hero):** draw the disc with a
  huge radius centred far below the canvas so only the arc shows. For a
  background behind text, prefer the night side with city lights and a thin
  bright atmosphere on the limb: dramatic, and text stays readable.
- **Nebulae and skies:** low-frequency `fbm`, thresholded into 3–4 dark,
  low-saturation steps with boundary dithering. Keep them dim; they are
  backgrounds. Star tiles should tile seamlessly and use only a few sizes of
  star (1 px, a 3-px plus, occasionally a 5-px glint).
