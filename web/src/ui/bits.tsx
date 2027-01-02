import type { CSSProperties, ReactNode } from "react";
import { darkScene, scene, type Scene } from "../art/scenes.ts";
import { lineup, portrait } from "../art/stage.ts";
import { blip } from "../audio/music.ts";
import type { Fit } from "../art/look.ts";
import type { Card } from "../game/card.ts";
import { PALS } from "../game/clothes.ts";
import { person, talent } from "../game/people.ts";
import type { Act } from "../game/state.ts";
import { Canvas } from "./Canvas.tsx";

export function Btn({ children, onClick, kind = "", disabled, label }: { children: ReactNode; onClick: () => void; kind?: string; disabled?: boolean; label?: string }) {
  return <button type="button" className={`btn ${kind}`} disabled={disabled} aria-label={label} onClick={() => { blip("tap"); onClick(); }}>{children}</button>;
}
/** One big button for what comes next. */
export const Go = (p: { children: ReactNode; onClick: () => void; disabled?: boolean }) => <Btn kind="go" {...p} />;
const PATHS: Record<string, string> = {
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  home: "M4 11l8-7 8 7v9h-5.500v-5.500h-5V20H4z",
  acts: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-6.5 9a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8",
  charts: "M4 20V11M10 20V4M16 20v-6M21.5 20h-19",
  clips: "M3 6.5A2.5 2.5 0 0 1 5.500 4h13A2.500 2.500 0 0 1 21 6.500v11a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17.500zM10 8.700v6.600l5.500-3.300z",
  world: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9S9 6 12 3z",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.800v4.400M9 14.800v4.400",
  back: "M15 5l-7 7 7 7", close: "M6 6l12 12M18 6L6 18", play: "M8 5.500v13l11-6.500z", stop: "M7 7h10v10H7z", heart: "M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z",
  sound: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11", mute: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5", help: "M9 9a3 3 0 1 1 4.200 2.800c-.8.4-1.200.9-1.200 1.900M12 17.200v.1", plus: "M12 5v14M5 12h14", star: "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z", search: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20", talk: "M4 5h16v11H10l-4.500 4V16H4z",
  check: "M4 12.500l5 5L20 6.500", dress: "M9 4l-5 3 2 4 1.500-.7V20h9v-9.700l1.500.7 2-4-5-3a3 3 0 0 1-6 0z", drill: "M12 5.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 9l7-1.500L19 5M12 7.500V14l-4 7M12 14l5 6", bin: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13", mic: "M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.500 3.500 0 0 0 12 15zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500", note: "M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z", flag: "M5 21V4h13l-3 4.500L18 13H5",
};
export const Icon = ({ n, fill }: { n: string; fill?: boolean }) => <svg viewBox="0 0 24 24" className="icon" aria-hidden="true" fill={fill || n === "play" || n === "stop" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[n]} /></svg>;
export const Round = ({ n, label, onClick, on, className = "" }: { n: string; label: string; onClick: () => void; on?: boolean; className?: string }) => <button type="button" className={`round ${on ? "on" : ""} ${className}`} aria-label={label} title={label} aria-pressed={on} onClick={() => { blip("tap"); onClick(); }}><Icon n={n} fill={on && n === "heart"} /></button>;
export function Face({ id, fit, pal = 0, size = 56, mood = "smile" }: { id: number; fit?: Fit; pal?: number; size?: number; mood?: "smile" | "joy" | "sing" }) {
  const p = PALS[pal]!;
  return <span className="face" style={{ width: size, height: size } as CSSProperties}><Canvas label="" mark={`${id}${JSON.stringify(fit ?? "")}${pal}${mood}`} draw={(x, w, h, dpr) => { scene(x, "plain", w, h, p.c3, p.c1); portrait(x, person(talent(id), fit), w, h, dpr, mood); }} /></span>;
}
type Shown = Pick<Card, "cast" | "fits" | "roles" | "pal"> | Pick<Act, "cast" | "fits" | "roles" | "pal">;
export const peopleOf = (a: Shown) => a.cast.map((m, i) => person(talent(m.id), a.fits[i]));
/** A picture of the whole act. */
export function Picture({ a, where = "plain", live, className = "", foot, label }: { a: Shown; where?: Scene; live?: boolean; className?: string; foot?: number; label: string }) {
  const p = PALS[a.pal]!;
  return <Canvas live={live} label={label} className={className} mark={`${JSON.stringify(a.fits)}${where}${a.pal}${a.roles.join()}`} draw={(x, w, h, dpr, t) => { scene(x, where, w, h, p.c1, p.c3); lineup(x, peopleOf(a), w, h, dpr, live ? t : 0, "smile", foot ?? (where === "plain" ? 1.02 : 0.95), a.roles); }} />;
}
export const Stars = ({ n, of = 5, label }: { n: number; of?: number; label: string }) => <span className="stars" role="img" aria-label={`${label}: ${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</span>;
/** A page over the tabs: the picture on top or beside, what to do below, one button at the end. */
export function Page({ title, back, stage, children, foot, dark, tall }: { title: string; back?: () => void; stage?: ReactNode; children?: ReactNode; foot?: ReactNode; dark?: boolean; tall?: boolean }) {
  return (
    <section className={`page ${stage ? "" : "bare"} ${dark ? "dark" : ""} ${tall ? "tall" : ""}`} aria-label={title}>
      {stage && <div className="stage">{stage}</div>}
      {back && <Round n="back" label="Back" className="backer" onClick={back} />}
      <div className="panel">
        <div className="scroll"><h1>{title}</h1>{children}</div>
        {foot && <div className="foot">{foot}</div>}
      </div>
    </section>
  );
}
/** The part of the picture that a speech bubble needs above someone's head. */
export const roomFor = (h: number) => Math.min(0.3, 128 / h);
export { darkScene };
