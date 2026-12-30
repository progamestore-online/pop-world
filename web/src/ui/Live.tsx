import { useEffect, useRef, useState } from "react";
import type { Scene } from "../art/scenes.ts";
import { blip, type Player, track } from "../audio/music.ts";
import { COUNTRIES, MOOD, placeOf, REGIONS, upper } from "../game/atlas.ts";
import { type Card, type CardSong, COMMENTS } from "../game/card.ts";
import { dice, talent } from "../game/people.ts";
import { cash, fansOf, play, type Post, short, taste, VENUES, VIDEOS, type Week } from "../game/state.ts";
import { heart, report, said, say } from "../net/world.ts";
import { Btn, Face, Go, Icon, Page, Picture, Round } from "./bits.tsx";
import { useAct, useGame } from "./game.tsx";
import { list } from "./Make.tsx";
import { Performance } from "./Performance.tsx";

/** A show: choose a stage and a place, then cheer them on in time with the music. */
export function ShowPage({ gid, region }: { gid: string; region?: number }) {
  const { s, change, go } = useGame();
  const a = useAct(gid);
  const fans = a ? fansOf(a) : 0;
  const open = (i: number) => fans >= VENUES[i]!.need && s.money >= VENUES[i]!.cost;
  const [v, setV] = useState(() => VENUES.reduce((b, _, i) => (open(i) ? i : b), 0));
  const [r, setR] = useState(() => region ?? REGIONS.reduce((b, _, i) => (a?.songs[0] && taste(s.week, i) === track(a.songs[0].id).mood && taste(s.week, b) !== track(a.songs[0].id).mood ? i : b), 0));
  const [state, setState] = useState<"pick" | "on" | "done">("pick");
  const [hits, setHits] = useState(0);
  const [hot, setHot] = useState(false);
  const [out, setOut] = useState({ fans: 0, money: 0 });
  const [song] = useState(() => a?.songs[0] ?? a?.draft ?? { id: "skies", beat: track("skies").beats[0]!, who: [[0], [0], [0]] });
  const p = useRef<Player | undefined>(undefined);
  const last = useRef(-9);
  const ended = useRef(false);
  if (!a) return null;
  const venue = VENUES[v]!;
  const full = 20;
  const end = () => {
    if (ended.current) return;
    ended.current = true;
    setOut(change((x) => play(x, x.acts.find((q) => q.gid === gid)!, v, r, Math.min(1, hits / full))));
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
      <Page title="Where shall they play?" back={() => go({ k: "tabs" })} stage={<Picture a={a} where={venue.where} live label={`${a.name} at the ${venue.name}`} />} foot={<><Go disabled={!!wait} onClick={() => setState("on")}>Play in {placeOf(r)}</Go>{wait && <p className="soft">{wait}</p>}</>}>
        <div className="tiles">{VENUES.map((x, i) => <button type="button" key={x.name} className={`tile ${i === v ? "on" : ""}`} aria-pressed={i === v} disabled={!open(i)} onClick={() => setV(i)}><span className="grow"><b>{x.name}</b><small>{fans < x.need ? `Opens at ${short(x.need)} fans.` : x.line}</small></span><span className="end">{x.cost ? cash(x.cost) : "Free"}</span></button>)}</div>
        <h3>Which part of the world?</h3>
        <div className="chips">{REGIONS.map((x, i) => <button type="button" key={x.name} className={`chip ${i === r ? "on" : ""}`} aria-pressed={i === r} onClick={() => setR(i)}>{x.name}</button>)}</div>
        <p className="soft">{upper(placeOf(r))} loves {MOOD[taste(s.week, r)]} right now.</p>
      </Page>
    );
  }
  if (state === "on") {
    return (
      <Page title={`Live in ${cityOf(r, s.week)}`} tall stage={<Performance a={a} song={{ id: song.id, beat: song.beat, who: song.who, ready: 1 }} where={venue.where} what="show" crowd={venue.crowd} heat={0.4 + Math.min(0.6, hits / full)} player={p} onEnd={end} />} foot={<Btn onClick={end}>End the show</Btn>}>
        <button type="button" className={`cheer ${hot ? "hit" : ""}`} onPointerDown={cheer}>Clap!</button>
        <p className="soft">Tap with the beat. The crowd gets louder.</p>
        <span className="bar" role="img" aria-label={`Crowd ${Math.min(5, Math.floor(hits / 4))} of 5`}><i className={`w${Math.min(5, Math.floor(hits / 4))}`} /></span>
      </Page>
    );
  }
  return (
    <Page title={hits >= full ? "What a night!" : hits > 7 ? "They loved it!" : "A good show"} stage={<Picture a={a} where={venue.where} live label={`${a.name} after the show`} />} foot={<Go onClick={() => go({ k: "tabs" })}>Great!</Go>}>
      <div className="facts"><div className="fact"><b>+{short(out.fans)}</b><small>fans there</small></div><div className="fact"><b>{cash(out.money)}</b><small>earned</small></div><div className="fact"><b>{Math.min(100, hits * 5)}%</b><small>loud</small></div></div>
      <p className="soft">{a.name} played the {venue.name.toLowerCase()} in {cityOf(r, s.week)}.</p>
    </Page>
  );
}
export const cityOf = (r: number, seed: number) => { const c = COUNTRIES.filter((x) => x.r === r); return c[seed % c.length]!.city; };

