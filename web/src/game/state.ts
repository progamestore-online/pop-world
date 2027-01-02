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
/** `n` tells two releases of the same song apart, and `t` is the day it came out. Older ones have the week instead. */
export type Song = { id: string; beat: BeatId; q: number; n?: number; t?: number; week?: number; now: number; total: number; peak: number; place: number; who: number[][]; mix: boolean; video: number; dance?: Dance; take?: string; voice?: string; band?: string[] };
/** `o` is the artist whose song a cover is of. `take` is how a finger moved the singer, `voice` how it bent the notes, and `band` how it led everyone or each one in a band. */
export type Post = { n: number; k: PostKind; s: string; r: number; w: number; /** The day it was posted. */ t?: number; /** The country a show was in. */ c?: number; /** Which set a video was filmed on. */ v?: number; /** From earlier versions: the tour it was part of, and where that went. */ tn?: number; g?: number[]; o?: string; b?: BeatId; take?: string; voice?: string; band?: string[] };
export type PostKind = "video" | "show" | "practice" | "studio" | "hello" | "award" | "cover" | "fans" | "clip" | "tour" | "race";
export type Draft = { id: string; beat: BeatId; who: number[][]; mix: boolean; q?: number; dance?: Dance; take?: string; voice?: string; band?: string[] };
export type Act = {
  gid: string; name: string; style: Style; cast: Member[]; roles: Role[]; fits: Fit[]; pal: number; fans: number[]; songs: Song[]; posts: Post[]; draft?: Draft;
  seq: number; dressed: boolean; named: boolean;
};
/** One profile is one artist: a singer, a group or a band. */
export type Save = { /** The last day that was counted. */ day?: number; act: Act; /** From earlier versions. */ awards: { w: number; gid: string; name: string; prize: string }[]; seen: string[]; follows: string[]; likes: string[]; said: Record<string, number[]>; hidden: string[]; roll: number };
export const MOST_ARTISTS = 6;
/** The start of a profile. */
export const begin = (act: Act, roll = Math.floor(Math.random() * 1e9)): Save => ({ day: today(), act, awards: [], seen: [], follows: [], likes: [], said: {}, hidden: [], roll });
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
  return { gid: `a${gid}`, name: "", style, cast: ids.map((id) => ({ id, name: talent(id).name })), roles: rolesFor(style, ids), fits: ids.map((id) => talent(id).fit), pal: 0, fans: REGIONS.map(() => 0), songs: [], posts: [], seq: 0, dressed: false, named: false };
}

// ---------- what the world likes ----------
const MOODS: Mood[] = ["bright", "sunny", "bold", "gentle"];
/** Tastes change every two weeks, by chance and not by place. */
export const taste = (region: number, day = today()): Mood => MOODS[Math.floor(dice(Math.floor(day / 14) * 977 + region * 31 + 5)() * 4)]!;

