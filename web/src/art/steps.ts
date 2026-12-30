// The choreography, written down in layers the way dancers learn it: where the feet step, what the hands hit, and a body that carries both.
import { type Pose, REST } from "./look.ts";

export type Feel = "cute" | "power" | "cool" | "elegant";
type Hand = [number, number, number, number];
/** Where hands go: out to the side, up, forward (in arm lengths from the shoulder), and how high the elbow is held. All of them stay clear of the face. */
const HANDS: Record<string, Hand> = {
  dn: [0.24, -0.88, 0.14, 0.35], rl: [0.3, -0.58, 0.46, 0.4], hip: [0.1, -0.64, 0.14, 1], pkt: [0.16, -0.76, 0.12, 0.7], hrt: [-0.3, -0.16, 0.44, 0.55],
  out: [0.84, 0.1, 0.34, 0.6], lo: [0.72, -0.6, 0.2, 0.5], hi: [0.56, 0.72, 0.24, 0.85], up: [0.26, 0.93, 0.14, 0.9], fw: [0.12, -0.02, 0.94, 0.4], fwd: [0.4, 0.14, 0.84, 0.5], fwl: [0.2, -0.42, 0.78, 0.4],
  xl: [-0.4, -0.6, 0.5, 0.5], x: [-0.46, -0.1, 0.56, 0.8], xh: [-0.34, 0.26, 0.82, 0.8], bar: [-0.24, -0.08, 0.46, 1], ts: [0.12, 0.02, 0.26, 1.02], cup: [0.44, 0.34, 0.3, 1.15],
  box: [0.16, -0.12, 0.52, 0.35], fist: [0.16, -0.4, 0.34, 0.55], flex: [0.42, 0.3, 0.46, 0.72], elb: [0.24, -0.5, 0.04, 0.42], swg: [0.5, -0.5, 0.5, 0.6], bk: [0.34, -0.72, -0.34, 0.6], chk: [0.2, 0.18, 0.3, 0.4], sd: [0.56, -0.08, 0.44, 0.9], cat: [0.3, 0.06, 0.5, 0.7],
};
/** One letter for each way of leaning, turning and looking. */
const BODY: Record<string, keyof Pose> = { n: "nod", l: "lean", t: "twist", b: "bow", a: "yaw", k: "look", i: "tip", h: "hip", y: "y", g: "grip" };
type Key = { t: number; q: Pose };
/** "left hand, right hand, then anything else": `n8` nods, `t-20` turns the chest, `*` makes a peace sign, `+` half a heart. */
function shape(text: string, t: number): Key {
  const [l, r, ...rest] = text.trim().split(/\s+/);
  const q: Pose = { ...REST, arms: 1 };
  [q.lo, q.lu, q.lt, q.le] = HANDS[l!.replace(/[*+]/, "")]!;
  [q.ro, q.ru, q.rt, q.re] = HANDS[r!.replace(/[*+]/, "")]!;
  if (l!.endsWith("*")) q.lv = 1;
  if (r!.endsWith("*")) q.rv = 1;
  if (l!.endsWith("+")) q.lq = 1;
  if (r!.endsWith("+")) q.rq = 1;
  for (const v of rest) q[BODY[v[0]!]!] += Number(v.slice(1));
  return { t, q };
}
/** Counts are split by "/", the "and" between two counts by "&", and a dot holds what is there. */
const shapes = (text: string): Key[] => text.split("/").flatMap((c, i) => c.split("&").flatMap((v, j) => (v.trim() === "." ? [] : [shape(v, i + j / 2)])));

