// Songs that a player puts together: any verse, chorus and bridge of one family, over any of that family's music.
import type { BeatId } from "./beats.ts";
import PARTS_JSON from "./parts.json";

export type Mood = "bright" | "sunny" | "bold" | "gentle";
export type FamilyId = "dance" | "up" | "sun" | "mid" | "folk" | "slow";
type Family = { name: string; bpm: number; v: number[]; c: number[]; b: number[]; beats: BeatId[] };
export type Part = { id: string; f: FamilyId; k: "v" | "c" | "b"; t?: string; lines: [string, string][]; syl: number[][] };
const DATA = PARTS_JSON as unknown as { families: Record<FamilyId, Family>; parts: Part[] };
export const FAMILIES = DATA.families;
export const FAMILY_IDS = Object.keys(FAMILIES) as FamilyId[];
const BY = new Map(DATA.parts.map((p) => [p.id, p]));
export const partOf = (id: string) => BY.get(id)!;
export const partsIn = (f: FamilyId, k: Part["k"]) => DATA.parts.filter((p) => p.f === f && p.k === k);
export const MOOD_OF: Record<FamilyId, Mood> = { dance: "bold", up: "bright", sun: "sunny", mid: "gentle", folk: "bright", slow: "gentle" };
export const FAMILY_LINE: Record<FamilyId, string> = { dance: "Fast, for big dance floors.", up: "Quick and happy, made to sing along.", sun: "Warm, easy and good for a beach.", mid: "Relaxed, with a soft groove.", folk: "Strummed, cosy and a little wild.", slow: "Slow songs that go straight to the heart." };

/** What is sung over a block: the first or second words of the verse, the chorus, the bridge, or nobody sings. */
export type Say = "1" | "2" | "c" | "b" | "0";
/** How the band plays a block: soft, with a groove, a break, or big. */
export type Way = "s" | "g" | "k" | "b";
export const SAYS: Say[] = ["1", "2", "c", "b", "0"];
export const WAYS: Way[] = ["s", "g", "k", "b"];
export const SAY_NAME: Record<Say, string> = { 1: "Verse 1", 2: "Verse 2", c: "Chorus", b: "Bridge", 0: "Just music" };
export const WAY_NAME: Record<Way, string> = { s: "Soft", g: "Groove", k: "Break", b: "Big" };
export const WAY_FILE: Record<Way, string> = { s: "calm", g: "groove", k: "break", b: "big" };
/** Every song has five blocks of eight bars. */
export const BLOCKS = 5;
export const KEYS = [-3, -2, -1, 0, 1, 2, 3];
export const SPEEDS = [0.9, 0.95, 1, 1.05, 1.1];
export type Mix = { v: string; c: string; b: string; key: number; speed: number; say: Say[]; way: Way[] };

export const mixId = (m: Mix) => `m-${m.v}-${m.c}-${m.b}-${KEYS.indexOf(m.key)}${SPEEDS.indexOf(m.speed)}-${m.say.join("")}-${m.way.join("")}`;
const read = new Map<string, Mix | undefined>();
/** Takes a song's id apart again. Anything that does not fit together is no song. */
export function mixOf(id: string): Mix | undefined {
  if (!id.startsWith("m-")) return undefined;
  if (read.has(id)) return read.get(id);
  const x = /^m-([a-z]{2,20})-([a-z]{2,20})-([a-z]{2,20})-([0-6])([0-4])-([12cb0]{5})-([sgkb]{5})$/.exec(id);
  const [v, c, b] = [x && BY.get(x[1]!), x && BY.get(x[2]!), x && BY.get(x[3]!)];
  const m = x && v?.k === "v" && c?.k === "c" && b?.k === "b" && v.f === c.f && c.f === b.f && x[6]!.includes("c")
    ? { v: v.id, c: c.id, b: b.id, key: KEYS[Number(x[4])]!, speed: SPEEDS[Number(x[5])]!, say: [...x[6]!] as Say[], way: [...x[7]!] as Way[] } : undefined;
  if (read.size > 400) read.clear();
  read.set(id, m);
  return m;
}
export const familyOf = (m: Mix) => partOf(m.c).f;
const any = <T,>(list: readonly T[], r: () => number) => list[Math.floor(r() * list.length)]!;
/** Ways to put words in order that always make a good song. */
const PLANS: [string, string][] = [["1c2bc", "sbgkb"], ["1c2cc", "gbgkb"], ["12cbc", "sgbkb"], ["c12bc", "bsgkb"], ["1cb2c", "sbkgb"], ["1c0bc", "gbgsb"]];
export const plain = (): { say: Say[]; way: Way[] } => ({ say: [...PLANS[0]![0]] as Say[], way: [...PLANS[0]![1]] as Way[] });
/** New words, in a new order, from the same family. */
export function luckyWords(m: Mix, r: () => number): Mix {
  const f = familyOf(m);
  const other = (k: Part["k"], old: string) => any(partsIn(f, k).filter((p) => p.id !== old), r).id;
  return { ...m, v: other("v", m.v), c: other("c", m.c), b: other("b", m.b), say: [...any(PLANS, r)[0]] as Say[] };
}
/** Other music, played another way, a little faster, slower, higher or lower. */
export function luckyMusic(m: Mix, beat: BeatId, r: () => number): { mix: Mix; beat: BeatId } {
  return { beat: any(FAMILIES[familyOf(m)].beats.filter((b) => b !== beat), r), mix: { ...m, key: any(KEYS.slice(1, 6), r), speed: any(SPEEDS.slice(1, 4), r), way: [...any(PLANS, r)[1]] as Way[] } };
}
export function freshMix(f: FamilyId, r: () => number): Mix {
  return { v: any(partsIn(f, "v"), r).id, c: any(partsIn(f, "c"), r).id, b: any(partsIn(f, "b"), r).id, key: 0, speed: 1, ...plain() };
}
