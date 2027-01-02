import { useMemo, useState } from "react";
import { SEA, worldMap } from "../art/map.ts";
import { track } from "../audio/music.ts";
import { COUNTRIES, MOOD, placeOf, REGIONS, upper } from "../game/atlas.ts";
import { chart, countryOf, fansOf, GOALS, homeOf, MOST_ARTISTS, nextStep, nextStop, nextWeek, part, type Place, postsLeft, short, solo, type Step, STYLES, taste, titleOf } from "../game/state.ts";
import { rowsOf } from "../net/world.ts";
import { Btn, Face, Go, Icon, Page, Picture } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useGame } from "./game.tsx";
import { RaceLine } from "./Race.tsx";
import { list } from "./Make.tsx";

const STEP: Record<Step, string> = { name: "Choose a name", dress: "Choose an outfit", follow: "Discover other artists", song: "Pick a new song", moves: "Make the dance", record: "Record the song", release: "Release the song", show: "Play a show", week: "Next week" };
/** You, and the one thing to do next. */
export function Home() {
  const { s, a, change, go, setTab, setWeek } = useGame();
  const step = nextStep(s);
  const week = () => setWeek(change(nextWeek));
  const run = () => (step === "week" ? week() : step === "follow" ? setTab("find") : go({ k: step === "show" && a.tour ? "tour" : step }));
  const goal = GOALS.find((g) => !s.goals.includes(g.id));
  const hit = a.songs[0];
  const left = postsLeft(s);
  return (
    <div className="home split">
      <div className="stage"><Picture a={a} where={a.songs.length ? "rooftop" : "room"} live label={a.name || "Your artist"} /></div>
      <div className="panel">
        <div className="scroll">
          <h1>{a.name || (solo(a) ? "A new singer" : "A new band")}</h1>
          <p className="soft">{hit && hit.now > 0 && hit.place <= 60 ? `${titleOf(hit)} is number ${hit.place} in the world.` : step === "follow" ? "See who else is out there. Follow 3 artists you like." : `${STYLES[a.style].name}. ${short(fansOf(a))} fans.`}</p>
          <Go onClick={run}>{step === "show" && a.tour ? `Next stop: ${nextStop(a)!.city}` : STEP[step]}</Go>
          {a.tour && a.out < s.week && <Btn kind="small" onClick={() => go({ k: nextStep(s, false) as "song" })}>{STEP[nextStep(s, false)]}</Btn>}
          {step === "show" && !a.tour && <Btn kind="small" onClick={week}>Skip to next week</Btn>}
          {step === "follow" && <Btn kind="small" onClick={() => go({ k: "song" })}>Pick a song first</Btn>}
          <div className="tools">
            <Tool n="plus" name="Post" note={left ? `${left} left` : "Next week"} off={!a.named || !left} onClick={() => go({ k: "post" })} />
            <Tool n="drill" name="Practice" note={a.drill >= s.week ? "Next week" : a.ready ? `Level ${a.ready} of 3` : "Get better"} off={!a.named || a.drill >= s.week} onClick={() => go({ k: "practice" })} />
            <Tool n="dress" name="Outfits" note="Change" off={!a.named} onClick={() => go({ k: "dress" })} />
            <Tool n="world" name="World" note={a.tour ? "On tour" : "Fans and tours"} off={!a.named} onClick={() => go({ k: "world" })} />
          </div>
          <RaceLine />
          {goal && <p className="goal"><Icon n="flag" /><span className="grow">Next goal: {goal.text}</span><b>+{short(goal.gift)}</b></p>}
        </div>
      </div>
    </div>
  );
}
const Tool = ({ n, name, note, off, onClick }: { n: string; name: string; note: string; off?: boolean; onClick: () => void }) => <button type="button" className="tool" disabled={off} onClick={onClick}><Icon n={n} />{name}<small>{note}</small></button>;

