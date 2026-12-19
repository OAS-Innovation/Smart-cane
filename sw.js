const root = self.registration.scope,
  prefix = "sc-pages:" + root + ":",
  CACHE = prefix + "v2";
const assets = [
  "./",
  "style.css",
  "config.js",
  "art.js",
  "morse.js",
  "ble.js",
  "relay.js",
  "app.js",
  "places.js",
  "districts.json",
  "manifest.webmanifest",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "maskable.png",
];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(assets))));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((xs) =>
        Promise.all(xs.filter((k) => k.startsWith(prefix) && k !== CACHE).map((k) => caches.delete(k))),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !assets.some((a) => new URL(a, root).href === e.request.url)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(e.request);
        if (res.ok) await cache.put(e.request, res.clone());
        return res;
      } catch {
        return (await cache.match(e.request)) || Response.error();
      }
    })(),
  );
});
