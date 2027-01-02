import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { BeatId } from "../audio/beats.ts";
import { blip } from "../audio/music.ts";
import { type Card, cardOf } from "../game/card.ts";
import { npcCard, NPCS } from "../game/others.ts";
import { open, type Shelf } from "../game/save.ts";
import { type Act, begin, type Post, type Save, settle } from "../game/state.ts";
import { type Ai, aiOf, forgetAi, noAi, takeAi } from "../net/ai.ts";
import { type Around, leave, like, nobody, pull, push, rowsOf, setAround as setRows, talk } from "../net/world.ts";

/** The first version's save stays where it was, untouched. */
const [PLACE, BEFORE] = ["pop-world.v2", "pop-world.v1"];
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const load = () => caught(open(read(PLACE), read(BEFORE), () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("")));
/** Songs move on with the real days, also for artists who are not on stage. */
const caught = (x: Shelf): Shelf => { for (const s of x.list) settle(s); return x; };
export type View =
  | { k: "tabs" | "name" | "dress" | "moves" | "record" | "release" | "help" | "world" | "settings" | "ai" }
  | { k: "song"; from?: { id: string; beat: BeatId; n: number; step: "mix" | "who" } }
  | { k: "show"; region?: number } | { k: "post"; what?: "clip" | "cover" | "fans" | "video"; of?: string; song?: string } | { k: "visit"; gid: string; post?: number };
export type Tab = "home" | "feed" | "find" | "charts" | "me";
type Game = {
  shelf: Shelf; s: Save; a: Act; change: <T>(f: (s: Save) => T) => T; view: View; go: (v: View) => void; back: () => void; tab: Tab; setTab: (t: Tab) => void;
  cards: Card[]; card: (gid: string) => Card | undefined; around: Around; refresh: () => void; toast: string[]; tell: (t: string) => void;
  enter: (gid: string) => void; create: (a: Act) => void; remove: (gid: string) => void; drop: (gid: string) => void; clear: () => Promise<void>;
  /** Songs from the player's own AI that wait for this artist. */
  ai: Ai; askAi: (used?: number) => void;
  follow: (gid: string) => void; heart: (gid: string, p: Post) => void; comment: (gid: string, p: Post, c: number) => void;
};
const Ctx = createContext<Game>(undefined as unknown as Game);
export const useGame = () => useContext(Ctx);

