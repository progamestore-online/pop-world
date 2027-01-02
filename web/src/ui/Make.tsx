import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { attempt, FORMS, idle, MOVES, routine } from "../art/pose.ts";
import { scene, type Scene } from "../art/scenes.ts";
import { perform, solo } from "../art/stage.ts";
import { type BeatId, BEATS } from "../audio/beats.ts";
import { blip, lengthOf, play, type Player, stop, track, type Track, type What } from "../audio/music.ts";
import { FAMILIES, FAMILY_IDS, FAMILY_LINE, familyOf, freshMix, type Mood, MOOD_OF, mixId, mixOf } from "../audio/mix.ts";
import { MOOD, placeOf, REGIONS } from "../game/atlas.ts";
import { PALS } from "../game/clothes.ts";
import { person, singer, talent } from "../game/people.ts";
import { CHOREOGRAPHERS, idea, PARTS } from "../game/dance.ts";
import { type Act, bestParts, canRelease, type Dance, danceFit, demos, fansOf, type Launch, needsMoves, partsOf, post, record, release, short, solo as alone, taste, titleOf, VIDEOS } from "../game/state.ts";
import { bent, moved, packMoves, rateFor, type Paths, withPath } from "../game/take.ts";
import { Btn, Face, Go, Icon, Page, peopleOf, Picture, roomFor } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useGame } from "./game.tsx";
import { isMix, Mixer } from "./Mixer.tsx";
import { type Finger, Performance, type Tune } from "./Performance.tsx";
import { problems } from "../game/drills.ts";

