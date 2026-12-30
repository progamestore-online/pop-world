// The tailor's room: turns the loose stock pieces into clean sleeves and jackets.
import type { V3 } from "./gl.ts";

export type Piece = { pos: Float32Array<ArrayBuffer>; nor: ArrayLike<number>; uv: Float32Array<ArrayBuffer>; idx: Uint16Array<ArrayBuffer>; jnt: ArrayLike<number>; wgt: ArrayLike<number>; runs: [string, number, number][] };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smooth normals from the shape itself, the same on both sides of a seam. */
function normals(pos: Float32Array, idx: Uint16Array): Int8Array {
  const key = (i: number) => `${Math.round(pos[i * 3]! * 4000)},${Math.round(pos[i * 3 + 1]! * 4000)},${Math.round(pos[i * 3 + 2]! * 4000)}`;
  const sum = new Map<string, V3>();
  const keys = Array.from({ length: pos.length / 3 }, (_, i) => key(i));
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [idx[f]! * 3, idx[f + 1]! * 3, idx[f + 2]! * 3];
    const e = [0, 1, 2].map((k) => pos[b + k]! - pos[a + k]!) as V3, g = [0, 1, 2].map((k) => pos[c + k]! - pos[a + k]!) as V3;
    const n: V3 = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    for (const v of [a, b, c]) {
      const s = sum.get(keys[v / 3]!) ?? [0, 0, 0];
      for (let k = 0; k < 3; k++) s[k]! += n[k]!;
      sum.set(keys[v / 3]!, s);
    }
  }
  const out = new Int8Array(pos.length);
  keys.forEach((k, i) => {
    const s = sum.get(k) ?? [0, 0, 1];
    const l = Math.hypot(...s) || 1;
    for (let j = 0; j < 3; j++) out[i * 3 + j] = (s[j]! / l) * 127;
  });
  return out;
}

/** Sleeves become even tubes that narrow to the wrist, with only a hint of the old folds. */
function sleeves(p: Piece, arm: V3[], wide: number, narrow: number, from: number, hands: Map<number, number>): Piece {
  const pos = p.pos.slice();
  const [a, b, c] = arm as [V3, V3, V3];
  const mid = (x: number): [number, number] => {
    const [l, r] = x < b[0] ? [a, b] : [b, c];
    const t = Math.max(0, Math.min(1, (x - l[0]) / (r[0] - l[0])));
    return [mix(l[1], r[1], t), mix(l[2], r[2], t)];
  };
  // The usual thickness at each place along the arm
  const bins = new Map<number, [number, number]>();
  const at = (x: number) => Math.round(x / 0.02);
  const each = (f: (i: number, x: number, y: number, z: number, r: number) => void) => {
    for (let i = 0; i < pos.length; i += 3) {
      const x = Math.abs(p.pos[i]!);
      if (x < from || p.pos[i + 1]! < a[1] - 0.17) continue;
      const [my, mz] = mid(x);
      const [y, z] = [p.pos[i + 1]! - my, p.pos[i + 2]! - mz];
      f(i, x, y, z, Math.hypot(y, z));
    }
  };
  each((_i, x, _y, _z, r) => { const n = bins.get(at(x)) ?? [0, 0]; bins.set(at(x), [n[0] + r, n[1] + 1]); });
  each((i, x, y, z, r) => {
    const n = bins.get(at(x))!;
    const usual = n[0] / n[1];
    const want = mix(wide, narrow, ease(a[0] + 0.06, c[0], x)) * mix(1, 0.84, ease(c[0] - 0.09, c[0] - 0.03, x)) * (1 + Math.max(-0.16, Math.min(0.16, (r / usual - 1) * 0.35)));
    const k = ease(from, from + 0.07, x);
    const s = mix(1, want / Math.max(r, 1e-4), k);
    const [my, mz] = mid(x);
    pos[i + 1] = my + y * s;
    pos[i + 2] = mz + z * s;
  });
  // The end of a sleeve follows the forearm, so it stays a neat tube when the hand turns
  return { ...p, pos, nor: normals(pos, p.idx), jnt: Array.from(p.jnt, (j) => hands.get(j) ?? j) };
}

