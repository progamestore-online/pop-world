// The weekly chart race: five artists, one week, and everything you do moves you along.
import { useEffect, useState } from "react";
import { race, racePoints, type Runner, short, type Week } from "../game/state.ts";
import { Btn, Face, Go, Icon, Page } from "./bits.tsx";
import { useGame, type View } from "./game.tsx";

export const nth = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
/** Five lanes. They run from the start line to where they are now. */
export function Lanes({ list, from = false }: { list: Runner[]; from?: boolean }) {
  const { card } = useGame();
  const [off, setOff] = useState(!from);
  useEffect(() => { const t = window.setTimeout(() => setOff(true), 120); return () => window.clearTimeout(t); }, []);
  const most = Math.max(400, ...list.map((x) => x.n));
  return (
    <ol className="lanes">{list.map((x, i) => { const c = card(x.gid); return (
      <li key={x.gid} className={x.mine ? "mine" : ""}>
        <span className="n">{i + 1}</span>
        {c ? <Face id={c.cast[0]!.id} fit={c.fits[0]} pal={c.pal} size={40} mood={i === 0 ? "joy" : "smile"} /> : <i className="face" />}
        <span className="grow"><b>{x.name}{x.mine ? " (you)" : ""}</b><span className="lane"><i style={{ width: `${off ? Math.max(4, (x.n / most) * 100) : 4}%` }} /></span></span>
        <span className="end">{x.n}</span>
      </li>); })}</ol>
  );
}
export const placeIn = (l: Runner[]) => l.findIndex((x) => x.mine) + 1;

export function RacePage() {
  const { s, a, go, back, setTab } = useGame();
  const list = race(s);
  const at = placeIn(list);
  const ways = racePoints(s);
  const open = ways.filter((w) => !w.done && w.id !== "chart");
  const to: Record<string, View> = { song: { k: a.draft ? (a.draft.q === undefined ? "record" : "release") : "song" }, show: { k: a.tour ? "tour" : "show" }, post: { k: "post" }, practice: { k: "practice" } };
  const next = open[0];
  const ahead = list[at - 2];
  return (
    <Page title="This week's race" back={back} foot={next ? <Go onClick={() => go(to[next.id]!)}>{next.name}</Go> : <Go onClick={() => setTab("home")}>All done this week</Go>}>
      <p>{at === 1 ? open.length ? "You're in front! The others keep going until the week ends." : "You're in front, and everything is done. Well played!" : `You're ${nth(at)}. ${ahead!.n - list[at - 1]!.n + 1} more points and you pass ${ahead!.name}.`}</p>
      <Lanes list={list} />
      <h3>How to get points</h3>
      <div>{ways.map((w) => { const go1 = to[w.id]; const row = <><span className="n">{w.done ? <Icon n="check" /> : <Icon n="flag" />}</span><span className="grow"><b>{w.name}</b></span><span className={`end ${w.n ? "good" : "soft"}`}>{w.n ? `+${w.n}` : "0"}</span></>; return go1 && !w.done ? <button type="button" key={w.id} className="li" onClick={() => go(go1)}>{row}</button> : <div key={w.id} className="li">{row}</div>; })}</div>
      <p className="soft">A new race starts every week. The first three win new fans.{a.wins ? ` You have won ${a.wins} ${a.wins === 1 ? "race" : "races"}.` : ""}</p>
    </Page>
  );
}
/** One line about the race that opens it. */
export function RaceLine() {
  const { s, a, go } = useGame();
  if (!a.songs.length) return null;
  const at = placeIn(race(s));
  return <button type="button" className="goal press" onClick={() => go({ k: "race" })}><Icon n="charts" /><span className="grow">{at === 1 ? "You lead this week's race!" : `You're ${nth(at)} in this week's race.`}</span><b>See it</b></button>;
}
/** How the race ended, before the new week begins. */
export function RaceEnd({ r, next }: { r: NonNullable<Week["race"]>; next: () => void }) {
  return <>
    <p className="soft">The race is over</p>
    <h1>{r.place === 1 ? "You won the week!" : r.place <= 3 ? `You came ${nth(r.place)}!` : `You came ${nth(r.place)}`}</h1>
    <Lanes list={r.list} from />
    <p>{r.gift ? `${short(r.gift)} new fans cheer for you.` : "The first three win new fans. A new race starts now."}</p>
    <Btn kind="go" onClick={next}>Go on</Btn>
  </>;
}
