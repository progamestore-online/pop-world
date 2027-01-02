// The whole game as plain data, and what each step does to it.
import type { BeatId } from "../audio/beats.ts";
import { type Track, TRACKS, track } from "../audio/music.ts";
import type { Fit } from "../art/look.ts";
import type { Scene, } from "../art/scenes.ts";
import type { Role } from "../art/stage.ts";
import { COUNTRIES, type Mood, REGIONS } from "./atlas.ts";
import { CHOREOGRAPHERS } from "./dance.ts";
import { npcSongs, today } from "./others.ts";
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
/** What the group dances to a song: whose steps, and a move and a line-up for each quarter of it. */
export type Dance = { by: number; m: number[]; f: number[] };
export type Song = { id: string; beat: BeatId; q: number; week: number; now: number; total: number; peak: number; place: number; who: number[][]; mix: boolean; video: number; dance?: Dance; take?: string; voice?: string; band?: string[] };
/** `o` is the artist whose song a cover is of. `take` is how a finger moved the singer, `voice` how it bent the notes, and `band` how it led everyone or each one in a band. */
export type Post = { n: number; k: PostKind; s: string; r: number; w: number; /** The day it was posted. */ t?: number; /** The country a show was in. */ c?: number; /** The tour it was part of, and where that went. */ tn?: number; g?: number[]; o?: string; b?: BeatId; take?: string; voice?: string; band?: string[] };
export type PostKind = "video" | "show" | "practice" | "studio" | "hello" | "award" | "cover" | "fans" | "clip" | "tour" | "race";
export type Draft = { id: string; beat: BeatId; who: number[][]; mix: boolean; q?: number; dance?: Dance; take?: string; voice?: string; band?: string[] };
export type Act = {
  gid: string; name: string; style: Style; cast: Member[]; roles: Role[]; fits: Fit[]; pal: number; fans: number[]; songs: Song[]; posts: Post[]; draft?: Draft;
  /** From 0 to 3, better with each good practice. */
  ready: number; out: number; show: number; drill: number; seq: number; dressed: boolean; named: boolean;
  /** The week of the last posts, and how many there were. */
  wall?: { w: number; n: number };
  /** The tour they are on, and how many they have finished. */
  tour?: Tour; tours?: number;
  /** This week's chart race: who is in it, and the points from the show. Then how many they have won. */
  race?: { w: number; gids: string[] }; cheer?: { w: number; n: number }; wins?: number;
};
/** A name from `TOURS`, the countries in order, how many are played, and the fans won on the way. */
export type Tour = { n: number; c: number[]; at: number; fans: number };
/** One profile is one artist: a singer, a group or a band. */
export type Save = { week: number; act: Act; goals: string[]; awards: { w: number; gid: string; name: string; prize: string }[]; seen: string[]; follows: string[]; likes: string[]; said: Record<string, number[]>; hidden: string[]; roll: number };
export const MOST_ARTISTS = 6;
/** The start of a profile. */
export const begin = (act: Act, roll = Math.floor(Math.random() * 1e9)): Save => ({ week: 1, act, goals: [], awards: [], seen: [], follows: [], likes: [], said: {}, hidden: [], roll });
export const fansOf = (a: { fans: number[] }) => Math.round(a.fans.reduce((x, y) => x + y, 0));
export const solo = (a: { style: Style }) => STYLES[a.style].solo;
export const homeOf = (a: { cast: Member[] }) => COUNTRIES[talent(a.cast[0]?.id ?? 1).country]!.r;
const avg = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0);

