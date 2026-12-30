import { useEffect, useMemo, useRef, useState } from "react";
import { attempt, idle, routine } from "../art/pose.ts";
import { scene } from "../art/scenes.ts";
import { perform, solo } from "../art/stage.ts";
import { type BeatId, BEATS } from "../audio/beats.ts";
import { blip, lengthOf, play, type Player, stop, track, type Track } from "../audio/music.ts";
import { MOOD, placeOf, REGIONS } from "../game/atlas.ts";
import { PALS } from "../game/clothes.ts";
import { person, singer, talent } from "../game/people.ts";
import { type Act, bestParts, canRelease, cash, demos, type Draft, fansOf, type Launch, partsOf, post, record, release, short, solo as alone, taste, titleOf, VIDEOS } from "../game/state.ts";
import { Btn, Face, Go, Icon, Page, peopleOf, Picture, roomFor } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useAct, useGame } from "./game.tsx";
import { Performance } from "./Performance.tsx";
import { problems } from "../game/drills.ts";

const pace = (t: Track) => (t.bpm >= 116 ? "Fast" : t.bpm >= 98 ? "Medium" : "Slow");
const find = (x: { acts: Act[] }, gid: string) => x.acts.find((q) => q.gid === gid)!;
/** Three songs come in. Pick one, then a producer's beat, then who sings what. */
export function PickSong({ gid }: { gid: string }) {
  const { s, change, go } = useGame();
  const a = useAct(gid);
  const [step, setStep] = useState(0);
  const list = useMemo(() => (a ? demos(s, a) : []), [gid]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pick, setPick] = useState(0);
  const [beat, setBeat] = useState<BeatId>(list[0]?.t.beats[0] ?? "dance");
  const [who, setWho] = useState<number[][]>(a ? bestParts(a) : [[0], [0], [0]]);
  const [on, setOn] = useState("");
  const p = useRef<Player | undefined>(undefined);
  const timer = useRef(0);
  const quiet = () => { window.clearInterval(timer.current); p.current?.stop(); setOn(""); };
  useEffect(() => () => { window.clearInterval(timer.current); p.current?.stop(); }, []);
  if (!a || !list.length) return null;
  const { t, mix } = list[pick]!;
  const listen = (tr: Track, b: BeatId) => {
    const key = `${tr.id}:${b}`;
    if (on === key) { quiet(); return; }
    quiet();
    p.current = play(tr.id, b, a.cast.map((m) => singer(talent(m.id), 1)), partsOf(who), "hook");
    setOn(key);
    timer.current = window.setInterval(() => { if ((p.current?.beat() ?? 99) >= lengthOf("hook")) quiet(); }, 300);
  };
  const save = (d: Draft) => { quiet(); change((x) => { find(x, gid).draft = d; }); go({ k: "record", gid }); };
  const best = () => {
    // The song the most regions want this week, with the beat it was written for
    const k = list.map(({ t: q, mix: m }) => REGIONS.filter((_, r) => taste(s.week, r) === q.mood).length - (m ? 2 : 0));
    const i = k.indexOf(Math.max(...k));
    save({ id: list[i]!.t.id, beat: list[i]!.t.beats[0]!, who: bestParts(a), mix: list[i]!.mix });
  };
  const one = a.cast.length === 1;
  const love = (q: Track) => REGIONS.flatMap((_, r) => (taste(s.week, r) === q.mood ? [placeOf(r)] : []));
  const next = () => { if (step === 0) { setBeat(t.beats[0]!); setStep(1); } else if (step === 1 && !one) setStep(2); else save({ id: t.id, beat, who, mix }); };
  const back = () => { quiet(); if (step) setStep(step - 1); else go({ k: "tabs" }); };
  const flip = (part: number, i: number) => setWho(who.map((w, k) => (k !== part ? w : part < 2 ? [i] : w.includes(i) ? (w.length > 1 ? w.filter((q) => q !== i) : w) : [...w, i].slice(-4))));
  return (
    <Page title={["Pick a song", "Pick a beat", "Who sings what?"][step]!} back={back} stage={<Picture a={a} where="booth" live label={a.name} />} foot={<><Go onClick={next}>{step === 0 ? `Choose ${t.title}` : step === 1 && !one ? `Use ${BEATS[beat].name}` : "Go to the studio"}</Go>{step === 0 && <Btn kind="small" onClick={best}>Pick the best for me</Btn>}</>}>
      {step === 0 && list.map(({ t: q, mix: m }, i) => (
        <div key={q.id} className="row">
          <button type="button" className={`tile grow ${i === pick ? "on" : ""}`} aria-pressed={i === pick} onClick={() => setPick(i)}>
            <span className="grow"><b>{q.title}{m ? " (New Mix)" : ""}</b><small>{pace(q)}. {love(q).length ? `Loved now in ${love(q).slice(0, 2).join(" and ")}${love(q).length > 2 ? " and more" : ""}.` : `For people who like ${MOOD[q.mood]}.`}</small></span>
          </button>
          <Listen on={on === `${q.id}:${q.beats[0]}`} label={`Listen to ${q.title}`} onClick={() => { setPick(i); listen(q, q.beats[0]!); }} />
        </div>
      ))}
      {step === 1 && [...t.beats, ...(Object.keys(BEATS) as BeatId[]).filter((b) => !t.beats.includes(b))].map((b, i) => (
        <div key={b} className="row">
          <button type="button" className={`tile grow ${b === beat ? "on" : ""}`} aria-pressed={b === beat} onClick={() => setBeat(b)}>
            <span className="grow"><b>{BEATS[b].name}</b><small>By {BEATS[b].by}. {BEATS[b].line}.{i < t.beats.length ? " Suits this song." : ""}</small></span>
          </button>
          <Listen on={on === `${t.id}:${b}`} label={`Listen to ${BEATS[b].name}`} onClick={() => { setBeat(b); listen(t, b); }} />
        </div>
      ))}
      {step === 2 && ["First verse", "Second verse", "Chorus"].map((n, part) => (
        <div key={n}><h3>{n}</h3><div className="chips">{a.cast.map((m, i) => <button type="button" key={m.id} className={`chip ${who[part]!.includes(i) ? "on" : ""}`} aria-pressed={who[part]!.includes(i)} onClick={() => flip(part, i)}><Face id={m.id} fit={a.fits[i]} size={34} />{m.name}</button>)}</div></div>
      ))}
      {step === 2 && <p className="soft">The best voices are already picked.</p>}
    </Page>
  );
}
const Listen = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => <button type="button" className={`round ${on ? "on" : ""}`} aria-label={on ? "Stop" : label} onClick={onClick}><Icon n={on ? "stop" : "play"} /></button>;

