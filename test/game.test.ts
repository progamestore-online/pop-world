import { expect, test } from "vitest";
import { cardOf, cleanCard } from "../web/src/game/card.ts";
import { npcCard, NPCS, npcSongs } from "../web/src/game/others.ts";
import { talent } from "../web/src/game/people.ts";
import { bestParts, candidate, canRelease, chart, claim, demos, fansOf, fresh, nextStep, nextWeek, play, rank, record, release, rolesFor, type Save, sign, type Style, VENUES, VIDEOS } from "../web/src/game/state.ts";
function start(style: Style, n: number, seed = 5): Save {
  const s = fresh("k");
  s.roll = seed;
  s.company = "Mango";
  const ids: number[] = [];
  for (let i = 0; ids.length < n; i++) { const t = candidate(s, style, ids, i); if (t.sing >= 3 || i > 6) ids.push(t.id); }
  const a = sign(s, style, ids);
  a.name = "Tin Rockets"; a.named = a.dressed = true;
  return s;
}
function weeks(s: Save, n: number, drill = true) {
  const a = s.acts[0]!;
  const log: string[] = [];
  for (let w = 0; w < n; w++) {
    if (drill) a.ready = Math.min(3, a.ready + 1);
    const d = demos(s, a)[0]!;
    a.draft = { id: d.t.id, beat: d.t.beats[0]!, who: bestParts(a), mix: d.mix };
    a.draft.q = record(s, a, a.draft).q;
    const q = a.draft.q;
    const v = VIDEOS.reduce((b, x, i) => (x.cost * 4 <= s.money ? i : b), 0);
    const r = release(s, a, v);
    const ven = VENUES.reduce((b, x, i) => (x.need <= fansOf(a) && x.cost <= s.money ? i : b), 0);
    play(s, a, ven, w % 8, 0.5);
    claim(s);
    log.push(`w${s.week} q${q} plays ${r.plays} #${r.place} fans ${fansOf(a)} $${s.money} v${ven}`);
    nextWeek(s);
  }
  return log;
}
test("a new act climbs step by step", () => {
  for (const [st, n] of [["star", 1], ["band", 4]] as const) {
    const s = start(st, n);
    const log = weeks(s, 30);
    expect(fansOf(s.acts[0]!)).toBeGreaterThan(100_000);
    expect(s.goals).toContain("top20");
    expect(s.money).toBeGreaterThanOrEqual(0);
  }
});
test("the steps lead from one to the next and a new act can release at once", () => {
  const s = fresh("k");
  s.company = "Mango";
  const a = sign(s, "star", [1234]);
  expect(nextStep(s, a)).toBe("name"); a.named = true;
  expect(nextStep(s, a)).toBe("dress"); a.dressed = true;
  expect(nextStep(s, a)).toBe("song");
  a.draft = { id: "skies", beat: "dance", who: bestParts(a), mix: false };
  expect(nextStep(s, a)).toBe("record");
  a.draft.q = record(s, a, a.draft).q;
  expect(nextStep(s, a)).toBe("release");
  expect(canRelease(s, a)).toBe("");
  release(s, a, 0);
  expect(nextStep(s, a)).toBe("show");
  play(s, a, 0, 0, 1);
  expect(nextStep(s, a)).toBe("week");
  nextWeek(s);
  expect(nextStep(s, a)).toBe("song");
});
test("a weak song costs a little and nothing worse", () => {
  const s = start("star", 1);
  const a = s.acts[0]!;
  a.fans = a.fans.map(() => 1000);
  a.draft = { id: "skies", beat: "dhol", who: [[0], [0], [0]], mix: false, q: 30 };
  const r = release(s, a, 0);
  expect(r.lost).toBe(240);
  expect(fansOf(a)).toBe(7760);
  expect(s.money).toBe(2800);
  expect(s.acts).toHaveLength(1);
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
  const c = chart(s, [{ key: "x", gid: "x", act: "Else", title: "T", plays: 9e9, mine: false }]);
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
  const c = cardOf(s.acts[0]!, "Mango");
  const k = cleanCard(JSON.parse(JSON.stringify(c)))!;
  expect(k.songs).toEqual(c.songs);
  expect(k.cast).toEqual(c.cast);
  expect(k.posts).toEqual(c.posts);
  expect(cleanCard({ ...c, name: "Sh1t" })).toBeUndefined();
  expect(cleanCard({ ...c, cast: [{ id: 1, name: "f u c k" }] })).toBeUndefined();
  expect(cleanCard({ ...c, gid: "../x" })).toBeUndefined();
  const odd = cleanCard({ ...c, evil: "<b>", songs: [{ id: "zzz" }, { id: "skies", now: 1e99, title: "bad words" }], fits: [{ c1: "url(x)" }] })!;
  expect(JSON.stringify(odd)).not.toMatch(/evil|url|bad words|zzz/);
  expect(odd.songs[0]!.now).toBe(50_000_000);
});
