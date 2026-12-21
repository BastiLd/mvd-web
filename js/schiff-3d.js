/* ==========================================================================
   Echtes 3D-Raumschiff für den V3-Hintergrund (Three.js)

   Ein gepanzertes Kapsel-Schiff: Oberseite und Seiten hell (abgenutztes,
   hellgraues Metall mit Plattenfugen), nur der Bauch dunkel. Vorne oben ein
   Glas-Abteil, durch das man den Piloten in rot-goldener Rüstung sieht.
   Ganz hinten oben links und rechts je eine kleinere Antriebsrakete mit
   glühendem Ring (rot, Doomsday: grün). Alles wird hier im Browser gebaut –
   keine Modell- oder Bilddateien:
     · Rumpf aus verformten Kugeln (eckiger Querschnitt, scharfe Kante an der
       Seite, glatte große Platten), Rückendeck, Cockpit-Wanne, Glaskuppel mit
       Rahmen, Antriebsraketen mit Haltern, Platten und Kleinteile
       (per Strahl auf die Oberfläche gesetzt), alles zu EINEM Körper verbunden;
       hell/dunkel über Eckfarben, Metall/Lack im Shader daraus abgeleitet
     · eigene Texturen aus der Zeichenfläche: Farbe mit Fugen, Nieten,
       Schmutz und Kratzern; Rauheit/Metall; Höhenbild; Leuchtbild
     · PBR-Material mit einer selbst gemalten „Warp-Umgebung“ (Lichtstreifen),
       Randlicht, Punktlichter und Leuchtschein an den Antrieben, Spur

   Flug: Das Schiff springt aus dem Hyperraum herein (bunte Lichtstreifen in
   Marvel-Farben, Blitz, das Schiff schießt gestreckt ins Bild), fliegt ein
   Stück normal – immer am Rand, in den äußeren Dritteln oder ganz oben/unten,
   nie durch die Mitte (dort steht das Logo) – und springt wieder weg.

   Ein durchsichtiges WebGL-Canvas liegt über dem Sternenhimmel (cosmos-v3.js)
   und unter dem Inhalt. Gezeichnet wird nur, solange ein Schiff unterwegs ist
   und der Tab sichtbar ist.

   Geladen von js/cosmos-v3.js (erst wenn nötig, samt three.min.js).
     var s = MUDE_SCHIFF3D.start({ rich: true, fehler: function () {…} });
     s.aus() / s.an()           – pausieren (z. B. Einstellung „Glas aus“)
     s.flug("rand")             – sofort ein Schiff schicken (zum Testen)
     s.standbild({ art: "rand", t: 0.5 })  – ein Bild einfrieren (zum Testen)
   Für die Ansichtsseite (tools/schiff-ansicht.html):
     var w = MUDE_SCHIFF3D.szene(renderer, scene, { doom: false });
     w.schiff (THREE.Group), w.lichter(camera, zeit), w.weg()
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
  var KACHEL = 5.0;   // so viele Welteinheiten deckt eine Textur-Kachel ab

  function leinwand(n) { var c = document.createElement("canvas"); c.width = c.height = n; return c; }

  // Plattenplan: ein Quadrat, immer weiter geteilt – für alle Texturen gleich
  function plattenPlan(r) {
    var aus = [];
    (function teile(x, y, w, h, tiefe) {
      var klein = w < 0.1 && h < 0.1;
      if (klein || (tiefe > 2 && r() < 0.3 && w < 0.36 && h < 0.36)) {
        aus.push({ x: x, y: y, w: w, h: h, l: r(), ra: r(), m: r(), b: r(), n: r() > 0.6 });
        return;
      }
      var s = 0.28 + r() * 0.44;
      if (w > h * (0.8 + r() * 0.4)) { teile(x, y, w * s, h, tiefe + 1); teile(x + w * s, y, w * (1 - s), h, tiefe + 1); }
      else { teile(x, y, w, h * s, tiefe + 1); teile(x, y + h * s, w, h * (1 - s), tiefe + 1); }
    })(0, 0, 1, 1, 0);
    return aus;
  }

  function texturen(n) {
    var r = zufall(7331);
    var plan = plattenPlan(r);
    var k = n / 1024;

    // --- Farbe: helles, abgenutztes Metall (die Eckfarbe macht den Bauch dunkel)
    var cf = leinwand(n), f = cf.getContext("2d");
    f.fillStyle = "#9a9c9e"; f.fillRect(0, 0, n, n);
    plan.forEach(function (p) {
      var x = p.x * n, y = p.y * n, w = p.w * n, h = p.h * n;
      var l = 150 + p.l * 42, c;
      if (p.b < 0.16) { c = [l + 6, l, l - 12]; }                   // leicht sandfarben (verwittert)
      else if (p.b > 0.93) { c = [l - 38, l - 36, l - 33]; }        // dunkleres Ersatzteil
      else { c = [l - 2, l, l + 3]; }
      var g = f.createLinearGradient(x, y, x + w * 0.3, y + h);
      g.addColorStop(0, "rgb(" + (c[0] + 6 | 0) + "," + (c[1] + 6 | 0) + "," + (c[2] + 6 | 0) + ")");
      g.addColorStop(1, "rgb(" + (c[0] - 8 | 0) + "," + (c[1] - 8 | 0) + "," + (c[2] - 7 | 0) + ")");
      f.fillStyle = g;
      f.fillRect(x, y, w, h);
      // Schatten innen an der Fuge (Plattenkante), Lichtkante oben links
      f.fillStyle = "rgba(0,0,0,0.12)";
      f.fillRect(x, y + h - 4 * k, w, 4 * k); f.fillRect(x + w - 4 * k, y, 4 * k, h);
      f.fillStyle = "rgba(255,255,255,0.12)";
      f.fillRect(x + 2 * k, y + 2 * k, w - 4 * k, 1.4 * k); f.fillRect(x + 2 * k, y + 2 * k, 1.4 * k, h - 4 * k);
      if (p.n) {
        f.fillStyle = "rgba(60,62,66,0.35)";
        for (var i = x + 7 * k; i < x + w - 5 * k; i += 13 * k) { f.fillRect(i, y + 5 * k, 2 * k, 2 * k); f.fillRect(i, y + h - 7 * k, 2 * k, 2 * k); }
      }
      if (p.b > 0.8 && p.b < 0.85 && w > 40 * k && h > 40 * k) {
        f.fillStyle = "rgba(20,22,26,0.7)";
        for (var s = 0; s < 6; s++) { f.fillRect(x + w * 0.2, y + h * 0.25 + s * 6 * k, w * 0.6, 2.4 * k); }
      }
      if (p.b > 0.55 && p.b < 0.59 && w > 50 * k) {   // kleine Kennzeichnung (Strichcode-artig, ohne Schrift)
        f.fillStyle = "rgba(40,42,46,0.45)";
        for (var q = 0; q < 7; q++) { f.fillRect(x + w * 0.12 + q * 5 * k, y + h * 0.42, (q % 3 ? 2 : 3.5) * k, 9 * k); }
        f.fillStyle = "rgba(150,30,25,0.5)"; f.fillRect(x + w * 0.12, y + h * 0.42 + 12 * k, 38 * k, 3 * k);
      }
    });
    f.strokeStyle = "#2a2c30"; f.lineWidth = 2.6 * k;
    plan.forEach(function (p) { f.strokeRect(p.x * n, p.y * n, p.w * n, p.h * n); });
    // Schmutz, Ruß-Schlieren längs des Schiffs (v-Richtung), Kratzer
    var i2;
    for (i2 = 0; i2 < 240; i2++) {
      var gx = r() * n, gy = r() * n, gr = (10 + r() * 100) * k;
      var gg = f.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gg.addColorStop(0, r() < 0.3 ? "rgba(96,74,50,0.16)" : "rgba(30,30,32,0.16)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      f.fillStyle = gg; f.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (i2 = 0; i2 < 180; i2++) {
      var sx = r() * n, sy = r() * n, sl = (30 + r() * 200) * k;
      var sg = f.createLinearGradient(0, sy, 0, sy + sl);
      sg.addColorStop(0, "rgba(25,25,28,0.26)"); sg.addColorStop(1, "rgba(25,25,28,0)");
      f.fillStyle = sg; f.fillRect(sx, sy, (1 + r() * 4) * k, sl);
    }
    f.lineWidth = 0.9 * k;
    for (i2 = 0; i2 < 320; i2++) {
      var kx = r() * n, ky = r() * n, ka = r() * TAU, kl = (4 + r() * 26) * k;
      f.strokeStyle = r() < 0.5 ? "rgba(235,238,240,0.22)" : "rgba(40,40,44,0.22)";
      f.beginPath(); f.moveTo(kx, ky); f.lineTo(kx + Math.cos(ka) * kl, ky + Math.sin(ka) * kl); f.stroke();
    }
    var bild = f.getImageData(0, 0, n, n), d = bild.data;
    for (i2 = 0; i2 < d.length; i2 += 4) {
      var z = (Math.random() - 0.5) * 10;
      d[i2] += z; d[i2 + 1] += z; d[i2 + 2] += z;
    }
    f.putImageData(bild, 0, 0);

    // --- Rauheit (Grün) und Metall (Blau)
    var cr = leinwand(n), rr = cr.getContext("2d");
    rr.fillStyle = "rgb(0,140,170)"; rr.fillRect(0, 0, n, n);
    plan.forEach(function (p) {
      var g2 = 90 + p.ra * 70 | 0, b2 = 150 + p.m * 90 | 0;
      rr.fillStyle = "rgb(0," + g2 + "," + b2 + ")";
      rr.fillRect(p.x * n, p.y * n, p.w * n, p.h * n);
    });
    rr.strokeStyle = "rgb(0,230,60)"; rr.lineWidth = 3 * k;
    plan.forEach(function (p) { rr.strokeRect(p.x * n, p.y * n, p.w * n, p.h * n); });
    rr.globalCompositeOperation = "lighter";
    for (i2 = 0; i2 < 160; i2++) {
      var hx = r() * n, hy = r() * n, hr = (12 + r() * 70) * k;
      var hg = rr.createRadialGradient(hx, hy, 0, hx, hy, hr);
      hg.addColorStop(0, "rgba(0,60,0,0.5)"); hg.addColorStop(1, "rgba(0,0,0,0)");
      rr.fillStyle = hg; rr.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    }
    rr.globalCompositeOperation = "source-over";

    // --- Höhe
    var ch = leinwand(n), hh = ch.getContext("2d");
    hh.fillStyle = "rgb(128,128,128)"; hh.fillRect(0, 0, n, n);
    plan.forEach(function (p) {
      var x = p.x * n, y = p.y * n, w = p.w * n, h = p.h * n, v = 116 + p.l * 36 | 0;
      hh.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; hh.fillRect(x, y, w, h);
      hh.strokeStyle = "rgba(0,0,0,0.22)"; hh.lineWidth = 5 * k; hh.strokeRect(x + 3 * k, y + 3 * k, w - 6 * k, h - 6 * k);
      if (p.n) {
        hh.fillStyle = "rgb(235,235,235)";
        for (var i = x + 7 * k; i < x + w - 5 * k; i += 13 * k) { hh.fillRect(i, y + 5 * k, 2 * k, 2 * k); hh.fillRect(i, y + h - 7 * k, 2 * k, 2 * k); }
      }
      if (p.b > 0.8 && p.b < 0.85 && w > 40 * k && h > 40 * k) {
        hh.fillStyle = "rgb(30,30,30)";
        for (var s = 0; s < 6; s++) { hh.fillRect(x + w * 0.2, y + h * 0.25 + s * 6 * k, w * 0.6, 2.4 * k); }
      }
    });
    hh.strokeStyle = "rgb(10,10,10)"; hh.lineWidth = 3.2 * k;
    plan.forEach(function (p) { hh.strokeRect(p.x * n, p.y * n, p.w * n, p.h * n); });

    // --- Leuchtbild: winzige Positionslichter (weiß, Farbe vom Material)
    var ce = leinwand(n >> 1), ee = ce.getContext("2d"), m = n >> 1, ke = m / 1024;
    ee.fillStyle = "#000"; ee.fillRect(0, 0, m, m);
    for (i2 = 0; i2 < 8; i2++) {
      var lx = r() * m, ly = r() * m, lg = ee.createRadialGradient(lx, ly, 0, lx, ly, 5 * ke);
      lg.addColorStop(0, "rgba(255,255,255,1)"); lg.addColorStop(1, "rgba(255,255,255,0)");
      ee.fillStyle = lg; ee.fillRect(lx - 5 * ke, ly - 5 * ke, 10 * ke, 10 * ke);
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
    var hg = x.createLinearGradient(0, 0, 0, h);
    hg.addColorStop(0, "#2a3038"); hg.addColorStop(0.45, "#0c0e12"); hg.addColorStop(1, "#000");
    x.fillStyle = hg; x.fillRect(0, 0, w, h);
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

  // Düsenring: dunkler Rand, heller offener Ring, glühender Kern
  function duesenBild(doom) {
    var n = 256, c = leinwand(n), x = c.getContext("2d"), m = n / 2;
    var hell = doom ? "120,255,170" : "255,52,40", kern = doom ? "235,255,240" : "255,215,205", tief = doom ? "16,110,55" : "150,10,8";
    var g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(" + kern + ",1)");
    g.addColorStop(0.16, "rgba(" + hell + ",1)");
    g.addColorStop(0.32, "rgba(" + tief + ",1)");
    g.addColorStop(0.6, "rgba(25,4,4,1)");
    g.addColorStop(0.8, "rgba(" + tief + ",1)");
    g.addColorStop(0.86, "rgba(" + tief + ",1)");
    g.addColorStop(1, "rgba(10,2,2,1)");
    x.fillStyle = g; x.beginPath(); x.arc(m, m, m, 0, TAU); x.fill();
    x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 3;
    for (var i = 0; i < 18; i++) {
      var a = i / 18 * TAU;
      x.beginPath(); x.moveTo(m + Math.cos(a) * m * 0.24, m + Math.sin(a) * m * 0.24);
      x.lineTo(m + Math.cos(a + 0.35) * m * 0.7, m + Math.sin(a + 0.35) * m * 0.7); x.stroke();
    }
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
  // Eckfarbe (Helligkeit 0…1): 1 = helles Metall/Lack, klein = dunkles Metall
  function faerbe(g, wert) {
    var n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var v = typeof wert === "function" ? wert(i) : wert;
      a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = v;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  }

  // Kugel mit Polen in Längsrichtung (z), Naht unten; verformt. o.hell: Oberseite hell, Bauch dunkel.
  function koerper(rx, ry, rz, o, mitte, stufe) {
    var su = [40, 64, 96][stufe], sv = [28, 44, 64][stufe];
    var g = new THREE.SphereGeometry(1, su, sv);
    g.rotateX(Math.PI / 2);
    g.rotateZ(Math.PI / 2);
    var pos = g.attributes.position, uv = g.attributes.uv, p = new V3();
    var umfang = Math.PI * (rx + ry) * 1.1;
    var ku = Math.max(1, Math.round(umfang / KACHEL)), kv = (2 * rz) / KACHEL;
    var seed = o.seed || 0, hellW = [];
    for (var i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      var nx = p.x, ny = p.y, nz = p.z, ny0 = ny / Math.max(0.06, Math.hypot(p.x, p.y));
      if (o.kasten) {
        var qa = Math.atan2(ny, nx), pe = ny > 0 ? o.kasten : 2.4;
        var qf = 1 / Math.pow(Math.pow(Math.abs(Math.cos(qa)), pe) + Math.pow(Math.abs(Math.sin(qa)), pe), 1 / pe);
        nx *= qf; ny *= qf;
      }
      var x = nx * rx, y = ny * ry, z = nz * rz;
      if (y < 0) { y *= o.bauch || 1; if (o.kante) { x *= o.kante; } }
      if (nz > 0 && o.spitze) { var s = 1 - o.spitze * nz * nz; x *= s; y *= s; }
      if (nz < 0 && o.heck) { var s2 = 1 - o.heck * nz * nz; x *= s2; y *= s2; }
      if (o.stumpf && z < -rz * o.stumpf) { z = -rz * o.stumpf + (z + rz * o.stumpf) * 0.08; }
      if (o.neigung && y > 0) { y *= 1 - o.neigung * Math.max(0, nz); }   // Oberseite nach vorn abfallend
      var wx = x + mitte.x, wy = y + mitte.y, wz = z + mitte.z;
      var bl = o.beulen === undefined ? 0.35 : o.beulen;
      if (bl > 0) {
        var d = fbm(wx * 0.6 + seed, wy * 0.6, wz * 0.5);
        var platte = stufig(0.03, 0.06, fbm(wx * 0.45 + 11 + seed, wy * 0.45 + 3, wz * 0.38)) * 0.05;
        var off = (d * 0.1 + platte) * bl;
        var l = Math.hypot(nx, ny, nz) || 1;
        x += nx / l * off * Math.min(rx, 1.2); y += ny / l * off * Math.min(ry, 1); z += nz / l * off * 0.6;
      }
      pos.setXYZ(i, x + mitte.x, y + mitte.y, z + mitte.z);
      uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv);
      // hell oberhalb der Seitenkante, dunkel darunter (mit schmalem Übergang)
      hellW.push(o.hell ? 0.13 + 0.87 * stufig(-0.16, 0.02, ny0) : (o.wert !== undefined ? o.wert : 1));
    }
    g.computeVertexNormals();
    faerbe(g, function (i) { return hellW[i]; });
    return g;
  }

  function kiste(w, h, d, m, wert) {
    var g = new THREE.BoxGeometry(w, h, d);
    var uv = g.attributes.uv, s = Math.max(w, h, d) / KACHEL, o = Math.random() * 4;
    for (var i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * s + o, uv.getY(i) * s + o); }
    if (m) { g.applyMatrix4(m); }
    return faerbe(g, wert === undefined ? 0.9 : wert);
  }

  function rohr(r1, r2, laenge, pos, seg, wert) {
    var g = new THREE.CylinderGeometry(r1, r2, laenge, seg || 32, 1, false);
    g.rotateX(Math.PI / 2);
    var uv = g.attributes.uv, ku = Math.max(1, Math.round(TAU * r2 / KACHEL * 2)), kv = laenge / KACHEL;
    for (var i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv); }
    g.translate(pos.x, pos.y, pos.z);
    return faerbe(g, wert === undefined ? 0.85 : wert);
  }

  function ring(r, dicke, pos, wert, sx, sz) {
    var g = new THREE.TorusGeometry(r, dicke, 10, 48);
    var uv = g.attributes.uv;
    for (var i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 0.2); }
    if (sx) { g.rotateX(Math.PI / 2); g.scale(sx, 1, sz); }
    g.translate(pos.x, pos.y, pos.z);
    return faerbe(g, wert === undefined ? 0.4 : wert);
  }

  function verbinde(liste) {
    var nv = 0, ni = 0;
    liste.forEach(function (g) { nv += g.attributes.position.count; ni += g.index.count; });
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3);
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    var ov = 0, oi = 0;
    liste.forEach(function (g) {
      var c = g.attributes.position.count;
      pos.set(g.attributes.position.array, ov * 3);
      nor.set(g.attributes.normal.array, ov * 3);
      uv.set(g.attributes.uv.array, ov * 2);
      col.set(g.attributes.color.array, ov * 3);
      var ix = g.index.array;
      for (var i = 0; i < ix.length; i++) { idx[oi + i] = ix[i] + ov; }
      ov += c; oi += ix.length;
      g.dispose();
    });
    var m = new THREE.BufferGeometry();
    m.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    m.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    m.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    m.setAttribute("color", new THREE.BufferAttribute(col, 3));
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    m.computeBoundingSphere();
    return m;
  }

  // Baut den Rumpf. Nase = +z, Heck = -z, oben = +y. Länge ca. 7 Einheiten.
  function baueRumpf(stufe) {
    var r = zufall(4242);
    var teile = [], treffer = [];
    function fest(g) { teile.push(g); treffer.push(new THREE.Mesh(g)); return g; }

    // Hauptkörper: breite, gepanzerte Kapsel mit Seitenkante; oben hell, Bauch dunkel
    fest(koerper(1.95, 0.95, 3.4, { bauch: 0.62, spitze: 0.36, heck: 0.1, stumpf: 0.9, kasten: 3.6, kante: 0.86, neigung: 0.25, seed: 0, hell: true }, new V3(0, 0, 0), stufe));
    // Rückendeck (die schräge Oberseite hinter dem Cockpit)
    fest(koerper(1.3, 0.48, 2.3, { bauch: 0.3, spitze: 0.5, stumpf: 0.85, kasten: 4.2, seed: 3, beulen: 0.2, hell: true }, new V3(0, 0.62, -1.0), Math.max(0, stufe - 1)));
    // Wangen neben dem Cockpit
    [-1, 1].forEach(function (s) {
      fest(koerper(0.5, 0.3, 1.2, { bauch: 0.5, spitze: 0.4, kasten: 3, seed: 9 + s, beulen: 0.25, hell: true }, new V3(0.86 * s, 0.5, 1.05), 0));
    });
    // Kiel unten (dunkel)
    fest(kiste(0.6, 0.16, 3.4, new THREE.Matrix4().setPosition(0, -0.5, -0.4), 0.12));
    // Seitliche Lufteinlässe (dunkle Schlitze) an der Kante
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 3; i++) {
        teile.push(kiste(0.06, 0.12, 0.55, new THREE.Matrix4().makeRotationY(0.08 * s).setPosition(1.88 * s, 0.12 - i * 0.16, 0.2 - i * 0.05), 0.08));
      }
    });

    // Glasrahmen: Ring um die Kuppel und drei Streben
    teile.push(ring(1, 0.045, new V3(0, 0.8, 1.35), 0.3, 0.56, 0.97));

    // Antriebsraketen hinten oben links und rechts (kleiner)
    var duesen = [];
    [-1, 1].forEach(function (s) {
      var x = 1.32 * s, y = 0.68, zh = -3.35, laenge = 1.9, rad = 0.3;
      teile.push(rohr(rad, rad, laenge, new V3(x, y, zh + laenge / 2 + 0.25), 28, 0.88));      // Rumpf der Rakete
      var nase = new THREE.SphereGeometry(rad, 24, 12, 0, TAU, 0, Math.PI / 2);
      nase.rotateX(Math.PI / 2); nase.scale(1, 1, 1.8); nase.translate(x, y, zh + laenge + 0.25);
      teile.push(faerbe(nase, 0.88));
      teile.push(rohr(rad * 0.78, rad * 1.02, 0.42, new V3(x, y, zh + 0.05), 28, 0.18));      // Düsenglocke (dunkel)
      teile.push(ring(rad * 0.98, rad * 0.12, new V3(x, y, zh - 0.15), 0.3));
      teile.push(ring(rad * 1.04, rad * 0.06, new V3(x, y, zh + 0.9), 0.35));
      teile.push(ring(rad * 1.04, rad * 0.06, new V3(x, y, zh + 1.5), 0.35));
      // Halter zum Rumpf
      teile.push(kiste(0.55, 0.12, 0.9, new THREE.Matrix4().makeRotationZ(-0.35 * s).setPosition(1.05 * s, 0.5, zh + 1.0), 0.7));
      teile.push(kiste(0.5, 0.1, 0.5, new THREE.Matrix4().makeRotationZ(-0.35 * s).setPosition(1.05 * s, 0.5, zh + 2.0), 0.7));
      duesen.push({ p: new V3(x, y, zh - 0.17), r: rad * 0.86, staerke: 1, spur: true });
    });
    // Heck: zwei kleine Steuerdüsen unten (dunkel, schwach rot)
    [-1, 1].forEach(function (s) {
      teile.push(rohr(0.14, 0.17, 0.3, new V3(0.7 * s, -0.25, -3.12), 16, 0.18));
      duesen.push({ p: new V3(0.7 * s, -0.25, -3.28), r: 0.13, staerke: 0.45, spur: false });
    });

    // große, flache Platten auf der Oberseite (per Strahl gesetzt)
    var ray = new THREE.Raycaster(), vor = new V3(0, 0, 1);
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
    var anzahl = [3, 5, 6][stufe];
    for (var i = 0; i < anzahl; i++) {
      var st = new V3((r() * 2 - 1) * 1.2, 6, -2.4 + r() * 2.4);
      var hit = aufsetzen(st, new V3(0, -1, 0));
      if (!hit || hit.n.y < 0.85) { continue; }
      var w = 0.35 + r() * 0.35, d = 0.45 + r() * 0.5, h = 0.015;
      var m = basis(hit.n);
      m.setPosition(hit.p.clone().addScaledVector(hit.n, h * 0.2));
      teile.push(kiste(w, h, d, m, 0.95));
    }
    // Kleinteile am Heck (dunkel) und an den Seiten (hell)
    var klein = [18, 30, 42][stufe];
    for (i = 0; i < klein; i++) {
      var art = r(), sta, ri, wert;
      if (art < 0.8) { sta = new V3((r() * 2 - 1) * 1.7, (r() * 2 - 1) * 0.6, -8); ri = new V3(0, 0, 1); wert = 0.22; }
      else { var sd = r() < 0.5 ? -1 : 1; sta = new V3(sd * 7, 0.1 + r() * 0.4, -2.8 + r() * 4); ri = new V3(-sd, 0, 0); wert = 0.8; }
      var hk = aufsetzen(sta, ri);
      if (!hk) { continue; }
      var gw = 0.06 + r() * 0.2, gh = 0.04 + r() * 0.1, gd = 0.08 + r() * 0.3;
      var gm = basis(hk.n);
      gm.setPosition(hk.p.clone().addScaledVector(hk.n, gh * 0.35));
      teile.push(kiste(gw, gh, gd, gm, wert));
    }
    // kurze Antennen am Heck
    teile.push(rohr(0.015, 0.025, 0.9, new V3(0.32, 1.12, -2.4), 6, 0.5));
    teile.push(rohr(0.012, 0.02, 0.6, new V3(-0.32, 1.1, -2.3), 6, 0.5));

    treffer.forEach(function (t) { t.geometry = null; });
    return { geo: verbinde(teile), duesen: duesen };
  }

  // Pilot hinter dem Glas: Helm rot mit goldener Maske, Schultern, Brustlicht (generisch, ohne Logo)
  function bauePilot() {
    var g = new THREE.Group();
    var rot = new THREE.MeshStandardMaterial({ color: 0x8e1410, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.4 });
    var gold = new THREE.MeshStandardMaterial({ color: 0xd8a640, metalness: 0.95, roughness: 0.25, envMapIntensity: 1.6 });
    var dunkel = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.5, roughness: 0.6 });
    var leucht = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, toneMapped: false });
    var sitz = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.1), dunkel);
    sitz.position.set(0, 0.98, 0.98); sitz.rotation.x = -0.25; g.add(sitz);
    var rumpf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), rot);
    rumpf.scale.set(1.25, 0.75, 0.75); rumpf.position.set(0, 0.93, 1.17); g.add(rumpf);
    [-1, 1].forEach(function (s) {
      var sch = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), gold);
      sch.position.set(0.25 * s, 0.99, 1.15); g.add(sch);
    });
    var helm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), rot);
    helm.scale.set(0.92, 1.05, 1); helm.position.set(0, 1.15, 1.22); g.add(helm);
    var maske = new THREE.Mesh(new THREE.SphereGeometry(0.128, 24, 16, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.2, Math.PI * 0.58), gold);
    maske.scale.set(0.95, 1.05, 1); maske.position.set(0, 1.145, 1.245); g.add(maske);
    [-1, 1].forEach(function (s) {
      var auge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.01), leucht);
      auge.position.set(0.04 * s, 1.17, 1.365); auge.rotation.z = 0.12 * s; g.add(auge);
    });
    var brust = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), leucht);
    brust.position.set(0, 0.95, 1.335); g.add(brust);
    return g;
  }

  /* ========================================== Szene mit Schiff (auch für die Ansichtsseite) */
  function szene(renderer, scene, o) {
    o = o || {};
    var doom = !!o.doom;
    var stufe = o.stufe === undefined ? 1 : o.stufe;
    var LICHT = doom ? new THREE.Color(0x39ff8a) : new THREE.Color(0xff2a1e);
    var weg = [];

    var pm = new THREE.PMREMGenerator(renderer);
    var umg = umgebungsBild(doom);
    var envRT = pm.fromEquirectangular(umg);
    scene.environment = envRT.texture;
    umg.dispose(); pm.dispose();
    weg.push(envRT);

    var texN = stufe >= 2 ? 2048 : (stufe === 1 ? 1024 : 512);
    var tx = texturen(texN);
    var aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    [tx.farbe, tx.rauh, tx.hoehe].forEach(function (t) { t.anisotropy = aniso; });
    weg.push(tx.farbe, tx.rauh, tx.hoehe, tx.licht);

    var rumpfMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: tx.farbe, vertexColors: true,
      roughness: 1, metalness: 1, roughnessMap: tx.rauh, metalnessMap: tx.rauh,
      bumpMap: tx.hoehe, bumpScale: 1.4,
      emissive: LICHT.clone(), emissiveMap: tx.licht, emissiveIntensity: 1.2,
      envMapIntensity: 1.1
    });
    var rim = {
      a: { value: doom ? new THREE.Color(0x5fd6a8) : new THREE.Color(0x6a96ff) },
      b: { value: doom ? new THREE.Color(0xb8ffd8) : new THREE.Color(0xff9a58) },
      c: { value: doom ? new THREE.Color(0x9fe0c8) : new THREE.Color(0xb0c0ff) },
      k: { value: 0.3 }, zeit: { value: 0 }
    };
    rumpfMat.onBeforeCompile = function (sh) {
      sh.uniforms.uRimA = rim.a; sh.uniforms.uRimB = rim.b; sh.uniforms.uRimC = rim.c; sh.uniforms.uRimK = rim.k; sh.uniforms.uZeit = rim.zeit;
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uRimA; uniform vec3 uRimB; uniform vec3 uRimC; uniform float uRimK; uniform float uZeit;")
        // heller Lack oben: weniger Metall, etwas rauer; dunkler Bauch: blankes Metall
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n  metalnessFactor *= mix(1.0, 0.28, smoothstep(0.35, 0.8, vColor.r));")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.85 + 0.12, smoothstep(0.35, 0.8, vColor.r));")
        .replace("#include <opaque_fragment>",
          "{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);\n" +
          "  vec3 rc = mix(uRimA, uRimB, smoothstep(-0.5, 0.6, normal.x));\n" +
          "  rc = mix(rc, uRimC, smoothstep(0.35, 1.0, normal.y) * 0.35);\n" +
          "  float band = 0.55 + 0.45 * sin(gl_FragCoord.y * 0.035 + gl_FragCoord.x * 0.004 + uZeit * 7.0);\n" +
          "  outgoingLight += rc * fr * uRimK * band; }\n#include <opaque_fragment>");
    };
    weg.push(rumpfMat);

    var bau = baueRumpf(stufe);
    var schiff = new THREE.Group();
    var rumpf = new THREE.Mesh(bau.geo, rumpfMat);
    schiff.add(rumpf);
    weg.push(bau.geo);

    // Pilot und Glaskuppel
    schiff.add(bauePilot());
    var boden = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x0b0d11, metalness: 0.4, roughness: 0.7 }));
    boden.rotation.x = -Math.PI / 2; boden.scale.set(0.53, 0.93, 1); boden.position.set(0, 0.805, 1.35);
    schiff.add(boden);
    var glasGeo = new THREE.SphereGeometry(1, 40, 24, 0, TAU, 0, Math.PI / 2);
    glasGeo.scale(0.55, 0.58, 0.96); glasGeo.translate(0, 0.79, 1.35);
    var glas = new THREE.Mesh(glasGeo, new THREE.MeshStandardMaterial({
      color: doom ? 0x1a3a2c : 0x1d2c3c, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.28,
      envMapIntensity: 2.4, depthWrite: false
    }));
    glas.renderOrder = 2;
    schiff.add(glas);
    weg.push(glasGeo, glas.material);

    // Triebwerke: leuchtende Scheiben, Lichter, Schein
    var dueseMat = new THREE.MeshBasicMaterial({ map: duesenBild(doom), toneMapped: false });
    var schein = scheinBild();
    weg.push(dueseMat, dueseMat.map, schein);
    function scheinMat(op, hell) {
      var m = new THREE.SpriteMaterial({ map: schein, color: LICHT.clone().multiplyScalar(hell || 1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, toneMapped: false });
      weg.push(m);
      return m;
    }
    var kernFarbe = doom ? new THREE.Color(0.75, 1, 0.85) : new THREE.Color(1, 0.55, 0.5);
    var duesen = bau.duesen.map(function (d) {
      var scheibe = new THREE.Mesh(new THREE.CircleGeometry(d.r, 40), dueseMat);
      scheibe.position.copy(d.p);
      scheibe.rotation.y = Math.PI;
      schiff.add(scheibe);
      var km = new THREE.SpriteMaterial({ map: schein, color: kernFarbe, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, toneMapped: false });
      weg.push(km);
      var kern = new THREE.Sprite(km);
      kern.scale.setScalar(d.r * 3.2);
      var hof = new THREE.Sprite(scheinMat(0.55));
      hof.scale.setScalar(d.r * 6.5 * d.staerke);
      var streif = new THREE.Sprite(scheinMat(0.3));
      streif.scale.set(d.r * 16 * d.staerke, d.r * 0.9, 1);
      [kern, hof, streif].forEach(function (s) { s.position.copy(d.p).add(new V3(0, 0, -0.12)); schiff.add(s); });
      var licht = null;
      if (d.staerke >= 1) {
        licht = new THREE.PointLight(LICHT, 2, 3.2, 1.8);
        licht.position.copy(d.p).add(new V3(0, 0.1, -0.6));
        schiff.add(licht);
      }
      return { d: d, kern: kern, hof: hof, streif: streif, licht: licht };
    });
    // Positionslichter an der Nase links/rechts
    var posLichter = [-1, 1].map(function (s) {
      var sp = new THREE.Sprite(scheinMat(0.8, 1.4));
      sp.scale.setScalar(0.45);
      sp.position.set(1.62 * s, 0.05, 1.7);
      schiff.add(sp);
      return sp;
    });

    // Licht: kühles Licht von oben hinten, warmes von der Seite, Grundlicht
    var lichter = [];
    lichter.push(new THREE.AmbientLight(doom ? 0x1c2a24 : 0x1a2030, 0.7));
    var kalt = new THREE.DirectionalLight(doom ? 0xd8ffee : 0xd0e0ff, 1.6);
    kalt.position.set(-4, 7, -3);
    var warm = new THREE.DirectionalLight(doom ? 0xb0ffd6 : 0xffd2b4, 0.55);
    warm.position.set(7, -1, 3);
    var front = new THREE.DirectionalLight(0x9098b0, 0.6);
    front.position.set(0, 3, 8);
    var kuehl = new THREE.DirectionalLight(doom ? 0xb8ffe0 : 0xb8c8ff, 0.5);
    kuehl.position.set(-7, 1, 2);
    lichter.push(kalt, warm, front, kuehl);
    lichter.forEach(function (l) { scene.add(l); });
    scene.add(schiff);

    var vorwaerts = new V3(), zurCam = new V3();
    function lichterSetzen(camera, zeit) {
      rim.zeit.value = zeit;
      schiff.updateMatrixWorld(true);
      schiff.getWorldDirection(vorwaerts);       // +z des Schiffs = Nase
      var flacker = 0.92 + Math.sin(zeit * 31) * 0.04 + Math.sin(zeit * 17.3) * 0.04;
      duesen.forEach(function (e) {
        var wp = e.d.p.clone().applyMatrix4(schiff.matrixWorld);
        zurCam.subVectors(camera.position, wp).normalize();
        var sicht = stufig(-0.25, 0.45, -vorwaerts.dot(zurCam));
        e.kern.material.opacity = 0.95 * sicht * flacker;
        e.hof.material.opacity = (0.25 + 0.4 * sicht) * flacker * e.d.staerke;
        e.streif.material.opacity = 0.32 * sicht * e.d.staerke;
        if (e.licht) { e.licht.intensity = 2 * flacker; }
      });
      posLichter.forEach(function (sp, i) { sp.material.opacity = Math.sin(zeit * 3 + i * 1.7) > 0.55 ? 0.9 : 0.12; });
    }

    return {
      schiff: schiff, duesen: duesen, licht: LICHT, doom: doom, textur: texN,
      lichter: lichterSetzen,
      weg: function () {
        scene.remove(schiff);
        lichter.forEach(function (l) { scene.remove(l); });
        schiff.traverse(function (k) { if (k.geometry) { k.geometry.dispose(); } if (k.material && k.material.dispose) { k.material.dispose(); } });
        weg.forEach(function (x) { if (x && x.dispose) { x.dispose(); } });
        if (scene.environment === envRT.texture) { scene.environment = null; }
      }
    };
  }

  /* ================================================================== FLUG */
  var MARVEL = ["255,48,48", "58,123,255", "255,192,64", "160,80,255", "235,240,255", "255,110,40"];
  var MARVEL_DOOM = ["70,255,150", "190,255,225", "60,200,255", "150,110,255", "235,245,240", "120,255,200"];

  function start(opt) {
    opt = opt || {};
    var L = window.MUDE_LEISTUNG;
    var doom = document.documentElement.classList.contains("doomsday");
    var rich = !!opt.rich;
    var stufe = L && L.stufe ? L.stufe(1) : 1;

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
    renderer.toneMappingExposure = 1.1;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, 1, 0.3, 3000);
    var welt = szene(renderer, scene, { doom: doom, stufe: stufe });
    var schiff = welt.schiff, LICHT = welt.licht;
    var schein = scheinBild();

    /* ------------------------------------------------ Triebwerksspuren */
    var SPUR_N = 28;
    var spuren = welt.duesen.filter(function (e) { return e.d.spur; }).map(function (e) {
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPUR_N * 2 * 3), 3));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SPUR_N * 2 * 3), 3));
      var idx = [];
      for (var i = 0; i < SPUR_N - 1; i++) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
      m.frustumCulled = false;
      scene.add(m);
      return { mesh: m, pkt: [], d: e.d };
    });
    var tmp = new V3(), tmp2 = new V3(), seite = new V3(), zurCam = new V3();
    function spurenAktualisieren(staerke) {
      spuren.forEach(function (s) {
        var wp = s.d.p.clone().add(new V3(0, 0, -0.1)).applyMatrix4(schiff.matrixWorld);
        s.pkt.unshift(wp);
        var maxL = 5 * schiff.scale.x, sum = 0, n = 1;
        for (; n < s.pkt.length && n < SPUR_N; n++) { sum += s.pkt[n].distanceTo(s.pkt[n - 1]); if (sum > maxL) { break; } }
        s.pkt.length = Math.min(s.pkt.length, n + 1, SPUR_N);
        var pos = s.mesh.geometry.attributes.position, col = s.mesh.geometry.attributes.color;
        var breite = s.d.r * 1.4 * schiff.scale.x;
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
          var a = Math.pow(f, 1.6) * 0.5 * staerke;
          col.setXYZ(i * 2, LICHT.r * a, LICHT.g * a, LICHT.b * a);
          col.setXYZ(i * 2 + 1, LICHT.r * a, LICHT.g * a, LICHT.b * a);
        }
        pos.needsUpdate = true; col.needsUpdate = true;
      });
    }
    function spurenLeeren() { spuren.forEach(function (s) { s.pkt.length = 0; }); }

    /* ------------------------------------------------ Hyperraum: Lichtstreifen + Blitz */
    var STREIF_N = (stufe >= 1 ? 90 : 50);
    var streifGeo = new THREE.BufferGeometry();
    streifGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(STREIF_N * 6 * 3), 3));
    streifGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(STREIF_N * 6 * 3), 3));
    (function () {
      var idx = [];
      for (var i = 0; i < STREIF_N; i++) { var a = i * 6; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a + 2, a + 3, a + 4, a + 3, a + 5, a + 4); }
      streifGeo.setIndex(idx);
    })();
    var streifMesh = new THREE.Mesh(streifGeo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
    streifMesh.frustumCulled = false;
    streifMesh.visible = false;
    scene.add(streifMesh);
    var streifen = [];
    var pal = (doom ? MARVEL_DOOM : MARVEL).map(function (c) { var t = c.split(","); return [t[0] / 255, t[1] / 255, t[2] / 255]; });
    function streifenAnlegen() {
      streifen = [];
      for (var i = 0; i < STREIF_N; i++) {
        streifen.push({
          w: Math.random() * TAU, r: 0.6 + Math.pow(Math.random(), 0.7) * 1.0, s: Math.random(), v: 0.6 + Math.random() * 1.2,
          l: 0.25 + Math.random() * 0.6, b: 0.6 + Math.random() * 1.6, c: pal[(Math.random() * pal.length) | 0], h: 0.5 + Math.random() * 0.8
        });
      }
    }
    var ax = new V3(), q1 = new V3(), q2 = new V3(), mitteS = new V3(), ende1 = new V3(), ende2 = new V3();
    // zeichnet den Streifen-Tunnel um den Punkt C entlang der Richtung d; st = Stärke 0…1, laufzeit = Sekunden seit Beginn
    function streifenZeichnen(C, d, st, laufzeit, groesse) {
      if (st <= 0.002) { streifMesh.visible = false; return; }
      streifMesh.visible = true;
      ax.copy(d).normalize();
      q1.set(0, 1, 0); if (Math.abs(ax.y) > 0.9) { q1.set(1, 0, 0); }
      q1.crossVectors(ax, q1).normalize(); q2.crossVectors(ax, q1).normalize();
      var pos = streifGeo.attributes.position, col = streifGeo.attributes.color;
      var nahF = Math.max(0.35, Math.min(1.4, C.distanceTo(camera.position) / 28));
      var R = 2.4 * groesse * nahF, LANG = 90 * groesse;
      for (var i = 0; i < STREIF_N; i++) {
        var s = streifen[i];
        var t = 0.05 + ((((s.s + laufzeit * s.v * 1.6) % 1) + 1) % 1) * 0.95;  // nur hinter dem Sprungpunkt (in der Tiefe)
        var rad = R * s.r * (0.6 + 0.4 * st);
        // Abschnitt entlang der Achse: nie vor den Sprungpunkt (sonst ragt er an der Kamera vorbei quer durchs Bild)
        var len = LANG * s.l * (0.35 + 0.65 * st);
        var von = Math.max(0, t * LANG - len * 0.5), bis = Math.max(von + 1, t * LANG + len * 0.5);
        ende1.copy(C).addScaledVector(q1, Math.cos(s.w) * rad).addScaledVector(q2, Math.sin(s.w) * rad);
        ende2.copy(ende1).addScaledVector(ax, bis);
        ende1.addScaledVector(ax, von);
        mitteS.copy(ende1).lerp(ende2, 0.35);
        zurCam.subVectors(camera.position, mitteS);
        seite.crossVectors(ax, zurCam).normalize().multiplyScalar(0.035 * groesse * s.b * (Math.max(6, zurCam.length()) / 30));
        var a = st * s.h * (1 - t * 0.6);
        var pts = [ende1, mitteS, ende2], al = [0, a, a * 0.25];
        for (var k = 0; k < 3; k++) {
          var j = i * 6 + k * 2;
          tmp2.copy(pts[k]).add(seite); pos.setXYZ(j, tmp2.x, tmp2.y, tmp2.z);
          tmp2.copy(pts[k]).sub(seite); pos.setXYZ(j + 1, tmp2.x, tmp2.y, tmp2.z);
          col.setXYZ(j, s.c[0] * al[k], s.c[1] * al[k], s.c[2] * al[k]);
          col.setXYZ(j + 1, s.c[0] * al[k], s.c[1] * al[k], s.c[2] * al[k]);
        }
      }
      pos.needsUpdate = true; col.needsUpdate = true;
    }
    var blitz = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
    blitz.visible = false;
    scene.add(blitz);
    var blitzFarbe = doom ? new THREE.Color(0.7, 1, 0.85) : new THREE.Color(1, 0.85, 0.8);
    function blitzSetzen(p, st, groesse) {
      if (st <= 0.01) { blitz.visible = false; return; }
      blitz.visible = true;
      blitz.position.copy(p);
      blitz.scale.setScalar(groesse * (10 + 26 * st));
      blitz.material.opacity = Math.min(1, st);
      blitz.material.color.copy(blitzFarbe);
    }

    /* ------------------------------------------------------------- Flugbahnen */
    function groesse() {
      var w = window.innerWidth, h = window.innerHeight;
      var dpr = L ? L.dpr(2) : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }
    // Punkt im Bild: sx, sy von -1 bis 1 (Bildrand), in der Tiefe z (Abstand vor der Kamera)
    function P(sx, sy, z) {
      var th = Math.tan(camera.fov * Math.PI / 360);
      return new V3(sx * z * th * camera.aspect, sy * z * th, -z);
    }
    function rn(a, b) { return a + Math.random() * (b - a); }
    function vz() { return Math.random() < 0.5 ? -1 : 1; }

    // Alle Bahnen bleiben am Rand: |sx| >= 0,5 (äußere Drittel) oder |sy| >= 0,6 (ganz oben/unten). Nie durch die Mitte.
    var ARTEN = {
      // im linken oder rechten Drittel schräg hoch oder runter, dabei von uns weg oder auf uns zu
      rand: function () {
        var s = vz(), u = vz(), weg = Math.random() < 0.6, d0 = weg ? rn(15, 20) : rn(34, 44), d2 = weg ? rn(34, 44) : rn(15, 20);
        return { dauer: rn(5, 6.5), punkte: [P(s * rn(0.7, 0.86), -0.55 * u, d0), P(s * rn(0.76, 0.9), 0.05 * u, (d0 + d2) / 2), P(s * rn(0.68, 0.84), 0.62 * u, d2)] };
      },
      // ganz oben oder ganz unten quer durch
      band: function () {
        var s = vz(), v = vz() * rn(0.82, 0.9), d = rn(26, 36);
        return { dauer: rn(5.5, 7), punkte: [P(-0.95 * s, v, d * 1.1), P(-0.3 * s, v + vz() * 0.04, d), P(0.35 * s, v, d * 0.95), P(0.95 * s, v - Math.sign(v) * 0.05, d * 1.05)] };
      },
      // Bogen in einer Ecke
      ecke: function () {
        var s = vz(), u = vz(), d = rn(22, 32);
        return { dauer: rn(5, 6.5), punkte: [P(s * 0.94, u * 0.2, d * 1.15), P(s * 0.72, u * 0.5, d), P(s * 0.8, u * 0.82, d * 0.85), P(s * 0.98, u * 0.7, d * 1.05)] };
      },
      // ganz nah am Rand vorbei, von hinten über die Schulter nach vorn in die Tiefe
      nah: function () {
        var s = vz(), y = rn(-0.5, 0.45);
        return { dauer: rn(4.5, 5.5), punkte: [P(s * 0.9, y - 0.1, 11), P(s * 0.8, y, 17), P(s * 0.7, y + 0.05, 30)] };
      }
    };
    var GEWICHT = [["rand", 0.42], ["band", 0.12], ["ecke", 0.24], ["nah", 0.22]];
    function zufallsArt() {
      var x = Math.random(), s = 0;
      for (var i = 0; i < GEWICHT.length; i++) { s += GEWICHT[i][1]; if (x < s) { return GEWICHT[i][0]; } }
      return "rand";
    }

    var T_AN = 0.75, T_AB = 0.65, T_NACH = 0.55;   // Sekunden: Sprung herein, Sprung hinaus, Streifen-Nachleuchten
    var flug = null, aktiv = false, an = true, raf = 0, letzte = 0, zeit = 0, rolle = 0, timer = 0;
    var tor = L && L.tor ? L.tor(L.cfg.fps || 60) : null;
    var blick = new V3(), oben = new V3(0, 1, 0), links = new V3();

    function neuerFlug(art) {
      groesse();
      var a = ARTEN[art] ? art : zufallsArt();
      var f = ARTEN[a]();
      f.art = a;
      f.kurveObj = new THREE.CatmullRomCurve3(f.punkte, false, "centripetal");
      f.skala = rn(0.95, 1.12);
      f.wob = Math.random() * TAU;
      f.p0 = f.kurveObj.getPointAt(0); f.t0 = f.kurveObj.getTangentAt(0).normalize();
      f.p1 = f.kurveObj.getPointAt(1); f.t1 = f.kurveObj.getTangentAt(1).normalize();
      // Sprünge gehen in die Tiefe (wie in einen Hyperraum-Tunnel): an derselben Bildstelle, leicht nach außen –
      // so kreuzt das Schiff nie die Bildmitte
      f.anDir = tiefe(f.p0); f.abDir = tiefe(f.p1);
      f.gesamt = T_AN + f.dauer + T_AB;
      f.zeit = 0;
      streifenAnlegen();
      return f;
    }

    function tiefe(p) {
      var weg = p.clone().sub(camera.position).normalize();
      var aussen = new V3(p.x, p.y, 0);
      if (aussen.lengthSq() > 1e-6) { aussen.normalize().multiplyScalar(0.18); }
      return weg.add(aussen).normalize();
    }
    function ausrichten(p, tg, dt, streck, f) {
      schiff.position.copy(p);
      schiff.position.y += Math.sin(zeit * 1.7 + f.wob) * 0.08;
      blick.copy(p).add(tg);
      schiff.up.set(0, 1, 0);
      schiff.lookAt(blick);
      schiff.rotateZ(-rolle);
      schiff.rotateX(Math.sin(zeit * 1.3 + f.wob) * 0.02);
      schiff.scale.set(f.skala, f.skala, f.skala * streck);
      schiff.updateMatrixWorld(true);
    }

    // Zustand zur Flugzeit f.zeit (Sekunden)
    function pose(f, dt) {
      var z = f.zeit, k = f.kurveObj, st = 0, bl = 0, blP = f.p0, sC = f.p0, sD = f.t0, sZeit = z;
      if (z < T_AN) {
        // Sprung herein: aus großer Entfernung entlang der Flugrichtung, stark gestreckt, schnell abbremsend
        var a = z / T_AN, rest = Math.pow(1 - a, 3);
        rolle = 0;
        var tgA = f.anDir.clone().negate().lerp(f.t0, a * a).normalize();
        var stA = 1 + 4 * Math.pow(1 - a, 2);
        // gestreckt nur nach hinten (in die Tiefe), damit nichts auf die Kamera zu wächst
        ausrichten(f.p0.clone().addScaledVector(f.anDir, 260 * rest + 3.5 * f.skala * (stA - 1)), tgA, dt, stA, f);
        sD = f.anDir; sZeit = -z;     // Streifen laufen auf uns zu
        st = stufig(0, 0.25, a);
        bl = Math.exp(-Math.pow((a - 0.82) / 0.1, 2));
      } else if (z < T_AN + f.dauer) {
        var t = (z - T_AN) / f.dauer;
        var p = k.getPointAt(Math.min(0.9999, t));
        var tg = k.getTangentAt(Math.min(0.999, t)).normalize();
        var tg2 = k.getTangentAt(Math.min(0.9999, t + 0.03)).normalize();
        links.crossVectors(oben, tg).normalize();
        var biege = tg2.clone().sub(tg).dot(links) * 14;
        var ziel = Math.max(-0.45, Math.min(0.45, biege)) + Math.sin(zeit * 0.9 + f.wob) * 0.07;
        rolle += (ziel - rolle) * (dt > 0 ? 1 - Math.exp(-dt * 3) : 1);
        ausrichten(p, tg, dt, 1, f);
        var nach = (z - T_AN) / T_NACH;
        st = nach < 1 ? Math.pow(1 - nach, 1.5) : 0;
        sD = f.anDir; sZeit = -z;
      } else {
        // Sprung hinaus: zieht sich gestreckt weg und verschwindet
        var c = Math.min(1, (z - T_AN - f.dauer) / T_AB);
        rolle *= 0.9;
        var tgB = f.t1.clone().lerp(f.abDir, Math.min(1, c * 3)).normalize();
        var stB = 1 + 6 * c * c;
        ausrichten(f.p1.clone().addScaledVector(f.abDir, 320 * Math.pow(c, 2.6) + 3.5 * f.skala * (stB - 1)), tgB, dt, stB, f);
        st = stufig(0, 0.2, c) * (1 - stufig(0.6, 1, c));
        bl = Math.exp(-Math.pow((c - 0.16) / 0.1, 2));
        blP = f.p1; sC = f.p1; sD = f.abDir; sZeit = z;
      }
      streifenZeichnen(sC, sD, st, sZeit, f.skala);
      blitzSetzen(blP, bl, f.skala);
      // Canvas: zu Beginn schnell einblenden, am Ende ausblenden
      var op = Math.min(1, z / 0.12, (f.gesamt - z) / 0.18);
      canvas.style.opacity = Math.max(0, op).toFixed(3);
    }

    function zeichne(dt) {
      zeit += dt;
      flug.zeit += dt;
      if (flug.zeit >= flug.gesamt) { ende(); return; }
      pose(flug, dt);
      welt.lichter(camera, zeit);
      spurenAktualisieren(flug.zeit < T_AN ? 0 : 1);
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
      streifMesh.visible = false; blitz.visible = false;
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
    try { renderer.compile(scene, camera); } catch (e) { /* egal */ }
    planen(rich ? rn(2.5, 5) : rn(9, 18));

    return {
      aus: function () { an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf); canvas.style.opacity = "0"; },
      an: function () { if (an) { return; } an = true; planen(rich ? 4 : 12); },
      flug: function (art) { an = true; flugStarten(art); },
      // zum Testen: ein Bild einfrieren. {art, sek} (Sekunden seit Start) oder {art, t} (0…1 im normalen Flug) oder {pos, dreh}
      standbild: function (o) {
        o = o || {};
        an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf);
        groesse();
        spurenLeeren();
        if (o.pos) {
          zeit = 1.3;
          streifMesh.visible = false; blitz.visible = false;
          schiff.position.fromArray(o.pos);
          schiff.rotation.set(o.dreh[0], o.dreh[1], o.dreh[2], "YXZ");
          schiff.scale.setScalar(o.skala || 1);
          schiff.updateMatrixWorld(true);
          canvas.style.opacity = "1";
          welt.lichter(camera, zeit);
        } else {
          var f = neuerFlug(o.art);
          var ziel = o.sek !== undefined ? o.sek : T_AN + f.dauer * (o.t === undefined ? 0.5 : o.t);
          rolle = 0; zeit = 0;
          for (f.zeit = Math.max(0, ziel - 0.5); f.zeit < ziel; f.zeit += 1 / 60) { zeit += 1 / 60; pose(f, 1 / 60); welt.lichter(camera, zeit); spurenAktualisieren(f.zeit < T_AN ? 0 : 1); }
          f.zeit = ziel; pose(f, 1 / 60); welt.lichter(camera, zeit);
          spurenAktualisieren(f.zeit < T_AN ? 0 : 1);
        }
        renderer.render(scene, camera);
        return { art: o.art, pos: schiff.position.toArray() };
      },
      _intern: { scene: scene, camera: camera, streifen: streifMesh, blitz: blitz },
      info: function () { return { stufe: stufe, textur: welt.textur, dreiecke: renderer.info.render.triangles, aufrufe: renderer.info.render.calls, dpr: renderer.getPixelRatio() }; }
    };
  }

  window.MUDE_SCHIFF3D = { start: start, szene: szene };
})();
