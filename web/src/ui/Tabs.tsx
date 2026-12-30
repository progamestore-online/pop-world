import { useMemo, useState } from "react";
import { poster, POSTER, SEA, worldMap } from "../art/map.ts";
import { lineup } from "../art/stage.ts";
import { track } from "../audio/music.ts";
import { COUNTRIES, MOOD, placeOf, REGIONS } from "../game/atlas.ts";
import { type Card, cardOf } from "../game/card.ts";
import { NPCS, npcCard } from "../game/others.ts";
import { person, talent } from "../game/people.ts";
import { type Act, cash, chart, COST_ACT, fansOf, GOALS, MOST_ACTS, nextStep, nextWeek, short, solo, type Step, STYLES, taste, titleOf } from "../game/state.ts";
import { rowsOf } from "../net/world.ts";
import { Btn, Face, Go, Icon, Page, Picture, Round } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useGame } from "./game.tsx";
import { caption, heartsOf, sceneOf, songName } from "./Live.tsx";
import { list } from "./Make.tsx";

/** Your acts as others see them, with the hearts they have been given. */
export function useCards() {
  const { s, around } = useGame();
  return useMemo(() => {
    const own = s.acts.filter((a) => a.named).map((a): Card => ({ ...cardOf(a, s.company), hearts: around.cards.find((c) => c.mine && c.gid.endsWith(`-${a.gid}`))?.hearts ?? 0 }));
    return { own, others: around.cards.filter((c) => !c.mine && !s.hidden.includes(c.gid)) };
  }, [s, around]);
}
const STEP: Record<Step, string> = { name: "Give them a name", dress: "Choose their outfits", song: "Pick a new song", record: "Record the song", release: "Release the song", show: "Play a show", week: "Next week" };
export function Acts() {
  const { s, change, go, act, setAct, setWeek } = useGame();
  const { own } = useCards();
  const a: Act | undefined = s.acts.find((x) => x.gid === act) ?? s.acts[0];
  if (!a) {
    return (
      <div className="home">
        <div className="stage"><Canvas live label="Singers and players from all over the world" draw={(x, w, h, dpr, t) => { poster(x, w, h, t, POSTER); lineup(x, FIRST, w, h, dpr, t, "smile", 0.96); }} /></div>
        <div className="panel"><div className="scroll"><h1>Find your first star</h1><p>One singer with a guitar? A big loud band? Listen to a few people and sign the ones you like.</p></div><div className="foot"><Go onClick={() => go({ k: "new" })}>Start the auditions</Go></div></div>
      </div>
    );
  }
  const step = nextStep(s, a);
  const week = () => { const w = change(nextWeek); setWeek(w); };
  const run = () => (step === "week" ? week() : go({ k: step, gid: a.gid }));
  const busy = s.acts.find((x) => x !== a && !["week", "show"].includes(nextStep(s, x)));
  const goal = GOALS.find((g) => !s.goals.includes(g.id));
  const hit = a.songs[0];
  const why = a.draft?.q === undefined ? "Record first" : a.out >= s.week ? "Next week" : "Ready!";
  const card = own.find((c) => c.gid === a.gid);
  return (
    <div className="home split">
      <div className="stage"><Picture a={a} where={a.songs.length ? "rooftop" : "room"} live label={a.name || "Your new act"} /></div>
      <div className="panel">
        <div className="acts">{s.acts.map((x) => <button type="button" key={x.gid} className={`actchip ${x === a ? "on" : ""}`} aria-pressed={x === a} onClick={() => setAct(x.gid)}><Face id={x.cast[0]!.id} fit={x.fits[0]} pal={x.pal} size={38} />{x.name || "New act"}</button>)}{s.acts.length < MOST_ACTS && <button type="button" className="actchip add" onClick={() => go({ k: "new" })}><Icon n="plus" />New act</button>}</div>
        <div className="scroll">
          <h1>{a.name || "Your new act"}</h1>
          <p className="soft">{short(fansOf(a))} fans. {hit && hit.now > 0 && hit.place <= 60 ? `${titleOf(hit)} is number ${hit.place}.` : `${STYLES[a.style].name}.`}</p>
          <Go onClick={run}>{STEP[step]}</Go>
          {step === "show" && <Btn kind="small" onClick={week}>Skip to next week</Btn>}
          {step === "week" && busy && <p className="soft">{busy.name || "Your new act"} can still do more this week.</p>}
          <div className="tools">
            <Tool n="drill" name="Practice" note={a.drill >= s.week ? "Next week" : a.ready ? `Level ${a.ready} of 3` : "Get better"} off={!a.named || a.drill >= s.week} onClick={() => go({ k: "practice", gid: a.gid })} />
            <Tool n="dress" name="Outfits" note="Change" off={!a.named} onClick={() => go({ k: "dress", gid: a.gid })} />
            <Tool n="note" name="Release" note={why} off={why !== "Ready!"} onClick={() => go({ k: "release", gid: a.gid })} />
            <Tool n="clips" name="Clips" note="Watch" off={!card?.posts.length} onClick={() => card && go({ k: "visit", card })} />
          </div>
          {goal && <p className="goal"><Icon n="flag" /><span className="grow">Next goal: {goal.text}</span><b>{cash(goal.pay)}</b></p>}
        </div>
      </div>
    </div>
  );
}
const Tool = ({ n, name, note, off, onClick }: { n: string; name: string; note: string; off?: boolean; onClick: () => void }) => <button type="button" className="tool" disabled={off} onClick={onClick}><Icon n={n} />{name}<small>{note}</small></button>;
export const FIRST = [1781, 1152, 523, 967, 42].map((i) => person(talent(i)));

