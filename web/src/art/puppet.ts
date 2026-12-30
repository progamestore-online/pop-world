// A singer who follows a finger, as a puppet follows its strings.
import { type Pose, REST } from "./look.ts";
import type { Point } from "../game/take.ts";

const reach = (o: number, u: number): [number, number] => { const k = Math.min(1, 0.97 / Math.max(0.001, Math.hypot(o, u))); return [o * k, u * k]; };
/** Both arms sweep towards the finger, the far one a little later, and the body leans, turns and bends along. */
export function puppet(p: Point, beat: number): Pose {
  const bounce = Math.abs(Math.sin(beat * Math.PI));
  const low = Math.max(0, -p.y);
  const high = Math.max(0, p.y);
  // The hand on the finger's side leads
  const right = Math.max(0, Math.min(1, 0.5 + p.x * 1.6));
  const y = (k: number) => p.y * k + p.y2 * (1 - k);
  const x = (k: number) => p.x * k + p.x2 * (1 - k);
  const [ro, ru] = reach(0.34 + x(right) * 0.7, y(right) * 0.96 * (0.72 + 0.28 * right) - 0.1 * (1 - right));
  const [lo, lu] = reach(0.34 - x(1 - right) * 0.7, y(1 - right) * 0.96 * (1 - 0.28 * right) - 0.1 * right);
  return {
    ...REST, arms: 1, ro, ru, lo, lu, rt: 0.3 - Math.abs(p.y) * 0.12, lt: 0.3 - Math.abs(p.y) * 0.12, re: 0.45, le: 0.45, grip: 0.1,
    x: p.x * 24, y: low * 46 + bounce * 4 - high * 4, lean: p.x * 11, hip: -p.x2 * 5, twist: p.x * 13, yaw: p.x * 20, bow: low * 14 - high * 4, look: p.x * 16, nod: -p.y * 7,
    lx: -27 - low * 16 - Math.max(0, -p.x) * 12, rx: 27 + low * 16 + Math.max(0, p.x) * 12, ly: p.x > 0.35 ? -(p.x - 0.35) * 26 * bounce : 0, ry: p.x < -0.35 ? (p.x + 0.35) * 26 * bounce : 0, rz: 8,
  };
}
/** For someone with an instrument: the hands keep playing and the body goes along. */
export const swayed = (q: Pose, p: Point): Pose => { const low = Math.max(0, -p.y) * p.on; const k = p.x * p.on; return { ...q, x: q.x + k * 20, lean: q.lean + k * 10, hip: q.hip - p.x2 * p.on * 5, yaw: q.yaw + k * 22, look: q.look + k * 14, bow: q.bow + low * 12, y: q.y + low * 34, nod: q.nod - p.y * p.on * 8 }; };
