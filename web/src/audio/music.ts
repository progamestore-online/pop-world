// Plays the songs: the producer's beat is made live, and the act's own voices sing over it.
import { BEATS, type BeatId } from "./beats.ts";
import { useSound } from "@progamestore/games";
import { useEffect, useRef } from "react";
import SONGS_JSON from "./songs.json";

export type Track = { id: string; title: string; bpm: number; key: number; v: number[]; c: number[]; lines: [string, string][]; beats: BeatId[]; mood: "bright" | "sunny" | "bold" | "gentle"; syl: number[][] };
export const TRACKS = SONGS_JSON as unknown as Track[];
export const track = (id: string) => TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;

export type Kind = "intro" | "verse" | "chorus" | "end";
export type Section = { kind: Kind; from: number; bars: number; line: number };
/** `hook` is the chorus only, `show` one verse and the chorus, `full` the whole song. */
export type What = "hook" | "show" | "full";
const PLANS: Record<What, [Kind, number, number][]> = {
  hook: [["chorus", 8, 8], ["end", 1, -1]],
  show: [["intro", 2, -1], ["verse", 8, 0], ["chorus", 8, 8], ["end", 1, -1]],
  full: [["intro", 2, -1], ["verse", 8, 0], ["chorus", 8, 8], ["verse", 8, 4], ["chorus", 8, 8], ["end", 1, -1]],
};
export function sections(what: What): Section[] {
  let from = 0;
  return PLANS[what].map(([kind, bars, line]) => { const s = { kind, from, bars, line }; from += bars * 4; return s; });
}
export const lengthOf = (what: What) => { const s = sections(what).at(-1)!; return s.from + s.bars * 4; };
/** The line sung at this beat, and how far into it we are. */
export function lineAt(what: What, beat: number): { line: number; at: number; chorus: boolean; } | undefined {
  for (const s of sections(what)) {
    if (s.line >= 0 && beat >= s.from && beat < s.from + s.bars * 4) { const k = Math.floor((beat - s.from) / 8); return { line: s.line + k, at: beat - s.from - k * 8, chorus: s.kind === "chorus" }; }
  }
  return undefined;
}
/** Which word is being sung `at` beats into a line. */
export function wordAt(t: Track, line: number, at: number): number {
  const syl = t.syl[line]!;
  let [q, k, w, left, now] = [0, 0, 0, syl[0]!, -1];
  for (const n of t.lines[line]![1].split(" ")) {
    const [p, len] = n.split("/");
    if (p !== "r") {
      if (left === 0) { w++; left = syl[w] ?? 1; }
      if (at >= q / 4) now = w;
      left--;
      k++;
    }
    q += Number(len);
  }
  void k;
  return now;
}

/** One singer: which of the six recorded voices, a tone of their own, and how unsure they are (0 to 1). */
export type Singer = { id: number; voice: number; tone: number; rough: number };
export type Player = { beat: () => number; stop: () => void; length: number; what: What };

const PAD = 0.5;
const TAIL = 0.7;
let ctx: AudioContext | undefined;
let master: GainNode;
let band: GainNode;
let mouth: GainNode;
let talk: GainNode;
let quiet = false;
let now: Player | undefined;

export function mute(on: boolean) { quiet = on; if (ctx) { master.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.02); if (!on) wake(); } }
/** The platform's sound switch decides whether anything here can be heard. */
const HUSHED = "pop-world.quiet";
const wanted = () => { try { return !localStorage.getItem(HUSHED); } catch { return true; } };
export function useMute() {
  const { muted: off, toggle } = useSound();
  useEffect(() => mute(off), [off]);
  // The platform starts every visit with the sound off, and phones only allow it after a touch.
  // So the first touch anywhere turns it on, unless this player turned it off the last time.
  const now = useRef({ off, toggle });
  now.current = { off, toggle };
  useEffect(() => {
    const kinds = ["pointerup", "click", "keydown"] as const;
    const done = () => { for (const k of kinds) document.removeEventListener(k, first, true); };
    let asked = false;
    const first = (e: Event) => {
      const running = wake()?.state === "running";
      // The speaker button does this by itself
      if (!asked) { asked = true; if (now.current.off && wanted() && !(e.target instanceof Element && e.target.closest("[aria-label^='Turn the sound']"))) now.current.toggle(); }
      if (running) done();
    };
    for (const k of kinds) document.addEventListener(k, first, true);
    return done;
  }, []);
  const flip = () => { try { if (off) localStorage.removeItem(HUSHED); else localStorage.setItem(HUSHED, "1"); } catch { /* Then it is only for this visit. */ } toggle(); };
  return { off, toggle: flip };
}
export function wake(): AudioContext | undefined {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = quiet ? 0 : 1;
      const press = ctx.createDynamicsCompressor();
      press.threshold.value = -14;
      press.ratio.value = 4;
      band = ctx.createGain();
      band.gain.value = 0.55;
      band.connect(press).connect(master);
      mouth = ctx.createGain();
      const [low, clear, even] = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createDynamicsCompressor()];
      low.type = "highpass";
      low.frequency.value = 130;
      clear.type = "highshelf";
      clear.frequency.value = 2600;
      clear.gain.value = 4;
      even.threshold.value = -20;
      even.ratio.value = 3;
      const wet = ctx.createGain();
      wet.gain.value = 0.14;
      const hall = ctx.createConvolver();
      hall.buffer = room(ctx);
      mouth.connect(low).connect(clear).connect(even).connect(master);
      even.connect(hall).connect(wet).connect(master);
      talk = ctx.createGain();
      talk.gain.value = 1;
      talk.connect(master);
      master.connect(ctx.destination);
      // Let an iPhone play the songs with its side switch on silent, as music apps do
      try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = "playback"; } catch { /* Older phones. */ }
      document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    }
    if (ctx.state !== "running" && ctx.state !== "closed") void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return undefined;
  }
}
function room(c: BaseAudioContext) {
  const b = c.createBuffer(2, Math.floor(c.sampleRate * 1.2), c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate; l += (Math.random() * 2 - 1 - l) * (0.6 - t * 0.35); d[i] = t < 0.014 ? 0 : l * Math.exp(-t * 6); } }
  return b;
}

