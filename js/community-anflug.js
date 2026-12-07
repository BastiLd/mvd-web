/* ==========================================================================
   Community-Seite: der Anflug auf die MUDE-Welt

   Unter dem Kopf der Seite bleibt beim Scrollen ein Bild stehen, und das Scrollen
   spielt einen Flug ab: vom Planeten im All (derselbe Planet wie oben, ein Standbild
   aus unserem Shader tools/shader/screensaver/ss-planet.glsl) durch die Wolken bis
   über die leuchtende Stadt der MUDE-Welt mit dem roten Ring in der Mitte.
   Rückwärts scrollen fliegt wieder hinaus.

   Der Flug ist mit Higgsfield gemacht (29.11.2026): Kling 3.0, 5 Sekunden, aus dem
   Standbild des Planeten (Anfang) und einem Bild der Stadt (Ende, GPT Image 2.6),
   zerlegt in 53 Einzelbilder (assets/anflug/f000 … f052.webp). Sie laden erst, wenn
   man in die Nähe kommt – grob → fein; zwischen zwei Bildern wird überblendet.

   Bei „Bewegung reduzieren“ steht nur das letzte Bild (die Stadt) still da.
   Zum Prüfen: MUDE_ANFLUG.zustand()
   ========================================================================== */

(function () {
  "use strict";

  var sec = document.querySelector(".cm-anflug");
  var canvas = sec && sec.querySelector(".cm-anflug__bild");
  if (!sec || !canvas || !canvas.getContext) { return; }
  var ctx = canvas.getContext("2d");
  var N = 53;
  var PFAD = "assets/anflug/f";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  var bilder = new Array(N);
  var reihe = [];
  if (ruhig) { reihe = [N - 1]; } else {
    [16, 8, 4, 2, 1].forEach(function (s) {
      for (var i = 0; i < N; i += s) { if (reihe.indexOf(i) < 0) { reihe.push(i); } }
    });
    if (reihe.indexOf(N - 1) < 0) { reihe.splice(1, 0, N - 1); }
  }
  var naechster = 0, laufend = 0, gestartet = false, schmutzig = true;
  function ladeWeiter() {
    while (laufend < 4 && naechster < reihe.length) {
      (function (i) {
        var im = new Image();
        im.decoding = "async";
        laufend++;
        im.onload = function () { bilder[i] = im; laufend--; schmutzig = true; weck(); ladeWeiter(); };
        im.onerror = function () { laufend--; ladeWeiter(); };
        im.src = PFAD + ("00" + i).slice(-3) + ".webp";
      })(reihe[naechster++]);
    }
  }

  var cw = 0, ch = 0;
  function groesse() {
    var dpr = (window.MUDE_LEISTUNG ? window.MUDE_LEISTUNG.dpr(2) : Math.min(window.devicePixelRatio || 1, 2));
    var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    var s = Math.min(dpr, 2560 / Math.max(1, w));
    cw = canvas.width = Math.round(w * s);
    ch = canvas.height = Math.round(h * s);
    schmutzig = true;
  }
  function cover(im, alpha) {
    if (!im || alpha <= 0.002) { return; }
    var iw = im.naturalWidth, ih = im.naturalHeight;
    var s = Math.max(cw / iw, ch / ih);
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, (cw - iw * s) / 2, (ch - ih * s) / 2, iw * s, ih * s);
    ctx.globalAlpha = 1;
  }
  function bildBei(i, richtung) {
    for (var j = i; j >= 0 && j < N; j += richtung) { if (bilder[j]) { return j; } }
    return -1;
  }
  // Wie weit ist man durch den Abschnitt gescrollt? 0 = Bild steht gerade oben, 1 = gleich geht es weiter
  function fortschritt() {
    if (ruhig) { return 1; }
    var r = sec.getBoundingClientRect(), weg = r.height - window.innerHeight;
    return weg > 0 ? clamp(-r.top / weg, 0, 1) : 0;
  }

  var p = -1, sichtbar = false, laeuft = false;
  function zeichne() {
    var f = p * (N - 1), i0 = Math.floor(f);
    var j0 = bildBei(i0, -1), j1 = bildBei(Math.min(N - 1, i0 + 1), 1);
    if (j0 < 0 && j1 < 0) { return; }
    ctx.clearRect(0, 0, cw, ch);
    if (j0 >= 0) { cover(bilder[j0], 1); }
    if (j1 >= 0 && j1 !== j0) { cover(bilder[j1], j0 < 0 ? 1 : clamp((f - j0) / Math.max(1, j1 - j0), 0, 1)); }
  }
  function bild() {
    if (!sichtbar) { laeuft = false; return; }
    window.requestAnimationFrame(bild);
    var ziel = fortschritt();
    // ein Hauch Trägheit, damit es beim Mausrad nicht ruckelt
    var neu = p < 0 ? ziel : p + (ziel - p) * 0.35;
    if (Math.abs(ziel - neu) < 0.0005) { neu = ziel; }
    if (neu !== p || schmutzig) { p = neu; schmutzig = false; zeichne(); }
  }
  function weck() {
    if (sichtbar && !laeuft) { laeuft = true; window.requestAnimationFrame(bild); }
  }

  // Erst laden, wenn man in die Nähe kommt; zeichnen nur, solange der Abschnitt zu sehen ist
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting && !gestartet) { gestartet = true; ladeWeiter(); }
    }, { rootMargin: "150% 0px" }).observe(sec);
    new IntersectionObserver(function (e) {
      sichtbar = e[0].isIntersecting;
      if (sichtbar) { groesse(); weck(); }
    }).observe(sec);
  } else {
    gestartet = sichtbar = true;
    ladeWeiter();
    groesse();
    weck();
  }
  window.addEventListener("resize", function () { if (sichtbar) { groesse(); weck(); } });

  window.MUDE_ANFLUG = {
    zustand: function () { return { p: p, sichtbar: sichtbar, geladen: bilder.filter(Boolean).length, von: N }; }
  };
})();
