// One Image: The Cat Is Innocent
// A flat-shape picture drawn procedurally: a serene orange tabby with a
// tilted halo sits primly beside a birthday cake with a paw-shaped scoop
// missing from its corner -- and the same mint frosting on its nose, cheek
// and front paw. No caption; the frosting is the whole alibi test.
//
// The program writes exactly one file, entry.png (1024x1024), into
// $MAKEFUN_OUTPUT_DIR (fallback /output) and nowhere else.

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const SIZE = 1024;
const SS = 2; // supersample factor for smooth edges
const W = SIZE * SS;
const H = SIZE * SS;
const px = new Uint8Array(W * H * 3);

function hex(c) {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

function blend(x, y, rgb, alpha) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = Math.round(px[i] * (1 - alpha) + rgb[0] * alpha);
  px[i + 1] = Math.round(px[i + 1] * (1 - alpha) + rgb[1] * alpha);
  px[i + 2] = Math.round(px[i + 2] * (1 - alpha) + rgb[2] * alpha);
}

// Run `inside(x, y)` (in 1024-space) over a bounding box and paint hits.
function paint(x0, y0, x1, y1, color, alpha, inside) {
  const rgb = hex(color);
  const ix0 = Math.max(0, Math.floor(x0 * SS));
  const iy0 = Math.max(0, Math.floor(y0 * SS));
  const ix1 = Math.min(W - 1, Math.ceil(x1 * SS));
  const iy1 = Math.min(H - 1, Math.ceil(y1 * SS));
  for (let y = iy0; y <= iy1; y++) {
    for (let x = ix0; x <= ix1; x++) {
      if (inside(x / SS, y / SS)) blend(x, y, rgb, alpha);
    }
  }
}

function ellipse(cx, cy, rx, ry, color, alpha = 1, rot = 0) {
  const r = Math.max(rx, ry) + 2;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  paint(cx - r, cy - r, cx + r, cy + r, color, alpha, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * cos + dy * sin) / rx;
    const v = (-dx * sin + dy * cos) / ry;
    return u * u + v * v <= 1;
  });
}

function circle(cx, cy, r, color, alpha = 1) {
  ellipse(cx, cy, r, r, color, alpha);
}

function ellipseRing(cx, cy, rx, ry, width, color, alpha = 1, rot = 0) {
  const r = Math.max(rx, ry) + width;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  paint(cx - r, cy - r, cx + r, cy + r, color, alpha, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * cos + dy * sin) / rx;
    const v = (-dx * sin + dy * cos) / ry;
    const d = Math.abs(Math.sqrt(u * u + v * v) - 1) * Math.min(rx, ry);
    return d <= width / 2;
  });
}

function rrect(x, y, w, h, r, color, alpha = 1) {
  paint(x, y, x + w, y + h, color, alpha, (pxx, pyy) => {
    const qx = Math.max(x + r - pxx, 0, pxx - (x + w - r));
    const qy = Math.max(y + r - pyy, 0, pyy - (y + h - r));
    return qx * qx + qy * qy <= r * r;
  });
}

function poly(points, color, alpha = 1) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  paint(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), color, alpha, (x, y) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}

function line(x1, y1, x2, y2, width, color, alpha = 1) {
  const pad = width / 2 + 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  paint(
    Math.min(x1, x2) - pad, Math.min(y1, y2) - pad,
    Math.max(x1, x2) + pad, Math.max(y1, y2) + pad,
    color, alpha,
    (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
      const ex = x - (x1 + t * dx);
      const ey = y - (y1 + t * dy);
      return ex * ex + ey * ey <= (width / 2) * (width / 2);
    },
  );
}

// Arc stroke; angles in degrees, 0 = east, growing clockwise (y is down).
function arc(cx, cy, r, width, a0, a1, color, alpha = 1) {
  const pad = r + width;
  paint(cx - pad, cy - pad, cx + pad, cy + pad, color, alpha, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    if (Math.abs(Math.sqrt(dx * dx + dy * dy) - r) > width / 2) return false;
    let a = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (a < 0) a += 360;
    return a >= a0 && a <= a1;
  });
}

function pawPrint(cx, cy, s, color, alpha = 1, rot = 0) {
  ellipse(cx, cy, 26 * s, 20 * s, color, alpha, rot);
  const toes = [[-30, -22], [-11, -32], [11, -32], [30, -22]];
  for (const [tx, ty] of toes) {
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    ellipse(cx + (tx * cos - ty * sin) * s, cy + (tx * sin + ty * cos) * s, 10 * s, 13 * s, color, alpha, rot);
  }
}

