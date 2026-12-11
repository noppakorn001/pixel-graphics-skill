// pixel-kit: a tiny, dependency-free toolkit for drawing pixel graphics from code.
//
//   import { Canvas, ramp, shade, sphere, LIGHT } from "./pixel-kit.mjs";
//
// Node 18+ only (it uses node:fs and node:zlib). Everything is deterministic:
// the same script always draws the same pixels, so generated sprites can be
// committed and diffed like any other build output. (PNG bytes can differ
// between zlib builds on different machines; SVG output and pixels don't.)
//
// Colours are packed 0xRRGGBBAA numbers; 0 means transparent.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

/* ---------- Colour ---------- */

/** "#rrggbb" or "#rrggbbaa" -> packed 0xRRGGBBAA. */
export const hex = (value) => {
  const digits = value.replace("#", "");
  const rgba = digits.length === 6 ? `${digits}ff` : digits;
  return Number.parseInt(rgba, 16) >>> 0;
};

/** A shading ramp, darkest first. Hue-shift it: cool shadows, warm lights. */
export const ramp = (...colors) => colors.map(hex);

/* ---------- Maths ---------- */

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const normalize = (v) => {
  const length = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / length, v[1] / length, v[2] / length];
};
const smooth = (t) => t * t * (3 - 2 * t);

/** One light for the whole set: upper left, slightly towards the viewer. */
export const LIGHT = normalize([-0.62, -0.58, 0.53]);

/* ---------- Ordered dithering ---------- */

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** 4x4 Bayer threshold in (0, 1) for pixel (x, y). */
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/**
 * Picks a ramp step for a 0..1 tone. `spread` is how far (in ramp steps) the
 * dither reaches across a boundary: 0 gives clean bands, ~0.4 a soft
 * checkerboard seam, and 1+ turns every surface into noise. Keep it small so
 * flat areas stay flat and dithering only appears where two steps meet.
 */
export const toneIndex = (tone, steps, x, y, spread = 0.42) => {
  const scaled = clamp(tone) * steps + (bayer(x, y) - 0.5) * spread;
  return Math.max(0, Math.min(steps - 1, Math.floor(scaled)));
};

/** The ramp colour for a 0..1 tone at pixel (x, y). */
export const shade = (colors, tone, x, y, spread) => colors[toneIndex(tone, colors.length, x, y, spread)];

/* ---------- Seeded randomness and noise ---------- */

/** A seeded PRNG (mulberry32) returning numbers in [0, 1). */
export const random = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hash3 = (x, y, z, seed) => {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
};

const valueNoise = (x, y, z, seed) => {
  const [xi, yi, zi] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [smooth(x - xi), smooth(y - yi), smooth(z - zi)];
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, seed);
  const lerp = (a, b, t) => a + (b - a) * t;
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
};

/** Fractal value noise in roughly 0..1. Sample it on a sphere's normal for seamless planets. */
export const fbm = (point, seed, octaves = 4, frequency = 1) => {
  let [total, amplitude, weight, f] = [0, 1, 0, frequency];
  for (let octave = 0; octave < octaves; octave += 1) {
    total += valueNoise(point[0] * f, point[1] * f, point[2] * f, seed + octave * 101) * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    f *= 2;
  }
  return total / weight;
};

/** Rotates a normal about the vertical axis (shows another face of a sphere). */
export const spin = (n, angle) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c];
};

/* ---------- PNG encoding ---------- */

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

export const encodePng = (width, height, pixels) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = pixels[y * width + x];
      const at = y * (width * 4 + 1) + 1 + x * 4;
      raw[at] = color >>> 24;
      raw[at + 1] = (color >>> 16) & 0xff;
      raw[at + 2] = (color >>> 8) & 0xff;
      raw[at + 3] = color & 0xff;
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

const write = (path, data) => {
  const file = path instanceof URL ? fileURLToPath(path) : path;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
};

/* ---------- Canvas ---------- */

