// What a finger did during a recording, small enough to send along with a post, and the same every time it is played.

/** Where the finger is: across and up from -1 to 1, how fast it goes sideways, a slower copy for the other hand, and how much it counts. */
export type Point = { x: number; y: number; vx: number; x2: number; y2: number; on: number };
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
const NONE = 35;
/** Looks per beat: a short clip follows the finger more closely than a whole video. */
export const rateFor = (beats: number) => (beats <= 48 ? 4 : beats <= 96 ? 2 : 1);
const put = (v: number) => DIGITS[Math.round(((Math.max(-1, Math.min(1, v)) + 1) / 2) * 34)]!;
export const packMoves = (list: ([number, number] | undefined)[], rate: number) => String(rate) + list.map((p) => (p ? put(p[0]) + put(p[1]) : "zz")).join("");

type Path = { rate: number; x: number[]; y: number[]; on: number[] };
const paths = new Map<string, Path>();
function unpack(take: string): Path {
  let p = paths.get(take);
  if (p) return p;
  const rate = Math.max(1, Math.min(4, Number(take[0]) || 2));
  const [x, y, on]: number[][] = [[], [], []];
  for (let i = 1; i + 1 < take.length; i += 2) {
    const [a, b] = [DIGITS.indexOf(take[i]!), DIGITS.indexOf(take[i + 1]!)];
    const gone = a === NONE || b === NONE;
    // Lifted off: stay where the finger was and let the dance take over
    x!.push(gone ? (x!.at(-1) ?? 0) : (a / 34) * 2 - 1);
    y!.push(gone ? (y!.at(-1) ?? 0) : (b / 34) * 2 - 1);
    on!.push(gone ? 0 : 1);
  }
  // Before the first touch, start from where it will be
  const first = on!.indexOf(1);
  for (let i = 0; i < first; i++) { x![i] = x![first]!; y![i] = y![first]!; }
  p = { rate, x: x!, y: y!, on: on! };
  paths.set(take, p);
  if (paths.size > 12) paths.delete(paths.keys().next().value!);
  return p;
}
/** A smooth line through the samples: every point is shared out over its neighbours, so nothing ever jumps. */
function smooth(v: number[], at: number): number {
  const i = Math.floor(at);
  const u = at - i;
  const g = (k: number) => v[Math.max(0, Math.min(v.length - 1, i + k))] ?? 0;
  return (g(-1) * (1 - u) ** 3 + g(0) * (3 * u ** 3 - 6 * u ** 2 + 4) + g(1) * (-3 * u ** 3 + 3 * u ** 2 + 3 * u + 1) + g(2) * u ** 3) / 6;
}
export function moveAt(take: string, beat: number): Point {
  const p = unpack(take);
  const at = Math.max(0, beat) * p.rate;
  const slow = Math.max(0, beat - 0.4) * p.rate;
  const x = smooth(p.x, at);
  return { x, y: smooth(p.y, at), vx: (smooth(p.x, at + 0.2) - smooth(p.x, at - 0.2)) * 2.5 * p.rate, x2: smooth(p.x, slow), y2: smooth(p.y, slow), on: at > p.x.length + 1 ? 0 : smooth(p.on, at) };
}
export const moved = (take?: string) => !!take && /[0-9a-y]/.test(take.slice(1));

/** How many beats each one in a band is behind the one before, so a sweep runs through the line like a wave. */
export const LAG = 0.15;
/** `take` is the path of the first one alone. `band` holds a path for everyone together and then one for each, where there is one. */
export type Paths = { take?: string; band?: string[] };
/** Someone with a path of their own follows that, and everyone's path whenever their own finger is up. */
export function over(all: Point | undefined, own: Point | undefined): Point | undefined {
  if (!all || !own) return own ?? all;
  const k = own.on;
  const mix = (a: number, b: number) => a * (1 - k) + b * k;
  return { x: mix(all.x, own.x), y: mix(all.y, own.y), vx: mix(all.vx, own.vx), x2: mix(all.x2, own.x2), y2: mix(all.y2, own.y2), on: mix(all.on, 1) };
}
/** How much someone's own path counts, easing over two beats, so they join the others again without a rush. */
function own(take: string, beat: number): Point {
  const p = moveAt(take, beat);
  return { ...p, on: [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].reduce((n, d) => n + (beat + d > 0 ? moveAt(take, beat + d).on : p.on), 0) / 7 };
}
/** Where everyone is led at this beat, by place in the band. The same for everybody who watches. */
export function led(p: Paths, n: number, beat: number): (Point | undefined)[] {
  if (!p.band) return p.take ? [moveAt(p.take, beat)] : [];
  const [all, ...each] = p.band;
  return Array.from({ length: n }, (_, i) => over(all ? moveAt(all, beat - i * LAG) : undefined, each[i] ? own(each[i]!, beat) : undefined));
}
/** A new path for everyone replaces all the others. One for a single person goes on top. */
export function withPath(band: string[] | undefined, who: number, take: string): string[] {
  if (who < 0) return [take];
  const b = [...(band ?? [""])];
  while (b.length <= who + 1) b.push("");
  b[who + 1] = take;
  return b;
}

/** A sung line is cut into 16 half beats. Each has a hold (yes or no) and a wobble from 0 to 9. */
export const SLOTS = 16;
/** Two verses, a chorus and a bridge, four lines each. */
export const LINES = 16;
export const packVoice = (hold: boolean, shake: number) => (hold ? 10 : 0) + Math.max(0, Math.min(9, Math.round(shake)));
export const voiceText = (list: number[]) => list.map((v) => DIGITS[v] ?? "0").join("");
export function voiceAt(voice: string | undefined, line: number, slot: number): { hold: boolean; shake: number } {
  const v = voice ? Math.max(0, DIGITS.indexOf(voice[line * SLOTS + slot] ?? "0")) : 0;
  return { hold: v >= 10, shake: Math.min(9, v % 10) };
}
export const bent = (voice?: string) => !!voice && /[1-9a-z]/.test(voice);
