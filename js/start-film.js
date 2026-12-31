/* ==========================================================================
   Startseite – der Planeten-Film (Shot 1) vor der Seite

   Wer index.html öffnet, sieht zuerst einen 7-Sekunden-Film im Vollbild: Schwarz, dann öffnen sich schwarze
   Balken von der Mitte aus, und man sieht drei Planeten (erdähnliche Welt, Gasriese mit Ringen, grüne Glutwelt).
   Am Ende blendet der Film weich in die Seite über. Gebaut wie der Geschichte-Film (js/geschichte-film.js),
   aber ohne Ton und bei JEDEM Besuch (Wunsch des Nutzers, 20.12.2026).

   - Während des Films ist die Seite gesperrt. „Überspringen“ ab 0,8 s, auch mit Esc.
   - Kein Film bei #… in der Adresse, mit ?ohne-film, bei „Bewegung reduzieren“ oder im Datensparmodus –
     dann steht rechts unten „Filmsequenz abspielen“. ?film erzwingt ihn.
   - Videos in assets/film/: planeten-1080.mp4 (H.264), planeten-720.mp4 für kleine Bildschirme.
     Eigene Animation (Blender, Ordner Film-Planeten), kein Marvel-Material.
   - Zum Prüfen: MUDE_FILM.start(), .ende(), .zustand().
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement, body = document.body;
  var el = document.getElementById("gfilm");
  if (!body || !body.classList.contains("page-start") || !el) { return; }
  var video = el.querySelector("video");
  var knopfWeiter = el.querySelector(".gfilm__weiter");
  var lade = el.querySelector(".gfilm__lade");
  var nochmal = document.getElementById("gfilm-nochmal");
  var AUTO = window.MUDE_FILM_AUTO || { an: false, zeigen: true };
  var PFAD = "assets/film/";
  var T_AUS = 6.4;                   // ab hier blendet der Film in die Seite über (Film ist 7 s lang)

  function quelle() {
    var px = window.innerWidth * (window.devicePixelRatio || 1);
    return px > 1400 ? "planeten-1080" : "planeten-720";
  }

  var laeuft = false, wartet = false, timer = [], rafId = 0, geladen = "";
  function spaeter(fn, ms) { timer.push(window.setTimeout(fn, ms)); }
  function aufraeumen() { timer.forEach(window.clearTimeout); timer = []; window.cancelAnimationFrame(rafId); }

  /* Sperre: kein Scrollen, keine Pfeiltasten */
  function halt(e) {
    if (!laeuft) { return; }
    if (e.type === "keydown") {
      if (e.key === "Escape") { e.preventDefault(); ende(); return; }
      if (e.key === "Tab" || ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest(".gfilm"))) { return; }
      if (e.ctrlKey || e.metaKey || e.altKey) { return; }
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  ["wheel", "touchmove", "keydown"].forEach(function (n) { window.addEventListener(n, halt, { passive: false, capture: true }); });

  function start() {
    if (laeuft) { return; }
    aufraeumen();
    laeuft = true;
    window.scrollTo(0, 0);
    root.classList.add("gfilm-an");
    window.MUDE_HIMMEL_ZU = true;     // der Film deckt alles zu: Sternenhimmel und Raumschiff pausieren
    el.hidden = false;
    el.classList.remove("gfilm--aus");
    knopfWeiter.hidden = true; lade.hidden = true;
    if (nochmal) { nochmal.hidden = true; }
    var q = quelle();
    if (geladen !== q) { geladen = q; video.src = PFAD + q + ".mp4"; }
    try { video.currentTime = 0; } catch (e) { /* noch nicht geladen */ }
    video.muted = true;               // der Film hat keine Tonspur
    var p = video.play();
    if (p && p.catch) { p.catch(function () { if (laeuft) { ende(); } }); }
    spaeter(function () { if (laeuft) { knopfWeiter.hidden = false; } }, 800);
    spaeter(function () { if (laeuft && video.readyState < 3) { lade.hidden = false; } }, 2500);
    takt();
  }
  function takt() {
    if (!laeuft) { return; }
    rafId = window.requestAnimationFrame(takt);
    if (video.readyState >= 3 && !lade.hidden) { lade.hidden = true; }
    if (video.currentTime >= T_AUS) { ende(); }
  }
  video.addEventListener("ended", function () { if (laeuft) { ende(); } });
  video.addEventListener("error", function () { if (laeuft) { ende(); } });
  video.addEventListener("waiting", function () {
    if (laeuft) { spaeter(function () { if (laeuft && video.readyState < 3) { lade.hidden = false; } }, 700); }
  });
  document.addEventListener("visibilitychange", function () {
    if (wartet) { if (!document.hidden) { wartet = false; start(); } return; }
    if (!laeuft) { return; }
    if (document.hidden) { video.pause(); } else { video.play(); }
  });

  /* Ende: Film blendet in die Seite über */
  function ende() {
    if (!laeuft) { return; }
    laeuft = false;
    aufraeumen();
    window.scrollTo(0, 0);
    knopfWeiter.hidden = true; lade.hidden = true;
    el.classList.add("gfilm--aus");
    root.classList.remove("gfilm-an");
    window.MUDE_HIMMEL_ZU = false;
    spaeter(function () { el.hidden = true; try { video.pause(); } catch (e) { /* egal */ } }, 1000);
    if (nochmal) { nochmal.textContent = "Filmsequenz erneut abspielen"; nochmal.hidden = false; root.classList.add("gfilm-da"); }
    try { window.dispatchEvent(new CustomEvent("mude:film-ende")); } catch (e) { /* alter Browser */ }
  }

  knopfWeiter.addEventListener("click", ende);
  if (nochmal) { nochmal.addEventListener("click", function () { window.scrollTo(0, 0); start(); }); }

  if (AUTO.an) { if (document.hidden) { wartet = true; } else { start(); } }
  else if (AUTO.zeigen && nochmal) { nochmal.textContent = "Filmsequenz abspielen"; nochmal.hidden = false; root.classList.add("gfilm-da"); }

  window.MUDE_FILM = {
    start: start,
    ende: ende,
    zustand: function () { return { laeuft: laeuft, wartet: wartet, auto: AUTO, quelle: geladen, t: +video.currentTime.toFixed(2) }; }
  };
})();
