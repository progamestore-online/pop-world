// Serves the game, passes everything under /api to the one shared world, and lets a player's own AI assistant make songs for their artist.
import { type AuthRequest, type OAuthHelpers, OAuthProvider } from "@cloudflare/workers-oauth-provider";
import { rude } from "../web/src/game/safe.ts";
import { hexOf, markOf } from "./key.ts";
import { type Linked, mcp } from "./mcp.ts";
import { Studio } from "./studio.ts";
import { World } from "./world.ts";
export { Studio, World };
export interface Env { ASSETS: { fetch: (r: Request) => Promise<Response> }; WORLD: DurableObjectNamespace<World>; STUDIO: DurableObjectNamespace<Studio> }
type Full = Env & { OAUTH_KV: unknown; OAUTH_PROVIDER: OAuthHelpers };

const json = (v: unknown, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...more } });
const world = (env: Env) => env.WORLD.get(env.WORLD.idFromName("world"));
const studio = (env: Env) => env.STUDIO.get(env.STUDIO.idFromName("studio"));
const ipOf = (req: Request) => req.headers.get("cf-connecting-ip") ?? "";
const random = () => hexOf(crypto.getRandomValues(new Uint8Array(16)));
/** What a page of ours may not be put inside, so nobody can trick a player into pressing Allow. */
const ALONE = { "x-frame-options": "DENY", "content-security-policy": "frame-ancestors 'none'", "referrer-policy": "no-referrer", "cache-control": "no-store" };
const MOST_LINKS = 10;