/** Lets the cloth settle onto the shoulders and the base of the neck, so a round neckline lies flat instead of standing away. */
function settle(p: Piece, body: Piece, throat: number, near: number, far: number): Piece {
  const pos = p.pos.slice();
  const pts: number[] = [];
  for (let i = 0; i < body.pos.length; i += 3) if (body.pos[i + 1]! > throat - 0.17 && body.pos[i + 1]! < throat + 0.06 && Math.abs(body.pos[i]!) < 0.2) pts.push(i);
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i]!, pos[i + 1]!, pos[i + 2]!];
    const w = (1 - ease(near, far, Math.hypot(x, (z + 0.01) * 1.05))) * ease(throat - 0.13, throat - 0.05, y);
    if (w <= 0) continue;
    // How far it stands from the skin, by the few nearest places on it
    const best: [number, number][] = [];
    for (const j of pts) {
      const d = (body.pos[j]! - x) ** 2 + (body.pos[j + 1]! - y) ** 2 + (body.pos[j + 2]! - z) ** 2;
      if (best.length < 7) { best.push([d, j]); best.sort((a, b) => a[0] - b[0]); }
      else if (d < best[6]![0]) { best[6] = [d, j]; best.sort((a, b) => a[0] - b[0]); }
    }
    let [sum, off] = [0, 0];
    const n: V3 = [0, 0, 0];
    for (const [d, j] of best) {
      const m = [0, 1, 2].map((k) => body.nor[j + k]!) as V3;
      const l = Math.hypot(...m) || 1;
      const k = 1 / (d + 1e-5);
      sum += k;
      off += k * (((x - body.pos[j]!) * m[0] + (y - body.pos[j + 1]!) * m[1] + (z - body.pos[j + 2]!) * m[2]) / l);
      for (let q = 0; q < 3; q++) n[q]! += (k * m[q]!) / l;
    }
    const l = Math.hypot(...n) || 1;
    const go = Math.max(0, off / sum - 0.007) * w;
    for (let q = 0; q < 3; q++) pos[i + q]! -= (n[q]! / l) * go;
  }
  return { ...p, pos, nor: normals(pos, p.idx) };
}

/** Trims the width and depth of the body part. */
function trim(p: Piece, throat: number, x: number, z: number, edge: number): Piece {
  const pos = p.pos.slice();
  for (let i = 0; i < pos.length; i += 3) {
    const ax = Math.abs(pos[i]!), y = pos[i + 1]!;
    const k = (1 - ease(edge, edge + 0.07, ax)) * ease(throat - 0.02, throat - 0.13, y);
    if (y > throat - 0.02) continue;
    pos[i]! *= mix(1, x, k);
    pos[i + 2] = mix(pos[i + 2]!, 0.012 + (pos[i + 2]! - 0.012) * z, k);
  }
  return { ...p, pos, nor: normals(pos, p.idx) };
}

/**
 * The top of a garment: one smooth shell over the shoulders, from the neck down to the upper chest.
 * The stock cloth is torn and creased there, so this lies over it and gives every top a clean round neckline.
 */