const pace = (t: Track) => (t.bpm >= 116 ? "Fast" : t.bpm >= 98 ? "Medium" : "Slow");
/** Make a song from parts that fit together, or take one that is ready. Then choose who sings what. */
/** Songs from parts wait until every part is sung. */
const PARTS_READY = true;
export function PickSong() {
  const { s, a, change, go } = useGame();
  const [step, setStep] = useState<"kind" | "mix" | "ready" | "beat" | "who">(PARTS_READY ? "kind" : "ready");
  const list = useMemo(() => demos(s, a), [a.gid]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mixes] = useState(() => FAMILY_IDS.map((f) => ({ f, mix: freshMix(f, Math.random), beat: FAMILIES[f].beats[Math.floor(Math.random() * 5)]! })));
  const [kind, setKind] = useState(0);
  const [pick, setPick] = useState(0);
  const [song, setSong] = useState<{ id: string; beat: BeatId }>({ id: list[0]!.t.id, beat: list[0]!.t.beats[0]! });
  const [who, setWho] = useState<number[][]>(bestParts(a));
  const [on, setOn] = useState("");
  const p = useRef<Player | undefined>(undefined);
  const timer = useRef(0);
  const quiet = () => { window.clearInterval(timer.current); p.current?.stop(); setOn(""); };
  useEffect(() => () => { window.clearInterval(timer.current); p.current?.stop(); }, []);
  const { t } = list[pick]!;
  const listen = (tr: Track, b: BeatId) => {
    const key = `${tr.id}:${b}`;
    if (on === key) { quiet(); return; }
    quiet();
    p.current = play(tr.id, b, a.cast.map((m) => singer(talent(m.id), 1)), partsOf(who), "hook");
    setOn(key);
    timer.current = window.setInterval(() => { if ((p.current?.beat() ?? 99) >= lengthOf("hook", tr.id)) quiet(); }, 300);
  };
  /** A song with a name this act already used comes out as a new mix. */
  const save = (id: string, beat: BeatId) => { quiet(); const mix = a.songs.some((x) => track(x.id).title === track(id).title); change((x) => { x.act.draft = { id, beat, who, mix }; }); go({ k: needsMoves(a) ? "moves" : "record" }); };
  const one = a.cast.length === 1;
  const chosen = (id: string, beat: BeatId) => { quiet(); setSong({ id, beat }); if (one) save(id, beat); else setStep("who"); };
  const best = () => {
    // The song the most regions want this week, with the beat it was written for
    const k = list.map(({ t: q, mix: m }) => REGIONS.filter((_, r) => taste(s.week, r) === q.mood).length - (m ? 2 : 0));
    const i = k.indexOf(Math.max(...k));
    save(list[i]!.t.id, list[i]!.t.beats[0]!);
  };
  const love = (mood: Mood) => REGIONS.flatMap((_, r) => (taste(s.week, r) === mood ? [placeOf(r)] : []));
  const loved = (mood: Mood) => { const l = love(mood); return l.length ? `Loved now in ${l.slice(0, 2).join(" and ")}${l.length > 2 ? " and more" : ""}.` : ""; };
  const flip = (part: number, i: number) => setWho(who.map((w, k) => (k !== part ? w : part !== 2 ? [i] : w.includes(i) ? (w.length > 1 ? w.filter((q) => q !== i) : w) : [...w, i].slice(-4))));
  const stage = <Picture a={a} where="booth" live label={a.name} />;
  const made = isMix(song.id);
  if (step === "mix") { const x = mixes[kind]!; return <Mixer key={x.f} a={a} first={made && familyOf(mixOf(song.id)!) === x.f ? { mix: mixOf(song.id)!, beat: song.beat } : x} back={() => setStep("kind")} use={chosen} />; }
  if (step === "kind") {
    return (
      <Page title="What kind of pop?" back={() => { quiet(); go({ k: "tabs" }); }} stage={stage} foot={<><Go onClick={() => { quiet(); setStep("mix"); }}>Make a {FAMILIES[mixes[kind]!.f].name.toLowerCase().replace(/s$/, "")} song</Go><Btn kind="small" onClick={() => { quiet(); setStep("ready"); }}>Take a ready song instead</Btn></>}>
        {mixes.map((x, i) => { const id = mixId(x.mix); return (
          <div key={x.f} className="row">
            <button type="button" className={`tile grow ${i === kind ? "on" : ""}`} aria-pressed={i === kind} onClick={() => setKind(i)}><span className="grow"><b>{FAMILIES[x.f].name}</b><small>{FAMILY_LINE[x.f]} {loved(MOOD_OF[x.f])}</small></span></button>
            <Listen on={on === `${id}:${x.beat}`} label={`Listen to ${FAMILIES[x.f].name}`} onClick={() => { setKind(i); listen(track(id), x.beat); }} />
          </div>
        ); })}
      </Page>
    );
  }
  if (step === "ready") {
    return (
      <Page title="Pick a song" back={() => { quiet(); if (PARTS_READY) setStep("kind"); else go({ k: "tabs" }); }} stage={stage} foot={<><Go onClick={() => { quiet(); setSong({ id: t.id, beat: t.beats[0]! }); setStep("beat"); }}>Choose {t.title}</Go><Btn kind="small" onClick={best}>Pick the best for me</Btn></>}>
        {list.map(({ t: q, mix: m }, i) => (
          <div key={q.id} className="row">
            <button type="button" className={`tile grow ${i === pick ? "on" : ""}`} aria-pressed={i === pick} onClick={() => setPick(i)}><span className="grow"><b>{q.title}{m ? " (New Mix)" : ""}</b><small>{pace(q)}. {loved(q.mood) || `For people who like ${MOOD[q.mood]}.`}</small></span></button>
            <Listen on={on === `${q.id}:${q.beats[0]}`} label={`Listen to ${q.title}`} onClick={() => { setPick(i); listen(q, q.beats[0]!); }} />
          </div>
        ))}
      </Page>
    );
  }
  if (step === "beat") {
    return (
      <Page title="Pick a beat" back={() => { quiet(); setStep("ready"); }} stage={stage} foot={<Go onClick={() => chosen(song.id, song.beat)}>Use {BEATS[song.beat].name}</Go>}>
        {[...t.beats, ...(Object.keys(BEATS) as BeatId[]).filter((b) => !t.beats.includes(b))].map((b, i) => (
          <div key={b} className="row">
            <button type="button" className={`tile grow ${b === song.beat ? "on" : ""}`} aria-pressed={b === song.beat} onClick={() => setSong({ id: t.id, beat: b })}><span className="grow"><b>{BEATS[b].name}</b><small>By {BEATS[b].by}. {BEATS[b].line}.{i < t.beats.length ? " Suits this song." : ""}</small></span></button>
            <Listen on={on === `${t.id}:${b}`} label={`Listen to ${BEATS[b].name}`} onClick={() => { setSong({ id: t.id, beat: b }); listen(t, b); }} />
          </div>
        ))}
      </Page>
    );
  }
  return (
    <Page title="Who sings what?" back={() => { quiet(); setStep(made ? "mix" : "beat"); }} stage={stage} foot={<Go onClick={() => save(song.id, song.beat)}>{needsMoves(a) ? "Now the dance" : "Go to the studio"}</Go>}>
      {["First verse", "Second verse", "Chorus", ...(made ? ["Bridge"] : [])].map((n, part) => (
        <div key={n}><h3>{n}</h3><div className="chips">{a.cast.map((m, i) => <button type="button" key={m.id} className={`chip ${who[part]!.includes(i) ? "on" : ""}`} aria-pressed={who[part]!.includes(i)} onClick={() => flip(part, i)}><Face id={m.id} fit={a.fits[i]} size={34} />{m.name}</button>)}</div></div>
      ))}
      <p className="soft">The best voices are already picked.</p>
    </Page>
  );
}
const Listen = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => <button type="button" className={`round ${on ? "on" : ""}`} aria-label={on ? "Stop" : label} onClick={onClick}><Icon n={on ? "stop" : "play"} /></button>;

