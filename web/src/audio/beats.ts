// The producers' beats: every sound is made here from scratch while the song plays.
export type BeatId = "dance" | "latin" | "afro" | "rock" | "disco" | "piano" | "rnb" | "folk" | "dhol" | "neon";
type Out = AudioNode;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

let hiss: AudioBuffer | undefined;
const plucks = new Map<string, AudioBuffer>();
let crunch: Float32Array<ArrayBuffer> | undefined;
export const forget = () => { hiss = undefined; plucks.clear(); };

function env(c: BaseAudioContext, t: number, peak: number, a: number, d: number, out: Out) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  g.connect(out);
  return g;
}
function osc(c: BaseAudioContext, type: OscillatorType, f: number, t: number, len: number, to: Out, bend = 0, over = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + (over || len * 0.6));
  o.connect(to);
  o.start(t);
  o.stop(t + len + 0.05);
}
function noise(c: BaseAudioContext, t: number, len: number, type: BiquadFilterType, f: number, peak: number, out: Out, q = 1, a = 0.001) {
  if (!hiss || hiss.sampleRate !== c.sampleRate) {
    hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = c.createBufferSource();
  n.buffer = hiss;
  n.loop = true;
  const b = c.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  n.connect(b).connect(env(c, t, peak, a, len, out));
  n.start(t, (t * 7.31) % 0.8);
  n.stop(t + a + len + 0.05);
}
/** A plucked string, worked out once for each note. */
function string(c: BaseAudioContext, m: number, bright: number, long: number) {
  const key = `${m} ${bright} ${long} ${c.sampleRate}`;
  let b = plucks.get(key);
  if (b) return b;
  const n = Math.max(2, Math.round(c.sampleRate / hz(m)));
  b = c.createBuffer(1, Math.floor(c.sampleRate * long), c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const v = (Math.sin(i * 12.9898 + m) * 43758.5453) % 1; last += (v * 2 - Math.sign(v) - last) * bright; d[i] = last; }
  for (let i = n; i < d.length; i++) d[i] = (d[i - n]! * 0.5 + d[i - n + 1 < i ? i - n + 1 : i - n]! * 0.5) * 0.9965;
  const top = d.reduce((a, v) => Math.max(a, Math.abs(v)), 0.001);
  for (let i = 0; i < d.length; i++) d[i] = (d[i]! / top) * Math.min(1, (d.length - i) / 800);
  plucks.set(key, b);
  return b;
}
function pluck(c: BaseAudioContext, t: number, m: number, g: number, out: Out, bright = 0.5, long = 1.1, cut = 0) {
  const n = c.createBufferSource();
  n.buffer = string(c, m, bright, long);
  const v = c.createGain();
  v.gain.setValueAtTime(g, t);
  if (cut) v.gain.setTargetAtTime(0, t + cut, 0.02);
  n.connect(v).connect(out);
  n.start(t);
}
const kick = (c: BaseAudioContext, t: number, g: number, o: Out, deep = 0) => { osc(c, "sine", deep ? 110 : 155, t, deep ? 0.5 : 0.26, env(c, t, g, 0.002, deep ? 0.46 : 0.23, o), deep ? 41 : 46, 0.09); noise(c, t, 0.012, "highpass", 2600, g * 0.22, o); };
const snare = (c: BaseAudioContext, t: number, g: number, o: Out) => { noise(c, t, 0.17, "highpass", 1700, g * 0.5, o); osc(c, "triangle", 215, t, 0.1, env(c, t, g * 0.5, 0.001, 0.1, o), 150); };
const clap = (c: BaseAudioContext, t: number, g: number, o: Out) => { for (const d of [0, 0.011, 0.023]) noise(c, t + d, d > 0.02 ? 0.14 : 0.03, "bandpass", 1500, g * 0.62, o, 0.9); };
const hat = (c: BaseAudioContext, t: number, g: number, o: Out, open = 0) => noise(c, t, open ? 0.2 : 0.035, "highpass", 8600, g, o);
const shaker = (c: BaseAudioContext, t: number, g: number, o: Out) => noise(c, t, 0.05, "bandpass", 6200, g, o, 0.8, 0.018);
const tom = (c: BaseAudioContext, t: number, f: number, g: number, o: Out, len = 0.2) => { osc(c, "sine", f * 1.5, t, len, env(c, t, g, 0.002, len, o), f, 0.05); noise(c, t, 0.02, "bandpass", f * 9, g * 0.3, o); };
const wood = (c: BaseAudioContext, t: number, f: number, g: number, o: Out) => osc(c, "sine", f, t, 0.05, env(c, t, g, 0.001, 0.05, o));
function pad(c: BaseAudioContext, t: number, notes: number[], len: number, g: number, o: Out, cut: number, type: OscillatorType = "sawtooth", a = 0.05) {
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = cut;
  f.connect(o);
  for (const m of notes) for (const d of [-0.07, 0.07]) osc(c, type, hz(m + d), t, len + a, env(c, t, g, a, len, f));
}
function keys(c: BaseAudioContext, t: number, m: number, len: number, g: number, o: Out, electric = false) {
  const f = hz(m);
  if (electric) { osc(c, "sine", f, t, len, env(c, t, g, 0.004, len, o)); osc(c, "sine", f * 2.001, t, len * 0.5, env(c, t, g * 0.25, 0.003, len * 0.5, o)); osc(c, "sine", f * 7, t, 0.12, env(c, t, g * 0.08, 0.002, 0.12, o)); return; }
  osc(c, "triangle", f, t, len, env(c, t, g, 0.003, len, o));
  osc(c, "sine", f * 2.002, t, len * 0.6, env(c, t, g * 0.35, 0.003, len * 0.6, o));
  osc(c, "sine", f * 3.006, t, len * 0.35, env(c, t, g * 0.16, 0.002, len * 0.35, o));
  noise(c, t, 0.012, "bandpass", 2400, g * 0.16, o);
}
function power(c: BaseAudioContext, t: number, root: number, len: number, g: number, o: Out) {
  if (!crunch) { crunch = new Float32Array(512); for (let i = 0; i < 512; i++) crunch[i] = Math.tanh(((i / 255.5) - 1) * 5); }
  const w = c.createWaveShaper();
  w.curve = crunch;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 2600;
  const v = c.createGain();
  v.gain.value = g;
  w.connect(f).connect(v).connect(o);
  for (const m of [root, root + 7, root + 12]) osc(c, "sawtooth", hz(m + 0.03), t, len, env(c, t, 0.26, 0.004, len, w));
}
const bass = (c: BaseAudioContext, t: number, m: number, len: number, g: number, o: Out, type: OscillatorType = "triangle") => { osc(c, type, hz(m), t, len, env(c, t, g, 0.006, len, o)); osc(c, "sine", hz(m), t, len, env(c, t, g * 0.7, 0.006, len, o)); };

/** One sixteenth of a bar. `ch` is the chord as notes, `st` runs 0 to 15, `big` is the chorus, `quiet` the start and the end. */
export type Tick = { t: number; step: number; spb: number; st: number; bar: number; bars: number; ch: [number, number, number]; big: boolean; quiet: boolean };
const in_ = (p: string, st: number) => p[st] === "x";
type Beat = (c: BaseAudioContext, k: Tick, o: Out) => void;
const up = ([a, b, d]: number[]) => [a! + 12, b! + 12, d! + 12, a! + 24];
const fill = (c: BaseAudioContext, k: Tick, o: Out) => { if (k.bar === k.bars - 1 && k.st >= 12 && !k.quiet) snare(c, k.t, 0.35 + (k.st - 12) * 0.12, o); };

export const BEATS: Record<BeatId, { name: string; by: string; line: string; play: Beat }> = {
  dance: { name: "Night Bus", by: "Lumo", line: "Four big kicks and a bouncy bass", play(c, k, o) {
    const { t, st, ch, step, spb } = k;
    if (!k.quiet && st % 4 === 0) kick(c, t, 0.9, o);
    if (!k.quiet && st % 8 === 4) clap(c, t, k.big ? 0.55 : 0.35, o);
    if (st % 4 === 2) hat(c, t, 0.13, o, 1); else if (k.big) hat(c, t, 0.05, o);
    if (st === 0) pad(c, t, ch.map((m) => m + 0), spb * 3.8, k.big ? 0.03 : 0.022, o, k.big ? 2600 : 1100);
    if (!k.quiet && st % 4 === 2) bass(c, t, ch[0] - 24, step * 1.7, 0.4, o);
    if (k.big && in_("x..x..x.x..x..x.", st)) pluck(c, t, up(ch)[(st >> 1) % 4]!, 0.13, o, 0.9, 0.7);
    if (!k.big && in_("x...x.....x.....", st)) keys(c, t, up(ch)[(st >> 2) % 3]!, 0.4, 0.09, o);
    fill(c, k, o);
  } },
  latin: { name: "Mango Street", by: "Duo Tres", line: "A swaying beat you can't sit still to", play(c, k, o) {
    const { t, st, ch, step, spb } = k;
    if (!k.quiet && st % 4 === 0) kick(c, t, 0.85, o);
    if (!k.quiet && in_("...x..x....x..x.", st)) snare(c, t, 0.42, o);
    if (st % 2 === 0) shaker(c, t, st % 4 ? 0.06 : 0.1, o);
    if (k.big && in_("x..x..x...x.x...", st)) wood(c, t, 1900, 0.14, o);
    if (!k.quiet && in_("x..x..x.x..x..x.", st)) bass(c, t, ch[0] - 24 + (st === 6 || st === 14 ? 7 : 0), step * 2, 0.4, o);
    if (in_("x..x..x...x...x.", st)) for (const m of ch) pluck(c, t, m + 12, k.big ? 0.1 : 0.075, o, 0.55, 0.8);
    if (k.big && in_("x..x..x.........", st)) pad(c, t, [ch[0] + 12, ch[2] + 12], step * 1.6, 0.045, o, 3200, "sawtooth", 0.01);
    if (st === 0) pad(c, t, ch, spb * 3.8, 0.012, o, 900);
    fill(c, k, o);
  } },
  afro: { name: "Sunday Market", by: "Kofi & June", line: "Warm drums that roll and answer each other", play(c, k, o) {
    const { t, st, ch, step, spb } = k;
    if (!k.quiet && in_("x.....x...x.....", st)) kick(c, t, 0.85, o);
    if (!k.quiet && in_("...x..x...x.x...", st)) wood(c, t, 900, 0.3, o);
    if (!k.quiet && st === 12) snare(c, t, 0.4, o);
    if (st % 2 === 0) shaker(c, t, st % 4 === 2 ? 0.12 : 0.06, o);
    if (!k.quiet && in_("..x..x...x..x.xx", st)) tom(c, t, [180, 220, 150, 200][st % 4]!, 0.24, o, 0.14);
    if (!k.quiet && in_("x..x....x..x....", st)) tom(c, t, hz(ch[0] - 24), 0.5, o, step * 3);
    if (in_("x..x..x..x..x...", st)) pluck(c, t, up(ch)[[0, 2, 1, 3, 2][[0, 3, 6, 9, 12].indexOf(st)]!]!, 0.17, o, 0.75, 0.9);
    if (st === 0) pad(c, t, ch, spb * 3.8, k.big ? 0.02 : 0.012, o, 1500, "triangle");
    if (k.big && in_("....x.......x...", st)) pad(c, t, ch.map((m) => m + 12), step * 2, 0.03, o, 2800, "sawtooth", 0.01);
  } },
  rock: { name: "Garage Door", by: "Annika Loud", line: "Real drums and noisy guitars", play(c, k, o) {
    const { t, st, ch, step } = k;
    if (!k.quiet && in_(k.big ? "x.x...x.x.x....." : "x.....x.x.......", st)) kick(c, t, 0.9, o);
    if (!k.quiet && st % 8 === 4) snare(c, t, 0.8, o);
    if (k.big ? st % 4 === 0 : st % 2 === 0) hat(c, t, k.big ? 0.17 : 0.09, o, k.big ? 1 : 0);
    if (k.big && k.bar % 4 === 0 && st === 0) noise(c, t, 1.4, "highpass", 5000, 0.2, o);
    if (st % 2 === 0 && !k.quiet) bass(c, t, ch[0] - 24, step * 1.8, 0.3, o, "sawtooth");
    if (k.big ? in_("x..x..x.x..x..x.", st) : st % 2 === 0) power(c, t, ch[0] - 12, k.big ? step * 2.8 : step * 1.1, k.big ? 0.11 : 0.05, o);
    if (k.quiet && st % 4 === 0) for (const m of ch) pluck(c, t, m, 0.12, o, 0.8, 1);
    fill(c, k, o);
  } },
  disco: { name: "Gold Shoes", by: "Marguerite", line: "Funky guitar, strings and a walking bass", play(c, k, o) {
    const { t, st, ch, step, spb } = k;
    if (!k.quiet && st % 4 === 0) kick(c, t, 0.8, o);
    if (!k.quiet && st % 8 === 4) { snare(c, t, 0.45, o); clap(c, t, 0.3, o); }
    hat(c, t, st % 4 === 2 ? 0.14 : 0.05, o, st % 4 === 2 ? 1 : 0);
    if (!k.quiet && st % 2 === 0) bass(c, t, ch[0] - 24 + (st % 4 === 2 ? 12 : 0) + (st === 12 ? -5 + 12 : 0), step * 1.5, 0.34, o);
    if (in_("..x..x.x..x..xx.", st)) for (const m of ch) pluck(c, t, m + 12, 0.075, o, 0.95, 0.5, 0.05);
    if (k.big && st === 0) pad(c, t, [ch[0] + 12, ch[1] + 12, ch[2] + 12], spb * 3.6, 0.022, o, 3600, "sawtooth", 0.16);
    if (k.big && k.bar % 2 && st >= 8 && st % 2 === 0) pad(c, t, [ch[0] + 24 - (st - 8)], step * 1.8, 0.03, o, 4200, "sawtooth", 0.02);
    fill(c, k, o);
  } },
  piano: { name: "Window Seat", by: "Ines Alder", line: "Just a piano, then strings in the chorus", play(c, k, o) {
    const { t, st, ch, spb } = k;
    const roll = [0, 1, 2, 3, 2, 1, 2, 3];
    if (st % 2 === 0) keys(c, t, up(ch)[roll[st / 2]!]! - (k.big ? 0 : 0), spb * 1.4, st % 8 ? 0.09 : 0.13, o);
    if (st === 0) { keys(c, t, ch[0] - 12, spb * 3.4, 0.22, o); keys(c, t, ch[0] - 24, spb * 3.4, 0.14, o); }
    if (k.big && st === 0) pad(c, t, [ch[0], ch[2], ch[1] + 12], spb * 3.8, 0.022, o, 2200, "sawtooth", 0.35);
    if (k.big && st % 8 === 0) kick(c, t, 0.45, o, 1);
    if (k.big && st === 8) snare(c, t, 0.2, o);
    if (k.big && st % 4 === 2) shaker(c, t, 0.06, o);
  } },
  rnb: { name: "Late Lights", by: "Sable", line: "Slow, smooth and a very deep bass", play(c, k, o) {
    const { step, spb, st, ch } = k;
    const t = k.t + (st % 2 ? step * 0.28 : 0);
    if (!k.quiet && in_("x......x..x.....", st)) kick(c, t, 0.85, o, 1);
    if (!k.quiet && st === 8) { clap(c, t, 0.5, o); snare(c, t, 0.2, o); }
    if (!k.quiet && (st % 2 === 0 || (k.bar % 2 && st > 11))) hat(c, t, st % 4 ? 0.07 : 0.1, o);
    if (!k.quiet && in_("x......x..x.....", st)) bass(c, t, ch[0] - 24, step * 5, 0.42, o, "sine");
    if (in_("x.....x.........", st)) for (const m of [...ch, ch[2] + 3 + (ch[1] - ch[0] === 3 ? 0 : 1)]) keys(c, t + Math.random() * 0.012, m + 12, spb * 1.9, 0.055, o, true);
    if (k.big && in_("....x..x....x.x.", st)) keys(c, t, up(ch)[(st * 3) % 4]! + 12, 0.5, 0.05, o, true);
    if (k.big && st === 0) pad(c, t, ch, spb * 3.8, 0.018, o, 1300, "sawtooth", 0.3);
  } },
  folk: { name: "Wool Socks", by: "Tomas & Bea", line: "Strummed guitar, stomps and claps", play(c, k, o) {
    const { t, st, ch } = k;
    if (!k.quiet && st % 8 === 0) { kick(c, t, 0.8, o); tom(c, t, 80, 0.3, o); }
    if (!k.quiet && st % 8 === 4) clap(c, t, k.big ? 0.65 : 0.35, o);
    if (k.big && st % 2 === 0) shaker(c, t, st % 4 ? 0.1 : 0.06, o);
    if (in_("x...x.x...x.x.x.", st)) [ch[0] - 12, ch[2] - 12, ch[0], ch[1], ch[2], ch[0] + 12].forEach((m, i, a) => { const j = st % 4 === 2 ? a.length - 1 - i : i; pluck(c, t + j * 0.011, m, 0.11, o, 0.62, 1.3); });
    if (!k.quiet && st % 8 === 0) bass(c, t, ch[0] - 24 + (st ? 7 : 0), 0.4, 0.3, o);
    if (k.big && in_("x.x.x...x.x.x.x.", st)) pluck(c, t, up(ch)[[0, 1, 2, 0, 3, 2, 1, 2][st / 2]!]!, 0.13, o, 0.95, 0.6);
  } },
  dhol: { name: "Wedding Street", by: "Harpreet Sky", line: "Huge rolling drums and one bright string", play(c, k, o) {
    const { step, st, ch, spb } = k;
    const t = k.t + (st % 4 === 3 ? step * 0.2 : 0);
    if (!k.quiet && in_("x..x..x.x..x..x.", st)) tom(c, t, 72, 0.75, o, 0.3);
    if (in_("..xx.xx...xx.xx.", st)) { tom(c, t, 330, 0.26, o, 0.07); noise(c, t, 0.03, "bandpass", 3200, 0.2, o); }
    if (!k.quiet && st % 8 === 4) clap(c, t, 0.5, o);
    if (!k.quiet && st % 4 === 0) kick(c, t, 0.5, o);
    if (in_("x.xxx.x.x.xxx.x.", st)) pluck(c, t, ch[0] + 24 + (st % 8 === 4 ? 3 : st % 8 === 6 ? 2 : 0), k.big ? 0.15 : 0.1, o, 1, 0.5);
    if (!k.quiet && in_("x.....x.x.....x.", st)) bass(c, t, ch[0] - 24, step * 2.4, 0.4, o);
    if (st === 0) pad(c, t, [ch[0], ch[2]], spb * 3.8, k.big ? 0.024 : 0.014, o, 1400);
    if (k.big && in_("x...x...x.x.x...", st)) pad(c, t, [ch[0] + 12, ch[2] + 12], step * 1.6, 0.04, o, 3000, "sawtooth", 0.01);
  } },
  neon: { name: "Arcade 1989", by: "Viktor Volt", line: "Shiny old synths racing along", play(c, k, o) {
    const { t, st, ch, step, spb } = k;
    if (!k.quiet && st % 8 === 0) kick(c, t, 0.9, o);
    if (!k.quiet && st % 8 === 4) { snare(c, t, 0.7, o); noise(c, t, 0.32, "bandpass", 1800, 0.16, o, 0.6); }
    if (st % 2 === 0) hat(c, t, 0.08, o);
    if (!k.quiet) osc(c, "sawtooth", hz(ch[0] - 24 + (st % 4 === 2 ? 12 : 0)), t, step, env(c, t, 0.13, 0.004, step * 0.9, o));
    if (st === 0) pad(c, t, ch, spb * 3.8, k.big ? 0.03 : 0.02, o, k.big ? 2400 : 1200, "sawtooth", 0.08);
    if (k.big || k.quiet) osc(c, "square", hz(up(ch)[[0, 1, 2, 3, 2, 1][st % 6]!]!), t, 0.1, env(c, t, 0.03, 0.003, 0.11, o));
    fill(c, k, o);
  } },
};
