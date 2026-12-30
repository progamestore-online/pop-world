// What a person can look like and wear, and how a pose is written down.
export type Look = {
  skin: number; face: number; eye: number; iris: string; brow: number; lip: string; mark: number; man: boolean; tall: number; hair: number; hairC: string; tipC: string; hiC?: string; shadow: string; gem: number;
};
export type Mood = "calm" | "smile" | "sing" | "talk" | "wink" | "blink" | "joy" | "sad";
export type Fit = {
  /** A few thin lighter streaks in the hair, the colour of the shoes, and the paper pinned on for the survival show. */
  hiC?: string; shoeC?: string; tag?: { n: string; no: number };
  hair: number; hairC: string; tipC: string; lip: string; shadow: string; gem: number; top: number; coat: number; bottom: number; shoes: number; acc: number; c1: string; c2: string; c3: string; /** The small accent: trims, stripes, bows. */ c4?: string; pat: number; /** 1: made for the stage. 2: comfy practice clothes. */ plain?: 1 | 2; /** The colour below was picked by hand, so it is worn as it is. */ mine?: 1; /** A small microphone along the cheek, only while they perform. */ mic?: 1;
};
export const SKINS = ["#fde6d8", "#fadcc8", "#f4cdb0", "#e9b991", "#d9a27a", "#c98f66", "#b67b54", "#9f6646", "#8a5439", "#744530"];
export const HAIRS = [
  "Long and straight", "Full fringe", "Loose waves", "Half-up ponytail", "Twin tails", "Airy fringe", "Princess cut", "Layered cut",
  "Comma fringe", "Soft two block", "Middle part", "Wolf cut", "Swept back", "Soft perm", "Pixie", "Side braids", "Full fringe and waves", "Airy fringe and waves", "Shoulder length", "High ponytail", "Fringe and ponytail", "Fringe and braids", "Shoulder waves",
];
export const TOPS = ["Tee", "Shirt and bow", "Turtleneck", "Hoodie", "Satin shirt", "Knit vest", "Sequin top", "Team jersey", "Shirt and tie", "Sweatshirt", "Colour-block top", "Half-and-half top", "Raglan top", "Slash top", "Layered tee", "Ribbon top", "Panel top"];
export const COATS = ["No jacket", "Blazer", "Bomber jacket", "Biker jacket", "Long coat", "Denim jacket", "Band jacket", "Tweed jacket", "Track jacket", "Utility vest", "Cardigan", "Racing jacket", "Varsity jacket", "Piped suit jacket"];
export const BOTTOMS = ["Slim trousers", "Wide jeans", "Pleated skirt", "Long skirt", "Cargo trousers", "Track trousers", "Knee shorts", "Wide-leg trousers", "Denim shorts", "Layered skirt", "Baggy jeans", "Baggy trousers", "Striped baggy trousers", "Baggy cargos", "Two-tone baggy trousers", "Panel jeans", "Loose suit trousers"];
/** Skirts are out of the wardrobe. Their places in the list stay, so that saved clothes keep meaning the same, and what comes instead is long and loose. */
export const SKIRTS = [2, 3, 9];
export const noSkirt = <F extends { bottom: number }>(f: F): F => (SKIRTS.includes(f.bottom) ? { ...f, bottom: f.bottom === 2 ? 6 : f.bottom === 3 ? 7 : 11 } : f);
/** The high collar is out too. Its place stays for the same reason, and a sweatshirt comes instead. */
export const TURTLENECK = 2;
export const noTurtle = <F extends { top: number }>(f: F): F => (f.top === TURTLENECK ? { ...f, top: 9 } : f);
export const SHOES = ["Sneakers", "Chunky boots", "Loafers", "Tall boots", "Platforms"];
export const ACCS = ["None", "Beret", "Cap", "Headphones", "Glasses", "Hair bow", "Headset mic", "Earrings", "Bucket hat", "Tiara"];
export const PATS = ["Plain", "Stripes", "Checks", "Dots", "Stars", "Hearts", "Sparkle", "Fade", "Brush strokes"];

/**
 * A pose. Arms are angles from hanging straight down: upper arm (la, ra), then forearm (lf, rf).
 * Feet are steps from the middle in points, 400 to a metre. "l" is the side on the viewer's left.
 */
export type Pose = {
  x: number; y: number; lean: number; nod: number; la: number; lf: number; ra: number; rf: number; lx: number; ly: number; rx: number; ry: number; turn: number; front: number;
  /** Steps forward and back, body turned, chest turned, hips tipped, bowing, where the head looks, and how closed the hands are. */
  lz: number; rz: number; yaw: number; twist: number; hip: number; bow: number; look: number; tip: number; grip: number;
  /** Hands, by the viewer's left and right: a peace sign, and half a heart held against the cheek. From 0 to 1. */
  lv: number; rv: number; lq: number; rq: number;
  /** For dancing: where each hand goes, measured from its shoulder in arm lengths (out, up, forward), how high the elbow is held, and how much this counts over the angles. */
  lo: number; lu: number; lt: number; le: number; ro: number; ru: number; rt: number; re: number; arms: number;
};
export const REST: Pose = { x: 0, y: 0, lean: 0, nod: 0, la: 12, lf: 6, ra: 12, rf: 6, lx: -24, ly: 0, rx: 24, ry: 0, turn: 0, front: 0, lz: 0, rz: 0, yaw: 0, twist: 0, hip: 0, bow: 0, look: 0, tip: 0, grip: 0.25, lv: 0, rv: 0, lq: 0, rq: 0, lo: 0.2, lu: -0.95, lt: 0.1, le: 0.2, ro: 0.2, ru: -0.95, rt: 0.1, re: 0.2, arms: 0 };
/** Glasses, from the list of extras. */
export const GLASSES = 4;
/** Era clothes, cut for the stage. Nobody wears glasses there. */
export const onStage = (f: Fit): Fit => ({ ...f, plain: 1, acc: f.acc === GLASSES ? 0 : f.acc });
const EASY = ["#f4f1ec", "#c9d3df", "#e9d9e2", "#8f9bb0", "#d8dfcf", "#4a4e5e", "#e6d8c3"];
const LOW = ["#5d6373", "#3c4256", "#8a8f9c", "#6f6a66", "#4f5f86"];
/** Loud shoes from an audition stay at home. */
const calmShoe = (c?: string) => {
  const n = [1, 3, 5].map((k) => parseInt((c ?? "#ffffff").slice(k, k + 2), 16));
  return Math.max(...n) - Math.min(...n) > 90 ? "#ffffff" : c;
};
/**
 * Everyone's own soft clothes for practice: a tee, sweatshirt or hoodie with joggers, trousers or jeans, so everyone can sit on the floor or the bench.
 * Glasses come off to dance or sing, and may go back on for a rest (`off`).
 */
export function cosy(id: number, f: Fit, off = false): Fit {
  const n = id * 7 + Math.floor(id / 5);
  const top = [0, 9, 3, 0, 3][n % 5]!;
  return { ...f, plain: 2, top, bottom: [5, 7, 4, 0, 7, 5, 1][(id * 3) % 7]!, coat: 0, shoes: 0, acc: off && f.acc === GLASSES ? GLASSES : 0, gem: 0, pat: 0, c1: EASY[(id * 4) % 7]!, c2: "#ffffff", c3: LOW[(id * 2) % 5]!, shoeC: calmShoe(f.shoeC) };
}
