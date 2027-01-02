import { useRef, useState } from "react";
import { blip, type Player, track } from "../audio/music.ts";
import { COUNTRIES, MOOD, placeOf, REGIONS, upper } from "../game/atlas.ts";
import { countryIn, play, short, taste, VENUES } from "../game/state.ts";
import { Btn, Go, Page, Picture } from "./bits.tsx";
import { useGame } from "./game.tsx";
import { Performance, type Tune } from "./Performance.tsx";

/** A show: choose a stage and a place, then cheer them on in time with the music. */
export function ShowPage({ region }: { region?: number }) {
  const { a, change, go } = useGame();
  const [v, setV] = useState(0);
  const [r, setR] = useState(() => region ?? REGIONS.reduce((b, _, i) => (a.songs[0] && taste(i) === track(a.songs[0].id).mood && taste(b) !== track(a.songs[0].id).mood ? i : b), 0));
  const [state, setState] = useState<"pick" | "on" | "done">("pick");
  const [hits, setHits] = useState(0);
  const [hot, setHot] = useState(false);
  const [out, setOut] = useState(0);
  const [song] = useState<Tune>(() => a.songs[0] ?? a.draft ?? { id: "skies", beat: track("skies").beats[0]!, who: [[0], [0], [0]] });
  const p = useRef<Player | undefined>(undefined);
  const last = useRef(-9);
  const ended = useRef(false);
  const venue = VENUES[v]!;
  const [seed] = useState(a.seq);
  const stop = countryIn(r, seed);
  const { city } = COUNTRIES[stop]!;
  const full = 20;
  const end = () => {
    if (ended.current) return;
    ended.current = true;
    setOut(change((x) => play(x, r, Math.min(1, hits / full), stop)));
    setState("done");
    blip("big");
  };
  const cheer = () => {
    const b = p.current?.beat() ?? 0;
    const near = Math.round(b);
    const good = Math.abs(b - near) < 0.27 && near !== last.current;
    if (good) { last.current = near; setHits(hits + 1); setHot(true); window.setTimeout(() => setHot(false), 160); }
  };
  if (state === "pick") {
    return (
      <Page title={a.cast.length > 1 ? "Where shall we play?" : "Where shall I play?"} back={() => go({ k: "tabs" })} stage={<Picture a={a} where={venue.where} live label={`${a.name} at the ${venue.name}`} />} foot={<Go onClick={() => setState("on")}>Play in {placeOf(r)}</Go>}>
        <div className="tiles">{VENUES.map((x, i) => <button type="button" key={x.name} className={`tile ${i === v ? "on" : ""}`} aria-pressed={i === v} onClick={() => setV(i)}><span className="grow"><b>{x.name}</b><small>{x.line}</small></span></button>)}</div>
        <h3>Which part of the world?</h3>
        <div className="chips">{REGIONS.map((x, i) => <button type="button" key={x.name} className={`chip ${i === r ? "on" : ""}`} aria-pressed={i === r} onClick={() => setR(i)}>{x.name}</button>)}</div>
        <p className="soft">{upper(placeOf(r))} loves {MOOD[taste(r)]} right now.</p>
      </Page>
    );
  }
  if (state === "on") {
    return (
      <Page title={`Live in ${city}`} tall stage={<Performance a={a} song={{ id: song.id, beat: song.beat, who: song.who, ready: 1, dance: song.dance, take: song.take, voice: song.voice, band: song.band }} where={venue.where} what="show" crowd={venue.crowd} heat={0.4 + Math.min(0.6, hits / full)} player={p} onEnd={end} />} foot={<Btn onClick={end}>End the show</Btn>}>
        <button type="button" className={`cheer ${hot ? "hit" : ""}`} onPointerDown={cheer}>Clap!</button>
        <p className="soft">Tap with the beat. The crowd gets louder.</p>
        <span className="bar" role="img" aria-label={`Crowd ${Math.min(5, Math.floor(hits / 4))} of 5`}><i className={`w${Math.min(5, Math.floor(hits / 4))}`} /></span>
      </Page>
    );
  }
  return (
    <Page title={hits >= full ? "What a night!" : hits > 7 ? "They loved it!" : "A good show"} stage={<Picture a={a} where={venue.where} live label={`${a.name} after the show`} />} foot={<Go onClick={() => go({ k: "tabs" })}>Great!</Go>}>
      <div className="facts"><div className="fact"><b>+{short(out)}</b><small>new fans</small></div><div className="fact"><b>{hits}</b><small>claps on the beat</small></div><div className="fact"><b>{Math.min(100, hits * 5)}%</b><small>loud</small></div></div>
      <p className="soft">{a.name} played the {venue.name.toLowerCase()} in {city}. The clip is on your wall.</p>
    </Page>
  );
}
export const cityOf = (r: number, seed: number) => { const c = COUNTRIES.filter((x) => x.r === r); return c[seed % c.length]!.city; };
