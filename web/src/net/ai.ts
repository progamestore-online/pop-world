// Songs that the player's own AI assistant made for their artist, and the links between the two.
import type { BeatId } from "../audio/beats.ts";

export type AiSong = { n: number; song: string; beat: BeatId; by: string; at: number };
export type AiLink = { id: string; client: string; at: number };
export type Ai = { gid: string; songs: AiSong[]; links: AiLink[] };
export const noAi: Ai = { gid: "", songs: [], links: [] };
async function call<T>(path: string, key: string, body?: unknown): Promise<{ ok: boolean; status: number; v: T }> {
  const h: Record<string, string> = key ? { "x-key": key } : {};
  const r = await fetch(`/api/ai/${path}`, body === undefined ? { headers: h } : { method: "POST", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, v: (await r.json().catch(() => ({}))) as T };
}
export const aiOf = async (key: string, gid: string): Promise<Ai | undefined> => { try { const r = await call<Omit<Ai, "gid">>(`songs?gid=${gid}`, key); return r.ok ? { gid, ...r.v } : undefined; } catch { return undefined; } };
export const takeAi = (key: string, gid: string, n: number) => call("take", key, { gid, n }).then((r) => r.ok).catch(() => false);
export const unlinkAi = (key: string, gid: string, link: string) => call("unlink", key, { gid, link }).then((r) => r.ok).catch(() => false);
export const forgetAi = (key: string, gid: string) => call("forget", key, { gid }).then((r) => r.ok).catch(() => false);
export const codeAi = (key: string, gid: string) => call<{ code?: string }>("code", key, { gid }).then((r) => r.v.code).catch(() => undefined);
// The question an assistant brought along
export const askedAi = (r: string) => call<{ client: string; host: string }>(`ask?r=${encodeURIComponent(r)}`, "").then((x) => (x.ok ? x.v : undefined)).catch(() => undefined);
export const answerAi = (key: string, yes: boolean, body: { r: string; gid?: string; code?: string }) => call<{ to?: string; error?: string }>(yes ? "allow" : "no", key, body).then((x) => x.v).catch((): { to?: string; error?: string } => ({ error: "net" }));
