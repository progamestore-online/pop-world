// The whole game as plain data, and what each step does to it.
import type { BeatId } from "../audio/beats.ts";
import { type Track, TRACKS, track } from "../audio/music.ts";
import type { Fit } from "../art/look.ts";
import type { Scene, } from "../art/scenes.ts";
import type { Role } from "../art/stage.ts";
import { COUNTRIES, type Mood, REGIONS } from "./atlas.ts";
import { npcSongs } from "./others.ts";
import { dice, type Talent, talent } from "./people.ts";

export type Style = "star" | "guitar" | "piano" | "group" | "band";
export const STYLES: Record<Style, { name: string; line: string; solo: boolean }> = {
  star: { name: "Sing and dance", line: "One singer, big moves.", solo: true },
  guitar: { name: "Sing with a guitar", line: "One singer and six strings.", solo: true },
  piano: { name: "Sing at the keys", line: "One singer at the keyboard.", solo: true },
  group: { name: "Vocal group", line: "2 to 5 people who sing and dance.", solo: false },
  band: { name: "Live band", line: "2 to 5 people with guitars, keys and drums.", solo: false },
};
export type Member = { id: number; name: string };
export type Song = { id: string; beat: BeatId; q: number; week: number; now: number; total: number; peak: number; place: number; who: number[][]; mix: boolean; video: number };
export type Post = { n: number; k: PostKind; s: string; r: number; w: number };
export type PostKind = "video" | "show" | "practice" | "studio" | "hello" | "award";
export type Draft = { id: string; beat: BeatId; who: number[][]; mix: boolean; q?: number };
export type Act = {
  gid: string; name: string; style: Style; cast: Member[]; roles: Role[]; fits: Fit[]; pal: number; fans: number[]; songs: Song[]; posts: Post[]; draft?: Draft;
  /** From 0 to 3, better with each good practice. */
  ready: number; out: number; show: number; drill: number; seq: number; dressed: boolean; named: boolean;
};
export type Save = { v: 1; key: string; company: string; week: number; money: number; acts: Act[]; goals: string[]; awards: { w: number; gid: string; name: string; prize: string }[]; seen: string[]; liked: string[]; said: Record<string, number>; hidden: string[]; roll: number; made: number };

export const fresh = (key: string): Save => ({ v: 1, key, company: "", week: 1, money: 3000, acts: [], goals: [], awards: [], seen: [], liked: [], said: {}, hidden: [], roll: Math.floor(Math.random() * 1e9), made: 0 });
export const MOST_ACTS = 6;
export const fansOf = (a: { fans: number[] }) => Math.round(a.fans.reduce((x, y) => x + y, 0));
export const solo = (a: { style: Style }) => STYLES[a.style].solo;
export const homeOf = (a: { cast: Member[] }) => COUNTRIES[talent(a.cast[0]?.id ?? 1).country]!.r;
const avg = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0);

