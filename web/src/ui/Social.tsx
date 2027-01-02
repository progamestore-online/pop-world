// The artists' own network: a feed of everyone you follow, a place to find new artists, and a wall for each of them.
import { useEffect, useMemo, useState } from "react";
import type { Scene } from "../art/scenes.ts";
import type { BeatId } from "../audio/beats.ts";
import { hush, stop, track } from "../audio/music.ts";
import { COUNTRIES, placeOf, REGIONS } from "../game/atlas.ts";
import { type Card, type CardSong, COMMENTS, TOPICS } from "../game/card.ts";
import { npcCard, NPCS, today } from "../game/others.ts";
import { dice, talent } from "../game/people.ts";
import { bestParts, countryOf, type Post, share, short, solo, type Style, STYLES, titleOf, TOURS, VIDEOS } from "../game/state.ts";
import { report, type Said, talks } from "../net/world.ts";
import { Btn, Face, Go, Icon, Page, Picture, Round } from "./bits.tsx";
import { useGame } from "./game.tsx";
import { cityOf } from "./Live.tsx";
import { list, type Taken, TakeRoom } from "./Make.tsx";
import { Performance, type Tune } from "./Performance.tsx";

const PLACE: Record<Post["k"], Scene> = { video: "rooftop", show: "festival", practice: "hall", studio: "booth", hello: "room", award: "tv", cover: "booth", fans: "busker", clip: "hall", tour: "festival", race: "tv" };
export const sceneOf = (c: Card, p: Post): Scene => (p.k === "video" ? VIDEOS[p.v ?? c.songs.find((x) => x.id === p.s)?.video ?? 1]!.where : p.k === "show" && c.fans < 20000 ? "club" : p.k === "clip" ? (["hall", "rooftop", "busker", "room"] as const)[p.n % 4]! : p.k === "cover" ? (["booth", "room"] as const)[p.n % 2]! : PLACE[p.k]);
export const songName = (x: CardSong) => x.title ?? titleOf(x);
/** Whose song a cover is of, and what it is called. */
function original(p: Post, card: (g: string) => Card | undefined): { title: string; by?: Card } {
  const by = p.o ? card(p.o) : undefined;
  const x = by?.songs.find((q) => q.id === p.s);
  return { title: x ? songName(x) : track(p.s || "skies").title, by };
}
export function caption(c: Card, p: Post, card: (g: string) => Card | undefined): string {
  const x = c.songs.find((q) => q.id === p.s);
  const t = x ? songName(x) : p.s ? track(p.s).title : "";
  switch (p.k) {
    case "video": return `${c.posts.some((q) => q.k === "video" && q.s === p.s && q.n < p.n) ? "New video" : "New song"}: ${t}`;
    case "show": { const city = p.c === undefined ? cityOf(p.r, p.w + p.n) : COUNTRIES[p.c]!.city; return p.tn === undefined ? `Live in ${city}` : `${TOURS[p.tn]}: ${city}`; }
    case "tour": return `We finished the ${TOURS[p.tn ?? 0]}!${p.g ? ` ${list(p.g.map((i) => COUNTRIES[i]!.city))}.` : ""}`.replace("We", c.cast.length > 1 ? "We" : "I");
    case "race": return c.cast.length > 1 ? "We won this week's chart race!" : "I won this week's chart race!";
    case "practice": return "Practice day";
    case "studio": return "In the studio";
    case "hello": return "Hello, world!";
    case "award": return "We won an award!";
    case "clip": return p.band ? "Watch our moves" : p.take ? "Watch my moves" : p.voice ? "My way of singing it" : `A little bit of ${t}`;
    case "fans": return `With fans in ${cityOf(p.r, p.w + p.n)}`;
    case "cover": { const o = original(p, card); return o.by ? `Cover of ${o.title} by ${o.by.name}` : `Cover of ${o.title}`; }
  }
}
export const when = (p: Post) => { const d = p.t ? today() - p.t : -1; return d < 0 ? "Earlier" : d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`; };
/** Hearts from fans in the game grow with the artist. Hearts from other players' artists are counted apart. */
const fanHearts = (c: Card, p: Post) => Math.round((c.fans ** 0.86 * (0.05 + dice(p.n * 37 + c.name.length)() * 0.08)) * (p.k === "video" || p.k === "award" || p.k === "race" ? 1.6 : 1));
/** What a post sounds like, if it does. */
function tuneOf(c: Card, p: Post): Tune | undefined {
  if (p.k === "fans" || p.k === "hello") return undefined;
  const x = c.songs.find((q) => q.id === p.s) ?? c.songs[0];
  const id = p.s || x?.id;
  if (!id) return undefined;
  const who = p.k === "cover" || !x?.who.length ? bestParts(c) : x.who;
  return { id, beat: (p.b ?? x?.beat ?? track(id).beats[0]!) as BeatId, who, ready: 1, voiceless: !!c.npc, dance: x?.dance, take: p.take, voice: p.voice, band: p.band ?? (p.k === "video" ? x?.band : undefined) };
}
/** Two fans say cheese with the artist. They are made up, like everyone here. */
function withFans(c: Card, p: Post): Card {
  const r = dice(p.n * 83 + p.r * 7 + 1);
  const home = COUNTRIES.map((x, i) => (x.r === p.r ? i : -1)).filter((i) => i >= 0);
  const fan = () => { let t = talent(1000 + Math.floor(r() * 8_000_000)); for (let i = 0; i < 60 && !home.includes(t.country); i++) t = talent(1000 + Math.floor(r() * 8_000_000)); return t; };
  const two = [fan(), fan()];
  const main = c.cast.slice(0, 3);
  return { ...c, cast: [{ id: two[0]!.id, name: "" }, ...main, { id: two[1]!.id, name: "" }], fits: [two[0]!.fit, ...c.fits.slice(0, main.length), two[1]!.fit], roles: Array.from({ length: main.length + 2 }, () => "dance" as const) };
}
const Shot = ({ c, p, live, foot }: { c: Card; p: Post; live?: boolean; foot?: number }) => <Picture a={p.k === "fans" ? withFans(c, p) : c} where={sceneOf(c, p)} label="" live={live} foot={foot} />;

type Item = { c: Card; p: Post };
/** Newest first, and artists take turns within a day. */
const sorted = (items: Item[]) => {
  const spot = ({ c, p }: Item) => dice(p.n * 7 + c.fans + c.name.length * 131)();
  return items.map((i) => ({ i, k: (i.p.t ?? 0) + spot(i) * 0.9 })).sort((a, b) => b.k - a.k).map((x) => x.i);
};
const FollowBtn = ({ c, small }: { c: Card; small?: boolean }) => { const { s, follow } = useGame(); const on = s.follows.includes(c.gid); return c.mine ? null : <Btn kind={`${small ? "small" : ""} ${on ? "" : "go"}`} label={`${on ? "Unfollow" : "Follow"} ${c.name}`} onClick={() => follow(c.gid)}>{on ? "Following" : "Follow"}</Btn>; };
const fromOf = (c: Card) => COUNTRIES[countryOf(c)]!.name;

/** One post with its picture or clip, hearts and comments. */
export function PostCard({ c, p, playing, onPlay, open }: Item & { playing: boolean; onPlay: () => void; open?: boolean }) {
  const { s, go, heart, card } = useGame();
  const [talking, setTalking] = useState(!!open);
  const key = `${c.gid}:${p.n}`;
  const on = s.likes.includes(key);
  const tune = tuneOf(c, p);
  const real = Math.max(c.likes?.[p.n] ?? 0, on ? 1 : 0);
  const said = Math.max(c.talks?.[p.n] ?? 0, s.said[key]?.length ?? 0) + guests(c, p).length;
  const o = p.k === "cover" ? original(p, card) : undefined;
  return (
    <article className="post" aria-label={`${c.name}: ${caption(c, p, card)}`}>
      <div className="by"><button type="button" className="whom" onClick={() => go({ k: "visit", gid: c.gid })}><Face id={c.cast[0]!.id} fit={c.fits[0]} pal={c.pal} size={42} /><span><b>{c.name}</b><small>{when(p)}</small></span></button>{!s.follows.includes(c.gid) && <FollowBtn c={c} small />}</div>
      <div className="frame">
        {playing && tune ? <Performance a={c} song={tune} where={sceneOf(c, p)} what={p.k === "video" ? "show" : "hook"} crowd={p.k === "show" || p.k === "tour" ? 0.9 : 0} heat={0.8} onEnd={onPlay} /> : <Shot c={c} p={p} />}
        {tune && <button type="button" className={`hit ${playing ? "on" : ""}`} aria-label={playing ? "Stop" : `Play ${caption(c, p, card)}`} onClick={() => { hush(); stop(); onPlay(); }}><Icon n={playing ? "stop" : "play"} /></button>}
      </div>
      <div className="acts2">
        <Round n="heart" label={on ? "Take the heart back" : "Send a heart"} on={on} onClick={() => heart(c.gid, p)} />
        <Round n="talk" label="Comments" on={talking} onClick={() => setTalking(!talking)} />
        <span className="soft">{short(fanHearts(c, p) + real)} hearts{real > 0 ? `, ${real} from ${real === 1 ? "an artist" : "artists"}` : ""}</span>
      </div>
      <p className="cap2">{caption(c, p, card)}{o?.by && !o.by.mine && <> <button type="button" className="link" onClick={() => go({ k: "visit", gid: o.by!.gid })}>See {o.by.name}</button></>}</p>
      {talking ? <Comments c={c} p={p} /> : said > 0 && <button type="button" className="link" onClick={() => setTalking(true)}>{said === 1 ? "See 1 comment" : `See ${said} comments`}</button>}
    </article>
  );
}
/** A few of the game's own artists stop by most posts. */
function guests(c: Card, p: Post): { gid: string; c: number }[] {
  const r = dice(p.n * 53 + c.name.length * 977 + Math.round(c.cast[0]!.id % 9973));
  const n = c.fans < 200 ? 0 : 1 + Math.floor(r() * 3);
  const fit = p.k === "cover" ? "Covers" : p.k === "show" || p.k === "fans" || p.k === "tour" ? "Shows" : p.k === "practice" || p.k === "clip" ? "Moves" : p.k === "video" ? "Song" : "Kind";
  const t = TOPICS.find((x) => x.name === fit)!;
  const out: { gid: string; c: number }[] = [];
  for (let i = 0; i < n; i++) { const gid = `npc${Math.floor(r() * NPCS)}`; if (gid !== c.gid && !out.some((x) => x.gid === gid)) out.push({ gid, c: t.from + Math.floor(r() * (t.to - t.from)) }); }
  return out;
}
function Comments({ c, p }: Item) {
  const { s, a, shelf, go, card, comment, around } = useGame();
  const [all, setAll] = useState<Said[]>([]);
  const [pick, setPick] = useState(false);
  const [topic, setTopic] = useState(0);
  const mine = s.said[`${c.gid}:${p.n}`] ?? [];
  // This artist's own posts are known to the world under a longer id
  const id = c.mine ? (around.cards.find((x) => x.mine && x.gid.endsWith(`-${c.gid}`))?.gid ?? "") : c.gid;
  useEffect(() => { let gone = false; if (id) void talks(shelf.key, id, p.n).then((t) => { if (!gone) setAll(t); }); return () => { gone = true; }; }, [id, p.n, shelf.key]);
  const others = all.filter((x) => !(x.mine && x.by.endsWith(`-${a.gid}`)));
  const t = TOPICS[topic]!;
  const Line = ({ gid, name, c: k, id: face, fit, pal }: { gid: string; name: string; c: number; id?: number; fit?: Card["fits"][number]; pal?: number }) => <p className="line">{face !== undefined && <Face id={face} fit={fit} pal={pal} size={28} />}<span><button type="button" className="link strong" onClick={() => go({ k: "visit", gid })}>{name}</button> {COMMENTS[k]}</span></p>;
  return (
    <div className="talk">
      {mine.map((k) => <div key={k} className="row"><Line gid={a.gid} name={a.name} c={k} id={a.cast[0]!.id} fit={a.fits[0]} pal={a.pal} /><button type="button" className="link" onClick={() => comment(c.gid, p, k)}>Take back</button></div>)}
      {others.map((x) => { const k = card(x.by); return <Line key={`${x.by}${x.c}`} gid={x.by} name={k?.name ?? x.name} c={x.c} id={k?.cast[0]!.id} fit={k?.fits[0]} pal={k?.pal} />; })}
      {guests(c, p).map((x) => { const k = npcCard(x.gid)!; return <Line key={x.gid} gid={x.gid} name={k.name} c={x.c} id={k.cast[0]!.id} fit={k.fits[0]} pal={k.pal} />; })}
      {pick ? <>
        <div className="chips topics">{TOPICS.map((x, i) => <button type="button" key={x.name} className={`chip ${i === topic ? "on" : ""}`} aria-pressed={i === topic} onClick={() => setTopic(i)}>{x.name}</button>)}</div>
        <div className="says">{COMMENTS.slice(t.from, t.to).map((x, i) => <button type="button" key={x} className="say" disabled={mine.includes(t.from + i)} onClick={() => { comment(c.gid, p, t.from + i); setPick(false); }}>{x}</button>)}</div>
      </> : <Btn kind="small" disabled={mine.length >= 5} onClick={() => setPick(true)}>{mine.length >= 5 ? "5 comments is the most" : "Add a comment"}</Btn>}
    </div>
  );
}

/** Everyone you follow, mixed, with your own posts in between. */
export function Feed() {
  const { s, cards, setTab, go } = useGame();
  const [many, setMany] = useState(8);
  const [now, setNow] = useState("");
  const items = useMemo(() => sorted(cards.filter((c) => c.mine || s.follows.includes(c.gid)).flatMap((c) => c.posts.map((p) => ({ c, p })))), [cards, s.follows]);
  return (
    <div className="home"><div className="scroll feed">
      <div className="row head"><h1 className="grow">Your feed</h1><Btn kind="small" onClick={() => go({ k: "post" })}>New post</Btn></div>
      {!s.follows.length && <div className="empty"><p>Follow a few artists and their songs, clips and pictures show up here.</p><Go onClick={() => setTab("find")}>Find artists</Go></div>}
      {items.slice(0, many).map(({ c, p }) => { const k = `${c.gid}:${p.n}`; return <PostCard key={k} c={c} p={p} playing={now === k} onPlay={() => setNow(now === k ? "" : k)} />; })}
      {items.length > many && <Btn onClick={() => setMany(many + 8)}>More posts</Btn>}
    </div></div>
  );
}

const KINDS: [string, Style[]][] = [["Everyone", ["star", "guitar", "piano", "group", "band"]], ["Singers", ["star", "guitar", "piano"]], ["Groups", ["group"]], ["Bands", ["band"]]];
/** Artists from all over the world, to look at and follow. */
export function Find() {
  const { s, cards, go } = useGame();
  const [see, setSee] = useState<"artists" | "clips">("artists");
  const [kind, setKind] = useState(0);
  const [r, setR] = useState(-1);
  const [many, setMany] = useState(12);
  const { card } = useGame();
  // Who is already followed stays where they were until the page is opened again
  const [had] = useState(s.follows);
  const hits = useMemo(() => cards.filter((c) => !c.mine && KINDS[kind]![1].includes(c.style) && (r < 0 || COUNTRIES[countryOf(c)]!.r === r)).map((c) => ({ c, k: (had.includes(c.gid) ? -2 : 0) + (c.npc ? 0 : 0.35) + dice(today() * 3 + c.name.length * 101 + (c.cast[0]!.id % 7919))() })).sort((x, y) => y.k - x.k).map((x) => x.c), [cards, kind, r, had]);
  const clips = useMemo(() => sorted(hits.flatMap((c) => c.posts.slice(0, 4).map((p) => ({ c, p })))), [hits]);
  const more = see === "artists" ? hits.length : clips.length;
  return (
    <div className="home"><div className="scroll">
      <h1>Discover</h1>
      <div className="chips slide"><button type="button" className={`chip ${see === "artists" ? "on" : ""}`} aria-pressed={see === "artists"} onClick={() => { setSee("artists"); setMany(12); }}>Artists</button><button type="button" className={`chip ${see === "clips" ? "on" : ""}`} aria-pressed={see === "clips"} onClick={() => { setSee("clips"); setMany(12); }}>Posts</button><i className="gap" />{KINDS.map(([n], i) => <button type="button" key={n} className={`chip ${i === kind ? "on" : ""}`} aria-pressed={i === kind} onClick={() => { setKind(i); setMany(12); }}>{n}</button>)}</div>
      <div className="chips slide">{[{ name: "All the world" }, ...REGIONS].map((x, i) => <button type="button" key={x.name} className={`chip ${i - 1 === r ? "on" : ""}`} aria-pressed={i - 1 === r} onClick={() => { setR(i - 1); setMany(12); }}>{x.name}</button>)}</div>
      {see === "artists" ? <div className="people">{hits.slice(0, many).map((c) => <div key={c.gid} className="person"><button type="button" className="look" aria-label={`Open ${c.name}`} onClick={() => go({ k: "visit", gid: c.gid })}><Picture a={c} where={c.style === "band" ? "club" : "rooftop"} label="" foot={0.95} /><span><b>{c.name}</b><small>{STYLES[c.style].name}, {fromOf(c)}</small><small>{short(c.fans + c.followers)} followers</small></span></button><FollowBtn c={c} small /></div>)}</div>
        : <div className="wall">{clips.slice(0, many).map(({ c, p }) => <button type="button" key={`${c.gid}${p.n}`} className="sq" aria-label={`${c.name}: ${caption(c, p, card)}`} onClick={() => go({ k: "visit", gid: c.gid, post: p.n })}><Shot c={c} p={p} foot={0.92} /><span>{c.name}</span></button>)}</div>}
      {!hits.length && <p>Nobody here yet. Try another part of the world.</p>}
      {more > many && <Btn onClick={() => setMany(many + 12)}>Show more</Btn>}
    </div></div>
  );
}

const JOB = { dance: "Sings and dances.", mic: "Lead singer.", guitar: "Guitar.", bass: "Bass.", keys: "Keys.", drums: "Drums." } as const;
/** An artist's own page: who they are, their numbers, and everything they have posted. */
export function Profile({ gid, post }: { gid: string; post?: number }) {
  const { s, shelf, card, go, change, tell, back } = useGame();
  const c = card(gid);
  const [on, setOn] = useState<number | undefined>(post);
  const [now, setNow] = useState("");
  const [see, setSee] = useState<"posts" | "songs" | "who">("posts");
  const [ask, setAsk] = useState(false);
  const [many, setMany] = useState(24);
  if (!c) return <div className="home"><div className="scroll pad"><h1>Not here right now</h1><p>This artist isn't in the world at the moment.</p></div></div>;
  const homes = [...new Set(c.cast.map((m) => COUNTRIES[talent(m.id).country]!.name))];
  const shown = c.posts.find((p) => p.n === on);
  return (
    <div className="home"><div className="scroll profile">
      <div className="top2">
        <Face id={c.cast[0]!.id} fit={c.fits[0]} pal={c.pal} size={92} mood="joy" />
        <div className="facts"><div className="fact"><b>{c.posts.length}</b><small>posts</small></div><div className="fact"><b>{short(c.fans + c.followers)}</b><small>followers</small></div>{c.mine ? <div className="fact"><b>{s.follows.length}</b><small>following</small></div> : <div className="fact"><b>{c.songs.length}</b><small>{c.songs.length === 1 ? "song" : "songs"}</small></div>}</div>
      </div>
      <h1>{c.name}</h1>
      <p className="soft">{STYLES[c.style].name}. From {list(homes.slice(0, 3))}{homes.length > 3 ? " and more" : ""}.{c.followers > 0 ? ` ${c.followers} other ${c.followers === 1 ? "artist follows" : "artists follow"} ${c.mine ? "you" : "them"}.` : ""}</p>
      {c.mine ? <div className="row"><Btn kind="go" onClick={() => go({ k: "post" })}>New post</Btn><Btn onClick={() => go({ k: "dress" })}>Outfits</Btn><Round n="settings" label="Settings" onClick={() => go({ k: "settings" })} /></div> : <FollowBtn c={c} />}
      <div className="chips">{([["posts", "Posts"], ["songs", "Songs"], ["who", c.cast.length > 1 ? "Who's who" : "The singer"]] as const).map(([k, n]) => <button type="button" key={k} className={`chip ${see === k ? "on" : ""}`} aria-pressed={see === k} onClick={() => setSee(k)}>{n}</button>)}</div>
      {see === "posts" && <>
        {shown && <PostCard key={shown.n} c={c} p={shown} playing={now === "one"} onPlay={() => setNow(now ? "" : "one")} />}
        <div className="wall">{c.posts.slice(0, many).map((p) => <button type="button" key={p.n} className={`sq ${p.n === on ? "on" : ""}`} aria-label={caption(c, p, card)} onClick={() => { setNow(""); setOn(p.n); window.setTimeout(() => document.querySelector(".profile .post")?.scrollIntoView({ block: "start", behavior: "smooth" }), 60); }}><Shot c={c} p={p} foot={0.92} />{tuneOf(c, p) && <Icon n="play" />}</button>)}</div>
        {c.posts.length > many && <Btn onClick={() => setMany(many + 24)}>Show more</Btn>}
        {!c.posts.length && <p>No posts yet.</p>}
      </>}
      {see === "songs" && <div>{c.songs.map((q, i) => <div key={`${q.id}${i}`} className="li"><Icon n="note" /><span className="grow"><b>{songName(q)}</b><small>{short(q.total)} plays{q.peak <= 60 ? `, best place ${q.peak}` : ""}</small></span>{!c.mine && <Btn kind="small" onClick={() => go({ k: "post", what: "cover", of: c.gid, song: q.id })}>Cover it</Btn>}</div>)}{!c.songs.length && <p>No songs yet.</p>}</div>}
      {see === "who" && <div>{c.cast.map((m, i) => { const t = talent(m.id); return <div key={m.id} className="li"><Face id={m.id} fit={c.fits[i]} pal={c.pal} size={50} /><span className="grow"><b>{m.name}</b><small>{t.age}, from {COUNTRIES[t.country]!.name}. {JOB[c.roles[i]!]}</small></span></div>; })}</div>}
      {!c.mine && !c.npc && (ask ? <div className="row"><Btn onClick={() => setAsk(false)}>Keep</Btn><Btn kind="bad" onClick={() => { change((q) => { q.hidden.push(c.gid); q.follows = q.follows.filter((g) => g !== c.gid); }); void report(shelf.key, c.gid); tell("Thank you. You won't see this artist again."); back(); }}>Report and hide</Btn></div> : <button type="button" className="link soft" onClick={() => setAsk(true)}>This name isn't nice</button>)}
    </div></div>
  );
}

/** Make a post: a clip, a cover, a video or a picture with fans. There is no limit. */
export function Compose({ what, of, song }: { what?: "clip" | "cover" | "fans" | "video"; of?: string; song?: string }) {
  const { s, a, cards, card, change, go, back, tell } = useGame();
  const [k, setK] = useState(what);
  const [src, setSrc] = useState<{ gid: string; id: string } | undefined>(of && song ? { gid: of, id: song } : undefined);
  const [own, setOwn] = useState(a.songs.length === 1 ? 0 : -1);
  const [v, setV] = useState(1);
  const [set, setSet] = useState(false);
  const [r, setR] = useState(() => a.fans.indexOf(Math.max(...a.fans)));
  const me = cards.find((c) => c.mine)!;
  const done = (p: Parameters<typeof share>[1]) => { const won = change((x) => share(x, p)); tell(`Posted! +${short(won)} fans`); go({ k: "tabs" }); go({ k: "visit", gid: a.gid }); };
  if (!k) {
    const any = a.songs.length > 0;
    return (
      <Page title="New post" back={back}>
        <div className="tiles">
          <button type="button" className="tile" disabled={!any} onClick={() => setK("clip")}><Icon n="clips" /><span className="grow"><b>A clip</b><small>{any ? "Move or sing one of your songs with your finger." : "Release a song first."}</small></span></button>
          <button type="button" className="tile" onClick={() => setK("cover")}><Icon n="mic" /><span className="grow"><b>A cover</b><small>Sing another artist's song your way.</small></span></button>
          <button type="button" className="tile" disabled={!any} onClick={() => setK("video")}><Icon n="play" /><span className="grow"><b>A video</b><small>{any ? "Film a whole song somewhere new." : "Release a song first."}</small></span></button>
          <button type="button" className="tile" onClick={() => setK("fans")}><Icon n="acts" /><span className="grow"><b>A picture with fans</b><small>Say cheese somewhere in the world.</small></span></button>
        </div>
      </Page>
    );
  }
  const leave = () => (what ? back() : setK(undefined));
  if (k === "fans") {
    const p: Post = { n: a.seq + 1, t: today(), k: "fans", s: "", r, w: 1 };
    return (
      <Page title="A picture with fans" back={leave} stage={<Shot c={me} p={p} live />} foot={<Go onClick={() => done({ k: "fans", s: "", r })}>Post it</Go>}>
        <p>Where are you today?</p>
        <div className="chips">{REGIONS.map((x, i) => <button type="button" key={x.name} className={`chip ${i === r ? "on" : ""}`} aria-pressed={i === r} onClick={() => setR(i)}>{x.name}</button>)}</div>
        <p className="soft">Fans in {placeOf(r)} will love it.</p>
      </Page>
    );
  }
  if (k === "cover" && !src) {
    const songs = cards.filter((c) => !c.mine && c.songs.length).sort((x, y) => Number(s.follows.includes(y.gid)) - Number(s.follows.includes(x.gid)) || y.fans - x.fans).slice(0, 24);
    return <Page title="Whose song?" back={leave}><p>Artists you follow come first.</p><div>{songs.map((c) => <button type="button" key={c.gid} className="li" onClick={() => setSrc({ gid: c.gid, id: c.songs[0]!.id })}><Face id={c.cast[0]!.id} fit={c.fits[0]} pal={c.pal} size={46} /><span className="grow"><b>{songName(c.songs[0]!)}</b><small>{c.name}</small></span></button>)}</div></Page>;
  }
  if (k !== "cover" && !a.songs[own]) {
    return <Page title="Which song?" back={leave}><div>{a.songs.map((x, i) => <button type="button" key={`${x.id}${x.n ?? x.week}`} className="li" onClick={() => setOwn(i)}><Icon n="note" /><span className="grow"><b>{titleOf(x)}</b><small>{short(x.total)} plays</small></span></button>)}{!a.songs.length && <p>Release a song first.</p>}</div></Page>;
  }
  const again = () => (a.songs.length > 1 ? setOwn(-1) : leave());
  if (k === "video" && !set) {
    return (
      <Page title="Film a video" back={again} stage={<Picture a={a} where={VIDEOS[v]!.where} live label={`${a.name} at the ${VIDEOS[v]!.name}`} />} foot={<Go onClick={() => setSet(true)}>Film it here</Go>}>
        <div className="tiles">{VIDEOS.map((x, i) => <button type="button" key={x.name} className={`tile ${i === v ? "on" : ""}`} aria-pressed={i === v} onClick={() => setV(i)}><span className="grow"><b>{x.name}</b><small>{x.line}</small></span></button>)}</div>
      </Page>
    );
  }
  const mine = k === "cover" ? undefined : a.songs[own]!;
  const by = src ? card(src.gid) : undefined;
  const id = mine?.id ?? src!.id;
  const beat: BeatId = mine?.beat ?? ({ star: "dance", guitar: "folk", piano: "piano", group: "disco", band: "rock" } as const)[a.style];
  const finish = (t: Taken) => done({ k, s: id, b: beat, r: by ? COUNTRIES[countryOf(by)]!.r : COUNTRIES[countryOf(a)]!.r, ...(k === "cover" ? { o: src!.gid } : {}), ...(k === "video" ? { v } : {}), ...t });
  return <TakeRoom a={a} title={mine ? titleOf(mine) : original({ n: 0, k: "cover", s: id, r: 0, w: 0, o: src!.gid }, card).title} song={{ id, beat, who: mine?.who.length ? mine.who : bestParts(a), dance: mine?.dance }} where={k === "cover" ? "booth" : k === "video" ? VIDEOS[v]!.where : solo(a) ? "rooftop" : "hall"} what={k === "video" ? "show" : "hook"} back={() => (k === "cover" ? (of ? leave() : setSrc(undefined)) : k === "video" ? setSet(false) : again())} done={finish} word="Post it" />;
}