// ---------- loading voices ----------
let marks: Promise<Record<string, number>> | undefined;
const index = () => (marks ??= fetch("/audio/index.json").then((r) => (r.ok ? r.json() : {}) as Promise<Record<string, number>>).catch((): Record<string, number> => { marks = undefined; return {}; }));
type Tape = { b: AudioBuffer; off: number };
const tapes = new Map<string, Promise<Tape | undefined>>();
export function tape(c: BaseAudioContext, name: string): Promise<Tape | undefined> {
  let p = tapes.get(name);
  if (!p) {
    p = (async () => {
      const [m, r] = await Promise.all([index(), fetch(`/audio/${name}.mp3`)]);
      if (!r.ok) throw new Error(name);
      const b = await c.decodeAudioData(await r.arrayBuffer());
      const d = b.getChannelData(0);
      let i = 0;
      while (i < d.length && Math.abs(d[i]!) <= 0.05) i++;
      // Phones put a different bit of silence in front of an MP3
      const off = i < d.length && m[name] !== undefined ? i / b.sampleRate - m[name] : 0;
      return { b, off: Math.abs(off) < 0.15 ? off : 0 };
    })().catch(() => { tapes.delete(name); return undefined; });
    tapes.set(name, p);
    // Decoded voices are big, so only the latest few stay
    if (tapes.size > 10) tapes.delete(tapes.keys().next().value!);
  }
  return p;
}
/** Get the voices for a song ready before the button is pressed. */
export function warm(song: string, cast: Singer[]) { const c = wake(); if (c) for (const v of new Set(cast.map((s) => s.voice))) void tape(c, `${song}-${v}`); }

