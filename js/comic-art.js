/* ==========================================================================
   Comic-Bilder auf Knopfdruck (für Geschichte-Intro und Multiversum)

   Malt kleine Comic-Panels in ein Canvas: Explosionen mit Lautwörtern,
   Portale, das Auge des Watchers, Helden-Silhouetten über der Stadt,
   Planeten, Blitze, Netze, Sprechblasen … Jedes Bild entsteht aus einer
   Zahl (Seed). Gleiche Zahl = gleiches Bild, neue Zahl = neues Bild.
   Dadurch gibt es unendlich viele Beispielbilder, ohne ein einziges Foto
   laden zu müssen – und keines davon gehört Marvel.

   Benutzung:
       var rnd = MVDComicArt.rng(12345);
       MVDComicArt.paint(ctx, x, y, size, rnd);          // zufälliger Typ
       MVDComicArt.paint(ctx, x, y, size, rnd, "eye");   // fester Typ
   ========================================================================== */

(function () {
  "use strict";

  var TAU = Math.PI * 2;

  /* ------------------------------------------------------------- Zufall */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash() {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < arguments.length; i++) {
      var v = arguments[i] | 0;
      for (var k = 0; k < 4; k++) {
        h ^= (v >>> (k * 8)) & 255;
        h = Math.imul(h, 16777619) >>> 0;
      }
    }
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995) >>> 0;
    h ^= h >>> 15;
    return h >>> 0;
  }

  function pick(r, list) { return list[Math.floor(r() * list.length) % list.length]; }
  function range(r, a, b) { return a + r() * (b - a); }

  var PALETTES = [
    ["#e2231a", "#fbbf24", "#0b1026", "#ffffff"], // MUDE-Rot und Gold
    ["#2563eb", "#7dd3fc", "#050a1c", "#f8fafc"], // Kobalt und Eis
    ["#7c3aed", "#f472b6", "#0d0520", "#fde68a"], // Violett und Pink
    ["#16a34a", "#a3e635", "#04140a", "#ecfccb"], // Grün
    ["#ea580c", "#fde047", "#1c0a02", "#fff7ed"], // Orange
    ["#0891b2", "#22d3ee", "#03141a", "#ecfeff"], // Türkis
    ["#be123c", "#fb7185", "#14030a", "#ffe4e6"], // Karmin
    ["#1d4ed8", "#e2231a", "#070712", "#f1f5f9"]  // Blau-Rot
  ];

  var WORDS = ["KRAK!", "BOOM!", "WUSCH!", "ZACK!", "KLIRR!", "BÄM!", "ZAPP!", "WUMMS!",
    "KABUMM!", "ZISCH!", "PENG!", "RUMMS!", "FLASH!", "WHAM!", "POW!", "SPLITTER!"];

  var LINES = ["Dann mach es.", "Was wäre, wenn …?", "Zusammen sind wir mehr!",
    "Ein Spiegel – viele Welten.", "Jeder Splitter ein Creator.", "Marvel Universe Deutsch!",
    "Tag 0: 31. August", "Die Wurzel ist Marvel Deutschland.", "Wir brauchen mehr Splitter!",
    "Nicht ersetzen – erweitern.", "Jeder behält seinen Kanal.", "Das Multiversum ist groß."];

  /* ------------------------------------------------------------ Helfer */
  function fillBg(ctx, s, a, b, angle) {
    var x = Math.cos(angle) * s * 0.5, y = Math.sin(angle) * s * 0.5;
    var g = ctx.createLinearGradient(s / 2 - x, s / 2 - y, s / 2 + x, s / 2 + y);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }

  function halftone(ctx, s, color, step, angle, maxR, fromX, fromY) {
    ctx.save();
    ctx.fillStyle = color;
    var ca = Math.cos(angle), sa = Math.sin(angle);
    var diag = s * 1.5;
    for (var u = -diag; u < diag; u += step) {
      for (var v = -diag; v < diag; v += step) {
        var x = s / 2 + u * ca - v * sa;
        var y = s / 2 + u * sa + v * ca;
        if (x < -step || y < -step || x > s + step || y > s + step) { continue; }
        var d = Math.hypot(x - fromX, y - fromY) / (s * 1.25);
        var r = maxR * Math.max(0, 1 - d);
        if (r < 0.4) { continue; }
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function stars(ctx, s, r, count, color) {
    ctx.save();
    for (var i = 0; i < count; i++) {
      var x = r() * s, y = r() * s, z = r();
      ctx.globalAlpha = 0.3 + z * 0.7;
      ctx.fillStyle = color || (z > 0.92 ? "#fde68a" : "#ffffff");
      var size = z > 0.96 ? 2.4 : (z > 0.7 ? 1.5 : 0.9);
      ctx.fillRect(x, y, size * s / 300, size * s / 300);
    }
    ctx.restore();
  }

  function glow(ctx, x, y, radius, color, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function burstPath(ctx, cx, cy, ro, ri, spikes, r) {
    ctx.beginPath();
    for (var i = 0; i < spikes * 2; i++) {
      var a = (i / (spikes * 2)) * TAU + r() * 0.12;
      var rad = (i % 2 === 0 ? ro : ri) * (0.85 + r() * 0.3);
      var x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) { ctx.moveTo(x, y); } else { ctx.lineTo(x, y); }
    }
    ctx.closePath();
  }

  function comicText(ctx, text, x, y, size, fill, stroke, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.font = Math.round(size) + "px Bangers, Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    var w = ctx.measureText(text).width;
    var max = size * 5.2;
    if (w > max) { ctx.scale(max / w, max / w); }
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = stroke || "#05060c";
    ctx.strokeText(text, size * 0.05, size * 0.07);
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function wrap(ctx, text, maxW) {
    var words = text.split(" "), lines = [], line = "";
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else { line = test; }
    }
    if (line) { lines.push(line); }
    return lines;
  }

  function skyline(ctx, s, r, base, color, windowColor) {
    ctx.save();
    ctx.fillStyle = color;
    var x = -s * 0.02;
    while (x < s) {
      var w = range(r, s * 0.06, s * 0.14);
      var h = range(r, s * 0.12, s * 0.42);
      ctx.fillRect(x, base - h, w, h + s);
      if (r() < 0.35) { ctx.fillRect(x + w * 0.4, base - h - s * 0.05, w * 0.12, s * 0.05); }
      if (windowColor) {
        ctx.fillStyle = windowColor;
        for (var wy = base - h + s * 0.03; wy < base - s * 0.02; wy += s * 0.035) {
          for (var wx = x + w * 0.15; wx < x + w * 0.85; wx += w * 0.25) {
            if (r() < 0.3) { ctx.fillRect(wx, wy, s * 0.012, s * 0.016); }
          }
        }
        ctx.fillStyle = color;
      }
      x += w + range(r, 0, s * 0.015);
    }
    ctx.restore();
  }

  function figure(ctx, x, y, h, color, capeColor, r) {
    // eine allgemeine Helden-Silhouette mit wehendem Umhang
    var u = h / 10;
    ctx.save();
    ctx.translate(x, y);
    if (r() < 0.5) { ctx.scale(-1, 1); }
    ctx.fillStyle = capeColor;
    ctx.beginPath();
    ctx.moveTo(-u * 1.1, -u * 7.6);
    ctx.quadraticCurveTo(-u * 4.5, -u * 4, -u * 5.6, -u * 0.6);
    ctx.lineTo(-u * 2.6, -u * 1.6);
    ctx.lineTo(-u * 1.2, -u * 0.2);
    ctx.lineTo(u * 0.4, -u * 7.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -u * 8.9, u * 0.95, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-u * 1.5, -u * 7.8);
    ctx.lineTo(u * 1.5, -u * 7.8);
    ctx.lineTo(u * 1.0, -u * 3.9);
    ctx.lineTo(u * 1.3, 0);
    ctx.lineTo(u * 0.3, 0);
    ctx.lineTo(0, -u * 3.2);
    ctx.lineTo(-u * 0.3, 0);
    ctx.lineTo(-u * 1.3, 0);
    ctx.lineTo(-u * 1.0, -u * 3.9);
    ctx.closePath();
    ctx.fill();
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = u * 0.75;
    ctx.beginPath();
    ctx.moveTo(-u * 1.3, -u * 7.3);
    ctx.lineTo(-u * 2.2, -u * 4.6);
    ctx.moveTo(u * 1.3, -u * 7.3);
    ctx.lineTo(u * 2.6, -u * 9.6);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------------------------------------------------- Die Panels */
  var PAINTERS = {
    burst: function (ctx, s, r, p) {
      fillBg(ctx, s, p[0], p[2], r() * TAU);
      var cx = range(r, s * 0.35, s * 0.65), cy = range(r, s * 0.35, s * 0.65);
      ctx.save();
      var n = 36 + Math.floor(r() * 24);
      for (var i = 0; i < n; i++) {
        var a0 = (i / n) * TAU, a1 = a0 + TAU / n * 0.45;
        ctx.fillStyle = i % 2 ? p[1] : p[0];
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * s * 1.5, cy + Math.sin(a0) * s * 1.5);
        ctx.lineTo(cx + Math.cos(a1) * s * 1.5, cy + Math.sin(a1) * s * 1.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      halftone(ctx, s, "rgba(0,0,0,0.28)", s / 26, 0.4, s / 70, 0, s);
      burstPath(ctx, cx, cy, s * 0.36, s * 0.2, 11 + Math.floor(r() * 5), r);
      ctx.fillStyle = p[1];
      ctx.fill();
      ctx.lineWidth = s * 0.018;
      ctx.strokeStyle = "#05060c";
      ctx.stroke();
      comicText(ctx, pick(r, WORDS), cx, cy, s * 0.16, p[3], "#05060c", range(r, -0.25, 0.15));
    },

    portal: function (ctx, s, r, p) {
      var g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.75);
      g.addColorStop(0, p[2]);
      g.addColorStop(1, "#000000");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      stars(ctx, s, r, 90);
      var cx = s / 2 + range(r, -s * 0.08, s * 0.08), cy = s / 2 + range(r, -s * 0.08, s * 0.08);
      var R = s * range(r, 0.28, 0.36);
      // Blick in eine andere Welt
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.92, 0, TAU);
      ctx.clip();
      fillBg(ctx, s, p[1], p[0], r() * TAU);
      halftone(ctx, s, "rgba(255,255,255,0.25)", s / 30, 0.8, s / 80, cx, cy);
      skyline(ctx, s, r, cy + R * 0.6, "rgba(5,6,12,0.85)");
      ctx.restore();
      // Funkenringe
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (var k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 1 ? "#fde047" : "#fb923c";
        ctx.lineWidth = s * (0.012 + k * 0.006);
        ctx.shadowColor = "#fb923c";
        ctx.shadowBlur = s * 0.05;
        ctx.setLineDash([s * range(r, 0.01, 0.05), s * range(r, 0.005, 0.03)]);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (0.95 + k * 0.06), 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (var i = 0; i < 70; i++) {
        var a = r() * TAU, rr = R * range(r, 0.95, 1.25);
        var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        ctx.strokeStyle = r() < 0.5 ? "#fde68a" : "#fb923c";
        ctx.lineWidth = s * 0.004;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - Math.sin(a) * s * 0.05, y + Math.cos(a) * s * 0.05);
        ctx.stroke();
      }
      ctx.restore();
    },

    eye: function (ctx, s, r, p) {
      var g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.8);
      g.addColorStop(0, p[0]);
      g.addColorStop(0.5, p[2]);
      g.addColorStop(1, "#000");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      stars(ctx, s, r, 120);
      var cx = s / 2, cy = s / 2 + range(r, -s * 0.05, s * 0.05), w = s * 0.42, h = s * range(r, 0.16, 0.22);
      glow(ctx, cx, cy, s * 0.5, p[1], 0.55);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.quadraticCurveTo(cx, cy - h * 2, cx + w, cy);
      ctx.quadraticCurveTo(cx, cy + h * 2, cx - w, cy);
      ctx.closePath();
      var gw = ctx.createLinearGradient(0, cy - h, 0, cy + h);
      gw.addColorStop(0, "#f8fafc");
      gw.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = gw;
      ctx.fill();
      ctx.clip();
      var look = range(r, -0.3, 0.3) * w;
      var ir = h * 0.95;
      var gi = ctx.createRadialGradient(cx + look, cy, 0, cx + look, cy, ir);
      gi.addColorStop(0, p[1]);
      gi.addColorStop(0.7, p[0]);
      gi.addColorStop(1, "#05060c");
      ctx.fillStyle = gi;
      ctx.beginPath();
      ctx.arc(cx + look, cy, ir, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#05060c";
      ctx.beginPath();
      ctx.arc(cx + look, cy, ir * 0.42, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(cx + look - ir * 0.3, cy - ir * 0.32, ir * 0.16, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = s * 0.016;
      ctx.strokeStyle = "#05060c";
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.quadraticCurveTo(cx, cy - h * 2, cx + w, cy);
      ctx.quadraticCurveTo(cx, cy + h * 2, cx - w, cy);
      ctx.stroke();
    },

    hero: function (ctx, s, r, p) {
      fillBg(ctx, s, p[1], p[0], Math.PI / 2);
      var sunX = range(r, s * 0.25, s * 0.75), sunY = s * range(r, 0.3, 0.45);
      ctx.fillStyle = p[3];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(sunX, sunY, s * range(r, 0.14, 0.22), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      halftone(ctx, s, "rgba(0,0,0,0.22)", s / 34, 0.7, s / 90, sunX, sunY);
      var base = s * range(r, 0.76, 0.84);
      skyline(ctx, s, r, base, "#05060c", "rgba(253,224,71,0.8)");
      ctx.fillStyle = "#05060c";
      ctx.fillRect(0, base, s, s);
      figure(ctx, range(r, s * 0.3, s * 0.7), base - s * range(r, 0.2, 0.32), s * range(r, 0.3, 0.42), "#05060c", "#05060c", r);
    },

    emblem: function (ctx, s, r, p) {
      fillBg(ctx, s, p[2], p[0], r() * TAU);
      halftone(ctx, s, "rgba(255,255,255,0.12)", s / 24, 0.3, s / 64, s, 0);
      var cx = s / 2, cy = s / 2, R = s * 0.36;
      var rings = 3 + Math.floor(r() * 2);
      for (var i = 0; i < rings; i++) {
        ctx.fillStyle = i % 2 ? p[3] : p[0];
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1 - i * 0.2), 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = p[1];
      ctx.beginPath();
      ctx.arc(cx, cy, R * (1 - rings * 0.2) + R * 0.05, 0, TAU);
      ctx.fill();
      if (r() < 0.5) {
        comicText(ctx, "MUDE", cx, cy + s * 0.01, s * (rings > 3 ? 0.09 : 0.12), "#ffffff", "#05060c", 0);
      } else {
        burstPath(ctx, cx, cy, R * 0.32, R * 0.13, 5, function () { return 0.5; });
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
      ctx.lineWidth = s * 0.014;
      ctx.strokeStyle = "#05060c";
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.stroke();
    },

    bolt: function (ctx, s, r, p) {
      fillBg(ctx, s, "#05060c", p[2], Math.PI / 2);
      ctx.fillStyle = "rgba(60,70,110,0.55)";
      for (var c = 0; c < 14; c++) {
        ctx.beginPath();
        ctx.arc(r() * s, r() * s * 0.35, s * range(r, 0.08, 0.18), 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var bolts = 2 + Math.floor(r() * 2);
      for (var b = 0; b < bolts; b++) {
        var x = range(r, s * 0.2, s * 0.8), y = 0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        while (y < s) {
          x += range(r, -s * 0.09, s * 0.09);
          y += range(r, s * 0.05, s * 0.12);
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = p[1];
        ctx.shadowColor = p[1];
        ctx.shadowBlur = s * 0.06;
        ctx.lineWidth = s * 0.03;
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = s * 0.01;
        ctx.stroke();
      }
      ctx.restore();
      if (r() < 0.6) { comicText(ctx, pick(r, WORDS), s * 0.5, s * 0.8, s * 0.13, p[1], "#05060c", range(r, -0.2, 0.2)); }
    },

    web: function (ctx, s, r, p) {
      fillBg(ctx, s, "#070a1a", p[0], Math.PI / 2);
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(s * range(r, 0.6, 0.8), s * 0.25, s * 0.12, 0, TAU);
      ctx.fill();
      skyline(ctx, s, r, s * 0.95, "#05060c", "rgba(125,211,252,0.7)");
      var ox = r() < 0.5 ? 0 : s, oy = 0;
      var spokes = 9;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = s * 0.005;
      var angles = [];
      for (var i = 0; i < spokes; i++) {
        var a = (ox === 0 ? 0 : Math.PI / 2) + (i / (spokes - 1)) * (Math.PI / 2);
        angles.push(a);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(a) * s * 1.5, oy + Math.sin(a) * s * 1.5);
        ctx.stroke();
      }
      for (var ring = 1; ring < 8; ring++) {
        var rr = ring * s * 0.13;
        ctx.beginPath();
        for (var k = 0; k < angles.length - 1; k++) {
          var a0 = angles[k], a1 = angles[k + 1], am = (a0 + a1) / 2;
          var x0 = ox + Math.cos(a0) * rr, y0 = oy + Math.sin(a0) * rr;
          var x1 = ox + Math.cos(a1) * rr, y1 = oy + Math.sin(a1) * rr;
          var xm = ox + Math.cos(am) * rr * 0.9, ym = oy + Math.sin(am) * rr * 0.9;
          if (k === 0) { ctx.moveTo(x0, y0); }
          ctx.quadraticCurveTo(xm, ym, x1, y1);
        }
        ctx.stroke();
      }
    },

    planet: function (ctx, s, r, p) {
      ctx.fillStyle = "#03040a";
      ctx.fillRect(0, 0, s, s);
      glow(ctx, r() * s, r() * s, s * 0.7, p[0], 0.35);
      stars(ctx, s, r, 160);
      var cx = range(r, s * 0.35, s * 0.65), cy = range(r, s * 0.38, s * 0.62), R = s * range(r, 0.2, 0.3);
      var tilt = range(r, -0.5, 0.5);
      var ring = r() < 0.65;
      function ringPath(front) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.75, R * 0.42, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.strokeStyle = p[1];
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = R * 0.14;
        ctx.stroke();
        ctx.restore();
      }
      if (ring) { ringPath(false); }
      var g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.4, R * 0.1, cx, cy, R);
      g.addColorStop(0, p[3]);
      g.addColorStop(0.35, p[1]);
      g.addColorStop(1, p[0]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.clip();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = p[2];
      for (var b = 0; b < 5; b++) { ctx.fillRect(cx - R, cy - R + R * 2 * r(), R * 2, R * range(r, 0.05, 0.16)); }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(cx + R * 0.45, cy + R * 0.4, R * 1.05, 0, TAU);
      ctx.fill();
      ctx.restore();
      if (ring) { ringPath(true); }
      for (var m = 0; m < 2; m++) {
        ctx.fillStyle = p[3];
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, s * range(r, 0.015, 0.035), 0, TAU);
        ctx.fill();
      }
    },

    quote: function (ctx, s, r, p) {
      fillBg(ctx, s, p[1], p[0], r() * TAU);
      halftone(ctx, s, "rgba(0,0,0,0.25)", s / 22, 0.5, s / 55, s, s);
      var bx = s * 0.1, by = s * 0.16, bw = s * 0.8, bh = s * 0.5;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#05060c";
      ctx.lineWidth = s * 0.014;
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.35, by + bh * 0.92);
      ctx.lineTo(bx + bw * 0.22, by + bh * 1.35);
      ctx.lineTo(bx + bw * 0.52, by + bh * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bx + bw * 0.34, by + bh * 0.86, bw * 0.2, bh * 0.1);
      var text = pick(r, LINES);
      var size = s * 0.085;
      ctx.font = Math.round(size) + "px Bangers, Impact, sans-serif";
      var lines = wrap(ctx, text, bw * 0.72);
      ctx.fillStyle = "#05060c";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var lh = size * 1.1;
      for (var i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], bx + bw / 2, by + bh / 2 + (i - (lines.length - 1) / 2) * lh);
      }
      ctx.fillStyle = "#fde047";
      ctx.fillRect(s * 0.06, s * 0.05, s * 0.42, s * 0.08);
      ctx.strokeRect(s * 0.06, s * 0.05, s * 0.42, s * 0.08);
      ctx.fillStyle = "#05060c";
      ctx.font = Math.round(s * 0.045) + "px Bangers, Impact, sans-serif";
      ctx.fillText("AUS DER GESCHICHTE", s * 0.27, s * 0.09);
      figure(ctx, s * 0.78, s * 0.98, s * 0.34, "#05060c", p[0], r);
    },

    reactor: function (ctx, s, r, p) {
      ctx.fillStyle = "#03050d";
      ctx.fillRect(0, 0, s, s);
      var cx = s / 2, cy = s / 2;
      glow(ctx, cx, cy, s * 0.55, p[1], 0.6);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = p[1];
      ctx.shadowColor = p[1];
      ctx.shadowBlur = s * 0.04;
      var segs = 8 + Math.floor(r() * 6);
      for (var ring = 0; ring < 3; ring++) {
        var R = s * (0.16 + ring * 0.09);
        ctx.lineWidth = s * (0.03 - ring * 0.006);
        for (var k = 0; k < segs; k++) {
          var a0 = (k / segs) * TAU + ring * 0.2, a1 = a0 + TAU / segs * 0.7;
          ctx.beginPath();
          ctx.arc(cx, cy, R, a0, a1);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.07, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(125,211,252,0.25)";
      ctx.lineWidth = s * 0.004;
      for (var l = 0; l < 10; l++) {
        var y = r() * s;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s * range(r, 0.1, 0.3), y);
        ctx.lineTo(s * range(r, 0.3, 0.4), y + s * range(r, -0.05, 0.05));
        ctx.stroke();
      }
    },

    cosmic: function (ctx, s, r, p) {
      ctx.fillStyle = "#02030a";
      ctx.fillRect(0, 0, s, s);
      for (var i = 0; i < 5; i++) { glow(ctx, r() * s, r() * s, s * range(r, 0.3, 0.6), pick(r, p.slice(0, 2)), 0.45); }
      stars(ctx, s, r, 220);
      var cx = range(r, s * 0.3, s * 0.7), cy = range(r, s * 0.3, s * 0.7);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var arms = 2 + Math.floor(r() * 2);
      for (var k = 0; k < 900; k++) {
        var arm = k % arms;
        var t = r();
        var ang = t * 7 + arm * (TAU / arms) + range(r, -0.3, 0.3);
        var rad = t * s * 0.38;
        ctx.fillStyle = t < 0.2 ? "rgba(255,240,200,0.8)" : (r() < 0.5 ? p[1] : p[3]);
        ctx.globalAlpha = 0.5 * (1 - t) + 0.1;
        ctx.fillRect(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.6, s * 0.004, s * 0.004);
      }
      ctx.restore();
      glow(ctx, cx, cy, s * 0.12, "#fff7d6", 0.9);
    },

    grid: function (ctx, s, r, p, depth) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, s, s);
      var gap = s * 0.035;
      var cells = r() < 0.5
        ? [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]]
        : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
      var inner = ["burst", "eye", "planet", "hero", "bolt", "cosmic", "portal"];
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i];
        var x = c[0] * s + gap, y = c[1] * s + gap, w = c[2] * s - gap * 1.5, h = c[3] * s - gap * 1.5;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        var size = Math.max(w, h);
        ctx.translate(x + (w - size) / 2, y + (h - size) / 2);
        PAINTERS[pick(r, inner)](ctx, size, r, pick(r, PALETTES), (depth || 0) + 1);
        ctx.restore();
        ctx.lineWidth = s * 0.012;
        ctx.strokeStyle = "#05060c";
        ctx.strokeRect(x, y, w, h);
      }
    }
  };

  var TYPES = Object.keys(PAINTERS);

  function paint(ctx, x, y, size, r, type) {
    r = r || Math.random;
    var t = type && PAINTERS[type] ? type : pick(r, TYPES);
    var p = pick(r, PALETTES);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, size, size);
    ctx.clip();
    ctx.translate(x, y);
    PAINTERS[t](ctx, size, r, p, 0);
    // Comic-Rahmen
    ctx.lineWidth = size * 0.02;
    ctx.strokeStyle = "#05060c";
    ctx.strokeRect(0, 0, size, size);
    ctx.restore();
    return t;
  }

  window.MVDComicArt = {
    // Echte Comic-Panels (mit Higgsfield erzeugt, GPT Image 2.6, 29.11.2026; Prompts in
    // MVD Projekt/Higgsfield-Bilder/prompts.json). Wo sie geladen sind, ersetzen sie die
    // gemalten Panels: auf den Splittern der Geschichte-Seiten und den Glasstücken der Startseite.
    // Die gemalten bleiben als Ersatz, falls ein Bild nicht lädt.
    bilder: ["kabumm", "portal", "auge", "held", "zapp", "planet", "klirr", "welten", "reaktor", "kosmos", "wusch", "rumms"]
      .map(function (n) { return "assets/comic/comic-" + n + ".webp"; }),
    rng: rng,
    hash: hash,
    paint: paint,
    types: TYPES,
    words: WORDS,
    lines: LINES,
    palettes: PALETTES
  };
})();