export function GameProvider({ children }: { children: ReactNode }) {
  const [shelf, setShelf] = useState(load);
  const [trail, setTrail] = useState<View[]>([{ k: "tabs" }]);
  const [tab, setTabNow] = useState<Tab>("home");
  const [around, setAround] = useState<Around>(nobody);
  const [toast, setToast] = useState<string[]>([]);
  const [ai, setAi] = useState<Ai>(noAi);
  const live = useRef(shelf);
  const later = useRef(0);
  const tell = useCallback((t: string) => { setToast((x) => [...x.filter((y) => y !== t), t].slice(-2)); window.setTimeout(() => setToast((x) => x.filter((y) => y !== t)), 3600); }, []);
  const send = useCallback(() => push(live.current.key, live.current.list), []);
  const askAi = useCallback((used?: number) => {
    const { key, now, list } = live.current;
    if (!list.some((x) => x.act.gid === now && x.act.named)) { setAi(noAi); return; }
    if (used) setAi((old) => ({ ...old, songs: old.songs.filter((x) => x.n !== used) }));
    void (used ? takeAi(key, now, used) : Promise.resolve(true)).then(() => aiOf(key, now)).then((x) => { if (x && live.current.now === x.gid) setAi(x); });
  }, []);
  const refresh = useCallback(() => {
    askAi();
    void pull(live.current.key).then((a) => {
      const now = live.current.now;
      // My other artists live in the same world as everybody else's
      if (a) setRows(rowsOf(a.cards.filter((c) => !(c.mine && c.gid.endsWith(`-${now}`)))));
      setAround((old) => a ?? { ...old, up: false });
    });
  }, [askAi]);
  const keep = useCallback((n: Shelf) => {
    live.current = n;
    setShelf(n);
    try { localStorage.setItem(PLACE, JSON.stringify(n)); } catch { /* Private windows may refuse. */ }
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => { void send().then((ok) => ok && refresh()); }, 1500);
  }, [send, refresh]);
  const change = useCallback(<T,>(f: (s: Save) => T): T => {
    const n = structuredClone(live.current);
    const s = n.list.find((x) => x.act.gid === n.now)!;
    settle(s);
    const out = f(s);
    keep(n);
    return out;
  }, [keep]);
  useEffect(() => {
    try { localStorage.setItem(PLACE, JSON.stringify(live.current)); } catch { /* Private windows may refuse. */ }
    void send().then(refresh);
    const every = window.setInterval(() => { if (!document.hidden) refresh(); }, 60_000);
    // Send the last change along if the app is put away right after it
    const away = () => { if (document.hidden) { window.clearTimeout(later.current); void send(); } else refresh(); };
    document.addEventListener("visibilitychange", away);
    return () => { window.clearInterval(every); document.removeEventListener("visibilitychange", away); };
  }, [refresh, send]);
  const home = useCallback(() => { setTabNow("home"); setTrail([{ k: "tabs" }]); window.scrollTo(0, 0); }, []);
  const enter = useCallback((gid: string) => { keep({ ...live.current, now: gid }); home(); refresh(); }, [keep, home, refresh]);
  const create = useCallback((a: Act) => { keep({ ...live.current, now: a.gid, list: [...live.current.list, begin(a)] }); home(); }, [keep, home]);
  /** Take back an artist that has no name yet, so the world has never seen it. */
  const drop = useCallback((gid: string) => { keep({ ...live.current, now: "", list: live.current.list.filter((x) => x.act.gid !== gid || x.act.named) }); home(); }, [keep, home]);
  const clear = useCallback(async () => {
    window.clearTimeout(later.current);
    if (!(await leave(live.current.key)) && live.current.list.some((x) => x.act.named)) { tell("No connection. Try again in a moment."); return; }
    for (const x of live.current.list) void forgetAi(live.current.key, x.act.gid);
    keep({ ...live.current, now: "", list: [] });
    home();
    refresh();
  }, [keep, home, refresh, tell]);
  const remove = useCallback((gid: string) => {
    const list = live.current.list.filter((x) => x.act.gid !== gid);
    // The world is only told about artists that are left, so the last one has to say goodbye by itself
    if (!list.some((x) => x.act.named)) { void clear(); return; }
    void forgetAi(live.current.key, gid);
    keep({ ...live.current, now: "", list });
    home();
  }, [keep, home, clear]);
  const go = useCallback((v: View) => { setTrail((t) => (v.k === "tabs" ? [v] : [...t.slice(-12), v])); window.scrollTo(0, 0); }, []);
  const back = useCallback(() => { setTrail((t) => (t.length > 1 ? t.slice(0, -1) : t)); window.scrollTo(0, 0); }, []);
  const setTab = useCallback((t: Tab) => { setTabNow(t); setTrail([{ k: "tabs" }]); window.scrollTo(0, 0); }, []);

  const s = shelf.list.find((x) => x.act.gid === shelf.now)!;
  const cards = useMemo(() => {
    if (!s) return [];
    const mine = around.cards.find((c) => c.mine && c.gid.endsWith(`-${s.act.gid}`));
    const me: Card = { ...cardOf(s.act), songs: s.act.songs, posts: s.act.posts, ...(mine ? { followers: mine.followers, likes: mine.likes, talks: mine.talks, at: mine.at } : {}) };
    const npcs = Array.from({ length: NPCS }, (_, i) => { const c = npcCard(`npc${i}`)!; return { ...c, ...(around.npcs[c.gid] ?? {}) }; });
    return [...(s.act.named ? [me] : []), ...around.cards.filter((c) => c !== mine).map((c) => ({ ...c, mine: false })), ...npcs].filter((c) => !s.hidden.includes(c.gid));
  }, [s, around]);
  // A name in a comment or a cover may be this artist's own, which the world knows by a longer id
  const card = useCallback((gid: string) => cards.find((c) => c.gid === gid) ?? cards.find((c) => c.mine && gid.endsWith(`-${c.gid}`)), [cards]);
  const follow = useCallback((gid: string) => { blip("tap"); change((x) => { x.follows = x.follows.includes(gid) ? x.follows.filter((g) => g !== gid) : [...x.follows, gid].slice(-300); }); }, [change]);
  const heart = useCallback((gid: string, p: Post) => {
    const id = `${gid}:${p.n}`;
    const on = !live.current.list.find((x) => x.act.gid === live.current.now)!.likes.includes(id);
    blip("tap");
    change((x) => { x.likes = on ? [...x.likes, id].slice(-600) : x.likes.filter((l) => l !== id); });
    void send().then(() => like(live.current.key, live.current.now, gid, p.n, on)).then(refresh);
  }, [change, send, refresh]);
  const comment = useCallback((gid: string, p: Post, c: number) => {
    const id = `${gid}:${p.n}`;
    const had = (live.current.list.find((x) => x.act.gid === live.current.now)!.said[id] ?? []).includes(c);
    change((x) => { const was = x.said[id] ?? []; x.said[id] = had ? was.filter((y) => y !== c) : [...was, c].slice(-5); });
    void send().then(() => talk(live.current.key, live.current.now, gid, p.n, c, had)).then(refresh);
  }, [change, send, refresh]);
  const view = trail.at(-1)!;
  const value = useMemo(() => ({ shelf, s, a: s?.act, change, view, go, back, tab, setTab, cards, card, around, refresh, toast, tell, enter, create, remove, drop, clear, ai: ai.gid === shelf.now ? ai : noAi, askAi, follow, heart, comment }), [shelf, s, change, view, go, back, tab, setTab, cards, card, around, refresh, toast, tell, enter, create, remove, drop, clear, ai, askAi, follow, heart, comment]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
