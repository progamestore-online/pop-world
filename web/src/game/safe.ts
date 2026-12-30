import { dice } from "./people.ts";
// Names a player types are checked here, in the app and again on the server.
import { collapseDuplicatesTransformer, englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";
import cs from "naughty-words/cs.json" with { type: "json" };
import da from "naughty-words/da.json" with { type: "json" };
import de from "naughty-words/de.json" with { type: "json" };
import en from "naughty-words/en.json" with { type: "json" };
import es from "naughty-words/es.json" with { type: "json" };
import fi from "naughty-words/fi.json" with { type: "json" };
import fil from "naughty-words/fil.json" with { type: "json" };
import fr from "naughty-words/fr.json" with { type: "json" };
import hu from "naughty-words/hu.json" with { type: "json" };
import it from "naughty-words/it.json" with { type: "json" };
import nl from "naughty-words/nl.json" with { type: "json" };
import no from "naughty-words/no.json" with { type: "json" };
import pl from "naughty-words/pl.json" with { type: "json" };
import pt from "naughty-words/pt.json" with { type: "json" };
import sv from "naughty-words/sv.json" with { type: "json" };
import tr from "naughty-words/tr.json" with { type: "json" };

void collapseDuplicatesTransformer;
const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ß/g, "ss").replace(/ø/g, "o").replace(/ł/g, "l").replace(/ı/g, "i").replace(/æ/g, "ae").replace(/đ/g, "d");
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g" };
const unleet = (s: string) => s.replace(/[0-9]/g, (d) => LEET[d] ?? d);
/** Ordinary words that some list or other marks. */
const FINE = new Set(["sex", "bus", "ass", "fan", "hell", "god", "pick", "fart", "pik", "kart", "bite", "con", "ano", "pisca", "balle", "nudel", "taste", "cock", "neger", "paska", "pata", "gay", "lesbian", "queer", "homo", "bisexual", "lesbo", "trans"].filter((w) => ["bus", "fan", "god", "pick", "bite", "con", "taste", "pata", "kart", "nudel"].includes(w)));
const WHOLE = new Set<string>();
const INSIDE: string[] = [];
for (const list of [cs, da, de, en, es, fi, fil, fr, hu, it, nl, no, pl, pt, sv, tr] as string[][]) for (const w of list) {
  const p = plain(w).replace(/[^a-z0-9 ]/g, "").trim();
  if (p.length < 3 || FINE.has(p)) continue;
  WHOLE.add(p.replace(/ /g, ""));
}
for (const w of ["fuck", "shit", "bitch", "nigg", "cunt", "whore", "slut", "faggot", "rapist", "porn", "penis", "vagin", "dildo", "hitler", "nazi", "pussy", "wank", "jizz", "kkk", "puta", "mierda", "merde", "putain", "scheiss", "fotze", "cazzo", "kurwa", "asshole", "arsehole", "bastard", "bollock", "retard", "pedo", "paedo", "orgasm", "boob", "suicid", "killme", "killyour", "heroin", "cocain", "isis", "jihad", "tranny", "spastic", "wetback", "chink", "gook", "kike", "coon", "dyke", "nonce", "tits", "titties", "sexy", "sexual", "nude", "naked", "erotic", "cumm", "blowjob", "handjob", "terroris"]) INSIDE.push(w);
const OK_INSIDE = /scunthorpe|raccoon|cocoon|tycoon|crisis|oasis|isise|vandyke|reputa|computa|disputa|amputa|imputa|deputa|titsian|pedometer|torpedo|pinchin|dachink|mankinds|snazzi|expedo|encyclopedo|coonan|cocktail|peacock|therapist|heroine|denuded|minute|document|circum|accumm/;
/** Words of their own that no name here should hold. */
const ALSO = new Set(["sex", "xxx", "ass", "arse", "tit", "cum", "fag", "rape", "raped", "rapes", "kill", "killer", "murder", "die", "gun", "guns", "bomb", "drug", "drugs", "weed", "meth", "crack", "beer", "vodka", "crap", "damn", "hell", "piss", "poo", "poop", "turd", "stupid", "idiot", "ugly", "loser", "hate", "satan", "slave", "slaves", "trump", "putin", "hamas", "coon", "pimp", "thot", "milf", "simp", "stfu", "wtf", "kys", "suck", "sucks", "sucker", "dick", "cock", "willy", "hoe", "ho", "nig", "negro", "gypsy", "paki", "wop", "jap", "spic", "chav", "tard", "moron", "bum", "butt", "fat", "fatty", "dumb"]);
const CONTACT = /(www|http|dot ?com|\.com|insta|snapchat|tiktok|whatsapp|telegram|discord|youtube|facebook|gmail|email|call me|text me|add me|follow me|dm me|phone)/;

