/* ==========================================================================
   MUDE – Leistungs-Zentrale (js/leistung.js)

   EINE Stelle, die für ALLE Seiten bestimmt, wie viel Arbeit die Animationen
   machen dürfen – je nach Gerät. Wird als ERSTES Skript im <head> geladen
   (vor allen anderen), weil sie requestAnimationFrame übernimmt.

   Was sie tut
   - Erkennt das Gerät: Handy, Tablet, Standard-PC/Laptop, starker PC/Laptop
     oder schwacher PC – an Bedienung, Fenstergröße, Kernen, Arbeitsspeicher
     und der Grafikkarte, die der Browser wirklich benutzt.
   - Bremst alle Animationen auf eine Bildrate, die zum Bildschirm passt. Auf
     einem 165-Hz-Bildschirm wird nicht 165-mal pro Sekunde gezeichnet, sondern
     nur jedes 3. Bild (55 fps) – gleichmäßig, ohne Ruckeln. Die Bildschirm-
     Frequenz misst ein kleiner Hintergrund-Arbeiter (Worker); er läuft im
     Takt des Bildschirms, auch wenn die Seite gerade schwer rechnet.
   - Regelt die Qualität nach der ECHTEN Bildzeit: ruckelt es, sinken stufen-
     weise Pixeldichte, Menge der Teilchen und Auflösung der Shader; wird es
     wieder flüssig, steigt sie langsam wieder.
   - Liest die Einstellungen aus Schichten (die späteren gewinnen):
       eingebaute Werte der Gerätegruppe
       < Standard für alle Besucher (Block SITE unten, vom Dashboard)
       < Einstellungen DIESES Geräts (Dashboard, localStorage)
       < Adresszeile (?l-fps=30&l-dpr=1 …, ?l-gruppe=handy)
   - ?perf zeigt eine kleine Messanzeige (Klick = Bericht kopieren) und sammelt
     eine Statistik – nur im Browser dieses Geräts (localStorage).
   - ?sim={…} (vom Dashboard) spielt ein anderes Gerät vor: Pixeldichte, Kerne,
     Touch, langsamer Prozessor, zusätzliche Grafiklast, niedrigere Bildrate.

   Das Dashboard ist eine versteckte Seite (nur per Link): leistung-zentrale-k9r4.html

   Bei Trailer-Aufnahmen mit virtueller Uhr (window.__vt) macht diese Datei
   NICHTS: alles läuft wie früher.

   Für andere Skripte (immer mit Rückfall, falls diese Datei fehlt):
     var L = window.MUDE_LEISTUNG;
     L.dpr(2)        Pixeldichte für Zeichenflächen (höchstens 2)
     L.msaa(true)    Kantenglättung in 3D-Szenen?
     L.dichte()      Faktor für Sterne, Splitter, Staub
     L.shader()      Faktor für die Auflösung der Shader-Szenen
     L.tor(30)       Taktgeber: tor(jetzt) liefert true, wenn gezeichnet werden soll
     L.onAenderung(fn)  wird gerufen, wenn der Regler die Stufe wechselt
   ========================================================================== */