// ---------- auditions ----------
/** The next person at the audition. Those who can do the job come in more often than not. */
export function candidate(s: Save, style: Style, taken: number[], n: number): Talent {
  const used = new Set([...taken, ...s.acts.flatMap((a) => a.cast.map((m) => m.id))]);
  const names = new Set(taken.map((i) => talent(i).name));
  const r = dice(s.roll + n * 7919);
  let last = talent(1);
  for (let i = 0; i < 40; i++) {
    const t = talent(1000 + Math.floor(r() * 8_000_000));
    last = t;
    if (used.has(t.id) || names.has(t.name)) continue;
    if (n % 4 === 3) return t;
    if (style === "band" ? t.play >= 3 || t.sing >= 4 : style === "guitar" ? t.plays.includes("guitar") && t.sing >= 3 : style === "piano" ? t.plays.includes("keys") && t.sing >= 3 : style === "star" ? t.sing + t.dance >= 6 : t.sing >= 3 || t.dance >= 4) return t;
  }
  return last;
}
/** Who plays what: everyone gets something they can do, and the best singer gets the microphone. */
export function rolesFor(style: Style, ids: number[]): Role[] {
  if (style === "star" || style === "group") return ids.map(() => "dance");
  if (style === "guitar") return ["guitar"];
  if (style === "piano") return ["keys"];
  const need: Role[] = [[], ["guitar"], ["guitar", "drums"], ["guitar", "bass", "drums"], ["mic", "guitar", "bass", "drums"], ["mic", "guitar", "bass", "keys", "drums"]][ids.length] as Role[];
  const people = ids.map(talent);
  const out: (Role | undefined)[] = ids.map(() => undefined);
  if (need.includes("mic")) out[people.reduce((b, t, i) => (t.sing > people[b]!.sing ? i : b), 0)] = "mic";
  const rest = need.filter((r) => r !== "mic");
  for (const pass of [0, 1]) for (const role of [...rest]) { const i = people.findIndex((t, k) => !out[k] && (pass ? true : t.plays.includes(role))); if (i >= 0) { out[i] = role; rest.splice(rest.indexOf(role), 1); } }
  return out.map((r) => r ?? "guitar");
}
export function sign(s: Save, style: Style, ids: number[]): Act {
  const act: Act = { gid: `${(s.made + 1).toString(36)}${Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, "0")}`, name: "", style, cast: ids.map((id) => ({ id, name: talent(id).name })), roles: rolesFor(style, ids), fits: ids.map((id) => talent(id).fit), pal: 0, fans: REGIONS.map(() => 0), songs: [], posts: [], ready: 0, out: 0, show: 0, drill: 0, seq: 0, dressed: false, named: false };
  s.acts.push(act);
  s.made++;
  s.roll = (s.roll + 104729) % 1e9;
  return act;
}
export const COST_ACT = 1000;

// ---------- what the world likes ----------
const MOODS: Mood[] = ["bright", "sunny", "bold", "gentle"];
/** Tastes change every two weeks, by chance and not by place. */
export const taste = (week: number, region: number): Mood => MOODS[Math.floor(dice(Math.floor(week / 2) * 977 + region * 31 + 5)() * 4)]!;

