/* ==========================================================================
   Design V3 – lebendiger Hintergrund

   Ein festes Canvas hinter der Seite:
   - Sterne in mehreren Tiefen (wandern beim Scrollen verschieden schnell mit)
   - Sternschnuppen und Raketen mit Flamme und Rauchspur
   - Auf PC/Laptop statt der Raketen ab und zu ein echtes 3D-Raumschiff
     (js/schiff-3d.js mit Three.js, wird erst bei Bedarf nachgeladen).
     Die Raketen bleiben als Rückfall (Handy, schwacher PC, kein WebGL,
     „Bewegung reduzieren“, Einstellung „Glas aus“).
   - ECHTE GLASSTÜCKE: Splitter, Scheiben und lange Scherben mit Dicke. Sie
     drehen sich im Raum; gerechnet wird jede Fläche einzeln (Vorderseite,
     Schnittkanten), mit Lichtreflex, Spiegelung und heller Kante.
   - Auf der Startseite: Wenn das Logo umkippt (Ereignis „mude:slam“ aus
     js/start-v3.js), fliegen Glasstücke mit den Creatorn von unten herauf –
     Kanalbild, Name und Vorschaubilder ihrer Videos (js/creators.js).

   Mehr los ist mit body.page-start oder data-cosmos="rich".
   Spart Strom: läuft nur, solange der Tab sichtbar ist. Bei „Bewegung
   reduzieren“ wird einmal ein ruhiges Bild gezeichnet.
   ========================================================================== */