/** Songs and artists: in the whole world, in one part of it, or in one country. */
export function Charts() {
  const { s, go, around, cards } = useGame();
  const [by, setBy] = useState<"songs" | "artists">("songs");
  const [at, setAt] = useState<Place>({});
  const others = useMemo(() => cards.filter((c) => !c.mine && !c.npc), [cards]);
  const songs = useMemo(() => chart(s, rowsOf(others), at), [s, others, at]);
  const artists = useMemo(() => cards.map((c) => ({ c, n: Math.round(c.fans * part(c.gid, c.spread, countryOf(c), at)) })).sort((p, q) => q.n - p.n), [cards, at]);
  const face = useMemo(() => new Map(cards.map((c) => [c.gid, c])), [cards]);
  const show = by === "songs" ? songs.map((r, i) => ({ i, key: r.key, gid: r.gid, b: r.title, small: r.act, end: short(r.plays), mine: r.mine })) : artists.map(({ c, n }, i) => ({ i, key: c.gid, gid: c.gid, b: c.name, small: `${STYLES[c.style].name}, ${COUNTRIES[countryOf(c)]!.name}`, end: short(n), mine: !!c.mine }));
  const place = at.c !== undefined ? COUNTRIES[at.c]!.name : at.r !== undefined ? placeOf(at.r) : "";
  const chip = (on: boolean, n: string, f: () => void, key = n) => <button type="button" key={key} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={f}>{n}</button>;
  return (
    <div className="home"><div className="scroll">
      <h1>{place ? `Trending in ${place}` : "World chart"}</h1>
      <RaceLine />
      <div className="slide" role="group" aria-label="Where">{chip(at.r === undefined, "Global", () => setAt({}))}{REGIONS.map((x, i) => chip(at.r === i, x.name, () => setAt({ r: i })))}</div>
      {at.r !== undefined && <div className="slide" role="group" aria-label="Country">{chip(at.c === undefined, "All countries", () => setAt({ r: at.r! }))}{COUNTRIES.map((c, i) => (c.r === at.r ? chip(at.c === i, upper(c.name), () => setAt({ r: at.r!, c: i })) : null))}</div>}
      <div className="chips">{chip(by === "songs", "Songs", () => setBy("songs"))}{chip(by === "artists", "Artists", () => setBy("artists"))}</div>
      <p className="soft">{by === "songs" ? "By plays this week." : "By number of fans."} {around.up ? (others.length ? `${others.length} ${others.length === 1 ? "artist is" : "artists are"} from other players.` : "Other players' artists show up here too.") : "Other players' artists come back when you're online."}</p>
      <div>{show.filter((r) => r.i < 50 || r.mine).map((r) => { const c = face.get(r.gid) ?? (r.mine ? cards.find((x) => x.mine) : undefined); return <button type="button" key={r.key} className={`li ${r.mine ? "mine" : ""}`} disabled={!c} onClick={() => c && go({ k: "visit", gid: c.gid })}><span className="n">{r.i + 1}</span>{c && <Face id={c.cast[0]!.id} fit={c.fits[0]} pal={c.pal} size={42} />}<span className="grow"><b>{r.b}</b><small>{r.small}{r.mine ? " (you)" : ""}</small></span><span className="end">{r.end}</span></button>; })}</div>
    </div></div>
  );
}

/** Where the fans live, and what people love there. */
export function World() {
  const { s, a, go } = useGame();
  const mood = a.songs[0] ? track(a.songs[0].id).mood : undefined;
  const [r, setR] = useState(() => { const i = REGIONS.findIndex((_, k) => taste(s.week, k) === mood); return i < 0 ? homeOf(a) : i; });
  const played = a.show >= s.week;
  return (
    <Page title={REGIONS[r]!.name} back={() => go({ k: "tabs" })} foot={a.tour ? <Go onClick={() => go({ k: "tour" })}>See your tour</Go> : <><Go disabled={played} onClick={() => go({ k: "show", region: r })}>{played ? "One show a week" : `Play in ${placeOf(r)}`}</Go><Btn disabled={!a.songs.length} onClick={() => go({ k: "tour" })}>{a.songs.length ? "Plan a world tour" : "Release a song to go on tour"}</Btn></>}>
      <div className="map"><Canvas label="Map of the world" mark="map" draw={(x, w, h) => worldMap(x, w, h, SEA[0], SEA[1])} />{REGIONS.map((x, i) => <button type="button" key={x.name} className={`at${i} ${i === r ? "on" : ""} ${mood && taste(s.week, i) === mood ? "hot" : ""}`} aria-label={`${x.name}, ${short(a.fans[i]!)} fans`} aria-pressed={i === r} onClick={() => setR(i)}>{short(a.fans[i]!)}</button>)}</div>
      <p>People here love {MOOD[taste(s.week, r)]} right now. That changes every two weeks.</p>
      <p className="soft">The numbers are your fans.{a.songs[0] ? ` Green places love ${titleOf(a.songs[0])} most.` : ""} Cities to play: {list(COUNTRIES.filter((c) => c.r === r).map((c) => c.city))}.</p>
    </Page>
  );
}

