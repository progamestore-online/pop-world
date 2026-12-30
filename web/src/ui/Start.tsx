import { useEffect, useMemo, useRef, useState } from "react";
import { hello, idle, routine } from "../art/pose.ts";
import { scene } from "../art/scenes.ts";
import { perform, solo } from "../art/stage.ts";
import { hush, lineAt, play, type Player, say, stop, track } from "../audio/music.ts";
import { COUNTRIES } from "../game/atlas.ts";
import { outfit, PALS, SETS } from "../game/clothes.ts";
import { LINES, person, singer, type Talent, talent } from "../game/people.ts";
import { actName, BAND_IDEAS, COMPANY_IDEAS, companyWord, ENDING, SOLO_IDEAS } from "../game/safe.ts";
import { candidate, cash, COST_ACT, homeOf, post, sign, solo as alone, type Style, STYLES } from "../game/state.ts";
import type { Role } from "../art/stage.ts";
import { Btn, Face, Go, Page, Picture, roomFor } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useAct, useGame } from "./game.tsx";

/** The company's name is one ordinary word, never a person's. */
export function Company({ done }: { done: () => void }) {
  const { s, change } = useGame();
  const [w, setW] = useState("");
  const [why, setWhy] = useState("");
  const save = () => { const n = companyWord(w); if (!n.ok) { setWhy(n.why); return; } change((x) => { x.company = n.name; }); done(); };
  return (
    <Page title="Name your company" foot={<Go onClick={save} disabled={!w.trim()}>Open {w.trim() ? `${w.trim().slice(0, 14)} ${ENDING}` : "the company"}</Go>}>
      <p>Pick one ordinary word. It will hang above the door and show in the charts.</p>
      <input className={`field ${why ? "bad" : ""}`} aria-label="One word for your company" placeholder="One word" value={w} maxLength={14} autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => { setW(e.target.value.replace(/\s/g, "")); setWhy(""); }} onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
      {why && <p className="warn" role="alert">{why}</p>}
      <div className="chips">{COMPANY_IDEAS.map((x) => <button type="button" key={x} className={`chip ${x === w ? "on" : ""}`} onClick={() => { setW(x); setWhy(""); }}>{x}</button>)}</div>
      <p className="soft">People's names can't be used here.{s.company ? "" : " The game adds “Records” by itself."}</p>
    </Page>
  );
}

