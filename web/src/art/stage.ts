// Puts an act on a stage: dancers, a band with its instruments, one singer in the light, and the fans in front.
import { castReady, people, photo, waiting } from "./cast.ts";
import { crowd } from "./crowd.ts";
import type { Stick } from "./goods.ts";
import { alpha, type C2, dark, light, lin, puff } from "./kit.ts";
import { type Mood, type Pose, REST } from "./look.ts";
import type { Figure, Person } from "./people.ts";
import { blend, count, idle, MOVES, posed, singing, slots, steps, travel } from "./pose.ts";
import { puppet, swayed } from "./puppet.ts";
import type { Point } from "../game/take.ts";
import { darkScene, floorOf, scene, type Scene } from "./scenes.ts";

export type Role = "dance" | "mic" | "guitar" | "bass" | "keys" | "drums";
export type Show = {
  cast: Person[]; roles: Role[]; c1: string; c2: string; name: string; where: Scene; seed: number; fans: number; moves: number[];
  /** Who sings at this moment, by place in `cast`. */
  sings: number[]; heat: number; stick?: Stick;
  /** Room to leave above everyone, as a part of the height. */
  head?: number;
  /** A line-up for each eight beats, when somebody made up a dance for them. */
  forms?: number[];
  /** Who follows a finger and where it is, by place in `cast`. */
  led?: (Point | undefined)[];
  /** Who is being led right now, shown with a ring of light on the floor. */
  ring?: number[];
};
/** Points to a metre: a person is about 660 points tall. */
export const METRE = 400;

