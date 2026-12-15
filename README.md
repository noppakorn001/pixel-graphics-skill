# pixel-graphics-skill

A [Claude skill](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview)
that lets Claude draw **high-quality pixel graphics** — sprites, icons, items,
planets, tiles, UI frames — quickly and consistently, plus the small,
dependency-free JavaScript toolkit it draws with.

![Three planets and a rocket drawn with pixel-kit, shown at 5x](docs/showcase.png)

Polished pixel graphics look drawn by one hand: one light direction, a few
deliberate colours per material, crisp silhouettes, no stray pixels. Without
guidance, AI-made pixel sprites tend to miss exactly these things: mixed light,
smooth gradients, noisy dithering, mushy small sprites. This skill gives Claude
a short drawing workflow and a toolkit so the output is clean the first time.

## What's inside

| Path | What it is |
|---|---|
| [`skills/pixel-graphics/SKILL.md`](skills/pixel-graphics/SKILL.md) | The skill: a five-step drawing workflow and common failure patterns |
| [`skills/pixel-graphics/templates/generate-sprites.mjs`](skills/pixel-graphics/templates/generate-sprites.mjs) | A starter drawing script: palette, a lit sphere, an icon at two sizes, a frame, a contact sheet |
| [`skills/pixel-graphics/scripts/pixel-kit.mjs`](skills/pixel-graphics/scripts/pixel-kit.mjs) | The toolkit: canvas, palette ramps, dithering, lit spheres, outlines, PNG/SVG export |
| [`skills/pixel-graphics/references/`](skills/pixel-graphics/references/) | Deeper notes: [shading & palettes](skills/pixel-graphics/references/shading-and-palettes.md), and (optional) [using sprites on a web page](skills/pixel-graphics/references/web-integration.md) |
| [`skills/pixel-graphics/examples/showcase.mjs`](skills/pixel-graphics/examples/showcase.mjs) | A complete example: the planets, rocket and frames above |
| [`skills/pixel-graphics/examples/starship.mjs`](skills/pixel-graphics/examples/starship.mjs) | A larger sprite (28x132): a stainless-steel two-stage rocket, with notes on what review caught |
| [`tests/`](tests/) | Tests for the toolkit (`npm test`) |

## The rules, in short

1. **Decide size, light and palette first.** Size from where the sprite is
   shown; one light (upper left) for the whole set; one short, hue-shifted ramp
   per material — shadows cool, highlights warm.
2. **Silhouette, then light, then detail.** Small sprites are placed by hand
   from text maps; large or round forms are shaded from the light and snapped
   to the ramp. No smooth gradients.
3. **Dither only on seams** between two ramp steps, never on rims, outlines or
   small sprites.
4. **Clean up.** Remove orphan pixels, outline small sprites, check the colour
   count.
5. **Review a contact sheet** at 5× and actually look at it before calling it
   done. Keep existing hand-drawn sprites that already work.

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

## A larger sprite

<img src="docs/starship.png" alt="A stainless-steel two-stage rocket, 28x132 sprite pixels, shown at 4x with 1x and 2x copies" align="right" width="256">

[`examples/starship.mjs`](skills/pixel-graphics/examples/starship.mjs) draws a
Starship-style rocket in about 150 lines, following the same five steps:

1. **Size, light, palette.** 28x132 pixels, lit from the upper left, three
   short ramps: steel, heat-shield tiles and flame.
2. **Silhouette, then light, then detail.** An ogive nose on a straight
   barrel, shaded as a cylinder; heat-shield tiles on the shadow side; flaps,
   a hot-staging ring, grid fins, weld seams and a dithered plume.
3. **Clean up.** Orphan pixels removed, one dark outline, 17 colours.
4. **Review.** The first pass looked wrong at 4x: the steel used the top of
   its ramp everywhere and read as white paint, and rounded flaps read as
   blobs. Both are fixed in the script, with a comment saying why.
5. **Export.** A 1x PNG and a 3x SVG.

<br clear="right">

## Does it help? A test

Two Claude runs got the same prompt: *"Make a 32x32 pixel item set for my RPG
inventory: a sword, a health potion, a key and a wooden shield. They should look
like one polished, matching set."* One run had the skill, the other didn't.

![Top row: with the skill. Bottom row: without the skill. 32x32 sprites shown at 8x.](docs/test-item-set.png)

*Top row: with the skill. Bottom row: without it. Shown at 8x.*

| Check | With skill | Without |
|---|---|---|
| Four 32x32 PNGs | ✅ | ✅ |
| 16 or fewer colours per sprite | ✅ (max 15) | ❌ (potion: 18) |
| No smooth gradients | ✅ | ✅ |
| Zoomed preview sheet | ✅ | ✅ |
| Same light direction on every sprite | ✅ | ✅ |
| **Passed** | **5/5** | **4/5** |
| Tokens / time | ~92k / ~3 min | ~84k / ~3 min |

What the test showed, honestly:

- Claude without the skill is already decent at small hand-placed sprites.
- With the skill, the set kept a tighter palette, the potion has more depth,
  and the drawing script runs with plain Node (no Python or Pillow needed).
- The skill's sword came out too slim, its crossguard nearly invisible at 1x.
  That led to a new rule in the skill: at 32 px and below, exaggerate the
  features that identify an object and balance visual weight across a set.
  The images above are from before that rule was added.

The test case lives in
[`skills/pixel-graphics/evals/item-set-32px`](skills/pixel-graphics/evals/item-set-32px),
alongside cases for a planet and moon and for icons at two sizes, in the
layout `claude plugin eval` reads.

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

Just ask; the skill triggers on its own. For example:

- "Make a 32×32 item set for my RPG: sword, potion, key and shield."
- "Draw a pixel planet and a moon for my game's title screen."
- "Make 4 pixel icons for my landing page that show at 96px and 48px."
- "These sprites look flat and noisy. Clean them up."

Claude decides size, light and palette, writes a short drawing script with
pixel-kit, cleans the result, checks a contact sheet, and hands you the PNG/SVG
files plus the script to re-run.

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

These rules were distilled from redrawing a portfolio site's graphics as a
consistent pixel-style space theme: planets, an Earth horizon, a nebula, mission icons, a
satellite, a rocket, a cow on the Moon, 9-slice card frames, pixel fonts and
grid-aligned UI. The mistakes along the way (washed-out orange parachutes,
speckled shield rims, a satellite dish that looked like a mushroom, a cow that
got worse when it was "improved") became the failure patterns in the skill.

## License

[MIT](LICENSE)
