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

   Von jeder Datei bleibt nur die neueste Fassung (28.12.2026). Vorher blieben alle
   alten Fassungen (?v=…) liegen, und bei einem kurzen Netz-Aussetzer kam die
   ÄLTESTE davon: neue Seite mit altem Skript, dann ging manches nicht.
   ========================================================================== */

const CACHE = "mude-v3";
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

// Antwort merken und ältere Fassungen derselben Datei (anderes ?v=) wegräumen; Seiten selbst bleiben alle liegen
function merken(req, res) {
  return caches.open(CACHE).then((c) =>
    c.put(req, res).then(() => (req.mode === "navigate" ? [] : c.keys(req, { ignoreSearch: true }))).then((alle) =>
      Promise.all(alle.filter((k) => k.url !== req.url).map((k) => c.delete(k))))
  ).catch(() => {});
}
// Ohne Netz: zuerst genau diese Fassung, sonst die eine, die noch da ist
function gemerkt(req) {
  return caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || c.match(req, { ignoreSearch: true })));
}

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
        merken(req, res.clone());
      }
      return res;
    }).catch(() =>
      gemerkt(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error()))
    )
  );
});
