---
name: pixel-art
description: Draw and ship high-quality pixel art for websites and apps — sprites, icons, planets, backgrounds, UI frames, pixel fonts — generated from code with one pixel scale, one light source, hue-shifted palettes and controlled dithering, then integrated with crisp CSS. Use this skill whenever the user wants pixel art, 8-bit/16-bit/retro/arcade visuals, a "pixel style" site or game UI, to upgrade or clean up existing pixel art, to make sprites look "higher quality", or to fix blurry, mixed-size or inconsistent pixel graphics, even if they don't say "skill" or name a technique.
---

# High-quality pixel art

Pixel art reads as "high quality" when it looks like one artist drew all of it
on one grid under one light. Most low-quality pixel art fails on consistency,
not detail: pixels of different sizes on the same page, sprites lit from
different sides, noisy dithering, blurry scaling, smooth gradients pretending to
be pixel art. This skill is a workflow that keeps everything consistent, plus a
small toolkit for drawing it from code.

## The toolkit

`scripts/pixel-kit.mjs` is a dependency-free Node module (Node 18+). Copy it into
the project (for example `scripts/pixel-kit.mjs`) and write a generator script
that imports it. It gives you:

- `Canvas` with `set/get/each/line/blit`, `cleanOrphans()`, `outline()`,
  `savePng()`, `saveSvg(path, scale)`, `scaled()`, `colorCount()`
- `ramp()`, `shade(colors, tone, x, y, spread)` — palette ramps and boundary dithering
- `sphere()`, `rimTone()`, `cylinderTone()`, `LIGHT` — consistent lighting
- `fbm()`, `random()`, `spin()` — seeded noise, so output is deterministic
- `fromMap(rows, palette)` — hand-drawn sprites as text maps
- `frame()` — 9-slice frame tiles for CSS `border-image`

