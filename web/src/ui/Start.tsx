import { useEffect, useMemo, useRef, useState } from "react";
import { routine } from "../art/pose.ts";
import { scene } from "../art/scenes.ts";
import { perform } from "../art/stage.ts";
import { lengthOf, lineAt, play, type Player, track } from "../audio/music.ts";
import { COUNTRIES } from "../game/atlas.ts";
import { outfit, PALS, SETS } from "../game/clothes.ts";
import { person, singer, talent } from "../game/people.ts";
import { nameIdeas } from "../game/safe.ts";
import { candidate, fansOf, homeOf, MOST_ARTISTS, post, rolesFor, short, sign, solo as alone, type Style, STYLES } from "../game/state.ts";
import type { Role } from "../art/stage.ts";
import { Btn, Face, Go, Page, Picture } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useGame } from "./game.tsx";

/** Who is on stage today. One profile is one artist, and a new artist is a new profile. */
export function Who({ make }: { make: () => void }) {
  const { shelf, enter } = useGame();
  const list = shelf.list;
  return (
    <Page title="Who are you today?" foot={list.length < MOST_ARTISTS ? <Btn onClick={make}>New artist</Btn> : <p className="soft">That's all {MOST_ARTISTS} profiles. Delete one to start another.</p>}>
      <p>You play one artist at a time.</p>
      <div className="tiles">
        {list.map(({ act: a, week }) => (
          <button type="button" key={a.gid} className="tile" onClick={() => enter(a.gid)}>
            <Face id={a.cast[0]!.id} fit={a.fits[0]} pal={a.pal} size={64} />
            <span className="grow"><b>{a.name || "No name yet"}</b><small>{STYLES[a.style].name}. Week {week}. {short(fansOf(a))} fans.</small></span>
          </button>
        ))}
      </div>
    </Page>
  );
}

const ORDER: Style[] = ["star", "guitar", "piano", "group", "band"];
const SHOWN: Record<Style, number[]> = { star: [71], guitar: [131], piano: [214], group: [305, 318, 344], band: [402, 415, 437] };
const PARTS: Record<Style, Role[]> = { star: ["dance"], guitar: ["guitar"], piano: ["keys"], group: ["dance", "dance", "dance"], band: ["guitar", "bass", "drums"] };
/** Choose what kind of artist to be, then who that is. */
export function NewAct({ back: leave }: { back?: () => void }) {
  const { create } = useGame();
  const [style, setStyle] = useState<Style | undefined>();
  if (style) return <Choose key={style} style={style} back={() => setStyle(undefined)} done={(ids) => create(sign(style, ids))} />;
  return (
    <Page title="What kind of artist are you?" back={leave}>
      <p>This profile is one artist. You can make another one later.</p>
      <div className="tiles starts">
        {ORDER.map((k) => (
          <button type="button" key={k} className="tile" onClick={() => setStyle(k)}>
            <StylePic k={k} />
            <span className="grow"><b>{STYLES[k].name}</b><small>{STYLES[k].line}</small></span>
          </button>
        ))}
      </div>
    </Page>
  );
}
const SOLO = 6;
/** A singer is one of six faces. A band or group stands there from the start, and anyone in it can be swapped. */
function Choose({ style, back: leave, done }: { style: Style; back: () => void; done: (ids: number[]) => void }) {
  const alone = STYLES[style].solo;
  const [roll] = useState(() => Math.floor(Math.random() * 1e9));
  const more = (had: number[], n: number, from: number) => { const l = [...had]; for (let i = from; l.length < had.length + n; i++) l.push(candidate(roll, style, l, i).id); return l; };
  const [n, setN] = useState(20);
  const [ids, setIds] = useState<number[]>(() => more([], alone ? SOLO : style === "band" ? 4 : 3, 0));
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const p = useRef<Player | undefined>(undefined);
  const timer = useRef(0);
  const quiet = () => { window.clearInterval(timer.current); p.current?.stop(); p.current = undefined; setOn(false); };
  useEffect(() => () => { window.clearInterval(timer.current); p.current?.stop(); }, []);
  const cast = alone ? [ids[at]!] : ids;
  const key = cast.join();
  const people = useMemo(() => cast.map((i) => person(talent(i))), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const roles = useMemo(() => rolesFor(style, cast), [style, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const who = talent(ids[at]!);
  const pal = PALS[who.id % 7]!;
  const listen = () => {
    if (on) { quiet(); return; }
    p.current = play(who.hook, track(who.hook).beats[0]!, [singer(who)], Array.from({ length: 16 }, () => [0]), "hook", { dry: true });
    setOn(true);
    timer.current = window.setInterval(() => { if ((p.current?.beat() ?? 99) >= lengthOf("hook", who.hook)) quiet(); }, 300);
  };
  const pick = (i: number) => { quiet(); setAt(i); };
  const others = () => { quiet(); setN(n + 20); if (alone) { setIds(more([], SOLO, n)); setAt(0); } else setIds(ids.map((x, i) => (i === at ? more(ids, 1, n).at(-1)! : x))); };
  const add = () => { quiet(); setN(n + 20); setIds(more(ids, 1, n)); setAt(ids.length); };
  const drop = () => { quiet(); setIds(ids.filter((_, i) => i !== at)); setAt(Math.max(0, at - 1)); };
  const role = roles[alone ? 0 : at]!;
  return (
    <Page title={alone ? "Choose who you are" : style === "band" ? "Put your band together" : "Put your group together"} back={() => { quiet(); leave(); }} tall
      stage={<Canvas live label={cast.map((i) => talent(i).name).join(", ")} draw={(x, w, h, dpr, t) => {
        const b = p.current?.beat() ?? 0;
        perform(x, { cast: people, roles, c1: pal.c1, c2: pal.c3, name: "Pop", where: "room", seed: 3, fans: 0, moves: routine(cast[0]!), sings: on && lineAt("hook", b) ? [alone ? 0 : at] : [], heat: 0 }, w, h, dpr, t, on ? b : 0);
      }} />}
      foot={<Go onClick={() => { quiet(); done(cast); }}>{alone ? `Be ${who.name}` : "This is us"}</Go>}>
      <div className="row cast" aria-label={alone ? "Singers to choose from" : "Who is in it"}>
        {ids.map((id, i) => <button type="button" key={id} className={`pickface ${i === at ? "on" : ""}`} aria-pressed={i === at} aria-label={talent(id).name} onClick={() => pick(i)}><Face id={id} size={47} /></button>)}
      </div>
      <p><b>{who.name}</b>, {who.age}, from {COUNTRIES[who.country]!.name}. {role === "dance" ? "Sings and dances." : role === "mic" ? "Sings lead." : `Sings and plays ${PLAYS[role].toLowerCase()}.`}</p>
      <div className="row"><Btn kind="small" onClick={listen}>{on ? "Stop" : "Hear the voice"}</Btn><Btn kind="small" onClick={others}>{alone ? "Show other singers" : `Swap ${who.name}`}</Btn></div>
      {!alone && <div className="row"><Btn kind="small" disabled={ids.length >= 5} onClick={add}>Add someone</Btn><Btn kind="small" disabled={ids.length <= 2} onClick={drop}>Take {who.name} out</Btn></div>}
    </Page>
  );
}
function StylePic({ k }: { k: Style }) {
  const p = PALS[ORDER.indexOf(k)]!;
  return <span className="pic stylepic"><Canvas label="" mark={k} draw={(x, w, h, dpr) => { scene(x, "plain", w, h, p.c3, p.c1); const z = STYLES[k].solo ? 1.75 : 1.3; x.translate(-w * (z - 1) / 2, -h * (z - 1) * 0.22); perform(x, { cast: SHOWN[k].map((i) => person(talent(i))), roles: PARTS[k], c1: p.c1, c2: p.c2, name: "Pop", where: "plain", seed: 1, fans: 0, moves: [3, 5], sings: [0], heat: 0 }, w * z, h * z, dpr, 1, 2.5); }} /></span>;
}
const PLAYS: Record<Role, string> = { dance: "Dancing", mic: "Singing", guitar: "Guitar", bass: "Bass", keys: "Keys", drums: "Drums" };

/** A name is picked and never typed, so nobody's real name can end up in the world. */
export function NamePage({ undo }: { undo?: () => void }) {
  const { a, s, change, go, back } = useGame();
  const one = alone(a);
  const [roll, setRoll] = useState(0);
  const ideas = useMemo(() => nameIdeas(s.roll + roll, !one, one ? a.cast[0]!.name : ""), [s.roll, roll, one, a]);
  const [name, setName] = useState(a.name);
  const first = !a.named;
  const save = () => {
    change((x) => { const b = x.act; b.name = name; if (!b.named) post(b, { k: "hello", s: "", r: homeOf(b), w: x.week }); b.named = true; });
    if (first) go({ k: "dress" }); else back();
  };
  return (
    <Page title={one ? "Pick your stage name" : a.style === "band" ? "Pick a name for the band" : "Pick a name for the group"} back={first ? undo : back} stage={<Picture a={a} where="room" live label="Your artist" />} foot={<Go onClick={save} disabled={!name}>{name ? `We are ${name}`.replace("We are", one ? "I am" : "We are") : "Pick a name"}</Go>}>
      <div className="chips names">{[...(a.name && !ideas.includes(a.name) ? [a.name] : []), ...ideas].map((x) => <button type="button" key={x} className={`chip ${x === name ? "on" : ""}`} aria-pressed={x === name} onClick={() => setName(x)}>{x}</button>)}</div>
      <Btn kind="small" onClick={() => setRoll(roll + 1)}>More names</Btn>
      {!one && <p className="soft">With {a.cast.map((m) => m.name).join(", ")}.</p>}
    </Page>
  );
}

/** The stylist brings three finished looks. A few small things can still be changed. */
export function Dress() {
  const { a, change, go, back } = useGame();
  const [set, setSet] = useState(1);
  const [pal, setPal] = useState(a.dressed ? a.pal : a.cast[0]!.id % 7);
  const [roll, setRoll] = useState(1);
  const [hats, setHats] = useState(false);
  const looks = SETS.map((_, k) => a.cast.map((m, i) => outfit(talent(m.id), i, k, pal, roll, hats)));
  const save = () => { change((x) => { const b = x.act; b.fits = looks[set]!; b.pal = pal; b.dressed = true; }); go({ k: "tabs" }); };
  return (
    <Page title="The stylist's ideas" back={a.dressed ? back : undefined} stage={<Picture a={{ ...a, fits: looks[set]!, pal }} where="wardrobe" live label={`${SETS[set]!.name} outfits`} />} foot={<Go onClick={save}>Wear this</Go>}>
      <div className="chips">{SETS.map((k, i) => <button type="button" key={k.name} className={`chip ${i === set ? "on" : ""}`} aria-pressed={i === set} onClick={() => setSet(i)}>{k.name}</button>)}</div>
      <p className="soft">{SETS[set]!.line}</p>
      <h3>Colours</h3>
      <div className="swatches">{PALS.map((p, i) => <button type="button" key={p.name} className={`swatch s${i} ${i === pal ? "on" : ""}`} aria-label={p.name} aria-pressed={i === pal} onClick={() => setPal(i)} />)}</div>
      <div className="row"><Btn kind="small" onClick={() => setRoll(roll + 1)}>Try other clothes</Btn><Btn kind="small" onClick={() => setHats(!hats)}>{hats ? "No hats" : "Add hats"}</Btn></div>
    </Page>
  );
}
