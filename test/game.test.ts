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
import { begin, bestParts, candidate, canRelease, chart, claim, countryOf, demos, fansOf, homeOf, nextStep, nextWeek, part, play, postsLeft, race, rank, record, release, rolesFor, type Save, share, sign, startTour, STOPS, TOURS, type Style, VENUES, VIDEOS } from "../web/src/game/state.ts";
function start(style: Style, n: number, seed = 5): Save {
  const ids: number[] = [];
  for (let i = 0; ids.length < n; i++) { const t = candidate(seed, style, ids, i); if (t.sing >= 3 || i > 6) ids.push(t.id); }
  const a = sign(style, ids);
  a.name = "Tin Rockets"; a.named = a.dressed = true;
  return begin(a, seed);
}
const n0 = (a: { cast: unknown[] }) => a.cast.length > 1;
function weeks(s: Save, n: number, drill = true) {
  const a = s.act;
  const log: string[] = [];
  for (let w = 0; w < n; w++) {
    if (drill) a.ready = Math.min(3, a.ready + 1);
    const d = demos(s, a)[0]!;
    a.draft = { id: d.t.id, beat: d.t.beats[0]!, who: bestParts(a), mix: d.mix, ...(n0(a) ? { dance: idea(w % 6, w) } : {}) };
    a.draft.q = record(s, a, a.draft).q;
    const q = a.draft.q;
    const v = VIDEOS.reduce((b, x, i) => (x.need <= fansOf(a) ? i : b), 0);
    const r = release(s, a, v);
    const ven = VENUES.reduce((b, x, i) => (x.need <= fansOf(a) ? i : b), 0);
    play(s, ven, w % 8, 0.5);
    claim(s);
    log.push(`w${s.week} q${q} plays ${r.plays} #${r.place} fans ${fansOf(a)} v${ven}`);
    nextWeek(s);
  }
  return log;
}
test("a new act climbs step by step", () => {
  for (const [st, n] of [["star", 1], ["band", 4]] as const) {
    const s = start(st, n);
    const log = weeks(s, 30);
    expect(fansOf(s.act)).toBeGreaterThan(100_000);
    expect(s.goals).toContain("top20");
    expect(log.length).toBe(30);
  }
});
test("the steps lead from one to the next, and the first song can come out at once", () => {
  for (const st of ["star", "group"] as const) {
    const a = sign(st, st === "star" ? [1234] : [1234, 77, 905]);
    const s = begin(a, 3);
    expect(nextStep(s)).toBe("name"); a.named = true; a.name = "Tin Rockets";
    expect(nextStep(s)).toBe("dress"); a.dressed = true;
    expect(nextStep(s)).toBe("follow"); s.follows = ["npc1", "npc2", "npc3"];
    expect(nextStep(s)).toBe("song");
    a.draft = { id: "skies", beat: "dance", who: bestParts(a), mix: false };
    if (st === "group") { expect(nextStep(s)).toBe("moves"); a.draft.dance = idea(1, 2); }
    expect(nextStep(s)).toBe("record");
    a.draft.q = record(s, a, a.draft).q;
    expect(nextStep(s)).toBe("release");
    expect(canRelease(s)).toBe("");
    release(s, a, 0);
    expect(nextStep(s)).toBe("show");
    play(s, 0, 0, 1);
    expect(nextStep(s)).toBe("week");
    nextWeek(s);
    expect(nextStep(s)).toBe("song");
  }
});
test("a weak song costs a few fans and nothing worse", () => {
  const s = start("star", 1);
  const a = s.act;
  a.fans = a.fans.map(() => 1000);
  a.draft = { id: "skies", beat: "dhol", who: [[0], [0], [0]], mix: false, q: 30 };
  const r = release(s, a, 0);
  expect(r.lost).toBe(240);
  expect(fansOf(a)).toBe(7760);
});
test("three posts of your own a week", () => {
  const s = start("star", 1);
  const n = s.act.posts.length;
  for (let i = 0; i < 5; i++) share(s, { k: "fans", s: "", r: i });
  expect(s.act.posts.length).toBe(n + 3);
  expect(postsLeft(s)).toBe(0);
  nextWeek(s);
  expect(postsLeft(s)).toBe(3);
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
  weeks(s, 3);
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
  weeks(s, 2);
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
  const s = start("star", 1); weeks(s, 6);
  COUNTRIES.forEach((k, c) => {
    const list = chart(s, [], { r: k.r, c });
    expect(list.length, k.name).toBeGreaterThan(30);
    for (let i = 1; i < list.length; i++) expect(list[i]!.plays).toBeLessThanOrEqual(list[i - 1]!.plays);
  });
  expect(COUNTRIES[countryOf(s.act)]!.r).toBe(homeOf(s.act));
});
test("a company with several acts becomes several artists, and nothing is lost", () => {
  const acts = (["star", "band", "group"] as const).map((st, i) => { const s = start(st, i + 1, 5 + i); weeks(s, 2 + i); s.act.gid = `act${i}`; return s.act; });
  const key = "0123456789abcdef0123456789abcdef";
  const old = { v: 1, key, company: "Mango Records", money: 4000, week: 9, acts, goals: ["top20"], awards: [{ w: 12, prize: "Song of the Year", name: "Tin Rockets", gid: "act1" }], seen: [], liked: ["npc4", "npc9"], said: { "npc4:2": 3 }, hidden: ["bad-act"], roll: 77 };
  const text = JSON.stringify(old);
  const shelf = open(null, text, () => "x");
  expect(shelf.key).toBe(key);
  expect(shelf.list.map((x) => x.act)).toEqual(acts);
  expect(shelf.list.map((x) => x.awards.length)).toEqual([0, 1, 0]);
  expect(shelf.list.every((x) => x.week === 9 && x.follows.length === 2 && x.hidden.length === 1)).toBe(true);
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

test("a world tour is four cities, one a week, and each night is bigger", () => {
  const s = start("group", 4);
  const go = [...new Set(COUNTRIES.map((c) => c.r))].slice(2, 6).map((r) => COUNTRIES.findIndex((c) => c.r === r));
  expect(startTour(s, 1, go)).toBe(false);
  weeks(s, 1);
  expect(startTour(s, 1, go.slice(1))).toBe(false);
  expect(startTour(s, 1, [go[0]!, go[0]!, go[1]!, go[2]!])).toBe(false);
  expect(startTour(s, 1, [...go.slice(1), 9999])).toBe(false);
  expect(startTour(s, 1, go)).toBe(true);
  expect(startTour(s, 2, go)).toBe(false);
  const won: number[] = [];
  for (let i = 0; i < STOPS; i++) {
    expect(s.act.tour!.at).toBe(i);
    // Everyone else can see where they go next
    const k = cleanCard(JSON.parse(JSON.stringify(cardOf(s.act))))!;
    expect(k.tour).toEqual({ n: 1, c: go, at: i });
    won.push(play(s, 1, COUNTRIES[go[i]!]!.r, 0.5, go[i]!));
    expect(s.act.posts.find((p) => p.k === "show")).toMatchObject({ c: go[i], tn: 1 });
    nextWeek(s);
  }
  expect(won[3]!).toBeGreaterThan(won[0]! * 1.3);
  expect(s.act.tour).toBeUndefined();
  expect(s.act.tours).toBe(1);
  expect(s.act.posts[0]).toMatchObject({ k: "tour", tn: 1, g: go });
  expect(claim(s).map((g) => g.id)).toContain("tour");
  expect(cleanCard(JSON.parse(JSON.stringify(cardOf(s.act))))!.posts).toEqual(cardOf(s.act).posts);
  const odd = cleanCard({ ...cardOf(s.act), tour: { n: 99, c: [1, "<b>", 3, 999], at: 50 } })!;
  expect(odd.tour!.n).toBeLessThan(TOURS.length);
  expect(odd.tour!.c.every((i) => COUNTRIES[i])).toBe(true);
  expect(JSON.stringify(odd)).not.toContain("<b>");
  expect(cleanCard({ ...cardOf(s.act), tour: { c: [1] } })!.tour).toBeUndefined();
});

test("the weekly chart race: everything counts, and a busy week can win", () => {
  const s = start("group", 4);
  expect(race(s)).toHaveLength(5);
  weeks(s, 1);
  // An old save has no race yet, and gets the same rivals each time it is opened
  const old = JSON.parse(JSON.stringify(s)) as Save;
  delete old.act.race; delete old.act.wins; delete old.act.cheer;
  expect(race(old).map((x) => x.gid)).toEqual(race(old).map((x) => x.gid));
  expect(race(old)).toHaveLength(5);
  nextWeek(old);
  expect(old.act.race!.gids).toHaveLength(4);
  // Nobody falls back during the week, and the end is never behind what was shown
  const gids = race(s).map((x) => x.gid).sort();
  const before = race(s).find((x) => x.mine)!.n;
  play(s, 1, 0, 1);
  const now = race(s);
  expect(now.map((x) => x.gid).sort()).toEqual(gids);
  expect(now.find((x) => x.mine)!.n).toBeGreaterThan(before);
  const end = race(s, true);
  for (const x of now) expect(end.find((y) => y.gid === x.gid)!.n).toBeGreaterThanOrEqual(x.n);
  // An idle week comes last, and nothing is taken away
  const idle = start("group", 4); weeks(idle, 1); nextWeek(idle);
  const f = fansOf(idle.act);
  const w = nextWeek(idle);
  expect(w.race!.place).toBeGreaterThan(3);
  expect(w.race!.gift).toBe(0);
  expect(fansOf(idle.act)).toBeGreaterThanOrEqual(f * 0.9);
  // Busy weeks: some are won, not all
  const busy = start("group", 4);
  weeks(busy, 20);
  expect(busy.act.wins ?? 0).toBeGreaterThan(0);
  expect(busy.act.wins!).toBeLessThan(20);
  expect(busy.goals).toContain("race");
  expect(cleanCard(JSON.parse(JSON.stringify(cardOf(busy.act))))!.posts).toEqual(cardOf(busy.act).posts);
});
