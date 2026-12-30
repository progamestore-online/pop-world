// What is kept on the device: every artist made here, and which one is on stage now.
import { type Act, begin, GOALS, type Save } from "./state.ts";

export type Shelf = { v: 2; key: string; now: string; list: Save[] };
/** The first version kept one company with several acts. */
type Old = { v: 1; key: string; week: number; acts: Act[]; awards: Save["awards"]; seen: string[]; liked: string[]; said: Record<string, number>; hidden: string[]; roll: number };
const KEY = /^[0-9a-f]{32}$/;
const obj = (t: string | null): Record<string, unknown> | undefined => { try { const v = JSON.parse(t ?? "") as unknown; return v && typeof v === "object" ? (v as Record<string, unknown>) : undefined; } catch { return undefined; } };

/** Every act of a company becomes an artist with a profile of its own. Nothing of theirs is left behind. */
export function move(old: Old): Shelf {
  const lead = [...old.acts].sort((a, b) => Math.max(0, ...b.songs.map((x) => x.now)) - Math.max(0, ...a.songs.map((x) => x.now)))[0];
  const list = old.acts.map((act): Save => {
    const s: Save = {
      ...begin(structuredClone(act), old.roll ?? 1), week: old.week ?? 1, awards: (old.awards ?? []).filter((x) => x.gid === act.gid), seen: old.seen ?? [], hidden: old.hidden ?? [],
      follows: [...(old.liked ?? [])], said: act === lead ? Object.fromEntries(Object.entries(old.said ?? {}).map(([k, c]) => [k, [c]])) : {},
    };
    // What this artist has already done is done
    s.goals = GOALS.filter((g) => g.done(s)).map((g) => g.id);
    return s;
  });
  return { v: 2, key: old.key, now: list.length === 1 ? list[0]!.act.gid : "", list };
}
export function open(now: string | null, before: string | null, key: () => string): Shelf {
  const s = obj(now) as Shelf | undefined;
  if (s?.v === 2 && KEY.test(s.key) && Array.isArray(s.list)) return { ...s, list: s.list.filter((x) => x?.act?.gid && x.act.cast?.length).map((x) => ({ ...begin(x.act, x.roll), ...x })) };
  const old = obj(before) as Old | undefined;
  if (old?.v === 1 && KEY.test(old.key) && Array.isArray(old.acts)) return move(old);
  return { v: 2, key: key(), now: "", list: [] };
}