/** A step: when it lands, which foot, where to (across, and forward), and whether it takes the weight or only touches. */
type Step = { t: number; r: boolean; x: number; z: number; w: number };
const S = (text: string): Step[] => text.split(" ").map((v) => { const [, t, f, x, z, w] = /^([\d.]+)([LR])(-?\d+),(-?\d+)(!?)$/.exec(v)!; return { t: +t!, r: f === "R", x: +x!, z: +z!, w: w ? 0 : 1 }; });
/** Ways to step, four counts each. The second half of a move steps them again. L and R are the viewer's left and right. */
const WALKS: Record<string, Step[]> = {
  // Side together, side together
  touch: S("0R92,0 1L40,8! 2L-92,0 3R-40,8!"),
  // Two steps one way and a tap, then back
  two: S("0R70,0 0.5L18,-10 1R84,0 1.5L34,10! 2L-70,0 2.5R-18,-10 3L-84,0 3.5R-34,10!"),
  // Weight from one leg to the other, feet a little apart
  sway: S("0R46,0 0.2L-44,6! 2L-46,0 2.2R44,6!"),
  // Forward and back again
  rock: S("0R26,62 1L-34,-14 2R38,-46 3L-30,16"),
  // Cross in front, open, cross, open
  cross: S("0R-22,38 1L-78,0 2L22,38 3R78,0"),
  // A big slide to the side that pulls the other foot after it
  slide: S("0R108,0 1.6L52,-6! 2L-108,0 3.6R-52,-6!"),
  // Marching on the spot
  march: S("0R30,8 1L-30,8 2R30,8 3L-30,8"),
  // Quick feet: step, ball, change
  ball: S("0R58,10 1L-22,-44! 1.5L-40,0 2L-58,10 3R22,-44! 3.5R40,0"),
  // Wide and low, both feet down, weight rolling over
  wide: S("0R78,0 0.1L-78,0! 2L-78,0 2.1R78,0!"),
  // Heels out to the front
  heel: S("0R40,54! 1R30,0 2L-40,54! 3L-30,0"),
  // Jump out, jump in
  jack: S("0R74,0 0L-74,0! 1L-22,0 1R22,0! 2L-74,0 2R74,0! 3R22,0 3L-22,0!"),
  // Small steps round the spot, for a turn
  spin: S("0R52,6 1L-20,20 2R24,-14 3L-30,0"),
  // Feet stay where they are
  hold: S("0R34,0 0L-34,0!"),
};
export type Move = { name: string; feel: Feel; feet: string[]; keys: Key[] };
/** `feet` holds two ways to step, one for each four counts. */
const M = (name: string, feel: Feel, feet: string, text: string): Move => ({ name, feel, feet: feet.split(" "), keys: shapes(text) });
/** Each move is eight counts built on one small idea that comes back, the way a hook does. Every second time round it is danced in mirror image. */
export const MOVES: Move[] = [
  M("Halo", "cute", "touch touch", "xl xl b7 i4 / out out & hi hi n6 i-6 / . / ts ts n-5 t8 / xl xl b7 i4 / out out & hi hi n-6 i-6 / hip chk* n8 / . & hip fwd* k6 a10"),
  M("Northstar", "power", "wide jack", "fist hi k12 l-6 a14 g.4 / fist fist b7 g.8 / hi fist k-12 l6 a-14 g.4 / fist fist b7 g.8 / x x b12 y12 g.7 / lo lo i-6 g.4 / fist up a18 g.4 / hip fwd a18 k-8 g.3"),
  M("Undertow", "elegant", "slide slide", "lo out k14 l-5 / hrt swg b4 / out lo k-14 l5 / swg hrt b4 / xl xl b14 y10 / fwl fwl b6 / hi out i-6 l5 k-10 / lo rl"),
  M("Dimple", "cute", "sway touch", "chk+ hip n10 k-6 / . & chk+ chk+ n0 / hip chk+ n-10 k6 / . / fw hip t-14 a-12 & hip fw t14 a12 / fw hip t-14 a-12 / ts ts n8 t8 & ts ts n-8 t-8 / fwd fwd i-5 b-3"),
  M("Orbit", "elegant", "sway spin", "out dn k12 l6 / out out i-4 / dn out k-12 l-6 / hrt hrt b7 / out out a90 / hi hrt a200 / lo out a310 / lo lo a360 b5"),
  M("Quake", "power", "march wide", "flex flex y10 g.8 / elb elb b12 g.8 / flex flex y10 g.8 / elb elb b12 g.8 / fw elb t20 a14 g.8 / elb fw t-20 a-14 g.8 / fw elb t20 a14 g.8 & elb fw t-20 a-14 g.8 / x x b14 y14 g.8"),
  M("Ricochet", "cool", "ball ball", "sd elb t14 a14 l-4 g.5 / elb sd t-14 a-14 l4 g.5 / sd elb t14 a14 l-4 g.5 / hip dn n8 k-12 / elb sd t-14 a-14 l4 g.5 / sd elb t14 a14 l-4 g.5 / elb sd t-14 a-14 l4 g.5 / dn hip n-8 k12"),
  M("Glide", "cool", "slide rock", "swg bk l6 a20 / . & bk swg a0 / bk swg l-6 a-20 / . & swg bk a0 / pkt fwd k10 a-16 / pkt swg b7 / fwd pkt k-10 a16 / swg pkt b7"),
  M("Lockstep", "power", "march jack", "bar bar b5 g.7 / out swg k-10 l5 g.6 / bar bar b5 g.7 / swg out k10 l-5 g.6 / bar bar b8 g.7 & fw fw g.6 / bar bar g.7 / hi lo l7 k-8 g.5 / lo hi l-7 k8 g.5"),
  M("Snapshot", "cute", "touch heel", "box box n8 t10 / cat cat n-8 t-10 / box box n8 t10 / hip fwd* k8 a10 / box box n-8 t-10 / cat cat n8 t10 / box box n-8 t-10 / fwd* hip k-8 a-10"),
  M("Liftoff", "power", "rock jack", "elb elb b15 y14 g.7 / flex flex i-4 g.7 / elb elb b15 y14 g.7 / hi hi i-8 g.4 / bar flex t14 a16 g.7 / flex bar t-14 a-16 g.7 / elb elb b15 y14 g.7 / up hip l6 k-8 g.4"),
  M("Brushstroke", "elegant", "cross slide", "xl lo l6 b5 / out hrt k-10 / lo xl l-6 b5 / hrt out k10 / hrt hrt b10 / fwl fwl b5 / out hi k14 l-6 / lo out k10"),
  M("Ripple", "cool", "sway two", "cat swg k-10 l5 y8 / swg cat k10 l-5 y8 / cat swg k-10 l5 y8 / swg swg b12 y14 / hip fwl t10 a16 / . & hip sd t0 / fwl hip t-10 a-16 / . & sd hip t0"),
  M("Kickback", "power", "heel ball", "elb elb b8 g.8 / out elb k-10 t-10 g.8 / elb elb b8 g.8 / elb out k10 t10 g.8 / fist fist b13 y12 g.8 / fw fw g.8 / elb elb t14 a14 g.8 & elb elb t-14 a-14 g.8 / fwd up l-6 g.4"),
];
/** What the singer does alone in the light: eight counts that speak to the crowd. */
export const SOLOS: Move[] = [
  M("", "elegant", "sway rock", "hrt rl n4 / hrt fwd k8 / . / hrt out k12 / rl rl n-4 / hi rl k-10 / out swg k-8 / hrt hrt b7"),
  M("", "cool", "slide spin", "pkt fwl k8 / . & pkt sd / fwl pkt k-8 / . & sd pkt / rl rl b5 / out out a120 / rl rl a260 / hip hi a360 n5"),
  M("", "power", "rock wide", "fist fist b6 g.7 / fwd hip k-10 a12 g.4 / elb elb b10 g.7 / hip fwd k10 a-12 g.4 / flex flex g.8 / x x b8 g.7 / hi hi g.3 / hip hi* k8"),
  M("", "elegant", "cross spin", "xl lo / out out i-4 / lo xl / hrt hrt b4 / out out a90 / hi out a210 / out out a320 / hrt fwd a360"),
  M("", "cute", "touch heel", "hip cat n8 / cat hip n-8 / hip cat n8 / chk+ chk+ n0 / fw fw / ts ts n6 / fw fw / hip chk* n8"),
  M("", "cool", "ball two", "hip sd t-8 k-6 / hip out k8 / sd hip t8 k6 / out hip k-8 / rl rl b7 / flex rl g.5 / rl flex g.5 / pkt fwd n6"),
];
/** What the others do towards the one in the middle, one for each mood. */
export const TO: Record<Feel, Move> = {
  cute: M("", "cute", "touch sway", "fwd hip n6 / hip hip / fwd hip n6 / hip hip / fwl fwl b4 / hi hi / fwl fwl b4 / hi hi n6"),
  power: M("", "power", "wide march", "fw fist b5 g.6 / fist fist g.7 / fw fist b5 g.6 / fist fist g.7 / fw fw b7 g.5 / flex flex g.7 / fw fw b7 g.5 / hip hip g.6"),
  cool: M("", "cool", "slide ball", "fwd rl k5 / pkt pkt / rl fwd k-5 / pkt pkt / fwl fwl b6 / sd sd / fwl fwl b6 / hip rl"),
  elegant: M("", "elegant", "sway slide", "fwd rl b4 / out rl / rl fwd b4 / rl out / fwl fwl b8 / fwd fwd / out out i-4 / hrt hrt b3"),
};
/** What someone does with their hands while they sing a song of their own: eight slow counts, a different habit for everyone. */
export const SINGS: Move[] = [
  M("", "elegant", "sway sway", "dn hrt n-4 k6 / rl hrt n4 / rl fwl k10 n5 / dn hrt n-5 / dn rl k-8 / hrt hrt n-6 b4 / fwl fwl n6 i-4 / dn rl"),
  M("", "elegant", "sway sway", "dn rl k-10 / rl fwl n5 / dn hrt k10 n-4 / hrt rl / lo dn n6 i-4 / rl hrt n-5 / dn dn k8 / fwl rl n4"),
  M("", "elegant", "sway sway", "hrt hrt n-6 b3 / rl rl n3 / lo lo n7 i-5 / rl hrt k-8 / hrt rl k8 / fwl fwl n4 / hrt hrt n-7 b5 / dn dn n3"),
  M("", "cute", "sway sway", "dn rl k8 n5 / rl hrt n-5 / fwl rl k-8 / dn hrt n5 / hrt dn n-5 / rl fwl k10 / hrt hrt n6 / dn dn n-3"),
  M("", "cool", "sway sway", "dn rl t8 / hip fwl k10 n5 / dn hrt n-6 / rl dn t-8 / hip rl n6 / fwl dn k-10 / dn hrt n-6 b4 / dn rl i-4"),
  M("", "elegant", "sway sway", "dn dn n-6 b3 / dn hrt n-3 / dn fwl k8 / hrt fwl n5 / rl rl n7 i-4 / hrt hrt n-6 b4 / fwl rl k-8 / dn hrt"),
];
export function swap(q: Pose): Pose {
  return { ...q, x: -q.x, lean: -q.lean, nod: -q.nod, twist: -q.twist, yaw: -q.yaw, look: -q.look, hip: -q.hip, la: q.ra, lf: q.rf, ra: q.la, rf: q.lf, lx: -q.rx, ly: q.ry, lz: q.rz, rx: -q.lx, ry: q.ly, rz: q.lz, lv: q.rv, rv: q.lv, lq: q.rq, rq: q.lq, lo: q.ro, lu: q.ru, lt: q.rt, le: q.re, ro: q.lo, ru: q.lu, rt: q.lt, re: q.le };
}