// ---------- songs ----------
export function demos(s: Save, a: Act): { t: Track; mix: boolean }[] {
  const r = dice(s.week * 37 + a.cast[0]!.id);
  const used = new Set(a.songs.map((x) => x.id));
  const mixed = [...TRACKS].map((t) => ({ t, k: r() + (used.has(t.id) ? 2 : 0) })).sort((x, y) => x.k - y.k);
  return mixed.slice(0, 3).map(({ t }) => ({ t, mix: used.has(t.id) }));
}
/** The best singers for the two verses, and everyone who can hold a tune for the chorus. */
export function bestParts(a: Act): number[][] {
  const order = a.cast.map((m, i) => [talent(m.id).sing + (a.roles[i] === "mic" ? 1.5 : 0) - (a.roles[i] === "drums" ? 0.6 : 0), i] as const).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
  const all = order.filter((i) => talent(a.cast[i]!.id).sing >= 3);
  return [[order[0]!], [order[1] ?? order[0]!], (all.length ? all : [order[0]!]).slice(0, 4)];
}
export const partsOf = (who: number[][]): number[][] => Array.from({ length: 12 }, (_, l) => who[l < 4 ? 0 : l < 8 ? 1 : 2] ?? [0]);
/** How good a recording is, from 0 to 100, and what helped or held it back. */
export function record(s: Save, a: Act, d: Draft): { q: number; notes: { good: boolean; text: string }[] } {
  const t = track(d.id);
  const lead = d.who.flat().map((i) => talent(a.cast[i]!.id).sing);
  const moves = a.style === "star" || a.style === "group";
  const skill = avg(a.cast.map((m) => (moves ? talent(m.id).dance : talent(m.id).play)));
  const fit = t.beats[0] === d.beat ? 10 : t.beats.includes(d.beat) ? 7 : 0;
  const q = Math.round(Math.max(20, Math.min(99, 26 + avg(lead) * 7.6 + skill * 2.6 + fit + a.ready * 5 + dice(s.week * 13 + a.cast[0]!.id)() * 5)));
  const notes = [
    avg(lead) >= 3.6 ? { good: true, text: "Lovely singing" } : { good: false, text: "Some lines were out of tune" },
    fit ? { good: true, text: "The beat suits the song" } : { good: false, text: "The beat fights the song" },
    a.ready >= 2 ? { good: true, text: "Well practised" } : a.ready ? { good: true, text: "Practice helped" } : { good: false, text: "More practice would help" },
  ];
  return { q, notes };
}
export const VIDEOS: { name: string; where: Scene; cost: number; pull: number; line: string }[] = [
  { name: "Street video", where: "busker", cost: 0, pull: 1, line: "Filmed round the corner." },
  { name: "Rooftop video", where: "rooftop", cost: 1500, pull: 1.3, line: "City lights behind them." },
  { name: "TV studio", where: "tv", cost: 8000, pull: 1.6, line: "A bright, colourful set." },
  { name: "Arena video", where: "arena", cost: 40000, pull: 2.1, line: "A giant screen and lights." },
];
/** The bigger an act is, the fewer people have never heard of them. */
const room = (fans: number) => 0.17 / (1 + fans / 4e6);
export type Launch = { plays: number; place: number; gained: number[]; lost: number; money: number; loved: number[]; first: boolean };
export function release(s: Save, a: Act, video: number): Launch {
  const d = a.draft!;
  const q = d.q ?? 50;
  const v = VIDEOS[video]!;
  s.money -= Math.min(s.money, v.cost);
  const mood = track(d.id).mood;
  const loved = REGIONS.map((_, r) => r).filter((r) => taste(s.week, r) === mood);
  const before = fansOf(a);
  const pull = (q / 60) ** 2 * v.pull * (1 + loved.length * 0.12);
  const plays = Math.round(pull * (6000 + 2.4 * before ** 0.87) * (d.mix ? 0.7 : 1));
  const poor = q < 45;
  const home = homeOf(a);
  const want = REGIONS.map((_, r) => (r === home ? 3 : 1) * (loved.includes(r) ? 2.2 : 1));
  const sum = want.reduce((x, y) => x + y, 0);
  const gained = want.map((w) => (poor ? 0 : Math.round((plays * room(before) * w) / sum)));
  // A weak song costs a few fans and a little money, and nothing worse
  const lost = poor ? Math.round(before * 0.03) : 0;
  a.fans = a.fans.map((f, r) => Math.max(0, f + gained[r]! - (poor ? f * 0.03 : 0)));
  const money = poor ? -Math.min(s.money, 200) : Math.round(plays * 0.03);
  s.money += money;
  const first = !a.songs.length;
  const song: Song = { id: d.id, beat: d.beat, q, week: s.week, now: plays, total: plays, peak: 99, place: 99, who: d.who, mix: d.mix, video };
  a.songs.unshift(song);
  a.out = s.week;
  a.ready = Math.max(0, a.ready - 1);
  a.draft = undefined;
  post(a, "video", d.id, home, s.week);
  rank(s);
  return { plays, place: song.place, gained, lost, money, loved, first };
}
export function post(a: Act, k: PostKind, s: string, r: number, w: number) { a.posts.unshift({ n: ++a.seq, k, s, r, w }); a.posts.length = Math.min(a.posts.length, 8); }

// ---------- the chart ----------
export type Row = { key: string; gid: string; act: string; title: string; plays: number; mine: boolean };
export const titleOf = (x: { id: string; mix: boolean; beat: BeatId }) => track(x.id).title + (x.mix ? " (New Mix)" : "");
export function chart(s: Save, others: Row[] = []): Row[] {
  const mine = s.acts.flatMap((a) => a.songs.filter((x) => x.now > 500).map((x): Row => ({ key: `${a.gid}:${x.id}:${x.week}`, gid: a.gid, act: a.name, title: titleOf(x), plays: x.now, mine: true })));
  return [...mine, ...others.filter((o) => !o.mine), ...npcSongs()].sort((a, b) => b.plays - a.plays);
}
let around: Row[] = [];
/** Songs by other players, from the shared world. */
export const setAround = (r: Row[]) => { around = r; };
export function rank(s: Save) {
  const c = chart(s, around);
  for (const a of s.acts) for (const x of a.songs) { const i = c.findIndex((r) => r.key === `${a.gid}:${x.id}:${x.week}`); x.place = i < 0 ? 99 : i + 1; x.peak = Math.min(x.peak, x.place); }
}