/** A band needs steps too. A choreographer has the first idea, and every part can be changed. */
export function Moves() {
  const { s, a, change, go } = useGame();
  const [draft] = useState(a.draft);
  const same = CHOREOGRAPHERS.findIndex((c) => c.mood === (draft ? track(draft.id).mood : "sunny"));
  const [by, setBy] = useState(draft?.dance?.by ?? Math.max(0, same));
  const [made, setMade] = useState<Dance | undefined>(draft?.dance);
  const [part, setPart] = useState(0);
  const [roll, setRoll] = useState(0);
  const p = useRef<Player | undefined>(undefined);
  useEffect(() => { if (!draft) return; p.current = play(draft.id, draft.beat, [], [], "full", { voiceless: true }); return () => p.current?.stop(); }, [draft]);
  if (!draft) return null;
  const pal = PALS[a.pal]!;
  const c = CHOREOGRAPHERS[by]!;
  const shown = made ?? idea(by, 0);
  const at = made ? part : -1;
  const set = (k: "m" | "f", v: number) => setMade({ ...shown, [k]: shown[k].map((o, i) => (i === part ? v : o)) });
  const stage = <Canvas live label={`${a.name} trying the steps`} draw={(x, w, h, dpr, t) => {
    const b = Math.max(0, (p.current?.beat() ?? t * 2) % (lengthOf("full", draft.id) - 4));
    perform(x, { cast: peopleOf(a), roles: a.roles, c1: pal.c1, c2: pal.c3, name: a.name, where: "hall", seed: 2, fans: 0, moves: at < 0 ? shown.m : [shown.m[at]!], forms: at < 0 ? shown.f : [shown.f[at]!], sings: [], heat: 0 }, w, h, dpr, t, b);
  }} />;
  const use = () => { change((x) => { if (x.act.draft) x.act.draft.dance = shown; }); go({ k: draft.q === undefined ? "record" : "release" }); };
  if (!made) {
    return (
      <Page title="Who makes the dance?" back={() => go({ k: "tabs" })} stage={stage} foot={<Go onClick={() => { setMade(idea(by, 0)); setPart(0); }}>Work with {c.name}</Go>}>
        <div className="tiles">{CHOREOGRAPHERS.map((q, i) => <button type="button" key={q.name} className={`tile ${i === by ? "on" : ""}`} aria-pressed={i === by} onClick={() => setBy(i)}><Face id={q.id} pal={i} size={48} /><span className="grow"><b>{q.name}</b><small>{q.line}{i === same ? " Suits this song." : ""}</small></span></button>)}</div>
      </Page>
    );
  }
  return (
    <Page title={`${c.name}'s dance`} back={() => setMade(undefined)} stage={stage} foot={<><Go onClick={use}>Use this dance</Go><Btn kind="small" onClick={() => { setRoll(roll + 1); setMade(idea(by, roll + 1 + s.week)); }}>Ask for another idea</Btn></>}>
      <div className="chips">{PARTS.map((n, i) => <button type="button" key={n} className={`chip ${i === part ? "on" : ""}`} aria-pressed={i === part} onClick={() => setPart(i)}>{n}</button>)}</div>
      <h3>Move</h3>
      <div className="chips">{MOVES.map((m, i) => <button type="button" key={m.name} className={`chip ${shown.m[part] === i ? "on" : ""}`} aria-pressed={shown.m[part] === i} onClick={() => set("m", i)}>{m.name}</button>)}</div>
      <h3>Line-up</h3>
      <div className="chips">{FORMS.map((m, i) => <button type="button" key={m} className={`chip ${shown.f[part] === i ? "on" : ""}`} aria-pressed={shown.f[part] === i} onClick={() => set("f", i)}>{m}</button>)}</div>
    </Page>
  );
}

