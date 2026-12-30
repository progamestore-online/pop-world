import { type MutableRefObject, useEffect, useRef, useState } from "react";
import type { Scene } from "../art/scenes.ts";
import { perform } from "../art/stage.ts";
import type { BeatId } from "../audio/beats.ts";
import { lengthOf, lineAt, play, type Player, sections, track, type What, wordAt } from "../audio/music.ts";
import type { Card } from "../game/card.ts";
import { PALS } from "../game/clothes.ts";
import { dice, singer, talent } from "../game/people.ts";
import { type Act, type Dance, partsOf } from "../game/state.ts";
import { moveAt, type Point, rateFor } from "../game/take.ts";
import { Canvas } from "./Canvas.tsx";
import { peopleOf } from "./bits.tsx";

type Who = Pick<Card, "cast" | "fits" | "roles" | "pal" | "name"> | Pick<Act, "cast" | "fits" | "roles" | "pal" | "name">;
export type Tune = { id: string; beat: BeatId; who: number[][]; ready?: number; voiceless?: boolean; dry?: boolean; dance?: Dance; take?: string; voice?: string };
/** A finger on the picture while recording: where it is from -1 to 1, what it controls, and everything it did so far. */
export type Finger = { x: number; y: number; down: boolean; mode: "moves" | "song"; list: ([number, number] | undefined)[] };
/** Which of the four parts of a dance belongs to each eight beats. */
export function danceOver(what: What, song = ""): number[] {
  const all = sections(what, song);
  const last = all.map((s) => s.kind).lastIndexOf("chorus");
  return all.flatMap((s, i) => Array.from({ length: Math.ceil(s.bars / 2) }, (_, k) => {
    if (s.kind === "end") return 3;
    if (s.kind === "chorus") return i === last && k >= 2 ? 3 : 2;
    if (s.kind === "bridge" || s.kind === "solo") return 1;
    if (s.kind === "verse") return s.line === 4 || (what === "show" && k >= 2) ? 1 : 0;
    return 0;
  }));
}
/** The act on a stage, playing and singing one song with its words. */
export function Performance({ a, song, where, what = "show", crowd = 0, heat = 0.4, onEnd, player, finger }: { a: Who; song: Tune; where: Scene; what?: What; crowd?: number; heat?: number; onEnd?: () => void; player?: MutableRefObject<Player | undefined>; finger?: MutableRefObject<Finger> }) {
  const [now, setNow] = useState({ line: -1, word: -1 });
  const p = useRef<Player | undefined>(undefined);
  const end = useRef(onEnd);
  end.current = onEnd;
  const parts = partsOf(song.who);
  useEffect(() => {
    const me = play(song.id, song.beat, a.cast.map((m) => singer(talent(m.id), song.ready ?? 1)), partsOf(song.who), what, { voiceless: song.voiceless, dry: song.dry, voice: song.voice, live: finger?.current.mode === "song" });
    p.current = me;
    if (player) player.current = me;
    const timer = window.setInterval(() => {
      const b = me.beat();
      const l = song.voiceless ? undefined : lineAt(what, b, song.id);
      const next = { line: l?.line ?? -1, word: l ? wordAt(track(song.id), l.line, l.at) : -1 };
      setNow((o) => (o.line === next.line && o.word === next.word ? o : next));
      if (b >= me.length) { window.clearInterval(timer); end.current?.(); }
    }, 80);
    return () => { window.clearInterval(timer); me.stop(); };
    // One playing for one song on one stage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id, song.beat, song.voice, what, a.name]);
  const pal = PALS[a.pal]!;
  const cast = useRef({ key: "", list: peopleOf(a) });
  const key = JSON.stringify(a.fits);
  if (cast.current.key !== key) cast.current = { key, list: peopleOf(a) };
  const r = dice(a.cast[0]!.id);
  const own = [0, 1, 2, 3].map(() => Math.floor(r() * 12));
  const over = song.dance ? danceOver(what, song.id) : undefined;
  const moves = over && song.dance ? over.map((i) => song.dance!.m[i]!) : own;
  const forms = over && song.dance ? over.map((i) => song.dance!.f[i]!) : undefined;
  const soft = useRef<Point & { t: number }>({ x: 0, y: 0, vx: 0, x2: 0, y2: 0, on: 0, t: 0 });
  /** The singer trails the finger a little, so a quick jab still looks like a person moving. */
  const chase = (f: Finger, t: number): Point => {
    const s = soft.current;
    const dt = Math.max(0, Math.min(0.1, t - s.t));
    const k = 1 - Math.exp(-dt * 9);
    const x = s.x + (f.x - s.x) * k;
    soft.current = { x, y: s.y + (f.y - s.y) * k, vx: dt > 0 ? (x - s.x) / dt : 0, x2: s.x2 + (s.x - s.x2) * (1 - Math.exp(-dt * 6)), y2: s.y2 + (s.y - s.y2) * (1 - Math.exp(-dt * 6)), on: s.on + ((f.down ? 1 : 0) - s.on) * (1 - Math.exp(-dt * 7)), t };
    return soft.current;
  };
  const text = now.line >= 0 ? track(song.id).lines[now.line]![0].split(" ") : [];
  return (
    <>
      <Canvas live label={`${a.name} performing`} draw={(x, w, h, dpr, t) => {
        const b = p.current?.beat() ?? 0;
        const l = lineAt(what, b, song.id);
        const f = finger?.current;
        let point: Point | undefined;
        if (f?.mode === "moves") {
          const i = Math.floor(Math.max(0, b) * rateFor(lengthOf(what, song.id)));
          if (b >= 0) { while (f.list.length < i) f.list.push(f.list.at(-1)); f.list[i] = f.down ? [f.x, f.y] : undefined; }
          point = chase(f, t);
        } else if (f) p.current?.touch(f.down && f.y > 0.15, f.down ? Math.max(0, f.x * 0.5 + 0.5) * 9 : 0);
        else if (song.take) point = moveAt(song.take, b);
        perform(x, { cast: cast.current.list, roles: a.roles, c1: pal.c1, c2: pal.c3, name: a.name, where, seed: a.cast[0]!.id % 97, fans: crowd, moves, sings: l ? parts[l.line] ?? [0] : [], heat: l?.chorus ? heat : heat * 0.4, ...(forms ? { forms } : {}), ...(point ? { finger: point } : {}) }, w, h, dpr, t, b);
      }} />
      {text.length > 0 && <div className="words" aria-hidden="true"><p>{text.map((w, i) => <i key={i} className={i <= now.word ? "on" : ""}>{w} </i>)}</p></div>}
    </>
  );
}
