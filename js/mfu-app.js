/* ==========================================================================
   MFU-App – das Handy, in dem die Videos laufen

   Am Anfang steht das Handy schräg und zeigt den Startbildschirm der App.

     Play            Das Handy dreht sich gerade in die Bildmitte, im Display
                     läuft der Trailer. Rechts unten erscheint „Drehen“.
     Drehen          Querformat: Das Video füllt das Display. Noch einmal:
                     zurück ins Hochformat (Video mittig, Rand oben und unten).
     Karte darunter  Dieses Video läuft im selben Handy.
     X / Esc         Video schließen, das Handy stellt sich wieder schräg.
                     (X und „Drehen“ stehen rechts unten, solange ein Video läuft.)

   YouTube wird erst beim Klick geladen (youtube-nocookie.com, startet dann
   von selbst). Vorher stehen nur Vorschaubilder auf der Seite. Ohne JavaScript
   sind Play-Knopf und Karten normale Links zu YouTube.
   ========================================================================== */

(function () {
  "use strict";

  var stage = document.getElementById("mfu-stage");
  var handy = document.getElementById("mfu-handy");
  var raum = stage && stage.querySelector(".mfu-raum");
  var kasten = document.getElementById("mfu-video");
  var play = document.getElementById("mfu-play");
  var zu = document.getElementById("mfu-zu");
  var drehen = document.getElementById("mfu-drehen");
  var knoepfe = document.getElementById("mfu-knoepfe");
  var titel = document.getElementById("mfu-titel");
  var trailerKnopf = document.getElementById("mfu-trailer");
  var zoomEl = document.getElementById("mfu-zoom");
  if (!stage || !handy || !kasten || !play) { return; }

  var karten = [].slice.call(document.querySelectorAll(".mfu-karte[data-video]"));
  var ruhig = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var startTitel = titel ? titel.textContent : "";
  var aktiv = "";

  // Wie groß darf das liegende Handy werden? Quer füllt es den ganzen Bildschirm.
  function querMass() {
    var lang = handy.offsetHeight, kurz = handy.offsetWidth;
    if (!lang || !kurz) { return; }
    var breit = window.innerWidth - 16;
    var hoch = window.innerHeight - 16;
    var k = Math.min(breit / lang, hoch / kurz, 4);
    document.body.style.setProperty("--quer", Math.max(0.4, k).toFixed(3));
  }

  // Größe des Handys (gemerkt)
  var ZOOM_KEY = "mude-mfu-groesse";
  function setzeZoom(v) {
    v = Math.max(70, Math.min(170, Math.round(v / 5) * 5));
    document.body.style.setProperty("--zoom", (v / 100).toFixed(2));
    if (zoomEl) { zoomEl.value = v; }
    try { localStorage.setItem(ZOOM_KEY, String(v)); } catch (e) { /* egal */ }
    window.requestAnimationFrame(querMass);
  }
  if (zoomEl) {
    var gemerkt = 100;
    try { gemerkt = parseInt(localStorage.getItem(ZOOM_KEY), 10) || 100; } catch (e) { gemerkt = 100; }
    setzeZoom(gemerkt);
    zoomEl.addEventListener("input", function () { setzeZoom(+zoomEl.value); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-zoom]"), function (b) {
      b.addEventListener("click", function () { setzeZoom(+zoomEl.value + 10 * +b.getAttribute("data-zoom")); });
    });
  }

  // Vollbild (quer): wo der Browser es erlaubt, sonst füllt die Bühne das Fenster
  function vollbild(an) {
    try {
      if (an && stage.requestFullscreen && !document.fullscreenElement) {
        stage.requestFullscreen().then(function () {
          if (screen.orientation && screen.orientation.lock) { screen.orientation.lock("landscape").catch(function () {}); }
        }).catch(function () {});
      } else if (!an && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
    } catch (e) { /* egal */ }
  }

  // Das Handy samt Titel darunter in die Bildmitte holen (nie unter die Kopfleiste)
  function mitte() {
    if (!raum) { return; }
    var kopf = (document.getElementById("topbar") || {}).offsetHeight || 64;
    var r = raum.getBoundingClientRect();
    var oben = Math.max(kopf + 16, (window.innerHeight - (r.height + 90)) / 2);
    if (stage.classList.contains("is-quer")) {
      // liegend ist das Handy viel niedriger als sein Platz: die Mitte des Platzes in die Mitte unter der Kopfleiste
      oben = (kopf + window.innerHeight) / 2 - r.height / 2;
    }
    var ziel = Math.max(0, window.pageYOffset + r.top - oben);
    try { window.scrollTo({ top: ziel, behavior: ruhig ? "auto" : "smooth" }); }
    catch (e) { window.scrollTo(0, ziel); }
  }

  function markiere() {
    karten.forEach(function (k) {
      if (k.getAttribute("data-video") === aktiv) { k.setAttribute("aria-current", "true"); }
      else { k.removeAttribute("aria-current"); }
    });
  }

  function spiele(id, name) {
    if (!id) { return; }
    aktiv = id;
    // Der Player entsteht sofort im Klick (dann darf er mit Ton starten); zu sehen ist er,
    // sobald das Handy gerade steht (das regelt die Verzögerung im CSS).
    kasten.textContent = "";
    var f = document.createElement("iframe");
    f.title = name || "Video";
    f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?autoplay=1&rel=0&playsinline=1";
    kasten.appendChild(f);
    stage.classList.add("is-spielt");
    document.documentElement.classList.add("mfu-laeuft");
    if (titel && name) { titel.textContent = name; }
    play.hidden = true;
    if (knoepfe) { knoepfe.hidden = false; }
    // läuft ein anderes Video, kommt man mit „Trailer“ zurück zum Trailer
    if (trailerKnopf) { trailerKnopf.hidden = id === play.getAttribute("data-video"); }
    markiere();
    querMass();
    mitte();
  }

  function schliesse() {
    if (!aktiv) { return; }
    aktiv = "";
    kasten.textContent = "";
    stage.classList.remove("is-spielt", "is-quer");
    vollbild(false);
    if (trailerKnopf) { trailerKnopf.hidden = true; }
    document.documentElement.classList.remove("mfu-laeuft");
    if (titel) { titel.textContent = startTitel; }
    play.hidden = false;
    if (knoepfe) { knoepfe.hidden = true; }
    if (drehen) { drehen.setAttribute("aria-pressed", "false"); }
    markiere();
    play.focus({ preventScroll: true });
  }

  function spieleTrailer() {
    spiele(play.getAttribute("data-video"), play.getAttribute("data-titel"));
    if (zu) { zu.focus({ preventScroll: true }); }
  }
  play.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    spieleTrailer();
  });
  // Antippen des Handys startet den Trailer (solange noch nichts läuft)
  handy.addEventListener("click", function (e) {
    if (aktiv || e.target.closest("iframe")) { return; }
    e.preventDefault();
    spieleTrailer();
  });
  if (trailerKnopf) { trailerKnopf.addEventListener("click", spieleTrailer); }
  karten.forEach(function (k) {
    k.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) { return; }      // in neuem Tab öffnen bleibt möglich
      e.preventDefault();
      spiele(k.getAttribute("data-video"), k.getAttribute("data-titel"));
    });
  });
  if (zu) { zu.addEventListener("click", schliesse); }
  if (drehen) {
    drehen.addEventListener("click", function () {
      querMass();
      var quer = stage.classList.toggle("is-quer");
      drehen.setAttribute("aria-pressed", quer ? "true" : "false");
      vollbild(quer);
      if (!quer) { mitte(); }
      window.setTimeout(querMass, 250);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && aktiv && !document.querySelector(".menu:not([hidden])")) { schliesse(); }
  });

  // Die zwei Knöpfe nur zeigen, solange das Handy im Bild ist
  if (knoepfe && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      knoepfe.classList.toggle("is-weg", !es[0].isIntersecting);
    }, { threshold: 0.15 }).observe(raum || stage);
  }

  var rt = 0;
  window.addEventListener("resize", function () { window.clearTimeout(rt); rt = window.setTimeout(querMass, 120); });
  querMass();

  // Zum Testen
  window.MUDE_MFU = { spiele: spiele, schliesse: schliesse, zustand: function () { return { aktiv: aktiv, quer: stage.classList.contains("is-quer") }; } };
})();
