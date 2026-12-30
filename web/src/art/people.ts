// Poses the skeleton and dresses each person from their look and outfit.
import type { Fit, Look, Mood, Pose } from "./look.ts";
import { noSkirt, SKINS, TURTLENECK } from "./look.ts";
import { paper } from "./paper.ts";
import { type Body, Stage3, tone, type V3 } from "./gl.ts";
import { dark, light, luma, mix } from "./kit.ts";

export type Person = { id: number; look: Look; fit: Fit };
/** Feet at x and y in picture points, s points to a metre. */
export type Figure = { d: Person; x: number; y: number; s: number; pose: Pose; mood: Mood; still?: boolean; /** The poses follow a smooth path of their own. */ sure?: boolean; /** What they play, held in front of them. */ prop?: "guitar" | "bass"; propC?: string };

// ---------- small maths ----------
type M3 = number[];
const mul = (a: M3, b: M3): M3 => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!; return o; };
const app = (m: M3, v: readonly number[]): V3 => [m[0]! * v[0]! + m[1]! * v[1]! + m[2]! * v[2]!, m[3]! * v[0]! + m[4]! * v[1]! + m[5]! * v[2]!, m[6]! * v[0]! + m[7]! * v[1]! + m[8]! * v[2]!];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => scale(a, 1 / (Math.hypot(...a) || 1));
function spin(axis: V3, a: number): M3 {
  const [x, y, z] = axis;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
const X = (a: number) => spin([1, 0, 0], a);
const Y = (a: number) => spin([0, 1, 0], a);
const Z = (a: number) => spin([0, 0, 1], a);
/** The shortest turn from one direction to another. */
function arc(a: V3, b: V3): M3 {
  const c = cross(a, b);
  const l = Math.hypot(...c);
  return l < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : spin(scale(c, 1 / l), Math.atan2(l, dot(a, b)));
}
/** Axes from a direction and a hint of which way is forward. */
function axes(d: V3, front: V3): M3 {
  const y = unit(d);
  const z = unit(sub(front, scale(y, dot(front, y))));
  const x = cross(y, z);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
const flip = (m: M3): M3 => [m[0]!, m[3]!, m[6]!, m[1]!, m[4]!, m[7]!, m[2]!, m[5]!, m[8]!];
const RAD = Math.PI / 180;

export type Skeleton = { m: Float32Array; head: M3; at: V3; chest: M3; chestAt: V3 };
/** Work out where every bone goes. Knees always point the way the feet do. */
export function solve(b: Body, p: Pose, lift = 0): Skeleton {
  const id = new Map(b.bones.map((n, i) => [n, i]));
  const J = (n: string) => b.joints[id.get(n)!]!;
  const R = new Map<string, M3>();
  const T = new Map<string, V3>();
  const put = (n: string, r: M3, t: V3) => { R.set(n, r); T.set(n, t); };
  const child = (n: string, of: string, turn?: M3) => put(n, turn ? mul(R.get(of)!, turn) : R.get(of)!, add(T.get(of)!, app(R.get(of)!, sub(J(n), J(of)))));
  const face = Y(p.turn + p.yaw * RAD);
  const leg = Math.abs(J("leftUpperLeg")[1] - J("leftFoot")[1]);
  const size = leg / 320;
  const hip = add(J("hips"), [p.x * size, lift - 0.006 - Math.max(-60, p.y) * size, 0]);
  const tilt = p.hip * RAD;
  put("hips", mul(mul(face, Z(tilt)), X(p.bow * RAD * 0.35)), app(face, hip));
  const lean = -p.lean * RAD - tilt;
  child("spine", "hips", mul(Z(lean * 0.4), X(p.bow * RAD * 0.25)));
  child("chest", "spine", mul(mul(Z(lean * 0.35), X(p.bow * RAD * 0.25)), Y(p.twist * RAD * 0.5)));
  child("upperChest", "chest", mul(mul(Z(lean * 0.25), X(p.bow * RAD * 0.15)), Y(p.twist * RAD * 0.5)));
  child("neck", "upperChest", mul(mul(X(p.tip * RAD * 0.4 - p.bow * RAD * 0.1), Y((p.look - p.twist) * RAD * 0.45)), Z(-p.nod * RAD * 0.4)));
  child("head", "neck", mul(mul(X(p.tip * RAD * 0.6), Y((p.look - p.twist) * RAD * 0.55)), Z(-p.nod * RAD * 0.6)));
  child("leftEye", "head");
  child("rightEye", "head");
  for (const side of ["left", "right"] as const) {
    const s = side === "left" ? 1 : -1;
    const [ux, uy, uz] = side === "left" ? [p.rx, p.ry, p.rz] : [p.lx, p.ly, p.lz];
    // Legs reach for where the foot should be
    const foot = J(`${side}Foot`);
    const up = Math.max(0, -uy) * size;
    const goal = app(face, [foot[0] + s * 0.012 + (ux - s * 24) * size, foot[1] + lift + up, foot[2] + uz * size]);
    const h = add(T.get("hips")!, app(R.get("hips")!, sub(J(`${side}UpperLeg`), J("hips"))));
    const [a, c] = [sub(J(`${side}LowerLeg`), J(`${side}UpperLeg`)), sub(foot, J(`${side}LowerLeg`))];
    const [la, lc] = [Math.hypot(...a), Math.hypot(...c)];
    let d = sub(goal, h);
    const far = Math.min(Math.hypot(...d), la + lc - 0.0006);
    d = unit(d);
    const ahead = app(face, unit([s * 0.03 + Math.max(0, Math.abs(ux) - 40) * s * 0.006, 0, 1]));
    const pole = unit(sub(ahead, scale(d, dot(ahead, d))));
    const cos = Math.max(-1, Math.min(1, (la * la + far * far - lc * lc) / (2 * la * far)));
    const knee = add(h, add(scale(d, la * cos), scale(pole, la * Math.sqrt(1 - cos * cos))));
    const end = add(h, scale(d, far));
    put(`${side}UpperLeg`, mul(axes(scale(sub(knee, h), -1), pole), flip(axes(scale(a, -1), [0, 0, 1]))), h);
    put(`${side}LowerLeg`, mul(axes(scale(sub(end, knee), -1), pole), flip(axes(scale(c, -1), [0, 0, 1]))), knee);
    put(`${side}Foot`, mul(mul(face, Y(s * 5 * RAD)), X(Math.min(0.75, up * 3 + Math.max(0, uz) * -0.004 + Math.max(0, -uz) * 0.011))), end);
    child(`${side}Toes`, `${side}Foot`, X(-Math.min(0.5, Math.max(0, -uz) * 0.009)));
    // Arms follow their angles; bent elbows come forward the way real ones do
    const [ua, fa] = side === "left" ? [p.ra, p.rf] : [p.la, p.lf];
    const bend = Math.min(180, Math.abs(fa - ua));
    const over = Math.max(0, ua - 80) / 70;
    const flat = (g: number, z: number): V3 => unit([Math.sin(g * RAD) * s * Math.sqrt(1 - z * z), -Math.cos(g * RAD) * Math.sqrt(1 - z * z), z]);
    // Hands on hips and crossed arms blend in and out, so an arm never snaps from one to the other
    const ramp = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
    const crossed = ramp((-57 - fa) / 14) * (1 - p.arms);
    const low = ramp(-fa / 18) * (1 - p.arms);
    const f = Math.max(0, Math.min(1, p.front));
    const mix = (v: number, w: number, k: number) => v + (w - v) * k;
    const open = 0.05 + Math.min(0.42, (bend / 180) * 0.45) * (1 - over * 0.6);
    const zu = mix(mix(mix(open, -0.22, low), open + 0.12, f), 0.3, crossed);
    const zf = mix(mix(mix(0.12 + Math.sin(Math.min(90, bend) * RAD) * 0.42 * (1 - over * 0.55), 0.3, low), 0.62 - over * 0.3, f), 0.78, crossed);
    child(`${side}Shoulder`, "upperChest", Z(s * mix(Math.min(0.42, Math.max(0, ua - 70) * 0.0055), Math.max(0, (side === "left" ? p.ru : p.lu) + 0.1) * 0.34, p.arms)));
    const torso = R.get("upperChest")!;
    child(`${side}UpperArm`, `${side}Shoulder`);
    let upper = app(torso, flat(ua, zu));
    let fore = app(torso, flat(fa, zf));
    if (p.arms > 0.001) {
      // Dancing: the hand reaches for a place and the elbow follows
      const [ho, hu, ht, he] = side === "left" ? [p.ro, p.ru, p.rt, p.re] : [p.lo, p.lu, p.lt, p.le];
      const [l1, l2] = [Math.hypot(...sub(J(`${side}LowerArm`), J(`${side}UpperArm`))), Math.hypot(...sub(J(`${side}Hand`), J(`${side}LowerArm`)))];
      const g = scale([ho * s, hu, ht], l1 + l2);
      const len = Math.max(Math.abs(l1 - l2) + 0.02, Math.min((l1 + l2) * 0.985, Math.hypot(...g)));
      const dir = unit(g);
      const lift = he * Math.PI * 0.5;
      const want: V3 = [s * (Math.sin(lift) + 0.22), -Math.cos(lift), -0.3];
      const pole = unit(sub(want, scale(dir, dot(want, dir))));
      const c = Math.max(-1, Math.min(1, (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len)));
      const elbow = add(scale(dir, l1 * c), scale(pole, l1 * Math.sqrt(1 - c * c)));
      const k = p.arms;
      upper = unit(add(scale(upper, 1 - k), scale(app(torso, unit(elbow)), k)));
      fore = unit(add(scale(fore, 1 - k), scale(app(torso, unit(sub(scale(dir, len), elbow))), k)));
    }
    const r0 = mul(arc(app(torso, [s, 0, 0]), upper), torso);
    put(`${side}UpperArm`, r0, T.get(`${side}UpperArm`)!);
    child(`${side}LowerArm`, `${side}UpperArm`);
    const r1 = mul(arc(app(r0, [s, 0, 0]), fore), r0);
    put(`${side}LowerArm`, r1, T.get(`${side}LowerArm`)!);
    const [v, q] = side === "left" ? [p.rv, p.rq] : [p.lv, p.lq];
    child(`${side}Hand`, `${side}LowerArm`, mul(X(v * 0.3 - q * 1.08), Z(-s * mix(0.1, -0.5, low * (1 - crossed)) * (1 - v) * (1 - q))));
    // Fingers rest in a loose curl that deepens towards the little one, and the thumb lies along the hand.
    // For a peace sign two fingers stand apart, and for half a heart they stay together and round over.
    FINGERS.forEach((f, n) => {
      const g = mix(mix(0.16 + n * 0.075 + p.grip * 1.05, n < 2 ? 0.05 : 1.5, v), 0.5, q);
      child(`${side}${f}Proximal`, `${side}Hand`, mul(Y(s * mix(mix((n - 1.2) * 0.02 * (1 - p.grip), n ? 0.13 : -0.15, n < 2 ? v : 0), 0, q)), Z(-s * mix(g * 0.8, 0.75, q))));
      child(`${side}${f}Intermediate`, `${side}${f}Proximal`, Z(-s * mix(g * 1.25, 0.62, q)));
      child(`${side}${f}Distal`, `${side}${f}Intermediate`, Z(-s * mix(g * 0.7, 0.42, q)));
    });
    child(`${side}ThumbProximal`, `${side}Hand`, mul(Y(s * mix(0.42, 0.62, v)), Z(-s * mix(0.38, 0.9, v))));
    child(`${side}ThumbIntermediate`, `${side}ThumbProximal`, Y(s * mix(0.14, 0.75, v)));
    child(`${side}ThumbDistal`, `${side}ThumbIntermediate`, Y(s * mix(0.14 + p.grip * 0.4, 0.6, v)));
  }
  const m = new Float32Array(b.bones.length * 12);
  b.bones.forEach((n, i) => {
    const [r, t] = [R.get(n)!, T.get(n)!];
    const o = sub(t, app(r, b.joints[i]!));
    for (let k = 0; k < 3; k++) m.set([r[k * 3]!, r[k * 3 + 1]!, r[k * 3 + 2]!, o[k]!], i * 12 + k * 4);
  });
  return { m, head: R.get("head")!, at: T.get("head")!, chest: R.get("upperChest")!, chestAt: add(T.get("upperChest")!, app(R.get("upperChest")!, sub(J("head"), J("upperChest")))) };
}

/** Where a hand is in the picture, to put something in it. */
export function grasp(s: Stage3, f: Figure, side: "l" | "r"): [number, number] {
  const b = s.body.get(f.d.look.man ? "boy" : "girl");
  if (!b) return [f.x, f.y];
  const n = b.bones.indexOf(side === "l" ? "rightMiddleProximal" : "leftMiddleProximal");
  const m = solve(b, f.pose).m;
  const j = b.joints[n]!;
  const at = (k: number) => m[n * 12 + k * 4]! * j[0] + m[n * 12 + k * 4 + 1]! * j[1] + m[n * 12 + k * 4 + 2]! * j[2] + m[n * 12 + k * 4 + 3]!;
  const px = f.s * f.d.look.tall * (f.d.look.man ? 0.985 : 1);
  return [f.x + at(0) * px, f.y - at(1) * px];
}

const FINGERS = ["Index", "Middle", "Ring", "Little"];

// ---------- hair ----------
type Lock = [source: string, runs: string[], wave?: [size: number, tight: number], from?: number, stretch?: number];
const ALL = ["fringe", "side", "cap", "long"];
const TIED = [...ALL, "tails"];
/** Each style puts a fringe, sides and back together, some with tails, braids or waves. */
const STYLES: Record<number, { scalp?: boolean; locks: Lock[]; tip: number }> = {
  0: { locks: [["shino", ALL]], tip: -0.3 },
  1: { locks: [["vic", ["fringe"]], ["shino", ["side", "cap", "long"]]], tip: -0.3 },
  2: { locks: [["shino", ALL, [0.012, 34], 0.02]], tip: -0.28 },
  3: { scalp: true, locks: [["twin", ALL], ["shino", ["long"]], ["tail", ["all"]]], tip: -0.3 },
  4: { scalp: true, locks: [["twin", TIED]], tip: -0.2 },
  5: { locks: [["twin", ["fringe"]], ["shino", ["side", "cap", "long"], [0.006, 24], -0.03]], tip: -0.3 },
  6: { locks: [["vic", ALL], ["shino", ["long"]]], tip: -0.3 },
  7: { scalp: true, locks: [["vivi", ALL], ["shino", ["long"]]], tip: -0.3 },
  15: { scalp: true, locks: [["twin", ALL], ["braid", ["all"]]], tip: -0.25 },
  16: { locks: [["vic", ["fringe"]], ["shino", ["side", "cap", "long"], [0.013, 30], 0.02]], tip: -0.28 },
  17: { locks: [["twin", ["fringe"]], ["shino", ["side", "cap", "long"], [0.014, 40], -0.02]], tip: -0.28 },
  18: { locks: [["shino", ["fringe", "side", "cap"]], ["shino", ["long"], undefined, 0.02, 0.62]], tip: -0.16 },
  19: { scalp: true, locks: [["twin", ALL], ["tail", ["all"]]], tip: -0.2 },
  20: { scalp: true, locks: [["vic", ["fringe", "side", "cap"]], ["tail", ["all"]]], tip: -0.2 },
  21: { scalp: true, locks: [["vic", ["fringe", "side", "cap"]], ["braid", ["all"]]], tip: -0.25 },
  22: { locks: [["vic", ["fringe"]], ["shino", ["side", "cap"]], ["shino", ["long"], [0.011, 44], 0.02, 0.62]], tip: -0.16 },
  8: { scalp: true, locks: [["fumi", ALL]], tip: 0.02 },
  9: { scalp: true, locks: [["hm", ALL]], tip: 0.02 },
  10: { scalp: true, locks: [["vita", ["fringe"], undefined, 0.07, 0.8], ["hm", ["side", "cap", "long"]]], tip: 0.02 },
  11: { scalp: true, locks: [["fumi", ALL, undefined, 0.05, 1.2]], tip: 0 },
  12: { scalp: true, locks: [["hm", ["side", "cap", "long"]], ["fumi", ["cap"]]], tip: 0.02 },
  13: { scalp: true, locks: [["fumi", ALL, [0.006, 80], 0.17]], tip: 0.02 },
  14: { scalp: true, locks: [["hm", ALL, undefined, 0.07, 0.62]], tip: 0.03 },
  // Afro, short curls, ringlets, locs, two puffs, a bun, a close crop, a headscarf and long braids
  23: { scalp: true, locks: [["afro", ["all"]]], tip: 0 },
  24: { scalp: true, locks: [["curls", ["all"]]], tip: 0.02 },
  25: { scalp: true, locks: [["curls", ["all"]], ["ringlets", ["all"]]], tip: -0.16 },
  26: { scalp: true, locks: [["locs", ["all"]]], tip: -0.14 },
  27: { scalp: true, locks: [["puffs", ["all"]]], tip: 0.02 },
  28: { scalp: true, locks: [["bun", ["all"]]], tip: 0.02 },
  29: { scalp: true, locks: [], tip: 0.02 },
  30: { locks: [["scarf", ["all"]]], tip: 0 },
  31: { scalp: true, locks: [["plaits", ["all"]]], tip: -0.26 },
};
/** Hair that is made in code, and has no runs to pick from. */
const MADE = new Set(["tail", "braid", "afro", "curls", "ringlets", "locs", "puffs", "bun", "scarf", "plaits"]);
/** Styles where the scalp shows as hair, so it sits a little proud of the skin. */
const CLOSE = new Set([24, 25, 26, 27, 28, 29, 31]);

// ---------- pieces made in code ----------
type Raw = { pos: number[]; nor: number[]; idx: number[] };
const raw = (): Raw => ({ pos: [], nor: [], idx: [] });
/** A tube along a path. `r` gives its width and depth on the way. */
function tube(o: Raw, path: (u: number) => V3, r: (u: number) => [number, number], n = 24, k = 8, side: V3 = [1, 0, 0]) {
  const start = o.pos.length / 3;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const c = path(u);
    const d = unit(sub(path(Math.min(1, u + 0.01)), path(Math.max(0, u - 0.01))));
    const a = unit(sub(side, scale(d, dot(side, d))));
    const b = cross(d, a);
    const [w, h] = r(u);
    for (let j = 0; j < k; j++) {
      const g = (j / k) * Math.PI * 2;
      const [x, y] = [Math.cos(g), Math.sin(g)];
      o.pos.push(...add(c, add(scale(a, x * w), scale(b, y * h))));
      o.nor.push(...unit(add(scale(a, x / (w + 1e-4)), scale(b, y / (h + 1e-4)))));
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const [a, b, c, d] = [start + i * k + j, start + i * k + ((j + 1) % k), start + (i + 1) * k + j, start + (i + 1) * k + ((j + 1) % k)];
    o.idx.push(a, b, c, b, d, c);
  }
}
/** Spin a profile of [radius, height] round an upright axis, squashed front to back. */
function lathe(o: Raw, prof: [number, number][], at: V3, depth = 1, k = 32, turn?: M3) {
  const start = o.pos.length / 3;
  prof.forEach(([r, y], i) => {
    const [a, b] = [prof[Math.max(0, i - 1)]!, prof[Math.min(prof.length - 1, i + 1)]!];
    const [nr, ny] = [b[1] - a[1], -(b[0] - a[0])];
    for (let j = 0; j < k; j++) {
      const g = (j / k) * Math.PI * 2;
      const p: V3 = [Math.cos(g) * r, y, Math.sin(g) * r * depth];
      const n = unit([Math.cos(g) * -nr, -ny, Math.sin(g) * -nr]);
      o.pos.push(...add(at, turn ? app(turn, p) : p));
      o.nor.push(...(turn ? app(turn, n) : n));
    }
  });
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < k; j++) {
    const [a, b, c, d] = [start + i * k + j, start + i * k + ((j + 1) % k), start + (i + 1) * k + j, start + (i + 1) * k + ((j + 1) % k)];
    o.idx.push(a, b, c, b, d, c);
  }
}
/** The round of the head, and a point on it: `g` runs round from the front, `v` from the crown (0) down. */
const SKULL = { at: [0, 0.088, -0.012] as V3, r: [0.104, 0.112, 0.115] as V3 };
const onHead = (g: number, v: number, out = 0): V3 => [SKULL.at[0] + Math.sin(g) * Math.sin(v) * (SKULL.r[0] + out), SKULL.at[1] + Math.cos(v) * (SKULL.r[1] + out), SKULL.at[2] + Math.cos(g) * Math.sin(v) * (SKULL.r[2] + out)];
/** Evenly spread places on the head where hair grows: high above the face, lower at the sides and back. */
function roots(n: number, low = 0): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const v = Math.acos(1 - (i + 0.5) / n * 1.55);
    const g = ((i * 2.39996 + Math.PI) % (Math.PI * 2)) - Math.PI;
    const face = Math.cos(g);
    if (v < (face > 0.62 ? 0.98 : face > 0.1 ? 1.2 + (0.62 - face) * 0.6 : 1.95 + low)) out.push([g, v]);
  }
  return out;
}
/** A lumpy ball, like a clump of curls. */
function clump(o: Raw, at: V3, r: number, i: number) {
  const prof: [number, number][] = [];
  for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI; prof.push([Math.max(0.0004, Math.sin(a) * r), -Math.cos(a) * r]); }
  lathe(o, prof, at, 1, 9, mul(X(i * 1.3), Z(i * 2.1)));
}
function pieces(s: Stage3, sex: string) {
  const make = (name: string, fn: (o: Raw) => void) => { const o = raw(); fn(o); s.make(sex, name, o.pos, o.nor, o.idx); };
  const wide = sex === "boy" ? 1.04 : 1;
  make("tail", (o) => {
    for (let i = 0; i < 26; i++) {
      const [a, q] = [(i * 2.399) % 6.283, Math.sqrt((i + 0.5) / 26)];
      const [sx, sz] = [Math.cos(a) * q, Math.sin(a) * q];
      const long = 0.4 + ((i * 37) % 11) * 0.006;
      tube(o, (u) => [0.15 * Math.sin(Math.min(1, u * 2.3) * 1.57) ** 2 + sx * (0.014 + 0.034 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.8)) + Math.sin(u * 5 + i) * 0.004, 0.165 + Math.sin(Math.min(1, u * 3.2) * Math.PI) * 0.035 - Math.max(0, u - 0.12) * long, -0.105 - Math.min(1, u * 4) * 0.05 + sz * (0.012 + 0.026 * Math.min(1, u * 2)) + u * u * 0.05], (u) => { const w = 0.0125 * Math.min(1, u * 6 + 0.35) * (1 - Math.max(0, u - 0.55) / 0.45) + 0.0006; return [w, w * 0.62]; }, 18, 6);
    }
  });
  make("tie", (o) => tube(o, (u) => [Math.cos(u * 6.283) * 0.019, 0.172 + Math.sin(u * 6.283) * 0.017, -0.118 + Math.sin(u * 6.283) * 0.012], () => [0.0065, 0.0065], 20, 8, [0, 0, 1]));
  make("braid", (o) => {
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const ph = (i / 3) * Math.PI * 2;
      tube(o, (u) => { const g = u * 30 + ph; const w = 0.011 * (1 - u * 0.35); return [side * (0.078 + Math.min(1, u * 3) * 0.018 - u * 0.012) + Math.sin(g) * w, 0.01 - u * 0.33, -0.045 + Math.min(1, u * 2.4) * 0.115 + Math.sin(g * 2) * 0.006]; }, (u) => { const w = 0.0135 * (1 - u * 0.4); return u > 0.93 ? [w * 0.6, w * 0.5] : [w, w * 0.85]; }, 90, 7);
      for (let k = 0; k < 3; k++) tube(o, (u) => [side * (0.0845 + Math.sin(k * 2 + i) * 0.006 * u), -0.32 - u * 0.05, 0.07 + Math.cos(k * 2 + i) * 0.006 * u], (u) => [0.006 * (1 - u) + 0.0004, 0.005 * (1 - u) + 0.0004], 6, 5);
    }
  });
  make("afro", (o) => {
    roots(230, 0.16).forEach(([g, v], i) => clump(o, onHead(g, v, 0.026 + (Math.cos(g) < 0.5 ? 0.012 : 0)), 0.031 + ((i * 7) % 5) * 0.0012, i));
    lathe(o, [[0.0005, 0.135], [0.06, 0.118], [0.1, 0.078], [0.121, 0.03], [0.122, -0.01], [0.1, -0.05], [0.05, -0.08]], [0, 0.092, -0.03], 0.93, 24);
  });
  make("curls", (o) => roots(190).forEach(([g, v], i) => { if (v < 1.28) clump(o, onHead(g, v, 0.01), 0.0185 + ((i * 7) % 5) * 0.001, i); }));
  make("ringlets", (o) => {
    for (let i = 0; i < 46; i++) {
      const g = 0.95 + (i / 45) * (Math.PI * 2 - 1.9);
      const layer = i % 3;
      const [x, y, z] = onHead(g, 1.05 + layer * 0.24, 0.008);
      const long = 0.2 + layer * 0.03 + ((i * 5) % 7) * 0.006;
      const back = Math.max(0, -Math.cos(g));
      tube(o, (u) => { const h = u * 34 + i; const w = 0.0085 * Math.min(1, u * 5); const spread = 1 + Math.sin(Math.min(1, u * 1.6) * 1.57) * 0.2; return [x * spread + Math.cos(h) * w, y - u * long, z * (1 + back * 0.12) + Math.sin(h) * w + (z < 0 ? -0.01 : 0.004)]; }, (u) => { const w = 0.0105 * (1 - u * 0.35) * (u > 0.94 ? 0.4 : 1); return [w, w]; }, 48, 6);
    }
  });
  const strands = (o: Raw, n: number, long: number, w: number, ends: boolean) => {
    for (let i = 0; i < n; i++) {
      const layer = i % 4;
      const g = 0.8 + (i / (n - 1)) * (Math.PI * 2 - 1.6);
      const v = 0.3 + layer * 0.28;
      const len = long + ((i * 5) % 7) * 0.006 - layer * 0.012;
      const down = 1.62;
      // Over the head first, then straight down from its widest part
      tube(o, (u) => {
        const k = Math.min(1, u / 0.36);
        const p = onHead(g, v + (down - v) * k, 0.009 + (3 - layer) * 0.0035);
        const fall = Math.max(0, u - 0.36) / 0.64;
        return [p[0] * (1 + fall * 0.05) + Math.sin(fall * 5 + i) * 0.003, p[1] - fall * len, p[2] - (p[2] < 0 ? fall * 0.012 : 0)];
      }, (u) => { const s = w * (1 + 0.1 * Math.sin(u * 60 + i)) * (u > 0.97 ? 0.55 : 1); return [s, s]; }, 30, 6);
      if (ends && i % 3 === 0) { const p = onHead(g, down, 0.012); clump(o, [p[0] * 1.05, p[1] - len, p[2] - (p[2] < 0 ? 0.012 : 0)], w * 1.5, i); }
    }
  };
  make("locs", (o) => strands(o, 72, 0.19, 0.0085, false));
  make("plaits", (o) => strands(o, 92, 0.33, 0.0068, true));
  make("puffs", (o) => {
    for (const k of [-1, 1]) for (let i = 0; i < 46; i++) {
      const v = Math.acos(1 - ((i + 0.5) / 46) * 2);
      const g = i * 2.4;
      clump(o, [k * 0.098 + Math.sin(g) * Math.sin(v) * 0.042, 0.185 + Math.cos(v) * 0.042, -0.03 + Math.cos(g) * Math.sin(v) * 0.042], 0.019, i);
    }
  });
  make("bun", (o) => {
    lathe(o, [[0.0005, -0.042], [0.024, -0.036], [0.04, -0.018], [0.045, 0.002], [0.04, 0.021], [0.024, 0.035], [0.0005, 0.04]], [0, 0.222, -0.05], 1, 20);
    for (let i = 0; i < 7; i++) tube(o, (u) => { const g = (u - 0.5) * 2.9; const a = (i / 7) * Math.PI * 2 + g * 0.6; const r = Math.cos(g * 0.95) * 0.045; return [Math.cos(a) * r, 0.222 + Math.sin(g * 0.95) * 0.041, -0.05 + Math.sin(a) * r]; }, () => [0.009, 0.006], 16, 6, [0, 1, 0]);
  });
  make("scarf", (o) => {
    // A shell round the head, open for the face, then folds that wrap the neck and lie on the chest
    const start = o.pos.length / 3;
    const [cols, rows] = [44, 26];
    for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
      const g = (i / cols) * Math.PI * 2;
      const u = j / rows;
      const v = u * 1.95;
      const [sg, cg] = [Math.sin(g), Math.cos(g)];
      const fold = Math.sin(g * 6 + v * 5) * 0.0018 * Math.min(1, u * 2);
      let p = onHead(g, Math.min(v, 1.95), 0.015 + fold + (cg < 0 ? 0.005 : cg * 0.012));
      if (v > 1.45) { const k = (v - 1.45) / 0.5; p = [sg * (0.112 - k * 0.018 + fold), 0.075 - k * 0.12, -0.012 + cg * (0.115 - k * 0.012 + fold)]; }
      // Pull the front edge back to frame the face
      if (cg > 0) { const w = Math.max(0, cg) ** 3; const inFace = p[1] < 0.135 && p[1] > -0.05; if (inFace) { const edge = 0.86; const h = Math.atan2(sg, cg); if (Math.abs(h) < edge) { const s = Math.sign(h || 1) * edge; p = [Math.sin(s) * 0.114, p[1], -0.012 + Math.cos(s) * 0.128 - w * 0.0]; } } }
      o.pos.push(...p);
      o.nor.push(...unit([sg, Math.max(0, 1 - u * 1.6), cg]));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const [a, b, c, d] = [start + j * cols + i, start + j * cols + ((i + 1) % cols), start + (j + 1) * cols + i, start + (j + 1) * cols + ((i + 1) % cols)];
      const y = (o.pos[a * 3 + 1]! + o.pos[d * 3 + 1]!) / 2;
      const mid = (o.pos[a * 3]! + o.pos[b * 3]!) / 2;
      const z = (o.pos[a * 3 + 2]! + o.pos[b * 3 + 2]!) / 2;
      if (z > 0.03 && y < 0.128 && y > -0.052 && Math.abs(mid) < 0.0865) continue;
      o.idx.push(a, c, b, b, c, d);
    }
    for (let i = 0; i < 4; i++) tube(o, (u) => { const g = u * 6.283; return [Math.sin(g) * (0.082 + i * 0.012), -0.048 - i * 0.017 + Math.cos(g + i * 0.9) * 0.008 - Math.max(0, Math.cos(g)) * 0.012 * i, -0.01 + Math.cos(g) * (0.085 + i * 0.012)]; }, () => [0.017, 0.012], 40, 8, [0, 1, 0]);
  });
  make("beret", (o) => lathe(o, [[0.1, 0.0], [0.108, 0.012], [0.128, 0.026], [0.132, 0.042], [0.112, 0.062], [0.07, 0.074], [0.02, 0.077], [0.006, 0.078], [0.005, 0.092], [0.0005, 0.093]], [0.012 * wide, 0.148, -0.006], 1, 36, mul(Z(-0.24), X(-0.2))));
  make("bucket", (o) => lathe(o, [[0.176, -0.052], [0.172, -0.054], [0.121, 0.0], [0.119, 0.01], [0.11, 0.072], [0.1, 0.08], [0.02, 0.084], [0.0005, 0.084]], [0, 0.142, -0.004], 1.02, 40, X(-0.1)));
  make("cap", (o) => {
    lathe(o, [[0.121, 0.0], [0.121, 0.022], [0.112, 0.056], [0.088, 0.082], [0.05, 0.096], [0.008, 0.1], [0.007, 0.105], [0.0005, 0.106]], [0, 0.128, -0.004], 1.03, 40, X(-0.08));
    const start = o.pos.length / 3;
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 6; j++) for (const up of [0, 1]) {
      const g = -0.95 + (i / 16) * 1.9;
      const out = 0.119 + (j / 6) * 0.074 * Math.cos(g) ** 0.6;
      o.pos.push(Math.sin(g) * out * 0.98, 0.143 + up * 0.003 - (j / 6) * 0.016 - Math.sin(g) ** 2 * 0.024 * (j / 6 + 0.25), Math.cos(g) * out * 1.02);
      o.nor.push(0, up ? 1 : -1, 0.2);
    }
    for (let i = 0; i < 16; i++) for (let j = 0; j < 6; j++) for (const up of [0, 1]) {
      const a = start + (i * 7 + j) * 2 + up;
      const [b, c, d] = [a + 2, a + 14, a + 16];
      o.idx.push(...(up ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
    }
  });
  make("phones", (o) => {
    tube(o, (u) => { const c = Math.cos(u * Math.PI); return [Math.sign(c) * Math.abs(c) ** 0.7 * 0.126 * wide, 0.075 + Math.sin(u * Math.PI) ** 0.7 * (sex === "boy" ? 0.168 : 0.158), -0.012]; }, () => [0.011, 0.006], 30, 8, [0, 0, 1]);
    for (const k of [-1, 1]) lathe(o, [[0.0005, 0.026], [0.03, 0.024], [0.037, 0.014], [0.036, 0.0], [0.026, -0.006], [0.0005, -0.006]], [k * 0.112 * wide, 0.058, -0.008], 1.12, 24, Z(-k * Math.PI / 2));
  });
  make("glasses", (o) => {
    for (const k of [-1, 1]) {
      tube(o, (u) => { const g = u * 6.283; return [k * 0.0395 + Math.cos(g) * 0.0285, 0.057 + Math.sin(g) * 0.0245, 0.107 - (0.0395 + k * Math.cos(g) * 0.0285) ** 2 * 5.2]; }, () => [0.0014, 0.0014], 30, 6, [0, 0, 1]);
      tube(o, (u) => [k * (0.066 + u * 0.04), 0.062 - u * 0.004, 0.084 - u * 0.09], () => [0.0014, 0.0018], 8, 6, [0, 1, 0]);
    }
    tube(o, (u) => [-0.011 + u * 0.022, 0.06 + Math.sin(u * Math.PI) * 0.003, 0.1066], () => [0.0014, 0.0014], 6, 6, [0, 1, 0]);
  });
  make("ribbon", (o) => {
    for (const k of [-1, 1]) {
      lathe(o, [[0.0005, 0.0], [0.012, 0.012], [0.025, 0.04], [0.027, 0.055], [0.02, 0.064], [0.0005, 0.066]], [0.0, 0.176, -0.098], 0.42, 18, mul(X(-0.35), Z(-k * 1.25)));
      tube(o, (u) => [k * (0.006 + u * 0.026), 0.172 - u * 0.085, -0.112 - Math.sin(u * 2) * 0.022], (u) => [0.004 + u * 0.011, 0.0016], 10, 6);
    }
    lathe(o, [[0.0005, -0.011], [0.01, -0.008], [0.012, 0], [0.01, 0.008], [0.0005, 0.011]], [0, 0.176, -0.1], 0.9, 14);
  });
  make("mic", (o) => {
    tube(o, (u) => [0.104 * wide - Math.sin(u * 1.57) * 0.064, 0.045 - u * 0.05, 0.02 + Math.sin(u * 1.57) * 0.087], () => [0.0021, 0.0021], 16, 6, [0, 1, 0]);
    lathe(o, [[0.0005, -0.0095], [0.0078, -0.006], [0.009, 0], [0.0078, 0.006], [0.0005, 0.0095]], [0.038 * wide, -0.007, 0.109], 1, 12);
    lathe(o, [[0.0005, -0.004], [0.012, -0.003], [0.012, 0.003], [0.0005, 0.004]], [0.108 * wide, 0.05, 0.006], 1, 12, Z(-Math.PI / 2));
  });
  make("drops", (o) => { for (const k of [-1, 1]) lathe(o, [[0.0005, -0.021], [0.0055, -0.016], [0.0062, -0.011], [0.003, -0.004], [0.0012, 0.002], [0.0005, 0.004]], [k * 0.108 * wide, 0.018, 0.0], 1, 12); });
  make("tiara", (o) => {
    tube(o, (u) => { const g = -1.25 + u * 2.5; return [Math.sin(g) * 0.112, 0.168 - Math.abs(Math.sin(g)) * 0.03, Math.cos(g) * 0.098 - 0.01]; }, () => [0.0026, 0.0026], 30, 6, [0, 1, 0]);
    for (let i = -3; i <= 3; i++) { const g = i * 0.24; const h = 0.034 - Math.abs(i) * 0.0066; lathe(o, [[0.0055, 0], [0.004, h * 0.5], [0.006, h * 0.72], [0.0045, h * 0.9], [0.0005, h]], [Math.sin(g) * 0.112, 0.168 - Math.abs(Math.sin(g)) * 0.03, Math.cos(g) * 0.098 - 0.01], 1, 8); }
  });
  // A guitar, held across the body. `u` runs along the neck, `v` across it
  const GA = 0.34;
  const at = (u: number, v: number, z: number): V3 => [-0.055 + Math.cos(GA) * u - Math.sin(GA) * v, -0.43 + Math.sin(GA) * u + Math.cos(GA) * v, z];
  const slab = (o: Raw, line: [number, number, number][], z0: number, z1: number) => {
    // `line` holds places along the neck with how far the edge is above and below
    for (const [z, n] of [[z1, 1], [z0, -1]] as const) {
      const st = o.pos.length / 3;
      for (const [u, a, b] of line) for (const v of [a, -b]) { o.pos.push(...at(u, v, z)); o.nor.push(0, 0, n); }
      for (let i = 0; i < line.length - 1; i++) { const q = st + i * 2; o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    for (const k of [1, 2] as const) {
      const st = o.pos.length / 3;
      const sg = k === 1 ? 1 : -1;
      line.forEach((p, i) => {
        const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
        const [du, dv] = [b[0] - a[0], sg * (b[k] - a[k])];
        const n = unit([-dv * sg, du * sg, 0]);
        const w: V3 = [Math.cos(GA) * n[0] - Math.sin(GA) * n[1], Math.sin(GA) * n[0] + Math.cos(GA) * n[1], 0];
        for (const z of [z0, z1]) { o.pos.push(...at(p[0], sg * p[k], z)); o.nor.push(...w); }
      });
      for (let i = 0; i < line.length - 1; i++) { const q = st + i * 2; o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  };
  const soft = (keys: [number, number, number][], n = 40): [number, number, number][] => Array.from({ length: n + 1 }, (_, i) => {
    const u = (i / n) * (keys.length - 1);
    const j = Math.min(keys.length - 2, Math.floor(u));
    const f = u - j;
    const P = (q: number) => keys[Math.max(0, Math.min(keys.length - 1, q))]!;
    return [0, 1, 2].map((c) => { const [a, b, d, e] = [P(j - 1)[c]!, P(j)[c]!, P(j + 1)[c]!, P(j + 2)[c]!]; return Math.max(c ? 0 : -9, 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f)); }) as [number, number, number];
  });
  const GZ = sex === "boy" ? 0.135 : 0.118;
  make("guitar", (o) => slab(o, soft([[-0.215, 0, 0], [-0.21, 0.075, 0.075], [-0.165, 0.142, 0.142], [-0.095, 0.158, 0.158], [-0.03, 0.122, 0.122], [0.03, 0.1, 0.1], [0.095, 0.114, 0.114], [0.145, 0.094, 0.094], [0.17, 0.045, 0.045], [0.172, 0, 0]]), GZ, GZ + 0.062));
  make("guitarTop", (o) => { slab(o, soft([[-0.2, 0, 0], [-0.196, 0.066, 0.066], [-0.155, 0.13, 0.13], [-0.095, 0.146, 0.146], [-0.03, 0.111, 0.111], [0.03, 0.09, 0.09], [0.095, 0.103, 0.103], [0.14, 0.084, 0.084], [0.158, 0.038, 0.038], [0.16, 0, 0]]), GZ + 0.06, GZ + 0.0632); });
  make("guitarNeck", (o) => {
    slab(o, [[0.1, 0.021, 0.021], [0.46, 0.017, 0.017]], GZ + 0.05, GZ + 0.071);
    slab(o, [[0.46, 0.017, 0.017], [0.475, 0.027, 0.027], [0.565, 0.031, 0.031], [0.58, 0.012, 0.012]], GZ + 0.046, GZ + 0.064);
    slab(o, [[-0.125, 0.045, 0.045], [-0.108, 0.045, 0.045]], GZ + 0.06, GZ + 0.069);
    slab(o, soft([[0.012, 0, 0], [0.018, 0.026, 0.026], [0.05, 0.04, 0.04], [0.082, 0.026, 0.026], [0.088, 0, 0]], 20), GZ + 0.06, GZ + 0.0645);
  });
  make("bass", (o) => slab(o, soft([[-0.19, 0, 0], [-0.18, 0.09, 0.075], [-0.11, 0.132, 0.12], [-0.03, 0.098, 0.088], [0.04, 0.09, 0.094], [0.12, 0.105, 0.09], [0.19, 0.09, 0.03], [0.225, 0.062, 0.018], [0.228, 0.03, 0]]), GZ + 0.012, GZ + 0.05));
  make("bassNeck", (o) => {
    slab(o, [[0.12, 0.022, 0.022], [0.56, 0.016, 0.016]], GZ + 0.04, GZ + 0.06);
    slab(o, [[0.56, 0.016, 0.016], [0.58, 0.03, 0.024], [0.68, 0.034, 0.016], [0.69, 0.01, 0.01]], GZ + 0.036, GZ + 0.054);
    for (const u of [-0.12, -0.02, 0.05]) slab(o, [[u, 0.036, 0.036], [u + 0.022, 0.036, 0.036]], GZ + 0.048, GZ + 0.057);
  });
  make("strap", (o) => tube(o, (u) => { const q = Math.sin(u * Math.PI * 0.5); return [0.115 + (1 - u) * 0.02 - u * 0.02, -0.3 + u * 0.245, GZ + 0.03 - q * q * (sex === "boy" ? 0.1 : 0.085)]; }, () => [0.017, 0.004], 14, 8, [1, 0, 0]));
}

// ---------- dressing and drawing ----------
const none = 9;
const sways = new Map<number, { x: number; t: number; v: number; s: number }>();
const hash = (n: number, k: number) => ((Math.imul(n * 7919 + k * 104729 + 13, 2654435761) >>> 8) % 1000) / 1000;
export function ready(s: Stage3, sex: string) { pieces(s, sex); }

/** Draw people into the current picture, which is w by h points. Later ones stand in front. */
export function draw(s: Stage3, w: number, h: number, list: Figure[], t: number) {
  const { gl } = s;
  const ink = list.length < 8;
  list.forEach((f, i) => one(s, w, h, f, t, 0.7 - (i / Math.max(1, list.length)) * 1.5, 0.6 / Math.max(1, list.length), ink));
  gl.disable(gl.BLEND);
}
/** Boys stand square on both feet with their arms down, instead of tipping a hip or folding their hands. */
function plain(q: Pose): Pose {
  if (q.arms > 0.5) return q;
  const w = 1 - q.arms * 2;
  const to = (a: number, b: number, k: number) => a + (b - a) * k * w;
  const [l, r] = [Math.min(1, Math.max(0, -q.lf / 30)), Math.min(1, Math.max(0, -q.rf / 30))];
  return { ...q, hip: to(q.hip, 0, 0.8), x: to(q.x, 0, 0.5), lx: Math.min(q.lx, to(q.lx, -31, 1)), rx: Math.max(q.rx, to(q.rx, 31, 1)), la: to(q.la, 13, l), lf: to(q.lf, 9, l), ra: to(q.ra, 13, r), rf: to(q.rf, 9, r) };
}
/** Beside loose trousers, hanging arms stay outside the cloth. */
function beside(q: Pose): Pose {
  const out = (v: number, to: number, fore: number) => v + Math.max(0, to - v) * Math.max(0, Math.min(1, (fore + 20) / 20)) * (1 - Math.min(1, q.arms));
  return { ...q, la: out(q.la, 17, q.lf), ra: out(q.ra, 17, q.rf), lf: out(q.lf, 10, q.lf), rf: out(q.rf, 10, q.rf) };
}
const BAGGY: [number, number] = [0.043, 0.84];
function one(s: Stage3, w: number, h: number, f: Figure, t: number, z: number, room: number, ink: boolean) {
  const { gl } = s;
  const { look, id } = f.d;
  const fit = noSkirt(f.d.fit);
  const girl = !look.man;
  const b = s.body.get(girl ? "girl" : "boy");
  if (!b) return;
  const J = (n: string) => b.joints[b.bones.indexOf(n)]!;
  const high = fit.shoes === 4 || fit.shoes === 1;
  const lift = girl && high ? b.lift : 0;
  const k = solve(b, !girl ? plain(f.pose) : fit.bottom > 9 ? beside(f.pose) : f.pose, lift);
  const px = f.s * look.tall * (girl ? 1 : 0.985);
  // Long hair trails behind quick turns and steps
  let sway = 0;
  if (!f.still) {
    const old = sways.get(id);
    const was = old && t >= old.t && t - old.t < 1 ? old : { x: k.at[0], t, v: 0, s: 0 };
    const dt = Math.max(0.001, Math.min(0.1, t - was.t));
    if (t > was.t) {
      const v = (k.at[0] - was.x) / dt;
      was.v += (-was.s * 90 - was.v * 9 - Math.max(-2.5, Math.min(2.5, v)) * 9) * dt;
      was.s = Math.max(-0.09, Math.min(0.09, was.s + was.v * dt));
      was.x = k.at[0];
      was.t = t;
    }
    sways.set(id, was);
    sway = was.s + Math.sin(t * 1.1 + id) * 0.003;
  }
  const view = () => { s.set("V", (2 * px) / w, (2 * px) / h, girl ? 1.05 : 1.12, 0.16); s.set("D", (f.x / w) * 2 - 1, 1 - (f.y / h) * 2, z, room * 0.8); s.set("A", 1); s.set("P", 0, 0, 0, 0); s.set("L", 0, 0, 0, t); s.set("ink", 0); s.set("fat", 0); };

  // Clothes
  const top = fit.top === TURTLENECK ? 9 : fit.top;
  const [c1, c2, c3] = [fit.c1, fit.c2, fit.c3];
  const baggy = top === 3 || top === 7;
  const waist = J("spine")[1] - (girl ? 0.02 : 0.045);
  const [elbow, wrist] = [J("leftLowerArm")[0], J("leftHand")[0]];
  const kneeY = J("leftLowerLeg")[1];
  const footY = J("leftFoot")[1];
  // Stage clothes sit closer than what people wear to an audition, and comfy clothes hang loose
  const stage = fit.plain === 1;
  const comfy = fit.plain === 2;
  type Cloth = { m: string; runs?: string[]; tex: string; c: string; c2: string; mask?: number; sleeve?: number; hem?: number; topY?: number; open?: number; /** A round neckline: 1 in its own colour, 2 in the second. */ neck?: number; fat?: number; bulk?: [number, number]; len?: [number, number]; pat?: number; badge?: number; stripe?: number; cuff?: number; trim?: number; sole?: number; shine?: number; c3?: string; under?: boolean; cut?: number; cloth?: number; gold?: number; more?: number; swing?: boolean };
  const wear: Cloth[] = [];
  const long = fit.coat > 0;
  let sleeve = wrist;
  const chest = girl ? 1.2 : 1.31;
  const arms = J("leftUpperArm")[0];
  const throat = J("neck")[1];
  const gold = luma(c3) > 0.45 ? 1 : 0;
  const c4 = fit.c4 ?? (stage ? c3 : c2);
  // Dark or washed, never bright blue
  const denim = !stage ? "#7f97bd" : luma(c3) < 0.3 ? "#39435c" : "#a7bbd6";
  const none9 = { runs: ["cloth"], tex: "tee", c: c1, c2, c3: c4, gold } as const;
  /** A garment with a clean round neckline: the cloth itself, and the smooth top of it over the shoulders. Band 2 has the second colour, 0.6 is bare, under a shirt collar. */
  const knit = (q: Partial<Cloth> & { m: string }, band = 1) => {
    const main: Cloth = { ...none9, runs: ["cloth"], neck: 3, fat: 0, ...q };
    wear.push(main, { ...main, m: `yoke-${q.m}`, runs: undefined, tex: "plain", neck: band, hem: undefined, trim: 0 });
  };
  const cuffs = wrist - 0.024;
  // Tucked in, the cloth narrows to slip under the belt. Loose, it ends in a straight line over the hips
  const tuck = { m: "fitted", hem: waist - 0.006, bulk: [-0.06, waist + 0.12] as [number, number] };
  const loose = { m: "loose", hem: long ? waist - 0.016 : waist - (girl ? 0.05 : 0.06) };
  const own = { m: "tee", fat: -0.004 };
  const body = comfy || !stage ? own : loose;
  // A real shirt collar, borrowed from the school shirt
  const collar = (c: string): Cloth => ({ m: "shirt", tex: "shirt", c, c2: fit.coat ? (fit.coat === 3 ? dark(c2, 0.6) : fit.coat === 5 ? denim : c2) : c, cuff: girl ? 0.06 : 0.074, sleeve: girl ? 0.082 : 0.104, hem: throat - (girl ? 0.041 : 0.047), fat: 0.004 });
  const shirt = (q: Partial<Cloth>, c = c1) => { knit({ c, sleeve: cuffs, ...tuck, ...q }, 0.6); wear.push(collar(c)); };
  const pat = fit.pat > 3 && fit.pat < 6 && stage ? 0 : fit.pat;
  const pale = luma(c1) > 0.75 ? c1 : light(c1, 0.86);
  if (top === 0) { sleeve = elbow - 0.02; knit({ ...body, sleeve, pat, cut: stage ? 16 : 0, badge: stage || comfy || pat ? 0 : girl ? 1 + (id % 2) : 1 }); }
  else if (top === 1 && (stage || comfy)) { shirt({ cut: 11 }); wear.push({ m: "bow", tex: "bow", c: c4, c2: c4 }); }
  else if (top === 3) wear.push({ ...none9, runs: long ? ["cloth", "hood"] : undefined, m: "hoodie", tex: "hoodie", c3: c4, cut: stage || comfy ? 15 : 0, pat: stage ? 0 : pat, sleeve: cuffs, badge: stage || comfy || pat ? 0 : girl ? 1 + (id % 2) : 1 });
  else if (top === 4) shirt({ cut: 11, cloth: 3 });
  else if (top === 1 || top === 5) {
    sleeve = elbow - (girl ? 0.02 : 0.05);
    wear.push({ m: "shirt", tex: "shirt", c: c1, c2: top === 1 ? "#ffffff" : light(c2, stage ? 0.85 : 0.75), mask: 1, pat: top === 5 && !fit.pat && !stage ? 1 : pat, hem: 0 });
    if (top === 1) wear.push({ m: "bow", tex: "bow", c: c3, c2: c3 });
  } else if (top === 6) { sleeve = elbow - 0.03; knit({ ...(stage ? tuck : own), sleeve, pat: 6, c3: light(c1, 0.8), shine: 0.3, cloth: 3 }); }
  else if (top === 7) { sleeve = elbow - 0.01; knit({ ...body, sleeve, c3: undefined, badge: fit.tag ? 0 : 4, cuff: elbow - 0.045, trim: 0.016 }, fit.tag ? 1 : 2); }
  else if (top === 8) shirt({ c3: luma(c2) < 0.6 ? c2 : c4, cut: 10 }, pale);
  else if (top === 10) knit({ ...body, cut: 12, sleeve: cuffs });
  // Two halves, raglan sleeves, a slanted cut, and the three newer ones. Every second person wears them the other way round
  else if (top > 10) knit({ ...body, cut: top + 6, more: id % 2, sleeve: cuffs }, top === 14 || top === 12 ? 2 : 1);
  else knit({ ...body, tex: stage ? "tee" : "hoodie", cut: 15, sleeve: cuffs });
  const inner = wear.length;
  // Jackets are short and boxy with even sleeves. What is worn under them shows through the front
  const jacket = (q: Partial<Cloth>, band = 1) => knit({ m: "jacket", c: c2, c2: c4, c3: c4, fat: 0.009, sleeve: wrist - 0.026, open: 0.055, ...q }, band);
  if (fit.coat === 1) jacket({ cut: 1, hem: waist - 0.1, open: 0.06 });
  else if (fit.coat === 2) jacket({ cut: 2, cloth: 3, hem: waist - 0.05 }, 2);
  else if (fit.coat === 3) jacket({ c: luma(c2) > 0.3 ? dark(c2, 0.5) : c2, cut: 3, cloth: 4, hem: waist - 0.035, open: 0.06, gold: 0 });
  else if (fit.coat === 4) jacket({ cut: 4, len: [waist, 2.1], open: 0.06, fat: 0.014 });
  else if (fit.coat === 5) jacket({ c: denim, cut: 5, cloth: 2, hem: waist - 0.035 });
  else if (fit.coat === 6) jacket({ cut: 6, cloth: 6, hem: waist - 0.02, open: 0 });
  else if (fit.coat === 7) jacket({ cut: 7, cloth: 5, hem: waist - 0.03, open: 0.05, gold: 1 }, 2);
  else if (fit.coat === 8) jacket({ cut: 8, hem: waist - 0.05, open: 0.045 });
  else if (fit.coat === 9) jacket({ cut: 9, hem: waist - 0.03, open: 0.05, sleeve: arms + 0.006, gold: 0 });
  // Cardigan, racing jacket, varsity jacket, suit jacket with a thin line along its edges
  else if (fit.coat === 10) jacket({ cut: 23, cloth: 1, hem: waist - 0.045 }, 2);
  else if (fit.coat === 11) jacket({ c3: luma(c1) > luma(c2) ? c1 : c4, cut: 24, cloth: 3, hem: waist - 0.045, open: 0.045 }, 2);
  else if (fit.coat === 12) jacket({ c2: Math.abs(luma(c1) - luma(c2)) > 0.18 ? c1 : light(c2, 0.8), cut: 25, hem: waist - 0.045 });
  else if (fit.coat === 13) jacket({ cut: 26, hem: waist - 0.08, open: 0.06 });
  const over = wear[inner];
  for (let i = 0; i < inner; i++) wear[i]!.under = !!over;
  // Bottoms
  // On stage the bright colour stays an accent: loud trousers take a calm colour of the set
  const vivid = (c: string) => { const n = tone(c); return Math.max(...n) - Math.min(...n); };
  const low = !stage || fit.mine || vivid(c3) < 0.36 ? c3 : (luma(c1) < 0.3 || luma(c2) < 0.3) && id % 3 ? (luma(c1) < luma(c2) ? c1 : c2) : luma(c1) > luma(c2) ? c1 : c2;
  const tucked = stage && (top === 1 || top === 4 || top === 6 || top === 8);
  const legs = { m: "trousers", tex: "trousers", topY: tucked ? waist + 0.014 : waist + (baggy ? 0.02 : comfy || stage ? 0 : 0.12), cut: stage ? 14 : 0, more: tucked ? 1 : 0, gold } as const;
  const kneeLong = { ...legs, topY: tucked ? waist + 0.014 : waist - (comfy ? 0.15 : top === 0 || baggy || top === 9 ? 0.05 : 0.01), hem: kneeY + 0.045, fat: 0.005 };
  if (fit.bottom === 1) wear.push({ ...legs, c: denim, c2, bulk: [0.034, 0.78], fat: 0.003, cloth: stage ? 2 : 0 });
  // The loose ones: wide from the hip down, over the shoes
  else if (fit.bottom === 10) wear.push({ ...legs, c: denim, c2, bulk: BAGGY, fat: 0.004, cloth: 2 });
  else if (fit.bottom === 11) wear.push({ ...legs, c: low, c2, bulk: BAGGY, fat: 0.004 });
  else if (fit.bottom === 12) wear.push({ ...legs, c: low, c2, c3: low === c1 ? c2 : c1, bulk: BAGGY, fat: 0.004, stripe: 0.124 });
  else if (fit.bottom === 13) wear.push({ ...legs, c: low, c2, bulk: BAGGY, fat: 0.004, more: tucked ? 3 : 2 });
  else if (fit.bottom === 14) wear.push({ ...legs, c: low, c2: low === c2 ? c1 : c2, c3: c4, bulk: BAGGY, fat: 0.004, cut: 27, more: (tucked ? 1 : 0) + (id % 2 ? 4 : 0) });
  else if (fit.bottom === 15) wear.push({ ...legs, c: denim, c2: luma(denim) < 0.4 ? "#7e90b4" : "#dfe8f3", c3: "#f0d9ae", bulk: BAGGY, fat: 0.004, cloth: 2, cut: 28 });
  else if (fit.bottom === 16) wear.push({ ...legs, c: low, c2, c3: c4, bulk: [0.034, 0.84], fat: 0.004 });
  else if (fit.bottom === 4) wear.push({ ...legs, c: low, c2, bulk: [0.026, 0.84], fat: 0.004, more: tucked ? 3 : 2 });
  else if (fit.bottom === 5) wear.push({ ...legs, c: low, c2, c3: stage ? (low === c3 ? c1 : c3) : "#ffffff", bulk: [0.02, 0.8], stripe: stage ? 0.128 : 0 });
  else if (fit.bottom === 6) wear.push({ ...kneeLong, c: low, c2, bulk: [0.03, 0.9], trim: stage ? 0 : 0.012 });
  else if (fit.bottom === 7) wear.push({ ...legs, c: low, c2, bulk: [0.046, 0.8], fat: 0.004 });
  else if (fit.bottom === 8) wear.push({ ...kneeLong, c: denim, c2: light(denim, 0.3), bulk: [0.036, 0.9], cloth: 2, trim: 0.022 });
  else wear.push({ ...legs, c: stage || fit.bottom === 0 ? low : dark(c3, 0.1), c2, bulk: [stage ? 0.012 : 0.004, 0.8], fat: 0.001 });
  // Shoes
  const sneaker = fit.shoes === 0;
  const boot = fit.shoes === 1 || fit.shoes === 3;
  const shoeC = fit.shoeC ? fit.shoeC : sneaker ? (stage && luma(c3) < 0.25 && luma(c1) < 0.3 ? "#2b2933" : "#ffffff") : fit.shoes === 2 ? (stage ? "#211f28" : "#4a2f2a") : fit.shoes === 4 ? light(c2, 0.25) : "#2e2833";
  wear.push({ m: girl && high ? "platforms" : "loafers", tex: "shoes", c: shoeC, c2: shoeC, sole: sneaker || high || stage ? 1 : 0, shine: sneaker ? 0.05 : 0.22, fat: 0.002 });

  const cloth = (q: Cloth, line: number) => {
    s.set("K", 1);
    s.set("C1", ...tone(q.c));
    s.set("C2", ...tone(q.c2));
    s.set("C3", ...tone(q.c3 ?? (luma(q.c) > 0.62 ? c2 : "#ffffff")));
    s.set("X", q.sleeve ?? none, q.hem ?? -1, q.topY ?? none, q.open ?? 0);
    s.set("Y", q.cuff ?? 0, q.trim ?? 0, q.mask ?? 0, q.neck ?? 0);
    s.set("P", q.pat ?? 0, q.badge ?? 0, chest, q.stripe ?? 0);
    s.set("Z", q.cut ?? 0, q.cloth ?? 0, q.gold ?? 0, q.more ?? 0);
    s.set("swing", q.swing ? -sway * 0.7 : 0, 0, waist);
    s.set("L", q.sole ?? 0, girl && high ? 0.034 : 0.016, q.shine ?? 0, t);
    if (q.under && over) s.set("O", over.open ?? 0, Math.max(over.hem ?? -1, girl ? waist - 0.12 : waist - 0.16), throat - 0.02, (over.cut ?? 0) + 1);
    else s.set("O", 0, 0, 0, 0);
    s.set("fat", q.fat ?? 0);
    s.set("bulk", ...(q.bulk ?? [0, 0]));
    s.set("len", ...(q.len ?? [9, 1]));
    s.set("ink", line);
    s.draw(b, q.m, q.runs ?? null, q.tex);
  };
  s.use(true);
  view();
  s.set("Q", waist, throat, girl ? 0.15 : 0.172, J("leftUpperArm")[1]);
  s.bones(k.m);
  const skin = (line: number, sock: number, c: string, fat: number, only: [number, number], sleeveAt: number, out = none) => {
    s.set("K", 0);
    s.set("C1", ...tone(SKINS[look.skin] ?? SKINS[1]!));
    s.set("C2", ...tone(c));
    s.set("X", out, only[0], only[1], J("neck")[1] - 0.075);
    s.set("Y", sleeveAt, sock, 0, 0);
    s.set("fat", fat);
    s.set("ink", line);
    s.set("swing", 0, 0, 0);
    s.draw(b, "skin", null, "skin");
  };
  const line = ink ? Math.min(0.0032, 1.05 / px) : 0;
  const shorts = fit.bottom === 6 || fit.bottom === 8;
  const bare = shorts ? kneeY + 0.14 : footY + 0.05;
  const sockY = shorts ? (boot ? footY + 0.1 : stage || comfy ? footY + 0.17 : [footY + 0.08, kneeY - 0.06, footY + 0.2][id % 3]!) : footY + 0.06;
  const sockC = luma(shoeC) > 0.5 || id % 2 ? "#ffffff" : "#4b4358";
  const cover = Math.min(sleeve, long && fit.coat !== 9 ? wrist - 0.01 : 9) - 0.03;
  s.set("bulk", 0, 0);
  s.set("len", 9, 1);
  const layers = (l: number) => {
    skin(l, sockY, sockC, 0, [-1, bare], cover);
    if (boot) skin(l, 2, shoeC, shorts ? 0.011 : 0.006, [footY - 0.05, !shorts ? footY + 0.055 : fit.shoes === 3 ? kneeY - 0.05 : footY + 0.13], none);
    for (const q of wear) cloth(q, l);
  };
  layers(0);
  // The paper with a name and a number, pinned on top of whatever is worn
  if (fit.tag) {
    const on = over ? "jacket" : wear[0]!.m === "fitted" ? "fitted" : wear[0]!.m === "loose" ? "jacket" : "hoodie";
    s.set("K", 9);
    s.set("bulk", 0, 0);
    s.set("len", 9, 1);
    s.set("fat", over ? 0.013 : 0.006);
    s.set("ink", 0);
    s.set("swing", 0, 0, 0);
    s.draw(b, `paper-${on}`, null, paper(s, fit.tag));
  }
  if (line) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); layers(line); gl.disable(gl.CULL_FACE); }

  // Head
  s.use(false);
  view();
  if (f.prop) {
    const on = new Float32Array(24);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) on.set([...k.chest.slice(i * 3, i * 3 + 3), k.chestAt[i]!], r * 12 + i * 4);
    s.bones(on);
    s.set("S", 0, 0, 0, 0); s.set("G", 0, 0, -9, 1); s.set("H", 0, 0, 0);
    const part = (name: string, c: string, shine: number, l: number) => { s.set("K", 2); s.set("C1", ...tone(c)); s.set("C2", ...tone(c)); s.set("X", none, -1, none, 0); s.set("Y", 0, 0, 0, 0); s.set("L", 0, 0, shine, t); s.set("O", 0, 0, 0, 0); s.set("ink", l); s.draw(b, name, null, "plain"); };
    const c = f.propC ?? "#c9803f";
    const all = (l: number) => { part("strap", "#3a2a2c", 0, l); if (f.prop === "bass") { part("bass", c, 0.3, l); part("bassNeck", "#54382c", 0.1, l); } else { part("guitar", dark(c, 0.35), 0.15, l); if (!l) part("guitarTop", c, 0.25, l); part("guitarNeck", "#4a3028", 0.1, l); } };
    all(0);
    if (line) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); all(line * 0.85); gl.disable(gl.CULL_FACE); }
    s.set("ink", 0);
  }
  const mat = new Float32Array(24);
  for (let i = 0; i < 3; i++) {
    mat.set([...k.head.slice(i * 3, i * 3 + 3), k.at[i]!], i * 4);
    mat.set([...k.chest.slice(i * 3, i * 3 + 3), k.chestAt[i]!], 12 + i * 4);
  }
  s.bones(mat);
  const calm = () => { s.set("S", 0, 0, 0, 0); s.set("G", 0, 0, -9, 1); s.set("H", 0, 0, 0); };
  calm();
  const m = f.mood;
  const who = (look.face + look.eye * 4) % 7;
  const mixes: Record<string, number>[] = girl ? [{}, { face0: 0.75 }, { face1: 0.8 }, { face2: 0.8 }, { face0: 0.4, face1: 0.4 }, { face1: 0.4, face2: 0.4 }, { face0: 0.35, face2: 0.35 }] : [{}, { face0: 1 }, { face0: 0.5 }, { face0: -0.4 }, { face0: 0.8 }, { face0: 0.25 }, { face0: -0.2 }];
  const want: Record<string, number> = { ...mixes[who], _wide: (hash(id, 1) - 0.55) * 0.13, _eye: (hash(id, 2) - 0.85) * 0.24, _long: (hash(id, 3) - 0.5) * 0.24, _tilt: (hash(id, 4) - 0.45) * 0.34, _gap: (hash(id, 5) - 0.5) * 0.005, _tall: (hash(id, 6) - 0.7) * 0.22 };
  // Boys: narrower eyes, a firmer jaw and stronger, straighter brows
  if (!girl) Object.assign(want, { _wide: hash(id, 1) * 0.07 - 0.02, _eye: -0.1 - hash(id, 2) * 0.1, _tall: -0.1 - hash(id, 6) * 0.14, _long: 0.06 + hash(id, 3) * 0.18, _brow: 0.65 + hash(id, 7) * 0.55 });
  const beat = Math.abs(Math.sin(t * 9 + id));
  if (m === "smile") Object.assign(want, { smile: 0.75, up: 0.35 });
  else if (m === "sing") Object.assign(want, beat > 0.6 ? { a: 0.55 + beat * 0.25, up: 0.5 } : { o: 0.55, up: 0.3 });
  else if (m === "talk") Object.assign(want, { a: 0.12 + beat * 0.4, i: 0.25 * (1 - beat), smile: 0.3, up: 0.3 });
  else if (m === "wink") Object.assign(want, { wink: 1, grin: 0.7, up: 0.4 });
  else if (m === "blink") Object.assign(want, { close: 1, smile: 0.6 });
  else if (m === "joy") Object.assign(want, { joy: 1, grin: 0.8, up: 0.5 });
  else if (m === "sad") Object.assign(want, { sad: 0.8 });
  else Object.assign(want, { smile: 0.25 });
  s.shape(b, want);
  const hairC = fit.hairC || look.hairC;
  const tip = fit.tipC || hairC;
  const st = STYLES[fit.hair] ?? STYLES[girl ? 0 : 9]!;
  const hat = [1, 2, 8].includes(fit.acc);
  const crown = (l: number) => {
    // Face skin first, then hair, then the see-through lines on top
    s.set("K", 4);
    s.set("C1", ...tone(SKINS[look.skin] ?? SKINS[1]!));
    s.set("C2", ...tone(fit.lip || look.lip));
    s.set("C3", ...tone(fit.shadow || "#c98a78"));
    const lips = girl ? 0.55 : look.skin > 5 ? 0.3 : fit.lip && fit.lip !== look.lip ? 0.4 : 0;
    s.set("X", girl ? 0.2 : -0.85, girl ? 0.0045 : -0.003, lips, fit.shadow ? 0.42 : girl ? 0.12 : 0);
    s.set("Y", 0, 0, 0, look.mark);
    s.set("L", 0, fit.gem, girl ? 0.004 : 0.04, t);
    s.set("ink", l);
    s.draw(b, "face", ["skin"], girl ? "face-girl" : "face-boy");
    s.set("K", 3);
    s.set("C1", ...tone(hairC));
    s.set("C2", ...tone(tip));
    s.set("C3", ...tone(fit.hiC || hairC));
    s.set("Y", st.tip + 0.16, fit.tipC ? 0.22 : 0, fit.hiC ? 1 + (id % 5) * 0.37 : 0, 0);
    s.set("S", sway, 0, Math.abs(sway) * 0.3, 0.92);
    // Hair is pressed flat inside a beret, a cap or a bucket hat
    const inside = { 1: [0.187, 0.108, 0.022], 2: [0.135, 0.108, 0.075], 8: [0.145, 0.106, 0.066] }[fit.acc];
    if (inside) s.set("H", ...inside);
    if (st.scalp) { s.set("fat", CLOSE.has(fit.hair) ? 0.0045 : -0.001); s.draw(b, "scalp", null, "hair"); s.set("fat", 0); }
    for (const [src, runs, wave, from, stretch] of st.locks) {
      s.set("G", wave?.[0] ?? 0, wave?.[1] ?? 0, from ?? -9, stretch ?? 1);
      if (src === "tail" && hat) s.set("fat", 0);
      s.draw(b, src, MADE.has(src) ? null : runs, "hair");
    }
    calm();
    const extra = (name: string, c: string, shine = 0.1) => { s.set("K", 2); s.set("C1", ...tone(c)); s.set("C2", ...tone(c)); s.set("X", none, -1, none, 0); s.set("Y", 0, 0, 0, 0); s.set("L", 0, 0, shine, t); s.set("O", 0, 0, 0, 0); s.set("ink", l); s.draw(b, name, null, "plain"); };
    if ([3, 19, 20].includes(fit.hair)) extra("tie", c2);
    const a = ["", "beret", "cap", "phones", "glasses", "ribbon", "mic", "drops", "bucket", "tiara"][fit.acc];
    if (fit.mic && fit.acc !== 6) extra("mic", "#2f2a38", 0.4);
    // A hat in a pale colour looks grey, so it takes the strongest colour of the outfit
    const hat2 = [c2, c1, fit.c4 ?? c2, "#2f2a38"].find((c) => luma(c) < 0.82) ?? c2;
    if (a) extra(a, ["", hat2, hat2, mix(c1, "#ffffff", 0.2), "#3a2a35", c2, "#2f2a38", "#f3d27a", hat2, "#f6d88a"][fit.acc]!, [0, 0.03, 0.05, 0.35, 0.5, 0.15, 0.4, 0.9, 0.03, 0.9][fit.acc]);
  };
  crown(0);
  if (line) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); crown(line * 0.85); gl.disable(gl.CULL_FACE); }
  s.set("ink", 0);
  const eye = look.eye % 3;
  s.set("K", 8);
  s.draw(b, "face", ["white"], "plain");
  s.set("K", 7);
  s.draw(b, "face", ["mouth"], "mouth");
  s.set("K", 6);
  s.set("C1", ...tone(look.iris));
  s.draw(b, "face", ["iris"], `iris${eye}`);
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  s.set("K", 5);
  s.set("X", 0, 0, 0, 0);
  s.set("C1", 1, 1, 1);
  s.draw(b, "face", ["shine"], "shine");
  s.set("C1", ...tone(mix("#2a1720", hairC, 0.18)));
  s.draw(b, "face", ["line"], girl ? `line${eye === 1 ? 1 : 0}` : "line2");
  if (girl) s.draw(b, "face", ["lash"], "lash");
  s.set("C1", ...tone(mix(dark(hairC, 0.35), "#5b4038", 0.35)));
  s.set("A", 0.88);
  s.draw(b, "face", ["brow"], `brow${look.brow % 2}`);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}