(function () {
  "use strict";

  var W = window;
  if (W.MUDE_LEISTUNG) { return; }
  var D = document, N = navigator;

  var VERSION = 1;
  var LS_LOKAL = "mude-leistung-lokal";   // Einstellungen nur für dieses Gerät
  var LS_STATS = "mude-leistung-stats";   // Verlauf der Messwerte (Statistik)
  var LS_GPU = "mude-leistung-gpu";       // zuletzt erkannte Grafikkarte
  var LS_HZ = "mude-leistung-hz";         // zuletzt gemessene Bildschirm-Frequenz

  // Trailer-Aufnahme mit virtueller Uhr: nichts verändern
  var neutral = !!W.__vt;

  /* ------------------------------------------------------------------ Hilfen */
  function num(a, b) { return a - b; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function jetzt() { return (W.performance && performance.now) ? performance.now() : Date.now(); }
  function lsGet(k) { try { var s = W.localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function kopie(o) { return o ? JSON.parse(JSON.stringify(o)) : o; }
  function schlaf(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function runden(v, n) { var f = Math.pow(10, n || 0); return Math.round(v * f) / f; }
  function mittel(a) { var s = 0, i; for (i = 0; i < a.length; i++) { s += a[i]; } return a.length ? s / a.length : 0; }
  function stelle(a, p) { if (!a.length) { return 0; } var s = a.slice().sort(num); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }

  var such = W.location.search || "";
  function param(name) {
    var m = new RegExp("[?&]" + name + "(?:=([^&#]*))?(?=&|#|$)").exec(such);
    if (!m) { return null; }
    try { return m[1] === undefined ? "" : decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }
  var seite = (W.location.pathname.split("/").pop() || "index.html").replace(/\.html.*$/, "") || "index";

  /* ------------------------------------------------------------ Einstellungen
     Jedes Feld erscheint im Dashboard automatisch als Regler. */
  var FELDER = [
    { k: "fps", titel: "Bildrate (Deckel)", typ: "zahl", min: 0, max: 240, schritt: 5, einheit: "fps", bereich: "Takt",
      hilfe: "Wie oft pro Sekunde Animationen höchstens gezeichnet werden. 0 = so oft wie der Bildschirm. Auf 144/165-Hz-Bildschirmen wird auf einen glatten Teiler gerundet (165 Hz: 55 oder 82 fps)." },
    { k: "fpsHg", titel: "Bildrate Sternen-Hintergrund", typ: "zahl", min: 0, max: 120, schritt: 5, einheit: "fps", bereich: "Takt",
      hilfe: "Der Sternen- und Glas-Hintergrund auf Start, Creator, Community, Info und MFU-App. Er bewegt sich langsam – 30 reichen." },
    { k: "fpsRuhe", titel: "Bildrate bei Ruhe (Multiversum)", typ: "zahl", min: 0, max: 120, schritt: 5, einheit: "fps", bereich: "Takt",
      hilfe: "Gilt auf den Multiversum-Seiten, wenn man gerade nichts bedient (2,5 Sekunden ohne Maus, Tastatur oder Berührung)." },
    { k: "hz", titel: "Bildschirm-Frequenz (statt Messung)", typ: "zahl", min: 0, max: 360, schritt: 1, einheit: "Hz", bereich: "Takt",
      hilfe: "0 = automatisch messen. Nur eintragen, wenn die Messung falsch liegt." },
    { k: "dpr", titel: "Pixeldichte (Maximum)", typ: "zahl", min: 0.75, max: 3, schritt: 0.25, einheit: "×", bereich: "Schärfe",
      hilfe: "Wie fein 3D- und Shader-Szenen gerechnet werden. 1 = ein Pixel je Bildschirmpixel, 2 = vierfache Rechenlast." },
    { k: "dprHg", titel: "Pixeldichte Hintergrund", typ: "zahl", min: 0.75, max: 3, schritt: 0.25, einheit: "×", bereich: "Schärfe",
      hilfe: "Für den Sternen-Hintergrund (2D-Zeichenfläche)." },
    { k: "msaa", titel: "Kantenglättung (3D-Szenen)", typ: "wahl", optionen: ["auto", "an", "aus"], bereich: "Schärfe",
      hilfe: "Auto: nur bei geringer Pixeldichte auf PCs. Kostet viel Grafikleistung." },
    { k: "shader", titel: "Auflösung der Shader-Szenen", typ: "zahl", min: 0.4, max: 1.5, schritt: 0.05, einheit: "×", bereich: "Schärfe",
      hilfe: "Faktor auf die Auflösung von Schwarzem Loch, Planeten, Nebeln, Kristallwand." },
    { k: "schein", titel: "Leuchtschein (Bloom)", typ: "schalter", bereich: "Schärfe", hilfe: "Weiche Überstrahlung heller Stellen in den Shader-Szenen." },
    { k: "dichte", titel: "Menge an Sternen, Splittern, Staub", typ: "zahl", min: 0.2, max: 1.5, schritt: 0.1, einheit: "×", bereich: "Menge",
      hilfe: "Faktor auf Teilchenzahlen in allen Szenen." },
    { k: "glas", titel: "Glasstücke und Raketen im Hintergrund", typ: "schalter", bereich: "Menge", hilfe: "Aus = nur Sterne." },
    { k: "video", titel: "Yggdrasil-Flug (Multiversum-Eingang)", typ: "wahl", optionen: ["auto", "4k", "1080", "720"], bereich: "Medien",
      hilfe: "Auto: 1080 auf PCs, Einzelbilder (720) auf Handy, Tablet und schwachen Geräten. 4K ruckelt beim Spulen." },
    { k: "atlas", titel: "Welten-Bilder (Atlas)", typ: "wahl", optionen: ["auto", "gross", "mittel", "klein"], bereich: "Medien",
      hilfe: "gross = 4032 Pixel (62 MB Grafikspeicher), mittel = 3024, klein = 2016." },
    { k: "hero", titel: "Startseite: Titel-Zoom", typ: "wahl", optionen: ["bilder", "video", "standbild"], bereich: "Medien",
      hilfe: "Bilder: Bildfolge, ruckelfrei. Video: das alte Mitspul-Video (8 MB, kann beim ersten Scrollen hängen)." },
    { k: "regler", titel: "Automatischer Qualitätsregler", typ: "schalter", bereich: "Sonstiges",
      hilfe: "Senkt die Qualität stufenweise, wenn die Bildrate einbricht." },
    { k: "akku", titel: "Auf Akku sparsamer", typ: "schalter", bereich: "Sonstiges", hilfe: "Im Akkubetrieb höchstens 30 fps und Pixeldichte 1,5." },
    { k: "textpruefung", titel: "Textprüfung für alle Besucher", typ: "schalter", bereich: "Sonstiges",
      hilfe: "Das Prüfwerkzeug der Inhaber. Aus: nur mit ?pruefen (wer schon Markierungen gemacht hat, behält es)." }
  ];

  var BASIS = { fps: 60, fpsHg: 30, fpsRuhe: 30, hz: 0, dpr: 1.5, dprHg: 1.25, msaa: "auto", shader: 1, schein: true, dichte: 1, glas: true,
    video: "auto", atlas: "auto", hero: "bilder", regler: true, akku: true, textpruefung: false };

  var GRUPPEN = {
    handy:   { name: "Handy", fps: 30, fpsHg: 24, fpsRuhe: 20, dpr: 1.5, dprHg: 1, msaa: "aus", shader: 0.7, schein: false, dichte: 0.6, video: "720", atlas: "klein" },
    tablet:  { name: "Tablet", fps: 60, fpsHg: 30, fpsRuhe: 24, dpr: 1.5, dprHg: 1.25, msaa: "aus", shader: 0.8, schein: true, dichte: 0.8, video: "720", atlas: "klein" },
    schwach: { name: "Schwacher PC", fps: 30, fpsHg: 24, fpsRuhe: 20, dpr: 1.25, dprHg: 1, msaa: "aus", shader: 0.7, schein: false, dichte: 0.6, video: "auto", atlas: "mittel" },
    pc:      { name: "Standard-PC / Laptop", fps: 60, fpsHg: 30, fpsRuhe: 30, dpr: 1.5, dprHg: 1.25, msaa: "auto", shader: 1, schein: true, dichte: 1, video: "auto", atlas: "gross" },
    stark:   { name: "Starker PC / Laptop", fps: 60, fpsHg: 30, fpsRuhe: 30, dpr: 2, dprHg: 1.5, msaa: "auto", shader: 1.1, schein: true, dichte: 1, video: "auto", atlas: "gross" }
  };

  var PRESETS = {
    hoch: { name: "Höchste Qualität (zum Vergleichen)", werte: { fps: 60, fpsHg: 60, fpsRuhe: 60, dpr: 3, dprHg: 2, msaa: "an", shader: 1.5, schein: true, dichte: 1.5, glas: true, video: "4k", atlas: "gross", regler: false } },
    ausgewogen: { name: "Ausgewogen (Standard)", werte: {} },
    sparsam: { name: "Sparsam", werte: { fps: 30, fpsHg: 24, fpsRuhe: 20, dpr: 1, dprHg: 1, msaa: "aus", shader: 0.6, schein: false, dichte: 0.5, video: "720", atlas: "klein" } }
  };

  // Stufen des Reglers: 0 = volle Qualität … 4 = Notbetrieb
  var STUFEN_Q = [
    { dpr: 1, dichte: 1, shader: 1, schein: true, fps: 1 },
    { dpr: 0.85, dichte: 0.8, shader: 0.85, schein: true, fps: 1 },
    { dpr: 0.7, dichte: 0.6, shader: 0.7, schein: true, fps: 1 },
    { dpr: 0.6, dichte: 0.45, shader: 0.55, schein: false, fps: 1 },
    { dpr: 0.5, dichte: 0.3, shader: 0.45, schein: false, fps: 0.5 }
  ];

  /* Standard für ALLE Besucher – das Dashboard erzeugt diesen Block, ich trage ihn ein.
     Aufbau: { "global": {…}, "gruppen": { "handy": {…} }, "seiten": { "geschichte-v3": {…} } } */
  /* SITE-EINSTELLUNGEN:START */
  var SITE = { global: {}, gruppen: {}, seiten: {} };
  /* SITE-EINSTELLUNGEN:ENDE */

  /* ------------------------------------------------------------- Simulation */
  var sim = null;
  (function () {
    var s = param("sim");
    if (s) { try { sim = JSON.parse(s); } catch (e) { sim = null; } }
  })();
  var mm0 = W.matchMedia ? W.matchMedia.bind(W) : null;

  function simAnwenden() {
    function def(o, k, get) { try { Object.defineProperty(o, k, { get: get, configurable: true }); } catch (e) { /* egal */ } }
    if (sim.dpr > 0) { def(W, "devicePixelRatio", function () { return sim.dpr; }); }
    if (sim.kerne > 0) { def(N, "hardwareConcurrency", function () { return sim.kerne; }); }
    if (sim.ram > 0) { def(N, "deviceMemory", function () { return sim.ram; }); }
    if (sim.touch != null) {
      def(N, "maxTouchPoints", function () { return sim.touch ? 5 : 0; });
      if (mm0 && W.Proxy) {
        var fein = !sim.touch;
        W.matchMedia = function (q) {
          var m = mm0(q), s = String(q), wert = null;
          if (/\(\s*(any-)?pointer\s*:\s*coarse\s*\)/.test(s)) { wert = !fein; }
          else if (/\(\s*(any-)?pointer\s*:\s*fine\s*\)/.test(s)) { wert = fein; }
          else if (/\(\s*(any-)?hover\s*:\s*hover\s*\)/.test(s)) { wert = fein; }
          else if (/\(\s*(any-)?hover\s*:\s*none\s*\)/.test(s)) { wert = !fein; }
          if (wert === null) { return m; }
          return new Proxy(m, { get: function (t, p) { if (p === "matches") { return wert; } var v = t[p]; return typeof v === "function" ? v.bind(t) : v; } });
        };
      }
    }
  }
  if (sim && !neutral) { simAnwenden(); }

  /* ------------------------------------------------------ Grafikkarte, Gruppe */
  var gpuName = (sim && sim.gpuName) || lsGet(LS_GPU) || "";

  function klassifiziere(s) {
    s = String(s || "");
    if (!s) { return ""; }
    if (/swiftshader|llvmpipe|software|basic render|mali|adreno\s*[1-5]\d\d|powervr|videocore|intel.*(hd graphics|uhd graphics|gma|iris\s*(xe|plus))|radeon\(tm\) graphics|radeon\s*vega|radeon\s*(r[2-5]|hd)\b/i.test(s)) { return "schwach"; }
    if (/rtx\s*(20[6-8]0|30[6-9]0|4\d{3}|5\d{3})|rx\s*(6[6-9]\d0|7\d{3}|9\d{3})|apple\s*m\d|gtx\s*1080|titan|quadro\s*rtx|radeon\s*pro/i.test(s)) { return "stark"; }
    return "mittel";
  }

  function gpuErkennen() {
    try {
      var c = D.createElement("canvas");
      c.width = c.height = 1;
      var wie = { powerPreference: "high-performance", failIfMajorPerformanceCaveat: false };
      var gl = c.getContext("webgl2", wie) || c.getContext("webgl", wie);
      if (!gl) { return ""; }
      var e = gl.getExtension("WEBGL_debug_renderer_info");
      var s = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      var l = gl.getExtension("WEBGL_lose_context");
      if (l) { l.loseContext(); }
      return s;
    } catch (err) { return ""; }
  }

  // Die Grafikkarte wird NICHT mit einem Wegwerf-Kontext erfragt: Den ersten WebGL-Kontext anzulegen, hängt die Seite
  // auf neuen Geräten über eine Sekunde auf (Messung 07.12.2026) – auf Seiten ohne WebGL wäre das reine Verschwendung.
  // Stattdessen melden die WebGL-Seiten die Grafikkarte, sobald sie ihren eigenen Kontext haben (meldeGl), und der Name
  // wird für den nächsten Besuch gemerkt. Beim allerersten Besuch gilt bis dahin „Standard-PC“.
  function gruppeErzwungen() {
    var e = param("l-gruppe") || (sim && sim.gruppe);
    return (e && GRUPPEN[e]) ? e : "";
  }

  function gruppeErkennen() {
    var erzwungen = gruppeErzwungen();
    if (erzwungen) { return erzwungen; }
    var coarse = (sim && sim.touch != null) ? !!sim.touch : !!(mm0 && mm0("(pointer: coarse)").matches);
    var kurz = Math.min(W.innerWidth || 0, W.innerHeight || 0) || Math.min(screen.width, screen.height);
    var kerne = (sim && sim.kerne) || N.hardwareConcurrency || 4;
    var ram = (sim && sim.ram) || N.deviceMemory || 8;     // unbekannt (Firefox, Safari) gilt nicht als schwach
    var kl = klassifiziere(gpuName);
    if (coarse) { return kurz < 540 ? "handy" : "tablet"; }
    if (kl === "schwach" || kerne <= 4 || ram <= 4) { return "schwach"; }
    if (kl === "stark" && kerne >= 8) { return "stark"; }
    return "pc";
  }

  /* ------------------------------------------- Einstellungen zusammenstellen */
  var lokal = lsGet(LS_LOKAL) || {};
  lokal.global = lokal.global || {};
  lokal.gruppen = lokal.gruppen || {};
  lokal.seiten = lokal.seiten || {};

  var urlWerte = {};
  FELDER.forEach(function (f) {
    var v = param("l-" + f.k);
    if (v === null) { return; }
    if (f.typ === "zahl") { var n = parseFloat(v); if (isFinite(n)) { urlWerte[f.k] = n; } }
    else if (f.typ === "schalter") { urlWerte[f.k] = !(v === "0" || v === "aus" || v === "false"); }
    else { urlWerte[f.k] = v; }
  });

  var gruppe = neutral ? "pc" : gruppeErkennen();
  var cfg = {};
  var q = { stufe: 0, dpr: 1, dichte: 1, shader: 1, schein: true, fps: 1 };
  var akkuAn = false;
  var hz = 0, hzQuelle = "";

  function mischen() {
    var teile = [BASIS, GRUPPEN[gruppe], SITE.global, (SITE.gruppen || {})[gruppe], (SITE.seiten || {})[seite],
      lokal.global, lokal.gruppen[gruppe], lokal.seiten[seite], urlWerte];
    var k;
    for (k in cfg) { if (Object.prototype.hasOwnProperty.call(cfg, k)) { delete cfg[k]; } }
    teile.forEach(function (t) {
      if (!t) { return; }
      for (k in t) { if (k !== "name" && t[k] !== undefined && t[k] !== null) { cfg[k] = t[k]; } }
    });
    if (cfg.akku && akkuAn) {
      cfg.fps = cfg.fps > 0 ? Math.min(cfg.fps, 30) : 30;
      cfg.dpr = Math.min(cfg.dpr, 1.5);
      cfg.dprHg = Math.min(cfg.dprHg, 1);
    }
  }
  mischen();

  /* --------------------------------------------- requestAnimationFrame bremsen */
  var raf0 = W.requestAnimationFrame ? W.requestAnimationFrame.bind(W) : null;
  var warte = [], eintraege = {}, naechsteId = 0, geplant = false;
  var tickN = 0, letzterTick = 0, hzLuecken = [];
  var schritt = 1, letzterLauf = 0, kette = false;
  var rLuecken = [], fensterStart = 0, laeufe = 0, laufMs = 0;
  var live = { fps: 0, ms: 0, p95: 0, cbMs: 0, haenger: 0, laeufe: 0 };
  var benchLaeufe = 0;
  var aenderer = [];

  function zielFps() {
    var f = cfg.fps > 0 ? cfg.fps : 0;
    if (sim && sim.hz > 0 && (f === 0 || sim.hz < f)) { f = sim.hz; }
    if (q.fps < 1) { f = (f || hz || 60) * q.fps; }
    return f;
  }
  function schrittNeu() {
    var h = cfg.hz > 0 ? cfg.hz : hz;
    var f = zielFps();
    var s = 1;
    if (!neutral && f > 0 && h > 0 && h > f * 1.25) { s = Math.max(1, Math.round(h / f)); }
    schritt = s;
  }
  function takt() { return schritt * 1000 / ((cfg.hz > 0 ? cfg.hz : hz) || 60); }

  function wrapRAF(cb) {
    var id = ++naechsteId, e = { id: id, cb: cb, tot: false };
    eintraege[id] = e;
    warte.push(e);
    if (!geplant) { geplant = true; raf0(tick); }
    return id;
  }
  function wrapCAF(id) {
    var e = eintraege[id];
    if (e) { e.tot = true; delete eintraege[id]; }
  }
  function melde(err) { setTimeout(function () { throw err; }, 0); }
  function warteMs(ms) { var t = jetzt() + ms; while (jetzt() < t) { /* Prozessor langsamer spielen */ } }

  function tick(ts) {
    geplant = false;
    // Bildschirm-Frequenz aus den echten Takten schätzen (nur Notlösung ohne Worker)
    if (letzterTick) {
      var g = ts - letzterTick;
      if (g > 1.5 && g < 70) {
        hzLuecken.push(g);
        if (hzLuecken.length > 120) { hzLuecken.shift(); }
        if (hzQuelle === "" && hzLuecken.length >= 30 && (hzLuecken.length % 10) === 0) {
          hz = hzRunden(1000 / stelle(hzLuecken, 0.2));
          hzQuelle = "takte";
          schrittNeu();
        }
      }
    }
    letzterTick = ts;
    if (!warte.length) { return; }
    tickN++;
    if (schritt > 1 && (tickN % schritt) !== 0) { geplant = true; raf0(tick); return; }
    lauf(ts);
  }

  function lauf(ts) {
    var liste = warte;
    warte = [];
    var t0 = jetzt();
    for (var i = 0; i < liste.length; i++) {
      var e = liste[i];
      if (e.tot) { continue; }
      delete eintraege[e.id];
      try { e.cb(ts); } catch (err) { melde(err); }
    }
    var d = jetzt() - t0;
    if (sim && sim.cpu > 1 && d > 0.05) { warteMs(d * (sim.cpu - 1)); d = jetzt() - t0; }
    auswerten(ts, d);
    if (warte.length && !geplant) { geplant = true; raf0(tick); }
  }

  /* ------------------------------------------------- Auswerten und Regeln */
  var schlecht = 0, gut = 0, halte = 8, letzteAenderung = 0, basisStufe = 0, letzteHebung = -1e9;
  var besuch = { id: Math.random().toString(36).slice(2, 9), t: Date.now(), n: 0, summe: 0, min: 1e9, haenger: 0, stMax: 0, sek: 0 };

  function auswerten(ts, d) {
    laeufe++; benchLaeufe++; laufMs += d;
    if (kette && letzterLauf) {
      var luecke = ts - letzterLauf;
      if (luecke < 400) { rLuecken.push(luecke); }
    }
    letzterLauf = ts;
    kette = warte.length > 0;        // hat sich die Schleife schon wieder angemeldet?
    if (!fensterStart) { fensterStart = ts; }
    if (ts - fensterStart >= 1000) { fensterAuswerten(ts); }
  }

  function fensterAuswerten(ts) {
    var n = rLuecken.length;
    if (n >= 6) {
      var med = stelle(rLuecken, 0.5), p95 = stelle(rLuecken, 0.95), h = 0, i;
      for (i = 0; i < n; i++) { if (rLuecken[i] > 120) { h++; } }
      live.fps = 1000 / mittel(rLuecken);
      live.ms = med; live.p95 = p95; live.cbMs = laufMs / Math.max(1, laeufe); live.haenger += h; live.laeufe = laeufe;
      besuch.n++; besuch.summe += live.fps; besuch.min = Math.min(besuch.min, live.fps); besuch.haenger += h; besuch.stMax = Math.max(besuch.stMax, q.stufe); besuch.sek++;
      // Der Zeitstempel eines zu spät gelieferten Bildes bleibt der des verpassten Takts – der MITTELWERT
      // verrät die Überlast, der Median nicht (bei 24 ms Arbeit je Bild liegen viele Lücken trotzdem bei 16,7).
      var erwartet = takt(), rel = mittel(rLuecken) / erwartet;
      if (cfg.regler && !neutral) {
        if (rel > 1.3) { schlecht++; gut = 0; } else if (rel < 1.12 && p95 / erwartet < 1.5) { gut++; schlecht = 0; } else { schlecht = 0; }
        if (schlecht >= 2 && q.stufe < 4 && ts - letzteAenderung > 1500) {
          if (ts - letzteHebung < 12000) { halte = Math.min(64, halte * 2); }   // gerade erst gehoben und schon wieder zu schwer
          stufeSetzen(q.stufe + 1); schlecht = 0; letzteAenderung = ts;
        } else if (gut >= halte && q.stufe > basisStufe && ts - letzteAenderung > 4000) {
          stufeSetzen(q.stufe - 1); gut = 0; letzteAenderung = ts; letzteHebung = ts;
        }
      }
    }
    rLuecken.length = 0; laeufe = 0; laufMs = 0; fensterStart = ts;
  }

  function stufeSetzen(n) {
    n = clamp(n, 0, STUFEN_Q.length - 1);
    if (n === q.stufe) { return; }
    var t = STUFEN_Q[n];
    q.stufe = n; q.dpr = t.dpr; q.dichte = t.dichte; q.shader = t.shader; q.schein = t.schein; q.fps = t.fps;
    schrittNeu();
    benachrichtigen("stufe");
  }
  function benachrichtigen(grund) {
    aenderer.slice().forEach(function (fn) { try { fn(L, grund); } catch (e) { melde(e); } });
  }

  /* -------------------------------------------------------- Frequenz messen */
  var HZ_LISTE = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 155, 165, 180, 200, 240, 280, 300, 360];
  function hzRunden(roh) {
    var best = 60, d = 1e9;
    HZ_LISTE.forEach(function (h) { var x = Math.abs(h - roh); if (x < d) { d = x; best = h; } });
    return d <= best * 0.06 ? best : Math.round(roh);
  }
  // Ein Arbeiter (Worker) zählt die Bildschirm-Takte – unabhängig davon, wie schwer die Seite gerade rechnet.
  function hzWorker(fertig) {
    var aus = false;
    function ende(v) { if (aus) { return; } aus = true; fertig(v); }
    try {
      var src = "var t=[],l=0;function f(s){if(l){t.push(s-l);}l=s;if(t.length<42){requestAnimationFrame(f);}else{postMessage(t);close();}}" +
        "if(typeof requestAnimationFrame==='function'){requestAnimationFrame(f);}else{postMessage(null);}";
      var url = URL.createObjectURL(new Blob([src], { type: "application/javascript" }));
      var w = new Worker(url);
      var timer = setTimeout(function () { try { w.terminate(); } catch (e) { /* egal */ } ende(null); }, 3000);
      w.onmessage = function (e) { clearTimeout(timer); try { URL.revokeObjectURL(url); w.terminate(); } catch (x) { /* egal */ } ende(e.data); };
      w.onerror = function () { clearTimeout(timer); ende(null); };
    } catch (err) { ende(null); }
  }
  function hzMessen() {
    return new Promise(function (ok) {
      hzWorker(function (luecken) {
        if (luecken && luecken.length > 12) {
          var l = luecken.slice(4);
          ok({ hz: hzRunden(1000 / stelle(l, 0.5)), quelle: "worker", luecken: l.map(function (v) { return runden(v, 2); }) });
        } else if (hzLuecken.length >= 20) {
          ok({ hz: hzRunden(1000 / stelle(hzLuecken, 0.2)), quelle: "takte", luecken: [] });
        } else { ok({ hz: 0, quelle: "", luecken: [] }); }
      });
    });
  }
  function hzSetzen(wert, quelle) {
    if (!(wert > 0)) { return; }
    hz = wert; hzQuelle = quelle;
    lsSet(LS_HZ, { hz: wert, t: Date.now() });
    schrittNeu();
  }
  function hzStarten() {
    var alt = lsGet(LS_HZ);
    if (alt && alt.hz > 0) { hz = alt.hz; hzQuelle = "cache"; schrittNeu(); }   // bis die Messung da ist
    hzMessen().then(function (r) {
      if (r.hz > 0) { hzSetzen(r.hz, r.quelle); }
      else if (hzQuelle === "cache") { /* Cache behalten */ }
    });
  }

  /* ----------------------------------------------------------- Statistik */
  function statsLesen() {
    var s = lsGet(LS_STATS);
    if (!s || typeof s !== "object") { s = { v: 1, besuche: [], tests: [] }; }
    s.besuche = s.besuche || []; s.tests = s.tests || [];
    return s;
  }
  function statsSchreiben(s) {
    if (s.besuche.length > 300) { s.besuche = s.besuche.slice(-300); }
    if (s.tests.length > 600) { s.tests = s.tests.slice(-600); }
    return lsSet(LS_STATS, s);
  }
  function besuchSpeichern() {
    if (neutral || besuch.n < 2) { return; }
    var s = statsLesen(), i, eintrag = {
      id: besuch.id, t: besuch.t, s: seite, g: gruppe, fps: runden(besuch.summe / besuch.n, 1), p5: runden(besuch.min, 1), h: besuch.haenger,
      st: besuch.stMax, d: besuch.sek, gpu: gpuName, dpr: runden(W.devicePixelRatio || 1, 2), hz: hz, w: W.innerWidth, hh: W.innerHeight, sim: sim ? 1 : 0
    };
    for (i = s.besuche.length - 1; i >= 0 && i > s.besuche.length - 12; i--) { if (s.besuche[i].id === besuch.id) { s.besuche[i] = eintrag; eintrag = null; break; } }
    if (eintrag) { s.besuche.push(eintrag); }
    statsSchreiben(s);
  }
  function testSpeichern(art, werte, profil) {
    var s = statsLesen();
    s.tests.push({ t: Date.now(), art: art, s: seite, g: gruppe, gpu: gpuName, profil: profil || null, werte: werte });
    statsSchreiben(s);
  }
  function statsImport(text) {
    var neu = typeof text === "string" ? JSON.parse(text) : text, s = statsLesen(), n = 0;
    function gleich(a, b) { return a.t === b.t && (a.id || a.art) === (b.id || b.art) && a.s === b.s; }
    ["besuche", "tests"].forEach(function (k) {
      (neu[k] || []).forEach(function (e) {
        if (!s[k].some(function (x) { return gleich(x, e); })) { s[k].push(e); n++; }
      });
      s[k].sort(function (a, b) { return a.t - b.t; });
    });
    statsSchreiben(s);
    return n;
  }
  if (!neutral) {
    W.addEventListener("pagehide", besuchSpeichern);
    D.addEventListener("visibilitychange", function () { if (D.hidden) { besuchSpeichern(); } });
    setInterval(besuchSpeichern, 30000);
  }

  /* --------------------------------------------------------------- Takt-Tor */
  function tor(fps) {
    var iv = fps > 0 ? 1000 / fps : 0, letzte = -1e9;
    return function (jetztMs) {
      if (!iv || neutral) { return true; }
      var halb = Math.min(8, takt() * 0.5);
      if (jetztMs - letzte >= iv - halb) { letzte = jetztMs; return true; }
      return false;
    };
  }

  /* ------------------------------------------------------- Werte für Module */
  function dpr(max) {
    var echt = W.devicePixelRatio || 1;
    if (neutral) { return Math.min(echt, max || 2); }
    return Math.max(0.75, Math.min(echt, cfg.dpr, max || 99) * q.dpr);
  }
  function dprHg(max) {
    var echt = W.devicePixelRatio || 1;
    if (neutral) { return Math.min(echt, max || 2); }
    return Math.max(0.75, Math.min(echt, cfg.dprHg, max || 99) * q.dpr);
  }
  function msaa(rueckfall) {
    if (neutral) { return rueckfall; }
    var v = cfg.msaa;
    if (v === "an" || v === true) { return true; }
    if (v === "aus" || v === false) { return false; }
    return (gruppe === "pc" || gruppe === "stark") && dpr(2) <= 1.26 && q.stufe < 2;
  }
  function dichte() { return neutral ? 1 : clamp(cfg.dichte * q.dichte, 0.15, 2); }
  function shader() { return neutral ? 1 : clamp(cfg.shader * q.shader, 0.3, 1.8); }
  function schein() { return neutral ? true : !!(cfg.schein && q.schein); }
  function stufe(rueckfall) {
    if (neutral) { return rueckfall; }
    var s = { handy: 0, tablet: 0, schwach: 0, pc: 1, stark: 2 }[gruppe];
    if (s === undefined) { s = 1; }
    if (q.stufe >= 3) { s = Math.max(0, s - 1); }
    return s;
  }
  function videoStufe(rueckfall) {
    if (neutral) { return rueckfall; }
    var v = cfg.video;
    if (v === "4k" || v === "1080" || v === "720") { return (q.stufe >= 3 && v !== "720") ? "720" : v; }
    if (gruppe === "handy" || gruppe === "tablet" || q.stufe >= 3) { return "720"; }   // Einzelbilder statt Video-Spulen
    return "1080";
  }
  function atlas(rueckfall) {
    if (neutral) { return rueckfall; }
    var a = cfg.atlas;
    if (a !== "gross" && a !== "mittel" && a !== "klein") { a = (gruppe === "handy" || gruppe === "tablet") ? "klein" : (gruppe === "schwach" ? "mittel" : "gross"); }
    if (q.stufe >= 3) { a = a === "gross" ? "mittel" : "klein"; }
    return a;
  }
  function heroModus(rueckfall) { return neutral ? rueckfall : (cfg.hero === "video" || cfg.hero === "standbild" ? cfg.hero : "bilder"); }

  function textpruefungAn() {
    if (neutral) { return true; }
    if (param("pruefen") !== null) { return true; }     // ?pruefen und ?pruefen=aus entscheidet das Werkzeug selbst
    var s, m;
    try { s = W.localStorage.getItem("mude-pruefen"); } catch (e) { s = null; }
    if (s === "1") { return true; }
    if (s === "0") { return false; }
    if (cfg.textpruefung) { return true; }
    try { m = W.localStorage.getItem("mude-textpruefung"); } catch (e2) { m = null; }
    return !!(m && m.length > 4);                        // wer schon Markierungen gemacht hat, behält das Werkzeug
  }

  /* ------------------------------------------------------------ Messlauf */
  function messPhase(ms, tempo) {
    return new Promise(function (ok) {
      var d = [], letzt = 0, longs = [], po = null, start = jetzt(), l0 = benchLaeufe;
      var maxY = Math.max(0, D.documentElement.scrollHeight - W.innerHeight);
      try {
        po = new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { longs.push(e.duration); }); });
        po.observe({ entryTypes: ["longtask"] });
      } catch (e) { po = null; }
      function schleife(ts) {
        if (letzt) { d.push(ts - letzt); }
        letzt = ts;
        var el = jetzt() - start;
        if (tempo && maxY > 50) { W.scrollTo({ top: Math.min(maxY, el / 1000 * tempo), behavior: "instant" }); }
        if (el < ms) { raf0(schleife); return; }
        if (po) { try { po.disconnect(); } catch (x) { /* egal */ } }
        var sek = el / 1000, sum = 0, i;
        for (i = 0; i < longs.length; i++) { sum += longs[i]; }
        ok({ fps: runden(d.length / sek, 1), ms: runden(stelle(d, 0.5), 1), p95: runden(stelle(d, 0.95), 1), max: runden(Math.max.apply(null, d.concat([0])), 1),
          ueber50: d.filter(function (v) { return v > 50; }).length, long: longs.length, longMs: Math.round(sum), schleifeFps: runden((benchLaeufe - l0) / sek, 1) });
      }
      raf0(schleife);
    });
  }
  function bench(opt) {
    opt = opt || {};
    var ruhe = opt.ruhig != null ? opt.ruhig : 4000, scroll = opt.scroll != null ? opt.scroll : 4000, tempo = opt.tempo || 1500;
    return schlaf(opt.settle != null ? opt.settle : 2000).then(function () { return messPhase(ruhe, 0); }).then(function (r1) {
      var maxY = Math.max(0, D.documentElement.scrollHeight - W.innerHeight);
      if (scroll > 0 && maxY > 50) {
        return messPhase(scroll, tempo).then(function (r2) { W.scrollTo({ top: 0, behavior: "instant" }); return { ruhig: r1, scroll: r2 }; });
      }
      return { ruhig: r1, scroll: null };
    }).then(function (erg) {
      erg.seite = seite; erg.gruppe = gruppe; erg.stufe = q.stufe; erg.hz = hz; erg.schritt = schritt; erg.ziel = runden(zielFps() || hz || 0, 1);
      erg.gpu = gpuName; erg.dpr = runden(W.devicePixelRatio || 1, 2); erg.fenster = [W.innerWidth, W.innerHeight];
      return erg;
    });
  }

  /* ------------------------------------------------------ Messanzeige ?perf */
  var anzeige = null;
  function bericht() {
    return { seite: seite, gruppe: gruppe, gpu: gpuName, gpuKlasse: klassifiziere(gpuName), dpr: W.devicePixelRatio || 1, fenster: [W.innerWidth, W.innerHeight],
      hz: hz, hzQuelle: hzQuelle, schritt: schritt, zielFps: runden(zielFps(), 1), stufe: q.stufe, live: kopie(live), cfg: kopie(cfg), kerne: N.hardwareConcurrency, ram: N.deviceMemory,
      akku: akkuAn, sim: sim, browser: N.userAgent, zeit: new Date().toISOString() };
  }
  function anzeigeBauen() {
    if (anzeige || !D.body) { return; }
    anzeige = D.createElement("div");
    anzeige.id = "mude-perf";
    anzeige.title = "Klick: Bericht in die Zwischenablage kopieren";
    anzeige.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483000;padding:7px 10px;border-radius:8px;background:rgba(2,6,23,.82);" +
      "color:#bfe9ff;font:11px/1.45 ui-monospace,Consolas,monospace;white-space:pre;pointer-events:auto;cursor:copy;box-shadow:0 0 0 1px rgba(125,211,252,.35)";
    anzeige.addEventListener("click", function () {
      var t = JSON.stringify(bericht(), null, 1);
      try { N.clipboard.writeText(t).then(function () { anzeige.style.outline = "2px solid #4ade80"; setTimeout(function () { anzeige.style.outline = ""; }, 800); }); }
      catch (e) { W.prompt("Bericht kopieren:", t); }
    });
    D.body.appendChild(anzeige);
    setInterval(function () {
      var z = zielFps(), s = (sim ? "SIMULATION " + (sim.gruppe || "") + "\n" : "");
      anzeige.textContent = s + "FPS " + runden(live.fps, 0) + "   Ziel " + (z ? runden(z, 0) : "frei") + "   (" + (hz ? hz + " Hz, jedes " + schritt + ". Bild" : "Hz wird gemessen") + ")\n" +
        "Bildzeit " + runden(live.ms, 1) + " ms (P95 " + runden(live.p95, 1) + ")   Skript " + runden(live.cbMs, 1) + " ms\n" +
        "Stufe " + q.stufe + "/4   Gruppe " + gruppe + "   DPR " + runden(dpr(2), 2) + "   Hänger " + live.haenger + "\n" +
        (gpuName || "Grafikkarte: noch unbekannt") + (akkuAn ? "   [Akku]" : "");
    }, 250);
  }

  /* ----------------------------------------------- Zusatzlast (Simulation) */
  function grafiklast() {
    if (!sim || !(sim.gpuLast > 0) || !D.body) { return; }
    var c = D.createElement("canvas");
    c.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;opacity:.015;z-index:1";
    c.width = Math.max(64, Math.round(W.innerWidth * 0.5)); c.height = Math.max(64, Math.round(W.innerHeight * 0.5));
    D.body.appendChild(c);
    var gl = c.getContext("webgl");
    if (!gl) { return; }
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, "precision highp float;uniform float t;uniform float n;void main(){float a=0.;for(int i=0;i<600;i++){if(float(i)>n){break;}a+=sin(float(i)*.13+t+gl_FragCoord.x*.01)*cos(float(i)*.07-t+gl_FragCoord.y*.01);}gl_FragColor=vec4(a*.001,0.,0.,1.);}"));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var ut = gl.getUniformLocation(p, "t"), un = gl.getUniformLocation(p, "n");
    gl.uniform1f(un, clamp(sim.gpuLast, 0, 1) * 600);
    (function s(ts) { gl.uniform1f(ut, ts / 1000); gl.viewport(0, 0, c.width, c.height); gl.drawArrays(gl.TRIANGLES, 0, 3); raf0(s); })(0);
  }

  /* -------------------------------------------------------------- Programm */
  var L = {
    version: VERSION, seite: seite, neutral: neutral, sim: sim, cfg: cfg, q: q,
    FELDER: FELDER, BASIS: BASIS, GRUPPEN: GRUPPEN, PRESETS: PRESETS, STUFEN_Q: STUFEN_Q,
    get gruppe() { return gruppe; },
    dpr: dpr, dprHg: dprHg, msaa: msaa, dichte: dichte, shader: shader, schein: schein, stufe: stufe,
    videoStufe: videoStufe, atlas: atlas, heroModus: heroModus, textpruefungAn: textpruefungAn,
    tor: tor,
    onAenderung: function (fn) { if (typeof fn === "function") { aenderer.push(fn); } },
    hz: function () { return hz; },
    hzQuelle: function () { return hzQuelle; },
    schritt: function () { return schritt; },
    zielFps: function () { return zielFps(); },
    gpu: function () { return gpuName; },
    gpuKlasse: function () { return klassifiziere(gpuName); },
    klassifiziere: klassifiziere,
    gpuErkennen: gpuErkennen,
    meldeGpu: function (s) {
      if (!s || (sim && sim.gpuName)) { return; }
      s = String(s);
      if (s === gpuName) { return; }
      gpuName = s;
      lsSet(LS_GPU, s);
      // erst jetzt bekannt (erster Besuch): Gruppe neu bestimmen – spätere Einstellungen gelten sofort
      if (!neutral && !gruppeErzwungen()) {
        var neu = gruppeErkennen();
        if (neu !== gruppe) { gruppe = neu; mischen(); schrittNeu(); benachrichtigen("gruppe"); }
      }
    },
    // Ein WebGL-Kontext meldet, auf welcher Grafikkarte er wirklich läuft (für die Gruppen-Erkennung beim nächsten Besuch)
    meldeGl: function (gl) {
      try {
        var e = gl.getExtension("WEBGL_debug_renderer_info");
        L.meldeGpu(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      } catch (err) { /* egal */ }
    },
    live: function () { return kopie(live); },
    akku: function () { return akkuAn; },
    bericht: bericht,
    bench: bench,
    hzMessen: hzMessen,
    hzSetzen: function (v) { hzSetzen(v, "manuell"); },
    erkenne: function () {
      var coarse = (sim && sim.touch != null) ? !!sim.touch : !!(mm0 && mm0("(pointer: coarse)").matches);
      return { gruppe: gruppe, gruppeName: GRUPPEN[gruppe].name, gpu: gpuName, gpuKlasse: klassifiziere(gpuName), dpr: W.devicePixelRatio || 1, fenster: [W.innerWidth, W.innerHeight],
        bildschirm: [screen.width, screen.height], kerne: N.hardwareConcurrency || 0, ram: N.deviceMemory || 0, touch: coarse, hz: hz, hzQuelle: hzQuelle, akku: akkuAn,
        weniger: !!(mm0 && mm0("(prefers-reduced-motion: reduce)").matches), browser: N.userAgent };
    },
    // Einstellungen dieses Geräts
    lokal: function () { return kopie(lokal); },
    lokalSetzen: function (ebene, k, wert) {
      var ziel = ebene === "global" ? lokal.global : (ebene.indexOf("gruppe:") === 0 ? (lokal.gruppen[ebene.slice(7)] = lokal.gruppen[ebene.slice(7)] || {}) : (lokal.seiten[ebene.slice(6)] = lokal.seiten[ebene.slice(6)] || {}));
      if (wert === null || wert === undefined) { delete ziel[k]; } else { ziel[k] = wert; }
      lsSet(LS_LOKAL, lokal);
      mischen(); schrittNeu(); benachrichtigen("einstellung");
    },
    lokalErsetzen: function (neu) {
      lokal = neu || {}; lokal.global = lokal.global || {}; lokal.gruppen = lokal.gruppen || {}; lokal.seiten = lokal.seiten || {};
      lsSet(LS_LOKAL, lokal); mischen(); schrittNeu(); benachrichtigen("einstellung");
    },
    lokalLeeren: function () { L.lokalErsetzen({}); },
    site: function () { return kopie(SITE); },
    // Statistik
    stats: statsLesen,
    testSpeichern: testSpeichern,
    statsImport: statsImport,
    statsLeeren: function (was) { var s = statsLesen(); if (!was || was === "besuche") { s.besuche = []; } if (!was || was === "tests") { s.tests = []; } statsSchreiben(s); },
    statsSpeichern: besuchSpeichern,
    ueberschreibeStufe: function (n) { stufeSetzen(n); }
  };
  W.MUDE_LEISTUNG = L;

  /* ------------------------------------------------------------------ Start */
  if (!neutral) {
    if (raf0) { W.requestAnimationFrame = wrapRAF; W.cancelAnimationFrame = wrapCAF; }
    schrittNeu();
    hzStarten();
    D.addEventListener("visibilitychange", function () { if (!D.hidden && hzQuelle !== "worker" && hzQuelle !== "manuell") { hzStarten(); } });

    if (N.getBattery) {
      N.getBattery().then(function (b) {
        function neu() { var an = b.charging === false; if (an !== akkuAn) { akkuAn = an; mischen(); schrittNeu(); benachrichtigen("akku"); } }
        b.addEventListener("chargingchange", neu); neu();
      }).catch(function () { /* egal */ });
    }

    var bereit = function () {
      if (param("perf") !== null || sim || lokal.overlay) { anzeigeBauen(); }
      grafiklast();
    };
    if (D.readyState === "loading") { D.addEventListener("DOMContentLoaded", bereit); } else { bereit(); }
  }
})();
