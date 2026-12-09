/* ==========================================================================
   Doomsday-Look (Dezember) – Risse, grüne Blitze, Glitch auf Überschriften

   Läuft nur, wenn <html class="doomsday"> gesetzt ist (kleine Zeile im <head>,
   aus tools/v3-chrome.py: 1.–31. Dezember, Test mit ?doomsday=an|aus).
   Die Farben macht css/doomsday.css. Dieses Skript:

   - zeichnet bei jedem Besuch ein neues Netz aus Rissen als SVG – eine feste
     Ebene HINTER dem Inhalt (nie über Text), gestochen scharf auf jedem Bildschirm.
     Zwei bis drei Einschläge an den Rändern, von dort laufen gezackte Risse
     nach außen, dazwischen kurze Querrisse.
   - lässt alle 15–30 s einen kurzen grünen Blitz einen Riss entlanglaufen
     (nicht auf Handys und schwachen Geräten).
   - gibt Überschriften (h1/h2) beim Hereinscrollen einmal einen 0,2-s-Glitch.

   Bei „Bewegung reduzieren“ steht das Netz still, ohne Blitz und Glitch.
   Die Welt-Splitter im Hintergrund macht js/cosmos-v3.js selbst (fragt dieselbe Klasse ab).
   Zum Prüfen: MUDE_DOOMSDAY.blitz(), .neu(), .zustand().
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  if (!root.classList.contains("doomsday") || !document.body || !document.body.classList.contains("v3")) { return; }

  var NS = "http://www.w3.org/2000/svg";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var L = window.MUDE_LEISTUNG;
  var klein = window.innerWidth < 700 || (L && (L.gruppe === "handy" || L.gruppe === "schwach"));
  var VB_W = 1600, VB_H = 900;
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ------------------------------------------------------------------ Risse */
  // Ein gezackter Riss von (x, y) in Richtung w; gibt die Punkte zurück
  function riss(x, y, w, laenge) {
    var pts = [[x, y]], weg = 0;
    while (weg < laenge) {
      var s = rnd(26, 70);
      w += rnd(-0.42, 0.42);
      x += Math.cos(w) * s; y += Math.sin(w) * s;
      weg += s;
      pts.push([x, y]);
      if (x < -80 || x > VB_W + 80 || y < -80 || y > VB_H + 80) { break; }
    }
    return pts;
  }
  function pfad(pts) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
  }
  function netz() {
    var haupt = [], fein = [];
    // Einschläge: an den Rändern, damit die Mitte (der Text) ruhiger bleibt
    var orte = [
      [rnd(0.02, 0.2), rnd(0.08, 0.4)], [rnd(0.8, 0.98), rnd(0.12, 0.5)],
      [rnd(0.1, 0.4), rnd(0.82, 0.98)], [rnd(0.62, 0.92), rnd(0.72, 0.96)]
    ];
    orte.sort(function () { return Math.random() - 0.5; });
    orte = orte.slice(0, klein ? 2 : 3);
    orte.forEach(function (o) {
      var ox = o[0] * VB_W, oy = o[1] * VB_H, n = klein ? 5 : 7 + Math.floor(Math.random() * 3);
      var start = Math.random() * 6.283, speichen = [];
      for (var i = 0; i < n; i++) {
        var w = start + i / n * 6.283 + rnd(-0.3, 0.3);
        var pts = riss(ox, oy, w, rnd(220, klein ? 520 : 760));
        speichen.push(pts);
        haupt.push(pfad(pts));
        // Abzweigung
        if (pts.length > 4 && Math.random() < 0.7) {
          var k = 2 + Math.floor(Math.random() * (pts.length - 3));
          fein.push(pfad(riss(pts[k][0], pts[k][1], w + rnd(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1), rnd(90, 260))));
        }
      }
      // Querrisse zwischen benachbarten Speichen (wie Ringe im gesprungenen Glas)
      for (var j = 0; j < speichen.length; j++) {
        var a = speichen[j], b = speichen[(j + 1) % speichen.length];
        for (var r = 1; r < Math.min(a.length, b.length, 5); r += 1 + Math.floor(Math.random() * 2)) {
          if (Math.random() < 0.45) { continue; }
          var mx = (a[r][0] + b[r][0]) / 2 + rnd(-14, 14), my = (a[r][1] + b[r][1]) / 2 + rnd(-14, 14);
          fein.push(pfad([a[r], [mx, my], b[r]]));
        }
      }
    });
    return { haupt: haupt, fein: fein };
  }

  var svg = null, blitzPfad = null, hauptPfade = [];
  function bauen() {
    if (svg && svg.parentNode) { svg.parentNode.removeChild(svg); }
    var n = netz();
    hauptPfade = n.haupt;
    svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "doom-risse");
    svg.setAttribute("viewBox", "0 0 " + VB_W + " " + VB_H);
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.setAttribute("aria-hidden", "true");
    function p(d, klasse) {
      var e = document.createElementNS(NS, "path");
      e.setAttribute("d", d);
      e.setAttribute("class", klasse);
      svg.appendChild(e);
      return e;
    }
    var alle = n.haupt.join("");
    p(alle, "dr-schein");
    p(alle, "dr-glut");
    p(n.fein.join(""), "dr-fein");
    p(alle, "dr-kern");
    blitzPfad = p(n.haupt[0] || "M0 0", "dr-blitz");
    blitzPfad.setAttribute("pathLength", "100");
    blitzPfad.addEventListener("animationend", function () { blitzPfad.classList.remove("ist-an"); });
    // hinter dem Inhalt, aber über dem Sternen-Canvas (das als erstes Kind im body liegt)
    var cosmos = document.querySelector(".cosmos-v3");
    document.body.insertBefore(svg, cosmos ? cosmos.nextSibling : document.body.firstChild);
  }
  bauen();

  /* ------------------------------------------------------------------ Blitz */
  function blitz() {
    if (!blitzPfad || !hauptPfade.length) { return; }
    blitzPfad.classList.remove("ist-an");
    blitzPfad.setAttribute("d", hauptPfade[Math.floor(Math.random() * hauptPfade.length)]);
    void blitzPfad.getBoundingClientRect();
    blitzPfad.classList.add("ist-an");
  }
  if (!ruhig && !klein) {
    (function warte() {
      window.setTimeout(function () { if (!document.hidden) { blitz(); } warte(); }, rnd(15000, 30000));
    })();
  }

  /* ------------------------------------------------------------------ Glitch auf Überschriften */
  var geglitcht = 0;
  if (!ruhig && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) { return; }
        io.unobserve(e.target);
        geglitcht++;
        e.target.classList.add("doom-glitch");
        e.target.addEventListener("animationend", function weg(ev) {
          if (ev.animationName !== "doomGlitch") { return; }
          e.target.classList.remove("doom-glitch");
          e.target.removeEventListener("animationend", weg);
        });
      });
    }, { threshold: 0.6 });
    var start = function () {
      var hs = document.querySelectorAll(".v3 main h1, .v3 main h2");
      for (var i = 0; i < hs.length; i++) { io.observe(hs[i]); }
    };
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", start); } else { start(); }
  }

  window.MUDE_DOOMSDAY = {
    blitz: blitz,
    neu: bauen,
    zustand: function () { return { an: true, klein: klein, ruhig: ruhig, risse: hauptPfade.length, geglitcht: geglitcht }; }
  };
})();
