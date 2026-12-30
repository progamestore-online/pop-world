// What other players can see of an act. The server builds this again from what it is sent, so nothing else gets through.
import { BEAT_IDS, SONG_IDS } from "./ids.ts";
import { actName } from "./safe.ts";
import type { Act, Member, Post, Style } from "./state.ts";
import type { Fit } from "../art/look.ts";
import type { Role } from "../art/stage.ts";
import type { BeatId } from "../audio/beats.ts";

export type CardSong = { id: string; beat: BeatId; q: number; now: number; total: number; peak: number; who: number[][]; mix: boolean; video: number; title?: string };
export type Card = { gid: string; name: string; style: Style; company: string; cast: Member[]; roles: Role[]; fits: Fit[]; pal: number; fans: number; hearts: number; at: number; npc?: boolean; mine?: boolean; songs: CardSong[]; posts: Post[] };
export const cardOf = (a: Act, company: string): Card => ({ gid: a.gid, name: a.name, style: a.style, company, cast: a.cast, roles: a.roles, fits: a.fits, pal: a.pal, fans: Math.round(a.fans.reduce((x, y) => x + y, 0)), hearts: 0, at: 0, mine: true, songs: a.songs.slice(0, 4).map(({ id, beat, q, now, total, peak, who, mix, video }) => ({ id, beat, q, now, total, peak, who, mix, video })), posts: a.posts.slice(0, 6) });

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const num = (v: unknown, lo: number, hi: number, or = lo) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
const one = <T extends string>(v: unknown, of: readonly T[], or: T): T => (of.includes(v as T) ? (v as T) : or);
const hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
const STYLE = ["star", "guitar", "piano", "group", "band"] as const;
const ROLES = ["dance", "mic", "guitar", "bass", "keys", "drums"] as const;
const KINDS = ["video", "show", "practice", "studio", "hello", "award"] as const;
export function cleanFit(v: unknown): Fit {
  const f = obj(v);
  const plain = f.plain === 1 || f.plain === 2 ? f.plain : undefined;
  return { hair: num(f.hair, 0, 31), hairC: hex(f.hairC, "#2a1f1c"), tipC: "", lip: hex(f.lip, "#b3645e"), shadow: "", gem: 0, top: num(f.top, 0, 16), coat: num(f.coat, 0, 13), bottom: num(f.bottom, 0, 16), shoes: num(f.shoes, 0, 4), acc: num(f.acc, 0, 8), c1: hex(f.c1, "#ff6b57"), c2: hex(f.c2, "#23305e"), c3: hex(f.c3, "#ffd166"), c4: hex(f.c4, "#ffd166"), pat: num(f.pat, 0, 8), ...(f.shoeC ? { shoeC: hex(f.shoeC, "#ffffff") } : {}), ...(plain ? { plain } : {}) };
}
/** A safe copy of an act's card, or why it can't be shown. */
export function cleanCard(v: unknown): Omit<Card, "company" | "hearts" | "at"> | undefined {
  const c = obj(v);
  const gid = typeof c.gid === "string" && /^[a-z0-9]{3,12}$/.test(c.gid) && !c.gid.startsWith("npc") ? c.gid : "";
  const name = actName(String(c.name ?? ""), 20);
  const cast = list(c.cast, 5).map((m) => { const n = actName(String(obj(m).name ?? ""), 16); return n.ok ? { id: num(obj(m).id, 1, 30_000_000, 1), name: n.name } : undefined; });
  if (!gid || !name.ok || !cast.length || cast.some((m) => !m)) return undefined;
  const n = cast.length;
  const who = (w: unknown) => list(w, 3).map((p) => list(p, 5).map((i) => num(i, 0, n - 1)));
  const style = one(c.style, STYLE, "star");
  return {
    gid, name: name.name, style, cast: cast as Member[], roles: Array.from({ length: n }, (_, i) => one(list(c.roles, 5)[i], ROLES, "dance")), fits: Array.from({ length: n }, (_, i) => cleanFit(list(c.fits, 5)[i])), pal: num(c.pal, 0, 7), fans: num(c.fans, 0, 2_000_000_000),
    songs: list(c.songs, 4).map(obj).filter((s) => SONG_IDS.includes(String(s.id))).map((s) => ({ id: String(s.id), beat: one(s.beat, BEAT_IDS, "dance"), q: num(s.q, 0, 100), now: num(s.now, 0, 50_000_000), total: num(s.total, 0, 2_000_000_000), peak: num(s.peak, 1, 99, 99), who: who(s.who), mix: s.mix === true, video: num(s.video, 0, 3) })),
    posts: list(c.posts, 6).map(obj).map((p) => ({ n: num(p.n, 1, 99999), k: one(p.k, KINDS, "video"), s: SONG_IDS.includes(String(p.s)) ? String(p.s) : "", r: num(p.r, 0, 7), w: num(p.w, 1, 99999) })),
  };
}
/** The only things anyone can say to each other. */
export const COMMENTS = ["I can't stop dancing!", "This song is stuck in my head.", "What a voice!", "Come and play in my city!", "I love the outfits!", "Play it again!", "This made my day.", "Best act in the world!"];
