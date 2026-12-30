// Plays the songs: the producer's beat is made live, and the act's own voices sing over it.
import { BEATS, type BeatId } from "./beats.ts";
import { useSound } from "@progamestore/games";
import { useEffect, useRef } from "react";
import { LINES, packVoice, SLOTS, voiceAt, voiceText } from "../game/take.ts";
import { FAMILIES, familyOf, type Mix, type Mood, mixOf, MOOD_OF, partOf, WAY_FILE } from "./mix.ts";
import SONGS_JSON from "./songs.json";
import { shift as moveKey } from "./stretch.ts";

export type Track = { id: string; title: string; bpm: number; key: number; v: number[]; c: number[]; b?: number[]; lines: [string, string][]; beats: BeatId[]; mood: Mood; syl: number[][]; /** Set when a player put this song together. */ mix?: Mix };
export const TRACKS = SONGS_JSON as unknown as Track[];
const mixed = new Map<string, Track>();
/** A song by its id. The id of a mixed song says how to put it together, so everyone hears the same one. */
export function track(id: string): Track {
  const ready = TRACKS.find((t) => t.id === id) ?? mixed.get(id);
  if (ready) return ready;
  const m = mixOf(id);
  if (!m) return TRACKS[0]!;
  const f = FAMILIES[familyOf(m)];
  const parts = [m.v, m.c, m.b].map(partOf);
  const t: Track = { id, title: parts[1]!.t!, bpm: f.bpm * m.speed, key: 62 + m.key, v: f.v, c: f.c, b: f.b, lines: parts.flatMap((p) => p.lines), syl: parts.flatMap((p) => p.syl), beats: f.beats, mood: MOOD_OF[familyOf(m)], mix: m };
  if (mixed.size > 60) mixed.clear();
  mixed.set(id, t);
  return t;
}

