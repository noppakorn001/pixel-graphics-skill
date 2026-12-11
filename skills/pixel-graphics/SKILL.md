---
name: pixel-graphics
description: Create and ship high-quality pixel graphics for websites and apps from start to finish — plan the asset list, set one scale, light and palette, draw sprites, icons, planets, backgrounds, UI frames and pixel fonts from code, integrate them with crisp CSS, and verify in the browser. Use this skill whenever the user wants pixel graphics or pixel-style visuals, 8-bit/16-bit/retro/arcade looks, a pixel-styled site, landing page or game UI, pixel icons or sprites, to upgrade or clean up existing pixel sprites, or to fix blurry, mixed-size or inconsistent pixel images, even if they don't say "skill" or name a technique.
---

# High-quality pixel graphics, from brief to shipped

Pixel graphics read as "high quality" when everything looks drawn by one hand
on one grid under one light. Most pixel visuals on the web fall short on
**consistency**, not detail: pixels of different sizes on one page, sprites lit
from different sides, noisy dithering, blurry scaling, smooth gradients
pretending to be pixels. This skill takes a pixel-graphics job from the first
request to a verified, shipped result, keeping everything consistent along the
way.

Terms used below: a **sprite pixel** is one pixel of the source image; the
**scale** is how many CSS pixels one sprite pixel covers on the page.

## What's in this skill

| Path | Use it for |
|---|---|
| `scripts/pixel-kit.mjs` | Dependency-free Node 18+ toolkit: `Canvas`, ramps, dithering, lit spheres, outlines, 9-slice frames, text-map sprites, PNG/SVG export, contact sheets |
| `templates/generate-sprites.mjs` | A starter generator: visual-direction header, palette, example assets, contact sheet |
| `examples/showcase.mjs` | Complete recipes: cratered moon, Mars with a polar cap, banded ice planet, hand-mapped rocket, frames, a dithering study |
| `references/shading-and-palettes.md` | Building ramps; shading spheres, craters, cylinders, rings, horizons, skies |
| `references/web-integration.md` | CSS and markup: exact scaling, fixed-size scenery, border-image frames, motion on the grid, pixel UI, pixel fonts |
| `references/review-checklist.md` | The final checklist, a browser scale-audit snippet and a determinism check |

Paths are relative to this skill's folder. Read a reference when you reach the
phase that needs it, not all up front.

## The workflow

Work through the phases in order. Each ends with something concrete, so the
user can see progress and redirect early. For a small job (one icon, one fix)
the phases are short, but don't skip them: skipping phase 2 is how pages end up
with three pixel sizes.

### Phase 1 — Brief and asset list

Find out what is being made and where it will live, from the request and the
project itself:

- **Where it appears.** Which pages, sections and components; the framework
  (plain HTML, React/Next, Vue, a game engine); where static files are served
  from (`public/`, `static/`, `assets/`).
- **What already exists.** If there are pixel sprites, audit them: for every
  image and pixel-styled element, note its source size, its displayed size, and
  the scale between them. Mixed scales are the most common problem and the
  easiest win. Note which pieces were hand-drawn and look good; those are
  assets to keep.
- **The mood.** Night sky, cosy café, dungeon, sci-fi UI... and the existing
  brand colours, if any.

Write an **asset list**: every image to produce with its source size, displayed
size and where it goes. For a site this usually includes a hero scene or
background, a few sprites or icons (often at two sizes), frames for cards and
buttons, and decorative details (stars, dividers). Put the list at the top of
the generator (phase 3) so it stays with the code.

Ask the user only about things you cannot infer and that change the result
(for example the subject of the hero). Otherwise choose sensibly and say what
you chose.

### Phase 2 — Visual direction: scale, light, palette

Decide these before drawing anything. Everything else follows from them.