(function () {
  "use strict";

  if (!document.body || !document.body.classList.contains("v3")) { return; }

  var canvas = document.createElement("canvas");
  canvas.className = "cosmos-v3";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext("2d");
  if (!ctx) { return; }

  var body = document.body;
  var isStart = body.classList.contains("page-start");
  var rich = isStart || body.getAttribute("data-cosmos") === "rich";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;
  var W = 0, H = 0, DPR = 1;
  // Leistungs-Zentrale (js/leistung.js): Pixeldichte, Menge, Bildrate und Glas an/aus je Gerät.
  // Fehlt sie, läuft alles wie früher.
  var L = window.MUDE_LEISTUNG;
  var hgTor = L ? L.tor(L.cfg.fpsHg) : null;
  var glasAn = !L || L.neutral || L.cfg.glas !== false;
  var stars = [], glass = [], cards = [], meteors = [], rockets = [], smoke = [];
  var ship = null;
  var time = 0, last = 0, nextMeteor = 3, nextShip = 25 + Math.random() * 40;
  var nextRocket = rich ? 2.5 : 8 + Math.random() * 10;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ==========================================================================
     GLAS
     ========================================================================== */
  // Licht von links oben vorn; H ist die Mitte zwischen Licht und Blick
  var LX = -0.45, LY = -0.66, LZ = 0.6;
  var HX = LX, HY = LY, HZ = LZ + 1;
  (function () { var l = Math.hypot(HX, HY, HZ); HX /= l; HY /= l; HZ /= l; })();

  var TINTS = [
    { face: "150,215,255", edge: "214,242,255", side: "178,232,255" },  // Eisblau
    { face: "150,215,255", edge: "214,242,255", side: "178,232,255" },
    { face: "176,150,255", edge: "228,214,255", side: "200,180,255" },  // Kristallviolett – die Farbe der Spiegelwand
    { face: "126,132,255", edge: "206,210,255", side: "160,168,255" },  // Indigo (ebenfalls von der Spiegelwand)
    { face: "170,190,255", edge: "220,228,255", side: "190,205,255" },  // Violett
    { face: "255,120,110", edge: "255,200,195", side: "255,160,150" },  // Rot
    { face: "255,205,110", edge: "255,236,190", side: "255,220,150" }   // Gold
  ];

  // Doomsday-Look (Dezember, <html class="doomsday">, siehe js/doomsday.js): das Glas wird grün und silbern,
  // und einige Stücke zeigen Bilder der Welten – Bruchstücke des Multiversums.
  var DOOM = document.documentElement.classList.contains("doomsday");
  var DOOM_KANTE = { face: "93,252,155", edge: "200,255,224", side: "120,255,178" };
  if (DOOM) {
    TINTS = [
      DOOM_KANTE, DOOM_KANTE,
      { face: "40,190,110", edge: "170,255,205", side: "70,220,140" },    // tiefes Grün
      { face: "150,235,200", edge: "220,255,240", side: "180,245,215" },  // blasses Grün
      { face: "190,202,198", edge: "236,242,240", side: "205,214,211" }   // Silber
    ];
  }
  var DOOM_WELTEN = ["erde-616", "erde-199999", "erde-10005", "erde-1610", "erde-838", "erde-96283", "erde-928", "erde-811",
    "erde-2149", "erde-712", "erde-982", "erde-65", "erde-90214", "erde-807128", "erde-11", "erde-12", "erde-13", "erde-1048"];
  var doomBilder = {};
  function doomWelten() {
    if (!DOOM || !glasAn) { return; }
    var klein = W < 700 || (L && (L.gruppe === "handy" || L.gruppe === "schwach"));
    var anzahl = klein ? 4 : (rich ? 14 : 10);
    var namen = DOOM_WELTEN.slice().sort(function () { return Math.random() - 0.5; });
    // die mittelgroßen Stücke nehmen (die ganz großen bleiben reines Glas)
    var stuecke = glass.filter(function (g) { return g.size < 70; }).sort(function (a, b) { return b.size - a.size; }).slice(0, anzahl);
    stuecke.forEach(function (g, i) {
      var name = namen[i % namen.length];
      g.size = klein ? rnd(34, 52) : rnd(46, 88);
      g.th = Math.max(2, g.size * 0.07);
      g.tint = DOOM_KANTE;
      g.vrx *= 0.45; g.vry *= 0.45;      // langsam drehen
      g.d = rnd(0.35, 0.8);
      if (doomBilder[name]) { g.img = doomBilder[name]; return; }
      loadImg("assets/welten/klein/" + name + ".webp", function (im) { if (im) { doomBilder[name] = im; g.img = im; } });
    });
    glass.sort(function (p, q) { return p.d - q.d; });
  }

  function shape(kind) {
    var pts = [], i;
    if (kind === "pane") {
      // Scheibe: fast ein Rechteck, eine Ecke ist abgebrochen
      var w = rnd(0.75, 1), h = rnd(0.5, 0.95);
      pts = [[-w, -h * rnd(0.92, 1)], [w * rnd(0.55, 0.8), -h], [w, -h * rnd(0.35, 0.7)],
        [w * rnd(0.94, 1), h], [-w * rnd(0.9, 1), h * rnd(0.9, 1)]];
    } else if (kind === "sliver") {
      // lange Scherbe
      var l = 1, t = rnd(0.14, 0.26);
      pts = [[-l, rnd(-0.3, 0.3) * t], [rnd(-0.2, 0.3), -t], [l, rnd(-0.4, 0.4) * t], [rnd(-0.3, 0.2), t]];
    } else if (kind === "card") {
      // Karte für ein Bild: Rechteck mit einer abgeschlagenen Ecke
      var cw = 1, ch = 0.64;
      pts = [[-cw, -ch], [cw * 0.78, -ch], [cw, -ch * 0.52], [cw, ch], [-cw * 0.86, ch], [-cw, ch * 0.7]];
    } else {
      // Splitter: drei bis fünf Ecken, unregelmäßig
      var m = 3 + Math.floor(Math.random() * 3), off = Math.random() * TAU;
      for (i = 0; i < m; i++) {
        var a = off + (i / m) * TAU + rnd(-0.3, 0.3);
        pts.push([Math.cos(a) * rnd(0.55, 1), Math.sin(a) * rnd(0.55, 1)]);
      }
    }
    // Umlaufsinn merken (für die Außenseiten der Kanten) und den Rahmen
    var area = 0, bb = [9, 9, -9, -9];
    for (i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length];
      area += p[0] * q[1] - q[0] * p[1];
      bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]);
      bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]);
    }
    return { pts: pts, sign: area >= 0 ? 1 : -1, bb: bb };
  }

  function makeGlass(big) {
    var roll = Math.random();
    var kind = big ? (roll < 0.7 ? "pane" : "shard") : (roll < 0.5 ? "shard" : (roll < 0.82 ? "pane" : "sliver"));
    var s = shape(kind);
    var size = big ? rnd(70, rich ? 150 : 110) : (rich ? rnd(12, 56) : rnd(12, 44));
    var slow = big ? 0.35 : 1;
    return {
      kind: kind, pts: s.pts, sign: s.sign, bb: s.bb, size: size,
      th: Math.max(2, size * rnd(0.05, 0.11)),
      x: Math.random() * W, y: Math.random() * H * 2.5, d: big ? rnd(0.65, 1.05) : rnd(0.15, 0.75),
      rx: Math.random() * TAU, ry: Math.random() * TAU, rz: Math.random() * TAU,
      vrx: rnd(-0.5, 0.5) * slow * (rich ? 1 : 0.7), vry: rnd(-0.6, 0.6) * slow * (rich ? 1 : 0.7), vrz: rnd(-0.14, 0.14),
      vx: rnd(-7, 7), vy: rnd(-5, 5),
      tint: TINTS[Math.floor(Math.random() * TINTS.length)],
      alpha: big ? rnd(0.03, 0.06) : rnd(0.05, 0.11),
      img: null, vis: 1, show: 1
    };
  }

  var near = [], far = [];

  // Zeichnet ein Glasstück an (X, Y). Liefert nichts zurück.
  function drawGlass(g, X, Y) {
    var cX = Math.cos(g.rx), sX = Math.sin(g.rx), cY = Math.cos(g.ry), sY = Math.sin(g.ry), cZ = Math.cos(g.rz), sZ = Math.sin(g.rz);
    // Wohin die drei Achsen des Stücks auf dem Bildschirm zeigen
    var e1x = cY * cZ, e1y = cY * sZ;
    var e2x = sX * sY * cZ - cX * sZ, e2y = sX * sY * sZ + cX * cZ;
    var e3x = cX * sY * cZ + sX * sZ, e3y = cX * sY * sZ - sX * cZ, nz = cX * cY;
    var S = g.size, T = g.th / 2, front = nz >= 0 ? 1 : -1;
    var n = g.pts.length, i, tint = g.tint, vis = g.vis;
    if (vis <= 0.01) { return; }

    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (i = 0; i < n; i++) {
      var px = g.pts[i][0] * S, py = g.pts[i][1] * S;
      var bx = X + px * e1x + py * e2x, by = Y + px * e1y + py * e2y;
      var nx = bx + e3x * T * front, ny = by + e3y * T * front;
      near[i] = nx; near[i + 16] = ny;
      far[i] = bx - e3x * T * front; far[i + 16] = by - e3y * T * front;
      if (nx < minX) { minX = nx; } if (nx > maxX) { maxX = nx; }
      if (ny < minY) { minY = ny; } if (ny > maxY) { maxY = ny; }
    }

    // Blickrichtung der Vorderseite und ihr Glanz
    var Nx = e3x * front, Ny = e3y * front, Nz = Math.abs(nz);
    var spec = Math.pow(Math.max(0, Nx * HX + Ny * HY + Nz * HZ), 46);
    var graze = 1 - Nz;

    // 1. Schnittkanten (die Dicke des Glases) – nur die, die zu uns zeigen
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n;
      var dx = g.pts[j][0] - g.pts[i][0], dy = g.pts[j][1] - g.pts[i][1];
      var len = Math.hypot(dx, dy) || 1;
      var a = (dy / len) * g.sign, b = (-dx / len) * g.sign;
      var sz = -a * sY + b * sX * cY;
      if (sz <= 0.02) { continue; }
      var wx = (a * cY + b * sX * sY) * cZ - b * cX * sZ, wy = (a * cY + b * sX * sY) * sZ + b * cX * cZ;
      var lum = Math.max(0, wx * LX + wy * LY + sz * LZ);
      ctx.beginPath();
      ctx.moveTo(near[i], near[i + 16]);
      ctx.lineTo(near[j], near[j + 16]);
      ctx.lineTo(far[j], far[j + 16]);
      ctx.lineTo(far[i], far[i + 16]);
      ctx.closePath();
      ctx.fillStyle = "rgba(" + tint.side + "," + ((0.16 + lum * 0.6) * vis).toFixed(3) + ")";
      ctx.fill();
    }

    // 2. Vorderseite
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      if (i === 0) { ctx.moveTo(near[i], near[i + 16]); } else { ctx.lineTo(near[i], near[i + 16]); }
    }
    ctx.closePath();

    if (g.img) {
      // Bild auf dem Glas: wird mit dem Stück gedreht (von hinten nicht spiegelverkehrt)
      ctx.save();
      ctx.clip();
      var cxp = X + e3x * T * front, cyp = Y + e3y * T * front;
      ctx.setTransform(DPR * S * e1x * front, DPR * S * e1y * front, DPR * S * e2x, DPR * S * e2y, DPR * cxp, DPR * cyp);
      var u0 = front > 0 ? g.bb[0] : -g.bb[2];
      ctx.globalAlpha = (front > 0 ? 0.96 : 0.5) * vis * (0.55 + 0.45 * Nz);
      ctx.drawImage(g.img, u0, g.bb[1], g.bb[2] - g.bb[0], g.bb[3] - g.bb[1]);
      ctx.globalAlpha = 1;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.restore();
      ctx.beginPath();
      for (i = 0; i < n; i++) {
        if (i === 0) { ctx.moveTo(near[i], near[i + 16]); } else { ctx.lineTo(near[i], near[i + 16]); }
      }
      ctx.closePath();
    }

    var base = (g.img ? 0.03 : g.alpha) + graze * graze * 0.3;
    var lg = ctx.createLinearGradient(minX, minY, maxX, maxY);
    lg.addColorStop(0, "rgba(" + tint.edge + "," + ((base * 2.4 + spec * 0.5) * vis).toFixed(3) + ")");
    lg.addColorStop(0.42, "rgba(" + tint.face + "," + (base * 0.45 * vis).toFixed(3) + ")");
    lg.addColorStop(1, "rgba(" + tint.face + "," + ((base * 1.5 + spec * 0.25) * vis).toFixed(3) + ")");
    ctx.fillStyle = lg;
    ctx.fill();

    // 3. Spiegelung: ein heller Streifen, der beim Drehen über das Glas wandert
    if (S > 24) {
      var pos = (Nx * 1.25 + Ny * 0.7) * S * 1.6, bw = S * 0.42;
      var mx = (minX + maxX) / 2 + 0.86 * pos, my = (minY + maxY) / 2 + 0.51 * pos;
      var bg = ctx.createLinearGradient(mx - 0.86 * bw, my - 0.51 * bw, mx + 0.86 * bw, my + 0.51 * bw);
      var ba = (0.07 + spec * 0.4 + (g.img ? 0.05 : 0)) * vis;
      bg.addColorStop(0, "rgba(255,255,255,0)");
      bg.addColorStop(0.45, "rgba(255,255,255," + ba.toFixed(3) + ")");
      bg.addColorStop(0.55, "rgba(255,255,255," + (ba * 0.6).toFixed(3) + ")");
      bg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = bg;
      ctx.fill();
    }

    // 4. Helle Kante
    ctx.lineWidth = S > 60 ? 1.5 : 1;
    ctx.strokeStyle = "rgba(" + tint.edge + "," + (Math.min(1, 0.3 + graze * 0.4 + spec * 0.6) * vis).toFixed(3) + ")";
    ctx.stroke();
  }

  /* ==========================================================================
     CREATOR-SPLITTER (nur Startseite)
     ========================================================================== */
  var cardsReady = false, cardsLaunched = false, cardImgs = [];

  function loadImg(src, done) {
    var im = new Image();
    im.onload = function () { done(im); };
    im.onerror = function () { done(null); };
    im.src = src;
  }

  function coverDraw(c, im, w, h) {
    var s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    c.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  // Weltbilder: das ganze Bild, nichts abgeschnitten (dunkler Rand, wenn das Seitenverhältnis nicht passt)
  function containDraw(c, im, w, h) {
    var s = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    c.fillStyle = "#05060c";
    c.fillRect(0, 0, w, h);
    c.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function labelBar(c, w, h, name, sub) {
    var g = c.createLinearGradient(0, h * 0.5, 0, h);
    g.addColorStop(0, "rgba(4,5,12,0)");
    g.addColorStop(1, "rgba(4,5,12,0.92)");
    c.fillStyle = g;
    c.fillRect(0, h * 0.5, w, h * 0.5);
    c.textBaseline = "alphabetic";
    c.fillStyle = "#fbbf24";
    c.font = "600 " + Math.round(h * 0.075) + "px Barlow, Arial, sans-serif";
    if (sub) { c.fillText(sub, w * 0.06, h * 0.8); }
    c.fillStyle = "#fff";
    c.font = Math.round(h * 0.15) + "px Bangers, Anton, Impact, sans-serif";
    c.fillText(name, w * 0.06, h * 0.94, w * 0.88);
  }

  function makeCardCanvas(draw) {
    var c = document.createElement("canvas");
    c.width = 400; c.height = 256;
    var x = c.getContext("2d");
    x.fillStyle = "#0b1230";
    x.fillRect(0, 0, 400, 256);
    draw(x, 400, 256);
    return c;
  }

  function prepareCards() {
    if (!isStart || cardsReady) { return; }
    cardsReady = true;
    var data = window.MUDE_CREATORS || { liste: [], fuellung: 1 };
    var jobs = [];

    data.liste.forEach(function (cr) {
      if (cr.avatar) {
        jobs.push({ src: cr.avatar, creator: true, avatar: true, make: function (im) {
          return makeCardCanvas(function (x, w, h) {
            var g = x.createLinearGradient(0, 0, w, h);
            g.addColorStop(0, "#1e3a8a"); g.addColorStop(1, "#0a0f26");
            x.fillStyle = g; x.fillRect(0, 0, w, h);
            x.save();
            x.beginPath(); x.arc(w * 0.26, h * 0.42, h * 0.3, 0, TAU); x.closePath(); x.clip();
            x.drawImage(im, w * 0.26 - h * 0.3, h * 0.42 - h * 0.3, h * 0.6, h * 0.6);
            x.restore();
            x.lineWidth = 5; x.strokeStyle = "#7dd3fc";
            x.beginPath(); x.arc(w * 0.26, h * 0.42, h * 0.3, 0, TAU); x.stroke();
            x.fillStyle = "#fbbf24";
            x.font = "600 19px Barlow, Arial, sans-serif";
            x.fillText("CREATOR", w * 0.5, h * 0.3);
            x.fillStyle = "#fff";
            x.font = "44px Bangers, Anton, Impact, sans-serif";
            x.fillText(cr.name, w * 0.5, h * 0.5, w * 0.46);
            x.fillStyle = "#aab6d6";
            x.font = "600 18px Barlow, Arial, sans-serif";
            if (cr.alias) { x.fillText(cr.alias, w * 0.5, h * 0.62, w * 0.46); }
            if (cr.rolle) { x.fillText(cr.rolle, w * 0.5, h * 0.74, w * 0.46); }
          });
        } });
      }
    });

    // Videos der Creator: nur die mit Marvel-Bezug, dazu höchstens eins von
    // Bastis eigenen Videos (js/creators.js → splitterVideos)
    // höchstens 2 Video-Vorschaubilder pro Besuch (Wunsch vom 03.12.2026)
    var videos = (data.splitterVideos ? data.splitterVideos() : []).sort(function () { return Math.random() - 0.5; }).slice(0, 2);
    videos.forEach(function (v) {
      var cr = v.creator;
      jobs.push({ src: "https://i.ytimg.com/vi/" + v.id + "/mqdefault.jpg", creator: true, make: function (im) {
        return makeCardCanvas(function (x, w, h) {
          coverDraw(x, im, w, h);
          labelBar(x, w, h, cr.name, "VIDEO");
          // kleines Abspiel-Zeichen
          x.fillStyle = "rgba(226,35,26,0.92)";
          x.beginPath(); x.arc(w * 0.88, h * 0.16, h * 0.09, 0, TAU); x.fill();
          x.fillStyle = "#fff";
          x.beginPath(); x.moveTo(w * 0.868, h * 0.115); x.lineTo(w * 0.9, h * 0.16); x.lineTo(w * 0.868, h * 0.205); x.closePath(); x.fill();
        });
      } });
    });

    // Füllung: Bilder aus dem Multiversum (js/welten-bilder.js, jedes Mal
    // andere), dazu die Comic-Panels – alles Marvel
    var Art = window.MVDComicArt;
    var fillN = Math.max(6, Math.round((jobs.length * (data.fuellung || 0)) / Math.max(0.05, 1 - (data.fuellung || 0))));
    var WB = window.MUDE_WELTBILDER;
    var welten = WB && WB.zufall ? WB.zufall(fillN) : [];
    // dazu freie Marvel-Logos und Strand/Wüste aus V1 (assets/splitter/)
    var extras = ["logo-1", "logo-2", "logo-3", "logo-4", "logo-5", "logo-6", "logo-7", "logo-8", "strand-1", "strand-3", "wueste-1"]
      .sort(function () { return Math.random() - 0.5; }).slice(0, 3);
    extras.forEach(function (n) {
      jobs.push({ src: "assets/splitter/" + n + ".webp", creator: false, make: function (im) {
        return makeCardCanvas(function (x, w, h) { coverDraw(x, im, w, h); });
      } });
    });
    // Echte Comic-Panels (js/comic-art.js → bilder) vor den gemalten – jedes nur einmal, bunt gemischt
    var comics = (Art && Art.bilder ? Art.bilder.slice() : []).sort(function () { return Math.random() - 0.5; });
    for (var f = 0; f < fillN; f++) {
      if (welten.length && f % 3 !== 2) {
        (function (b) {
          jobs.push({ src: WB.mittel ? WB.mittel(b) : (WB.klein ? WB.klein(b) : WB.datei(b)), creator: false, make: function (im) {
            return makeCardCanvas(function (x, w, h) {
              containDraw(x, im, w, h);
              labelBar(x, w, h, WB.titel(b), "MULTIVERSUM");
            });
          } });
        })(welten.pop());
      } else if (comics.length) {
        jobs.push({ src: comics.pop(), creator: false, make: function (im) {
          return makeCardCanvas(function (x, w, h) { coverDraw(x, im, w, h); });
        } });
      } else if (Art) {
        (function (seed) {
          cardImgs.push({ creator: false, canvas: makeCardCanvas(function (x, w, h) {
            try { Art.paint(x, 0, (h - w) / 2, w, Art.rng(seed)); } catch (e) { /* bleibt dunkel */ }
          }) });
        })((Math.random() * 4294967296) >>> 0);
      }
    }

    var open = jobs.length;
    if (!open) { return; }
    jobs.forEach(function (job) {
      loadImg(job.src, function (im) {
        if (im) {
          try { cardImgs.push({ creator: job.creator, avatar: !!job.avatar, canvas: job.make(im) }); } catch (e) { /* Bild lässt sich nicht zeichnen */ }
        }
        open--;
        if (open === 0 && cardsLaunched) { launchCards(true); }
      });
    });
  }

  function buildCards() {
    // Creator zuerst, dann die Füllung – und nicht mehr, als gut aussieht
    var max = Math.max(7, Math.min(16, Math.round(W / 105)));
    // Reihenfolge: erst die Kanalbilder aller Creator, dann ihre Videos bunt gemischt,
    // dann die Füllung – so kommt bei wenig Platz jeder Creator vor.
    var vids = cardImgs.filter(function (c) { return c.creator && !c.avatar; });
    vids.sort(function () { return Math.random() - 0.5; });
    var fill = cardImgs.filter(function (c) { return !c.creator; });
    fill.sort(function () { return Math.random() - 0.5; });
    // Etwa ein Drittel der Splitter zeigt Bilder aus dem Multiversum und Comics
    var keep = Math.min(fill.length, Math.max(3, Math.round(max * 0.35)));
    var list = cardImgs.filter(function (c) { return c.avatar; }).concat(vids).slice(0, max - keep).concat(fill.slice(0, keep)).slice(0, max);
    cards = list.map(function (c, i) {
      var s = shape("card");
      var size = (W < 700 ? rnd(40, 62) : rnd(58, 104)) * (i === 0 ? 1.15 : 1);
      return {
        kind: "card", pts: s.pts, sign: s.sign, bb: s.bb, size: size, th: Math.max(3, size * 0.07),
        x: 0, y: 0, d: rnd(0.35, 0.8), tx: 0, ty: 0,
        rx: rnd(-0.5, 0.5), ry: rnd(-0.6, 0.6), rz: rnd(-0.4, 0.4),
        vrx: rnd(-0.22, 0.22), vry: rnd(-0.3, 0.3), vrz: rnd(-0.08, 0.08),
        vx: rnd(-4, 4), vy: rnd(-3, 3), tint: TINTS[0], alpha: 0.04,
        img: c.canvas, vis: 0, show: 0, fly: 0, spin: 0
      };
    });
  }

  function launchCards(instant) {
    cardsLaunched = true;
    if (!cardImgs.length) { return; }
    if (cards.length !== Math.min(cardImgs.length, Math.max(7, Math.min(16, Math.round(W / 105))))) { buildCards(); }
    var sy = window.scrollY || 0;
    var cols = Math.max(3, Math.round(Math.sqrt(cards.length * (W / Math.max(1, H)))));
    cards.forEach(function (g, i) {
      // lose im Raster verteilt, damit sie sich nicht alle überdecken
      var col = i % cols, row = Math.floor(i / cols), rows = Math.ceil(cards.length / cols);
      var tx = ((col + 0.5 + rnd(-0.32, 0.32)) / cols) * W;
      var ty = ((row + 0.5 + rnd(-0.3, 0.3)) / rows) * H * 0.86 + H * 0.07;
      g.tx = tx;
      g.ty = ty + sy * g.d * 0.6;
      g.show = 1;
      if (instant) {
        g.x = tx; g.y = g.ty; g.fly = 0; g.vis = Math.max(g.vis, 0.01);
      } else {
        g.x = W / 2 + (tx - W / 2) * rnd(0.2, 0.6);
        g.y = H + rnd(80, 420) + sy * g.d * 0.6;
        g.fly = 1;
        g.spin = rnd(4, 9) * (Math.random() < 0.5 ? -1 : 1);
        g.vis = 1;
      }
    });
  }

  function hideCards() {
    cardsLaunched = false;
    cards.forEach(function (g) { g.show = 0; if (window.MUDE_HIMMEL_ZU) { g.vis = 0; } });   // verdeckt (Film läuft): gleich weg, nicht erst danach ausblenden
  }

  if (isStart) {
    window.addEventListener("mude:slam", function (e) { launchCards(!!(e.detail && e.detail.instant)); });
    window.addEventListener("mude:reset", hideCards);
  }

  /* ==========================================================================
     AUFBAU
     ========================================================================== */
  function build() {
    DPR = L ? L.dprHg(2) : Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    var dens = L ? L.dichte() : 1;
    var count = Math.round((W * H) / (rich ? 4200 : 5200) * dens);
    stars = [];
    for (var i = 0; i < count; i++) {
      var depth = Math.random();
      stars.push({
        x: Math.random() * W, y: Math.random() * H * 3, d: depth,
        s: depth > 0.92 ? rnd(1.4, 2.2) : rnd(0.5, 1.3),
        f: "rgb(" + (Math.random() < 0.08 ? "253,230,138" : (Math.random() < 0.25 ? "186,230,253" : "255,255,255")) + ")",
        tw: rnd(0.6, 2.4), ph: Math.random() * TAU
      });
    }
    // nach Farbe sortiert: beim Zeichnen wird die Farbe nur beim Wechsel gesetzt
    stars.sort(function (p, q) { return p.f < q.f ? -1 : (p.f > q.f ? 1 : 0); });

    glass = [];
    var n = glasAn ? Math.round((rich ? Math.max(12, Math.round(W / 72)) : Math.max(7, Math.round(W / 150))) * dens) : 0;
    for (var k = 0; k < n; k++) { glass.push(makeGlass(false)); }
    var bigN = glasAn ? Math.max(dens >= 0.5 ? 1 : 0, Math.round((rich ? Math.max(3, Math.round(W / 380)) : Math.max(1, Math.round(W / 800))) * dens)) : 0;
    for (var b = 0; b < bigN; b++) { glass.push(makeGlass(true)); }
    glass.sort(function (p, q) { return p.d - q.d; });
    doomWelten();

    if (isStart && cardsLaunched) { cards = []; launchCards(true); }
  }

  /* ---------------------------------------------------------------- Raketen */
  function spawnRocket() {
    // Start und Ziel außerhalb des Bildes, dazwischen ein weicher Bogen
    var side = Math.floor(Math.random() * 4);
    var m = 80;
    var p0, p2;
    if (side === 0) { p0 = [-m, rnd(H * 0.15, H * 0.9)]; p2 = [W + m, rnd(-H * 0.1, H * 0.7)]; }
    else if (side === 1) { p0 = [W + m, rnd(H * 0.15, H * 0.9)]; p2 = [-m, rnd(-H * 0.1, H * 0.7)]; }
    else if (side === 2) { p0 = [rnd(W * 0.1, W * 0.9), H + m]; p2 = [rnd(-W * 0.2, W * 1.2), -m]; }
    else { p0 = [rnd(W * 0.05, W * 0.4), H + m]; p2 = [W + m, rnd(H * 0.05, H * 0.5)]; }
    var p1 = [(p0[0] + p2[0]) / 2 + rnd(-W, W) * 0.3, (p0[1] + p2[1]) / 2 + rnd(-H, H) * 0.35];
    var len = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * 1.15;
    var roll = Math.random();
    var kind = roll < 0.04 ? "gold" : (roll < 0.4 ? "mude" : "classic");
    var scale = rich ? rnd(0.7, 1.6) : rnd(0.55, 1.05);
    rockets.push({
      p0: p0, p1: p1, p2: p2, t: 0, dur: len / rnd(150, 270),
      kind: kind, scale: scale, puff: 0, wob: Math.random() * TAU
    });
  }

  function bez(r, t) {
    var u = 1 - t;
    return [
      u * u * r.p0[0] + 2 * u * t * r.p1[0] + t * t * r.p2[0],
      u * u * r.p0[1] + 2 * u * t * r.p1[1] + t * t * r.p2[1]
    ];
  }

  function drawRocket(r, x, y, ang) {
    var s = r.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(s, s);

    // Flamme
    var fl = 16 + Math.random() * 12;
    var fg = ctx.createLinearGradient(-14, 0, -14 - fl, 0);
    fg.addColorStop(0, "rgba(255,255,255,0.95)");
    fg.addColorStop(0.25, "rgba(253,224,71,0.9)");
    fg.addColorStop(0.6, "rgba(249,115,22,0.6)");
    fg.addColorStop(1, "rgba(239,68,68,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-13, -4);
    ctx.quadraticCurveTo(-14 - fl * 0.6, -2.5 - Math.random() * 1.5, -14 - fl, 0);
    ctx.quadraticCurveTo(-14 - fl * 0.6, 2.5 + Math.random() * 1.5, -13, 4);
    ctx.closePath();
    ctx.fill();

    var bodyA, bodyB, nose, fin;
    if (r.kind === "gold") { bodyA = "#fde68a"; bodyB = "#b45309"; nose = "#fbbf24"; fin = "#92400e"; }
    else if (r.kind === "mude") { bodyA = "#f87171"; bodyB = "#991b1b"; nose = "#ffffff"; fin = "#e2e8f0"; }
    else { bodyA = "#f8fafc"; bodyB = "#94a3b8"; nose = "#e2231a"; fin = "#e2231a"; }

    // Flossen
    ctx.fillStyle = fin;
    ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-15, -11); ctx.lineTo(-13, -4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-15, 11); ctx.lineTo(-13, 4); ctx.closePath(); ctx.fill();

    // Rumpf
    var bg = ctx.createLinearGradient(0, -6, 0, 6);
    bg.addColorStop(0, bodyA);
    bg.addColorStop(1, bodyB);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(10, -5.5);
    ctx.quadraticCurveTo(22, -3, 25, 0);
    ctx.quadraticCurveTo(22, 3, 10, 5.5);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();

    // Spitze
    ctx.fillStyle = nose;
    ctx.beginPath();
    ctx.moveTo(15, -4.6);
    ctx.quadraticCurveTo(22, -3, 25, 0);
    ctx.quadraticCurveTo(22, 3, 15, 4.6);
    ctx.closePath();
    ctx.fill();

    // Streifen und Fenster
    if (r.kind === "mude") {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(-9, -5.2, 2.2, 10.4);
      if (s > 1.15) {
        ctx.font = "700 5px Anton, Impact, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("MUDE", -1.5, 0.3);
      }
    }
    ctx.fillStyle = "rgba(15,23,42,0.9)";
    ctx.beginPath(); ctx.arc(7, 0, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(125,211,252,0.95)";
    ctx.beginPath(); ctx.arc(7, 0, 2.3, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.arc(6.2, -0.9, 0.8, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Weicher runder Fleck: Deckkraft 1 in der Mitte, 0 am Rand (je Farbe einmal gezeichnet)
  var rauchBilder = {};
  function rauchSprite(c) {
    var sp = rauchBilder[c];
    if (!sp) {
      sp = document.createElement("canvas");
      sp.width = sp.height = 64;
      var x = sp.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(" + c + ",1)");
      g.addColorStop(1, "rgba(" + c + ",0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      rauchBilder[c] = sp;
    }
    return sp;
  }

  function updateRockets(dt) {
    nextRocket -= dt;
    if (nextRocket <= 0 && !raketenAus && rockets.length < (rich ? 3 : 1)) {
      spawnRocket();
      nextRocket = rich ? rnd(4, 9) : rnd(18, 45);
    }

    // Rauch zuerst, damit die Rakete darüber liegt
    for (var i = smoke.length - 1; i >= 0; i--) {
      var p = smoke[i];
      p.life += dt;
      if (p.life >= p.max) { smoke.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.g * dt;
      // ein fertiger weicher Fleck (Sprite) statt einem neuen Farbverlauf je Rauchwölkchen und Bild
      ctx.globalAlpha = (1 - p.life / p.max) * p.a;
      ctx.drawImage(rauchSprite(p.c), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;

    for (var k = rockets.length - 1; k >= 0; k--) {
      var r = rockets[k];
      r.t += dt / r.dur;
      if (r.t >= 1) { rockets.splice(k, 1); continue; }
      var pos = bez(r, r.t), ahead = bez(r, Math.min(1, r.t + 0.01));
      var ang = Math.atan2(ahead[1] - pos[1], ahead[0] - pos[0]);
      var wob = Math.sin(time * 6 + r.wob) * 0.04;
      // Rauchwölkchen hinter dem Heck
      r.puff -= dt;
      if (r.puff <= 0 && smoke.length < Math.round(260 * (L ? L.dichte() : 1))) {
        r.puff = 0.028;
        var bx = pos[0] - Math.cos(ang) * 20 * r.scale, by = pos[1] - Math.sin(ang) * 20 * r.scale;
        smoke.push({
          x: bx + rnd(-2, 2), y: by + rnd(-2, 2), vx: rnd(-8, 8), vy: rnd(-8, 8),
          r: 3 * r.scale, g: rnd(10, 22) * r.scale, life: 0, max: rnd(0.9, 1.7),
          a: r.kind === "gold" ? 0.3 : 0.2, c: r.kind === "gold" ? "253,230,138" : "203,213,225"
        });
      }
      drawRocket(r, pos[0], pos[1], ang + wob);
    }
  }

  /* ------------------------------------------------- 3D-Raumschiff (Three.js) */
  // Auf PC/Laptop fliegt statt der flachen Raketen ab und zu ein echtes 3D-Schiff vorbei.
  // three.min.js und js/schiff-3d.js werden erst geladen, wenn die Seite fertig ist.
  var raketenAus = false, schiff3d = null, schiff3dVersucht = false;
  function schiff3dErlaubt() {
    if (reduced || !glasAn || window.innerWidth < 700) { return false; }
    if (L && !L.neutral && (L.gruppe === "handy" || L.gruppe === "schwach" || L.dichte() < 0.5)) { return false; }
    try {
      var c = document.createElement("canvas");
      if (!(c.getContext("webgl2") || c.getContext("webgl"))) { return false; }
    } catch (e) { return false; }
    return true;
  }
  function skriptLaden(src, test, fertig) {
    if (test()) { fertig(true); return; }
    var da = document.querySelector('script[src^="' + src.split("?")[0] + '"]'), s = da;
    if (!s) { s = document.createElement("script"); s.src = src; s.async = true; document.head.appendChild(s); }
    s.addEventListener("load", function () { fertig(test()); });
    s.addEventListener("error", function () { fertig(false); });
    // war das Skript schon da und ist längst geladen, kommt kein „load“ mehr
    if (da) { window.setTimeout(function () { if (test()) { fertig(true); } }, 1500); }
  }
  function schiff3dVersuch() {
    if (schiff3dVersucht || !schiff3dErlaubt()) { return; }
    schiff3dVersucht = true;
    raketenAus = true;                      // während des Ladens keine Raketen, sonst flögen beide gleichzeitig
    var erledigt = false;
    function aufgeben() { if (!erledigt) { erledigt = true; } raketenAus = false; schiff3d = null; }
    skriptLaden("js/vendor/three.min.js", function () { return !!window.THREE; }, function (ok) {
      if (!ok) { aufgeben(); return; }
      skriptLaden("js/schiff-3d.js?v=k1223e", function () { return !!window.MUDE_SCHIFF3D; }, function (ok2) {
        if (!ok2 || erledigt) { if (!ok2) { aufgeben(); } return; }
        erledigt = true;
        try { schiff3d = window.MUDE_SCHIFF3D.start({ rich: rich, fehler: function () { raketenAus = false; schiff3d = null; } }); }
        catch (e) { schiff3d = null; }
        if (!schiff3d) { raketenAus = false; }
        window.MUDE_SCHIFF3D.instanz = schiff3d;
      });
    });
  }
  function schiff3dPlanen() {
    var los = function () { window.setTimeout(schiff3dVersuch, 1200); };
    if (document.readyState === "complete") { los(); } else { window.addEventListener("load", los); }
  }

  /* --------------------------------------------------------------- Zeichnen */
  function moveGlass(g, dt, sy) {
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.rx += g.vrx * dt;
    g.ry += g.vry * dt;
    g.rz += g.vrz * dt;
    if (g.x < -220) { g.x = W + 220; }
    if (g.x > W + 220) { g.x = -220; }
    var gy = (g.y - sy * g.d * 0.6) % (H * 2.5);
    if (gy < -260) { gy += H * 2.5; }
    return gy;
  }

  function draw(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var sy = window.scrollY || 0;

    // Sterne (nach Farbe sortiert: die Farbe wird nur beim Wechsel gesetzt, die Helligkeit über globalAlpha –
    // so entstehen keine hundert Farb-Texte pro Bild mehr)
    var farbe = "";
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var y = (s.y - sy * (0.05 + s.d * 0.25)) % (H * 3);
      if (y < 0) { y += H * 3; }
      if (y > H) { continue; }
      var a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.tw + s.ph));
      if (s.f !== farbe) { ctx.fillStyle = s.f; farbe = s.f; }
      ctx.globalAlpha = a * (0.4 + s.d * 0.6);
      ctx.fillRect(s.x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // Sternschnuppen
    nextMeteor -= dt;
    if (nextMeteor <= 0) {
      nextMeteor = rich ? rnd(2.5, 7) : rnd(4, 10);
      var ang = rnd(0.35, 0.75);
      meteors.push({ x: rnd(W * 0.1, W * 1.1), y: rnd(-40, H * 0.4), vx: -Math.cos(ang) * rnd(500, 800), vy: Math.sin(ang) * rnd(500, 800), life: 0 });
    }
    for (var m = meteors.length - 1; m >= 0; m--) {
      var me = meteors[m];
      me.life += dt;
      me.x += me.vx * dt;
      me.y += me.vy * dt;
      if (me.life > 1.4) { meteors.splice(m, 1); continue; }
      var fade = Math.min(1, me.life * 5) * Math.max(0, 1 - me.life / 1.4);
      var gr = ctx.createLinearGradient(me.x, me.y, me.x - me.vx * 0.12, me.y - me.vy * 0.12);
      gr.addColorStop(0, "rgba(240,249,255," + fade.toFixed(3) + ")");
      gr.addColorStop(1, "rgba(125,211,252,0)");
      ctx.strokeStyle = gr;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(me.x, me.y);
      ctx.lineTo(me.x - me.vx * 0.12, me.y - me.vy * 0.12);
      ctx.stroke();
    }

    // Glasstücke (hinten zuerst)
    ctx.lineJoin = "round";
    for (var k = 0; k < glass.length; k++) {
      var g = glass[k];
      var gy = moveGlass(g, dt, sy);
      if (gy > H + 260) { continue; }
      drawGlass(g, g.x, gy);
    }

    // Creator-Splitter
    for (var c = 0; c < cards.length; c++) {
      var cd = cards[c];
      cd.vis += (cd.show - cd.vis) * (1 - Math.exp(-dt * 3));
      if (cd.vis < 0.01 && cd.show === 0) { continue; }
      if (cd.fly > 0) {
        // Herauffliegen: schnell los, weich ankommen, dabei austrudeln
        var kf = 1 - Math.exp(-dt * 2.4);
        cd.x += (cd.tx - cd.x) * kf;
        cd.y += (cd.ty - cd.y) * kf;
        cd.fly = Math.max(0, cd.fly - dt * 0.55);
        cd.rx += cd.spin * cd.fly * dt;
        cd.ry += cd.spin * 0.7 * cd.fly * dt;
      } else {
        // Ruhig schweben und hin und her pendeln, damit das Bild lesbar bleibt
        cd.x += cd.vx * dt;
        cd.y += cd.vy * dt;
        if (cd.x < -160) { cd.x = W + 160; }
        if (cd.x > W + 160) { cd.x = -160; }
        cd.rx += (Math.sin(time * 0.31 + c) * 0.5 - cd.rx) * (1 - Math.exp(-dt * 1.2));
        cd.ry += (Math.sin(time * 0.23 + c * 1.7) * 0.75 - cd.ry) * (1 - Math.exp(-dt * 1.2));
        cd.rz += (Math.sin(time * 0.17 + c * 0.6) * 0.3 - cd.rz) * (1 - Math.exp(-dt * 1.2));
      }
      var cy = (cd.y - sy * cd.d * 0.6) % (H * 2.5);
      if (cy < -300) { cy += H * 2.5; }
      if (cy > H + 500) { continue; }
      drawGlass(cd, cd.x, cy);
    }

    if (!reduced && glasAn) { updateRockets(dt); }

    // Easter Egg: das kleine rote MUDE-Schiff
    nextShip -= dt;
    if (!ship && nextShip <= 0) {
      var dir = Math.random() < 0.5 ? 1 : -1;
      ship = { x: dir > 0 ? -40 : W + 40, y: rnd(H * 0.2, H * 0.8), vx: dir * rnd(60, 110), t: 0 };
      nextShip = rnd(60, 140);
    }
    if (ship) {
      ship.t += dt;
      ship.x += ship.vx * dt;
      var bob = Math.sin(ship.t * 2) * 4;
      ctx.save();
      ctx.translate(ship.x, ship.y + bob);
      if (ship.vx < 0) { ctx.scale(-1, 1); }
      ctx.fillStyle = "rgba(251,146,60,0.75)";
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.lineTo(-18 - Math.random() * 6, 0);
      ctx.lineTo(-11, 2);
      ctx.fill();
      ctx.fillStyle = "#e2231a";
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-10, -5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(1, -1.5, 4, 3);
      ctx.restore();
      if (ship.x < -60 || ship.x > W + 60) { ship = null; }
    }
  }

  function frame(now) {
    // MUDE_HIMMEL_ZU: Eine Szene deckt den Himmel gerade ganz zu (Community-Seite, Anflug auf die Erde)
    if (document.hidden || window.MUDE_HIMMEL_ZU) { last = 0; window.requestAnimationFrame(frame); return; }
    // Der Hintergrund bewegt sich langsam: nur im eigenen, niedrigeren Takt zeichnen (Einstellung „fpsHg“)
    if (hgTor && !hgTor(now)) { window.requestAnimationFrame(frame); return; }
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    draw(dt);
    window.requestAnimationFrame(frame);
  }

  var timer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      // Handy: Die Adressleiste ändert nur die Höhe – dann nur die Fläche anpassen,
      // nicht alle Sterne und Glasstücke neu verteilen.
      if (window.innerWidth === W && Math.abs(window.innerHeight - H) < 160) {
        H = window.innerHeight;
        canvas.height = Math.round(H * DPR);
        canvas.style.height = H + "px";
      } else {
        build();
      }
      if (reduced) { draw(0); }
    }, 200);
  });

  build();
  // Die Leistungs-Zentrale hat eine Einstellung geändert (Dashboard, Server, Gerätegruppe): Bildrate, Glas, Pixeldichte und Menge nachziehen.
  // Die Stufen des Reglers lassen den Hintergrund in Ruhe – ihn jedes Mal neu zu verteilen, würde man sehen.
  if (L) {
    var gemerkt = { fps: L.cfg.fpsHg, glas: glasAn, dpr: DPR, dens: L.dichte() };
    L.onAenderung(function (l, grund) {
      if (grund === "stufe" || grund === "akku") { return; }
      if (L.cfg.fpsHg !== gemerkt.fps) { gemerkt.fps = L.cfg.fpsHg; hgTor = L.tor(gemerkt.fps); }
      var neuGlas = L.neutral || L.cfg.glas !== false, d = L.dprHg(2), dn = L.dichte();
      if (neuGlas !== gemerkt.glas || Math.abs(d - gemerkt.dpr) > 0.01 || Math.abs(dn - gemerkt.dens) > 0.04) {
        glasAn = neuGlas; gemerkt.glas = neuGlas; gemerkt.dpr = d; gemerkt.dens = dn;
        if (schiff3d) { if (glasAn) { schiff3d.an(); } else { schiff3d.aus(); } }
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { build(); if (reduced) { draw(0); } }, 120);
      }
    });
  }
  if (isStart) {
    // Bilder erst laden, wenn die Schriften da sind (für die Namen auf den Karten)
    var go = function () { prepareCards(); };
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load("44px Bangers"), document.fonts.load("600 18px Barlow")]).then(go, go);
    } else { go(); }
  }
  if (reduced) {
    draw(0);
    window.addEventListener("scroll", function () { draw(0); }, { passive: true });
  } else {
    window.requestAnimationFrame(frame);
    schiff3dPlanen();
  }
})();