const STRUM: Partial<Pose> = { arms: 1, lo: -0.1, lu: -0.68, lt: 0.46, le: 0.3, ro: 0.5, ru: -0.42, rt: 0.5, re: 0.12, grip: 0.7, lx: -34, rx: 34, rz: 12 };
/** Playing and singing along, each with a small life of their own. */
export function playing(role: Role, id: number, b: number, t: number): Pose {
  const hit = (n: number, o = 0) => Math.max(0, Math.cos(((b * n + o) % 1) * Math.PI * 2)) ** 2;
  const sway = Math.sin((b * Math.PI) / 2 + id);
  if (role === "guitar" || role === "bass") {
    const s = Math.sin(b * Math.PI * 2) * (role === "bass" ? 0.03 : 0.07);
    return { ...REST, ...STRUM, lu: -0.66 + s, lo: -0.1 + s * 0.3, ro: 0.5 - ((Math.floor(b / 4) * 7 + id) % 3) * 0.05, ru: -0.42 - ((Math.floor(b / 4) * 5 + id) % 3) * 0.03, y: Math.abs(Math.sin(b * Math.PI)) * 4, x: sway * 6, hip: sway * 2.4, lean: sway * 1.6, nod: hit(1) * 5, look: sway * 9, yaw: 6 + sway * 7, rx: 34, ry: hit(1) > 0.5 ? -4 : 0 };
  }
  if (role === "drums") return { ...REST, arms: 1, lo: 0.3, lu: -0.34 + hit(2) * 0.3, lt: 0.72, le: 0.55, ro: 0.22 + (Math.floor(b) % 4 === 3 ? 0.25 : 0), ru: -0.32 + hit(1, 0.5) * 0.42, rt: 0.72, re: 0.55, grip: 0.95, nod: hit(1) * 7, look: sway * 10, x: sway * 5, y: hit(1) * 5 };
  if (role === "keys") return { ...REST, arms: 1, lo: -0.02 + Math.sin(b * 1.3 + id) * 0.08, lu: -0.62 + hit(1) * 0.03, lt: 0.6, le: 0.35, ro: 0.02 + Math.sin(b * 0.9) * 0.1, ru: -0.62 + hit(2) * 0.03, rt: 0.6, re: 0.35, grip: 0.35, nod: 4 + hit(1) * 4, look: sway * 9, x: sway * 8, hip: sway * 3, lean: sway * 2 };
  return singing(id, b, 0.8, t);
}
function keyboard(x: C2, px: number, py: number, s: number, c: string) {
  const [w, y] = [0.98 * s, py - 0.93 * s];
  x.strokeStyle = "#2a2333"; x.lineWidth = 0.032 * s; x.lineCap = "round";
  for (const k of [-1, 1]) { x.beginPath(); x.moveTo(px - k * w * 0.34, y + 0.08 * s); x.lineTo(px + k * w * 0.34, py + 0.02 * s); x.stroke(); }
  x.fillStyle = dark(c, 0.3); x.beginPath(); x.roundRect(px - w / 2, y, w, 0.13 * s, 0.03 * s); x.fill();
  x.fillStyle = c; x.beginPath(); x.roundRect(px - w / 2, y - 0.045 * s, w, 0.115 * s, 0.03 * s); x.fill();
  x.fillStyle = "#fffaf0"; x.fillRect(px - w * 0.45, y - 0.032 * s, w * 0.9, 0.034 * s);
  x.fillStyle = "#2a2333"; for (let i = 0; i < 26; i++) if (![2, 6].includes(i % 7)) x.fillRect(px - w * 0.45 + ((i + 0.72) * w * 0.9) / 27, y - 0.032 * s, w * 0.016, 0.02 * s);
}
function drums(x: C2, px: number, py: number, s: number, c: string, name: string, b: number) {
  const hit = Math.max(0, 1 - (b % 1) * 3);
  const drum = (cx: number, cy: number, r: number, d: number) => { x.fillStyle = lin(x, cx - r, 0, cx + r, 0, [[0, dark(c, 0.35)], [0.35, light(c, 0.2)], [1, dark(c, 0.3)]]); x.fillRect(cx - r, cy, r * 2, d); x.beginPath(); x.ellipse(cx, cy + d, r, r * 0.3, 0, 0, 7); x.fill(); x.fillStyle = "#fffaf0"; x.beginPath(); x.ellipse(cx, cy, r, r * 0.3, 0, 0, 7); x.fill(); x.strokeStyle = "#d8d3de"; x.lineWidth = 0.014 * s; x.stroke(); };
  const plate = (cx: number, cy: number, r: number, tilt: number) => { x.strokeStyle = "#8f8a9c"; x.lineWidth = 0.014 * s; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + (cx - px) * 0.12, py); x.stroke(); x.save(); x.translate(cx, cy); x.rotate(tilt + hit * 0.05); x.fillStyle = lin(x, -r, 0, r, 0, [[0, "#b98a2e"], [0.4, "#ffe49a"], [1, "#c89a3e"]]); x.beginPath(); x.ellipse(0, 0, r, r * 0.2, 0, 0, 7); x.fill(); x.restore(); };
  plate(px - 0.72 * s, py - 1.12 * s, 0.24 * s, -0.12);
  plate(px + 0.72 * s, py - 1.16 * s, 0.26 * s, 0.14);
  drum(px - 0.52 * s, py - 0.62 * s, 0.19 * s, 0.16 * s);
  drum(px + 0.54 * s, py - 0.56 * s, 0.23 * s, 0.34 * s);
  drum(px - 0.2 * s, py - 0.78 * s, 0.155 * s, 0.17 * s);
  drum(px + 0.2 * s, py - 0.78 * s, 0.165 * s, 0.18 * s);
  const r = 0.32 * s;
  x.fillStyle = dark(c, 0.25); x.beginPath(); x.arc(px, py - r, r * 1.04, 0, 7); x.fill();
  x.fillStyle = "#fffaf0"; x.beginPath(); x.arc(px, py - r, r * (0.92 + hit * 0.02), 0, 7); x.fill();
  x.strokeStyle = c; x.lineWidth = 0.03 * s; x.stroke();
  x.fillStyle = "#2a2333"; x.textAlign = "center"; x.textBaseline = "middle"; label(x, name, px, py - r, r * 1.5, r * 0.5);
}
/** Write a name as big as fits. */
export function label(x: C2, text: string, cx: number, cy: number, w: number, size: number) {
  x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `900 ${size}px Fraunces, Georgia, serif`;
  const k = Math.min(1, w / Math.max(1, x.measureText(text).width));
  x.font = `900 ${size * k}px Fraunces, Georgia, serif`;
  x.fillText(text, cx, cy);
}
/** How far back each of a band's front line stands, for every line-up. */
const LINES = [[0, 0, 0, 0], [0, 90, 90, 150], [40, 0, 110, 40], [120, 0, 0, 120], [0, 110, 0, 110], [110, 30, 0, 80]];
/** Where each one stands: x across, z back. */
function spots(roles: Role[], beat: number, made?: number[]): [number, number][] {
  const n = roles.length;
  if (!roles.some((r) => r === "drums" || r === "keys" || r === "bass" || r === "guitar") || n === 1) {
    if (n === 1) return [[0, 0]];
    const forms = made ?? [1, 0, 2, 5, 1, 4];
    const long = made ? 8 : 16;
    const k = Math.floor(Math.max(0, beat) / long);
    const f = Math.max(0, beat) - k * long;
    const turn = (v: number) => { const p = slots(forms[v % forms.length]!, n); const go = made ? Math.floor(v / 2) : v; return p.map((_, i) => p[(i + go) % n]!); };
    const [a, b] = [turn(Math.max(0, k - 1)), turn(k)];
    const u = k === 0 ? 1 : Math.min(1, f / 3);
    const e = u * u * (3 - 2 * u);
    return a.map(([x0, z0], i) => [x0 + (b[i]![0] - x0) * e, z0 + (b[i]![1] - z0) * e]);
  }
  const front = roles.map((r, i) => [r, i] as const).filter(([r]) => r !== "drums" && r !== "keys");
  const out: [number, number][] = roles.map(() => [0, 0]);
  front.sort((a, b) => Number(b[0] === "mic") - Number(a[0] === "mic"));
  const wide = front.length > 3 ? 190 : 255;
  front.forEach(([, i], k) => { const p = front.length % 2 ? (k % 2 ? -1 : 1) * Math.ceil(k / 2) : (k % 2 ? 1 : -1) * (Math.floor(k / 2) + 0.5); out[i] = [p * wide, k ? 36 : 0]; });
  // With a made-up dance, the front line of a band steps forward and back together
  if (made && front.length > 1) {
    const k = Math.floor(Math.max(0, beat) / 8);
    const u = k === 0 ? 1 : Math.min(1, (Math.max(0, beat) - k * 8) / 3);
    const line = (v: number, j: number) => LINES[made[v % made.length]! % LINES.length]![j % 4]!;
    front.forEach(([, i], j) => { const [z0, z1] = [line(Math.max(0, k - 1), j), line(k, j)]; out[i]![1] = z0 + (z1 - z0) * u * u * (3 - 2 * u); });
  }
  const [d, y] = [roles.indexOf("drums"), roles.indexOf("keys")];
  if (d >= 0) out[d] = [y >= 0 || front.length % 2 ? 130 : 0, 430];
  if (y >= 0) out[y] = [d >= 0 ? -330 : front.length % 2 ? 180 : 0, d >= 0 ? 330 : 360];
  if (d >= 0 && y >= 0) out[d] = [140, 430];
  return out;
}
const blinks = (t: number, i: number) => (t + 0.3 + i * 1.37) % 3.7 < 0.1;
/** One frame of a performance. `beat` counts from the start of the song. */
export function perform(x: C2, o: Show, w: number, h: number, dpr: number, t: number, beat: number) {
  const b = beat < 0 ? 0 : beat;
  scene(x, o.where, w, h, o.c1, o.c2, o.seed);
  const night = darkScene(o.where) || o.where === "festival";
  if (["arena", "tv", "festival"].includes(o.where)) {
    const f = h * floorOf(o.where);
    x.fillStyle = o.where === "tv" ? "#2a2145" : "#ffffff";
    if (o.where === "arena") { x.globalAlpha = 0.75 + 0.25 * Math.max(0, 1 - (b % 1) * 2); label(x, o.name, w / 2, h * 0.04 + f * 0.13, Math.min(w * 0.7, f * 1.6), f * 0.15); x.globalAlpha = 1; } else label(x, o.name, w / 2, f * 0.1 + h * 0.012, w * 0.7, f * 0.1);
  }
  const at = spots(o.roles, b, o.forms);
  // Whoever follows a finger also walks a little that way
  const walks = (i: number) => o.roles[i] !== "drums" && o.roles[i] !== "keys";
  at.forEach((p, i) => { const f = o.led?.[i]; if (f && walks(i)) at[i] = [p[0] + f.x * f.on * 70, p[1]]; });
  const deep = Math.max(...at.map((p) => p[1]));
  const half = Math.max(...spots(o.roles, b, o.forms).map((p) => Math.abs(p[0]))) + (o.roles.length === 1 ? 210 : 175) + (o.led && o.led.length > 1 ? 50 : 0);
  const packed = o.fans > 0;
  let base = h * (packed ? 0.88 : 0.94);
  const s = Math.min(w / (half * 2), (base - h * (0.1 + (o.head ?? 0) * 0.8)) / (745 + deep * 0.3));
  if (h > w * 1.25) base -= Math.max(0, (base - h * (0.16 + (o.head ?? 0)) - (745 + deep * 0.4) * s) * 0.32);
  const rise = Math.max(0.3, Math.min(0.62, (base - h * (floorOf(o.where) - 0.02)) / s / Math.max(1, deep)));
  const spread = Math.max(1, Math.min(1.5, (w / 2 / s - 175) / Math.max(1, half - 175)));
  const place = at.map(([px, z], i) => ({ i, z, k: s * (1 - z * 0.00026), px: w / 2 + px * s * spread, py: base - z * s * rise }));
  // Beams of light that swing over the stage
  for (let i = 0; i < 6; i++) {
    const a = Math.sin(t * 0.8 + i * 1.3) * 0.36;
    const px = (w * (i + 0.5)) / 6;
    const c = i % 3 === 2 ? "#ffd166" : i % 2 ? o.c1 : o.c2;
    x.fillStyle = lin(x, px, 0, px + Math.sin(a) * h, h, [[0, alpha(light(c, 0.55), (night ? 0.42 : 0.2) + o.heat * 0.14)], [1, alpha(light(c, 0.6), 0)]]);
    x.beginPath(); x.moveTo(px - 3, 0); x.lineTo(px + 3, 0); x.lineTo(px + Math.sin(a) * h + w * 0.07, h * 0.92); x.lineTo(px + Math.sin(a) * h - w * 0.07, h * 0.92); x.fill();
  }
  // The light follows whoever sings
  for (const { i, k, px, py } of place) if (o.sings.includes(i) && o.cast.length > 1) {
    const from = w / 2 + (px - w / 2) * 0.35;
    x.fillStyle = lin(x, from, 0, px, py, [[0, "rgba(255,253,242,0.5)"], [0.75, "rgba(255,246,220,0.24)"], [1, "rgba(255,246,220,0.1)"]]);
    x.beginPath(); x.moveTo(from - 6, 0); x.lineTo(from + 6, 0); x.lineTo(px + 165 * k, py); x.ellipse(px, py, 165 * k, 42 * k, 0, 0, Math.PI); x.fill();
    x.fillStyle = "rgba(255,251,234,0.5)"; x.beginPath(); x.ellipse(px, py, 165 * k, 42 * k, 0, 0, 7); x.fill();
  }
  if (!castReady()) return waiting(x, w, h);
  for (const { i, k, px, py } of place) if (o.ring?.includes(i)) { x.strokeStyle = "#ffc53d"; x.lineWidth = Math.max(2, 9 * k); x.beginPath(); x.ellipse(px, py, 120 * k, 31 * k, 0, 0, 7); x.stroke(); }
  const figure = ({ i, k, px, py, z }: (typeof place)[number]): Figure => {
    puff(x, px, py, 84 * k, 17 * k, "#24123a", 0.42);
    const [d, role] = [o.cast[i]!, o.roles[i]!];
    const sing = o.sings.includes(i);
    let pose: Pose;
    const dancing = () => steps((n) => count(MOVES[o.moves[Math.floor(Math.max(0, n) / 8) % o.moves.length]!]!, Math.max(0, n) % 8, Math.floor(Math.max(0, n) / 8) % 2 > 0), b);
    if (role !== "dance") {
      pose = playing(role, d.id, b, t);
      // A band's steps: the hands keep playing, and the body and feet dance
      if (o.forms && role === "mic") pose = blend(pose, dancing(), 0.6);
      else if (o.forms && role !== "drums" && role !== "keys") { const q = dancing(); pose = { ...blend(pose, { ...pose, x: q.x, y: q.y, lean: q.lean, hip: q.hip, twist: q.twist, lx: q.lx, ly: q.ly, lz: q.lz, rx: q.rx, ry: q.ry, rz: q.rz }, 0.75) }; }
    } else {
      pose = dancing();
      if (sing && o.cast.length > 1) pose = blend(pose, singing(d.id, b, 0.9, t), 0.45);
      if (o.cast.length > 1) { const long = o.forms ? 8 : 16; if (b > long && b % long < 3) { const p = spots(o.roles, b + 0.12, o.forms)[i]!; const q = at[i]!; pose = travel(pose, (p[0] - q[0]) * 14, (p[1] - q[1]) * 14, t, d.id); } }
    }
    const f = o.led?.[i];
    if (f && f.on > 0.01) pose = role === "dance" || role === "mic" ? travel(blend(pose, puppet(f, b), Math.min(1, f.on)), f.vx * 60 * f.on, 0, t, d.id) : swayed(pose, f);
    void z;
    return { d, x: px, y: py, s: METRE * k, pose, sure: b > 0.5, mood: sing ? (beat % 1 < 0.7 ? "sing" : "smile") : blinks(t, i) ? "blink" : beat % 16 > 14 ? "joy" : "smile", prop: role === "guitar" || role === "bass" ? role : undefined, propC: woodOf(role) };
  };
  const back = place.filter(({ i }) => o.roles[i] === "drums" || o.roles[i] === "keys").sort((a, b2) => b2.z - a.z);
  for (const p of back) {
    people(x, w, h, dpr, [figure(p)], t);
    if (o.roles[p.i] === "drums") drums(x, p.px, p.py + 40 * p.k, METRE * p.k, o.c1, o.name, b);
    else keyboard(x, p.px, p.py + 24 * p.k, METRE * p.k, o.c2);
  }
  const front = place.filter((p) => !back.includes(p)).sort((a, b2) => b2.z - a.z).map(figure);
  if (front.length) people(x, w, h, dpr, front, t);
  if (o.heat > 0.5) for (let i = 0; i < 26; i++) { x.fillStyle = [o.c1, o.c2, "#ffd166", "#ffffff"][i % 4]!; x.save(); x.translate((i * 97 + Math.sin(t + i) * 20) % w, (t * (50 + (i % 5) * 14) + i * 71) % h); x.rotate(t * 2 + i); x.fillRect(-3, -2, 7, 4); x.restore(); }
  if (packed) crowd(x, w, h, dpr, t, b || t * 1.4, { size: Math.max(64, Math.min(140, METRE * s * 0.68)), full: o.fans, loud: o.heat, light: o.stick, drop: 0.62 });
}
/** A guitar and a bass keep their colour wherever you see them. */
const woodOf = (role?: Role) => (role === "bass" ? "#3f7f9c" : "#c9803f");
/** A posed picture of everyone, on whatever is already painted. */
export function lineup(x: C2, cast: Person[], w: number, h: number, dpr: number, t = 0, mood: Mood = "smile", foot = 0.96, roles?: Role[]) {
  if (!cast.length) return;
  if (!castReady()) return waiting(x, w, h);
  const pos = slots(cast.length > 4 ? 5 : 6, cast.length);
  const deep = Math.max(...pos.map((p) => p[1]));
  const half = Math.max(...pos.map((p) => Math.abs(p[0]))) + 128;
  const s = Math.min(w / (half * 2), (h * foot) / (745 + deep * 0.6));
  const wide = Math.max(1, Math.min(1.4, (w / 2 / s - 128) / Math.max(1, half - 128)));
  const base = h * foot - Math.max(0, h * foot - (745 + deep * 0.6) * s) * 0.35;
  const list = pos.map((p, i) => ({ p, i })).sort((a, b) => b.p[1] - a.p[1]).map(({ p, i }) => {
    const k = s * (1 - p[1] * 0.0006);
    const [px, py] = [w / 2 + p[0] * s * wide, base - p[1] * s * 0.6];
    puff(x, px, py, 74 * k, 14 * k, "#24123a", 0.38);
    const role = roles?.[i];
    const held = role === "guitar" || role === "bass" ? role : undefined;
    return { d: cast[i]!, x: px, y: py, s: METRE * k, pose: held ? { ...playing(held, cast[i]!.id, 0, t), nod: 2 } : cast.length > 1 ? posed(cast[i]!.id, i + 2, t) : idle(t, cast[i]!.id % 5), mood: blinks(t, i) && t ? "blink" as Mood : mood, still: !t, prop: held, propC: woodOf(held) };
  });
  people(x, w, h, dpr, list, t);
}
/** One person, head to toe, doing something. */
export function solo(x: C2, d: Person, w: number, h: number, dpr: number, t: number, pose: Pose, mood: Mood = "smile", foot = 0.94, prop?: "guitar" | "bass") {
  if (!castReady()) return waiting(x, w, h);
  const s = Math.min(w / 1.15, (h * foot) / 1.9);
  puff(x, w / 2, h * foot, 0.2 * s, 0.045 * s, "#24123a", 0.4);
  people(x, w, h, dpr, [{ d, x: w / 2, y: h * foot, s, pose, mood: mood === "smile" && blinks(t, d.id) ? "blink" : mood, prop, propC: woodOf(prop) }], t);
}
/** Head and shoulders, for cards and faces. */
export function portrait(x: C2, d: Person, w: number, h: number, dpr: number, mood: Mood = "smile", zoom = 1) {
  if (!castReady()) return;
  const s = Math.min(w / 0.44, h / 0.48) * zoom;
  const eyes = (d.look.man ? 1.6 : 1.47) * d.look.tall;
  photo(x, w, h, dpr, { d, x: w / 2, y: h * 0.49 + eyes * s, s, pose: { ...REST, look: ((d.id * 7) % 5) * 4 - 8, yaw: ((d.id * 7) % 5) * 4 - 8, nod: ((d.id * 3) % 5) - 2 }, mood });
}
