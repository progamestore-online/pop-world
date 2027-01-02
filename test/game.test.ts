import { expect, test } from "vitest";
import { cardOf, cleanCard } from "../web/src/game/card.ts";
import { npcCard, NPCS, npcSongs } from "../web/src/game/others.ts";
import { idea } from "../web/src/game/dance.ts";
import { COUNTRIES, REGIONS } from "../web/src/game/atlas.ts";
import { move, open } from "../web/src/game/save.ts";
import { bent, LAG, led, moveAt, moved, packMoves, packVoice, rateFor, voiceAt, voiceText, withPath } from "../web/src/game/take.ts";
import { rude } from "../web/src/game/safe.ts";
import { COMMENTS, TOPICS } from "../web/src/game/card.ts";
import { talent } from "../web/src/game/people.ts";
import { begin, bestParts, candidate, chart, countryOf, demos, fansOf, homeOf, nextStep, part, play, rank, record, release, rolesFor, type Save, settle, share, sign, type Style } from "../web/src/game/state.ts";
import { today } from "../web/src/game/others.ts";
function start(style: Style, n: number, seed = 5): Save {
  const ids: number[] = [];
  for (let i = 0; ids.length < n; i++) { const t = candidate(seed, style, ids, i); if (t.sing >= 3 || i > 6) ids.push(t.id); }
  const a = sign(style, ids);
  a.name = "Tin Rockets"; a.named = a.dressed = true;
  return begin(a, seed);
}
const n0 = (a: { cast: unknown[] }) => a.cast.length > 1;
function make(s: Save, n: number, video = 1) {
  const a = s.act;
  const d = demos(s, a)[0]!;
  a.draft = { id: d.t.id, beat: d.t.beats[0]!, who: bestParts(a), mix: d.mix, ...(n0(a) ? { dance: idea(n % 6, n) } : {}) };
  a.draft.q = record(s, a, a.draft);
  return release(s, a, video);
}
/** Some days of making and playing, one song and one show a day. */
function days(s: Save, n: number) {
  for (let i = 0; i < n; i++) { make(s, i); play(s, i % 8, 0.5); s.day = today() - 1; settle(s); }
}
test("an artist grows by making things", () => {
  for (const [st, n] of [["star", 1], ["band", 4]] as const) {
    const s = start(st, n);
    make(s, 0);
    const first = fansOf(s.act);
    expect(first).toBeGreaterThan(300);
    days(s, 20);
    expect(fansOf(s.act)).toBeGreaterThan(first * 5);
  }
});
test("the steps lead from one to the next, and then a new song can start at once", () => {
  for (const st of ["star", "group"] as const) {
    const a = sign(st, st === "star" ? [1234] : [1234, 77, 905]);
    const s = begin(a, 3);
    expect(nextStep(s)).toBe("name"); a.named = true; a.name = "Tin Rockets";
    expect(nextStep(s)).toBe("dress"); a.dressed = true;
    expect(nextStep(s)).toBe("song");
    a.draft = { id: "skies", beat: "dance", who: bestParts(a), mix: false };
    if (st === "group") { expect(nextStep(s)).toBe("moves"); a.draft.dance = idea(1, 2); }
    expect(nextStep(s)).toBe("record");
    a.draft.q = record(s, a, a.draft);
    expect(nextStep(s)).toBe("release");
    release(s, a, 0);
    expect(nextStep(s)).toBe("song");
  }
});
test("everything can be released on the same day, as often as you like, and it all stays", () => {
  const s = start("group", 3);
  const a = s.act;
  let fans = 0;
  for (let i = 0; i < 40; i++) {
    make(s, i, i % 4);
    share(s, { k: "clip", s: a.songs[0]!.id, r: 1 }); share(s, { k: "cover", s: "skies", r: 2, o: "npc3" });
    share(s, { k: "video", s: a.songs[0]!.id, r: 3, v: i % 4 }); share(s, { k: "fans", s: "", r: 4 }); play(s, i % 8, 1);
    expect(fansOf(a)).toBeGreaterThan(fans); fans = fansOf(a);
  }
  expect(a.songs).toHaveLength(40);
  expect(a.posts).toHaveLength(240);
  expect(new Set(a.posts.map((p) => p.n)).size).toBe(240);
  // The same song twice stands on the chart as two songs
  const mine = chart(s).filter((r) => r.mine).map((r) => r.key);
  expect(new Set(mine).size).toBe(mine.length);
  expect(cleanCard(JSON.parse(JSON.stringify(cardOf(a))))).toBeTruthy();
});
test("days go by and nothing is ever taken away", () => {
  const s = start("star", 1);
  for (let i = 0; i < 4; i++) make(s, i);
  const before = structuredClone(s.act);
  settle(s);
  expect(s.act).toEqual(before);
  s.day = today() - 400; settle(s);
  expect(fansOf(s.act)).toBeGreaterThanOrEqual(fansOf(before));
  expect(s.act.songs.map((x) => x.id)).toEqual(before.songs.map((x) => x.id));
  expect(s.act.posts).toEqual(before.posts);
  s.act.songs.forEach((x, i) => { expect(x.total).toBeGreaterThanOrEqual(before.songs[i]!.total); expect(x.now).toBeLessThan(before.songs[i]!.now); });
  expect(s.day).toBe(today());
});
test("a save from the version with weeks, tours and races keeps its songs, posts and fans", () => {
  const s = start("band", 4);
  days(s, 3);
  const a = s.act as Save["act"] & Record<string, unknown>;
  a.songs.forEach((x, i) => { delete x.n; delete x.t; x.week = 3 - i; });
  a.posts.forEach((p) => { delete p.v; });
  a.posts.unshift({ n: 901, k: "tour", s: "", r: 1, w: 4, t: 20800, tn: 1, g: [0, 1, 2, 3] }, { n: 902, k: "race", s: a.songs[0]!.id, r: 1, w: 4, t: 20800 }, { n: 903, k: "award", s: "", r: 1, w: 4 }, { n: 904, k: "show", s: a.songs[0]!.id, r: 1, w: 4, c: 2, tn: 1 }, { n: 905, k: "practice", s: "", r: 0, w: 2 });
  a.seq = 905;
  Object.assign(a, { ready: 2, out: 4, show: 4, drill: 4, wall: 4, tours: 1, wins: 1, race: { now: 3, was: 2 }, tour: { n: 1, c: [0, 1, 2, 3], at: 2 } });
  const old = { v: 2, key: "0123456789abcdef0123456789abcdef", now: 0, list: [{ act: a, week: 4, goals: ["top20"], awards: [{ w: 12, prize: "Song of the Year", name: a.name, gid: a.gid }], seen: [], follows: ["npc1"], likes: [], said: {}, hidden: [], roll: 7 }] };
  const shelf = open(JSON.stringify(old), null, () => "x");
  const now = shelf.list[0]!;
  const was = structuredClone(now.act);
  settle(now); rank(now);
  expect(now.act.posts).toEqual(was.posts);
  expect(now.act.fans).toEqual(was.fans);
  expect(now.act.songs.map((x) => [x.id, x.total])).toEqual(was.songs.map((x) => [x.id, x.total]));
  expect(now.awards).toHaveLength(1);
  const c = cleanCard(JSON.parse(JSON.stringify(cardOf(now.act))))!;
  expect(c.posts.slice(0, 5).map((p) => p.k)).toEqual(["tour", "race", "award", "show", "practice"]);
  expect(c.posts[0]).toMatchObject({ tn: 1, g: [0, 1, 2, 3] });
  expect(c).not.toHaveProperty("tour");
  make(now, 9);
  expect(now.act.posts[0]!.n).toBeGreaterThan(905);
});
test("bands get a player for every part and the best singer gets the microphone", () => {
  for (let k = 0; k < 300; k++) for (const n of [2, 3, 4, 5]) {
    const ids = Array.from({ length: n }, (_, i) => 1 + k * 17 + i * 101);
    const r = rolesFor("band", ids);
    expect(r).toHaveLength(n);
    expect(new Set(r).size).toBe(n);
    if (n > 3) { const m = r.indexOf("mic"); expect(talent(ids[m]!).sing).toBe(Math.max(...ids.map((i) => talent(i).sing))); }
  }
});
test("everyone at auditions is a grown-up and comes from all over", () => {
  const seen = new Set<number>(); const skins = new Set<number>(); let man = 0;
  for (let i = 0; i < 4000; i++) { const t = talent(i * 37 + 1); expect(t.age).toBeGreaterThanOrEqual(18); seen.add(t.country); skins.add(t.look.skin); man += t.man ? 1 : 0; }
  expect(seen.size).toBeGreaterThan(30);
  expect(skins.size).toBe(10);
  expect(Math.abs(man / 4000 - 0.5)).toBeLessThan(0.05);
});
test("the chart is full, ordered, and holds the players' songs", () => {
  const s = start("group", 3);
  days(s, 3);
  rank(s);
  const c = chart(s, [{ key: "x", gid: "x", act: "Else", title: "T", plays: 9e9, mine: false, spread: [12, 12, 12, 12, 13, 13, 13, 13], home: 0 }]);
  expect(c[0]!.act).toBe("Else");
  expect(c.length).toBeGreaterThan(40);
  expect(c.some((r) => r.mine)).toBe(true);
  for (let i = 1; i < c.length; i++) expect(c[i]!.plays).toBeLessThanOrEqual(c[i - 1]!.plays);
  expect(npcSongs()).toHaveLength(NPCS);
  for (let i = 0; i < NPCS; i++) expect(cleanCard({ ...npcCard(`npc${i}`)!, gid: "abc1" }), `${i}`).toBeTruthy();
});
test("a card is rebuilt from what is allowed", () => {
  const s = start("band", 4);
  days(s, 2);
  const c = cardOf(s.act);
  const k = cleanCard(JSON.parse(JSON.stringify(c)))!;
  expect(k.songs).toEqual(c.songs);
  expect(k.cast).toEqual(c.cast);
  expect(k.posts).toEqual(c.posts);
  // Finger paths of a band come through as they are, and anything else in them does not
  const withBand = (band: unknown) => cleanCard({ ...c, songs: [{ ...c.songs[0], band }], posts: [] })!.songs[0]!.band;
  expect(withBand(["4aazz", "", "", "400"])).toEqual(["4aazz", "", "", "400"]);
  expect(JSON.stringify(withBand(["4<b>", "x".repeat(999), 7, { a: 1 }]) ?? [])).not.toMatch(/<|x{401}|7|a/);
  expect((withBand(Array(50).fill("400")) ?? []).length).toBeLessThanOrEqual(6);
  expect(cleanCard({ ...c, name: "Sh1t" })).toBeUndefined();
  expect(cleanCard({ ...c, cast: [{ id: 1, name: "f u c k" }] })).toBeUndefined();
  expect(cleanCard({ ...c, gid: "../x" })).toBeUndefined();
  const odd = cleanCard({ ...c, evil: "<b>", songs: [{ id: "zzz" }, { id: "skies", now: 1e99, title: "bad words" }], fits: [{ c1: "url(x)" }] })!;
  expect(JSON.stringify(odd)).not.toMatch(/evil|url|bad words|zzz/);
  expect(odd.songs[0]!.now).toBe(50_000_000);
});
test("a country's chart is a part of its region's, and home counts for more", () => {
  const spread = [40, 20, 10, 10, 5, 5, 5, 5];
  for (const gid of ["npc3", "abc12"]) REGIONS.forEach((_, r) => {
    const own = COUNTRIES.map((c, i) => (c.r === r ? i : -1)).filter((i) => i >= 0);
    const sum = own.reduce((n, c) => n + part(gid, spread, own[0]!, { r, c }), 0);
    expect(sum).toBeCloseTo(part(gid, spread, own[0]!, { r }));
    for (const c of own.slice(1)) expect(part(gid, spread, own[0]!, { r, c: own[0]! })).toBeGreaterThan(part(gid, spread, own[0]!, { r, c }));
  });
  const s = start("star", 1); days(s, 6);
  COUNTRIES.forEach((k, c) => {
    const list = chart(s, [], { r: k.r, c });
    expect(list.length, k.name).toBeGreaterThan(30);
    for (let i = 1; i < list.length; i++) expect(list[i]!.plays).toBeLessThanOrEqual(list[i - 1]!.plays);
  });
  expect(COUNTRIES[countryOf(s.act)]!.r).toBe(homeOf(s.act));
});
test("a company with several acts becomes several artists, and nothing is lost", () => {
  const acts = (["star", "band", "group"] as const).map((st, i) => { const s = start(st, i + 1, 5 + i); days(s, 2 + i); s.act.gid = `act${i}`; return s.act; });
  const key = "0123456789abcdef0123456789abcdef";
  const old = { v: 1, key, company: "Mango Records", money: 4000, week: 9, acts, goals: ["top20"], awards: [{ w: 12, prize: "Song of the Year", name: "Tin Rockets", gid: "act1" }], seen: [], liked: ["npc4", "npc9"], said: { "npc4:2": 3 }, hidden: ["bad-act"], roll: 77 };
  const text = JSON.stringify(old);
  const shelf = open(null, text, () => "x");
  expect(shelf.key).toBe(key);
  expect(shelf.list.map((x) => x.act)).toEqual(acts);
  expect(shelf.list.map((x) => x.awards.length)).toEqual([0, 1, 0]);
  expect(shelf.list.every((x) => x.follows.length === 2 && x.hidden.length === 1)).toBe(true);
  expect(shelf.list.filter((x) => x.said["npc4:2"]?.[0] === 3)).toHaveLength(1);
  expect(JSON.stringify(old)).toBe(text);
  // Opening it again changes nothing, and a broken save starts clean
  expect(open(JSON.stringify(shelf), text, () => "x")).toEqual(shelf);
  expect(open("{", null, () => key).list).toEqual([]);
  expect(move({ ...old, acts: [] } as never).list).toEqual([]);
});
test("what a finger did comes back the same, and a move is smooth", () => {
  const rate = rateFor(76);
  const list = Array.from({ length: 76 * rate }, (_, i): [number, number] | undefined => (i > 100 ? undefined : [Math.sin(i / 5), i % 20 < 10 ? 0.8 : -0.8]));
  const take = packMoves(list, rate);
  expect(take.length).toBeLessThanOrEqual(400);
  expect(take).toMatch(/^[0-9a-z]+$/);
  expect(moved(take)).toBe(true);
  expect(moved(packMoves(list.map(() => undefined), rate))).toBe(false);
  let last = moveAt(take, 2);
  for (let b = 2; b < 40; b += 1 / 24) { const p = moveAt(take, b); expect(Math.abs(p.y - last.y)).toBeLessThan(0.14); last = p; }
  expect(moveAt(take, 70).on).toBeLessThan(0.05);
  for (const n of [36, 140]) expect(packMoves(Array.from({ length: n * rateFor(n) }, () => [0, 0] as [number, number]), rateFor(n)).length).toBeLessThanOrEqual(400);
  const v = voiceText(Array.from({ length: 192 }, (_, i) => packVoice(i % 3 === 0, i % 10)));
  expect(v.length).toBe(192);
  expect(bent(v)).toBe(true);
  for (let i = 0; i < 192; i++) expect(voiceAt(v, Math.floor(i / 16), i % 16)).toEqual({ hold: i % 3 === 0, shake: i % 10 });
});
test("ready-made comments are clean, different, and all in a topic", () => {
  expect(COMMENTS.length).toBeGreaterThanOrEqual(120);
  expect(new Set(COMMENTS).size).toBe(COMMENTS.length);
  for (const c of COMMENTS) for (const w of c.split(" ")) if (!["got", "hard"].includes(w)) expect(rude(w), c).toBe(false);
  for (let i = 0; i < COMMENTS.length; i++) expect(TOPICS.some((t) => i >= t.from && i < t.to), `${i}`).toBe(true);
});
test("a whole band follows a finger, and one of them can have a path on top", () => {
  const list = (f: (i: number) => [number, number] | undefined) => packMoves(Array.from({ length: 144 }, (_, i) => f(i)), 4);
  const all = list((i) => [Math.sin(i / 9), 0.4]);
  const own = list((i) => (i < 60 ? [-0.9, -0.9] : undefined));
  const band = withPath(withPath(undefined, -1, all), 2, own);
  expect(band).toEqual([all, "", "", own]);
  // Each trails the one before, by the same path
  const p = led({ band }, 4, 10);
  expect(p[1]!.x).toBeCloseTo(led({ band }, 4, 10 - LAG)[0]!.x, 6);
  expect(p[3]!.x).toBeCloseTo(led({ band }, 4, 10 - 3 * LAG)[0]!.x, 6);
  // The one with a path of their own follows that, then goes back to the others without a jump
  expect(p[2]!.y).toBeLessThan(-0.85);
  expect(led({ band }, 4, 20)[2]!.y).toBeCloseTo(0.4, 1);
  let last = led({ band }, 4, 12)[2]!;
  for (let b = 12; b < 20; b += 1 / 24) { const q = led({ band }, 4, b)[2]!; expect(Math.hypot(q.x - last.x, q.y - last.y)).toBeLessThan(0.14); last = q; }
  // A new path for everyone starts over. Without one, only the chosen person moves. An old recording leads the first one alone.
  expect(withPath(band, -1, own)).toEqual([own]);
  expect(led({ band: withPath(undefined, 1, own) }, 3, 5).map((q) => !!q)).toEqual([false, true, false]);
  expect(led({ take: own }, 4, 5)).toHaveLength(1);
  expect(led({}, 4, 5)).toEqual([]);
});
