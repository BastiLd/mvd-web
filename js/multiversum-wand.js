/* ==========================================================================
   Multiversum-Karte – die Spiegelwand (04.12.2026)

   Die Übersicht der Karte ist eine ganz normale, flache Spiegelwand. Sie zer-
   springt nicht – sie bekommt Risse:

     Anfang     Die Wand ist ganz: ein stehendes Bild des Weltraums, darauf
                „MULTIVERSUM“. Keine Welten.
     Scrollen   (Mausrad runter, Wischen nach oben) Risse laufen von der Mitte
                (von MUDE) über die ganze Wand. Ist ein Splitter rundum von Rissen
                eingerahmt, zeigt er nicht mehr das Spiegelbild, sondern ein
                Universum: sein Bild und seine Nummer. Am Ende ist die ganze Wand
                ein Mosaik – in jedem Splitter ein Universum.
     Danach     Mausrad runter zoomt in die Wand hinein, hoch wieder hinaus,
                Ziehen verschiebt sie (am Handy: zwei Finger zoomen). Ganz draußen
                weiter hochscrollen: die Risse schließen sich wieder, die Wand ist
                wieder ganz.
     Antippen   links die Beschreibung des Universums mit seinem Bild (wie bisher).
     Hinein     Zoomt man so weit in einen Splitter, dass er den Bildschirm füllt,
                und scrollt weiter – oder Doppelklick, „Hineinfliegen“, Suche,
                Zufallssprung –, ist man im Universum: die Sicht von oben mit der
                Sonne und den Planeten (js/multiversum.js). Zoomt man dort ganz
                hinaus (oder „← Übersicht“), steht man wieder vor der Wand.

   Seit 06.12.2026:
     - Jeder Splitter hat ein Universum – es gibt keine leeren Splitter mehr.
       Die Universen werden so verteilt, dass jeder Splitter etwa gleich groß
       ist (Lloyd-Verfahren), und ein Riss erscheint nur dort, wo gerade ein
       Universum zum Vorschein kommt.
     - In der ganzen Übersicht liegt das Mosaik im freien Rechteck zwischen
       Kopfleiste, Suche, Schaltern und Knöpfen – kein Universum verschwindet
       darunter. Zoomt man hinein, darf es auch darunter weitergehen.
     - „Bezirke anzeigen“: Die Splitter falten sich zusammen und gleiten an den
       Platz ihrer Gruppe (Comics, Videospiele, Serien …); um jede Gruppe läuft
       eine dickere Linie, in der Mitte steht ihr Name. MUDE und die Haupt-
       universen bleiben im Zentrum. Ausschalten faltet alles zurück.

   Wo die Splitter liegen, kommt von der Karte (die Richtung von MUDE aus);
   die Bilder kommen aus js/welten-bilder.js.
   Seit 09.12.2026 liegt davor der Yggdrasil-Scrollflug (js/yggdrasil-intro.js): Er endet
   im Licht und blendet in die ganze Wand über; ganz am Anfang weiter hochscrollen
   holt den Baum zurück.
   Zum Prüfen: MUDE_WAND.riss(0…1), .zoom(f), .hinein(nr), .zustand(), .sperre(an), .amAnfang().
   ========================================================================== */

// Ton auf der Karte: derselbe wie überall – das tiefe Weltraum-Brummen (standardmäßig aus)
(function () {
  "use strict";
  var K = window.MudeKlang, knopf = document.getElementById("mv-klang");
  if (!document.body || !document.body.classList.contains("page-mv-wand") || !K) {
    if (knopf) { knopf.hidden = true; }
    return;
  }
  K.knopf(knopf, true);
  var klingt = false;
  function klangraum() {
    var soll = !!K.bereit() && !document.hidden;
    if (soll !== klingt) { klingt = soll; K.weltraum(soll); }
  }
  K.wechsel.push(function () { klingt = false; klangraum(); });
  window.setInterval(klangraum, 500);
})();

