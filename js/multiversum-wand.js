/* ==========================================================================
   Multiversum-Karte – die Spiegelwand am Anfang (04.12.2026)

   Bevor man auf der Karte ist (js/multiversum.js, flach, 2D), steht man vor
   einer flachen Spiegelwand. Auf ihr ist nur ein Bild des Weltraums der Karte
   zu sehen – keine Welten, nur „Multiversum“ ins Glas geschrieben.

   Scrollen (Mausrad runter, Wischen nach oben, Pfeil runter, Leertaste) lässt
   Risse vom Einschlag in der Mitte aus über das Glas laufen – hochscrollen
   nimmt sie wieder zurück. Sind sie am Rand angekommen (oder klickt man), zer-
   springt die Wand wie der Spiegel am Weltenbaum: die Scherben kippen, blitzen
   und fliegen auf einen zu. Dahinter liegt die Karte.

   ERDEN IN DEN SPLITTERN (wie auf der Geschichte-Seite): Ist ein Splitter
   rundum von Rissen eingerahmt, steht auf ihm schon eine Erde – eine der
   Welten, die gerade hinter der Wand auf der Karte liegt (ihr Bild aus
   js/welten-bilder.js). Zerspringt die Wand, fliegt genau dieser Splitter an
   die Stelle seiner Welt, wird klein und geht in ihr auf – er WIRD zur Erde.

   ZURÜCK ZUR WAND: Auf der Karte zoomt das Mausrad wie beim Weltenbaum (runter
   = hinein, hoch = hinaus). Wer ganz draußen ist (die ganze Übersicht im Bild)
   und weiter hochscrollt, holt die Wand zurück: Die Scherben fliegen wieder
   zusammen, die Risse heilen, „Multiversum“ steht wieder da.

   Fällt weg ohne 3D-Grafik, bei „Bewegung reduzieren“, mit #… in der Adresse,
   beim Zurückblättern im Verlauf und mit ?ohne-intro. ?intro erzwingt sie.
   Zum Prüfen: MUDE_WAND.riss(0…1), .zerspringen(), .zurueck(), .zustand().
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
  if (!mv) { return; }

  var TAU = Math.PI * 2;
  var RAD_WEG = 2600;                // so viele Pixel Mausrad, bis die Risse am Rand sind
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var such = window.location.search || "";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nav = (window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {};
  if (!/[?&]intro\b/.test(such) &&
      (ruhig || /[?&]ohne-intro\b/.test(such) || window.location.hash.length > 1 || nav.type === "back_forward")) { return; }

  var grob = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  /* ------------------------------------------------------------------ Aufbau */
  var el = document.createElement("div");
  el.className = "mvw";
  el.setAttribute("role", "region");
  el.setAttribute("aria-label", "Eingang zur Multiversum-Karte: ein Spiegel, der zerbricht");
  el.innerHTML =
    '<canvas class="mvw__bild" aria-hidden="true"></canvas>' +
    '<p class="mvw__hinweis"><span>' + (grob ? "Wische nach oben" : "Scrolle") +
      ", um den Spiegel zu zerbrechen</span><span class=\"mvw__pfeil\" aria-hidden=\"true\"></span></p>" +
    '<button class="mvw__weiter" type="button">Überspringen</button>';
  document.body.appendChild(el);
  document.documentElement.classList.add("wand-an");

  var canvas = el.querySelector(".mvw__bild");
  var ctx = canvas.getContext("2d");
  var himmel = document.getElementById("mv-himmel");
  var cw = 0, ch = 0, dpr = 1;
  var schrift = (window.getComputedStyle(document.documentElement).getPropertyValue("--font-comic") || "").trim() || "Bangers, Impact, sans-serif";
  var schriftLese = (window.getComputedStyle(document.documentElement).getPropertyValue("--font-read") || "").trim() || "Barlow, sans-serif";

  var riss = 0, rissZiel = 0, aktiv = true, bruch = null, zeit = 0, last = 0, sperreBis = 0;
  var himmelBild = null;    // ein stehendes Bild des Weltraums (die Wand ist flach, nichts bewegt sich darin)
  var netz = null;          // Bruchmuster (Zellen und Kanten) – passt zur Größe des Bildes

  function groesse() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth, h = window.innerHeight;
    cw = canvas.width = Math.round(w * dpr);
    ch = canvas.height = Math.round(h * dpr);
    if (!bruch) { netz = null; }
  }

  /* ------------------------------------------------------------------ Bruchmuster
     wie am Weltenbaum: ein Nest winziger Splitter am Einschlag, Speichen nach außen,
     Ringe dazwischen, außen große Scherben */
  function zellenSchnitt(poly, nx, ny, c) {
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
  function zellen(seeds, w, h) {
    var rect = [[0, 0], [w, 0], [w, h], [0, h]], out = [];
    seeds.forEach(function (s, i) {
      var order = [];
      seeds.forEach(function (o, j) { if (j !== i) { var dx = o[0] - s[0], dy = o[1] - s[1]; order.push([dx * dx + dy * dy, j]); } });
      order.sort(function (a, b) { return a[0] - b[0]; });
      var poly = rect;
      for (var k = 0; k < order.length && poly.length >= 3; k++) {
        var far = 0;
        for (var v = 0; v < poly.length; v++) { var ex = poly[v][0] - s[0], ey = poly[v][1] - s[1]; far = Math.max(far, ex * ex + ey * ey); }
        if (order[k][0] > 4 * far) { break; }
        var o = seeds[order[k][1]], nx = o[0] - s[0], ny = o[1] - s[1];
        poly = zellenSchnitt(poly, nx, ny, (nx * (o[0] + s[0]) + ny * (o[1] + s[1])) / 2);
      }
      if (poly.length < 3) { return; }
      var cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      poly.forEach(function (q) { cx += q[0]; cy += q[1]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      out.push({ poly: poly, cx: cx / poly.length, cy: cy / poly.length, box: [x0, y0, x1, y1] });
    });
    return out;
  }
  function muster(w, h, ix, iy, anzahl) {
    var seeds = [], m = Math.min(w, h), R = Math.hypot(w, h), rnd = Math.random;
    function add(x, y) { if (x > 1 && x < w - 1 && y > 1 && y < h - 1) { seeds.push([x, y]); } }
    for (var i = 0; i < Math.round(anzahl * 0.14); i++) {
      var a = rnd() * TAU, r = m * (0.008 + Math.pow(rnd(), 0.8) * 0.07);
      add(ix + Math.cos(a) * r, iy + Math.sin(a) * r);
    }
    var sp = [], nSp = 9 + Math.floor(rnd() * 5);
    for (var k = 0; k < nSp; k++) { sp.push(k / nSp * TAU + (rnd() - 0.5) * 0.45); }
    var rr = m * 0.11, guard = 0;
    while (rr < R && guard++ < 12) {
      for (var j = 0; j < sp.length; j++) {
        if (rnd() < 0.2) { continue; }
        var a0 = sp[j], a1 = j + 1 < sp.length ? sp[j + 1] : sp[0] + TAU;
        var am = a0 + (a1 - a0) * (0.35 + rnd() * 0.3), r2 = rr * (0.85 + rnd() * 0.3);
        add(ix + Math.cos(am) * r2, iy + Math.sin(am) * r2);
      }
      rr *= 1.42 + rnd() * 0.35;
    }
    while (seeds.length < anzahl * 0.75) { add(rnd() * w, rnd() * h); }
    return zellen(seeds, w, h);
  }
  function netzBauen() {
    var ix = cw * 0.5, iy = ch * 0.5;
    var z = muster(cw, ch, ix, iy, cw < 900 * dpr ? 34 : 58);
    var maxD = 1;
    z.forEach(function (c) { c.d = Math.hypot(c.cx - ix, c.cy - iy); maxD = Math.max(maxD, c.d); });
    var kanten = [], gesehen = {};
    z.forEach(function (c) {
      for (var i = 0; i < c.poly.length; i++) {
        var a = c.poly[i], b = c.poly[(i + 1) % c.poly.length];
        if ((a[0] < 2 && b[0] < 2) || (a[1] < 2 && b[1] < 2) || (a[0] > cw - 2 && b[0] > cw - 2) || (a[1] > ch - 2 && b[1] > ch - 2)) { continue; }
        var k1 = [Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1])].join(",");
        var k2 = [Math.round(b[0]), Math.round(b[1]), Math.round(a[0]), Math.round(a[1])].join(",");
        if (gesehen[k1] || gesehen[k2]) { continue; }
        gesehen[k1] = true;
        var da = Math.hypot(a[0] - ix, a[1] - iy), db = Math.hypot(b[0] - ix, b[1] - iy);
        // vom Einschlag aus gesehen: das nahe Ende zuerst
        kanten.push(da <= db ? { a: a, b: b, d0: da, d1: db } : { a: b, b: a, d0: db, d1: da });
      }
    });
    kanten.sort(function (p, q) { return p.d0 - q.d0; });
    z.forEach(function (c) {
      c.weit = 0;
      c.poly.forEach(function (q) { c.weit = Math.max(c.weit, Math.hypot(q[0] - ix, q[1] - iy)); });
    });
    netz = { zellen: z, kanten: kanten, ix: ix, iy: iy, maxD: maxD };
    erdenZuordnen();
  }

  /* ------------------------------------------------------------------ Erden in den Splittern */
  var bilder = {};
  function bildLaden(id) {
    var W = window.MUDE_WELTBILDER, b = W && W.fuer ? W.fuer(id) : null;
    if (!b) { return null; }
    if (!bilder[id]) {
      var im = new Image();
      im.decoding = "async";
      im.src = "assets/welten/klein/" + b.datei + ".webp";
      bilder[id] = im;
    }
    return bilder[id];
  }
  // Jede Welt, die auf der Karte zu sehen ist, bekommt den Splitter, der ihr am nächsten liegt
  // (nicht die winzigen am Einschlag) – MUDE zuerst, dann die großen.
  function erdenZuordnen() {
    if (!netz) { return; }
    netz.zellen.forEach(function (c) { c.welt = null; });
    var ziele = mv.wandZiele ? mv.wandZiele() : [];
    ziele.sort(function (a, b) { return (b.mude - a.mude) || (b.r - a.r); });
    var frei = netz.zellen.filter(function (c) {
      var bw = c.box[2] - c.box[0], bh = c.box[3] - c.box[1];
      return Math.min(bw, bh) > 46 * dpr && c.d > netz.maxD * 0.1;
    });
    ziele.slice(0, 26).forEach(function (zl) {
      var im = bildLaden(zl.id);
      if (!im) { return; }
      var tx = zl.x * dpr, ty = zl.y * dpr, best = null, bd = Infinity;
      frei.forEach(function (c) {
        if (c.welt) { return; }
        var d = Math.hypot(c.cx - tx, c.cy - ty);
        if (d < bd) { bd = d; best = c; }
      });
      if (best) { best.welt = { ziel: zl, bild: im }; }
    });
  }
  // die Ziele neu holen (die Karte kann sich bewegt haben)
  function zieleAuffrischen() {
    if (!netz || !mv.wandZiele) { return; }
    var neu = {};
    mv.wandZiele().forEach(function (z) { neu[z.id] = z; });
    netz.zellen.forEach(function (c) { if (c.welt && neu[c.welt.ziel.id]) { c.welt.ziel = neu[c.welt.ziel.id]; } });
  }
  function bildInZelle(c, alpha) {
    var im = c.welt.bild;
    if (!im.complete || !im.naturalWidth) { return; }
    var bw = c.box[2] - c.box[0], bh = c.box[3] - c.box[1], s = Math.max(bw / im.naturalWidth, bh / im.naturalHeight) * 1.04;
    ctx.save();
    pfad(c.poly);
    ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, c.cx - im.naturalWidth * s / 2, c.cy - im.naturalHeight * s / 2, im.naturalWidth * s, im.naturalHeight * s);
    // ein Hauch Glas darüber
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * 0.12;
    ctx.fillStyle = "#9fb4ff";
    ctx.fillRect(c.box[0], c.box[1], bw, bh);
    ctx.restore();
    // helle Kante: der Splitter ist rundum frei
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.2 * dpr;
    ctx.strokeStyle = "rgba(235,240,255,0.9)";
    ctx.shadowColor = "rgba(150,170,255,0.8)";
    ctx.shadowBlur = 12 * dpr;
    pfad(c.poly);
    ctx.stroke();
    ctx.restore();
  }
  // Auf jedem Splitter, der schon rundum eingerahmt ist, steht seine Erde
  function zeichneErden(r, voll) {
    var R = netz.maxD * 1.05 * r;
    netz.zellen.forEach(function (c) {
      if (!c.welt) { return; }
      var a = voll ? 1 : sstep(c.weit, c.weit + netz.maxD * 0.07, R);
      if (a > 0.01) { bildInZelle(c, a); }
    });
  }

  /* ------------------------------------------------------------------ Das Glas */
  function zeichneGlas(mitText) {
    // der Weltraum der Karte (er läuft dahinter schon, darum ist er gleich da)
    var g = ctx.createRadialGradient(cw * 0.5, ch * 0.45, 0, cw * 0.5, ch * 0.5, Math.hypot(cw, ch) * 0.6);
    g.addColorStop(0, "#1c1650"); g.addColorStop(1, "#04040f");
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
    try {
      // einmal ein Bild vom Weltraum der Karte nehmen, sobald er da ist – dann steht es fest
      if (!himmelBild && himmel && himmel.width > 2 && document.body.classList.contains("mv-himmel-an")) {
        himmelWarte = (himmelWarte || 0) + 1;
        if (himmelWarte > 20) {
          himmelBild = document.createElement("canvas");
          himmelBild.width = himmel.width; himmelBild.height = himmel.height;
          himmelBild.getContext("2d").drawImage(himmel, 0, 0);
        }
      }
      var quelle = himmelBild || (document.body.classList.contains("mv-himmel-an") ? himmel : null);
      if (quelle && quelle.width > 2) {
        var iw = quelle.width, ih = quelle.height, s = Math.max(cw / iw, ch / ih) * 1.02;
        ctx.drawImage(quelle, (cw - iw * s) / 2, (ch - ih * s) / 2, iw * s, ih * s);
      }
    } catch (e) { /* dann eben der Verlauf */ }
    // ein Hauch Glas: kühler Schleier, Spiegelung oben, dunkler Rand
    ctx.fillStyle = "rgba(150, 170, 255, 0.05)";
    ctx.fillRect(0, 0, cw, ch);
    var spieg = ctx.createLinearGradient(0, 0, 0, ch);
    spieg.addColorStop(0, "rgba(255,255,255,0.09)");
    spieg.addColorStop(0.35, "rgba(255,255,255,0)");
    spieg.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = spieg;
    ctx.fillRect(0, 0, cw, ch);
    // ein Lichtstreif wandert langsam schräg über das Glas
    var lauf = ((zeit * 0.06) % 1.6) - 0.3, bx = lauf * (cw + ch);
    var streif = ctx.createLinearGradient(bx - ch * 0.5, 0, bx + ch * 0.1, ch * 0.6);
    streif.addColorStop(0, "rgba(255,255,255,0)");
    streif.addColorStop(0.5, "rgba(220,230,255,0.11)");
    streif.addColorStop(0.56, "rgba(255,255,255,0.05)");
    streif.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = streif;
    ctx.fillRect(0, 0, cw, ch);
    ctx.globalCompositeOperation = "source-over";
    var rand = ctx.createRadialGradient(cw * 0.5, ch * 0.5, Math.min(cw, ch) * 0.35, cw * 0.5, ch * 0.5, Math.hypot(cw, ch) * 0.62);
    rand.addColorStop(0, "rgba(0,0,0,0)");
    rand.addColorStop(1, "rgba(0,0,8,0.5)");
    ctx.fillStyle = rand;
    ctx.fillRect(0, 0, cw, ch);
    if (mitText) { zeichneSchrift(); }
  }
  // „Multiversum“ – ins Glas geschrieben (zerspringt mit)
  var himmelWarte = 0;
  function zeichneSchrift() {
    var m = Math.min(cw, ch), gr = Math.round(clamp(cw * 0.12, 46 * dpr, 150 * dpr));
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // die kleine Zeile darüber: so breit es geht, aber nie über den Rand
    var kicker = "MUDE · MARVEL UNIVERSE DEUTSCH", kg = 13 * dpr, ks = 5 * dpr;
    for (var v = 0; v < 6; v++) {
      ctx.font = "600 " + Math.round(kg) + "px " + schriftLese;
      if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = Math.round(ks) + "px"; }
      if (ctx.measureText(kicker).width < cw * 0.86) { break; }
      kg *= 0.9; ks *= 0.6;
    }
    ctx.fillStyle = "rgba(220, 228, 255, 0.72)";
    ctx.fillText(kicker, cw / 2, ch * 0.5 - gr * 0.78);
    if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = Math.round(2 * dpr) + "px"; }
    ctx.font = gr + "px " + schrift;
    ctx.shadowColor = "rgba(120, 150, 255, 0.65)";
    ctx.shadowBlur = 28 * dpr;
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.fillText("MULTIVERSUM", cw / 2, ch * 0.5);
    ctx.shadowBlur = 0;
    // wie eingeschliffen: eine helle Kante oben, eine dunkle unten
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(160, 190, 255, 0.18)";
    ctx.fillText("MULTIVERSUM", cw / 2, ch * 0.5 - 2 * dpr);
    ctx.globalCompositeOperation = "source-over";
    if (ctx.letterSpacing !== undefined) { ctx.letterSpacing = "0px"; }
    ctx.font = "500 " + Math.round(clamp(m * 0.024, 14 * dpr, 20 * dpr)) + "px " + schriftLese;
    ctx.fillStyle = "rgba(225, 230, 255, 0.78)";
    ctx.fillText("Alle Welten in einem Spiegel.", cw / 2, ch * 0.5 + gr * 0.72);
    ctx.restore();
  }
  // die Risse, so weit sie schon gelaufen sind (r = 0 … 1)
  function zeichneRisse(r) {
    if (r <= 0.001) { return; }
    var R = netz.maxD * 1.05 * r;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    [[6 * dpr, "rgba(130,150,255,0.18)"], [2.4 * dpr, "rgba(190,205,255,0.5)"], [1 * dpr, "rgba(255,255,255,0.95)"]].forEach(function (st) {
      ctx.lineWidth = st[0];
      ctx.strokeStyle = st[1];
      ctx.beginPath();
      for (var i = 0; i < netz.kanten.length; i++) {
        var k = netz.kanten[i];
        if (k.d0 > R) { break; }
        var f = k.d1 <= R ? 1 : (R - k.d0) / Math.max(1, k.d1 - k.d0);
        ctx.moveTo(k.a[0], k.a[1]);
        ctx.lineTo(k.a[0] + (k.b[0] - k.a[0]) * f, k.a[1] + (k.b[1] - k.a[1]) * f);
      }
      ctx.stroke();
    });
    // am Einschlag ein heller Fleck
    var g = ctx.createRadialGradient(netz.ix, netz.iy, 0, netz.ix, netz.iy, Math.min(cw, ch) * (0.05 + 0.08 * r));
    g.addColorStop(0, "rgba(255,255,255," + (0.35 + 0.4 * r).toFixed(3) + ")");
    g.addColorStop(1, "rgba(150,170,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ Zerspringen */
  function zerspringen(schnell) {
    if (bruch || !aktiv) { return; }
    if (!netz) { netzBauen(); }
    zieleAuffrischen();
    zeichneGlas(true);
    zeichneErden(1, true);
    zeichneRisse(Math.max(riss, 0.25));
    var bild = document.createElement("canvas");
    bild.width = cw; bild.height = ch;
    bild.getContext("2d").drawImage(canvas, 0, 0);
    var rnd = Math.random, ix = netz.ix, iy = netz.iy;
    netz.zellen.forEach(function (c) {
      var dn = c.d / netz.maxD, l = c.d || 1;
      c.verz = 0.12 + dn * 0.2 + rnd() * 0.05;
      c.ux = (c.cx - ix) / l + (rnd() - 0.5) * 0.5; c.uy = (c.cy - iy) / l + (rnd() - 0.5) * 0.5;
      c.weit = Math.max(cw, ch) * (0.35 + rnd() * 0.5);
      c.fall = ch * (0.05 + rnd() * 0.12);
      c.gross = 0.9 + rnd() * 2.2 - dn * 0.6;
      c.dreh = (rnd() - 0.5) * 3.2;
      c.kipp = (1 + rnd() * 2.5) * (rnd() < 0.5 ? -1 : 1);
      c.phase = rnd() * TAU;
      if (c.welt) { c.verz = 0.04 + rnd() * 0.1; c.welt.dreh = (rnd() - 0.5) * 1.2; }
    });
    bruch = { bild: bild, t: 0, dauer: schnell ? 1.5 : 2.0 };
    el.classList.add("mvw--bricht");
    // ab jetzt läuft der Raum dahinter wieder – die Spiegel fliegen herein
    if (mv.halt) { mv.halt(false); }
    try { window.dispatchEvent(new CustomEvent("mude:wand-bricht")); } catch (e) { /* alter Browser */ }
    var K = window.MudeKlang;
    if (K && K.bereit && K.bereit()) { try { K.klirr(1.2); } catch (e) { /* ohne Klang */ } }
  }
  function pfad(poly) {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (var i = 1; i < poly.length; i++) { ctx.lineTo(poly[i][0], poly[i][1]); }
    ctx.closePath();
  }
  function zeichneBruch(dt) {
    var b = bruch;
    b.t += (b.rueck ? -dt * 1.3 : dt) / b.dauer;
    if (b.rueck && b.t <= 0) { zusammen(); return; }
    var t = Math.min(1, b.t);
    ctx.clearRect(0, 0, cw, ch);
    var erden = [];
    netz.zellen.forEach(function (z) {
      if (z.welt) { erden.push(z); return; }
      var q = clamp((t - z.verz) / (1 - z.verz), 0, 1), e = q * q;
      var alpha = 1 - sstep(0.62, 1, q);
      if (alpha <= 0.01) { return; }
      var sc = 1 + e * z.gross, kipp = Math.cos(z.kipp * e * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(z.cx + z.ux * e * z.weit, z.cy + z.uy * e * z.weit + e * e * z.fall);
      ctx.rotate(z.dreh * e);
      ctx.scale(sc * (0.22 + 0.78 * Math.abs(kipp)), sc);
      ctx.translate(-z.cx, -z.cy);
      pfad(z.poly);
      ctx.save();
      ctx.clip();
      ctx.drawImage(b.bild, 0, 0, cw, ch);
      var glanz = (q > 0 ? 0.07 : 0) + Math.pow(Math.max(0, Math.sin(z.kipp * e * 2 + z.phase)), 8) * 0.6 * Math.min(1, q * 5);
      if (glanz > 0.01) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "rgba(205,215,255," + glanz.toFixed(3) + ")";
        ctx.fillRect(z.box[0], z.box[1], z.box[2] - z.box[0], z.box[3] - z.box[1]);
      }
      ctx.restore();
      ctx.lineWidth = 2 * dpr / Math.max(0.5, sc);
      ctx.strokeStyle = "rgba(230,236,255," + (0.75 * alpha).toFixed(3) + ")";
      ctx.stroke();
      ctx.restore();
    });
    // die Erden-Splitter: im Bogen an die Stelle ihrer Welt, dort klein – und sie gehen in ihr auf
    erden.forEach(function (z) {
      var zl = z.welt.ziel, q = clamp((t - z.verz) / (0.86 - z.verz), 0, 1);
      var e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
      var tx = zl.x * dpr, ty = zl.y * dpr;
      var bw = z.box[2] - z.box[0], bh = z.box[3] - z.box[1];
      var zielS = (2 * zl.r * dpr) / Math.max(bw, bh);
      var sc = 1 + (zielS - 1) * e + Math.sin(Math.PI * e) * 0.18;
      var bogen = Math.sin(Math.PI * e) * Math.min(cw, ch) * 0.08;
      var x = z.cx + (tx - z.cx) * e, y = z.cy + (ty - z.cy) * e - bogen;
      var alpha = 1 - sstep(0.84, 1, t);
      if (alpha <= 0.01) { return; }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(z.welt.dreh * Math.sin(Math.PI * e));
      ctx.scale(sc, sc);
      ctx.translate(-z.cx, -z.cy);
      pfad(z.poly);
      ctx.save();
      ctx.clip();
      ctx.drawImage(b.bild, 0, 0, cw, ch);
      ctx.restore();
      ctx.lineWidth = 2.2 * dpr / Math.max(0.2, sc);
      ctx.strokeStyle = "rgba(235,240,255," + (0.85 * alpha).toFixed(3) + ")";
      ctx.stroke();
      ctx.restore();
      // angekommen: ein Leuchten in der Farbe der Welt
      var an = sstep(0.75, 0.95, t) * (1 - sstep(0.95, 1, t));
      if (an > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var rg = zl.r * dpr * 1.8, g2 = ctx.createRadialGradient(tx, ty, 0, tx, ty, rg);
        g2.addColorStop(0, "hsla(" + zl.hue + ",90%,80%," + (0.55 * an).toFixed(3) + ")");
        g2.addColorStop(1, "hsla(" + zl.hue + ",90%,60%,0)");
        ctx.fillStyle = g2;
        ctx.fillRect(tx - rg, ty - rg, rg * 2, rg * 2);
        ctx.restore();
      }
    });
    // ein Lichtblitz am Einschlag
    var bl = Math.sin(Math.PI * clamp(t / 0.3, 0, 1));
    if (bl > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = bl * 0.85;
      var rg = Math.min(cw, ch) * (0.08 + t * 0.6);
      var g = ctx.createRadialGradient(netz.ix, netz.iy, 0, netz.ix, netz.iy, rg);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.3, "rgba(190,200,255,0.45)");
      g.addColorStop(1, "rgba(80,90,220,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
    if (b.t >= 1 && !b.rueck) { ende(); }
  }

  /* ------------------------------------------------------------------ Den Raum dahinter anhalten,
     solange die Wand ganz ist (er darf erst ein paar Bilder zeichnen, damit seine Shader fertig sind) */
  var halt = false;
  window.setTimeout(function () { if (aktiv && !bruch && mv.halt) { mv.halt(true); halt = true; } }, 1500);

  function ende() {
    aktiv = false;
    if (halt && mv.halt) { mv.halt(false); }
    window.removeEventListener("wheel", rad, true);
    window.removeEventListener("touchstart", tStart, true);
    window.removeEventListener("touchmove", tZug, true);
    window.removeEventListener("keydown", taste, true);
    window.removeEventListener("resize", groesse);
    document.documentElement.classList.remove("wand-an");
    el.hidden = true;            // bleibt da – man kann zurück
    randZaehler = 0;
    var mvc = document.getElementById("mv-canvas");
    if (mvc && mvc.focus) { try { mvc.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    try { window.dispatchEvent(new CustomEvent("mude:wand-ende")); } catch (e) { /* alter Browser */ }
  }

  /* ------------------------------------------------------------------ Eingaben */
  function schub(d) {
    if (!aktiv || bruch || zeit < sperreBis) { return; }
    rissZiel = clamp(rissZiel + d, 0, 1);
    el.classList.toggle("mvw--risse", rissZiel > 0.02);
  }
  function rad(e) {
    if (!aktiv) { return; }
    if (e.ctrlKey) { e.preventDefault(); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? window.innerHeight : 1));
    schub(dy / RAD_WEG);
  }
  var tY = null;
  function tStart(e) {
    if (!aktiv || e.target.closest(".mvw__weiter") || e.target.closest(".topbar, .menu")) { tY = null; return; }
    tY = e.touches[0].clientY;
  }
  function tZug(e) {
    if (!aktiv || tY === null) { return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    var y = e.touches[0].clientY;
    schub((tY - y) / (window.innerHeight * 1.6));
    tY = y;
  }
  function taste(e) {
    if (!aktiv || e.altKey || e.ctrlKey || e.metaKey) { return; }
    var t = e.target;
    if (t && (t.closest(".topbar, .menu") || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { return; }
    var k = e.key, d = 0;
    if (k === "ArrowDown" || k === "PageDown" || k === " " || k === "Spacebar") { d = 0.08; }
    else if (k === "ArrowUp" || k === "PageUp") { d = -0.08; }
    else if (k === "End" || k === "Escape") { zerspringen(true); }
    else if (k === "Enter" && t && t.closest && t.closest(".mvw__weiter")) { return; }
    else if (!/^(ArrowLeft|ArrowRight|Home|Tab)$/.test(k)) { return; }
    if (k === "Tab") { return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (d) { schub(d); }
  }
  function anmelden() {
    window.addEventListener("wheel", rad, { passive: false, capture: true });
    window.addEventListener("touchstart", tStart, { passive: true, capture: true });
    window.addEventListener("touchmove", tZug, { passive: false, capture: true });
    window.addEventListener("keydown", taste, true);
    window.addEventListener("resize", groesse);
  }
  anmelden();

  /* ------------------------------------------------------------------ Zurück zur Wand
     Auf der Karte: ganz draußen (die ganze Übersicht im Bild, keine Schublade offen)
     weiter hochscrollen – ist genug zusammengekommen, kommt die Wand zurück. */
  var randZaehler = 0, randZeit = 0;
  function amAnfang() {
    if (aktiv) { return false; }
    var z = mv.zustand ? mv.zustand() : null;
    if (!z || z.offen || z.flug) { return false; }
    var heim = mv.heimZoom ? mv.heimZoom() : 0;
    return !!heim && mv.cam && mv.cam.z <= heim * 1.03;
  }
  window.addEventListener("wheel", function (e) {
    if (aktiv || e.deltaY >= 0 || e.ctrlKey || !e.target.closest || !e.target.closest("#mv-canvas")) { return; }
    if (!amAnfang()) { randZaehler = 0; return; }
    var jetzt = performance.now();
    if (jetzt - randZeit > 900) { randZaehler = 0; }
    randZeit = jetzt;
    var dy = -e.deltaY * (e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? window.innerHeight : 1));
    randZaehler += dy / 650;
    if (randZaehler >= 1) { randZaehler = 0; rueckkehr(); }
  }, { passive: true });

  function rueckkehr() {
    if (aktiv) { return; }
    aktiv = true;
    el.hidden = false;
    document.documentElement.classList.add("wand-an");
    var altW = cw, altH = ch;
    groesse();
    anmelden();
    sperreBis = zeit + 1.2;
    if (bruch && netz && altW === cw && altH === ch) {
      // die Scherben fliegen wieder zusammen (der Bruch läuft rückwärts)
      zieleAuffrischen();
      bruch.rueck = true;
      bruch.t = 1;
      var K = window.MudeKlang;
      if (K && K.bereit && K.bereit()) { try { K.klirr(0.6); } catch (e) { /* ohne Klang */ } }
    } else {
      bruch = null;
      zusammen();
    }
    last = 0;
    window.requestAnimationFrame(bild);
  }
  // Die Wand ist wieder ganz: die Risse heilen, die Karte dahinter ruht
  function zusammen() {
    bruch = null;
    el.classList.remove("mvw--bricht");
    rissZiel = 0;
    el.classList.remove("mvw--risse");
    if (mv.halt) { mv.halt(true); halt = true; }
    try { window.dispatchEvent(new CustomEvent("mude:wand-zurueck")); } catch (e) { /* alter Browser */ }
  }
  el.querySelector(".mvw__weiter").addEventListener("click", function () { zerspringen(true); });
  canvas.addEventListener("click", function () { if (!bruch) { rissZiel = Math.max(rissZiel, 0.35); window.setTimeout(function () { zerspringen(false); }, 260); } });

  /* ------------------------------------------------------------------ Schleife */
  function bild(now) {
    if (!aktiv) { return; }
    window.requestAnimationFrame(bild);
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    zeit += dt;
    if (!netz) { netzBauen(); }
    if (bruch) { zeichneBruch(dt); return; }
    riss += (rissZiel - riss) * (1 - Math.exp(-dt * 6));
    if (Math.abs(rissZiel - riss) < 0.0005) { riss = rissZiel; }
    zeichneGlas(true);
    zeichneErden(riss, false);
    zeichneRisse(riss);
    if (riss >= 0.985 && rissZiel >= 1) { zerspringen(false); }
  }
  groesse();
  window.requestAnimationFrame(bild);

  window.MUDE_WAND = {
    riss: function (x) { rissZiel = riss = clamp(+x || 0, 0, 1); return riss; },
    zerspringen: function () { zerspringen(false); },
    zurueck: function () { rueckkehr(); },
    zustand: function () { return { aktiv: aktiv, riss: +riss.toFixed(3), bruch: bruch ? +bruch.t.toFixed(3) : null }; }
  };
})();
