# pixel-graphics-skill

A [Claude skill](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview) for
drawing **high-quality pixel graphics for the web**, plus the small, dependency-free
JavaScript toolkit it uses.

![Three planets and a rocket drawn with pixel-kit, shown at 5x](docs/showcase.png)

Pixel graphics look "high quality" when everything looks drawn by one hand on
one grid under one light. Most pixel visuals on the web fall short on
**consistency**, not detail: pixels of different sizes on one page, sprites lit
from different sides, noisy dithering, blurry scaling, smooth gradients
pretending to be pixels. This skill teaches Claude a workflow that avoids all of
that, from drawing sprites in code to putting them on the page at a crisp,
exact scale.

## What's inside

| Path | What it is |
|---|---|
| [`skills/pixel-graphics/SKILL.md`](skills/pixel-graphics/SKILL.md) | The skill: an eight-phase workflow from brief to shipped, rules and common failure patterns |
| [`skills/pixel-graphics/templates/generate-sprites.mjs`](skills/pixel-graphics/templates/generate-sprites.mjs) | A starter generator to copy into a project: visual-direction header, palette, example assets, contact sheet |
| [`skills/pixel-graphics/scripts/pixel-kit.mjs`](skills/pixel-graphics/scripts/pixel-kit.mjs) | The toolkit: canvas, palette ramps, dithering, lit spheres, outlines, PNG/SVG export |
| [`skills/pixel-graphics/references/`](skills/pixel-graphics/references/) | Deeper notes: [shading & palettes](skills/pixel-graphics/references/shading-and-palettes.md), [web integration (CSS)](skills/pixel-graphics/references/web-integration.md), [review checklist](skills/pixel-graphics/references/review-checklist.md) |
| [`skills/pixel-graphics/examples/showcase.mjs`](skills/pixel-graphics/examples/showcase.mjs) | A complete example that draws everything on this page |
| [`tests/`](tests/) | Tests for the toolkit (`npm test`) |

## The rules, in short

1. **One pixel scale.** Every sprite, frame, border and animation step is a
   whole multiple of one CSS scale (for example 3 CSS px per sprite pixel). A
   sprite needed at two sizes is drawn twice, never scaled by 12.5×.
2. **One light.** Everything is lit from the upper left, so the set reads as
   one world.
3. **Short, hue-shifted ramps.** 5–8 colours per material; shadows lean cool,
   highlights lean warm. No smooth gradients.
4. **Dither only on seams.** Ordered dithering where two ramp steps meet, flat
   colour everywhere else. No dithering on rims, outlines or saturated colours.
5. **Clean like a hand would.** Remove orphan pixels; outline sprites that sit on
   busy backgrounds.
6. **Integrate on the grid.** `image-rendering: pixelated` at exact sizes,
   fixed-size scenery, `steps()` and `round()` for motion, no rotation, and UI
   borders, dividers and focus rings on the same grid.
7. **Review before shipping.** Contact sheet, real page at desktop and phone
   sizes, a scale audit, and a determinism check. And keep hand-drawn sprites that
   already work: redrawing isn't always an improvement.

## Dithering, the most common mistake

The same sphere four ways, left to right: a smooth gradient (reads as a blurry
render), clean bands, **boundary dithering (the target)**, and dithering
everywhere (reads as noise).

![The same sphere shaded four ways](docs/dither-study.png)

With pixel-kit this is just the `spread` argument of `shade()`:

```js
shade(ramp, tone, x, y, 0);    // clean bands: rims, outlines, UI
shade(ramp, tone, x, y, 0.42); // boundary dither: planets, big surfaces
```

## Install

### Claude Code

Copy the skill folder into your personal skills (all projects) or a project's
skills folder:

```bash
git clone https://github.com/noppakorn001/pixel-graphics-skill.git
```

```bash
mkdir -p ~/.claude/skills && cp -R pixel-graphics-skill/skills/pixel-graphics ~/.claude/skills/
```

