import { useRef, useState } from "react";
import { blip, type Player, track } from "../audio/music.ts";
import { COUNTRIES, MOOD, placeOf, REGIONS, upper } from "../game/atlas.ts";
import { fansOf, play, short, taste, TOURS, VENUES, venueFor, type Week } from "../game/state.ts";
import { Btn, Go, Icon, Page, Picture } from "./bits.tsx";
import { useGame } from "./game.tsx";
import { list } from "./Make.tsx";
import { RaceEnd } from "./Race.tsx";
import { Performance, type Tune } from "./Performance.tsx";

/** A show: choose a stage and a place, then cheer them on in time with the music. */
export function ShowPage({ region }: { region?: number }) {
  const { s, a, change, go } = useGame();
  const fans = fansOf(a);
  const open = (i: number) => fans >= VENUES[i]!.need;
  // On tour the place is settled, and the biggest stage that is open is theirs
  const [tour] = useState(() => (a.tour && a.show < s.week ? a.tour : undefined));
  const stop = tour ? tour.c[tour.at]! : undefined;
  const last4 = !!tour && tour.at === tour.c.length - 1;
  const [v, setV] = useState(() => venueFor(a));
  const [r, setR] = useState(() => (stop === undefined ? region : COUNTRIES[stop]!.r) ?? REGIONS.reduce((b, _, i) => (a.songs[0] && taste(s.week, i) === track(a.songs[0].id).mood && taste(s.week, b) !== track(a.songs[0].id).mood ? i : b), 0));
  const [state, setState] = useState<"pick" | "on" | "done">(tour ? "on" : "pick");
  const [hits, setHits] = useState(0);
  const [hot, setHot] = useState(false);
  const [out, setOut] = useState(0);
  const [song] = useState<Tune>(() => a.songs[0] ?? a.draft ?? { id: "skies", beat: track("skies").beats[0]!, who: [[0], [0], [0]] });
  const p = useRef<Player | undefined>(undefined);
  const last = useRef(-9);
  const ended = useRef(false);
  const venue = VENUES[v]!;
  const city = stop === undefined ? cityOf(r, s.week) : COUNTRIES[stop]!.city;
  const full = 20;
  const end = () => {
    if (ended.current) return;
    ended.current = true;
    setOut(change((x) => play(x, v, r, Math.min(1, hits / full), stop)));
    setState("done");
    blip("big");
  };
  const cheer = () => {
    const b = p.current?.beat() ?? 0;
    const near = Math.round(b);
    const good = Math.abs(b - near) < 0.27 && near !== last.current;
    if (good) { last.current = near; setHits(hits + 1); setHot(true); window.setTimeout(() => setHot(false), 160); }
  };
  const wait = a.show >= s.week ? "One show a week. Come back next week." : "";
  if (state === "pick") {
    return (
      <Page title={a.cast.length > 1 ? "Where shall we play?" : "Where shall I play?"} back={() => go({ k: "tabs" })} stage={<Picture a={a} where={venue.where} live label={`${a.name} at the ${venue.name}`} />} foot={<><Go disabled={!!wait} onClick={() => setState("on")}>Play in {placeOf(r)}</Go>{wait && <p className="soft">{wait}</p>}</>}>
        <div className="tiles">{VENUES.map((x, i) => <button type="button" key={x.name} className={`tile ${i === v ? "on" : ""}`} aria-pressed={i === v} disabled={!open(i)} onClick={() => setV(i)}><span className="grow"><b>{x.name}</b><small>{fans < x.need ? `Opens at ${short(x.need)} fans.` : x.line}</small></span></button>)}</div>
        <h3>Which part of the world?</h3>
        <div className="chips">{REGIONS.map((x, i) => <button type="button" key={x.name} className={`chip ${i === r ? "on" : ""}`} aria-pressed={i === r} onClick={() => setR(i)}>{x.name}</button>)}</div>
        <p className="soft">{upper(placeOf(r))} loves {MOOD[taste(s.week, r)]} right now.</p>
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
    <Page title={last4 ? "What a tour!" : hits >= full ? "What a night!" : hits > 7 ? "They loved it!" : "A good show"} stage={<Picture a={a} where={venue.where} live label={`${a.name} after the show`} />} foot={<Go onClick={() => go({ k: tour && !last4 ? "tour" : "tabs" })}>{tour && !last4 ? "On to the next city" : "Great!"}</Go>}>
      <div className="facts"><div className="fact"><b>+{short(out)}</b><small>new fans</small></div><div className="fact"><b>{hits}</b><small>claps on the beat</small></div><div className="fact"><b>{Math.min(100, hits * 5)}%</b><small>loud</small></div></div>
      {last4 ? <p>{list(tour.c.map((i) => COUNTRIES[i]!.city))}: {a.name} finished the {TOURS[tour.n]} and won {short(tour.fans + out)} new fans on the way.</p> : <p className="soft">{a.name} played the {venue.name.toLowerCase()} in {city}. The clip is on your wall.</p>}
    </Page>
  );
}
export const cityOf = (r: number, seed: number) => { const c = COUNTRIES.filter((x) => x.r === r); return c[seed % c.length]!.city; };

/** What happened this week, and every twelve weeks the World Pop Awards. */
export function WeekCard({ w, done }: { w: Week; done: () => void }) {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  const [raced, setRaced] = useState(!w.race);
  if (!raced) return <div className="veil"><div className="card" role="dialog" aria-modal="true" aria-label="The race is over"><RaceEnd r={w.race!} next={() => setRaced(true)} /></div></div>;
  const prize = w.awards?.[step - 1];
  if (prize) {
    const win = prize.list[prize.win]!;
    return (
      <div className="veil"><div className="card" role="dialog" aria-modal="true" aria-label="World Pop Awards">
        <p className="soft">World Pop Awards</p><h1>{prize.prize}</h1>
        <div>{prize.list.map((x, i) => <div key={`${x.gid}${x.name}`} className={`li ${open && i === prize.win ? "mine" : ""}`}><Icon n="star" fill={open && i === prize.win} /><span className="grow"><b>{x.name}</b>{x.mine && <small>You</small>}</span></div>)}</div>
        {open && <p className={win.mine ? "good" : ""}>{win.mine ? "You won! Everyone is clapping for you." : `${win.name} wins. Clap for them, and try again in 12 weeks.`}</p>}
        {open ? <Go onClick={() => { setOpen(false); if (step < w.awards!.length) setStep(step + 1); else done(); }}>{step < w.awards!.length ? "Next prize" : "Finish"}</Go> : <Go onClick={() => { setOpen(true); blip(win.mine ? "big" : "good"); }}>Open the envelope</Go>}
      </div></div>
    );
  }
  return (
    <div className="veil"><div className="card" role="dialog" aria-modal="true" aria-label={`Week ${w.week}`}>
      <h1>Week {w.week}</h1>
      {w.songs.length ? <div>{w.songs.slice(0, 6).map((x) => <div key={x.title} className="li"><span className="n">{x.to > 60 ? "" : x.to}</span><span className="grow"><b>{x.title}</b></span><span className={`end ${x.to < x.from ? "good" : "soft"}`}>{x.to > 60 ? "Left the chart" : x.to < x.from ? `Up ${x.from - x.to}` : x.to > x.from ? `Down ${x.to - x.from}` : "Same place"}</span></div>)}</div> : <p>A new week begins. You can release a song, play a show and post again.</p>}
      {w.fans > 0 && <p>Your songs won you {short(w.fans)} new fans.</p>}
      <Go onClick={() => (w.awards ? setStep(1) : done())}>{w.awards ? "To the awards!" : "Start the week"}</Go>
    </div></div>
  );
}
