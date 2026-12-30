import { useEffect, useRef } from "react";
import { castReady, onCast } from "../art/cast.ts";
import type { C2 } from "../art/kit.ts";

export type Draw = (x: C2, w: number, h: number, dpr: number, t: number) => void;
/** A picture that fills its box. `live` ones move, others are painted again only when `mark` changes. */
export function Canvas({ draw, live, mark = "", label, className = "", onTap }: { draw: Draw; live?: boolean; mark?: string; label: string; className?: string; onTap?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef(draw);
  now.current = draw;
  const again = useRef<() => void>(() => undefined);
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext("2d")!;
    let raf = 0;
    let seen = true;
    const paint = (ms: number) => {
      const [w, h] = [c.clientWidth, c.clientHeight];
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.globalAlpha = 1;
      now.current(x, w, h, dpr, ms / 1000);
      c.dataset.ready = castReady() ? "1" : "";
    };
    const loop = (ms: number) => { if (seen && !document.hidden) paint(ms); raf = requestAnimationFrame(loop); };
    const once = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(0)); };
    again.current = live ? () => undefined : once;
    const size = new ResizeObserver(() => (live ? undefined : once()));
    size.observe(c);
    const eye = new IntersectionObserver((e) => { seen = !!e.at(-1)?.isIntersecting; if (seen && !live) once(); });
    eye.observe(c);
    if (live) raf = requestAnimationFrame(loop); else once();
    const off = onCast(() => again.current());
    void document.fonts?.ready.then(() => again.current());
    return () => { cancelAnimationFrame(raf); size.disconnect(); eye.disconnect(); off(); };
  }, [live]);
  useEffect(() => again.current(), [mark]);
  // eslint-disable-next-line
  return <canvas ref={ref} role="img" aria-label={label} className={className} onPointerDown={onTap} />;
}