(function () {
  "use strict";

  if (!document.body || !document.body.classList.contains("page-mv-wand")) { return; }
  var mv = window.MUDE_MV;
  if (!mv || !mv.wandWelten) { return; }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function weich(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var grob = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  /* ------------------------------------------------------------------ Aufbau */
  var main = document.getElementById("mv"), karte = document.getElementById("mv-canvas");
  var el = document.createElement("div");
  el.className = "mvw";
  el.innerHTML =
    '<canvas class="mvw__bild" tabindex="0" aria-label="Die Spiegelwand des Multiversums. Scrollen lässt Risse laufen – in jedem Splitter liegt ein Universum. Antippen zeigt seine Beschreibung, hineinzoomen öffnet es."></canvas>' +
    '<p class="mvw__hinweis"><span>' + (grob ? "Wische nach oben" : "Scrolle") +
      " – in den Rissen liegen die Universen</span><span class=\"mvw__pfeil\" aria-hidden=\"true\"></span></p>" +
    '<button class="mvw__weiter" type="button">Alle Risse</button>';
  if (main && karte) { main.insertBefore(el, karte.nextSibling); } else { document.body.appendChild(el); }
  document.documentElement.classList.add("wand-an");

  var canvas = el.querySelector(".mvw__bild");
  var ctx = canvas.getContext("2d");
  var himmel = document.getElementById("mv-himmel");
  var W = 0, H = 0, dpr = 1;
  var schrift = (window.getComputedStyle(document.documentElement).getPropertyValue("--font-comic") || "").trim() || "Bangers, Impact, sans-serif";
  var schriftLese = (window.getComputedStyle(document.documentElement).getPropertyValue("--font-read") || "").trim() || "Barlow, sans-serif";

  var cam = { x: 0, y: 0, s: 1 };       // Mitte der Ansicht (Koordinaten der Karte) und Maßstab (Pixel je Einheit)
  var sFit = 1, sMax = 1;
  var riss = 0, rissZiel = 0;
  var sichtbar = true, schmutzig = true, zeit = 0, last = 0;
  var fahrt = null;                      // laufende Kamerafahrt
  var hover = null;
  var offenNr = -1, offenSeit = 0;

  /* ------------------------------------------------------------------ Das Mosaik
     Voronoi-Zellen um die Universen (ihr Platz auf der Karte). Wo zwischen ihnen viel
     Platz wäre, kommen leere Splitter dazu, damit die Wand überall gleich gesprungen ist. */
  function schnitt(poly, nx, ny, c) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) { out.push(a); }
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        var t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }
  function zellenVon(seeds, bx) {
    var rect = [[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]], out = [];
    // Raster: jeder Punkt sucht seine Nachbarn nur in den Feldern um sich herum (statt unter allen)
    var bw = bx[2] - bx[0], bh = bx[3] - bx[1], g = Math.sqrt(bw * bh / Math.max(1, seeds.length)) || 1;
    var gx = Math.max(1, Math.ceil(bw / g)), gy = Math.max(1, Math.ceil(bh / g)), gitter = [];
    for (var q = 0; q < gx * gy; q++) { gitter.push([]); }
    function zx(x) { return clamp(Math.floor((x - bx[0]) / g), 0, gx - 1); }
    function zy(y) { return clamp(Math.floor((y - bx[1]) / g), 0, gy - 1); }
    seeds.forEach(function (s, j) { gitter[zy(s.y) * gx + zx(s.x)].push(j); });
    function weitest(poly, s) {
      var far = 0;
      for (var v = 0; v < poly.length; v++) { var ex = poly[v][0] - s.x, ey = poly[v][1] - s.y; far = Math.max(far, ex * ex + ey * ey); }
      return far;
    }
    seeds.forEach(function (s, i) {
      var cx0 = zx(s.x), cy0 = zy(s.y), poly = rect;
      for (var ring = 2; ; ring *= 2) {
        var order = [], alle = ring >= gx && ring >= gy;
        for (var yy = Math.max(0, cy0 - ring); yy <= Math.min(gy - 1, cy0 + ring); yy++) {
          for (var xx = Math.max(0, cx0 - ring); xx <= Math.min(gx - 1, cx0 + ring); xx++) {
            var fach = gitter[yy * gx + xx];
            for (var m = 0; m < fach.length; m++) {
              if (fach[m] === i) { continue; }
              var o0 = seeds[fach[m]], ddx = o0.x - s.x, ddy = o0.y - s.y;
              order.push([ddx * ddx + ddy * ddy, fach[m]]);
            }
          }
        }
        order.sort(function (a, b) { return a[0] - b[0]; });
        poly = rect;
        for (var k = 0; k < order.length && poly.length >= 3; k++) {
          if (order[k][0] > 4 * weitest(poly, s)) { break; }
          var o = seeds[order[k][1]], nx = o.x - s.x, ny = o.y - s.y;
          poly = schnitt(poly, nx, ny, (nx * (o.x + s.x) + ny * (o.y + s.y)) / 2);
        }
        // Punkte außerhalb des Suchfelds sind mindestens ring·g weit weg – können sie die Zelle noch schneiden?
        if (alle || poly.length < 3 || 4 * weitest(poly, s) <= ring * g * ring * g) { break; }
      }
      if (poly.length < 3) { return; }
      var cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      poly.forEach(function (q) { cx += q[0]; cy += q[1]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      out.push({ poly: poly, cx: cx / poly.length, cy: cy / poly.length, box: [x0, y0, x1, y1], welt: s.welt || null, sx: s.x, sy: s.y,
        g: s.g || "", s: s });
    });
    return out;
  }
  // liegt der Punkt (x, y) im Vieleck?
  function punktIn(p, x, y) {
    var drin = false;
    for (var a = 0, b = p.length - 1; a < p.length; b = a++) {
      if (((p[a][1] > y) !== (p[b][1] > y)) && (x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0])) { drin = !drin; }
    }
    return drin;
  }
  // Fläche und Schwerpunkt eines Vielecks
  function schwerpunkt(poly) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length], k = p[0] * q[1] - q[0] * p[1];
      a += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k;
    }
    if (Math.abs(a) < 1e-12) { return null; }
    return { a: Math.abs(a) / 2, x: cx / (3 * a), y: cy / (3 * a) };
  }
  // Lloyd: jeder Punkt rückt in den Schwerpunkt seiner Zelle – danach sind alle Zellen etwa gleich groß
  function lloyd(pts, A, runden, halten) {
    var bx = [-A, -1, A, 1];
    for (var r = 0; r < runden; r++) {
      zellenVon(pts, bx).forEach(function (c) {
        var p = c.s;
        if (p.fest) { return; }
        var f = schwerpunkt(c.poly);
        if (!f) { return; }
        p.x = f.x; p.y = f.y;
        if (halten) { halten(p); }
      });
    }
  }
  // Abstand von der Mitte bis zum Rand des Rechtecks (±A, ±1) in Richtung th
  function randWeit(th, A) { return 1 / Math.max(Math.abs(Math.cos(th)) / A, Math.abs(Math.sin(th)), 1e-6); }

  var welten = [], zellen = [], kanten = [], box = [0, 0, 1, 1], mitte = [0, 0], maxWeit = 1, stand = "", byNr = {};
  var ziele = [];                        // die Plätze der Universen (Koordinaten der Wand), nach dem letzten Aufbau
  var gruppen = [];                      // die Gruppen (Bezirke) mit Name, Farbe und Mitte – für die Linie und die Namen
  var wand = [0, 0, 1, 1];               // so weit reicht das Spiegelbild (die ganze Fläche bei voller Übersicht)
  var typ = 1;                           // typischer Abstand zweier Universen (Koordinaten der Wand)
  var bezirkeA = 0, bezirkeZiel = 0;     // wie sehr die Gruppen-Linien zu sehen sind (0 … 1)
  var wechsel = null, falten = 0;        // laufendes Umfalten (Bezirke an/aus, Filter)
  var E = 10000;                         // halbe Höhe des Mosaiks in Koordinaten der Wand
  var bilder = {};
  function bildLaden(id) {
    var B = window.MUDE_WELTBILDER, b = B && B.fuer ? B.fuer(id) : null;
    if (!b) { return null; }
    if (!bilder[id]) {
      var im = new Image();
      im.decoding = "async";
      im.onload = function () { schmutzig = true; };
      im.src = "assets/welten/klein/" + b.datei + ".webp";
      bilder[id] = im;
    }
    return bilder[id];
  }
  // SCHÄRFE (09.12.2026): Ist ein Splitter auf dem Bildschirm größer als das kleine Bild (384 px), wird das große
  // (768 bzw. 1024 px, assets/welten/<datei>.webp) nachgeladen – sonst würde es beim Hineinzoomen 3- bis 6-fach vergrößert.
  var grosse = {}, grosseOffen = 0, grosseAus = /[?&]l-voll=0\b/.test(window.location.search);   // ?l-voll=0: zum Vergleichen wie früher
  function bildGross(id) {
    if (grosseAus) { return null; }
    var g = grosse[id];
    if (g) { return g.complete && g.naturalWidth ? g : null; }
    if (grosseOffen >= 4) { return null; }            // höchstens vier gleichzeitig laden
    var B = window.MUDE_WELTBILDER, b = B && B.fuer ? B.fuer(id) : null;
    if (!b) { return null; }
    var im = new Image();
    im.decoding = "async";
    grosseOffen++;
    im.onload = function () { grosseOffen--; schmutzig = true; };
    im.onerror = function () { grosseOffen--; };
    im.src = "assets/welten/" + b.datei + ".webp";
    grosse[id] = im;
    return null;
  }
  function mvRng(saat) { var s = saat >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ------------------------------------------------------------------ Freier Platz auf dem Bildschirm
     Kopfleiste, Suche, Schalter und Knöpfe liegen über der Wand. In der ganzen Übersicht soll kein
     Universum darunter liegen: Das Mosaik bekommt das größte freie Rechteck dazwischen. Jedes Hindernis
     wird an der Seite abgeschnitten, die am wenigsten Platz kostet. */
  var frei = { l: 0, t: 0, r: 0, b: 0 };   // Abstände des freien Rechtecks zum Rand (CSS-Pixel)
  var HINDERNISSE = "#topbar, .mv-hud--top > .mv-hud__box, #mv-search, #mv-schalter > *, .mv-hud--bottom > *, .mv-zoom > *, .mv-legal";
  function freiMessen() {
    if (!W || !H) { return frei; }
    var cr = canvas.getBoundingClientRect(), rand = 8, hin = [];
    Array.prototype.forEach.call(document.querySelectorAll(HINDERNISSE), function (e) {
      if (e.hidden || e.closest("[hidden]")) { return; }
      var cs = window.getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") { return; }
      var r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) { return; }
      hin.push({ l: r.left - cr.left - rand, t: r.top - cr.top - rand, r: r.right - cr.left + rand, b: r.bottom - cr.top + rand });
    });
    function schneiden(s, liste) {
      for (var runde = 0; runde < 40; runde++) {
        var best = null;
        liste.forEach(function (h) {
          if (h.r <= s.l || h.l >= s.r || h.b <= s.t || h.t >= s.b) { return; }   // liegt nicht im freien Rechteck
          var w = s.r - s.l, hh = s.b - s.t;
          [["t", Math.max(0, h.b - s.t) * w], ["b", Math.max(0, s.b - h.t) * w],
           ["l", Math.max(0, h.r - s.l) * hh], ["r", Math.max(0, s.r - h.l) * hh]].forEach(function (k) {
            if (!best || k[1] < best.kosten) { best = { seite: k[0], kosten: k[1], h: h }; }
          });
        });
        if (!best) { break; }
        if (best.seite === "t") { s.t = best.h.b; } else if (best.seite === "b") { s.b = best.h.t; }
        else if (best.seite === "l") { s.l = best.h.r; } else { s.r = best.h.l; }
      }
      return s;
    }
    var s = schneiden({ l: 0, t: 0, r: W, b: H }, hin);
    // bleibt zu wenig übrig (sehr kleiner Bildschirm): nur Kopfleiste und Knöpfe unten aussparen
    if ((s.r - s.l) < W * 0.5 || (s.b - s.t) < H * 0.4) {
      var oben = 0, unten = H;
      hin.forEach(function (h) { if (h.b < H * 0.3) { oben = Math.max(oben, h.b); } if (h.t > H * 0.7) { unten = Math.min(unten, h.t); } });
      s = { l: 0, t: oben, r: W, b: unten };
      if ((s.b - s.t) < H * 0.4) { s = { l: 0, t: 0, r: W, b: H }; }
    }
    var erg = { l: Math.round(s.l), t: Math.round(s.t), r: Math.round(W - s.r), b: Math.round(H - s.b) };
    // waagrecht mittig (06.12.2026): links und rechts gleich viel Abstand, sonst rutscht die ganze Wand
    // (und die Schrift darauf) zur Seite, nur weil rechts die Zoom-Knöpfe stehen – außer es bliebe zu schmal
    var seite = Math.max(erg.l, erg.r);
    if (W - 2 * seite >= W * 0.6) { erg.l = erg.r = seite; }
    return erg;
  }
  function freiPruefen() {
    var n = freiMessen();
    if (Math.abs(n.l - frei.l) + Math.abs(n.t - frei.t) + Math.abs(n.r - frei.r) + Math.abs(n.b - frei.b) > 3) {
      frei = n;
      if (fahrt) { neuNoetig = true; massstab(); } else if (welten.length) { bauen(); }
    }
  }

  /* ------------------------------------------------------------------ Die Verteilung
     Alles in Einheiten des Mosaiks: x von −A bis A, y von −1 bis 1 (A = Breite : Höhe). */

  // Frei: Die Richtung von MUDE aus kommt von der Karte (so bleiben Gruppen beieinander), der Abstand
  // nur aus der Reihenfolge. Dann schieben sie sich gegenseitig weg und rücken zuletzt in die Mitte
  // ihrer Zelle – danach hat jedes Universum etwa gleich viel Platz und kein Splitter bleibt leer.
  function vorlaeufig(liste, A) {
    var mude = liste.filter(function (w) { return w.kind === "mude"; })[0];
    var m0 = mude ? [mude.fx, mude.fy] : [0, 0], N = liste.length;
    var ord = liste.map(function (w) { return { w: w, a: Math.atan2(w.fy - m0[1], w.fx - m0[0]), d: Math.hypot(w.fx - m0[0], w.fy - m0[1]) }; });
    // die Richtungen gleichmäßig verteilen, aber in ihrer Reihenfolge (so bleiben Gruppen beieinander,
    // und keine Seite der Wand bleibt dünn besetzt)
    var reihum = ord.filter(function (o) { return o.w !== mude; }).sort(function (p, q) { return p.a - q.a || p.w.nr - q.w.nr; });
    reihum.forEach(function (o, i) { o.a = -Math.PI + (i + 0.5) / reihum.length * 2 * Math.PI; });
    ord.sort(function (p, q) { return p.d - q.d || p.w.nr - q.w.nr; });
    return ord.map(function (o, i) {
      if (o.w === mude) { return { x: 0, y: 0, w: o.w, fest: true }; }
      var r = Math.sqrt((i + 0.5) / N) * 0.97;
      return { x: Math.cos(o.a) * r * randWeit(o.a, A), y: Math.sin(o.a) * r * randWeit(o.a, A), w: o.w };
    });
  }
  function layoutFrei(liste, A) {
    var pts = vorlaeufig(liste, A), N = pts.length, rnd = mvRng(7331);
    var abstand = Math.sqrt(4 * A / N), ab2 = abstand * abstand;
    for (var it = 0; it < 30; it++) {
      var st = 0.4 * (1 - it / 36);
      for (var i = 0; i < N; i++) {
        var p = pts[i];
        for (var j = i + 1; j < N; j++) {
          var q = pts[j], dx = q.x - p.x;
          if (dx >= abstand || dx <= -abstand) { continue; }
          var dy = q.y - p.y;
          if (dy >= abstand || dy <= -abstand) { continue; }
          var d2 = dx * dx + dy * dy;
          if (d2 >= ab2) { continue; }
          if (d2 === 0) { q.x += (rnd() - 0.5) * 0.01; continue; }
          var d = Math.sqrt(d2);
          var schub = (abstand - d) / d * st * 0.5;
          if (!p.fest) { p.x -= dx * schub; p.y -= dy * schub; }
          if (!q.fest) { q.x += dx * schub; q.y += dy * schub; }
        }
      }
      pts.forEach(function (p) { if (!p.fest) { p.x = clamp(p.x, -A * 0.995, A * 0.995); p.y = clamp(p.y, -0.995, 0.995); } });
    }
    lloyd(pts, A, 20);
    pts.forEach(function (p) { p.g = p.w.gruppe || ""; });
    return pts;
  }

  // Nachbarn jeder Zelle (über gemeinsame Kanten), für Punkte in Einheiten des Mosaiks
  function nachbarnVon(pts, A) {
    var nb = pts.map(function () { return []; }), gesehen = {}, idx = new Map();
    pts.forEach(function (p, i) { idx.set(p, i); });
    function k(a, b) { return Math.round(a[0] * 5000) + "," + Math.round(a[1] * 5000) + "," + Math.round(b[0] * 5000) + "," + Math.round(b[1] * 5000); }
    zellenVon(pts, [-A, -1, A, 1]).forEach(function (c) {
      var i = idx.get(c.s);
      for (var e = 0; e < c.poly.length; e++) {
        var a = c.poly[e], b = c.poly[(e + 1) % c.poly.length], g = gesehen[k(b, a)];
        if (g !== undefined && g !== i) { nb[i].push(g); nb[g].push(i); } else { gesehen[k(a, b)] = i; }
      }
    });
    return nb;
  }
  // Bezirke: jede Gruppe soll EIN zusammenhängendes Stück sein (eine Linie rundherum). Liegt ein Splitter
  // abseits, tauscht er die Welt (nicht den Platz) mit einem Splitter am Rand des Hauptstücks seiner Gruppe.
  function zusammenhalten(pts, A) {
    var nb = nachbarnVon(pts, A), n = pts.length;
    var ids = [];
    pts.forEach(function (p) { if (!p.fest && ids.indexOf(p.g) < 0) { ids.push(p.g); } });
    function teile(g, ohne) {
      var seen = {}, out = [];
      for (var i = 0; i < n; i++) {
        if (pts[i].g !== g || seen[i] || i === ohne) { continue; }
        var st = [i], comp = [];
        seen[i] = 1;
        while (st.length) {
          var q = st.pop();
          comp.push(q);
          nb[q].forEach(function (m) { if (!seen[m] && m !== ohne && pts[m].g === g) { seen[m] = 1; st.push(m); } });
        }
        out.push(comp);
      }
      return out.sort(function (a, b) { return b.length - a.length; });
    }
    for (var runde = 0; runde < 3 * n; runde++) {
      var kaputt = null;
      for (var gi = 0; gi < ids.length && !kaputt; gi++) { var t = teile(ids[gi], -1); if (t.length > 1) { kaputt = { g: ids[gi], t: t }; } }
      if (!kaputt) { return true; }
      var g = kaputt.g, haupt = {}, best = null, bestWert = -1;
      kaputt.t[0].forEach(function (i) { haupt[i] = 1; });
      // Kandidaten: fremde (nicht feste) Splitter direkt am Hauptstück
      var kand = [];
      kaputt.t[0].forEach(function (i) { nb[i].forEach(function (d) { if (!pts[d].fest && pts[d].g !== g && kand.indexOf(d) < 0) { kand.push(d); } }); });
      var streu = [];
      for (var s = 1; s < kaputt.t.length; s++) { streu = streu.concat(kaputt.t[s]); }
      for (var ci = 0; ci < streu.length && bestWert < 3; ci++) {
        var c = streu[ci];
        if (pts[c].fest) { continue; }
        for (var di = 0; di < kand.length && bestWert < 3; di++) {
          var d = kand[di], h = pts[d].g;
          if (teile(h, d).length > 1) { continue; }        // ohne d bliebe dessen Gruppe nicht ganz
          var wert = 1 + (nb[c].some(function (m) { return m !== d && pts[m].g === h; }) ? 2 : 0);
          if (wert > bestWert) { bestWert = wert; best = [c, d]; }
        }
      }
      if (!best) { return false; }
      var a = pts[best[0]], b = pts[best[1]], w = a.w, gg = a.g;
      a.w = b.w; a.g = b.g; b.w = w; b.g = gg;
    }
    return false;
  }

  // Wie viele Stücke zu viel: 0 = jede Gruppe hängt in einem Stück zusammen
  function zerfallen(pts, A) {
    var nb = nachbarnVon(pts, A), seen = {}, stuecke = {}, gruppenZahl = {};
    pts.forEach(function (p, i) {
      gruppenZahl[p.g] = 1;
      if (seen[i]) { return; }
      var st = [i];
      seen[i] = 1;
      while (st.length) { var q = st.pop(); nb[q].forEach(function (m) { if (!seen[m] && pts[m].g === p.g) { seen[m] = 1; st.push(m); } }); }
      stuecke[p.g] = (stuecke[p.g] || 0) + 1;
    });
    return Object.keys(stuecke).reduce(function (s, g) { return s + stuecke[g] - 1; }, 0);
  }
  // Bezirke: bis zu 8 Anläufe (anderer Startwinkel, andere Verteilung) – der erste, in dem jede Gruppe
  // zusammenhängt, gilt; sonst der beste. (Fast immer passt schon der erste; nur bei sehr wenigen Welten nicht.)
  function layoutBezirke(liste, A) {
    var best = null;
    for (var v = 0; v < 8; v++) {
      var pts = layoutBezirkeVersuch(liste, A, v), z = zerfallen(pts, A);
      if (!z) { return pts; }
      if (!best || z < best.z) { best = { pts: pts, z: z }; }
    }
    return best.pts;
  }

  // Bezirke: MUDE in der Mitte, um sie herum im Ring die Hauptuniversen, Creator und Community.
  // Die Plätze außen herum werden gleichmäßig verteilt; dann bekommt jede andere Gruppe im Umlauf so
  // viele Plätze, wie sie Universen hat – ungefähr in der Richtung, in der sie auch auf der Karte liegt.
  // Weil jede Gruppe nur über Nachbarn wächst, hängt sie in einem Stück zusammen.
  function layoutBezirkeVersuch(liste, A, versuch) {
    var N = liste.length, t = Math.sqrt(4 * A / N), pts = [];
    var kern = liste.filter(function (w) { return w.gruppe === "mitte" || w.gruppe === "haupt"; });
    var mude = kern.filter(function (w) { return w.kind === "mude"; })[0];
    var ring = kern.filter(function (w) { return w !== mude; });
    var aussenL = liste.filter(function (w) { return kern.indexOf(w) < 0; });
    var rc = 0, rr = 0, lim = Math.min(A, 1);     // lim: so weit reicht das Mosaik zur nächsten Kante
    if (mude) { rc = Math.min(t * 0.6, lim * 0.6); }
    if (ring.length) {
      rr = Math.max(t * (mude ? 1 : 0.55), ring.length * t / (2 * Math.PI));
      rc = Math.min(rr + t * 0.58, 0.9, lim * 0.9);
      rr = Math.min(Math.max(Math.min(rr, rc - t * 0.3), rc * 0.4), lim * 0.75);
    }
    // Der Kern liegt in der Mitte – außer es passt kein Ring aus Splittern mehr um ihn herum (wenige Welten
    // auf einem schmalen oder sehr breiten Bildschirm): dann rückt er an den Rand, damit alle anderen
    // Gruppen ein zusammenhängendes Feld haben.
    var c0x = 0, c0y = 0;
    if (aussenL.length && kern.length && lim < rc + t * 1.1) {
      if (A < 1) { c0y = -(1 - rc * 1.02); } else { c0x = -(A - rc * 1.02); }
    }
    // Abstand vom Kern bis zum Rand des Mosaiks in Richtung th
    var rw = function (th) {
      var dx = Math.cos(th), dy = Math.sin(th);
      var tx = dx > 1e-9 ? (A - c0x) / dx : (dx < -1e-9 ? (-A - c0x) / dx : Infinity);
      var ty = dy > 1e-9 ? (1 - c0y) / dy : (dy < -1e-9 ? (-1 - c0y) / dy : Infinity);
      return Math.max(0, Math.min(tx, ty));
    };
    if (mude) { pts.push({ x: c0x, y: c0y, w: mude, fest: true }); }
    if (ring.length) {
      ring.forEach(function (w) { w._a = w.winkel !== null && w.winkel !== undefined ? w.winkel * Math.PI / 180 : Math.atan2(w.fy, w.fx); });
      ring.sort(function (p, q) { return p._a - q._a; });
      // ganz herum – oder, wenn es nur wenige sind, dicht nebeneinander im Bogen (so berühren sie sich)
      var schritt = Math.min(2 * Math.PI / ring.length, t * 1.1 / rr), a0;
      if (schritt >= 2 * Math.PI / ring.length - 1e-9) { a0 = ring[0]._a; }
      else {
        var mx = 0, my = 0;
        if (c0x || c0y) { mx = -c0x; my = -c0y; } else { ring.forEach(function (w) { mx += Math.cos(w._a); my += Math.sin(w._a); }); }
        a0 = Math.atan2(my, mx) - (ring.length - 1) / 2 * schritt;
      }
      ring.forEach(function (w, i) {
        var a = a0 + i * schritt;
        pts.push({ x: c0x + Math.cos(a) * rr, y: c0y + Math.sin(a) * rr, w: w, fest: true });
      });
    }
    if (aussenL.length) {
      var byG = {}, gl = [];
      aussenL.forEach(function (w) {
        if (!byG[w.gruppe]) { byG[w.gruppe] = { id: w.gruppe, winkel: w.gruppeWinkel || 0, list: [] }; gl.push(byG[w.gruppe]); }
        byG[w.gruppe].list.push(w);
      });
      gl.sort(function (p, q) { return p.winkel - q.winkel; });
      var M = aussenL.length, S = 1440, TAU = Math.PI * 2;
      // F[k]: Fläche des Rings vom Startwinkel bis zum Winkel k (in S Schritten)
      var flaecheBis = function (start) {
        var F = [0];
        for (var k = 0; k < S; k++) {
          var th = start + (k + 0.5) / S * TAU, R = rw(th);
          F.push(F[k] + Math.max(0, R * R - rc * rc) / 2 * TAU / S);
        }
        return F;
      };
      var winkelBei = function (F, start, f) {          // Fläche → Winkel
        var lo = 0, hi = S;
        while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (F[mid] <= f) { lo = mid; } else { hi = mid; } }
        var span = F[lo + 1] - F[lo] || 1;
        return start + (lo + clamp((f - F[lo]) / span, 0, 1)) / S * TAU;
      };
      // Startwinkel so drehen, dass die Stücke möglichst in der Richtung ihrer Gruppe liegen
      var F0 = flaecheBis(0), sx0 = 0, sy0 = 0, kum = 0;
      gl.forEach(function (g) {
        var mitteF = (kum + g.list.length / 2) / M * F0[S];
        var d = g.winkel * Math.PI / 180 - winkelBei(F0, 0, mitteF);
        sx0 += Math.cos(d) * g.list.length; sy0 += Math.sin(d) * g.list.length;
        kum += g.list.length;
      });
      var start = Math.atan2(sy0, sx0);
      if (c0x || c0y) { start = Math.atan2(c0y, c0x); } else { start += versuch * Math.PI / 4; }   // Kern am Rand: der Umlauf beginnt an der Wand hinter ihm
      var F = flaecheBis(start), Ft = F[S];
      var vor = {};
      vorlaeufig(liste, A).forEach(function (p) { vor[p.w.nr] = p; });
      kum = 0;
      // 1. die Plätze: gleichmäßig im Ring verteilt (Fibonacci-Gitter: Winkel × Fläche), dann gleichmäßig gemacht
      var erster = pts.length;
      gl.forEach(function (g) {
        var fa = kum / M * Ft, fb = (kum + g.list.length) / M * Ft, k = g.list.length;
        kum += k;
        for (var j = 0; j < k; j++) {
          var u = (j * 0.6180339887 + 0.5 + versuch * 0.137) % 1, v = (j + 0.5) / k;
          var th = winkelBei(F, start, fa + u * (fb - fa)), R = rw(th);
          var r = Math.sqrt(rc * rc + v * (R * R - rc * rc) * 0.97);
          pts.push({ x: c0x + Math.cos(th) * r, y: c0y + Math.sin(th) * r, w: null });
        }
      });
      lloyd(pts, A, 8, function (p) {
        var th = Math.atan2(p.y - c0y, p.x - c0x), r = Math.hypot(p.x - c0x, p.y - c0y);
        var hi = rw(th) * 0.995;      // außerhalb des Rings, innerhalb des Mosaiks (die Kante gewinnt)
        r = Math.min(Math.max(r, Math.min(rc + t * 0.15, hi * 0.9)), hi);
        p.x = c0x + Math.cos(th) * r; p.y = c0y + Math.sin(th) * r;
        // Kern am Rand: keine Splitter in den Ecken neben ihm (dort wären sie vom übrigen Feld abgeschnitten)
        if (c0y && p.y < c0y + t * 0.1) { p.y = c0y + t * 0.1; }
        if (c0x && p.x < c0x + t * 0.1) { p.x = c0x + t * 0.1; }
      });
      // 2. der Umlauf: Gruppe für Gruppe, im Kreis herum. Jede Gruppe wächst nur über Nachbarn –
      //    immer den Platz mit dem kleinsten Winkel –, so hängt jede Gruppe in einem Stück zusammen.
      var nb = nachbarnVon(pts, A), offen = {}, nOffen = pts.length - erster;
      for (var oi = erster; oi < pts.length; oi++) { offen[oi] = true; }
      var winkelVon = function (i) { return ((Math.atan2(pts[i].y - c0y, pts[i].x - c0x) - start) % TAU + TAU) % TAU + Math.hypot(pts[i].x - c0x, pts[i].y - c0y) * 1e-4; };
      gl.forEach(function (g) {
        var mein = [], rand = {};
        var nimm = function (i) {
          delete offen[i]; delete rand[i]; nOffen--; mein.push(i);
          nb[i].forEach(function (m) { if (offen[m]) { rand[m] = true; } });
        };
        while (mein.length < g.list.length && nOffen > 0) {
          var pool = Object.keys(rand);
          if (!pool.length) { pool = Object.keys(offen); }   // (kommt praktisch nicht vor)
          var best = -1, bw = Infinity;
          pool.forEach(function (key) { var i = +key, w = winkelVon(i); if (w < bw) { bw = w; best = i; } });
          nimm(best);
        }
        // 3. wer wohin in der Gruppe: jedes Universum an den Platz, der seinem Platz in der freien Ansicht am nächsten ist
        var paare = [];
        g.list.forEach(function (w, wi) { var p = vor[w.nr]; mein.forEach(function (i, si) { paare.push([Math.hypot(p.x - pts[i].x, p.y - pts[i].y), wi, si]); }); });
        paare.sort(function (p, q) { return p[0] - q[0]; });
        var wFrei = {}, sFrei = {};
        paare.forEach(function (pr) {
          if (wFrei[pr[1]] || sFrei[pr[2]]) { return; }
          wFrei[pr[1]] = sFrei[pr[2]] = true;
          pts[mein[pr[2]]].w = g.list[pr[1]];
        });
      });
    }
    pts = pts.filter(function (p) { return p.w; });
    pts.forEach(function (p) { p.g = p.w.gruppe || ""; });
    if (aussenL.length) { zusammenhalten(pts, A); }   // zur Sicherheit: abseits liegende Splitter tauschen
    return pts;
  }

  // die Zellen zu den Plätzen: Splitter, ihre Kanten (mit Nachbarn) und die Gruppen
  function zellenSetzen(seeds) {
    zellen = zellenVon(seeds, box);
    byNr = {};
    maxWeit = 1;
    zellen.forEach(function (c) {
      c.weit = 0;
      c.poly.forEach(function (q) { c.weit = Math.max(c.weit, Math.hypot(q[0] - mitte[0], q[1] - mitte[1])); });
      maxWeit = Math.max(maxWeit, c.weit);
      if (c.welt) { byNr[c.welt.nr] = c; c.bild = c.welt.bild ? bildLaden(c.welt.bild) : null; }
    });
    // die Kanten (jede einmal), mit den Splittern links und rechts davon
    kanten = [];
    var gesehen = {};
    function k(a, b) { return Math.round(a[0] / 2) + "," + Math.round(a[1] / 2) + "," + Math.round(b[0] / 2) + "," + Math.round(b[1] / 2); }
    zellen.forEach(function (c, ci) {
      for (var i = 0; i < c.poly.length; i++) {
        var a = c.poly[i], b = c.poly[(i + 1) % c.poly.length];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1) { continue; }
        var gegen = gesehen[k(b, a)];
        if (gegen) { gegen.z2 = ci; gegen.grenz = zellen[gegen.z1].g !== c.g; continue; }
        if (gesehen[k(a, b)]) { continue; }
        var amRand = (Math.abs(a[0] - b[0]) < 1 && (Math.abs(a[0] - box[0]) < 1 || Math.abs(a[0] - box[2]) < 1)) ||
                     (Math.abs(a[1] - b[1]) < 1 && (Math.abs(a[1] - box[1]) < 1 || Math.abs(a[1] - box[3]) < 1));
        var da = Math.hypot(a[0] - mitte[0], a[1] - mitte[1]), db = Math.hypot(b[0] - mitte[0], b[1] - mitte[1]);
        var e = da <= db ? { a: a, b: b, d0: da, d1: db } : { a: b, b: a, d0: db, d1: da };
        e.z1 = ci; e.z2 = -1; e.rand = amRand; e.grenz = false;
        gesehen[k(a, b)] = e;
        kanten.push(e);
      }
    });
    kanten.sort(function (p, q) { return p.d0 - q.d0; });
    // Gruppen: Name, Farbe, Mitte (Schwerpunkt aller ihrer Splitter)
    var gm = {};
    gruppen = [];
    zellen.forEach(function (c) {
      if (!c.welt) { return; }
      var g = gm[c.g];
      if (!g) { g = gm[c.g] = { id: c.g, name: c.welt.gruppeName || "", hue: c.welt.gruppeHue || 0, a: 0, x: 0, y: 0, n: 0, zellen: [] }; gruppen.push(g); }
      var f = schwerpunkt(c.poly);
      c.fl = f;
      if (f) { g.a += f.a; g.x += f.x * f.a; g.y += f.y * f.a; }
      g.n++;
      g.zellen.push(c);
    });
    gruppen.forEach(function (g) {
      if (!g.a) { return; }
      g.x /= g.a; g.y /= g.a;
      // liegt die Mitte nicht in der Gruppe selbst (Gruppe rund um MUDE, oder sehr krumm), kommt der Name
      // in den Splitter der Gruppe, der der Mitte am nächsten ist
      var drin = g.zellen.some(function (c) { return punktIn(c.poly, g.x, g.y); });
      if (!drin) {
        var best = null, bd = Infinity;
        g.zellen.forEach(function (c) { if (!c.fl) { return; } var d = Math.hypot(c.fl.x - g.x, c.fl.y - g.y); if (d < bd) { bd = d; best = c; } });
        if (best) { g.x = best.fl.x; g.y = best.fl.y; }
      }
    });
    if (hover && zellen.indexOf(hover) < 0) { hover = null; canvas.classList.remove("is-hover"); }
  }

  var bauMs = 0, layoutCache = {}, cacheReihe = [];
  function bauen() {
    var t0 = performance.now();
    bauenJetzt();
    bauMs = Math.round(performance.now() - t0);
  }
  function bauenJetzt() {
    stand = mv.wandStand ? mv.wandStand() : "";
    welten = mv.wandWelten();
    var bez = mv.wandAnsicht ? mv.wandAnsicht() === "bezirke" : false;
    bezirkeZiel = bez ? 1 : 0;
    if (!wechsel) { bezirkeA = bezirkeZiel; } else { wechsel.a1 = bezirkeZiel; }
    neuNoetig = false;
    var fw = Math.max(1, W - frei.l - frei.r), fh = Math.max(1, H - frei.t - frei.b);
    var A = fw / fh;
    mitte = [0, 0];
    box = [-A * E, -E, A * E, E];
    if (!welten.length) { zellen = []; kanten = []; gruppen = []; ziele = []; byNr = {}; massstab(); schmutzig = true; return; }
    typ = Math.sqrt(4 * A / welten.length) * E;
    // fertige Verteilungen merken (Bezirke an/aus/an ist dann sofort da)
    var schl = (bez ? "b" : "f") + ":" + A.toFixed(3) + ":" + welten.map(function (w) { return w.nr; }).join(",");
    var fertig = layoutCache[schl];
    if (!fertig) {
      var pts = bez ? layoutBezirke(welten, A) : layoutFrei(welten, A);
      fertig = pts.map(function (p) { return { nr: p.w.nr, x: p.x, y: p.y, g: p.g }; });
      layoutCache[schl] = fertig;
      cacheReihe.push(schl);
      if (cacheReihe.length > 8) { delete layoutCache[cacheReihe.shift()]; }
    }
    var wNr = {};
    welten.forEach(function (w) { wNr[w.nr] = w; });
    ziele = fertig.map(function (p) { var w = wNr[p.nr]; w.wx = p.x * E; w.wy = p.y * E; return { x: p.x * E, y: p.y * E, welt: w, g: p.g }; });
    zellenSetzen(ziele);
    massstab();
    schmutzig = true;
  }
  // wie bauen(), aber die Splitter gleiten (und falten sich dabei kurz zusammen) vom alten an den neuen Platz
  function umbauen() {
    var von = {};
    zellen.forEach(function (c) { if (c.welt) { von[c.welt.nr] = [c.sx, c.sy]; } });
    var a0 = bezirkeA;
    wechsel = null;
    bauen();
    if (ruhig || !sichtbar || !Object.keys(von).length || !ziele.length) { bezirkeA = bezirkeZiel; return; }
    wechsel = { von: von, t: 0, dauer: 1.6, a0: a0, a1: bezirkeZiel };
    bezirkeA = a0;
  }
  function wechselSchritt(dt) {
    if (!wechsel) { return; }
    var w = wechsel;
    w.t = Math.min(1, w.t + dt / w.dauer);
    var u = weich(w.t);
    falten = Math.sin(Math.PI * Math.min(1, w.t * 1.05));
    bezirkeA = w.a0 + (w.a1 - w.a0) * u;
    if (w.t >= 1) {
      wechsel = null; falten = 0; bezirkeA = w.a1;
      zellenSetzen(ziele);
    } else {
      zellenSetzen(ziele.map(function (s) {
        var v = w.von[s.welt.nr] || [s.x, s.y];
        return { x: v[0] + (s.x - v[0]) * u, y: v[1] + (s.y - v[1]) * u, welt: s.welt, g: s.g };
      }));
    }
    schmutzig = true;
  }

  function massstab() {
    var bw = box[2] - box[0], bh = box[3] - box[1];
    var alt = sFit;
    sFit = Math.min((W - frei.l - frei.r) / bw, (H - frei.t - frei.b) / bh);
    sMax = sFit * 60;
    // so weit reicht das Spiegelbild: die ganze Fläche bei voller Übersicht
    var hx = heimX(sFit), hy = heimY(sFit);
    wand = [hx - W / 2 / sFit, hy - H / 2 / sFit, hx + W / 2 / sFit, hy + H / 2 / sFit];
    if (cam.s <= alt * 1.0001 || cam.s < sFit) { cam.s = sFit; cam.x = hx; cam.y = hy; }
    begrenzen();
  }
  // Mitte der Ansicht, wenn das Mosaik genau im freien Rechteck liegt
  function heimX(s) { return (box[0] + box[2]) / 2 - (frei.l - frei.r) / (2 * s); }
  function heimY(s) { return (box[1] + box[3]) / 2 - (frei.t - frei.b) / (2 * s); }
  // Das freie Rechteck bleibt immer ganz vom Mosaik bedeckt (oder das Mosaik liegt mittig darin)
  function begrenzen() {
    cam.s = clamp(cam.s, sFit, sMax);
    var lo = box[0] + (W / 2 - frei.l) / cam.s, hi = box[2] - (W / 2 - frei.r) / cam.s;
    cam.x = lo > hi ? heimX(cam.s) : clamp(cam.x, lo, hi);
    lo = box[1] + (H / 2 - frei.t) / cam.s; hi = box[3] - (H / 2 - frei.b) / cam.s;
    cam.y = lo > hi ? heimY(cam.s) : clamp(cam.y, lo, hi);
  }
  function sx(x) { return (x - cam.x) * cam.s + W / 2; }
  function sy(y) { return (y - cam.y) * cam.s + H / 2; }
  function wx(px) { return (px - W / 2) / cam.s + cam.x; }
  function wy(py) { return (py - H / 2) / cam.s + cam.y; }

  var neuUhr = 0, neuNoetig = false;     // neuNoetig: Größe geändert, während eine Kamerafahrt lief
  var LEI = window.MUDE_LEISTUNG;        // Leistungs-Zentrale (js/leistung.js): Pixeldichte je Gerät
  function groesse() {
    dpr = LEI ? LEI.dpr(2) : Math.min(window.devicePixelRatio || 1, 2);
    W = el.clientWidth || window.innerWidth; H = el.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    frei = freiMessen();
    massstab();
    // das Mosaik erst neu legen, wenn das Ziehen am Fenster vorbei ist
    window.clearTimeout(neuUhr);
    neuUhr = window.setTimeout(function () { if (fahrt) { neuNoetig = true; } else if (welten.length) { bauen(); } }, 160);
    schmutzig = true;
  }
  // Die Leistungs-Zentrale hat eine Einstellung geändert (Dashboard, Server, Regler): Pixeldichte nachziehen
  if (LEI) {
    LEI.onAenderung(function () { if (W && Math.abs(LEI.dpr(2) - dpr) > 0.01) { groesse(); } });
  }

  /* ------------------------------------------------------------------ Zeichnen */
  var himmelBild = null, himmelWarte = 0;
  function himmelHolen() {
    if (himmelBild) { return himmelBild; }
    try {
      if (himmel && himmel.width > 2 && document.body.classList.contains("mv-himmel-an")) {
        if (++himmelWarte > 20) {
          himmelBild = document.createElement("canvas");
          himmelBild.width = himmel.width; himmelBild.height = himmel.height;
          himmelBild.getContext("2d").drawImage(himmel, 0, 0);
          schmutzig = true;
          return himmelBild;
        }
        schmutzig = true;
        return himmel;
      }
    } catch (e) { /* dann eben der Verlauf */ }
    return null;
  }
  function pfad(poly) {
    ctx.beginPath();
    ctx.moveTo(sx(poly[0][0]), sy(poly[0][1]));
    for (var i = 1; i < poly.length; i++) { ctx.lineTo(sx(poly[i][0]), sy(poly[i][1])); }
    ctx.closePath();
  }
  // beim Umfalten sind die Splitter kurz kleiner (zur Mitte ihres Platzes hin) – dazwischen sieht man die Wand
  function gefaltet(c) {
    if (falten <= 0.001) { return c.poly; }
    var k = 1 - 0.2 * falten;
    return c.poly.map(function (q) { return [c.sx + (q[0] - c.sx) * k, c.sy + (q[1] - c.sy) * k]; });
  }
  function zeichne() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    // die Wand: das stehende Bild des Weltraums, es liegt fest auf der Wand (zoomt mit)
    var g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, "#1c1650"); g.addColorStop(1, "#04040f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var hb = himmelHolen();
    var bx = sx(wand[0]), by = sy(wand[1]), bw = (wand[2] - wand[0]) * cam.s, bh = (wand[3] - wand[1]) * cam.s;
    if (hb) {
      var s = Math.max(bw / hb.width, bh / hb.height);
      ctx.drawImage(hb, bx + (bw - hb.width * s) / 2, by + (bh - hb.height * s) / 2, hb.width * s, hb.height * s);
    }
    // Glas: kühler Schleier, oben heller, unten dunkler
    ctx.fillStyle = "rgba(150, 170, 255, 0.05)";
    ctx.fillRect(0, 0, W, H);
    var sp = ctx.createLinearGradient(0, 0, 0, H);
    sp.addColorStop(0, "rgba(255,255,255,0.08)"); sp.addColorStop(0.35, "rgba(255,255,255,0)"); sp.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = sp;
    ctx.fillRect(0, 0, W, H);
    if (riss < 0.999 && !ruhig) {
      // ein Lichtstreif wandert über die Wand
      var lauf = ((zeit * 0.06) % 1.6) - 0.3, lx = lauf * (W + H);
      var st = ctx.createLinearGradient(lx - H * 0.5, 0, lx + H * 0.1, H * 0.6);
      st.addColorStop(0, "rgba(255,255,255,0)"); st.addColorStop(0.5, "rgba(220,230,255,0.1)"); st.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1 - riss;
      ctx.fillStyle = st;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    schriftZeichnen();
    var R = riss * maxWeit * 1.03;
    // Ein Splitter kommt zum Vorschein, sobald der Riss ihn erreicht – sein Universum gleich mit,
    // fertig ist er, wenn er rundum eingerahmt ist. (Ein Riss ohne Universum daneben gibt es nicht.)
    var vorlauf = typ * 0.9;
    // Bezirke: wie stark die Gruppen zu sehen sind (Farbton, Rand, Namen) – erst, wenn die Splitter an ihrem Platz sind
    var gA = bezirkeA * Math.pow(1 - falten, 2) * clamp(riss * 1.2, 0, 1);
    // die Splitter: das Universum statt des Spiegelbilds
    var umriss = [];
    zellen.forEach(function (c) {
      var a = riss >= 0.999 ? 1 : (R <= 0 ? 0 : sstep(c.weit - vorlauf, c.weit, R));
      c.a = a;
      if (a <= 0.01) { return; }
      var x0 = sx(c.box[0]), y0 = sy(c.box[1]), x1 = sx(c.box[2]), y1 = sy(c.box[3]);
      if (x1 < 0 || y1 < 0 || x0 > W || y0 > H) { return; }
      c.px = Math.max(x1 - x0, y1 - y0);
      if (!c.welt) { return; }
      var poly = gefaltet(c);
      ctx.save();
      pfad(poly);
      ctx.clip();
      ctx.globalAlpha = a;
      var im = c.bild, w = x1 - x0, h = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (im && im.complete && im.naturalWidth) {
        // größer als das kleine Bild hergibt? Dann das große nehmen (lädt beim ersten Mal nach)
        if (Math.max(w, h) * (canvas.width / Math.max(1, W)) > im.naturalWidth * 1.15 && c.welt.bild) { im = bildGross(c.welt.bild) || im; }
        // Bilder aus der Weltenbearbeitung (Ordner b/) und nicht quadratische Bilder: das GANZE Bild, nichts abgeschnitten
        var quadrat = Math.abs(im.naturalWidth / im.naturalHeight - 1) < 0.06 && String(im.src).indexOf("/b/") < 0;
        var s2 = quadrat ? Math.max(w / im.naturalWidth, h / im.naturalHeight) * 1.04 : Math.min(w / im.naturalWidth, h / im.naturalHeight) * 0.92;
        if (!quadrat) { ctx.fillStyle = "#05060c"; ctx.fillRect(x0, y0, w, h); }
        ctx.drawImage(im, mx - im.naturalWidth * s2 / 2, my - im.naturalHeight * s2 / 2, im.naturalWidth * s2, im.naturalHeight * s2);
      } else {
        // ohne Bild (Creator, Community, eigene Welten): eine Galaxie in seiner Farbe
        var r = Math.max(w, h) * 0.7, gg = ctx.createRadialGradient(mx, my, 0, mx, my, r);
        gg.addColorStop(0, "hsla(" + c.welt.hue + ",90%,80%,1)");
        gg.addColorStop(0.18, "hsla(" + c.welt.hue + ",85%,55%,0.9)");
        gg.addColorStop(1, "hsla(" + c.welt.hue + ",70%,12%,1)");
        ctx.fillStyle = gg;
        ctx.fillRect(x0, y0, w, h);
      }
      // ein Hauch Glas darüber, beim Darüberfahren heller
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a * (hover === c ? 0.2 : 0.08);
      ctx.fillStyle = "#9fb4ff";
      ctx.fillRect(x0, y0, w, h);
      // Bezirke: jede Gruppe bekommt ihren eigenen Farbton – so sieht man auf einen Blick, was zusammengehört
      if (gA > 0.01 && c.g) {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = a * gA * 0.22;
        ctx.fillStyle = "hsl(" + (c.welt.gruppeHue || 0) + ",90%,52%)";
        ctx.fillRect(x0, y0, w, h);
      }
      ctx.restore();
      if (falten > 0.001) {
        // gefaltet: jeder Splitter hat seine eigene Glaskante
        ctx.save();
        pfad(poly);
        ctx.globalAlpha = a * (0.4 + 0.5 * falten);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(220,230,255,0.9)";
        ctx.stroke();
        ctx.restore();
      }
      umriss.push(c);
    });
    // die Risse – nur an Splittern, die gerade zum Vorschein kommen oder schon da sind
    var dick = clamp(Math.sqrt(cam.s / sFit) * 0.6, 0.6, 1.6);
    if (R > 0 && falten < 0.98) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // mit Bezirken treten die Risse innerhalb einer Gruppe zurück, damit die Grenzen der Gruppen auffallen
      ctx.globalAlpha = (1 - falten) * (1 - 0.55 * gA);
      ctx.lineCap = "round";
      [[5, "rgba(130,150,255,0.16)"], [2.2, "rgba(190,205,255,0.5)"], [0.9, "rgba(255,255,255,0.95)"]].forEach(function (stil) {
        ctx.lineWidth = stil[0] * dick;
        ctx.strokeStyle = stil[1];
        ctx.beginPath();
        for (var i = 0; i < kanten.length; i++) {
          var k = kanten[i];
          if (k.d0 > R) { break; }
          var z1 = zellen[k.z1], z2 = k.z2 >= 0 ? zellen[k.z2] : null;
          if ((z1.a || 0) <= 0.01 && (!z2 || (z2.a || 0) <= 0.01)) { continue; }
          var f = k.d1 <= R ? 1 : (R - k.d0) / Math.max(1, k.d1 - k.d0);
          ctx.moveTo(sx(k.a[0]), sy(k.a[1]));
          ctx.lineTo(sx(k.a[0] + (k.b[0] - k.a[0]) * f), sy(k.a[1] + (k.b[1] - k.a[1]) * f));
        }
        ctx.stroke();
      });
      ctx.restore();
    }
    // Bezirke (06.12.2026 deutlicher): Jede Gruppe hat innen einen breiten Rand in ihrer eigenen Farbe,
    // auf der Grenze selbst liegt eine dunkle Linie mit einem feinen hellen Strich. So heben sich die
    // Gruppen klar von den normalen Rissen ab (vorher nur eine etwas dickere weiße Linie).
    if (gA > 0.01 && kanten.length) {
      var gd = clamp(Math.sqrt(cam.s / sFit), 1, 2.4);
      var grenzen = kanten.filter(function (k) {
        if (!k.grenz && !k.rand) { return false; }
        var g1 = zellen[k.z1], g2 = k.z2 >= 0 ? zellen[k.z2] : null;     // nur, wo die Wand schon aufgerissen ist
        return (g1.a || 0) > 0.5 || (g2 && (g2.a || 0) > 0.5);
      });
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // 1. der farbige Innenrand: je Gruppe nur innerhalb ihrer eigenen Splitter zu sehen
      gruppen.forEach(function (gr) {
        var eigene = grenzen.filter(function (k) { return zellen[k.z1].g === gr.id || (k.z2 >= 0 && zellen[k.z2].g === gr.id); });
        if (!eigene.length) { return; }
        ctx.save();
        ctx.beginPath();
        gr.zellen.forEach(function (c) {
          var p = c.poly;
          ctx.moveTo(sx(p[0][0]), sy(p[0][1]));
          for (var i = 1; i < p.length; i++) { ctx.lineTo(sx(p[i][0]), sy(p[i][1])); }
          ctx.closePath();
        });
        ctx.clip();
        ctx.globalAlpha = gA;
        ctx.lineWidth = 11 * gd;
        ctx.strokeStyle = "hsla(" + gr.hue + ",92%,60%,0.95)";
        ctx.shadowColor = "hsla(" + gr.hue + ",95%,60%,0.9)";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        eigene.forEach(function (k) { ctx.moveTo(sx(k.a[0]), sy(k.a[1])); ctx.lineTo(sx(k.b[0]), sy(k.b[1])); });
        ctx.stroke();
        ctx.restore();
      });
      // 2. die Grenze selbst: dunkel, darauf ein feiner heller Strich
      [[4.2 * gd, "rgba(4,4,16,0.92)"], [1.2 * gd, "rgba(255,255,255,0.85)"]].forEach(function (stil) {
        ctx.globalAlpha = gA;
        ctx.lineWidth = stil[0];
        ctx.strokeStyle = stil[1];
        ctx.beginPath();
        grenzen.forEach(function (k) { ctx.moveTo(sx(k.a[0]), sy(k.a[1])); ctx.lineTo(sx(k.b[0]), sy(k.b[1])); });
        ctx.stroke();
      });
      ctx.restore();
    }
    // der Splitter unter der Maus: hell umrandet
    if (hover && hover.a > 0.5 && falten < 0.01) {
      ctx.save();
      pfad(hover.poly);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.shadowColor = "hsla(" + hover.welt.hue + ",90%,70%,0.9)";
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();
    }
    // Nummer und Name auf den Splittern, die groß genug sind
    umriss.forEach(function (c) {
      if (c.px < 66 || c.a < 0.5) { return; }   // auch kleine Splitter bekommen Nummer (und Namen) – nur die winzigsten nicht
      var cx = sx(c.sx), cy = sy(c.sy) + Math.min(c.px * 0.22, 70);
      var fs = clamp(c.px * 0.11, 11, 26);
      ctx.save();
      ctx.globalAlpha = c.a * (1 - falten);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = fs + "px " + schrift;
      ctx.lineWidth = Math.max(3, fs * 0.22);
      ctx.strokeStyle = "rgba(4,4,16,0.85)";
      ctx.lineJoin = "round";
      ctx.strokeText(c.welt.name, cx, cy);
      ctx.fillStyle = c.welt.kind === "mude" ? "#fca5a5" : "hsl(" + c.welt.hue + ",95%,84%)";
      ctx.fillText(c.welt.name, cx, cy);
      if (c.px > 96 && c.welt.unter) {
        var fs2 = clamp(fs * 0.62, 10, 16);
        ctx.font = "600 " + fs2 + "px " + schriftLese;
        ctx.lineWidth = Math.max(2.5, fs2 * 0.3);
        // Name unter der Nummer; auf kleinen Splittern mit „…“ gekürzt, damit er nicht in die Nachbarn läuft
        var unter = c.welt.unter, breit = c.px * 1.25;
        if (ctx.measureText(unter).width > breit) {
          while (unter.length > 4 && ctx.measureText(unter + "…").width > breit) { unter = unter.slice(0, -1); }
          unter = unter.replace(/[\s(–-]+$/, "") + "…";
        }
        ctx.strokeText(unter, cx, cy + fs * 0.95);
        ctx.fillStyle = "#fff";
        ctx.fillText(unter, cx, cy + fs * 0.95);
      }
      ctx.restore();
    });
    // Bezirke: der Name jeder Gruppe in ihrer Mitte (große Gruppen zuerst; die Namen weichen einander aus
    // und bleiben ganz im Bild)
    if (gA > 0.01) {
      var belegt = [];
      gruppen.slice().sort(function (p, q) { return q.a - p.a; }).forEach(function (gr) {
        if (!gr.name || !gr.a) { return; }
        // der Name erst, wenn die Gruppe zum größten Teil aufgerissen ist
        var auf = 0;
        gr.zellen.forEach(function (c) { if (c.fl) { auf += (c.a || 0) * c.fl.a; } });
        auf = clamp((auf / gr.a - 0.5) * 2, 0, 1);
        if (auf <= 0.01) { return; }
        var px = sx(gr.x), py = sy(gr.y);
        if (px < -200 || py < -60 || px > W + 200 || py > H + 60) { return; }
        var fs = clamp(Math.sqrt(gr.a) * cam.s * 0.075, 10, 30), txt = gr.name.toUpperCase();
        ctx.save();
        ctx.globalAlpha = gA * auf;
        ctx.font = fs + "px " + schrift;
        if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = fs * 0.06 + "px"; }
        var tw = ctx.measureText(txt).width;
        if (tw + fs * 1.1 > W - 12) {   // zu breit für den Bildschirm: kleiner
          fs = Math.max(9, fs * (W - 12) / (tw + fs * 1.1));
          ctx.font = fs + "px " + schrift;
          if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = fs * 0.06 + "px"; }
          tw = ctx.measureText(txt).width;
        }
        var ph = fs * 1.45, pw = tw + fs * 1.1;
        px = clamp(px, pw / 2 + 6, W - pw / 2 - 6);
        var platz = null;
        [0, 1, -1, 2, -2, 3, -3].some(function (v) {
          var y = py + v * (ph + 4);
          var frei2 = belegt.every(function (b) { return Math.abs(b.x - px) > (b.w + pw) / 2 + 3 || Math.abs(b.y - y) > (b.h + ph) / 2 + 2; });
          if (frei2) { platz = y; }
          return frei2;
        });
        if (platz === null) { ctx.restore(); return; }
        py = platz;
        belegt.push({ x: px, y: py, w: pw, h: ph });
        ctx.beginPath();
        if (ctx.roundRect) { ctx.roundRect(px - pw / 2, py - ph / 2, pw, ph, ph / 2); } else { ctx.rect(px - pw / 2, py - ph / 2, pw, ph); }
        ctx.fillStyle = "rgba(6,6,24,0.78)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "hsla(" + gr.hue + ",90%,70%,0.95)";
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText(txt, px, py + fs * 0.04);
        ctx.restore();
      });
    }
  }
  // „MULTIVERSUM“ – ins Glas geschrieben, liegt fest auf der Wand
  function schriftZeichnen() {
    var a = 1 - sstep(0.5, 0.92, riss);
    if (a <= 0.01) { return; }
    // Die Schrift sitzt in der Mitte des Bildschirms (bei voller Übersicht) – nicht in der Mitte des
    // freien Platzes, der oben durch Suche und Schalter kleiner ist als unten. Beim Zoomen wandert sie
    // mit der Wand mit.
    var cx = sx(heimX(sFit)), cy = sy(heimY(sFit)), z = cam.s / sFit;
    var gr = clamp(W * 0.12, 46, 150) * z;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var kicker = "MUDE · MARVEL UNIVERSE DEUTSCH", kg = 13 * z, ks = 5 * z;
    for (var v = 0; v < 6; v++) {
      ctx.font = "600 " + kg + "px " + schriftLese;
      if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = ks + "px"; }
      if (ctx.measureText(kicker).width < W * 0.86 * z) { break; }
      kg *= 0.9; ks *= 0.6;
    }
    ctx.fillStyle = "rgba(220, 228, 255, 0.72)";
    ctx.fillText(kicker, cx, cy - gr * 0.78);
    if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = 2 * z + "px"; }
    ctx.font = gr + "px " + schrift;
    ctx.shadowColor = "rgba(120, 150, 255, 0.65)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.fillText("MULTIVERSUM", cx, cy);
    ctx.shadowBlur = 0;
    if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = "0px"; }
    ctx.font = "500 " + clamp(Math.min(W, H) * 0.024, 14, 20) * z + "px " + schriftLese;
    ctx.fillStyle = "rgba(225, 230, 255, 0.78)";
    ctx.fillText("Alle Welten in einem Spiegel.", cx, cy + gr * 0.72);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ Kamerafahrten auf der Wand */
  function fahreZu(x, y, s, dauer, dann) {
    var von = { x: cam.x, y: cam.y, s: cam.s };
    var weg = Math.hypot(x - von.x, y - von.y) * Math.min(von.s, s);
    // weit weg: erst ein Stück hinaus, hinüber, wieder hinein
    var hinaus = weg > Math.min(W, H) * 0.9 ? Math.max(sFit, Math.min(von.s, s) / (1 + weg / Math.min(W, H) * 0.6)) : 0;
    fahrt = { von: von, bis: { x: x, y: y, s: s }, t: 0, dauer: ruhig ? 0.01 : dauer, hinaus: hinaus, dann: dann };
  }
  function fahrtSchritt(dt) {
    if (!fahrt) { return; }
    var f = fahrt;
    f.t = Math.min(1, f.t + dt / f.dauer);
    var u = weich(f.t);
    var ls0 = Math.log(f.von.s), ls1 = Math.log(f.bis.s), ls = ls0 + (ls1 - ls0) * u;
    if (f.hinaus) { ls -= Math.sin(Math.PI * u) * Math.max(0, Math.log(Math.min(f.von.s, f.bis.s) / f.hinaus)); }
    cam.s = Math.max(sFit * 0.999, Math.exp(ls));
    cam.x = f.von.x + (f.bis.x - f.von.x) * u;
    cam.y = f.von.y + (f.bis.y - f.von.y) * u;
    schmutzig = true;
    if (f.t >= 1) {
      fahrt = null;
      // während der Fahrt hat sich die Fenstergröße geändert: jetzt neu legen
      if (neuNoetig && welten.length) { bauen(); }
      if (f.dann) { f.dann(); } else { begrenzen(); }
    }
  }
  // Maßstab, bei dem ein Splitter den Bildschirm zu diesem Anteil füllt
  function sFuer(c, anteil) { return Math.min(W, H) * anteil / Math.max(c.box[2] - c.box[0], c.box[3] - c.box[1]); }

  /* ------------------------------------------------------------------ In ein Universum hinein – und zurück
     Kein Überblenden: Hinein zersplittert die Wand – erst laufen Risse über das Bild, dann fliegen die
     Scherben von der Mitte aus nach außen (und auf einen zu), dahinter liegt das Universum. Hinaus fliegen
     die Scherben von draußen herein und setzen sich wieder zur Wand zusammen. */
  var splitter = null;
  function bildKopie() {
    var k = document.createElement("canvas");
    k.width = canvas.width; k.height = canvas.height;
    k.getContext("2d").drawImage(canvas, 0, 0);
    return k;
  }
  function scherbenBauen() {
    var saat = (Math.floor(performance.now()) ^ 0x5f3759df) >>> 0, rnd = mvRng(saat);
    var cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, n = grob ? 30 : 46, seeds = [];
    for (var i = 0; i < n; i++) {
      // dichter in der Mitte (dort trifft der Stoß), größer zum Rand hin
      var a = rnd() * Math.PI * 2, r = Math.pow(rnd(), 0.8) * R * 1.05;
      seeds.push({ x: clamp(cx + Math.cos(a) * r, 1, W - 1), y: clamp(cy + Math.sin(a) * r, 1, H - 1) });
    }
    return zellenVon(seeds, [0, 0, W, H]).map(function (c) {
      var f = schwerpunkt(c.poly) || { x: c.cx, y: c.cy };
      var dx = f.x - cx, dy = f.y - cy, d = Math.hypot(dx, dy);
      if (d < 1) { var w0 = rnd() * Math.PI * 2; dx = Math.cos(w0); dy = Math.sin(w0); d = 1; }
      return { poly: c.poly, mx: f.x, my: f.y, dx: dx / d, dy: dy / d, weit: Math.min(1, d / R),
        dreh: (rnd() - 0.5) * 1.8, tempo: 0.75 + rnd() * 0.55, R: R };
    });
  }
  // richtung "raus": zersplittern (Hinein ins Universum) · "rein": zusammensetzen (zurück zur Wand)
  function splitterStart(richtung, bild, dann) {
    el.classList.add("mvw--splitter");
    if (ruhig) { splitter = null; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); if (dann) { dann(); } return; }
    splitter = { richtung: richtung, bild: bild, stuecke: scherbenBauen(), t: 0, dauer: richtung === "raus" ? 1.15 : 1.0, dann: dann };
  }
  function splitterSchritt(dt) {
    var s = splitter;
    s.t = Math.min(1, s.t + dt / s.dauer);
    // p: 0 = ganze Wand … 1 = alle Scherben weg
    var p = s.richtung === "raus" ? s.t : 0.8 * (1 - weich(s.t));   // herein: die Scherben sind gleich zu sehen
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var riss0 = 0.17;                                     // so lange laufen erst nur die Risse
    s.stuecke.forEach(function (st) {
      var u = clamp((p - riss0 - st.weit * 0.2) / 0.62, 0, 1), e = u * u;
      var a = 1 - sstep(0.55, 1, u);
      if (a <= 0.01) { return; }
      var weg = e * st.R * 1.35 * st.tempo, sc = 1 + e * 0.55;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(st.mx + st.dx * weg, st.my + st.dy * weg);
      ctx.rotate(st.dreh * e);
      ctx.scale(sc, sc);
      ctx.translate(-st.mx, -st.my);
      ctx.beginPath();
      ctx.moveTo(st.poly[0][0], st.poly[0][1]);
      for (var i = 1; i < st.poly.length; i++) { ctx.lineTo(st.poly[i][0], st.poly[i][1]); }
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.drawImage(s.bild, 0, 0, W, H);
      // ein Hauch Glanz auf der Scherbe, je weiter sie fliegt
      if (e > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = a * 0.18 * e; ctx.fillStyle = "#cfd8ff"; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
      // die Risskante: läuft von der Mitte aus los, ist hell, solange die Scherbe noch fliegt
      var kante = clamp((p - st.weit * riss0 * 0.9) / (riss0 * 0.5), 0, 1);
      if (kante > 0) {
        ctx.globalAlpha = a * kante * (0.55 + 0.45 * (1 - e));
        ctx.lineWidth = 1.4 / sc;
        ctx.strokeStyle = "rgba(235,240,255,0.95)";
        ctx.stroke();
      }
      ctx.restore();
    });
    if (s.t >= 1) {
      splitter = null;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (s.dann) { s.dann(); }
    }
  }

  // anteil (nur für Aufnahmen): wie groß der Splitter beim Zersplittern ist – sonst immer 1,7
  function hinein(c, weiter, anteil) {
    if (!c || !c.welt || fahrt || splitter) { return; }
    rissZiel = 1;
    if (riss < 1) { riss = Math.max(riss, 0.999); }
    el.classList.add("mvw--risse");
    var nr = c.welt.nr, nah = cam.s > sFuer(c, 0.5);
    fahreZu(c.sx, c.sy, sFuer(c, anteil > 0 ? anteil : 1.7), nah ? 0.6 : 1.8, function () {
      zeichne();                                       // so sieht die Wand gerade aus – das zersplittert
      var kopie = bildKopie();
      if (weiter) { weiter(); } else { mv.oeffneNr(nr); }
      if (mv.halt) { mv.halt(false); }                 // das Universum dahinter läuft schon
      splitterStart("raus", kopie, function () { verstecken(nr); });
    });
  }
  function verstecken(nr) {
    // ein laufendes Umfalten gleich fertig machen (die Wand ist gleich nicht mehr zu sehen)
    if (wechsel) { wechsel = null; falten = 0; bezirkeA = bezirkeZiel; zellenSetzen(ziele); }
    sichtbar = false;
    offenNr = nr;
    offenSeit = performance.now();
    el.classList.add("mvw--weg");
    document.documentElement.classList.remove("wand-an");
    if (mv.halt) { mv.halt(false); }
    el.hidden = true;                                  // sofort weg (die Scherben sind schon fort)
    el.classList.remove("mvw--splitter");
  }
  // Aus dem Universum ganz hinausgezoomt (oder „← Übersicht“): die Scherben setzen sich wieder zur Wand
  // zusammen, vor dem Splitter des Universums
  function zeigen() {
    if ((mv.wandStand && mv.wandStand() !== stand) || neuNoetig) { bauen(); }
    var c = byNr[offenNr];
    el.classList.add("mvw--splitter");                 // durchsichtig, kein Einblenden
    el.hidden = false;
    void el.offsetWidth;
    el.classList.remove("mvw--weg");
    sichtbar = true;
    document.documentElement.classList.add("wand-an");
    if (c) { cam.x = c.sx; cam.y = c.sy; cam.s = sFuer(c, 1.4); }
    zeichne();
    var kopie = bildKopie();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);   // nicht kurz die fertige Wand zeigen
    offenNr = -1;
    last = 0;
    splitterStart("rein", kopie, function () {
      el.classList.remove("mvw--splitter");
      if (mv.halt) { mv.halt(true); }
      if (c) { fahreZu(c.sx, c.sy, Math.max(sFit, sFuer(c, 0.5)), 0.8); }
      schmutzig = true;
    });
    if (!splitter) { schmutzig = true; }
    window.requestAnimationFrame(bild);
  }
  window.setInterval(function () {
    if (sichtbar || performance.now() - offenSeit < 900) { return; }
    var z = mv.zustand ? mv.zustand() : null;
    if (z && !z.offen && !z.flug) { zeigen(); }
  }, 150);
  // Suche, Zufallssprung, „Hineinfliegen“: die Wand fliegt zum Splitter und öffnet ihn
  if (mv.wandHaken) {
    mv.wandHaken(function (nr, weiter) {
      if (!sichtbar) { return false; }
      var c = byNr[nr];
      if (!c) { bauen(); c = byNr[nr]; }
      if (!c || fahrt) { return false; }
      hinein(c, weiter);
      return true;
    });
  }
  // „Ursprung“: zurück zur ganzen Wand
  window.addEventListener("mude:mv-heim", function () {
    if (!sichtbar) { if (mv.schliessen) { mv.schliessen(); } return; }
    fahreZu(heimX(sFit), heimY(sFit), sFit, 1.1);
  });

  /* ------------------------------------------------------------------ Eingaben */
  function zelleBei(px, py) {
    var x = wx(px), y = wy(py);
    for (var i = 0; i < zellen.length; i++) {
      var c = zellen[i];
      if (!c.welt || (c.a || 0) < 0.5) { continue; }
      if (x < c.box[0] || x > c.box[2] || y < c.box[1] || y > c.box[3]) { continue; }
      var drin = false, p = c.poly;
      for (var a = 0, b = p.length - 1; a < p.length; b = a++) {
        if (((p[a][1] > y) !== (p[b][1] > y)) && (x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0])) { drin = !drin; }
      }
      if (drin) { return c; }
    }
    return null;
  }
  function zoomUm(px, py, f) {
    var x = wx(px), y = wy(py);
    cam.s = clamp(cam.s * f, sFit, sMax);
    cam.x = x - (px - W / 2) / cam.s;
    cam.y = y - (py - H / 2) / cam.s;
    begrenzen();
    schmutzig = true;
  }
  function risseSetzen(v) {
    rissZiel = clamp(v, 0, 1);
    el.classList.toggle("mvw--risse", rissZiel > 0.03);
  }
  function scrollen(dy, px, py) {
    if (fahrt) { return; }
    if (dy > 0) {
      // erst die Risse, dann hinein in die Wand
      if (rissZiel < 1) { risseSetzen(rissZiel + dy / 1500); return; }
      var c = zelleBei(px, py);
      if (c && cam.s >= sFuer(c, 0.9)) { hinein(c); return; }
      zoomUm(px, py, Math.exp(clamp(dy, -300, 300) * 0.0018));
    } else if (dy < 0) {
      // erst hinaus, ganz draußen schließen sich die Risse wieder
      if (cam.s > sFit * 1.0005) { zoomUm(px, py, Math.exp(clamp(dy, -300, 300) * 0.0018)); return; }
      risseSetzen(rissZiel + dy / 1500);
    }
  }
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    if (e.ctrlKey) { return; }
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? H : 1));
    var r = canvas.getBoundingClientRect();
    scrollen(dy, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  var zeiger = new Map(), zug = null, pinch = null, letzterTipp = { t: 0, c: null };
  canvas.addEventListener("pointerdown", function (e) {
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } }
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zeiger.size === 2) {
      var p = Array.from(zeiger.values());
      pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) };
      zug = null;
    } else { zug = { x: e.clientX, y: e.clientY, t: performance.now(), weg: 0, maus: e.pointerType === "mouse" }; }
  });
  canvas.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    if (zeiger.has(e.pointerId)) { zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY }); }
    if (pinch && zeiger.size >= 2) {
      var p = Array.from(zeiger.values()), d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      var mx = (p[0].x + p[1].x) / 2 - r.left, my = (p[0].y + p[1].y) / 2 - r.top;
      if (pinch.d > 0 && !fahrt) {
        var f = d / pinch.d;
        if (rissZiel < 1 && f > 1) { risseSetzen(rissZiel + (f - 1) * 1.2); }
        else if (cam.s <= sFit * 1.0005 && f < 1) { risseSetzen(rissZiel - (1 - f) * 1.2); }
        else {
          var cz = zelleBei(mx, my);
          if (f > 1 && cz && cam.s >= sFuer(cz, 1.0)) { hinein(cz); } else { zoomUm(mx, my, f); }
        }
      }
      pinch.d = d;
      return;
    }
    if (zug) {
      var dx = e.clientX - zug.x, dy = e.clientY - zug.y;
      zug.weg += Math.abs(dx) + Math.abs(dy);
      zug.x = e.clientX; zug.y = e.clientY;
      if (!zug.maus && rissZiel < 1) {
        // am Handy: nach oben wischen lässt die Risse laufen
        risseSetzen(rissZiel - dy / (H * 1.4));
      } else if (!fahrt) {
        cam.x -= dx / cam.s; cam.y -= dy / cam.s; begrenzen(); schmutzig = true;
      }
      if (zug.weg > 6) { canvas.classList.add("is-dragging"); }
      return;
    }
    var h = zelleBei(e.clientX - r.left, e.clientY - r.top);
    if (h !== hover) { hover = h; schmutzig = true; canvas.classList.toggle("is-hover", !!h); }
  });
  function los(e) {
    zeiger.delete(e.pointerId);
    if (zeiger.size < 2) { pinch = null; }
    canvas.classList.remove("is-dragging");
    if (!zug) { return; }
    var z = zug;
    zug = null;
    if (e.type !== "pointerup" || z.weg > 8 || performance.now() - z.t > 450) { return; }
    var r = canvas.getBoundingClientRect(), c = zelleBei(e.clientX - r.left, e.clientY - r.top), jetzt = performance.now();
    if (rissZiel < 1 && !c) { risseSetzen(1); return; }   // ein Klick auf die ganze Wand: alle Risse
    if (c && jetzt - letzterTipp.t < 340 && letzterTipp.c === c) { letzterTipp.t = 0; hinein(c); return; }
    letzterTipp = { t: jetzt, c: c };
    if (c) { mv.waehleNr(c.welt.nr); } else if (mv.schliessen) { mv.schliessen(); }
  }
  canvas.addEventListener("pointerup", los);
  canvas.addEventListener("pointercancel", los);
  canvas.addEventListener("pointerleave", function () { if (hover) { hover = null; schmutzig = true; canvas.classList.remove("is-hover"); } });
  el.querySelector(".mvw__weiter").addEventListener("click", function () { risseSetzen(1); });
  canvas.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " " || e.key === "+") { e.preventDefault(); scrollen(120, W / 2, H / 2); }
    else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "-") { e.preventDefault(); scrollen(-120, W / 2, H / 2); }
  });

  /* ------------------------------------------------------------------ Schleife */
  // Die Karte dahinter ruht, solange die Wand zu sehen ist (sie darf erst ihren Himmel starten)
  window.setTimeout(function () { if (sichtbar && mv.halt) { mv.halt(true); } }, 1500);
  var gesperrt = false;
  function bild(now) {
    if (!sichtbar) { return; }
    window.requestAnimationFrame(bild);
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    zeit += dt;
    // Solange der Yggdrasil-Eingang davor liegt, ruht die Wand (sie zeichnet nur, wenn sich ihre Größe ändert)
    if (gesperrt) { if (schmutzig) { schmutzig = false; zeichne(); } return; }
    if (splitter) { splitterSchritt(dt); return; }        // Zersplittern / Zusammensetzen läuft
    // Filter oder „Bezirke anzeigen“ geändert: die Splitter falten sich um
    if (mv.wandStand && mv.wandStand() !== stand && !fahrt) { umbauen(); }
    wechselSchritt(dt);
    var vor = riss;
    riss += (rissZiel - riss) * (1 - Math.exp(-dt * 5));
    if (Math.abs(rissZiel - riss) < 0.0008) { riss = rissZiel; }
    if (riss !== vor) { schmutzig = true; }
    fahrtSchritt(dt);
    if (riss < 0.999 && !ruhig) { schmutzig = true; }    // der Lichtstreif wandert
    if (schmutzig) { schmutzig = false; zeichne(); }
  }
  groesse();
  bauen();
  window.addEventListener("resize", groesse);
  // Suche, Schalter und Knöpfe entstehen erst nach und nach (Schriften, Filter) – dann den freien Platz neu messen
  [300, 1200, 3000].forEach(function (ms) { window.setTimeout(freiPruefen, ms); });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { window.setTimeout(freiPruefen, 50); }); }
  window.requestAnimationFrame(bild);

  window.MUDE_WAND = {
    // für den Yggdrasil-Eingang (js/yggdrasil-intro.js): Wand ruhen lassen; steht sie ganz am Anfang (keine Risse, nicht gezoomt)?
    sperre: function (an) { gesperrt = !!an; schmutzig = true; last = 0; return gesperrt; },
    // wie weit die Risse gelaufen sind (0 … 1); 1 auch, wenn die Wand gar nicht mehr zu sehen ist (für Adressen wie #erde=616)
    risse: function () { return sichtbar ? riss : 1; },
    amAnfang: function () { return sichtbar && !gesperrt && !fahrt && !splitter && rissZiel <= 0.001 && riss < 0.02 && cam.s <= sFit * 1.0005; },
    riss: function (x) { rissZiel = riss = clamp(+x || 0, 0, 1); el.classList.toggle("mvw--risse", riss > 0.03); schmutzig = true; return riss; },
    zoom: function (f) { zoomUm(W / 2, H / 2, f); return +(cam.s / sFit).toFixed(3); },
    hinein: function (nr, anteil) { hinein(byNr[nr], null, anteil); return !!byNr[nr]; },
    // nur für Aufnahmen: die Kamera ohne Fahrt auf einen Splitter setzen (er füllt den Bildschirm zu „anteil“);
    // ohne Nummer: nur ablesen, wo die Kamera steht
    kamera: function (nr, anteil) {
      var c = byNr[nr];
      if (c && !fahrt && !splitter) { cam.x = c.sx; cam.y = c.sy; cam.s = sFuer(c, anteil > 0 ? anteil : 1.7); schmutzig = true; }
      return { x: cam.x, y: cam.y, s: cam.s, fit: sFit, breit: W, hoch: H };
    },
    // zum Prüfen (und für Aufnahmen): wo liegt jeder Splitter gerade auf dem Bildschirm? Mitte, Rahmen, Name, Gruppe,
    // dazu seine Form (form), der Punkt, auf den die Kamera beim Hineinfliegen zielt (mx, my), und der Kasten des Bilds (kasten)
    orte: function () {
      var r1 = function (v) { return Math.round(v * 10) / 10; };
      return zellen.filter(function (c) { return c.welt && c.poly && c.poly.length; }).map(function (c) {
        var f = schwerpunkt(c.poly) || { x: c.sx, y: c.sy }, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        c.poly.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
        return { nr: c.welt.nr, name: c.welt.name, unter: c.welt.unter || "", gruppe: c.welt.gruppeName || "", bild: c.welt.bild || "",
          x: Math.round(sx(f.x)), y: Math.round(sy(f.y)), l: Math.round(sx(x0)), t: Math.round(sy(y0)), r: Math.round(sx(x1)), b: Math.round(sy(y1)),
          mx: r1(sx(c.sx)), my: r1(sy(c.sy)), farbton: c.welt.gruppeHue || 0,
          kasten: [r1(sx(c.box[0])), r1(sy(c.box[1])), r1(sx(c.box[2])), r1(sy(c.box[3]))],
          form: c.poly.map(function (p) { return [r1(sx(p[0])), r1(sy(p[1]))]; }) };
      });
    },
    // misst, wie lange das Mosaik zum Neulegen braucht (ohne gemerkte Verteilung), in ms
    messen: function () { layoutCache = {}; cacheReihe = []; bauen(); var ohne = bauMs; bauen(); return { neu: ohne, gemerkt: bauMs }; },
    zustand: function () {
      return { sichtbar: sichtbar, riss: +riss.toFixed(3), zoom: +(cam.s / sFit).toFixed(3), splitter: zellen.length,
        splitter: splitter ? splitter.richtung + " " + splitter.t.toFixed(2) : "", universen: welten.length, leer: zellen.filter(function (c) { return !c.welt; }).length, offen: offenNr, fahrt: !!fahrt,
        frei: { l: frei.l, t: frei.t, r: frei.r, b: frei.b }, bezirke: +bezirkeA.toFixed(2), umfalten: !!wechsel, gruppen: gruppen.length,
        bauMs: bauMs, stueckeZuViel: (function () {
          // wie viele Gruppen-Stücke mehr als eins je Gruppe (0 = jede Gruppe hängt zusammen)
          var nb = zellen.map(function () { return []; }), seen = {}, n = 0, gz = {};
          kanten.forEach(function (k) { if (k.z2 >= 0) { nb[k.z1].push(k.z2); nb[k.z2].push(k.z1); } });
          zellen.forEach(function (c, i) {
            if (seen[i]) { return; }
            gz[c.g] = (gz[c.g] || 0) + 1;
            var st = [i]; seen[i] = 1;
            while (st.length) { var q = st.pop(); nb[q].forEach(function (m) { if (!seen[m] && zellen[m].g === c.g) { seen[m] = 1; st.push(m); } }); }
          });
          Object.keys(gz).forEach(function (g) { n += gz[g] - 1; });
          return n;
        })(), grenzKanten: kanten.filter(function (k) { return k.grenz; }).length, offeneKanten: kanten.filter(function (k) { return k.z2 < 0 && !k.rand; }).length };
    }
  };
})();
