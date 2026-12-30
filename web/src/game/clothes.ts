// The stylist's rack: three ways to dress, eight sets of colours, and hats.
import type { Fit } from "../art/look.ts";
import { dice, HEADSCARF, type Talent } from "./people.ts";

export const PALS: { name: string; c1: string; c2: string; c3: string; low: string }[] = [
  { name: "Coral", c1: "#ff6b57", c2: "#24346b", c3: "#ffd166", low: "#33406e" },
  { name: "Sunshine", c1: "#ffc23d", c2: "#2b3a6b", c3: "#ff7a59", low: "#5a6fa5" },
  { name: "Lagoon", c1: "#1fae9f", c2: "#fdf3df", c3: "#ffb84d", low: "#2f4858" },
  { name: "Sky", c1: "#4f7be8", c2: "#fff4e4", c3: "#ff8a5c", low: "#3b4a78" },
  { name: "Berry", c1: "#d9467a", c2: "#fff0e6", c3: "#4a5fc1", low: "#43395f" },
  { name: "Forest", c1: "#2f8f6b", c2: "#f7e6bb", c3: "#ff9e5e", low: "#6b5a49" },
  { name: "Violet", c1: "#7d5fd3", c2: "#ffe9b8", c3: "#5fd0c0", low: "#39335f" },
  { name: "Night", c1: "#2a2f55", c2: "#f4efe6", c3: "#ff6b57", low: "#23263f" },
];
export const SETS = [
  { name: "Street", line: "Hoodies, denim and sneakers.", tops: [0, 3, 7, 9, 12, 14], coats: [0, 2, 5, 12, 8], lows: [1, 10, 13, 4], shoes: [0, 0, 1], pats: [0, 0, 1, 4] },
  { name: "Stage", line: "Bold shapes and bright panels.", tops: [10, 11, 13, 16, 4], coats: [0, 3, 6, 11], lows: [11, 12, 14, 16], shoes: [1, 0, 4], pats: [0, 8, 7, 0] },
  { name: "Smart", line: "Shirts, jackets and neat trousers.", tops: [8, 5, 4, 9], coats: [1, 10, 13, 0], lows: [7, 16, 0], shoes: [2, 0, 2], pats: [0, 2, 1, 0] },
];
/** Nearly the same colour for everyone, turned a little from person to person so they belong together. */
export function outfit(t: Talent, i: number, set: number, pal: number, roll: number, hats: boolean): Fit {
  const r = dice(t.id * 7 + set * 101 + roll * 13);
  const k = SETS[set]!;
  const p = PALS[pal]!;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  const covered = t.look.hair === HEADSCARF;
  const swap = i % 2 === 1;
  const top = covered ? pick(set === 2 ? [9, 4, 8] : [3, 9, 12]) : pick(k.tops);
  return {
    hair: t.look.hair, hairC: covered ? (pal === 7 ? p.c1 : p.c3) : t.look.hairC, tipC: "", lip: t.look.lip, shadow: "", gem: 0,
    top, coat: pick(k.coats), bottom: pick(k.lows), shoes: pick(k.shoes), acc: hats && !covered ? pick([1, 2, 8]) : 0,
    c1: swap ? p.c2 : p.c1, c2: swap ? p.c1 : p.c2, c3: r() < 0.7 ? p.low : swap ? "#7587ab" : "#c9b79c", c4: p.c3, pat: pick(k.pats), shoeC: r() < 0.7 ? "#ffffff" : p.c3, plain: 1,
  };
}