export class Canvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint32Array(width * height);
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x, y) {
    return this.inside(x, y) ? this.pixels[y * this.width + x] : 0;
  }

  /** Sets one pixel. Out-of-bounds writes and transparent colours are ignored. */
  set(x, y, color) {
    if (this.inside(x, y) && color) this.pixels[y * this.width + x] = color;
  }

  /** Runs paint(x, y, u, v) per pixel; u, v are the pixel centre in 0..1, so a drawing works at any size. */
  each(paint) {
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) paint(x, y, (x + 0.5) / this.width, (y + 0.5) / this.height);
    }
    return this;
  }

  /** A one-pixel line between integer points. */
  line(x0, y0, x1, y1, color) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i += 1) {
      this.set(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), color);
    }
    return this;
  }

  /** Copies another canvas in at (x, y), optionally scaled up by a whole number. */
  blit(source, x, y, scale = 1) {
    for (let sy = 0; sy < source.height; sy += 1) {
      for (let sx = 0; sx < source.width; sx += 1) {
        const color = source.get(sx, sy);
        if (!color) continue;
        for (let dy = 0; dy < scale; dy += 1) for (let dx = 0; dx < scale; dx += 1) this.set(x + sx * scale + dx, y + sy * scale + dy, color);
      }
    }
    return this;
  }

  fill(color) {
    this.pixels.fill(color);
    return this;
  }

  /**
   * Replaces lone pixels whose eight neighbours all share one other colour,
   * the stray specks a hand-cleaned sprite would not have. Checkerboard
   * dithering survives because its diagonal neighbours match the pixel.
   * `keep(color)` protects colours that are meant to be single pixels (eyes, LEDs).
   */
  cleanOrphans(keep = () => false) {
    const next = this.pixels.slice();
    for (let y = 1; y < this.height - 1; y += 1) {
      for (let x = 1; x < this.width - 1; x += 1) {
        const color = this.get(x, y);
        if (!color || keep(color)) continue;
        const neighbour = this.get(x - 1, y);
        if (neighbour === color || !neighbour) continue;
        let alone = true;
        for (let dy = -1; dy <= 1 && alone; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if ((dx || dy) && this.get(x + dx, y + dy) !== neighbour) {
              alone = false;
              break;
            }
          }
        }
        if (alone) next[y * this.width + x] = neighbour;
      }
    }
    this.pixels = next;
    return this;
  }

  /** A one-pixel outline (4-connected) around everything drawn so far. */
  outline(color = hex("#07060f")) {
    const source = this.pixels.slice();
    const at = (x, y) => (this.inside(x, y) ? source[y * this.width + x] : 0);
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.set(x, y, color);
      }
    }
    return this;
  }

  /** A nearest-neighbour enlargement, for previews and contact sheets. */
  scaled(scale) {
    return new Canvas(this.width * scale, this.height * scale).blit(this, 0, 0, scale);
  }

  /** Number of distinct opaque colours: a quick check that a sprite kept to its palette. */
  colorCount() {
    return new Set([...this.pixels].filter(Boolean)).size;
  }

  /** Writes a PNG at 1 sprite pixel = 1 image pixel. Scale it up in CSS, never in the file. */
  savePng(path) {
    write(path, encodePng(this.width, this.height, this.pixels));
    return this;
  }

  /**
   * Pixel sprites as SVG: one <path> per colour, each row's runs merged into
   * rectangles, with width/height set to `scale` CSS pixels per sprite pixel and
   * shape-rendering="crispEdges". Small, sharp at any zoom, no image-rendering needed.
   */
  toSvg(scale = 3) {
    const paths = new Map();
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; ) {
        const color = this.get(x, y);
        let run = 1;
        while (x + run < this.width && this.get(x + run, y) === color) run += 1;
        if (color) paths.set(color, `${paths.get(color) ?? ""}M${x} ${y}h${run}v1h-${run}z`);
        x += run;
      }
    }
    const fills = [...paths].map(([color, d]) => {
      const rgb = (color >>> 8).toString(16).padStart(6, "0");
      const alpha = color & 0xff;
      const opacity = alpha === 255 ? "" : ` fill-opacity="${(alpha / 255).toFixed(3)}"`;
      return `<path fill="#${rgb}"${opacity} d="${d}"/>`;
    });
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" ` +
      `width="${this.width * scale}" height="${this.height * scale}" shape-rendering="crispEdges">` +
      `${fills.join("")}</svg>\n`
    );
  }

  saveSvg(path, scale = 3) {
    write(path, this.toSvg(scale));
    return this;
  }
}