export function Charts() {
  const { s, go, around } = useGame();
  const { own, others } = useCards();
  const [by, setBy] = useState<"songs" | "acts">("songs");
  const open = (gid: string): (() => void) => () => { const c = own.find((x) => x.gid === gid) ?? others.find((x) => x.gid === gid) ?? npcCard(gid); if (c) go({ k: "visit", card: c }); };
  const rows = chart(s, rowsOf(others));
  const from = (gid: string) => others.find((c) => c.gid === gid)?.company;
  const all = useMemo(() => [...own, ...others, ...Array.from({ length: NPCS }, (_, i) => npcCard(`npc${i}`)!)].sort((p, q) => q.fans - p.fans), [own, others]);
  const show = by === "songs" ? rows.map((r, i) => ({ i, key: r.key, gid: r.gid, b: r.title, small: r.act, end: short(r.plays), mine: r.mine })) : all.map((c, i) => ({ i, key: c.gid, gid: c.gid, b: c.name, small: STYLES[c.style].name, end: short(c.fans), mine: !!c.mine }));
  const most = 50;
  return (
    <div className="home"><div className="scroll">
      <h1>World chart</h1>
      <div className="chips"><button type="button" className={`chip ${by === "songs" ? "on" : ""}`} aria-pressed={by === "songs"} onClick={() => setBy("songs")}>Songs</button><button type="button" className={`chip ${by === "acts" ? "on" : ""}`} aria-pressed={by === "acts"} onClick={() => setBy("acts")}>Acts</button></div>
      <p className="soft">{by === "songs" ? "By plays this week." : "By number of fans."} {around.up ? (others.length ? `${others.length} ${others.length === 1 ? "act is" : "acts are"} from other players.` : "Acts from other players show up here too.") : "Other players' acts come back when you're online."}</p>
      <div>{show.filter((r) => r.i < most || r.mine).map((r) => <button type="button" key={r.key} className={`li ${r.mine ? "mine" : ""}`} onClick={open(r.gid)}><span className="n">{r.i + 1}</span><span className="grow"><b>{r.b}</b><small>{r.small}{r.mine ? ", your company" : from(r.gid) ? `, ${from(r.gid)}` : ""}</small></span><span className="end">{r.end}</span></button>)}</div>
    </div></div>
  );
}

