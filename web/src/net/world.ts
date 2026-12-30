// Talks to the shared world. Without a connection the game goes on, and catches up later.
import { type Card, cardOf } from "../game/card.ts";
import { type Row, type Save, setAround } from "../game/state.ts";
import { track } from "../audio/music.ts";

export type Around = { cards: Card[]; liked: string[]; companies: number; up: boolean };
export const nobody: Around = { cards: [], liked: [], companies: 0, up: false };
const call = async (path: string, key: string, body?: unknown) => {
  const r = await fetch(`/api/${path}`, body === undefined ? { headers: { "x-key": key } } : { method: "POST", headers: { "x-key": key, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<Record<string, unknown>>;
};
export const rowsOf = (cards: Card[]): Row[] => cards.flatMap((c) => c.songs.filter((x) => x.now > 500).map((x, i): Row => ({ key: `${c.gid}:${x.id}:${i}`, gid: c.gid, act: c.name, title: x.title ?? track(x.id).title + (x.mix ? " (New Mix)" : ""), plays: x.now, mine: false })));
export async function pull(key: string): Promise<Around | undefined> {
  try {
    const r = await call("world", key);
    const cards = r.acts as Card[];
    setAround(rowsOf(cards.filter((c) => !c.mine)));
    return { cards, liked: r.liked as string[], companies: r.companies as number, up: true };
  } catch { return undefined; }
}
export async function push(s: Save): Promise<boolean> {
  if (!s.company) return false;
  try { await call("share", s.key, { company: s.company, acts: s.acts.filter((a) => a.named).map((a) => cardOf(a, s.company)) }); return true; } catch { return false; }
}
export const heart = (s: Save, id: string, on: boolean) => call("heart", s.key, { id, on }).then((r) => r.hearts as number).catch(() => undefined);
export const say = (s: Save, id: string, n: number, c: number) => call("say", s.key, { id, n, c }).then(() => true).catch(() => false);
export const said = (s: Save, id: string) => call(`say/${id}`, s.key).then((r) => r.said as Record<string, number[]>).catch((): Record<string, number[]> => ({}));
export const report = (s: Save, id: string) => call("report", s.key, { id }).then(() => true).catch(() => false);
export const leave = (s: Save) => call("leave", s.key, {}).then(() => true).catch(() => false);