/** One recording. It goes straight on to the release. */
export function Studio({ gid }: { gid: string }) {
  const { s, change, go } = useGame();
  const a = useAct(gid);
  const [state, setState] = useState<"ready" | "on" | "done">("ready");
  const [got, setGot] = useState<ReturnType<typeof record> | undefined>();
  const [draft] = useState(a?.draft);
  if (!a || !draft) return null;
  const finish = () => {
    if (got) return;
    const r = record(s, a, draft);
    setGot(r);
    setState("done");
    stop();
    blip(r.q >= 60 ? "big" : "good");
    change((x) => { const b = find(x, gid); if (b.draft) b.draft.q = r.q; post(b, "studio", draft.id, 0, x.week); });
  };
  const t = track(draft.id);
  return (
    <Page title={state === "done" ? grade(got!.q) : t.title} back={state === "on" ? undefined : () => go({ k: "tabs" })} stage={state === "on" ? <Performance a={a} song={{ ...draft, ready: a.ready / 3 }} where="booth" onEnd={finish} /> : <Picture a={a} where="booth" live label={a.name} />}
      foot={state === "ready" ? <><Go onClick={() => setState("on")}>Record it</Go>{a.drill < s.week && <Btn kind="small" onClick={() => go({ k: "practice", gid })}>Practise first</Btn>}</> : state === "on" ? <Btn onClick={finish}>Skip to the end</Btn> : <Go onClick={() => go({ k: "release", gid })}>Release {t.title}</Go>}>
      {state === "done" && got ? <><p className="row"><span className="big">{got.q}</span><span className="soft">out of 100</span></p>{got.notes.map((n) => <p key={n.text} className={n.good ? "good" : "soft"}>{n.text}.</p>)}</>
        : <p>{BEATS[draft.beat].name}, a beat by {BEATS[draft.beat].by}. {state === "on" ? "Quiet, please. We're recording." : a.ready ? "Practice has made them ready." : "One take, and the song is ready to release."}</p>}
    </Page>
  );
}
const grade = (q: number) => (q >= 85 ? "That's a hit!" : q >= 70 ? "What a song!" : q >= 55 ? "A good, happy song" : q >= 45 ? "Not bad at all" : "A bit wobbly");

