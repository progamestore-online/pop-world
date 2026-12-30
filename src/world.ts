// One world for everybody: companies, their acts, hearts, ready-made comments and reports.
// There is no free writing between players. Every name is checked again here.
import { DurableObject } from "cloudflare:workers";
import { cleanCard, COMMENTS } from "../web/src/game/card.ts";
import { companyWord } from "../web/src/game/safe.ts";

const MAX_BODY = 60_000;
const KEEP = 120 * 86_400_000;
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
type Row = { id: string; cid: string; card: string; at: number; plays: number; name: string; hearts: number };

export class World extends DurableObject {
  private hits = new Map<string, { n: number; t: number }>();
  private sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS co (cid TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS act (id TEXT PRIMARY KEY, cid TEXT NOT NULL, card TEXT NOT NULL, plays INTEGER NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS act_at ON act (at);
      CREATE INDEX IF NOT EXISTS act_plays ON act (plays);
      CREATE INDEX IF NOT EXISTS act_cid ON act (cid);
      CREATE TABLE IF NOT EXISTS heart (id TEXT NOT NULL, cid TEXT NOT NULL, PRIMARY KEY (id, cid));
      CREATE TABLE IF NOT EXISTS say (id TEXT NOT NULL, n INTEGER NOT NULL, cid TEXT NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (id, n, cid));
      CREATE TABLE IF NOT EXISTS report (id TEXT NOT NULL, cid TEXT NOT NULL, PRIMARY KEY (id, cid));
    `);
  }
  private all<T>(q: string, ...a: (string | number)[]): T[] { return this.sql.exec(q, ...a).toArray() as T[]; }
  /** Who is asking. The key stays on their device, and only a one-way mark of it is kept. */
  private async who(req: Request): Promise<string> {
    const key = req.headers.get("x-key") ?? "";
    if (!/^[0-9a-f]{32}$/.test(key)) return "";
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`pop-world ${key}`)));
    return [...d.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  private busy(ip: string): boolean {
    const now = Date.now();
    if (this.hits.size > 5000) this.hits.clear();
    const h = this.hits.get(ip);
    if (!h || now - h.t > 60_000) { this.hits.set(ip, { n: 1, t: now }); return false; }
    return ++h.n > 120;
  }
  private shown(rows: Row[], me: string) {
    return rows.map((r) => ({ ...JSON.parse(r.card), gid: r.id, company: r.name, hearts: r.hearts, at: r.at, mine: r.cid === me }));
  }
  private drop(id: string) { for (const t of ["act", "heart", "say", "report"]) this.sql.exec(`DELETE FROM ${t} WHERE id = ?`, id); }
  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.slice(5);
    const me = await this.who(req);
    const pick = "SELECT a.id, a.cid, a.card, a.at, a.plays, c.name, (SELECT COUNT(*) FROM heart h WHERE h.id = a.id) AS hearts FROM act a JOIN co c ON c.cid = a.cid";
    if (req.method === "GET") {
      if (path === "world") {
        const top = this.all<Row>(`${pick} WHERE a.hidden = 0 ORDER BY a.plays DESC LIMIT 60`);
        const late = this.all<Row>(`${pick} WHERE a.hidden = 0 ORDER BY a.at DESC LIMIT 60`);
        const seen = new Set(top.map((r) => r.id));
        return json({ acts: this.shown([...top, ...late.filter((r) => !seen.has(r.id))], me), liked: me ? this.all<{ id: string }>("SELECT id FROM heart WHERE cid = ?", me).map((r) => r.id) : [], companies: this.all<{ n: number }>("SELECT COUNT(*) AS n FROM co")[0]!.n });
      }
      const say = /^say\/([a-z0-9-]{5,40})$/.exec(path);
      if (say) {
        const out: Record<string, number[]> = {};
        for (const r of this.all<{ n: number; c: number; k: number }>("SELECT n, c, COUNT(*) AS k FROM say WHERE id = ? GROUP BY n, c", say[1]!)) (out[r.n] ??= COMMENTS.map(() => 0))[r.c] = r.k;
        return json({ said: out });
      }
      return json({ error: "not found" }, 404);
    }
    if (req.method !== "POST") return json({ error: "no" }, 405);
    if (!me) return json({ error: "no key" }, 401);
    if (this.busy(req.headers.get("cf-connecting-ip") ?? "local")) return json({ error: "Too fast. Wait a minute." }, 429);
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: "too big" }, 413);
    let body: Record<string, unknown>;
    try { const v = JSON.parse(text) as unknown; if (!v || typeof v !== "object") throw new Error(); body = v as Record<string, unknown>; } catch { return json({ error: "bad" }, 400); }
    const now = Date.now();
    if (path === "share") {
      const word = companyWord(String(body.company ?? ""));
      if (!word.ok) return json({ error: word.why }, 400);
      const sent = Array.isArray(body.acts) ? body.acts.slice(0, 6) : [];
      const cards = sent.map(cleanCard);
      this.sql.exec("INSERT INTO co (cid, name, at) VALUES (?, ?, ?) ON CONFLICT (cid) DO UPDATE SET name = excluded.name, at = excluded.at", me, word.name, now);
      const keep = new Set<string>();
      const refused: string[] = [];
      cards.forEach((c, i) => {
        if (!c) { refused.push(String((sent[i] as { gid?: unknown } | null)?.gid ?? "")); return; }
        const id = `${me}-${c.gid}`;
        keep.add(id);
        this.sql.exec("INSERT INTO act (id, cid, card, plays, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET card = excluded.card, plays = excluded.plays, at = excluded.at", id, me, JSON.stringify(c), Math.max(0, ...c.songs.map((s) => s.now)), now);
      });
      // An act that is gone from the company is gone for everyone
      for (const r of this.all<{ id: string }>("SELECT id FROM act WHERE cid = ?", me)) if (!keep.has(r.id)) this.drop(r.id);
      for (const r of this.all<{ id: string }>("SELECT id FROM act WHERE at < ? LIMIT 20", now - KEEP)) this.drop(r.id);
      return json({ me, refused });
    }
    if (path === "leave") {
      for (const r of this.all<{ id: string }>("SELECT id FROM act WHERE cid = ?", me)) this.drop(r.id);
      for (const t of ["co", "heart", "say", "report"]) this.sql.exec(`DELETE FROM ${t} WHERE cid = ?`, me);
      return json({ ok: true });
    }
    const id = String(body.id ?? "");
    const act = this.all<{ cid: string }>("SELECT cid FROM act WHERE id = ?", id)[0];
    if (!act) return json({ error: "gone" }, 404);
    if (path === "heart") {
      if (act.cid === me) return json({ error: "own" }, 400);
      if (body.on) this.sql.exec("INSERT OR IGNORE INTO heart (id, cid) VALUES (?, ?)", id, me); else this.sql.exec("DELETE FROM heart WHERE id = ? AND cid = ?", id, me);
      return json({ hearts: this.all<{ n: number }>("SELECT COUNT(*) AS n FROM heart WHERE id = ?", id)[0]!.n });
    }
    if (path === "say") {
      const [n, c] = [Number(body.n), Number(body.c)];
      if (!Number.isInteger(n) || n < 1 || n > 99_999 || !Number.isInteger(c) || c < 0 || c >= COMMENTS.length) return json({ error: "bad" }, 400);
      this.sql.exec("INSERT INTO say (id, n, cid, c) VALUES (?, ?, ?, ?) ON CONFLICT (id, n, cid) DO UPDATE SET c = excluded.c", id, n, me, c);
      return json({ ok: true });
    }
    if (path === "report") {
      if (act.cid === me) return json({ error: "own" }, 400);
      this.sql.exec("INSERT OR IGNORE INTO report (id, cid) VALUES (?, ?)", id, me);
      if (this.all<{ n: number }>("SELECT COUNT(*) AS n FROM report WHERE id = ?", id)[0]!.n >= 3) this.sql.exec("UPDATE act SET hidden = 1 WHERE id = ?", id);
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }
}
