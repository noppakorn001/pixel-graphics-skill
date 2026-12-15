---
name: pixel-graphics
description: Draw high-quality pixel graphics efficiently — sprites, icons, items, characters, planets, tiles, UI frames — with one light source, short hue-shifted palettes, seam-only dithering and clean edges, generated from code so a whole set stays consistent. Use this skill whenever the user asks for pixel sprites, pixel icons, 8-bit/16-bit/retro graphics, game assets in a pixel style, or wants existing pixel graphics to look cleaner or more polished, even if they don't name a technique.
---

# High-quality pixel graphics

Pixel graphics look polished when every sprite looks drawn by one hand: one
light direction, a few deliberate colours per material, crisp silhouettes, no
stray pixels. Draw them with code using the toolkit here, so a whole set shares
those rules, any change is an edit and a re-run, and the output is the same
every time.

## Toolkit

`scripts/pixel-kit.mjs` — dependency-free, Node 18+. Copy it next to your
drawing script and import what you need:

- `Canvas` — `set/get`, `each((x, y, u, v) => …)`, `line`, `blit`,
  `cleanOrphans()`, `outline()`, `scaled(n)`, `colorCount()`,
  `savePng(path)`, `saveSvg(path, scale)`
- `ramp(...hex)` and `shade(ramp, tone, x, y, spread)` — palettes and dithering
- `sphere()`, `rimTone()`, `cylinderTone()`, `LIGHT` — lighting for round forms
- `fromMap(rows, palette)` — hand-placed sprites written as text
- `frame()` — 9-slice frame/button tiles
- `fbm()`, `random()`, `spin()` — seeded noise for texture

`templates/generate-sprites.mjs` is a starter script (palette, a lit sphere,
an icon drawn at two sizes, a frame, a contact sheet). `examples/showcase.mjs`
has complete recipes: a cratered moon, Mars with a polar cap, a banded planet,
a hand-mapped rocket.

## Workflow

### 1. Decide size, light and palette first

- **Size.** Pick the sprite's pixel size from how big it will be shown: a 96 px
  slot at 3× is a 32×32 sprite. Common sizes: 16, 24, 32, 48, 64. Need it at two
  display sizes? Draw it at two sizes rather than scaling one.
- **Light.** One direction for the whole set: upper left, slightly in front
  (`LIGHT`). Mixed light directions are the fastest way to make a set look
  amateur.
- **Palette.** One short ramp per material, darkest first: 3–4 colours for
  sprites up to 32 px, 5–8 for large ones. Shift hue along the ramp — shadows
  cooler (towards indigo), highlights warmer (towards cream) — and let all
  materials share the same dark end. Use a deep indigo (`#07060f`) for outlines
  instead of pure black. Ready-made ramps and how to build new ones:
  `references/shading-and-palettes.md`.

### 2. Draw: silhouette, then light, then detail

**Silhouette first.** Block in the shape in one flat colour and check it reads
as the object. If it doesn't, no shading will fix it.

**Choose the method by size:**
- **Up to ~32 px:** place pixels by hand with `fromMap`. Each character is one
  pixel; use upper/lower-case pairs for lit/shaded versions of a colour.
  Hand placement beats procedural shading at this size.
- **Larger or round forms:** compute a 0..1 tone per pixel from the light
  (`sphere`, `cylinderTone`, or `dot(normal, LIGHT)`), add features as offsets
  of about one ramp step, and snap to the ramp with `shade()`.
- **Icons needed at two sizes:** draw in 0..1 coordinates with
  `canvas.each((x, y, u, v) => …)` so one function works at both sizes, then
  hand-fix the small one if it turns mushy.

**Make small sprites readable.** At 32 px and below, realistic proportions
disappear. Exaggerate the features that identify the object, at least 2 px
thick: a sword's crossguard and grip, a key's teeth, a shield's boss, a
potion's neck and cork. Thin parts that must stay thin (a blade) still need a
lit edge and a dark edge so they read as a form, not a line. In a set, make
every item fill its canvas about equally — similar width and visual weight —
so none looks small or faint beside the others.