const LEN = 8;
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * v * (v * (v * 6 - 15) + 10); };
const mod = (v: number, n: number) => ((v % n) + n) % n;
/** How long each kind of move takes to get from one shape to the next, in counts. Short is sharp, long is flowing. */
export const SNAP: Record<Feel, number> = { power: 0.42, cute: 0.5, cool: 0.62, elegant: 1 };
/** How deep the knees give on every beat, in points. */
const GIVE: Record<Feel, number> = { power: 17, cute: 12, cool: 15, elegant: 7 };
/** A body moves from the middle outwards: the chest first, then the elbows, then the hands, and the head last. In counts. */
const LAG = { body: -0.04, elbow: 0, hand: 0.05, head: 0.1 };

/** The keys around a moment, however often the move has come round. Every second time is mirrored. */
function around(m: Move, b: number, flip: boolean): { p: Pose; q: Pose; n: Pose; f: number; gap: number } {
  const ks = m.keys;
  const round = Math.floor(b / LEN);
  const at = b - round * LEN;
  let i = ks.length - 1;
  while (i >= 0 && ks[i]!.t > at + 1e-9) i--;
  const get = (j: number) => {
    const r = round + Math.floor(j / ks.length);
    const k = ks[mod(j, ks.length)]!;
    return { t: k.t + r * LEN, q: (mod(r, 2) === 1) !== flip ? swap(k.q) : k.q };
  };
  const [a, c, d] = [get(i - 1), get(i), get(i + 1)];
  return { p: a.q, q: c.q, n: d.q, f: b - c.t, gap: d.t - c.t };
}
/** How far along the way to the next shape: wait, go, arrive on the beat. */
const going = (f: number, gap: number, snap: number) => { const go = Math.min(gap, snap); return f <= gap - go ? 0 : smooth((f - gap + go) / go); };
/** What is left of a hit just after it lands: a small bounce past the shape and back. */
const ring = (f: number, feel: Feel) => (feel === "elegant" ? 0 : Math.exp(-f * 7) * Math.sin(f * 15) * (feel === "power" ? 0.13 : 0.09));

