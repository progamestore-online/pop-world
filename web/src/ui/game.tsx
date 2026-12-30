import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { blip } from "../audio/music.ts";
import type { Card } from "../game/card.ts";
import { type Act, cash, claim, fresh, type Save, type Week } from "../game/state.ts";
import { type Around, leave, nobody, pull, push } from "../net/world.ts";

const PLACE = "pop-world.v1";
function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(PLACE) ?? "") as Save;
    if (s?.v === 1 && /^[0-9a-f]{32}$/.test(s.key) && Array.isArray(s.acts)) return { ...fresh(s.key), ...s };
  } catch { /* Nothing saved yet, or not readable. */ }
  return fresh([...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""));
}
export type View = { k: "tabs" } | { k: "new" } | { k: "name" | "dress" | "song" | "record" | "release" | "show" | "practice"; gid: string; region?: number } | { k: "visit"; card: Card; post?: number } | { k: "help" };
type Game = {
  s: Save; change: <T>(f: (s: Save) => T) => T; view: View; go: (v: View) => void; tab: Tab; setTab: (t: Tab) => void;
  act: string; setAct: (gid: string) => void; around: Around; refresh: () => void; toast: string[]; tell: (t: string) => void; restart: () => Promise<void>; week?: Week; setWeek: (w?: Week) => void;
};
export type Tab = "acts" | "charts" | "clips" | "world" | "office";
const Ctx = createContext<Game>(undefined as unknown as Game);
export const useGame = () => useContext(Ctx);
export const useAct = (gid: string): Act | undefined => useGame().s.acts.find((a) => a.gid === gid);

export function GameProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState(load);
  const [view, setView] = useState<View>(() => ({ k: s.company ? "tabs" : "new" }));
  const [tab, setTab] = useState<Tab>("acts");
  const [act, setAct] = useState("");
  const [around, setAround] = useState<Around>(nobody);
  const [week, setWeek] = useState<Week | undefined>();
  const [toast, setToast] = useState<string[]>([]);
  const live = useRef(s);
  const later = useRef(0);
  const tell = useCallback((t: string) => { setToast((x) => [...x.filter((y) => y !== t), t].slice(-2)); window.setTimeout(() => setToast((x) => x.filter((y) => y !== t)), 3600); }, []);
  const refresh = useCallback(() => { void pull(live.current.key).then((a) => setAround((old) => a ?? { ...old, up: false })); }, []);
  const change = useCallback(<T,>(f: (s: Save) => T): T => {
    const n = structuredClone(live.current);
    const out = f(n);
    for (const g of claim(n)) { tell(`${g.text}: done! +${cash(g.pay)}`); blip("good"); }
    live.current = n;
    setS(n);
    try { localStorage.setItem(PLACE, JSON.stringify(n)); } catch { /* Private windows may refuse. */ }
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => { void push(live.current).then((ok) => ok && refresh()); }, 1500);
    return out;
  }, [tell, refresh]);
  useEffect(() => {
    void push(live.current).then(refresh);
    const every = window.setInterval(() => { if (!document.hidden) refresh(); }, 60_000);
    // Send the last change along if the app is put away right after it
    const away = () => { if (document.hidden) { window.clearTimeout(later.current); void push(live.current); } else refresh(); };
    document.addEventListener("visibilitychange", away);
    return () => { window.clearInterval(every); document.removeEventListener("visibilitychange", away); };
  }, [refresh]);
  const restart = useCallback(async () => {
    window.clearTimeout(later.current);
    const old = live.current;
    const gone = await leave(old);
    if (!gone && old.company) { tell("No connection. Try again in a moment."); return; }
    const n = fresh(load().key);
    live.current = n;
    localStorage.setItem(PLACE, JSON.stringify(n));
    setS(n);
    setTab("acts");
    setView({ k: "tabs" });
    refresh();
  }, [refresh, tell]);
  const go = useCallback((v: View) => { setView(v); window.scrollTo(0, 0); }, []);
  const value = useMemo(() => ({ s, change, view, go, tab, setTab, act, setAct, around, refresh, toast, tell, restart, week, setWeek }), [s, change, view, go, tab, act, around, refresh, toast, tell, restart, week]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
