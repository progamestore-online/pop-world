import { shift } from "./stretch.ts";
type Job = { id: number; list: Float32Array[]; rate: number; steps: number; speed: number };
self.onmessage = (e: MessageEvent<Job>) => {
  const { id, list, rate, steps, speed } = e.data;
  const out = shift(list, rate, steps, speed);
  (self as unknown as Worker).postMessage({ id, out }, out.map((d) => d.buffer as ArrayBuffer));
};