/** Where to film, one big button, and then the news. */
export function ReleasePage({ gid }: { gid: string }) {
  const { s, change, go } = useGame();
  const a = useAct(gid);
  const [v, setV] = useState(() => { const can = VIDEOS.map((x, i) => (x.cost * 2.5 <= s.money ? i : 0)); return Math.max(...can); });
  const [out, setOut] = useState<Launch | undefined>();
  const [draft] = useState(a?.draft);
  if (!a || !draft) return null;
  const wait = out ? "" : canRelease(s, a);
  const title = titleOf(draft);
  if (!out) {
    return (
      <Page title="Film the video" back={() => go({ k: "tabs" })} stage={<Picture a={a} where={VIDEOS[v]!.where} live label={`${a.name} at the ${VIDEOS[v]!.name}`} />} foot={<><Go disabled={!!wait} onClick={() => { const r = change((x) => release(x, find(x, gid), v)); setOut(r); blip("big"); }}>Release it!</Go>{wait && <p className="soft">{wait}.</p>}</>}>
        <p>{title} comes out as soon as you press the button.</p>
        <div className="tiles">{VIDEOS.map((x, i) => <button type="button" key={x.name} className={`tile ${i === v ? "on" : ""}`} aria-pressed={i === v} disabled={x.cost > s.money} onClick={() => setV(i)}><span className="grow"><b>{x.name}</b><small>{x.line}</small></span><span className="end">{x.cost ? cash(x.cost) : "Free"}</span></button>)}</div>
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
        <div className="fact"><b>{cash(out.money)}</b><small>earned</small></div>
      </div>
      {love.length > 0 && !out.lost && <p>They love it most in {list(love)}.</p>}
      {out.lost > 0 && <p>It happens to everyone. More practice will make the next one better.</p>}
      <p className="soft">{a.name} now {alone(a) ? "has" : "have"} {short(fansOf(a))} fans.</p>
    </Page>
  );
}
export const list = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`);

/** Watch, hear what went wrong, and give a tip. Three times, once a week. */
export function Practice({ gid }: { gid: string }) {
  const { s, change, go } = useGame();
  const a = useAct(gid);
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [good, setGood] = useState(0);
  const set = useMemo(() => (a ? problems(a, s.week) : []), [gid]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useRef<Player | undefined>(undefined);
  const id = a?.songs[0]?.id ?? a?.draft?.id ?? "skies";
  useEffect(() => { if (!a) return; p.current = play(id, track(id).beats[0]!, [singer(talent(a.cast[0]!.id))], [], "full", { voiceless: true, dry: false }); return () => p.current?.stop(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a || !set.length) return null;
  const done = n >= set.length;
  const q = set[Math.min(n, set.length - 1)]!;
  const tips = q.tips.map((t, i) => ({ t, i })).sort((x, y) => ((x.i * 7 + n * 5 + a.cast[0]!.id) % 3) - ((y.i * 7 + n * 5 + a.cast[0]!.id) % 3));
  const right = picked === 0;
  const who = a.cast[q.who]!;
  const pal = PALS[a.pal]!;
  const playing = a.style === "band" || a.style === "piano" || a.style === "guitar";
  const next = () => {
    if (n + 1 >= set.length) change((x) => { const b = find(x, gid); b.ready = Math.min(3, b.ready + (good >= 3 ? 2 : good ? 1 : 0)); b.drill = x.week; post(b, "practice", "", 0, x.week); });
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
    </>} foot={done ? <Go onClick={() => go(a.draft && a.draft.q === undefined ? { k: "record", gid } : { k: "tabs" })}>{a.draft && a.draft.q === undefined ? "Go and record" : "Finish"}</Go> : picked >= 0 ? <Go onClick={next}>{n + 1 < set.length ? "Next" : "Finish practice"}</Go> : undefined}>
      {done ? <p>{good >= 3 ? "Every tip helped. The next recording will sound much better." : good ? "They got better. The next recording will sound better too." : "That was hard. Try other tips next week."}</p>
        : picked < 0 ? <><p>What do you say to {who.name}?</p>{tips.map(({ t, i }) => <button type="button" key={t} className="tile" onClick={() => { setPicked(i); if (i === 0) setGood(good + 1); blip(i === 0 ? "good" : "soft"); }}><b>{t}</b></button>)}</>
          : <><p className={right ? "good" : "warn"}>{right ? "That helped!" : "That didn't help."}</p><p>{right ? q.why : `A better tip: “${q.tips[0]}” ${q.why}`}</p></>}
    </Page>
  );
}
