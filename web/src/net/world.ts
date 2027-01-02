// Talks to the shared world. Without a connection the game goes on, and catches up later.
import { type Card, cardOf } from "../game/card.ts";
import { talent } from "../game/people.ts";
import { type Row, type Save, setAround, titleOf } from "../game/state.ts";

export type Tally = { followers: number; likes: Record<string, number>; talks: Record<string, number> };
export type Around = { cards: Card[]; npcs: Record<string, Tally>; artists: number; up: boolean };
export type Said = { by: string; c: number; name: string; mine: boolean };
export const nobody: Around = { cards: [], npcs: {}, artists: 0, up: false };
const call = async (path: string, key: string, body?: unknown) => {
  const r = await fetch(`/api/${path}`, body === undefined ? { headers: { "x-key": key } } : { method: "POST", headers: { "x-key": key, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<Record<string, unknown>>;
};
export const rowsOf = (cards: Card[]): Row[] => cards.flatMap((c) => c.songs.filter((x) => x.now > 500).map((x, i): Row => ({ key: `${c.gid}:${x.id}:${i}`, gid: c.gid, act: c.name, title: x.title ?? titleOf(x), plays: x.now, mine: false, spread: c.spread, home: homeCountry(c) })));
const homeCountry = (c: Card) => talent(c.cast[0]?.id ?? 1).country;
export async function pull(key: string): Promise<Around | undefined> {
  try {
    const r = await call("world", key);
    // Cards from before the social pages know less
    const cards = (r.acts as Card[]).map((c) => ({ ...c, spread: c.spread ?? Array.from({ length: 8 }, () => 12) }));
    return { cards, npcs: r.npcs as Record<string, Tally>, artists: r.artists as number, up: true };
  } catch { return undefined; }
}
/** Only the newest posts and songs carry what a finger did, to keep the page quick to load. */
const light = (c: Card): Card => ({ ...c, songs: c.songs.map((x, i) => (i < 3 ? x : { ...x, take: undefined, voice: undefined, band: undefined })), posts: c.posts.map((x, i) => (i < 8 ? x : { ...x, take: undefined, voice: undefined, band: undefined })) });
/** Every artist on this device goes along each time, because one that is missing counts as deleted. */
export async function push(key: string, all: Save[]): Promise<boolean> {
  const acts = all.filter((s) => s.act.named).map((s) => ({ ...light(cardOf(s.act)), follows: s.follows }));
  if (!acts.length) return false;
  try { await call("share", key, { acts }); return true; } catch { return false; }
}
export const like = (key: string, by: string, id: string, n: number, on: boolean) => call("like", key, { by, id, n, on }).then((r) => r.likes as number).catch(() => undefined);
export const talk = (key: string, by: string, id: string, n: number, c: number, off = false) => call("talk", key, { by, id, n, c, off }).then(() => true).catch(() => false);
export const talks = (key: string, id: string, n: number) => call(`talk/${id}/${n}`, key).then((r) => r.talk as Said[]).catch((): Said[] => []);
export const report = (key: string, id: string) => call("report", key, { id }).then(() => true).catch(() => false);
export const leave = (key: string) => call("leave", key, {}).then(() => true).catch(() => false);
export { setAround };
