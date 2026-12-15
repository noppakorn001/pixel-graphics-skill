// Compares the pixels of every PNG under a folder with the committed copies
// (git HEAD). PNG bytes can differ between zlib builds even when the pixels
// match, so CI checks decoded pixels instead of bytes.
//
//   node scripts/check-pixels.mjs docs

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

// Decodes the 8-bit RGBA, non-interlaced PNGs that pixel-kit writes.
function pixels(png) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const idat = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString("ascii", at + 4, at + 8);
    if (type === "IDAT") idat.push(png.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    if (filter !== 0) throw new Error(`unsupported PNG filter ${filter}`);
    raw.copy(out, y * stride, y * (stride + 1) + 1, (y + 1) * (stride + 1));
  }
  return `${width}x${height}:${out.toString("base64")}`;
}

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".png") ? [path] : [];
  });

let changed = 0;
for (const file of walk(process.argv[2] ?? "docs")) {
  const committed = execFileSync("git", ["show", `HEAD:${file}`]);
  const current = readFileSync(file);
  if (committed.equals(current)) continue; // untouched (also covers PNGs not written by pixel-kit)
  if (pixels(committed) !== pixels(current)) {
    console.error(`pixels changed: ${file}`);
    changed += 1;
  }
}
if (changed) process.exit(1);
console.log("all PNG pixels match the committed files");
