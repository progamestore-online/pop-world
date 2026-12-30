// The singers you meet. Each one comes from a number, so everyone who knows the number sees the same person.
import type { Singer } from "../audio/music.ts";
import type { Fit, Look } from "../art/look.ts";
import type { Person } from "../art/people.ts";
import type { Role } from "../art/stage.ts";
import { COUNTRIES } from "./atlas.ts";

/** A steady stream of numbers from 0 to 1. */
export function dice(seed: number) {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export type Talent = {
  id: number; name: string; man: boolean; age: number; country: number;
  /** From 1 to 5. */
  sing: number; dance: number; play: number; star: number;
  plays: Role[]; voice: number; tone: number; line: number; look: Look; fit: Fit; hook: string;
};
/** What they say when they walk in. The same words are recorded in six voices. */
export const LINES = [
  "Hi! I have been singing since I was little.",
  "Hello! I wrote my first song on a bus.",
  "Hey! Dancing is my favourite thing in the world.",
  "Hi there! I play music with my family every Sunday.",
  "Hello! I am a little nervous, but I am ready.",
  "Hey! My friends told me to come. Here I go!",
  "Hi! I practise every day after work.",
  "Good morning! Music makes me really happy.",
];
export const HEADSCARF = 30;
const DARK = ["#1f1a1d", "#2a1f1c", "#3a2a22", "#1b1618", "#33231e"];
const WARM = ["#5b3a28", "#7a4b2e", "#8f5a36", "#4b3026", "#a06a3f"];
const FAIR = ["#d8b277", "#b98a55", "#c9793f", "#e3c48e", "#9a5a35"];
const FUN = ["#c8452f", "#3a6ea5", "#d86a9a", "#7a5bbf", "#2f8f86"];
const pick = <T,>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
export const COLOURS: [string, string, string][] = [["#ff6b57", "#23305e", "#ffd166"], ["#2bb6a3", "#fff3dd", "#ff8a5c"], ["#ffc53d", "#3d3570", "#ff6b81"], ["#5b7be0", "#fdf1e3", "#ffb84d"], ["#8f6fd6", "#262247", "#8fe0d0"], ["#e8517a", "#fff0e6", "#4a5fc1"], ["#2f8f6b", "#fbeecb", "#ff9e5e"], ["#f28c38", "#2f3b63", "#fff0d0"]];

export function talent(id: number): Talent {
  const r = dice(id);
  const country = Math.floor(r() * COUNTRIES.length);
  const at = COUNTRIES[country]!;
  const man = r() < 0.5;
  const name = pick(r, (man ? at.him : at.her).split(" "));
  const skin = at.skin[0] + Math.floor(r() * (at.skin[1] - at.skin[0] + 1));
  // Hair that suits every head: curls, coils, locs and braids as well as straight and wavy
  const coils = skin >= 6 ? 0.78 : skin >= 4 ? 0.3 : 0.1;
  const covered = !man && r() < (at.r === 4 || ["Pakistan", "Indonesia", "Nigeria", "Kenya"].includes(at.name) ? 0.3 : ["the UK", "France", "Canada", "Germany", "India", "Sri Lanka"].includes(at.name) ? 0.08 : 0);
  const hair = covered ? HEADSCARF : man ? (r() < coils ? pick(r, [24, 24, 26, 29, 29, 23]) : pick(r, [8, 9, 10, 11, 12, 13, 14, 24, 29])) : r() < coils ? pick(r, [23, 25, 26, 27, 28, 31, 31, 25]) : pick(r, [0, 1, 2, 3, 5, 7, 14, 15, 18, 19, 22, 25, 28]);
  const c = r();
  const hairC = covered ? pick(r, ["#e07a5f", "#2a9d8f", "#5a6fb0", "#d9a5b3", "#3d405b", "#c9a24d"]) : skin >= 6 ? (c < 0.86 ? pick(r, DARK) : c < 0.95 ? pick(r, WARM) : pick(r, FUN)) : skin <= 2 && [0, 2, 7].includes(at.r) ? (c < 0.3 ? pick(r, DARK) : c < 0.62 ? pick(r, WARM) : c < 0.92 ? pick(r, FAIR) : pick(r, FUN)) : c < 0.6 ? pick(r, DARK) : c < 0.92 ? pick(r, WARM) : pick(r, FUN);
  const iris = skin <= 2 && r() < 0.4 ? pick(r, ["#5b7d9a", "#6b8a5a", "#7a6a48"]) : pick(r, ["#4a3328", "#3a261e", "#5a3d2a", "#2f201b"]);
  const lip = skin >= 7 ? pick(r, ["#8f4a48", "#7d3f42", "#9b5550"]) : skin >= 4 ? pick(r, ["#b3645e", "#a85a58"]) : pick(r, ["#d08a86", "#c97b7b", "#d9938a"]);
  const look: Look = { skin, face: Math.floor(r() * 4), eye: Math.floor(r() * 5), iris, brow: Math.floor(r() * 3), lip, mark: Math.floor(r() * 5) === 0 ? 1 + Math.floor(r() * 2) : 0, man, tall: 0.94 + r() * 0.12, hair, hairC, tipC: "", shadow: "", gem: 0 };
  const [c1, c2, c3] = pick(r, COLOURS);
  const fit: Fit = { hair, hairC, tipC: "", lip, shadow: "", gem: 0, top: covered ? pick(r, [3, 9, 12]) : pick(r, [0, 0, 3, 5, 7, 9, 12, 14]), coat: r() < 0.35 ? pick(r, [2, 5, 10, 8, 12]) : 0, bottom: pick(r, [1, 7, 10, 11, 4, 0]), shoes: pick(r, [0, 0, 0, 1, 2]), acc: covered ? 0 : r() < 0.12 ? pick(r, [2, 3, 8, 1, 4]) : 0, c1: r() < 0.5 ? c1 : c3, c2: r() < 0.6 ? c2 : "#fff8ee", c3: pick(r, ["#5d6f9c", "#3c4256", "#7d8aa8", "#b99f7e", "#39404f"]), c4: c3, pat: r() < 0.3 ? pick(r, [1, 2, 3, 4, 8]) : 0 };
  // Everyone is best at something, and a few are still learning to sing
  const best = Math.floor(r() * 3);
  const score = (k: number) => Math.max(1, Math.min(5, Math.round(k === best ? 4 + r() * 1.2 : 1.6 + r() * 2.6)));
  const [sing, dance, play] = [score(0), score(1), score(2)];
  const tools: Role[] = ["guitar", "bass", "keys", "drums"];
  const first = Math.floor(r() * 4);
  const plays = play >= 4 ? [tools[first]!, tools[(first + 1 + Math.floor(r() * 3)) % 4]!] : [tools[first]!];
  return { id, name, man, age: 18 + Math.floor(r() * 9), country, sing, dance, play, star: 2 + Math.floor(r() * 4), plays, voice: (man ? 3 : 0) + Math.floor(r() * 3), tone: r(), line: best === 0 ? pick(r, [0, 1, 7]) : best === 1 ? pick(r, [2, 5, 4]) : pick(r, [3, 6, 1]), look, fit, hook: pick(r, ["skies", "vamos", "rise", "loud", "moon", "boats", "city", "crown", "thunder", "neon"]) };
}
export const person = (t: Talent, fit: Fit = t.fit): Person => ({ id: t.id, look: { ...t.look, hair: fit.hair, hairC: fit.hairC }, fit });
export const singer = (t: Talent, practice = 0): Singer => ({ id: t.id, voice: t.voice, tone: t.tone, rough: Math.max(0, [0, 0.95, 0.6, 0.25, 0.05, 0][t.sing]! - practice * 0.2) });
