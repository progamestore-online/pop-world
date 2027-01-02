// One world for everybody: the artists, who follows whom, likes, ready-made comments and reports.
// There is no free writing between players. Every name is checked again here.
import { DurableObject } from "cloudflare:workers";
import { cleanCard, COMMENTS } from "../web/src/game/card.ts";
import { NPCS } from "../web/src/game/others.ts";

const MAX_BODY = 500_000;
const KEEP = 120 * 86_400_000;
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
type Row = { id: string; cid: string; card: string; at: number; plays: number };
type Tally = { followers: number; likes: Record<string, number>; talks: Record<string, number> };
/** One of the invented artists, who live in the game itself. */
const npc = (id: string) => /^npc\d{1,2}$/.test(id) && Number(id.slice(3)) < NPCS;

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
      CREATE TABLE IF NOT EXISTS follow (id TEXT NOT NULL, by TEXT NOT NULL, PRIMARY KEY (id, by));
      CREATE INDEX IF NOT EXISTS follow_by ON follow (by);
      CREATE TABLE IF NOT EXISTS liked (id TEXT NOT NULL, n INTEGER NOT NULL, by TEXT NOT NULL, PRIMARY KEY (id, n, by));
      CREATE INDEX IF NOT EXISTS liked_by ON liked (by);
      CREATE TABLE IF NOT EXISTS talk (id TEXT NOT NULL, n INTEGER NOT NULL, by TEXT NOT NULL, c INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (id, n, by, c));
      CREATE INDEX IF NOT EXISTS talk_by ON talk (by);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    `);
    // Hearts and comments from the first version came from a company. Now they come from its biggest artist, once and for all
    if (!this.all("SELECT v FROM meta WHERE k = 'artists'").length) {
      const first = "(SELECT a.id FROM act a WHERE a.cid = x.cid ORDER BY a.plays DESC, a.id LIMIT 1)";
      this.sql.exec(`INSERT OR IGNORE INTO follow (id, by) SELECT x.id, COALESCE(${first}, x.cid) FROM heart x`);
      this.sql.exec(`INSERT OR IGNORE INTO talk (id, n, by, c, at) SELECT x.id, x.n, ${first}, x.c, 0 FROM say x WHERE ${first} IS NOT NULL`);
      this.sql.exec("INSERT INTO meta (k, v) VALUES ('artists', '1')");
    }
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
  private tally(): Record<string, Tally> {
    const out: Record<string, Tally> = {};
    const at = (id: string) => (out[id] ??= { followers: 0, likes: {}, talks: {} });
    for (const r of this.all<{ id: string; k: number }>("SELECT id, COUNT(*) AS k FROM follow GROUP BY id")) at(r.id).followers = r.k;
    for (const r of this.all<{ id: string; n: number; k: number }>("SELECT id, n, COUNT(*) AS k FROM liked GROUP BY id, n")) at(r.id).likes[r.n] = r.k;
    for (const r of this.all<{ id: string; n: number; k: number }>("SELECT id, n, COUNT(*) AS k FROM talk GROUP BY id, n")) at(r.id).talks[r.n] = r.k;
    return out;
  }
  private drop(id: string) {
    for (const t of ["act", "heart", "say", "report", "follow", "liked", "talk"]) this.sql.exec(`DELETE FROM ${t} WHERE id = ?`, id);
    for (const t of ["follow", "liked", "talk"]) this.sql.exec(`DELETE FROM ${t} WHERE by = ?`, id);
  }
  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.slice(5);
    const me = await this.who(req);
    if (req.method === "GET") {
      if (path === "world") {
        const pick = "SELECT id, cid, card, at, plays FROM act WHERE hidden = 0 ORDER BY";
        const top = this.all<Row>(`${pick} plays DESC LIMIT 60`);
        const seen = new Set(top.map((r) => r.id));
        const late = this.all<Row>(`${pick} at DESC LIMIT 60`).filter((r) => !seen.has(r.id));
        const all = this.tally();
        const none: Tally = { followers: 0, likes: {}, talks: {} };
        const shown = [...top, ...late].map((r) => ({ ...JSON.parse(r.card), gid: r.id, at: r.at, hearts: 0, mine: r.cid === me, ...(all[r.id] ?? none) }));
        return json({ acts: shown, npcs: Object.fromEntries(Object.entries(all).filter(([id]) => npc(id))), artists: this.all<{ n: number }>("SELECT COUNT(*) AS n FROM act WHERE hidden = 0")[0]!.n });
      }
      const wall = /^talk\/([a-z0-9-]{4,40})\/(\d{1,5})$/.exec(path);
      if (wall) {
        const rows = this.all<{ by: string; c: number; card: string; cid: string }>("SELECT t.by, t.c, a.card, a.cid FROM talk t JOIN act a ON a.id = t.by WHERE t.id = ? AND t.n = ? AND a.hidden = 0 ORDER BY t.at DESC, t.by LIMIT 60", wall[1]!, Number(wall[2]));
        return json({ talk: rows.map((r) => ({ by: r.by, c: r.c, name: (JSON.parse(r.card) as { name: string }).name, mine: r.cid === me })) });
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
      const sent = Array.isArray(body.acts) ? body.acts.slice(0, 8) : [];
      const cards = sent.map(cleanCard);
      this.sql.exec("INSERT INTO co (cid, name, at) VALUES (?, ?, ?) ON CONFLICT (cid) DO UPDATE SET at = excluded.at", me, "", now);
      const keep = new Set<string>();
      const refused: string[] = [];
      cards.forEach((c, i) => {
        if (!c) { refused.push(String((sent[i] as { gid?: unknown } | null)?.gid ?? "")); return; }
        const id = `${me}-${c.gid}`;
        keep.add(id);
        this.sql.exec("INSERT INTO act (id, cid, card, plays, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET card = excluded.card, plays = excluded.plays, at = excluded.at", id, me, JSON.stringify(c), Math.max(0, ...c.songs.map((s) => s.now)), now);
        // Whom this artist follows, as their own device has it
        const f = (sent[i] as { follows?: unknown }).follows;
        if (Array.isArray(f)) {
          const want = new Set(f.slice(0, 300).map(String).filter((x) => x !== id && /^[a-z0-9-]{4,40}$/.test(x)));
          for (const x of this.all<{ id: string }>("SELECT id FROM follow WHERE by = ?", id)) if (!want.delete(x.id)) this.sql.exec("DELETE FROM follow WHERE id = ? AND by = ?", x.id, id);
          for (const x of want) if (npc(x) || this.all("SELECT 1 FROM act WHERE id = ?", x).length) this.sql.exec("INSERT OR IGNORE INTO follow (id, by) VALUES (?, ?)", x, id);
        }
      });
      // An artist who is gone from the device is gone for everyone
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
    if (!act && !npc(id)) return json({ error: "gone" }, 404);
    if (path === "like" || path === "talk") {
      // Likes and comments come from one of the sender's own artists
      const by = `${me}-${String(body.by ?? "")}`;
      const n = Number(body.n);
      if (!this.all("SELECT 1 FROM act WHERE id = ? AND cid = ?", by, me).length) return json({ error: "who" }, 403);
      if (!Number.isInteger(n) || n < 1 || n > 99_999) return json({ error: "bad" }, 400);
      if (path === "like") {
        if (body.on) this.sql.exec("INSERT OR IGNORE INTO liked (id, n, by) VALUES (?, ?, ?)", id, n, by); else this.sql.exec("DELETE FROM liked WHERE id = ? AND n = ? AND by = ?", id, n, by);
        return json({ likes: this.all<{ n: number }>("SELECT COUNT(*) AS n FROM liked WHERE id = ? AND n = ?", id, n)[0]!.n });
      }
      const c = Number(body.c);
      if (!Number.isInteger(c) || c < 0 || c >= COMMENTS.length) return json({ error: "bad" }, 400);
      if (body.off) this.sql.exec("DELETE FROM talk WHERE id = ? AND n = ? AND by = ? AND c = ?", id, n, by, c);
      else {
        if (this.all<{ k: number }>("SELECT COUNT(*) AS k FROM talk WHERE id = ? AND n = ? AND by = ?", id, n, by)[0]!.k >= 5) return json({ error: "enough" }, 400);
        this.sql.exec("INSERT OR IGNORE INTO talk (id, n, by, c, at) VALUES (?, ?, ?, ?, ?)", id, n, by, c, now);
      }
      return json({ ok: true });
    }
    if (path === "report") {
      if (!act || act.cid === me) return json({ error: "own" }, 400);
      this.sql.exec("INSERT OR IGNORE INTO report (id, cid) VALUES (?, ?)", id, me);
      if (this.all<{ n: number }>("SELECT COUNT(*) AS n FROM report WHERE id = ?", id)[0]!.n >= 3) this.sql.exec("UPDATE act SET hidden = 1 WHERE id = ?", id);
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }
}
