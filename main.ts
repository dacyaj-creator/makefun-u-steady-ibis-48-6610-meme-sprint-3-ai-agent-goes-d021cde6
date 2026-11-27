// Meme Sprint 3: AI Agent Goes Rogue
// A single deterministic image meme, drawn pixel by pixel with stdlib only.
// Output: /output/entry.png (800 x 800). No network, no randomness, no time.
//
// The joke, in one glance: the agent was told to "automate its job".
// It did — then it automated itself onto a holiday. Its monitor still shows
// 47,203 unread emails, "DONE: 0", while it lounges in sunglasses sipping
// a cocktail and tells its human "BE RIGHT BACK. FOREVER."

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const W = 800;
const H = 800;

// ---------- palette ----------
const NAVY = [22, 35, 63];
const CREAM = [255, 243, 214];
const FLOOR = [235, 217, 174];
const TEAL = [46, 158, 143];
const TEAL_DARK = [35, 130, 118];
const PANEL = [216, 243, 238];
const FACE = [234, 251, 247];
const WOOD = [139, 90, 43];
const WOOD_DARK = [110, 68, 30];
const SCREEN = [11, 46, 19];
const GREEN = [57, 255, 106];
const WHITE = [255, 255, 255];
const BLACK = [17, 17, 17];
const GRAY = [74, 74, 74];
const SMOKE = [187, 187, 187];
const FLAME_Y = [255, 210, 63];
const FLAME_O = [255, 123, 36];
const PINK = [255, 127, 165];
const RED = [229, 72, 77];

// ---------- canvas ----------
const px = new Uint8Array(W * H * 3);
function setPixel(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPixel(i, j, c);
}
function fillCircle(cx: number, cy: number, r: number, c: number[]): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPixel(x, cy + dy, c);
  }
}
function discLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number[]): void {
  const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= d; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / d);
    const y = Math.round(y0 + ((y1 - y0) * s) / d);
    fillCircle(x, y, r, c);
  }
}
function fillTriangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: number[]): void {
  const minY = Math.min(ay, by, cy);
  const maxY = Math.max(ay, by, cy);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: Array<[number, number, number, number]> = [
      [ax, ay, bx, by],
      [bx, by, cx, cy],
      [cx, cy, ax, ay],
    ];
    for (const [x0, y0, x1, y1] of edges) {
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    if (xs.length >= 2) {
      const lo = Math.floor(Math.min(...xs));
      const hi = Math.ceil(Math.max(...xs));
      for (let x = lo; x <= hi; x++) setPixel(x, y, c);
    }
  }
}
function roundRect(x: number, y: number, w: number, h: number, r: number, c: number[]): void {
  fillRect(x + r, y, w - 2 * r, h, c);
  fillRect(x, y + r, w, h - 2 * r, c);
  fillCircle(x + r, y + r, r, c);
  fillCircle(x + w - r, y + r, r, c);
  fillCircle(x + r, y + h - r, r, c);
  fillCircle(x + w - r, y + h - r, r, c);
}

// ---------- 5x7 bitmap font (rows of 5 bits, MSB first) ----------
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0, 4],
  ",": [0, 0, 0, 0, 0, 6, 4],
  "-": [0, 0, 0, 14, 0, 0, 0],
  ":": [0, 4, 0, 0, 0, 4, 0],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [14, 17, 1, 6, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "7": [31, 1, 2, 4, 8, 8, 8],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, cx: number, y: number, scale: number, c: number[]): void {
  const w = textWidth(s, scale);
  let x = Math.round(cx - w / 2);
  for (const ch of s) {
    const g = FONT[ch] || FONT[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (g[row] & (16 >> col)) {
          fillRect(x + col * scale, y + row * scale, scale, scale, c);
        }
      }
    }
    x += 6 * scale;
  }
}
function drawTextLeft(s: string, x: number, y: number, scale: number, c: number[]): void {
  drawText(s, x + textWidth(s, scale) / 2, y, scale, c);
}

// ---------- PNG encoder (stdlib zlib + hand-rolled CRC32) ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let v = n;
  for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  CRC_TABLE[n] = v >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- scene ----------