export type Taken = Paths & { voice?: string };
/** Record with a finger on the picture: the singer, the whole band or one of them follows it, or the voice does. Then watch it, and keep it or try again. */
export function TakeRoom({ a, title, song: given, where, what, back, done, word, plain }: { a: Act; title: string; song: Tune; where: Scene; what: What; back: () => void; done: (t: Taken) => void; word: string; plain?: string }) {
  // A new recording starts without what an older one did
  const song: Tune = { ...given, take: undefined, voice: undefined, band: undefined };
  const many = a.cast.length > 1;
  const [mode, setMode] = useState<"moves" | "song">("moves");
  const [who, setWho] = useState(many ? -1 : 0);
  const [state, setState] = useState<"ready" | "on" | "look">("ready");
  const [got, setGot] = useState<Taken>({});
  const [again, setAgain] = useState(0);
  const [missed, setMissed] = useState(false);
  const player = useRef<Player | undefined>(undefined);
  const finger = useRef<Finger>({ x: 0, y: 0, down: false, mode: "moves", who: 0, list: [] });
  const dot = useRef<HTMLElement>(null);
  const lead = !many ? a.name : mode === "song" || who < 0 ? "Everyone" : a.cast[who]!.name;
  const touch = (down: boolean) => (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (down && e.type === "pointerdown") try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* The finger is already up. */ }
    const f = finger.current;
    if (e.type === "pointermove" && !f.down) return;
    f.down = down;
    const [px, py] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    f.x = Math.max(-1, Math.min(1, (px * 2 - 1) * 1.25));
    f.y = Math.max(-1, Math.min(1, (1 - py * 2) * 1.25));
    if (dot.current) { dot.current.style.transform = `translate(${px * box.width}px, ${py * box.height}px)`; dot.current.className = `dot ${down ? "on" : ""}`; }
  };
  const start = (m: "moves" | "song", to = who) => { finger.current = { x: 0, y: 0, down: false, mode: m, who: to, list: [] }; setWho(to); setMode(m); setMissed(false); setState("on"); };
  const finish = () => {
    if (state !== "on") return;
    const take = packMoves(finger.current.list, rateFor(lengthOf(what, song.id))).slice(0, 400);
    const voice = player.current?.taken() ?? "";
    const worked = mode === "moves" ? moved(take) : bent(voice);
    if (worked) setGot({ ...got, ...(mode === "song" ? { voice } : many ? { band: withPath(got.band, who, take) } : { take }) });
    setMissed(!worked);
    setState("look");
    blip("good");
  };
  const tune = { ...song, ...got };
  const other = mode === "moves" ? "song" : "moves";
  if (state === "on") {
    return (
      <Page tall title={mode === "moves" ? `${lead} follows your finger` : `${lead} sings with your finger`} stage={<>
        <Performance a={a} song={tune} where={where} what={what} player={player} finger={finger} onEnd={finish} />
        <div className={`pad ${mode}`} role="application" aria-label={mode === "moves" ? `Slide your finger to move ${many ? (who < 0 ? "everyone" : lead) : "the singer"}` : "Slide up to hold a note, sideways to shake the voice"} onPointerDown={touch(true)} onPointerMove={touch(true)} onPointerUp={touch(false)} onPointerCancel={touch(false)}>
          {mode === "song" && <><span className="up">Hold the note</span><span className="off">Calm</span><span className="shake">Shaky</span></>}
          <i ref={dot} className="dot" />
        </div></>} foot={<Btn onClick={finish}>That's enough</Btn>}>
        <p>{mode === "moves" ? "Keep your finger on the picture and slide it slowly." : "Slide up to hold a note. Slide right to shake the voice. It always stays in tune."}</p>
      </Page>
    );
  }
  if (state === "look") {
    return (
      <Page title={missed ? "No finger this time" : "How do you like it?"} back={() => setState("ready")} stage={<Performance key={again} a={a} song={tune} where={where} what={what} heat={0.6} onEnd={() => setAgain(again + 1)} />}
        foot={<><Go onClick={() => done(got)}>{word}</Go><div className="row"><Btn kind="small" onClick={() => start(mode)}>Try again</Btn><Btn kind="small" onClick={() => start(other)}>{other === "moves" ? "Now the moves" : "Now the voice"}</Btn></div></>}>
        <p>{missed ? "Touch the picture and slide while the music plays." : mode === "moves" ? "Everyone will see it just like this." : "Everyone will hear it just like this."}</p>
        {many && mode === "moves" && !missed && <><h3>Guide one of them too</h3><div className="chips">{a.cast.map((m, i) => <button type="button" key={m.id} className={`chip ${got.band?.[i + 1] ? "on" : ""}`} onClick={() => start("moves", i)}><Face id={m.id} fit={a.fits[i]} size={34} />{m.name}</button>)}</div></>}
      </Page>
    );
  }
  return (
    <Page title={title} back={back} stage={<Picture a={a} where={where} live label={a.name} />} foot={<><Go onClick={() => start(mode)}>Record it</Go><Btn kind="small" onClick={() => done({})}>{plain ?? `Let ${many ? "them" : a.name} do it alone`}</Btn></>}>
      <p>What do you want to guide with your finger?</p>
      <div className="tiles">
        <button type="button" className={`tile ${mode === "moves" ? "on" : ""}`} aria-pressed={mode === "moves"} onClick={() => setMode("moves")}><Icon n="drill" /><span className="grow"><b>The moves</b><small>{many ? "Everyone, or one of them, follows your finger." : `${lead} follows your finger.`}</small></span></button>
        <button type="button" className={`tile ${mode === "song" ? "on" : ""}`} aria-pressed={mode === "song"} onClick={() => setMode("song")}><Icon n="note" /><span className="grow"><b>The voice</b><small>Hold notes longer, or shake them.</small></span></button>
      </div>
      {many && mode === "moves" && <div className="chips">{[-1, ...a.cast.keys()].map((i) => <button type="button" key={i} className={`chip ${i === who ? "on" : ""}`} aria-pressed={i === who} onClick={() => setWho(i)}>{i < 0 ? "Everyone" : <><Face id={a.cast[i]!.id} fit={a.fits[i]} size={34} />{a.cast[i]!.name}</>}</button>)}</div>}
    </Page>
  );
}

