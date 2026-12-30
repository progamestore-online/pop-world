// The invented acts who fill the chart beside the players' own. Everyone sees the same ones.
import type { BeatId } from "../audio/beats.ts";
import type { Card } from "./card.ts";
import { dice, talent } from "./people.ts";
import { rolesFor, type Row, type Style } from "./state.ts";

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
const today = () => Math.floor(Date.now() / 86_400_000);
let kept: { day: number; rows: Row[] } | undefined;
export function npcSongs(day = today()): Row[] {
  if (kept?.day === day) return kept.rows;
  const rows = LIST.map(([act, , , title], i): Row => {
    // Each has a level of their own and drifts a little every day
    const level = ((i * 17) % LIST.length) + Math.sin(day / 9 + i * 1.7) * 4 + dice(day * 41 + i)() * 1.5;
    return { key: `npc${i}`, gid: `npc${i}`, act, title, plays: Math.round(2_600_000 * Math.exp(-level * 0.165) + 1500), mine: false };
  });
  kept = { day, rows };
  return rows;
}
export function npcCard(gid: string): Card | undefined {
  const i = Number(gid.slice(3));
  const n = LIST[i];
  if (!gid.startsWith("npc") || !n) return undefined;
  const [name, style, size, title, song, beat] = n;
  const r = dice(i * 991 + 17);
  const cast: number[] = [];
  while (cast.length < size) { const t = talent(20_000_000 + Math.floor(r() * 1_000_000)); if (t.sing >= 3 && !cast.some((c) => talent(c).name === t.name)) cast.push(t.id); }
  const plays = npcSongs()[i]!.plays;
  const own = name.split(" ")[0]!;
  return {
    gid, name, style, company: "", cast: cast.map((id) => ({ id, name: size === 1 && !name.startsWith("Mister") ? own : talent(id).name })), roles: rolesFor(style, cast), fits: cast.map((id) => talent(id).fit), pal: i % 8, fans: Math.round(plays * 0.9 + 4000), hearts: Math.round(plays / 900) + 12, at: 0, npc: true,
    songs: [{ id: song, beat, q: 80, now: plays, total: plays * 6, peak: 1 + (i % 12), who: [[0], [size > 1 ? 1 : 0], cast.map((_, k) => k)], mix: false, video: 1 + (i % 3), title }],
    posts: [{ n: 1, k: "video", s: song, r: i % 8, w: 1 }, { n: 2, k: (["practice", "studio", "show"] as const)[i % 3]!, s: song, r: (i * 3) % 8, w: 1 }],
  };
}
export const NPCS = LIST.length;
