// What other players can see of an act. The server builds this again from what it is sent, so nothing else gets through.
import { FAMILIES, familyOf, mixOf } from "../audio/mix.ts";
import { BEAT_IDS, SONG_IDS } from "./ids.ts";
import { COUNTRIES } from "./atlas.ts";
import { actName } from "./safe.ts";
import { type Act, type Dance, type Member, type Post, spreadOf, STOPS, type Style, TOURS } from "./state.ts";
import type { Fit } from "../art/look.ts";
import type { Role } from "../art/stage.ts";
import type { BeatId } from "../audio/beats.ts";

export type CardSong = { id: string; beat: BeatId; q: number; now: number; total: number; peak: number; who: number[][]; mix: boolean; video: number; title?: string; dance?: Dance; take?: string; voice?: string; band?: string[] };
export type Card = { gid: string; name: string; style: Style; company?: string; cast: Member[]; roles: Role[]; fits: Fit[]; pal: number; fans: number; hearts: number; at: number; spread: number[]; /** Other players' artists who follow this one. */ followers: number; likes?: Record<string, number>; talks?: Record<string, number>; npc?: boolean; mine?: boolean; /** The tour they are on now. */ tour?: { n: number; c: number[]; at: number }; songs: CardSong[]; posts: Post[] };
export const cardOf = (a: Act): Card => ({ gid: a.gid, name: a.name, style: a.style, cast: a.cast, roles: a.roles, fits: a.fits, pal: a.pal, fans: Math.round(a.fans.reduce((x, y) => x + y, 0)), hearts: 0, followers: 0, at: 0, mine: true, spread: spreadOf(a.fans), ...(a.tour ? { tour: { n: a.tour.n, c: a.tour.c, at: a.tour.at } } : {}), songs: a.songs.slice(0, 6).map(({ id, beat, q, now, total, peak, who, mix, video, dance, take, voice }) => ({ id, beat, q, now, total, peak, who, mix, video, ...(dance ? { dance } : {}), ...(take ? { take } : {}), ...(voice ? { voice } : {}) })), posts: a.posts.slice(0, 20) });

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const num = (v: unknown, lo: number, hi: number, or = lo) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
const one = <T extends string>(v: unknown, of: readonly T[], or: T): T => (of.includes(v as T) ? (v as T) : or);
const hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
const STYLE = ["star", "guitar", "piano", "group", "band"] as const;
const ROLES = ["dance", "mic", "guitar", "bass", "keys", "drums"] as const;
const KINDS = ["video", "show", "practice", "studio", "hello", "award", "cover", "fans", "clip", "tour", "race"] as const;
/** One of the ready songs, or one that a player put together from parts that fit. */
export const isSong = (v: unknown) => typeof v === "string" && (SONG_IDS.includes(v) || !!mixOf(v));
const beatFor = (id: string, v: unknown) => { const m = mixOf(id); const b = one(v, BEAT_IDS, "dance"); const own = m && FAMILIES[familyOf(m)].beats; return own && !own.includes(b) ? own[0]! : b; };
/** A finger's path, as letters and numbers and nothing else. */
const path = (v: unknown, k: "take" | "voice") => (typeof v === "string" && v.length <= 400 && /^[0-9a-z]+$/.test(v) ? { [k]: v } : {});
/** Paths for a whole band: everyone first, then one for each of up to five. */
const paths = (v: unknown) => { const b = list(v, 6).map((x) => path(x, "take").take ?? ""); return b.some(Boolean) ? { band: b } : {}; };
const dance = (v: unknown): { dance?: Dance } => { const d = obj(v); return Array.isArray(d.m) && Array.isArray(d.f) ? { dance: { by: num(d.by, 0, 5), m: [0, 1, 2, 3].map((i) => num((d.m as unknown[])[i], 0, 13)), f: [0, 1, 2, 3].map((i) => num((d.f as unknown[])[i], 0, 5)) } } : {}; };
export function cleanFit(v: unknown): Fit {
  const f = obj(v);
  const plain = f.plain === 1 || f.plain === 2 ? f.plain : undefined;
  return { hair: num(f.hair, 0, 31), hairC: hex(f.hairC, "#2a1f1c"), tipC: "", lip: hex(f.lip, "#b3645e"), shadow: "", gem: 0, top: num(f.top, 0, 16), coat: num(f.coat, 0, 13), bottom: num(f.bottom, 0, 16), shoes: num(f.shoes, 0, 4), acc: num(f.acc, 0, 8), c1: hex(f.c1, "#ff6b57"), c2: hex(f.c2, "#23305e"), c3: hex(f.c3, "#ffd166"), c4: hex(f.c4, "#ffd166"), pat: num(f.pat, 0, 8), ...(f.shoeC ? { shoeC: hex(f.shoeC, "#ffffff") } : {}), ...(plain ? { plain } : {}) };
}
const stops = (v: unknown) => list(v, STOPS).map((i) => num(i, 0, COUNTRIES.length - 1));
const tourOf = (v: unknown) => { const t = obj(v); const c = stops(t.c); return c.length === STOPS ? { tour: { n: num(t.n, 0, TOURS.length - 1), c, at: num(t.at, 0, STOPS - 1) } } : {}; };
/** A safe copy of an act's card, or why it can't be shown. */
export function cleanCard(v: unknown): Omit<Card, "company" | "hearts" | "at" | "followers"> | undefined {
  const c = obj(v);
  const gid = typeof c.gid === "string" && /^[a-z0-9]{3,12}$/.test(c.gid) && !c.gid.startsWith("npc") ? c.gid : "";
  const name = actName(String(c.name ?? ""), 20);
  const cast = list(c.cast, 5).map((m) => { const n = actName(String(obj(m).name ?? ""), 16); return n.ok ? { id: num(obj(m).id, 1, 30_000_000, 1), name: n.name } : undefined; });
  if (!gid || !name.ok || !cast.length || cast.some((m) => !m)) return undefined;
  const n = cast.length;
  const who = (w: unknown) => list(w, 4).map((p) => list(p, 5).map((i) => num(i, 0, n - 1)));
  const style = one(c.style, STYLE, "star");
  return {
    gid, name: name.name, style, cast: cast as Member[], roles: Array.from({ length: n }, (_, i) => one(list(c.roles, 5)[i], ROLES, "dance")), fits: Array.from({ length: n }, (_, i) => cleanFit(list(c.fits, 5)[i])), pal: num(c.pal, 0, 7), fans: num(c.fans, 0, 2_000_000_000),
    spread: Array.from({ length: 8 }, (_, i) => num(list(c.spread, 8)[i], 0, 100, 12)),
    ...tourOf(c.tour),
    songs: list(c.songs, 6).map(obj).filter((s) => isSong(s.id)).map((s) => ({ id: String(s.id), beat: beatFor(String(s.id), s.beat), q: num(s.q, 0, 100), now: num(s.now, 0, 50_000_000), total: num(s.total, 0, 2_000_000_000), peak: num(s.peak, 1, 99, 99), who: who(s.who), mix: s.mix === true, video: num(s.video, 0, 3), ...dance(s.dance), ...path(s.take, "take"), ...path(s.voice, "voice"), ...paths(s.band) })),
    posts: list(c.posts, 20).map(obj).map((p) => ({ n: num(p.n, 1, 99999), k: one(p.k, KINDS, "video"), s: isSong(p.s) ? String(p.s) : "", r: num(p.r, 0, 7), w: num(p.w, 1, 99999), t: num(p.t, 0, 99999), ...(typeof p.o === "string" && /^[a-z0-9-]{3,40}$/.test(p.o) ? { o: p.o } : {}), ...(typeof p.c === "number" ? { c: num(p.c, 0, COUNTRIES.length - 1) } : {}), ...(typeof p.tn === "number" ? { tn: num(p.tn, 0, TOURS.length - 1) } : {}), ...(stops(p.g).length === STOPS ? { g: stops(p.g) } : {}), ...(p.b ? { b: one(p.b, BEAT_IDS, "dance") } : {}), ...path(p.take, "take"), ...path(p.voice, "voice"), ...paths(p.band) })),
  };
}
/** The only things anyone can say to each other. New ones go at the end of the list, because posts keep the number. */
export const COMMENTS = [
  "I can't stop dancing!", "This song is stuck in my head.", "What a voice!", "Come and play in my city!", "I love the outfits!", "Play it again!", "This made my day.", "Best act in the world!",
  // 8: about the singing and the song
  "That high note!", "The chorus is huge.", "So smooth.", "I got chills.", "I know every word already.", "This one goes on repeat.", "That last note was beautiful.", "The harmonies are perfect.", "My new favourite song.", "The beat is so good.", "I'm humming this all day.", "Your best song yet.", "The quiet part got me.", "Turn it up!", "That bridge is so clever.", "Straight to my playlist.",
  // 24: about the moves
  "Those moves!", "Teach me that step.", "So in time!", "The turn at the end!", "I tried this at home and fell over.", "Everybody moves as one.", "How do your feet do that?", "That slide was so cool.", "Perfect line-up.", "The energy!", "I need this dance at my party.", "So smooth to watch.", "Ten out of ten footwork.", "I'm learning this tonight.",
  // 38: about the look
  "The colours are amazing.", "Those shoes!", "Where is that jacket from?", "Great hair day.", "The stage looks beautiful.", "Everything matches so well.", "This belongs in a gallery.", "The lights are gorgeous.", "I want that hat.", "So stylish.",
  // 48: about covers and clips
  "What a cover!", "You made it your own.", "I like this version even more.", "Cover one of mine next!", "The guitar part is lovely.", "Those drums!", "The piano gave me chills.", "Real musicians at work.", "Thank you for singing my song.", "Now I have to try a cover too.",
  // 58: about shows and fans
  "I was there!", "Best night ever.", "The crowd was so loud.", "See you at the next show.", "Front row next time.", "Your fans are the best.", "What a lovely picture.", "Save me a ticket!", "I waved at you!", "This looks like so much fun.", "The whole street was singing.", "Big stage next!",
  // 70: kind words
  "So proud of you.", "You worked so hard for this.", "You deserve it.", "Keep going!", "Welcome to the charts!", "Number one is coming.", "A star is born.", "I believe in you.", "You make it look easy.", "Thank you for this song.", "I needed this today.", "Never stop singing.", "You inspire me.", "Well done, everyone.", "Congratulations!", "What a team.",
  // 86: from one artist to another
  "We should tour together.", "Let's sing together one day.", "Greetings from my studio.", "Same time next week?", "Now I need to practise more.", "See you on the chart!", "Good luck this week.", "Love from my band to yours.", "You got me back in the studio.", "Respect from the other side of the world.",
  // 96: for fun
  "My cat is dancing too.", "My plants grew an inch.", "Even my grandma is singing.", "I dropped my sandwich.", "My neighbours know this song now.", "The bus driver turned it up.", "I missed my stop for this.", "Penguins would love this.", "My toaster is humming it.", "I danced in the rain.", "My socks are off. Literally.", "Send help, I can't stop smiling.",
  // 108: short ones
  "Wow!", "Love it!", "Yes!", "Again!", "Amazing!", "Brilliant!", "Beautiful.", "So good!", "Bravo!", "Legend!", "Encore!", "Magic.",
];
export const TOPICS: { name: string; from: number; to: number }[] = [
  { name: "Quick", from: 108, to: 120 }, { name: "Song", from: 8, to: 24 }, { name: "Moves", from: 24, to: 38 }, { name: "Look", from: 38, to: 48 }, { name: "Covers", from: 48, to: 58 }, { name: "Shows", from: 58, to: 70 }, { name: "Kind", from: 70, to: 86 }, { name: "Artists", from: 86, to: 96 }, { name: "Funny", from: 96, to: 108 }, { name: "Classics", from: 0, to: 8 },
];
