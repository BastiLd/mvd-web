/* ==========================================================================
   Geschichte – die Filmsequenz vor dem Spiegel (Doomsday, Dezember 2026)

   Wer geschichte-v3.html öffnet, sieht zuerst einen 33-Sekunden-Film im Vollbild:
   Doom von hinten zündet grüne Energie in der Hand und springt in ein Wurmloch →
   ein durchgehender Flug: Ringe aus Licht → grünes Rohr → durch einen Riss in der
   Wand hinaus ins Schwarz-Weiße → wieder hinein → ein weißer Comic-Riss → Weiß.
   Bei 32,6 s blendet der Film aus dem Weiß aus, und darunter steht schon die lebende Seite: das Schwarze
   Loch, davor der Spiegel „Die Geschichte“, ein grüner Lichtstreif (Doom) zischt
   ins Loch, die Texte blenden nacheinander ein. Der Ton läuft bis 35,5 s weiter.

   - Der Film ist KEIN Teil der Scrollstrecke: Scrollt man später ganz hoch, kommt
     der Spiegel, nicht der Film. Rechts unten bleibt „Filmsequenz erneut abspielen“.
   - Während des Films ist die Seite gesperrt. „Überspringen“ (ab 0,8 s, auch Esc).
   - Ton: Der Film versucht mit Ton zu starten. Verbietet der Browser das, läuft er
     stumm und zeigt „Ton aus“ (Klick = Ton einschalten, ohne Neustart).
   - Liegt der Tab im Hintergrund, wartet der Film, bis man hinsieht; wechselt man
     mittendrin weg, hält er an und läuft danach weiter.
   - Kein Film bei #… in der Adresse, mit ?ohne-film, bei „Bewegung reduzieren“
     oder im Datensparmodus – dann steht rechts unten „Filmsequenz abspielen“.
     ?film erzwingt ihn.

   Ob der Film von selbst startet, entscheidet die kleine Zeile direkt hinter dem
   Overlay in geschichte-v3.html (window.MUDE_FILM_AUTO) – so früh, dass die Seite
   darunter nicht kurz aufblitzt.
   Videos in assets/film/ (welche Fassung läuft, entscheidet quelle() weiter unten):
     doom-1080.mp4   H.264 – spielt überall, der sichere Fall
     doom-handy.mp4  hochkant (9 : 16) fürs Handy
     doom-1440.mp4, doom-2160.mp4   AV1 10 bit für große Bildschirme (stehen in GROSS)
     doom-poster.avif, doom-poster-handy.avif   das erste Bild, solange das Video lädt
   Eigene Fan-Animation (Blender), kein Marvel-Material. Ton: eigene Klänge + freie
   Effekte, siehe assets/film/QUELLEN.md.
   Zum Prüfen: MUDE_FILM.start(), .ende(), .zustand().
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement, body = document.body;
  var el = document.getElementById("gfilm");
  if (!body || !body.classList.contains("page-geschichte") || !el) { return; }
  var video = el.querySelector("video");
  var knopfWeiter = el.querySelector(".gfilm__weiter");
  var knopfTon = el.querySelector(".gfilm__ton");
  var knopfStumm = el.querySelector(".gfilm__stumm");      // immer da: Ton aus/an (die Wahl bleibt gespeichert)
  var STUMM_KEY = "mude-film-stumm";
  function stummGewaehlt() { try { return localStorage.getItem(STUMM_KEY) === "1"; } catch (e) { return false; } }
  function zeigeStumm() {
    if (!knopfStumm) { return; }
    // Der Knopf zeigt immer, WIE ES GERADE IST (nicht, was ein Klick tut): Ton an = man hört etwas, Ton aus = stumm.
    knopfStumm.textContent = video.muted ? "🔇 Ton aus" : "🔊 Ton an";
    knopfStumm.setAttribute("aria-pressed", video.muted ? "false" : "true");
  }
  var lade = el.querySelector(".gfilm__lade");
  var nochmal = document.getElementById("gfilm-nochmal");
  var stage = document.getElementById("gx-stage");
  var AUTO = window.MUDE_FILM_AUTO || { an: false, zeigen: false };
  var T_LIVE = 32.6;                 // ab hier ist das Video nur noch weiß (T_WEISS in plan.py) – die Seite übernimmt
  var PFAD = "assets/film/";

  /* ------------------------------------------------------------------ Welche Fassung?
     Die großen AV1-Fassungen laufen nur, wenn ALLES stimmt: Die Fassung steht in GROSS, das Bild ist wirklich so
     viele Pixel breit, das Gerät gehört nicht zu Handy/Tablet/schwach (js/leistung.js), und der Browser sagt über
     navigator.mediaCapabilities, dass er dieses AV1 flüssig abspielt. Sonst (und ohne Auskunft): doom-1080. */
  var GROSS = [2160, 1440];             // AV1-Fassungen in assets/film/ (leer lassen = nur doom-1080)
  var AV1 = 'video/mp4; codecs="av01.0.12M.10"';
  var MASSE = { 2160: [3840, 2160], 1440: [2560, 1440] };
  var av1Ok = {};
  var av1Frage = (function () {
    var mc = navigator.mediaCapabilities, L = window.MUDE_LEISTUNG, g = L && L.gruppe;
    if (!GROSS.length || !mc || !mc.decodingInfo || !video.canPlayType || !video.canPlayType(AV1)) { return null; }
    if (g === "handy" || g === "tablet" || g === "schwach") { return null; }
    return Promise.all(GROSS.map(function (h) {
      return mc.decodingInfo({ type: "file", video: { contentType: AV1, width: MASSE[h][0], height: MASSE[h][1], bitrate: 9e6, framerate: 30 } })
        .then(function (r) { av1Ok[h] = !!(r && r.supported && r.smooth && (r.powerEfficient || (navigator.hardwareConcurrency || 0) >= 8)); })
        .catch(function () { /* keine Auskunft: es bleibt bei 1080 */ });
    }));
  })();
  function quelle() {
    var b = window.innerWidth, h = window.innerHeight;
    if (h > b * 1.15) { return "doom-handy"; }                  // hochkant: eigener 9:16-Ausschnitt, der Doom folgt
    var px = b * (window.devicePixelRatio || 1);                // so viele echte Pixel ist das Bild breit
    if (av1Ok[2160] && px > 2700) { return "doom-2160"; }
    if (av1Ok[1440] && px > 2000) { return "doom-1440"; }
    return "doom-1080";
  }

  var laeuft = false, vorbei = false, wartet = false, timer = [], rafId = 0, geladen = "";
  function spaeter(fn, ms) { timer.push(window.setTimeout(fn, ms)); }
  function aufraeumen() { timer.forEach(window.clearTimeout); timer = []; window.cancelAnimationFrame(rafId); }

  /* ------------------------------------------------------------------ Sperre: kein Scrollen, keine Pfeiltasten */
  function halt(e) {
    if (!laeuft) { return; }
    if (e.type === "keydown") {
      if (e.key === "Escape") { e.preventDefault(); ende(true); return; }
      if (e.key === "Tab" || ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest(".gfilm"))) { return; }
      if (e.ctrlKey || e.metaKey || e.altKey) { return; }
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  ["wheel", "touchmove", "keydown"].forEach(function (n) { window.addEventListener(n, halt, { passive: false, capture: true }); });

  /* ------------------------------------------------------------------ Start */
  function start(mitGeste) {
    if (laeuft) { return; }
    aufraeumen();
    laeuft = true; vorbei = false;
    window.scrollTo(0, 0);
    root.classList.remove("gfilm-auftritt");
    root.classList.add("gfilm-an");
    el.hidden = false;
    el.classList.remove("gfilm--aus", "gfilm--weiss");
    knopfWeiter.hidden = true; knopfTon.hidden = true; lade.hidden = true;
    if (knopfStumm) { knopfStumm.hidden = true; }
    if (nochmal) { nochmal.hidden = true; }
    var q = quelle();
    if (geladen !== q) {
      geladen = q;
      video.poster = PFAD + (q === "doom-handy" ? "doom-poster-handy.avif" : "doom-poster.avif");
      video.src = PFAD + q + ".mp4";
    }
    try { video.currentTime = 0; } catch (e) { /* noch nicht geladen */ }
    video.volume = 1;
    video.muted = stummGewaehlt();
    zeigeStumm();
    spiel();
    spaeter(function () { if (laeuft && knopfStumm) { knopfStumm.hidden = false; } }, 300);
    spaeter(function () { if (laeuft) { knopfWeiter.hidden = false; try { knopfWeiter.focus({ preventScroll: true }); } catch (e) { /* egal */ } } }, 800);
    spaeter(function () { if (laeuft && video.readyState < 3) { lade.hidden = false; } }, 2500);
    takt();
  }
  function spiel() {
    var p = video.play();
    if (!p || !p.catch) { return; }
    p.catch(function (err) {
      if (!laeuft || !err || err.name !== "NotAllowedError") { return; }   // anderes (Abbruch, Datei) regeln die Ereignisse unten
      // Ton ohne Klick verboten: stumm weiter, gut sichtbar „Ton einschalten“
      video.muted = true;
      knopfTon.hidden = false;
      zeigeStumm();
      var p2 = video.play();
      if (p2 && p2.catch) {
        p2.catch(function (e2) {
          if (!laeuft || !e2 || e2.name !== "NotAllowedError") { return; }
          ende(true);                                                       // gar kein Abspielen ohne Klick (z. B. Stromsparmodus)
          if (nochmal) { nochmal.textContent = "Filmsequenz abspielen"; }
        });
      }
    });
  }
  function takt() {
    if (!laeuft) { return; }
    rafId = window.requestAnimationFrame(takt);
    if (video.readyState >= 3 && !lade.hidden) { lade.hidden = true; }
    if (video.currentTime >= T_LIVE - 0.05) { ende(false); }
  }
  video.addEventListener("timeupdate", function () { if (laeuft && video.currentTime >= T_LIVE - 0.05) { ende(false); } });   // falls takt() gerade ruht
  video.addEventListener("ended", function () { if (laeuft) { ende(false); } else { stumm(); } });
  video.addEventListener("error", function () {
    if (!laeuft) { return; }
    if (geladen === "doom-2160" || geladen === "doom-1440") {    // AV1 will doch nicht: mit der sicheren Fassung von vorn
      av1Ok = {}; laeuft = false; start(false);
      return;
    }
    ende(true);
  });
  // Stockt das Laden mitten im Film, kommt der Ladebalken wieder (takt() nimmt ihn weg, sobald es weitergeht)
  video.addEventListener("waiting", function () {
    if (laeuft) { spaeter(function () { if (laeuft && video.readyState < 3) { lade.hidden = false; } }, 700); }
  });
  // Tab im Hintergrund: kein Ton aus einem Tab, den niemand sieht
  document.addEventListener("visibilitychange", function () {
    if (wartet) { if (!document.hidden) { wartet = false; start(false); } return; }
    if (!laeuft) { return; }
    if (document.hidden) { stumm(); } else { spiel(); }
  });

  /* ------------------------------------------------------------------ Ende: über Weiß in die lebende Seite */
  function stumm() { try { video.pause(); } catch (e) { /* egal */ } }
  function ende(uebersprungen) {
    if (!laeuft) { return; }
    laeuft = false; vorbei = true;
    aufraeumen();
    window.scrollTo(0, 0);
    knopfWeiter.hidden = true; knopfTon.hidden = true; lade.hidden = true;
    if (knopfStumm) { knopfStumm.hidden = true; }
    if (!uebersprungen) { el.classList.add("gfilm--weiss"); }
    void el.offsetWidth;
    el.classList.add("gfilm--aus");
    root.classList.remove("gfilm-an");
    // Shot 9 läuft auf der Seite: grüner Streif ins Loch, Texte blenden nacheinander ein
    root.classList.add("gfilm-auftritt");
    spaeter(function () { root.classList.remove("gfilm-auftritt"); }, 5200);
    spaeter(function () { el.hidden = true; }, 1000);
    if (uebersprungen) {
      // Ton schnell ausblenden
      var v0 = video.volume, t0 = performance.now();
      (function leiser() {
        var k = Math.min(1, (performance.now() - t0) / 350);
        video.volume = Math.max(0, v0 * (1 - k));
        if (k < 1) { window.requestAnimationFrame(leiser); } else { stumm(); }
      })();
    }   // sonst läuft das (jetzt unsichtbare, weiße) Video bis 35,5 s weiter: der Ton klingt aus
    if (nochmal) {
      nochmal.textContent = "Filmsequenz erneut abspielen";
      nochmal.hidden = false;
      root.classList.add("gfilm-da");
    }
    try { window.dispatchEvent(new CustomEvent("mude:film-ende", { detail: { uebersprungen: !!uebersprungen } })); } catch (e) { /* alter Browser */ }
  }

  knopfWeiter.addEventListener("click", function () { ende(true); });
  knopfTon.addEventListener("click", function () {
    video.muted = false; video.volume = 1; knopfTon.hidden = true;
    try { localStorage.removeItem(STUMM_KEY); } catch (e) { /* egal */ }
    zeigeStumm();
  });
  if (knopfStumm) {
    knopfStumm.addEventListener("click", function () {
      video.muted = !video.muted;
      if (!video.muted) { video.volume = 1; knopfTon.hidden = true; if (video.paused && laeuft) { spiel(); } }
      try { if (video.muted) { localStorage.setItem(STUMM_KEY, "1"); } else { localStorage.removeItem(STUMM_KEY); } } catch (e) { /* egal */ }
      zeigeStumm();
    });
  }
  if (nochmal) {
    nochmal.addEventListener("click", function () {
      stumm();
      window.scrollTo(0, 0);          // nach ganz oben: dort setzt sich der Spiegel neu zusammen
      start(true);
    });
  }

  function los() { if (document.hidden) { wartet = true; } else { start(false); } }
  if (AUTO.an) {
    // höchstens 0,8 s auf die Auskunft warten, ob die große Fassung flüssig läuft (nur wenn es eine gibt)
    if (av1Frage) { Promise.race([av1Frage, new Promise(function (res) { window.setTimeout(res, 800); })]).then(los, los); } else { los(); }
  } else if (AUTO.zeigen && nochmal) {
    nochmal.textContent = "Filmsequenz abspielen";
    nochmal.hidden = false;
    root.classList.add("gfilm-da");
  }

  window.MUDE_FILM = {
    start: function () { start(true); },
    ende: function () { ende(true); },
    zustand: function () {
      return { laeuft: laeuft, vorbei: vorbei, wartet: wartet, auto: AUTO, quelle: geladen, av1: av1Ok, t: +video.currentTime.toFixed(2), stumm: video.muted, bereit: video.readyState };
    }
  };
})();
