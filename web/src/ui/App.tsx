import { useEffect, useState } from "react";
import { hush, stop, useMute } from "../audio/music.ts";
import { fansOf, short, STYLES } from "../game/state.ts";
import { AiPage, LinkPage } from "./Ai.tsx";
import { Face, Icon, Round } from "./bits.tsx";
import { type Tab, useGame } from "./game.tsx";
import { ShowPage } from "./Live.tsx";
import { Moves, PickSong, ReleasePage, Studio } from "./Make.tsx";
import { Compose, Feed, Find, Profile } from "./Social.tsx";
import { Dress, NamePage, NewAct, Who } from "./Start.tsx";
import { Charts, Help, Home, Settings, World } from "./Tabs.tsx";

const TABS: [Tab, string, string][] = [["home", "Home", "home"], ["feed", "Feed", "clips"], ["find", "Discover", "search"], ["charts", "Charts", "charts"], ["me", "Me", "acts"]];
export function App() {
  const { shelf, s, view, go, tab, setTab, back, toast, enter, drop } = useGame();
  const { off, toggle } = useMute();
  const [making, setMaking] = useState(false);
  useEffect(() => { document.documentElement.dataset.view = s ? view.k : "who"; }, [view, s]);
  useEffect(() => { if (s) setMaking(false); }, [s]);
  const toasts = <div className="toasts" role="status" aria-live="polite">{toast.map((t) => <p key={t} className="toast">{t}</p>)}</div>;
  if (window.location.pathname === "/link") return <div className="app"><LinkPage />{toasts}</div>;
  if (!s) return <div className="app">{shelf.list.length && !making ? <Who make={() => setMaking(true)} /> : <NewAct back={shelf.list.length ? () => setMaking(false) : undefined} />}{toasts}</div>;
  const a = s.act;
  // A new artist needs a name and clothes before anything else
  const first = !a.named ? <NamePage undo={a.songs.length ? undefined : () => { setMaking(true); drop(a.gid); }} /> : !a.dressed ? <Dress /> : undefined;
  if (first) return <div className="app">{first}{toasts}</div>;
  return (
    <div className="app">
      <header className="top">
        <button type="button" className="co" aria-label={`${a.name}, my page`} onClick={() => { hush(); stop(); setTab("me"); }}><Face id={a.cast[0]!.id} fit={a.fits[0]} pal={a.pal} size={38} /><span>{a.name}<small>{STYLES[a.style].name}</small></span></button>
        <span className="pill">{short(fansOf(a))} fans</span>
        <Round n={off ? "mute" : "sound"} label={off ? "Turn the sound on" : "Turn the sound off"} onClick={toggle} />
        <Round n="help" label="How to play" onClick={() => go({ k: "help" })} />
      </header>
      <main className="main">{tab === "home" ? <Home /> : tab === "feed" ? <Feed /> : tab === "find" ? <Find /> : tab === "charts" ? <Charts /> : <Profile gid={a.gid} />}</main>
      <nav className="tabs" aria-label="Main">{TABS.map(([k, n, i]) => <button type="button" key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => { hush(); stop(); setTab(k); }}><Icon n={i} />{n}</button>)}</nav>
      {view.k === "name" && <NamePage />}
      {view.k === "dress" && <Dress />}
      {view.k === "song" && <PickSong from={view.from} />}
      {view.k === "moves" && <Moves />}
      {view.k === "record" && <Studio />}
      {view.k === "release" && <ReleasePage />}
      {view.k === "show" && <ShowPage region={view.region} />}
      {view.k === "post" && <Compose what={view.what} of={view.of} song={view.song} />}
      {view.k === "visit" && <section className="page bare walls" aria-label="Artist"><Round n="back" label="Back" className="backer" onClick={back} /><Profile key={`${view.gid}:${view.post ?? ""}`} gid={view.gid} post={view.post} /></section>}
      {view.k === "world" && <World />}
      {view.k === "settings" && <Settings another={() => { setMaking(true); enter(""); }} />}
      {view.k === "ai" && <AiPage />}
      {view.k === "help" && <Help back={back} />}
      {toasts}
    </div>
  );
}
