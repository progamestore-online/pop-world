// Keeps the game's own files so it opens without a connection. Shared charts always come from the network.
const PAGES = "pop-world-pages-1", FILES = "pop-world-files-1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(PAGES).then((c) => c.addAll(["/", "/manifest.json", "/icon-192.png"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("pop-world-") && n !== PAGES && n !== FILES).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname === "/pgs-build-id.txt") return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); void caches.open(PAGES).then((c) => c.put("/", k)); } return r; }).catch(() => caches.match("/").then((r) => r ?? Response.error())));
    return;
  }
  const fixed = u.pathname.startsWith("/assets/");
  if (!fixed && !/^\/(audio|cast)\//.test(u.pathname)) return;
  e.respondWith(caches.open(FILES).then(async (c) => {
    const kept = await c.match(e.request);
    if (kept && fixed) return kept;
    const next = fetch(e.request).then((r) => { if (r.status === 200) void c.put(e.request, r.clone()); return r; });
    if (kept) { next.catch(() => undefined); return kept; }
    return next;
  }));
});
