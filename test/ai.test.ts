import { DatabaseSync } from "node:sqlite";
import { expect, test, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(public ctx: unknown, public env: unknown) {} } }));
const { Studio, MOST_WAITING } = await import("../src/studio.ts");
const { mcp, TOOLS } = await import("../src/mcp.ts");
import { mixOf } from "../web/src/audio/mix.ts";

function studio() {
  const db = new DatabaseSync(":memory:");
  const sql = { exec: (q: string, ...a: (string | number)[]) => {
    if (!a.length && q.includes(";")) { db.exec(q); return { toArray: () => [] }; }
    const rows = db.prepare(q).all(...a);
    return { toArray: () => rows };
  } };
  return new Studio({ storage: { sql } } as never, {});
}
const me = { act: "0123456789abcdef-aaa1", client: "Claude" };
function talkTo(s = studio(), who = me) {
  const card = async () => ({ name: "Blue Kite", style: "star", fans: 1200, songs: [] }) as never;
  const ask = async (method: string, params?: unknown) => (await (await mcp(new Request("https://x.test/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), who, { card, studio: s })).json()) as any;
  const use = async (name: string, args: unknown = {}) => { const r = (await ask("tools/call", { name, arguments: args })).result; return { bad: r.isError as boolean, text: r.content[0].text as string }; };
  return { s, ask, use };
}
const GOOD = { verse: "station", chorus: "turnitup", bridge: "", beat: "rock" };

test("an assistant reads the parts and makes a song that waits for the player", async () => {
  const { s, ask, use } = talkTo();
  expect((await ask("initialize", { protocolVersion: "2025-06-18" })).result.protocolVersion).toBe("2025-06-18");
  expect((await ask("tools/list")).result.tools.map((t: { name: string }) => t.name)).toEqual(TOOLS.map((t) => t.name));
  expect((await use("list_song_parts")).text).toContain("bright");
  const words = (await use("list_song_parts", { kind: "bright" })).text;
  expect(words).toContain("I left my worries at the station");
  const bridge = /BRIDGES\n- ([a-z]+)/.exec(words)![1]!;
  const made = await use("make_song", { ...GOOD, bridge });
  expect(made).toMatchObject({ bad: false });
  const [w] = await s.waiting(me.act);
  expect(mixOf(w!.song)).toMatchObject({ v: "station", c: "turnitup", b: bridge, key: 0, speed: 1 });
  // The same song again changes nothing
  await use("make_song", { ...GOOD, bridge });
  expect(await s.waiting(me.act)).toHaveLength(1);
  expect((await use("my_artist")).text).toContain("Turn It Up");
  // Another artist sees none of it and can't take it back
  const other = talkTo(s, { act: "fedcba9876543210-bbb1", client: "X" });
  expect((await other.use("my_artist")).text).not.toContain("Turn It Up");
  expect((await other.use("remove_song", { song: w!.n })).bad).toBe(true);
  expect((await use("remove_song", { song: w!.n })).bad).toBe(false);
  expect(await s.waiting(me.act)).toHaveLength(0);
});
test("parts that don't fit and anything odd make no song", async () => {
  const { s, use, ask } = talkTo();
  const b = (k: string) => use("list_song_parts", { kind: k }).then((r) => /BRIDGES\n- ([a-z]+)/.exec(r.text)![1]!);
  const ok = { ...GOOD, bridge: await b("bright") };
  for (const x of [{ ...ok, bridge: await b("ballad") }, { ...ok, beat: "piano" }, { ...ok, beat: "__proto__" }, { ...ok, chorus: "my own words" }, { ...ok, key: 9 }, { ...ok, key: 0.5 }, { ...ok, speed: 3 }, { ...ok, words: ["verse1"] }, { ...ok, words: ["chorus", "verse1", "verse2", "bridge", "none"] }, { ...ok, music: ["soft", "toString", "big", "big", "big"] }, {}]) expect((await use("make_song", x)).bad).toBe(true);
  expect((await use("list_song_parts", { kind: "constructor" })).bad).toBe(true);
  expect((await ask("tools/call", { name: "release" })).error.code).toBe(-32602);
  expect((await ask("nothing")).error.code).toBe(-32601);
  expect(await s.waiting(me.act)).toHaveLength(0);
});
test("only so many songs wait at once", async () => {
  const { s, use } = talkTo();
  const bridge = /BRIDGES\n- ([a-z]+)/.exec((await use("list_song_parts", { kind: "bright" })).text)![1]!;
  for (let i = 0; i < MOST_WAITING + 2; i++) await use("make_song", { ...GOOD, bridge, key: (i % 7) - 3, speed: [0.9, 0.95, 1, 1.05][Math.floor(i / 7)] });
  expect(await s.waiting(me.act)).toHaveLength(MOST_WAITING);
});
test("a code works once, and five wrong ones end the question", async () => {
  const s = studio();
  const q = { req: "{}", client: "Claude", host: "claude.ai" };
  await s.asked("q1", "n1", q);
  expect(await s.ask("q1", "other")).toBeUndefined();
  expect(await s.answer("q1", "")).toBeUndefined();
  const code = await s.newCode(me.act);
  expect(code).toMatch(/^\d{8}$/);
  expect(await s.redeem("q1", "wrong", code)).toEqual({ over: true });
  expect(await s.redeem("q1", "n1", code)).toEqual({ act: me.act });
  expect((await s.redeem("q1", "n1", code)).act).toBeUndefined();
  await s.asked("q2", "n2", q);
  const left = await s.newCode(me.act);
  const miss = left === "00000000" ? "00000001" : "00000000";
  for (let i = 0; i < 4; i++) expect(await s.redeem("q2", "n2", miss)).toEqual({ over: false });
  expect(await s.redeem("q2", "n2", miss)).toEqual({ over: true });
  expect(await s.redeem("q2", "n2", left)).toEqual({ over: true });
  expect((await s.answer("q1", "n1"))?.client).toBe("Claude");
  expect(await s.answer("q1", "n1")).toBeUndefined();
});
test("the store forgets what has run out and lists by the start of a name", async () => {
  const s = studio();
  await s.kvPut("grant:a:1", "x", Date.now() + 9000);
  await s.kvPut("grant:a:2", "y", Date.now() + 9000);
  await s.kvPut("grant:ab:3", "z", Date.now() + 9000);
  await s.kvPut("old", "z", Date.now() - 1);
  expect(await s.kvGet("old")).toBeNull();
  expect(await s.kvList("grant:a:", 10, "")).toEqual(["grant:a:1", "grant:a:2"]);
  expect(await s.kvList("grant:a:", 10, "grant:a:1")).toEqual(["grant:a:2"]);
});