const DEGREE = [0, 2, 4, 5, 7, 9, 11];
export function chord(key: number, d: number): [number, number, number] {
  const n = (k: number) => key + DEGREE[(d + k) % 7]! + (d + k > 6 ? 12 : 0) - (d > 3 ? 12 : 0);
  return [n(0), n(2), n(4)];
}
export function stop() { now?.stop(); now = undefined; }
/** Who sings each line: `parts[line]` lists singers by their place in `cast`. */
export function play(song: string, beat: BeatId, cast: Singer[], parts: number[][], what: What, opt: { dry?: boolean; from?: number; voiceless?: boolean } = {}): Player {
  stop();
  const t = track(song);
  const c = wake();
  const list = sections(what);
  const length = lengthOf(what);
  const spb = 60 / t.bpm;
  const step = spb / 4;
  const start = (c?.currentTime ?? 0) + 0.18;
  const p0 = performance.now() / 1000 + 0.18;
  const live = new Set<AudioScheduledSourceNode>();
  const loaded = new Map<number, Tape>();
  let over = false;
  const out = c?.createGain();
  if (c && out) {
    out.connect(band);
    band.gain.setValueAtTime(opt.dry ? 0.22 : 0.5, c.currentTime);
    if (!opt.voiceless) for (const v of new Set(cast.map((s) => s.voice))) void tape(c, `${song}-${v}`).then((x) => { if (x) loaded.set(v, x); });
  }
  const sing = (line: number, chorus: boolean, at: number) => {
    const who = parts[line % Math.max(1, parts.length)] ?? [0];
    const all = chorus && cast.length > 1 ? [...who, ...cast.map((_, i) => i).filter((i) => !who.includes(i))].slice(0, 4) : who;
    const used = new Set<number>();
    all.forEach((i, k) => {
      const s = cast[i % cast.length];
      const own = s && loaded.get(s.voice);
      if (!s || !own || !c) return;
      // The same recorded voice twice at once would only get louder
      if (used.has(s.voice)) return;
      used.add(s.voice);
      const slot = 8 * spb + PAD + TAIL;
      const n = c.createBufferSource();
      n.buffer = own.b;
      const g = c.createGain();
      const lead = k < who.length;
      g.gain.value = (lead ? 0.95 : 0.3) / Math.sqrt(Math.max(1, Math.min(who.length, 3)));
      const f = c.createBiquadFilter();
      f.type = "peaking";
      f.frequency.value = 700 + s.tone * 1900;
      f.Q.value = 0.8;
      f.gain.value = (s.tone * 13) % 1 > 0.5 ? 4 : -4;
      n.connect(g).connect(f);
      if (typeof c.createStereoPanner === "function") { const p = c.createStereoPanner(); p.pan.value = lead ? 0 : k % 2 ? -0.5 : 0.5; f.connect(p).connect(mouth); } else f.connect(mouth);
      if (s.rough > 0.02) {
        // An unsure singer slides off the note and back
        const curve = new Float32Array(48);
        for (let j = 0; j < 48; j++) curve[j] = 1 + s.rough * 0.045 * (Math.sin(j * 0.55 + line * 1.7 + s.id) * 0.6 + Math.sin(j * 0.23 + s.id * 2) * 0.6);
        n.playbackRate.setValueCurveAtTime(curve, Math.max(c.currentTime, at - PAD + 0.01), slot - 0.05);
      }
      const late = (s.rough * 0.09 * ((line * 7 + s.id) % 5)) / 5;
      const when = at - PAD + late;
      const skip = Math.max(0, c.currentTime - when);
      if (skip < slot) { n.start(when + skip, Math.max(0, line * slot + own.off + skip), slot - skip); live.add(n); n.onended = () => live.delete(n); }
    });
  };
  let k = Math.floor((opt.from ?? 0) * 4);
  const shift = k * step;
  const tick = () => {
    if (!c || !out) return;
    const until = c.currentTime + 0.75;
    while (start + k * step - shift < until && k / 4 < length) {
      const at = start + k * step - shift;
      const b = k / 4;
      const s = list.filter((x) => b >= x.from).at(-1)!;
      const local = k - s.from * 4;
      const bar = Math.floor(local / 16);
      const st = local % 16;
      const deg = (s.kind === "chorus" ? t.c : t.v)[bar % 4]!;
      const ch = chord(t.key - 12 + (t.key > 65 ? -12 : 0), s.kind === "end" ? 0 : deg);
      if (at > c.currentTime - 0.05) {
        const go = Math.max(at, c.currentTime);
        if (s.kind === "end") { if (st === 0 && bar === 0) BEATS[beat].play(c, { t: go, step, spb, st: 0, bar: 1, bars: 9, ch, big: true, quiet: false }, out); }
        else if (opt.dry) { if (st % 4 === 0) BEATS.piano.play(c, { t: go, step, spb, st: st === 0 ? 0 : st, bar, bars: s.bars, ch, big: false, quiet: true }, out); }
        else BEATS[beat].play(c, { t: go, step, spb, st, bar, bars: s.bars, ch, big: s.kind === "chorus", quiet: s.kind === "intro" }, out);
        if (s.line >= 0 && local % 32 === 0 && !opt.voiceless) { const l = lineAt(what, b)!; sing(l.line, l.chorus, at); }
      }
      k++;
    }
  };
  const timer = window.setInterval(tick, 90);
  tick();
  const me: Player = {
    what, length,
    beat: () => (c && c.state === "running" ? c.currentTime - start + shift : performance.now() / 1000 - p0 + shift) / spb,
    stop: () => {
      if (over) return;
      over = true;
      window.clearInterval(timer);
      if (c && out) { out.gain.setTargetAtTime(0, c.currentTime, 0.05); window.setTimeout(() => out.disconnect(), 400); }
      for (const n of live) { try { n.stop(); } catch { /* It had already ended. */ } }
      if (now === me) now = undefined;
    },
  };
  now = me;
  return me;
}

// ---------- short sounds ----------
let speech: AudioBufferSourceNode | undefined;
/** Somebody says a line. Gives how long it takes, in seconds. */
export async function say(name: string): Promise<number> {
  const c = wake();
  if (!c) return 0;
  const x = await tape(c, name);
  if (!x) return 0;
  hush();
  speech = c.createBufferSource();
  speech.buffer = x.b;
  speech.connect(talk);
  speech.start();
  return x.b.duration;
}
export function hush() { try { speech?.stop(); } catch { /* Not started. */ } speech = undefined; }
/** Little sounds for buttons and good news. */
export function blip(kind: "tap" | "good" | "big" | "soft") {
  const c = ctx;
  if (!c || quiet || c.state !== "running") return;
  const notes = kind === "tap" ? [79] : kind === "soft" ? [72] : kind === "good" ? [72, 76, 79] : [67, 72, 76, 79, 84];
  notes.forEach((m, i) => {
    const t = c.currentTime + i * 0.07;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(kind === "tap" ? 0.05 : 0.1, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "tap" ? 0.07 : 0.3));
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.value = 440 * 2 ** ((m - 69) / 12);
    o.connect(g).connect(talk);
    o.start(t);
    o.stop(t + 0.4);
  });
}
