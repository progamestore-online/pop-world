// A world tour: four cities, one show a week, each night bigger than the last.
import { useState } from "react";
import { route, SEA, worldMap } from "../art/map.ts";
import { COUNTRIES, REGIONS, upper } from "../game/atlas.ts";
import { countryIn, nextStop, short, startTour, STOPS, type Tour, TOURS } from "../game/state.ts";
import { Btn, Go, Icon, Page } from "./bits.tsx";
import { Canvas } from "./Canvas.tsx";
import { useGame } from "./game.tsx";

/** Where the eight buttons are on the map, as in the styles. */
const SPOTS: [number, number][] = [[0.2, 0.3], [0.3, 0.66], [0.5, 0.23], [0.51, 0.62], [0.62, 0.42], [0.725, 0.6], [0.825, 0.34], [0.88, 0.8]];
const spots = (c: number[]) => c.map((i) => SPOTS[COUNTRIES[i]!.r]!);
/** The cities in order, with a tick for each one that is played. */
const Stops = ({ c, at }: { c: number[]; at: number }) => <div>{c.map((i, k) => <div key={i} className={`li ${k === at ? "mine" : ""}`}><span className="n">{k < at ? <Icon n="check" /> : k + 1}</span><span className="grow"><b>{COUNTRIES[i]!.city}</b><small>{upper(COUNTRIES[i]!.name)}</small></span><span className={`end ${k < at ? "good" : "soft"}`}>{k < at ? "Played" : k === at ? "Next" : k === c.length - 1 ? "Big finish" : ""}</span></div>)}</div>;

export function TourPage() {
  const { a } = useGame();
  return a.tour ? <OnTour t={a.tour} /> : <Plan />;
}
function Plan() {
  const { s, a, change, back } = useGame();
  const [c, setC] = useState<number[]>([]);
  const [n, setN] = useState((a.tours ?? 0) % TOURS.length);
  const left = STOPS - c.length;
  const tap = (r: number) => setC(c.some((i) => COUNTRIES[i]!.r === r) ? c.filter((i) => COUNTRIES[i]!.r !== r) : left ? [...c, countryIn(r, s.week + r + (a.tours ?? 0))] : c);
  const mix = () => setC(REGIONS.map((_, r) => ({ r, k: Math.random() })).sort((x, y) => x.k - y.k).slice(0, STOPS).map(({ r }) => countryIn(r, s.week + Math.floor(Math.random() * 9))));
  return (
    <Page title="Plan a world tour" back={back} foot={<Go disabled={left > 0} onClick={() => change((x) => startTour(x, n, c))}>{left ? `Pick ${left} more ${left === 1 ? "place" : "places"}` : "Start the tour"}</Go>}>
      <p>Tap {STOPS} places on the map, in the order you want to go. You play one city a week.</p>
      <div className="map"><Canvas label="Map of the tour" mark={`plan${c.join()}`} draw={(x, w, h) => { worldMap(x, w, h, SEA[0], SEA[1]); route(x, w, h, spots(c), 0); }} />{REGIONS.map((x, r) => { const k = c.findIndex((i) => COUNTRIES[i]!.r === r); return <button type="button" key={x.name} className={`at${r} ${k >= 0 ? "on" : ""}`} aria-label={k >= 0 ? `${x.name}, stop ${k + 1}` : x.name} aria-pressed={k >= 0} onClick={() => tap(r)}>{k >= 0 ? k + 1 : "+"}</button>; })}</div>
      <Btn kind="small" onClick={mix}>Surprise me</Btn>
      {c.length > 0 && <Stops c={c} at={-1} />}
      <h3>What is it called?</h3>
      <div className="chips">{TOURS.map((x, i) => <button type="button" key={x} className={`chip ${i === n ? "on" : ""}`} aria-pressed={i === n} onClick={() => setN(i)}>{x}</button>)}</div>
    </Page>
  );
}
function OnTour({ t }: { t: Tour }) {
  const { s, a, go, change } = useGame();
  const [ask, setAsk] = useState(false);
  const played = a.show >= s.week;
  const left = t.c.length - t.at;
  return (
    <Page title={TOURS[t.n]!} back={() => go({ k: "tabs" })} foot={<Go disabled={played} onClick={() => go({ k: "show" })}>{played ? "Next show next week" : `Play in ${nextStop(a)!.city}`}</Go>}>
      <div className="map"><Canvas live label={`Map of the ${TOURS[t.n]}`} draw={(x, w, h, _d, time) => { worldMap(x, w, h, SEA[0], SEA[1]); route(x, w, h, spots(t.c), t.at, time); }} />{t.c.map((i, k) => <span key={i} className={`stop at${COUNTRIES[i]!.r} ${k === t.at ? "on" : k < t.at ? "hot" : ""}`}>{k + 1}</span>)}</div>
      <p>{left === 1 ? "The last night is the biggest one." : `${left} shows to go.`}{t.fans > 0 ? ` ${short(t.fans)} new fans so far.` : " Every show brings more fans than the one before."}</p>
      <Stops c={t.c} at={t.at} />
      {ask ? <div className="row"><Btn onClick={() => setAsk(false)}>Keep going</Btn><Btn kind="bad" onClick={() => change((x) => { delete x.act.tour; })}>Stop the tour</Btn></div> : <button type="button" className="link soft" onClick={() => setAsk(true)}>Stop the tour</button>}
    </Page>
  );
}