/** One recording. It goes straight on to the release. */
export function Studio() {
  const { s, a, change, go } = useGame();
  const [got, setGot] = useState<(ReturnType<typeof record> & Taken) | undefined>();
  const [draft] = useState(a.draft);
  if (!draft) return null;
  const t = track(draft.id);
  const finish = (k: Taken) => {
    const d = { ...draft, take: undefined, voice: undefined, band: undefined, ...k };
    const r = record(s, a, d);
    setGot({ ...r, ...k });
    stop();
    blip(r.q >= 60 ? "big" : "good");
    change((x) => { const b = x.act; if (!b.draft) return; b.draft = { ...b.draft, take: undefined, voice: undefined, band: undefined, q: r.q, ...k }; post(b, { k: "studio", s: draft.id, r: 0, w: x.week }); });
  };
  if (!got) return <TakeRoom a={a} title={titleOf(draft)} song={{ ...draft, ready: a.ready / 3 }} where="booth" what="show" back={() => go({ k: "tabs" })} done={finish} word="Keep this one" />;
  return (
    <Page title={grade(got.q)} back={() => go({ k: "tabs" })} stage={<Picture a={a} where="booth" live label={a.name} />} foot={<Go onClick={() => go({ k: "release" })}>Release {t.title}</Go>}>
      <p className="row"><span className="big">{got.q}</span><span className="soft">out of 100</span></p>{got.notes.map((n) => <p key={n.text} className={n.good ? "good" : "soft"}>{n.text}.</p>)}
    </Page>
  );
}
const grade = (q: number) => (q >= 85 ? "That's a hit!" : q >= 70 ? "What a song!" : q >= 55 ? "A good, happy song" : q >= 45 ? "Not bad at all" : "A bit wobbly");