- **One pixel scale.** Pick one integer CSS scale for the whole page, such as 3
  CSS px per sprite pixel. Every sprite, frame, border and animation step is a
  multiple of it. Size each sprite from its display size: a 96 px icon slot at
  3× is a 32 px sprite. If a sprite appears at two sizes, draw it at two sizes
  (`icon.svg` 32 px and `icon-sm.svg` 16 px), never scale one file by 12.5× and
  5.5×. Narrow phone layouts may drop to 2×, but everything drops together.
- **One light.** Upper left, slightly in front (`LIGHT` in the kit). Spheres,
  cylinders, craters, bevels and frames all use it.
- **One palette family.** A short ramp (5–8 colours, darkest first) per
  material, hue-shifted: shadows lean cool (indigo), highlights lean warm
  (cream). The materials share their dark end so they sit in one world. Avoid
  pure black and pure white; the outline is a deep indigo like `#07060f`.
  Derive accent ramps from the brand colours when there are any. See
  `references/shading-and-palettes.md`.
- **Outline policy.** Small sprites over busy backgrounds get a 1 px dark
  outline; scenery and large shapes use a lit rim instead.

### Phase 3 — Set up the generator

Draw the sprites with code, not once by hand in an editor. The whole set then
shares the same light, palette and scale; requested changes ("bigger crater",
"less orange") are an edit and a re-run; and the output is the same pixels
every run, so it diffs cleanly.

1. Copy `scripts/pixel-kit.mjs` and `templates/generate-sprites.mjs` into the
   project's scripts folder (for example `scripts/`).
2. Edit the template's header: the scale, light, palette, outline policy and
   asset list from phases 1–2. Point `OUT` at the folder the site serves.
3. Add a script to `package.json` if there is one (`"sprites": "node
   scripts/generate-sprites.mjs"`), and add the preview folder
   (`.sprite-preview/`) to `.gitignore`.
4. Run it once to check the setup works.

Hand-drawn sprites fit this workflow too: store them as `fromMap` text maps in
the generator, so they live with everything else.

### Phase 4 — Draw the assets

Start with the piece that sets the tone (usually the hero), get it right, then
draw the rest to match it. Copy recipes from `examples/showcase.mjs`.

**Shade with ramps, never gradients.** Compute a 0..1 tone per pixel (light
plus texture offsets), then snap it to the ramp with `shade()`. A continuous
gradient makes dozens of in-between colours and reads as a blurry render.

**Dither only on seams** between two ramp steps. The `spread` argument decides
how far it reaches:

| spread | look | use for |
|---|---|---|
| 0 | clean bands | rims, outlines, thin details, UI, saturated colours |
| 0.15–0.25 | a hint of texture | small sprites, saturated materials |
| ~0.42 | soft checkerboard seam | planets, large surfaces |
| > 1 | noise everywhere | almost never; it looks like a compression glitch |

**Form before detail.** Keep the brightest step for rims and speculars
(`rimTone()`), let the shadow side fall to the darkest step at the silhouette,
and make features about one ramp step strong (thresholded noise, not raw
noise).

**Small sprites (under ~32 px):** fewer, bigger shapes and 3–4 colours per
material. Hand placement with `fromMap` often beats procedural shading. Icons
drawn in 0..1 coordinates (`canvas.each((x, y, u, v) => ...)`) work at both
sizes from one function.

**Clean like a hand would.** Run `cleanOrphans()` after shading to remove lone
specks while keeping intentional checkerboards; protect deliberate single
pixels (eyes, LEDs, stars) with its `keep` callback. Add `outline()` per the
outline policy.

### Phase 5 — Review the contact sheet