/** The sign-in library keeps its notes in a store with these calls. Ours lives next to the songs. */
const store = (env: Env) => {
  const s = studio(env);
  return {
    get: async (k: string, o?: string | { type?: string }) => { const v = await s.kvGet(k); return v !== null && (typeof o === "string" ? o : o?.type) === "json" ? JSON.parse(v) : v; },
    put: (k: string, v: string, o?: { expirationTtl?: number; expiration?: number }) => s.kvPut(k, v, o?.expiration ? o.expiration * 1000 : Date.now() + (o?.expirationTtl ?? 400 * 86_400) * 1000),
    delete: (k: string) => s.kvDelete(k),
    list: async (o: { prefix?: string; limit?: number; cursor?: string } = {}) => {
      const most = Math.min(o.limit ?? 1000, 1000);
      const keys = await s.kvList(o.prefix ?? "", most + 1, o.cursor ?? "");
      const page = keys.slice(0, most).map((name) => ({ name }));
      return keys.length > most ? { keys: page, list_complete: false, cursor: page.at(-1)!.name } : { keys: page, list_complete: true };
    },
  };
};
/** What an assistant calls itself. Only the player who links it sees this, and it can be anything, so it is cleaned first. */
const calls = (name: unknown) => { const n = String(name ?? "").replace(/[^\p{L}\p{N} &-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 30); return n && !rude(n) ? n : "An AI assistant"; };
const cookie = (id: string) => `__Host-pw-${id.slice(0, 12)}`;
const nonceOf = (req: Request, id: string) => (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${cookie(id)}=`))?.split("=")[1] ?? "";

/** An assistant asks to be linked. The question goes to a page of the game, where the player's artist is. */
async function authorize(req: Request, env: Full): Promise<Response> {
  const stop = (t: string) => new Response(t, { status: 400, headers: { "content-type": "text/plain; charset=utf-8", ...ALONE } });
  if (req.method !== "GET") return new Response(null, { status: 405 });
  if (await studio(env).busy(`ask ${ipOf(req)}`, 30)) return stop("Too many tries. Wait a few minutes.");
  let a: AuthRequest;
  try { a = await env.OAUTH_PROVIDER.parseAuthRequest(req); } catch { return stop("This link doesn't work. Start again from your AI app."); }
  const client = a.clientId ? await env.OAUTH_PROVIDER.lookupClient(a.clientId) : null;
  if (!client || !a.redirectUri || a.responseType !== "code" || !a.codeChallenge) return stop("This link doesn't work. Start again from your AI app.");
  const to = new URL(a.redirectUri);
  if (/^(javascript|data|vbscript|blob|file|about):$/.test(to.protocol)) return stop("This link doesn't work. Start again from your AI app.");
  const host = /^https?:$/.test(to.protocol) ? (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(to.hostname) ? "an app on this device" : to.hostname) : "an app on this device";
  const [id, nonce] = [random(), random()];
  await studio(env).asked(id, nonce, { req: JSON.stringify(a), client: calls(client.clientName), host });
  return new Response(null, { status: 302, headers: { location: `/link?r=${id}`, "set-cookie": `${cookie(id)}=${nonce}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600`, ...ALONE } });
}

/** Everything the game itself asks about AI songs. */
async function songs(req: Request, env: Full, path: string): Promise<Response> {
  const s = studio(env), url = new URL(req.url);
  if (await s.busy(`ai ${ipOf(req)}`, 400)) return json({ error: "slow down" }, 429);
  if (path === "ask" && req.method === "GET") {
    const id = url.searchParams.get("r") ?? "";
    const a = await s.ask(id, nonceOf(req, id));
    return a ? json({ client: a.client, host: a.host }) : json({ error: "gone" }, 404);
  }
  const me = await markOf(req);
  const body = req.method === "POST" ? ((await req.json().catch(() => ({}))) as Record<string, unknown> | null) ?? {} : {};
  const gid = String(body.gid ?? url.searchParams.get("gid") ?? "");
  const act = me && /^[a-z0-9]{3,12}$/.test(gid) ? `${me}-${gid}` : "";
  const end = (id: string) => ({ "set-cookie": `${cookie(id)}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0` });
  if (path === "no" && req.method === "POST") {
    const id = String(body.r ?? "");
    const a = await s.answer(id, nonceOf(req, id));
    if (!a) return json({ error: "gone" }, 404);
    const r = JSON.parse(a.req) as AuthRequest;
    const to = new URL(r.redirectUri);
    to.searchParams.set("error", "access_denied");
    if (r.state) to.searchParams.set("state", r.state);
    return json({ to: to.href }, 200, end(id));
  }
  if (path === "allow" && req.method === "POST") {
    const id = String(body.r ?? ""), nonce = nonceOf(req, id);
    let who = act;
    if (typeof body.code === "string") {
      const r = /^\d{8}$/.test(body.code) ? await s.redeem(id, nonce, body.code) : {};
      if (!r.act) return json({ error: r.over ? "gone" : "code" }, r.over ? 404 : 400);
      who = r.act;
    }
    if (!who || !(await world(env).card(who))) return json({ error: "artist" }, 400);
    const a = await s.answer(id, nonce);
    if (!a) return json({ error: "gone" }, 404);
    const old = (await env.OAUTH_PROVIDER.listUserGrants(who)).items.sort((x, y) => y.createdAt - x.createdAt);
    for (const g of old.slice(MOST_LINKS - 1)) await env.OAUTH_PROVIDER.revokeGrant(g.id, who);
    const r = await env.OAUTH_PROVIDER.completeAuthorization({ request: JSON.parse(a.req) as AuthRequest, userId: who, scope: ["songs"], metadata: { client: a.client }, props: { act: who, client: a.client } satisfies Linked });
    return json({ to: r.redirectTo }, 200, end(id));
  }
  // The rest is about an artist of the player who asks
  if (!act) return json({ error: "who" }, 401);
  if (path === "songs" && req.method === "GET") {
    const links = (await env.OAUTH_PROVIDER.listUserGrants(act)).items.map((g) => ({ id: g.id, client: String((g.metadata as { client?: string } | undefined)?.client ?? ""), at: g.createdAt * 1000 }));
    return json({ songs: await s.waiting(act), links });
  }
  if (req.method !== "POST") return json({ error: "no" }, 404);
  if (path === "code") return (await world(env).card(act)) ? json({ code: await s.newCode(act) }) : json({ error: "artist" }, 400);
  if (path === "take") return json({ ok: await s.take(act, Number(body.n) || 0) });
  if (path === "unlink") { await env.OAUTH_PROVIDER.revokeGrant(String(body.link ?? ""), act); return json({ ok: true }); }
  if (path === "forget") {
    for (const g of (await env.OAUTH_PROVIDER.listUserGrants(act)).items) await env.OAUTH_PROVIDER.revokeGrant(g.id, act);
    await s.forget(act);
    return json({ ok: true });
  }
  return json({ error: "no" }, 404);
}

const DAY = 86_400;
const provider = new OAuthProvider<Full>({
  apiRoute: "/mcp",
  apiHandler: { fetch: async (req, env, ctx) => {
    const me = (ctx as unknown as { props: Linked }).props;
    return mcp(req as unknown as Request, me, { card: async (id) => (await world(env).card(id)) as never, studio: studio(env) as never });
  } },
  defaultHandler: { fetch: async (req, env) => {
    const path = new URL(req.url).pathname;
    return path === "/authorize" ? authorize(req as unknown as Request, env) : songs(req as unknown as Request, env, path.slice(8));
  } },
  authorizeEndpoint: "/authorize", tokenEndpoint: "/token", clientRegistrationEndpoint: "/register",
  scopesSupported: ["songs"], accessTokenTTL: 3600, refreshTokenTTL: 180 * DAY, clientRegistrationTTL: 200 * DAY, allowPlainPKCE: false,
  resourceMetadata: { resource_name: "Pop World" },
  onError: () => undefined,
});
const SIGN = /^\/(mcp|authorize|token|register)$|^\/\.well-known\/oauth-|^\/api\/ai\//;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      // Only pages of this game may change anything
      const from = req.headers.get("origin");
      if (req.method !== "GET" && from && from !== url.origin) return new Response("no", { status: 403 });
    }
    if (SIGN.test(url.pathname)) {
      if (Number(req.headers.get("content-length") ?? 0) > 60_000) return new Response(null, { status: 413 });
      if (url.pathname === "/register" && await studio(env).busy(`new ${ipOf(req)}`, 20)) return json({ error: "slow down" }, 429);
      if (url.pathname === "/token" && await studio(env).busy(`token ${ipOf(req)}`, 600)) return json({ error: "slow down" }, 429);
      return provider.fetch(req as never, { ...env, OAUTH_KV: store(env) } as never, ctx) as unknown as Promise<Response>;
    }
    if (url.pathname.startsWith("/api/")) return world(env).fetch(req);
    const page = await env.ASSETS.fetch(req);
    if (url.pathname !== "/link") return page;
    const h = new Headers(page.headers);
    for (const [k, v] of Object.entries(ALONE)) h.set(k, v);
    return new Response(page.body, { status: page.status, headers: h });
  },
};