// ---------- songs ----------
export function demos(s: Save, a: Act): { t: Track; mix: boolean }[] {
  const r = dice((s.roll % 1_000_000) + a.seq * 37 + a.cast[0]!.id);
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
/** How well a recording turned out, from 50 to 99. Every take is good enough to release. */
export function record(s: Save, a: Act, d: Draft): number {
  const t = track(d.id);
  const moves = a.style === "star" || a.style === "group";
  const skill = avg(a.cast.map((m) => (moves ? talent(m.id).dance : talent(m.id).play)));
  const fit = t.beats[0] === d.beat ? 10 : t.beats.includes(d.beat) ? 7 : 0;
  return Math.round(Math.max(50, Math.min(99, 34 + avg(d.who.flat().map((i) => talent(a.cast[i]!.id).sing)) * 7.6 + skill * 2.6 + fit + dice((s.roll % 1_000_000) + a.seq * 13)() * 5)));
}
/** Where a video can be filmed. All of them are open to everyone. */
export const VIDEOS: { name: string; where: Scene; line: string }[] = [
  { name: "Street video", where: "busker", line: "Filmed round the corner." },
  { name: "Rooftop video", where: "rooftop", line: "City lights behind you." },
  { name: "TV studio", where: "tv", line: "A bright, colourful set." },
  { name: "Arena video", where: "arena", line: "A giant screen and lights." },
];
/** How well the steps suit the song: 1 is plain, 1.15 is just right. Solo artists need no choreographer. */
export const danceFit = (d: { id: string; dance?: Dance }) => (d.dance ? (CHOREOGRAPHERS[d.dance.by]?.mood === track(d.id).mood ? 1.15 : 1.06) : 1);
/** Do as much as you like. Things made on the same day share the people who are listening. */
const shared = (a: Act, k: PostKind[]) => 1 + 0.35 * a.posts.filter((p) => p.t === today() && k.includes(p.k)).length;
/** The bigger an act is, the fewer people have never heard of them. */
const room = (fans: number) => 0.17 / (1 + fans / 4e6);
export type Launch = { plays: number; place: number; gained: number[]; loved: number[]; first: boolean };
export function release(s: Save, a: Act, video: number): Launch {
  const d = a.draft!;
  const q = d.q ?? 50;
  const mood = track(d.id).mood;
  const loved = REGIONS.map((_, r) => r).filter((r) => taste(r) === mood);
  const before = fansOf(a);
  const pull = (q / 60) ** 2 * 1.3 * (1 + loved.length * 0.12) * danceFit(d);
  const plays = Math.round((pull * (6000 + 2.4 * before ** 0.87) * (d.mix ? 0.7 : 1)) / shared(a, ["video"]));
  const home = homeOf(a);
  const want = REGIONS.map((_, r) => (r === home ? 3 : 1) * (loved.includes(r) ? 2.2 : 1));
  const sum = want.reduce((x, y) => x + y, 0);
  const gained = want.map((w) => Math.round((plays * room(before) * w) / sum));
  a.fans = a.fans.map((f, r) => f + gained[r]!);
  const first = !a.songs.length;
  const song: Song = { id: d.id, beat: d.beat, q, n: ++a.seq, t: today(), now: plays, total: plays, peak: 99, place: 99, who: d.who, mix: d.mix, video, ...(d.dance ? { dance: d.dance } : {}), ...(d.take ? { take: d.take } : {}), ...(d.voice ? { voice: d.voice } : {}), ...(d.band ? { band: d.band } : {}) };
  a.songs.unshift(song);
  a.draft = undefined;
  post(a, { k: "video", s: d.id, r: home, w: 1, v: video, b: d.beat, ...(d.take ? { take: d.take } : {}), ...(d.voice ? { voice: d.voice } : {}), ...(d.band ? { band: d.band } : {}) });
  rank(s);
  return { plays, place: song.place, gained, loved, first };
}
/** A wall keeps the newest 500 posts. */
export function post(a: Act, p: Omit<Post, "n">): Post { const x = { n: ++a.seq, t: today(), ...p }; a.posts.unshift(x); a.posts.length = Math.min(a.posts.length, 500); return x; }
/** Put a clip, a cover, a video or a picture with fans on the wall. Every post brings a few new fans. */
export function share(s: Save, p: { k: "clip" | "cover" | "fans" | "video"; s: string; r: number; v?: number; o?: string; b?: BeatId; take?: string; voice?: string; band?: string[] }): number {
  const a = s.act;
  const won = Math.round(((p.k === "cover" ? 90 : 60) + 1.1 * fansOf(a) ** 0.62 * (p.take || p.voice || p.band ? 1.4 : 1)) / shared(a, ["clip", "cover", "fans", "video"]));
  post(a, { ...p, w: 1 });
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
const songKey = (a: Act, x: Song) => `${a.gid}:${x.n ?? `${x.id}:${x.week}`}`;
export function chart(s: Save, others: Row[] = [], at: Place = {}): Row[] {
  const a = s.act;
  const mine = a.songs.filter((x) => x.now > 500).map((x): Row => ({ key: songKey(a, x), gid: a.gid, act: a.name, title: titleOf(x), plays: x.now, mine: true, spread: spreadOf(a.fans), home: countryOf(a) }));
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
  for (const x of a.songs) { const i = c.findIndex((r) => r.key === songKey(a, x)); x.place = i < 0 ? 99 : i + 1; x.peak = Math.min(x.peak, x.place); }
}

// ---------- shows ----------
/** All the stages are open to everyone. */
export const VENUES: { name: string; where: Scene; crowd: number; line: string }[] = [
  { name: "Street corner", where: "busker", crowd: 0.5, line: "Anyone can stop and listen." },
  { name: "Little club", where: "club", crowd: 0.8, line: "Warm lights and a full room." },
  { name: "Festival", where: "festival", crowd: 1, line: "Sunset on the big stage." },
  { name: "Arena", where: "arena", crowd: 1, line: "Thousands of little lights." },
];
/** Which country a show is in when only the part of the world was chosen. It moves on with each show. */
export const countryIn = (r: number, n: number) => { const c = COUNTRIES.map((x, i) => (x.r === r ? i : -1)).filter((i) => i >= 0); return c[n % c.length]!; };
export function play(s: Save, region: number, cheer: number, country = countryIn(region, s.act.seq)): number {
  const a = s.act;
  const best = Math.max(50, ...a.songs.slice(0, 3).map((x) => x.q));
  const k = (0.6 + best / 180) * (0.8 + cheer * 0.5) * (a.songs[0] && taste(region) === track(a.songs[0].id).mood ? 1.3 : 1);
  const fans = Math.round(((200 + 6 * fansOf(a) ** 0.6) * k) / shared(a, ["show"]));
  a.fans[region] = a.fans[region]! + fans;
  post(a, { k: "show", s: a.songs[0]?.id ?? "", r: region, w: 1, c: country });
  return fans;
}
/** Shows from earlier versions can be part of a tour. Its name still stands on those posts. */
export const TOURS = ["Hello World Tour", "Bright Lights Tour", "Big Heart Tour", "Dance All Night Tour", "Sunshine Tour", "Over the Moon Tour"];
export const STOPS = 4;

// ---------- the days ----------
/** Songs slow down by themselves as the days go by, and keep bringing a few people. Nobody loses fans. */
export function settle(s: Save, day = today()) {
  const a = s.act;
  const gone = Math.min(60, day - (s.day ?? day));
  for (let d = 0; d < gone; d++) for (const x of a.songs) if (x.now > 0) {
    // Good songs stay around for longer
    x.now = Math.round(x.now * (0.58 + x.q * 0.0028) ** (1 / 7));
    if (x.now < 300) x.now = 0;
    const heard = Math.round(x.now / 7);
    x.total += heard;
    const r = Math.floor(dice(day - d + (x.n ?? x.week ?? 1) * 7)() * 8);
    a.fans[r] = a.fans[r]! + Math.round(heard * 0.08 * room(fansOf(a)));
  }
  // A clock that was set back is not counted twice
  s.day = Math.max(day, s.day ?? day);
  if (gone > 0) rank(s);
}

/** What is left to do before the next song can come out. */
export type Step = "name" | "dress" | "song" | "moves" | "record" | "release";
/** Groups and bands work with a choreographer. A solo artist is mostly about the song. */
export const needsMoves = (a: Act) => !solo(a);
export function nextStep(s: Save): Step {
  const a = s.act;
  if (!a.named) return "name";
  if (!a.dressed) return "dress";
  if (!a.draft) return "song";
  return needsMoves(a) && !a.draft.dance ? "moves" : a.draft.q === undefined ? "record" : "release";
}
/** 1234567 as 1.2M. */
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : Math.round(n).toLocaleString("en"));
