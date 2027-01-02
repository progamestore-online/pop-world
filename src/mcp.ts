// What a player's own AI assistant can do: look at the song parts, see the artist it is linked to, and make songs from parts that fit.
// It picks from ready parts and writes nothing, so no name, no message and no rude word can come in this way.
import { BEATS, type BeatId } from "../web/src/audio/beats.ts";
import { BLOCKS, FAMILIES, FAMILY_IDS, FAMILY_LINE, type FamilyId, familyOf, KEYS, type Mix, mixId, mixOf, partOf, partsIn, type Say, SPEEDS, type Way } from "../web/src/audio/mix.ts";
import type { Card } from "../web/src/game/card.ts";
import { MOST_WAITING, type Studio, type Waiting } from "./studio.ts";

export type Linked = { act: string; client: string };
type Get = { card: (id: string) => Promise<Card | undefined>; studio: Pick<Studio, "waiting" | "add" | "take" | "busy"> };
const SAY: Record<string, Say> = { verse1: "1", verse2: "2", chorus: "c", bridge: "b", none: "0" };
const WAY: Record<string, Way> = { soft: "s", groove: "g", break: "k", big: "b" };
const back = <T extends string>(of: Record<string, T>, v: T) => Object.keys(of).find((k) => of[k] === v)!;
const KIND_IDS: Record<string, FamilyId> = { dance: "dance", bright: "up", sunny: "sun", smooth: "mid", guitar: "folk", ballad: "slow" };
const kindOf = (f: FamilyId) => Object.keys(KIND_IDS).find((k) => KIND_IDS[k] === f)!;
const title = (song: string) => partOf(mixOf(song)!.c).t ?? "A song";

const ro = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const TOOLS = [
  { name: "my_artist", title: "See my artist", annotations: ro, inputSchema: { type: "object", properties: {}, additionalProperties: false },
    description: "The Pop World artist this connection is linked to: name, style, number of fans, released songs, and songs made here that still wait for the player." },
  { name: "list_song_parts", title: "Browse words and music", annotations: ro,
    inputSchema: { type: "object", properties: { kind: { type: "string", enum: Object.keys(KIND_IDS), description: "One kind of pop. Leave it out to get the list of kinds first." } }, additionalProperties: false },
    description: "What a song can be made of. Without a kind: the six kinds of pop. With a kind: every verse, chorus and bridge of it with the full words, and the beats that go with it. Parts only fit with parts of the same kind." },
  { name: "make_song", title: "Make a song", annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: "object", required: ["verse", "chorus", "bridge", "beat"], additionalProperties: false, properties: {
      verse: { type: "string", description: "Id of a verse, from list_song_parts." },
      chorus: { type: "string", description: "Id of a chorus of the same kind. The song is named after it." },
      bridge: { type: "string", description: "Id of a bridge of the same kind." },
      beat: { type: "string", enum: Object.keys(BEATS), description: "One of the beats listed for that kind." },
      key: { type: "integer", minimum: -3, maximum: 3, description: "Higher or lower than written, in half steps. 0 if left out." },
      speed: { type: "number", enum: SPEEDS, description: "1 is as written. 1 if left out." },
      words: { type: "array", items: { type: "string", enum: Object.keys(SAY) }, minItems: BLOCKS, maxItems: BLOCKS, description: "What is sung in each of the five sections. The last one has to be chorus. If left out: verse1, chorus, verse2, bridge, chorus." },
      music: { type: "array", items: { type: "string", enum: Object.keys(WAY) }, minItems: BLOCKS, maxItems: BLOCKS, description: "How the music plays in each of the five sections. If left out: soft, big, groove, break, big." },
    } },
    description: "Makes a song for the linked artist from ready words and music. It is not released: it waits in the game, where the player listens, changes it if they like, records it and decides whether to release it. Tell the player to open Pop World to hear it." },
  { name: "remove_song", title: "Take back a waiting song", annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: "object", required: ["song"], additionalProperties: false, properties: { song: { type: "integer", description: "The song's number, from make_song or my_artist." } } },
    description: "Takes back a song that still waits in the game. Songs the player already uses or has released can't be touched." },
];
const ABOUT = "Pop World is a game where a player is a pop singer or band. These tools make songs for the player's own artist from the game's ready words and music. Start with my_artist and list_song_parts, read the words, pick parts that tell one story, then call make_song. Nothing is released from here: the player hears the song in the game and decides. The game has no free text, so new words can't be added.";

