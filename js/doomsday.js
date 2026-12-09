/* ==========================================================================
   Doomsday-Look (Dezember) – Risse, grüne Blitze, Glitch auf Überschriften

   Läuft nur, wenn <html class="doomsday"> gesetzt ist (kleine Zeile im <head>,
   aus tools/v3-chrome.py: 1.–31. Dezember, Test mit ?doomsday=an|aus).
   Die Farben macht css/doomsday.css. Dieses Skript:

   - zeichnet bei jedem Besuch ein neues Bruchbild als SVG – eine feste Ebene
     HINTER dem Inhalt (nie über Text), gestochen scharf auf jedem Bildschirm.
     Zwei bis drei Einschläge an den Rändern; von dort laufen Spalte nach außen
     (am Einschlag breit, zur Spitze haarfein, innen dunkel mit glühenden Rändern),
     dazu Scherben-Felder, Querrisse, Haarrisse, Splitter und Staub.
   - hält das Bruchbild in Bewegung: Lichtpakete strömen durch die Spalte, die Glut atmet,
     neue Haarrisse reißen auf und verlöschen; alle 8–18 s läuft ein kräftiger Lichtpuls
     einen Riss entlang (Handys und schwache Geräte: sparsamer, ohne den großen Puls).
   - gibt Überschriften (h1/h2) beim Hereinscrollen einmal einen 0,2-s-Glitch.

   Bei „Bewegung reduzieren“ steht das Bruchbild still, ohne Strömen, Puls und Glitch.
   Die Welt-Splitter im Hintergrund macht js/cosmos-v3.js selbst (fragt dieselbe Klasse ab).
   Zum Prüfen: MUDE_DOOMSDAY.blitz(), .neu(), .zustand().
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  // Gespeicherte Wahl (Schalter auf der Startseite, js/doom-schalter.js) auch dann beachten, wenn der Browser
  // noch eine ältere Fassung der Seite im Zwischenspeicher hat, deren Kopfzeile sie nicht kennt
  try {
    var wahl = sessionStorage.getItem("mude-doomsday") || localStorage.getItem("mude-doomsday-wahl");
    if (wahl === "aus") { root.classList.remove("doomsday"); }
    if (wahl === "an") { root.classList.add("doomsday"); }
  } catch (e) { /* ohne Speicher: wie die Kopfzeile es gesetzt hat */ }
  if (!root.classList.contains("doomsday") || !document.body || !document.body.classList.contains("v3")) { return; }

  var NS = "http://www.w3.org/2000/svg";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var L = window.MUDE_LEISTUNG;
  var klein = window.innerWidth < 700 || (L && (L.gruppe === "handy" || L.gruppe === "schwach"));
  // Zeichenfläche: im Querformat 1600 × 900; im Hochformat (Handy) schmal und hoch – sonst lägen die Einschläge
  // außerhalb des sichtbaren Ausschnitts und man sähe kaum etwas vom Bruchbild
  var VB_W = 1600, VB_H = 900;
  function flaeche() {
    var hoch = window.innerHeight > window.innerWidth * 1.15;
    VB_W = hoch ? 800 : 1600;
    VB_H = hoch ? Math.round(800 * Math.min(2.4, window.innerHeight / Math.max(1, window.innerWidth))) : 900;
  }
  flaeche();
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ------------------------------------------------------------------ Risse */
  // Fassung 2 (Dezember 2026): keine bloßen Striche mehr, sondern gebrochene Fläche –
  //   · jeder Hauptriss ist ein SPALT: am Einschlag breit, nach außen haarfein, mit unruhigen Rändern;
  //     innen dunkel (Tiefe), die Ränder glühen, in der Mitte läuft eine helle Glutader
  //   · eine Lichtkante und ein Schatten daneben lassen die Platten leicht versetzt wirken (Relief)
  //   · um jeden Einschlag: ein zersplitterter Krater, Scherben-Felder zwischen den Rissen (jede Platte
  //     einen Hauch anders getönt), Querrisse wie Ringe im gesprungenen Glas, abgeplatzte Splitter, Staub
  //   · ein feiner Rausch-Filter macht alle Kanten rau wie Bruchstein (nicht auf Handys/schwachen Geräten)
  //   · und es LEBT: Energie strömt durch die Spalte, die Glut atmet, neue Haarrisse reißen auf (siehe bauen(), Punkt 3)
  // Ein gezackter Riss von (x, y) in Richtung w; gibt die Punkte zurück
  function riss(x, y, w, laenge) {
    var pts = [[x, y]], weg = 0;
    while (weg < laenge) {
      var s = rnd(16, 56);
      w += rnd(-0.38, 0.38) + (Math.random() < 0.16 ? rnd(-0.95, 0.95) : 0);     // ab und zu ein scharfer Knick
      x += Math.cos(w) * s; y += Math.sin(w) * s;
      weg += s;
      pts.push([x, y]);
      if (x < -80 || x > VB_W + 80 || y < -80 || y > VB_H + 80) { break; }
    }
    return pts;
  }
  function pfad(pts, zu) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("") + (zu ? "Z" : "");
  }
  // Aus der Mittellinie einen Spalt machen: Breite b0 am Anfang, läuft zur Spitze aus; beide Ränder unruhig
  function spalt(pts, b0) {
    var L = [], R = [], n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / l, ny = dx / l, u = i / (n - 1);
      var br = i === n - 1 ? 0 : b0 * 0.5 * Math.pow(1 - u, 0.8) + 0.35;
      var jl = br * rnd(0.5, 1.5), jr = br * rnd(0.5, 1.5);
      L.push([pts[i][0] + nx * jl, pts[i][1] + ny * jl]);
      R.push([pts[i][0] - nx * jr, pts[i][1] - ny * jr]);
    }
    return { flaeche: pfad(L.concat(R.slice().reverse()), true), licht: pfad(L), schatten: pfad(R) };
  }
  function kreis(x, y, r) {
    return "M" + (x - r).toFixed(1) + " " + y.toFixed(1) + "a" + r.toFixed(1) + " " + r.toFixed(1) + " 0 1 0 " + (2 * r).toFixed(1) + " 0a" + r.toFixed(1) + " " + r.toFixed(1) + " 0 1 0 " + (-2 * r).toFixed(1) + " 0";
  }
  function netz() {
    var N = { mitte: [], flaeche: [], licht: [], schatten: [], ader: [], fein: [[], [], []], platten: [[], [], []], splitter: [], krater: [], staub: [], orte: [] };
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
      N.orte.push([ox, oy]);
      for (var i = 0; i < n; i++) {
        var w = start + i / n * 6.283 + rnd(-0.3, 0.3);
        var pts = riss(ox, oy, w, rnd(220, klein ? 520 : 760));
        speichen.push(pts);
        var sp = spalt(pts, rnd(5, klein ? 9 : 13));
        N.mitte.push(pfad(pts)); N.flaeche.push(sp.flaeche); N.licht.push(sp.licht); N.schatten.push(sp.schatten);
        N.ader.push(pfad(pts.slice(0, Math.max(2, Math.round(pts.length * rnd(0.4, 0.7))))));     // die Glut reicht nicht bis in die Spitze
        // Abzweigungen: ein, zwei dünnere Spalte, davon wieder Haarrisse
        for (var z = 0; z < 2; z++) {
          if (pts.length < 5 || Math.random() > 0.7) { continue; }
          var k = 2 + Math.floor(Math.random() * (pts.length - 3));
          var ast = riss(pts[k][0], pts[k][1], w + rnd(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1), rnd(90, 260));
          var sa = spalt(ast, rnd(2, 4.5));
          N.flaeche.push(sa.flaeche); N.licht.push(sa.licht);
          if (ast.length > 3) { N.fein[1].push(pfad(riss(ast[2][0], ast[2][1], rnd(0, 6.283), rnd(30, 110)))); }
        }
        // Haarrisse und abgeplatzte Splitter entlang des Spalts (zum Einschlag hin dichter)
        for (var q = 1; q < pts.length - 1; q++) {
          var nah = 1 - q / pts.length;
          if (Math.random() < 0.3 + 0.5 * nah) {
            N.fein[q % 3].push(pfad(riss(pts[q][0], pts[q][1], w + rnd(0.6, 2.5) * (Math.random() < 0.5 ? -1 : 1), rnd(14, 70 * (0.4 + nah)))));
          }
          if (!klein && Math.random() < 0.22 + 0.3 * nah) {
            var sw = w + (Math.random() < 0.5 ? 1.57 : -1.57) + rnd(-0.5, 0.5), sd = rnd(5, 18), g = rnd(3, 11) * (0.5 + nah);
            var sx = pts[q][0] + Math.cos(sw) * sd, sy = pts[q][1] + Math.sin(sw) * sd, e0 = rnd(0, 6.283);
            N.splitter.push(pfad([0, 2.1, 4.2].map(function (e) { var r_ = g * rnd(0.55, 1.2); return [sx + Math.cos(e0 + e + rnd(-0.4, 0.4)) * r_, sy + Math.sin(e0 + e + rnd(-0.4, 0.4)) * r_]; }), true));
          }
          if (Math.random() < 0.8) { N.staub.push(kreis(pts[q][0] + rnd(-26, 26), pts[q][1] + rnd(-26, 26), rnd(0.5, 1.7))); }
        }
      }
      // Querrisse zwischen benachbarten Speichen (wie Ringe im gesprungenen Glas) und die Scherben-Felder dazwischen
      for (var j = 0; j < speichen.length; j++) {
        var a = speichen[j], b = speichen[(j + 1) % speichen.length];
        var tief = Math.min(a.length, b.length, 6), letzter = 0;
        for (var r = 1; r < tief; r++) {
          if (Math.random() < 0.3) { continue; }
          var mx = (a[r][0] + b[r][0]) / 2 + rnd(-16, 16), my = (a[r][1] + b[r][1]) / 2 + rnd(-16, 16);
          N.fein[r < 3 ? 0 : 1].push(pfad([a[r], [mx, my], b[r]]));
          // die Platte zwischen diesem Ring und dem vorigen: einen Hauch heller oder dunkler als die Nachbarn
          var platte = a.slice(letzter, r + 1).concat([[mx, my]], b.slice(letzter, r + 1).reverse());
          N.platten[Math.floor(Math.random() * 3)].push(pfad(platte, true));
          letzter = r;
        }
      }
      // der Krater: ein zersplitterter Stern mit ein paar losen Brocken
      var kr = [], zk = 9 + Math.floor(Math.random() * 5), k0 = Math.random() * 6.283;
      for (var c = 0; c < zk * 2; c++) {
        var rad = c % 2 ? rnd(5, 10) : rnd(12, klein ? 22 : 30);
        kr.push([ox + Math.cos(k0 + c / (zk * 2) * 6.283) * rad, oy + Math.sin(k0 + c / (zk * 2) * 6.283) * rad]);
      }
      N.krater.push(pfad(kr, true));
      for (var t = 0; t < (klein ? 5 : 12); t++) {
        var tw = rnd(0, 6.283), td = rnd(22, 70), tg = rnd(2.5, 8), tx = ox + Math.cos(tw) * td, ty = oy + Math.sin(tw) * td, t0 = rnd(0, 6.283);
        N.splitter.push(pfad([0, 1.6, 3.1, 4.7].map(function (e) { var r_ = tg * rnd(0.5, 1.2); return [tx + Math.cos(t0 + e) * r_, ty + Math.sin(t0 + e) * r_]; }), true));
      }
    });
    return N;
  }

  var svg = null, leben = null, blitzPfad = null, hauptPfade = [], bauNr = 0;
  function bauen() {
    if (svg && svg.parentNode) { svg.parentNode.removeChild(svg); }
    if (leben && leben.parentNode) { leben.parentNode.removeChild(leben); }
    var n = netz(), id = "dr" + (++bauNr);
    hauptPfade = n.mitte;
    svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "doom-risse" + (klein ? " ist-klein" : ""));
    svg.setAttribute("viewBox", "0 0 " + VB_W + " " + VB_H);
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.setAttribute("aria-hidden", "true");
    function el(name, attr, eltern) {
      var e = document.createElementNS(NS, name);
      for (var k in attr) { e.setAttribute(k, attr[k]); }
      (eltern || svg).appendChild(e);
      return e;
    }
    function p(d, klasse, eltern) { return el("path", { d: d || "M0 0", "class": klasse }, eltern); }
    var defs = el("defs", {});
    // weiches Leuchten und raue Kanten (ein fester Filter – die Ebene steht still, er wird nur einmal gerechnet)
    el("feGaussianBlur", { stdDeviation: klein ? "5" : "7" }, el("filter", { id: id + "w", x: "-10%", y: "-10%", width: "120%", height: "120%" }, defs));
    if (!klein) {
      var fr = el("filter", { id: id + "r", x: "-2%", y: "-2%", width: "104%", height: "104%" }, defs);
      el("feTurbulence", { type: "fractalNoise", baseFrequency: "0.11", numOctaves: "2", seed: String(Math.floor(rnd(1, 99))), result: "n" }, fr);
      el("feDisplacementMap", { "in": "SourceGraphic", in2: "n", scale: "3.2", xChannelSelector: "R", yChannelSelector: "G" }, fr);
    }
    var gl = el("radialGradient", { id: id + "g" }, defs);
    el("stop", { offset: "0", "stop-color": "#7dffb4", "stop-opacity": "0.55" }, gl);
    el("stop", { offset: "0.35", "stop-color": "#2edc85", "stop-opacity": "0.18" }, gl);
    el("stop", { offset: "1", "stop-color": "#2edc85", "stop-opacity": "0" }, gl);
    // 1. Licht (pulsiert): Schein um die Einschläge und entlang der Spalte
    var licht = el("g", { "class": "dr-licht" });
    n.orte.forEach(function (o) { el("circle", { cx: o[0].toFixed(0), cy: o[1].toFixed(0), r: klein ? "150" : "230", fill: "url(#" + id + "g)" }, licht); });
    p(n.mitte.join(""), "dr-schein", el("g", { filter: "url(#" + id + "w)" }, licht));
    // 2. die gebrochene Fläche (steht still)
    var bruch = el("g", klein ? {} : { filter: "url(#" + id + "r)" });
    for (var i = 0; i < 3; i++) { p(n.platten[i].join(""), "dr-platte dr-platte-" + i, bruch); }
    p(n.schatten.join(""), "dr-schatten", bruch);
    p(n.flaeche.join("") + n.krater.join(""), "dr-spalt", bruch);
    p(n.licht.join(""), "dr-kante", bruch);
    for (var f = 0; f < 3; f++) { p(n.fein[f].join(""), "dr-fein dr-fein-" + f, bruch); }
    p(n.splitter.join(""), "dr-splitter", bruch);
    p(n.staub.join(""), "dr-staub", bruch);
    p(n.ader.join(""), "dr-glut", bruch);
    p(n.ader.join(""), "dr-kern", bruch);
    // 3. LEBEN: alles, was sich bewegt, liegt in einer zweiten, einfachen Ebene darüber. So muss der Browser das
    //    aufwendige Bruchbild (mit Filtern) nur einmal zeichnen und bewegt nur ein paar dünne Linien.
    //    · Energie strömt als helle Lichtpakete vom Einschlag durch jeden Spalt nach außen
    //    · die Glut in den Spalten atmet (jeder Spalt in seinem eigenen Takt)
    //    · immer wieder reißt irgendwo ein neuer Haarriss auf, glüht nach und verlischt
    //    · ab und zu läuft ein kräftiger Lichtpuls einen Riss entlang (blitz())
    leben = document.createElementNS(NS, "svg");
    leben.setAttribute("class", "doom-risse doom-risse--leben" + (klein ? " ist-klein" : ""));
    leben.setAttribute("viewBox", "0 0 " + VB_W + " " + VB_H);
    leben.setAttribute("preserveAspectRatio", "xMidYMid slice");
    leben.setAttribute("aria-hidden", "true");
    function lp(d, klasse, dauer, versatz) {
      var e = el("path", { d: d, "class": klasse, pathLength: "100" }, leben);
      if (dauer) { e.style.animationDuration = dauer.toFixed(2) + "s"; e.style.animationDelay = (-versatz).toFixed(2) + "s"; }
      return e;
    }
    if (!ruhig) {
      n.mitte.forEach(function (d, i) {
        if (klein && i % 2) { return; }                       // Handy: nur jeder zweite Spalt
        var tempo = rnd(3.2, 7.5), ab = rnd(0, tempo);
        lp(n.ader[i], "dr-puls", rnd(3.5, 7), rnd(0, 7));
        if (!klein) { lp(d, "dr-strom-schein", tempo, ab); }      // der Schein läuft genau mit dem Lichtpaket mit
        lp(d, "dr-strom", tempo, ab);
        if (!klein && i % 2 === 0) { var t2 = rnd(4.5, 9); lp(d, "dr-strom dr-strom--klein", t2, rnd(0, t2)); }
      });
      // neue Haarrisse: gehen von zufälligen Stellen der Spalte aus
      var punkte = n.mitte.join("").split("M").join("L").split("L").filter(Boolean).map(function (x) { var k = x.split(" "); return [parseFloat(k[0]), parseFloat(k[1])]; });
      for (var w = 0; w < (klein ? 4 : 11) && punkte.length; w++) {
        var q = punkte[Math.floor(Math.random() * punkte.length)], dauer = rnd(11, 24);
        lp(pfad(riss(q[0], q[1], rnd(0, 6.283), rnd(50, 170))), "dr-wachs", dauer, rnd(0, dauer));
      }
    }
    blitzPfad = lp(n.mitte[0] || "M0 0", "dr-blitz");
    blitzPfad.addEventListener("animationend", function () { blitzPfad.classList.remove("ist-an"); });
    // hinter dem Inhalt, aber über dem Sternen-Canvas (das als erstes Kind im body liegt)
    var cosmos = document.querySelector(".cosmos-v3");
    document.body.insertBefore(svg, cosmos ? cosmos.nextSibling : document.body.firstChild);
    document.body.insertBefore(leben, svg.nextSibling);
  }
  bauen();
  // Gerät gedreht: neu zeichnen, damit das Bruchbild wieder zum Bildschirm passt
  window.addEventListener("orientationchange", function () { window.setTimeout(function () { flaeche(); bauen(); }, 350); });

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
      window.setTimeout(function () { if (!document.hidden) { blitz(); } warte(); }, rnd(8000, 18000));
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