export type Named = { ok: true; name: string } | { ok: false; why: string };
const bad = (why: string): Named => ({ ok: false, why });
export const REFUSED = "That name can't be used here. Try another one.";
const squash = (w: string) => w.replace(/(.)\1+/g, "$1");
export function rude(input: string): boolean {
  const low = unleet(plain(input));
  const words = low.split(/[^a-z]+/).filter(Boolean);
  const tight = low.replace(/[^a-z]/g, "");
  const once = tight.replace(/(.)\1+/g, "$1");
  if (words.some((w) => ALSO.has(w) || WHOLE.has(w))) return true;
  if (WHOLE.has(tight) || ALSO.has(tight) || (words.length > 1 && words.every((w) => w.length === 1) && (WHOLE.has(once) || ALSO.has(once)))) return true;
  if (!OK_INSIDE.test(tight) && INSIDE.some((w) => tight.includes(w) || (squash(w).length > 3 && !["cunt", "coon", "bob", "tits"].includes(w) && once.includes(squash(w))))) return true;
  return matcher.hasMatch(low) || matcher.hasMatch(tight.length < 14 ? tight : low);
}
/** The name of an act or a singer. */
export function actName(input: string, most = 20): Named {
  const name = input.normalize("NFKC").replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
  if ([...name].length < 2) return bad("Use at least 2 letters.");
  if ([...name].length > most) return bad(`Use ${most} letters or fewer.`);
  if (!/^[\p{Script=Latin}\p{M}0-9 '&!-]+$/u.test(name)) return bad("Use letters, spaces and one or two numbers.");
  if (!/\p{L}{2}|\p{L}[ '&-]\p{L}/u.test(name)) return bad("Use at least 2 letters.");
  if ((name.match(/[0-9]/g) ?? []).length > 2) return bad("Use one or two numbers at most.");
  if (/[!&'-]{2}/.test(name) || (name.match(/!/g) ?? []).length > 1) return bad("Use letters, spaces and one or two numbers.");
  if (CONTACT.test(plain(name)) || rude(name)) return bad(REFUSED);
  return { ok: true, name };
}
const WORDS_A = ["Sunny", "Blue", "Pocket", "Golden", "Paper", "Mango", "Midnight", "Velvet", "Silver", "Lemon", "Cosmic", "Electric", "Honey", "Neon", "Crystal", "Lucky", "Coral", "Rainbow", "Starlit", "Marble", "Cherry", "Amber", "Echo", "Winter", "Summer", "Ocean", "Tiny", "Wild", "Bright", "Copper"];
const WORDS_SOLO = ["Parade", "Umbrella", "Thunder", "Bicycle", "Comet", "Sky", "Garden", "Raindrop", "Lantern", "Harbour", "Melody", "Compass", "Sparrow", "Horizon", "Meadow", "Rocket", "Feather", "Canyon", "Lighthouse", "Firefly", "Riverbend", "Snowfall", "Kite", "Marigold", "Postcard", "Skylark"];
const WORDS_BAND = ["Streets", "Buses", "Ferries", "Rockets", "Oceans", "Parade", "Lanterns", "Kites", "Tigers", "Satellites", "Bicycles", "Umbrellas", "Weather", "Avenue", "Orchestra", "Postcards", "Foxes", "Neighbours", "Trains", "Fireflies", "Penguins", "Daydreams", "Arcade", "Comets", "Pineapples", "Club"];
/** Names to pick from, a new handful for every roll. Nobody types a name. */
export function nameIdeas(roll: number, band: boolean, first = ""): string[] {
  const r = dice(roll * 7717 + (band ? 5 : 11));
  const from = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const out: string[] = [];
  for (let i = 0; out.length < 6 && i < 60; i++) {
    const kind = out.length % 3;
    const n = band ? (kind === 1 ? `The ${from(WORDS_A)} ${from(WORDS_BAND)}` : `${from(WORDS_A)} ${from(WORDS_BAND)}`) : kind === 0 && first ? `${first} ${from(WORDS_SOLO)}` : `${from(WORDS_A)} ${from(WORDS_SOLO)}`;
    if (actName(n).ok && !out.includes(n)) out.push(n);
  }
  return out;
}
