/* ==========================================================================
   Echtes 3D-Raumschiff für den V3-Hintergrund (Three.js)

   Eine glatte, längliche Kapsel (nach dem Bild und den Wünschen vom 23.12.2026):
   schlanker Rumpf aus silbrig-blauem Metall, oben hell, Bauch dunkel; oben in
   der Mitte ein flacher, schmaler Glasstreifen längs (keine Kuppel, kein Pilot).
   Links und rechts sitzt an einem kurzen Arm je eine runde Gondel: vorne eine
   weiß-blau leuchtende Lichtscheibe mit Speichen, hinten die Düse (Doomsday:
   grün). Alles wird hier im Browser gebaut – keine Modelldateien:
     · Rumpfform als Feld (Linse + flacher Rücken weich verschmolzen, siehe
       feld()); Glas und Metall liegen auf DERSELBEN Fläche, Rand: glasAbstand()
     · Fugen, Glasrahmen, Schlitze, Schriftfeld „MUDE“ rechnet der Shader aus dem
       Ort am Rumpf (DETAIL) – scharf in jeder Größe, keine großen Texturen
     · PBR-Material mit selbst gemalter Umgebung (große weiche Lichtflächen
       plus Lichtstreifen), Randlicht, Punktlichter, Leuchtschein, Spur

   Flug: Das Schiff springt aus dem Hyperraum herein (bunte Lichtstreifen in
   Marvel-Farben, Blitz, das Schiff schießt gestreckt ins Bild), fliegt ein
   Stück normal – immer am Rand, in den äußeren Dritteln oder ganz oben/unten,
   nie durch die Mitte (dort steht das Logo), meist mit Glas und Lichtern zu
   uns gedreht – und springt wieder weg. Es ist immer nur EIN Schiff da.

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

  /* ----------------------------------------------------------- Zufall, Hilfen */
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
  function glatt(t) { return t * t * (3 - 2 * t); }
  function stufig(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return glatt(t); }

  /* ================================================================== BILDER */
  function leinwand(n, m) { var c = document.createElement("canvas"); c.width = n; c.height = m || n; return c; }

  // Umgebung: dunkler Raum mit großen weichen Lichtflächen (die langen Glanzlichter
  // auf dem glatten Metall und dem Glas) und ein paar feinen Lichtstreifen
  function umgebungsBild(doom) {
    var w = 1024, h = 512, c = leinwand(w, h), x = c.getContext("2d"), r = zufall(99), i;
    var hg = x.createLinearGradient(0, 0, 0, h);
    if (doom) { hg.addColorStop(0, "#3c5a50"); hg.addColorStop(0.4, "#16261f"); hg.addColorStop(0.62, "#07110c"); hg.addColorStop(1, "#1c3329"); }
    else { hg.addColorStop(0, "#56607c"); hg.addColorStop(0.4, "#222a40"); hg.addColorStop(0.62, "#0b0f1a"); hg.addColorStop(1, "#263148"); }
    x.fillStyle = hg; x.fillRect(0, 0, w, h);
    function flaeche(cx, cy, rx, ry, farbe, a) {
      [-w, 0, w].forEach(function (v) {
        x.save(); x.translate(cx + v, cy); x.scale(rx, ry);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, "rgba(" + farbe + "," + a + ")"); g.addColorStop(0.55, "rgba(" + farbe + "," + a * 0.55 + ")"); g.addColorStop(1, "rgba(" + farbe + ",0)");
        x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
      });
    }
    var weich = doom ? "215,255,235" : "226,230,255", blau = doom ? "60,220,140" : "95,135,215", vio = doom ? "120,220,190" : "150,160,235";
    flaeche(w * 0.20, h * 0.20, 190, 70, weich, 0.95);
    flaeche(w * 0.72, h * 0.16, 230, 60, weich, 0.8);
    flaeche(w * 0.45, h * 0.30, 150, 60, vio, 0.6);
    flaeche(w * 0.95, h * 0.38, 160, 70, blau, 0.75);
    flaeche(w * 0.52, h * 0.84, 330, 60, blau, 0.5);
    var farben = doom ? ["120,255,180", "225,255,240", "90,220,255"] : ["120,165,255", "235,240,255", "190,150,255", "255,150,110"];
    for (i = 0; i < 46; i++) {
      var sy = h * (0.28 + r() * 0.42), sx = r() * w, sl = 60 + r() * 360, fc = farben[(r() * farben.length) | 0], a = 0.2 + r() * 0.6;
      var lg = x.createLinearGradient(sx, 0, sx + sl, 0);
      lg.addColorStop(0, "rgba(" + fc + ",0)"); lg.addColorStop(0.7, "rgba(" + fc + "," + a + ")"); lg.addColorStop(1, "rgba(" + fc + ",0)");
      x.fillStyle = lg; x.fillRect(sx, sy, sl, 0.8 + r() * 2.2);
    }
    var t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Lichtscheibe der Gondeln: helle Mitte, darum ein Kranz aus leuchtenden Feldern mit dunklen Speichen
  function lichtBild(doom) {
    var n = 256, c = leinwand(n), x = c.getContext("2d"), m = n / 2, i;
    var hell = doom ? "90,255,165" : "70,140,255", kern = doom ? "232,255,242" : "232,242,255", tief = doom ? "4,40,22" : "5,18,60";
    var g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgb(" + hell + ")"); g.addColorStop(0.7, "rgb(" + hell + ")"); g.addColorStop(0.86, "rgb(" + tief + ")"); g.addColorStop(1, "rgb(2,4,10)");
    x.fillStyle = g; x.beginPath(); x.arc(m, m, m, 0, TAU); x.fill();
    x.fillStyle = "rgb(" + tief + ")"; x.beginPath(); x.arc(m, m, m * 0.74, 0, TAU); x.fill();
    x.shadowColor = "rgb(" + hell + ")"; x.shadowBlur = 14;
    x.fillStyle = "rgb(" + kern + ")";
    var felder = 10;
    for (i = 0; i < felder; i++) {
      var a0 = i / felder * TAU + 0.075, a1 = (i + 1) / felder * TAU - 0.075;
      x.beginPath(); x.arc(m, m, m * 0.7, a0, a1); x.arc(m, m, m * 0.43, a1 - 0.03, a0 + 0.03, true); x.closePath(); x.fill();
    }
    x.beginPath(); x.arc(m, m, m * 0.27, 0, TAU); x.fill();
    x.shadowBlur = 0;
    x.strokeStyle = "rgb(" + hell + ")"; x.lineWidth = m * 0.035;
    x.beginPath(); x.arc(m, m, m * 0.18, 0, TAU); x.stroke();
    x.beginPath(); x.arc(m, m, m * 0.35, 0, TAU); x.stroke();
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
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

  // Schriftzug vorne auf dem hellen Feld (weiß auf schwarz, der Shader macht daraus dunkle Schrift)
  function namensBild() {
    var c = leinwand(512, 160), x = c.getContext("2d");
    x.fillStyle = "#000"; x.fillRect(0, 0, 512, 160);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "italic 900 136px 'Arial Black', Arial, sans-serif";
    x.fillText("MUDE", 250, 86, 470);
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  /* =============================================================== GEOMETRIE
     Nase = +z, Heck = -z, oben = +y. Rumpf 3,7 breit und 6,5 lang, mit Gondeln 5,8 breit. */

  // Rumpfform: < 0 innen, > 0 außen. Flache lange Linse, oben weich mit dem flachen Rücken verschmolzen.
  function feld(x, y, z) {
    var zl = Math.abs(z / (z > 0 ? 3.05 : 3.45)), xl = Math.abs(x / 1.85), yl = Math.abs(y / (y > 0 ? 0.7 : 0.88));
    var r = Math.pow(Math.pow(xl, 2.2) + Math.pow(zl, 2.2), 1 / 2.2);
    var a = Math.pow(r, 2.4) + Math.pow(yl, 1.8) - 1;
    var xd = Math.abs(x / 1.12), yd = Math.abs(y / 0.94), zd = Math.abs((z - 0.1) / (z > 0.1 ? 2.45 : 2.9));
    var b = Math.pow(xd, 2.7) + Math.pow(yd, 2.7) + Math.pow(zd, 2.7) - 1;
    var h = Math.max(0.75 - Math.abs(a - b), 0) / 0.75;
    return Math.min(a, b) - h * h * 0.75 * 0.25;
  }
  // Glasstreifen von oben gesehen: abgerundetes Rechteck, Mitte bei z = GLAS.z (b/l = halbe Breite/Länge)
  var GLAS = { z: 0.3, b: 0.42, l: 1.5, r: 0.36 };
  function glasAbstand(x, z) {
    var qx = Math.abs(x) - GLAS.b + GLAS.r, qz = Math.abs(z - GLAS.z) - GLAS.l + GLAS.r;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - GLAS.r;
  }
  // Richtungen werden um die Hochachse durch die Glasmitte gezählt:
  // th = rundherum (0 = vorne), ph = Winkel von oben weg
  var MITTE_Y = 0.05, randMerk = {};
  function glasRand(th) {
    var k = th.toFixed(5);
    if (randMerk[k] !== undefined) { return randMerk[k]; }
    var si = Math.sin(th), co = Math.cos(th), lo = 0, hi = GLAS.l + 0.2, i, m;
    for (i = 0; i < 18; i++) { m = (lo + hi) / 2; if (glasAbstand(si * m, GLAS.z + co * m) > 0) { hi = m; } else { lo = m; } }
    var x = si * lo, z = GLAS.z + co * lo, yo = 0, yh = 2;
    for (i = 0; i < 18; i++) { m = (yo + yh) / 2; if (feld(x, m, z) > 0) { yh = m; } else { yo = m; } }
    return (randMerk[k] = Math.atan2(lo, yo - MITTE_Y));
  }
  function nahtHoehe(z) { return -0.1 - 0.08 * stufig(0.5, 3, z); }
  function rumpfPunkt(th, ph, aus) {
    var sp = Math.sin(ph), dx = sp * Math.sin(th), dy = Math.cos(ph), dz = sp * Math.cos(th);
    var lo = 0.4, hi = 4.4, t, i;
    for (i = 0; i < 17; i++) { t = (lo + hi) / 2; if (feld(dx * t, MITTE_Y + dy * t, GLAS.z + dz * t) > 0) { hi = t; } else { lo = t; } }
    t = (lo + hi) / 2;
    // unterhalb der Naht springt der Bauch ein kleines Stück zurück
    t *= 1 - 0.022 * stufig(0.02, -0.03, MITTE_Y + dy * t - nahtHoehe(GLAS.z + dz * t));
    return aus.set(dx * t, MITTE_Y + dy * t, GLAS.z + dz * t);
  }

  // Merkmale je Eckpunkt: hell (0…1) und Art (1 = Rumpf mit Fugen, 0.5 = Gondel, 0 = einfach)
  function merke(g, hell, art) {
    var n = g.attributes.position.count, a = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) { a[i * 2] = hell; a[i * 2 + 1] = art || 0; }
    g.setAttribute("aT", new THREE.BufferAttribute(a, 2));
    return g;
  }

  // Gitter aus punkt(i/nu, j/nv); rund = in u geschlossen (Normalen an der Naht angleichen)
  function gitter(nu, nv, punkt, rund, umdrehen) {
    var pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [], p = new V3(), q = [0, 0], i, j, k = 0;
    for (j = 0; j <= nv; j++) {
      for (i = 0; i <= nu; i++, k++) {
        punkt(i / nu, j / nv, p, q);
        pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
        uv[k * 2] = q[0]; uv[k * 2 + 1] = q[1];
      }
    }
    for (j = 0; j < nv; j++) {
      for (i = 0; i < nu; i++) {
        var a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        if (umdrehen) { idx.push(a, b, c, b, d, c); } else { idx.push(a, c, b, b, c, d); }
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(nu * nv * 4 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.computeVertexNormals();
    if (rund) {
      var nor = g.attributes.normal, v = new V3(), w = new V3();
      for (j = 0; j <= nv; j++) {
        var e = j * (nu + 1), f = e + nu;
        v.fromBufferAttribute(nor, e); w.fromBufferAttribute(nor, f); v.add(w).normalize();
        nor.setXYZ(e, v.x, v.y, v.z); nor.setXYZ(f, v.x, v.y, v.z);
      }
      // Pole: eine gemeinsame Normale
      [0, nv].forEach(function (zeile) {
        var s = zeile * (nu + 1);
        if (Math.abs(pos[s * 3] - pos[(s + (nu >> 1)) * 3]) + Math.abs(pos[s * 3 + 2] - pos[(s + (nu >> 1)) * 3 + 2]) > 1e-4) { return; }
        v.set(0, 0, 0);
        for (i = 0; i <= nu; i++) { v.add(w.fromBufferAttribute(nor, s + i)); }
        v.normalize();
        for (i = 0; i <= nu; i++) { nor.setXYZ(s + i, v.x, v.y, v.z); }
      });
    }
    return g;
  }

  // Drehkörper um die z-Achse: Profil [[radius, z], …] von vorne außen nach hinten
  function drehteil(profil, seg, x, y, z, hell, art, g0) {
    var kurve = new THREE.CatmullRomCurve3(profil.map(function (p) { return new V3(p[0] * (g0 || 1), p[1] * (g0 || 1), 0); }), false, "centripetal");
    var n = profil.length * 5, pk = kurve.getPoints(n);
    var g = gitter(seg, n, function (u, v, p, q) {
      var e = pk[Math.round(v * n)], a = u * TAU;
      p.set(Math.cos(a) * e.x, Math.sin(a) * e.x, e.y); q[0] = u; q[1] = 9;
    }, true, false);
    g.translate(x, y, z);
    return merke(g, hell, art);
  }

  function verbinde(liste) {
    var nv = 0, ni = 0, namen = [["position", 3], ["normal", 3], ["uv", 2], ["aT", 2]], daten = {};
    liste.forEach(function (g) { nv += g.attributes.position.count; ni += g.index.count; });
    namen.forEach(function (n) { daten[n[0]] = new Float32Array(nv * n[1]); });
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), ov = 0, oi = 0;
    liste.forEach(function (g) {
      namen.forEach(function (n) { daten[n[0]].set(g.attributes[n[0]].array, ov * n[1]); });
      var ix = g.index.array;
      for (var i = 0; i < ix.length; i++) { idx[oi + i] = ix[i] + ov; }
      ov += g.attributes.position.count; oi += ix.length;
      g.dispose();
    });
    var m = new THREE.BufferGeometry();
    namen.forEach(function (n) { m.setAttribute(n[0], new THREE.BufferAttribute(daten[n[0]], n[1])); });
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    m.computeBoundingSphere();
    return m;
  }

  var GONDEL = { x: 2.36, y: 0.08, z: 0.1, g: 0.87 };

  function baueRumpf(stufe) {
    var teile = [], nu = [96, 144, 200][stufe], nv = [52, 80, 116][stufe], seg = [32, 48, 64][stufe];

    // Metall: vom Glasrand bis unter den Bauch
    teile.push(merke(gitter(nu, nv, function (u, v, p, q) {
      var th = u * TAU, r = glasRand(th), ph = r + (Math.PI - r) * v;
      rumpfPunkt(th, ph, p); q[0] = u; q[1] = 0;
    }, true), 1, 1));

    var lampen = [];
    [-1, 1].forEach(function (s) {
      var gx = GONDEL.x * s, gy = GONDEL.y, gz = GONDEL.z, gg = GONDEL.g;
      // Arm: am Rumpf breit, in der Mitte schlank, an der Gondel wieder breiter
      teile.push(merke(gitter(28, 14, function (u, v, p, q) {
        var a = u * TAU, x = 1.45 + v * 0.52, e = Math.abs(v - 0.55) / 0.55;
        var hh = 0.12 + 0.2 * e * e, tt = 0.36 + 0.42 * e * e, c = Math.cos(a), si = Math.sin(a);
        p.set(x * s, -0.02 + 0.1 * v + Math.sign(si) * Math.pow(Math.abs(si), 0.8) * hh, 0.05 + 0.02 * v + Math.sign(c) * Math.pow(Math.abs(c), 0.8) * tt);
        q[0] = u; q[1] = 9;
      }, true, s < 0), 0.72, 0.5));
      // Gondel: runde Schale, vorne offen, hinten zur Düse verjüngt
      teile.push(drehteil([[0.455, 0.42], [0.5, 0.45], [0.55, 0.38], [0.6, 0.16], [0.6, -0.12], [0.53, -0.5], [0.4, -0.86], [0.31, -1.04], [0.27, -1.05]], seg, gx, gy, gz, 1, 0.5, gg));
      // Mulde vorne (dunkel) mit hellem Innenring um die Lichtscheibe
      teile.push(drehteil([[0.23, 0.06], [0.34, 0.1], [0.42, 0.24], [0.458, 0.42]], seg, gx, gy, gz, 0.06, 0, gg));
      teile.push(drehteil([[0.235, 0.07], [0.243, 0.125], [0.27, 0.125], [0.282, 0.07]], seg, gx, gy, gz, 0.7, 0, gg));
      // Düse hinten innen (dunkel)
      teile.push(drehteil([[0.275, -1.05], [0.25, -0.98], [0.2, -0.86]], seg, gx, gy, gz, 0.08, 0, gg));
      lampen.push({ p: new V3(gx, gy, gz + 0.08 * gg), r: 0.238 * gg, vorne: true, spur: false });
      lampen.push({ p: new V3(gx, gy, gz - 0.95 * gg), r: 0.235 * gg, vorne: false, spur: true });
    });
    return { geo: verbinde(teile), lampen: lampen };
  }

  function baueGlas(stufe) {
    return gitter([64, 96, 128][stufe], [20, 28, 36][stufe], function (u, v, p, q) {
      var th = u * TAU; rumpfPunkt(th, glasRand(th) * v, p); q[0] = u; q[1] = v;
    }, true);
  }
  /* ================================================================== SHADER */
  // vO = Ort am Schiff, vT = (hell, Art)
  var DETAIL = [
    "varying vec3 vO; varying vec2 vT;",
    "uniform vec3 uRimA; uniform vec3 uRimB; uniform vec3 uGlut; uniform float uRimK; uniform float uZeit; uniform sampler2D uName;",
    "float zz(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }",
    "float rausch(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);",
    "  return mix(mix(mix(zz(i),zz(i+vec3(1,0,0)),f.x),mix(zz(i+vec3(0,1,0)),zz(i+vec3(1,1,0)),f.x),f.y),mix(mix(zz(i+vec3(0,0,1)),zz(i+vec3(1,0,1)),f.x),mix(zz(i+vec3(0,1,1)),zz(i+vec3(1,1,1)),f.x),f.y),f.z); }",
    // Linie der halben Breite b im Abstand d (px = Größe eines Bildpunkts am Schiff): bleibt auch klein ruhig
    "float linie(float d, float b, float px){ return clamp((b - abs(d)) / px + .5, 0., 1.) * min(1., 2. * b / px); }",
    "float kasten(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }",
    "float drin(float d, float px){ return clamp(.5 - d / px, 0., 1.); }",
    "float naht(float z){ return -.1 - .08 * smoothstep(.5, 3., z); }",
    "float glasD(vec3 p){ return p.y > .3 ? kasten(vec2(p.x, p.z - " + GLAS.z.toFixed(3) + "), vec2(" + GLAS.b.toFixed(3) + ", " + GLAS.l.toFixed(3) + "), " + GLAS.r.toFixed(3) + ") : 9.; }",
    // Ergebnis: x = Höhe, y = dunkel (Fuge/Schlitz), z = helles Feld, w = Glut
    "vec4 detail(vec3 p, float art, float px){",
    "  vec4 e = vec4(0.); float r;",
    "  if (art > .75) {",
    "    float ys = naht(p.z), oben = step(ys, p.y), vorn = step(0., p.z), ax = abs(p.x), d = glasD(p);",
    // Glasrahmen: Dichtung, erhabener Ring, Fuge
    "    e.y = max(e.y, drin(d - .025, px));",
    "    e.x += .02 * smoothstep(.02, .045, d) * (1. - smoothstep(.1, .125, d));",
    "    r = linie(d - .135, .009, px); e.y = max(e.y, r * .8); e.x -= r * .02;",
    // Naht zwischen Oberteil und Bauch, feine Begleitlinie darunter
    "    r = linie(p.y - ys, .016, px); e.y = max(e.y, r * .85); e.x -= r * .03;",
    "    r = linie(p.y - ys + .17, .006, px); e.y = max(e.y, r * .5); e.x -= r * .01;",
    // Oberteil: schräge Plattenfugen vorne und an den Seiten, lange Fugen hinten
    "    float frei = oben * step(.2, d);",
    "    r = frei * linie(ax - 1.12, .007, px) * step(-2.2, p.z) * step(p.z, 1.9); e.y = max(e.y, r * .6); e.x -= r * .012;",
    "    r = frei * max(linie(p.z + 1.75, .007, px), linie(p.z - 2.1 - .25 * ax, .007, px)); e.y = max(e.y, r * .6); e.x -= r * .012;",
    "    r = frei * step(p.z, -1.75) * linie(ax - .4, .007, px); e.y = max(e.y, r * .55); e.x -= r * .012;",
    // helles Feld vorne mit Schriftzug
    "    float feldD = kasten(vec2(p.x - .52 - .5 * (p.y - .07), p.y - .07), vec2(.44, .12), .1);",
    "    e.z = frei * vorn * drin(feldD, max(px, .02));",
    "    r = frei * vorn * linie(feldD, .005, px); e.y = max(e.y, r * .4);",
    // drei schräge Kerben an der Seite
    "    if (ax > 1.2 && p.z > .3) { for (int i = 0; i < 3; i++) { float fi = float(i);",
    "      r = oben * drin(kasten(vec2(p.z - 1.05 - .13 * fi - .5 * (p.y - .14), p.y - .14), vec2(.028, .1), .015), px); e.y = max(e.y, r * .85); e.x -= r * .02; } }",
    // Bauch: Lufteinlass vorne, Klappe, Längsfugen
    "    float unten = 1. - oben;",
    "    float ein = kasten(vec2(p.x + .62 + .9 * (p.y + .45), p.y + .45), vec2(.32, .045), .02);",
    "    r = unten * vorn * drin(ein, px); e.y = max(e.y, r * (.8 + .15 * step(.5, fract(p.x * 9.)))); e.x -= r * .03;",
    "    r = unten * vorn * linie(ein - .035, .005, px); e.y = max(e.y, r * .5);",
    "    float kl = kasten(vec2(p.x - .42 + .3 * (p.z - 1.95), p.z - 1.95), vec2(.21, .24), .03);",
    "    r = unten * drin(kl, px) * step(p.y, -.4); e.y = max(e.y, r * .85); e.x -= r * .03;",
    "    r = unten * step(p.y, -.42) * linie(ax - .78, .006, px); e.y = max(e.y, r * .5); e.x -= r * .01;",
    "    r = unten * linie(p.z + .35, .006, px); e.y = max(e.y, r * .5); e.x -= r * .01;",
    // Heck: breiter Schlitz mit Glut und Lamellen
    "    float hs = kasten(vec2(p.x, p.y - .07), vec2(.78, .06), .05);",
    "    r = step(p.z, -2.) * drin(hs, px); e.y = max(e.y, r); e.x -= r * .02;",
    "    e.w = r * smoothstep(.0, -.05, hs) * (.35 + .65 * smoothstep(.15, .4, abs(fract(p.x * 5.) - .5)));",
    "  } else if (art > .25 && abs(p.x) > 2.) {",
    "    r = linie(p.z - .32, .009, px); e.y = max(e.y, r * .7); e.x -= r * .015;",
    "    r = linie(p.z + .46, .007, px); e.y = max(e.y, r * .6); e.x -= r * .012;",
    "  }",
    "  return e;",
    "}",
    "vec3 kippe(vec3 pos, vec3 n, vec2 dH, float seite){ vec3 a = dFdx(pos), b = dFdy(pos), R1 = cross(b, n), R2 = cross(n, a);",
    "  float det = dot(a, R1) * seite; return normalize(abs(det) * n - sign(det) * (dH.x * R1 + dH.y * R2)); }"
  ].join("\n");

  function rumpfMaterial(uni) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.76, envMapIntensity: 1.2 });
    m.onBeforeCompile = function (sh) {
      Object.keys(uni).forEach(function (k) { sh.uniforms[k] = uni[k]; });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aT; varying vec3 vO; varying vec2 vT;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vO = position; vT = aT;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\n" + DETAIL)
        .replace("#include <color_fragment>",
          "float px = max(length(dFdx(vO)), length(dFdy(vO)));\n" +
          "vec4 det = detail(vO, vT.y, px);\n" +
          "float fleck = rausch(vO * 2.3) * .6 + rausch(vO * vec3(9., 9., 3.)) * .4;\n" +
          "float hell = vT.x;\n" +
          "if (vT.y > .75) { hell *= mix(.42, .88, smoothstep(-.015, .015, vO.y - naht(vO.z))); hell = mix(hell, 1.3, det.z); float gd = glasD(vO); hell += .25 * smoothstep(.02, .045, gd) * (1. - smoothstep(.1, .125, gd)); }\n" +
          "vec3 lack = mix(vec3(.018, .024, .045), vec3(.50, .55, .66), hell) * (.9 + .2 * fleck);\n" +
          "if (vT.y > .75 && vO.z > 0.) { vec2 nu = vec2((vO.x - .235 - .28 * (vO.y - .07)) / .57, (vO.y + .02) / .18);\n" +
          "  if (nu.x > 0. && nu.x < 1. && nu.y > 0. && nu.y < 1.) { lack = mix(lack, vec3(.035, .045, .10), texture2D(uName, nu).r * det.z * .92); } }\n" +
          "diffuseColor.rgb = mix(lack, vec3(.006, .008, .014), det.y);")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness + (fleck - .5) * .16 + det.y * .4 + (1. - hell) * .06, .08, 1.);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * (1. - .8 * det.y) * mix(1., .75, det.z);")
        .replace("#include <normal_fragment_maps>",
          "vec2 dH = vec2(detail(vO + dFdx(vO), vT.y, px).x, detail(vO + dFdy(vO), vT.y, px).x) - det.x;\n" +
          "normal = kippe(-vViewPosition, normal, dH, faceDirection);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += uGlut * det.w * 2.2;")
        .replace("#include <opaque_fragment>",
          "{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);\n" +
          "  outgoingLight += mix(uRimA, uRimB, smoothstep(-.5, .6, normal.x)) * fr * uRimK * (1. - .7 * det.y) * (.8 + .2 * sin(gl_FragCoord.y * .035 + uZeit * 5.)); }\n#include <opaque_fragment>");
    };
    return m;
  }

  function glasMaterial(uni, doom) {
    var m = new THREE.MeshStandardMaterial({ color: doom ? 0x08241a : 0x0a1a24, metalness: 0.1, roughness: 0.06, envMapIntensity: 1.8 });
    m.onBeforeCompile = function (sh) {
      Object.keys(uni).forEach(function (k) { sh.uniforms[k] = uni[k]; });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vO; varying vec2 vP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vO = position; vP = uv;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vO; varying vec2 vP; uniform vec3 uRimA; uniform vec3 uInnen;")
        .replace("#include <opaque_fragment>",
          "float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2);\n" +
          // schwacher Schein von innen, in der Mitte am stärksten
          "outgoingLight += uInnen * (.08 + .22 * smoothstep(1., .1, vP.y)) * (1. - .7 * fr);\n" +
          "outgoingLight += uRimA * fr * .2;\n#include <opaque_fragment>");
    };
    return m;
  }

  /* ========================================== Szene mit Schiff (auch für die Ansichtsseite) */
  function szene(renderer, scene, o) {
    o = o || {};
    var doom = !!o.doom;
    var stufe = o.stufe === undefined ? 1 : o.stufe;
    var LICHT = doom ? new THREE.Color(0x2dff86) : new THREE.Color(0x3f86ff);
    var weg = [];

    var pm = new THREE.PMREMGenerator(renderer);
    var umg = umgebungsBild(doom);
    var envRT = pm.fromEquirectangular(umg);
    scene.environment = envRT.texture;
    umg.dispose(); pm.dispose();
    weg.push(envRT);

    var name = namensBild();
    var uni = {
      uRimA: { value: doom ? new THREE.Color(0x4fe0a0) : new THREE.Color(0x5f8cff) },
      uRimB: { value: doom ? new THREE.Color(0xb8ffd8) : new THREE.Color(0xc2ccff) },
      uGlut: { value: LICHT.clone() }, uRimK: { value: 0.4 }, uZeit: { value: 0 }, uName: { value: name },
      uInnen: { value: doom ? new THREE.Color(0x12a868) : new THREE.Color(0x1a6684) }
    };
    var rumpfMat = rumpfMaterial(uni), glasMat = glasMaterial(uni, doom);
    var bau = baueRumpf(stufe);
    var schiff = new THREE.Group();
    schiff.add(new THREE.Mesh(bau.geo, rumpfMat));

    // Glasstreifen
    var glas = new THREE.Mesh(baueGlas(stufe), glasMat);
    schiff.add(glas);

    // Gondeln: vorne die Lichtscheiben, hinten die Düsen, dazu Schein und Licht auf dem Rumpf
    var scheibenMat = new THREE.MeshBasicMaterial({ map: lichtBild(doom), toneMapped: false });
    var schein = scheinBild();
    weg.push(name, rumpfMat, glasMat, scheibenMat, scheibenMat.map, schein);
    function scheinMat(farbe, op) {
      var m = new THREE.SpriteMaterial({ map: schein, color: farbe, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, toneMapped: false });
      weg.push(m);
      return m;
    }
    var kernFarbe = doom ? new THREE.Color(0.75, 1, 0.85) : new THREE.Color(0.75, 0.87, 1);
    var duesen = bau.lampen.map(function (d) {
      var ri = d.vorne ? 1 : -1;
      var scheibe = new THREE.Mesh(new THREE.CircleGeometry(d.r, 48), scheibenMat);
      scheibe.position.copy(d.p);
      if (!d.vorne) { scheibe.rotation.y = Math.PI; }
      schiff.add(scheibe);
      var kern = new THREE.Sprite(scheinMat(kernFarbe, 0.5)), hof = new THREE.Sprite(scheinMat(LICHT, 0.5)), streif = new THREE.Sprite(scheinMat(LICHT, 0.3));
      kern.scale.setScalar(d.r * (d.vorne ? 2.6 : 3.4));
      hof.scale.setScalar(d.r * (d.vorne ? 6 : 7));
      streif.scale.set(d.r * 13, d.r * 0.7, 1);
      [kern, hof, streif].forEach(function (s) { s.position.copy(d.p).add(new V3(0, 0, (d.vorne ? 0.32 : 0.2) * ri)); s.renderOrder = 3; schiff.add(s); });
      var licht = null;
      if (d.vorne) {
        licht = new THREE.PointLight(LICHT, 2, 2.2, 1.7);
        licht.position.copy(d.p).add(new V3(-Math.sign(d.p.x) * 0.25, 0.05, 0.55));
        schiff.add(licht);
      }
      return { d: d, ri: ri, kern: kern, hof: hof, streif: streif, licht: licht };
    });

    // Licht: helles kühles Licht von rechts oben vorne, blaues von links, Kantenlicht von hinten
    var lichter = [new THREE.AmbientLight(doom ? 0x1c2a24 : 0x1c2440, 0.8)];
    function strahler(farbe, st, x, y, z) { var l = new THREE.DirectionalLight(farbe, st); l.position.set(x, y, z); lichter.push(l); }
    strahler(doom ? 0xe0ffee : 0xe4e6ff, 1.9, 4, 6, 6);
    strahler(doom ? 0x60ffae : 0x86a4e8, 0.6, -7, 2, 3);
    strahler(doom ? 0xc0ffe0 : 0xbcc8ff, 1.3, -3, 5, -7);
    strahler(doom ? 0x38c080 : 0x6a86c8, 0.9, 2, -6, 5);
    lichter.forEach(function (l) { scene.add(l); });
    scene.add(schiff);

    var vorwaerts = new V3(), zurCam = new V3(), ort = new V3();
    function lichterSetzen(camera, zeit) {
      uni.uZeit.value = zeit;
      schiff.updateMatrixWorld(true);
      schiff.getWorldDirection(vorwaerts);       // +z des Schiffs = Nase
      var flacker = 0.95 + Math.sin(zeit * 23) * 0.025 + Math.sin(zeit * 13.7) * 0.025;
      duesen.forEach(function (e) {
        ort.copy(e.d.p).applyMatrix4(schiff.matrixWorld);
        zurCam.subVectors(camera.position, ort).normalize();
        var sicht = stufig(-0.1, 0.6, vorwaerts.dot(zurCam) * e.ri);   // Schein nur, wenn man die Scheibe auch sieht
        e.kern.material.opacity = (e.d.vorne ? 0.4 : 0.85) * sicht * flacker;
        e.hof.material.opacity = (e.d.vorne ? 0.5 : 0.6) * sicht * flacker;
        e.streif.material.opacity = 0.3 * sicht;
        if (e.licht) { e.licht.intensity = 2 * flacker; }
      });
    }

    return {
      schiff: schiff, doom: doom,
      antrieb: bau.lampen.filter(function (d) { return d.spur; }),   // Düsen hinten: [{p, r}] für das Feuer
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

  /* ================================================================= ANTRIEB
     baueFeuer({ scene, camera, schiff, duesen: [{p, r}], doom, stufe })
       .setze({ dt, zeit, schub (0…1), sprung (0…1) })  – je Bild, nachdem das Schiff steht
       .leeren()  – alles weg (Flugende)      .weg()  – aufräumen */
  function baueFeuer(u) {
    var c = leinwand(64, 256), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256), i;
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.12, u.doom ? "rgba(120,255,180,0.8)" : "rgba(150,195,255,0.8)");
    g.addColorStop(0.5, u.doom ? "rgba(30,190,100,0.25)" : "rgba(60,120,255,0.25)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    x.globalCompositeOperation = "destination-in";
    g = x.createLinearGradient(0, 0, 64, 0);
    for (i = 0; i <= 8; i++) { g.addColorStop(i / 8, "rgba(0,0,0," + Math.pow(Math.sin(Math.PI * i / 8), 2).toFixed(3) + ")"); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    var bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace;
    var mat = new THREE.MeshBasicMaterial({ map: bild, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    // Streifen hinter der Düse, dreht sich um die Längsachse immer zur Kamera
    var geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, -0.5, 0); geo.rotateX(Math.PI / 2);
    var strahlen = u.duesen.map(function (d) { var m = new THREE.Mesh(geo, mat); m.position.copy(d.p); m.renderOrder = 4; u.schiff.add(m); return { m: m, d: d }; });
    var ort = new V3();
    return {
      setze: function (z) {
        ort.copy(u.camera.position); u.schiff.worldToLocal(ort);
        strahlen.forEach(function (s, n) {
          s.m.rotation.z = Math.atan2(ort.y - s.d.p.y, ort.x - s.d.p.x) - Math.PI / 2;
          s.m.scale.set(s.d.r * 2.6, 1, (1.5 + Math.sin(z.zeit * 37 + n * 2) * 0.12) * (0.4 + 0.6 * z.schub));
        });
      },
      leeren: function () {},
      weg: function () { strahlen.forEach(function (s) { u.schiff.remove(s.m); }); geo.dispose(); mat.dispose(); bild.dispose(); }
    };
  }

  /* =============================================================== HYPERRAUM
     baueWarp({ scene, camera, doom, stufe })
       .neu()      – neuer Flug (Zufall neu würfeln)
       .setze({ phase: "rein" | "flug" | "raus", k (0…1 in der Phase), nach (1…0 Nachleuchten im Flug),
                ort (Sprungpunkt), richtung (in die Tiefe), groesse, zeit, dt })
       .leeren()   .weg() */
  var MARVEL = ["255,48,48", "58,123,255", "255,192,64", "160,80,255", "235,240,255", "255,110,40"];
  var MARVEL_DOOM = ["70,255,150", "190,255,225", "60,200,255", "150,110,255", "235,245,240", "120,255,200"];
  function baueWarp(u) {
    var N = u.stufe >= 1 ? 90 : 50, scene = u.scene, camera = u.camera, i;
    var geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 18), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 18), 3));
    for (i = 0; i < N; i++) { var a0 = i * 6; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2, a0 + 2, a0 + 3, a0 + 4, a0 + 3, a0 + 5, a0 + 4); }
    geo.setIndex(idx);
    var netz = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
    netz.frustumCulled = false; netz.visible = false; scene.add(netz);
    var pal = (u.doom ? MARVEL_DOOM : MARVEL).map(function (c) { var t = c.split(","); return [t[0] / 255, t[1] / 255, t[2] / 255]; });
    var schein = scheinBild();
    var blitz = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: u.doom ? new THREE.Color(0.7, 1, 0.85) : new THREE.Color(1, 0.85, 0.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
    blitz.visible = false; scene.add(blitz);
    var streifen = [], ax = new V3(), q1 = new V3(), q2 = new V3(), e1 = new V3(), e2 = new V3(), em = new V3(), zc = new V3(), se = new V3(), t2 = new V3(), lauf = 0;
    function neu() {
      streifen = []; lauf = 0;
      for (var i = 0; i < N; i++) {
        streifen.push({ w: Math.random() * TAU, r: 0.6 + Math.pow(Math.random(), 0.7), s: Math.random(), v: 0.6 + Math.random() * 1.2, l: 0.25 + Math.random() * 0.6, b: 0.6 + Math.random() * 1.6, c: pal[(Math.random() * pal.length) | 0], h: 0.5 + Math.random() * 0.8 });
      }
    }
    neu();
    return {
      neu: neu,
      setze: function (z) {
        var st = z.phase === "rein" ? stufig(0, 0.25, z.k) : (z.phase === "raus" ? stufig(0, 0.2, z.k) * (1 - stufig(0.6, 1, z.k)) : Math.pow(z.nach, 1.5));
        var bl = z.phase === "rein" ? Math.exp(-Math.pow((z.k - 0.82) / 0.1, 2)) : (z.phase === "raus" ? Math.exp(-Math.pow((z.k - 0.16) / 0.1, 2)) : 0);
        lauf += z.dt * (z.phase === "raus" ? 1 : -1);
        blitz.visible = bl > 0.01;
        blitz.position.copy(z.ort); blitz.scale.setScalar(z.groesse * (10 + 26 * bl)); blitz.material.opacity = Math.min(1, bl);
        netz.visible = st > 0.002;
        if (!netz.visible) { return; }
        ax.copy(z.richtung).normalize();
        q1.set(0, 1, 0); if (Math.abs(ax.y) > 0.9) { q1.set(1, 0, 0); }
        q1.crossVectors(ax, q1).normalize(); q2.crossVectors(ax, q1).normalize();
        var pos = geo.attributes.position, col = geo.attributes.color;
        var R = 2.4 * z.groesse * Math.max(0.35, Math.min(1.4, z.ort.distanceTo(camera.position) / 28)), LANG = 90 * z.groesse;
        for (var i = 0; i < N; i++) {
          var s = streifen[i], t = 0.05 + ((((s.s + lauf * s.v * 1.6) % 1) + 1) % 1) * 0.95, rad = R * s.r * (0.6 + 0.4 * st);
          var len = LANG * s.l * (0.35 + 0.65 * st), von = Math.max(0, t * LANG - len * 0.5), bis = Math.max(von + 1, t * LANG + len * 0.5);
          e1.copy(z.ort).addScaledVector(q1, Math.cos(s.w) * rad).addScaledVector(q2, Math.sin(s.w) * rad);
          e2.copy(e1).addScaledVector(ax, bis); e1.addScaledVector(ax, von); em.copy(e1).lerp(e2, 0.35);
          zc.subVectors(camera.position, em);
          se.crossVectors(ax, zc).normalize().multiplyScalar(0.035 * z.groesse * s.b * (Math.max(6, zc.length()) / 30));
          var a = st * s.h * (1 - t * 0.6), pts = [e1, em, e2], al = [0, a, a * 0.25];
          for (var k = 0; k < 3; k++) {
            var j = i * 6 + k * 2;
            t2.copy(pts[k]).add(se); pos.setXYZ(j, t2.x, t2.y, t2.z);
            t2.copy(pts[k]).sub(se); pos.setXYZ(j + 1, t2.x, t2.y, t2.z);
            col.setXYZ(j, s.c[0] * al[k], s.c[1] * al[k], s.c[2] * al[k]); col.setXYZ(j + 1, s.c[0] * al[k], s.c[1] * al[k], s.c[2] * al[k]);
          }
        }
        pos.needsUpdate = true; col.needsUpdate = true;
      },
      leeren: function () { netz.visible = false; blitz.visible = false; },
      weg: function () { scene.remove(netz); scene.remove(blitz); geo.dispose(); netz.material.dispose(); blitz.material.dispose(); schein.dispose(); }
    };
  }

  /* ================================================================== FLUG */
  var BAU = { feuer: baueFeuer, warp: baueWarp };

  function start(opt) {
    opt = opt || {};
    var L = window.MUDE_LEISTUNG;
    function istDoom() { return document.documentElement.classList.contains("doomsday"); }
    var doom = istDoom();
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
    var welt, schiff, feuer, warp;
    function weltBauen() {
      if (welt) { feuer.weg(); warp.weg(); welt.weg(); }
      welt = szene(renderer, scene, { doom: doom, stufe: stufe });
      schiff = welt.schiff;
      feuer = BAU.feuer({ scene: scene, camera: camera, schiff: schiff, duesen: welt.antrieb, doom: doom, stufe: stufe });
      warp = BAU.warp({ scene: scene, camera: camera, doom: doom, stufe: stufe });
    }
    weltBauen();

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
    // az/el = aus welcher Richtung man das Schiff sieht (Bogenmaß): az 0 = genau von vorne, π = genau von hinten,
    // el = Blick von oben. So sieht man immer die Oberseite mit dem Glasstreifen, nie nur den Bauch.
    var ARTEN = {
      // im linken oder rechten Drittel, dabei von uns weg oder auf uns zu
      rand: function () {
        var s = vz(), weg = Math.random() < 0.3, d0 = weg ? rn(18, 23) : rn(34, 42), d2 = weg ? rn(34, 42) : rn(18, 23), u = weg ? 1 : -1;
        return { dauer: rn(5, 6.5), az: (weg ? rn(2.2, 2.6) : rn(0.55, 0.95)) * -s, el: rn(0.36, 0.6), punkte: [P(s * rn(0.7, 0.84), -0.5 * u, d0), P(s * rn(0.74, 0.86), 0.05 * u, (d0 + d2) / 2), P(s * rn(0.68, 0.82), 0.55 * u, d2)] };
      },
      // ganz oben oder ganz unten quer durch
      band: function () {
        var s = vz(), v = vz() * rn(0.78, 0.86), d = rn(28, 36);
        return { dauer: rn(5.5, 7), az: rn(0.95, 1.25) * s, el: rn(0.3, 0.5), punkte: [P(-0.92 * s, v, d * 1.1), P(-0.3 * s, v + vz() * 0.03, d), P(0.35 * s, v, d * 0.95), P(0.92 * s, v - Math.sign(v) * 0.04, d * 1.05)] };
      },
      // Bogen in einer Ecke
      ecke: function () {
        var s = vz(), u = vz(), d = rn(24, 32);
        return { dauer: rn(5, 6.5), az: rn(0.6, 1.0) * -s, el: rn(0.36, 0.6), punkte: [P(s * 0.92, u * 0.2, d * 1.15), P(s * 0.72, u * 0.45, d), P(s * 0.78, u * 0.74, d * 0.88), P(s * 0.9, u * 0.66, d * 1.05)] };
      },
      // nah am Rand vorbei und nach vorn in die Tiefe (man sieht die Triebwerke)
      nah: function () {
        var s = vz(), y = rn(-0.4, 0.4);
        return { dauer: rn(4.5, 5.5), az: rn(2.3, 2.7) * -s, el: rn(0.3, 0.5), punkte: [P(s * 0.86, y - 0.1, 14), P(s * 0.8, y, 20), P(s * 0.7, y + 0.05, 32)] };
      }
    };
    var GEWICHT = [["rand", 0.42], ["band", 0.18], ["ecke", 0.26], ["nah", 0.14]];
    function zufallsArt() {
      var x = Math.random(), s = 0;
      for (var i = 0; i < GEWICHT.length; i++) { s += GEWICHT[i][1]; if (x < s) { return GEWICHT[i][0]; } }
      return "rand";
    }

    var T_AN = 0.75, T_AB = 0.65, T_NACH = 0.55;   // Sekunden: Sprung herein, Sprung hinaus, Nachleuchten
    var T_REIN = 0.9, T_WENDE = 1.4;               // Sekunden: nach der Ankunft eindrehen, vor dem Sprung wegdrehen
    var flug = null, aktiv = false, an = true, raf = 0, letzte = 0, zeit = 0, timer = 0;
    var tor = L && L.tor ? L.tor(L.cfg.fps || 60) : null;

    function neuerFlug(art) {
      groesse();
      var a = ARTEN[art] ? art : zufallsArt();
      var f = ARTEN[a]();
      f.art = a;
      f.kurveObj = new THREE.CatmullRomCurve3(f.punkte, false, "centripetal");
      f.skala = rn(0.5, 0.6);
      f.wob = Math.random() * TAU;
      f.p0 = f.kurveObj.getPointAt(0); f.p1 = f.kurveObj.getPointAt(1);
      // Sprünge gehen in die Tiefe (wie in einen Hyperraum-Tunnel): an derselben Bildstelle, leicht nach außen –
      // so kreuzt das Schiff nie die Bildmitte
      f.anDir = tiefe(f.p0); f.abDir = tiefe(f.p1);
      f.gesamt = T_AN + f.dauer + T_AB;
      f.zeit = 0;
      warp.neu();
      return f;
    }

    function tiefe(p) {
      var weg = p.clone().sub(camera.position).normalize();
      var aussen = new V3(p.x, p.y, 0);
      if (aussen.lengthSq() > 1e-6) { aussen.normalize().multiplyScalar(0.18); }
      return weg.add(aussen).normalize();
    }

    // Lagen als Drehung: Nase in eine Richtung / so gedreht, dass man es aus (az, el) sieht
    var OBEN = new V3(0, 1, 0), NULL = new V3(), mat = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion();
    var zurK = new V3(), rechts = new V3(), hoch = new V3(), ort = new V3(), nase = new V3(), ACHSE_X = new V3(1, 0, 0), ACHSE_Y = new V3(0, 1, 0);
    function nasenLage(richtung, q) { mat.lookAt(richtung, NULL, OBEN); return q.setFromRotationMatrix(mat); }
    function blickLage(p, az, el, q) {
      zurK.subVectors(camera.position, p).normalize();
      rechts.crossVectors(OBEN, zurK).normalize(); hoch.crossVectors(zurK, rechts);
      mat.makeBasis(rechts, hoch, zurK);
      q.setFromRotationMatrix(mat);
      q.multiply(qC.setFromAxisAngle(ACHSE_X, el)).multiply(qC.setFromAxisAngle(ACHSE_Y, az));
      return q;
    }

    // Zustand zur Flugzeit f.zeit (Sekunden)
    function pose(f, dt) {
      var z = f.zeit, tEnde = T_AN + f.dauer, streck = 1, phase = "flug", k = 0, nach = 0, sprung = 0;
      if (z < T_AN) {
        // Sprung herein: aus großer Entfernung, stark gestreckt (nur nach hinten), schnell abbremsend
        k = z / T_AN; phase = "rein"; sprung = 1 - k;
        streck = 1 + 4 * Math.pow(1 - k, 2);
        ort.copy(f.p0).addScaledVector(f.anDir, 260 * Math.pow(1 - k, 3) + 3.5 * f.skala * (streck - 1));
      } else if (z < tEnde) {
        k = (z - T_AN) / f.dauer; nach = Math.max(0, 1 - (z - T_AN) / T_NACH);
        f.kurveObj.getPointAt(Math.min(0.9999, k), ort);
      } else {
        // Sprung hinaus: zieht sich gestreckt weg und verschwindet
        k = Math.min(1, (z - tEnde) / T_AB); phase = "raus"; sprung = k;
        streck = 1 + 6 * k * k;
        ort.copy(f.p1).addScaledVector(f.abDir, 320 * Math.pow(k, 2.6) + 3.5 * f.skala * (streck - 1));
      }
      // Lage: nach der Ankunft in die Flug-Lage eindrehen, vor dem Sprung in die Tiefe wegdrehen (mit Schräglage)
      var ein = stufig(T_AN * 0.7, T_AN + T_REIN, z), wende = stufig(tEnde - T_WENDE, tEnde, z);
      nasenLage(nase.copy(f.anDir).negate(), qA);
      blickLage(ort, f.az + Math.sin(zeit * 0.5 + f.wob) * 0.08, f.el + Math.sin(zeit * 0.7 + f.wob * 2) * 0.05, qB);
      qA.slerp(qB, ein);
      if (wende > 0) { nasenLage(f.abDir, qB); qA.slerp(qB, wende); }
      schiff.position.copy(ort);
      schiff.position.y += Math.sin(zeit * 1.7 + f.wob) * 0.08;
      schiff.quaternion.copy(qA);
      schiff.rotateZ(Math.sin(zeit * 0.9 + f.wob) * 0.07 + Math.sign(f.az) * 0.55 * Math.sin(Math.PI * wende) - Math.sign(f.az) * 0.35 * Math.sin(Math.PI * ein));
      schiff.scale.set(f.skala, f.skala, f.skala * streck);
      schiff.updateMatrixWorld(true);

      welt.lichter(camera, zeit);
      feuer.setze({ dt: dt, zeit: zeit, schub: phase === "flug" ? 0.75 + 0.25 * wende : 1, sprung: sprung });
      warp.setze({ phase: phase, k: k, nach: nach, ort: phase === "raus" ? f.p1 : f.p0, richtung: phase === "raus" ? f.abDir : f.anDir, groesse: f.skala, zeit: zeit, dt: dt });
      // Canvas: zu Beginn schnell einblenden, am Ende ausblenden
      canvas.style.opacity = Math.max(0, Math.min(1, z / 0.12, (f.gesamt - z) / 0.18)).toFixed(3);
    }

    function zeichne(dt) {
      zeit += dt;
      flug.zeit += dt;
      if (flug.zeit >= flug.gesamt) { ende(); return; }
      pose(flug, dt);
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
      feuer.leeren(); warp.leeren();
      renderer.clear();
      planen();
    }

    function planen(sek) {
      window.clearTimeout(timer);
      if (!an) { return; }
      var warte = sek !== undefined ? sek : (rich ? rn(10, 22) : rn(32, 65));
      timer = window.setTimeout(function () {
        if (!an || aktiv) { return; }
        if (document.hidden || window.MUDE_HIMMEL_ZU) { planen(4); return; }   // verdeckt (Community: Anflug auf die Erde)
        flugStarten();
      }, warte * 1000);
    }

    function flugStarten(art) {
      if (!an) { return; }
      window.clearTimeout(timer);
      if (istDoom() !== doom) { doom = istDoom(); weltBauen(); }   // Look wurde inzwischen umgeschaltet
      feuer.leeren(); warp.leeren();
      flug = neuerFlug(art);
      aktiv = true; letzte = 0;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(schleife);
    }

    // Look umgeschaltet, während ein Schiff fliegt: dieses Schiff (falsche Farbe) ausblenden, das nächste kommt richtig
    if (window.MutationObserver) {
      new MutationObserver(function () { if (aktiv && istDoom() !== doom) { ende(); planen(2.5); } })
        .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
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
      // zum Testen: ein Bild einfrieren. {art, sek} (Sekunden seit Start) oder {art, t} (0…1 im normalen Flug)
      // oder {art, vorEnde} (Sekunden vor dem Ende). Die Zeit davor wird durchgerechnet (Rauch, Feuer, Streifen).
      standbild: function (o) {
        o = o || {};
        an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf);
        if (istDoom() !== doom) { doom = istDoom(); weltBauen(); }
        feuer.leeren(); warp.leeren();
        var f = neuerFlug(o.art), ziel = o.sek !== undefined ? o.sek : (o.vorEnde !== undefined ? f.gesamt - o.vorEnde : T_AN + f.dauer * (o.t === undefined ? 0.5 : o.t));
        zeit = 0;
        for (f.zeit = Math.max(0, ziel - 2.5); f.zeit < ziel; f.zeit += 1 / 60) { zeit += 1 / 60; pose(f, 1 / 60); }
        renderer.render(scene, camera);
        return { art: f.art, sek: +ziel.toFixed(2), gesamt: +f.gesamt.toFixed(2), pos: schiff.position.toArray() };
      },
      // zum Messen: rechnet einen ganzen Flug durch und wartet nach jedem Bild auf die Grafikkarte (ms je Bild)
      tempo: function (art) {
        an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf);
        feuer.leeren(); warp.leeren();
        var f = neuerFlug(art), gl = renderer.getContext(), px = new Uint8Array(4), werte = [], t0;
        zeit = 0;
        for (f.zeit = 0; f.zeit < f.gesamt; f.zeit += 1 / 20) {
          zeit += 1 / 20; t0 = performance.now();
          pose(f, 1 / 20); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          werte.push({ s: +f.zeit.toFixed(2), ms: +(performance.now() - t0).toFixed(2) });
        }
        werte.shift();
        var nur = werte.map(function (w) { return w.ms; }).sort(function (a, b) { return a - b; });
        return { bilder: nur.length, median: nur[nur.length >> 1], p95: nur[Math.floor(nur.length * 0.95)], max: nur[nur.length - 1], schlimmste: werte.sort(function (a, b) { return b.ms - a.ms; }).slice(0, 3) };
      },
      canvas: canvas,
      info: function () { return { stufe: stufe, dreiecke: renderer.info.render.triangles, aufrufe: renderer.info.render.calls, dpr: renderer.getPixelRatio() }; }
    };
  }

  window.MUDE_SCHIFF3D = { start: start, szene: szene, bau: BAU };
})();