// ---------- shows ----------
export const VENUES: { name: string; where: Scene; need: number; cost: number; fans: number; pay: number; crowd: number; line: string }[] = [
  { name: "Street corner", where: "busker", need: 0, cost: 0, fans: 300, pay: 250, crowd: 0.5, line: "Free to play. A hat for coins." },
  { name: "Little club", where: "club", need: 3000, cost: 600, fans: 1200, pay: 1500, crowd: 0.8, line: "Warm lights and a full room." },
  { name: "Festival", where: "festival", need: 40000, cost: 6000, fans: 7000, pay: 13000, crowd: 1, line: "Sunset on the big stage." },
  { name: "Arena", where: "arena", need: 400000, cost: 40000, fans: 40000, pay: 85000, crowd: 1, line: "Thousands of little lights." },
];
export function play(s: Save, a: Act, venue: number, region: number, cheer: number): { fans: number; money: number } {
  const v = VENUES[venue]!;
  const best = Math.max(50, ...a.songs.slice(0, 3).map((x) => x.q));
  const k = (0.6 + best / 180) * (0.8 + cheer * 0.5) * (a.songs[0] && taste(s.week, region) === track(a.songs[0].id).mood ? 1.3 : 1);
  const fans = Math.round(v.fans * k);
  const money = Math.round(v.pay * k - v.cost + Math.min(a.fans[region]! * 0.02, v.pay));
  a.fans[region] = a.fans[region]! + fans;
  s.money = Math.max(0, s.money + money);
  a.show = s.week;
  post(a, "show", a.songs[0]?.id ?? "", region, s.week);
  return { fans, money };
}

// ---------- the week ----------
export type Week = { week: number; money: number; songs: { act: string; title: string; from: number; to: number }[]; awards?: Prize[] };
export type Prize = { prize: string; list: { name: string; mine: boolean; gid: string }[]; win: number };
export function nextWeek(s: Save): Week {
  const before = s.acts.flatMap((a) => a.songs.filter((x) => x.place <= 60).map((x) => ({ a, x, from: x.place })));
  let money = 0;
  for (const a of s.acts) for (const x of a.songs) if (x.now > 0) {
    // Good songs stay around for longer
    x.now = Math.round(x.now * (0.58 + x.q * 0.0028));
    if (x.now < 300) x.now = 0;
    x.total += x.now;
    money += x.now * 0.03;
    const r = Math.floor(dice(s.week + x.week * 7)() * 8);
    a.fans[r] = a.fans[r]! + Math.round(x.now * 0.08 * room(fansOf(a)));
  }
  s.money += Math.round(money);
  s.week++;
  rank(s);
  return { week: s.week, money: Math.round(money), songs: before.map(({ a, x, from }) => ({ act: a.name, title: titleOf(x), from, to: x.place })), awards: s.week % 12 === 0 && s.acts.some((a) => a.songs.length) ? prizes(s) : undefined };
}
function prizes(s: Save): Prize[] {
  const acts = s.acts.filter((a) => a.songs.length);
  const rivals = npcSongs();
  const r = dice(s.week * 71);
  const make = (prize: string, mine: { gid: string; name: string; plays: number }[], label: (x: Row) => string): Prize => {
    const best = [...mine].sort((a, b) => b.plays - a.plays)[0];
    const pool = [...rivals].sort(() => r() - 0.5).slice(0, 3);
    const list = [...(best ? [{ name: best.name, mine: true, gid: best.gid }] : []), ...pool.map((x) => ({ name: label(x), mine: false, gid: x.gid }))];
    const power = [best?.plays ?? 0, ...pool.map((x) => x.plays * (0.35 + r() * 0.5))].slice(best ? 0 : 1);
    return { prize, list, win: power.indexOf(Math.max(...power)) };
  };
  const all = acts.flatMap((a) => a.songs.filter((x) => s.week - x.week <= 12).map((x) => ({ gid: a.gid, name: `${titleOf(x)}, ${a.name}`, plays: x.total })));
  const out = [make("Song of the season", all, (x) => `${x.title}, ${x.act}`), make("Act of the season", acts.map((a) => ({ gid: a.gid, name: a.name, plays: fansOf(a) * 2 })), (x) => x.act)];
  for (const p of out) { const w = p.list[p.win]!; if (w.mine) { s.awards.unshift({ w: s.week, gid: w.gid, name: w.name, prize: p.prize }); s.money += 5000; const a = s.acts.find((q) => q.gid === w.gid)!; post(a, "award", a.songs[0]?.id ?? "", 0, s.week); } }
  return out;
}