/** What happened this week, and every twelve weeks the World Pop Awards. */
export function WeekCard({ w, done }: { w: Week; done: () => void }) {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  const prize = w.awards?.[step - 1];
  if (prize) {
    const win = prize.list[prize.win]!;
    return (
      <div className="veil"><div className="card" role="dialog" aria-modal="true" aria-label="World Pop Awards">
        <p className="soft">World Pop Awards</p><h1>{prize.prize}</h1>
        <div>{prize.list.map((x, i) => <div key={`${x.gid}${x.name}`} className={`li ${open && i === prize.win ? "mine" : ""}`}><Icon n="star" fill={open && i === prize.win} /><span className="grow"><b>{x.name}</b>{x.mine && <small>Your company</small>}</span></div>)}</div>
        {open && <p className={win.mine ? "good" : ""}>{win.mine ? "You won! The prize is $5,000." : `${win.name} wins. Clap for them, and try again in 12 weeks.`}</p>}
        {open ? <Go onClick={() => { setOpen(false); if (step < w.awards!.length) setStep(step + 1); else done(); }}>{step < w.awards!.length ? "Next prize" : "Finish"}</Go> : <Go onClick={() => { setOpen(true); blip(win.mine ? "big" : "good"); }}>Open the envelope</Go>}
      </div></div>
    );
  }
  return (
    <div className="veil"><div className="card" role="dialog" aria-modal="true" aria-label={`Week ${w.week}`}>
      <h1>Week {w.week}</h1>
      {w.songs.length ? <div>{w.songs.slice(0, 6).map((x) => <div key={x.act + x.title} className="li"><span className="n">{x.to > 60 ? "" : x.to}</span><span className="grow"><b>{x.title}</b><small>{x.act}</small></span><span className={`end ${x.to < x.from ? "good" : "soft"}`}>{x.to > 60 ? "Left the chart" : x.to < x.from ? `Up ${x.from - x.to}` : x.to > x.from ? `Down ${x.to - x.from}` : "Same place"}</span></div>)}</div> : <p>A new week begins. Everyone can release a song and play a show again.</p>}
      {w.money > 0 && <p>Your songs earned {cash(w.money)}.</p>}
      <Go onClick={() => (w.awards ? setStep(1) : done())}>{w.awards ? "To the awards!" : "Start the week"}</Go>
    </div></div>
  );
}

