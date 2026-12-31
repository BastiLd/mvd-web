/* ==========================================================================
   Geschichte V2 – Intro „Der Spiegel zerbricht"

   Ein Spiegel mit „Die Geschichte“ füllt den Bildschirm. Beim Scrollen:

     1. Risse laufen von einer zufälligen Stelle aus über das Glas
        (oder von der Stelle, auf die man getippt hat).
     2. Die Splitter lösen sich, kippen und drehen sich um. Auf ihrer
        Rückseite steckt jeweils ein anderes Bild – ein Mosaik aus Welten.
     3. Alles fliegt auseinander, die Kamera stürzt zwischen den Splittern
        hindurch in einen Himmel aus Glasstaub. Einzelne große Splitter
        rauschen seitlich vorbei – nie direkt vor der Kamera, und das Bild
        bleibt rundherum gefüllt (Abschnitt 8b).
     4. Lichtstreifen, ein weißer Blitz – und man landet in der Zeitleiste.
        (Geschichte V3: statt des Blitzes fällt man in ein Schwarzes Loch,
        siehe js/schwarzes-loch.js. Geschichte 2: Flug zur Erde.)

   Nichts davon ist zweimal gleich: Aufprallpunkt, Rissmuster, Bilder,
   Einblendungen und Flugbahnen werden bei jedem Bruch neu ausgewürfelt.
   Scrollt man ganz nach oben zurück, setzt sich ein neuer Spiegel zusammen
   und bricht beim nächsten Mal anders.

   Alles hängt nur an der Scrollposition. Rückwärts scrollen setzt den
   Spiegel also wieder zusammen. Das Scrollen selbst wird nicht abgefangen.

   Rückfallebene: ohne WebGL, ohne Three.js oder bei „Bewegung reduzieren“
   bleibt eine ruhige Titelfläche mit einem zufälligen Riss-Muster (SVG).
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var track = document.getElementById("gx-track");
  var stage = document.getElementById("gx-stage");
  var canvas = document.getElementById("gx-canvas");
  var crackSvg = document.getElementById("gx-cracks");
  var hint = document.getElementById("gx-hint");
  var creditsBox = document.getElementById("gx-credits");
  var flashEl = document.getElementById("gx-flash");
  var fadeEl = document.getElementById("gx-fade");
  if (!track || !stage || !canvas) { return; }
  var skipEl = stage.querySelector(".gx__skip");

  // Andockstelle für Seiten, die nach dem Intro weitermachen (Geschichte 2):
  // window.MVDIntroHook = { introLength(), init(api), update(dt, t, q), layout(w, h),
  //                         static(), keepScene: true, noFlash: true }
  // keepScene: Szene bleibt am Ende stehen (kein Blitz, kein Ausblenden);
  // noFlash: nur der weiße Blitz entfällt (js/schwarzes-loch.js – Sturz ins Loch).
  var HOOK = window.MVDIntroHook || null;
  // Splitter-Physik und Lückenfüllen (Abschnitt 8b) nur dort, wo das Intro
  // für sich steht (Geschichte V3 mit dem Schwarzen Loch). Geschichte 2
  // (keepScene, Flug zur Erde) bleibt genau so, wie sie ist.
  var LENKEN = !(HOOK && HOOK.keepScene);
  var DIVE = !!(HOOK && HOOK.noFlash); // am Ende wartet ein Schwarzes Loch in der Bildmitte
  var LOCH_A = HOOK && HOOK.lochAb != null ? HOOK.lochAb : 0.5;    // ab hier taucht das Loch auf
  var LOCH_B = HOOK && HOOK.lochBis != null ? HOOK.lochBis : 0.992; // hier ist man drin
  // Sog (21.12.2026): kurz bevor man hineinfällt, zieht das Loch alle Splitter in sich hinein
  var SOG_AB = LOCH_A + 0.66 * (LOCH_B - LOCH_A), SOG_BIS = LOCH_A + 0.86 * (LOCH_B - LOCH_A);
  // Danach (21.12.2026): alle Splitter treffen sich in der Singularität, ein weißer Punkt leuchtet
  // auf, zieht sich zu zwei Strichen nach links und rechts auseinander, die verblassen.
  var PUNKT = SOG_BIS + 0.004;

  var TAU = Math.PI * 2;
  var rnd = Math.random; // bewusst echter Zufall: jeder Bruch sieht anders aus
  var Art = window.MVDComicArt;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function band(a, b, c, d, x) { return sstep(a, b, x) * (1 - sstep(c, d, x)); }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }

  /* ==========================================================================
     1. DAS BRUCHMUSTER
     Voronoi-Zellen um Saatpunkte, die sich um den Aufprall drängen: innen
     winzige Splitter, außen lange Scherben, die zum Aufprall zeigen – so wie
     echtes Glas bricht. Reine Mathematik, wird auch für das SVG gebraucht.
     ========================================================================== */

  function clipPoly(poly, nx, ny, c) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var da = nx * a[0] + ny * a[1] - c;
      var db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) { out.push(a); }
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        var t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }

  function tidy(poly) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], prev = out[out.length - 1];
      if (!prev || Math.abs(p[0] - prev[0]) > 1e-5 || Math.abs(p[1] - prev[1]) > 1e-5) { out.push(p); }
    }
    if (out.length > 1) {
      var f = out[0], l = out[out.length - 1];
      if (Math.abs(f[0] - l[0]) <= 1e-5 && Math.abs(f[1] - l[1]) <= 1e-5) { out.pop(); }
    }
    return out;
  }

  function polyInfo(p) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0; i < p.length; i++) {
      var x0 = p[i][0], y0 = p[i][1];
      var x1 = p[(i + 1) % p.length][0], y1 = p[(i + 1) % p.length][1];
      var cr = x0 * y1 - x1 * y0;
      a += cr;
      cx += (x0 + x1) * cr;
      cy += (y0 + y1) * cr;
    }
    a *= 0.5;
    if (Math.abs(a) < 1e-9) { return { area: 0, x: p[0][0], y: p[0][1] }; }
    return { area: Math.abs(a), x: cx / (6 * a), y: cy / (6 * a) };
  }

  function voronoi(seeds, W, H) {
    var hw = W / 2, hh = H / 2;
    var rect = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]; // gegen den Uhrzeigersinn
    var cells = [];
    for (var i = 0; i < seeds.length; i++) {
      var s = seeds[i];
      var order = [];
      for (var j = 0; j < seeds.length; j++) {
        if (j === i) { continue; }
        var dx = seeds[j][0] - s[0], dy = seeds[j][1] - s[1];
        order.push([dx * dx + dy * dy, j]);
      }
      order.sort(function (a, b) { return a[0] - b[0]; });
      var poly = rect;
      for (var k = 0; k < order.length && poly.length >= 3; k++) {
        var far = 0;
        for (var v = 0; v < poly.length; v++) {
          var ex = poly[v][0] - s[0], ey = poly[v][1] - s[1];
          far = Math.max(far, ex * ex + ey * ey);
        }
        if (order[k][0] > 4 * far) { break; } // weiter weg schneidet nichts mehr
        var o = seeds[order[k][1]];
        var nx = o[0] - s[0], ny = o[1] - s[1];
        poly = clipPoly(poly, nx, ny, (nx * (o[0] + s[0]) + ny * (o[1] + s[1])) / 2);
      }
      poly = tidy(poly);
      if (poly.length < 3) { continue; }
      var info = polyInfo(poly);
      if (info.area < 1e-4) { continue; }
      cells.push({ poly: poly, cx: info.x, cy: info.y, area: info.area });
    }
    return cells;
  }

  function fracture(W, H, ix, iy, target) {
    var hw = W / 2, hh = H / 2;
    var seeds = [];
    function add(x, y) { if (x > -hw && x < hw && y > -hh && y < hh) { seeds.push([x, y]); } }

    // Ein Nest winziger Splitter direkt am Aufprall
    var inner = Math.max(5, Math.round(target * 0.09));
    for (var i = 0; i < inner; i++) {
      var a = rnd() * TAU, r = 0.05 + Math.pow(rnd(), 0.8) * 0.45;
      add(ix + Math.cos(a) * r, iy + Math.sin(a) * r);
    }
    var innerCount = seeds.length;

    // Lange Strahlen-Risse („Speichen“), die vom Aufprall nach außen laufen
    // und sich unterwegs verzweigen. Zwischen zwei Speichen liegt auf jedem
    // Ring ein Saatpunkt – die Grenze zum Nachbarn wird so zum geraden
    // Strahl, die Grenze zum nächsten Ring zum kurzen Querriss. Fehlt ein
    // Punkt, fehlt auch der Querriss: dann entsteht ein langer Splitter.
    var spread = Math.sqrt(90 / target);
    var maxR = Math.hypot(hw + Math.abs(ix), hh + Math.abs(iy));
    var spokes = [];
    var nSpokes = 7 + Math.floor(rnd() * 6);
    for (var sp = 0; sp < nSpokes; sp++) { spokes.push(rnd() * TAU); }
    spokes.sort(function (x, y) { return x - y; });

    var ringR = 0.55 + rnd() * 0.25;
    var guard = 0;
    while (ringR < maxR * 1.1 && guard++ < 30) {
      var grown = [];
      for (var s = 0; s < spokes.length; s++) {
        var a0 = spokes[s];
        var a1 = s + 1 < spokes.length ? spokes[s + 1] : spokes[0] + TAU;
        grown.push(a0);
        if ((a1 - a0) * ringR > (1.5 + rnd() * 1.5) * spread) {
          grown.push((a0 + (a1 - a0) * (0.32 + rnd() * 0.36)) % TAU);
        }
      }
      spokes = grown.sort(function (x, y) { return x - y; });

      for (var g = 0; g < spokes.length; g++) {
        if (rnd() < 0.22) { continue; }
        var b0 = spokes[g];
        var b1 = g + 1 < spokes.length ? spokes[g + 1] : spokes[0] + TAU;
        var am = b0 + (b1 - b0) * (0.38 + rnd() * 0.24);
        var rr = ringR * (0.82 + rnd() * 0.36);
        add(ix + Math.cos(am) * rr, iy + Math.sin(am) * rr);
      }
      ringR *= 1.42 + rnd() * 0.5;
    }

    // Ein paar ganz zufällige Punkte, damit nie ein sauberes Muster entsteht
    var extra = Math.round(target * (0.04 + rnd() * 0.06));
    for (var e = 0; e < extra; e++) { add((rnd() - 0.5) * W, (rnd() - 0.5) * H); }

    // Zu viele? Außen zufällig ausdünnen, das Nest am Aufprall bleibt.
    if (seeds.length > target) {
      var rest = shuffle(seeds.slice(innerCount)).slice(0, Math.max(0, target - innerCount));
      seeds = seeds.slice(0, innerCount).concat(rest);
    }
    while (seeds.length < Math.min(target, 14)) { add((rnd() - 0.5) * W, (rnd() - 0.5) * H); }
    return voronoi(seeds, W, H);
  }

  // Alle Kanten zwischen den Zellen = die Risse (ohne den Spiegelrand)
  function crackEdges(cells, W, H) {
    var seen = {};
    var out = [];
    var hw = W / 2 - 1e-4, hh = H / 2 - 1e-4;
    function key(p) { return Math.round(p[0] * 1e4) + "," + Math.round(p[1] * 1e4); }
    cells.forEach(function (c) {
      var p = c.poly;
      for (var i = 0; i < p.length; i++) {
        var a = p[i], b = p[(i + 1) % p.length];
        var onX = Math.abs(a[0]) > hw && Math.abs(b[0]) > hw && a[0] * b[0] > 0;
        var onY = Math.abs(a[1]) > hh && Math.abs(b[1]) > hh && a[1] * b[1] > 0;
        if (onX || onY) { continue; }
        var ka = key(a), kb = key(b);
        var k = ka < kb ? ka + "|" + kb : kb + "|" + ka;
        if (seen[k]) { continue; }
        seen[k] = true;
        out.push([a, b, 1]);
      }
    });
    return out;
  }

  // Der Einschlag selbst: kurze, zackige Haarrisse und zwei kleine Ringe
  function impactCracks(ix, iy) {
    var out = [];
    var rays = 7 + Math.floor(rnd() * 6);
    for (var i = 0; i < rays; i++) {
      var a = rnd() * TAU, len = 0.25 + rnd() * 0.9, steps = 3 + Math.floor(rnd() * 3);
      var px = ix, py = iy;
      for (var s = 1; s <= steps; s++) {
        a += (rnd() - 0.5) * 0.5;
        var d = (len / steps) * (0.6 + rnd() * 0.8);
        var nx = px + Math.cos(a) * d, ny = py + Math.sin(a) * d;
        out.push([[px, py], [nx, ny], 0.75]);
        px = nx; py = ny;
      }
    }
    [0.11 + rnd() * 0.06, 0.24 + rnd() * 0.1].forEach(function (r) {
      var n = 14, prev = null, start = rnd() * TAU;
      for (var k = 0; k <= n; k++) {
        if (rnd() < 0.18 && k > 0) { prev = null; continue; }
        var ang = start + (k / n) * TAU, rr = r * (0.85 + rnd() * 0.3);
        var p = [ix + Math.cos(ang) * rr, iy + Math.sin(ang) * rr];
        if (prev) { out.push([prev, p, 0.6]); }
        prev = p;
      }
    });
    return out;
  }

  /* ==========================================================================
     2. DIE RUHIGE FASSUNG
     ========================================================================== */

  function drawStatic() {
    if (!crackSvg) { return; }
    var w = stage.clientWidth || window.innerWidth;
    var h = stage.clientHeight || window.innerHeight;
    var H = 10, W = 10 * (w / h);
    var ix = (rnd() - 0.5) * W * 0.55, iy = (rnd() - 0.5) * H * 0.4;
    var cells = fracture(W, H, ix, iy, Math.round(36 + 26 * Math.min(1.8, W / H)));
    var segs = crackEdges(cells, W, H).concat(impactCracks(ix, iy));
    var NS = "http://www.w3.org/2000/svg";

    crackSvg.setAttribute("viewBox", (-W / 2) + " " + (-H / 2) + " " + W + " " + H);
    crackSvg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    while (crackSvg.firstChild) { crackSvg.removeChild(crackSvg.firstChild); }

    cells.forEach(function (c) {
      if (rnd() > 0.4) { return; }
      var el = document.createElementNS(NS, "polygon");
      el.setAttribute("points", c.poly.map(function (p) {
        return p[0].toFixed(3) + "," + (-p[1]).toFixed(3);
      }).join(" "));
      el.setAttribute("fill", rnd() < 0.5 ? "rgba(125,211,252,0.07)" : "rgba(255,255,255,0.045)");
      crackSvg.appendChild(el);
    });

    var d = segs.map(function (s) {
      return "M" + s[0][0].toFixed(3) + " " + (-s[0][1]).toFixed(3) +
             "L" + s[1][0].toFixed(3) + " " + (-s[1][1]).toFixed(3);
    }).join("");
    [["rgba(125,211,252,0.28)", "0.07"], ["rgba(240,249,255,0.85)", "0.016"]].forEach(function (st) {
      var path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", st[0]);
      path.setAttribute("stroke-width", st[1]);
      path.setAttribute("stroke-linecap", "round");
      crackSvg.appendChild(path);
    });
  }

  var staticOn = false;
  function staticMode() {
    if (staticOn) { return; }
    staticOn = true;
    root.classList.remove("gx-gl", "gx-active");
    root.classList.add("gx-static");
    drawStatic();
    if (HOOK && HOOK.static) { HOOK.static(); }
    var timer = 0;
    window.addEventListener("resize", function () {
      window.clearTimeout(timer);
      timer = window.setTimeout(drawStatic, 250);
    });
  }

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var THREE = window.THREE;
  if (reduced || !THREE || !Art || root.classList.contains("no-three")) {
    staticMode();
    return;
  }

  /* ==========================================================================
     3. LEISTUNG
     Zuerst grob geschätzt, danach an der echten Bildrate nachgeschärft.
     ========================================================================== */

  // Leistungs-Zentrale (js/leistung.js): Stufe, Kantenglättung und Pixeldichte nach Gerätegruppe und Grafikkarte
  var L = window.MUDE_LEISTUNG;

  function pickTier() {
    var cores = navigator.hardwareConcurrency || 4;
    var mem = navigator.deviceMemory || 4;
    var small = Math.min(window.innerWidth, window.innerHeight) < 560;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var alt = 0;
    if (cores >= 8 && mem >= 8 && !small && !coarse) { alt = 2; }
    else if (cores >= 4 && mem >= 4 && !small) { alt = 1; }
    return L ? L.stufe(alt) : alt;
  }

  var TIER = pickTier();
  var Q = [
    { shards: 84, heroes: 6, stars: 1500, dust: 1000, streaks: 260, dpr: 1.25, atlas: 1024, mirror: 1280 },
    { shards: 128, heroes: 8, stars: 2800, dust: 1900, streaks: 420, dpr: 1.6, atlas: 2048, mirror: 1700 },
    { shards: 176, heroes: 9, stars: 4400, dust: 3200, streaks: 640, dpr: 2, atlas: 2048, mirror: 2048 }
  ][TIER];
  // Mehr Splitter (21.12.2026): das Bild soll während des ganzen Flugs gleichmäßig voll sein.
  // Handys bekommen über L.dichte() weniger, starke Rechner mehr.
  if (LENKEN) Q.shards = Math.round([100, 160, 215][TIER] * (L ? clamp(L.dichte(), 0.6, 1.3) : 1));

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: L ? L.msaa(TIER > 0) : TIER > 0,
      powerPreference: "high-performance"
    });
  } catch (err) {
    staticMode();
    return;
  }
  if (L && L.meldeGl) { L.meldeGl(renderer.getContext()); }

  root.classList.add("gx-gl");
  renderer.setClearColor(0x03050d, 1);

  // Kam man über einen Link wie #tag-2026-01-09 oder #zeitleiste? Dann ist
  // der Browser schon hingesprungen, bevor das Intro seine lange Scrollstrecke
  // bekam – alles darunter ist dadurch nach unten gerutscht. Also neu hinspringen.
  // Nachladende Schriften verschieben die Höhen noch einmal – deshalb wird
  // auch danach nachgerückt, aber nur, solange man nicht selbst gescrollt hat.
  var userMoved = false;
  ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (type) {
    window.addEventListener(type, function () { userMoved = true; }, { once: true, passive: true });
  });
  function keepAnchor() {
    var id = window.location.hash.slice(1);
    if (!id || userMoved) { return; }
    var target = document.getElementById(decodeURIComponent(id));
    if (target && !track.contains(target)) { target.scrollIntoView({ behavior: "instant", block: "start" }); }
  }
  keepAnchor();
  window.addEventListener("load", keepAnchor);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(keepAnchor); }
  // 4K-Schärfe (21.12.2026): Auf Computern (Gruppe pc/stark) rechnet die Szene in der vollen Auflösung
  // des Bildschirms (bis 3×, also auch 4K). Ruckelt es, senkt die Bildraten-Prüfung unten die Auflösung
  // von selbst; Handys, Tablets und schwache Rechner bleiben bei den Werten aus js/leistung.js.
  function zielDpr() {
    var normal = L ? L.dpr(Q.dpr) : Math.min(window.devicePixelRatio || 1, Q.dpr);
    if (L && (L.gruppe === "pc" || L.gruppe === "stark")) { return Math.max(normal, Math.min(window.devicePixelRatio || 1, 3)); }
    return normal;
  }
  var dpr = zielDpr();

  /* ==========================================================================
     4. SZENE
     ========================================================================== */

  var FOV = 40;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 700);
  var D = 5 / Math.tan((FOV * Math.PI) / 360); // aus diesem Abstand ist der Spiegel 10 Einheiten hoch
  // Der Spiegel ist deutlich größer als das Bild: Trifft der Riss den Rand,
  // fliegt die Kamera dorthin – und auch dort liegen ringsum noch Splitter.
  // Gestaltet (Titelbild, Schrift) wird nur der innere Kasten LAYOUT.
  var OVERSCAN = 1.8, LAYOUT = 1.1;
  var MH = 10 * OVERSCAN, MW = MH;
  var VW = 10, VH = 10; // so viel sieht man am Anfang
  var aspect = 1, lastAspect = 0;
  var imp = { x: 0, y: 0 };
  var maxDist = 1, refDist = 1;
  var THICK = 0.045;

  var group = new THREE.Group();
  scene.add(group);

  var shards = [];
  var crackMesh = null;
  var tiles = [];
  var pool = [];          // geladene Fotos
  var poster = null;      // Titelbild für den Spiegel
  var credits = [];
  var rollDir = 1, swayPhase = 0, sideFlip = 0;
  var q = 0, maxQ = 0, time = 0;

  /* ---------------------------------------------------------------- Texturen */
  var mirrorCanvas = document.createElement("canvas");
  var mirrorCtx = mirrorCanvas.getContext("2d");
  var mirrorTex = null;

  // Schärfere Splitter-Bilder (21.12.2026): Vorher war ein Bildfeld im Atlas nur 341 Pixel groß –
  // ein Splitter nah an der Kamera wurde dadurch auf das 1,5- bis 2-Fache gestreckt und unscharf.
  // Jetzt 4096er Atlas (Felder 682 Pixel, Bilder in 768 Pixeln) auf starken Geräten, 3072 auf mittleren.
  // Die Einstellung „Welten-Bilder (Atlas)“ aus js/leistung.js gilt auch hier.
  (function () {
    var maxT = (renderer.capabilities && renderer.capabilities.maxTextureSize) || 2048;
    var wahl = L && L.atlas ? L.atlas(TIER >= 2 ? "gross" : (TIER === 1 ? "mittel" : "klein")) : null;
    var ziel = wahl === "gross" ? [2048, 3072, 4096][TIER] : (wahl === "mittel" ? [2048, 3072, 3072][TIER] : (wahl === "klein" ? Q.atlas : [1024, 3072, 4096][TIER]));
    Q.atlas = Math.min(maxT, Math.max(Q.atlas, ziel));
  })();
  var atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = atlasCanvas.height = Q.atlas;
  var atlasCtx = atlasCanvas.getContext("2d");
  var atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy()); // schräg gesehene Splitter bleiben scharf
  // Zum Prüfen in der Konsole: MUDE_GX.atlas() = alle Bilder der Splitter-Rückseiten
  window.MUDE_GX = { atlas: function () { return atlasCanvas; } };

  /* ----------------------------------------------------------------- Shader */
  var SHARD_VS = [
    "attribute vec2 aUvM;",
    "attribute vec2 aUvB;",
    "attribute float aFace;",
    "attribute float aEdge;",
    "attribute float aSeed;",
    "varying vec2 vUvM;",
    "varying vec2 vUvB;",
    "varying float vFace;",
    "varying float vEdge;",
    "varying float vSeed;",
    "varying vec3 vN;",
    "varying vec3 vV;",
    "void main() {",
    "  vUvM = aUvM; vUvB = aUvB; vFace = aFace; vEdge = aEdge; vSeed = aSeed;",
    "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
    "  vV = mv.xyz;",
    "  vN = normalize(normalMatrix * normal);",
    "  gl_Position = projectionMatrix * mv;",
    "}"
  ].join("\n");

  // env(): eine erfundene Umgebung, die sich im Glas spiegelt. Weil jeder
  // Splitter etwas anders kippt, fängt jeder ein anderes Licht – genau das
  // macht einen zerbrochenen Spiegel aus.
  var SHARD_FS = [
    "uniform sampler2D uMirror;",
    "uniform sampler2D uAtlas;",
    "uniform float uTime;",
    "uniform float uEdge;",
    "uniform float uSheen;",
    "uniform float uFade;", // je Splitter: neu aufgetauchte Splitter blenden weich ein (siehe fadeVorher)
    "varying vec2 vUvM;",
    "varying vec2 vUvB;",
    "varying float vFace;",
    "varying float vEdge;",
    "varying float vSeed;",
    "varying vec3 vN;",
    "varying vec3 vV;",
    "vec3 env(vec3 r) {",
    "  float up = clamp(r.y * 0.5 + 0.5, 0.0, 1.0);",
    "  vec3 c = mix(vec3(0.012, 0.018, 0.05), vec3(0.16, 0.3, 0.75), smoothstep(0.35, 1.0, up));",
    "  c += vec3(0.75, 0.38, 0.95) * pow(max(0.0, -r.x * 0.8 + r.y * 0.2), 5.0) * 0.32;",
    "  c += vec3(1.0, 0.96, 0.9) * pow(max(0.0, dot(r, normalize(vec3(-0.35, 0.55, 0.76)))), 70.0) * 2.6;",
    "  c += vec3(0.5, 0.78, 1.0) * pow(max(0.0, dot(r, normalize(vec3(0.55, -0.25, 0.8)))), 24.0) * 1.0;",
    "  c += vec3(1.0, 0.7, 0.35) * pow(max(0.0, dot(r, normalize(vec3(0.1, 0.9, 0.42)))), 40.0) * 0.8;",
    "  return c;",
    "}",
    "void main() {",
    "  vec3 n = normalize(vN);",
    "  vec3 v = normalize(-vV);",
    "  float ndv = clamp(dot(n, v), 0.0, 1.0);",
    "  float fres = pow(1.0 - ndv, 3.0);",
    "  vec3 r = reflect(-v, n);",
    "  vec3 col;",
    "  if (vFace < 0.5) {",
    "    vec3 img = texture2D(uMirror, vUvM).rgb;",
    "    float sweep = fract(vUvM.x * 0.55 + vUvM.y * 0.3 - uTime * 0.045);",
    "    float sheen = smoothstep(0.07, 0.0, abs(sweep - 0.5));",
    "    col = img + env(r) * (0.08 + fres * 0.75) + vec3(0.55, 0.75, 1.0) * sheen * uSheen;",
    "  } else if (vFace < 1.5) {",
    // Etwa jeder dritte Splitter lebt: das Bild wandert langsam ein Stück hin und her,
    // und ein Lichtstreifen zieht darüber – wie ein bewegtes Bild im Glas
    "    float lebt = step(0.66, fract(vSeed * 7.31));",
    "    vec2 uvB = vUvB + lebt * vec2(sin(uTime * 0.35 + vSeed * 40.0), cos(uTime * 0.27 + vSeed * 31.0)) * 0.0035;",
    "    vec3 img = texture2D(uAtlas, uvB).rgb;",
    "    float band = fract(vUvB.x * 3.0 - vUvB.y * 2.0 + uTime * 0.18 + vSeed * 5.0);",
    "    img += lebt * smoothstep(0.06, 0.0, abs(band - 0.5)) * 0.18;",
    "    vec3 tint = mix(vec3(0.49, 0.83, 0.99), vec3(0.98, 0.75, 0.14), step(0.8, vSeed));",
    "    col = img * 1.05 + env(r) * (0.05 + fres * 0.6) + tint * 0.04;",
    "  } else {",
    "    col = vec3(0.55, 0.85, 1.0) * (0.85 + fres * 1.5) + env(r) * 0.3;",
    "  }",
    "  if (vFace < 1.5) { col += vec3(0.62, 0.88, 1.0) * exp(-vEdge * 30.0) * uEdge; }",
    "  float dist = -vV.z;",
    "  float alpha = smoothstep(0.1, 0.85, dist);",
    "  col *= 1.0 - smoothstep(80.0, 170.0, dist);",
    "  gl_FragColor = vec4(col, alpha * uFade);",
    "}"
  ].join("\n");

  var shardMat = new THREE.ShaderMaterial({
    uniforms: {
      uMirror: { value: null },
      uAtlas: { value: atlasTex },
      uTime: { value: 0 },
      uEdge: { value: 0 },
      uSheen: { value: 0.4 },
      uFade: { value: 1 }
    },
    vertexShader: SHARD_VS,
    fragmentShader: SHARD_FS,
    transparent: true
  });

  var crackMat = new THREE.ShaderMaterial({
    uniforms: { uR: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: [
      "attribute float aAcross;",
      "attribute float aDist;",
      "varying float vAcross;",
      "varying float vDist;",
      "void main() {",
      "  vAcross = aAcross; vDist = aDist;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform float uR;",
      "uniform float uAlpha;",
      "varying float vAcross;",
      "varying float vDist;",
      "void main() {",
      "  if (vDist > uR) discard;",
      "  float a = abs(vAcross);",
      "  float core = 1.0 - smoothstep(0.1, 0.3, a);",
      "  float glow = (1.0 - a) * (1.0 - a) * 0.45;",
      "  float fresh = exp(-max(uR - vDist, 0.0) * 1.6);",
      "  vec3 col = vec3(0.62, 0.86, 1.0) * glow + vec3(1.0) * core;",
      "  col *= 0.75 + fresh * 1.5;",
      "  col += vec3(1.0, 0.78, 0.45) * fresh * core * 0.8;",
      "  gl_FragColor = vec4(col * uAlpha, 1.0);",
      "}"
    ].join("\n"),
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  // Licht hinter dem Spiegel: scheint durch die Spalten, sobald er bricht
  var backMat = new THREE.ShaderMaterial({
    uniforms: { uImpact: { value: new THREE.Vector2() }, uLight: { value: 0 }, uTime: { value: 0 } },
    vertexShader: [
      "varying vec2 vP;",
      "void main() {",
      "  vP = (modelMatrix * vec4(position, 1.0)).xy;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform vec2 uImpact;",
      "uniform float uLight;",
      "uniform float uTime;",
      "varying vec2 vP;",
      "void main() {",
      "  float d = length(vP - uImpact);",
      "  float core = exp(-d * 0.32);",
      "  float flick = 0.9 + 0.1 * sin(uTime * 3.0 + d * 2.0);",
      "  vec3 col = mix(vec3(0.25, 0.45, 1.0), vec3(0.8, 0.92, 1.0), core) * (core * 0.95 + 0.32) * flick * uLight;",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  var backPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backMat);
  backPlane.position.z = -1.6;
  scene.add(backPlane);

  /* ------------------------------------------------------------- Sternenhimmel */
  var pointScale = { value: 800 };

  function makeStars() {
    var n = Q.stars;
    var pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), ph = new Float32Array(n);
    var palette = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [0.73, 0.9, 1], [0.73, 0.9, 1], [0.78, 0.66, 1], [1, 0.86, 0.5], [1, 0.45, 0.4]];
    for (var i = 0; i < n; i++) {
      var a = rnd() * TAU, r = 3 + Math.pow(rnd(), 0.6) * 110;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r;
      pos[i * 3 + 2] = -3 - rnd() * 440;
      size[i] = 0.08 + Math.pow(rnd(), 3) * 0.4;
      var c = palette[Math.floor(rnd() * palette.length)];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      ph[i] = rnd();
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    var m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: pointScale },
      vertexShader: [
        "attribute float aSize;",
        "attribute vec3 aColor;",
        "attribute float aPhase;",
        "uniform float uTime;",
        "uniform float uScale;",
        "varying vec3 vColor;",
        "varying float vAlpha;",
        "void main() {",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  float dist = max(-mv.z, 0.001);",
        "  gl_PointSize = clamp(aSize * uScale / dist, 1.0, 40.0);",
        "  float tw = 0.6 + 0.4 * sin(uTime * (0.8 + aPhase * 2.5) + aPhase * 50.0);",
        "  vAlpha = tw * smoothstep(0.5, 3.0, dist) * (1.0 - smoothstep(260.0, 430.0, dist));",
        "  vColor = aColor;",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying vec3 vColor;",
        "varying float vAlpha;",
        "void main() {",
        "  float d = length(gl_PointCoord - 0.5);",
        "  float a = smoothstep(0.5, 0.0, d);",
        "  gl_FragColor = vec4(vColor, a * a * vAlpha);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  /* ---------------------------------------------- Glasstaub (kleine Dreiecke) */
  function makeDust() {
    var n = Q.dust;
    var end = new Float32Array(n * 3), start = new Float32Array(n * 3), size = new Float32Array(n);
    var col = new Float32Array(n * 3), ph = new Float32Array(n), kind = new Float32Array(n);
    var palette = [[0.62, 0.84, 1], [0.45, 0.66, 1], [0.75, 0.92, 1], [0.86, 0.95, 1], [0.72, 0.62, 1], [1, 0.86, 0.55]];
    for (var i = 0; i < n; i++) {
      var boom = rnd() < 0.38;
      var a = rnd() * TAU;
      var r = boom ? 0.8 + Math.pow(rnd(), 0.7) * 13 : 0.8 + Math.pow(rnd(), 0.8) * 22;
      end[i * 3] = Math.cos(a) * r;
      end[i * 3 + 1] = Math.sin(a) * r;
      end[i * 3 + 2] = boom ? 4 - Math.pow(rnd(), 0.8) * 200 : -2 - rnd() * 380;
      start[i * 3] = end[i * 3]; start[i * 3 + 1] = end[i * 3 + 1]; start[i * 3 + 2] = end[i * 3 + 2];
      kind[i] = boom ? 1 : 0;
      size[i] = 0.03 + Math.pow(rnd(), 2) * 0.16;
      var c = palette[Math.floor(rnd() * palette.length)];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      ph[i] = rnd();
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(end, 3));
    g.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    g.setAttribute("aKind", new THREE.BufferAttribute(kind, 1));
    var m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: pointScale, uBurst: { value: 0 }, uRelease: { value: 0 } },
      vertexShader: [
        "attribute vec3 aStart;",
        "attribute float aSize;",
        "attribute vec3 aColor;",
        "attribute float aPhase;",
        "attribute float aKind;",
        "uniform float uTime;",
        "uniform float uScale;",
        "uniform float uBurst;",
        "uniform float uRelease;",
        "varying vec3 vColor;",
        "varying float vAlpha;",
        "varying float vRot;",
        "varying float vGlint;",
        "void main() {",
        "  float e = 1.0 - pow(1.0 - uBurst, 3.0);",
        "  vec3 p = mix(aStart, position, aKind > 0.5 ? e : 1.0);",
        "  p += vec3(sin(uTime * 0.3 + aPhase * 9.0), cos(uTime * 0.25 + aPhase * 7.0), 0.0) * 0.15;",
        "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
        "  float dist = max(-mv.z, 0.001);",
        "  gl_PointSize = clamp(aSize * uScale / dist, 1.0, 48.0);",
        "  vAlpha = (aKind > 0.5 ? uRelease : 1.0) * smoothstep(0.3, 2.0, dist) * (1.0 - smoothstep(200.0, 360.0, dist));",
        "  vColor = aColor;",
        "  vRot = aPhase * 6.2831 + uTime * (aPhase - 0.5) * 2.0;",
        "  vGlint = pow(max(0.0, sin(uTime * (1.5 + aPhase * 3.0) + aPhase * 30.0)), 18.0);",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying vec3 vColor;",
        "varying float vAlpha;",
        "varying float vRot;",
        "varying float vGlint;",
        "void main() {",
        "  vec2 p = gl_PointCoord * 2.0 - 1.0;",
        "  float c = cos(vRot), s = sin(vRot);",
        "  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);",
        "  float tri = smoothstep(-0.62, -0.5, p.y) * smoothstep(0.0, 0.12, 0.85 - p.y - 1.9 * abs(p.x));",
        "  if (tri <= 0.0) discard;",
        "  gl_FragColor = vec4(vColor * (0.6 + 2.6 * vGlint), tri * vAlpha);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  /* ------------------------------------------------ Lichtstreifen im Sturzflug */
  function makeStreaks() {
    var n = Q.streaks;
    var pos = new Float32Array(n * 4 * 3), side = new Float32Array(n * 4), end = new Float32Array(n * 4);
    var len = new Float32Array(n * 4), col = new Float32Array(n * 4 * 3);
    var idx = [];
    var palette = [[0.8, 0.92, 1], [0.55, 0.75, 1], [1, 1, 1], [0.75, 0.6, 1], [1, 0.8, 0.5]];
    for (var i = 0; i < n; i++) {
      var a = rnd() * TAU, r = 1.2 + Math.pow(rnd(), 0.7) * 26, z = -rnd() * 360;
      var l = 1 + rnd() * 5;
      var c = palette[Math.floor(rnd() * palette.length)];
      for (var k = 0; k < 4; k++) {
        var v = i * 4 + k;
        pos[v * 3] = Math.cos(a) * r; pos[v * 3 + 1] = Math.sin(a) * r; pos[v * 3 + 2] = z;
        side[v] = k % 2 ? 1 : -1;
        end[v] = k < 2 ? 0 : 1;
        len[v] = l;
        col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2];
      }
      var b = i * 4;
      idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    g.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
    g.setAttribute("aLen", new THREE.BufferAttribute(len, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    var m = new THREE.ShaderMaterial({
      uniforms: { uStretch: { value: 1 }, uCamZ: { value: 0 }, uWidth: { value: 0.022 }, uWarp: { value: 0 } },
      vertexShader: [
        "attribute float aSide;",
        "attribute float aEnd;",
        "attribute float aLen;",
        "attribute vec3 aColor;",
        "uniform float uStretch;",
        "uniform float uCamZ;",
        "uniform float uWidth;",
        "varying float vEnd;",
        "varying vec3 vColor;",
        "varying float vFade;",
        "void main() {",
        "  vec3 p = position;",
        "  float span = 360.0;",
        "  float rel = mod(p.z - uCamZ + span * 0.95, span) - span * 0.95;",
        "  p.z = uCamZ + rel;",
        "  vec2 dir = normalize(p.xy + vec2(0.0001));",
        "  p.xy += vec2(-dir.y, dir.x) * aSide * uWidth;",
        "  p.z += aEnd * aLen * uStretch;",
        "  vEnd = aEnd;",
        "  vColor = aColor;",
        "  vFade = 1.0 - smoothstep(180.0, 330.0, -rel);",
        "  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uWarp;",
        "varying float vEnd;",
        "varying vec3 vColor;",
        "varying float vFade;",
        "void main() {",
        "  gl_FragColor = vec4(vColor, (1.0 - vEnd) * uWarp * vFade);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide, // die Kamera fliegt mitten durch – sie sieht die Streifen von innen
      blending: THREE.AdditiveBlending
    });
    var mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }

  /* ------------------------------------- Nebelwolken entlang der Flugbahn */
  function cloudTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var ctx = c.getContext("2d");
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < 26; i++) {
      var x = 128 + (rnd() - 0.5) * 120, y = 128 + (rnd() - 0.5) * 120, r = 30 + rnd() * 80;
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255," + (0.05 + rnd() * 0.08).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    }
    // weicher Rand, damit keine Kante sichtbar wird
    ctx.globalCompositeOperation = "destination-in";
    var m = ctx.createRadialGradient(128, 128, 40, 128, 128, 128);
    m.addColorStop(0, "rgba(0,0,0,1)");
    m.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = m;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  function makeNebula() {
    var tex = [cloudTexture(), cloudTexture(), cloudTexture()];
    var colors = [0x2563eb, 0x1d4ed8, 0x7c3aed, 0x38bdf8, 0x6d28d9, 0x0ea5e9, 0xa855f7, 0xfb923c];
    var list = [];
    var n = [22, 34, 46][TIER];
    for (var i = 0; i < n; i++) {
      var mat = new THREE.SpriteMaterial({
        map: tex[i % tex.length],
        color: colors[Math.floor(rnd() * colors.length)],
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0
      });
      var sp = new THREE.Sprite(mat);
      var a = rnd() * TAU, r = 5 + rnd() * 34;
      sp.position.set(Math.cos(a) * r, Math.sin(a) * r, -6 - rnd() * 400);
      sp.userData.bx = sp.position.x;
      sp.userData.by = sp.position.y;
      var s = 26 + rnd() * 70;
      sp.scale.set(s, s, 1);
      sp.material.rotation = rnd() * TAU;
      sp.userData.base = 0.12 + rnd() * 0.22;
      scene.add(sp);
      list.push(sp);
    }
    return list;
  }

  var stars = makeStars();
  var dust = makeDust();
  var streaks = makeStreaks();
  stars.renderOrder = -3; // ganz hinten – eine Andockstelle darf noch etwas davor legen
  scene.add(stars, dust, streaks);
  var nebula = makeNebula();

  /* ==========================================================================
     5. DER SPIEGEL – Bild auf der Vorderseite
     ========================================================================== */

  function comicTitle(ctx, text, x, y, size, maxW) {
    ctx.save();
    ctx.font = Math.round(size) + "px Bangers, Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    var w = ctx.measureText(text).width;
    ctx.translate(x, y);
    if (maxW && w > maxW) { ctx.scale(maxW / w, maxW / w); }
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.16;
    ctx.strokeStyle = "#03050d";
    ctx.strokeText(text, size * 0.04, size * 0.06);
    ctx.strokeText(text, 0, 0);
    var g = ctx.createLinearGradient(0, -size * 0.8, 0, 0);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.55, "#bae6fd");
    g.addColorStop(1, "#38bdf8");
    ctx.shadowColor = "rgba(125, 211, 252, 0.8)";
    ctx.shadowBlur = size * 0.25;
    ctx.fillStyle = g;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function sizeMirror() {
    // Q.mirror gilt für den sichtbaren Kasten; der ganze Spiegel ist größer.
    var maxTex = Math.min(4096, (renderer.capabilities && renderer.capabilities.maxTextureSize) || 4096);
    var long = Math.min(maxTex, Math.round((Q.mirror * OVERSCAN) / LAYOUT));
    var w = aspect >= 1 ? long : Math.round(long * aspect);
    var h = aspect >= 1 ? Math.round(long / aspect) : long;
    if (mirrorCanvas.width !== w || mirrorCanvas.height !== h || !mirrorTex) {
      mirrorCanvas.width = w;
      mirrorCanvas.height = h;
      // Neue Größe = neue Textur (eine einmal angelegte Textur ändert ihre Größe nicht zuverlässig)
      if (mirrorTex) { mirrorTex.dispose(); }
      mirrorTex = new THREE.CanvasTexture(mirrorCanvas);
      mirrorTex.generateMipmaps = false;
      mirrorTex.minFilter = THREE.LinearFilter;
      shardMat.uniforms.uMirror.value = mirrorTex;
    }
  }

  function drawMirror() {
    var cw = mirrorCanvas.width, ch = mirrorCanvas.height, ctx = mirrorCtx;
    // Innerer Kasten = das, was man am Anfang sieht (plus etwas Rand).
    var kf = LAYOUT / OVERSCAN;
    var bw = cw * kf, bh = ch * kf, ox = (cw - bw) / 2, oy = (ch - bh) / 2;
    var land = bw >= bh, m = Math.min(bw, bh), L = Math.max(bw, bh), LF = Math.max(cw, ch);
    var r = Art.rng((rnd() * 4294967296) >>> 0);

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    var gx0 = ox + bw * 0.5, gy0 = oy + bh * 0.4, gR = LF * 0.8;
    var g = ctx.createRadialGradient(gx0, gy0, 0, gx0, gy0, gR);
    g.addColorStop(0, "#1a2a6c");
    g.addColorStop(Math.min(0.9, (L * 0.75 * 0.45) / gR), "#080e2c");
    g.addColorStop(Math.min(0.95, (L * 0.75) / gR), "#03050f");
    g.addColorStop(1, "#070b22");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);

    ctx.globalCompositeOperation = "lighter";
    var blobs = [[0.16, 0.24, "37,99,235", 0.5], [0.86, 0.2, "124,58,237", 0.42], [0.5, 0.38, "251,146,60", 0.26],
      [0.18, 0.86, "226,35,26", 0.34], [0.84, 0.82, "56,189,248", 0.34]];
    // Draußen, wo man nur hinkommt, wenn der Riss am Rand liegt: weitere Nebel
    var outer = ["37,99,235", "124,58,237", "56,189,248", "226,35,26", "251,146,60", "34,211,238"];
    for (var b = 0; b < 9; b++) {
      var bx = r() * (1 / kf) - (1 / kf - 1) / 2, by = r() * (1 / kf) - (1 / kf - 1) / 2;
      if (bx > 0.05 && bx < 0.95 && by > 0.05 && by < 0.95) { b--; continue; }
      blobs.push([bx, by, outer[Math.floor(r() * outer.length)], 0.22 + r() * 0.2]);
    }
    blobs.forEach(function (c) {
      var x = ox + bw * c[0] + (r() - 0.5) * bw * 0.14;
      var y = oy + bh * c[1] + (r() - 0.5) * bh * 0.14;
      var rad = m * (0.45 + r() * 0.35);
      var gg = ctx.createRadialGradient(x, y, 0, x, y, rad);
      gg.addColorStop(0, "rgba(" + c[2] + "," + c[3] + ")");
      gg.addColorStop(1, "rgba(" + c[2] + ",0)");
      ctx.fillStyle = gg;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    });

    var count = Math.round((cw * ch) / 4200);
    for (var i = 0; i < count; i++) {
      var z = r();
      ctx.fillStyle = z > 0.95 ? "rgba(253,230,138,0.95)" : "rgba(255,255,255," + (0.22 + z * 0.6).toFixed(2) + ")";
      var sz = (z > 0.97 ? 2.8 : (z > 0.8 ? 1.7 : 1)) * (L / 2048);
      ctx.fillRect(r() * cw, r() * ch, sz, sz);
    }
    ctx.globalCompositeOperation = "source-over";

    var cx = ox + bw / 2;
    // Was man am Anfang wirklich sieht (der Kasten hat etwas Rand drumherum)
    var visH = bh / LAYOUT, visW = bw / LAYOUT, visTop = oy + (bh - visH) / 2;
    var radial = !!(HOOK && HOOK.poster === "radial");
    var size, cy, ts, ty;
    if (radial) {
      // Geschichte 2: Bild läuft rund aus (wie bisher)
      size = land ? bh * 0.54 : bw * 0.92;
      cy = oy + bh * (land ? 0.335 : 0.37);
      ts = land ? bh * 0.125 : bw * 0.15;
      ty = oy + (land ? bh * 0.745 : bh * 0.66);
    } else if (land) {
      // Geschichte: das ganze Bild, so groß wie es unter die Menüleiste passt
      size = Math.min(visH * 0.76, visW * 0.9);
      cy = visTop + visH * 0.085 + size / 2;
      ts = visH * 0.1;
      ty = visTop + visH * 0.81;
    } else {
      size = visW * 0.96;
      cy = visTop + visH * 0.1 + size / 2;
      ts = bw * 0.15;
      ty = Math.max(oy + bh * 0.66, cy + size / 2 + ts * 0.75);
    }
    if (poster) {
      var tmp = document.createElement("canvas");
      tmp.width = tmp.height = Math.max(2, Math.round(size));
      var tc = tmp.getContext("2d"), tw = tmp.width;
      tc.drawImage(poster, 0, 0, tw, tw);
      tc.globalCompositeOperation = "destination-in";
      var mg;
      if (radial) {
        // breites Oval statt Kreis: so bleiben das U und das E von „UNIVERSE“ lesbar
        tc.save();
        tc.translate(tw / 2, tw / 2);
        tc.scale(1.3, 1);
        mg = tc.createRadialGradient(0, 0, tw * 0.36, 0, 0, tw * 0.56);
        mg.addColorStop(0, "rgba(0,0,0,1)");
        mg.addColorStop(1, "rgba(0,0,0,0)");
        tc.fillStyle = mg;
        tc.fillRect(-tw, -tw, tw * 2, tw * 2);
        tc.restore();
      }
      // weicher Rand ringsum, damit keine harte Bildkante im Spiegel steht
      var fe = radial ? 0.07 : 0.035;
      [[0, 0, tw, 0], [0, 0, 0, tw]].forEach(function (d) {
        mg = tc.createLinearGradient(d[0], d[1], d[2], d[3]);
        mg.addColorStop(0, "rgba(0,0,0,0)");
        mg.addColorStop(fe, "rgba(0,0,0,1)");
        mg.addColorStop(1 - fe, "rgba(0,0,0,1)");
        mg.addColorStop(1, "rgba(0,0,0,0)");
        tc.fillStyle = mg;
        tc.fillRect(0, 0, tw, tw);
      });
      ctx.drawImage(tmp, cx - tw / 2, cy - tw / 2);
    } else {
      comicTitle(ctx, "MARVEL UNIVERSE DE", cx, cy + m * 0.05, land ? bh * 0.13 : bw * 0.12, bw * 0.86);
    }

    comicTitle(ctx, "DIE GESCHICHTE", cx, ty, ts, bw * 0.88);

    ctx.save();
    ctx.font = "600 " + Math.round(ts * 0.2) + "px Barlow, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(226, 236, 255, 0.85)";
    if ("letterSpacing" in ctx) { ctx.letterSpacing = Math.round(ts * 0.045) + "px"; }
    ctx.fillText("MUDE · MARVEL UNIVERSE DEUTSCH", cx, ty + ts * 0.55, bw * 0.9);
    ctx.restore();

    // Vignette wie bisher am Rand des sichtbaren Kastens; weiter draußen
    // wird es kaum dunkler, damit die Splitter dort nicht schwarz wirken.
    var vR = LF * 0.8, v0 = m * 0.35;
    var vg = ctx.createRadialGradient(cx, oy + bh / 2, v0, cx, oy + bh / 2, vR);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(clamp((L * 0.72 - v0) / (vR - v0), 0.05, 0.95), "rgba(2,3,10,0.6)");
    vg.addColorStop(1, "rgba(2,3,10,0.66)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, cw, ch);

    mirrorTex.needsUpdate = true;
  }

  /* ==========================================================================
     6. DIE BILDER AUF DER RÜCKSEITE
     Ein Atlas mit 36 Feldern (kleinste Stufe 16): Bilder aus dem Multiversum,
     Marvel-Logos, Strand und Wüste aus V1, zwei Marvel-Videos, je zwei Karten
     pro Creator (Kanalbild + Name), Rest Comic-Panels. Bei jedem Besuch und
     jedem Bruch neu gemischt.
     ========================================================================== */

  // Nur Bilder mit Marvel-Bezug. Wunsch vom 03.12.2026: wenig YouTube-
  // Vorschaubilder, dafür Marvel-Logos (frei, Wikimedia), Strand und Wüste aus
  // V1, viele Bilder aus dem Multiversum, öfter die Creator-Karten.
  var SOURCES = [
    { src: "assets/images/hero-video-poster.jpg", poster: true, ganz: true },
    { src: "assets/images/HAUPT.jpg", ganz: true },
    { src: "assets/splitter/strand-1.webp" },
    { src: "assets/splitter/strand-3.webp" },
    { src: "assets/splitter/wueste-1.webp" },
    { src: "assets/splitter/wueste-2.webp" }
  ];
  // Marvel-Logos: 3 zufällige von 8, immer ganz sichtbar
  shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3).forEach(function (n) {
    SOURCES.push({ src: "assets/splitter/logo-" + n + ".webp", ganz: true });
  });
  // Vorschaubilder aus den Kanälen der Beteiligten: nur noch 2 pro Besuch
  // (von Bastis eigenen Videos höchstens eins)
  var BASTI_VIDEOS = ["ZY09KGJIERg", "cpXOkN6T2OU", "x12fS1WcH_g"];
  var videos = shuffle(["Q3KSUp04o0M", "n6lZZ-EuUpo", "o2QgUnjF-yM", "0WGw6VRx0Es", "qP2ctSUA__0", "0i26aiSp6Vw",
    BASTI_VIDEOS[Math.floor(Math.random() * BASTI_VIDEOS.length)]]).slice(0, 2);
  videos.forEach(function (id) {
    SOURCES.push({ src: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg", crop: [0, 45, 480, 270], cors: true, ganz: true });
  });
  // Bilder aus dem Multiversum (js/welten-bilder.js): bei jedem Besuch andere
  var WELTBILDER = window.MUDE_WELTBILDER;
  if (WELTBILDER && WELTBILDER.zufall) {
    WELTBILDER.zufall(26).forEach(function (b) {
      SOURCES.push({ src: WELTBILDER.mittel ? WELTBILDER.mittel(b) : (WELTBILDER.klein ? WELTBILDER.klein(b) : WELTBILDER.datei(b)), welt: true });
    });
  }
  // Die Creator (js/creators.js) mit Kanalbild – als eigene Karten im Atlas,
  // jeder Creator zweimal, damit die Namen öfter auftauchen
  var NAMEN = [];
  ((window.MUDE_CREATORS && window.MUDE_CREATORS.liste) || []).forEach(function (cr) {
    var nm = { name: cr.name, alias: cr.alias || "", rolle: cr.rolle || "", avatar: null, src: cr.avatar || "" };
    NAMEN.push(nm);
  });

  // Echte Comic-Panels (js/comic-art.js → bilder) für die Felder ohne Foto
  var COMICS = (Art && Art.bilder) || [];
  var comicPool = [];

  // Bild ins Feld: füllt es, kaum Zoom, Ausschnitt eher aus der Mitte – so
  // bleibt erkennbar, was drauf ist. Etwa jedes fünfte Foto in Schwarz-Weiß.
  function drawCover(ctx, item, x, y, size, sw) {
    var img = item.img;
    var c = item.crop || [0, 0, img.naturalWidth, img.naturalHeight];
    if (item.welt) {
      // Weltbilder: das ganze Bild, nichts abgeschnitten (dunkler Rand, wenn es nicht quadratisch ist)
      var sc = Math.min(size / c[2], size / c[3]), gw = c[2] * sc, gh = c[3] * sc;
      ctx.fillStyle = "#05060c";
      ctx.fillRect(x, y, size, size);
      ctx.drawImage(img, c[0], c[1], c[2], c[3], x + (size - gw) / 2, y + (size - gh) / 2, gw, gh);
      return;
    }
    var zoom = item.ganz ? 1 : 1 + rnd() * 0.12;
    var scale = Math.max(size / c[2], size / c[3]) * zoom;
    var dw = c[2] * scale, dh = c[3] * scale;
    if (sw) { ctx.filter = "grayscale(1) contrast(1.15)"; }
    ctx.drawImage(img, c[0], c[1], c[2], c[3], x + (size - dw) * (0.35 + rnd() * 0.3), y + (size - dh) * (0.3 + rnd() * 0.3), dw, dh);
    ctx.filter = "none";
  }

  // Creator-Karte: Kanalbild im Kreis, darunter Name und Kanalname – alles in
  // der Mitte des Feldes, damit es auch in einem kleinen Splitter ganz zu sehen ist
  function drawNameTile(ctx, nm, x, y, size, farbe) {
    var g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, farbe ? "#3b0a1e" : "#1e3a8a");
    g.addColorStop(0.55, "#0b1230");
    g.addColorStop(1, farbe ? "#1e3a8a" : "#3b0a1e");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, size, size);
    var mx = x + size / 2, r = size * 0.21, my = y + size * 0.34;   // 23.12.2026: Kanalbild größer, damit man es im Splitter erkennt
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = "#1b2340";
    ctx.fill();
    if (nm.avatar) {
      ctx.clip();
      ctx.drawImage(nm.avatar, mx - r, my - r, r * 2, r * 2);
    }
    ctx.restore();
    ctx.lineWidth = size * 0.014;
    ctx.strokeStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "600 " + Math.round(size * 0.05) + "px Barlow, Arial, sans-serif";
    ctx.fillText("CREATOR", mx, y + size * 0.63);
    ctx.font = Math.round(size * 0.1) + "px Bangers, Anton, Impact, sans-serif";
    ctx.lineWidth = size * 0.016;
    ctx.strokeStyle = "#e2231a";
    ctx.strokeText(nm.name, mx, y + size * 0.74, size * 0.46);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(nm.name, mx, y + size * 0.74, size * 0.46);
    ctx.fillStyle = "#bae6fd";
    ctx.font = "600 " + Math.round(size * 0.045) + "px Barlow, Arial, sans-serif";
    if (nm.alias) { ctx.fillText(nm.alias, mx, y + size * 0.815, size * 0.56); }
    ctx.textAlign = "start";
  }

  function buildAtlas() {
    // Kleinste Stufe 4 × 4 Felder, sonst 6 × 6 – viele verschiedene Bilder
    var n = Q.atlas >= 2048 ? 6 : 4, S = Q.atlas, ts = S / n;
    var names = [];
    NAMEN.forEach(function (nm) { names.push({ nm: nm, farbe: 0 }); if (n > 4) { names.push({ nm: nm, farbe: 1 }); } });
    var photos = shuffle(pool.slice()).slice(0, n * n - names.length - 2);
    var comics = shuffle(comicPool.slice());     // echte Comic-Panels vor den gemalten
    var kinds = [];
    for (var i = 0; i < n * n; i++) {
      if (i < names.length) { kinds.push({ name: names[i] }); }
      else { kinds.push(photos[i - names.length] || null); }
    }
    shuffle(kinds);
    tiles = [];
    atlasCtx.fillStyle = "#05060c";
    atlasCtx.fillRect(0, 0, S, S);
    for (var t = 0; t < n * n; t++) {
      var col = t % n, row = Math.floor(t / n), x = col * ts, y = row * ts;
      var k = kinds[t];
      atlasCtx.save();
      atlasCtx.beginPath();
      atlasCtx.rect(x, y, ts, ts);
      atlasCtx.clip();
      if (k && k.name) {
        drawNameTile(atlasCtx, k.name.nm, x, y, ts, k.name.farbe);
      } else if (k) {
        drawCover(atlasCtx, k, x, y, ts, !k.ganz && rnd() < 0.2);
      } else if (comics.length) {
        drawCover(atlasCtx, comics.pop(), x, y, ts, rnd() < 0.25);
      } else {
        Art.paint(atlasCtx, x, y, ts, Art.rng((rnd() * 4294967296) >>> 0));
      }
      atlasCtx.restore();
      tiles.push({ cu: (col + 0.5) / n, cv: 1 - (row + 0.5) / n, ts: 1 / n,
        photo: !!k && !k.name, name: !!(k && k.name), ganz: !!(k && (k.name || k.ganz)) });
    }
    atlasTex.needsUpdate = true;
  }

  function assignBacks() {
    var photoTiles = tiles.filter(function (t) { return t.photo; });
    var nameTiles = shuffle(tiles.filter(function (t) { return t.name; }));
    // Die ersten großen Splitter beim Zerbrechen zeigen die Creator, die
    // übrigen großen Splitter Bilder – kleine Splitter bekommen irgendein Feld
    var heroList = nameTiles.concat(shuffle(photoTiles.length ? photoTiles.slice() : tiles.slice()));
    shards.forEach(function (s) {
      var t = s.heroIdx >= 0 ? heroList[s.heroIdx % heroList.length] : tiles[Math.floor(rnd() * tiles.length)];
      // Namen und Logos immer ganz und mittig, Fotos fast ganz – keine winzigen
      // Ausschnitte mehr, auf denen man nichts erkennt
      var k = t.ganz ? 1.04 : (s.heroIdx >= 0 ? 0.98 : 0.8 + rnd() * 0.18);
      var scale = (t.ts * 0.47 * k) / s.R;
      var maxOff = t.ganz ? 0 : Math.max(0, t.ts * 0.48 - s.R * scale) * 0.6;
      var cu = t.cu + (rnd() * 2 - 1) * maxOff;
      var cv = t.cv + (rnd() * 2 - 1) * maxOff;
      var attr = s.mesh.geometry.attributes.aUvB;
      var pos = s.mesh.geometry.attributes.position.array;
      var ca = s.fax, sa = s.fay;
      for (var v = 0; v < attr.count; v++) {
        var lx = pos[v * 3], ly = pos[v * 3 + 1];
        // An der Klappachse gespiegelt: nach dem Umdrehen steht das Bild richtig herum
        var d = lx * ca + ly * sa;
        attr.array[v * 2] = cu + (2 * d * ca - lx) * scale;
        attr.array[v * 2 + 1] = cv + (2 * d * sa - ly) * scale;
      }
      attr.needsUpdate = true;
    });
  }

  function loadImages() {
    // 23.12.2026: Die Kanalbilder der Creator zählen mit – vorher wurde der Atlas manchmal gebaut,
    // bevor das Bild da war, und in der Creator-Karte stand nur ein leerer Kreis.
    var mitBild = NAMEN.filter(function (nm) { return nm.src; });
    var left = SOURCES.length + COMICS.length + mitBild.length;
    var settled = false;
    function done() {
      if (settled) { return; }
      settled = true;
      if (q < 0.17) {
        drawMirror();
        buildAtlas();
        assignBacks();
      }
    }
    SOURCES.forEach(function (s) {
      var img = new Image();
      if (s.cors) { img.crossOrigin = "anonymous"; }
      img.decoding = "async";
      img.onload = function () {
        pool.push({ img: img, crop: s.crop, ganz: !!s.ganz, welt: !!s.welt });
        if (s.poster) { poster = img; }
        if (--left === 0) { done(); }
      };
      img.onerror = function () { if (--left === 0) { done(); } };
      img.src = s.src;
    });
    COMICS.forEach(function (src) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () {
        comicPool.push({ img: img });
        if (--left === 0) { done(); }
      };
      img.onerror = function () { if (--left === 0) { done(); } };
      img.src = src;
    });
    mitBild.forEach(function (nm) {
      var im = new Image();
      if (/^https?:/.test(nm.src)) { im.crossOrigin = "anonymous"; }
      im.onload = function () { nm.avatar = im; if (--left === 0) { done(); } };
      im.onerror = function () { if (--left === 0) { done(); } };
      im.src = nm.src;
    });
    window.setTimeout(done, 4000);
  }

  /* ==========================================================================
     7. SPLITTER BAUEN
     Jeder Splitter ist ein flaches Prisma: Vorderseite (Spiegel), Rückseite
     (Bild) und eine schmale, leuchtende Kante.
     ========================================================================== */

  function shardGeometry(cell, seed) {
    var p = cell.poly, n = p.length, cx = cell.cx, cy = cell.cy, hz = THICK / 2;
    var pos = [], nor = [], uvm = [], face = [], edge = [];
    function vert(x, y, z, nx, ny, nz, f, e) {
      pos.push(x, y, z);
      nor.push(nx, ny, nz);
      uvm.push((x + cx + MW / 2) / MW, (y + cy + MH / 2) / MH);
      face.push(f);
      edge.push(e);
    }
    for (var i = 0; i < n; i++) {
      var a = p[i], b = p[(i + 1) % n];
      var ax = a[0] - cx, ay = a[1] - cy, bx = b[0] - cx, by = b[1] - cy;
      var ex = bx - ax, ey = by - ay, el = Math.hypot(ex, ey) || 1;
      var h = Math.abs(ax * ey - ay * ex) / el; // Abstand Mitte – Kante (für das Kantenleuchten)
      vert(0, 0, hz, 0, 0, 1, 0, h); vert(ax, ay, hz, 0, 0, 1, 0, 0); vert(bx, by, hz, 0, 0, 1, 0, 0);
      vert(0, 0, -hz, 0, 0, -1, 1, h); vert(bx, by, -hz, 0, 0, -1, 1, 0); vert(ax, ay, -hz, 0, 0, -1, 1, 0);
      var nx = ey / el, ny = -ex / el;
      vert(ax, ay, hz, nx, ny, 0, 2, 0); vert(ax, ay, -hz, nx, ny, 0, 2, 0); vert(bx, by, hz, nx, ny, 0, 2, 0);
      vert(bx, by, hz, nx, ny, 0, 2, 0); vert(ax, ay, -hz, nx, ny, 0, 2, 0); vert(bx, by, -hz, nx, ny, 0, 2, 0);
    }
    var count = pos.length / 3;
    var seeds = new Float32Array(count);
    for (var k = 0; k < count; k++) { seeds[k] = seed; }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aUvM", new THREE.Float32BufferAttribute(uvm, 2));
    g.setAttribute("aUvB", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    g.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 1));
    g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    return g;
  }

  function randomAxis() {
    var u = rnd() * 2 - 1, th = rnd() * TAU, r = Math.sqrt(1 - u * u);
    return [r * Math.cos(th), r * Math.sin(th), u];
  }

  function buildShards() {
    shards.forEach(function (s) {
      group.remove(s.mesh);
      s.mesh.geometry.dispose();
    });
    shards = [];

    var cells = fracture(MW, MH, imp.x, imp.y, Q.shards);
    lastCells = cells;
    maxDist = 0.5;
    cells.forEach(function (c) {
      c.poly.forEach(function (p) { maxDist = Math.max(maxDist, Math.hypot(p[0] - imp.x, p[1] - imp.y)); });
    });
    // Zeitplan wie bei einem Spiegel in Bildgröße: was weiter draußen liegt,
    // reißt und fliegt einfach etwas später.
    refDist = Math.max(0.5, Math.hypot(VW * LAYOUT / 2 + Math.abs(imp.x), VH * LAYOUT / 2 + Math.abs(imp.y)));

    // Die großen Splitter, die später dicht an der Kamera vorbeifliegen
    var big = cells.map(function (c, i) { return i; })
      .filter(function (i) { return Math.hypot(cells[i].cx - imp.x, cells[i].cy - imp.y) > 0.8; })
      .sort(function (a, b) { return cells[b].area - cells[a].area; });
    var heroes = shuffle(big.slice(0, Math.max(Q.heroes, Math.round(big.length * 0.45)))).slice(0, Q.heroes);

    // Flugrichtungen gleichmäßig rundherum verteilen (19.12.2026): Liegt der
    // Aufprall nah am Rand, lagen fast alle Splitter auf einer Seite – dann
    // flogen auch alle dorthin, und links oder oben blieb alles leer. Jetzt
    // behält jeder Splitter seine Reihenfolge im Kreis, die Winkel werden aber
    // gleichmäßig aufgefächert.
    var richtung = {};
    var normal = cells.map(function (c, i) { return i; }).filter(function (i) { return heroes.indexOf(i) < 0; });
    var winkel = {};
    normal.forEach(function (i) { winkel[i] = Math.atan2(cells[i].cy - imp.y, cells[i].cx - imp.x); });
    normal.sort(function (a, b) { return winkel[a] - winkel[b]; });
    var nN = Math.max(1, normal.length), mcx = 0, mcy = 0;
    normal.forEach(function (i, k) {
      var dw = winkel[i] - TAU * (k + 0.5) / nN;
      mcx += Math.cos(dw); mcy += Math.sin(dw);
    });
    var wOff = Math.atan2(mcy, mcx);
    normal.forEach(function (i, k) { richtung[i] = wOff + TAU * (k + 0.5 + (rnd() - 0.5) * 0.9) / nN; });
    // Breite Bildschirme: die Splitter verteilen sich etwas mehr in die Breite
    var breitX = clamp(Math.sqrt(aspect), 0.8, 1.35);

    cells.forEach(function (c, i) {
      var R = 0.05;
      c.poly.forEach(function (p) { R = Math.max(R, Math.hypot(p[0] - c.cx, p[1] - c.cy)); });
      var ex = c.cx - imp.x, ey = c.cy - imp.y;
      var d = Math.hypot(ex, ey) / refDist;
      var heroIdx = heroes.indexOf(i);
      var fa = rnd() * Math.PI, ta = rnd() * TAU;
      var spin = randomAxis();

      var s = {
        mesh: new THREE.Mesh(shardGeometry(c, rnd()), shardMat),
        hx: c.cx, hy: c.cy, R: R, heroIdx: heroIdx,
        tCrack: 0.045 + d * 0.11,
        tSplit: 0.15 + d * 0.07 + rnd() * 0.025,
        tFlip: 0.19 + d * 0.13 + rnd() * 0.05,
        // Wer nah am Aufprall liegt, fliegt zuerst – dort öffnet sich das Loch,
        // durch das die Kamera stürzt.
        tBurst: 0.46 + d * 0.06 + rnd() * 0.04 + (heroIdx >= 0 ? 0.015 : 0),
        gap: 0.025 + rnd() * 0.05 + d * 0.05,
        sagZ: 0.01 + rnd() * 0.05,
        sagTilt: (rnd() - 0.5) * 0.09,
        tilt: (rnd() - 0.5) * 0.45,
        zDepth: (rnd() - 0.5) * 1.3,
        fax: Math.cos(fa), fay: Math.sin(fa),
        tax: Math.cos(ta), tay: Math.sin(ta),
        sx: spin[0], sy: spin[1], sz: spin[2],
        f1: 0.4 + rnd() * 0.6, f2: 0.4 + rnd() * 0.6, f3: 0.3 + rnd() * 0.5, ph: rnd() * TAU
      };

      if (heroIdx >= 0) {
        var ha = rnd() * TAU, hr = 1.05 + rnd() * 0.85;
        s.tx = Math.cos(ha) * hr;
        s.ty = Math.sin(ha) * hr * 0.75;
        s.tz = -10 - heroIdx * 15 - rnd() * 4;
        s.hero = clamp(1.25 / R, 1.6, 4.2);
        s.spin = (rnd() - 0.5) * 0.6;
        s.spinRate = (rnd() - 0.5) * 0.25;
        s.swirl = (rnd() - 0.5) * 0.8;
      } else {
        var dir = LENKEN && richtung[i] != null
          ? richtung[i] + (rnd() - 0.5) * 0.35
          : Math.atan2(ey, ex) + (rnd() - 0.5) * 1.2;
        var rr = 2.8 + Math.pow(rnd(), 0.7) * 15, bx = LENKEN ? breitX : 1;
        s.tx = Math.cos(dir) * rr * bx;
        s.ty = Math.sin(dir) * rr / bx;
        s.tz = 5 - Math.pow(rnd(), 0.75) * 240;
        s.hero = 1 + rnd() * 0.6;
        s.spin = (rnd() < 0.5 ? -1 : 1) * (2 + rnd() * 9);
        s.spinRate = (rnd() - 0.5) * 1.2;
        s.swirl = (rnd() - 0.5) * 2.2;
      }

      // Zustand für die Splitter-Physik (Abschnitt 8b)
      var tl = Math.hypot(s.tx, s.ty) || 1;
      s.nx = s.tx / tl; s.ny = s.ty / tl;    // Ausweichrichtung, falls er genau auf der Flugbahn liegt
      s.ox = 0; s.oy = 0; s.vx = 0; s.vy = 0;  // Versatz und Tempo durch Stöße
      s.dreh = 0; s.drehV = 0; s.drehDir = rnd() < 0.5 ? -1 : 1;
      s.neu = false; s.ax = 0; s.ay = 0; s.az = 0; s.nsc = 1; // neu platziert (Lücke gefüllt)
      s.fade = 1; s.cool = 10; s.raus = false; s.zelle = -1; s.rsBild = 0;
      s.rand = rnd();                         // jeder hält etwas anderen Abstand zum Loch
      s.mesh.userData.fade = 1;
      s.mesh.onBeforeRender = fadeVorher;

      group.add(s.mesh);
      shards.push(s);
    });
  }

  // Jeder Splitter bringt seine eigene Deckkraft mit (alle teilen sich ein
  // Material): kurz vor dem Zeichnen setzen, nur wenn sie sich ändert.
  function fadeVorher() {
    var f = this.userData.fade;
    var u = shardMat.uniforms.uFade;
    if (u.value !== f) {
      u.value = f;
      shardMat.uniformsNeedUpdate = true;
    }
  }

  function buildCracks() {
    if (crackMesh) {
      group.remove(crackMesh);
      crackMesh.geometry.dispose();
    }
    var segs = crackEdges(lastCells, MW, MH).concat(impactCracks(imp.x, imp.y));
    var pos = [], across = [], dist = [], idx = [];
    segs.forEach(function (sg) {
      var a = sg[0], b = sg[1];
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 1e-4) { return; }
      var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      var mx = (a[0] + b[0]) / 2 - imp.x, my = (a[1] + b[1]) / 2 - imp.y, ml = Math.hypot(mx, my) || 1;
      var radial = Math.abs((mx * ux + my * uy) / ml);
      var w = sg[2] * (0.026 + 0.03 * Math.pow(radial, 4));
      var ext = w * 0.6;
      var ax = a[0] - ux * ext, ay = a[1] - uy * ext, bx = b[0] + ux * ext, by = b[1] + uy * ext;
      var da = Math.hypot(a[0] - imp.x, a[1] - imp.y), db = Math.hypot(b[0] - imp.x, b[1] - imp.y);
      var base = pos.length / 3;
      pos.push(ax + nx * w, ay + ny * w, 0, ax - nx * w, ay - ny * w, 0,
               bx + nx * w, by + ny * w, 0, bx - nx * w, by - ny * w, 0);
      across.push(1, -1, 1, -1);
      dist.push(da, da, db, db);
      idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aAcross", new THREE.Float32BufferAttribute(across, 1));
    g.setAttribute("aDist", new THREE.Float32BufferAttribute(dist, 1));
    g.setIndex(idx);
    crackMesh = new THREE.Mesh(g, crackMat);
    crackMesh.position.z = 0.03;
    crackMesh.renderOrder = 10;
    crackMesh.frustumCulled = false;
    group.add(crackMesh);
  }

  var lastCells = [];

  function placeDust() {
    var attr = dust.geometry.attributes.aStart;
    var kind = dust.geometry.attributes.aKind.array;
    for (var i = 0; i < kind.length; i++) {
      if (kind[i] < 0.5) { continue; }
      // relativ zum Aufprall – der ganze Staub-Körper sitzt dort (siehe regenerate)
      var a = rnd() * TAU, r = Math.pow(rnd(), 0.6) * 1.6;
      attr.array[i * 3] = Math.cos(a) * r;
      attr.array[i * 3 + 1] = Math.sin(a) * r;
      attr.array[i * 3 + 2] = 0.05 + (rnd() - 0.5) * 0.3;
    }
    attr.needsUpdate = true;
  }

  /* ---------------------------------------------------------- Einblendungen */
  var CREDIT_POOL = [
    ["Die erste Idee", "9. Januar 2026"],
    ["Das Vorbild", "Star Wars Universe"],
    ["Die Frage", "Warum nicht für Marvel?"],
    ["Basti, 4. Februar 2026", "„Dann mach es.“"],
    ["Der Plan", "Ein gemeinsames Universum"],
    ["Die Wurzel", "Marvel Deutschland"],
    ["Die Vision", "Jeder Splitter ein Creator"],
    ["Die Gründer", "MittelKap7 & Basti"],
    ["Telefonat am 17. August", "126 Minuten"],
    ["Lieblingshelden", "Iron Man · Spider-Man · Black Panther · Moon Knight · Deadpool"],
    ["Tag 0", "31. August"]
  ];
  var CREDIT_WINDOWS = [[0.235, 0.335], [0.355, 0.455], [0.495, 0.6], [0.62, 0.72], [0.79, 0.9]];

  function buildCredits() {
    if (!creditsBox) { return; }
    var list = shuffle(CREDIT_POOL.slice());
    var earth = rnd() < 0.04 ? "616" : String(1000 + Math.floor(rnd() * 98000));
    var lines = [list[0], list[1], ["Du bist gerade in", "Realität Erde-" + earth], list[2], ["Und jetzt", "die ganze Geschichte"]];
    creditsBox.innerHTML = "";
    credits = lines.map(function (c, i) {
      var p = document.createElement("p");
      p.className = "gx-credit gx-credit--" + ((i + sideFlip) % 2 ? "right" : "left");
      var k = document.createElement("span");
      k.className = "gx-credit__k";
      k.textContent = c[0];
      var v = document.createElement("span");
      v.className = "gx-credit__v";
      v.textContent = c[1];
      p.appendChild(k);
      p.appendChild(v);
      creditsBox.appendChild(p);
      return { el: p, a: CREDIT_WINDOWS[i][0], b: CREDIT_WINDOWS[i][1], o: -1 };
    });
  }

  /* ------------------------------------------------------------ Neu brechen */
  function regenerate(at) {
    if (at) {
      imp.x = clamp(at.x, -VW * 0.5, VW * 0.5);
      imp.y = clamp(at.y, -VH * 0.5, VH * 0.5);
    } else {
      imp.x = (rnd() - 0.5) * VW * 0.68;
      imp.y = (rnd() - 0.5) * VH * 0.55;
    }
    rollDir = rnd() < 0.5 ? -1 : 1;
    swayPhase = rnd() * TAU;
    sideFlip = rnd() < 0.5 ? 0 : 1;
    buildShards();
    buildCracks();
    drawMirror();
    buildAtlas();
    assignBacks();
    buildCredits();
    placeDust();
    backMat.uniforms.uImpact.value.set(imp.x, imp.y);
    // Der ganze Weltraum dahinter (Sterne, Staub, Lichtstreifen, Nebel) rückt
    // mit: die Kamera stürzt durch den Riss, nicht durch die Bildmitte.
    stars.position.set(imp.x, imp.y, 0);
    dust.position.set(imp.x, imp.y, 0);
    streaks.position.set(imp.x, imp.y, 0);
    nebula.forEach(function (sp) {
      sp.position.x = sp.userData.bx + imp.x;
      sp.position.y = sp.userData.by + imp.y;
    });
    maxQ = q;
  }

  /* ==========================================================================
     8. JEDES BILD
     ========================================================================== */

  var qFlip = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), qSpin = new THREE.Quaternion();
  var axis = new THREE.Vector3();

  function updateShards(t, dt, loch, tanH) {
    var thick = 0.03 + 0.97 * sstep(0.12, 0.2, q);
    // Nicht alle genau an den Rand des freien Kreises: jeder Splitter bleibt
    // ein Stück weiter weg (sonst stünde ein dichter Ring um das Loch)
    var lochRand = lochSpanne(loch);
    var damp = Math.exp(-DAEMPF * dt), drehDamp = Math.exp(-DREH_DAEMPF * dt);
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i], m = s.mesh;
      var sag = sstep(s.tCrack, s.tCrack + 0.035, q);
      var sp = sstep(s.tSplit, s.tSplit + 0.13, q);
      var fl = easeInOut(sstep(s.tFlip, s.tFlip + 0.12, q));
      var bu = sstep(s.tBurst, s.tBurst + 0.27, q);
      var be = easeOutCubic(bu);
      var live = sp * (1 - bu);

      var ex = s.hx - imp.x, ey = s.hy - imp.y;
      var px = imp.x + ex * (1 + s.gap * sp) + Math.sin(t * s.f1 + s.ph) * 0.05 * live;
      var py = imp.y + ey * (1 + s.gap * sp) + Math.cos(t * s.f2 + s.ph) * 0.05 * live;
      var pz = -sag * s.sagZ + sp * s.zDepth + Math.sin(t * s.f3 + s.ph) * 0.08 * live;

      if (bu > 0) {
        // Ziele liegen rund um den Aufprall (dort fliegt auch die Kamera hin)
        var ang = s.swirl * be, ca = Math.cos(ang), sa = Math.sin(ang);
        var tx = imp.x + s.tx * ca - s.ty * sa, ty = imp.y + s.tx * sa + s.ty * ca;
        px = lerp(px, tx, be) + Math.sin(t * 0.3 + s.ph) * 0.3 * bu;
        py = lerp(py, ty, be) + Math.cos(t * 0.27 + s.ph) * 0.3 * bu;
        pz = lerp(pz, s.tz, be);
      }
      var sc = 1 + (s.hero - 1) * be;
      var extraDreh = 0, fade = 1;

      if (LENKEN) {
        // Abschnitt 8b: Stöße der Kamera, freier Blick aufs Loch, neue Plätze
        var wAct = sstep(s.tBurst, s.tBurst + 0.05, q);
        if (wAct <= 0) {
          // Vor dem Zerbersten (auch nach dem Zurückscrollen): alles wie geplant
          s.ox = s.oy = s.vx = s.vy = s.dreh = s.drehV = 0;
          s.neu = false;
          s.raus = false;
          s.fade = 1;
        } else {
          // Bewegung aus den Stößen: Tempo, das langsam abbremst
          s.vx *= damp; s.vy *= damp;
          s.ox += s.vx * dt; s.oy += s.vy * dt;
          s.drehV *= drehDamp; s.dreh += s.drehV * dt;
          if (s.neu) {
            // In einer Lücke neu aufgetaucht. Beim Zurückscrollen fliegt er
            // weich auf seine alte Bahn (und damit zurück in den Spiegel).
            var wn = sstep(s.tBurst + 0.01, s.tBurst + 0.05, q);
            if (wn <= 0) { s.neu = false; s.fade = 1; }
            else {
              px = lerp(px, s.ax + Math.sin(t * 0.3 + s.ph) * 0.3, wn);
              py = lerp(py, s.ay + Math.cos(t * 0.27 + s.ph) * 0.3, wn);
              pz = lerp(pz, s.az, wn);
              sc = lerp(sc, s.nsc, wn);
            }
          }
          if (s.raus) { s.fade = Math.max(0, s.fade - dt / 0.35); }   // blendet aus, gleich woanders wieder ein
          else if (s.fade < 1) { s.fade = Math.min(1, s.fade + dt / 0.7); }
          fade = s.fade * s.fade * (3 - 2 * s.fade);
          sc *= 0.55 + 0.45 * fade;
          px += s.ox * wAct;
          py += s.oy * wAct;
          extraDreh = s.dreh * wAct;

          // Sog des Schwarzen Lochs: jeder Splitter etwas zu einer anderen Zeit
          var gs = DIVE ? sstep(SOG_AB + 0.03 * s.rand, SOG_BIS - 0.012 + 0.012 * s.rand, q) : 0;

          // Die Kamera als Körper: Kugel + freier Tunnel in Blickrichtung.
          // Dazu ein Kegel um die Bildmitte, solange das Schwarze Loch dort steht.
          var Rw = s.R * sc;
          var d = kam.z - pz;               // wie weit vor der Kamera (Blick geht nach -z)
          if (gs > 0) {
            // Wie Schwerkraft: erst langsam, dann immer schneller zur Mitte, dabei im
            // Drehsinn der Scheibe eine Spirale; am Rand des Lochs schrumpft er und verlischt.
            var e = gs * gs * gs;
            if (d < 0) {
              // schon hinter der Kamera: kommt vom Bildrand her mit hinein (alle sollen in die Mitte)
              d = 3 + 2 * s.rand;
              fade *= sstep(0, 0.12, gs);
            }
            {
              var sx0 = px - kam.x, sy0 = py - kam.y;
              var wnk = e * (1.8 + 1.6 * s.rand), cw = Math.cos(wnk), sw = Math.sin(wnk), rest = 1 - e;
              px = kam.x + (sx0 * cw - sy0 * sw) * rest;
              py = kam.y + (sx0 * sw + sy0 * cw) * rest;
              pz = kam.z - lerp(d, 70, e);
              sc *= Math.pow(rest, 0.55);
              fade *= 1 - sstep(0.65, 1, e);
              extraDreh += e * 6 * s.drehDir;   // er taumelt beim Hineinfallen
            }
          }
          if (d > -1.5 * Rw && gs < 0.05) {
            var rx = px - kam.x, ry = py - kam.y, rho = Math.hypot(rx, ry);
            var tunnel = KAM_R + ABSTAND * Rw;
            var need = tunnel;
            if (d > 0 && loch > 0) { need = Math.max(need, (loch + s.rand * lochRand) * d * tanH + 0.6 * Rw); }
            var pen = need - rho;
            if (pen > 0) {
              var nx = s.nx, ny = s.ny;
              if (rho > 1e-3) { nx = rx / rho; ny = ry / rho; }
              // So schnell muss er zur Seite, damit er draußen ist, bevor die
              // Kamera ankommt – je schneller sie fliegt, desto härter der Stoß.
              var want = pen * 3 + (d > 0 ? pen * Math.max(kam.v, 2) / Math.max(d - Rw, 0.6) : pen * 12);
              want = Math.min(want, STOSS_MAX);
              var vr = s.vx * nx + s.vy * ny;
              if (vr < want) {
                var dv = want - vr;
                s.vx += nx * dv;
                s.vy += ny * dv;
                s.drehV += s.drehDir * Math.min(dv, 20) * 0.25; // der Stoß dreht ihn etwas
              }
              // Ganz nah vor der Kamera: sofort hinaus aus dem Tunnel
              if (d < 2 + 4 * Rw && rho < tunnel) {
                var fix = tunnel - rho;
                px += nx * fix;
                py += ny * fix;
                s.ox += (nx * fix) / Math.max(wAct, 0.3);
                s.oy += (ny * fix) / Math.max(wAct, 0.3);
              }
            }
          }
        }
      }
      m.position.set(px, py, pz);

      qFlip.setFromAxisAngle(axis.set(s.fax, s.fay, 0), Math.PI * fl);
      qTilt.setFromAxisAngle(axis.set(s.tax, s.tay, 0),
        s.sagTilt * sag + s.tilt * sp + Math.sin(t * s.f2 + s.ph) * 0.05 * live);
      qSpin.setFromAxisAngle(axis.set(s.sx, s.sy, s.sz), s.spin * be + t * s.spinRate * bu + extraDreh);
      m.quaternion.copy(qSpin).multiply(qTilt).multiply(qFlip);

      m.scale.set(sc, sc, sc * thick);
      m.userData.fade = fade;
    }
  }

  /* ==========================================================================
     8b. SPLITTER-PHYSIK UND LÜCKEN FÜLLEN (19.12.2026, nur wenn LENKEN)

     Die Kamera ist ein Körper: eine Kugel (KAM_R) mit einem freien Tunnel in
     Blickrichtung. Gerät ein Splitter hinein, bekommt er einen Stoß zur
     Seite – mit Tempo, Abbremsen und etwas Drehung, wie bei einem echten
     Aufprall. Ganz nah vor der Kamera wird er sofort hinausgeschoben: So steht
     nie ein riesiger, unscharfer Splitter direkt vor dem Bild. (Eine fertige
     Physik für das Schwarze Loch gibt es nicht – das Loch ist ein reiner
     Shader. Darum diese kleine eigene.)

     Das Schwarze Loch steht immer in der Bildmitte. Was davor schwebt, wird
     sanft zur Seite geschoben, damit der Blick darauf frei bleibt.

     Lücken: Ein grobes Raster über dem Bild zählt, wo Splitter sind. Splitter,
     die man nicht mehr sieht (hinter der Kamera, weit seitlich draußen),
     tauchen weich in leeren Feldern vor der Kamera wieder auf.

     Scrollt man zurück, gehen Stöße und neue Plätze weich zurück; vor dem
     Zerbersten ist alles wieder genau wie vorher.
     ========================================================================== */

  var KAM_R = 0.8;          // Kamera-Kugel (mit Platz für ihr Schwanken)
  var ABSTAND = 2.4;        // so viele Splitter-Radien bleibt ein Splitter seitlich von der Flugbahn weg
                            // (ab und zu fliegt einer nah vorbei, ist aber höchstens gut 40 % der Bildhöhe groß –
                            // dank des schärferen Atlas bleibt er dabei scharf)
  var STOSS_MAX = 90;       // höchstes Seitentempo nach einem Stoß
  var DAEMPF = 4, DREH_DAEMPF = 1.4;
  var NEU_PRO_S = [60, 110, 140][TIER];      // so viele Splitter dürfen pro Sekunde neu auftauchen
  var FELDER = [32, 48, 60][TIER];  // Raster über dem Bild: so viele Felder
  var VOLL = 1.4;           // so viel Splitter muss in jedem Feld sein (1 = ein mittelgroßer)
  var gx = 6, gy = 4, deckung = new Float32Array(64), kandidaten = [], leer = [];
  var kam = { x: 0, y: 0, z: 0, v: 0, da: false };
  var neuBudget = 0, letzte = { kand: 0, leer: 0, neu: 0, raus: 0 };

  function rasterGroesse() {
    gx = Math.max(3, Math.round(Math.sqrt(FELDER * aspect)));
    gy = Math.max(3, Math.round(FELDER / gx));
    if (deckung.length < gx * gy) { deckung = new Float32Array(gx * gy); }
  }

  // Größe des Schwarzen Lochs im Bild (Schatten + Lichtring), in halben
  // Bildhöhen. Abschnitt LOCH_A…LOCH_B kommt aus js/schwarzes-loch.js (lochAb/lochBis),
  // Abstand 500 → 1.05 wie dort – ändert man ihn dort, auch hier.
  function lochRadius() {
    if (!DIVE) { return 0; }
    var show = sstep(LOCH_A, LOCH_A + 0.1, q);
    if (show < 0.01) { return 0; }
    var s = clamp((q - LOCH_A) / (LOCH_B - LOCH_A), 0, 1);
    var dist = Math.exp(lerp(Math.log(500), Math.log(1.05), s));
    var focal = 1 / Math.tan((camera.fov * Math.PI) / 360);
    return Math.max(0.16, (4.8 / dist) * focal) * show;
  }
  // So viel weiter weg als der Rand des Lochs darf ein Splitter höchstens bleiben (jeder etwas anders)
  function lochSpanne(loch) { return loch > 0 ? Math.min(0.4, 0.08 + 0.45 * loch) : 0; }

  // Die Kamera als Körper: Ort und Tempo (nur das Tempo nach vorn zählt)
  function kameraKoerper(dt) {
    var p = camera.position;
    if (kam.da && dt > 0) {
      var v = Math.abs(kam.z - p.z) / dt;
      kam.v += (v - kam.v) * (1 - Math.exp(-dt * 4));
    }
    kam.x = p.x; kam.y = p.y; kam.z = p.z;
    kam.da = true;
  }

  function feldX(x) { return clamp(Math.floor((x / aspect + 1) * 0.5 * gx), 0, gx - 1); }
  function feldY(y) { return clamp(Math.floor((y + 1) * 0.5 * gy), 0, gy - 1); }

  function fuelleLuecken(dt, loch, tanH) {
    if (q < 0.5 || (DIVE && q > SOG_AB) || q > 0.985 || !shards.length) { neuBudget = 0; return; }
    var n = gx * gy, i, c;
    for (c = 0; c < n; c++) { deckung[c] = 0; }
    kandidaten.length = 0;
    var roll = camera.rotation.z, cr = Math.cos(roll), sr = Math.sin(roll);

    // 1. Wo sind Splitter im Bild – und welche sieht man gar nicht mehr?
    for (i = 0; i < shards.length; i++) {
      var s = shards[i], p = s.mesh.position;
      var rx = p.x - kam.x, ry = p.y - kam.y, d = kam.z - p.z;
      var Rw = s.R * s.mesh.scale.x;
      var frei = q > s.tBurst + 0.05;   // zerborsten: darf woanders hin (sobald man ihn nicht mehr sieht)
      s.cool += dt;
      s.zelle = -1;
      if (s.raus) {
        // aus einem übervollen Feld ausgeblendet: jetzt unsichtbar und frei für eine Lücke
        if (s.fade <= 0 && frei) { kandidaten.push(i); }
        else if (s.cool > 2.5 || !frei) { s.raus = false; } // keine Lücke gefunden: wieder einblenden
        continue;
      }
      if (d > 0.3) {
        var k = 1 / (d * tanH);
        var lx = (cr * rx + sr * ry) * k, ly = (cr * ry - sr * rx) * k, rs = Rw * k;
        if (Math.abs(lx) < aspect + rs && Math.abs(ly) < 1 + rs) {
          // im Bild: weit hinten (winzig, dunkel) zählt er wenig
          var w = clamp(rs / 0.07, 0.1, 1) * (1 - sstep(80, 170, d)) * (0.3 + 0.7 * s.fade);
          var x0 = feldX(lx - rs), x1 = feldX(lx + rs), y0 = feldY(ly - rs), y1 = feldY(ly + rs);
          for (var yy = y0; yy <= y1; yy++) {
            for (var xx = x0; xx <= x1; xx++) { deckung[yy * gx + xx] += w; }
          }
          if (Math.abs(lx) < aspect && Math.abs(ly) < 1) { s.zelle = feldY(ly) * gx + feldX(lx); s.rsBild = rs; }
          if (frei && d > 170 && s.cool > 1) { kandidaten.push(2000 + i); }
        } else if (frei && s.cool > 0.8) {
          kandidaten.push(1000 + i);      // seitlich draußen: kommt nicht mehr zurück ins Bild
        }
      } else if (frei && d < -Rw - 0.3) {
        kandidaten.push(i);               // schon vorbeigeflogen
      }
    }

    // 2. Leere Felder füllen (höchstens NEU_PRO_S je Sekunde)
    neuBudget = Math.min(8, neuBudget + dt * NEU_PRO_S);
    if (neuBudget < 1 || !kandidaten.length) { return; }
    leer.length = 0;
    var fw = (2 * aspect) / gx, fh = 2 / gy;
    for (c = 0; c < n; c++) {
      if (deckung[c] >= VOLL) { continue; }
      var cx = c % gx, cy = (c - cx) / gx;
      var fx0 = -aspect + cx * fw, fy0 = -1 + cy * fh;
      // Liegt das ganze Feld im Schwarzen Loch, bleibt es frei
      var fx = Math.max(Math.abs(fx0), Math.abs(fx0 + fw)), fy = Math.max(Math.abs(fy0), Math.abs(fy0 + fh));
      if (Math.hypot(fx, fy) < loch + 0.5 * lochSpanne(loch) + 0.1) { continue; }
      leer.push({ c: c, w: deckung[c] + rnd() * 0.25 });
    }
    if (!leer.length) { return; }
    // Zu wenige unsichtbare Splitter für alle Lücken? Dann blenden ein paar kleine
    // Splitter aus übervollen Feldern (meist dicht ums Loch) aus und kommen gleich
    // in einer Lücke wieder – so ballt sich nichts in der Mitte.
    var fehlen = Math.min(6, leer.length - kandidaten.length);
    var start = Math.floor(rnd() * shards.length);
    for (i = 0; i < shards.length && fehlen > 0; i++) {
      var u = shards[(i + start) % shards.length];
      if (u.raus || u.zelle < 0 || deckung[u.zelle] < 2 || u.rsBild > 0.07 || u.cool < 1.5 || q < u.tBurst + 0.05) { continue; }
      u.raus = true;
      letzte.raus++;
      u.cool = 0;
      deckung[u.zelle] -= 1;
      fehlen--;
    }
    leer.sort(function (a, b) { return a.w - b.w; });
    kandidaten.sort(function (a, b) { return a - b; }); // zuerst die vorbeigeflogenen
    var ki = 0;
    letzte.kand = kandidaten.length; letzte.leer = leer.length;
    for (var li = 0; li < leer.length && neuBudget >= 1 && ki < kandidaten.length; li++) {
      if (neuPlatz(shards[kandidaten[ki] % 1000], leer[li].c, loch, tanH, cr, sr)) {
        ki++;
        neuBudget -= 1;
        letzte.neu++;
      }
    }
  }

  // Einen Splitter in ein leeres Feld setzen: ein Stück vor der Kamera, nicht
  // im Tunnel und nicht vor dem Schwarzen Loch. Er blendet weich ein.
  function neuPlatz(s, c, loch, tanH, cr, sr) {
    var cx = c % gx, cy = (c - cx) / gx;
    var rsZiel = 0.055 + rnd() * 0.07;    // so groß soll er im Bild erscheinen (halbe Bildhöhen)
    var frei = loch + s.rand * lochSpanne(loch); // sein Abstand zum Loch (wie in updateShards)
    var lx = 0, ly = 0, ok = false;
    for (var v = 0; v < 8 && !ok; v++) {
      lx = (((cx + 0.1 + 0.8 * rnd()) / gx) * 2 - 1) * aspect;
      ly = ((cy + 0.1 + 0.8 * rnd()) / gy) * 2 - 1;
      ok = Math.hypot(lx, ly) > frei + 0.6 * rsZiel + 0.04;
    }
    if (!ok) { return false; }
    var rhoS = Math.hypot(lx, ly);
    // So weit vorn, dass er bei der jetzigen Fluggeschwindigkeit gut zwei Sekunden zu sehen ist
    // (näher am Bildrand fliegt er schneller hinaus – dort etwas tiefer ansetzen)
    var d = clamp(kam.v * (1.6 + 0.6 * Math.min(1, Math.hypot(lx, ly) / aspect)), 18, 115) * (0.85 + rnd() * 0.3);
    var sc = clamp((rsZiel * d * tanH) / s.R, 0.6, 3.2);
    var Rw = s.R * sc;
    d = Math.max(d, (KAM_R + ABSTAND * Rw) / Math.max(0.05, rhoS * tanH));
    if (d > 200) { return false; }
    var wx = (cr * lx - sr * ly) * d * tanH, wy = (sr * lx + cr * ly) * d * tanH;
    s.ax = kam.x + wx;
    s.ay = kam.y + wy;
    s.az = kam.z - d;
    s.nsc = sc;
    s.neu = true;
    s.raus = false;
    s.fade = 0;
    s.cool = 0;
    s.ox = 0; s.oy = 0;
    var a = rnd() * TAU;
    s.vx = Math.cos(a) * 0.3; s.vy = Math.sin(a) * 0.3; // treibt ganz leicht
    s.drehV = (rnd() - 0.5) * 1.5;
    var l = Math.hypot(wx, wy) || 1;
    s.nx = wx / l; s.ny = wy / l;
    return true;
  }

  // Zum Prüfen in der Konsole: MUDE_GX.splitter() = wie voll das Bild ist,
  // wie groß der größte Splitter im Bild ist und ob einer vor dem Loch steht.
  window.MUDE_GX.splitter = function () {
    var tanH = Math.tan((camera.fov * Math.PI) / 360), loch = LENKEN ? lochRadius() : 0;
    var roll = camera.rotation.z, cr = Math.cos(roll), sr = Math.sin(roll);
    var sichtbar = 0, groesster = 0, vorLoch = 0, imTunnel = 0, voll = 0;
    shards.forEach(function (s) {
      var p = s.mesh.position, rx = p.x - kam.x, ry = p.y - kam.y, d = kam.z - p.z;
      var Rw = s.R * s.mesh.scale.x;
      if (d > -1.5 * Rw && d < 2 + 4 * Rw && Math.hypot(rx, ry) < (KAM_R + ABSTAND * Rw) * 0.95 && q > s.tBurst + 0.05) { imTunnel++; }
      if (d <= 0.3) { return; }
      var k = 1 / (d * tanH), lx = (cr * rx + sr * ry) * k, ly = (cr * ry - sr * rx) * k, rs = Rw * k;
      if (Math.abs(lx) > aspect + rs || Math.abs(ly) > 1 + rs) { return; }
      sichtbar++;
      groesster = Math.max(groesster, rs);
      if (loch > 0 && Math.hypot(lx, ly) < loch && rs > 0.01) { vorLoch++; }
    });
    var leerEcht = 0, leerDraussen = 0, fw = (2 * aspect) / gx, fh = 2 / gy;
    for (var c = 0; c < gx * gy; c++) {
      if (deckung[c] >= VOLL) { voll++; continue; }
      var cx = c % gx, cy = (c - cx) / gx, fx0 = -aspect + cx * fw, fy0 = -1 + cy * fh;
      var fx = Math.max(Math.abs(fx0), Math.abs(fx0 + fw)), fy = Math.max(Math.abs(fy0), Math.abs(fy0 + fh));
      if (Math.hypot(fx, fy) >= loch + 0.5 * lochSpanne(loch) + 0.1) { leerDraussen++; if (deckung[c] < 0.3) { leerEcht++; } }
    }
    return { q: +q.toFixed(3), loch: +loch.toFixed(3), sichtbar: sichtbar, groesster: +groesster.toFixed(3),
      vorLoch: vorLoch, imTunnel: imTunnel, felder: gx + "x" + gy, volleFelder: voll, leerDraussen: leerDraussen, leerEcht: leerEcht,
      tempo: Math.round(kam.v), zeit: +time.toFixed(1), kand: letzte.kand, leerListe: letzte.leer, neuGesamt: letzte.neu, rausGesamt: letzte.raus };
  };

  var pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  var opacityCache = new Map();
  function setOpacity(el, value, shift) {
    if (!el) { return; }
    var v = Math.round(value * 1000) / 1000;
    if (opacityCache.get(el) === v) { return; }
    opacityCache.set(el, v);
    el.style.opacity = v;
    if (shift) { el.style.transform = "translateY(" + ((1 - v) * 10).toFixed(1) + "px)"; }
  }

  function update(dt) {
    time += dt;
    var t = time;

    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3));

    // Uniforms
    shardMat.uniforms.uTime.value = t;
    shardMat.uniforms.uEdge.value = sstep(0.15, 0.25, q) * (1 - 0.4 * sstep(0.55, 0.75, q));
    shardMat.uniforms.uSheen.value = 0.12 + 0.3 * (1 - sstep(0.03, 0.1, q));
    // Die Rissfront läuft so schnell wie früher und erreicht trotzdem den ganzen Spiegel.
    crackMat.uniforms.uR.value = maxDist * 1.02 * sstep(0.045, 0.045 + (0.115 * maxDist) / refDist, q);
    var crackAlpha = sstep(0.04, 0.05, q) * (1 - sstep(0.17, 0.24, q));
    crackMat.uniforms.uAlpha.value = crackAlpha;
    if (crackMesh) { crackMesh.visible = crackAlpha > 0.001; }
    backMat.uniforms.uLight.value = sstep(0.14, 0.3, q) * (1 - sstep(0.5, 0.66, q));
    backMat.uniforms.uTime.value = t;
    backPlane.visible = backMat.uniforms.uLight.value > 0.001;
    stars.material.uniforms.uTime.value = t;
    dust.material.uniforms.uTime.value = t;
    dust.material.uniforms.uBurst.value = sstep(0.47, 0.8, q);
    dust.material.uniforms.uRelease.value = sstep(0.16, 0.26, q);

    // Kamera: zoomt auf den Riss zu (nicht in die Bildmitte), dann immer
    // schneller durch das Loch, das sich am Aufprall öffnet.
    var camZ = q < 0.48
      ? lerp(D, D * 0.7, easeInOut(q / 0.48))
      : D * 0.7 - 410 * Math.pow((q - 0.48) / 0.52, 2.4);
    var calm = 1 - sstep(0.7, 0.85, q);
    var shake = band(0.04, 0.05, 0.065, 0.11, q) * 0.07;
    var sway = sstep(0.5, 0.7, q) * (1 - sstep(0.85, 1, q));

    // Solange der Spiegel noch ganz ist, darf man seinen Rand nicht sehen:
    // die Kamera rückt nur so weit Richtung Riss, wie der Ausschnitt es
    // erlaubt. Je näher sie heranzoomt, desto weiter darf sie. Sobald die
    // Splitter auseinandertreiben, fliegt sie direkt auf den Aufprall zu.
    var dist0 = Math.max(0.1, camZ);
    var halfH = dist0 * Math.tan((camera.fov * Math.PI) / 360), halfW = halfH * aspect;
    var limX = Math.max(0, MW / 2 - halfW * 1.04), limY = Math.max(0, MH / 2 - halfH * 1.04);
    var aim = easeInOut(sstep(0.03, 0.5, q));
    var free = sstep(0.17, 0.3, q);
    var aimX = lerp(clamp(imp.x, -limX, limX), imp.x, free) * aim;
    var aimY = lerp(clamp(imp.y, -limY, limY), imp.y, free) * aim;

    camera.position.set(
      aimX + pointer.x * 0.25 * Math.min(1, aspect) * calm + Math.sin(t * 61) * shake + Math.sin(q * 13 + swayPhase) * 0.6 * sway,
      aimY + pointer.y * 0.2 * calm + Math.cos(t * 47) * shake + Math.cos(q * 11 + swayPhase) * 0.4 * sway,
      camZ
    );
    camera.rotation.set(0, 0, rollDir * 0.4 * sstep(0.5, 1, q) + Math.sin(t * 0.21) * 0.012);
    var fov = FOV + 30 * sstep(0.76, 0.98, q);
    if (Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
      updatePointScale();
    }

    // Splitter erst jetzt: sie weichen der Kamera aus (Abschnitt 8b)
    kameraKoerper(dt);
    var loch = LENKEN ? Math.min(1.2, lochRadius()) : 0; // ganz am Ende bleiben die Ecken für Splitter (bis der Sog sie holt)
    var tanH = Math.tan((camera.fov * Math.PI) / 360);
    updateShards(t, dt, loch, tanH);
    if (LENKEN) { fuelleLuecken(dt, loch, tanH); }

    // Nebel: erst sichtbar, wenn der Spiegel weg ist; blendet aus, bevor
    // eine Wolke die Kamera erreicht (sonst würde sie das Bild zukleistern).
    var fog = sstep(0.46, 0.6, q) * (1 - sstep(0.97, 1, q));
    var dive = !!(HOOK && HOOK.noFlash); // am Ende wartet ein Schwarzes Loch: Nebel und Streifen räumen das Feld
    if (dive) { fog *= 1 - sstep(0.6, 0.78, q); }
    for (var n = 0; n < nebula.length; n++) {
      var sp = nebula[n];
      var ahead = camZ - sp.position.z;
      sp.material.opacity = sp.userData.base * fog * sstep(4, 26, ahead) * (1 - sstep(240, 400, ahead));
      sp.visible = sp.material.opacity > 0.002;
    }

    var warp = sstep(0.74, 0.86, q) * (1 - sstep(0.985, 1, q));
    if (dive) { warp *= 1 - sstep(0.9, 0.975, q); }
    streaks.material.uniforms.uWarp.value = warp;
    streaks.material.uniforms.uStretch.value = 1 + 14 * sstep(0.74, 0.97, q);
    streaks.material.uniforms.uCamZ.value = camZ;
    streaks.visible = warp > 0.001;

    // Ebenen über dem Bild (mit Andockstelle bleibt die Szene am Ende stehen:
    // kein weißer Blitz, kein Ausblenden)
    var endFx = !(HOOK && HOOK.keepScene);
    var endFlash = endFx && !(HOOK && HOOK.noFlash);
    setOpacity(hint, 1 - sstep(0.015, 0.05, q));
    setOpacity(flashEl, 0.22 * band(0.044, 0.052, 0.06, 0.09, q) + (endFlash ? band(0.9, 0.955, 0.958, 0.99, q) : 0));
    setOpacity(fadeEl, endFx ? sstep(0.965, 0.998, q) : 0);
    credits.forEach(function (c) { setOpacity(c.el, band(c.a, c.a + 0.025, c.b - 0.025, c.b, q), true); });
    stage.classList.toggle("is-aim", q < 0.06);
    if (skipEl) { skipEl.classList.toggle("is-hidden", q > 0.95); }

    if (DIVE) { singularitaet(q); }
    if (HOOK && HOOK.update) { HOOK.update(dt, t, q); }
  }

  // Singularität: weißer Punkt in der Bildmitte, dann zwei Striche nach links und rechts
  var singEl = null, singPunkt = null, singStrich = null, singZuletzt = -1;
  function singularitaet(q) {
    if (!singEl) {
      singEl = document.createElement("div");
      singEl.className = "gx__singular";
      singEl.setAttribute("aria-hidden", "true");
      singEl.innerHTML = '<span class="gx__singular-strich"></span><span class="gx__singular-punkt"></span>';
      stage.appendChild(singEl);
      singStrich = singEl.firstChild; singPunkt = singEl.lastChild;
    }
    var k = Math.round(q * 4000);
    if (k === singZuletzt) { return; }
    singZuletzt = k;
    var P = PUNKT;
    var punkt = band(P - 0.006, P, P + 0.006, P + 0.016, q);
    var aus = sstep(P + 0.002, P + 0.03, q);                 // wie weit die Striche auseinander sind
    var strich = band(P + 0.001, P + 0.005, P + 0.016, P + 0.036, q);
    singEl.style.visibility = punkt > 0.002 || strich > 0.002 ? "visible" : "hidden";
    singPunkt.style.opacity = punkt.toFixed(3);
    singPunkt.style.transform = "translate(-50%,-50%) scale(" + (0.3 + 1.2 * punkt).toFixed(3) + ")";
    singStrich.style.opacity = strich.toFixed(3);
    singStrich.style.transform = "translate(-50%,-50%) scaleX(" + (0.02 + 0.98 * (1 - Math.pow(1 - aus, 3))).toFixed(4) + ") scaleY(" + (1 - 0.6 * aus).toFixed(3) + ")";
  }

  /* ==========================================================================
     9. GRÖSSE, SCROLLEN, SCHLEIFE
     ========================================================================== */

  function updatePointScale() {
    var size = new THREE.Vector2();
    renderer.getDrawingBufferSize(size);
    pointScale.value = (size.y / 2) / Math.tan((camera.fov * Math.PI) / 360);
  }

  function layout() {
    var w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    aspect = w / h;
    updatePointScale();
    rasterGroesse();
    if (!lastAspect || Math.abs(aspect - lastAspect) / lastAspect > 0.08) {
      lastAspect = aspect;
      MH = 10 * OVERSCAN;
      MW = MH * aspect;
      VH = 10;
      VW = 10 * aspect;
      backPlane.scale.set(MW * 1.8, MH * 1.8, 1);
      sizeMirror();
      regenerate(null);
    }
    if (HOOK && HOOK.layout) { HOOK.layout(w, h); }
  }

  // Der Regler (js/leistung.js) hat die Stufe gewechselt: Pixeldichte nachziehen
  if (L) {
    L.onAenderung(function () {
      var n = zielDpr();
      if (Math.abs(n - dpr) > 0.01) { dpr = n; layout(); }
    });
  }

  function scrollLength() {
    if (HOOK && HOOK.introLength) { return Math.max(1, HOOK.introLength()); }
    return Math.max(1, track.offsetHeight - stage.offsetHeight);
  }
  function progress() {
    var r = track.getBoundingClientRect();
    return clamp(-r.top / scrollLength(), 0, 1);
  }

  var running = false, visible = true, last = 0;
  var perfT = 0, perfN = 0;

  function frame(now) {
    if (!visible || document.hidden) {
      running = false;
      root.classList.remove("gx-active");
      return;
    }
    window.requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    var p = progress();
    q += (p - q) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(p - q) < 1e-4) { q = p; }
    maxQ = Math.max(maxQ, q);

    // Ganz oben angekommen, nachdem er schon zerbrochen war? Dann liegt ein
    // neuer Spiegel bereit – und bricht beim nächsten Mal anders.
    if (q < 0.006 && maxQ > 0.09) { regenerate(null); }

    root.classList.toggle("gx-active", q < 0.995);
    update(dt);
    renderer.render(scene, camera);

    // Bildrate im Blick: ruckelt es, wird die Auflösung etwas gesenkt.
    perfT += dt;
    perfN++;
    if (perfT > 2.5) {
      var fps = perfN / perfT;
      perfT = 0;
      perfN = 0;
      if (fps < 34 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.3);
        layout();
      }
    }
  }

  function start() {
    if (running || staticOn) { return; }
    running = true;
    last = performance.now();
    window.requestAnimationFrame(frame);
  }

  /* -------------------------------------------------------------- Ereignisse */
  stage.addEventListener("pointermove", function (e) {
    var r = stage.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointer.ty = -((e.clientY - r.top) / r.height - 0.5) * 2;
  }, { passive: true });

  // Tippen auf den Spiegel: genau dort schlägt es ein.
  canvas.addEventListener("click", function (e) {
    if (q > 0.06) { return; }
    var r = canvas.getBoundingClientRect();
    var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    var ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    var th = Math.tan((camera.fov * Math.PI) / 360);
    var dz = camera.position.z;
    regenerate({ x: camera.position.x + nx * th * camera.aspect * dz, y: camera.position.y + ny * th * dz });
    var top = window.scrollY + track.getBoundingClientRect().top + 0.19 * scrollLength();
    window.scrollTo({ top: top, behavior: "smooth" });
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 150);
  });

  canvas.addEventListener("webglcontextlost", function (e) {
    e.preventDefault();
    visible = false;
    staticMode();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) { start(); } else { root.classList.remove("gx-active"); }
    }, { rootMargin: "120px 0px" }).observe(track);
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { start(); }
  });

  /* -------------------------------------------------------------------- Los */
  if (HOOK && HOOK.init) {
    HOOK.init({
      THREE: THREE, scene: scene, camera: camera, renderer: renderer, stage: stage, canvas: canvas,
      track: track, imp: imp, tier: TIER, Art: Art, pointScale: pointScale,
      getQ: function () { return q; }
    });
  }
  q = progress();
  maxQ = q;
  layout();
  loadImages();

  if (document.fonts && document.fonts.load) {
    Promise.all([
      document.fonts.load("100px Bangers"),
      document.fonts.load("600 30px Barlow")
    ]).then(function () {
      if (q < 0.17) {
        drawMirror();
        buildAtlas();
        assignBacks();
      }
    }).catch(function () {});
  }

  start();
})();
