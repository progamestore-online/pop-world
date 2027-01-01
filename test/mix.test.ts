import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { FAMILIES, FAMILY_IDS, freshMix, KEYS, luckyMusic, luckyWords, mixId, mixOf, partsIn, SAYS, SPEEDS, WAYS } from "../web/src/audio/mix.ts";
import { rude } from "../web/src/game/safe.ts";
import { sections, track, TRACKS } from "../web/src/audio/music.ts";

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const every = FAMILY_IDS.flatMap((f) => (["v", "c", "b"] as const).flatMap((k) => partsIn(f, k)));

test("there are about a hundred melodies, and each family has enough to choose from", () => {
  expect(every.length).toBeGreaterThanOrEqual(100);
  expect(new Set(every.map((p) => p.id)).size).toBe(every.length);
  for (const f of FAMILY_IDS) for (const k of ["v", "c", "b"] as const) expect(partsIn(f, k).length, f + k).toBeGreaterThanOrEqual(4);
});

test("every sung line fills its bars and has a note for each syllable", () => {
  for (const p of every) p.lines.forEach(([words, tune], i) => {
    const notes = tune.split(" ").map((n) => n.split("/"));
    expect(notes.reduce((n, x) => n + Number(x[1]), 0), `${p.id} ${i}`).toBe(32);
    expect(p.syl[i]!.length, words).toBe(words.split(" ").length);
    expect(p.syl[i]!.reduce((n, x) => n + x, 0), words).toBe(notes.filter((n) => n[0] !== "r").length);
  });
});

/** Plain words that the name filter is strict about, because of what they can spell inside a name. */
const FINE = ["got", "hard", "mama"];
test("no song part has a rude word", () => {
  for (const p of every) for (const w of [p.t ?? "", ...p.lines.map((l) => l[0])].flatMap((l) => l.split(" "))) if (w && !FINE.includes(w.toLowerCase())) expect(rude(w), `${p.id}: ${w}`).toBe(false);
});

test("whatever a player mixes is a song that can be saved and opened again", () => {
  const r = dice(7);
  for (let i = 0; i < 600; i++) {
    const f = FAMILY_IDS[i % FAMILY_IDS.length]!;
    let m = freshMix(f, r);
    if (i % 2) m = luckyWords(m, r);
    const x = luckyMusic(m, FAMILIES[f].beats[0]!, r);
    expect(FAMILIES[f].beats).toContain(x.beat);
    expect(mixOf(mixId(x.mix))).toEqual(x.mix);
    const t = track(mixId(x.mix));
    expect(t.lines.length).toBe(16);
    expect(sections("full", t.id).length).toBeGreaterThan(4);
  }
});

test("parts from two families never go together", () => {
  const [a, b] = [freshMix("dance", dice(3)), freshMix("slow", dice(3))];
  expect(mixOf(mixId({ ...a, c: b.c }))).toBeUndefined();
  expect(mixOf(mixId({ ...a, say: ["1", "2", "b", "0", "1"] }))).toBeUndefined();
  expect(mixOf("m-a-b-c-32-12cbc-sgbkb")).toBeUndefined();
});

test("every recording a song can ask for is there", () => {
  const dir = new URL("../web/public/audio/", import.meta.url);
  const marks = JSON.parse(readFileSync(new URL("index.json", dir), "utf8")) as Record<string, number>;
  const gone = (n: string) => !existsSync(new URL(`${n}.mp3`, dir)) || marks[n] === undefined;
  const want: string[] = [];
  for (const t of TRACKS) for (let v = 0; v < 6; v++) want.push(`${t.id}-${v}`);
  for (const p of every) for (let v = 0; v < 6; v++) { want.push(`${p.id}-${v}`); if (p.k === "c") want.push(`${p.id}-${v}u`); }
  const tapes = new Set<string>();
  for (const say of SAYS) for (const way of WAYS) for (const s of sections("full", mixId({ ...freshMix("dance", dice(1)), say: ["c", say, say, say, say], way: [way, way, way, way, way] }))) tapes.add(s.tape);
  for (const f of FAMILY_IDS) for (const b of FAMILIES[f].beats) for (const x of tapes) want.push(`b-${f}-${b}-${x}`);
  for (const t of TRACKS) for (const b of t.beats) for (const s of sections("full", t.id)) want.push(`b-${t.id}-${b}-${s.tape}`);
  expect([...new Set(want)].filter(gone)).toEqual([]);
  expect(KEYS.length * SPEEDS.length).toBe(35);
});
