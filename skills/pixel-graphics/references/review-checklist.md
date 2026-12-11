# Review checklist

Go through this before telling the user the sprites are done.

## Sprites (look at a contact sheet at 5× or more)

- [ ] Every sprite is lit from the same direction.
- [ ] Shading snaps to ramps; no smooth gradients (`colorCount()` per material
      is about the ramp length, not dozens).
- [ ] Dithering appears only on seams between ramp steps, not across flat areas.
- [ ] No speckles on rims, outlines or thin lines (spread 0 there).
- [ ] Saturated colours stay saturated in the light (no peach orange).
- [ ] No stray single pixels left over (ran `cleanOrphans()`).
- [ ] Silhouettes read as the intended object when filled solid dark.
- [ ] Sprites read at 1× display size, not just zoomed in.
- [ ] Canvas shape matches its slot (square icon → square canvas).
- [ ] Anything drawn behind text is dark and calm enough to keep the text readable.
- [ ] Anything that replaces existing hand-drawn sprites is clearly better; if not,
      the original pixels are kept.

## Page (load it at desktop and phone widths)

- [ ] Every pixel image is shown at an integer multiple of its source size
      (run the audit below).
- [ ] All pixel elements share one scale per breakpoint.
- [ ] Scenery is fixed-size and centred, not stretched.
- [ ] Motion moves in whole sprite pixels; no pixel sprite rotates.
- [ ] UI borders, dividers, shadows and focus rings are on the grid.
- [ ] `prefers-reduced-motion` turns motion off.
- [ ] No console errors, no missing images (404s).

## Build

- [ ] The generator runs without arguments and rewrites every file.
- [ ] Running it twice produces byte-identical files.
- [ ] Tests or checks that list asset files are updated for new files.

## Scale audit snippet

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

## Determinism check

```bash
md5sum public/sprites/* > /tmp/before.txt   # md5 -q on macOS
node scripts/generate-sprites.mjs
md5sum public/sprites/* | diff - /tmp/before.txt && echo deterministic
```