or, for one project only, copy it to `.claude/skills/pixel-graphics` inside that
project. Claude picks it up automatically the next time a session starts.

### Claude apps (claude.ai, desktop)

Zip the `skills/pixel-graphics` folder and upload it in **Settings → Capabilities →
Skills** (the exact menu can vary by plan):

```bash
cd pixel-graphics-skill/skills && zip -r pixel-graphics.zip pixel-graphics
```

## Using it

Just ask for pixel graphics; the skill triggers on its own. For example:

- "Redo the hero of my landing page as a pixel-style night sky with a moon."
- "Make 32×32 pixel icons for these four features, same style as the logo."
- "My pixel sprites look blurry and some look bigger than others. Fix it."
- "Upgrade the game's UI to look like a polished 16-bit RPG menu."

Claude then works through the skill's eight phases:

1. **Brief and asset list** — what to make, where it goes, what already exists
2. **Visual direction** — one pixel scale, one light, one palette family
3. **Generator setup** — copies pixel-kit and the starter template into your project
4. **Drawing** — ramps, seam-only dithering, cleanup, outlines
5. **Contact sheet review** — checks silhouettes, light, noise, readability
6. **Integration** — exact CSS sizes, fixed-size scenery, grid-aligned motion and UI
7. **Browser verification** — desktop and phone, scale audit, console, determinism
8. **Delivery** — what was made, how to regenerate, what was verified

## Using the toolkit directly

`pixel-kit.mjs` works without Claude too. It needs Node 18+ and nothing else.

```js
import { Canvas, ramp, shade, sphere, rimTone } from "./pixel-kit.mjs";

const stone = ramp("#100f1f", "#22213a", "#3a3a54", "#585a70", "#7d7f8f", "#a5a6ad", "#cfcdc8", "#f2eee2");

const moon = new Canvas(32, 32);
sphere(moon, {
  cx: 16, cy: 16, r: 15.5,
  surface: ({ x, y, light, lambert, edge }) => shade(stone, rimTone(light, lambert, edge), x, y),
});
moon.cleanOrphans();
moon.savePng("moon.png");      // 32x32, scale it in CSS
moon.saveSvg("moon.svg", 3);   // 96x96 crisp SVG
```

Hand-drawn sprites are text maps:

```js
import { fromMap } from "./pixel-kit.mjs";

const heart = fromMap(
  [
    ".oo.oo.",
    "oRRoRro",
    "oRRRRro",
    ".oRRro.",
    "..oro..",
    "...o...",
  ],
  { o: "#07060f", R: "#ff6253", r: "#c73a3a" },
);
heart.saveSvg("heart.svg", 4);
```

See the [toolkit source](skills/pixel-graphics/scripts/pixel-kit.mjs) for the full
API: `Canvas` (`set`, `each`, `line`, `blit`, `cleanOrphans`, `outline`,
`scaled`, `colorCount`, `savePng`, `toSvg`/`saveSvg`), `ramp`, `shade`,
`toneIndex`, `bayer`, `sphere`, `rimTone`, `cylinderTone`, `frame`, `fromMap`,
`fbm`, `random`, `spin` and `LIGHT`.

## Development

```bash
npm test          # toolkit tests (node:test, no install needed)
npm run showcase  # redraws docs/ from the example
```

Output is deterministic: the same script always draws the same pixels, and
CI redraws `docs/` and checks it against the committed files. (PNG bytes can
differ between zlib builds, so CI compares decoded pixels, using
`scripts/check-pixels.mjs`.)

## Background

These rules were distilled from upgrading a portfolio site to a consistent
pixel-style space theme: planets, an Earth horizon, a nebula, mission icons, a
satellite, a rocket, a cow on the Moon, 9-slice card frames, pixel fonts and
grid-aligned UI. The mistakes along the way (washed-out orange parachutes,
speckled shield rims, a satellite dish that looked like a mushroom, a cow that
got worse when it was "improved") became the failure patterns in the skill.

## License

[MIT](LICENSE)