export function Settings({ another }: { another: () => void }) {
  const { shelf, s, a, go, enter, remove, clear } = useGame();
  const [bin, setBin] = useState("");
  const more = shelf.list.filter((x) => x.act.gid !== a.gid);
  const name = a.name || "your artist";
  return (
    <Page title="Settings" back={() => go({ k: "tabs" })}>
      <p className="soft">Week {s.week}. {s.awards.length ? `${s.awards.length} ${s.awards.length === 1 ? "award" : "awards"} on the shelf.` : "The awards are every 12 weeks."}</p>
      <div className="row"><Btn onClick={() => go({ k: "help" })}>How to play</Btn>{a.named && <Btn onClick={() => go({ k: "name" })}>New name</Btn>}</div>
      <h2>Your artists</h2>
      <p>You are one artist at a time. Each one has a separate profile, with its own fans and songs.</p>
      <div>{more.map((x) => <button type="button" key={x.act.gid} className="li" onClick={() => enter(x.act.gid)}><Face id={x.act.cast[0]!.id} fit={x.act.fits[0]} pal={x.act.pal} size={46} /><span className="grow"><b>{x.act.name || "New artist"}</b><small>{STYLES[x.act.style].name}, {short(fansOf(x.act))} fans</small></span><span className="end">Switch</span></button>)}</div>
      {shelf.list.length < MOST_ARTISTS ? <Btn kind="small" onClick={another}>Start another artist</Btn> : <p className="soft">{MOST_ARTISTS} artists is the most you can have.</p>}
      {s.awards.length > 0 && <><h2>Awards</h2><div>{s.awards.slice(0, 8).map((w) => <div key={`${w.w}${w.prize}`} className="li"><Icon n="star" fill /><span className="grow"><b>{w.prize}</b><small>{w.name}, week {w.w}</small></span></div>)}</div></>}
      <h2>Goals</h2>
      <div>{GOALS.map((g) => <div key={g.id} className="li"><Icon n={s.goals.includes(g.id) ? "star" : "flag"} fill={s.goals.includes(g.id)} /><span className={`grow ${s.goals.includes(g.id) ? "good" : ""}`}>{g.text}</span><span className="end">{s.goals.includes(g.id) ? "Done" : `+${short(g.gift)} fans`}</span></div>)}</div>
      <h2>Say goodbye</h2>
      {bin === "one" ? <><p>This deletes {name}, with every song, post and fan, for everyone. It can't be undone.</p><div className="row"><Btn onClick={() => setBin("")}>Keep</Btn><Btn kind="bad" onClick={() => remove(a.gid)}>Delete</Btn></div></>
        : bin === "all" ? <><p>This deletes all your artists for everyone. It can't be undone.</p><div className="row"><Btn onClick={() => setBin("")}>Keep them</Btn><Btn kind="bad" onClick={() => { setBin(""); void clear(); }}>Delete them all</Btn></div></>
          : <div className="row"><Btn kind="small" onClick={() => setBin("one")}>Delete {name}</Btn>{more.length > 0 && <Btn kind="small" onClick={() => setBin("all")}>Delete them all</Btn>}</div>}
      <div className="credits">
        <p>Everyone in this game is made up. Songs, words and beats are original.</p>
        <p>Singing voices: Kokoro (Apache 2.0). Instruments: FluidR3 GM (MIT). 3D people: VRoid sample models (CC0). Name safety: obscenity (MIT) and the LDNOOBW list (CC BY 4.0). Letters: Manrope and Fraunces (OFL).</p>
        <p>More games at <a href="https://progamestore.online" rel="noreferrer" target="_blank">progamestore.online</a></p>
      </div>
    </Page>
  );
}
export function Help({ back }: { back: () => void }) {
  return (
    <Page title="How to play" back={back} foot={<Go onClick={back}>Got it</Go>}>
      <ol className="how">{["Be a singer or a band, and choose a name.", "Discover other artists and follow them.", "Pick a song and a beat, then record it. Guide the moves or the voice with your finger.", "Release it, post on your wall, and play shows or a world tour to win fans.", "Everything you do counts in the weekly chart race. Press Next week to see who won, and go again!"].map((x, i) => <li key={x}><i>{i + 1}</i>{x}</li>)}</ol>
    </Page>
  );
}
