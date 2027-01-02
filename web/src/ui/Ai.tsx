import { useEffect, useRef, useState } from "react";
import { BEATS } from "../audio/beats.ts";
import { FAMILIES, familyOf, mixOf } from "../audio/mix.ts";
import { hush, lengthOf, play, type Player, track } from "../audio/music.ts";
import { singer, talent } from "../game/people.ts";
import { bestParts, partsOf, short, fansOf, solo, STYLES } from "../game/state.ts";
import { type AiSong, answerAi, askedAi, codeAi, unlinkAi } from "../net/ai.ts";
import { Btn, Face, Go, Icon, Page } from "./bits.tsx";
import { useGame } from "./game.tsx";

const ADDRESS = `${window.location.origin}/mcp`;
/** Songs from the player's own AI assistant, and how to link one. */
export function AiPage() {
  const { shelf, a, go, change, ai, askAi, tell } = useGame();
  const [on, setOn] = useState(0);
  const [code, setCode] = useState("");
  const [how, setHow] = useState(false);
  const p = useRef<Player | undefined>(undefined);
  const timer = useRef(0);
  const quiet = () => { window.clearInterval(timer.current); p.current?.stop(); setOn(0); };
  useEffect(() => { askAi(); hush(); return () => { window.clearInterval(timer.current); p.current?.stop(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const listen = (x: AiSong) => {
    if (on === x.n) { quiet(); return; }
    quiet();
    p.current = play(x.song, x.beat, a.cast.map((m) => singer(talent(m.id), 1)), partsOf(bestParts(a)), "hook");
    setOn(x.n);
    timer.current = window.setInterval(() => { if ((p.current?.beat() ?? 99) >= lengthOf("hook", x.song)) quiet(); }, 300);
  };
  const use = (x: AiSong, first: boolean) => {
    quiet();
    // It stays here until it really is the song this artist works on
    if (first || !solo(a)) { go({ k: "song", from: { id: x.song, beat: x.beat, n: x.n, step: first ? "mix" : "who" } }); return; }
    change((g) => { g.act.draft = { id: x.song, beat: x.beat, who: bestParts(a), mix: a.songs.some((q) => track(q.id).title === track(x.song).title) }; });
    askAi(x.n);
    go({ k: "record" });
  };
  const copy = () => { void navigator.clipboard?.writeText(ADDRESS).then(() => tell("Copied"), () => tell("Hold the address to copy it.")); };
  const open = how || (!ai.links.length && !ai.songs.length);
  return (
    <Page title="AI songs" back={() => go({ k: "tabs" })}>
      {ai.songs.map((x) => {
        const m = mixOf(x.song);
        if (!m) return null;
        return (
          <div key={x.n} className="aisong">
            <div className="li"><button type="button" className="round" aria-label={on === x.n ? "Stop" : `Play ${track(x.song).title}`} onClick={() => listen(x)}><Icon n={on === x.n ? "stop" : "play"} /></button><span className="grow"><b>{track(x.song).title}</b><small>{FAMILIES[familyOf(m)].name}, {BEATS[x.beat].name}. From {x.by}.</small></span></div>
            <div className="row"><Btn kind="go small" onClick={() => use(x, false)}>Use this song</Btn><Btn kind="small" onClick={() => use(x, true)}>Change it first</Btn><Btn kind="small" onClick={() => { quiet(); askAi(x.n); }}>No thanks</Btn></div>
          </div>
        );
      })}
      {ai.songs.length > 0 && a.draft && <p className="soft">Using one takes the place of {track(a.draft.id).title}, which isn't released yet.</p>}
      {!ai.songs.length && <p>Your own AI assistant, like Claude, can make songs for {a.name}. They show up here. You listen, record and release them.</p>}
      {ai.links.length > 0 && <><h2>Linked</h2><div>{ai.links.map((l) => <div key={l.id} className="li"><Icon n="check" /><span className="grow"><b>{l.client}</b><small>Can make songs for {a.name}</small></span><Btn kind="small" onClick={() => { void unlinkAi(shelf.key, a.gid, l.id).then(() => askAi()); }}>Unlink</Btn></div>)}</div>
        {!ai.songs.length && <p>Ask it something like "Make a sunny song about dancing for my Pop World artist".</p>}</>}
      {!open ? <Btn kind="small" onClick={() => setHow(true)}>Link another one</Btn> : <>
        <h2>Link your AI</h2>
        <ol className="how">
          <li><i>1</i>In your AI app, add a custom connector with this address.</li>
        </ol>
        <p className="address">{ADDRESS}</p>
        <Btn onClick={copy}>Copy the address</Btn>
        <ol className="how" start={2}>
          <li><i>2</i>Press Connect there. A Pop World page opens and asks you to allow it.</li>
          <li><i>3</i>Ask your AI for a song.</li>
        </ol>
        <h2>On another device?</h2>
        {code ? <><p>Type this code on the Pop World page that your AI app opened. It works once, for ten minutes. Never give it to anyone else.</p><p className="code" aria-label={code.split("").join(" ")}>{code.slice(0, 4)} {code.slice(4)}</p></>
          : <><p>If your AI app is on a different device, get a code here for {a.name}.</p><Btn kind="small" onClick={() => { void codeAi(shelf.key, a.gid).then((c) => (c ? setCode(c) : tell("No connection. Try again in a moment."))); }}>Get a code</Btn></>}
      </>}
    </Page>
  );
}

/** An AI app brought the player here to ask whether it may make songs. */
export function LinkPage() {
  const { shelf } = useGame();
  const r = new URLSearchParams(window.location.search).get("r") ?? "";
  const mine = shelf.list.filter((x) => x.act.named);
  const [who, setWho] = useState(() => mine.find((x) => x.act.gid === shelf.now)?.act.gid ?? mine[0]?.act.gid ?? "");
  const [ask, setAsk] = useState<{ client: string; host: string } | null | undefined>(undefined);
  const [typing, setTyping] = useState(!mine.length);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(false);
  const [why, setWhy] = useState("");
  useEffect(() => { void askedAi(r).then((x) => setAsk(x ?? null)); }, [r]);
  const home = () => window.location.assign("/");
  const answer = (yes: boolean) => {
    setWait(true);
    setWhy("");
    void answerAi(shelf.key, yes, { r, ...(yes ? (typing ? { code } : { gid: who }) : {}) }).then((x) => {
      if (x.to) { window.location.assign(x.to); return; }
      setWait(false);
      if (x.error === "gone") setAsk(null);
      else setWhy(x.error === "code" ? "That code doesn't work. Check it, or get a new one." : x.error === "artist" ? "Pop World can't find this artist yet. Open the game once, then try again." : "No connection. Try again in a moment.");
    });
  };
  if (ask === undefined) return <Page title="One moment" />;
  if (!ask || window.top !== window.self) return <Page title="This link has run out" foot={<Go onClick={home}>Open Pop World</Go>}><p>Go back to your AI app and press Connect again.</p></Page>;
  const a = mine.find((x) => x.act.gid === who)?.act;
  const name = typing || !a ? "your artist" : a.name;
  return (
    <Page title={`Let ${ask.client} make songs for ${name}?`} foot={<><Go disabled={wait || (typing && code.length !== 8)} onClick={() => answer(true)}>Allow</Go><Btn disabled={wait} onClick={() => answer(false)}>Not now</Btn></>}>
      {!typing && <div>{mine.map(({ act: x }) => <button type="button" key={x.gid} className={`li ${x.gid === who && mine.length > 1 ? "mine" : ""}`} aria-pressed={x.gid === who} onClick={() => setWho(x.gid)}><Face id={x.cast[0]!.id} fit={x.fits[0]} pal={x.pal} size={56} /><span className="grow"><b>{x.name}</b><small>{STYLES[x.style].name}, {short(fansOf(x))} fans</small></span>{x.gid === who && <Icon n="check" />}</button>)}</div>}
      {typing && <><p>Open Pop World on the device where your artist is. Go to Me, Settings, AI songs, and get a code.</p><input className="digits" inputMode="numeric" autoComplete="off" aria-label="Code with eight numbers" placeholder="0000 0000" value={code.replace(/^(\d{4})(\d)/, "$1 $2")} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} /></>}
      {why && <p className="warn" role="alert">{why}</p>}
      <ul className="can"><li><Icon n="check" />It can see your artist's name, fans and songs.</li><li><Icon n="check" />It can make new songs for you to hear.</li><li><Icon n="lock" />It can't release, post or delete anything of yours.</li></ul>
      <p className="soft">Only allow this if you just pressed Connect in your AI app. Next you go back to {ask.host}.</p>
      {mine.length > 0 && <button type="button" className="link soft" onClick={() => { setTyping(!typing); setWhy(""); }}>{typing ? "Use an artist on this device" : "My artist is on another device"}</button>}
    </Page>
  );
}
