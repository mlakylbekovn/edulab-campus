/*
 * EduLab Campus service worker.
 * - Personal pages, auth, API, RSC and results: network-only, never cached.
 * - Versioned static assets (/_next/static, /fonts, /icons): cache-first.
 * - Navigation fallback when offline: /offline-library (downloaded lessons) or /offline.
 * - Lesson packages are written by the page into per-user caches "edulab-pkg-<user>".
 *   The SW only reads the shell; it never decides access rights.
 */
const VERSION = "v1";
const STATIC_CACHE = `edulab-static-${VERSION}`;
const SHELL_CACHE = `edulab-shell-${VERSION}`;
const SHELL_PAGES = ["/offline", "/offline-library"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((c) => Promise.all(SHELL_PAGES.map((u) => c.add(new Request(u, { credentials: "omit" })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => (k.startsWith("edulab-static-") || k.startsWith("edulab-shell-")) && k !== STATIC_CACHE && k !== SHELL_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_PERSONAL") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("edulab-pkg-")).map((k) => caches.delete(k)))));
  }
});

function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") || url.pathname.startsWith("/icons/");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(SHELL_CACHE);
        const page = url.pathname.startsWith("/offline-library") ? "/offline-library" : "/offline";
        return (await cache.match(page)) || (await cache.match("/offline")) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }),
    );
  }
  // Everything else (API, RSC, auth): default network behaviour, nothing cached.
});
