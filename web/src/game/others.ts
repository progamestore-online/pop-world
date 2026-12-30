// The invented acts who fill the chart beside the players' own. Everyone sees the same ones.
import type { BeatId } from "../audio/beats.ts";
import type { Card } from "./card.ts";
import { dice, talent } from "./people.ts";
import { type Post, type PostKind, rolesFor, type Row, type Style } from "./state.ts";
import { COUNTRIES } from "./atlas.ts";

const LIST: [string, Style, number, string, string, BeatId][] = [
  ["Marigold Avenue", "group", 4, "Corner Shop Disco", "moon", "disco"], ["Tomas Reyna", "guitar", 1, "Letters From Home", "crown", "folk"], ["The Tin Umbrellas", "band", 4, "Puddle Jumping", "loud", "rock"],
  ["Nandi Cole", "star", 1, "Golden Shoes", "rise", "afro"], ["Harbour Nine", "band", 5, "Last Ferry", "skies", "rock"], ["Leila Haddad", "piano", 1, "Window Lights", "boats", "piano"],
  ["Velvet Tram", "group", 3, "Next Stop You and Me", "city", "rnb"], ["Rafi and Jo", "band", 2, "Two Bicycles", "crown", "folk"], ["Kiko Lane", "star", 1, "Jump the Rope", "thunder", "dance"],
  ["Copper Kites", "band", 4, "Hold the String", "skies", "neon"], ["Aisling Frey", "guitar", 1, "Salt and Honey", "boats", "folk"], ["Calle Luna", "group", 5, "Baila Conmigo", "vamos", "latin"],
  ["Mister Marmalade", "star", 1, "Breakfast Dance", "moon", "disco"], ["The Slow Trains", "band", 3, "Platform Two", "city", "rnb"], ["Priya Sen", "star", 1, "Kite Season", "thunder", "dhol"],
  ["Glasshouse", "group", 4, "Mirror Mirror Me", "neon", "neon"], ["Otis Vale", "piano", 1, "The Long Way Round", "boats", "piano"], ["Big Little Thunder", "band", 5, "Clap Back Louder", "loud", "rock"],
  ["Sol y Sal", "band", 3, "Verano Forever", "vamos", "latin"], ["Femi Star", "star", 1, "Sunday Best", "rise", "afro"], ["Paper Planets", "group", 5, "Orbit", "neon", "dance"],
  ["Juniper West", "guitar", 1, "Porch Light", "crown", "folk"], ["The Night Swimmers", "band", 4, "Deep End", "neon", "neon"], ["Mei Tan", "piano", 1, "Quiet Snow", "boats", "piano"],
  ["Cardigan Club", "group", 3, "Sunday Socks", "moon", "disco"], ["Desert Radio", "band", 4, "Warm Wind", "rise", "dhol"], ["Zuri Bloom", "star", 1, "Hands Up High", "thunder", "afro"],
  ["Lemon Parade", "group", 4, "Squeeze the Day", "skies", "dance"], ["Anders Holm", "guitar", 1, "Winter Coat", "city", "piano"], ["The Biscuit Tins", "band", 5, "Crumbs", "loud", "rock"],
  ["Amara Joy", "piano", 1, "Lift Your Head", "rise", "piano"], ["Coastline", "band", 3, "Sandy Shoes", "skies", "latin"], ["Neon Picnic", "group", 5, "Blanket Fort", "neon", "neon"],
  ["Beni Oduya", "star", 1, "Market Day", "thunder", "afro"], ["Sister Meadow", "group", 2, "Tall Grass", "crown", "folk"], ["Arcade Hearts", "band", 4, "Insert Coin", "neon", "neon"],
  ["Maka Rivers", "guitar", 1, "Island Time", "vamos", "latin"], ["The Quiet Drums", "band", 5, "Shhh Boom", "city", "rnb"], ["Lucky Sevens", "group", 5, "Roll With It", "moon", "disco"], ["Ivo Petrov", "star", 1, "Red Trainers", "skies", "dance"],
];
export const today = () => Math.floor(Date.now() / 86_400_000);
const casts: number[][] = [];
/** Who is in it. */
function castOf(i: number): number[] {
  if (casts[i]) return casts[i];
  const r = dice(i * 991 + 17);
  const cast: number[] = [];
  while (cast.length < LIST[i]![2]) { const t = talent(20_000_000 + Math.floor(r() * 1_000_000)); if (t.sing >= 3 && !cast.some((c) => talent(c).name === t.name)) cast.push(t.id); }
  return (casts[i] = cast);
}
/** Where their fans live: mostly at home, and the rest all over. */
function spread(i: number): number[] {
  const home = COUNTRIES[talent(castOf(i)[0]!).country]!.r;
  const r = dice(i * 313 + 9);
  const w = Array.from({ length: 8 }, (_, k) => 0.4 + r() + (k === home ? 2.4 : 0));
  const all = w.reduce((a, b) => a + b, 0);
  return w.map((x) => Math.round((x / all) * 100));
}
let kept: { day: number; rows: Row[] } | undefined;
export function npcSongs(day = today()): Row[] {
  if (kept?.day === day) return kept.rows;
  const rows = LIST.map(([act, , , title], i): Row => {
    // Each has a level of their own and drifts a little every day
    const level = ((i * 17) % LIST.length) + Math.sin(day / 9 + i * 1.7) * 4 + dice(day * 41 + i)() * 1.5;
    return { key: `npc${i}`, gid: `npc${i}`, act, title, plays: Math.round(2_600_000 * Math.exp(-level * 0.165) + 1500), mine: false, spread: spread(i), home: talent(castOf(i)[0]!).country };
  });
  kept = { day, rows };
  return rows;
}
export function npcCard(gid: string): Card | undefined {
  const i = Number(gid.slice(3));
  const n = LIST[i];
  if (!gid.startsWith("npc") || !n) return undefined;
  const [name, style, size, title, song, beat] = n;
  const cast = castOf(i);
  const plays = npcSongs()[i]!.plays;
  const own = name.split(" ")[0]!;
  return {
    gid, name, style, company: "", cast: cast.map((id) => ({ id, name: size === 1 && !name.startsWith("Mister") ? own : talent(id).name })), roles: rolesFor(style, cast), fits: cast.map((id) => talent(id).fit), pal: i % 8, fans: Math.round(plays * 0.9 + 4000), hearts: Math.round(plays / 900) + 12, at: 0, npc: true,
    songs: [{ id: song, beat, q: 80, now: plays, total: plays * 6, peak: 1 + (i % 12), who: [[0], [size > 1 ? 1 : 0], cast.map((_, k) => k)], mix: false, video: 1 + (i % 3), title }],
    spread: spread(i), followers: 0, posts: npcPosts(i),
  };
}
/** Every invented artist posts something new most days, so there is always news. The number of a post is the day it came out. */
function npcPosts(i: number, day = today()): Post[] {
  const out: Post[] = [];
  const [, style, , , song, beat] = LIST[i]!;
  for (let d = day; d > day - 14 && out.length < 9; d--) {
    const r = dice(d * 57 + i * 1009);
    if (r() > 0.62) continue;
    const kinds: PostKind[] = style === "star" || style === "group" ? ["practice", "clip", "cover", "fans", "show", "studio"] : ["studio", "clip", "cover", "fans", "show"];
    const k = out.length === 3 ? "video" : kinds[Math.floor(r() * kinds.length)]!;
    const other = Math.floor(r() * LIST.length);
    const of = other === i ? (i + 1) % LIST.length : other;
    out.push({ n: d, t: d, k, s: k === "cover" ? LIST[of]![4] : song, b: k === "cover" ? LIST[of]![5] : beat, r: Math.floor(r() * 8), w: 1, ...(k === "cover" ? { o: `npc${of}` } : {}) });
  }
  return out;
}
export const NPCS = LIST.length;