const BODIES = ["lean", "twist", "bow", "hip", "y"] as const;
const HEADS = ["nod", "look", "tip"] as const;
const GRIPS = ["grip", "lv", "rv", "lq", "rq"] as const;
/** A hand swings round the shoulder on a curve, and never through the face. */
function swing(p: Hand, a: Hand, b: Hand, u: number, r: number): Hand {
  const mix = (i: 0 | 1 | 2 | 3) => a[i] + (b[i] - a[i]) * u + (a[i] - p[i]) * r * (1 - u);
  const size = (v: Hand) => Math.hypot(v[0], v[1], v[2]);
  const [la, lb] = [size(a), size(b)];
  const apart = (1 - (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb)) / 2;
  const bulge = Math.sin(Math.PI * u) * apart;
  let [o, h, t] = [mix(0) + bulge * 0.42, mix(1), mix(2) + bulge * 0.34];
  const [want, have] = [la + (lb - la) * u, Math.max(0.05, Math.hypot(o, h, t))];
  const k = 1 + (Math.max(0.42, want) / have - 1) * Math.min(1, bulge * 4);
  o *= k; h *= k; t *= k;
  // The head: anything closer goes round it on the outside
  const [dx, dy] = [(o + 0.32) / 0.5, (h - 0.52) / 0.5];
  const near = 1 - Math.hypot(dx, dy);
  if (near > 0 && t > -0.3) { o += near * 0.55; t += near * 0.16; }
  return [o, h, t, mix(3)];
}
/** Where one foot is: planted, or on its way so that it lands on the count. */
function foot(m: Move, b: number, right: boolean, flip: boolean): { x: number; z: number; up: number } {
  const list = walkAt(m, b, flip).filter((s) => s.r === right);
  let i = list.findIndex((s) => s.t > b) - 1;
  if (i < 0) i = 0;
  const [a, n] = [list[i]!, list[i + 1] ?? list[i]!];
  const far = Math.hypot(n.x - a.x, n.z - a.z);
  const go = Math.min(0.46, Math.max(0.2, n.t - a.t));
  const u = n === a || far < 1 ? 0 : Math.max(0, Math.min(1, (b - n.t + go) / go));
  const e = smooth(u);
  // A foot that only touches keeps its heel up
  const heel = a.w ? 0 : 7 * Math.min(1, (b - a.t) / 0.15) * (1 - u);
  return { x: a.x + (n.x - a.x) * e, z: a.z + (n.z - a.z) * e, up: Math.sin(Math.PI * u) * Math.min(26, 7 + far * 0.2) + heel };
}
/** The steps from a little before `b` to a little after, in order. */
function walkAt(m: Move, b: number, flip: boolean): Step[] {
  const out: Step[] = [];
  const bar = Math.floor(b / 4);
  for (let k = bar - 1; k <= bar + 1; k++) {
    const way = (mod(Math.floor(k / 2), 2) === 1) !== flip;
    for (const s of WALKS[m.feet[mod(k, 2)]!]!) out.push(way ? { ...s, t: s.t + k * 4, r: !s.r, x: -s.x } : { ...s, t: s.t + k * 4 });
  }
  return out;
}
/** Which leg carries the weight: 0 is all on the viewer's left, 1 all on the right. It rolls over just as the step lands. */
function weight(m: Move, b: number, flip: boolean): number {
  const list = walkAt(m, b, flip).filter((s) => s.w);
  let v = list[0]!.r ? 1 : 0;
  for (const s of list) {
    if (s.t > b + 0.3) break;
    v += ((s.r ? 1 : 0) - v) * smooth((b - s.t + 0.3) / 0.62);
  }
  return v;
}
export type Count = { m: Move; i: number; flip: boolean; /** Turned this far towards someone, and how much of the move's own looking around is left. */ yaw?: number; eyes?: number; look?: number };
export const count = (m: Move, i: number, flip = false): Count => ({ m, i, flip });

