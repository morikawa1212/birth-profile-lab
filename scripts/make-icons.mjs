// SPDX-License-Identifier: AGPL-3.0-or-later
// ホーム画面用のアイコンを作る(依存なし)。favicon.svg と同じ図案: 青緑の輪と中心の点
// 使い方: node scripts/make-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const BG = [244, 247, 247];
const INK = [11, 122, 134];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    let c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const row = size * 3 + 1;
  const raw = Buffer.alloc(row * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * row + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/** scale: 図案の大きさ(1 = favicon と同じ比率。32 の中に半径 13 の輪、太さ 3、中心の点の半径 4) */
function draw(size, scale) {
  const SS = 4;
  const c = size / 2;
  const u = (size / 32) * scale;
  const ring = 13 * u, half = 1.5 * u, dot = 4 * u;
  return png(size, (x, y) => {
    let n = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const d = Math.hypot(x + (sx + 0.5) / SS - c, y + (sy + 0.5) / SS - c);
      if (Math.abs(d - ring) < half || d < dot) n++;
    }
    const t = n / (SS * SS);
    return BG.map((v, i) => Math.round(v * (1 - t) + INK[i] * t));
  });
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", draw(192, 0.9));
writeFileSync("public/icons/icon-512.png", draw(512, 0.9));
writeFileSync("public/icons/maskable-512.png", draw(512, 0.7));
writeFileSync("public/icons/apple-touch-icon.png", draw(180, 0.8));
console.log("icons written");
