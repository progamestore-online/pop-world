// Serves the game and passes everything under /api to the one shared world.
export { World } from "./world.ts";
export interface Env { ASSETS: { fetch: (r: Request) => Promise<Response> }; WORLD: DurableObjectNamespace }
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      // Only pages of this game may change anything
      const from = req.headers.get("origin");
      if (req.method !== "GET" && from && from !== url.origin) return new Response("no", { status: 403 });
      return env.WORLD.get(env.WORLD.idFromName("world")).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};
