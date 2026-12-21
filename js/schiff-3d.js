/* ==========================================================================
   Echtes 3D-Raumschiff für den V3-Hintergrund (Three.js)

   Ein schweres, dunkles Panzerschiff mit runden, wulstigen Rumpfplatten,
   Seitengondeln und rot glühenden Triebwerksringen (Doomsday: grün). Alles
   wird hier im Browser gebaut – keine Modell- oder Bilddateien:
     · Rumpf aus verformten Kugeln (Rauschen = Beulen und Panzerplatten),
       Gondeln, Flügelstege, Triebwerksgehäuse, Platten und Kleinteile
       (per Strahl auf die Oberfläche gesetzt), alles zu EINEM Körper verbunden
     · eigene Texturen aus der Zeichenfläche: Farbe mit Plattenfugen, Nieten
       und Schmutz; Rauheit/Metall; Höhenbild für die Fugen; Leuchtbild
     · PBR-Material mit einer selbst gemalten „Warp-Umgebung“ (Lichtstreifen in
       Blau, Weiß, Orange, Violett), die sich im Rumpf spiegelt, dazu ein
       Randlicht und rote Punktlichter an den Triebwerken
     · Leuchtschein (Sprites) und Triebwerksspuren

   Ein durchsichtiges WebGL-Canvas liegt über dem Sternenhimmel (cosmos-v3.js)
   und unter dem Inhalt. Ab und zu fliegt EIN Schiff vorbei, jedes Mal aus
   einem anderen Blickwinkel (von hinten oben, quer, überholend, anfliegend,
   in einer Kurve). Gezeichnet wird nur, solange ein Schiff unterwegs ist und
   der Tab sichtbar ist.

   Geladen von js/cosmos-v3.js (erst wenn nötig, samt three.min.js).
     var s = MUDE_SCHIFF3D.start({ rich: true, fehler: function () {…} });
     s.aus() / s.an()           – pausieren (z. B. Einstellung „Glas aus“)
     s.flug("abflug")           – sofort ein Schiff schicken (zum Testen)
     s.standbild({ art: "quer", t: 0.5 })  – ein Bild einfrieren (zum Testen)
   ========================================================================== */
