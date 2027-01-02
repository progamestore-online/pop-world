// Where songs made by a player's own AI assistant wait, and who may send them.
// An assistant is linked to one artist, on that artist's own device or with a code from it. It can never release anything.
import { DurableObject } from "cloudflare:workers";
import { mixOf } from "../web/src/audio/mix.ts";
import type { BeatId } from "../web/src/audio/beats.ts";

export const MOST_WAITING = 20;
const TEN = 10 * 60_000;
export type Waiting = { n: number; song: string; beat: BeatId; by: string; at: number };
export type Ask = { req: string; client: string; host: string };

export class Studio extends DurableObject {
  private sql: SqlStorage;
  private hits = new Map<string, { n: number; t: number }>();
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, ends INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS kv_ends ON kv (ends);
      CREATE TABLE IF NOT EXISTS ask (id TEXT PRIMARY KEY, nonce TEXT NOT NULL, req TEXT NOT NULL, client TEXT NOT NULL, host TEXT NOT NULL, tries INTEGER NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS code (code TEXT PRIMARY KEY, act TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS song (n INTEGER PRIMARY KEY AUTOINCREMENT, act TEXT NOT NULL, song TEXT NOT NULL, beat TEXT NOT NULL, by TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS song_act ON song (act);
    `);
  }
  private all<T>(q: string, ...a: (string | number)[]): T[] { return this.sql.exec(q, ...a).toArray() as T[]; }

  /** True when this has been asked too often, within ten minutes. */
  async busy(what: string, most: number): Promise<boolean> {
    const now = Date.now();
    if (this.hits.size > 5000) this.hits.clear();
    const h = this.hits.get(what);
    if (!h || now - h.t > TEN) { this.hits.set(what, { n: 1, t: now }); return false; }
    return ++h.n > most;
  }

  // A small store with the calls that the sign-in library needs
  async kvGet(k: string): Promise<string | null> { return this.all<{ v: string }>("SELECT v FROM kv WHERE k = ? AND ends > ?", k, Date.now())[0]?.v ?? null; }
  async kvPut(k: string, v: string, ends: number): Promise<void> {
    this.sql.exec("DELETE FROM kv WHERE ends <= ?", Date.now());
    this.sql.exec("INSERT INTO kv (k, v, ends) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, ends = excluded.ends", k, v, ends);
  }
  async kvDelete(k: string): Promise<void> { this.sql.exec("DELETE FROM kv WHERE k = ?", k); }
  async kvList(prefix: string, most: number, after: string): Promise<string[]> {
    return this.all<{ k: string }>("SELECT k FROM kv WHERE substr(k, 1, ?) = ? AND k > ? AND ends > ? ORDER BY k LIMIT ?", prefix.length, prefix, after, Date.now(), most).map((r) => r.k);
  }

  // An assistant asks to be linked, and only the browser that came with it may answer
  async asked(id: string, nonce: string, a: Ask): Promise<void> {
    this.sql.exec("DELETE FROM ask WHERE at < ?", Date.now() - TEN);
    this.sql.exec("INSERT INTO ask (id, nonce, req, client, host, tries, at) VALUES (?, ?, ?, ?, ?, 0, ?)", id, nonce, a.req, a.client, a.host, Date.now());
  }
  async ask(id: string, nonce: string): Promise<Ask | undefined> {
    return nonce ? this.all<Ask>("SELECT req, client, host FROM ask WHERE id = ? AND nonce = ? AND at > ?", id, nonce, Date.now() - TEN)[0] : undefined;
  }
  /** Takes the question away, so it can be answered only once. */
  async answer(id: string, nonce: string): Promise<Ask | undefined> {
    const a = await this.ask(id, nonce);
    if (a) this.sql.exec("DELETE FROM ask WHERE id = ?", id);
    return a;
  }

  // For an artist who lives on another device: a code that works once, for ten minutes
  async newCode(act: string): Promise<string> {
    this.sql.exec("DELETE FROM code WHERE act = ? OR at < ?", act, Date.now() - TEN);
    for (;;) {
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 100_000_000).padStart(8, "0");
      if (this.all("SELECT 1 FROM code WHERE code = ?", code).length) continue;
      this.sql.exec("INSERT INTO code (code, act, at) VALUES (?, ?, ?)", code, act, Date.now());
      return code;
    }
  }
  /** The artist a code stands for. Five wrong codes end the question, and many wrong ones from anywhere stop all codes for a while. */
  async redeem(id: string, nonce: string, code: string): Promise<{ act?: string; over?: boolean }> {
    if (!(await this.ask(id, nonce))) return { over: true };
    if ((this.hits.get("wrong")?.n ?? 0) >= 300 && Date.now() - this.hits.get("wrong")!.t < TEN) return {};
    const act = this.all<{ act: string }>("SELECT act FROM code WHERE code = ? AND at > ?", code, Date.now() - TEN)[0]?.act;
    if (act) { this.sql.exec("DELETE FROM code WHERE code = ?", code); return { act }; }
    await this.busy("wrong", 300);
    this.sql.exec("UPDATE ask SET tries = tries + 1 WHERE id = ?", id);
    this.sql.exec("DELETE FROM ask WHERE id = ? AND tries >= 5", id);
    return { over: !(await this.ask(id, nonce)) };
  }

  // Songs that wait until the player has heard them
  async waiting(act: string): Promise<Waiting[]> {
    return this.all<Waiting>("SELECT n, song, beat, by, at FROM song WHERE act = ? ORDER BY n DESC", act).filter((x) => mixOf(x.song));
  }
  async add(act: string, song: string, beat: string, by: string): Promise<{ n: number; fresh: boolean } | undefined> {
    const had = this.all<{ n: number }>("SELECT n FROM song WHERE act = ? AND song = ? AND beat = ?", act, song, beat)[0];
    if (had) return { n: had.n, fresh: false };
    if (this.all("SELECT 1 FROM song WHERE act = ?", act).length >= MOST_WAITING) return undefined;
    return { n: this.all<{ n: number }>("INSERT INTO song (act, song, beat, by, at) VALUES (?, ?, ?, ?, ?) RETURNING n", act, song, beat, by, Date.now())[0]!.n, fresh: true };
  }
  async take(act: string, n: number): Promise<boolean> { return this.all("DELETE FROM song WHERE act = ? AND n = ? RETURNING n", act, n).length > 0; }
  /** The artist is gone, so are its songs and codes. */
  async forget(act: string): Promise<void> { for (const t of ["song", "code"]) this.sql.exec(`DELETE FROM ${t} WHERE act = ?`, act); }
}