const ORDER: Style[] = ["star", "guitar", "piano", "group", "band"];
const SHOWN: Record<Style, number[]> = { star: [71], guitar: [131], piano: [214], group: [305, 318, 344], band: [402, 415, 437] };
const PARTS: Record<Style, Role[]> = { star: ["dance"], guitar: ["guitar"], piano: ["keys"], group: ["dance", "dance", "dance"], band: ["guitar", "bass", "drums"] };
/** Choose a kind of act, then meet people one at a time. */
export function NewAct() {
  const { s, change, go, setAct, tell } = useGame();
  const [style, setStyle] = useState<Style | undefined>();
  const [taken, setTaken] = useState<number[]>([]);
  const [n, setN] = useState(0);
  const cost = s.acts.length ? COST_ACT : 0;
  const poor = s.money < cost;
  const who = useMemo(() => (style ? candidate(s, style, taken, n) : undefined), [style, n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s.company) return <Company done={() => undefined} />;
  const back = () => { hush(); stop(); if (style) { setStyle(undefined); setTaken([]); } else go({ k: "tabs" }); };
  if (!style || !who) {
    return (
      <Page title="Who are you looking for?" back={back}>
        <p>{cost ? `Auditions cost ${cash(cost)}. ` : ""}{poor ? "Play a show first to earn it." : "People are coming from all over the world."}</p>
        <div className="tiles">
          {ORDER.map((k) => (
            <button type="button" key={k} className="tile" disabled={poor} onClick={() => setStyle(k)}>
              <StylePic k={k} />
              <span className="grow"><b>{STYLES[k].name}</b><small>{STYLES[k].line}</small></span>
            </button>
          ))}
        </div>
      </Page>
    );
  }
  const finish = (ids: number[]) => {
    hush(); stop();
    const gid = change((x) => { x.money -= cost; const a = sign(x, style, ids); return a.gid; });
    setAct(gid);
    go({ k: "name", gid });
  };
  const yes = () => {
    const ids = [...taken, who.id];
    if (STYLES[style].solo || ids.length === 5) return finish(ids);
    void say(`yes-${who.voice}`);
    setTaken(ids);
    tell(`${who.name} is in!`);
    setN(n + 1);
  };
  return <Audition key={who.id} who={who} style={style} taken={taken} back={back} yes={yes} no={() => setN(n + 1)} done={() => finish(taken)} />;
}
function StylePic({ k }: { k: Style }) {
  const p = PALS[ORDER.indexOf(k)]!;
  return <span className="pic stylepic"><Canvas label="" mark={k} draw={(x, w, h, dpr) => { scene(x, "plain", w, h, p.c3, p.c1); const z = STYLES[k].solo ? 1.75 : 1.3; x.translate(-w * (z - 1) / 2, -h * (z - 1) * 0.22); perform(x, { cast: SHOWN[k].map((i) => person(talent(i))), roles: PARTS[k], c1: p.c1, c2: p.c2, name: "Pop", where: "plain", seed: 1, fans: 0, moves: [3, 5], sings: [0], heat: 0 }, w * z, h * z, dpr, 1, 2.5); }} /></span>;
}
const PLAYS: Record<Role, string> = { dance: "Dancing", mic: "Singing", guitar: "Guitar", bass: "Bass", keys: "Keys", drums: "Drums" };
/** Someone walks in, says hello, and then sings and dances or plays straight away. */
function Audition({ who, style, taken, back, yes, no, done }: { who: Talent; style: Style; taken: number[]; back: () => void; yes: () => void; no: () => void; done: () => void }) {
  const [singing, setSinging] = useState(false);
  const p = useRef<Player | undefined>(undefined);
  const role: Role = style === "guitar" ? "guitar" : style === "piano" ? "keys" : style === "band" ? who.plays[0]! : "dance";
  const at = COUNTRIES[who.country]!;
  useEffect(() => {
    let timer = 0;
    let gone = false;
    const begin = () => {
      if (gone) return;
      setSinging(true);
      const t = track(who.hook);
      p.current = play(who.hook, t.beats[0]!, [singer(who)], Array.from({ length: 12 }, () => [0]), "hook", { dry: true });
    };
    void say(`hi${who.line}-${who.voice}`).then((s) => { if (!gone) timer = window.setTimeout(begin, Math.max(2.6, s + 0.3) * 1000); });
    return () => { gone = true; window.clearTimeout(timer); hush(); p.current?.stop(); };
  }, [who]);
  const d = useMemo(() => person(who), [who]);
  const pal = PALS[who.id % 7]!;
  const moves = routine(who.id);
  const last = role === "dance" ? "dance" : "play";
  return (
    <Page title={`${who.name}, ${who.age}`} back={back} tall stage={
      <>
        <Canvas live label={`${who.name} auditioning`} draw={(x, w, h, dpr, t) => {
          const b = p.current?.beat() ?? 0;
          if (!singing && role !== "keys" && role !== "drums") { scene(x, "hall", w, h, pal.c1, pal.c3); const head = roomFor(h); x.save(); x.translate(0, h * head); solo(x, d, w, h * (1 - head), dpr, t, t % 9 < 2.4 ? hello(t) : idle(t, who.id % 4), Math.sin(t * 13) > 0.1 ? "talk" : "smile", 0.93, role === "guitar" || role === "bass" ? role : undefined); x.restore(); return; }
          perform(x, { cast: [d], roles: [role], c1: pal.c1, c2: pal.c3, name: who.name, where: "hall", seed: 3, fans: 0, moves, sings: singing && lineAt("hook", b) ? [0] : [], heat: 0, head: singing ? 0 : roomFor(h) }, w, h, dpr, t, singing ? b : 0);
        }} />
        {!singing && <p className="bubble" role="status">{LINES[who.line]}</p>}
      </>
    } foot={<>
      <div className="row"><Btn onClick={no}>Next person</Btn><Btn kind="go" onClick={yes}>Sign {who.name}</Btn></div>
      {taken.length > 1 && <Btn onClick={done}>That's everyone</Btn>}
    </>}>
      <p className="soft">From {at.name}. {role === "dance" ? "Sings and dances." : `Sings and plays ${PLAYS[role].toLowerCase()}.`}</p>
      <div className="meters">
        <Meter name="Singing" n={singing ? who.sing : 0} />
        <Meter name={last === "dance" ? "Dancing" : PLAYS[role]} n={singing ? (last === "dance" ? who.dance : who.play) : 0} />
        <Meter name="Star power" n={singing ? who.star : 0} />
      </div>
      {!STYLES[style].solo && <div className="row" aria-label="Signed so far">{taken.map((id) => <Face key={id} id={id} size={46} />)}<span className="soft">{taken.length ? `${taken.length} of up to 5 signed` : "Sign 2 to 5 people"}</span></div>}
    </Page>
  );
}
export const Meter = ({ name, n }: { name: string; n: number }) => <div className="meter"><span>{name}</span><span className="bar" role="img" aria-label={`${name} ${n} of 5`}><i className={`w${n}`} /></span></div>;

/** Names are typed by the player and checked before anyone else can see them. */
export function NamePage({ gid }: { gid: string }) {
  const { change, go } = useGame();
  const a = useAct(gid);
  const [name, setName] = useState(a?.name ?? "");
  const [cast, setCast] = useState(a?.cast.map((m) => m.name) ?? []);
  const [why, setWhy] = useState<Record<string, string>>({});
  if (!a) return null;
  const one = alone(a);
  const first = !a.named;
  const save = () => {
    const bad: Record<string, string> = {};
    const n = actName(name);
    if (!n.ok) bad.act = n.why;
    const people = cast.map((c, i) => { const m = actName(c, 16); if (!m.ok) bad[i] = m.why; return m.ok ? m.name : ""; });
    setWhy(bad);
    if (!n.ok || Object.keys(bad).length) return;
    change((x) => { const b = x.acts.find((q) => q.gid === gid)!; b.name = n.name; b.cast.forEach((m, i) => { m.name = people[i]!; }); if (!b.named) post(b, "hello", "", homeOf(b), x.week); b.named = true; });
    go(first ? { k: "dress", gid } : { k: "tabs" });
  };
  const ideas = one ? [a.cast[0]!.name, ...SOLO_IDEAS] : BAND_IDEAS;
  return (
    <Page title={one ? "What is their stage name?" : a.style === "band" ? "What is the band called?" : "What is the group called?"} back={() => go({ k: "tabs" })} stage={<Picture a={a} where="room" live label="The new act" />} foot={<Go onClick={save} disabled={!name.trim()}>That's the name</Go>}>
      <input className={`field ${why.act ? "bad" : ""}`} aria-label={one ? "Stage name" : "Their name"} placeholder="Type a name" value={name} maxLength={20} autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => { setName(e.target.value); setWhy({}); }} onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
      {why.act && <p className="warn" role="alert">{why.act}</p>}
      <p className="soft">Make one up. Please don't use your own real name.</p>
      <div className="chips">{ideas.map((x) => <button type="button" key={x} className={`chip ${x === name ? "on" : ""}`} onClick={() => { setName(x); setWhy({}); }}>{x}</button>)}</div>
      {!one && <><h3>Who's who</h3>{a.cast.map((m, i) => <div key={m.id} className="row"><Face id={m.id} fit={a.fits[i]} size={50} /><span className="grow"><input className={`field ${why[i] ? "bad" : ""}`} aria-label={`Name of member ${i + 1}`} value={cast[i]} maxLength={16} autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => setCast(cast.map((c, k) => (k === i ? e.target.value : c)))} />{why[i] && <small className="warn" role="alert">{why[i]}</small>}</span></div>)}</>}
    </Page>
  );
}

/** The stylist brings three finished looks. A few small things can still be changed. */
export function Dress({ gid }: { gid: string }) {
  const { change, go } = useGame();
  const a = useAct(gid);
  const [set, setSet] = useState(1);
  const [pal, setPal] = useState(a?.dressed ? a.pal : (a?.cast[0]!.id ?? 0) % 7);
  const [roll, setRoll] = useState(1);
  const [hats, setHats] = useState(false);
  if (!a) return null;
  const looks = SETS.map((_, k) => a.cast.map((m, i) => outfit(talent(m.id), i, k, pal, roll, hats)));
  const save = () => { change((x) => { const b = x.acts.find((q) => q.gid === gid)!; b.fits = looks[set]!; b.pal = pal; b.dressed = true; }); go({ k: "tabs" }); };
  return (
    <Page title="The stylist's ideas" back={() => go({ k: "tabs" })} stage={<Picture a={{ ...a, fits: looks[set]!, pal }} where="wardrobe" live label={`${SETS[set]!.name} outfits`} />} foot={<Go onClick={save}>Wear this</Go>}>
      <div className="chips">{SETS.map((k, i) => <button type="button" key={k.name} className={`chip ${i === set ? "on" : ""}`} aria-pressed={i === set} onClick={() => setSet(i)}>{k.name}</button>)}</div>
      <p className="soft">{SETS[set]!.line}</p>
      <h3>Colours</h3>
      <div className="swatches">{PALS.map((p, i) => <button type="button" key={p.name} className={`swatch s${i} ${i === pal ? "on" : ""}`} aria-label={p.name} aria-pressed={i === pal} onClick={() => setPal(i)} />)}</div>
      <div className="row"><Btn kind="small" onClick={() => setRoll(roll + 1)}>Try other clothes</Btn><Btn kind="small" onClick={() => setHats(!hats)}>{hats ? "No hats" : "Add hats"}</Btn></div>
    </Page>
  );
}