(function () {
  "use strict";

  var THREE = window.THREE;
  if (!THREE || window.MUDE_SCHIFF3D) { return; }

  var TAU = Math.PI * 2;
  var V3 = THREE.Vector3;

  /* ----------------------------------------------------------- Zufall, Rauschen */
  function zufall(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(x, y, z) {
    var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }
  function glatt(t) { return t * t * (3 - 2 * t); }
  function rauschen(x, y, z) {
    var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    var fx = glatt(x - ix), fy = glatt(y - iy), fz = glatt(z - iz);
    function l(a, b, t) { return a + (b - a) * t; }
    return l(
      l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx), fy),
      l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx), fy),
      fz);
  }
  function fbm(x, y, z) {
    return rauschen(x, y, z) * 0.5 + rauschen(x * 2.03, y * 2.03, z * 2.03) * 0.3 + rauschen(x * 4.1, y * 4.1, z * 4.1) * 0.2 - 0.5;
  }
  function stufig(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return glatt(t); }

  /* ================================================================ TEXTUREN */
  var KACHEL = 5.5;   // so viele Welteinheiten deckt eine Textur-Kachel ab

  function leinwand(n) { var c = document.createElement("canvas"); c.width = c.height = n; return c; }

  // Plattenplan: ein Quadrat, immer weiter geteilt – für alle Texturen gleich
  function plattenPlan(r) {
    var aus = [];
    (function teile(x, y, w, h, tiefe) {
      var klein = w < 0.09 && h < 0.09;
      if (klein || (tiefe > 2 && r() < 0.28 && w < 0.32 && h < 0.32)) {
        aus.push({ x: x, y: y, w: w, h: h, l: r(), ra: r(), m: r(), b: r(), n: r() > 0.55 });
        return;
      }
      var s = 0.28 + r() * 0.44;
      if (w > h * (0.8 + r() * 0.4)) { teile(x, y, w * s, h, tiefe + 1); teile(x + w * s, y, w * (1 - s), h, tiefe + 1); }
      else { teile(x, y, w, h * s, tiefe + 1); teile(x, y + h * s, w, h * (1 - s), tiefe + 1); }
    })(0, 0, 1, 1, 0);
    return aus;
  }

  function texturen(n, doom) {
    var r = zufall(7331);
    var plan = plattenPlan(r);
    var k = n / 1024;

    // --- Farbe
    var cf = leinwand(n), f = cf.getContext("2d");
    f.fillStyle = "#121418"; f.fillRect(0, 0, n, n);
    plan.forEach(function (p) {
      var x = p.x * n, y = p.y * n, w = p.w * n, h = p.h * n;
      var l = 14 + p.l * 12, c;
      if (p.b < 0.14) { c = [l + 7, l + 3, l - 1]; }                // leicht warm (Bronze)
      else if (p.b > 0.965) { c = [44, 12, 12]; }                   // dunkelrote Markierung
      else { c = [l, l + 1.5, l + 4.5]; }
      var g = f.createLinearGradient(x, y, x + w * 0.3, y + h);
      g.addColorStop(0, "rgb(" + (c[0] + 5 | 0) + "," + (c[1] + 5 | 0) + "," + (c[2] + 5 | 0) + ")");
      g.addColorStop(1, "rgb(" + (c[0] - 3 | 0) + "," + (c[1] - 3 | 0) + "," + (c[2] - 2 | 0) + ")");
      f.fillStyle = g;
      f.fillRect(x, y, w, h);
      // abgenutzte Kante oben links
      f.fillStyle = "rgba(170,172,176,0.06)";
      f.fillRect(x + 2 * k, y + 2 * k, w - 4 * k, 1.3 * k);
      f.fillRect(x + 2 * k, y + 2 * k, 1.3 * k, h - 4 * k);
      // Nieten
      if (p.n) {
        f.fillStyle = "rgba(120,130,145,0.18)";
        var abst = 11 * k;
        for (var i = x + 6 * k; i < x + w - 4 * k; i += abst) { f.fillRect(i, y + 4.5 * k, 1.8 * k, 1.8 * k); f.fillRect(i, y + h - 6.3 * k, 1.8 * k, 1.8 * k); }
      }
      // Lüftungsschlitze / Klappen auf manchen Platten
      if (p.b > 0.8 && p.b < 0.86 && w > 40 * k && h > 40 * k) {
        f.fillStyle = "rgba(0,0,0,0.55)";
        for (var s = 0; s < 6; s++) { f.fillRect(x + w * 0.2, y + h * 0.25 + s * 5 * k, w * 0.6, 2 * k); }
      }
      if (p.b > 0.6 && p.b < 0.63) {
        f.fillStyle = "rgba(150,150,150,0.09)";
        f.fillRect(x + w * 0.15, y + h * 0.4, w * 0.5, 3 * k);
        f.fillRect(x + w * 0.15, y + h * 0.4 + 6 * k, w * 0.3, 3 * k);
      }
    });
    // Fugen
    f.strokeStyle = "#050607"; f.lineWidth = 3 * k;
    plan.forEach(function (p) { f.strokeRect(p.x * n, p.y * n, p.w * n, p.h * n); });
    // Schmutz: dunkle Flecken, Rostschleier, Schlieren längs des Schiffs (v-Richtung)
    var i2;
    for (i2 = 0; i2 < 260; i2++) {
      var gx = r() * n, gy = r() * n, gr = (10 + r() * 90) * k;
      var gg = f.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gg.addColorStop(0, r() < 0.25 ? "rgba(70,42,24,0.13)" : "rgba(0,0,0,0.2)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      f.fillStyle = gg; f.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (i2 = 0; i2 < 140; i2++) {
      var sx = r() * n, sy = r() * n, sl = (30 + r() * 160) * k;
      var sg = f.createLinearGradient(0, sy, 0, sy + sl);
      sg.addColorStop(0, "rgba(0,0,0,0.28)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      f.fillStyle = sg; f.fillRect(sx, sy, (1 + r() * 3) * k, sl);
    }
    f.strokeStyle = "rgba(200,212,228,0.07)"; f.lineWidth = 0.8 * k;
    for (i2 = 0; i2 < 220; i2++) {
      var kx = r() * n, ky = r() * n, ka = r() * TAU, kl = (4 + r() * 22) * k;
      f.beginPath(); f.moveTo(kx, ky); f.lineTo(kx + Math.cos(ka) * kl, ky + Math.sin(ka) * kl); f.stroke();
    }
    // feines Korn
    var bild = f.getImageData(0, 0, n, n), d = bild.data;
    for (i2 = 0; i2 < d.length; i2 += 4) {
      var z = (Math.random() - 0.5) * 9;
      d[i2] += z; d[i2 + 1] += z; d[i2 + 2] += z;
    }
    f.putImageData(bild, 0, 0);

    // --- Rauheit (Grün) und Metall (Blau)
    var cr = leinwand(n), rr = cr.getContext("2d");
    rr.fillStyle = "rgb(0,170,140)"; rr.fillRect(0, 0, n, n);
    plan.forEach(function (p) {
      var g2 = 80 + p.ra * 80 | 0, b2 = 120 + p.m * 120 | 0;
      if (p.b > 0.965) { g2 = 150; b2 = 70; }
      rr.fillStyle = "rgb(0," + g2 + "," + b2 + ")";
      rr.fillRect(p.x * n, p.y * n, p.w * n, p.h * n);
    });
    rr.strokeStyle = "rgb(0,235,60)"; rr.lineWidth = 3 * k;
    plan.forEach(function (p) { rr.strokeRect(p.x * n, p.y * n, p.w * n, p.h * n); });
    rr.globalCompositeOperation = "lighter";
    for (i2 = 0; i2 < 160; i2++) {
      var hx = r() * n, hy = r() * n, hr = (12 + r() * 70) * k;
      var hg = rr.createRadialGradient(hx, hy, 0, hx, hy, hr);
      hg.addColorStop(0, "rgba(0,60,0,0.5)"); hg.addColorStop(1, "rgba(0,0,0,0)");
      rr.fillStyle = hg; rr.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    }
    rr.globalCompositeOperation = "source-over";

    // --- Höhe (Fugen tief, Platten leicht verschieden hoch, Nieten erhaben)
    var ch = leinwand(n), hh = ch.getContext("2d");
    hh.fillStyle = "rgb(128,128,128)"; hh.fillRect(0, 0, n, n);
    plan.forEach(function (p) {
      var x = p.x * n, y = p.y * n, w = p.w * n, h = p.h * n, v = 110 + p.l * 50 | 0;
      hh.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; hh.fillRect(x, y, w, h);
      // Fase an den Plattenkanten
      hh.strokeStyle = "rgba(0,0,0,0.25)"; hh.lineWidth = 5 * k; hh.strokeRect(x + 3 * k, y + 3 * k, w - 6 * k, h - 6 * k);
      if (p.n) {
        hh.fillStyle = "rgb(235,235,235)";
        for (var i = x + 6 * k; i < x + w - 4 * k; i += 11 * k) { hh.fillRect(i, y + 4.5 * k, 2 * k, 2 * k); hh.fillRect(i, y + h - 6.5 * k, 2 * k, 2 * k); }
      }
      if (p.b > 0.8 && p.b < 0.86 && w > 40 * k && h > 40 * k) {
        hh.fillStyle = "rgb(30,30,30)";
        for (var s = 0; s < 6; s++) { hh.fillRect(x + w * 0.2, y + h * 0.25 + s * 5 * k, w * 0.6, 2 * k); }
      }
    });
    hh.strokeStyle = "rgb(10,10,10)"; hh.lineWidth = 3.4 * k;
    plan.forEach(function (p) { hh.strokeRect(p.x * n, p.y * n, p.w * n, p.h * n); });

    // --- Leuchtbild: winzige Fensterreihen und Positionslichter (weiß, die Farbe kommt vom Material)
    var ce = leinwand(n >> 1), ee = ce.getContext("2d"), m = n >> 1, ke = m / 1024;
    ee.fillStyle = "#000"; ee.fillRect(0, 0, m, m);
    for (i2 = 0; i2 < 16; i2++) {
      var wx = r() * m, wy = r() * m, anz = 3 + (r() * 6 | 0), hell = 0.35 + r() * 0.55;
      ee.fillStyle = "rgba(255,255,255," + hell + ")";
      for (var j = 0; j < anz; j++) { if (r() < 0.8) { ee.fillRect(wx + j * 9 * ke, wy, 5 * ke, 3 * ke); } }
    }
    for (i2 = 0; i2 < 10; i2++) {
      var lx = r() * m, ly = r() * m, lg = ee.createRadialGradient(lx, ly, 0, lx, ly, 6 * ke);
      lg.addColorStop(0, "rgba(255,255,255,1)"); lg.addColorStop(1, "rgba(255,255,255,0)");
      ee.fillStyle = lg; ee.fillRect(lx - 6 * ke, ly - 6 * ke, 12 * ke, 12 * ke);
    }

    function tex(c, farbig) {
      var t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (farbig) { t.colorSpace = THREE.SRGBColorSpace; }
      return t;
    }
    return { farbe: tex(cf, true), rauh: tex(cr, false), hoehe: tex(ch, false), licht: tex(ce, true) };
  }

  // Warp-Umgebung: schwarzer Raum mit langen bunten Lichtstreifen (spiegelt sich im Rumpf)
  function umgebungsBild(doom) {
    var w = 1024, h = 512, c = document.createElement("canvas");
    c.width = w; c.height = h;
    var x = c.getContext("2d"), r = zufall(99);
    x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
    var farben = doom
      ? ["120,255,180", "200,255,230", "90,220,255", "235,245,240", "60,200,120", "170,120,255"]
      : ["110,160,255", "225,232,255", "255,140,60", "170,90,255", "255,70,80", "120,220,255", "255,200,140"];
    var i;
    for (i = 0; i < 10; i++) {
      var gx = r() * w, gy = h * (0.2 + r() * 0.6), gr = 80 + r() * 200;
      var g = x.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, "rgba(" + farben[i % farben.length] + ",0.16)"); g.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g; x.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (i = 0; i < 230; i++) {
      var sy = h * (0.08 + r() * 0.84), sx = r() * w, sl = 40 + r() * 520, dick = 0.6 + r() * 3.2;
      var fc = farben[(r() * farben.length) | 0], a = 0.25 + r() * 0.75;
      var lg = x.createLinearGradient(sx, 0, sx + sl, 0);
      lg.addColorStop(0, "rgba(" + fc + ",0)"); lg.addColorStop(0.7, "rgba(" + fc + "," + a + ")"); lg.addColorStop(1, "rgba(" + fc + ",0)");
      x.fillStyle = lg; x.fillRect(sx, sy, sl, dick);
      if (sx + sl > w) { x.save(); x.translate(-w, 0); x.fillRect(sx, sy, sl, dick); x.restore(); }
    }
    var t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Triebwerksring wie im Film-Gefühl: dunkler Rand, heller Ring, offener innerer Ring, glühender Kern
  function duesenBild(doom) {
    var n = 256, c = leinwand(n), x = c.getContext("2d"), m = n / 2;
    var hell = doom ? "120,255,170" : "255,52,40", kern = doom ? "235,255,240" : "255,215,205", tief = doom ? "16,110,55" : "150,10,8";
    x.clearRect(0, 0, n, n);
    var g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(" + kern + ",1)");
    g.addColorStop(0.16, "rgba(" + hell + ",1)");
    g.addColorStop(0.32, "rgba(" + tief + ",1)");
    g.addColorStop(0.6, "rgba(25,4,4,1)");
    g.addColorStop(0.8, "rgba(" + tief + ",1)");
    g.addColorStop(0.86, "rgba(" + tief + ",1)");
    g.addColorStop(1, "rgba(10,2,2,1)");
    x.fillStyle = g; x.beginPath(); x.arc(m, m, m, 0, TAU); x.fill();
    // Turbinenschaufeln
    x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 3;
    for (var i = 0; i < 18; i++) {
      var a = i / 18 * TAU;
      x.beginPath(); x.moveTo(m + Math.cos(a) * m * 0.24, m + Math.sin(a) * m * 0.24);
      x.lineTo(m + Math.cos(a + 0.35) * m * 0.7, m + Math.sin(a + 0.35) * m * 0.7); x.stroke();
    }
    // offener Ring (wie ein „C“)
    x.strokeStyle = "rgba(" + kern + ",0.95)"; x.lineWidth = m * 0.075; x.lineCap = "round";
    x.beginPath(); x.arc(m, m, m * 0.42, 0.55, TAU - 0.35); x.stroke();
    x.strokeStyle = "rgba(" + hell + ",0.55)"; x.lineWidth = m * 0.03;
    x.beginPath(); x.arc(m, m, m * 0.66, 0, TAU); x.stroke();
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function scheinBild() {
    var n = 128, c = leinwand(n), x = c.getContext("2d"), m = n / 2;
    var g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.12, "rgba(255,255,255,0.75)");
    g.addColorStop(0.35, "rgba(255,255,255,0.2)");
    g.addColorStop(0.7, "rgba(255,255,255,0.05)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    return new THREE.CanvasTexture(c);
  }

  /* =============================================================== GEOMETRIE */
  // Kugel mit Polen in Längsrichtung (z), Naht unten; verformt mit Beulen und Plattenstufen
  function koerper(rx, ry, rz, o, mitte, stufe) {
    var su = [40, 64, 96][stufe], sv = [28, 44, 64][stufe];
    var g = new THREE.SphereGeometry(1, su, sv);
    g.rotateX(Math.PI / 2);
    g.rotateZ(Math.PI / 2);
    var pos = g.attributes.position, uv = g.attributes.uv, p = new V3();
    var umfang = Math.PI * (rx + ry) * 1.1;
    var ku = Math.max(1, Math.round(umfang / KACHEL)), kv = (2 * rz) / KACHEL;
    var seed = o.seed || 0;
    for (var i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      var nx = p.x, ny = p.y, nz = p.z;
      // Querschnitt eckiger (Superellipse): oben ausgeprägte Schultern wie bei einer gepanzerten Kapsel
      if (o.kasten) {
        var qa = Math.atan2(ny, nx), pe = ny > 0 ? o.kasten : 2.3;
        var qf = 1 / Math.pow(Math.pow(Math.abs(Math.cos(qa)), pe) + Math.pow(Math.abs(Math.sin(qa)), pe), 1 / pe);
        nx *= qf; ny *= qf;
      }
      var x = nx * rx, y = ny * ry, z = nz * rz;
      if (y < 0) { y *= o.bauch || 1; }
      if (nz > 0 && o.spitze) { var s = 1 - o.spitze * nz * nz; x *= s; y *= s; }
      if (nz < 0 && o.heck) { var s2 = 1 - o.heck * nz * nz; x *= s2; y *= s2; }
      if (o.stumpf && z < -rz * o.stumpf) { z = -rz * o.stumpf + (z + rz * o.stumpf) * 0.08; }
      // Beulen und Panzerplatten (Rauschen in Schiffskoordinaten, damit die Teile verschieden aussehen)
      var wx = x + mitte.x, wy = y + mitte.y, wz = z + mitte.z;
      var d = fbm(wx * 0.7 + seed, wy * 0.7, wz * 0.55);
      var platte = stufig(0.03, 0.06, fbm(wx * 0.5 + 11 + seed, wy * 0.5 + 3, wz * 0.42)) * 0.06;
      var off = (d * 0.12 + platte) * (o.beulen === undefined ? 1 : o.beulen);
      var l = Math.hypot(nx, ny, nz) || 1;
      x += nx / l * off * Math.min(rx, 1.2); y += ny / l * off * Math.min(ry, 1); z += nz / l * off * 0.6;
      pos.setXYZ(i, x + mitte.x, y + mitte.y, z + mitte.z);
      uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv);
    }
    g.computeVertexNormals();
    return g;
  }

  function kiste(w, h, d, m) {
    var g = new THREE.BoxGeometry(w, h, d);
    var uv = g.attributes.uv, s = Math.max(w, h, d) / KACHEL, o = Math.random() * 4;
    for (var i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * s + o, uv.getY(i) * s + o); }
    if (m) { g.applyMatrix4(m); }
    return g;
  }

  function rohr(r1, r2, laenge, pos, seg) {
    var g = new THREE.CylinderGeometry(r1, r2, laenge, seg || 32, 1, false);
    g.rotateX(Math.PI / 2);
    var uv = g.attributes.uv, ku = Math.max(1, Math.round(TAU * r2 / KACHEL * 2)), kv = laenge / KACHEL;
    for (var i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv); }
    g.translate(pos.x, pos.y, pos.z);
    return g;
  }

  function ring(r, dicke, pos, seg) {
    var g = new THREE.TorusGeometry(r, dicke, 10, seg || 40);
    var uv = g.attributes.uv;
    for (var i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 0.2); }
    g.translate(pos.x, pos.y, pos.z);
    return g;
  }

  function verbinde(liste) {
    var nv = 0, ni = 0;
    liste.forEach(function (g) {
      if (!g.index) { g = g; }
      nv += g.attributes.position.count; ni += g.index.count;
    });
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    var ov = 0, oi = 0;
    liste.forEach(function (g) {
      var c = g.attributes.position.count;
      pos.set(g.attributes.position.array, ov * 3);
      nor.set(g.attributes.normal.array, ov * 3);
      uv.set(g.attributes.uv.array, ov * 2);
      var ix = g.index.array;
      for (var i = 0; i < ix.length; i++) { idx[oi + i] = ix[i] + ov; }
      ov += c; oi += ix.length;
      g.dispose();
    });
    var m = new THREE.BufferGeometry();
    m.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    m.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    m.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    m.computeBoundingSphere();
    return m;
  }

  // Baut den Rumpf. Nase = +z, Heck = -z, oben = +y. Länge ca. 8,5 Einheiten.
  function baueRumpf(stufe) {
    var r = zufall(4242);
    var teile = [], treffer = [];
    function fest(g) { teile.push(g); treffer.push(new THREE.Mesh(g)); return g; }

    // Hauptrumpf: breit, flach, schwer
    fest(koerper(1.8, 1.08, 3.2, { bauch: 0.62, spitze: 0.3, heck: 0.1, stumpf: 0.86, seed: 0, kasten: 3.4 }, new V3(0, 0, 0), stufe));
    // Rückenbuckel und Brücke
    fest(koerper(1.1, 0.78, 2.1, { bauch: 0.5, spitze: 0.3, stumpf: 0.8, seed: 3, beulen: 0.7, kasten: 3.0 }, new V3(0, 0.5, -0.5), Math.max(0, stufe - 1)));
    fest(koerper(0.5, 0.3, 1.0, { bauch: 0.5, spitze: 0.5, seed: 5, beulen: 0.6 }, new V3(0, 0.95, 0.75), 0));
    // Seitengondeln, Wangen, Flügelstege, Kuppeln
    [-1, 1].forEach(function (s) {
      fest(koerper(0.9, 0.78, 2.1, { bauch: 0.85, spitze: 0.35, stumpf: 0.86, seed: 7 + s, beulen: 1.0, kasten: 2.8 }, new V3(2.25 * s, -0.05, -0.8), Math.max(0, stufe - 1)));
      fest(koerper(0.6, 0.48, 1.1, { bauch: 0.7, spitze: 0.5, seed: 9 + s, beulen: 1.1 }, new V3(1.95 * s, 0.18, 0.95), 0));
      var m = new THREE.Matrix4().makeRotationZ(-0.12 * s).setPosition(1.35 * s, -0.08, -0.8);
      fest(kiste(1.5, 0.3, 2.2, m));
      fest(kiste(1.2, 0.14, 1.2, new THREE.Matrix4().makeRotationZ(-0.1 * s).setPosition(1.5 * s, 0.14, -1.3)));
      fest(koerper(0.38, 0.3, 0.42, { seed: 13 + s, beulen: 0.5 }, new V3(2.3 * s, 0.68, -0.4), 0));
      fest(koerper(0.3, 0.24, 0.34, { seed: 15 + s, beulen: 0.5 }, new V3(2.15 * s, 0.66, 0.35), 0));
      // schräge Heckflossen
      var fl = new THREE.Matrix4().makeRotationZ(0.42 * s);
      fl.premultiply(new THREE.Matrix4().makeRotationX(0.18)).setPosition(0.9 * s, 1.05, -1.85);
      fest(kiste(0.08, 0.6, 1.3, fl));
    });
    // Kiel unten
    fest(kiste(0.6, 0.3, 3.6, new THREE.Matrix4().setPosition(0, -0.62, -0.5)));

    // Triebwerke
    var duesen = [];
    function duese(x, y, z, rad, laenge, staerke, spur) {
      teile.push(rohr(rad * 0.82, rad, laenge, new V3(x, y, z + laenge / 2)));
      teile.push(ring(rad * 0.96, rad * 0.14, new V3(x, y, z)));
      teile.push(ring(rad * 1.04, rad * 0.07, new V3(x, y, z + laenge * 0.55)));
      // Kühlrippen
      var rip = Math.round(10 + rad * 8);
      for (var i = 0; i < rip; i++) {
        var a = i / rip * TAU, m = new THREE.Matrix4().makeRotationZ(a);
        m.setPosition(x + Math.cos(a + Math.PI / 2) * rad * 1.02, y + Math.sin(a + Math.PI / 2) * rad * 1.02, z + laenge * 0.3);
        teile.push(kiste(rad * 0.12, rad * 0.1, laenge * 0.45, m));
      }
      duesen.push({ p: new V3(x, y, z - 0.005), r: rad * 0.86, staerke: staerke, spur: spur });
    }
    [-1, 1].forEach(function (s) {
      duese(2.25 * s, -0.05, -2.98, 0.48, 0.6, 1, true);
      duese(2.15 * s, 0.56, -2.45, 0.21, 0.5, 0.75, false);
      duese(0.62 * s, -0.1, -2.9, 0.28, 0.45, 0.6, true);
    });

    // Panzerplatten auf die Oberfläche (per Strahl gesetzt)
    var ray = new THREE.Raycaster(), hoch = new V3(0, 1, 0), vor = new V3(0, 0, 1);
    function aufsetzen(start, richtung) {
      ray.set(start, richtung);
      var t = ray.intersectObjects(treffer, false)[0];
      if (!t || !t.face) { return null; }
      return { p: t.point, n: t.face.normal.clone().normalize() };
    }
    function basis(n) {
      var t = vor.clone().addScaledVector(n, -n.dot(vor));
      if (t.lengthSq() < 0.01) { t.set(1, 0, 0); }
      t.normalize();
      var x = new V3().crossVectors(n, t);
      return new THREE.Matrix4().makeBasis(x, n, t);
    }
    var mitten = [new V3(0, 0, 0), new V3(0, 0.5, -0.5), new V3(-2.25, 0, -0.8), new V3(2.25, 0, -0.8), new V3(0, 0, 1.2)];
    var anzahl = [6, 10, 12][stufe];
    for (var i = 0; i < anzahl; i++) {
      var c = mitten[(r() * mitten.length) | 0];
      var dir = new V3(r() * 2 - 1, r() * 1.4 - 0.35, (r() * 2 - 1) * 1.6).normalize();
      var hit = aufsetzen(c.clone().addScaledVector(dir, 9), dir.clone().negate());
      if (!hit) { continue; }
      var w = 0.4 + r() * 0.45, d = 0.5 + r() * 0.7, h = 0.025 + r() * 0.025;
      var m = basis(hit.n);
      m.multiply(new THREE.Matrix4().makeRotationY((r() - 0.5) * 0.25));
      m.setPosition(hit.p.clone().addScaledVector(hit.n, h * 0.15));
      teile.push(kiste(w, h, d, m));
    }
    // Kleinteile: am Heck, auf dem Rücken, an den Seiten
    var klein = [24, 40, 56][stufe];
    for (i = 0; i < klein; i++) {
      var art = r(), st, ri;
      if (art < 0.7) { st = new V3((r() * 2 - 1) * 2.9, (r() * 2 - 1) * 0.8, -8); ri = new V3(0, 0, 1); }
      else if (art < 0.85) { st = new V3((r() * 2 - 1) * 1.0, 6, -3.2 + r() * 1.6); ri = new V3(0, -1, 0); }
      else { var sd = r() < 0.5 ? -1 : 1; st = new V3(sd * 7, (r() * 2 - 1) * 0.5, -3.5 + r() * 4.5); ri = new V3(-sd, 0, 0); }
      var hk = aufsetzen(st, ri);
      if (!hk) { continue; }
      var gw = 0.05 + r() * 0.2, gh = 0.04 + r() * 0.12, gd = 0.08 + r() * 0.35;
      var gm = basis(hk.n);
      gm.setPosition(hk.p.clone().addScaledVector(hk.n, gh * 0.35));
      teile.push(kiste(gw, gh, gd, gm));
    }
    // Rückengrat: Reihe kleiner Blöcke und Antennen
    for (i = 0; i < 9; i++) {
      var hs = aufsetzen(new V3(0, 6, -2.2 + i * 0.4), new V3(0, -1, 0));
      if (hs) { teile.push(kiste(0.22, 0.12, 0.3, basis(hs.n).setPosition(hs.p.clone().addScaledVector(hs.n, 0.04)))); }
    }
    teile.push(rohr(0.02, 0.03, 1.4, new V3(0.35, 1.2, -1.7), 6));
    teile.push(rohr(0.015, 0.025, 1.0, new V3(-0.3, 1.15, -1.5), 6));

    treffer.forEach(function (t) { t.geometry = null; });
    return { geo: verbinde(teile), duesen: duesen };
  }

  /* ================================================================== SZENE */
  function start(opt) {
    opt = opt || {};
    var L = window.MUDE_LEISTUNG;
    var doom = document.documentElement.classList.contains("doomsday");
    var rich = !!opt.rich;
    var stufe = L && L.stufe ? L.stufe(1) : 1;
    var LICHT = doom ? new THREE.Color(0x39ff8a) : new THREE.Color(0xff2a1e);

    var canvas = document.createElement("canvas");
    canvas.className = "schiff3d-v3";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:0;transition:none";
    var vor = document.querySelector("canvas.cosmos-v3");
    if (vor && vor.parentNode) { vor.parentNode.insertBefore(canvas, vor.nextSibling); }
    else { document.body.insertBefore(canvas, document.body.firstChild); }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: L ? L.msaa(true) : true, premultipliedAlpha: true, powerPreference: "high-performance" });
    } catch (e) { canvas.remove(); return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, 1, 0.3, 3000);

    var pm = new THREE.PMREMGenerator(renderer);
    var umg = umgebungsBild(doom);
    var envRT = pm.fromEquirectangular(umg);
    scene.environment = envRT.texture;
    umg.dispose(); pm.dispose();

    var texN = stufe >= 2 ? 2048 : (stufe === 1 ? 1024 : 512);
    var tx = texturen(texN, doom);
    var aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    [tx.farbe, tx.rauh, tx.hoehe].forEach(function (t) { t.anisotropy = aniso; });

    var rumpfMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: tx.farbe,
      roughness: 1, metalness: 1, roughnessMap: tx.rauh, metalnessMap: tx.rauh,
      bumpMap: tx.hoehe, bumpScale: 1.6,
      emissive: LICHT.clone().lerp(new THREE.Color(1, 0.6, 0.4), doom ? 0.2 : 0.25), emissiveMap: tx.licht, emissiveIntensity: 1.4,
      envMapIntensity: 1.2
    });
    var rim = {
      a: { value: doom ? new THREE.Color(0x40e0a0) : new THREE.Color(0x5a8cff) },
      b: { value: doom ? new THREE.Color(0xb8ffd8) : new THREE.Color(0xff8a48) },
      c: { value: doom ? new THREE.Color(0x8fd8ff) : new THREE.Color(0x9fb4ff) },
      k: { value: 0.32 }, zeit: { value: 0 }
    };
    rumpfMat.onBeforeCompile = function (sh) {
      sh.uniforms.uRimA = rim.a; sh.uniforms.uRimB = rim.b; sh.uniforms.uRimC = rim.c; sh.uniforms.uRimK = rim.k; sh.uniforms.uZeit = rim.zeit;
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uRimA; uniform vec3 uRimB; uniform vec3 uRimC; uniform float uRimK; uniform float uZeit;")
        .replace("#include <opaque_fragment>",
          "{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);\n" +
          "  vec3 rc = mix(uRimA, uRimB, smoothstep(-0.5, 0.6, normal.x));\n" +
          "  rc = mix(rc, uRimC, smoothstep(0.35, 1.0, normal.y) * 0.35);\n" +
          "  float band = 0.55 + 0.45 * sin(gl_FragCoord.y * 0.035 + gl_FragCoord.x * 0.004 + uZeit * 7.0);\n" +
          "  outgoingLight += rc * fr * uRimK * band; }\n#include <opaque_fragment>");
    };

    var bau = baueRumpf(stufe);
    var schiff = new THREE.Group();
    var rumpf = new THREE.Mesh(bau.geo, rumpfMat);
    schiff.add(rumpf);

    // Triebwerke: leuchtende Scheiben, Lichter, Schein
    var dueseMat = new THREE.MeshBasicMaterial({ map: duesenBild(doom), toneMapped: false });
    var schein = scheinBild();
    var scheinMats = [];
    function scheinMat(o) {
      var m = new THREE.SpriteMaterial({ map: schein, color: LICHT.clone().multiplyScalar(o.hell || 1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o.op, toneMapped: false });
      scheinMats.push(m);
      return m;
    }
    var kernFarbe = doom ? new THREE.Color(0.75, 1, 0.85) : new THREE.Color(1, 0.55, 0.5);
    var duesen = bau.duesen.map(function (d) {
      var scheibe = new THREE.Mesh(new THREE.CircleGeometry(d.r, 40), dueseMat);
      scheibe.position.copy(d.p);
      scheibe.rotation.y = Math.PI;
      schiff.add(scheibe);
      var kern = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: kernFarbe, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, toneMapped: false }));
      kern.scale.setScalar(d.r * 3.2);
      var hof = new THREE.Sprite(scheinMat({ op: 0.55 }));
      hof.scale.setScalar(d.r * 7 * d.staerke);
      var streif = new THREE.Sprite(scheinMat({ op: 0.3 }));
      streif.scale.set(d.r * 16 * d.staerke, d.r * 0.9, 1);
      [kern, hof, streif].forEach(function (s) { s.position.copy(d.p).add(new V3(0, 0, -0.12)); schiff.add(s); });
      var licht = null;
      if (d.staerke >= 1) {
        licht = new THREE.PointLight(LICHT, 14, 7, 1.6);
        licht.position.copy(d.p).add(new V3(0, 0.1, -0.7));
        schiff.add(licht);
      }
      return { d: d, kern: kern, hof: hof, streif: streif, licht: licht, spur: d.spur ? neueSpur(d) : null };
    });
    // Positionslichter vorn an den Gondeln
    var posLichter = [-1, 1].map(function (s) {
      var sp = new THREE.Sprite(scheinMat({ op: 0.8, hell: 1.4 }));
      sp.scale.setScalar(0.55);
      sp.position.set(2.45 * s, 0.3, 1.3);
      schiff.add(sp);
      return sp;
    });

    // Licht: kühles Randlicht von hinten oben, warmes von der Seite, schwaches Grundlicht
    scene.add(new THREE.AmbientLight(doom ? 0x1c2a24 : 0x1a2030, 0.6));
    var kalt = new THREE.DirectionalLight(doom ? 0xc8ffe8 : 0xb8d0ff, 1.3);
    kalt.position.set(-4, 7, -6);
    var warm = new THREE.DirectionalLight(doom ? 0x7dffb6 : 0xff9a5a, 1.1);
    warm.position.set(7, -2, 3);
    var front = new THREE.DirectionalLight(0x8090b0, 0.75);
    front.position.set(0, 2, 8);
    scene.add(kalt, warm, front);
    scene.add(schiff);

    /* ---------------------------------------------------------- Triebwerksspuren */
    var SPUR_N = 28;
    function neueSpur(d) {
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPUR_N * 2 * 3), 3));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SPUR_N * 2 * 3), 3));
      var idx = [];
      for (var i = 0; i < SPUR_N - 1; i++) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
      m.frustumCulled = false;
      scene.add(m);
      return { mesh: m, pkt: [], d: d };
    }
    var tmp = new V3(), tmp2 = new V3(), seite = new V3(), zurCam = new V3();
    function spurenAktualisieren(staerke) {
      duesen.forEach(function (e) {
        var s = e.spur;
        if (!s) { return; }
        var wp = e.d.p.clone().add(new V3(0, 0, -0.1)).applyMatrix4(schiff.matrixWorld);
        s.pkt.unshift(wp);
        // nach Länge begrenzen (höchstens ~0,9 Schiffslängen), damit die Spur nicht ins Bild klatscht
        var maxL = 6.5 * schiff.scale.x, sum = 0, n = 1;
        for (; n < s.pkt.length && n < SPUR_N; n++) { sum += s.pkt[n].distanceTo(s.pkt[n - 1]); if (sum > maxL) { break; } }
        s.pkt.length = Math.min(s.pkt.length, n + 1, SPUR_N);
        var pos = s.mesh.geometry.attributes.position, col = s.mesh.geometry.attributes.color;
        var breite = e.d.r * 1.5 * schiff.scale.x;
        for (var i = 0; i < SPUR_N; i++) {
          var p = s.pkt[Math.min(i, s.pkt.length - 1)];
          var q = s.pkt[Math.min(i + 1, s.pkt.length - 1)];
          tmp.subVectors(p, q);
          if (tmp.lengthSq() < 1e-8 && i > 0) { tmp.subVectors(s.pkt[Math.max(0, Math.min(i, s.pkt.length) - 2)], p); }
          zurCam.subVectors(camera.position, p);
          seite.crossVectors(tmp, zurCam).normalize();
          var f = i < s.pkt.length - 1 ? 1 - i / (s.pkt.length - 1 || 1) : 0;
          var b = breite * (0.25 + 0.75 * f);
          tmp2.copy(p).addScaledVector(seite, b); pos.setXYZ(i * 2, tmp2.x, tmp2.y, tmp2.z);
          tmp2.copy(p).addScaledVector(seite, -b); pos.setXYZ(i * 2 + 1, tmp2.x, tmp2.y, tmp2.z);
          var a = Math.pow(f, 1.6) * 0.55 * staerke;
          col.setXYZ(i * 2, LICHT.r * a, LICHT.g * a, LICHT.b * a);
          col.setXYZ(i * 2 + 1, LICHT.r * a, LICHT.g * a, LICHT.b * a);
        }
        pos.needsUpdate = true; col.needsUpdate = true;
      });
    }
    function spurenLeeren() { duesen.forEach(function (e) { if (e.spur) { e.spur.pkt.length = 0; } }); }

    /* ------------------------------------------------------------- Flugbahnen */
    var W = 0, H = 0;
    function groesse() {
      W = window.innerWidth; H = window.innerHeight;
      var dpr = L ? L.dpr(2) : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      camera.aspect = W / Math.max(1, H);
      camera.updateProjectionMatrix();
    }
    // Punkt im Bild: sx, sy von -1 bis 1 (Bildrand), in der Tiefe z (Abstand vor der Kamera)
    function P(sx, sy, z) {
      var th = Math.tan(camera.fov * Math.PI / 360);
      return new V3(sx * z * th * camera.aspect, sy * z * th, -z);
    }
    function rn(a, b) { return a + Math.random() * (b - a); }
    function vz() { return Math.random() < 0.5 ? -1 : 1; }

    var ARTEN = {
      // von hinten oben: das Schiff taucht unten groß auf und zieht in die Tiefe (wie im Hyperraum-Tunnel)
      abflug: function () {
        var s = vz(), a = rn(0.15, 0.55);
        return { dauer: rn(7, 8.5), ease: 2.4, punkte: [P(s * a, -1.9, 11), P(s * a * 0.8, -0.7, 18), P(s * a * 0.3 - s * 0.1, -0.2, 38), P(-s * 0.12, 0.02, 120), P(-s * 0.05, 0.06, 420)], groesse: 1 };
      },
      // überholt die Kamera seitlich von oben und fliegt davon
      ueberholen: function () {
        var s = vz();
        return { dauer: rn(7, 8.5), ease: 2.0, punkte: [new V3(-16 * s, 7, 10), new V3(-7 * s, 2.6, -14), P(-0.25 * s, 0.05, 45), P(0.1 * s, -0.05, 130), P(0.05 * s, -0.02, 420)], groesse: 1 };
      },
      // quer durchs Bild, leicht schräg, mit Querlage
      quer: function () {
        var s = vz(), d = rn(30, 55), y0 = rn(-0.5, 0.5);
        return { dauer: rn(5.5, 7), ease: 1, punkte: [P(-1.6 * s, y0, d * 1.25), P(-0.5 * s, y0 * 0.4 + 0.1, d), P(0.45 * s, -y0 * 0.3, d * 0.9), P(1.7 * s, -y0 * 0.6 - 0.1, d * 1.05)], groesse: 1 };
      },
      // kommt aus der Tiefe auf uns zu und zischt seitlich vorbei
      anflug: function () {
        var s = vz();
        return { dauer: rn(5.5, 6.5), ease: 0.75, punkte: [P(0.1 * s, 0.12, 700), P(0.2 * s, 0.08, 200), P(0.45 * s, -0.05, 60), P(0.9 * s, -0.25, 22), new V3(22 * s, -5, 6), new V3(40 * s, -8, 25)], groesse: 1 };
      },
      // fliegt in der Ferne eine weite Kurve: man sieht es von der Seite, von oben und von hinten
      kurve: function () {
        var s = vz(), mz = rn(80, 115), rad = mz * 0.2 * Math.min(1.4, camera.aspect), a0 = s > 0 ? Math.PI * 0.95 : Math.PI * 0.05, pk = [];
        for (var i = 0; i <= 6; i++) {
          var a = a0 - s * i / 6 * Math.PI * 1.25;
          pk.push(new V3(Math.cos(a) * rad, rn(-1.5, 1.5) + i * 1.4 - 5, -mz + Math.sin(a) * rad * 1.4));
        }
        return { dauer: rn(8, 10), ease: 1, punkte: pk, groesse: 1.25, kurve: true };
      }
    };
    var GEWICHT = [["abflug", 0.34], ["ueberholen", 0.22], ["quer", 0.2], ["kurve", 0.14], ["anflug", 0.1]];
    function zufallsArt() {
      var x = Math.random(), s = 0;
      for (var i = 0; i < GEWICHT.length; i++) { s += GEWICHT[i][1]; if (x < s) { return GEWICHT[i][0]; } }
      return "abflug";
    }

    var flug = null, aktiv = false, an = true, raf = 0, letzte = 0, zeit = 0, rolle = 0, timer = 0;
    var tor = L && L.tor ? L.tor(L.cfg.fps || 60) : null;
    var blick = new V3(), oben = new V3(0, 1, 0), vorwaerts = new V3(), links = new V3();

    function neuerFlug(art) {
      groesse();
      var a = ARTEN[art] ? art : zufallsArt();
      var f = ARTEN[a]();
      f.art = a;
      f.kurveObj = new THREE.CatmullRomCurve3(f.punkte, false, "centripetal");
      f.t = 0;
      f.skala = f.groesse * rn(0.9, 1.12);
      f.wob = Math.random() * TAU;
      return f;
    }

    function pose(f, t, dt) {
      var u = f.ease === 1 ? t : (f.ease > 1 ? Math.pow(t, f.ease) : 1 - Math.pow(1 - t, 1 / f.ease));
      if (f.art === "quer" || f.art === "kurve") { u = t; }
      var k = f.kurveObj;
      var p = k.getPointAt(Math.min(0.9999, u));
      var tg = k.getTangentAt(Math.min(0.999, u)).normalize();
      var tg2 = k.getTangentAt(Math.min(0.9999, u + 0.02)).normalize();
      // Querlage: wie stark biegt die Bahn nach links/rechts ab?
      links.crossVectors(oben, tg).normalize();
      var biege = tg2.clone().sub(tg).dot(links) * 18;
      var ziel = Math.max(-0.45, Math.min(0.45, biege)) + Math.sin(zeit * 0.9 + f.wob) * 0.08;
      rolle += (ziel - rolle) * (dt > 0 ? 1 - Math.exp(-dt * 3) : 1);
      schiff.position.copy(p);
      schiff.position.y += Math.sin(zeit * 1.7 + f.wob) * 0.12;
      blick.copy(p).add(tg);
      schiff.up.set(0, 1, 0);
      schiff.lookAt(blick);
      schiff.rotateZ(-rolle);
      schiff.rotateX(Math.sin(zeit * 1.3 + f.wob) * 0.025);
      schiff.scale.setScalar(f.skala);
      schiff.updateMatrixWorld(true);
      // Ein-/Ausblenden über das ganze Canvas (es fliegt ja nur ein Schiff)
      var op = Math.min(1, t / 0.07, (1 - t) / 0.1);
      canvas.style.opacity = Math.max(0, op).toFixed(3);
    }

    function lichterSetzen(t) {
      // Schein nur, wenn man auf das Heck schaut (von vorn verdeckt der Rumpf die Ringe)
      schiff.getWorldDirection(vorwaerts);       // +z des Schiffs = Nase
      var flacker = 0.92 + Math.sin(zeit * 31) * 0.04 + Math.sin(zeit * 17.3) * 0.04;
      duesen.forEach(function (e) {
        var wp = e.d.p.clone().applyMatrix4(schiff.matrixWorld);
        zurCam.subVectors(camera.position, wp).normalize();
        var sicht = stufig(-0.25, 0.45, -vorwaerts.dot(zurCam));
        e.kern.material.opacity = 0.95 * sicht * flacker;
        e.hof.material.opacity = (0.25 + 0.4 * sicht) * flacker * e.d.staerke;
        e.streif.material.opacity = 0.32 * sicht * e.d.staerke;
        if (e.licht) { e.licht.intensity = 14 * flacker; }
      });
      posLichter.forEach(function (sp, i) { sp.material.opacity = Math.sin(zeit * 3 + i * 1.7) > 0.55 ? 0.9 : 0.12; });
    }

    function zeichne(dt) {
      zeit += dt;
      rim.zeit.value = zeit;
      flug.t += dt / flug.dauer;
      if (flug.t >= 1) { ende(); return; }
      pose(flug, flug.t, dt);
      lichterSetzen(flug.t);
      spurenAktualisieren(Math.min(1, flug.t / 0.05));
      renderer.render(scene, camera);
    }

    function schleife(jetzt) {
      if (!aktiv) { return; }
      raf = window.requestAnimationFrame(schleife);
      if (document.hidden) { letzte = 0; return; }
      if (tor && !tor(jetzt)) { return; }
      var dt = letzte ? Math.min(0.05, (jetzt - letzte) / 1000) : 0.016;
      letzte = jetzt;
      try { zeichne(dt); }
      catch (e) {
        // Fehler: Schiff abschalten, die alten Raketen übernehmen wieder
        aktiv = false; an = false; window.cancelAnimationFrame(raf); canvas.style.opacity = "0";
        if (opt.fehler) { opt.fehler(); }
        if (window.console) { console.warn("schiff-3d:", e); }
      }
    }

    function ende() {
      aktiv = false; flug = null;
      window.cancelAnimationFrame(raf);
      canvas.style.opacity = "0";
      spurenLeeren();
      renderer.clear();
      planen();
    }

    function planen(sek) {
      window.clearTimeout(timer);
      if (!an) { return; }
      var warte = sek !== undefined ? sek : (rich ? rn(10, 22) : rn(32, 65));
      timer = window.setTimeout(function () {
        if (!an || aktiv) { return; }
        if (document.hidden) { planen(4); return; }
        flugStarten();
      }, warte * 1000);
    }

    function flugStarten(art) {
      if (!an) { return; }
      window.clearTimeout(timer);
      flug = neuerFlug(art);
      spurenLeeren();
      rolle = 0;
      aktiv = true; letzte = 0;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(schleife);
    }

    window.addEventListener("resize", function () { if (aktiv) { groesse(); } });
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      an = false; aktiv = false; window.clearTimeout(timer); canvas.style.opacity = "0";
      if (opt.fehler) { opt.fehler(); }
    });

    groesse();
    // Shader vorab übersetzen, damit der erste Vorbeiflug nicht ruckelt
    try { renderer.compile(scene, camera); } catch (e) { /* egal */ }
    planen(rich ? rn(2.5, 5) : rn(9, 18));

    return {
      aus: function () { an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf); canvas.style.opacity = "0"; },
      an: function () { if (an) { return; } an = true; planen(rich ? 4 : 12); },
      flug: function (art) { an = true; flugStarten(art); },
      // zum Testen: ein Bild einfrieren. {art, t} oder {pos:[x,y,z], dreh:[x,y,z]}
      standbild: function (o) {
        o = o || {};
        an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf);
        groesse();
        zeit = o.zeit || 1.3;
        rim.zeit.value = zeit;
        spurenLeeren();
        if (o.pos) {
          schiff.position.fromArray(o.pos);
          schiff.rotation.set(o.dreh[0], o.dreh[1], o.dreh[2], "YXZ");
          schiff.scale.setScalar(o.skala || 1);
          schiff.updateMatrixWorld(true);
          canvas.style.opacity = "1";
        } else {
          var f = neuerFlug(o.art), t0 = Math.max(0, (o.t || 0.5) - 0.06);
          rolle = 0;
          // ein paar Schritte vorher anfangen, damit Querlage und Spur stimmen
          for (var t = t0; t < (o.t || 0.5); t += 0.004) { pose(f, t, 0.004 * f.dauer); spurenAktualisieren(1); zeit += 0.004 * f.dauer; }
          pose(f, o.t || 0.5, 0.016);
        }
        lichterSetzen(0.5);
        if (!o.pos) { spurenAktualisieren(1); }
        renderer.render(scene, camera);
        return { art: o.art, pos: schiff.position.toArray() };
      },
      info: function () { return { stufe: stufe, textur: texN, dreiecke: renderer.info.render.triangles, aufrufe: renderer.info.render.calls, dpr: renderer.getPixelRatio() }; }
    };
  }

  window.MUDE_SCHIFF3D = { start: start };
})();
