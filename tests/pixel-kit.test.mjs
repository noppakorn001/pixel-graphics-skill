import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { Canvas, encodePng, fromMap, frame, hex, ramp, shade, sphere, toneIndex } from "../skills/pixel-graphics/scripts/pixel-kit.mjs";

const md5 = (data) => createHash("md5").update(data).digest("hex");

test("hex packs colours as 0xRRGGBBAA", () => {
  assert.equal(hex("#ff7a45"), 0xff7a45ff);
  assert.equal(hex("#3c98d6aa"), 0x3c98d6aa);
});

test("spread 0 gives clean bands, no dithering", () => {
  // A tone exactly on a step boundary would flicker if dithering leaked in.
  const steps = new Set();
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) steps.add(toneIndex(0.51, 8, x, y, 0));
  assert.deepEqual([...steps], [4]);
});

test("boundary dithering only mixes the two neighbouring steps", () => {
  const steps = new Set();
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) steps.add(toneIndex(0.5, 8, x, y, 0.42));
  assert.deepEqual([...steps].sort(), [3, 4]);
});

test("flat areas between seams stay flat", () => {
  const steps = new Set();
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) steps.add(toneIndex(0.5625, 8, x, y, 0.42));
  assert.equal(steps.size, 1);
});

test("cleanOrphans removes a lone speck but keeps a checkerboard", () => {
  const [a, b] = [hex("#111111"), hex("#eeeeee")];
  const speck = new Canvas(5, 5).fill(a);
  speck.pixels[2 * 5 + 2] = b;
  speck.cleanOrphans();
  assert.equal(speck.get(2, 2), a);

  const checker = new Canvas(6, 6);
  checker.each((x, y) => checker.set(x, y, (x + y) % 2 ? a : b));
  const before = checker.pixels.slice();
  checker.cleanOrphans();
  assert.deepEqual(checker.pixels, before);
});

test("outline wraps a shape in a 4-connected ring", () => {
  const canvas = new Canvas(3, 3);
  canvas.set(1, 1, hex("#ffffff"));
  canvas.outline(hex("#000000"));
  assert.equal(canvas.get(1, 0), hex("#000000"));
  assert.equal(canvas.get(0, 1), hex("#000000"));
  assert.equal(canvas.get(0, 0), 0, "corners stay empty");
});

test("fromMap rejects ragged rows and unknown keys", () => {
  assert.throws(() => fromMap(["ab", "a"], { a: "#000000", b: "#ffffff" }), /row 1/);
  assert.throws(() => fromMap(["ac"], { a: "#000000" }), /"c"/);
  assert.equal(fromMap([".a", "a."], { a: "#000000" }).get(1, 0), hex("#000000"));
});

test("a shaded sphere uses only its ramp's colours", () => {
  const colors = ramp("#100f1f", "#3a3a54", "#7d7f8f", "#cfcdc8", "#f2eee2");
  const canvas = new Canvas(32, 32);
  sphere(canvas, { cx: 16, cy: 16, r: 15.5, surface: ({ x, y, light }) => shade(colors, light, x, y) });
  const used = new Set([...canvas.pixels].filter(Boolean));
  assert.ok([...used].every((color) => colors.includes(color)));
  assert.ok(used.size >= 4, "the light should reach several steps");
});

test("output is deterministic", () => {
  const draw = () => {
    const canvas = new Canvas(24, 24);
    sphere(canvas, { cx: 12, cy: 12, r: 11.5, surface: ({ x, y, light }) => shade(ramp("#000000", "#777777", "#ffffff"), light, x, y) });
    return canvas;
  };
  assert.equal(md5(encodePng(24, 24, draw().pixels)), md5(encodePng(24, 24, draw().pixels)));
  assert.equal(draw().toSvg(), draw().toSvg());
});

test("SVG export sizes the image at the chosen scale and keeps edges crisp", () => {
  const svg = frame(7, { outline: "#000000", fill: "#ffffff" }).toSvg(3);
  assert.match(svg, /viewBox="0 0 7 7" width="21" height="21" shape-rendering="crispEdges"/);
});

test("PNG has a valid signature and header", () => {
  const png = encodePng(2, 1, new Uint32Array([hex("#ff0000"), 0]));
  assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
  assert.equal(png.readUInt32BE(16), 2);
  assert.equal(png.readUInt32BE(20), 1);
});