export type Kind = "intro" | "verse" | "chorus" | "bridge" | "solo" | "end";
/** `tape` is the piece of recorded music for this section. `line` is -1 when nobody sings. */
export type Section = { kind: Kind; from: number; bars: number; line: number; tape: string };
/** `hook` is the chorus only, `show` the start of the song, `full` the whole song. */
export type What = "hook" | "show" | "full";
const OPEN: Omit<Section, "from"> = { kind: "intro", bars: 2, line: -1, tape: "intro" };
const CLOSE: Omit<Section, "from"> = { kind: "end", bars: 1, line: -1, tape: "end" };
const V1: Omit<Section, "from"> = { kind: "verse", bars: 8, line: 0, tape: "v-calm" };
const V2: Omit<Section, "from"> = { kind: "verse", bars: 8, line: 4, tape: "v-groove" };
const C1: Omit<Section, "from"> = { kind: "chorus", bars: 8, line: 8, tape: "c-groove" };
const C2: Omit<Section, "from"> = { kind: "chorus", bars: 8, line: 8, tape: "c-big" };
const PLANS: Record<What, Omit<Section, "from">[]> = { hook: [C2, CLOSE], show: [OPEN, V1, C2, CLOSE], full: [OPEN, V1, C1, V2, C2, CLOSE] };
/** The five blocks of a mixed song, as the player laid them out. */
function blocks(m: Mix, what: What): Omit<Section, "from">[] {
  const all = m.say.map((s, i): Omit<Section, "from"> => {
    const way = WAY_FILE[m.way[i]!];
    return s === "c" ? { kind: "chorus", bars: 8, line: 8, tape: `c-${way}` } : s === "b" ? { kind: "bridge", bars: 8, line: 12, tape: `b-${way}` } : { kind: s === "0" ? "solo" : "verse", bars: 8, line: s === "0" ? -1 : s === "2" ? 4 : 0, tape: `v-${way}` };
  });
  return what === "hook" ? [all.find((x) => x.kind === "chorus")!, CLOSE] : what === "show" ? [OPEN, ...all.slice(0, 2), CLOSE] : [OPEN, ...all, CLOSE];
}
const laid = new Map<string, Section[]>();
export function sections(what: What, song = ""): Section[] {
  const key = `${what}:${song.startsWith("m-") ? song : ""}`;
  let list = laid.get(key);
  if (!list) {
    const m = mixOf(song);
    let from = 0;
    list = (m ? blocks(m, what) : PLANS[what]).map((x) => { const s = { ...x, from }; from += x.bars * 4; return s; });
    if (laid.size > 80) laid.clear();
    laid.set(key, list);
  }
  return list;
}
export const lengthOf = (what: What, song = "") => { const s = sections(what, song).at(-1)!; return s.from + s.bars * 4; };
/** The line sung at this beat, and how far into it we are. */
export function lineAt(what: What, beat: number, song = ""): { line: number; at: number; chorus: boolean; } | undefined {
  for (const s of sections(what, song)) {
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
export type Player = {
  beat: () => number; stop: () => void; length: number; what: What;
  /** While recording: hold the note that is being sung, and let the voice shake from 0 to 9. */
  touch: (hold: boolean, shake: number) => void;
  /** Everything touched so far, to play back later. */
  taken: () => string;
  /** False while the first recordings are still on their way. */
  ready: () => boolean;
};

/** How loud the recorded band is next to the voices. */
const TAPE = 0.62;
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
      // Loud enough for the words to sit a little above the band
      const front = ctx.createGain();
      front.gain.value = 1.4;
      mouth.connect(low).connect(clear).connect(even).connect(front).connect(master);
      front.connect(hall).connect(wet).connect(master);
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
let hand: Worker | undefined | null;
let jobs = 0;
const waiting = new Map<number, (list: Float32Array[]) => void>();
/** Changes key and speed away from the screen, so nothing on it stops moving. */
function moveFar(list: Float32Array[], rate: number, steps: number, speed: number): Promise<Float32Array[]> {
  if (hand === undefined) {
    try {
      hand = new Worker(new URL("./stretch.worker.ts", import.meta.url), { type: "module" });
      hand.onmessage = (e: MessageEvent<{ id: number; out: Float32Array[] }>) => { waiting.get(e.data.id)?.(e.data.out); waiting.delete(e.data.id); };
      hand.onerror = () => { hand = null; };
    } catch { hand = null; }
  }
  const h = hand;
  if (!h) return Promise.resolve(moveKey(list, rate, steps, speed));
  return new Promise((done) => {
    const id = ++jobs;
    // If the helper never answers, do it here
    const late = window.setTimeout(() => { if (waiting.delete(id)) done(moveKey(list, rate, steps, speed)); }, 9000);
    waiting.set(id, (out) => { window.clearTimeout(late); done(out); });
    h.postMessage({ id, list, rate, steps, speed });
  });
}
export function tape(c: BaseAudioContext, name: string, steps = 0, speed = 1): Promise<Tape | undefined> {
  const key = `${name}@${steps}@${speed}`;
  let p = tapes.get(key);
  if (p) { tapes.delete(key); tapes.set(key, p); return p; }
  p = (async () => {
    const [m, r] = await Promise.all([index(), fetch(`/audio/${name}.mp3`)]);
    if (!r.ok) throw new Error(name);
    let b = await c.decodeAudioData(await r.arrayBuffer());
    const d = b.getChannelData(0);
    let i = 0;
    while (i < d.length && Math.abs(d[i]!) <= 0.05) i++;
    // Phones put a different bit of silence in front of an MP3
    const off = i < d.length && m[name] !== undefined ? i / b.sampleRate - m[name] : 0;
    if (steps || speed !== 1) {
      const out = await moveFar(Array.from({ length: b.numberOfChannels }, (_, k) => b.getChannelData(k).slice()), b.sampleRate, steps, speed);
      const n = c.createBuffer(out.length, out[0]!.length, b.sampleRate);
      out.forEach((x, k) => n.getChannelData(k).set(x));
      b = n;
    }
    return { b, off: (Math.abs(off) < 0.15 ? off : 0) / speed };
  })().catch(() => { tapes.delete(key); return undefined; });
  tapes.set(key, p);
  // Decoded sound is big, so only the latest stay
  if (tapes.size > 26) tapes.delete(tapes.keys().next().value!);
  return p;
}
/** Where a sung line is kept: which file, and which line of that file. `u` is the second voice of a chorus. */
function sungIn(t: Track, line: number, voice: number, low = false): { name: string; k: number } {
  const m = t.mix;
  if (!m) return { name: `${t.id}-${voice}`, k: line };
  return line < 8 ? { name: `${m.v}-${voice}`, k: line } : line < 12 ? { name: `${m.c}-${voice}${low ? "u" : ""}`, k: line - 8 } : { name: `${m.b}-${voice}`, k: line - 12 };
}
const bandName = (t: Track, beat: BeatId, piece: string) => `b-${t.mix ? familyOf(t.mix) : t.id}-${beat}-${piece}`;
/** Everyone who sings a line, the leaders first. */
function choir(parts: number[][], line: number, chorus: boolean, cast: Singer[]): { who: number[]; all: number[] } {
  const who = parts[line % Math.max(1, parts.length)] ?? [0];
  return { who, all: chorus && cast.length > 1 ? [...who, ...cast.map((_, i) => i).filter((i) => !who.includes(i))].slice(0, 4) : who };
}
/** Every recording a song needs. */
function needs(t: Track, beat: BeatId, cast: Singer[], parts: number[][], list: Section[], opt: { dry?: boolean; voiceless?: boolean }): string[] {
  const names = new Set<string>();
  for (const s of list) {
    if (!opt.dry && t.beats.includes(beat)) names.add(bandName(t, beat, s.tape));
    if (s.line < 0 || opt.voiceless || !cast.length) continue;
    for (let k = 0; k < 4; k++) {
      const { all } = choir(parts, s.line + k, s.kind === "chorus", cast);
      for (const i of all) { const v = cast[i % cast.length]!.voice; names.add(sungIn(t, s.line + k, v).name); if (t.mix && s.kind === "chorus") names.add(sungIn(t, s.line + k, v, true).name); }
    }
  }
  return [...names];
}
/** Get a song ready before it is played, so that changing it while it plays leaves no hole. */
export async function warm(song: string, beat: BeatId, cast: Singer[], parts: number[][], what: What): Promise<void> {
  const c = wake();
  const t = track(song);
  if (c) await Promise.all(needs(t, beat, cast, parts, sections(what, song), {}).map((n) => tape(c, n, t.mix?.key ?? 0, t.mix?.speed ?? 1)));
}

/** The note being sung `at` beats into a line, or the last one before it. */
export function noteAt(t: Track, line: number, at: number): { from: number; len: number } | undefined {
  let q = 0;
  let last: { from: number; len: number } | undefined;
  for (const n of t.lines[line]![1].split(" ")) {
    const [p, len] = n.split("/");
    if (p !== "r" && q / 4 <= at + 0.01) last = { from: q / 4, len: Number(len) / 4 };
    q += Number(len);
  }
  return last;
}
/** A piece of a sung vowel that can go round and round without a seam: it is cut where the wave looks the same again. */
export function ring(d: Float32Array, rate: number, from: number, to: number): Float32Array | undefined {
  const a = Math.max(0, Math.floor(from * rate));
  const fade = Math.floor(rate * 0.012);
  const most = Math.min(Math.floor((to - from) * rate), Math.floor(rate * 0.3), d.length - a - fade * 2);
  const least = Math.floor(rate * 0.05);
  if (most < least + 8) return undefined;
  const win = fade;
  let [best, lag] = [-1, most];
  let e0 = 0;
  for (let i = 0; i < win; i += 2) e0 += d[a + i]! ** 2;
  for (let l = Math.max(least, Math.floor(most * 0.6)); l < most; l++) {
    let [m, e] = [0, 1e-9];
    for (let i = 0; i < win; i += 2) { const v = d[a + l + i]!; m += v * d[a + i]!; e += v * v; }
    const k = m / Math.sqrt(e * (e0 + 1e-9));
    if (k > best) { best = k; lag = l; }
  }
  const out = new Float32Array(lag);
  // Even out the loudness from one end to the other, so it does not pulse
  const loud = (i: number) => { let e = 0; const w = Math.floor(rate * 0.02); for (let j = 0; j < w; j += 2) e += (d[a + Math.min(lag, i) + j - (i > lag / 2 ? w : 0)] ?? 0) ** 2; return Math.sqrt(e / (w / 2)) + 1e-4; };
  const [l0, l1] = [loud(0), loud(lag)];
  const mid = Math.sqrt(l0 * l1);
  const gain = (i: number) => Math.max(0.4, Math.min(2.5, mid / (l0 + ((l1 - l0) * i) / lag)));
  for (let i = 0; i < lag; i++) out[i] = d[a + i]! * gain(i);
  for (let i = 0; i < fade; i++) { const u = i / fade; out[i] = d[a + i]! * gain(0) * u + d[a + lag + i]! * gain(lag) * (1 - u); }
  return out;
}
const DEGREE = [0, 2, 4, 5, 7, 9, 11];
export function chord(key: number, d: number): [number, number, number] {
  const n = (k: number) => key + DEGREE[(d + k) % 7]! + (d + k > 6 ? 12 : 0) - (d > 3 ? 12 : 0);
  return [n(0), n(2), n(4)];
}
export function stop() { now?.stop(); now = undefined; }
/** Who sings each line: `parts[line]` lists singers by their place in `cast`. */
export function play(song: string, beat: BeatId, cast: Singer[], parts: number[][], what: What, opt: { dry?: boolean; from?: number; voiceless?: boolean; voice?: string; live?: boolean } = {}): Player {
  stop();
  const t = track(song);
  const c = wake();
  const list = sections(what, song);
  const length = lengthOf(what, song);
  const spb = 60 / t.bpm;
  const step = spb / 4;
  const [steps, speed] = [t.mix?.key ?? 0, t.mix?.speed ?? 1];
  const [pad, slotLen] = [PAD / speed, 8 * spb + (PAD + TAIL) / speed];
  // Both clocks stand still until the first recordings are here
  let begun = false;
  let start = 0;
  let p0 = 0;
  const live = new Set<AudioScheduledSourceNode>();
  const loaded = new Map<string, Tape>();
  let over = false;
  const out = c?.createGain();
  if (c && out) {
    out.connect(band);
    band.gain.setValueAtTime(opt.dry ? 0.22 : 0.5, c.currentTime);
  }
  // ---- a finger on the voice ----
  type Voice = { g: GainNode; base: number; depth: GainNode; tape: Tape; k: number; out: AudioNode; held?: { n: AudioBufferSourceNode; g: GainNode } };
  let line0: { line: number; at: number; voices: Voice[] } | undefined;
  const shaker = c && (opt.live || opt.voice) ? c.createOscillator() : undefined;
  if (shaker) { shaker.frequency.value = 5.6; shaker.start(); live.add(shaker); }
  const drop = (v: Voice, at: number, back: boolean) => {
    if (!v.held) return;
    v.held.g.gain.setTargetAtTime(0, at, 0.035);
    try { v.held.n.stop(at + 0.3); } catch { /* It had already ended. */ }
    v.held = undefined;
    if (back) v.g.gain.setTargetAtTime(v.base, at, 0.03);
  };
  const bend = (hold: boolean, shake: number, slot: number, at: number) => {
    if (!c || !line0) return;
    for (const v of line0.voices) {
      v.depth.gain.setTargetAtTime((shake / 9) * 0.034, at, 0.06);
      if (!hold) { drop(v, at, true); continue; }
      if (v.held) continue;
      const n = noteAt(t, line0.line, slot / 2);
      if (!n) continue;
      const zero = v.k * slotLen + v.tape.off + pad;
      const body = ring(v.tape.b.getChannelData(0), v.tape.b.sampleRate, zero + (n.from + n.len * 0.3) * spb, zero + (n.from + n.len * 0.75) * spb);
      if (!body) continue;
      const b = c.createBuffer(1, body.length, v.tape.b.sampleRate);
      b.getChannelData(0).set(body);
      const s = c.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const g = c.createGain();
      const go = Math.max(at, line0.at + (n.from + n.len * 0.7) * spb);
      g.gain.setValueAtTime(0, c.currentTime);
      g.gain.setTargetAtTime(v.base, go, 0.03);
      // A long note runs out of breath slowly
      g.gain.setTargetAtTime(v.base * 0.6, go + 1.2, 1.6);
      v.g.gain.setTargetAtTime(0, go, 0.03);
      v.depth.connect(s.playbackRate);
      s.connect(g).connect(v.out);
      s.start(go);
      live.add(s);
      s.onended = () => live.delete(s);
      v.held = { n: s, g };
    }
  };
  const touched = { hold: false, shake: 0 };
  const taken = new Array<number>(LINES * SLOTS).fill(0);
  const sing = (line: number, chorus: boolean, at: number) => {
    for (const v of line0?.voices ?? []) drop(v, at, false);
    line0 = { line, at, voices: [] };
    const { who, all } = choir(parts, line, chorus, cast);
    const used = new Set<number>();
    const low = chorus && !!t.mix;
    // A singer alone sings the second voice too, from both sides
    const rows = all.map((i, k) => ({ i, lead: k < who.length, pan: k < who.length ? 0 : k % 2 ? -0.5 : 0.5, late: 0 }));
    if (low && all.length === who.length) rows.push({ i: who[0]!, lead: false, pan: -0.6, late: 0.011 }, { i: who[0]!, lead: false, pan: 0.6, late: 0.019 });
    rows.forEach(({ i, lead, pan, late: behind }) => {
      const s = cast[i % cast.length];
      if (!s || !c) return;
      const { name, k: slot } = sungIn(t, line, s.voice, low && !lead);
      const own = loaded.get(name);
      if (!own) return;
      // The same recorded voice twice at once would only get louder
      if (!behind) { const kind = s.voice + (lead || !low ? 0 : 10); if (used.has(kind)) return; used.add(kind); }
      const n = c.createBufferSource();
      n.buffer = own.b;
      const g = c.createGain();
      g.gain.value = (lead ? 0.95 : behind ? 0.17 : 0.3) / Math.sqrt(Math.max(1, Math.min(who.length, 3)));
      const f = c.createBiquadFilter();
      f.type = "peaking";
      f.frequency.value = 700 + s.tone * 1900;
      f.Q.value = 0.8;
      f.gain.value = (s.tone * 13) % 1 > 0.5 ? 4 : -4;
      n.connect(g).connect(f);
      if (shaker && !behind) { const depth = c.createGain(); depth.gain.value = 0; shaker.connect(depth).connect(n.playbackRate); line0!.voices.push({ g, base: g.gain.value, depth, tape: own, k: slot, out: f }); }
      if (typeof c.createStereoPanner === "function") { const p = c.createStereoPanner(); p.pan.value = pan; f.connect(p).connect(mouth); } else f.connect(mouth);
      if (s.rough > 0.02) {
        // An unsure singer slides off the note and back
        const curve = new Float32Array(48);
        for (let j = 0; j < 48; j++) curve[j] = 1 + s.rough * 0.045 * (Math.sin(j * 0.55 + line * 1.7 + s.id) * 0.6 + Math.sin(j * 0.23 + s.id * 2) * 0.6);
        n.playbackRate.setValueCurveAtTime(curve, Math.max(c.currentTime, at - pad + 0.01), slotLen - 0.05);
      }
      const late = (s.rough * 0.09 * ((line * 7 + s.id) % 5)) / 5;
      const when = at - pad + late + behind;
      const skip = Math.max(0, c.currentTime - when);
      if (skip < slotLen) { n.start(when + skip, Math.max(0, slot * slotLen + own.off + skip), slotLen - skip); live.add(n); n.onended = () => live.delete(n); }
    });
  };
  let k = Math.floor((opt.from ?? 0) * 4);
  const shift = k * step;
  // ---- the band, from tape ----
  let block: Section | undefined;
  let synth = true;
  const roll = (s: Section) => {
    block = s;
    const x = c && loaded.get(bandName(t, beat, s.tape));
    synth = !x;
    if (!c || !out || !x || opt.dry) { synth = true; return; }
    const [pre, post] = [0.05 / speed, 0.15 / speed];
    const at = start + s.from * spb - shift;
    const end = at + s.bars * 4 * spb;
    const n = c.createBufferSource();
    n.buffer = x.b;
    const g = c.createGain();
    const skip = Math.max(0, c.currentTime + 0.01 - (at - pre));
    const go = at - pre + skip;
    g.gain.setValueAtTime(0, go);
    g.gain.linearRampToValueAtTime(TAPE, go + pre);
    if (s.kind !== "end") { g.gain.setValueAtTime(TAPE, Math.max(end, go + pre)); g.gain.linearRampToValueAtTime(0, Math.max(end, go + pre) + post); }
    n.connect(g).connect(out);
    n.start(go, Math.max(0, x.off + skip));
    live.add(n);
    n.onended = () => { live.delete(n); g.disconnect(); };
  };
  const tick = () => {
    if (!c || !out || !begun) return;
    const until = c.currentTime + 0.75;
    while (start + k * step - shift < until && k / 4 < length) {
      const at = start + k * step - shift;
      const b = k / 4;
      const s = list.filter((x) => b >= x.from).at(-1)!;
      const local = k - s.from * 4;
      const bar = Math.floor(local / 16);
      const st = local % 16;
      if (s !== block) roll(s);
      const deg = (s.kind === "chorus" ? t.c : s.kind === "bridge" ? (t.b ?? t.v) : t.v)[bar % 4]!;
      const ch = chord(t.key - 12 + (t.key > 65 ? -12 : 0), s.kind === "end" ? 0 : deg);
      if (at > c.currentTime - 0.05) {
        const go = Math.max(at, c.currentTime);
        if (!synth) { /* The tape is playing. */ }
        else if (s.kind === "end") { if (st === 0 && bar === 0) BEATS[beat].play(c, { t: go, step, spb, st: 0, bar: 1, bars: 9, ch, big: true, quiet: false }, out); }
        else if (opt.dry) { if (st % 4 === 0) BEATS.piano.play(c, { t: go, step, spb, st: st === 0 ? 0 : st, bar, bars: s.bars, ch, big: false, quiet: true }, out); }
        else BEATS[beat].play(c, { t: go, step, spb, st, bar, bars: s.bars, ch, big: s.kind === "chorus", quiet: s.kind === "intro" }, out);
        if (s.line >= 0 && local % 32 === 0 && !opt.voiceless) { const l = lineAt(what, b, song)!; sing(l.line, l.chorus, at); }
        if (s.line >= 0 && opt.voice && !opt.live && k % 2 === 0) { const l = lineAt(what, b, song)!; const v = voiceAt(opt.voice, l.line, Math.floor(l.at * 2)); bend(v.hold, v.shake, Math.floor(l.at * 2), at); }
      }
      k++;
    }
  };
  const timer = window.setInterval(tick, 90);
  const begin = () => {
    if (over || begun) return;
    begun = true;
    start = (c?.currentTime ?? 0) + 0.18;
    p0 = performance.now() / 1000 + 0.18;
    tick();
  };
  const get = (some: Section[]) => Promise.all(needs(t, beat, cast, parts, some, opt).map((name) => tape(c!, name, steps, speed).then((x) => { if (x) loaded.set(name, x); })));
  if (c) {
    const first = Math.max(0, list.findIndex((x) => x.from + x.bars * 4 > (opt.from ?? 0)));
    void get(list.slice(first, first + 2)).then(() => { begin(); if (!over) void get(list); });
    // On a very slow line the game's own band plays instead
    window.setTimeout(begin, 8000);
  } else begin();
  // A finger is followed much more often than the band is planned
  let slotNow = -1;
  const follow = opt.live ? window.setInterval(() => {
    const b = me.beat();
    const l = b >= 0 ? lineAt(what, b, song) : undefined;
    if (!l || !line0 || !c) return;
    const at = l.line * SLOTS + Math.floor(l.at * 2);
    if (at === slotNow || line0.line !== l.line) return;
    slotNow = at;
    taken[at] = packVoice(touched.hold, touched.shake);
    bend(touched.hold, touched.shake, Math.floor(l.at * 2), c.currentTime + 0.01);
  }, 24) : 0;
  const me: Player = {
    what, length,
    touch: (hold, shake) => { touched.hold = hold; touched.shake = shake; },
    taken: () => voiceText(taken),
    ready: () => begun,
    beat: () => !begun ? shift / spb - 0.3 : (c && c.state === "running" ? c.currentTime - start + shift : performance.now() / 1000 - p0 + shift) / spb,
    stop: () => {
      if (over) return;
      over = true;
      window.clearInterval(timer);
      window.clearInterval(follow);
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
