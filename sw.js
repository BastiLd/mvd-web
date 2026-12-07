/* ==========================================================================
   MUDE – Service Worker (macht die Seite als Web-App installierbar)

   Bewusst einfach: Immer zuerst das Netz. Nur wenn es nicht erreichbar ist,
   kommt die zuletzt gesehene Fassung aus dem Zwischenspeicher. So sieht man
   nie veraltete Seiten, und offline geht trotzdem, was man schon besucht hat.

   Gemerkt wird nur die kleine Hülle: Seiten, Skripte, Stile, Schriften.
   Bilder, Videos, Atlanten und Bildfolgen (zusammen über 100 MB) gehen direkt
   durchs Netz – der Browser-Zwischenspeicher kümmert sich darum. Früher wurde
   jede Antwort ein zweites Mal im Service Worker abgelegt (07.12.2026 geändert:
   weniger Schreibarbeit, weniger Speicher, jede Anfrage läuft ohne Umweg).
   ========================================================================== */

const CACHE = "mude-v2";
const START = ["./", "index.html", "css/schriften.css", "css/style-v2.css", "css/style-v3.css", "css/app.css", "js/leistung.js", "js/app.js", "assets/favicon.svg"];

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
  if (url.origin !== self.location.origin) { return; }
  const art = req.destination;
  const huelle = req.mode === "navigate" || art === "document" || art === "script" || art === "style" || art === "font" || art === "manifest" || art === "worker";
  if (!huelle) { return; }   // Bilder, Videos & Co.: direkt ans Netz, ohne Service Worker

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