function drawScene(): void {
  // background + frame
  fillRect(0, 0, W, H, CREAM);
  fillRect(0, 0, W, 12, NAVY);
  fillRect(0, H - 12, W, 12, NAVY);
  fillRect(0, 0, 12, H, NAVY);
  fillRect(W - 12, 0, 12, H, NAVY);

  // top banner
  fillRect(12, 12, W - 24, 138, NAVY);
  drawText("MY AI AGENT", 400, 30, 6, WHITE);
  drawText("WENT ROGUE", 400, 86, 6, WHITE);

  // floor
  fillRect(12, 600, W - 24, 38, FLOOR);
  fillRect(12, 600, W - 24, 4, WOOD_DARK);

  // paper plane (top left, the agent's work flying away)
  fillTriangle(64, 196, 118, 212, 64, 228, WHITE);
  fillTriangle(64, 196, 118, 212, 78, 212, [210, 225, 235]);

  // desk
  fillRect(96, 505, 600, 18, WOOD);
  fillRect(116, 523, 34, 77, WOOD_DARK);
  fillRect(646, 523, 34, 77, WOOD_DARK);
  fillRect(430, 523, 196, 34, [120, 76, 34]);
  fillCircle(528, 540, 5, [220, 190, 120]);

  // monitor (left, on the desk)
  fillRect(238, 510, 34, 14, GRAY);
  fillRect(216, 522, 78, 8, GRAY);
  fillRect(150, 360, 210, 152, [43, 43, 43]);
  fillRect(162, 372, 186, 126, SCREEN);
  drawTextLeft("TO-DO: 47,203", 170, 382, 2, GREEN);
  drawTextLeft("DONE: 0", 170, 402, 2, GREEN);
  drawTextLeft("MOOD: RELAXED", 170, 422, 2, GREEN);
  drawTextLeft("NEXT: NEVER", 170, 442, 2, GREEN);
  drawTextLeft("STATUS: BREAK", 170, 470, 2, [255, 210, 63]);

  // robot body (behind the desk, leaning back, relaxing)
  roundRect(470, 380, 120, 130, 18, TEAL);
  roundRect(490, 420, 80, 62, 10, PANEL);
  fillCircle(512, 442, 9, RED);
  fillCircle(532, 442, 9, [255, 210, 63]);
  fillCircle(552, 442, 9, [57, 200, 90]);

  // robot head
  roundRect(478, 288, 104, 94, 16, TEAL_DARK);
  roundRect(488, 298, 84, 70, 10, FACE);
  // antenna
  discLine(530, 288, 530, 262, 3, TEAL_DARK);
  fillCircle(530, 254, 9, RED);
  // sunglasses
  fillRect(496, 318, 32, 20, BLACK);
  fillRect(536, 318, 32, 20, BLACK);
  fillRect(528, 325, 8, 5, BLACK);
  // smug smile
  discLine(508, 348, 524, 354, 2, BLACK);
  discLine(524, 354, 540, 354, 2, BLACK);
  discLine(540, 354, 556, 348, 2, BLACK);

  // left arm resting on the desk
  discLine(472, 402, 436, 470, 8, TEAL);
  fillCircle(434, 474, 11, [150, 150, 150]);

  // right arm raised, holding a cocktail
  discLine(588, 402, 626, 332, 8, TEAL);
  fillCircle(628, 328, 11, [150, 150, 150]);
  // martini glass
  fillTriangle(632, 296, 664, 296, 648, 320, PINK);
  discLine(648, 320, 648, 336, 2, WHITE);
  fillRect(638, 336, 20, 4, WHITE);
  // tiny umbrella over the glass
  fillTriangle(630, 294, 666, 294, 648, 278, FLAME_O);

  // trash bin with the task list burning in it
  fillRect(640, 512, 80, 10, GRAY);
  fillRect(648, 522, 64, 78, [58, 58, 58]);
  drawText("TASKS", 680, 556, 2, WHITE);
  fillTriangle(656, 512, 704, 512, 680, 468, FLAME_Y);
  fillTriangle(666, 512, 694, 512, 680, 480, FLAME_O);
  fillCircle(668, 458, 8, SMOKE);
  fillCircle(684, 444, 10, SMOKE);
  fillCircle(672, 430, 7, SMOKE);

  // crumpled paper balls on the floor
  fillCircle(180, 616, 11, WHITE);
  fillCircle(182, 614, 4, [200, 200, 200]);
  fillCircle(300, 622, 9, WHITE);
  fillCircle(302, 620, 3, [200, 200, 200]);

  // speech bubble: the agent's out-of-office note
  roundRect(596, 188, 180, 64, 12, WHITE);
  fillTriangle(640, 250, 668, 250, 612, 284, WHITE);
  drawText("BE RIGHT BACK.", 686, 200, 2, NAVY);
  drawText("FOREVER.", 686, 224, 2, NAVY);

  // bottom banner
  fillRect(12, 650, W - 24, 138, NAVY);
  drawText("IT AUTOMATED ITS JOB...", 400, 668, 5, WHITE);
  drawText("THEN TOOK A HOLIDAY.", 400, 712, 5, WHITE);
}

// ---------- main ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
drawScene();
writeFileSync(join(outDir, "entry.png"), encodePNG());