Generate art from code rather than drawing it once in an editor: the whole set
then shares the same light, palette and scale, the user can ask for changes
("bigger crater", "less orange") and you can re-run the script, and the output
draws identical pixels every run, so it diffs cleanly. (PNG bytes can vary
between zlib builds on different machines; the pixels don't.) Hand-drawn pieces still fit
this workflow: store them as `fromMap` text maps inside the generator.

## Workflow

### 1. Audit before drawing

If the project already has art, list every image and pixel-styled element and
note for each: its art size, its displayed size, and the resulting scale
(displayed ÷ art). Mixed scales are the most common problem and the easiest
win. Also note which pieces were hand-drawn and look good — those are assets to
preserve, not to "improve" (see step 7).

### 2. Decide the system: scale, light, palette

Write these three decisions down (in the generator's header comment and the
README) before drawing anything:

- **One pixel scale.** Pick a single integer CSS scale for the whole page, such
  as 3 CSS px per art pixel. Every sprite, frame, border and animation step is a
  multiple of it. If a sprite has to appear at two sizes, draw it at two sizes
  (`icon.svg` at 88 art px and `icon-sm.svg` at 44) instead of scaling one file
  by 12.5× and 5.5×. Narrow phone layouts may drop to 2×, but everything on the
  screen should drop together.
- **One light.** Upper left and slightly in front (`LIGHT` in the kit) is the
  convention. Spheres, cylinders, craters, bevels and button frames all use it.
- **One palette family.** Each material gets a short ramp of 5–8 colours,
  darkest first, hue-shifted: shadows lean cool (indigo/purple), highlights lean
  warm (cream/yellow). Pure black and pure white are rarely right; the outline
  colour is a very dark indigo like `#07060f`. Read
  `references/shading-and-palettes.md` for building ramps and the shading recipes.

### 3. Draw with ramps, not gradients

Compute a continuous 0..1 tone per pixel (lighting + texture), then snap it to
the ramp with `shade()`. Never output a continuous gradient: dozens of
in-between colours read as a blurry 3D render, not pixel art.

Dithering belongs only on the seams between two ramp steps. `spread` controls
how far it reaches:

| spread | look | use for |
|---|---|---|
| 0 | clean bands | rims, outlines, thin details, UI, saturated colours |
| 0.15–0.25 | a hint of texture | small sprites, saturated materials (orange cloth) |
| ~0.42 | soft checkerboard seam | planets, large surfaces |
| > 1 | noise everywhere | almost never — it looks like a compression artefact |

Keep the brightest ramp step for rims and speculars (`rimTone()`), and let the
shadow side fall to the darkest step at the silhouette so the shape reads.

### 4. Clean like a hand would

Run `cleanOrphans()` after shading. It removes lone pixels whose neighbours are
all one other colour — the specks noise and dithering leave behind — while
keeping intentional checkerboards. Protect deliberate single pixels (eyes, LEDs,
stars) with its `keep` callback.

Add `outline()` to sprites that sit on busy or varied backgrounds. Planets and
large scenery usually look better without one; a lit rim does the job.

### 5. Readability first

- Check the silhouette alone: if the sprite is unrecognisable as a flat
  dark shape, more shading will not save it.
- Check it at 1× its displayed size, not only zoomed in.
- Keep the canvas the shape of the slot: a square icon slot needs a square
  canvas, padded with transparency, not a stretched wide sprite.
- Anything behind text must stay dark and low-contrast. A bright, busy planet
  behind a headline hurts more than it helps; a backlit night side with a thin
  glowing rim keeps the drama and the contrast.

### 6. Integrate on the grid

Read `references/web-integration.md` for the CSS. In short:

- Ship PNGs at 1 art px = 1 image px and scale in CSS with
  `image-rendering: pixelated` and an explicit width/height that is an exact
  multiple. Small sprites and icons are better as SVG from `saveSvg()`: crisp
  at any zoom, tiny, no `image-rendering` needed.
- Don't stretch scenery to the viewport: a fixed-size, centred backdrop keeps
  pixels square on every screen.
- Motion moves in whole art pixels: `steps()` timing, `translate` rounded with
  `round(..., 3px)`. Avoid rotating pixel art — rotation breaks the grid and
  smears edges; swing between a few pre-drawn frames or move it instead.
- UI belongs on the same grid: borders, dividers, focus rings and shadow
  offsets are multiples of the scale; icons such as the menu button are pixel
  SVGs; big numbers can use a 5×7 pixel font rendered as SVG with the real text
  kept for screen readers.
- Respect `prefers-reduced-motion`.

### 7. Review before claiming done

Use `references/review-checklist.md`. At minimum:

1. Render a contact sheet with `canvas.scaled(5)` (or more) on the real
   background colour and look at it. Compare with the previous version if
   there is one.
2. Load the page at desktop and phone widths and look at every section.
3. Run the checklist's scale-audit snippet in the browser so no image is shown
   at a non-integer scale.
4. Re-run the generator and confirm the files did not change (determinism).
   Compare on the same machine, or compare decoded pixels rather than PNG bytes.

When replacing art the user already has, show before/after and ask before
overwriting a hand-drawn piece. Redrawing does not guarantee an improvement:
a simple, chunky, outline-free sprite with personality often beats a
"technically better" one with outlines and heavy shading. If the new version is
not clearly better, keep the original pixels (store them with `fromMap`) and
move on.

## Common failure patterns

These come up repeatedly; check for them on every sprite.

- **Washed-out saturated colours.** Dithering orange against the pale top of
  its ramp turns it peach and polka-dotted. Cap the tone range for saturated
  materials (`tone * 0.78 + 0.08`) and use spread ≤ 0.15.
- **Speckled rims and outlines.** Dithering a 1-pixel rim produces broken dots.
  Use spread 0 on rims, frames and lines.
- **Pillow shading.** Light coming from the centre outwards instead of from the
  scene's light direction. Always shade with the shared `LIGHT`.
- **Over-rendering small sprites.** Under ~24 px, every pixel matters; fewer,
  bigger shapes and 3–4 colours per material read better than texture.
- **Wrong form.** A satellite dish drawn as a dome reads as a mushroom. When a
  shape reads wrong, fix the silhouette before the shading.
- **Lost features at the edge.** A polar cap or detail facing straight up or
  away disappears; tilt the sphere's axis (`spin`, or tip the normal) so key
  features face the viewer.
- **Ring and line aliasing.** Many thin concentric lines alias into combs.
  Use fewer, solid bands.

## Example

`examples/showcase.mjs` draws a cratered moon, a Mars-like planet with a
polar cap, a banded ice planet, a hand-mapped rocket, 9-slice frames, a
contact sheet and a dithering study with the toolkit. Read it for complete,
working recipes, and run it (`node examples/showcase.mjs out-folder`) to see
the output.