// ---------------------------------------------------------------- scene
const CREAM = "#f6ecd9";
const ARCH = "#e3eed6";
const FLOOR = "#eed9b4";
const ORANGE = "#f39c3d";
const ORANGE_D = "#d97c26";
const STRIPE = "#c96a1e";
const CAT_CREAM = "#ffe8c8";
const PINK = "#f2a7b8";
const MINT = "#63c7a5";
const MINT_D = "#3fae8c";
const SPONGE = "#ffe0b8";
const BROWN = "#5b3a24";
const GOLD = "#e9b949";
const RED = "#d94f4f";

// background: warm cream, a calm sage arch, a floor band
rrect(0, 0, SIZE, SIZE, 0, CREAM);
rrect(84, 64, 856, 806, 220, ARCH);
rrect(0, 842, SIZE, 182, 0, FLOOR);
ellipse(512, 912, 392, 40, "#d9b982", 0.45);

// party bunting across the empty top-right of the arch
arc(740, -196, 322, 5, 44, 136, "#c9a876", 0.9);
const flagCols = [PINK, MINT, GOLD, PINK, MINT];
for (let i = 0; i < 5; i++) {
  const a = ((58 + i * 16) * Math.PI) / 180;
  const fx = 740 + 322 * Math.cos(a);
  const fy = -196 + 322 * Math.sin(a);
  poly([[fx - 34, fy], [fx + 34, fy], [fx, fy + 62]], flagCols[i], 0.9);
}

// ------------------------------------------------------------- the cake
// plate
ellipse(748, 852, 196, 30, "#ffffff");
ellipse(748, 846, 196, 28, "#fdf6ea");
ellipse(748, 842, 150, 19, "#f3e3c8");
// sponge body with a cream layer line
rrect(592, 606, 312, 232, 26, PINK);
rrect(592, 706, 312, 30, 8, "#fff3e0");
rrect(592, 606, 312, 18, 9, "#f7bcc9");
// mint frosting cap with drips
rrect(578, 560, 340, 86, 40, MINT);
const drips = [[612, 42], [668, 62], [724, 40], [782, 66], [838, 44], [888, 58]];
for (const [dx, len] of drips) {
  rrect(dx - 17, 612, 34, len, 17, MINT);
}
// cherries on top (the left one is conspicuously gone)
for (const cx of [716, 800, 872]) {
  line(cx, 548, cx + 12, 522, 5, "#7a4a21");
  circle(cx, 556, 21, RED);
  circle(cx - 7, 548, 6, "#ffffff", 0.75);
}
// the crime scene: a scoop bitten out of the frosting's top-left corner,
// pale sponge showing inside the notch, paw-pad dents pressed into it
circle(642, 556, 52, ARCH); // the bite, cut out of the cake silhouette
paint(584, 512, 702, 646, SPONGE, 1, (x, y) => {
  const dx = x - 642;
  const dy = y - 574;
  return dx * dx + dy * dy <= 40 * 40 && y >= 556;
});
pawPrint(642, 596, 0.8, "#eaa96f", 0.95, -0.3);

// -------------------------------------------------------------- the cat
// tail curling around the front, striped, tip resting by the paws
arc(362, 742, 218, 46, 18, 168, ORANGE);
for (const a of [38, 66, 94, 122]) {
  const rad = (a * Math.PI) / 180;
  const tx = 362 + 218 * Math.cos(rad);
  const ty = 742 + 218 * Math.sin(rad);
  line(tx - 14 * Math.cos(rad), ty - 14 * Math.sin(rad), tx + 14 * Math.cos(rad), ty + 14 * Math.sin(rad), 13, STRIPE);
}
// body: a prim pear, belly, haunches
ellipse(362, 706, 188, 218, ORANGE);
ellipse(214, 806, 74, 104, ORANGE, 1, 0.25);
ellipse(510, 806, 74, 104, ORANGE, 1, -0.25);
ellipse(362, 752, 108, 146, CAT_CREAM);
// body stripes on the flanks
for (const [sx, sy, rot] of [[206, 660, 0.5], [196, 724, 0.35], [518, 660, -0.5], [528, 724, -0.35]]) {
  ellipse(sx, sy, 28, 9, STRIPE, 0.55, rot);
}
// front legs pressed neatly together, paws side by side
rrect(308, 688, 50, 196, 25, ORANGE);
rrect(366, 688, 50, 196, 25, ORANGE);
ellipse(333, 888, 34, 24, ORANGE);
ellipse(391, 888, 34, 24, ORANGE);
line(322, 876, 322, 896, 5, STRIPE, 0.7);
line(344, 876, 344, 896, 5, STRIPE, 0.7);
line(380, 876, 380, 896, 5, STRIPE, 0.7);
// ...except the right paw is dipped in mint frosting, dripping
ellipse(391, 900, 37, 21, MINT);
circle(360, 888, 12, MINT);
circle(420, 886, 11, MINT);
rrect(402, 906, 12, 24, 6, MINT);
circle(408, 934, 8, MINT_D, 0.8);
// one mint pawprint on the floor between cake and cat: the getaway route
pawPrint(562, 928, 1.0, MINT, 0.9, 0.5);