/** Where to film, one big button, and then the news. */
export function ReleasePage() {
  const { s, a, change, go } = useGame();
  const fans = fansOf(a);
  const [v, setV] = useState(() => Math.max(...VIDEOS.map((x, i) => (x.need <= fans ? i : 0))));
  const [out, setOut] = useState<Launch | undefined>();
  const [draft] = useState(a.draft);
  if (!draft) return null;
  const wait = out ? "" : canRelease(s);
  const title = titleOf(draft);
  if (!out) {
    return (
      <Page title="Film the video" back={() => go({ k: "tabs" })} stage={<Picture a={a} where={VIDEOS[v]!.where} live label={`${a.name} at the ${VIDEOS[v]!.name}`} />} foot={<><Go disabled={!!wait} onClick={() => { const r = change((x) => release(x, x.act, v)); setOut(r); blip("big"); }}>Release it!</Go>{wait && <p className="soft">{wait}.</p>}</>}>
        <p>{title} comes out as soon as you press the button.</p>
        <div className="tiles">{VIDEOS.map((x, i) => <button type="button" key={x.name} className={`tile ${i === v ? "on" : ""}`} aria-pressed={i === v} disabled={x.need > fans} onClick={() => setV(i)}><span className="grow"><b>{x.name}</b><small>{x.need > fans ? `Opens at ${short(x.need)} fans.` : x.line}</small></span></button>)}</div>
      </Page>
    );
  }
  const love = out.loved.map(placeOf);
  const gained = out.gained.reduce((x, y) => x + y, 0);
  return (
    <Page title={out.place <= 40 ? `Number ${out.place} in the world!` : out.lost ? "People weren't sure about this one" : `${title} is out!`} stage={<Performance a={a} song={{ ...draft, ready: 1 }} where={VIDEOS[v]!.where} heat={0.9} />} foot={<Go onClick={() => go({ k: "tabs" })}>Great!</Go>}>
      <div className="facts">
        <div className="fact"><b>{short(out.plays)}</b><small>plays</small></div>
        <div className="fact"><b>{out.lost ? `-${short(out.lost)}` : `+${short(gained)}`}</b><small>fans</small></div>
        <div className="fact"><b>{out.place <= 100 ? out.place : "100+"}</b><small>world chart</small></div>
      </div>
      {love.length > 0 && !out.lost && <p>They love it most in {list(love)}.</p>}
      {danceFit(draft) > 1.1 && !out.lost && <p className="good">The dance suits the song.</p>}
      {out.lost > 0 && <p>It happens to everyone. More practice will make the next one better.</p>}
      <p className="soft">{a.name} now {alone(a) ? "has" : "have"} {short(fansOf(a))} fans. The video is on your wall.</p>
    </Page>
  );
}
export const list = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`);

/** Watch, hear what went wrong, and give a tip. Three times, once a week. */
export function Practice() {
  const { s, a, change, go } = useGame();
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [good, setGood] = useState(0);
  const set = useMemo(() => problems(a, s.week), [a.gid]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useRef<Player | undefined>(undefined);
  const id = a.songs[0]?.id ?? a.draft?.id ?? "skies";
  useEffect(() => { p.current = play(id, track(id).beats[0]!, [singer(talent(a.cast[0]!.id))], [], "full", { voiceless: true, dry: false }); return () => p.current?.stop(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!set.length) return null;
  const done = n >= set.length;
  const q = set[Math.min(n, set.length - 1)]!;
  const tips = q.tips.map((t, i) => ({ t, i })).sort((x, y) => ((x.i * 7 + n * 5 + a.cast[0]!.id) % 3) - ((y.i * 7 + n * 5 + a.cast[0]!.id) % 3));
  const right = picked === 0;
  const who = a.cast[q.who]!;
  const pal = PALS[a.pal]!;
  const playing = a.style === "band" || a.style === "piano" || a.style === "guitar";
  const next = () => {
    if (n + 1 >= set.length) change((x) => { const b = x.act; b.ready = Math.min(3, b.ready + (good >= 3 ? 2 : good ? 1 : 0)); b.drill = x.week; post(b, { k: "practice", s: "", r: 0, w: x.week }); });
    setN(n + 1); setPicked(-1);
  };
  return (
    <Page title={done ? "Good practice!" : `Tip ${n + 1} of ${set.length}`} back={() => go({ k: "tabs" })} stage={<>
      <Canvas live label={`${who.name} practising`} draw={(x, w, h, dpr, t) => {
        const b = Math.max(0, p.current?.beat() ?? t * 2);
        const steady = right || done;
        const head = !done && (picked < 0 || right) ? roomFor(h) : 0;
        if (playing) { const e = steady ? b : b - Math.max(0, Math.sin(b * 0.9)) * 1.6; perform(x, { cast: peopleOf(a), roles: a.roles, c1: pal.c1, c2: pal.c3, name: a.name, where: "hall", seed: 2, fans: 0, moves: [0], sings: [], heat: 0, head }, w, h, dpr, t, Math.max(0, e)); return; }
        if (done) { perform(x, { cast: peopleOf(a), roles: a.roles, c1: pal.c1, c2: pal.c3, name: a.name, where: "hall", seed: 2, fans: 0, moves: routine(a.cast[0]!.id), sings: [], heat: 0 }, w, h, dpr, t, b); return; }
        scene(x, "hall", w, h, pal.c1, pal.c3);
        x.save(); x.translate(0, h * head);
        solo(x, person(talent(who.id), a.fits[q.who]), w, h * (1 - head), dpr, t, picked >= 0 && !right ? idle(t, 2) : attempt(routine(who.id), b, steady ? 5 : 1, who.id, t).pose, steady ? "joy" : "calm");
        x.restore();
      }} />
      {!done && picked < 0 && <p className="bubble" role="status">{q.says}</p>}
      {!done && right && <p className="bubble" role="status">{q.thanks}</p>}
    </>} foot={done ? <Go onClick={() => go(a.draft && a.draft.q === undefined ? { k: needsMoves(a) && !a.draft.dance ? "moves" : "record" } : { k: "tabs" })}>{a.draft && a.draft.q === undefined ? "Go and record" : "Finish"}</Go> : picked >= 0 ? <Go onClick={next}>{n + 1 < set.length ? "Next" : "Finish practice"}</Go> : undefined}>
      {done ? <p>{good >= 3 ? "Every tip helped. The next recording will sound much better." : good ? "They got better. The next recording will sound better too." : "That was hard. Try other tips next week."}</p>
        : picked < 0 ? <><p>What do you say to {who.name}?</p>{tips.map(({ t, i }) => <button type="button" key={t} className="tile" onClick={() => { setPicked(i); if (i === 0) setGood(good + 1); blip(i === 0 ? "good" : "soft"); }}><b>{t}</b></button>)}</>
          : <><p className={right ? "good" : "warn"}>{right ? "That helped!" : "That didn't help."}</p><p>{right ? q.why : `A better tip: “${q.tips[0]}” ${q.why}`}</p></>}
    </Page>
  );
}