/** The video app inside the game. */
export function Clips() {
  const { s, go } = useGame();
  const { own, others } = useCards();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "mine" | "liked">("all");
  const [many, setMany] = useState(12);
  const { around } = useGame();
  const cards = useMemo(() => [...own, ...others, ...Array.from({ length: NPCS }, (_, i) => npcCard(`npc${i}`)!)], [own, others]);
  const text = q.trim().toLowerCase();
  const hits = cards.filter((c) => (only === "all" || (only === "mine" ? c.mine : s.liked.includes(c.gid) || around.liked.includes(c.gid))) && (!text || [c.name, c.company, ...c.cast.map((m) => m.name), ...c.cast.map((m) => COUNTRIES[talent(m.id).country]!.name), ...c.songs.map(songName)].some((x) => x.toLowerCase().includes(text))));
  const clips = hits.flatMap((c) => c.posts.map((p, i) => ({ c, p, k: i * 60 + (c.npc ? (Number(c.gid.slice(3)) * 7) % 41 : c.mine ? 4 : 1 + others.indexOf(c) * 0.7) }))).sort((x, y) => x.k - y.k);
  return (
    <div className="home"><div className="scroll">
      <h1>Clips</h1>
      <input className="field" type="search" aria-label="Search clips" placeholder="Act, singer or country" value={q} maxLength={24} autoComplete="off" onChange={(e) => { setQ(e.target.value); setMany(12); }} />
      <div className="chips">{([["all", "For you"], ["mine", "Mine"], ["liked", "With my heart"]] as const).map(([k, n]) => <button type="button" key={k} className={`chip ${only === k ? "on" : ""}`} aria-pressed={only === k} onClick={() => { setOnly(k); setMany(12); }}>{n}</button>)}</div>
      {!clips.length && <p>{text ? "Nobody by that name. Try another word." : only === "mine" ? "Your clips show up here. Every recording, video and show makes one." : "Send someone a heart and they show up here."}</p>}
      <div className="clips">{clips.slice(0, many).map(({ c, p }) => <button type="button" key={`${c.gid}${p.n}`} className="clip" onClick={() => go({ k: "visit", card: c, post: p.n })}><Picture a={c} where={sceneOf(c, p)} label="" foot={0.9} /><span className="cap">{caption(c, p)}<small>{c.name}{c.mine ? " (yours)" : ""}</small><span className="likes"><Icon n="heart" fill />{short(heartsOf(c, s.liked))}</span></span></button>)}</div>
      {clips.length > many && <Btn onClick={() => setMany(many + 12)}>More clips</Btn>}
    </div></div>
  );
}

export function World() {
  const { s, go, act } = useGame();
  const a = s.acts.find((x) => x.gid === act) ?? s.acts[0];
  const mood = a?.songs[0] ? track(a.songs[0].id).mood : undefined;
  const [r, setR] = useState(() => Math.max(0, REGIONS.findIndex((_, i) => taste(s.week, i) === mood)));
  const played = a ? a.show >= s.week : true;
  const here = COUNTRIES.filter((c) => c.r === r);
  return (
    <div className="home"><div className="scroll">
      <h1>The world</h1>
      <div className="map"><Canvas label="Map of the world" mark="map" draw={(x, w, h) => worldMap(x, w, h, SEA[0], SEA[1])} />{REGIONS.map((x, i) => <button type="button" key={x.name} className={`at${i} ${i === r ? "on" : ""} ${mood && taste(s.week, i) === mood ? "hot" : ""}`} aria-label={`${x.name}${a ? `, ${short(a.fans[i]!)} fans` : ""}`} aria-pressed={i === r} onClick={() => setR(i)}>{a ? short(a.fans[i]!) : <Icon n="flag" />}</button>)}</div>
      {a && <p className="soft">The numbers are fans of {a.name || "your act"}. Green places love {a.songs[0] ? titleOf(a.songs[0]) : "their songs"} most.</p>}
      <h2>{REGIONS[r]!.name}</h2>
      <p>People here love {MOOD[taste(s.week, r)]} right now. That changes every two weeks.</p>
      <p className="soft">Cities to play: {list(here.map((c) => c.city))}.</p>
      {a?.named && <Go disabled={played} onClick={() => go({ k: "show", gid: a.gid, region: r })}>{played ? "One show a week" : `Play in ${placeOf(r)}`}</Go>}
    </div></div>
  );
}

