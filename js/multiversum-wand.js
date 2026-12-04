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

   Wo die Splitter liegen, kommt von der Karte (verstreut oder nach Bezirken,
   wie der Filter es sagt); wo dazwischen viel Platz wäre, liegen leere
   Spiegelsplitter. Die Bilder kommen aus js/welten-bilder.js.
   Zum Prüfen: MUDE_WAND.riss(0…1), .zoom(f), .hinein(nr), .zustand().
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
    seeds.forEach(function (s, i) {
      var order = [];
      seeds.forEach(function (o, j) { if (j !== i) { var dx = o.x - s.x, dy = o.y - s.y; order.push([dx * dx + dy * dy, j]); } });
      order.sort(function (a, b) { return a[0] - b[0]; });
      var poly = rect;
      for (var k = 0; k < order.length && poly.length >= 3; k++) {
        var far = 0;
        for (var v = 0; v < poly.length; v++) { var ex = poly[v][0] - s.x, ey = poly[v][1] - s.y; far = Math.max(far, ex * ex + ey * ey); }
        if (order[k][0] > 4 * far) { break; }
        var o = seeds[order[k][1]], nx = o.x - s.x, ny = o.y - s.y;
        poly = schnitt(poly, nx, ny, (nx * (o.x + s.x) + ny * (o.y + s.y)) / 2);
      }
      if (poly.length < 3) { return; }
      var cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      poly.forEach(function (q) { cx += q[0]; cy += q[1]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      out.push({ poly: poly, cx: cx / poly.length, cy: cy / poly.length, box: [x0, y0, x1, y1], welt: s.welt || null, sx: s.x, sy: s.y });
    });
    return out;
  }

  var welten = [], zellen = [], kanten = [], box = [0, 0, 1, 1], mitte = [0, 0], maxWeit = 1, stand = "", byNr = {};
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
  function mvRng(saat) { var s = saat >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function bauen() {
    stand = mv.wandStand ? mv.wandStand() : "";
    welten = mv.wandWelten();
    byNr = {};
    if (!welten.length) { zellen = []; kanten = []; schmutzig = true; return; }
    // Die Universen füllen die ganze Wand gleichmäßig: Die Richtung von MUDE aus kommt von
    // der Karte (so bleiben Gruppen und Bezirke beieinander), der Abstand von MUDE nur aus der
    // Reihenfolge – danach schieben sie sich ein paarmal gegenseitig weg, bis jedes etwa
    // gleich viel Platz hat. MUDE bleibt in der Mitte; dort beginnen die Risse.
    var mude = welten.filter(function (w) { return w.kind === "mude"; })[0];
    var m0 = mude ? [mude.x, mude.y] : [0, 0];
    var A = (W || 16) / (H || 9), N = welten.length, E = 10000;
    var ord = welten.map(function (w) { return { w: w, a: Math.atan2(w.y - m0[1], w.x - m0[0]), d: Math.hypot(w.x - m0[0], w.y - m0[1]) }; });
    ord.sort(function (p, q) { return p.d - q.d; });
    var rnd = mvRng(7331);
    var pts = ord.map(function (o, i) {
      if (o.w === mude) { return { x: 0, y: 0, w: o.w, fest: true }; }
      // bis an den Rand der Wand in dieser Richtung (die Wand ist ein Rechteck, kein Kreis)
      var r = Math.sqrt((i + 0.5) / N) * 0.97, ca = Math.cos(o.a), sa = Math.sin(o.a);
      var rand = 1 / Math.max(Math.abs(ca) / A, Math.abs(sa), 1e-6);
      return { x: ca * r * rand, y: sa * r * rand, w: o.w };
    });
    var abstand = Math.sqrt(4 * A / N);
    for (var it = 0; it < 90; it++) {
      var st = 0.4 * (1 - it / 100);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          if (d >= abstand || d === 0) { if (d === 0) { q.x += (rnd() - 0.5) * 0.01; } continue; }
          var schub = (abstand - d) / d * st * 0.5;
          if (!p.fest) { p.x -= dx * schub; p.y -= dy * schub; }
          if (!q.fest) { q.x += dx * schub; q.y += dy * schub; }
        }
      }
      pts.forEach(function (p) { if (!p.fest) { p.x = clamp(p.x, -A + abstand * 0.45, A - abstand * 0.45); p.y = clamp(p.y, -1 + abstand * 0.45, 1 - abstand * 0.45); } });
    }
    mitte = [0, 0];
    box = [-A * E, -E, A * E, E];
    pts.forEach(function (p) { p.w.wx = p.x * E; p.w.wy = p.y * E; });
    var seeds = pts.map(function (p) { return { x: p.x * E, y: p.y * E, welt: p.w }; });
    // leere Splitter nur dort, wo trotzdem eine Lücke bleibt
    var typ = abstand * E, schritt = typ * 0.9;
    for (var gy = box[1] + schritt / 2; gy < box[3]; gy += schritt) {
      for (var gx = box[0] + schritt / 2; gx < box[2]; gx += schritt) {
        var px = gx + (rnd() - 0.5) * schritt * 0.6, py = gy + (rnd() - 0.5) * schritt * 0.6, nah = Infinity;
        for (var k = 0; k < seeds.length; k++) { nah = Math.min(nah, Math.hypot(seeds[k].x - px, seeds[k].y - py)); }
        if (nah > typ * 0.85) { seeds.push({ x: px, y: py }); }
      }
    }
    zellen = zellenVon(seeds, box);
    maxWeit = 1;
    zellen.forEach(function (c) {
      c.weit = 0;
      c.poly.forEach(function (q) { c.weit = Math.max(c.weit, Math.hypot(q[0] - mitte[0], q[1] - mitte[1])); });
      maxWeit = Math.max(maxWeit, c.weit);
      if (c.welt) { byNr[c.welt.nr] = c; c.bild = c.welt.bild ? bildLaden(c.welt.bild) : null; }
    });
    // die Kanten (jede einmal, nicht am Rand der Wand), vom Ursprung der Risse aus gesehen
    kanten = [];
    var gesehen = {};
    zellen.forEach(function (c) {
      for (var i = 0; i < c.poly.length; i++) {
        var a = c.poly[i], b = c.poly[(i + 1) % c.poly.length];
        var k1 = [Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1])].join(",");
        var k2 = [Math.round(b[0]), Math.round(b[1]), Math.round(a[0]), Math.round(a[1])].join(",");
        if (gesehen[k1] || gesehen[k2]) { continue; }
        gesehen[k1] = true;
        var amRand = (Math.abs(a[0] - b[0]) < 1 && (Math.abs(a[0] - box[0]) < 1 || Math.abs(a[0] - box[2]) < 1)) ||
                     (Math.abs(a[1] - b[1]) < 1 && (Math.abs(a[1] - box[1]) < 1 || Math.abs(a[1] - box[3]) < 1));
        if (amRand) { continue; }
        var da = Math.hypot(a[0] - mitte[0], a[1] - mitte[1]), db = Math.hypot(b[0] - mitte[0], b[1] - mitte[1]);
        kanten.push(da <= db ? { a: a, b: b, d0: da, d1: db } : { a: b, b: a, d0: db, d1: da });
      }
    });
    kanten.sort(function (p, q) { return p.d0 - q.d0; });
    massstab();
    schmutzig = true;
  }

  function massstab() {
    var bw = box[2] - box[0], bh = box[3] - box[1];
    var alt = sFit;
    sFit = Math.min(W / bw, H / bh);
    sMax = sFit * 60;
    if (cam.s <= alt * 1.0001 || cam.s < sFit) { cam.s = sFit; cam.x = (box[0] + box[2]) / 2; cam.y = (box[1] + box[3]) / 2; }
    begrenzen();
  }
  function begrenzen() {
    cam.s = clamp(cam.s, sFit, sMax);
    var hw = W / 2 / cam.s, hh = H / 2 / cam.s;
    var bx0 = box[0] + hw, bx1 = box[2] - hw, by0 = box[1] + hh, by1 = box[3] - hh;
    cam.x = bx0 > bx1 ? (box[0] + box[2]) / 2 : clamp(cam.x, bx0, bx1);
    cam.y = by0 > by1 ? (box[1] + box[3]) / 2 : clamp(cam.y, by0, by1);
  }
  function sx(x) { return (x - cam.x) * cam.s + W / 2; }
  function sy(y) { return (y - cam.y) * cam.s + H / 2; }
  function wx(px) { return (px - W / 2) / cam.s + cam.x; }
  function wy(py) { return (py - H / 2) / cam.s + cam.y; }

  function groesse() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = el.clientWidth || window.innerWidth; H = el.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (welten.length) { bauen(); }
    schmutzig = true;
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
    var bx = sx(box[0]), by = sy(box[1]), bw = (box[2] - box[0]) * cam.s, bh = (box[3] - box[1]) * cam.s;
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
    // die eingerahmten Splitter: das Universum statt des Spiegelbilds
    var umriss = [];
    zellen.forEach(function (c) {
      var a = riss >= 0.999 ? 1 : sstep(c.weit, c.weit + maxWeit * 0.05, R);
      c.a = a;
      if (a <= 0.01) { return; }
      var x0 = sx(c.box[0]), y0 = sy(c.box[1]), x1 = sx(c.box[2]), y1 = sy(c.box[3]);
      if (x1 < 0 || y1 < 0 || x0 > W || y0 > H) { return; }
      c.px = Math.max(x1 - x0, y1 - y0);
      if (!c.welt) {
        // leerer Splitter: weiter das Spiegelbild, nur etwas anders gekippt (heller oder dunkler)
        ctx.save(); pfad(c.poly); ctx.globalAlpha = a * 0.3; ctx.fillStyle = (Math.floor(c.cx / 977) + Math.floor(c.cy / 613)) % 2 ? "#0b0a24" : "#2a2f6a"; ctx.fill(); ctx.restore();
        return;
      }
      ctx.save();
      pfad(c.poly);
      ctx.clip();
      ctx.globalAlpha = a;
      var im = c.bild, w = x1 - x0, h = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (im && im.complete && im.naturalWidth) {
        var s2 = Math.max(w / im.naturalWidth, h / im.naturalHeight) * 1.04;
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
      ctx.restore();
      umriss.push(c);
    });
    // die Risse
    if (R > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      var dick = clamp(Math.sqrt(cam.s / sFit) * 0.6, 0.6, 1.6);
      [[5, "rgba(130,150,255,0.16)"], [2.2, "rgba(190,205,255,0.5)"], [0.9, "rgba(255,255,255,0.95)"]].forEach(function (stil) {
        ctx.lineWidth = stil[0] * dick;
        ctx.strokeStyle = stil[1];
        ctx.beginPath();
        for (var i = 0; i < kanten.length; i++) {
          var k = kanten[i];
          if (k.d0 > R) { break; }
          var f = k.d1 <= R ? 1 : (R - k.d0) / Math.max(1, k.d1 - k.d0);
          ctx.moveTo(sx(k.a[0]), sy(k.a[1]));
          ctx.lineTo(sx(k.a[0] + (k.b[0] - k.a[0]) * f), sy(k.a[1] + (k.b[1] - k.a[1]) * f));
        }
        ctx.stroke();
      });
      ctx.restore();
    }
    // der Splitter unter der Maus: hell umrandet
    if (hover && hover.a > 0.5) {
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
      if (c.px < 84 || c.a < 0.5) { return; }
      var cx = sx(c.sx), cy = sy(c.sy) + Math.min(c.px * 0.22, 70);
      var fs = clamp(c.px * 0.11, 11, 26);
      ctx.save();
      ctx.globalAlpha = c.a;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = fs + "px " + schrift;
      ctx.lineWidth = Math.max(3, fs * 0.22);
      ctx.strokeStyle = "rgba(4,4,16,0.85)";
      ctx.lineJoin = "round";
      ctx.strokeText(c.welt.name, cx, cy);
      ctx.fillStyle = c.welt.kind === "mude" ? "#fca5a5" : "hsl(" + c.welt.hue + ",95%,84%)";
      ctx.fillText(c.welt.name, cx, cy);
      if (c.px > 150 && c.welt.unter) {
        var fs2 = clamp(fs * 0.62, 10, 16);
        ctx.font = "600 " + fs2 + "px " + schriftLese;
        ctx.lineWidth = Math.max(2.5, fs2 * 0.3);
        ctx.strokeText(c.welt.unter, cx, cy + fs * 0.95);
        ctx.fillStyle = "#fff";
        ctx.fillText(c.welt.unter, cx, cy + fs * 0.95);
      }
      ctx.restore();
    });
  }
  // „MULTIVERSUM“ – ins Glas geschrieben, liegt fest auf der Wand
  function schriftZeichnen() {
    var a = 1 - sstep(0.5, 0.92, riss);
    if (a <= 0.01) { return; }
    var cx = sx(mitte[0]), cy = sy(mitte[1]), z = cam.s / sFit;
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
    if (f.t >= 1) { fahrt = null; if (f.dann) { f.dann(); } else { begrenzen(); } }
  }
  // Maßstab, bei dem ein Splitter den Bildschirm zu diesem Anteil füllt
  function sFuer(c, anteil) { return Math.min(W, H) * anteil / Math.max(c.box[2] - c.box[0], c.box[3] - c.box[1]); }

  /* ------------------------------------------------------------------ In ein Universum hinein – und zurück */
  var blitz = document.createElement("div");
  blitz.className = "mvw__blitz";
  el.appendChild(blitz);
  function hinein(c, weiter) {
    if (!c || !c.welt || fahrt) { return; }
    rissZiel = 1;
    if (riss < 1) { riss = Math.max(riss, 0.999); }
    el.classList.add("mvw--risse");
    var nr = c.welt.nr, nah = cam.s > sFuer(c, 0.5);
    fahreZu(c.sx, c.sy, sFuer(c, 1.7), nah ? 0.6 : 1.8, function () {
      blitz.classList.remove("an"); void blitz.offsetWidth; blitz.classList.add("an");
      if (weiter) { weiter(); } else { mv.oeffneNr(nr); }
      verstecken(nr);
    });
  }
  function verstecken(nr) {
    sichtbar = false;
    offenNr = nr;
    offenSeit = performance.now();
    el.classList.add("mvw--weg");
    document.documentElement.classList.remove("wand-an");
    if (mv.halt) { mv.halt(false); }
    window.setTimeout(function () { if (!sichtbar) { el.hidden = true; } }, 450);
  }
  // Aus dem Universum ganz hinausgezoomt (oder „← Übersicht“): wieder vor der Wand, vor seinem Splitter
  function zeigen() {
    if (mv.wandStand && mv.wandStand() !== stand) { bauen(); }
    var c = byNr[offenNr];
    el.hidden = false;
    void el.offsetWidth;
    el.classList.remove("mvw--weg");
    sichtbar = true;
    document.documentElement.classList.add("wand-an");
    if (mv.halt) { mv.halt(true); }
    if (c) {
      cam.x = c.sx; cam.y = c.sy; cam.s = sFuer(c, 1.4);
      fahreZu(c.sx, c.sy, Math.max(sFit, sFuer(c, 0.5)), 0.8);
    }
    offenNr = -1;
    schmutzig = true;
    last = 0;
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
    fahreZu((box[0] + box[2]) / 2, (box[1] + box[3]) / 2, sFit, 1.1);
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
  function bild(now) {
    if (!sichtbar) { return; }
    window.requestAnimationFrame(bild);
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    zeit += dt;
    if (mv.wandStand && mv.wandStand() !== stand && !fahrt) { bauen(); }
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
  window.requestAnimationFrame(bild);

  window.MUDE_WAND = {
    riss: function (x) { rissZiel = riss = clamp(+x || 0, 0, 1); el.classList.toggle("mvw--risse", riss > 0.03); schmutzig = true; return riss; },
    zoom: function (f) { zoomUm(W / 2, H / 2, f); return +(cam.s / sFit).toFixed(3); },
    hinein: function (nr) { hinein(byNr[nr]); return !!byNr[nr]; },
    zustand: function () {
      return { sichtbar: sichtbar, riss: +riss.toFixed(3), zoom: +(cam.s / sFit).toFixed(3), splitter: zellen.length,
        universen: welten.length, offen: offenNr, fahrt: !!fahrt };
    }
  };
})();