// ears
poly([[228, 330], [252, 176], [352, 262]], ORANGE);
poly([[496, 330], [472, 176], [372, 262]], ORANGE);
poly([[258, 306], [272, 216], [330, 266]], PINK);
poly([[466, 306], [452, 216], [394, 266]], PINK);
// head
circle(362, 402, 176, ORANGE);
// forehead stripes
for (const [sx, len] of [[306, 46], [362, 56], [418, 46]]) {
  line(sx, 238, sx, 238 + len, 15, STRIPE, 0.85);
}
// cheek stripes
for (const side of [-1, 1]) {
  ellipse(362 + side * 152, 430, 30, 10, STRIPE, 0.75, side * 0.35);
  ellipse(362 + side * 146, 478, 26, 9, STRIPE, 0.75, side * 0.2);
}
// muzzle
ellipse(362, 478, 100, 64, CAT_CREAM);
// blush
ellipse(248, 478, 30, 17, "#f6b48a", 0.8, -0.2);
ellipse(476, 478, 30, 17, "#f6b48a", 0.8, 0.2);
// serenely closed eyes and raised, blameless brows
arc(288, 416, 36, 11, 195, 345, BROWN);
arc(436, 416, 36, 11, 195, 345, BROWN);
arc(288, 372, 40, 7, 215, 325, STRIPE, 0.55);
arc(436, 372, 40, 7, 215, 325, STRIPE, 0.55);
// nose and a tiny, contented mouth
poly([[344, 452], [380, 452], [362, 472]], "#e56b7f");
arc(344, 478, 19, 7, 15, 150, BROWN);
arc(380, 478, 19, 7, 30, 165, BROWN);
// whiskers
for (const side of [-1, 1]) {
  line(362 + side * 70, 468, 362 + side * 196, 448, 5, "#c98d5a", 0.95);
  line(362 + side * 72, 490, 362 + side * 192, 496, 5, "#c98d5a", 0.95);
  line(362 + side * 66, 510, 362 + side * 178, 540, 5, "#c98d5a", 0.9);
}
// THE evidence: mint frosting smeared across nose, cheek and whisker,
// with one drip escaping down the chin
ellipse(432, 494, 44, 21, MINT, 1, 0.3);
circle(404, 480, 18, MINT);
circle(470, 478, 20, MINT);
circle(398, 452, 12, MINT);
rrect(464, 502, 13, 36, 6, MINT);
circle(470, 544, 8, MINT_D, 0.85);
// a single crumb of pink sponge stuck to the other cheek
circle(282, 512, 9, PINK);
circle(268, 528, 6, SPONGE);
// the halo, tilted just slightly, as if it has never done anything wrong
ellipseRing(362, 144, 84, 22, 9, GOLD, 1, -0.1);
ellipseRing(362, 144, 84, 22, 4, "#f7d774", 0.9, -0.1);
// two quiet sparkles by the halo
for (const [sx, sy, s] of [[196, 140, 20]]) {
  poly([[sx, sy - s], [sx + s * 0.32, sy - s * 0.32], [sx + s, sy], [sx + s * 0.32, sy + s * 0.32],
        [sx, sy + s], [sx - s * 0.32, sy + s * 0.32], [sx - s, sy], [sx - s * 0.32, sy - s * 0.32]], GOLD, 0.85);
}

// ------------------------------------------------------------- PNG out
function downsample() {
  const out = new Uint8Array(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < SS; dy++) {
          for (let dx = 0; dx < SS; dx++) {
            sum += px[((y * SS + dy) * W + x * SS + dx) * 3 + c];
          }
        }
        out[(y * SIZE + x) * 3 + c] = Math.round(sum / (SS * SS));
      }
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  const raw = Buffer.alloc(SIZE * (1 + SIZE * 3));
  for (let y = 0; y < SIZE; y++) {
    raw[y * (1 + SIZE * 3)] = 0; // filter: none
    Buffer.from(rgb.buffer, y * SIZE * 3, SIZE * 3).copy(raw, y * (1 + SIZE * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, encodePng(downsample()));

// verify after write: whole PNG, right size, under the 1 MiB gate
const written = readFileSync(outPath);
const okSignature = written.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const width = written.readUInt32BE(16);
const height = written.readUInt32BE(20);
const bytes = statSync(outPath).size;
if (!okSignature || width !== SIZE || height !== SIZE || bytes > 1048576) {
  throw new Error(`entry.png failed self-check: ${width}x${height}, ${bytes} bytes`);
}
console.log(`wrote ${outPath} (${width}x${height}, ${bytes} bytes)`);