/** One move at any moment, everything carried by the legs. */
function moment(m: Move, b: number, flip: boolean): Pose {
  const out: Pose = { ...REST, arms: 1 };
  const snap = SNAP[m.feel];
  const body = around(m, b - LAG.body, flip);
  const ub = going(body.f, body.gap, Math.max(0.6, snap));
  for (const k of BODIES) out[k] = body.q[k] + (body.n[k] - body.q[k]) * ub + (body.q[k] - body.p[k]) * ring(body.f, m.feel);
  // Turns run through at an even pace
  const next = body.n.yaw + Math.round((body.q.yaw - body.n.yaw) / 360) * 360;
  out.yaw = body.q.yaw + (Math.abs(body.n.yaw - body.q.yaw) > 200 ? next - body.q.yaw : body.n.yaw - body.q.yaw) * Math.min(1, body.f / body.gap);
  const head = around(m, b - LAG.head, flip);
  const uh = going(head.f, head.gap, Math.max(0.6, snap));
  for (const k of HEADS) out[k] = head.q[k] + (head.n[k] - head.q[k]) * uh;
  const hand = around(m, b - LAG.hand, flip);
  const u = going(hand.f, hand.gap, snap);
  for (const k of GRIPS) out[k] = hand.q[k] + (hand.n[k] - hand.q[k]) * u;
  const r = ring(hand.f, m.feel);
  const L = (q: Pose): Hand => [q.lo, q.lu, q.lt, q.le];
  const R = (q: Pose): Hand => [q.ro, q.ru, q.rt, q.re];
  [out.lo, out.lu, out.lt, out.le] = swing(L(hand.p), L(hand.q), L(hand.n), u, r);
  [out.ro, out.ru, out.rt, out.re] = swing(R(hand.p), R(hand.q), R(hand.n), u, r);

  // Legs: the hips sit over whichever foot carries the weight
  const [fl, fr] = [foot(m, b, false, flip), foot(m, b, true, flip)];
  const w = weight(m, b, flip);
  const full = 0.5 + (w - 0.5) * 0.74;
  out.lx = fl.x; out.rx = fr.x; out.lz = fl.z; out.rz = fr.z; out.ly = -fl.up; out.ry = -fr.up;
  out.x += fl.x + (fr.x - fl.x) * full;
  const wide = Math.abs(fr.x - fl.x);
  const give = GIVE[m.feel];
  // Down on the beat, up between, and lower when the feet are far apart
  const low = 0.5 + 0.5 * Math.cos(b * Math.PI * 2 + 0.25);
  out.y += 3 + give * (0.25 + 0.95 * low) + Math.max(0, wide - 60) * 0.26;
  const side = (w - 0.5) * 2;
  const calm = m.feel === "elegant" ? 0.6 : 1;
  out.hip += side * 5 * calm;
  out.lean += side * -4.4 * calm;
  out.yaw += side * 7 * calm;
  out.look -= side * 6 * calm;
  // Going round takes quick little steps, one foot after the other
  const spin = Math.min(1, Math.abs(Math.abs(body.n.yaw - body.q.yaw) > 200 ? next - body.q.yaw : body.n.yaw - body.q.yaw) / body.gap / 80);
  out.ly -= spin * 20 * Math.max(0, Math.sin(b * Math.PI * 2));
  out.ry -= spin * 20 * Math.max(0, -Math.sin(b * Math.PI * 2));
  // Planted feet stay where they are while the body turns a little over them; in a full turn they go round with it
  const small = 1 - smooth((Math.abs(out.yaw - Math.round(out.yaw / 360) * 360) - 40) / 50);
  const [sn, cs] = [Math.sin((out.yaw * Math.PI * small) / 180), Math.cos((out.yaw * Math.PI * small) / 180)];
  [out.lx, out.lz] = [out.lx * cs - out.lz * sn, out.lz * cs + out.lx * sn];
  [out.rx, out.rz] = [out.rx * cs - out.rz * sn, out.rz * cs + out.rx * sn];
  // The chest answers: it turns with the hand that reaches and drops a little on every beat
  out.twist += (out.lt - out.rt) * 9 + side * 3.5 * calm + Math.sin(b * Math.PI) * 4 * calm;
  out.lean += (out.lu - out.ru) * 3.2;
  out.bow += low * 5.5 * calm;
  out.tip += (0.5 + 0.5 * Math.cos((b - 0.14) * Math.PI * 2)) * 3.4 * calm - 1;
  out.nod += side * 2.4 * calm;
  // Shoulders and elbows keep a little of the bounce too
  const bob = (low - 0.5) * 0.05 * calm;
  out.lu -= bob; out.ru -= bob;
  return out;
}
/** Dance whatever `at` asks for on each count, and run one move into the next. */
export function through(at: (i: number) => Count, b: number): Pose {
  const i = Math.floor(b);
  const f = b - i;
  const one = (c: Count, i0: number): Pose => {
    const q = moment(c.m, c.i + (b - i0), c.flip);
    q.look = q.look * (c.eyes ?? 1) + (c.look ?? 0);
    q.yaw += c.yaw ?? 0;
    return q;
  };
  const [a, n] = [at(i), at(i + 1)];
  const same = a.m === n.m && a.flip === n.flip && n.i === a.i + 1 && (a.yaw ?? 0) === (n.yaw ?? 0);
  const q = one(a, i);
  if (same || f < 0.35) return q;
  const to = one(n, i + 1);
  const u = smooth((f - 0.35) / 0.65);
  to.yaw += Math.round((q.yaw - to.yaw) / 360) * 360;
  const out = { ...q };
  for (const k of Object.keys(q) as (keyof Pose)[]) out[k] = q[k] + (to[k] - q[k]) * u;
  const up = Math.sin(Math.PI * u);
  out.ly -= up * Math.min(18, Math.hypot(q.lx - to.lx, q.lz - to.lz) * 0.25);
  out.ry -= up * Math.min(18, Math.hypot(q.rx - to.rx, q.rz - to.rz) * 0.25);
  return out;
}