const waits = (w: Waiting[]) => w.map((x) => { const m = mixOf(x.song)!; return `- Song ${x.n}: ${title(x.song)} (${kindOf(familyOf(m))} pop, beat ${x.beat}, verse ${m.v}, chorus ${m.c}, bridge ${m.b}, words ${m.say.map((s) => back(SAY, s)).join(", ")}, music ${m.way.map((s) => back(WAY, s)).join(", ")})`; }).join("\n");
class Wrong extends Error {}

async function run(name: string, a: Record<string, unknown>, me: Linked, get: Get): Promise<string> {
  if (name === "list_song_parts") {
    const kind = a.kind === undefined ? undefined : Object.hasOwn(KIND_IDS, String(a.kind)) ? KIND_IDS[String(a.kind)] : null;
    if (kind === null) throw new Wrong(`There is no such kind. Choose one of: ${Object.keys(KIND_IDS).join(", ")}.`);
    if (!kind) return `Six kinds of pop. Ask again with one of them to read its words.\n${FAMILY_IDS.map((f) => `- ${kindOf(f)}: ${FAMILIES[f].name}. ${FAMILY_LINE[f]} ${partsIn(f, "v").length} verses, ${partsIn(f, "c").length} choruses, ${partsIn(f, "b").length} bridges. About ${FAMILIES[f].bpm} beats a minute.`).join("\n")}`;
    const part = (k: "v" | "c" | "b", n: string) => `${n}\n${partsIn(kind, k).map((p) => {
      const l = p.lines.map((x) => x[0]), half = l.length / 2;
      return `- ${p.id}${p.t ? ` ("${p.t}")` : ""}: ${k === "v" ? `verse1: ${l.slice(0, half).join(" / ")} | verse2: ${l.slice(half).join(" / ")}` : l.join(" / ")}`;
    }).join("\n")}`;
    return `${FAMILIES[kind].name}. ${FAMILY_LINE[kind]} Everything below fits together.\n\n${part("v", "VERSES")}\n\n${part("c", "CHORUSES")}\n\n${part("b", "BRIDGES")}\n\nBEATS\n${FAMILIES[kind].beats.map((b) => `- ${b}: ${BEATS[b].name} by ${BEATS[b].by}. ${BEATS[b].line}.`).join("\n")}`;
  }
  if (name === "my_artist") {
    const c = await get.card(me.act);
    const w = await get.studio.waiting(me.act);
    const who = c ? `${c.name}, ${{ star: "a singer who dances", guitar: "a singer with a guitar", piano: "a singer at the keys", group: "a vocal group", band: "a live band" }[c.style]}. ${c.fans} fans.\n\nReleased songs, newest first:\n${c.songs.map((s) => `- ${s.title ?? (mixOf(s.id) ? title(s.id) : "An earlier song")}`).join("\n") || "- None yet"}` : "The artist isn't in the world right now. Ask the player to open Pop World once.";
    return `${who}\n\nSongs waiting in the game (${w.length} of ${MOST_WAITING}):\n${waits(w) || "- None"}`;
  }
  if (name === "make_song") {
    const part = (k: "v" | "c" | "b", n: string) => {
      const id = String(a[n] ?? "");
      const p = FAMILY_IDS.flatMap((f) => partsIn(f, k)).find((x) => x.id === id);
      if (!p) throw new Wrong(`There is no ${n} with that id. Use list_song_parts to see them.`);
      return p;
    };
    const [v, c, b] = [part("v", "verse"), part("c", "chorus"), part("b", "bridge")];
    if (v.f !== c.f || b.f !== c.f) throw new Wrong(`These parts don't fit together: the verse is ${kindOf(v.f)}, the chorus ${kindOf(c.f)} and the bridge ${kindOf(b.f)}. Take all three from one kind.`);
    const beat = String(a.beat) as BeatId;
    if (!FAMILIES[c.f].beats.includes(beat)) throw new Wrong(`That beat doesn't go with ${kindOf(c.f)} pop. Choose one of: ${FAMILIES[c.f].beats.join(", ")}.`);
    const five = <T,>(given: unknown, of: Record<string, T>, or: string[], n: string): T[] => {
      const l = given === undefined ? or : Array.isArray(given) ? given.map(String) : [];
      if (l.length !== BLOCKS || l.some((x) => !Object.hasOwn(of, x))) throw new Wrong(`${n} needs exactly five of: ${Object.keys(of).join(", ")}.`);
      return l.map((x) => of[x]!);
    };
    const say = five(a.words, SAY, ["verse1", "chorus", "verse2", "bridge", "chorus"], "words");
    if (say[4] !== "c") throw new Wrong("The last section has to be the chorus.");
    const way = five(a.music, WAY, ["soft", "big", "groove", "break", "big"], "music");
    const [key, speed] = [a.key ?? 0, a.speed ?? 1] as number[];
    if (!KEYS.includes(key!)) throw new Wrong("key has to be a whole number from -3 to 3.");
    if (!SPEEDS.includes(speed!)) throw new Wrong(`speed has to be one of: ${SPEEDS.join(", ")}.`);
    const mix: Mix = { v: v.id, c: c.id, b: b.id, key: key!, speed: speed!, say, way };
    const song = mixId(mix);
    if (!mixOf(song)) throw new Wrong("These parts don't make a song.");
    const at = await get.studio.add(me.act, song, beat, me.client);
    if (!at) throw new Wrong(`${MOST_WAITING} songs are waiting already. Ask the player to listen to them in Pop World first, or take one back with remove_song.`);
    return `${at.fresh ? "Made" : "This song was already waiting:"} "${c.t}" (song ${at.n}), ${FAMILIES[c.f].name.toLowerCase()} on the beat ${BEATS[beat].name}. It waits in the game and isn't released. The player can hear it now on Pop World's home screen.`;
  }
  if (name === "remove_song") {
    if (!Number.isSafeInteger(a.song) || !(await get.studio.take(me.act, a.song as number))) throw new Wrong("No waiting song has that number. Use my_artist to see what is waiting.");
    return "Taken back. The song is gone from the game.";
  }
  throw new Wrong("There is no such tool.");
}

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const out = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (id: unknown, code: number, message: string, status = 200) => out({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);
/** One question, one answer, and nothing kept in between. */
export async function mcp(req: Request, me: Linked, get: Get): Promise<Response> {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const text = await req.text();
  if (text.length > 50_000) return bad(null, -32600, "That is too long.", 413);
  let m: Record<string, unknown>;
  try { m = JSON.parse(text) as Record<string, unknown>; } catch { return bad(null, -32700, "That is not JSON.", 400); }
  if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0") return bad(null, -32600, "Send one JSON-RPC message at a time.", 400);
  if (m.id === undefined || typeof m.method !== "string") return new Response(null, { status: 202 });
  const p = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;
  const ok = (result: unknown) => out({ jsonrpc: "2.0", id: m.id, result });
  if (m.method === "initialize") return ok({ protocolVersion: VERSIONS.includes(String(p.protocolVersion)) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "pop-world", title: "Pop World", version: "1.0.0" }, instructions: ABOUT });
  if (m.method === "ping") return ok({});
  if (m.method === "tools/list") return ok({ tools: TOOLS });
  if (m.method !== "tools/call") return bad(m.id, -32601, "Pop World doesn't know that.");
  if (!TOOLS.some((t) => t.name === p.name)) return bad(m.id, -32602, "There is no such tool.");
  const say = (t: string, isError = false) => ok({ content: [{ type: "text", text: t }], isError });
  if (await get.studio.busy(`tool ${me.act}`, 300)) return say("That was a lot at once. Wait a few minutes.", true);
  try { return say(await run(p.name as string, (p.arguments && typeof p.arguments === "object" ? p.arguments : {}) as Record<string, unknown>, me, get)); }
  catch (e) { if (e instanceof Wrong) return say(e.message, true); console.error("tool failed", p.name, e); return say("Something went wrong in Pop World. Try again.", true); }
}
