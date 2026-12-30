// What can go wrong in practice, and three things you could say. The first tip is the one that helps.
import { dice, talent } from "./people.ts";
import type { Act } from "./state.ts";

export type Drill = { who: number; says: string; tips: [string, string, string]; why: string; thanks: string };
type Raw = Omit<Drill, "who"> & { for: "any" | "dance" | "play" | "many" };
const LIST: Raw[] = [
  { for: "dance", says: "I always lose the beat after the turn!", tips: ["Count out loud with me.", "Close your eyes.", "Do the whole dance faster."], why: "Counting keeps your feet and the music together.", thanks: "Five, six, seven, eight. I've got it!" },
  { for: "dance", says: "My arms look all floppy.", tips: ["Stop each move for a moment.", "Put your hands in your pockets.", "Look at the floor."], why: "A short stop makes every move look clear.", thanks: "Look, it's much sharper now!" },
  { for: "dance", says: "I forget what comes next.", tips: ["Learn it in small bits.", "Start from the top, ten times.", "Make something up."], why: "Small bits are easier to remember than one long dance.", thanks: "One bit at a time. That works!" },
  { for: "dance", says: "I get out of breath in the chorus.", tips: ["Breathe out on the big moves.", "Hold your breath.", "Run all the way there."], why: "Steady breathing gives you power to sing and move.", thanks: "I could go round again!" },
  { for: "play", says: "My fingers get stuck at the fast part.", tips: ["Play it slowly first.", "Play it louder.", "Leave that part out."], why: "Slow and right turns into fast and right.", thanks: "Slowly first, and now it flies!" },
  { for: "play", says: "I keep speeding up!", tips: ["Tap your foot with the beat.", "Watch the clock on the wall.", "Play with one hand."], why: "Your foot keeps the time while your hands play.", thanks: "Tap, tap, tap. Nice and steady!" },
  { for: "play", says: "It sounds muddy when I play.", tips: ["Listen, and leave some space.", "Turn everything up.", "Play every note you know."], why: "A little quiet between the notes lets the song shine.", thanks: "Less is more. Lovely!" },
  { for: "many", says: "We all start at different times!", tips: ["Look at each other and nod in.", "Everyone, just go!", "Turn your backs to each other."], why: "One look and one nod, and everybody starts together.", thanks: "Did you hear that? All together!" },
  { for: "many", says: "I can't hear the others.", tips: ["Stand closer and play softer.", "Shout the words.", "Wear a big hat."], why: "When everyone is a bit softer, you can hear the whole band.", thanks: "Now I can hear every one of us!" },
  { for: "many", says: "Can we do my part differently?", tips: ["Show us, then we'll try it.", "No. Next song.", "Ask again next year."], why: "Good ideas come from everyone in the group.", thanks: "Thanks for listening. It's better already!" },
  { for: "any", says: "The high note is really hard.", tips: ["Relax and take a big breath.", "Push harder.", "Look up at the ceiling."], why: "A high note needs air, not force.", thanks: "Aaah! It just floated out!" },
  { for: "any", says: "I feel nervous about singing this.", tips: ["Sing it to one friend first.", "Don't think about it.", "Sing it to a full arena."], why: "One friendly face is a good first crowd.", thanks: "That felt good. I'm ready." },
  { for: "any", says: "Nobody understands my words.", tips: ["Smile and open your mouth wide.", "Sing with a biscuit.", "Whisper the verse."], why: "A wide mouth makes every word clear.", thanks: "Now you can hear every word!" },
  { for: "any", says: "It doesn't sound very exciting.", tips: ["Start soft, then grow.", "Sing it all the same.", "Sing it all as loud as you can."], why: "A song that grows feels like a story.", thanks: "Ooh, I got goosebumps!" },
];
export function problems(a: Act, week: number): Drill[] {
  const r = dice(week * 53 + a.cast[0]!.id);
  const moves = a.style === "star" || a.style === "group";
  const fit = LIST.filter((x) => x.for === "any" || x.for === (moves ? "dance" : "play") || (x.for === "many" && a.cast.length > 1));
  const mixed = fit.map((x) => ({ x, k: r() })).sort((p, q) => p.k - q.k).slice(0, 3);
  return mixed.map(({ x }) => { const weak = a.cast.map((m, i) => ({ i, k: talent(m.id).sing + r() * 3 })).sort((p, q) => p.k - q.k); const { for: _f, ...d } = x; void _f; return { ...d, who: weak[0]!.i }; });
}