const PLACE: Record<Post["k"], Scene> = { video: "rooftop", show: "festival", practice: "hall", studio: "booth", hello: "room", award: "tv" };
export const sceneOf = (c: Card, p: Post): Scene => (p.k === "video" ? VIDEOS[c.songs.find((x) => x.id === p.s)?.video ?? 1]!.where : p.k === "show" && c.fans < 20000 ? "club" : PLACE[p.k]);
export const songName = (x: CardSong) => x.title ?? track(x.id).title + (x.mix ? " (New Mix)" : "");
export function caption(c: Card, p: Post): string {
  const x = c.songs.find((q) => q.id === p.s);
  const t = x ? songName(x) : p.s ? track(p.s).title : "";
  return p.k === "video" ? t : p.k === "show" ? `Live in ${cityOf(p.r, p.w)}` : p.k === "practice" ? "Practice day" : p.k === "studio" ? "In the studio" : p.k === "hello" ? "Hello, world!" : "We won an award!";
}
export const heartsOf = (c: Card, liked: string[]) => c.hearts + (c.npc && liked.includes(c.gid) ? 1 : 0);
/** Any act in the world: watch them, send a heart, pick a comment. */
export function Visit({ card, post }: { card: Card; post?: number }) {
  const { s, change, go, around, refresh, tell } = useGame();
  const [on, setOn] = useState(() => card.posts.find((p) => p.n === post) ?? card.posts.find((p) => p.k === "video") ?? card.posts[0]);
  const [counts, setCounts] = useState<Record<string, number[]>>({});
  const [mine, setMine] = useState(false);
  const own = !!card.mine;
  const liked = card.npc ? s.liked.includes(card.gid) : around.liked.includes(card.gid);
  const [love, setLove] = useState(liked);
  const [n, setN] = useState(heartsOf(card, s.liked));
  const [ask, setAsk] = useState(false);
  // Your own act is known to the others under a longer id
  const id = own ? (around.cards.find((c) => c.mine && c.gid.endsWith(`-${card.gid}`))?.gid ?? "") : card.gid;
  useEffect(() => { if (!card.npc && id) void said(s, id).then(setCounts); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = card.songs.find((q) => q.id === on?.s) ?? card.songs[0];
  const sing = on && x && (on.k === "video" || on.k === "show" || on.k === "studio" || on.k === "award" || on.k === "practice");
  const where = on ? sceneOf(card, on) : "room";
  const key = `${card.gid}:${on?.n ?? 0}`;
  const picked = s.said[key];
  const r = dice(Number(card.gid.replace(/\D/g, "") || 1) * 31 + (on?.n ?? 0));
  const seen = COMMENTS.map((_, i) => (card.npc ? Math.floor(r() * 40 * Math.min(1, card.fans / 200000) + r() * 4) : (counts[on?.n ?? 0]?.[i] ?? 0)) + (card.npc && picked === i ? 1 : 0));
  const tap = () => {
    const next = !love;
    setLove(next); setN(n + (next ? 1 : -1)); blip(next ? "good" : "soft");
    if (card.npc) change((q) => { q.liked = next ? [...q.liked, card.gid] : q.liked.filter((g) => g !== card.gid); });
    else void heart(s, card.gid, next).then((h) => { if (h === undefined) { setLove(!next); setN(n); tell("No connection. Try again in a moment."); } else { setN(h); refresh(); } });
  };
  const talk = (c: number) => {
    setMine(false);
    if (!on) return;
    const before = picked;
    change((q) => { q.said[key] = c; });
    blip("good");
    if (!card.npc) void say(s, card.gid, on.n, c).then((ok) => { if (ok) void said(s, card.gid).then(setCounts); else { change((q) => { if (before === undefined) delete q.said[key]; else q.said[key] = before; }); tell("No connection. Try again in a moment."); } });
  };
  const homes = [...new Set(card.cast.map((m) => COUNTRIES[talent(m.id).country]!.name))];
  return (
    <Page title={card.name || "New act"} back={() => go({ k: "tabs" })} stage={<>
      {sing ? <Performance key={`${on.n}${x.id}`} a={card} song={{ id: x.id, beat: x.beat, who: x.who.length ? x.who : [[0], [0], [0]], ready: 1, voiceless: card.npc }} where={where} what={on.k === "practice" || on.k === "studio" ? "hook" : "show"} crowd={on.k === "show" ? 0.9 : 0} heat={0.8} /> : <Picture a={card} where={where} live label={card.name} />}
      {!own && <div className="tr"><Round n="heart" label={love ? "Take the heart back" : "Send a heart"} on={love} onClick={tap} /></div>}
    </>}>
      <p className="soft">{card.company || (card.npc ? "Independent" : "")}{card.company || card.npc ? ". " : ""}From {list(homes.slice(0, 3))}{homes.length > 3 ? " and more" : ""}.</p>
      <div className="facts"><div className="fact"><b>{short(card.fans)}</b><small>fans</small></div><div className="fact"><b>{short(n)}</b><small>hearts</small></div><div className="fact"><b>{card.songs.length}</b><small>{card.songs.length === 1 ? "song" : "songs"}</small></div></div>
      {on && <h2>{caption(card, on)}</h2>}
      {on && <div className="chips">{COMMENTS.map((c, i) => ({ c, i, k: seen[i]! })).filter((q) => q.k > 0).sort((p, q) => q.k - p.k).slice(0, 4).map(({ c, i, k }) => <span key={i} className="said">{c} <b>{short(k)}</b></span>)}</div>}
      {on && !own && (mine ? <div className="chips">{COMMENTS.map((c, i) => <button type="button" key={c} className={`chip ${picked === i ? "on" : ""}`} onClick={() => talk(i)}>{c}</button>)}</div> : <Btn kind="small" onClick={() => setMine(true)}>{picked === undefined ? "Say something nice" : "Change my comment"}</Btn>)}
      {card.posts.length > 1 && <><h3>More clips</h3><div className="chips">{card.posts.map((p) => <button type="button" key={p.n} className={`chip ${p.n === on?.n ? "on" : ""}`} onClick={() => setOn(p)}>{caption(card, p)}</button>)}</div></>}
      <h3>{card.cast.length > 1 ? "Who's who" : "The singer"}</h3>
      <div>{card.cast.map((m, i) => { const t = talent(m.id); return <div key={m.id} className="li"><Face id={m.id} fit={card.fits[i]} pal={card.pal} size={50} /><span className="grow"><b>{m.name}</b><small>{t.age}, from {COUNTRIES[t.country]!.name}. {JOB[card.roles[i]!]}</small></span></div>; })}</div>
      {card.songs.length > 0 && <><h3>Songs</h3><div>{card.songs.map((q, i) => <button type="button" key={`${q.id}${i}`} className="li" onClick={() => setOn({ n: on?.n ?? 0, k: "video", s: q.id, r: 0, w: 1 })}><Icon n="play" /><span className="grow"><b>{songName(q)}</b><small>{short(q.total)} plays{q.peak <= 60 ? `, best place ${q.peak}` : ""}</small></span></button>)}</div></>}
      {!own && !card.npc && (ask ? <div className="row"><Btn onClick={() => setAsk(false)}>Keep</Btn><Btn kind="bad" onClick={() => { change((q) => { q.hidden.push(card.gid); }); void report(s, card.gid); tell("Thank you. You won't see this act again."); go({ k: "tabs" }); }}>Report and hide</Btn></div> : <Btn kind="small" onClick={() => setAsk(true)}>This name isn't nice</Btn>)}
    </Page>
  );
}
const JOB = { dance: "Sings and dances.", mic: "Lead singer.", guitar: "Guitar.", bass: "Bass.", keys: "Keys.", drums: "Drums." } as const;
