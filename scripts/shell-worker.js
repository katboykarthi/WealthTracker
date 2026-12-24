// Only the static files in this build can enter this cache. Never write
// runtime responses, query strings, credentials or auth redirects to it.
const base = self.registration.scope;
const prefix = "wealthtracker-shell:" + base + ":";
const cacheName = prefix + version;
const urls = new Set(files.map(file => new URL(file, base).href));
const index = new URL("index.html", base).href;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    [...urls].map(url => new Request(url, { cache: "reload", credentials: "omit", redirect: "error" }))
  )));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization")) return;
  const navigation = request.mode === "navigate" && (request.url === base || request.url === index);
  if (!navigation && !urls.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(navigation ? index : request.url);
    return saved || fetch(request);
  })());
});
