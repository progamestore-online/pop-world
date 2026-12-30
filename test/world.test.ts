import { DatabaseSync } from "node:sqlite";
import { expect, test, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(public ctx: unknown, public env: unknown) {} } }));
const { World } = await import("../src/world.ts");
import { cardOf } from "../web/src/game/card.ts";
import { begin, sign } from "../web/src/game/state.ts";
import { outfit } from "../web/src/game/clothes.ts";
import { talent } from "../web/src/game/people.ts";

function world(db = new DatabaseSync(":memory:")) {
  const sql = { exec: (q: string, ...a: (string | number)[]) => {
    if (!a.length && q.includes(";")) { db.exec(q); return { toArray: () => [] }; }
    const p = db.prepare(q);
    const rows = p.all(...a);
    return { toArray: () => rows };
  } };
  const w = new World({ storage: { sql } } as never, {});
  let ip = 0;
  const call = async (path: string, key: string, body?: unknown) => {
    const r = await w.fetch(new Request(`https://x.test/api/${path}`, { method: body ? "POST" : "GET", headers: { "x-key": key, "cf-connecting-ip": `${ip++}` }, body: body ? JSON.stringify(body) : undefined }));
    return { status: r.status, ...((await r.json()) as Record<string, any>) };
  };
  return { db, call };
}
const K = (c: string) => c.repeat(32);
function artist(gid: string, name: string, follows: string[] = []) {
  const a = sign("star", [4321]);
  Object.assign(a, { gid, name, named: true, fits: [outfit(talent(4321), 0, 1, 0, 1, false)] });
  const s = begin(a, 1);
  a.posts = [{ n: 1, k: "hello", s: "", r: 0, w: 1 }];
  return { ...cardOf(s.act), follows };
}
test("follows, likes and comments come from an artist and are seen by everyone", async () => {
  const { call } = world();
  expect((await call("share", K("a"), { acts: [artist("aaa1", "Blue Kite")] })).status).toBe(200);
  const seen = await call("world", K("b"));
  const id = seen.acts[0].gid as string;
  expect(seen.acts[0].mine).toBe(false);
  await call("share", K("b"), { acts: [artist("bbb1", "Neon Meadow", [id, "npc3", "nobody-here", "npc99"])] });
  expect((await call("like", K("b"), { by: "bbb1", id, n: 1, on: true })).likes).toBe(1);
  expect((await call("like", K("b"), { by: "bbb1", id, n: 1, on: true })).likes).toBe(1);
  await call("talk", K("b"), { by: "bbb1", id, n: 1, c: 5 });
  await call("like", K("b"), { by: "bbb1", id: "npc3", n: 2, on: true });
  // Nobody can like or talk in another player's name, or say something that isn't on the list
  expect((await call("like", K("c"), { by: "bbb1", id, n: 1, on: true })).status).toBe(403);
  expect((await call("talk", K("b"), { by: "bbb1", id, n: 1, c: "hello" })).status).toBe(400);
  expect((await call("talk", K("b"), { by: "bbb1", id, n: 1, c: 9999 })).status).toBe(400);
  const w = await call("world", K("a"));
  const me = w.acts.find((c: { gid: string }) => c.gid === id);
  expect(me).toMatchObject({ followers: 1, likes: { 1: 1 }, talks: { 1: 1 }, mine: true });
  expect(w.npcs.npc3).toMatchObject({ followers: 1, likes: { 2: 1 } });
  expect(w.npcs.npc99).toBeUndefined();
  expect((await call(`talk/${id}/1`, K("a"))).talk).toMatchObject([{ c: 5, name: "Neon Meadow", mine: false }]);
  // Unfollow, take back, and leave
  await call("share", K("b"), { acts: [artist("bbb1", "Neon Meadow", ["npc3"])] });
  expect((await call("like", K("b"), { by: "bbb1", id, n: 1, on: false })).likes).toBe(0);
  expect((await call("world", K("a"))).acts.find((c: { gid: string }) => c.gid === id).followers).toBe(0);
  await call("leave", K("b"), {});
  expect((await call(`talk/${id}/1`, K("a"))).talk).toEqual([]);
  expect((await call("world", K("a"))).artists).toBe(1);
});
test("hearts and comments from the first version move to the company's biggest artist, once", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE act (id TEXT PRIMARY KEY, cid TEXT NOT NULL, card TEXT NOT NULL, plays INTEGER NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0); CREATE TABLE heart (id TEXT NOT NULL, cid TEXT NOT NULL, PRIMARY KEY (id, cid)); CREATE TABLE say (id TEXT NOT NULL, n INTEGER NOT NULL, cid TEXT NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (id, n, cid));");
  const { gid: _, ...card } = artist("zzz1", "Old Card") as Record<string, unknown>;
  delete card.spread;
  const put = db.prepare("INSERT INTO act (id, cid, card, plays, at) VALUES (?, ?, ?, ?, 1)");
  put.run("one-small", "one", JSON.stringify(card), 5); put.run("one-big", "one", JSON.stringify(card), 900); put.run("two-act", "two", JSON.stringify(card), 7);
  db.exec("INSERT INTO heart VALUES ('two-act', 'one'), ('one-big', 'gone'); INSERT INTO say VALUES ('two-act', 3, 'one', 12), ('two-act', 3, 'gone', 1);");
  const { call } = world(db);
  const again = world(db);
  const w = await call("world", K("a"));
  expect(w.acts).toHaveLength(3);
  expect(w.acts.find((c: { gid: string }) => c.gid === "two-act")).toMatchObject({ followers: 1, talks: { 3: 1 } });
  expect((await again.call("talk/two-act/3", K("a"))).talk).toMatchObject([{ by: "one-big", c: 12 }]);
  expect(db.prepare("SELECT COUNT(*) AS n FROM heart").get()).toMatchObject({ n: 2 });
});
