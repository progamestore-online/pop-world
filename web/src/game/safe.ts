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
/** The company is one ordinary word from this list, so nobody can type a person's name. */
const WORDS = new Set(`acorn album almond alpaca anchor antelope apple apricot arrow asteroid avocado badger bagel balloon bamboo banana banjo barn basket bat beach beacon beagle bean bear beaver bee beetle bell bicycle bison biscuit blanket blossom blue blueberry boat bonfire book boot bottle bowl box branch bread breeze brick bridge broccoli broom bubble bucket budgie buffalo burger butter butterfly button cabin cactus cake camel camera campfire canal candle candy canoe canyon caramel cardinal carpet carrot castle cat caterpillar cave cello chalk cheese cheetah chess chestnut chicken chilli chimney chipmunk chocolate cinnamon circle circus city clarinet clock cloud coast coat cobra cocoa coconut comet compass cookie copper corn cottage cotton cow cowboy coyote crab cranberry crane crater crayon cream creek cricket crocodile crow crown crumpet cube cucumber cup cupcake curry cushion cymbal dance dandelion deer desert dingo dinosaur dolphin donkey donut door dragon dragonfly dream drum duck dumpling dune eagle earth echo eclipse elephant elk emu engine falcon feather ferret ferry festival field fig finch fire firefly fireworks fish flame flamingo flower flute foam forest fossil fountain fox frog frost fudge galaxy garden garlic gecko geyser gibbon giraffe glacier globe glove goat gold goldfish goose gorilla grape grapefruit grass gravity green guitar gull hammer hammock hamster harbour harbor hare harp hat hawk hazelnut hedgehog helicopter helmet heron hill hippo honey honeybee honeycomb horizon horse hummingbird iceberg igloo iguana ink island jackal jaguar jam jelly jellyfish jigsaw jungle kangaroo kayak kettle key keyboard kingfisher kite kitten kiwi koala ladder ladybird ladybug lagoon lake lamp lantern lava leaf lemon lemonade lemur leopard letter library lighthouse lightning lime lion lizard llama lobster locket lollipop lotus lynx macaroni magnet magpie mammoth mandolin mango map maple marble market marshmallow maze meadow meerkat melon meteor midnight milk mint mirror mitten mole monkey moon moose morning mosaic moss moth mountain mouse muffin mushroom music nebula nectarine needle nest night noodle north notebook oak oasis oboe ocean octopus omelette onion orange orbit orca orchard ostrich otter owl oyster paddle paint palm pancake panda panther papaya paper parachute parade parrot parsnip pasta peach peacock peanut pear pebble pelican pencil penguin pepper petal pheasant piano pickle picnic pie pig pigeon pillow pine pineapple pistachio pizza planet plum pocket polar pomegranate pond pony popcorn porcupine potato prism puddle puffin puma pumpkin puppy purple puzzle pyramid quartz quilt rabbit raccoon radio radish raft railway rain rainbow raisin raspberry red reef reindeer rhino rhythm ribbon rice road robot rocket rooster roundabout rowboat sail sailboat salad salmon sand sandal sandcastle sandwich satellite saturn savanna saxophone scarf school scooter sea seagull seahorse seal seashell seaweed seed shark sheep shell shoe shore silver sky skateboard sketch sleigh sloth snail snow snowball snowflake snowman soap sock sofa song sound soup south spaghetti sparrow spark spinach spoon spring sprout square squid squirrel stadium stamp star starfish station stone stork storm strawberry stream street studio submarine sugar summit sun sundae sunflower sunrise sunset sunshine surf surfboard swallow swan sweater swift syrup tambourine tangerine tapir tea teacup teapot telescope tent theatre thunder ticket tiger toast toffee tomato tornado tortoise toucan towel tower toy tractor train trampoline treasure tree triangle trombone trophy trumpet tulip tunnel turnip turquoise turtle ukulele umbrella unicorn valley vanilla velvet violin volcano waffle wagon walnut walrus water waterfall watermelon wave west whale wheat wheel whisker whistle wildflower wind window windmill wolf wombat wood woodpecker xylophone yacht yak yellow yoghurt yogurt zebra zeppelin zigzag zucchini`.split(/\s+/));
export const COMPANY_IDEAS = ["Mango", "Comet", "Lantern", "Ocean", "Toucan", "Cactus", "Biscuit", "Thunder"];
export const ENDING = "Records";
export function companyWord(input: string): Named {
  const w = input.normalize("NFKC").trim();
  if (!w) return bad("Type one word, like Mango or Comet.");
  if (/\s/.test(w)) return bad("Just one word, like Mango or Comet.");
  if (!/^[a-z]{2,14}$/i.test(w) || !WORDS.has(w.toLowerCase())) return bad("Try another word, like Mango or Comet.");
  return { ok: true, name: w[0]!.toUpperCase() + w.slice(1).toLowerCase() };
}
export const SOLO_IDEAS = ["Sunny Parade", "Blue Umbrella", "Pocket Thunder", "Golden Bicycle", "Paper Comet", "Mango Sky", "Midnight Garden", "Velvet Raindrop"];
export const BAND_IDEAS = ["Lantern Street", "Kite Weather", "Harbour Buses", "The Night Ferries", "Salt and Pepper Club", "Tin Rockets", "Umbrella Parade", "Seven Oceans"];
