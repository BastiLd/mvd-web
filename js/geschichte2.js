/* ==========================================================================
   Geschichte 2 – nach dem Spiegel geht die Reise weiter

   Nutzt das Intro aus js/geschichte-intro.js (Spiegel zerbricht, Sturzflug
   durch die Splitter) über dessen Andockstelle window.MVDIntroHook. Am Ende
   des Sturzflugs taucht eine Erde auf, die das MUDE-Logo trägt – man zoomt
   auf sie zu. Danach liegen alle Einträge der Geschichte als große
   Glassplitter auf einer Spirale um die Erde:

   - Scrollen fliegt von Splitter zu Splitter, in der Reihenfolge der Zeit.
   - Ziehen (Maus) bzw. „Frei bewegen“ (Handy) schiebt die Kamera nach links,
     rechts, oben und unten – dort treiben noch mehr Splitter. Strg + Mausrad
     oder zwei Finger zoomen.
   - Klick auf einen Splitter öffnet den ganzen Eintrag.

   Muss VOR js/geschichte-intro.js geladen werden (setzt die Andockstelle).
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var STORY = (window.MVD_STORY || []).slice();
  var proEl = document.getElementById("g2-vorgeschichte");
  if (proEl) {
    STORY.unshift({
      id: "vorgeschichte", date: "2022-03-06", dateLabel: "6. März 2022", title: "Die Vorgeschichte",
      teaser: proEl.getAttribute("data-teaser") || "", html: proEl.innerHTML
    });
  }
  var N = STORY.length;

  /* ------------------------------------------------------- Scroll-Plan
     Alles in Bildschirmhöhen. Das Intro bekommt INTRO, danach w = 0 … */
  var INTRO = 3.8, APPROACH = 1.6, FIRST = 1.0, PER = 0.75, OUTRO = 1.6;
  var W_FIRST = APPROACH + FIRST;
  var W_LAST = W_FIRST + Math.max(0, N - 1) * PER;
  var W_END = W_LAST + OUTRO;
  var TOTAL = INTRO + W_END;

  var EZ = -480, ER = 20;
  var TAU = Math.PI * 2;
  var vh = window.innerHeight || 800;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoother(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function strHash(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  var THREE = null, api = null, scene, camera, renderer, stage, canvas, track, Art;
  var G = null;                      // alles rund um die Erde
  var earth, clouds, atmo, ring, moon, debris, starsFar;
  var shardObjs = [];                // { k, group, front, back, line, base }
  var keys = [];                     // Kamera-Stationen
  var wS = 0, wRaw = 0, exploring = false;
  var pan = { x: 0, y: 0, vx: 0, vy: 0 }, zoom = 0, zoomT = 0;
  var hoverK = -1, activeK = -1, openK = -1;
  var tmpA = null, tmpB = null, tmpC = null, upV = null;
  var ui = {};
  var built = false, timeNow = 0;

  /* ==========================================================================
     ANDOCKEN AN DAS INTRO
     ========================================================================== */
  window.MVDIntroHook = {
    keepScene: true,
    poster: "radial", // Titelbild im Spiegel läuft rund aus
    introLength: function () { return INTRO * vh; },
    init: init,
    update: update,
    layout: layout,
    static: staticFallback
  };

  function staticFallback() {
    root.classList.add("g2-static");
  }

  /* ------------------------------------------------------------ Geometrie */
  // Zwei Umläufe um die Erde, nach außen und oben ansteigend. Vorn – dort, wo
  // die Kamera ankommt und das Logo sitzt – bleibt eine Lücke frei.
  function shardLocal(k) {
    var half = Math.ceil(N / 2);
    var turn = k < half ? 0 : 1, i = turn ? k - half : k, n = turn ? N - half : half;
    var a0 = turn ? 0.78 : 0.62, a1 = turn ? 5.5 : 5.62;
    var th = turn * TAU + a0 + (n > 1 ? i / (n - 1) : 0) * (a1 - a0);
    var r = 34 + k * 1.45;
    var y = -9 + k * (18 / Math.max(1, N - 1));
    return { th: th, r: r, x: Math.sin(th) * r, y: y, z: Math.cos(th) * r };
  }
  function stationLocal(k, dist) {
    var s = shardLocal(k), th = s.th + 0.12, r = s.r + dist;
    return [Math.sin(th) * r, s.y + 1.6, Math.cos(th) * r];
  }
  function targetLocal(k) {
    var s = shardLocal(k), r = s.r - 3;
    return [Math.sin(s.th) * r, s.y + 0.3, Math.cos(s.th) * r];
  }

  // Abstände hängen vom Seitenverhältnis ab: Im Hochformat muss die Kamera
  // weiter weg, damit Erde und Splitter nicht seitlich abgeschnitten werden.
  var keyAspect = 0;
  function buildKeys(aspect) {
    keyAspect = aspect = aspect || 1.6;
    function hHalf(fov) { return Math.atan(Math.tan((fov * Math.PI) / 360) * aspect); }
    function vHalf(fov) { return (fov * Math.PI) / 360; }
    var logoDist = Math.max(64, (ER * 1.1) / Math.sin(Math.min(hHalf(42), vHalf(42)) * 0.88));
    var stDist = Math.max(15.5, (SW / 2 + 0.9) / Math.tan(hHalf(47)));
    var ovDist = Math.max(152, 82 / Math.tan(hHalf(50)));
    keys = [];
    keys.push({ w: 0, pos: [0, 0, 80], tgt: [0, 0, 0], fov: 70 });      // Ende des Intros (wird laufend gemessen)
    keys.push({ w: APPROACH, pos: [0, logoDist * 0.05, logoDist], tgt: [0, 0.5, 0], fov: 42 }); // Die Erde mit dem Logo
    for (var k = 0; k < N; k++) {
      keys.push({ w: W_FIRST + k * PER, pos: stationLocal(k, stDist), tgt: targetLocal(k), fov: 47, k: k });
    }
    keys.push({ w: W_END, pos: [0, ovDist * 0.32, ovDist], tgt: [0, 0, 0], fov: 50 });  // Blick auf alles
  }

  /* ==========================================================================
     TEXTUREN
     ========================================================================== */

  /* ---- Die Erde: Kontinente und Wolken aus Rauschen (kugelförmig, ohne Naht) ---- */
  var SEED = (Math.random() * 1e9) | 0;

  var earthTex = null, cloudTex = null;
  var EW = 1024, EH = 512;

  // Ein Pixelstreifen der Erde: Kontinente, Meer, Eis – und die Wolken dazu.
  // Steht als eigene Funktion da, damit sie auch in einem Worker laufen kann.
  function earthRows(row0, row1, EW, EH, SEED, land, cloud) {
    var TAU = Math.PI * 2;
    function cl(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function lp(a, b, t) { return a + (b - a) * t; }
    function hash3(x, y, z, s) {
      var h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ s;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }
    function vnoise(x, y, z, s) {
      var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      var xf = x - xi, yf = y - yi, zf = z - zi;
      var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
      var a = hash3(xi, yi, zi, s), b = hash3(xi + 1, yi, zi, s), c = hash3(xi, yi + 1, zi, s), d = hash3(xi + 1, yi + 1, zi, s);
      var e = hash3(xi, yi, zi + 1, s), f = hash3(xi + 1, yi, zi + 1, s), g = hash3(xi, yi + 1, zi + 1, s), h = hash3(xi + 1, yi + 1, zi + 1, s);
      var x1 = a + (b - a) * u, x2 = c + (d - c) * u, x3 = e + (f - e) * u, x4 = g + (h - g) * u;
      var y1 = x1 + (x2 - x1) * v, y2 = x3 + (x4 - x3) * v;
      return y1 + (y2 - y1) * w;
    }
    function fbm(x, y, z, s, oct) {
      var sum = 0, amp = 0.5, fr = 1, norm = 0;
      for (var i = 0; i < oct; i++) {
        sum += amp * vnoise(x * fr, y * fr, z * fr, s + i * 1013);
        norm += amp;
        amp *= 0.5;
        fr *= 2.03;
      }
      return sum / norm;
    }
    for (var row = row0; row < row1; row++) {
      var theta = ((row + 0.5) / EH) * Math.PI;
      var st = Math.sin(theta), ct = Math.cos(theta);
      var lat = 90 - (row + 0.5) / EH * 180;
      for (var col = 0; col < EW; col++) {
        var phi = ((col + 0.5) / EW) * TAU;
        var px = -Math.cos(phi) * st, py = ct, pz = Math.sin(phi) * st;
        var n = fbm(px * 1.7 + 11, py * 1.7 + 3, pz * 1.7 + 7, SEED, 5);
        var detail = fbm(px * 6 + 2, py * 6 + 9, pz * 6 + 1, SEED ^ 99, 3);
        var i4 = (row * EW + col) * 4;
        var r, g, b;
        var coast = 0.515;
        var polar = Math.abs(lat) > 68 + detail * 10;
        if (n < coast) {
          var depth = cl((coast - n) / 0.18, 0, 1);
          r = lp(36, 6, depth); g = lp(108, 30, depth); b = lp(178, 92, depth);
          r += detail * 10; g += detail * 14; b += detail * 18;
        } else {
          var hgt = cl((n - coast) / 0.2, 0, 1);
          var dry = cl((0.42 - Math.abs(lat) / 90) * 2.2 + (detail - 0.5) * 1.4, 0, 1) * (1 - hgt * 0.6);
          r = lp(52, 178, dry); g = lp(122, 158, dry); b = lp(58, 98, dry);
          if (hgt > 0.55) { var m = (hgt - 0.55) / 0.45; r = lp(r, 128, m); g = lp(g, 116, m); b = lp(b, 100, m); }
          r *= 0.82 + detail * 0.36; g *= 0.82 + detail * 0.36; b *= 0.82 + detail * 0.36;
        }
        if (polar) { r = 236; g = 244; b = 252; }
        land[i4] = r; land[i4 + 1] = g; land[i4 + 2] = b; land[i4 + 3] = 255;
        var cn = fbm(px * 2.6 + 31, py * 3.4 + 17, pz * 2.6 + 5, SEED ^ 7777, 5);
        var ca = cl((cn - 0.52) / 0.18, 0, 1);
        cloud[i4] = 255; cloud[i4 + 1] = 255; cloud[i4 + 2] = 255; cloud[i4 + 3] = Math.round(ca * 210);
      }
    }
  }

  // Rechnet die Erde in einem Worker (kein Ruckeln im Intro). Ohne Worker
  // in kleinen Häppchen auf dem Hauptfaden.
  function buildEarthTextures(done) {
    var land = new Uint8ClampedArray(EW * EH * 4), cloud = new Uint8ClampedArray(EW * EH * 4);

    function finish(landData, cloudData) {
      var lcv = document.createElement("canvas");
      lcv.width = EW; lcv.height = EH;
      lcv.getContext("2d").putImageData(new ImageData(landData, EW, EH), 0, 0);
      var ccv = document.createElement("canvas");
      ccv.width = EW; ccv.height = EH;
      ccv.getContext("2d").putImageData(new ImageData(cloudData, EW, EH), 0, 0);
      // Auf doppelte Größe ziehen und das Logo scharf daraufsetzen
      var big = document.createElement("canvas");
      big.width = EW * 2; big.height = EH * 2;
      var bc = big.getContext("2d");
      bc.imageSmoothingQuality = "high";
      bc.drawImage(lcv, 0, 0, big.width, big.height);
      drawLogo(bc, big.width, big.height);
      done(big, ccv);
    }

    function onMain() {
      var row = 0;
      (function chunk() {
        var end = Math.min(EH, row + 6);
        earthRows(row, end, EW, EH, SEED, land, cloud);
        row = end;
        if (row < EH) { window.setTimeout(chunk, 0); } else { finish(land, cloud); }
      })();
    }

    try {
      var src = earthRows.toString() +
        "\nonmessage=function(e){var d=e.data,l=new Uint8ClampedArray(d.w*d.h*4),c=new Uint8ClampedArray(d.w*d.h*4);" +
        "earthRows(0,d.h,d.w,d.h,d.seed,l,c);postMessage({l:l,c:c},[l.buffer,c.buffer]);};";
      var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      var wk = new Worker(url);
      wk.onmessage = function (e) { finish(e.data.l, e.data.c); wk.terminate(); URL.revokeObjectURL(url); };
      wk.onerror = function () { wk.terminate(); onMain(); };
      wk.postMessage({ w: EW, h: EH, seed: SEED });
    } catch (err) {
      onMain();
    }
  }

  // Das Logo sitzt bei u = 0.25 (zeigt zur Kamera, wenn sie ankommt).
  function drawLogo(c, w, h) {
    var cx = w * 0.25, cy = h * 0.5;
    var fs = h * 0.15;
    c.save();
    c.translate(cx, cy);
    c.rotate(-0.06);
    c.font = Math.round(fs) + "px Bangers, Anton, Impact, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    if ("letterSpacing" in c) { c.letterSpacing = Math.round(fs * 0.06) + "px"; }
    var tw = c.measureText("MUDE").width;
    var bw = tw + fs * 0.7, bh = fs * 1.2;
    // Leuchten
    c.shadowColor = "rgba(226,35,26,0.9)";
    c.shadowBlur = fs * 0.5;
    c.fillStyle = "#e2231a";
    c.beginPath();
    c.moveTo(-bw / 2 + fs * 0.12, -bh / 2);
    c.lineTo(bw / 2, -bh / 2 + fs * 0.06);
    c.lineTo(bw / 2 - fs * 0.12, bh / 2);
    c.lineTo(-bw / 2, bh / 2 - fs * 0.05);
    c.closePath();
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = fs * 0.07;
    c.strokeStyle = "#ffffff";
    c.stroke();
    // Schrift mit Comic-Schatten
    c.fillStyle = "#05060c";
    c.fillText("MUDE", fs * 0.06, fs * 0.1);
    c.fillStyle = "#ffffff";
    c.fillText("MUDE", 0, fs * 0.02);
    // Unterzeile
    c.font = "700 " + Math.round(fs * 0.2) + "px Barlow, Arial, sans-serif";
    if ("letterSpacing" in c) { c.letterSpacing = Math.round(fs * 0.05) + "px"; }
    c.fillStyle = "rgba(255,255,255,0.92)";
    c.shadowColor = "rgba(0,0,0,0.8)";
    c.shadowBlur = fs * 0.15;
    c.fillText("MARVEL UNIVERSE DEUTSCH", 0, bh / 2 + fs * 0.28);
    c.restore();
  }

  function ringTexture() {
    var c = document.createElement("canvas");
    c.width = 4096; c.height = 128;
    var x = c.getContext("2d");
    x.clearRect(0, 0, c.width, c.height);
    var g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "rgba(125,211,252,0)");
    g.addColorStop(0.5, "rgba(125,211,252,0.12)");
    g.addColorStop(1, "rgba(125,211,252,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, 128);
    x.fillStyle = "rgba(186,230,253,0.7)";
    x.fillRect(0, 8, c.width, 2);
    x.fillRect(0, 118, c.width, 2);
    x.font = "78px Bangers, Anton, Impact, sans-serif";
    x.textBaseline = "middle";
    if ("letterSpacing" in x) { x.letterSpacing = "8px"; }
    var text = "MARVEL UNIVERSE DEUTSCH  ·  MUDE  ·  ";
    var tw = x.measureText(text).width, px = 10;
    x.shadowColor = "rgba(56,189,248,0.9)";
    x.shadowBlur = 16;
    while (px < c.width) {
      x.fillStyle = "rgba(255,255,255,0.95)";
      x.fillText(text, px, 66);
      px += tw;
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  function moonTexture() {
    var c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    var x = c.getContext("2d");
    x.fillStyle = "#9ca3af";
    x.fillRect(0, 0, 512, 256);
    var r = Art.rng(616);
    for (var i = 0; i < 140; i++) {
      var cx = r() * 512, cy = 20 + r() * 216, rad = 2 + Math.pow(r(), 2.5) * 26;
      var g = x.createRadialGradient(cx - rad * 0.2, cy - rad * 0.2, 0, cx, cy, rad);
      g.addColorStop(0, "rgba(75,85,99,0.65)");
      g.addColorStop(0.8, "rgba(107,114,128,0.4)");
      g.addColorStop(1, "rgba(229,231,235,0.25)");
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill();
    }
    // Easter Egg: drei Krater, die zusammen „616“ ergeben
    x.font = "bold 46px Barlow, Arial, sans-serif";
    x.fillStyle = "rgba(55,65,81,0.55)";
    x.textAlign = "center";
    x.fillText("616", 128, 140);
    return new THREE.CanvasTexture(c);
  }

  function cloudSprite() {
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var x = c.getContext("2d");
    x.globalCompositeOperation = "lighter";
    for (var i = 0; i < 24; i++) {
      var px = 128 + (Math.random() - 0.5) * 120, py = 128 + (Math.random() - 0.5) * 120, r = 30 + Math.random() * 80;
      var g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(255,255,255," + (0.05 + Math.random() * 0.08).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    }
    x.globalCompositeOperation = "destination-in";
    var m = x.createRadialGradient(128, 128, 40, 128, 128, 128);
    m.addColorStop(0, "rgba(0,0,0,1)");
    m.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = m;
    x.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  /* ---- Die Splitter mit den Einträgen ---- */
  var SW = 11, SH = 7.2, TW = 640, TH = 420;

  function wrapLines(ctx, text, maxW, maxLines) {
    var words = String(text).split(/\s+/), lines = [], line = "";
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = words[i];
        if (lines.length === maxLines) { break; }
      } else {
        line = test;
      }
    }
    if (lines.length < maxLines && line) { lines.push(line); }
    else if (lines.length === maxLines && (line || i < words.length)) {
      var last = lines[maxLines - 1];
      while (ctx.measureText(last + " …").width > maxW && last.indexOf(" ") > 0) { last = last.slice(0, last.lastIndexOf(" ")); }
      lines[maxLines - 1] = last + " …";
    }
    return lines;
  }

  function shardCanvas(e, k) {
    var c = document.createElement("canvas");
    c.width = TW; c.height = TH;
    var x = c.getContext("2d");
    var g = x.createLinearGradient(0, 0, TW, TH);
    g.addColorStop(0, "#1b2d6b");
    g.addColorStop(0.5, "#0a1030");
    g.addColorStop(1, "#05070f");
    x.fillStyle = g;
    x.fillRect(0, 0, TW, TH);

    // Lichtkante oben rechts
    var lg = x.createLinearGradient(TW, 0, TW - 200, 200);
    lg.addColorStop(0, "rgba(186,230,253,0.35)");
    lg.addColorStop(1, "rgba(186,230,253,0)");
    x.fillStyle = lg;
    x.fillRect(0, 0, TW, TH);

    // Comic-Bild links
    var seed = strHash(e.id);
    x.save();
    x.beginPath();
    x.moveTo(34, 52); x.lineTo(246, 40); x.lineTo(236, 372); x.lineTo(42, 362);
    x.closePath();
    x.clip();
    try { Art.paint(x, -36, 36, 340, Art.rng(seed)); } catch (err) { x.fillStyle = "#1e3a8a"; x.fillRect(26, 38, 232, 340); }
    x.restore();
    x.lineWidth = 4;
    x.strokeStyle = "#05060c";
    x.beginPath();
    x.moveTo(34, 52); x.lineTo(246, 40); x.lineTo(236, 372); x.lineTo(42, 362);
    x.closePath();
    x.stroke();

    var tx = 272, maxW = TW - tx - 44;
    x.textBaseline = "alphabetic";
    x.fillStyle = "#fbbf24";
    x.font = "30px Anton, Impact, sans-serif";
    if ("letterSpacing" in x) { x.letterSpacing = "1px"; }
    x.fillText(String(e.dateLabel).toUpperCase(), tx, 92);
    x.fillStyle = "rgba(170,182,214,0.9)";
    x.font = "600 17px Barlow, Arial, sans-serif";
    var hasPro = STORY[0] && STORY[0].id === "vorgeschichte";
    x.fillText(e.id === "vorgeschichte" ? "VORGESCHICHTE" :
      "SPLITTER " + (hasPro ? k : k + 1) + " / " + (hasPro ? N - 1 : N), tx, 118);

    x.font = "40px Bangers, Anton, Impact, sans-serif";
    if ("letterSpacing" in x) { x.letterSpacing = "1px"; }
    var tl = wrapLines(x, e.title, maxW, 3);
    x.fillStyle = "#ffffff";
    x.shadowColor = "rgba(3,5,13,0.9)";
    x.shadowOffsetY = 3;
    tl.forEach(function (l, i) { x.fillText(l, tx, 166 + i * 42); });
    x.shadowColor = "transparent";
    x.shadowOffsetY = 0;

    x.font = "19px Barlow, Arial, sans-serif";
    if ("letterSpacing" in x) { x.letterSpacing = "0px"; }
    x.fillStyle = "#cbd5f0";
    var ty = 166 + tl.length * 42 + 8;
    var lines = wrapLines(x, e.teaser || e.summary || "", maxW, Math.max(2, Math.floor((350 - ty) / 25)));
    lines.forEach(function (l, i) { x.fillText(l, tx, ty + i * 25); });

    x.fillStyle = "#7dd3fc";
    x.font = "600 20px Barlow, Arial, sans-serif";
    x.fillText("Lesen ›", tx, 384);

    // Rahmen
    x.lineWidth = 3;
    x.strokeStyle = "rgba(125,211,252,0.55)";
    x.strokeRect(6, 6, TW - 12, TH - 12);
    x.fillStyle = "#e2231a";
    x.fillRect(TW - 70, TH - 16, 56, 6);
    return c;
  }

  // Unregelmäßige Splitterform; Text liegt sicher im Inneren
  function shardShape(seed) {
    var r = Art.rng(seed);
    var pts = [
      [0.03 + r() * 0.03, 0.12 + r() * 0.06], [0.22 + r() * 0.1, 0.0 + r() * 0.03],
      [0.62 + r() * 0.12, 0.01 + r() * 0.03], [0.97 - r() * 0.02, 0.08 + r() * 0.1],
      [1.0 - r() * 0.02, 0.62 + r() * 0.12], [0.86 + r() * 0.06, 0.98 - r() * 0.02],
      [0.4 + r() * 0.14, 1.0 - r() * 0.02], [0.06 + r() * 0.05, 0.93 - r() * 0.04],
      [0.0 + r() * 0.02, 0.5 + r() * 0.1]
    ];
    return pts;
  }

  function shardGeometry(pts) {
    var contour = pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    var faces = THREE.ShapeUtils.triangulateShape(contour, []);
    var pos = [], uv = [], idx = [];
    pts.forEach(function (p) {
      pos.push((p[0] - 0.5) * SW, (0.5 - p[1]) * SH, 0);
      uv.push(p[0], 1 - p[1]);
    });
    faces.forEach(function (f) { idx.push(f[0], f[2], f[1]); });
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Ist die Fläche falsch herum gewickelt, zeigt die Normale nach hinten – dann drehen.
    if (g.attributes.normal.getZ(0) < 0) {
      idx = [];
      faces.forEach(function (f) { idx.push(f[0], f[1], f[2]); });
      g.setIndex(idx);
      g.computeVertexNormals();
    }
    return g;
  }

  /* ==========================================================================
     AUFBAU
     ========================================================================== */
  function init(a) {
    api = a;
    THREE = a.THREE; scene = a.scene; camera = a.camera; renderer = a.renderer;
    stage = a.stage; canvas = a.canvas; track = a.track; Art = a.Art;
    tmpA = new THREE.Vector3(); tmpB = new THREE.Vector3(); tmpC = new THREE.Vector3(); upV = new THREE.Vector3(0, 1, 0);
    camera.far = 1600;
    camera.updateProjectionMatrix();

    G = new THREE.Group();
    G.visible = false;
    scene.add(G);

    // Licht nur für die Erde, den Mond und die Trümmer (das Intro nutzt eigene Shader)
    var sun = new THREE.DirectionalLight(0xffffff, 1.55);
    sun.position.set(-60, 40, 90);
    G.add(sun);
    G.add(new THREE.AmbientLight(0x31406a, 0.75));

    // Die Erde
    var em = new THREE.MeshPhongMaterial({ color: 0x1d4ed8, specular: 0x334155, shininess: 16, emissive: 0x06122e, emissiveIntensity: 0.6 });
    earth = new THREE.Mesh(new THREE.SphereGeometry(ER, 96, 64), em);
    G.add(earth);
    sun.target = earth; // Licht zeigt immer auf die Erde, egal wo die Gruppe steht
    clouds = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.018, 72, 48),
      new THREE.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
    clouds.visible = false;
    G.add(clouds);

    atmo = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.14, 64, 48), new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x4cc3ff) } },
      vertexShader: [
        "varying vec3 vN;",
        "varying vec3 vV;",
        "void main() {",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  vN = normalize(normalMatrix * normal);",
        "  vV = normalize(-mv.xyz);",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uColor;",
        "varying vec3 vN;",
        "varying vec3 vV;",
        "void main() {",
        "  float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.6);",
        "  gl_FragColor = vec4(uColor * f * 1.7, f);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    G.add(atmo);

    // Schriftband um die Erde
    ring = new THREE.Mesh(new THREE.CylinderGeometry(29, 29, 2.6, 180, 1, true),
      new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
    ring.rotation.set(0.34, 0, -0.14);
    G.add(ring);

    // Der Mond (mit Easter Egg)
    moon = new THREE.Mesh(new THREE.SphereGeometry(4.2, 48, 32), new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 4 }));
    G.add(moon);

    // Trümmer: viele kleine Splitter um alles herum
    var dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.Float32BufferAttribute([-0.6, -0.4, 0, 0.7, -0.2, 0, -0.1, 0.8, 0], 3));
    dg.computeVertexNormals();
    var DN = [140, 220, 300][a.tier] || 200;
    debris = new THREE.InstancedMesh(dg, new THREE.MeshPhongMaterial({
      color: 0xa5d8ff, emissive: 0x12305a, specular: 0xffffff, shininess: 120,
      transparent: true, opacity: 0.62, side: THREE.DoubleSide, flatShading: true
    }), DN);
    debris.userData.items = [];
    var dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), ds = new THREE.Vector3(), dp = new THREE.Vector3();
    for (var i = 0; i < DN; i++) {
      var dir = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).normalize();
      var rad = 25 + Math.pow(Math.random(), 0.7) * 120;
      var item = {
        p: dir.multiplyScalar(rad), s: 0.35 + Math.pow(Math.random(), 2) * 2.4,
        ax: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        sp: (Math.random() - 0.5) * 1.2, a0: Math.random() * TAU
      };
      debris.userData.items.push(item);
      dq.setFromAxisAngle(item.ax, item.a0);
      dm.compose(dp.copy(item.p), dq, ds.set(item.s, item.s, item.s));
      debris.setMatrixAt(i, dm);
    }
    G.add(debris);

    // Sterne und Nebel ganz außen
    var SN = [1600, 2600, 3600][a.tier] || 2200;
    var sp = new Float32Array(SN * 3), sc = new Float32Array(SN * 3);
    for (var s = 0; s < SN; s++) {
      var v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
        .multiplyScalar(420 + Math.random() * 420);
      sp[s * 3] = v.x; sp[s * 3 + 1] = v.y; sp[s * 3 + 2] = v.z;
      var warm = Math.random() < 0.12, cool = Math.random() < 0.3;
      sc[s * 3] = warm ? 1 : (cool ? 0.75 : 0.95);
      sc[s * 3 + 1] = warm ? 0.86 : (cool ? 0.88 : 0.95);
      sc[s * 3 + 2] = warm ? 0.6 : 1;
    }
    var sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
    starsFar = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }));
    G.add(starsFar);

    var neb = cloudSprite();
    [[0x2563eb, -420, 120, -560, 520], [0x7c3aed, 380, -60, -620, 460], [0xe2231a, -260, -220, -420, 380],
     [0x0ea5e9, 520, 200, 120, 520], [0x6d28d9, -560, 40, 260, 560], [0xfb923c, 120, 320, -380, 340]].forEach(function (n) {
      var m = new THREE.SpriteMaterial({ map: neb, color: n[0], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.34 });
      var spr = new THREE.Sprite(m);
      spr.position.set(n[1], n[2], n[3]);
      spr.scale.set(n[4], n[4], 1);
      G.add(spr);
    });

    buildKeys(stage.clientWidth / Math.max(1, stage.clientHeight));
    buildUi();
    bindInput();

    // Teure Texturen erst, wenn die Schriften da sind – das Intro läuft schon.
    var fontsReady = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load("100px Bangers"), document.fonts.load("30px Anton"), document.fonts.load("600 20px Barlow")]).catch(function () {})
      : Promise.resolve();
    fontsReady.then(function () {
      ring.material.map = ringTexture();
      ring.material.needsUpdate = true;
      moon.material.map = moonTexture();
      moon.material.needsUpdate = true;
      buildShards();
      buildEarthTextures(function (big, cl) {
        earthTex = new THREE.CanvasTexture(big);
        earthTex.anisotropy = 4;
        earth.material.map = earthTex;
        earth.material.color.set(0xffffff);
        earth.material.emissive.set(0x040a1c);
        earth.material.needsUpdate = true;
        cloudTex = new THREE.CanvasTexture(cl);
        clouds.material.map = cloudTex;
        clouds.material.needsUpdate = true;
        clouds.visible = true;
      });
    });
  }

  function buildShards() {
    var k = 0;
    function next() {
      if (k >= N) { built = true; return; }
      var e = STORY[k];
      var pts = shardShape(strHash(e.id) ^ 0x5bd1e995);
      var geo = shardGeometry(pts);
      var tex = new THREE.CanvasTexture(shardCanvas(e, k));
      tex.anisotropy = 4;
      var front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, transparent: true }));
      front.material.color.setScalar(0.86);
      var back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0c1838, side: THREE.BackSide, transparent: true, opacity: 0.88 }));
      var lp = pts.map(function (p) { return new THREE.Vector3((p[0] - 0.5) * SW, (0.5 - p[1]) * SH, 0.02); });
      var line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(lp),
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 }));
      var grp = new THREE.Group();
      grp.add(front, back, line);
      var s = shardLocal(k);
      grp.position.set(s.x, s.y, s.z);
      grp.rotation.set((Math.random() - 0.5) * 0.12, s.th, (Math.random() - 0.5) * 0.14);
      grp.userData.k = k;
      front.userData.k = k;
      back.userData.k = k;
      G.add(grp);
      shardObjs.push({ k: k, group: grp, front: front, back: back, line: line, base: grp.position.clone(), rot: grp.rotation.clone(), ph: Math.random() * TAU, glow: 0 });
      k++;
      window.setTimeout(next, 0);
    }
    next();
  }

  /* ==========================================================================
     OBERFLÄCHE (HUD, Panel, Liste)
     ========================================================================== */
  function $(id) { return document.getElementById(id); }

  function buildUi() {
    ui.hud = $("g2-hud");
    ui.prev = $("g2-prev");
    ui.next = $("g2-next");
    ui.now = $("g2-now");
    ui.nowDate = $("g2-now-date");
    ui.nowTitle = $("g2-now-title");
    ui.listBtn = $("g2-list-btn");
    ui.move = $("g2-move");
    ui.recenter = $("g2-recenter");
    ui.tip = $("g2-tip");
    ui.panel = $("g2-panel");
    ui.pDate = $("g2-panel-date");
    ui.pTitle = $("g2-panel-title");
    ui.pText = $("g2-panel-text");
    ui.pPrev = $("g2-panel-prev");
    ui.pNext = $("g2-panel-next");
    ui.pLink = $("g2-panel-link");
    ui.pClose = $("g2-panel-close");
    ui.list = $("g2-list");
    ui.listOl = $("g2-list-items");
    ui.listClose = $("g2-list-close");
    if (!ui.hud) { return; }

    // Liste aller Einträge
    STORY.forEach(function (e, k) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "g2-list__item";
      b.innerHTML = '<span class="g2-list__date"></span><span class="g2-list__title"></span>';
      b.firstChild.textContent = e.dateLabel;
      b.lastChild.textContent = e.title;
      b.addEventListener("click", function () { closeList(); goTo(k); openPanel(k); });
      li.appendChild(b);
      ui.listOl.appendChild(li);
    });

    ui.prev.addEventListener("click", function () { step(-1); });
    ui.next.addEventListener("click", function () { step(1); });
    ui.now.addEventListener("click", function () { if (activeK >= 0) { openPanel(activeK); } else { goTo(0); } });
    ui.listBtn.addEventListener("click", function () { if (ui.list.hidden) { openList(); } else { closeList(); } });
    ui.listClose.addEventListener("click", closeList);
    ui.pClose.addEventListener("click", closePanel);
    ui.pPrev.addEventListener("click", function () { if (openK > 0) { goTo(openK - 1); openPanel(openK - 1); } });
    ui.pNext.addEventListener("click", function () { if (openK < N - 1) { goTo(openK + 1); openPanel(openK + 1); } });
    ui.recenter.addEventListener("click", function () { pan.x = pan.y = pan.vx = pan.vy = 0; zoomT = 0; });
    ui.move.addEventListener("click", function () {
      var on = ui.move.getAttribute("aria-pressed") !== "true";
      ui.move.setAttribute("aria-pressed", on ? "true" : "false");
      root.classList.toggle("g2-free", on);
    });
    document.addEventListener("keydown", onKey);
  }

  function stationScroll(k) {
    var top = window.scrollY + track.getBoundingClientRect().top;
    return top + (INTRO + W_FIRST + k * PER) * vh + 2;
  }

  function goTo(k) {
    k = clamp(k, 0, N - 1);
    pan.vx = pan.vy = 0;
    window.scrollTo({ top: stationScroll(k), behavior: "smooth" });
  }

  function step(d) {
    var k = activeK < 0 ? (d > 0 ? 0 : -1) : activeK + d;
    if (k < 0) {
      window.scrollTo({ top: window.scrollY + track.getBoundingClientRect().top + (INTRO + APPROACH) * vh, behavior: "smooth" });
      return;
    }
    goTo(k);
    if (openK >= 0) { openPanel(clamp(k, 0, N - 1)); }
  }

  function openPanel(k) {
    var e = STORY[k];
    if (!e || !ui.panel) { return; }
    openK = k;
    ui.pDate.textContent = e.dateLabel;
    ui.pTitle.textContent = e.title;
    ui.pText.innerHTML = e.html;
    ui.pText.scrollTop = 0;
    ui.pLink.href = "geschichte-v3.html#" + e.id;
    ui.pPrev.disabled = k <= 0;
    ui.pNext.disabled = k >= N - 1;
    ui.panel.hidden = false;
    root.classList.add("g2-reading");
  }

  function closePanel() {
    if (!ui.panel) { return; }
    ui.panel.hidden = true;
    openK = -1;
    root.classList.remove("g2-reading");
  }

  function openList() { ui.list.hidden = false; ui.listBtn.setAttribute("aria-expanded", "true"); }
  function closeList() { ui.list.hidden = true; ui.listBtn.setAttribute("aria-expanded", "false"); }

  function onKey(e) {
    if (!exploring) { return; }
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) { return; }
    var k = e.key;
    if (k === "Escape") { closePanel(); closeList(); return; }
    var d = 4;
    if (k === "a" || k === "A" || k === "ArrowLeft") { pan.vx -= d; e.preventDefault(); }
    else if (k === "d" || k === "D" || k === "ArrowRight") { pan.vx += d; e.preventDefault(); }
    else if (k === "w" || k === "W") { pan.vy += d; }
    else if (k === "s" || k === "S") { pan.vy -= d; }
    else if (k === "+" || k === "=") { zoomT = clamp(zoomT - 6, -9, 70); }
    else if (k === "-" || k === "_") { zoomT = clamp(zoomT + 6, -9, 70); }
    else if (k === "0" || k === "r" || k === "R") { pan.x = pan.y = pan.vx = pan.vy = 0; zoomT = 0; }
    else if (k === "j" || k === "J") { step(1); }
    else if (k === "k" || k === "K") { step(-1); }
    else { return; }
    hideTip();
  }

  var tipTimer = 0;
  function hideTip() {
    if (ui.tip && !ui.tip.classList.contains("is-gone")) { ui.tip.classList.add("is-gone"); }
  }

  /* ==========================================================================
     MAUS UND FINGER
     ========================================================================== */
  var raycaster = null, mouse = null;
  var pointers = {}, dragging = false, downX = 0, downY = 0, moved = 0, pinch0 = 0, zoom0 = 0;
  var hoverPending = false, lastHoverEvt = null;

  function bindInput() {
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    canvas.addEventListener("pointerdown", function (e) {
      if (!exploring) { return; }
      var touchMove = e.pointerType !== "mouse" && !root.classList.contains("g2-free");
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      downX = e.clientX; downY = e.clientY; moved = 0;
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var p = pointers[ids[0]], q2 = pointers[ids[1]];
        pinch0 = Math.hypot(p.x - q2.x, p.y - q2.y);
        zoom0 = zoomT;
      }
      if (touchMove) { return; }
      dragging = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    });

    canvas.addEventListener("pointermove", function (e) {
      if (!exploring) { return; }
      var prev = pointers[e.pointerId];
      if (prev) {
        var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        prev.x = e.clientX; prev.y = e.clientY;
        var ids = Object.keys(pointers);
        if (ids.length === 2 && pinch0 > 0) {
          var p = pointers[ids[0]], q2 = pointers[ids[1]];
          var d = Math.hypot(p.x - q2.x, p.y - q2.y);
          zoomT = clamp(zoom0 - (d - pinch0) * 0.08, -9, 70);
          return;
        }
        if (dragging) {
          moved += Math.abs(dx) + Math.abs(dy);
          var dist = 16 + zoom;
          var f = (2 * dist * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, vh);
          pan.x -= dx * f;
          pan.y += dy * f;
          pan.vx = -dx * f * 30;
          pan.vy = dy * f * 30;
          if (moved > 6) { hideTip(); canvas.classList.add("is-dragging"); }
          return;
        }
      }
      if (e.pointerType === "mouse") {
        lastHoverEvt = e;
        if (!hoverPending) {
          hoverPending = true;
          window.requestAnimationFrame(function () { hoverPending = false; doHover(lastHoverEvt); });
        }
      }
    });

    function up(e) {
      var was = pointers[e.pointerId];
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) { pinch0 = 0; }
      if (!exploring || !was) { dragging = false; return; }
      var isTap = moved < 7 && Math.hypot(e.clientX - downX, e.clientY - downY) < 7;
      if (dragging) {
        dragging = false;
        canvas.classList.remove("is-dragging");
      }
      if (isTap) {
        var k = pick(e.clientX, e.clientY);
        if (k >= 0) { hideTip(); goTo(k); openPanel(k); }
      }
    }
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", function (e) { delete pointers[e.pointerId]; dragging = false; pinch0 = 0; });

    canvas.addEventListener("wheel", function (e) {
      if (!exploring || !e.ctrlKey) { return; }
      e.preventDefault();
      zoomT = clamp(zoomT + e.deltaY * 0.05, -9, 70);
    }, { passive: false });

    canvas.addEventListener("dblclick", function () {
      if (!exploring) { return; }
      pan.x = pan.y = pan.vx = pan.vy = 0;
      zoomT = 0;
    });
  }

  function pick(cx, cy) {
    if (!shardObjs.length) { return -1; }
    var r = canvas.getBoundingClientRect();
    mouse.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(mouse, camera);
    var list = [];
    shardObjs.forEach(function (o) { list.push(o.front, o.back); });
    var hit = raycaster.intersectObjects(list, false);
    return hit.length ? hit[0].object.userData.k : -1;
  }

  function doHover(e) {
    if (!e || !exploring || dragging) { return; }
    var k = pick(e.clientX, e.clientY);
    if (k !== hoverK) {
      hoverK = k;
      canvas.classList.toggle("is-pointing", k >= 0);
    }
  }

  /* ==========================================================================
     JEDES BILD
     ========================================================================== */
  function readW() {
    var s = -track.getBoundingClientRect().top / vh;
    return Math.max(0, s - INTRO);
  }

  function keyAt(i) { return keys[clamp(i, 0, keys.length - 1)]; }

  function cr(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  function samplePath(w, out, outT) {
    var j = 0;
    while (j < keys.length - 2 && w >= keys[j + 1].w) { j++; }
    var a = keys[j], b = keys[j + 1];
    var f = smoother(clamp((w - a.w) / Math.max(1e-6, b.w - a.w), 0, 1));
    var p0 = keyAt(j - 1), p3 = keyAt(j + 2);
    for (var c = 0; c < 3; c++) {
      out[c] = cr(p0.pos[c], a.pos[c], b.pos[c], p3.pos[c], f);
      outT[c] = cr(p0.tgt[c], a.tgt[c], b.tgt[c], p3.tgt[c], f);
    }
    return { fov: lerp(a.fov, b.fov, f), j: j, f: f };
  }

  var P = [0, 0, 0], T = [0, 0, 0];
  var introPos = null;

  function update(dt, t, q) {
    if (!G) { return; }
    timeNow = t;
    G.position.set(api.imp.x, api.imp.y, EZ);
    G.visible = q > 0.55;
    if (!G.visible) { exploring = false; return; }

    wRaw = readW();
    var diff = wRaw - wS;
    wS += diff * (1 - Math.exp(-dt * 5));
    if (Math.abs(diff) < 0.0004) { wS = wRaw; }

    // Erde, Wolken, Ring, Mond, Trümmer
    // Die Erde zeigt immer mit dem MUDE-Schriftzug zur Kamera (Logo bei u = 0.25 =
    // lokale +Z-Achse). Sie schaukelt nur leicht hin und her, statt sich mit der
    // Zeit wegzudrehen – so sieht man nie nur die Rückseite (Wunsch vom 03.12.2026).
    var zielY = Math.atan2(camera.position.x - G.position.x, camera.position.z - G.position.z) - 0.1 + Math.sin(t * 0.12) * 0.08;
    var dyE = Math.atan2(Math.sin(zielY - earth.rotation.y), Math.cos(zielY - earth.rotation.y));
    earth.rotation.y += dyE * (1 - Math.exp(-dt * 2.5));
    clouds.rotation.y = earth.rotation.y + t * 0.012;
    ring.rotation.y = t * 0.06;
    var ma = t * 0.05 + 1.2;
    moon.position.set(Math.cos(ma) * 118, 14 + Math.sin(ma * 0.7) * 10, Math.sin(ma) * 118);
    moon.rotation.y = t * 0.03;
    if (debris) {
      var items = debris.userData.items;
      var m4 = update.m4 || (update.m4 = new THREE.Matrix4());
      var qq = update.qq || (update.qq = new THREE.Quaternion());
      var sv = update.sv || (update.sv = new THREE.Vector3());
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        qq.setFromAxisAngle(it.ax, it.a0 + t * it.sp);
        sv.set(it.s, it.s, it.s);
        m4.compose(it.p, qq, sv);
        debris.setMatrixAt(i, m4);
      }
      debris.instanceMatrix.needsUpdate = true;
      debris.rotation.y = t * 0.01;
    }

    // Splitter: leicht schweben, der aktuelle leuchtet
    var nearK = clamp(Math.round((wS - W_FIRST) / PER), 0, N - 1);
    activeK = wS < W_FIRST - FIRST * 0.5 ? -1 : nearK;
    for (var s = 0; s < shardObjs.length; s++) {
      var o = shardObjs[s];
      var focus = (o.k === activeK ? 1 : 0) + (o.k === hoverK ? 0.7 : 0) + (o.k === openK ? 0.6 : 0);
      o.glow += (Math.min(1, focus) - o.glow) * (1 - Math.exp(-dt * 6));
      o.group.position.set(o.base.x, o.base.y + Math.sin(t * 0.6 + o.ph) * 0.35, o.base.z);
      o.group.rotation.x = o.rot.x + Math.sin(t * 0.4 + o.ph) * 0.03;
      o.group.rotation.z = o.rot.z + Math.cos(t * 0.35 + o.ph) * 0.03;
      var sc = 1 + o.glow * 0.06;
      o.group.scale.set(sc, sc, sc);
      o.front.material.color.setScalar(0.8 + o.glow * 0.2);
      o.line.material.opacity = 0.4 + o.glow * 0.6;
      o.line.material.color.setHex(o.glow > 0.5 ? 0xfbbf24 : 0x7dd3fc);
    }

    // Nach dem Intro übernimmt diese Datei die Kamera
    var was = exploring;
    exploring = wS > 0.0005 || wRaw > 0.001;
    root.classList.toggle("g2-explore", wS > 0.3);
    // Solange die Bühne festhängt, stört der schwebende Icon-Schalter
    root.classList.toggle("g2-pinned", wS > 0.02 && wRaw < W_END - 0.02);
    if (!exploring) {
      if (was) { closePanel(); closeList(); }
      return;
    }

    // Startpose = wo das Intro die Kamera gerade hat (lokal zur Erde)
    var k0 = keys[0];
    k0.pos = [camera.position.x - G.position.x, camera.position.y - G.position.y, camera.position.z - G.position.z];
    camera.getWorldDirection(tmpA);
    k0.tgt = [k0.pos[0] + tmpA.x * 80, k0.pos[1] + tmpA.y * 80, k0.pos[2] + tmpA.z * 80];
    k0.fov = camera.fov;
    var roll0 = camera.rotation.z;

    var info = samplePath(wS, P, T);

    // Freies Umsehen: Trägheit, und beim Weiterscrollen langsam zurück auf die Bahn
    if (!dragging) {
      pan.x += pan.vx * dt;
      pan.y += pan.vy * dt;
      pan.vx *= Math.exp(-dt * 4);
      pan.vy *= Math.exp(-dt * 4);
      if (Math.abs(diff) > 0.002) {
        pan.x *= Math.exp(-dt * 1.4);
        pan.y *= Math.exp(-dt * 1.4);
      }
    }
    pan.x = clamp(pan.x, -34, 34);
    pan.y = clamp(pan.y, -24, 24);
    zoom += (zoomT - zoom) * (1 - Math.exp(-dt * 6));

    tmpA.set(P[0], P[1], P[2]).add(G.position);           // Kamera
    tmpB.set(T[0], T[1], T[2]).add(G.position);           // Ziel
    tmpC.subVectors(tmpB, tmpA).normalize();              // vorwärts
    var right = update.r || (update.r = new THREE.Vector3());
    var upc = update.u || (update.u = new THREE.Vector3());
    right.crossVectors(tmpC, upV).normalize();
    upc.crossVectors(right, tmpC).normalize();
    var fade = sstep(0.05, 0.6, wS); // direkt am Übergang noch nicht verschieben
    tmpA.addScaledVector(right, pan.x * fade).addScaledVector(upc, pan.y * fade).addScaledVector(tmpC, -zoom * fade);
    tmpB.addScaledVector(right, pan.x * fade).addScaledVector(upc, pan.y * fade);

    camera.position.copy(tmpA);
    camera.up.set(0, 1, 0);
    camera.lookAt(tmpB);
    var roll = roll0 * (1 - sstep(0, APPROACH * 0.75, wS)) + Math.sin(t * 0.21) * 0.01 * sstep(0, 1, wS);
    camera.rotateZ(roll);
    var fov = info.j === 0 ? lerp(k0.fov, keys[1].fov, smoother(clamp(wS / APPROACH, 0, 1))) : info.fov;
    if (Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
      var size = update.sz || (update.sz = new THREE.Vector2());
      renderer.getDrawingBufferSize(size);
      api.pointScale.value = (size.y / 2) / Math.tan((camera.fov * Math.PI) / 360);
    }

    updateHud();
  }

  var hudK = -2;
  function updateHud() {
    if (!ui.hud) { return; }
    if (activeK === hudK) { return; }
    hudK = activeK;
    if (activeK < 0) {
      ui.nowDate.textContent = "Die Erde";
      ui.nowTitle.textContent = "MUDE · Marvel Universe Deutsch";
    } else {
      ui.nowDate.textContent = STORY[activeK].dateLabel;
      ui.nowTitle.textContent = STORY[activeK].title;
    }
    ui.prev.disabled = activeK < 0;
    ui.next.disabled = activeK >= N - 1;
  }

  /* ==========================================================================
     GRÖSSE
     ========================================================================== */
  var anchors = {};
  function layout(w, h) {
    vh = h || window.innerHeight;
    if (!track) { return; }
    var asp = (w || window.innerWidth) / Math.max(1, vh);
    if (Math.abs(asp - keyAspect) > 0.02) { buildKeys(asp); }
    track.style.height = Math.round((TOTAL + 1) * vh) + "px";
    [["erde", INTRO + APPROACH], ["splitter", INTRO + W_FIRST]].forEach(function (a) {
      var el = anchors[a[0]];
      if (!el) {
        el = document.createElement("span");
        el.id = a[0];
        el.className = "g2-anchor";
        el.setAttribute("aria-hidden", "true");
        track.appendChild(el);
        anchors[a[0]] = el;
      }
      el.style.top = Math.round(a[1] * vh) + "px";
    });
  }

  // Direktlink (#erde, #splitter) nach dem Aufbau anspringen
  window.addEventListener("load", function () {
    var id = (location.hash || "").slice(1);
    if (anchors[id]) { anchors[id].scrollIntoView({ behavior: "instant", block: "start" }); }
  });
})();
