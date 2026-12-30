// The places people play in. Each is painted once for its size and colours.
import { alpha, type C2, dark, light, lin, mix, puff, sheet } from "./kit.ts";

const kept = new Map<string, HTMLCanvasElement>();
const sharp = (x: C2) => Math.min(2, Math.abs(x.getTransform?.().a ?? 1) || 1);
export function still(x: C2, key: string, w: number, h: number, paint: (x: C2) => void) {
  const z = sharp(x);
  const id = `${key} ${w | 0} ${h | 0} ${z}`;
  let img = kept.get(id);
  if (!img) {
    const [c, y] = sheet(w * z, h * z);
    y.scale(z, z);
    paint(y);
    kept.set(id, (img = c));
    if (kept.size > 14) kept.delete(kept.keys().next().value!);
  }
  x.drawImage(img, 0, 0, w, h);
}
const at = (i: number, k = 1) => (((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1) + 1) % 1;
export const SCENES = ["busker", "club", "tv", "festival", "arena", "hall", "booth", "room", "wardrobe", "plain", "rooftop"] as const;
export type Scene = (typeof SCENES)[number];
/** Dark places need light writing. */
export const darkScene = (s: Scene) => ["club", "arena", "booth", "rooftop"].includes(s);
export const floorOf = (s: Scene) => ({ busker: 0.72, club: 0.74, tv: 0.72, festival: 0.72, arena: 0.72, hall: 0.7, booth: 0.74, room: 0.72, wardrobe: 0.76, plain: 0.78, rooftop: 0.74 })[s];

export function scene(x: C2, s: Scene, w: number, h: number, c1: string, c2: string, seed = 0) {
  still(x, `${s} ${c1} ${c2} ${seed}`, w, h, (y) => PAINT[s](y, w, h, h * floorOf(s), Math.min(w, h * 1.1), c1, c2, seed));
}
type Paint = (x: C2, w: number, h: number, f: number, u: number, a: string, b: string, n: number) => void;
const sky = (x: C2, w: number, f: number, ...c: string[]) => { x.fillStyle = lin(x, 0, 0, 0, f, c.map((v, i) => [i / (c.length - 1), v] as const)); x.fillRect(0, 0, w, f + 1); };
const ground = (x: C2, w: number, h: number, f: number, c: string) => { x.fillStyle = lin(x, 0, f, 0, h, [[0, dark(c, 0.16)], [0.3, c], [1, light(c, 0.2)]]); x.fillRect(0, f, w, h - f); };
function planks(x: C2, w: number, h: number, f: number, c: string) {
  ground(x, w, h, f, c);
  for (let i = -10; i <= 10; i++) { x.strokeStyle = alpha(dark(c, 0.5), 0.28); x.lineWidth = 1.2; x.beginPath(); x.moveTo(w / 2 + i * w * 0.075, f); x.lineTo(w / 2 + i * w * 0.2, h); x.stroke(); }
}
/** A skyline of made-up towers, homes and domes. */
function town(x: C2, w: number, f: number, u: number, c: string, n: number, tall: number, lit = "") {
  x.fillStyle = c;
  for (let i = 0, p = -10; p < w; i++) {
    const bw = u * (0.07 + at(i, n + 3) * 0.1);
    const bh = u * tall * (0.35 + at(i, n + 5) * 0.65);
    const kind = Math.floor(at(i, n + 7) * 5);
    x.fillStyle = c;
    x.fillRect(p, f - bh, bw + 1, bh);
    if (kind === 0) { x.beginPath(); x.moveTo(p, f - bh); x.lineTo(p + bw / 2, f - bh - bw * 0.5); x.lineTo(p + bw, f - bh); x.fill(); }
    if (kind === 1) { x.beginPath(); x.arc(p + bw / 2, f - bh, bw * 0.42, Math.PI, 0); x.fill(); }
    if (kind === 2) x.fillRect(p + bw * 0.45, f - bh - bw * 0.7, bw * 0.08, bw * 0.7);
    if (lit) for (let r = 0; r < Math.floor(bh / (u * 0.032)); r++) for (let q = 0; q < 3; q++) if (at(i * 31 + r * 7 + q, n) > 0.52) { x.fillStyle = alpha(lit, 0.35 + at(r + q, i) * 0.5); x.fillRect(p + bw * (0.18 + q * 0.26), f - bh + u * 0.014 + r * u * 0.032, bw * 0.13, u * 0.014); }
    p += bw;
  }
}
function bulbs(x: C2, w: number, y: number, dip: number, r: number, cols: string[]) {
  x.strokeStyle = "rgba(40,28,40,0.55)";
  x.lineWidth = 1.5;
  for (let s = 0; s < 3; s++) {
    const [a, b] = [(s * w) / 3, ((s + 1) * w) / 3];
    x.beginPath();
    x.moveTo(a, y);
    x.quadraticCurveTo((a + b) / 2, y + dip * 2, b, y);
    x.stroke();
    for (let i = 1; i < 8; i++) { const t = i / 8; const c = cols[(i + s) % cols.length]!; const [px, py] = [a + (b - a) * t, y + dip * 4 * t * (1 - t) + r]; puff(x, px, py, r * 3, r * 3, c, 0.5); x.fillStyle = light(c, 0.35); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  }
}
function curtain(x: C2, l: number, r: number, top: number, bot: number, c: string) {
  const n = Math.max(3, Math.round((r - l) / 16));
  for (let i = 0; i < n; i++) { const p = l + ((r - l) * i) / n; const bw = (r - l) / n + 1; x.fillStyle = lin(x, p, 0, p + bw, 0, [[0, dark(c, 0.3)], [0.5, light(c, 0.12)], [1, dark(c, 0.25)]]); x.fillRect(p, top, bw, bot - top); }
}
function speaker(x: C2, px: number, base: number, sw: number, n: number) {
  for (let i = 0; i < n; i++) {
    const y = base - (i + 1) * sw * 1.05;
    x.fillStyle = "#231d2b";
    x.beginPath(); x.roundRect(px, y, sw, sw, sw * 0.06); x.fill();
    x.strokeStyle = "#4a4157"; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = "#3a3246"; x.beginPath(); x.arc(px + sw / 2, y + sw * 0.55, sw * 0.32, 0, 7); x.fill();
    x.fillStyle = "#14101a"; x.beginPath(); x.arc(px + sw / 2, y + sw * 0.55, sw * 0.13, 0, 7); x.fill();
  }
}
const PAINT: Record<Scene, Paint> = {
  busker(x, w, h, f, u, a, b, n) {
    sky(x, w, f, "#8fd0ea", "#ffe3bd", "#ffcfa3");
    puff(x, w * 0.78, f * 0.34, u * 0.2, u * 0.2, "#fff4c8", 0.9);
    town(x, w, f, u, "#e9a986", n + 9, 0.85);
    town(x, w, f, u, "#c9715f", n + 2, 0.5, "#ffeec2");
    // A shop front with a striped awning
    x.fillStyle = "#7c3f49"; x.fillRect(0, f - u * 0.44, w * 0.24, u * 0.44);
    x.fillStyle = "#ffe9bd"; x.fillRect(w * 0.03, f - u * 0.31, w * 0.17, u * 0.22);
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? "#fff8ee" : a; x.beginPath(); x.moveTo((i * w * 0.24) / 6, f - u * 0.44); x.lineTo(((i + 1) * w * 0.24) / 6, f - u * 0.44); x.lineTo(((i + 1) * w * 0.27) / 6, f - u * 0.35); x.arc(((i + 0.5) * w * 0.27) / 6, f - u * 0.35, (w * 0.27) / 12, 0, Math.PI); x.fill(); }
    ground(x, w, h, f, "#d8b7a0");
    for (let i = 0; i < 60; i++) { x.fillStyle = alpha("#9b6b5a", 0.14); x.beginPath(); const y = f + at(i, 2) * (h - f); x.ellipse(at(i, 3) * w, y, u * 0.035 * (0.4 + (y - f) / (h - f)), u * 0.011, 0, 0, 7); x.fill(); }
    bulbs(x, w, h * 0.06, h * 0.05, u * 0.009, ["#ffd166", a, b]);
  },
  club(x, w, h, f, u, a, b) {
    sky(x, w, f, "#2a1622", "#4a2230", "#6b3036");
    const [bw, bh] = [u * 0.085, u * 0.036];
    for (let r = 0; r * bh < f; r++) for (let q = -1; q * bw < w; q++) { x.fillStyle = alpha(at(q, r + 3) > 0.5 ? "#a2513f" : "#7a3436", 0.28 + at(r, q + 9) * 0.25); x.fillRect(q * bw + (r % 2 ? bw / 2 : 0) + 1, r * bh + 1, bw - 2, bh - 2); }
    puff(x, w / 2, f * 0.6, u * 0.55, u * 0.5, a, 0.42);
    curtain(x, 0, w * 0.1, 0, f + 4, dark(b, 0.35));
    curtain(x, w * 0.9, w, 0, f + 4, dark(b, 0.35));
    planks(x, w, h, f, "#6b4133");
    x.fillStyle = "#a83b45"; x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.4, w * 0.36, (h - f) * 0.3, 0, 0, 7); x.fill();
    x.strokeStyle = "#f0c27a"; x.lineWidth = 3; x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.4, w * 0.33, (h - f) * 0.255, 0, 0, 7); x.stroke();
    speaker(x, w * 0.02, f + h * 0.03, u * 0.13, 2);
    speaker(x, w * 0.98 - u * 0.13, f + h * 0.03, u * 0.13, 2);
    bulbs(x, w, h * 0.03, h * 0.04, u * 0.009, ["#ffd9a0"]);
  },
  tv(x, w, h, f, u, a, b) {
    sky(x, w, f, light(a, 0.25), light(mix(a, b, 0.5), 0.35), light(b, 0.4));
    // Big paper shapes
    const [cx, cy] = [w / 2, f * 0.56];
    for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? alpha("#ffffff", 0.2) : alpha(a, 0.16); x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, Math.max(w, h), (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); x.fill(); }
    for (const [r, c] of [[0.44, b], [0.37, "#fff6e6"], [0.3, a], [0.23, "#ffd166"]] as const) { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, u * r, 0, 7); x.fill(); }
    for (const q of [0, 1]) for (let i = 0; i < 4; i++) { x.fillStyle = [b, "#fff6e6", "#ffd166", a][i]!; const bw = w * 0.034; x.fillRect(q ? w - (i + 1) * bw * 1.2 : i * bw * 1.2 + bw * 0.2, f - u * (0.7 - i * 0.12), bw, u * (0.7 - i * 0.12)); }
    ground(x, w, h, f, light(b, 0.45));
    x.fillStyle = alpha("#ffffff", 0.5); x.beginPath(); x.ellipse(cx, f + (h - f) * 0.42, w * 0.42, (h - f) * 0.34, 0, 0, 7); x.fill();
  },
  festival(x, w, h, f, u, a, b, n) {
    sky(x, w, f, "#3f4a9b", "#c86aa6", "#ffb26b", "#ffe2a0");
    puff(x, w * 0.24, f * 0.72, u * 0.24, u * 0.24, "#fff2be", 0.9);
    for (const [k, c] of [[0, "#7a4f94"], [1, "#4e3a78"]] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(0, f); for (let i = 0; i <= 24; i++) x.lineTo((i / 24) * w, f - u * (0.1 + k * -0.03 + Math.abs(Math.sin(i * 0.5 + n + k * 2)) * 0.13)); x.lineTo(w, f); x.fill(); }
    // The stage frame
    x.fillStyle = "#2a2238";
    for (const q of [0.03, 0.93]) { x.fillRect(w * q, h * 0.05, w * 0.04, f); x.strokeStyle = "#5e5378"; x.lineWidth = 2; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(w * q, h * 0.05 + (i * f) / 14); x.lineTo(w * (q + 0.04), h * 0.05 + ((i + 1) * f) / 14); x.stroke(); } }
    x.beginPath(); x.moveTo(0, h * 0.11); x.quadraticCurveTo(w / 2, -h * 0.07, w, h * 0.11); x.lineTo(w, 0); x.lineTo(0, 0); x.fill();
    x.strokeStyle = a; x.lineWidth = 5; x.beginPath(); x.moveTo(0, h * 0.11); x.quadraticCurveTo(w / 2, -h * 0.07, w, h * 0.11); x.stroke();
    planks(x, w, h, f, "#54406b");
    speaker(x, w * 0.08, f + h * 0.03, u * 0.12, 3);
    speaker(x, w * 0.92 - u * 0.12, f + h * 0.03, u * 0.12, 3);
    void b;
  },
  arena(x, w, h, f, u, a, b) {
    sky(x, w, f, "#0c0b1e", "#1c1842", mix("#2b2160", a, 0.25));
    const [sw, sh] = [Math.min(w * 0.86, f * 2), f * 0.8];
    const [l, t] = [(w - sw) / 2, h * 0.04];
    x.fillStyle = lin(x, l, t, l + sw, t + sh, [[0, mix(a, "#1b1440", 0.35)], [0.5, mix(mix(a, b, 0.5), "#1b1440", 0.25)], [1, mix(b, "#1b1440", 0.35)]]);
    x.fillRect(l, t, sw, sh);
    x.save(); x.beginPath(); x.rect(l, t, sw, sh); x.clip();
    for (let i = 0; i < 9; i++) { x.strokeStyle = alpha(i % 2 ? "#ffffff" : light(a, 0.4), 0.3); x.lineWidth = u * 0.012; x.beginPath(); x.arc(w / 2, t + sh, u * (0.12 + i * 0.09), 0, 7); x.stroke(); }
    x.restore();
    x.strokeStyle = alpha("#ffffff", 0.7); x.lineWidth = 3; x.strokeRect(l, t, sw, sh);
    for (let i = 0; i < 90; i++) { x.fillStyle = alpha("#ffffff", at(i, 4) * 0.5); const px = at(i, 5) * w; if (px > l && px < l + sw) continue; x.fillRect(px, at(i, 6) * f, 2, 2); }
    ground(x, w, h, f, "#241d4c");
    x.fillStyle = lin(x, 0, f, 0, h, [[0, alpha(a, 0.5)], [1, alpha(b, 0.08)]]); x.fillRect(0, f, w, h - f);
    x.strokeStyle = alpha("#ffffff", 0.7); x.lineWidth = 3; x.beginPath(); x.moveTo(0, f); x.lineTo(w, f); x.stroke();
  },
  hall(x, w, h, f, u, a, b) {
    sky(x, w, f, "#fbe7c8", "#ffdcb0");
    for (let i = 0; i < 9; i++) { x.fillStyle = alpha(i % 2 ? "#f3b98a" : "#ffffff", 0.25); x.fillRect((i * w) / 9, 0, w / 9, f); }
    // Tall arched windows with the town outside
    for (const q of [0.05, 0.75]) { const ww = w * 0.2; x.save(); x.beginPath(); x.moveTo(w * q, f * 0.82); x.lineTo(w * q, f * 0.32); x.arc(w * q + ww / 2, f * 0.32, ww / 2, Math.PI, 0); x.lineTo(w * q + ww, f * 0.82); x.closePath(); x.fillStyle = "#bfe6f2"; x.fill(); x.clip(); x.translate(w * q, 0); town(x, ww + 20, f * 0.82, u * 0.8, "#8fbccd", 3 + q * 9, 0.34); x.restore(); x.strokeStyle = "#ffffff"; x.lineWidth = 6; x.beginPath(); x.moveTo(w * q, f * 0.82); x.lineTo(w * q, f * 0.32); x.arc(w * q + ww / 2, f * 0.32, ww / 2, Math.PI, 0); x.lineTo(w * q + ww, f * 0.82); x.closePath(); x.moveTo(w * q + ww / 2, f * 0.32 - ww / 2); x.lineTo(w * q + ww / 2, f * 0.82); x.stroke(); }
    // Flags in the game's own colours, not real ones
    for (let i = 0; i < 16; i++) { const px = (i + 0.5) * (w / 16); const py = h * 0.035 + Math.sin((i / 15) * Math.PI) * h * 0.035; x.fillStyle = [a, "#ffd166", b, "#2bb6a3", "#ffffff"][i % 5]!; x.beginPath(); x.moveTo(px - w / 40, py); x.lineTo(px + w / 40, py); x.lineTo(px, py + u * 0.055); x.fill(); }
    planks(x, w, h, f, "#d79a62");
    x.fillStyle = alpha("#fff3d6", 0.5); x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.45, w * 0.34, (h - f) * 0.28, 0, 0, 7); x.fill();
  },
  booth(x, w, h, f, u, a, b) {
    sky(x, w, f, "#2b2b4d", "#3a3763");
    const s = u * 0.12;
    for (let r = 0; r * s < f; r++) for (let q = 0; q * s < w; q++) { x.fillStyle = (r + q) % 2 ? "#3d3b69" : "#32305a"; x.fillRect(q * s, r * s, s, s); x.strokeStyle = "rgba(20,18,44,0.35)"; x.lineWidth = 2; for (let i = 1; i < 4; i++) { x.beginPath(); if ((r + q) % 2) { x.moveTo(q * s + (i * s) / 4, r * s); x.lineTo(q * s + (i * s) / 4, r * s + s); } else { x.moveTo(q * s, r * s + (i * s) / 4); x.lineTo(q * s + s, r * s + (i * s) / 4); } x.stroke(); } }
    puff(x, w * 0.2, f * 0.3, u * 0.3, u * 0.3, a, 0.5);
    puff(x, w * 0.8, f * 0.35, u * 0.3, u * 0.3, b, 0.5);
    planks(x, w, h, f, "#7a5140");
    x.fillStyle = mix(b, "#ffffff", 0.15); x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.45, w * 0.4, (h - f) * 0.3, 0, 0, 7); x.fill();
    x.strokeStyle = alpha("#ffffff", 0.6); x.lineWidth = 4; x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.45, w * 0.36, (h - f) * 0.25, 0, 0, 7); x.stroke();
  },
  room(x, w, h, f, u, a, b) {
    sky(x, w, f, "#ffe9dc", "#ffd9c7");
    // A mirror wall with a rail
    const [l, t, mw, mh] = [w * 0.06, f * 0.12, w * 0.88, f * 0.78];
    x.fillStyle = lin(x, l, t, l + mw, t + mh, [[0, "#dff1f5"], [0.5, "#f7fcfd"], [1, "#cfe6ee"]]); x.fillRect(l, t, mw, mh);
    for (let i = 1; i < 4; i++) { x.fillStyle = "rgba(120,150,170,0.35)"; x.fillRect(l + (mw * i) / 4 - 1, t, 2, mh); }
    x.strokeStyle = "#ffffff"; x.lineWidth = 6; x.strokeRect(l, t, mw, mh);
    x.strokeStyle = "#c98a5b"; x.lineWidth = 6; x.beginPath(); x.moveTo(l, f * 0.66); x.lineTo(l + mw, f * 0.66); x.stroke();
    planks(x, w, h, f, "#e3ac77");
    x.fillStyle = alpha(a, 0.5); x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.5, w * 0.36, (h - f) * 0.24, 0, 0, 7); x.fill();
    void u; void b;
  },
  wardrobe(x, w, h, f, u, a, b) {
    sky(x, w, f, "#fff1e2", "#ffe2cf");
    for (const q of [0, 1]) { const l = q ? w * 0.7 : -w * 0.02; const rw = w * 0.32; x.strokeStyle = "#8d6a5b"; x.lineWidth = 5; x.beginPath(); x.moveTo(l, f * 0.3); x.lineTo(l + rw, f * 0.3); x.stroke(); for (let i = 0; i < 7; i++) { const c = [a, "#ffd166", b, "#2bb6a3", "#fff8ee", "#6d5bd0", "#ff9f68"][(i + q * 3) % 7]!; const px = l + rw * 0.06 + (i * rw * 0.9) / 7; const bw = (rw * 0.9) / 7; x.fillStyle = lin(x, px, 0, px + bw, 0, [[0, dark(c, 0.14)], [0.5, c], [1, dark(c, 0.1)]]); x.beginPath(); x.moveTo(px + bw * 0.3, f * 0.32); x.lineTo(px + bw * 0.7, f * 0.32); x.lineTo(px + bw, f * 0.4); x.lineTo(px + bw * 0.94, f * (0.72 + at(i, q + 2) * 0.12)); x.lineTo(px + bw * 0.06, f * (0.72 + at(i, q + 2) * 0.12)); x.lineTo(px, f * 0.4); x.fill(); } }
    planks(x, w, h, f, "#e6b98e");
    x.fillStyle = "#fff8ee"; x.beginPath(); x.ellipse(w / 2, f + (h - f) * 0.42, w * 0.3, (h - f) * 0.24, 0, 0, 7); x.fill();
    void u;
  },
  plain(x, w, h, f, u, a, b) {
    sky(x, w, h, light(a, 0.1), mix(a, b, 0.5), light(b, 0.05));
    puff(x, w / 2, h * 0.45, u * 0.5, u * 0.55, "#ffffff", 0.35);
    void f;
  },
  rooftop(x, w, h, f, u, a, b, n) {
    sky(x, w, f, "#14183f", "#3b2c6e", mix("#a8568e", a, 0.3));
    for (let i = 0; i < 60; i++) { x.fillStyle = alpha("#ffffff", 0.3 + at(i, 1) * 0.6); x.fillRect(at(i, 2) * w, at(i, 3) * f * 0.6, 1.6, 1.6); }
    x.fillStyle = "#fff4d2"; x.beginPath(); x.arc(w * 0.8, f * 0.2, u * 0.055, 0, 7); x.fill();
    town(x, w, f, u, "#3a2f6d", n + 4, 0.62, "#ffd98c");
    town(x, w, f, u, "#241d4d", n + 8, 0.34, "#ffb86b");
    planks(x, w, h, f, "#5b4870");
    x.strokeStyle = "#8b7bb0"; x.lineWidth = 4; x.beginPath(); x.moveTo(0, f - u * 0.1); x.lineTo(w, f - u * 0.1); x.stroke(); for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo((i * w) / 13, f - u * 0.1); x.lineTo((i * w) / 13, f); x.stroke(); }
    bulbs(x, w, h * 0.05, h * 0.05, u * 0.009, ["#ffd166", a, light(b, 0.3)]);
  },
};