function yoke(cloth: Piece, body: Piece, throat: number): Piece {
  const c: V3 = [0, throat - 0.12, -0.012];
  const [na, ne] = [48, 16];
  type Tri = { p: V3; u: V3; v: V3; i: number };
  const tris = (p: Piece): Tri[] => {
    const out: Tri[] = [];
    const run = p.runs.find((r) => r[0] === "cloth");
    const [from, many] = run ? [run[1], run[2]] : [0, p.idx.length];
    const at = (i: number): V3 => [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!];
    for (let f = from; f < from + many; f += 3) {
      const [a, b, d] = [at(p.idx[f]!), at(p.idx[f + 1]!), at(p.idx[f + 2]!)];
      if (Math.max(a[1], b[1], d[1]) < c[1] - 0.05 || Math.min(Math.abs(a[0]), Math.abs(b[0]), Math.abs(d[0])) > 0.24) continue;
      out.push({ p: a, u: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: [d[0] - a[0], d[1] - a[1], d[2] - a[2]], i: p.idx[f]! });
    }
    return out;
  };
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** The furthest place a line from the middle of the chest meets the piece. */
  const hit = (list: Tri[], d: V3): [number, number] => {
    let [far, who] = [0, -1];
    for (const t of list) {
      const h = cross(d, t.v), det = dot(t.u, h);
      if (Math.abs(det) < 1e-10) continue;
      const s: V3 = [c[0] - t.p[0], c[1] - t.p[1], c[2] - t.p[2]];
      const a = dot(s, h) / det;
      if (a < 0 || a > 1) continue;
      const q = cross(s, t.u), b = dot(d, q) / det;
      if (b < 0 || a + b > 1) continue;
      const k = dot(t.v, q) / det;
      if (k > far && k < 0.27) [far, who] = [k, t.i];
    }
    return [far, who];
  };
  const [tc, tb] = [tris(cloth), tris(body)];
  const dir = (r: number, a: number): V3 => {
    const [e, t] = [(0.3 + (r / ne) * 1.12), (a / na) * Math.PI * 2];
    return [Math.sin(t) * Math.cos(e), Math.sin(e), Math.cos(t) * Math.cos(e)];
  };
  const id = (r: number, a: number) => r * na + ((a + na) % na);
  const dist: number[] = [], under: number[] = [], who: [Piece, number][] = [];
  for (let r = 0; r <= ne; r++) for (let a = 0; a < na; a++) {
    const d = dir(r, a);
    const [o, i] = hit(tc, d), [s, j] = hit(tb, d);
    // Close to the neck it lies on the skin, further down it lies on the cloth
    const y = (n: number) => c[1] + d[1] * n;
    const line = throat - 0.426 * (d[2] * (s || o) + c[2]) + 1.3 * (d[0] * (s || o)) ** 2 - 0.0095;
    const low = ease(0, 0.055, line - y(s || o));
    const on = s && o ? mix(s + 0.005, Math.max(o, s + 0.005), low) : s ? s + 0.005 : o;
    dist.push(on);
    under.push(s);
    who.push(i >= 0 && (j < 0 || low > 0.5) ? [cloth, i] : j >= 0 ? [body, j] : [cloth, -1]);
  }
  // Holes take the mean of what is around them
  for (let n = 0; n < 40 && dist.some((d) => !d); n++) {
    const was = dist.slice(), whom = who.slice();
    for (let r = 0; r <= ne; r++) for (let a = 0; a < na; a++) if (!was[id(r, a)]) {
      const by = [id(r, a - 1), id(r, a + 1), ...(r ? [id(r - 1, a)] : []), ...(r < ne ? [id(r + 1, a)] : [])].filter((k) => was[k]);
      if (!by.length) continue;
      dist[id(r, a)] = by.reduce((m, k) => m + was[k]!, 0) / by.length;
      who[id(r, a)] = whom[by[0]!]!;
    }
  }
  // It moves with the same bones as the cloth, shared out softly so that no spot tears away from the next
  let pull = who.map(([p, i]) => {
    const m = new Map<number, number>();
    for (let q = 0; q < 4; q++) { const w = p.wgt[Math.max(0, i) * 4 + q]!; if (w) m.set(p.jnt[Math.max(0, i) * 4 + q]!, w / 255); }
    return m;
  });
  for (let n = 0; n < 7; n++) {
    const was = dist.slice(), held = pull;
    pull = held.map(() => new Map<number, number>());
    for (let r = 0; r <= ne; r++) for (let a = 0; a < na; a++) {
      const by = [id(r, a - 1), id(r, a + 1), id(Math.max(0, r - 1), a), id(Math.min(ne, r + 1), a)];
      dist[id(r, a)] = was[id(r, a)]! * 0.4 + by.reduce((m, k) => m + was[k]!, 0) * 0.15;
      const mine = pull[id(r, a)]!;
      for (const [k, f] of [[id(r, a), 0.4], ...by.map((b) => [b, 0.15])] as [number, number][]) for (const [j, w] of held[k]!) mine.set(j, (mine.get(j) ?? 0) + w * f);
    }
  }
  // Where the smoothing pulled it into the skin, it comes out again, together with what is around it
  let out = dist.map((d, k) => (under[k] ? Math.max(0, under[k]! + 0.005 - d) : 0));
  for (let n = 0; n < 4; n++) {
    const was = out;
    out = was.map((v, k) => {
      const [r, a] = [Math.floor(k / na), k % na];
      const by = [id(r, a - 1), id(r, a + 1), id(Math.max(0, r - 1), a), id(Math.min(ne, r + 1), a)].map((q) => was[q]!);
      return n < 2 ? Math.max(v, ...by.map((q) => q * 0.96)) : v * 0.4 + by.reduce((m, q) => m + q, 0) * 0.15;
    });
  }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], jnt: number[] = [], wgt: number[] = [];
  for (let r = 0; r <= ne; r++) for (let a = 0; a < na; a++) {
    const d = dir(r, a);
    // Its lower edge slips under the cloth, so no line shows where they meet
    const k = dist[id(r, a)]! + out[id(r, a)]! + mix(-0.007, 0.0035, ease(0, 3.2, r));
    pos.push(c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k);
    uv.push(a / na, r / ne);
    // Round the neck it follows the chest alone, so the neckline keeps its shape whatever the arms do
    const arms = ease(0.075, 0.155, Math.abs(d[0] * k));
    const held = new Map([...pull[id(r, a)]!].map(([j, w]) => [j, w * arms]));
    for (const [j, w] of pull[id(5, 0)]!) held.set(j, (held.get(j) ?? 0) + w * (1 - arms));
    const top = [...held].sort((m, n) => n[1] - m[1]).slice(0, 4);
    const all = top.reduce((n, q) => n + q[1], 0) || 1;
    for (let q = 0; q < 4; q++) { jnt.push(top[q]?.[0] ?? 0); wgt.push(Math.round(((top[q]?.[1] ?? 0) / all) * 255)); }
    if (r < ne) { const [w, x, y, z] = [id(r, a), id(r, a + 1), id(r + 1, a), id(r + 1, a + 1)]; idx.push(w, x, y, y, x, z); }
  }
  const [P, I] = [new Float32Array(pos), new Uint16Array(idx)];
  return { pos: P, nor: normals(P, I), uv: new Float32Array(uv), idx: I, jnt, wgt, runs: [["all", 0, idx.length]] };
}

