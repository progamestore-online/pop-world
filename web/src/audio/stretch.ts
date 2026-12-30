// Moves a recording to another key and another speed without making it sound like a mouse or a giant.

/** Longer or shorter by `r` at the same key: short pieces are laid over each other where their waves fit best. */
export function stretch(list: Float32Array[], rate: number, r: number): Float32Array[] {
  if (Math.abs(r - 1) < 0.002) return list;
  const N = Math.floor((0.074 * rate) / 2) * 2;
  const H = N / 2;
  const L = Math.floor(0.014 * rate);
  const len = list[0]!.length;
  const n = Math.floor(len * r);
  const pad = L + H;
  const size = len + pad + N + 2 * L + H;
  const x = list.map((d) => { const y = new Float32Array(size); y.set(d, pad); return y; });
  const m = new Float32Array(size);
  for (const d of x) for (let i = 0; i < size; i++) m[i]! += d[i]! / x.length;
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const out = list.map(() => new Float32Array(n + N + H));
  // Listening to every third sample at every sixth place is enough to find the best fit
  const [thin, hop] = [Math.max(1, Math.round((3 * rate) / 44100)), Math.max(1, Math.round((6 * rate) / 44100))];
  let prev = -1;
  for (let k = 0; k <= Math.floor(n / H); k++) {
    let at = Math.floor((k * H) / r) + L;
    if (at + L + N >= size) break;
    if (prev >= 0) {
      const want = prev + H;
      let [best, found] = [-Infinity, 0];
      for (let j = 0; j < 2 * L; j += hop) {
        const from = at - L + j;
        let [dot, e] = [0, 1e-9];
        for (let i = 0; i < N; i += thin) { const v = m[from + i]!; dot += v * (m[want + i] ?? 0); e += v * v; }
        const fit = dot / Math.sqrt(e);
        if (fit > best) { best = fit; found = j; }
      }
      at += found - L;
    }
    out.forEach((o, c) => { const d = x[c]!; const to = k * H; for (let i = 0; i < N; i++) o[to + i]! += d[at + i]! * win[i]!; });
    prev = at;
  }
  return out.map((o) => o.slice(H, H + n));
}
/** Played faster by `k`, which also lifts the key. */
export function resample(d: Float32Array, k: number): Float32Array {
  if (Math.abs(k - 1) < 1e-4) return d;
  const n = Math.round(d.length / k);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * k;
    const j = Math.floor(p);
    const u = p - j;
    const [a, b, c, e] = [d[j - 1] ?? 0, d[j] ?? 0, d[j + 1] ?? 0, d[j + 2] ?? 0];
    out[i] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a)));
  }
  return out;
}
export function shift(list: Float32Array[], rate: number, steps: number, speed: number): Float32Array[] {
  const k = 2 ** (steps / 12);
  return stretch(list.map((d) => resample(d, k)), rate, k / speed);
}