**Never use smooth gradients.** Dozens of in-between colours read as a blurry
render. Every pixel comes from the ramp.

**Dither only on seams** between two ramp steps — `spread` controls it:

| spread | result | use for |
|---|---|---|
| 0 | clean bands | rims, outlines, thin lines, small sprites, saturated colours |
| 0.15–0.25 | light texture | medium sprites, saturated materials |
| ~0.42 | soft checkerboard seam | planets, big surfaces |
| > 1 | noise | avoid |

**Light the form.** Brightest step on the lit rim (`rimTone()`), darkest at the
shadow-side edge, one clear highlight. Add features (craters, panels, folds) as
thresholds, not raw noise: thresholds make shapes, raw noise makes grain.

### 3. Clean up

- `cleanOrphans()` removes lone specks left by shading while keeping
  intentional checkerboards; protect deliberate single pixels (eyes, sparks)
  with its `keep` callback.
- `outline()` adds a 1 px dark edge. Use it on small sprites that must read on
  any background; skip it on large scenery, where a lit rim does the job.
- `colorCount()` should be roughly the palette size. Far more means a gradient
  or stray colours slipped in.

### 4. Review a contact sheet — actually look

Put every sprite on one sheet with `scaled(5)` or more, on the background it
will be used on, save it, then open the image and look at it. Check:

- silhouettes read at a glance, and still read at 1× size — look at a 1×
  copy, not only the zoomed one;
- identifying features are big enough to see at 1×, and items in a set carry
  similar visual weight;
- light comes from the same side on every sprite;
- no speckles, no washed-out colours, no noisy dither (see below);
- sprites in a set share size, outline style and palette;
- square slots get square canvases (pad with transparency).

Fix and re-run until the sheet is clean. When redrawing someone's existing
sprite, compare old and new side by side: a simple sprite with personality
often beats a "technically better" one with outlines and heavy shading. If the
new one isn't clearly better, keep the original.

### 5. Export

- `savePng()` writes 1 sprite pixel = 1 image pixel. Scale up where it's
  displayed, by a whole number, with nearest-neighbour (`image-rendering:
  pixelated` on the web), never by resampling the file.
- `saveSvg(path, scale)` writes a crisp vector version sized at `scale` —
  ideal for small icons on web pages.
- Show the user the contact sheet and say how to re-run the script.

If the sprites go into a web page and need CSS (exact scaling, frames,
animation, pixel fonts), see `references/web-integration.md`.

## Failure patterns

Check every sprite for these.

- **Mixed light.** Sprites in one set lit from different sides.
- **Pillow shading.** Light spreading from the centre outwards instead of from
  the light direction.
- **Washed-out saturated colour.** Dithering orange against the pale top of
  its ramp turns it peach and dotty. Compress the tone range
  (`tone * 0.78 + 0.08`) and use spread ≤ 0.15.
- **Speckled rims and lines.** Dither on a 1 px edge gives broken dots; use
  spread 0 there.
- **Thin, faint small sprites.** A slim blade with a 1 px crossguard vanishes
  at 1×; exaggerate the identifying parts and fill the canvas.
- **Over-rendered small sprites.** Under ~24 px, texture turns to mush; use
  flat shapes and 3–4 colours.
- **Wrong form.** A satellite dish drawn as a dome reads as a mushroom. Fix the
  silhouette before the shading.
- **Lost features.** A polar cap facing straight up gets squashed out of view;
  tilt the form so key features face the viewer.
- **Aliased thin lines.** Many thin parallel or concentric lines turn into
  combs; use fewer, solid bands.
- **Jaggies.** Diagonal lines and curves should step in even runs (1-1-1,
  2-2-2, 1-2-1-2), not random lengths.
- **Mixed pixel sizes.** One sprite scaled to two sizes, or scaled by a
  fraction. Draw each size; scale by whole numbers only.
