// Draws the app icon, a globe in headphones on a tour poster, as PNG files.
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const [SUN, RAY, INK, CORAL, SEA, LAND, WHITE] = [[255, 197, 61], [255, 214, 112], [29, 39, 80], [242, 84, 61], [205, 238, 230], [15, 143, 133], [255, 255, 255]];
const [CX, CY, R] = [0.5, 0.535, 0.262];
const blob = (x, y, cx, cy, rx, ry, a = 0) => { const [c, s] = [Math.cos(a), Math.sin(a)]; const [u, v] = [(x - cx) * c + (y - cy) * s, (y - cy) * c - (x - cx) * s]; return (u / rx) ** 2 + (v / ry) ** 2 < 1; };
function color(x, y) {
  const m = Math.abs(x - CX);
  const d = Math.hypot(x - CX, y - CY);
  // Headphones
  if (blob(m, y, R + 0.012, CY + 0.012, 0.05, 0.098)) return blob(m, y, R + 0.02, CY + 0.012, 0.018, 0.055) ? SUN : CORAL;
  const band = Math.hypot((x - CX) / (R + 0.034), (y - CY + 0.01) / (R + 0.05));
  if (y < CY && Math.abs(band - 1) < 0.075) return INK;
  if (d < R) {
    if (d > R - 0.018) return INK;
    // A happy face, singing
    if (blob(m, y, 0.088, CY - 0.04, 0.021, 0.031)) return INK;
    if (y > CY + 0.036 && blob(x, y, CX, CY + 0.036, 0.075, 0.095)) return y > CY + 0.094 && blob(x, y, CX, CY + 0.13, 0.05, 0.036) ? CORAL : INK;
    if (blob(m, y, 0.156, CY + 0.036, 0.032, 0.021)) return [255, 160, 140];
    if (blob(x, y, 0.36, 0.41, 0.085, 0.06, 0.5) || blob(x, y, 0.345, 0.63, 0.04, 0.085, -0.25) || blob(x, y, 0.6, 0.375, 0.12, 0.052, 0.18) || blob(x, y, 0.69, 0.49, 0.045, 0.07) || blob(x, y, 0.66, 0.68, 0.055, 0.036, -0.4)) return LAND;
    return x + y < 0.76 ? WHITE : SEA;
  }
  const a = (Math.atan2(y - CY, x - CX) / Math.PI) * 9 + 0.5;
  return Math.floor(a) & 1 ? SUN : RAY;
}
function png(size, zoom = 1) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let k = 0; k < 16; k++) { const [u, v] = [(x + ((k % 4) + 0.5) / 4) / size, (y + ((k >> 2) + 0.5) / 4) / size]; color(0.5 + (u - 0.5) / zoom, 0.5 + (v - 0.5) / zoom).forEach((c, i) => (sum[i] += c / 16)); }
    sum.forEach((c, i) => (raw[y * (size * 3 + 1) + 1 + x * 3 + i] = Math.round(c)));
  }
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]); const out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body) >>> 0, body.length + 4); return out; };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const at = (n) => new URL(`../public/${n}.png`, import.meta.url);
writeFileSync(at("icon-192"), png(192, 1.16));
writeFileSync(at("icon-512"), png(512, 1.16));
writeFileSync(at("icon-maskable-512"), png(512));
writeFileSync(at("apple-touch-icon"), png(180, 1.16));
