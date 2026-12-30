import { useEffect } from "react";
import { hush, stop, useMute, wake } from "../audio/music.ts";
import { cash } from "../game/state.ts";
import { Icon, Round } from "./bits.tsx";
import { type Tab, useGame } from "./game.tsx";
import { ShowPage, Visit, WeekCard } from "./Live.tsx";
import { PickSong, Practice, ReleasePage, Studio } from "./Make.tsx";
import { Dress, NamePage, NewAct } from "./Start.tsx";
import { Acts, Charts, Clips, Help, Office, World } from "./Tabs.tsx";

const TABS: [Tab, string][] = [["acts", "Acts"], ["charts", "Charts"], ["clips", "Clips"], ["world", "World"], ["office", "Office"]];
export function App() {
  const { s, view, go, tab, setTab, toast, week, setWeek } = useGame();
  const { off, toggle } = useMute();
  useEffect(() => { document.documentElement.dataset.view = view.k; }, [view]);
  // Phones only allow sound after a touch, so the first tap anywhere turns it on
  useEffect(() => {
    const kinds = ["pointerup", "click", "keydown"] as const;
    const first = () => { if (wake()?.state === "running") for (const k of kinds) document.removeEventListener(k, first, true); };
    for (const k of kinds) document.addEventListener(k, first, true);
    return () => { for (const k of kinds) document.removeEventListener(k, first, true); };
  }, []);
  return (
    <div className="app">
      <header className="top">
        <div className="co">{s.company || "Pop World"}<small>Week {s.week}</small></div>
        <span className="pill">{cash(s.money)}</span>
        <Round n={off ? "mute" : "sound"} label={off ? "Turn the sound on" : "Turn the sound off"} onClick={toggle} />
        <Round n="help" label="How to play" onClick={() => go({ k: "help" })} />
      </header>
      <main className="main">{tab === "acts" ? <Acts /> : tab === "charts" ? <Charts /> : tab === "clips" ? <Clips /> : tab === "world" ? <World /> : <Office />}</main>
      <nav className="tabs" aria-label="Main">{TABS.map(([k, n]) => <button type="button" key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => { hush(); stop(); setTab(k); }}><Icon n={k} />{n}</button>)}</nav>
      {view.k === "new" && <NewAct />}
      {view.k === "name" && <NamePage key={view.gid} gid={view.gid} />}
      {view.k === "dress" && <Dress key={view.gid} gid={view.gid} />}
      {view.k === "song" && <PickSong key={view.gid} gid={view.gid} />}
      {view.k === "record" && <Studio key={view.gid} gid={view.gid} />}
      {view.k === "release" && <ReleasePage key={view.gid} gid={view.gid} />}
      {view.k === "practice" && <Practice key={view.gid} gid={view.gid} />}
      {view.k === "show" && <ShowPage key={view.gid} gid={view.gid} region={view.region} />}
      {view.k === "visit" && <Visit key={view.card.gid} card={view.card} post={view.post} />}
      {view.k === "help" && <Help back={() => go({ k: "tabs" })} />}
      {week && <WeekCard key={week.week} w={week} done={() => setWeek(undefined)} />}
      <div className="toasts" role="status" aria-live="polite">{toast.map((t) => <p key={t} className="toast">{t}</p>)}</div>
    </div>
  );
}