export function Office() {
  const { s, change, go, restart, tell } = useGame();
  const [bin, setBin] = useState("");
  return (
    <div className="home"><div className="scroll">
      <h1>{s.company}</h1>
      <p className="soft">Week {s.week}. {cash(s.money)} in the bank. {s.awards.length ? `${s.awards.length} ${s.awards.length === 1 ? "award" : "awards"} on the shelf.` : "The awards are every 12 weeks."}</p>
      <Btn onClick={() => go({ k: "help" })}>How to play</Btn>
      {s.awards.length > 0 && <><h2>Awards</h2><div>{s.awards.slice(0, 8).map((w) => <div key={`${w.w}${w.prize}`} className="li"><Icon n="star" fill /><span className="grow"><b>{w.prize}</b><small>{w.name}, week {w.w}</small></span></div>)}</div></>}
      <h2>Goals</h2>
      <div>{GOALS.map((g) => <div key={g.id} className="li"><Icon n={s.goals.includes(g.id) ? "star" : "flag"} fill={s.goals.includes(g.id)} /><span className={`grow ${s.goals.includes(g.id) ? "good" : ""}`}>{g.text}</span><span className="end">{s.goals.includes(g.id) ? "Done" : cash(g.pay)}</span></div>)}</div>
      <h2>Your acts</h2>
      <div>{s.acts.map((a) => <div key={a.gid} className="li"><Face id={a.cast[0]!.id} fit={a.fits[0]} pal={a.pal} size={46} />{bin === a.gid ? <><span className="grow"><b>Say goodbye?</b><small>Gone for everyone.</small></span><Btn kind="small" onClick={() => setBin("")}>Keep</Btn><Btn kind="small bad" onClick={() => { change((x) => { x.acts = x.acts.filter((q) => q.gid !== a.gid); }); setBin(""); tell(`${a.name || "The act"} has left the company.`); }}>Delete</Btn></> : <><span className="grow"><b>{a.name || "New act"}</b><small>{solo(a) ? STYLES[a.style].name : `${a.cast.length} people`}, {short(fansOf(a))} fans</small></span><Btn kind="small" onClick={() => go({ k: "name", gid: a.gid })}>Rename</Btn><Round n="bin" label={`Delete ${a.name || "this act"}`} onClick={() => setBin(a.gid)} /></>}</div>)}</div>
      <h2>Start again</h2>
      {bin === "all" ? <><p>This deletes {s.company}, all your acts and all your money, for everyone. It can't be undone.</p><div className="row"><Btn onClick={() => setBin("")}>Keep it</Btn><Btn kind="bad" onClick={() => { setBin(""); void restart(); }}>Delete it all</Btn></div></> : <Btn kind="small" onClick={() => setBin("all")}>Delete my company</Btn>}
      <div className="credits">
        <p>Everyone in this game is made up. Songs, words and beats are original.</p>
        <p>Singing voices: Kokoro (Apache 2.0). 3D people: VRoid sample models (CC0). Name safety: obscenity (MIT) and the LDNOOBW list (CC BY 4.0). Letters: Manrope and Fraunces (OFL).</p>
        <p>More games at <a href="https://progamestore.online" rel="noreferrer" target="_blank">progamestore.online</a></p>
      </div>
    </div></div>
  );
}
export function Help({ back }: { back: () => void }) {
  return (
    <Page title="How to play" back={back} foot={<Go onClick={back}>Got it</Go>}>
      <ol className="how">{["Hold auditions and sign a singer or a band.", "Pick a song and a beat, then record it.", "Release it and watch the world chart.", "Play shows and clap along to win fans.", "Press Next week, and do it all again!"].map((x, i) => <li key={x}><i>{i + 1}</i>{x}</li>)}</ol>
      <p className="soft">Up to {MOST_ACTS} acts can be in your company. The first auditions are free, then {cash(COST_ACT)}.</p>
    </Page>
  );
}
