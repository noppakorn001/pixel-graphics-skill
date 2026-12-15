# Web integration

CSS and markup patterns that keep pixel graphics on one grid in the browser. The
examples use a scale of 3 CSS px per sprite pixel; substitute your own.

## Contents

1. Images at an exact scale
2. Fixed-size scenery
3. 9-slice frames with border-image
4. Motion on the grid
5. UI details on the grid
6. Pixel text and numbers
7. Accessibility and performance
8. Checking the scale in a browser

## 1. Images at an exact scale

```css
.sprite {
  image-rendering: pixelated; /* nearest-neighbour, no blur */
  width: 132px;               /* 44 sprite px × 3 */
  height: 132px;
}
```

- Always set both dimensions explicitly, as exact multiples of the source size.
  `width: 100%`, `max-width`, `object-fit` and flex shrinking all produce
  fractional scales that make pixels uneven.
- Put the same numbers on the `<img width height>` attributes (or Next.js
  `<Image width height>`) to avoid layout shift.
- SVGs from `saveSvg()` already carry `width`/`height` at the chosen scale and
  `shape-rendering="crispEdges"`; they need no `image-rendering`.
- Keep `image-rendering: pixelated` off photos and normal UI; scope it to the
  pixel-styled elements.
- At a breakpoint, change every pixel element's scale together (3× → 2×), never
  one element alone.

## 2. Fixed-size scenery

A hero background stretched to the viewport (`background-size: cover`) is never
an integer scale. Instead give the scene a fixed size and centre it:

```css
.hero-sky {
  position: absolute;
  left: 50%;
  top: 0;
  width: 1440px;   /* source width × scale */
  height: 864px;
  translate: -50% 0;
  image-rendering: pixelated;
}
.hero { overflow: hidden; }
```

Wide screens see more empty sky around the scene (draw the edges to fade into the
background colour); narrow screens crop the sides.

Tiling layers (stars) can use `background-size` in exact multiples:

```css
.stars { background: url(stars.png) 0 0 / 384px 384px repeat; image-rendering: pixelated; }
```

## 3. 9-slice frames with border-image

```css
.card {
  border: 12px solid transparent;                       /* 4 sprite px × 3 */
  border-image: url("/frame-card.png") 4 fill / 12px;   /* 9×9 tile, slice 4 */
  image-rendering: pixelated;
}
.card:hover { border-image-source: url("/frame-card-hover.png"); }

.button {
  border: 9px solid transparent;
  border-image: url("/frame-btn.png") 3 fill / 9px;     /* 7×7 tile, slice 3 */
}
```

`fill` paints the tile's centre as the background. Keep `border-radius` at 0:
the stepped corners are in the tile.

## 4. Motion on the grid

Anything that moves should land on whole sprite pixels.

```css
@keyframes float { 50% { translate: 0 -9px; } }  /* 3 sprite px */
.planet { animation: float 7s steps(3) infinite; }

/* Parallax driven by a --scroll-y custom property set from JS. */
.planet {
  translate: 0 calc(var(--scroll-y, 0) * 0.3px);                 /* fallback */
  translate: 0 round(calc(var(--scroll-y, 0) * 0.3px), 3px);     /* snapped */
}
```

- `steps(n)` timing makes keyframe motion jump in whole pixels.
- CSS `round()` snaps computed offsets to the grid; keep the plain `calc` line
  first as a fallback for browsers without `round()`.
- Avoid `rotate` on pixel sprites. Rotation resamples the sprite and smears its
  edges. Swing with a few pre-drawn frames, a small stepped translate, or a
  blink (`steps(1)` opacity) instead.
- Twinkles and blinks: `animation: blink 4s steps(1) infinite`.
- Shooting stars and trails: draw them as stepped pixel lines (an SVG path of
  1×1 rects), not a CSS gradient bar.

## 5. UI details on the grid

Once the sprites are on a 3-px grid, 1-px UI lines look out of place. Bring the UI
onto the same grid:

```css
:root {
  --px: 3px;
  --pixel-rule: repeating-linear-gradient(90deg, #2a2f3d 0 6px, transparent 6px 9px);
}
.tag   { border: var(--px) solid #3a3f52; box-shadow: var(--px) var(--px) 0 #05060a; }
.row   { border-top: 0; background: var(--pixel-rule) 0 0 / 100% var(--px) no-repeat; }
.row:first-child { background: none; }
:focus-visible { outline: var(--px) solid #ff7a45; outline-offset: var(--px); }

/* A stepped underline on hover */
.nav a { background: linear-gradient(#ff7a45 0 0) 0 100% / 0 var(--px) no-repeat; transition: background-size .2s steps(4); }
.nav a:hover { background-size: 100% var(--px); }
```

- Shadows are hard offsets (`3px 3px 0`), never blurred.
- Icons (menu ☰/✕, plus/minus, arrows) are tiny pixel SVGs with
  `shape-rendering="crispEdges"`, not rotated CSS bars or icon fonts.
- Plus/minus toggles can be two CSS rectangles in `::after`, sized in
  multiples of the grid.

## 6. Pixel text and numbers

Large display numbers look best in a pixel font. Render them as an SVG path
from a 5×7 glyph table and keep the real text for assistive technology:

```jsx
function PixelText({ text }) {
  let d = "";
  [...text].forEach((ch, col) => {
    const glyph = FONT[ch]; // 35 chars of "0"/"1", row by row
    if (!glyph) return;
    for (let row = 0; row < 7; row++)
      for (let cell = 0; cell < 5; cell++)
        if (glyph[row * 5 + cell] === "1") d += `M${col * 6 + cell} ${row}h1v1h-1z`;
  });
  const width = text.length * 6 - 1;
  return (
    <>
      <svg viewBox={`0 0 ${width} 7`} shapeRendering="crispEdges" aria-hidden="true"
           style={{ width: `calc(${width} * var(--glyph-px))`, height: "calc(7 * var(--glyph-px))" }}>
        <path d={d} fill="currentColor" />
      </svg>
      <span className="visually-hidden">{text}</span>
    </>
  );
}
```

Set `--glyph-px` to a multiple of the grid (6px, 9px …). Body text stays in a
normal readable font; pixel fonts are for numbers, labels and headings.

## 7. Accessibility and performance
8. Checking the scale in a browser

- Decorative sprites get `alt=""` and `aria-hidden="true"`; meaningful icons get
  real alt text.
- Wrap all motion in `@media (prefers-reduced-motion: no-preference)` or turn
  it off under `reduce`.
- Check text contrast against the busiest part of the scene behind it, not the
  average.
- 1× PNGs are tiny; SVG sprites are tinier when they have few colours. Run
  large PNGs through `oxipng`/`pngcrush` if you need to, since the kit writes
  plain deflate.
- Preload only the hero image; let the rest load lazily.

## 8. Checking the scale in a browser

Paste into the browser console (or run with a browser automation tool). It
lists every image whose displayed size is not a whole multiple of its natural
size, and reports the scales in use.

```js
(() => {
  const issues = [];
  const scales = new Map();
  for (const img of document.querySelectorAll("img")) {
    if (!img.complete || !img.naturalWidth) continue;
    const r = img.getBoundingClientRect();
    if (!r.width) continue;
    const sx = r.width / img.naturalWidth;
    const sy = r.height / img.naturalHeight;
    const name = img.currentSrc.split("/").pop();
    scales.set(name, +sx.toFixed(3));
    if (Math.abs(sx - Math.round(sx)) > 0.01 || Math.abs(sx - sy) > 0.01) {
      issues.push({ name, natural: `${img.naturalWidth}x${img.naturalHeight}`, shown: `${r.width.toFixed(1)}x${r.height.toFixed(1)}`, scale: sx.toFixed(3) });
    }
  }
  console.table(issues);
  return { distinctScales: [...new Set(scales.values())].sort(), issues: issues.length };
})();
```

SVG sprites carry their own display size, so check those by comparing the
rendered width with `viewBox` width × scale. Photos will show up in the list
too; ignore them.
