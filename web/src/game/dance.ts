// The choreographers, all invented grown-ups, and the steps they make.
import type { Mood } from "./atlas.ts";
import { dice } from "./people.ts";
import type { Dance } from "./state.ts";

/** `id` is who they look like, `moves` are the steps they like best and `forms` their favourite line-ups. */
export const CHOREOGRAPHERS: { name: string; id: number; line: string; mood: Mood; moves: number[]; forms: number[] }[] = [
  { name: "Coco Bright", id: 5_100_023, line: "Big smiles and quick feet.", mood: "sunny", moves: [0, 3, 9, 8], forms: [0, 5, 1, 2] },
  { name: "Marlo Steel", id: 5_200_311, line: "Strong, sharp and right on the beat.", mood: "bold", moves: [1, 5, 8, 10], forms: [1, 4, 0, 1] },
  { name: "Wren Avery", id: 5_300_087, line: "Long lines and slow turns.", mood: "gentle", moves: [2, 4, 11, 2], forms: [2, 3, 5, 2] },
  { name: "Dizzy Okoro", id: 5_400_205, line: "Slides, shuffles and surprises.", mood: "bright", moves: [6, 7, 12, 0], forms: [5, 1, 4, 3] },
  { name: "Tala Moon", id: 5_500_149, line: "Everyone moves like one person.", mood: "bold", moves: [8, 13, 1, 5], forms: [4, 0, 4, 1] },
  { name: "Remy Sol", id: 5_600_071, line: "A party on every corner.", mood: "sunny", moves: [9, 12, 3, 6], forms: [3, 5, 0, 5] },
];
/** Their first idea for a song. Another roll is another idea. */
export function idea(by: number, roll: number): Dance {
  const c = CHOREOGRAPHERS[by]!;
  const r = dice(by * 131 + roll * 977 + 3);
  const mix = (list: number[]) => [...list].map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).map((y) => y.x);
  return roll ? { by, m: mix(c.moves), f: mix(c.forms) } : { by, m: [...c.moves], f: [...c.forms] };
}
export const PARTS = ["Verse", "Second verse", "Chorus", "Big finish"];
