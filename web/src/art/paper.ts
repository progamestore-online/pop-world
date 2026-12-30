// The paper pinned to everyone's clothes in the survival show: a contestant number and a name.
import type { Stage3 } from "./gl.ts";

const [W, H] = [256, 184];
export function paper(s: Stage3, tag: { n: string; no: number }): string {
  const key = `paper:${tag.no}:${tag.n}`;
  if (s.has(key)) return key;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, W, H);
  x.strokeStyle = "#c9c4d6";
  x.lineWidth = 6;
  x.strokeRect(0, 0, W, H);
  x.fillStyle = "#ff8fb8";
  x.fillRect(0, 0, W, 14);
  x.fillStyle = "#262230";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = "900 84px system-ui, sans-serif";
  x.fillText(String(tag.no).padStart(2, "0"), W / 2, 62);
  // A long name is written smaller, so that it always fits
  let size = 62;
  do x.font = `800 ${size}px system-ui, sans-serif`; while (x.measureText(tag.n).width > W - 24 && (size -= 4) > 20);
  x.fillText(tag.n, W / 2, 138);
  s.picture(key, c);
  return key;
}
