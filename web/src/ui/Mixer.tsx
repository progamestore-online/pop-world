import { useEffect, useMemo, useRef, useState } from "react";
import { perform } from "../art/stage.ts";
import { type BeatId, BEATS } from "../audio/beats.ts";
import { FAMILIES, familyOf, KEYS, luckyMusic, luckyWords, type Mix, mixId, mixOf, type Part, partOf, partsIn, type Say, SAY_NAME, SAYS, SPEEDS, type Way, WAY_NAME, WAYS } from "../audio/mix.ts";
import { lengthOf, lineAt, play, type Player, sections, track, warm, wordAt } from "../audio/music.ts";
import { PALS } from "../game/clothes.ts";
import { singer, talent } from "../game/people.ts";
import { type Act, bestParts, partsOf } from "../game/state.ts";
import { Btn, Go, Icon, Page, peopleOf, Round } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";

const KEY_NAME = ["Lowest", "Lower", "A little lower", "As written", "A little higher", "Higher", "Highest"];
const SPEED_NAME = ["Slow", "A little slower", "As written", "A little faster", "Fast"];
const KINDS: { k: Part["k"]; name: string; say: Say[] }[] = [{ k: "v", name: "Verse", say: ["1", "2"] }, { k: "c", name: "Chorus", say: ["c"] }, { k: "b", name: "Bridge", say: ["b"] }];
const nameOf = (p: Part) => p.t ?? p.lines[0]![0];
/** One thing to choose, with an arrow on each side. */
function Turn({ name, value, sub, go }: { name: string; value: string; sub?: string; go: (by: 1 | -1) => void }) {
  return <div className="turn"><Round n="back" label={`${name} before`} onClick={() => go(-1)} /><span className="grow"><small>{name}</small><b>{value}</b>{sub && <small>{sub}</small>}</span><Round n="back" className="flip" label={`Next ${name.toLowerCase()}`} onClick={() => go(1)} /></div>;
}
/** The player is the producer: words and music are laid out apart, and every change is heard at once. */
export function Mixer({ a, first, back, use }: { a: Act; first: { mix: Mix; beat: BeatId }; back: () => void; use: (id: string, beat: BeatId) => void }) {
  const [it, setIt] = useState(first);
  const [side, setSide] = useState<"words" | "music">("words");
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const [now, setNow] = useState({ block: -1, line: -1, word: -1, wait: false });
  const p = useRef<Player | undefined>(undefined);
  const cur = useRef(first);
  const turn = useRef(0);
  const cast = useMemo(() => a.cast.map((m) => singer(talent(m.id), 1)), [a.cast]);
  const parts = useMemo(() => partsOf(bestParts(a)), [a.cast]); // eslint-disable-line react-hooks/exhaustive-deps
  const { mix: m, beat } = it;
  const id = mixId(m);
  const family = FAMILIES[familyOf(m)];
  const start = (x: { mix: Mix; beat: BeatId }, block: number) => {
    p.current?.stop();
    cur.current = x;
    const song = mixId(x.mix);
    p.current = play(song, x.beat, cast, parts, "full", { from: block < 0 ? 0 : sections("full", song)[block + 1]!.from });
    setOn(true);
  };
  /** Change the song. While it plays, the next piece is fetched first, so the music goes on until it is there. */
  const change = (x: { mix: Mix; beat: BeatId }, block?: number) => {
    setIt(x);
    const mine = ++turn.current;
    const to = block ?? (now.block >= 0 ? now.block : 0);
    if (!on) { start(x, to); return; }
    const late = new Promise((r) => window.setTimeout(r, 2500));
    void Promise.race([warm(mixId(x.mix), x.beat, cast, parts, "hook"), late]).then(() => { if (turn.current === mine) start(x, to); });
  };
  const quiet = () => { turn.current++; p.current?.stop(); p.current = undefined; setOn(false); setNow({ block: -1, line: -1, word: -1, wait: false }); };
  useEffect(() => {
    const timer = window.setInterval(() => {
      const me = p.current;
      if (!me) return;
      const song = mixId(cur.current.mix);
      const b = me.beat();
      if (b >= lengthOf("full", song)) { quiet(); return; }
      const l = lineAt("full", b, song);
      const s = sections("full", song).findIndex((x) => b >= x.from && b < x.from + x.bars * 4);
      const next = { block: s >= 1 && s <= 5 ? s - 1 : -1, line: l?.line ?? -1, word: l ? wordAt(track(song), l.line, l.at) : -1, wait: !me.ready() };
      setNow((o) => (o.block === next.block && o.line === next.line && o.word === next.word && o.wait === next.wait ? o : next));
    }, 80);
    return () => { window.clearInterval(timer); turn.current++; p.current?.stop(); };
  }, []);
  const next = <T,>(list: readonly T[], v: T, by: number) => list[(list.indexOf(v) + by + list.length) % list.length]!;
  const step = <T,>(list: readonly T[], v: T, by: number) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(v) + by))]!;
  const swap = (k: Part["k"], by: number, says: Say[]) => {
    const mix = { ...m, [k]: next(partsIn(familyOf(m), k).map((q) => q.id), m[k], by) };
    const where = m.say.findIndex((s) => says.includes(s));
    // Words that are not in the song yet would never be heard, so they take the chosen place
    if (where < 0) { const say = m.say.map((s, i) => (i === at ? says[0]! : s)); change(say.includes("c") ? { mix: { ...mix, say }, beat } : { mix, beat }, at); } else change({ mix, beat }, where);
  };
  const put = (s: Say) => { const say = m.say.map((o, i) => (i === at ? s : o)); if (say.includes("c")) change({ mix: { ...m, say }, beat }, at); };
  const lay = (w: Way) => change({ mix: { ...m, way: m.way.map((o, i) => (i === at ? w : o)) }, beat }, at);
  const text = now.line >= 0 ? track(mixId(cur.current.mix)).lines[now.line]?.[0].split(" ") ?? [] : [];
  const pal = PALS[a.pal]!;
  const last = m.say.filter((s) => s === "c").length === 1 && m.say[at] === "c";
  return (
    <Page title={track(id).title} back={() => { quiet(); back(); }} stage={<>
      <Canvas live label={`${a.name} trying the song`} draw={(x, w, h, dpr, t) => {
        const b = p.current?.beat() ?? -1;
        const l = b >= 0 ? lineAt("full", b, mixId(cur.current.mix)) : undefined;
        perform(x, { cast: peopleOf(a), roles: a.roles, c1: pal.c1, c2: pal.c3, name: a.name, where: "booth", seed: 2, fans: 0, moves: [0], sings: l ? parts[l.line] ?? [0] : [], heat: 0 }, w, h, dpr, t, b >= 0 ? b : 0);
      }} />
      {text.length > 0 && <div className="words" aria-hidden="true"><p>{text.map((w, i) => <i key={i} className={i <= now.word ? "on" : ""}>{w} </i>)}</p></div>}
    </>} foot={<div className="row"><Round n={on ? "stop" : "play"} on={on} className="large" label={on ? "Stop" : "Play the song"} onClick={() => (on ? quiet() : start(it, -1))} /><Go onClick={() => { quiet(); use(id, beat); }}>Use this song</Go></div>}>
      <div className="desk">
        {(["words", "music"] as const).map((k) => (
          <div key={k} className={`lane lane-${k} ${side === k ? "open" : ""}`} role="group" aria-label={k === "words" ? "The words" : "The music"}>
            <button type="button" className="lane0" aria-pressed={side === k} onClick={() => setSide(k)}><Icon n={k === "words" ? "mic" : "note"} />{k === "words" ? "Words" : "Music"}</button>
            {m.say.map((s, i) => <button type="button" key={i} aria-label={`Part ${i + 1}: ${k === "words" ? SAY_NAME[s] : WAY_NAME[m.way[i]!]}`} aria-pressed={side === k && at === i} className={`${side === k && at === i ? "on" : ""} ${now.block === i ? "now" : ""} ${k === "words" ? `say${s}` : `way${m.way[i]}`}`} onClick={() => { setSide(k); setAt(i); if (on) change(it, i); }}>{k === "words" ? SAY_NAME[s] : WAY_NAME[m.way[i]!]}</button>)}
          </div>
        ))}
      </div>
      {now.wait && on && <p className="soft" role="status">Getting the recordings ready…</p>}
      {side === "words" ? <>
        <div className="chips" role="group" aria-label={`Words for part ${at + 1}`}>{SAYS.map((s) => <button type="button" key={s} className={`chip ${m.say[at] === s ? "on" : ""}`} aria-pressed={m.say[at] === s} disabled={last && s !== "c"} onClick={() => put(s)}>{SAY_NAME[s]}</button>)}</div>
        {last && <p className="soft">Every song needs a chorus, so this one stays.</p>}
        {KINDS.map((q) => <Turn key={q.k} name={q.name} value={nameOf(partOf(m[q.k]))} go={(by) => swap(q.k, by, q.say)} />)}
        <Btn onClick={() => change({ mix: luckyWords(m, Math.random), beat })}>Surprise me with other words</Btn>
      </> : <>
        <div className="chips" role="group" aria-label={`Music for part ${at + 1}`}>{WAYS.map((w) => <button type="button" key={w} className={`chip ${m.way[at] === w ? "on" : ""}`} aria-pressed={m.way[at] === w} onClick={() => lay(w)}>{WAY_NAME[w]}</button>)}</div>
        <Turn name="Beat" value={BEATS[beat].name} sub={`By ${BEATS[beat].by}`} go={(by) => change({ mix: m, beat: next(family.beats, beat, by) })} />
        <Turn name="Speed" value={SPEED_NAME[SPEEDS.indexOf(m.speed)]!} go={(by) => change({ mix: { ...m, speed: step(SPEEDS, m.speed, by) }, beat })} />
        <Turn name="Key" value={KEY_NAME[KEYS.indexOf(m.key)]!} go={(by) => change({ mix: { ...m, key: step(KEYS, m.key, by) }, beat })} />
        <Btn onClick={() => change(luckyMusic(m, beat, Math.random))}>Surprise me with other music</Btn>
      </>}
    </Page>
  );
}
export const isMix = (id: string) => !!mixOf(id);
