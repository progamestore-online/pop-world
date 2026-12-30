import { type MutableRefObject, useEffect, useRef, useState } from "react";
import type { Scene } from "../art/scenes.ts";
import { perform } from "../art/stage.ts";
import type { BeatId } from "../audio/beats.ts";
import { lineAt, play, type Player, type What, wordAt, track } from "../audio/music.ts";
import type { Card } from "../game/card.ts";
import { PALS } from "../game/clothes.ts";
import { dice, singer, talent } from "../game/people.ts";
import { type Act, partsOf } from "../game/state.ts";
import { Canvas } from "./Canvas.tsx";
import { peopleOf } from "./bits.tsx";

type Who = Pick<Card, "cast" | "fits" | "roles" | "pal" | "name"> | Pick<Act, "cast" | "fits" | "roles" | "pal" | "name">;
export type Tune = { id: string; beat: BeatId; who: number[][]; ready?: number; voiceless?: boolean; dry?: boolean };
/** The act on a stage, playing and singing one song with its words. */
export function Performance({ a, song, where, what = "show", crowd = 0, heat = 0.4, onEnd, player }: { a: Who; song: Tune; where: Scene; what?: What; crowd?: number; heat?: number; onEnd?: () => void; player?: MutableRefObject<Player | undefined> }) {
  const [now, setNow] = useState({ line: -1, word: -1 });
  const p = useRef<Player | undefined>(undefined);
  const end = useRef(onEnd);
  end.current = onEnd;
  const parts = partsOf(song.who);
  useEffect(() => {
    const me = play(song.id, song.beat, a.cast.map((m) => singer(talent(m.id), song.ready ?? 1)), partsOf(song.who), what, { voiceless: song.voiceless, dry: song.dry });
    p.current = me;
    if (player) player.current = me;
    const timer = window.setInterval(() => {
      const b = me.beat();
      const l = song.voiceless ? undefined : lineAt(what, b);
      const next = { line: l?.line ?? -1, word: l ? wordAt(track(song.id), l.line, l.at) : -1 };
      setNow((o) => (o.line === next.line && o.word === next.word ? o : next));
      if (b >= me.length) { window.clearInterval(timer); end.current?.(); }
    }, 80);
    return () => { window.clearInterval(timer); me.stop(); };
    // One playing for one song on one stage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id, song.beat, what, a.name]);
  const pal = PALS[a.pal]!;
  const cast = useRef({ key: "", list: peopleOf(a) });
  const key = JSON.stringify(a.fits);
  if (cast.current.key !== key) cast.current = { key, list: peopleOf(a) };
  const r = dice(a.cast[0]!.id);
  const moves = [0, 1, 2, 3].map(() => Math.floor(r() * 12));
  const text = now.line >= 0 ? track(song.id).lines[now.line]![0].split(" ") : [];
  return (
    <>
      <Canvas live label={`${a.name} performing`} draw={(x, w, h, dpr, t) => {
        const b = p.current?.beat() ?? 0;
        const l = lineAt(what, b);
        perform(x, { cast: cast.current.list, roles: a.roles, c1: pal.c1, c2: pal.c3, name: a.name, where, seed: a.cast[0]!.id % 97, fans: crowd, moves, sings: l ? parts[l.line] ?? [0] : [], heat: l?.chorus ? heat : heat * 0.4 }, w, h, dpr, t, b);
      }} />
      {text.length > 0 && <div className="words" aria-hidden="true"><p>{text.map((w, i) => <i key={i} className={i <= now.word ? "on" : ""}>{w} </i>)}</p></div>}
    </>
  );
}