// ---------- people to choose from ----------
/** Someone to choose. Most of them can do the job well. */
export function candidate(roll: number, style: Style, taken: number[], n: number): Talent {
  const used = new Set(taken);
  const names = new Set(taken.map((i) => talent(i).name));
  const r = dice(roll + n * 7919);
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
export function sign(style: Style, ids: number[]): Act {
  const gid = Array.from({ length: 6 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
  return { gid: `a${gid}`, name: "", style, cast: ids.map((id) => ({ id, name: talent(id).name })), roles: rolesFor(style, ids), fits: ids.map((id) => talent(id).fit), pal: 0, fans: REGIONS.map(() => 0), songs: [], posts: [], ready: 0, out: 0, show: 0, drill: 0, seq: 0, dressed: false, named: false };
}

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
/** The best singers for the two verses, everyone who can hold a tune for the chorus, and one for the bridge. */
export function bestParts(a: Pick<Act, "cast" | "roles">): number[][] {
  const order = a.cast.map((m, i) => [talent(m.id).sing + (a.roles[i] === "mic" ? 1.5 : 0) - (a.roles[i] === "drums" ? 0.6 : 0), i] as const).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
  const all = order.filter((i) => talent(a.cast[i]!.id).sing >= 3);
  return [[order[0]!], [order[1] ?? order[0]!], (all.length ? all : [order[0]!]).slice(0, 4), [order[2] ?? order[0]!]];
}
export const partsOf = (who: number[][]): number[][] => Array.from({ length: 16 }, (_, l) => who[l < 4 ? 0 : l < 8 ? 1 : l < 12 ? 2 : 3] ?? who[0] ?? [0]);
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
export const VIDEOS: { name: string; where: Scene; need: number; pull: number; line: string }[] = [
  { name: "Street video", where: "busker", need: 0, pull: 1, line: "Filmed round the corner." },
  { name: "Rooftop video", where: "rooftop", need: 2_000, pull: 1.3, line: "City lights behind you." },
  { name: "TV studio", where: "tv", need: 30_000, pull: 1.6, line: "A bright, colourful set." },
  { name: "Arena video", where: "arena", need: 300_000, pull: 2.1, line: "A giant screen and lights." },
];
/** How well the steps suit the song: 1 is plain, 1.15 is just right. Solo artists need no choreographer. */
export const danceFit = (d: { id: string; dance?: Dance }) => (d.dance ? (CHOREOGRAPHERS[d.dance.by]?.mood === track(d.id).mood ? 1.15 : 1.06) : 1);
/** The bigger an act is, the fewer people have never heard of them. */
const room = (fans: number) => 0.17 / (1 + fans / 4e6);
export type Launch = { plays: number; place: number; gained: number[]; lost: number; loved: number[]; first: boolean };
export function release(s: Save, a: Act, video: number): Launch {
  const d = a.draft!;
  const q = d.q ?? 50;
  const v = VIDEOS[video]!;
  const mood = track(d.id).mood;
  const loved = REGIONS.map((_, r) => r).filter((r) => taste(s.week, r) === mood);
  const before = fansOf(a);
  const pull = (q / 60) ** 2 * v.pull * (1 + loved.length * 0.12) * danceFit(d);
  const plays = Math.round(pull * (6000 + 2.4 * before ** 0.87) * (d.mix ? 0.7 : 1));
  const poor = q < 45;
  const home = homeOf(a);
  const want = REGIONS.map((_, r) => (r === home ? 3 : 1) * (loved.includes(r) ? 2.2 : 1));
  const sum = want.reduce((x, y) => x + y, 0);
  const gained = want.map((w) => (poor ? 0 : Math.round((plays * room(before) * w) / sum)));
  // A weak song costs a few fans, and nothing worse
  const lost = poor ? Math.round(before * 0.03) : 0;
  a.fans = a.fans.map((f, r) => Math.max(0, f + gained[r]! - (poor ? f * 0.03 : 0)));
  const first = !a.songs.length;
  const song: Song = { id: d.id, beat: d.beat, q, week: s.week, now: plays, total: plays, peak: 99, place: 99, who: d.who, mix: d.mix, video, ...(d.dance ? { dance: d.dance } : {}), ...(d.take ? { take: d.take } : {}), ...(d.voice ? { voice: d.voice } : {}), ...(d.band ? { band: d.band } : {}) };
  a.songs.unshift(song);
  a.out = s.week;
  a.ready = Math.max(0, a.ready - 1);
  a.draft = undefined;
  post(a, { k: "video", s: d.id, r: home, w: s.week, ...(d.take ? { take: d.take } : {}), ...(d.voice ? { voice: d.voice } : {}) });
  rank(s);
  return { plays, place: song.place, gained, lost, loved, first };
}
/** A wall keeps the newest 30 posts. */
export function post(a: Act, p: Omit<Post, "n">): Post { const x = { n: ++a.seq, t: today(), ...p }; a.posts.unshift(x); a.posts.length = Math.min(a.posts.length, 30); return x; }
export const POSTS_A_WEEK = 3;
export const postsLeft = (s: Save) => (s.act.wall?.w === s.week ? Math.max(0, POSTS_A_WEEK - s.act.wall.n) : POSTS_A_WEEK);
/** Put a clip, a cover or a picture with fans on the wall. Every post brings a few new fans. */
export function share(s: Save, p: { k: "clip" | "cover" | "fans"; s: string; r: number; o?: string; b?: BeatId; take?: string; voice?: string; band?: string[] }): number {
  const a = s.act;
  if (!postsLeft(s)) return 0;
  a.wall = a.wall?.w === s.week ? { w: s.week, n: a.wall.n + 1 } : { w: s.week, n: 1 };
  post(a, { ...p, w: s.week });
  const won = Math.round((p.k === "cover" ? 90 : 60) + 1.1 * fansOf(a) ** 0.62 * (p.take || p.voice || p.band ? 1.4 : 1));
  a.fans[p.r] = a.fans[p.r]! + won;
  return won;
}

// ---------- the chart ----------
export type Row = { key: string; gid: string; act: string; title: string; plays: number; mine: boolean; /** Of 100 fans, how many live in each region. */ spread: number[]; home: number };
export const titleOf = (x: { id: string; mix: boolean; beat: BeatId }) => track(x.id).title + (x.mix ? " (New Mix)" : "");
export const spreadOf = (fans: number[]) => { const all = fans.reduce((x, y) => x + y, 0); return fans.map((f) => (all ? Math.round((f / all) * 100) : 12)); };
export const countryOf = (a: { cast: Member[] }) => talent(a.cast[0]?.id ?? 1).country;
/** Where a chart is for: the world, one region, or one country. */
export type Place = { r?: number; c?: number };
/** How much of an artist's following is in a place. A country's part of its region is fixed for each artist, and bigger at home. */
export function part(gid: string, spread: number[], home: number, at: Place): number {
  const r = at.c !== undefined ? COUNTRIES[at.c]!.r : at.r;
  if (r === undefined) return 1;
  const there = (spread[r] ?? 0) / 100;
  if (at.c === undefined) return there;
  let seed = 7;
  for (const ch of gid) seed = (seed * 31 + ch.charCodeAt(0)) % 1_000_003;
  const weigh = (c: number) => 0.5 + dice(seed + c * 613)() + (c === home ? 2.5 : 0);
  const all = COUNTRIES.reduce((n, x, c) => (x.r === r ? n + weigh(c) : n), 0);
  return (there * weigh(at.c)) / all;
}
export function chart(s: Save, others: Row[] = [], at: Place = {}): Row[] {
  const a = s.act;
  const mine = a.songs.filter((x) => x.now > 500).map((x): Row => ({ key: `${a.gid}:${x.id}:${x.week}`, gid: a.gid, act: a.name, title: titleOf(x), plays: x.now, mine: true, spread: spreadOf(a.fans), home: countryOf(a) }));
  const all = [...mine, ...others.filter((o) => !o.mine), ...npcSongs()];
  const here = at.r === undefined && at.c === undefined ? all : all.map((x) => ({ ...x, plays: Math.round(x.plays * part(x.gid, x.spread, x.home, at)) })).filter((x) => x.plays > 0);
  return here.sort((x, y) => y.plays - x.plays);
}
let around: Row[] = [];
/** Songs by other players, from the shared world. */
export const setAround = (r: Row[]) => { around = r; };
export function rank(s: Save) {
  const c = chart(s, around);
  const a = s.act;
  for (const x of a.songs) { const i = c.findIndex((r) => r.key === `${a.gid}:${x.id}:${x.week}`); x.place = i < 0 ? 99 : i + 1; x.peak = Math.min(x.peak, x.place); }
}

// ---------- shows ----------
export const VENUES: { name: string; where: Scene; need: number; fans: number; crowd: number; line: string }[] = [
  { name: "Street corner", where: "busker", need: 0, fans: 300, crowd: 0.5, line: "Anyone can stop and listen." },
  { name: "Little club", where: "club", need: 3000, fans: 1200, crowd: 0.8, line: "Warm lights and a full room." },
  { name: "Festival", where: "festival", need: 40000, fans: 7000, crowd: 1, line: "Sunset on the big stage." },
  { name: "Arena", where: "arena", need: 400000, fans: 40000, crowd: 1, line: "Thousands of little lights." },
];
/** The biggest stage that is open to them. */
export const venueFor = (a: Act) => VENUES.reduce((b, v, i) => (fansOf(a) >= v.need ? i : b), 0);
/** Which country a show is in when only the part of the world was chosen. It moves on every week. */
export const countryIn = (r: number, week: number) => { const c = COUNTRIES.map((x, i) => (x.r === r ? i : -1)).filter((i) => i >= 0); return c[week % c.length]!; };
export function play(s: Save, venue: number, region: number, cheer: number, country = countryIn(region, s.week)): number {
  const a = s.act;
  const v = VENUES[venue]!;
  const best = Math.max(50, ...a.songs.slice(0, 3).map((x) => x.q));
  const k = (0.6 + best / 180) * (0.8 + cheer * 0.5) * (a.songs[0] && taste(s.week, region) === track(a.songs[0].id).mood ? 1.3 : 1);
  const t = a.tour && a.tour.c[a.tour.at] === country ? a.tour : undefined;
  const fans = Math.round(v.fans * k * (t ? LIFT[t.at]! : 1));
  a.fans[region] = a.fans[region]! + fans;
  a.show = s.week;
  a.cheer = { w: s.week, n: Math.round(100 + cheer * 100 + (t ? 200 : 0)) };
  post(a, { k: "show", s: a.songs[0]?.id ?? "", r: region, w: s.week, c: country, ...(t ? { tn: t.n } : {}) });
  if (t) {
    t.at++;
    t.fans += fans;
    if (t.at >= t.c.length) { a.tours = (a.tours ?? 0) + 1; delete a.tour; post(a, { k: "tour", s: a.songs[0]?.id ?? "", r: region, w: s.week, tn: t.n, g: t.c }); }
  }
  return fans;
}

// ---------- a world tour ----------
/** One show a week, in four cities. Each night is bigger than the last. */
export const TOURS = ["Hello World Tour", "Bright Lights Tour", "Big Heart Tour", "Dance All Night Tour", "Sunshine Tour", "Over the Moon Tour"];
export const STOPS = 4;
const LIFT = [1.1, 1.25, 1.4, 2];
export function startTour(s: Save, n: number, c: number[]): boolean {
  if (s.act.tour || !s.act.songs.length || c.length !== STOPS || new Set(c).size !== STOPS || !c.every((i) => COUNTRIES[i])) return false;
  s.act.tour = { n: n % TOURS.length, c: [...c], at: 0, fans: 0 };
  return true;
}
export const nextStop = (a: Act) => (a.tour ? COUNTRIES[a.tour.c[a.tour.at]!] : undefined);

// ---------- the week ----------
export type Week = { week: number; fans: number; songs: { title: string; from: number; to: number }[]; race?: { list: Runner[]; place: number; gift: number }; awards?: Prize[] };
export type Prize = { prize: string; list: { name: string; mine: boolean; gid: string }[]; win: number };
export function nextWeek(s: Save): Week {
  const a = s.act;
  const before = a.songs.filter((x) => x.place <= 60).map((x) => ({ x, from: x.place }));
  const had = fansOf(a);
  const race = finish(s);
  for (const x of a.songs) if (x.now > 0) {
    // Good songs stay around for longer
    x.now = Math.round(x.now * (0.58 + x.q * 0.0028));
    if (x.now < 300) x.now = 0;
    x.total += x.now;
    const r = Math.floor(dice(s.week + x.week * 7)() * 8);
    a.fans[r] = a.fans[r]! + Math.round(x.now * 0.08 * room(fansOf(a)));
  }
  s.week++;
  rank(s);
  a.race = { w: s.week, gids: line(s) };
  return { week: s.week, fans: fansOf(a) - had, songs: before.map(({ x, from }) => ({ title: titleOf(x), from, to: x.place })), ...(race ? { race } : {}), awards: s.week % 12 === 0 && a.songs.length ? prizes(s) : undefined };
}

// ---------- the weekly chart race ----------
/** An artist in the race, with the points they have so far. */
export type Runner = { gid: string; name: string; n: number; mine: boolean };
const RIVALS = 4;
const mark = (gid: string) => [...gid].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1_000_003, 7);
/** Who lines up this week: up to two artists from other players, someone they follow, and the game's own. */
function line(s: Save): string[] {
  const r = dice(s.week * 613 + (s.roll % 100_000));
  const mix = (g: string[]) => g.map((x) => ({ x, k: r() })).sort((p, q) => p.k - q.k).map((p) => p.x);
  const real = mix([...new Set(around.filter((x) => !x.mine && x.gid !== s.act.gid).map((x) => x.gid))]).slice(0, 2);
  const npc = npcSongs().map((x) => x.gid);
  const all = [...new Set([...real, ...mix(npc.filter((g) => s.follows.includes(g))).slice(0, 1), ...mix(npc)])].filter((g) => !s.hidden.includes(g));
  return mix(all.slice(0, RIVALS));
}
/** What counts this week. Everything they do already moves them along. */
export const racePoints = (s: Save) => {
  const a = s.act;
  const out = a.songs.find((x) => x.week === s.week);
  const posts = POSTS_A_WEEK - postsLeft(s);
  const best = Math.min(99, ...a.songs.map((x) => x.place));
  return [
    { id: "song", name: "Release a song", n: out ? 100 + out.q * 2 : 0, done: a.out >= s.week },
    { id: "show", name: a.tour ? "Play a tour show" : "Play a show", n: a.cheer?.w === s.week ? a.cheer.n : a.show >= s.week ? 150 : 0, done: a.show >= s.week },
    { id: "post", name: `Post ${POSTS_A_WEEK} times`, n: posts * 50, done: posts >= POSTS_A_WEEK },
    { id: "practice", name: "Practice", n: a.drill >= s.week ? 50 : 0, done: a.drill >= s.week },
    { id: "chart", name: "A song in the top 60", n: best <= 60 ? (61 - best) * 3 : 0, done: best <= 60 },
  ] as const;
};
/** Everyone in the race, first place first. The others keep moving while this artist does, and finish with the week. */
export function race(s: Save, over = false): Runner[] {
  const a = s.act;
  const parts = racePoints(s);
  const acts = (a.out >= s.week ? 1 : 0) + (a.show >= s.week ? 1 : 0) + (a.drill >= s.week ? 1 : 0) + POSTS_A_WEEK - postsLeft(s);
  const far = over ? 1 : 0.25 + (acts / 6) * 0.75;
  const known = new Map([...npcSongs(), ...around].map((x) => [x.gid, x.act]));
  const spare = npcSongs().map((x) => x.gid).filter((g) => !s.hidden.includes(g));
  const set = a.race?.w === s.week ? a.race.gids : [];
  // Someone who has left the world makes room for another
  const gids = [...new Set([...set.filter((g) => known.has(g) && !s.hidden.includes(g)), ...Array.from({ length: 12 }, (_, i) => spare[(s.week * 7 + i * 11) % spare.length]!)])].slice(0, RIVALS);
  const list = gids.map((gid, i): Runner => ({ gid, name: known.get(gid)!, n: Math.round(far * ([560, 470, 380, 290][i]! + dice(mark(gid) + s.week * 977)() * 110 + Math.min(10, a.wins ?? 0) * 10)), mine: false }));
  return [...list, { gid: a.gid, name: a.name, n: parts.reduce((x, p) => x + p.n, 0), mine: true }].sort((x, y) => y.n - x.n || (x.mine ? -1 : 1));
}
function finish(s: Save) {
  const a = s.act;
  if (!a.songs.length) return undefined;
  const list = race(s, true);
  const place = list.findIndex((x) => x.mine) + 1;
  const all = fansOf(a);
  const gift = place > 3 ? 0 : Math.round([300, 150, 80][place - 1]! + (all * [0.05, 0.025, 0.012][place - 1]!) / (1 + all / 2e6));
  const home = homeOf(a);
  a.fans[home] = a.fans[home]! + gift;
  if (place === 1) { a.wins = (a.wins ?? 0) + 1; post(a, { k: "race", s: a.songs[0]!.id, r: home, w: s.week }); }
  return { list, place, gift };
}
function prizes(s: Save): Prize[] {
  const a = s.act;
  const rivals = npcSongs();
  const r = dice(s.week * 71);
  const make = (prize: string, mine: { gid: string; name: string; plays: number }[], label: (x: Row) => string): Prize => {
    const best = [...mine].sort((a, b) => b.plays - a.plays)[0];
    const pool = [...rivals].sort(() => r() - 0.5).slice(0, 3);
    const list = [...(best ? [{ name: best.name, mine: true, gid: best.gid }] : []), ...pool.map((x) => ({ name: label(x), mine: false, gid: x.gid }))];
    const power = [best?.plays ?? 0, ...pool.map((x) => x.plays * (0.35 + r() * 0.5))].slice(best ? 0 : 1);
    return { prize, list, win: power.indexOf(Math.max(...power)) };
  };
  const all = a.songs.filter((x) => s.week - x.week <= 12).map((x) => ({ gid: a.gid, name: `${titleOf(x)}, ${a.name}`, plays: x.total }));
  const out = [make("Song of the season", all, (x) => `${x.title}, ${x.act}`), make("Artist of the season", [{ gid: a.gid, name: a.name, plays: fansOf(a) * 2 }], (x) => x.act)];
  for (const p of out) { const w = p.list[p.win]!; if (w.mine) { s.awards.unshift({ w: s.week, gid: w.gid, name: w.name, prize: p.prize }); post(a, { k: "award", s: a.songs[0]?.id ?? "", r: 0, w: s.week }); } }
  return out;
}

// ---------- goals ----------
const top = (s: Save) => Math.min(99, ...s.act.songs.map((x) => x.peak));
/** What to aim for, and the new fans that come with it. */
export const GOALS: { id: string; text: string; gift: number; done: (s: Save) => boolean }[] = [
  { id: "follow", text: "Follow 3 artists", gift: 100, done: (s) => s.follows.length >= 3 },
  { id: "song", text: "Release your first song", gift: 200, done: (s) => s.act.songs.length > 0 },
  { id: "say", text: "Comment on another artist's post", gift: 100, done: (s) => Object.values(s.said).some((c) => c.length > 0) },
  { id: "show", text: "Play a show", gift: 200, done: (s) => s.act.show > 0 },
  { id: "cover", text: "Post a cover of someone's song", gift: 300, done: (s) => s.act.posts.some((p) => p.k === "cover") },
  { id: "top40", text: "Get into the top 40", gift: 500, done: (s) => top(s) <= 40 },
  { id: "k10", text: "Reach 10,000 fans", gift: 500, done: (s) => fansOf(s.act) >= 10_000 },
  { id: "race", text: "Win a weekly chart race", gift: 500, done: (s) => (s.act.wins ?? 0) > 0 },
  { id: "tour", text: "Finish a world tour", gift: 2000, done: (s) => (s.act.tours ?? 0) > 0 },
  { id: "top20", text: "Get into the top 20", gift: 1000, done: (s) => top(s) <= 20 },
  { id: "k100", text: "Reach 100,000 fans", gift: 4000, done: (s) => fansOf(s.act) >= 100_000 },
  { id: "all8", text: "Have 5,000 fans in every region", gift: 4000, done: (s) => s.act.fans.every((f) => f >= 5000) },
  { id: "top5", text: "Get into the top 5", gift: 5000, done: (s) => top(s) <= 5 },
  { id: "award", text: "Win a World Pop Award", gift: 5000, done: (s) => s.awards.length > 0 },
  { id: "m1", text: "Reach 1 million fans", gift: 20_000, done: (s) => fansOf(s.act) >= 1_000_000 },
  { id: "one", text: "Get to number 1", gift: 50_000, done: (s) => top(s) <= 1 },
];
export function claim(s: Save): (typeof GOALS)[number][] {
  if (!s.act.named) return [];
  const won = GOALS.filter((g) => !s.goals.includes(g.id) && g.done(s));
  const home = homeOf(s.act);
  for (const g of won) { s.goals.push(g.id); s.act.fans[home] = s.act.fans[home]! + g.gift; }
  return won;
}
/** The one thing to do next. */
export type Step = "name" | "dress" | "follow" | "song" | "moves" | "record" | "release" | "show" | "week";
/** Groups and bands work with a choreographer. A solo artist is mostly about the song. */
export const needsMoves = (a: Act) => !solo(a);
/** On tour the show comes first, and a new song can wait until they are home. */
export function nextStep(s: Save, tour = !!s.act.tour): Step {
  const a = s.act;
  if (!a.named) return "name";
  if (!a.dressed) return "dress";
  if (tour) return a.show < s.week ? "show" : "week";
  if (!a.songs.length && !a.draft && s.follows.length < 3) return "follow";
  if (a.draft) return needsMoves(a) && !a.draft.dance ? "moves" : a.draft.q === undefined ? "record" : "release";
  if (a.out < s.week) return "song";
  if (a.show < s.week) return "show";
  return "week";
}
export const canRelease = (s: Save): string => (s.act.draft?.q === undefined ? "Record a song first" : s.act.out >= s.week ? "One release a week" : "");
/** 1234567 as 1.2M. */
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : Math.round(n).toLocaleString("en"));