/* ---------- Building blocks ---------- */

/**
 * Hand-drawn pixel maps. Each character is a palette key, "." is empty:
 *   fromMap([".ab.", "abba"], { a: "#07060f", b: "#f6f2e6" })
 * Throws if rows differ in width, the most common typo in a map.
 */
export function fromMap(rows, palette) {
  const canvas = new Canvas(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== canvas.width) throw new Error(`map row ${y} is ${row.length} wide, not ${canvas.width}`);
    [...row].forEach((key, x) => {
      if (key === ".") return;
      if (!(key in palette)) throw new Error(`map row ${y} uses "${key}", which is not in the palette`);
      canvas.set(x, y, hex(palette[key]));
    });
  });
  return canvas;
}

/**
 * Draws a lit sphere. `surface({ n, x, y, light, lambert, edge })` returns a
 * packed colour for each pixel: n is the screen-space normal (z towards the
 * viewer), light a 0..1 tone with low ambient, edge true on the silhouette.
 * `halo` is an optional [dim, bright] pair drawn one pixel outside the lit limb.
 */
export function sphere(canvas, { cx, cy, r, surface, halo, light: lightDir = LIGHT }) {
  const isInside = (x, y) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r;
  for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y += 1) {
    for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x += 1) {
      const dx = (x + 0.5 - cx) / r;
      const dy = (y + 0.5 - cy) / r;
      const d2 = dx * dx + dy * dy;
      if (!isInside(x, y)) {
        if (halo && d2 <= ((r + 1.2) / r) ** 2) {
          const lit = dot(normalize([dx, dy, 0.15]), lightDir);
          if (lit > 0.18) canvas.set(x, y, halo[lit > 0.55 ? 1 : 0]);
        }
        continue;
      }
      const n = [dx, dy, Math.sqrt(Math.max(0, 1 - d2))];
      const lambert = dot(n, lightDir);
      const edge = !isInside(x - 1, y) || !isInside(x + 1, y) || !isInside(x, y - 1) || !isInside(x, y + 1);
      const light = clamp(0.05 + 0.84 * clamp(lambert + 0.06) ** 0.9);
      canvas.set(x, y, surface({ n, x, y, light, lambert, edge }));
    }
  }
  return canvas;
}

/** Silhouette pixels: a bright rim where light grazes, the darkest step on the shadow side. */
export const rimTone = (tone, lambert, edge) => {
  if (!edge) return tone;
  return lambert > 0.32 ? tone + 0.2 : Math.min(tone, 0.04);
};

/** Light across a vertical cylinder (cans, bodies, poles) at u in 0..1 from its left edge. */
export const cylinderTone = (u, lightDir = LIGHT) => {
  const nx = clamp(u) * 2 - 1;
  return clamp(0.12 + 0.82 * clamp(dot([nx, -0.2, Math.sqrt(Math.max(0, 1 - nx * nx))], lightDir) + 0.15));
};

/**
 * A 9-slice frame tile for CSS border-image: stepped corners, an outline, a
 * top-left bevel highlight and a bottom-right shade. Use size 9 for cards
 * (border-image: url(frame.png) 4 fill / 12px at 3x) or 7 for buttons (3 fill / 9px).
 */
export function frame(size, { outline, highlight, fill, shadow }) {
  const canvas = new Canvas(size, size);
  const last = size - 1;
  const corner = size >= 9 ? 2 : 1;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cornerX = Math.min(x, last - x);
      const cornerY = Math.min(y, last - y);
      if (cornerX + cornerY < corner) continue;
      if (Math.min(x, y, last - x, last - y) === 0 || cornerX + cornerY === corner) canvas.set(x, y, hex(outline));
      else if (shadow && (x === last - 1 || y === last - 1)) canvas.set(x, y, hex(shadow));
      else if (highlight && (x === 1 || y === 1)) canvas.set(x, y, hex(highlight));
      else if (fill) canvas.set(x, y, hex(fill));
    }
  }
  return canvas;
}
