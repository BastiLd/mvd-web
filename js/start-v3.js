/* ==========================================================================
   Startseite V3 – die Scroll-Bühne

   Die Seite bekommt ein hohes Scroll-Feld (#sx) mit einer festgehaltenen
   Bühne. Die Scroll-Position wird in „Bildschirme“ umgerechnet (t = 0 … ENDE)
   und daraus berechnet, wo jedes Element gerade steht:

     0.0 – 1.0  Das Video wächst, bis es die ganze Höhe füllt
     1.05 – 1.8 Es kippt nach hinten um wie ein Klotz (Aufprall mit Splittern)
     2.0 – 3.2  Die drei Punkte fliegen von oben, links und rechts herein,
                dann das Bild von links und die Vision von rechts unten
     3.9 – 4.5  Alles fliegt wieder hinaus
     4.4 – 6.7  „Was dich erwartet“ mit den vier Bildern (schmal: einzeln)
     ab 6.5     Mitmachen + die Kacheln Geschichte / Multiversum / Community

   Ohne JavaScript, mit „Bewegung reduzieren“ oder auf sehr flachen
   Bildschirmen bleibt alles eine normale Seite (html ohne .sx-on).
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var sx = document.getElementById("sx");
  if (!sx || !window.requestAnimationFrame) { return; }
  if (document.documentElement.classList.contains("handy")) { return; }   // Handy: js/start-handy.js
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }

  var stage = sx.querySelector(".sx-stage");
  function $(sel) { return sx.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(sx.querySelectorAll(sel)); }

  var scenes = {
    hero: $(".sx-scene--hero"),
    idee: $(".sx-scene--idee"),
    cards: $(".sx-scene--cards"),
    end: $(".sx-scene--end")
  };
  var grow = $(".sx-grow"), fall = $(".sx-fall"), frame = $(".vhero__frame");
  var video = $(".vhero__video");
  var burstCanvas = $(".sx-burst");

  var vw = 0, vh = 0, narrow = false, on = false;
  var END = 8, OFF = 0;
  var TL = [], WIN = {}, ANCHOR = {};
  var fitScale = { hero: 1, idee: 1, cards: 1, end: 1 };
  var rest = { S: 1, dx: 0, dy: 0 };
  var trackTop = 0;
  var cur = 0, target = 0, prevT = 0, running = false, last = 0;

  /* ------------------------------------------------------------ Helfer */
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function seg(t, a, b) { return clamp01((t - a) / (b - a)); }

  var KEYS = ["x", "y", "s", "rx", "ry", "rz", "o"];
  var REST = { x: 0, y: 0, s: 1, rx: 0, ry: 0, rz: 0, o: 1 };

  function full(p) {
    var o = {};
    KEYS.forEach(function (k) { o[k] = p && p[k] != null ? p[k] : (k === "o" ? 0 : REST[k]); });
    return o;
  }

  function lerpPose(a, b, k) {
    var o = {};
    KEYS.forEach(function (key) { o[key] = a[key] + (b[key] - a[key]) * k; });
    return o;
  }

  function apply(el, p) {
    var atRest = Math.abs(p.x) < 1e-4 && Math.abs(p.y) < 1e-4 && Math.abs(p.s - 1) < 1e-4 &&
      Math.abs(p.rx) < 0.01 && Math.abs(p.ry) < 0.01 && Math.abs(p.rz) < 0.01 && p.o > 0.999;
    if (atRest) {
      if (el._sx !== 1) {
        el.style.transform = "";
        el.style.opacity = "";
        el.style.visibility = "";
        el.classList.remove("sx-fly");
        el._sx = 1;
      }
      return;
    }
    el._sx = 0;
    el.classList.add("sx-fly");
    el.style.transform = "translate3d(" + (p.x * vw).toFixed(1) + "px," + (p.y * vh).toFixed(1) + "px,0)" +
      " perspective(900px) rotateX(" + p.rx.toFixed(2) + "deg) rotateY(" + p.ry.toFixed(2) + "deg)" +
      " rotate(" + p.rz.toFixed(2) + "deg) scale(" + p.s.toFixed(4) + ")";
    el.style.opacity = p.o.toFixed(3);
    el.style.visibility = p.o < 0.004 ? "hidden" : "";
  }

  function clearStyles(el) {
    el.style.transform = "";
    el.style.opacity = "";
    el.style.visibility = "";
    el.classList.remove("sx-fly");
    el.removeAttribute("data-sx");
    el._sx = 1;
  }

  /* ----------------------------------------------------------- Zeitplan */
  function add(el, from, inWin, to, outWin) {
    if (typeof el === "string") { el = $(el); }
    if (!el) { return; }
    el.setAttribute("data-sx", "");
    TL.push({ el: el, from: from ? full(from) : null, inW: inWin, to: to ? full(to) : null, outW: outWin });
  }

  function buildTimeline() {
    TL.forEach(function (it) { clearStyles(it.el); });
    TL = [];

    // Hero: Text und Splitter weichen, während das Video wächst
    add(".vhero__lockup", null, null, { y: 0.16, s: 0.94 }, [0.0, 0.34]);
    add(".vhero__claim", null, null, { y: 0.2, s: 0.94 }, [0.03, 0.37]);
    add(".vhero__actions", null, null, { y: 0.24, s: 0.94 }, [0.06, 0.4]);
    add(".s3-float", null, null, { s: 2.3 }, [0.0, 0.95]);
    add(".sx-hint", null, null, { y: 0.04 }, [0.0, 0.07]);

    // Die Idee
    var B = $$(".s3-idee .badge");
    add(B[0], { y: -0.75, rz: -14, s: 1.15 }, [2.0, 2.42], { y: -0.7, rz: 10 }, [3.9, 4.25]);
    add(B[1], { x: -0.95, rz: 16 }, [2.1, 2.52], { x: -0.95, rz: -12 }, [3.95, 4.3]);
    add(B[2], { x: 0.95, rz: -16 }, [2.2, 2.62], { x: 0.95, rz: 12 }, [4.0, 4.35]);
    add(".s3-idee__art", { x: -0.95, ry: 55, rz: -16, s: 0.75 }, [2.45, 3.0],
      { x: -0.9, y: -0.25, rz: -28, s: 0.6 }, [4.0, 4.45]);
    add(".s3-idee .feature__card", { x: 0.75, y: 0.75, rz: 14, s: 0.85 }, [2.6, 3.15],
      { x: 0.85, y: 0.45, rz: 18, s: 0.8 }, [4.05, 4.5]);

    // Was dich erwartet
    var C = $$(".sx-scene--cards .card");
    if (!narrow) {
      OFF = 0;
      add(".sx-scene--cards .section-title", { y: -0.55, s: 1.5 }, [4.4, 4.8], { y: -0.6, s: 0.8 }, [6.0, 6.35]);
      add(".sx-scene--cards .cards__note", { y: 0.1 }, [4.55, 4.9], { y: -0.1 }, [6.0, 6.3]);
      add(C[0], { x: -0.85, ry: 70, rz: -10, s: 0.8 }, [4.6, 5.1], { y: -0.95, rx: 45, s: 0.55, rz: -14 }, [6.05, 6.5]);
      add(C[1], { y: 0.95, rx: -55, s: 0.8 }, [4.7, 5.2], { y: -1.0, rx: 45, s: 0.55 }, [6.1, 6.55]);
      add(C[2], { x: 0.85, ry: -70, rz: 10, s: 0.8 }, [4.8, 5.3], { y: -0.95, rx: 45, s: 0.55, rz: 14 }, [6.15, 6.6]);
      add(C[3], { x: 0.95, y: 0.5, ry: -60, rz: 12, s: 0.8 }, [4.9, 5.4], { y: -0.95, rx: 45, s: 0.55, rz: 16 }, [6.2, 6.65]);
      ANCHOR.creator = 5.38;
    } else {
      // Schmal: die drei Karten liegen übereinander und kommen nacheinander
      OFF = 2;
      add(".sx-scene--cards .section-title", { y: -0.55, s: 1.4 }, [4.4, 4.75], { y: -0.6, s: 0.8 }, [8.05, 8.4]);
      add(".sx-scene--cards .cards__note", { y: 0.1 }, [4.5, 4.85], { y: -0.1 }, [8.05, 8.35]);
      add(C[0], { x: -1.05, rz: -12 }, [4.6, 4.95], { x: -1.05, rz: -14 }, [5.45, 5.75]);
      add(C[1], { x: 1.05, rz: 12 }, [5.5, 5.85], { x: 1.05, rz: 14 }, [6.3, 6.6]);
      add(C[2], { y: 0.9, rx: -40, s: 0.85 }, [6.35, 6.7], { x: -1.05, rz: -14 }, [7.2, 7.5]);
      add(C[3], { x: 1.05, rz: 12 }, [7.25, 7.6], { y: -0.9, rx: 40, s: 0.6 }, [8.1, 8.45]);
      ANCHOR.creator = 4.98;
    }

    // Abschluss
    var o = OFF;
    add(".s3-cta", { s: 0.25, rx: 35, y: 0.1 }, [6.5 + o, 7.05 + o], null, null);
    var T = $$(".s3-end .s3-tile");
    add(T[0], { y: 0.8, rz: -8 }, [6.8 + o, 7.2 + o], null, null);
    add(T[1], { y: 0.85 }, [6.88 + o, 7.28 + o], null, null);
    add(T[2], { y: 0.8, rz: 8 }, [6.96 + o, 7.36 + o], null, null);

    END = 8 + o;
    WIN = { hero: [-1, 2.35], idee: [1.95, 4.55], cards: [4.35, 6.65 + o], end: [6.45 + o, 99] };
    ANCHOR.idee = 3.32;
    ANCHOR.kontakt = 7.45 + o;
  }

  function poseAt(it, t) {
    if (it.outW && t >= it.outW[0]) {
      return lerpPose(REST, it.to, easeIn(seg(t, it.outW[0], it.outW[1])));
    }
    if (it.inW) {
      return lerpPose(it.from, REST, easeOut(seg(t, it.inW[0], it.inW[1])));
    }
    return REST;
  }

  /* -------------------------------------------- Das Video: wachsen + umkippen */
  function heroFrame(t) {
    var g = easeInOut(seg(t, 0, 1));
    var f = fitScale.hero || 1;
    var S = 1 + (rest.S - 1) * g;
    var dx = (rest.dx * g) / f, dy = (rest.dy * g) / f;

    var u = seg(t, 1.05, 1.8), ang;
    if (u < 0.86) { var v = u / 0.86; ang = 90 * v * v; }
    else { var w = (u - 0.86) / 0.14; ang = 90 - 7 * Math.sin(Math.PI * w) * (1 - w * 0.3); }

    var sink = seg(t, 1.84, 2.3);
    grow.style.transform = g > 0 ? "translate3d(" + dx.toFixed(1) + "px," + (dy + sink * vh * 0.12 / f).toFixed(1) + "px,0) scale(" + S.toFixed(4) + ")" : "";
    grow.style.perspective = (1300 / (f * S)).toFixed(1) + "px";
    grow.style.opacity = sink > 0 ? (1 - easeIn(sink)).toFixed(3) : "";
    grow.style.setProperty("--sx-shadow", (Math.min(1, u * 1.4) * (1 - sink)).toFixed(3));
    fall.style.transform = ang > 0.01 ? "rotateX(" + ang.toFixed(2) + "deg)" : "";

    // Aufprall – nur beim Herunterscrollen. Der Hintergrund (js/cosmos-v3.js)
    // lässt daraufhin die Creator-Splitter herauffliegen.
    if (prevT < 1.79 && t >= 1.79) { burst(); signal("mude:slam", false); }
    // Wieder ganz oben beim Logo: die Creator-Splitter verschwinden
    if (prevT >= 1.0 && t < 1.0) { signal("mude:reset"); }
  }

  function signal(name, instant) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: { instant: !!instant } })); } catch (e) { /* alter Browser */ }
  }

  /* ------------------------------------------------------------ Aufprall */
  var bctx = burstCanvas ? burstCanvas.getContext("2d") : null;
  var parts = [], shock = 0, burstRun = false, bLast = 0, BDPR = 1;
  var COLS = ["186,230,253", "125,211,252", "255,255,255", "226,35,26", "251,191,36", "147,197,253"];

  function burst() {
    if (!bctx) { return; }
    BDPR = (window.MUDE_LEISTUNG ? window.MUDE_LEISTUNG.dprHg(2) : Math.min(window.devicePixelRatio || 1, 2));
    burstCanvas.width = Math.round(vw * BDPR);
    burstCanvas.height = Math.round(vh * BDPR);
    var cx = vw / 2, y = vh - 4, half = Math.min(vw, vh) / 2;
    for (var i = 0; i < 96; i++) {
      var m = 3 + Math.floor(Math.random() * 2), pts = [], off = Math.random() * 6.283;
      for (var j = 0; j < m; j++) {
        var a = off + (j / m) * 6.283 + (Math.random() - 0.5) * 0.7;
        pts.push([Math.cos(a) * (0.5 + Math.random() * 0.7), Math.sin(a) * (0.5 + Math.random() * 0.7)]);
      }
      parts.push({
        x: cx + (Math.random() * 2 - 1) * half, y: y - Math.random() * 12,
        vx: (Math.random() * 2 - 1) * 460, vy: -(260 + Math.random() * 900),
        r: Math.random() * 6.283, vr: (Math.random() * 2 - 1) * 14,
        s: 3 + Math.random() * Math.random() * 24, life: 0, max: 1.1 + Math.random() * 1.1,
        col: COLS[Math.floor(Math.random() * COLS.length)], pts: pts
      });
    }
    for (var k = 0; k < 28; k++) {
      parts.push({
        dust: true, x: cx + (Math.random() * 2 - 1) * half * 1.1, y: y - Math.random() * 20,
        vx: (Math.random() * 2 - 1) * 240, vy: -(10 + Math.random() * 90),
        s: 14 + Math.random() * 30, g: 50 + Math.random() * 120, life: 0, max: 1.3 + Math.random() * 1.1
      });
    }
    shock = 1;
    stage.classList.remove("sx-shake");
    void stage.offsetWidth;
    stage.classList.add("sx-shake");
    window.setTimeout(function () { stage.classList.remove("sx-shake"); }, 560);
    if (!burstRun) { burstRun = true; bLast = 0; window.requestAnimationFrame(burstFrame); }
  }

  function burstFrame(now) {
    var dt = bLast ? Math.min(0.05, (now - bLast) / 1000) : 0.016;
    bLast = now;
    bctx.setTransform(BDPR, 0, 0, BDPR, 0, 0);
    bctx.clearRect(0, 0, vw, vh);

    if (shock > 0) {
      shock = Math.max(0, shock - dt * 1.6);
      var k = 1 - shock;
      var rad = 40 + k * vw * 0.7;
      bctx.save();
      bctx.translate(vw / 2, vh - 4);
      bctx.scale(1, 0.12);
      var g = bctx.createRadialGradient(0, 0, rad * 0.55, 0, 0, rad);
      g.addColorStop(0, "rgba(186,230,253,0)");
      g.addColorStop(0.8, "rgba(186,230,253," + (0.55 * shock).toFixed(3) + ")");
      g.addColorStop(1, "rgba(186,230,253,0)");
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(0, 0, rad, 0, 6.283);
      bctx.fill();
      bctx.restore();
      var fl = bctx.createLinearGradient(0, vh, 0, vh - 160);
      fl.addColorStop(0, "rgba(255,255,255," + (0.35 * shock * shock).toFixed(3) + ")");
      fl.addColorStop(1, "rgba(255,255,255,0)");
      bctx.fillStyle = fl;
      bctx.fillRect(0, vh - 160, vw, 160);
    }

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      var fade = 1 - p.life / p.max;
      if (p.dust) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.s += p.g * dt;
        var dg = bctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
        dg.addColorStop(0, "rgba(148,163,184," + (0.22 * fade).toFixed(3) + ")");
        dg.addColorStop(1, "rgba(148,163,184,0)");
        bctx.fillStyle = dg;
        bctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
        continue;
      }
      p.vy += 1500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      bctx.save();
      bctx.translate(p.x, p.y);
      bctx.rotate(p.r);
      bctx.beginPath();
      for (var j = 0; j < p.pts.length; j++) {
        var px = p.pts[j][0] * p.s, py = p.pts[j][1] * p.s;
        if (j === 0) { bctx.moveTo(px, py); } else { bctx.lineTo(px, py); }
      }
      bctx.closePath();
      var glint = 0.5 + 0.5 * Math.sin(p.r * 3);
      bctx.fillStyle = "rgba(" + p.col + "," + ((0.18 + glint * 0.3) * fade).toFixed(3) + ")";
      bctx.fill();
      bctx.lineWidth = 1;
      bctx.strokeStyle = "rgba(255,255,255," + ((0.35 + glint * 0.5) * fade).toFixed(3) + ")";
      bctx.stroke();
      bctx.restore();
    }

    if (parts.length || shock > 0) {
      window.requestAnimationFrame(burstFrame);
    } else {
      burstRun = false;
      bctx.clearRect(0, 0, vw, vh);
    }
  }

  /* --------------------------------------------------------- Sprungmarken
     Die IDs wandern von den Abschnitten auf unsichtbare Marken im Scroll-Feld –
     so landen #idee, #creator und #kontakt (auch von anderen Seiten aus)
     genau dort, wo der Abschnitt fertig dasteht. */
  var anchors = {};
  ["idee", "creator", "kontakt"].forEach(function (id) {
    var a = document.createElement("span");
    a.className = "sx-anchor";
    a.setAttribute("aria-hidden", "true");
    a.style.cssText = "position:absolute;left:0;width:1px;height:1px;pointer-events:none;";
    anchors[id] = a;
  });
  var sceneOf = { idee: scenes.idee, creator: scenes.cards, kontakt: scenes.end };

  function moveIds(toAnchors) {
    Object.keys(anchors).forEach(function (id) {
      var scene = sceneOf[id], a = anchors[id];
      if (toAnchors) {
        if (scene.id === id) { scene.removeAttribute("id"); }
        a.id = id;
        if (!a.parentNode) { sx.appendChild(a); }
      } else {
        a.removeAttribute("id");
        if (a.parentNode) { a.parentNode.removeChild(a); }
        scene.id = id;
      }
    });
  }

  /* -------------------------------------------------------------- Layout */
  function fitScene(name) {
    var scene = scenes[name];
    var el = scene && scene.querySelector(".sx-fit");
    if (!el) { return; }
    el.style.transform = "";
    var cs = window.getComputedStyle(scene);
    var avail = scene.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var need = el.offsetHeight;
    var s = need > avail && need > 0 ? avail / need : 1;
    fitScale[name] = s;
    el.style.transform = s < 0.999 ? "scale(" + s.toFixed(4) + ")" : "";
  }

  function measureFrame() {
    grow.style.transform = "";
    fall.style.transform = "";
    var sr = stage.getBoundingClientRect(), fr = frame.getBoundingClientRect();
    if (!fr.height) { return; }
    rest.S = vh / fr.height;
    rest.dx = vw / 2 - (fr.left + fr.width / 2 - sr.left);
    rest.dy = vh - (fr.bottom - sr.top);
  }

  function wanted() {
    return window.innerHeight >= 460 && window.innerWidth >= 300;
  }

  function enable() {
    on = true;
    root.classList.add("sx-on");
    moveIds(true);
  }

  function disable() {
    on = false;
    root.classList.remove("sx-on", "sx-narrow", "sx-active");
    TL.forEach(function (it) { clearStyles(it.el); });
    TL = [];
    [grow, fall].forEach(function (el) { el.style.transform = ""; el.style.opacity = ""; el.style.perspective = ""; });
    Object.keys(scenes).forEach(function (k) {
      scenes[k].style.visibility = "";
      scenes[k].classList.remove("ruht");
      var f = scenes[k].querySelector(".sx-fit");
      if (f) { f.style.transform = ""; }
    });
    sx.style.height = "";
    moveIds(false);
  }

  function layout() {
    if (!wanted()) { if (on) { disable(); } return; }
    if (!on) { enable(); }
    vw = window.innerWidth;
    vh = window.innerHeight;
    root.style.setProperty("--sx-vh", vh + "px");
    var wasNarrow = narrow;
    narrow = vw < 760;
    root.classList.toggle("sx-narrow", narrow);
    if (!TL.length || wasNarrow !== narrow) { buildTimeline(); }

    // Ruhezustand messen: alles an seinen Platz, dann einpassen
    TL.forEach(function (it) { it.el.style.transform = ""; it.el.style.opacity = ""; it.el.style.visibility = ""; it.el._sx = 1; });
    Object.keys(scenes).forEach(function (k) { scenes[k].style.visibility = ""; scenes[k].classList.remove("ruht"); });
    Object.keys(scenes).forEach(fitScene);
    measureFrame();

    sx.style.height = Math.round((END + 1) * vh) + "px";
    trackTop = sx.getBoundingClientRect().top + window.scrollY;
    var pad = parseFloat(window.getComputedStyle(root).scrollPaddingTop) || 0;
    Object.keys(anchors).forEach(function (id) {
      anchors[id].style.top = Math.round(ANCHOR[id] * vh + pad) + "px";
    });

    target = readTarget();
    cur = target;
    prevT = cur;
    render(cur);
    // Seite wurde weiter unten geöffnet: die Creator-Splitter sind dann schon da
    if (cur >= 1.79) { signal("mude:slam", true); }
  }

  /* -------------------------------------------------------------- Zeichnen */
  function readTarget() {
    var t = (window.scrollY - trackTop) / vh;
    return t < 0 ? 0 : (t > END ? END : t);
  }

  function render(t) {
    // Der schwebende Icon-Schalter würde auf der Bühne Inhalte verdecken
    root.classList.toggle("sx-active", t < END - 0.02);
    Object.keys(WIN).forEach(function (k) {
      var w = WIN[k];
      var da = t >= w[0] && t <= w[1];
      scenes[k].style.visibility = da ? "" : "hidden";
      scenes[k].classList.toggle("ruht", !da);      // Dauer-Animationen darin stehen dann still (css/style-v3.css)
    });
    if (t <= WIN.hero[1]) { heroFrame(t); }
    for (var i = 0; i < TL.length; i++) {
      var it = TL[i];
      apply(it.el, poseAt(it, t));
    }
    // Das Video läuft mit dem Scrollen mit: oben das Standbild, während der Rahmen
    // wächst (t 0 … 1) zoomt das Video einmal ganz hinein (js/hero-video.js)
    if (video && window.MudeHero && t <= WIN.hero[1]) { window.MudeHero.setze(seg(t, 0, 1)); }
    prevT = t;
  }

  function frameLoop(now) {
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    var diff = target - cur;
    if (Math.abs(diff) < 0.0008) { cur = target; }
    else { cur += diff * (1 - Math.exp(-dt * 9)); }
    render(cur);
    if (cur !== target) { window.requestAnimationFrame(frameLoop); }
    else { running = false; last = 0; }
  }

  function onScroll() {
    if (!on) { return; }
    target = readTarget();
    if (!running) { running = true; last = 0; window.requestAnimationFrame(frameLoop); }
  }

  var rt = 0, lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener("resize", function () {
    // Handy: die Adressleiste ändert die Höhe ständig – nur bei echter Größenänderung neu messen
    if (window.innerWidth === lastW && Math.abs(window.innerHeight - lastH) < 120) { return; }
    lastW = window.innerWidth;
    lastH = window.innerHeight;
    window.clearTimeout(rt);
    rt = window.setTimeout(layout, 150);
  });
  window.addEventListener("scroll", onScroll, { passive: true });

  layout();
  // Schriften und Bilder ändern die Höhen noch – danach einmal nachmessen.
  window.addEventListener("load", function () {
    layout();
    var id = decodeURIComponent((location.hash || "").slice(1));
    if (on && anchors[id]) { anchors[id].scrollIntoView({ behavior: "instant", block: "start" }); onScroll(); }
  });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { if (on) { layout(); } }); }

  /* -------------------------------------------- Für andere Skripte (Textprüfung)
     Auf der Bühne steht ein Text nur bei einer bestimmten Scrollposition fertig da. Hier kann man
     fragen, wohin man scrollen muss, damit ein Element ruhig und ganz zu sehen ist – und ob es
     gerade zu sehen ist. */
  var SZENE_T = { hero: 0, idee: null, cards: null, end: null };
  function ruheZeit(el) {
    for (var n = el; n && n !== sx; n = n.parentElement) {
      for (var i = 0; i < TL.length; i++) {
        if (TL[i].el !== n) { continue; }
        var a = TL[i].inW ? TL[i].inW[1] : 0, b = TL[i].outW ? TL[i].outW[0] : END;
        return (a + Math.min(b, END)) / 2;
      }
    }
    var name = null;
    Object.keys(scenes).forEach(function (k) { if (scenes[k] && scenes[k].contains(el)) { name = k; } });
    if (!name) { return null; }
    SZENE_T.idee = ANCHOR.idee; SZENE_T.cards = ANCHOR.creator; SZENE_T.end = ANCHOR.kontakt;
    return SZENE_T[name];
  }
  window.MUDE_SX = {
    an: function () { return on; },
    // Scrollposition (window.scrollY), bei der das Element fertig dasteht – oder null (nicht auf der Bühne)
    yFuer: function (el) {
      if (!on || !el || !sx.contains(el)) { return null; }
      var t = ruheZeit(el);
      return t === null ? null : Math.round(trackTop + t * vh);
    },
    // steht die Bühne gerade still (fertig hingescrollt)?
    ruhig: function () { return !on || (!running && Math.abs(readTarget() - cur) < 0.002); },
    // ohne Gleiten sofort an die aktuelle Scrollposition (zum Prüfen)
    sofort: function () { if (!on) { return; } target = readTarget(); cur = target; render(cur); }
  };
})();
