// A dotted map of the world, drawn from a few simple outlines.
import type { C2 } from "./kit.ts";

/** Longitude and latitude, round each piece of land. */
const LAND: number[][] = [
  [-168, 66, -156, 71, -125, 70, -95, 72, -82, 68, -94, 59, -82, 53, -78, 60, -64, 59, -55, 52, -66, 45, -76, 36, -81, 26, -84, 30, -97, 27, -97, 19, -88, 21, -83, 10, -78, 8, -92, 14, -106, 22, -114, 31, -124, 40, -124, 49, -135, 58, -152, 59, -165, 55],
  [-55, 60, -43, 60, -22, 70, -22, 76, -60, 76, -52, 68], [-78, 8, -72, 12, -60, 9, -50, 1, -35, -6, -39, -17, -48, -26, -58, -37, -65, -43, -68, -54, -74, -50, -71, -30, -71, -18, -81, -5],
  [-10, 36, -9, 44, -1, 46, -4, 49, 4, 52, 9, 54, 11, 58, 5, 59, 13, 68, 26, 71, 40, 67, 60, 69, 80, 73, 105, 77, 140, 73, 170, 70, 180, 67, 178, 63, 163, 60, 157, 52, 156, 60, 137, 54, 141, 48, 132, 43, 127, 38, 129, 35, 126, 34, 122, 40, 119, 38, 122, 31, 117, 23, 108, 21, 109, 12, 105, 9, 101, 13, 104, 1, 98, 9, 97, 17, 91, 22, 80, 15, 78, 8, 73, 18, 67, 25, 57, 26, 60, 22, 52, 16, 43, 13, 35, 28, 36, 36, 27, 37, 23, 37, 19, 42, 13, 45, 18, 40, 15, 38, 9, 44, 3, 43, -1, 37],
  [-6, 50, 1, 51, -2, 57, -6, 58], [-10, 52, -6, 52, -6, 55, -10, 54], [-23, 64, -14, 65, -22, 66], [-17, 15, -16, 24, -9, 32, 10, 37, 11, 33, 32, 31, 37, 21, 43, 11, 51, 12, 41, -2, 40, -15, 33, -26, 26, -34, 18, -34, 12, -17, 9, 1, 8, 5, -8, 5],
  [44, -16, 50, -16, 47, -25, 44, -24], [130, 32, 136, 34, 141, 36, 142, 44, 139, 40, 131, 35], [96, 5, 106, -6, 104, -6, 98, 1], [109, 1, 117, 7, 118, 0, 114, -4, 110, -3], [105, -6, 115, -8, 114, -9, 106, -8], [119, 0, 125, 1, 122, -5, 119, -5], [120, 18, 122, 18, 126, 7, 122, 8, 120, 14], [131, -1, 141, -3, 150, -10, 141, -9, 133, -4], [80, 10, 82, 7, 80, 6],
  [114, -22, 122, -18, 130, -12, 137, -12, 140, -17, 143, -11, 153, -26, 150, -37, 140, -38, 131, -31, 116, -35], [145, -41, 148, -41, 147, -44], [173, -35, 178, -38, 173, -42, 167, -46, 172, -41], [177, -16, 180, -16, 179, -19, 177, -19],
];
const inside = (x: number, y: number, p: number[]) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c; } return c; };
let dots: [number, number][] | undefined;
let kept: { key: string; c: HTMLCanvasElement } | undefined;
/** Drawn once for each size, because there are about two thousand dots. */
export function worldMap(x: C2, w: number, h: number, sea: string, land: string) {
  const key = `${Math.round(w)} ${Math.round(h)} ${sea}${land}`;
  if (kept?.key !== key) {
    const c = document.createElement("canvas");
    c.width = Math.round(w * 2); c.height = Math.round(h * 2);
    const y = c.getContext("2d")!;
    y.scale(2, 2);
    dotted(y, w, h, sea, land);
    kept = { key, c };
  }
  x.drawImage(kept.c, 0, 0, w, h);
}
function dotted(x: C2, w: number, h: number, sea: string, land: string) {
  dots ??= Array.from({ length: 44 }, (_, r) => Array.from({ length: 96 }, (_, c): [number, number] => [(c + (r % 2 ? 0.75 : 0.25)) / 96, (r + 0.5) / 44])).flat().filter(([u, v]) => LAND.some((p) => inside(u * 350 - 170, 77 - v * 134, p)));
  x.fillStyle = sea; x.fillRect(0, 0, w, h);
  x.fillStyle = land;
  const r = w / 96 / 2.1;
  for (const [u, v] of dots) { x.beginPath(); x.arc(u * w, v * h, r, 0, 7); x.fill(); }
}
/** Rays behind a crowd of singers: the front of the game, like a tour poster. */
export function poster(x: C2, w: number, h: number, t: number, cs: readonly string[]) {
  x.fillStyle = cs[0]!; x.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h * 0.62, Math.hypot(w, h)];
  x.fillStyle = cs[1]!;
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + t * 0.03; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a + 0.224) * r, cy + Math.sin(a + 0.224) * r); x.fill(); }
  x.fillStyle = cs[2]!; x.beginPath(); x.arc(cx, cy, Math.min(w * 0.47, h * 0.33), 0, 7); x.fill();
  x.fillStyle = cs[3]!; x.beginPath(); x.ellipse(cx, h * 1.02, w * 0.95, h * 0.2, 0, 0, 7); x.fill();
}
export const POSTER = ["#ffc53d", "#ffd15f", "#f2543d", "#1d2750"] as const;
export const SEA = ["#cdeee6", "#0f8f85"] as const;
/** The way from one stop to the next, and a little plane on the part they are flying now. */
export function route(x: C2, w: number, h: number, stops: [number, number][], at: number, t = 0) {
  const bend = ([ax, ay]: [number, number], [bx, by]: [number, number]): [number, number] => [((ax + bx) / 2) * w, ((ay + by) / 2 - 0.16) * h];
  x.save();
  x.lineCap = "round"; x.lineWidth = Math.max(2.5, w / 170);
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1]!, stops[i]!];
    x.strokeStyle = i < at ? "#1d2750" : "#f2543d";
    x.setLineDash(i < at ? [] : [x.lineWidth * 0.1, x.lineWidth * 2.2]);
    x.beginPath(); x.moveTo(a[0] * w, a[1] * h); x.quadraticCurveTo(...bend(a, b), b[0] * w, b[1] * h); x.stroke();
  }
  const [a, b] = [stops[at - 1], stops[at]];
  if (a && b) {
    const u = 0.18 + (((t * 0.16) % 1) * 0.64);
    const [cx, cy] = bend(a, b);
    const px = (1 - u) ** 2 * a[0] * w + 2 * u * (1 - u) * cx + u * u * b[0] * w;
    const py = (1 - u) ** 2 * a[1] * h + 2 * u * (1 - u) * cy + u * u * b[1] * h;
    const turn = Math.atan2((1 - u) * (cy - a[1] * h) + u * (b[1] * h - cy), (1 - u) * (cx - a[0] * w) + u * (b[0] * w - cx));
    const k = w / 24;
    x.translate(px, py); x.rotate(turn); x.scale(k, k);
    x.setLineDash([]); x.lineJoin = "round"; x.lineWidth = 0.16; x.strokeStyle = "#1d2750"; x.fillStyle = "#fffaf0";
    x.beginPath();
    for (const [i, [dx, dy]] of ([[0.8, 0], [0.5, 0.13], [0.15, 0.14], [-0.25, 0.66], [-0.45, 0.66], [-0.2, 0.13], [-0.6, 0.1], [-0.8, 0.34], [-0.92, 0.34], [-0.8, 0], [-0.92, -0.34], [-0.8, -0.34], [-0.6, -0.1], [-0.2, -0.13], [-0.45, -0.66], [-0.25, -0.66], [0.15, -0.14], [0.5, -0.13]] as const).entries()) if (i) x.lineTo(dx, dy); else x.moveTo(dx, dy);
    x.closePath(); x.stroke(); x.fill();
  }
  x.restore();
}
