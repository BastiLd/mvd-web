/* ==========================================================================
   MUDE – Service Worker (macht die Seite als Web-App installierbar)

   Bewusst einfach: Immer zuerst das Netz. Nur wenn es nicht erreichbar ist,
   kommt die zuletzt gesehene Fassung aus dem Zwischenspeicher. So sieht man
   nie veraltete Seiten, und offline geht trotzdem, was man schon besucht hat.
   Das große Titelvideo wird nicht gespeichert.
   ========================================================================== */

const CACHE = "mude-v1";
const START = ["./", "index.html", "css/style-v2.css", "css/style-v3.css", "css/app.css", "js/app.js", "assets/favicon.svg"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(START)).catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([
    self.clients.claim(),
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  ]));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range")) { return; }
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith(".mp4")) { return; }

  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() =>
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error()))
    )
  );
});
