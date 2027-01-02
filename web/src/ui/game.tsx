import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { blip } from "../audio/music.ts";
import { type Card, cardOf } from "../game/card.ts";
import { npcCard, NPCS } from "../game/others.ts";
import { open, type Shelf } from "../game/save.ts";
import { type Act, begin, claim, type Post, type Save, short, type Week } from "../game/state.ts";
import { type Around, leave, like, nobody, pull, push, rowsOf, setAround as setRows, talk } from "../net/world.ts";

/** The first version's save stays where it was, untouched. */
const [PLACE, BEFORE] = ["pop-world.v2", "pop-world.v1"];
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const load = () => open(read(PLACE), read(BEFORE), () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""));
export type View =
  | { k: "tabs" | "name" | "dress" | "song" | "moves" | "record" | "release" | "practice" | "help" | "world" | "tour" | "race" | "settings" }
  | { k: "show"; region?: number } | { k: "post"; what?: "clip" | "cover" | "fans"; of?: string; song?: string } | { k: "visit"; gid: string; post?: number };
export type Tab = "home" | "feed" | "find" | "charts" | "me";
type Game = {
  shelf: Shelf; s: Save; a: Act; change: <T>(f: (s: Save) => T) => T; view: View; go: (v: View) => void; back: () => void; tab: Tab; setTab: (t: Tab) => void;
  cards: Card[]; card: (gid: string) => Card | undefined; around: Around; refresh: () => void; toast: string[]; tell: (t: string) => void; week?: Week; setWeek: (w?: Week) => void;
  enter: (gid: string) => void; create: (a: Act) => void; remove: (gid: string) => void; drop: (gid: string) => void; clear: () => Promise<void>;
  follow: (gid: string) => void; heart: (gid: string, p: Post) => void; comment: (gid: string, p: Post, c: number) => void;
};
const Ctx = createContext<Game>(undefined as unknown as Game);
export const useGame = () => useContext(Ctx);

export function GameProvider({ children }: { children: ReactNode }) {
  const [shelf, setShelf] = useState(load);
  const [trail, setTrail] = useState<View[]>([{ k: "tabs" }]);
  const [tab, setTabNow] = useState<Tab>("home");
  const [around, setAround] = useState<Around>(nobody);
  const [week, setWeek] = useState<Week | undefined>();
  const [toast, setToast] = useState<string[]>([]);
  const live = useRef(shelf);
  const later = useRef(0);
  const tell = useCallback((t: string) => { setToast((x) => [...x.filter((y) => y !== t), t].slice(-2)); window.setTimeout(() => setToast((x) => x.filter((y) => y !== t)), 3600); }, []);
  const send = useCallback(() => push(live.current.key, live.current.list), []);
  const refresh = useCallback(() => {
    void pull(live.current.key).then((a) => {
      const now = live.current.now;
      // My other artists live in the same world as everybody else's
      if (a) setRows(rowsOf(a.cards.filter((c) => !(c.mine && c.gid.endsWith(`-${now}`)))));
      setAround((old) => a ?? { ...old, up: false });
    });
  }, []);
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
    const out = f(s);
    for (const g of claim(s)) { tell(`${g.text}: done! +${short(g.gift)} fans`); blip("good"); }
    keep(n);
    return out;
  }, [tell, keep]);
  useEffect(() => {
    try { localStorage.setItem(PLACE, JSON.stringify(live.current)); } catch { /* Private windows may refuse. */ }
    void send().then(refresh);
    const every = window.setInterval(() => { if (!document.hidden) refresh(); }, 60_000);
    // Send the last change along if the app is put away right after it
    const away = () => { if (document.hidden) { window.clearTimeout(later.current); void send(); } else refresh(); };
    document.addEventListener("visibilitychange", away);
    return () => { window.clearInterval(every); document.removeEventListener("visibilitychange", away); };
  }, [refresh, send]);
  const home = useCallback(() => { setTabNow("home"); setTrail([{ k: "tabs" }]); setWeek(undefined); window.scrollTo(0, 0); }, []);
  const enter = useCallback((gid: string) => { keep({ ...live.current, now: gid }); home(); refresh(); }, [keep, home, refresh]);
  const create = useCallback((a: Act) => { keep({ ...live.current, now: a.gid, list: [...live.current.list, begin(a)] }); home(); }, [keep, home]);
  /** Take back an artist that has no name yet, so the world has never seen it. */
  const drop = useCallback((gid: string) => { keep({ ...live.current, now: "", list: live.current.list.filter((x) => x.act.gid !== gid || x.act.named) }); home(); }, [keep, home]);
  const clear = useCallback(async () => {
    window.clearTimeout(later.current);
    if (!(await leave(live.current.key)) && live.current.list.some((x) => x.act.named)) { tell("No connection. Try again in a moment."); return; }
    keep({ ...live.current, now: "", list: [] });
    home();
    refresh();
  }, [keep, home, refresh, tell]);
  const remove = useCallback((gid: string) => {
    const list = live.current.list.filter((x) => x.act.gid !== gid);
    // The world is only told about artists that are left, so the last one has to say goodbye by itself
    if (!list.some((x) => x.act.named)) { void clear(); return; }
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
    const me: Card = { ...cardOf(s.act), ...(mine ? { followers: mine.followers, likes: mine.likes, talks: mine.talks, at: mine.at } : {}) };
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
  const value = useMemo(() => ({ shelf, s, a: s?.act, change, view, go, back, tab, setTab, cards, card, around, refresh, toast, tell, week, setWeek, enter, create, remove, drop, clear, follow, heart, comment }), [shelf, s, change, view, go, back, tab, setTab, cards, card, around, refresh, toast, tell, week, enter, create, remove, drop, clear, follow, heart, comment]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