// ---------- goals ----------
const top = (s: Save) => Math.min(99, ...s.acts.flatMap((a) => a.songs.map((x) => x.peak)));
const most = (s: Save) => Math.max(0, ...s.acts.map(fansOf));
export const GOALS: { id: string; text: string; pay: number; done: (s: Save) => boolean }[] = [
  { id: "song", text: "Release your first song", pay: 500, done: (s) => s.acts.some((a) => a.songs.length > 0) },
  { id: "show", text: "Play a show", pay: 500, done: (s) => s.acts.some((a) => a.show > 0) },
  { id: "top40", text: "Get into the top 40", pay: 1000, done: (s) => top(s) <= 40 },
  { id: "k10", text: "Reach 10,000 fans", pay: 1500, done: (s) => most(s) >= 10_000 },
  { id: "both", text: "Have a solo artist and a band", pay: 2000, done: (s) => s.acts.some(solo) && s.acts.some((a) => !solo(a)) },
  { id: "top20", text: "Get into the top 20", pay: 3000, done: (s) => top(s) <= 20 },
  { id: "k100", text: "Reach 100,000 fans", pay: 6000, done: (s) => most(s) >= 100_000 },
  { id: "all8", text: "Have 5,000 fans in every region", pay: 8000, done: (s) => s.acts.some((a) => a.fans.every((f) => f >= 5000)) },
  { id: "top5", text: "Get into the top 5", pay: 10000, done: (s) => top(s) <= 5 },
  { id: "award", text: "Win a World Pop Award", pay: 10000, done: (s) => s.awards.length > 0 },
  { id: "m1", text: "Reach 1 million fans", pay: 25000, done: (s) => most(s) >= 1_000_000 },
  { id: "one", text: "Get to number 1", pay: 50000, done: (s) => top(s) <= 1 },
];
export function claim(s: Save): (typeof GOALS)[number][] {
  const won = GOALS.filter((g) => !s.goals.includes(g.id) && g.done(s));
  for (const g of won) { s.goals.push(g.id); s.money += g.pay; }
  return won;
}
/** The one thing to do next. */
export type Step = "name" | "dress" | "song" | "record" | "release" | "show" | "week";
export function nextStep(s: Save, a: Act): Step {
  if (!a.named) return "name";
  if (!a.dressed) return "dress";
  if (a.draft?.q !== undefined) return "release";
  if (a.draft) return "record";
  if (a.out < s.week) return "song";
  if (a.show < s.week) return "show";
  return "week";
}
export const canRelease = (s: Save, a: Act): string => (a.draft?.q === undefined ? "Record a song first" : a.out >= s.week ? "One release a week" : "");
/** 1234567 as 1.2M. */
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : Math.round(n).toLocaleString("en"));
export const cash = (n: number) => `${n < 0 ? "-" : ""}$${short(Math.abs(n))}`;
