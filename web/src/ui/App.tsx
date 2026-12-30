import { useEffect, useState } from "react";
import { poster, POSTER } from "../art/map.ts";
import { lineup } from "../art/stage.ts";
import { hush, stop, useMute, wake } from "../audio/music.ts";
import { person, talent } from "../game/people.ts";
import { cash } from "../game/state.ts";
import { Go, Btn, Icon, Round } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { type Tab, useGame } from "./game.tsx";
import { ShowPage, Visit, WeekCard } from "./Live.tsx";
import { PickSong, Practice, ReleasePage, Studio } from "./Make.tsx";
import { Dress, NamePage, NewAct } from "./Start.tsx";
import { Acts, Charts, Clips, FIRST, Help, Office, World } from "./Tabs.tsx";

const TABS: [Tab, string][] = [["acts", "Acts"], ["charts", "Charts"], ["clips", "Clips"], ["world", "World"], ["office", "Office"]];
export function App() {
  const { s, view, go, tab, setTab, toast, week, setWeek } = useGame();
  const { off, toggle } = useMute();
  const [cover, setCover] = useState(true);
  useEffect(() => { document.documentElement.dataset.view = cover ? "cover" : view.k; }, [cover, view]);
  if (cover) {
    const start = (sound: boolean) => { wake(); if (sound === off) toggle(); setCover(false); if (!s.company) go({ k: "new" }); };
    return <Cover start={start} back={!!s.company} />;
  }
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
function Cover({ start, back }: { start: (sound: boolean) => void; back: boolean }) {
  const { s } = useGame();
  const [cast] = useState(() => { const own = s.acts.flatMap((a) => a.cast.map((m, i) => person(talent(m.id), a.fits[i]))).slice(0, 5); return own.length > 2 ? own : [...own, ...FIRST].slice(0, 5); });
  return (
    <div className="cover">
      <Canvas live label="Singers from all over the world" draw={(x, w, h, dpr, t) => { poster(x, w, h, t, POSTER); const [cw, ch] = [Math.min(w, h * 0.95), h * (w > h ? 0.53 : 0.56)]; x.save(); x.translate((w - cw) / 2, h * 0.27); lineup(x, cast, cw, ch, dpr, t, "smile", 1); x.restore(); }} />
      <div><h1>Pop World</h1><p>Your singers. Your bands. Your tour.</p></div>
      <div className="foot"><Go onClick={() => start(true)}>{back ? "Play" : "Start"}</Go><Btn kind="small" onClick={() => start(false)}>{back ? "Play" : "Start"} without sound</Btn></div>
    </div>
  );
}