Render every asset on a contact sheet with nearest-neighbour zoom on the real
background colour (the template's `contactSheet()`), then open the PNG and
actually look at it. Check:

- the silhouette alone reads as the intended object;
- it still reads at 1× its displayed size;
- the light comes from the same side on every asset;
- nothing is speckled, washed out or noisy (see the failure patterns below);
- the canvas shape matches its slot (a square icon slot needs a square canvas,
  padded with transparency);
- anything that will sit behind text is dark and calm enough for the text.

Fix and re-run until the sheet passes. If you are replacing existing sprites,
put old and new side by side. A redraw is not automatically better: a simple,
chunky, outline-free sprite with personality often beats a "technically
better" one with outlines and heavy shading. If the new version is not clearly
better, keep the original pixels (as a `fromMap` map) and move on, and ask the
user before overwriting a hand-drawn piece.

### Phase 6 — Integrate on the grid

Read `references/web-integration.md`. The essentials:

- Ship PNGs at 1 sprite pixel = 1 image pixel; scale in CSS with
  `image-rendering: pixelated` and explicit width and height that are exact
  multiples. Small sprites and icons are better as SVG from `saveSvg()`:
  crisp at any zoom, tiny, no `image-rendering` needed.
- Don't stretch scenery to the viewport (`cover`, `100%`): a fixed-size,
  centred backdrop keeps pixels square on every screen.
- Motion moves in whole sprite pixels: `steps()` timing, `translate` snapped
  with `round(..., 3px)`. Don't rotate pixel sprites — rotation resamples and
  smears them; swing between pre-drawn frames, translate, or blink instead.
- Bring the UI onto the same grid: borders, dividers, focus rings and shadow
  offsets are multiples of the scale; icons such as the menu button are pixel
  SVGs; big numbers can use a 5×7 pixel font as SVG with the real text kept for
  screen readers.
- Turn motion off under `prefers-reduced-motion`.

### Phase 7 — Verify in the browser

Go through `references/review-checklist.md`. At minimum:

1. Load the page at a desktop width and a phone width and look at every
   section, not only the hero.
2. Run the checklist's scale-audit snippet: no pixel image may be shown at a
   non-integer scale, and one scale is used per breakpoint.
3. Check the console for errors and missing images.
4. Re-run the generator and confirm nothing changed (compare decoded pixels,
   or file hashes on the same machine).
5. Run the project's own tests, linters and build if it has them.

If you cannot open a browser, say so plainly and do the static version:
compute each image's displayed size from the markup and CSS and confirm it is
an exact multiple of its source size.

### Phase 8 — Deliver

Tell the user, briefly:

- what was made, with the contact sheet (and before/after if sprites were
  replaced);
- the visual direction (scale, light, palette) and where the generator lives;
- how to regenerate (`npm run sprites` or `node scripts/generate-sprites.mjs`);
- what was verified and how, and anything left undone or unverified.

Add a short "Pixel graphics" note to the project README describing the visual
direction and the regenerate command, so the next person (or the next
session) keeps the system consistent.

## Common failure patterns

Check every asset for these; each one came from a real project.

- **Mixed pixel sizes.** One file scaled to two sizes, or `width: 100%` on a
  sprite. Draw each size; set exact CSS sizes.
- **Washed-out saturated colours.** Dithering orange against the pale top of
  its ramp turns it peach and polka-dotted. Compress the tone range for
  saturated materials (`tone * 0.78 + 0.08`) and use spread ≤ 0.15.
- **Speckled rims and outlines.** Dithering a 1-px rim gives broken dots. Use
  spread 0 on rims, frames and lines.
- **Pillow shading.** Light radiating from the centre instead of from the
  scene's light. Always shade with the shared `LIGHT`.
- **Over-rendered small sprites.** Under ~24 px, texture turns to mush; use
  flat shapes and few colours.
- **Wrong form.** A satellite dish drawn as a dome reads as a mushroom. Fix
  the silhouette before the shading.
- **Lost features.** A polar cap facing straight up is foreshortened away;
  tilt the axis so key features face the viewer.
- **Line aliasing.** Many thin concentric rings alias into combs; use fewer,
  solid bands.
- **Busy visuals behind text.** A bright planet under a headline hurts
  readability; a backlit night side with a glowing rim keeps the drama.
- **"Improving" good hand-drawn sprites.** Outlines and heavy shading can make
  a charming sprite worse. Compare, and keep the original when in doubt.