/** A sheet of paper on the chest. It lies on the cloth under it, and bends with it only a little. */
function pinned(p: Piece, y0: number, half: number): Piece {
  const [nx, ny] = [8, 6];
  const tall = half * 0.72;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], jnt: number[] = [], wgt: number[] = [];
  const front: number[] = [];
  for (let i = 0; i < p.pos.length / 3; i++) if (p.pos[i * 3 + 2]! > 0.02 && Math.abs(p.pos[i * 3]!) < half + 0.05 && Math.abs(p.pos[i * 3 + 1]! - y0) < tall + 0.05) front.push(i);
  // Paper is stiff: one smooth curve over the chest, just clear of the highest fold
  const inside = front.filter((i) => Math.abs(p.pos[i * 3]!) < half + 0.01 && Math.abs(p.pos[i * 3 + 1]! - y0) < tall + 0.01);
  const at = (i: number) => [p.pos[i * 3]! ** 2, p.pos[i * 3 + 1]! - y0, p.pos[i * 3 + 2]!] as const;
  const mean = (f: (q: readonly [number, number, number]) => number) => inside.reduce((n, i) => n + f(at(i)), 0) / (inside.length || 1);
  const [mx, my, mz] = [mean((q) => q[0]), mean((q) => q[1]), mean((q) => q[2])];
  const round = Math.min(0, mean((q) => (q[0] - mx) * (q[2] - mz)) / (mean((q) => (q[0] - mx) ** 2) || 1));
  const lean = mean((q) => (q[1] - my) * (q[2] - mz)) / (mean((q) => (q[1] - my) ** 2) || 1);
  const lift = Math.max(0, ...inside.map((i) => { const q = at(i); return q[2] - (mz + round * (q[0] - mx) + lean * (q[1] - my)); }));
  // It moves with the middle of the chest, all in one piece
  const far = (i: number) => Math.hypot(p.pos[i * 3]!, p.pos[i * 3 + 1]! - y0);
  const near = front.reduce((n, i) => (far(i) < far(n) ? i : n), front[0] ?? 0);
  for (let r = 0; r <= ny; r++) for (let c = 0; c <= nx; c++) {
    const [x, y] = [(c / nx - 0.5) * 2 * half, y0 + (0.5 - r / ny) * 2 * tall];
    pos.push(x, y, mz + round * (x * x - mx) + lean * (y - y0 - my) + lift + 0.002);
    uv.push(c / nx, r / ny);
    for (let k = 0; k < 4; k++) { jnt.push(p.jnt[near * 4 + k]!); wgt.push(p.wgt[near * 4 + k]!); }
    if (r < ny && c < nx) { const a = r * (nx + 1) + c, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const [P, I] = [new Float32Array(pos), new Uint16Array(idx)];
  return { pos: P, nor: normals(P, I), uv: new Float32Array(uv), idx: I, jnt, wgt, runs: [["all", 0, idx.length]] };
}
/** New pieces cut from the old ones. */
export function tailor(sex: "girl" | "boy", joints: Record<string, V3>, get: (n: string) => Piece | undefined): Record<string, Piece> {
  const arm = [joints.leftUpperArm!, joints.leftLowerArm!, joints.leftHand!];
  const throat = joints.neck![1];
  const girl = sex === "girl";
  const bones = Object.keys(joints);
  const hands = new Map(["left", "right"].map((k) => [bones.indexOf(`${k}Hand`), bones.indexOf(`${k}LowerArm`)] as [number, number]));
  const out: Record<string, Piece> = {};
  const [dress, hoodie, skin] = [get("dress"), get("hoodie"), get("skin")];
  const flat = (p: Piece) => (skin ? settle(p, skin, throat, girl ? 0.07 : 0.08, girl ? 0.115 : 0.13) : p);
  if (dress) out.dress = girl ? sleeves(dress, arm, 0.058, 0.04, 0.16, hands) : sleeves(dress, arm, 0.07, 0.048, 0.19, hands);
  if (hoodie) {
    out.jacket = trim(girl ? sleeves(hoodie, arm, 0.05, 0.033, 0.14, hands) : sleeves(hoodie, arm, 0.061, 0.039, 0.17, hands), throat, girl ? 0.9 : 0.96, girl ? 0.92 : 0.95, girl ? 0.13 : 0.16);
    out.fitted = flat(trim(girl ? sleeves(hoodie, arm, 0.045, 0.029, 0.13, hands) : sleeves(hoodie, arm, 0.055, 0.037, 0.16, hands), throat, girl ? 0.8 : 0.88, girl ? 0.84 : 0.88, girl ? 0.13 : 0.16));
    out.loose = flat(out.jacket);
    out.tee = flat(hoodie);
  }
  if (skin) for (const n of ["fitted", "loose", "tee", "jacket"]) if (out[n]) out[`yoke-${n}`] = yoke(out[n]!, skin, throat);
  for (const [n, p] of [["fitted", out.fitted], ["jacket", out.jacket], ["hoodie", hoodie]] as const) if (p) out[`paper-${n}`] = pinned(p, throat - (girl ? 0.158 : 0.17), girl ? 0.062 : 0.07);
  return out;
}

/**
 * What a tailor adds on top of the plain cloth, drawn by the graphics chip. Q: waist, throat, half the body's width.
 * Z.x, the cut: 1 blazer, 2 bomber, 3 biker, 4 long coat, 5 denim, 6 band jacket, 7 tweed, 8 track top, 9 utility vest, 10 shirt and tie,
 * 11 satin shirt, 12 colour blocks, 13 skirt, 14 trousers, 15 knit, 16 plain top with a chain.
 * Z.y, the cloth: 1 rib, 2 denim, 3 satin, 4 leather, 5 tweed, 6 velvet. Z.z: gold or silver. Z.w: belt, or the skirt's pattern.
 */
export const DETAIL = `
uniform vec4 Q; uniform vec4 Z;
// How far below a round neckline this spot is, along the cloth
float brim(vec3 m){ vec3 g=vec3(-2.6*R.x,1.,.426); float e=R.y-Q.y+.426*R.z-1.3*R.x*R.x+.0095; return -e/max(.25,length(g-m*dot(g,m))); }
float gap(float cut,float open,float top){
 float v=(R.y-Q.x)/(Q.y-Q.x);
 if(cut<.5) return open*(.35+.65*smoothstep(top-.02,top-.25,R.y));
 if(cut<1.5||(cut>3.5&&cut<4.5)||cut>25.5) return Q.z*(v>.30?.03+.50*smoothstep(.30,1.02,v):.03+.5*max(0.,.02-v));
 if(cut>22.5&&cut<23.5) return open*(.35+1.05*smoothstep(.42,1.,v));
 if(cut>2.5&&cut<3.5) return open*(.55+.75*smoothstep(.1,1.,v));
 return open*(.75+.35*smoothstep(.5,1.,v));
}
float box(vec2 p,vec2 c,vec2 b){vec2 q=abs(p-c)-b;return max(q.x,q.y);}
float on(float e){return 1.-smoothstep(-.003,.003,e);}
float edge(float e,float w){return 1.-smoothstep(w*.5,w,abs(e));}
vec3 sewn(vec3 b,float ax,float cut,float d,vec3 M,inout float gloss){
 float k=floor(Z.x+.5),f=floor(Z.y+.5); float tall=Q.y-Q.x; float v=(R.y-Q.x)/tall; float x=ax/Q.z;
 bool arm=ax>.17&&R.y>.95; bool body=!arm; bool fr=R.z>0.&&body; float sl=arm?1.:0.;
 vec3 metal=(Z.z>0.5?vec3(.96,.76,.36):vec3(.86,.88,.93))*(.72+.4*d); vec2 p=vec2(ax,R.y);
 // Cloth
 if(f==1.) b*=.93+.09*sin((arm?R.y:atan(R.x,R.z)*.16)*420.);
 else if(f==2.) b*=.92+.1*h2(floor(vec2(R.x+R.y,R.y-R.x)*260.))+.08*smoothstep(.35,.0,abs(M.x));
 else if(f==3.) gloss=.34*pow(max(0.,1.-abs(M.x*.7+M.y*.55-.18)),7.)*(.4+.6*dot(b,vec3(.33)));
 else if(f==4.) gloss=.42*pow(max(0.,1.-abs(M.y-.28-M.x*.25)),14.)+.10*pow(1.-clamp(M.z,0.,1.),2.);
 else if(f==5.){ float n=h2(floor(R.xy*vec2(230.,150.))); b=mix(b,n>.78?C2:n<.22?mix(b,vec3(1.),.4):b,.3); }
 else if(f==6.){ b*=.88; gloss=.2*pow(1.-clamp(M.z,0.,1.),2.)*dot(b,vec3(.5)); }
 vec3 low=b*.6;
 if(k==1.||k==4.||k==26.){ // blazer and long coat: lapels, buttons, pocket flaps
  if(fr){
   float w=Q.z*.40*smoothstep(.27,.72,v)*(1.-.25*smoothstep(.78,1.,v)); float e=ax-cut-w;
   if(v>.27){ if(e<0.) b=C2*(b/max(C1,vec3(.04)));
    b=mix(b,low,on(abs(R.y-Q.x-tall*.74-(ax-cut)*.35)-.005)*step(w*.35,ax-cut)*step(e,0.)); b=mix(b,low,edge(e,.007)); }
   b=mix(b,low,on(ax-cut-.004)*step(v,.3)*.8);
   for(int i=0;i<2;i++){ vec2 c=vec2(Q.z*.31,Q.x+tall*(.20-float(i)*.22)); float r=length(p-c); b=mix(b,low*.7,edge(r-.0125,.004)); b=mix(b,metal,on(r-.0115)); }
   float t=box(p,vec2(Q.z*.66,Q.x-tall*.14),vec2(Q.z*.21,.016)); b=mix(b,low,edge(t,.006));
   if(k==26.){ if(v>.27&&e<0.) b=mix(b,C1*(b/max(C2,vec3(.04))),1.); b=mix(b,C3,max(edge(e,.009)*step(.27,v),on(ax-cut-.0045))); b=mix(b,C3,edge(box(p,vec2(Q.z*.62,Q.x+tall*.52),vec2(Q.z*.17,.005)),.007)); }
  }
  if(k==26.){ b=mix(b,C3,edge(ax-X.x+.03,.008)*sl); if(body) b=mix(b,C3,step(R.y,X.y+.006)); }
  if(k==4.&&body){ float t=abs(R.y-Q.x-.005)-.02; b=mix(b,b*.8,on(t)); b=mix(b,low,edge(t,.005)); if(fr) b=mix(b,metal,edge(box(p,vec2(0.,Q.x+.005),vec2(.022,.024)),.007)); }
 } else if(k==2.||k==8.){ // bomber and track top: ribbed ends, a zip, stripes on the sleeves
  float rib=max(step(R.y,X.y+.034)*(1.-sl),step(X.x-.034,ax)*sl); rib=max(rib,step(Q.y-.036,R.y)*step(ax,.085));
  if(k==8.){ b=mix(b,C2,sl*step(abs(R.z+.012),.011)*step(Q.w,R.y)); if(body&&fr) b=mix(b,C2,step(.62,v)*step(v,.70)); if(body&&fr) b=mix(b,C2*.8,step(.70,v)*step(v,.72)); }
  b=mix(b,(k==2.?C2:b*.86)*(.88+.14*sin((arm?R.y:R.x)*520.)),rib);
  if(fr){ b=mix(b,metal,on(ax-cut-.007)); if(k==2.) b=mix(b,low*.8,on(box(vec2(ax-(R.y-Q.x)*.35,R.y),vec2(Q.z*.62-.02,Q.x+.05),vec2(.005,.03)))); }
 } else if(k==3.){ // biker: wide collar, slanted zips, buckle
  if(fr){ float w=Q.z*.46*smoothstep(.22,.8,v); float e=ax-cut-w; if(v>.25){ float z=step(ax,.118); if(e<0.) b=mix(b,b*1.4+.05,z); b=mix(b,metal,edge(e,.008)*z); }
   b=mix(b,metal,on(box(vec2(ax-(R.y-Q.x)*.45,R.y),vec2(Q.z*.62-.02,Q.x+.085),vec2(.005,.035)))); }
  b=mix(b,metal,edge(ax-X.x+.055,.007)*sl);
  if(body){ b=mix(b,low,edge(R.y-X.y-.03,.006)); if(fr) b=mix(b,metal,edge(box(p,vec2(Q.z*.42,X.y+.014),vec2(.014,.010)),.006)); }
 } else if(k==5.){ // denim jacket: pale thread, chest pockets, buttons
  float s=0.; if(body) s=max(edge(v-.66,.014),edge(R.y-X.y-.034,.005));
  if(fr){ s=max(s,edge(box(p,vec2(Q.z*.56,Q.x+tall*.56),vec2(Q.z*.2,.03)),.005)); s=max(s,edge(ax-Q.z*(.40+.22*(1.-v)),.005)*step(v,.44)); s=max(s,edge(ax-cut-.022,.005)); }
  s=max(s,edge(ax-X.x+.04,.005)*sl); b=mix(b,vec3(.95,.82,.60),s*.8);
  if(fr) for(int i=0;i<4;i++) b=mix(b,metal,on(length(p-vec2(cut+.011,Q.x+tall*(.06+.25*float(i))))-.0065));
 } else if(k==6.){ // band jacket: rows of cord between buttons, stand collar, piping
  float t=0.;
  if(fr&&v<.93){ float w=Q.z*(.34+.34*clamp(v,0.,1.)); float row=(v-.04)*6.; float h=abs(fract(row)-.5)*tall/6.; float ok=step(0.,row)*step(row,5.); t=on(h-.0055)*step(ax,w)*ok;
   t=max(t,on(length(vec2(ax-w,h))-.0115)*ok); t=max(t,edge(ax,.007)); }
  t=max(t,step(X.x-.016,ax)*sl); t=max(t,edge(ax-X.x+.05,.007)*sl); if(body) t=max(t,step(R.y,X.y+.014)); if(v>.94&&body) t=max(t,max(step(1.09,v),edge(v-.955,.014)));
  b=mix(b,metal,t); gloss+=t*.12*pow(d,6.);
 } else if(k==7.){ // tweed: braid along every edge, buttons, four pockets
  float t=step(X.x-.014,ax)*sl; if(body) t=max(t,max(step(R.y,X.y+.014),step(Q.y-.022,R.y)*step(ax,.085)));
  if(fr){ t=max(t,on(ax-cut-.013)); for(int i=0;i<2;i++){ vec2 c=vec2(Q.z*.58,Q.x+tall*(.13+.42*float(i))); float q=box(p,c,vec2(Q.z*.2,.026)); t=max(t,on(abs(R.y-c.y-.022)-.006)*step(q,0.)); b=mix(b,low,edge(q,.005)*.6); } }
  b=mix(b,C2*(.9+.14*sin((R.x+R.y)*600.))*(.75+.3*d),t);
  if(fr) for(int i=0;i<4;i++) b=mix(b,metal,on(length(p-vec2(cut+.026,Q.x+tall*(.1+.24*float(i))))-.0095));
 } else if(k==9.){ // utility vest: pockets, straps and clips
  if(fr){ b=mix(b,mix(metal,low,.5),on(ax-cut-.006));
   for(int i=0;i<2;i++){ vec2 c=vec2(Q.z*.56,Q.x+tall*(.14+.42*float(i))); float q=box(p,c,vec2(Q.z*.27,.036-.008*float(i))); if(q<0.) b*=1.12; b=mix(b,low*.8,edge(q,.007)); b=mix(b,C2,on(box(p,c+vec2(0.,.014),vec2(Q.z*.055,.02)))); }
   b=mix(b,low,edge(v-.36,.016)); }
  if(body){ b=mix(b,low*.7,on(abs(R.y-X.y-.02)-.012)); if(fr) b=mix(b,metal,on(box(p,vec2(cut+.018,X.y+.02),vec2(.013,.012)))); }
 } else if(k==10.||k==11.){ // shirts: collar, buttons, and a slim tie on the first
  if(fr){
   if(k==10.){ float w=mix(.017,.027,clamp((Q.y-.09-R.y)/.24,0.,1.)); float z=on(ax-w)*step(R.y,Q.y-.075)*step(Q.x+.02,R.y); z=max(z,on(ax-.018+(Q.y-.055-R.y)*.18)*step(R.y,Q.y-.02)*step(Q.y-.08,R.y)); b=mix(b,C3*(.72+.35*d),z); }
   else { b=mix(b,low,edge(ax-.012,.005)*.6); for(int i=0;i<4;i++) b=mix(b,metal,on(length(p-vec2(0.,Q.x+tall*(.12+.2*float(i))))-.006)); } }
  b=mix(b,low,edge(ax-X.x+.036,.006)*sl*.7);
 } else if(k==12.){ // colour blocks across chest and sleeves
  vec3 g=b/max(C1,vec3(.04)); if(arm||v>.62) b=C2*g; if(body) b=mix(b,C3*g,edge(v-.60,.05)); b=mix(b,C3*g,step(X.x-.014,ax)*sl);
 } else if(k==13.){ // skirt: folds, a waistband and a pattern
  float u=fract(U.x); vec3 g=b/max(C1,vec3(.04));
  if(Z.w>.5&&Z.w<1.5){ b=mix(b,C2*g,.42*step(.5,fract(U.x*.5+.1))+.42*step(.55,fract(U.y*3.2+.2))); b=mix(b,C3*g,.75*max(edge(fract(U.x*.5+.1)-.25,.06),edge(fract(U.y*3.2+.2)-.28,.06))); }
  else if(Z.w>1.5&&Z.w<2.5) b=mix(b,C2*g,max(on(abs(U.y-.84)-.022),on(abs(U.y-.93)-.014)));
  else if(Z.w>2.5) { b=mix(b,mix(C1,vec3(1.),.4)*g,step(.52,U.y)); b*=mix(.72,1.,smoothstep(.0,.06,U.y-.52)*step(.52,U.y)+step(U.y,.52)); }
  b*=mix(1.,.70,smoothstep(.70,.86,u)*(1.-smoothstep(.93,1.,u)*.4)*smoothstep(0.,.25,U.y)); b*=1.+.08*smoothstep(.45,.7,u)*step(u,.72);
 } else if(k==14.||k==27.||k==28.){ // trousers: a pressed line, pockets, belt
  if(R.z>0.){ b=mix(b,b*1.12+.015,edge(ax-.082,.007)*step(R.y,.86)); b=mix(b,low,edge((ax-.105)+(R.y-Q.x+.07)*.5,.005)*step(Q.x-.11,R.y)*step(R.y,Q.x-.02)*.8); }
  if(k==27.) b=mix(b,mix(b,C2*(b/max(C1,vec3(.04))),1.),step(0.,(Z.w>3.5?-1.:1.)*R.x));
  if(k==27.) b=mix(b,C3,edge(ax-.142,.010)*step(R.y,Q.x-.03));
  if(k==28.){ b=mix(b,C2*(b/max(C1,vec3(.04))),step(R.y,Q.x-.33+.10*sin(ax*22.))*step(.085,ax)); b=mix(b,C3,.8*edge(R.y-(Q.x-.33+.10*sin(ax*22.)),.006)*step(.085,ax)); b=mix(b,C3,.8*edge(ax-.085,.005)*step(R.y,Q.x-.24)); }
  float w4=Z.w>3.5?Z.w-4.:Z.w;
  if(w4>1.5){ float q=box(p,vec2(.155,Q.x-.36),vec2(.045,.05)); b=mix(b,low,edge(q,.007)); b=mix(b,low,on(abs(R.y-Q.x+.335)-.004)*step(q,0.)); } // cargo pockets
  if(w4>.5&&abs(w4-2.)>.5){ b=mix(b,vec3(.10,.09,.12)*(.7+.5*d),on(abs(R.y-Q.x+.012)-.014)); if(R.z>0.) b=mix(b,metal,edge(box(p,vec2(0.,Q.x-.012),vec2(.018,.014)),.006)); }
 } else if(k==15.) b*=1.-.14*max(step(X.x-.03,ax)*sl,step(R.y,X.y+.03)*(1.-sl));
 else if(k==16.) b=mix(b,low,edge(ax-X.x+.022,.005)*sl*.5+edge(R.y-X.y-.018,.005)*(1.-sl)*.5);
 else if(k==20.){ // a short tee over a long striped one
  float e=ax-X.x*.56; float g=b.r/max(C1.r,.04); if(arm&&e>0.){ b=mix(C2,C3,step(.62,fract(ax*30.)))*g; b*=mix(.62,1.,smoothstep(0.,.022,e)); }
  b=mix(b,low,edge(e+.018,.005)*sl*.45); if(body) b=mix(b,low,edge(R.y-X.y-.018,.005)*.45);
  if(R.z>0.&&body){ vec2 e2=(R.xy-vec2(0.,Q.x+tall*.56))*9.; if(Z.w<.5) b=mix(b,C3*g,1.-smoothstep(0.,.06,star(e2*1.1))); else b=mix(b,C3*g,max(on(abs(R.y-Q.x-tall*.60)-.010),on(abs(R.y-Q.x-tall*.60+.030)-.005))*step(ax,.058)); }
 }
 else if(k==21.){ // a lace edge across the chest and three small bows
  float g=b.r/max(C1.r,.04); float l=.60+.022*abs(sin(R.x*75.)); if(body){ b=mix(b,C2*g,step(l,v)); b*=1.-.22*edge(v-l,.05); }
  b=mix(b,C2*g,step(X.x-.026+.0*.006*abs(sin(atan(R.y-1.,R.z)*6.)),ax)*sl); b=mix(b,low,edge(ax-X.x+.032,.005)*sl*.4);
  if(fr) for(int i=0;i<3;i++){ vec2 c=vec2(0.,Q.x+tall*(.50-.17*float(i))); vec2 w=vec2(ax,R.y-c.y); float z=max(abs(w.y)-(.004+w.x*.40),w.x-.031+w.y*w.y*30.); z=min(z,length(w)-.0058); b=mix(b,low,on(z-.0035)*.5); b=mix(b,C3*(.8+.25*d),on(z)); }
 }
 else if(k==22.){ // side panels with bright seams
  float g=b.r/max(C1.r,.04); if(body){ float e=x-(.60-.20*sin(v*3.0)); b=mix(b,C2*g,on(-e*Q.z)); b=mix(b,C3,edge(e*Q.z,.0075)); if(fr) b=mix(b,C3,on(box(R.xy,vec2(.045*(Z.w>.5?-1.:1.),Q.x+tall*.70),vec2(.020,.0045)))); }
  else { b=mix(b,C2*g,1.); b=mix(b,C3,step(X.x-.010,ax)); }
 }
 else if(k==23.){ // cardigan: a ribbed band along every edge, and buttons
  float r=max(step(R.y,X.y+.036)*(1.-sl),step(X.x-.036,ax)*sl); if(fr) r=max(r,on(ax-cut-.021)); b=mix(b,C2*(.86+.1*sin((arm?R.y:r>0.&&R.y>X.y+.036?R.y:R.x)*520.)),r);
  if(fr) for(int i=0;i<4;i++){ float y=Q.x+tall*(-.05+.17*float(i)); float q=length(p-vec2(cut+.0105,y)); b=mix(b,mix(b*.75,vec3(1.),.75),on(q-.0068)*step(y,Q.x+tall*.55)); }
 }
 else if(k==24.){ // racing jacket: panels, stripes, a zip and a small patch
  float g=.55+.55*d; if(arm){ float t=abs(R.z+.012); float u=step(Q.w,R.y); b=mix(b,C3*g,step(t,.014)*u); b=mix(b,C2*g,edge(t-.018,.007)*u); } else { float e=v-.60-.10*x; b=mix(b,C3*g,on(-e*tall)*step(v,.93)*step(.60,v)); b=mix(b,C2*g,edge(e*tall+.012,.014)); b=mix(b,low,step(R.y,X.y+.026)*.5); if(fr) b=mix(b,C2*g,on(box(p,vec2(Q.z*.62,Q.x+tall*.40),vec2(.026,.011)))*step(0.,R.x)); }
  b=mix(b,low,step(X.x-.024,ax)*sl*.6); if(fr) b=mix(b,metal,on(ax-cut-.0055));
 }
 else if(k==25.){ // varsity jacket: sleeves in another colour, striped ribs, snaps, a star patch
  if(arm) b=C2*(.72+.42*d); float r=arm?ax-X.x+.036:X.y+.036-R.y; float z=step(0.,r); b=mix(b,C1*(.80+.14*sin((arm?R.y:R.x)*520.)),z); b=mix(b,C3,z*(step(.010,r)*step(r,.016)+step(.022,r)*step(r,.028)));
  if(body) b=mix(b,low,edge(ax-.168,.006)); if(fr){ for(int i=0;i<4;i++) b=mix(b,C3,on(length(p-vec2(cut+.012,Q.x+tall*(.0+.21*float(i))))-.0068)); if(R.x>0.) b=mix(b,C3,1.-smoothstep(0.,.08,star((R.xy-vec2(Q.z*.60,Q.x+tall*.58))*19.))); b=mix(b,low,on(abs(box(vec2(ax-(R.y-Q.x)*.3,R.y),vec2(Q.z*.62,Q.x+.03),vec2(.004,.03)))-.0015)); }
 }
 else if(k>16.){ // idol tops: two halves, raglan sleeves, a slanted cut
  float side=Z.w>.5?-R.x:R.x; float tone=b.r/max(C1.r,.04);
  if(k==17.){ b=mix(b,C2*tone,on(-side)); b=mix(b,C3*tone,step(X.x-.012,ax)*sl); b*=1.-.25*edge(R.x,.003)*(1.-sl); }
  else if(k==18.){ float e=ax-.052-(Q.y-R.y)*.52; b=mix(b,C2*tone,max(sl,on(-e)*step(.4,v))); b=mix(b,C3*tone,max(edge(e,.007)*step(.4,v)*(1.-sl),step(X.x-.012,ax)*sl)); b=mix(b,C2*tone,step(R.y,X.y+.028)*(1.-sl)*step(v,.3)); }
  else { float e=side*.9+(v-.52)*tall*.8; float in2=arm?step(0.,side):on(-e); b=mix(b,C2*tone,in2); b=mix(b,C3*tone,arm?step(X.x-.012,ax):edge(e+.004,.011)); }
 }
 return b;
}`;
