/* ==========================================================================
   Echtes 3D-Raumschiff für den V3-Hintergrund (Three.js)

   Eine lange, breite Kapsel, die schon viel erlebt hat (Wünsche vom 23.12.2026):
   heller, abgewetzter Lack über blankem Metall, Bauch dunkel; oben in der Mitte
   ein flacher, schmaler Glasstreifen längs (keine Kuppel, kein Pilot). Der Rumpf
   ist nicht rundgelutscht: flaches Deck, abfallende Haube mit stumpfer Nase, schräge
   Schulter, harte Kante rundherum, hohes, gerade abgeschnittenes Heck. Vorne links ist
   eine Ecke ausgebrochen, hinten rechts steht ein Blech ab. Links und rechts sitzt an
   einem kurzen Arm je ein Raketen-Triebwerk: vorne ein dunkler Lufteinlass mit
   Schaufeln, hinten eine Glockendüse aus angelaufenem, verrußtem Metall.
   Alles wird hier im Browser gebaut:
     · Rumpfform als Feld (Schnitt aus flachen Flächen mit knappen Rundungen, siehe
       feld()). Der Shader rechnet mit derselben Form (form(), gebaut aus denselben
       Tabellen PLAN, DECK, BAUCH) – dadurch sind Kanten und Glanz in jeder Größe
       scharf, auch mit wenigen Dreiecken
     · Platten, Fugen, Schriftfeld „MUDE“ und die Spuren (NARBEN: Brandstelle,
       Einschlag, Flickplatten, Beulen, Ruß) rechnet der Shader aus dem Ort am Schiff;
       links und rechts absichtlich verschieden
     · Abplatzer, Kratzer, Schmutzfahnen kommen aus zwei kleinen, kachelbaren
       Bildern (rauBild, spurBild), die beim Start in wenigen Millisekunden entstehen
     · PBR-Material mit selbst gemalter Umgebung, dazu vier Lichter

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

  // Umgebung (spiegelt sich im blanken Metall und im Glas): dunkler Raum, oben große weiche
  // Lichtflächen, ein warmer Schimmer am Horizont und ein paar feine Lichtstreifen
  function umgebungsBild(doom) {
    var w = 512, h = 256, c = leinwand(w, h), x = c.getContext("2d"), r = zufall(99), i;
    var hg = x.createLinearGradient(0, 0, 0, h);
    if (doom) { hg.addColorStop(0, "#4c5e55"); hg.addColorStop(0.4, "#1d2a24"); hg.addColorStop(0.62, "#080e0b"); hg.addColorStop(1, "#18241e"); }
    else { hg.addColorStop(0, "#5d616b"); hg.addColorStop(0.4, "#272a33"); hg.addColorStop(0.62, "#0c0d12"); hg.addColorStop(1, "#1f222b"); }
    x.fillStyle = hg; x.fillRect(0, 0, w, h);
    function flaeche(cx, cy, rx, ry, farbe, a) {
      [-w, 0, w].forEach(function (v) {
        x.save(); x.translate(cx + v, cy); x.scale(rx, ry);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, "rgba(" + farbe + "," + a + ")"); g.addColorStop(0.55, "rgba(" + farbe + "," + a * 0.55 + ")"); g.addColorStop(1, "rgba(" + farbe + ",0)");
        x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
      });
    }
    var weich = doom ? "226,248,234" : "246,240,230", kuehl = doom ? "90,190,140" : "120,142,190", warm = doom ? "150,190,120" : "214,150,104";
    flaeche(w * 0.20, h * 0.20, 95, 35, weich, 0.95);
    flaeche(w * 0.72, h * 0.16, 115, 30, weich, 0.8);
    flaeche(w * 0.45, h * 0.30, 75, 30, kuehl, 0.5);
    flaeche(w * 0.95, h * 0.40, 80, 32, warm, 0.5);
    flaeche(w * 0.52, h * 0.86, 165, 28, kuehl, 0.35);
    var farben = doom ? ["150,235,185", "225,250,235"] : ["170,190,235", "245,240,232", "255,186,140"];
    for (i = 0; i < 26; i++) {
      var sy = h * (0.28 + r() * 0.42), sx = r() * w, sl = 30 + r() * 180, fc = farben[(r() * farben.length) | 0], a = 0.15 + r() * 0.45;
      var lg = x.createLinearGradient(sx, 0, sx + sl, 0);
      lg.addColorStop(0, "rgba(" + fc + ",0)"); lg.addColorStop(0.7, "rgba(" + fc + "," + a + ")"); lg.addColorStop(1, "rgba(" + fc + ",0)");
      x.fillStyle = lg; x.fillRect(sx, sy, sl, 0.7 + r() * 1.2);
    }
    var t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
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

  // Schriftzug vorne auf dem hellen Feld (weiß auf schwarz, der Shader macht daraus dunkle, abgewetzte Schrift)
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

  // Rauschen, einmal ausgerechnet statt für jeden Bildpunkt neu (256 x 256, kachelbar):
  // R = große Wolken, G = Flocken (daraus werden die Abplatzer), B = mittlere Körner, A = zweite Wolken.
  // Jeder Kanal liegt um 0,5 mit derselben Streuung – so gelten im Shader feste Schwellen.
  function rauBild() {
    var n = 256, z = n * n, d = new Uint8Array(z * 4), r = zufall(7), f = new Float32Array(z), i0 = new Uint16Array(n), i1 = new Uint16Array(n), fx = new Float32Array(n);
    function kanal(k, oktaven) {
      var i, x, y, su = 0, qu = 0;
      f.fill(0);
      oktaven.forEach(function (o) {
        var m = o[0], g = o[1], w = new Float32Array(m * m);
        for (i = 0; i < w.length; i++) { w[i] = r() * g; }
        for (x = 0; x < n; x++) { var s = x * m / n; i0[x] = s | 0; i1[x] = (i0[x] + 1) % m; fx[x] = glatt(s - i0[x]); }
        for (y = 0, i = 0; y < n; y++) {
          var a = i0[y] * m, b = i1[y] * m, fy = fx[y];
          for (x = 0; x < n; x++, i++) {
            var p = i0[x], q = i1[x], t = fx[x], o1 = w[a + p] + (w[a + q] - w[a + p]) * t, o2 = w[b + p] + (w[b + q] - w[b + p]) * t;
            f[i] += o1 + (o2 - o1) * fy;
          }
        }
      });
      for (i = 0; i < z; i++) { su += f[i]; qu += f[i] * f[i]; }
      var mi = su / z, st = 42 / Math.sqrt(qu / z - mi * mi);
      for (i = 0; i < z; i++) { d[i * 4 + k] = Math.max(0, Math.min(255, 127.5 + (f[i] - mi) * st)); }
    }
    kanal(0, [[4, 1], [8, 0.55], [16, 0.3], [32, 0.16]]);
    kanal(1, [[8, 1], [16, 0.8], [32, 0.6], [64, 0.42], [128, 0.22]]);
    kanal(2, [[32, 1], [64, 0.7], [128, 0.4]]);
    kanal(3, [[3, 1], [7, 0.6], [15, 0.35]]);
    var t = new THREE.DataTexture(d, n, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }

  // Spuren in Flugrichtung (512 x 512, kachelbar; oben = vorne):
  // R = Kratzer in Gruppen, G = Schmutz- und Rußfahnen, B = kleine Einschläge (Punkte)
  function spurBild() {
    var n = 512, c = leinwand(n), x = c.getContext("2d"), r = zufall(21), i, k;
    x.fillStyle = "#000"; x.fillRect(0, 0, n, n);
    x.globalCompositeOperation = "lighter"; x.lineCap = "round";
    function gekachelt(tu) { for (var a = -1; a <= 1; a++) { for (var b = -1; b <= 0; b++) { x.setTransform(1, 0, 0, 1, a * n, b * n); tu(); } } }
    for (i = 0; i < 90; i++) {
      var sx = r() * n, sy = r() * n, br = 2 + r() * 14, la = 60 + r() * 330, st = 0.25 + r() * 0.6;
      gekachelt(function () {
        var g = x.createLinearGradient(0, sy, 0, sy + la);
        g.addColorStop(0, "rgba(0,255,0,0)"); g.addColorStop(0.04, "rgba(0,255,0," + st + ")"); g.addColorStop(0.4, "rgba(0,255,0," + st * 0.5 + ")"); g.addColorStop(1, "rgba(0,255,0,0)");
        x.fillStyle = g; x.fillRect(sx, sy, br, la);
        x.fillStyle = g; x.fillRect(sx + br * 0.3, sy, br * 0.35, la * 0.8);
      });
    }
    for (i = 0; i < 34; i++) {
      var kx = r() * n, ky = r() * n, w = (r() - 0.5) * (r() < 0.2 ? 0.9 : 0.12), za = 2 + (r() * 7 | 0), linien = [];
      for (k = 0; k < za; k++) { linien.push([kx + (r() - 0.5) * 34, ky + (r() - 0.5) * 60, 30 + Math.pow(r(), 2) * 230, 0.6 + r() * 1.1, 0.3 + r() * 0.7]); }
      gekachelt(function () {
        linien.forEach(function (l) { x.strokeStyle = "rgba(255,0,0," + l[4] + ")"; x.lineWidth = l[3]; x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[0] + Math.sin(w) * l[2], l[1] + Math.cos(w) * l[2]); x.stroke(); });
      });
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    for (i = 0; i < 260; i++) { x.fillStyle = "rgba(0,0,255," + (0.4 + r() * 0.6) + ")"; x.beginPath(); x.arc(4 + r() * (n - 8), 4 + r() * (n - 8), 0.6 + Math.pow(r(), 4) * 3, 0, TAU); x.fill(); }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }

  /* =============================================================== GEOMETRIE
     Nase = +z, Heck = -z, oben = +y. Rumpf 4,2 breit und 6,5 lang, mit Triebwerken 6,4 breit. */

  // Rumpfform: < 0 innen, > 0 außen. Schnitt aus lauter flachen Flächen mit knappen Rundungen: Grundriss (PLAN),
  // Deck mit abfallender Haube vorne, schräge Schulter, Flanke, Bauch. Die Nase ist flach und stumpf, das Heck
  // hoch und gerade abgeschnitten – so sieht man auch klein, wo vorne ist.
  // Alle Zahlen stehen in Tabellen; der Shader (form() in DETAIL) wird daraus gebaut und bleibt so immer gleich.
  var FORM = { deck: 0.86, bauch: 0.8, schulter: 0.4 };
  // Grundriss: Flächen [nx, nz, Abstand, Rundung zur vorigen, Wölbung] für |x| und z
  var PLAN = [
    [0.9945, 0.1045, 2.026, 0, 0], [0.9945, -0.1045, 2.183, 0.3, 0],      // Seiten: am breitesten hinter der Mitte
    [0.8253, 0.5647, 2.728, 0.4, 0], [0.8575, -0.5145, 2.967, 0.3, 0],    // Ecken vorne und hinten
    [0, 1, 3.15, 0.26, 0.035], [0, -1, 3.36, 0.2, 0.015]                  // Nase, Heck
  ];
  // Deck und Bauch: zusätzliche Schrägen [ny, nz, Abstand, Rundung] – vorne, hinten
  var DECK = [[0.94, 0.342, 1.492, 0.1], [0.985, -0.1736, 1.246, 0.12]], BAUCH = [[-0.95, 0.31, 1.349, 0.2], [-0.97, -0.243, 1.335, 0.2]];
  // Ausgebrochene Ecke vorne links an der harten Kante: x, y, z, Radius
  var BRUCH = [-1.86, 0.0, 2.2, 0.34];
  function weichMax(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }
  function kanteHoehe(z) { return -0.08 - 0.05 * stufig(0.8, 3, z); }
  function feld(x, y, z) {
    var ax = Math.abs(x), xx = x * x, yk = y - kanteHoehe(z), g = PLAN[0][0] * ax + PLAN[0][1] * z - PLAN[0][2], i, e;
    for (i = 1; i < 6; i++) { e = PLAN[i]; g = weichMax(g, e[0] * ax + e[1] * z - e[2] + e[4] * xx, e[3]); }
    var deck = y - FORM.deck, bauch = -y - FORM.bauch;
    for (i = 0; i < 2; i++) { e = DECK[i]; deck = weichMax(deck, e[0] * y + e[1] * z - e[2], e[3]); e = BAUCH[i]; bauch = weichMax(bauch, e[0] * y + e[1] * z - e[2], e[3]); }
    deck += 0.02 * xx; bauch += 0.03 * xx;
    var fo = weichMax(g + 0.22 * yk, g - 0.5 * yk, 0.03);
    var s = 1 - 0.55 * stufig(1.2, 3, z) - 0.35 * stufig(1.8, 3.2, -z);   // vorne und hinten wird die Schräge kleiner
    var f = weichMax(weichMax(fo, 0.62 * g + 0.78 * deck + FORM.schulter * s, 0.05), deck, 0.05);
    f = weichMax(weichMax(f, 0.62 * g + 0.78 * bauch + 0.3 * s, 0.12), bauch, 0.2);
    if (x < -1.2 && z > 1.6 && z < 2.9) {
      var dx = x - BRUCH[0], dy = (y - BRUCH[1]) * 1.25, dz = z - BRUCH[2];
      f = Math.max(f, BRUCH[3] - Math.sqrt(dx * dx + dy * dy + dz * dz * 0.5) + 0.05 * Math.sin(dz * 17 + 1) * Math.sin(dy * 9 + 0.5));
    }
    return f;
  }
  // Beulen im Blech: [x, y, z, Radius, Tiefe]. Gelten für die Form (Umriss) und im Shader (Licht).
  var BEULEN = [
    [-2.02, 0.3, 0.75, 0.42, 0.14], [1.72, 0.45, -2.85, 0.46, 0.17], [-1.0, 0.78, -2.5, 0.42, 0.08],
    [1.5, 0.35, 2.4, 0.36, 0.1], [-0.98, 0.86, 1.14, 0.4, 0.1], [-0.55, 0.3, 3.1, 0.34, 0.08]
  ];
  // Glasstreifen von oben gesehen: abgerundetes Rechteck, Mitte bei z = GLAS.z (b/l = halbe Breite/Länge)
  var GLAS = { z: 0.3, b: 0.42, l: 1.5, r: 0.3 };
  function glasAbstand(x, z) {
    var qx = Math.abs(x) - GLAS.b + GLAS.r, qz = Math.abs(z - GLAS.z) - GLAS.l + GLAS.r;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - GLAS.r;
  }
  // Richtungen werden um die Hochachse durch die Glasmitte gezählt:
  // th = rundherum (0 = vorne), ph = Winkel von oben weg
  var MITTE_Y = 0.05;
  function glasRand(th) {
    var si = Math.sin(th), co = Math.cos(th), lo = 0, hi = GLAS.l + 0.2, i, m;
    for (i = 0; i < 14; i++) { m = (lo + hi) / 2; if (glasAbstand(si * m, GLAS.z + co * m) > 0) { hi = m; } else { lo = m; } }
    var x = si * lo, z = GLAS.z + co * lo, yo = 0, yh = 2;
    for (i = 0; i < 14; i++) { m = (yo + yh) / 2; if (feld(x, m, z) > 0) { yh = m; } else { yo = m; } }
    return Math.atan2(lo, yo - MITTE_Y);
  }
  function rumpfPunkt(th, ph, aus) {
    var sp = Math.sin(ph), dx = sp * Math.sin(th), dy = Math.cos(ph), dz = sp * Math.cos(th);
    var lo = 0.4, hi = 4.4, fl = feld(dx * lo, MITTE_Y + dy * lo, GLAS.z + dz * lo), fh = feld(dx * hi, MITTE_Y + dy * hi, GLAS.z + dz * hi), t, f, i;
    // Schnittpunkt suchen: Sehne (Illinois-Verfahren), braucht viel weniger Schritte als Halbieren
    var seite = 0;
    for (i = 0; i < 30; i++) {
      t = (lo * fh - hi * fl) / (fh - fl);
      f = feld(dx * t, MITTE_Y + dy * t, GLAS.z + dz * t);
      if (Math.abs(f) < 1e-4) { break; }
      if (f > 0) { hi = t; fh = f; if (seite === 1) { fl /= 2; } seite = 1; } else { lo = t; fl = f; if (seite === -1) { fh /= 2; } seite = -1; }
    }
    aus.set(dx * t, MITTE_Y + dy * t, GLAS.z + dz * t);
    for (i = 0; i < BEULEN.length; i++) {
      var b = BEULEN[i], ex = aus.x - b[0], ey = aus.y - b[1], ez = aus.z - b[2], q = (ex * ex + ey * ey + ez * ez) / (b[3] * b[3]);
      if (q < 6) { t -= b[4] * Math.exp(-q * 1.6); }
    }
    return aus.set(dx * t, MITTE_Y + dy * t, GLAS.z + dz * t);
  }

  // Merkmale je Eckpunkt: hell (0…1) und Art (siehe DETAIL: 1 Rumpf, 0.8 Triebwerk, 0.6 Arm, 0.4 Düse außen, 0.2 Düse innen, 0 einfaches Metall)
  function merke(g, hell, art) {
    var n = g.attributes.position.count, a = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) { a[i * 2] = hell; a[i * 2 + 1] = art || 0; }
    g.setAttribute("aT", new THREE.BufferAttribute(a, 2));
    return g;
  }

  // Gitter aus punkt(i/nu, j/nv); rund = in u geschlossen (Normalen an der Naht angleichen)
  function gitter(nu, nv, punkt, rund, umdrehen) {
    var ne = (nu + 1) * (nv + 1), pos = new Float32Array(ne * 3), uv = new Float32Array(ne * 2), idx = new (ne > 65535 ? Uint32Array : Uint16Array)(nu * nv * 6), p = new V3(), q = [0, 0], i, j, k = 0, n = 0;
    for (j = 0; j <= nv; j++) {
      for (i = 0; i <= nu; i++, k++) {
        punkt(i / nu, j / nv, p, q, i, j);
        pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
        uv[k * 2] = q[0]; uv[k * 2 + 1] = q[1];
      }
    }
    for (j = 0; j < nv; j++) {
      for (i = 0; i < nu; i++, n += 6) {
        var a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        idx[n] = a; idx[n + 1] = umdrehen ? b : c; idx[n + 2] = umdrehen ? c : b;
        idx[n + 3] = b; idx[n + 4] = umdrehen ? d : c; idx[n + 5] = umdrehen ? c : d;
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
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

  // Drehkörper um die z-Achse: Profil [[radius, z], …] von vorne außen nach hinten; fein = Ringe je Abschnitt
  function drehteil(profil, seg, fein, x, y, z, hell, art) {
    var kurve = new THREE.CatmullRomCurve3(profil.map(function (p) { return new V3(p[0], p[1], 0); }), false, "centripetal");
    var n = (profil.length - 1) * fein, pk = kurve.getPoints(n);
    var g = gitter(seg, n, function (u, v, p, q, i, j) {
      var a = u * TAU;
      p.set(Math.cos(a) * pk[j].x, Math.sin(a) * pk[j].x, pk[j].y);
    }, true, false);
    g.translate(x, y, z);
    return merke(g, hell, art);
  }

  function verbinde(liste) {
    var nv = 0, ni = 0, namen = [["position", 3], ["normal", 3], ["aT", 2]], daten = {};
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

  // Triebwerke: Mitte (x, y, z), Radius der Hülle; duese = Ebene des Düsenrands (z am Schiff), dr = Radius dort
  var GONDEL = { x: 2.74, y: 0.06, z: -0.3, r: 0.47, duese: -1.8, dr: 0.36 };

  // Loses Blech rechts hinten auf der Schulter: vorne noch angenietet, hinten aufgebogen. [z vorne, z hinten, Winkel unten, Winkel oben]
  // Der Winkel zählt um die Längslinie x = 1, y = 0. Gehört zum Rumpf (gleicher Lack), hat aber eigene Normalen (hell = 0).
  var BLECH = [-1.5, -2.3, 0.5, 1.02];
  function baueBlech() {
    var m = 7, reihen = 9;
    function auf(z, w, hebt, p) {
      var c = Math.cos(w), si = Math.sin(w), lo = 0.2, hi = 1.7, i, t;
      for (i = 0; i < 14; i++) { t = (lo + hi) / 2; if (feld(1 + c * t, si * t, z) > 0) { hi = t; } else { lo = t; } }
      p.set(1 + c * (lo + hebt), si * (lo + hebt), z);
    }
    var g = merke(gitter(2 * m + 2, reihen + 1, function (u, v, p, q, i, j) {
      var unten = i > m, k = unten ? Math.max(0, 2 * m + 1 - i) : i, a = k / m, l = Math.min(reihen, j) / reihen;
      if (i === 2 * m + 2) { unten = false; a = 0; }
      var zh = BLECH[1] + 0.07 * Math.sin(a * 11 + 1) + 0.05 * Math.sin(a * 23), auflage = 0.012 + 0.17 * Math.pow(l, 1.8) * (1.2 - 0.75 * a);
      auf(BLECH[0] + (zh - BLECH[0]) * l, BLECH[2] + (BLECH[3] - BLECH[2]) * a, auflage + (j > reihen ? -0.012 : (unten ? -0.045 : 0)), p);
    }, false, false), 0, 1), h = g.attributes.aT;
    for (var n = 0; n < h.count; n++) { if (n % (2 * m + 3) > m && n % (2 * m + 3) < 2 * m + 2) { h.setX(n, 0.3); } }   // Rückseite: blankes Metall
    return g;
  }

  function baueRumpf(stufe) {
    var teile = [], rumpf, nu = [96, 132, 176][stufe], nv = [36, 48, 60][stufe], seg = [24, 32, 44][stufe], fein = [2, 2, 3][stufe], i;

    // Metall: vom Glasrand bis unter den Bauch. Eine Reihe des Gitters liegt genau auf der harten Kante.
    var rand = [], kante = [], h = new V3(), jk = Math.round(nv * 0.62);
    for (i = 0; i <= nu; i++) {
      var tw = i / nu * TAU, lo = 1.2, hi = 2.1, m;
      rand.push(glasRand(tw));
      for (m = 0; m < 9; m++) { rumpfPunkt(tw, (lo + hi) / 2, h); if (h.y > kanteHoehe(h.z)) { lo = (lo + hi) / 2; } else { hi = (lo + hi) / 2; } }
      kante.push((lo + hi) / 2);
    }
    rumpf = merke(gitter(nu, nv, function (u, v, p, q, i, j) {
      var ph = j <= jk ? rand[i] + (kante[i] - rand[i]) * j / jk : kante[i] + (Math.PI - kante[i]) * (j - jk) / (nv - jk);
      rumpfPunkt(u * TAU, ph, p);
    }, true), 1, 1);
    rumpf = verbinde([rumpf, baueBlech()]);

    // Kleinteile oben hinten: Sockel mit kurzem, verbogenem Mast (hat auch schon etwas abbekommen)
    function rohr(punkte, r, seite, laengs) {
      var k = new THREE.CatmullRomCurve3(punkte.map(function (p) { return new V3(p[0], p[1], p[2]); })), g = new THREE.TubeGeometry(k, laengs, r, seite, false);
      teile.push(merke(g, 0.5, 0.6));
    }
    rohr([[-0.52, 0.7, -2.02], [-0.52, 0.86, -2.02]], 0.13, 10, 1);
    teile.push(merke(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2).translate(-0.52, 0.86, -2.02), 0.5, 0.6));
    rohr([[-0.52, 0.8, -2.02], [-0.52, 0.98, -2.05], [-0.5, 1.06, -2.13], [-0.46, 1.08, -2.27]], 0.05, 7, 8);

    var duesen = [];
    [-1, 1].forEach(function (s) {
      var gx = GONDEL.x * s, gy = GONDEL.y, gz = GONDEL.z, k;
      // Arm: kantiger Träger vom Rumpf zum Triebwerk
      teile.push(merke(gitter(20, 6, function (u, v, p) {
        var a = u * TAU, x = 1.86 + v * 0.56, e = Math.abs(v - 0.6) / 0.6;
        var hh = 0.1 + 0.07 * e * e, tt = 0.4 + 0.16 * e * e, c = Math.cos(a), si = Math.sin(a);
        p.set(x * s, 0.03 + 0.03 * v + Math.sign(si) * Math.pow(Math.abs(si), 0.45) * hh, -0.35 + Math.sign(c) * Math.pow(Math.abs(c), 0.45) * tt);
      }, true, s < 0), 0.6, 0.6));
      // zwei Treibstoffleitungen mit Flansch vor und hinter dem Arm (rechts die hintere geflickt und weiter ausgebogen)
      rohr([[1.9 * s, 0.1, 0.17], [2.14 * s, 0.2, 0.2], [2.4 * s, 0.13, 0.13]], 0.055, 7, 7);
      rohr([[1.95 * s, 0.13, -0.92], [2.16 * s, 0.24 + (s > 0 ? 0.05 : 0), -0.96], [2.42 * s, 0.15, -0.86]], 0.06, 7, 7);
      [[1.98, 0.13, 0.175], [2.05, 0.18, -0.93]].forEach(function (o) {
        teile.push(merke(new THREE.CylinderGeometry(0.1, 0.12, 0.09, 12).rotateZ(-Math.PI / 2 * s).translate(o[0] * s, o[1], o[2]), 0.5, 0.6));
      });
      // Hülle: abgenutzte Lippe vorne, zylindrischer Körper, hinten eingezogen
      teile.push(drehteil([[0.35, 0.6], [0.375, 0.645], [0.415, 0.625], [0.455, 0.46], [0.47, 0.2], [0.47, -0.45], [0.455, -0.66], [0.4, -0.86], [0.33, -0.96], [0.23, -0.98]], seg, fein, gx, gy, gz, 1, 0.8));
      // Lufteinlass: dunkles Rohr, Rückwand, Nabe und Schaufeln
      teile.push(drehteil([[0.02, 0.2], [0.18, 0.2], [0.33, 0.22], [0.335, 0.4], [0.35, 0.6]], seg, 1, gx, gy, gz, 0.1, 0));
      teile.push(drehteil([[0.012, 0.5], [0.06, 0.45], [0.105, 0.34], [0.11, 0.2]], seg >> 1, 2, gx, gy, gz, 0.55, 0));
      for (k = 0; k < 13; k++) {
        (function (a0) {
          teile.push(merke(gitter(2, 3, function (u, v, p) {
            var ra = 0.1 + v * 0.232, a = a0 + s * ((u - 0.5) * 0.36 + v * 0.14);
            p.set(gx + Math.cos(a) * ra, gy + Math.sin(a) * ra, gz + 0.29 + (u - 0.5) * 0.09);
          }, false, s < 0), 0.75, 0));
        })(k / 13 * TAU);
      }
      // Glockendüse: Hals, Glocke außen, Rand, Glocke innen
      var dz = GONDEL.duese - gz, dr = GONDEL.dr;
      teile.push(drehteil([[0.2, -0.96], [0.175, -1.02], [0.205, -1.1], [0.275, -1.22], [0.325, -1.36], [dr, dz + 0.02], [dr, dz]], seg, fein, gx, gy, gz, 0.7, 0.4));
      teile.push(drehteil([[dr, dz], [dr - 0.02, dz - 0.008], [dr - 0.034, dz + 0.01], [0.292, -1.36], [0.235, -1.22], [0.14, -1.08], [0.001, -1.03]], seg, fein, gx, gy, gz, 0.4, 0.2));
      duesen.push({ p: new V3(gx, gy, GONDEL.duese), r: dr - 0.03 });
    });
    return { rumpf: rumpf, teile: verbinde(teile), duesen: duesen };
  }

  function baueGlas(stufe) {
    var nu = [48, 72, 96][stufe], rand = [];
    for (var i = 0; i <= nu; i++) { rand.push(glasRand(i / nu * TAU)); }
    // letzter Ring: etwas unter das Blech gezogen, damit zwischen Glas und Rahmen nie eine Ritze aufblitzt
    return gitter(nu, 9, function (u, v, p, q, i, j) { rumpfPunkt(u * TAU, rand[i] * (j > 8 ? 1.03 : j / 8), p); if (j > 8) { p.y -= 0.03; } q[0] = u; q[1] = Math.min(1, j / 8); }, true);
  }
  /* ================================================================== SHADER
     vO = Ort am Schiff, vT = (hell, Art), vN = Normale der einfachen Teile.
     Alle Spuren stehen hier als feste Orte (NARBEN) – links und rechts absichtlich verschieden. */
  function gl(x) { return x.toFixed(3); }
  function ebene(e, a) { return "(" + gl(e[0]) + " * " + a + " + " + gl(e[1]) + " * p.z - " + gl(e[2]) + ")"; }
  var NARBEN = {
    brand: [1.06, -0.95, 0.56],        // Brandstelle oben rechts neben dem Glas: x, z, Radius
    treffer: [-0.98, 1.14, 0.3],       // Einschlag vorne links: x, z, Radius
    flickA: [0.98, 0.98, 0.3, 0.44, 0.05],   // Flickplatte vorne rechts: x, z, halbe Breite, halbe Länge, Drehung
    flickB: [-0.98, -1.12, 0.36, 0.34, -0.07] // Flickplatte hinten links
  };
  var DETAIL = [
    "varying vec3 vO; varying vec2 vT; varying vec3 vN;",
    "uniform mat3 normalMatrix;",
    "uniform vec3 uRimA; uniform vec3 uRimB; uniform float uRimK; uniform vec3 uGlut; uniform float uZeit; uniform float uDoom;",
    "uniform vec3 uLack; uniform vec3 uBauch; uniform vec3 uAkzent; uniform vec3 uFlickA; uniform vec3 uFlickB;",
    "uniform sampler2D uName; uniform sampler2D uRau; uniform sampler2D uSpur;",
    // Zwischenergebnisse von hoehe() für die Farbe
    "float gLod, gSeite, gVorn, gFuge, gNah, gNr, gFahne, gAb, gKante, gNiet, gBlase, gBruch, gLoch, gHaufen, gLuecke; vec2 gSchulter, gFlick, gBrand; vec4 gTreffer;",
    "float zz(float n){ return fract(sin(n * 12.9898) * 43758.5453); }",
    // Linie der halben Breite b im Abstand d (px = Größe eines Bildpunkts am Schiff): bleibt auch klein ruhig
    "float linie(float d, float b, float px){ return clamp((b - abs(d)) / px + .5, 0., 1.) * min(1., 2. * b / px); }",
    // Rille dazu für das Relief: V-förmig und nie schmaler als ein Bildpunkt, sonst flimmert der Glanz
    "float rille(float d, float b, float px){ return max(0., 1. - abs(d) / (b * 1.6 + px * 1.3)) * min(1., 2. * b / px); }",
    "float kasten(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }",
    "float drin(float d, float px){ return clamp(.5 - d / px, 0., 1.); }",
    "vec2 drehe(vec2 p, float w){ return vec2(p.x - w * p.y, p.y + w * p.x); }",
    "float kanteH(float z){ return -.08 - .05 * smoothstep(.8, 3., z); }",
    "float glasD(vec3 p){ return p.y > .3 ? kasten(vec2(p.x, p.z - " + gl(GLAS.z) + "), vec2(" + gl(GLAS.b) + ", " + gl(GLAS.l) + "), " + gl(GLAS.r) + ") : 9.; }",
    // Bilder von oben und von der Seite auftragen; vorne und hinten zählt die Höhe mit, damit nichts verzerrt
    "vec2 vonOben(vec3 p){ return gVorn > .5 ? p.xy : vec2(p.x, p.z - .9 * abs(p.y) * clamp(p.z * .5, -1., 1.)); }",
    // Bildstufe selbst gewählt (gLod): so darf der Shader in Schleifen und Zweigen nachsehen und ist viel schneller übersetzt
    "vec4 rau(vec3 p, float s){ float l = gLod + log2(s) - 1.; return mix(textureLod(uRau, vonOben(p) * s, l), textureLod(uRau, vec2(p.y, p.z) * s + .37, l), gSeite); }",
    "vec4 spur(vec3 p, vec2 s){ float l = gLod + log2(s.x); return mix(textureLod(uSpur, vonOben(p) * s, l), textureLod(uSpur, vec2(p.y, p.z) * s + .41, l), gSeite); }",
    // Einschlag: Abstand vom Krater (1 = Rand), mit gezacktem, unregelmäßigem Umriss
    "float krater(vec2 t, float n){ float w = atan(t.y, t.x); return length(t * vec2(1.45, .85)) / (" + gl(NARBEN.treffer[2]) + " * (1. + .2 * sin(w * 2. + .6) + .16 * sin(w * 5. + 2.) + .1 * sin(w * 11.) + 1.2 * (n - .5))); }",
    "float wMax(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }",
    // Rumpfform wie feld() oben. Merkt sich, wie nah eine Kante ist (gKante) und wo die schräge Schulter liegt
    "float form(vec3 p){",
    "  float ax = abs(p.x), xx = p.x * p.x, yk = p.y - kanteH(p.z), e, v, g = " + ebene(PLAN[0], "ax") + "; gKante = 0.;",
    PLAN.slice(1).map(function (e, i) { return "  e = " + ebene(e, "ax") + (e[4] ? " + " + gl(e[4]) + " * xx" : "") + ";" + (i ? " gKante = max(gKante, 1. - abs(e - g) * 9.);" : "") + " g = wMax(g, e, " + gl(e[3]) + ");"; }).join("\n"),
    "  float deck = p.y - " + gl(FORM.deck) + ", bauch = -p.y - " + gl(FORM.bauch) + "; v = " + ebene(DECK[0], "p.y") + "; float haube = 1. - abs(v - deck) * 11.;",
    "  deck = wMax(deck, v, " + gl(DECK[0][3]) + "); deck = wMax(deck, " + ebene(DECK[1], "p.y") + ", " + gl(DECK[1][3]) + ") + .02 * xx;",
    "  bauch = wMax(bauch, " + ebene(BAUCH[0], "p.y") + ", " + gl(BAUCH[0][3]) + "); bauch = wMax(bauch, " + ebene(BAUCH[1], "p.y") + ", " + gl(BAUCH[1][3]) + ") + .03 * xx;",
    "  float fo = g + .22 * yk, flanke = wMax(fo, g - .5 * yk, .03);",
    "  float s = 1. - .55 * smoothstep(1.2, 3., p.z) - .35 * smoothstep(1.8, 3.2, -p.z), sch = .62 * g + .78 * deck + " + gl(FORM.schulter) + " * s, schu = .62 * g + .78 * bauch + .3 * s;",
    // Ecken im Grundriss zählen nur an der Flanke, der Knick der Haube nur auf dem Deck
    "  gKante = max(max(gKante * step(max(sch, deck), fo), haube * step(max(sch, fo), deck)), max(max(1. - abs(yk) * 11., 1. - abs(sch - deck) * 14.), 1. - abs(sch - fo) * 14.));",
    "  gSchulter = vec2(sch - deck, sch - fo);",
    "  float f = wMax(wMax(wMax(wMax(flanke, sch, .05), deck, .05), schu, .12), bauch, .2); gBruch = -9.;",
    "  if (p.x < -1.2 && p.z > 1.6 && p.z < 2.9) { vec3 d = (p - vec3(" + BRUCH.slice(0, 3).map(gl).join(", ") + ")) * vec3(1., 1.25, 1.);",
    "    float br = " + gl(BRUCH[3]) + " - sqrt(d.x * d.x + d.y * d.y + d.z * d.z * .5) + .05 * sin(d.z * 17. + 1.) * sin(d.y * 9. + .5); gBruch = br - f; f = max(f, br); }",
    BEULEN.map(function (b) { return "  { vec3 d = p - vec3(" + gl(b[0]) + ", " + gl(b[1]) + ", " + gl(b[2]) + "); f += " + gl(b[4]) + " * exp(dot(d, d) * " + gl(-1.6 / b[3] / b[3]) + "); }"; }).join("\n"),
    "  return f;",
    "}",
    // Höhe der Oberfläche über der Form; legt nebenbei Fugen, Platten und Abplatzer fest
    "float hoehe(vec3 p, float art, float px){",
    "  float h = 0., r, d = 9., ax = abs(p.x), li = step(p.x, 0.), n = rau(p, .62).g, fein = 1. - smoothstep(.012, .04, px);",
    "  gFuge = 0.; gNah = 9.; gFahne = 0.; gNr = 0.; gNiet = 0.; gBlase = 0.; gFlick = vec2(9.); gAb = 0.; gBrand = vec2(9.); gTreffer = vec4(9., 0., 9., 0.); gLoch = 9.;",
    "  if (RUMPF) {",
    "    float yk = p.y - kanteH(p.z), oben = step(0., yk), gd = glasD(p);",
    // Platten: innen (Deck) und außen (Schulter und Flanke), Querfugen links und rechts an anderen Stellen
    "    float aussen = step(1.34, ax), nase = p.z - 2.04 - .04 * ax * ax, ende = p.z + 2.75;",
    "    vec3 dz = p.z - mix(vec3(-1.66), mix(vec3(1.32, -.28, -1.72), vec3(.98, -.8, -2.2), li), aussen);",
    "    float dq = min(min(min(abs(dz.x), abs(dz.y)), abs(dz.z)), min(abs(nase), abs(ende))), dl = abs(ax - 1.34);",
    "    gNr = nase > 0. ? 60. : (ende < 0. ? 61. : dot(step(vec3(0.), dz), vec3(1.)) + 5. * aussen + 11. * (dz.y < 0. && aussen < .5 ? step(.3, p.x) + 2. : li));",
    "    if (nase > 0. || ende < 0.) { dl = 9.; dq = min(abs(nase), abs(ende)); } else if (p.z < -1.66 && aussen < .5) { dl = min(dl, abs(p.x - .3)); }",
    "    if (oben < .5) { dq = min(abs(p.z + .4), abs(p.z - 1.5)); dl = abs(ax - .8); gNr = 31. + step(-.4, p.z) + step(1.5, p.z) + 3. * step(.8, ax) + 7. * li; }",
    "    d = min(dq, dl) + step(gd, .16) * 9.;",
    "    vec3 fa = exp(min(dz, 0.) * vec3(2.2, 1.7, 2.6)) * step(dz, vec3(0.));",
    "    gFahne = max(max(max(fa.x, fa.y), fa.z), exp(min(nase, 0.) * 1.8) * step(nase, 0.)) * oben;",
    "    gNah = min(d, abs(yk));",
    "    r = linie(d, .008, px); gFuge = r * clamp(1.5 * n + .05, .35, .9); h -= rille(d, .009, px) * .016;",
    "    h += (zz(gNr) - .5) * .008;",
    // Naht unter der harten Kante
    "    r = linie(yk + .05, .013, px); gFuge = max(gFuge, r * .9); h -= rille(yk + .05, .013, px) * .025;",
    // Glasrahmen: Dichtung, erhabener Ring, Fuge
    "    gFuge = max(gFuge, drin(gd - .022, px));",
    "    h += .02 * mix(1., .3, smoothstep(.014, .04, px)) * smoothstep(.018, .018 + max(.022, px * 1.6), gd) * (1. - smoothstep(.1, .1 + max(.025, px * 1.6), gd));",
    "    r = linie(gd - .135, .009, px); gFuge = max(gFuge, r * .85); h -= rille(gd - .135, .009, px) * .016; gNah = min(gNah, abs(gd - .1) + .015);",
    // Flickplatten mit Nieten: sitzen auf dem Blech
    "    vec2 fA = drehe(p.xz - vec2(" + gl(NARBEN.flickA[0]) + ", " + gl(NARBEN.flickA[1]) + "), " + gl(NARBEN.flickA[4]) + "), fB = drehe(p.xz - vec2(" + gl(NARBEN.flickB[0]) + ", " + gl(NARBEN.flickB[1]) + "), " + gl(NARBEN.flickB[4]) + ");",
    "    vec2 hA = vec2(" + gl(NARBEN.flickA[2]) + ", " + gl(NARBEN.flickA[3]) + "), hB = vec2(" + gl(NARBEN.flickB[2]) + ", " + gl(NARBEN.flickB[3]) + ");",
    "    if (p.y > .2) {",
    "      gFlick = vec2(kasten(fA, hA, .03), kasten(fB, hB, .05));",
    "      float df = min(gFlick.x, gFlick.y);",
    "      h += .016 * drin(df, max(px * 2., .014)); r = linie(df - .006, .009, px); gFuge = max(gFuge, r * .85);",
    "      vec2 fp = gFlick.x < gFlick.y ? fA : fB, fh = gFlick.x < gFlick.y ? hA : hB, na = abs(fp) - fh + .05;",
    "      vec2 nr = na.x > na.y ? vec2(na.x, abs(fract(fp.y * 7.) - .5) / 7. - .0) : vec2(na.y, abs(fract(fp.x * 7.) - .5) / 7.);",
    "      if (df < 0.) { float rd = length(vec2(nr.x, nr.y)); gNiet = (1. - smoothstep(.012, .02, rd)) * fein; h += gNiet * .01; gNah = min(gNah, -df + .01); }",
    "    }",
    // Kerben an der Seite, Heckschlitz mit Lamellen, Lufteinlass am Bauch
    "    if (ax > 1.5 && p.z > .7 && p.z < 1.7) { float kz = p.z - .98 - .5 * (p.y - .1); kz -= .15 * clamp(floor(kz / .15 + .5), 0., 2.);",
    "      r = oben * drin(kasten(vec2(kz, p.y - .1), vec2(.036, .1), .015), px); gFuge = max(gFuge, r * .95); h -= r * .03; }",
    // Gitter im Heck: aus der Nähe einzelne Lamellen, klein nur noch ein ruhiger dunkler Schlitz mit hellem Rand
    "    float hs = kasten(vec2(p.x, p.y - .12), vec2(.84, .1), .03), fern = smoothstep(.012, .03, px);",
    "    if (p.z < -3.) { r = drin(hs, px); float la = mix(smoothstep(.1, .1 + max(.08, px * 7.), abs(fract(p.x * 4.5) - .5)), .85, fern); gFuge = max(gFuge, r * mix(.35, 1., la)); h -= r * .05 * mix(.25, 1., la) * (1. - .6 * fern); h += .012 * drin(abs(hs - .035) - .022, px); gNah = min(gNah, abs(hs) + .01); }",
    "    if (oben < .5 && p.z > 2.) { float ei = kasten(vec2(p.x - .45 + .7 * (p.y + .42), p.y + .42), vec2(.34, .05), .02); r = drin(ei, px); gFuge = max(gFuge, r * (.8 + .2 * step(.5, fract(p.x * 9.)))); h -= r * .03; }",
    // Einschlag: Krater mit aufgeworfenem, gezacktem Rand, dahinter eine Schramme nach hinten
    "    vec2 t = p.xz - vec2(" + gl(NARBEN.treffer[0]) + ", " + gl(NARBEN.treffer[1]) + ");",
    "    if (p.y > .2 && abs(t.x) < .62 && t.y < .7 && t.y > -1.9) {",
    "      float kn = rau(p, 1.3).g, rr = krater(t, kn), kq = (rr - 1.05) / .24, hinten = 1. - smoothstep(-.2, .16, t.y + .5 * abs(t.x) - .1), riss = length(t * vec2(4.2 + 3. * kn, 1.05) + vec2(.25 * sin(t.y * 14.), .04));",
    "      h -= .035 * (1. - smoothstep(.15, 1., rr)) + .06 * (1. - smoothstep(.12, .2, riss)); h += .04 * exp(-kq * kq) * hinten * (.35 + 1.1 * kn) * mix(1., .35, smoothstep(.012, .04, px));",
    // Schramme dahinter: Trümmerteil ist nach hinten weggerutscht
    "      float br = .17 * (1. - smoothstep(.0, 1.6, -t.y)) * smoothstep(.02, .2, -t.y), qx = t.x + .06 * t.y + .03 * sin(t.y * 5.), ri = textureLod(uSpur, vec2(qx * 1.3 + .2, p.z * .05), max(gLod, 0.)).g;",
    "      h -= (.01 + .024 * ri) * (1. - smoothstep(br * .6, br + .01 + px, abs(qx))) * step(.001, br); gTreffer = vec4(rr, br, riss, ri);",
    "    }",
    // Loch unter dem losen Blech
    "    if (vT.x > .5 && p.x > 1.2 && p.z < -1.3 && p.z > -2.6) { gLoch = kasten(vec2(atan(p.y, p.x - 1.) - " + gl((BLECH[2] + BLECH[3]) / 2) + ", p.z - (" + gl(BLECH[1] + 0.29) + ")), vec2(" + gl((BLECH[3] - BLECH[2]) / 2 - 0.04) + ", .27), .02); h -= .03 * drin(gLoch, max(px, .02)); }",
    // Blasen im Lack rund um die Brandstelle
    "    vec2 b = (p.xz - vec2(" + gl(NARBEN.brand[0]) + ", " + gl(NARBEN.brand[1]) + ")) / " + gl(NARBEN.brand[2]) + ";",
    "    float bl = length(b * vec2(1., b.y < 0. ? .6 : 1.)); gBrand = p.y > .1 ? b : vec2(9.);",
    "    if (p.y > .2 && bl < 2.) { gBlase = (1. - smoothstep(.75, 1.5, bl)) * smoothstep(.2, .5, bl); h += gBlase * .016 * smoothstep(.4, .9, rau(p, 1.7).g); }",
    // Abplatzer: vor allem an Kanten, Fugen, Rahmen und an der Nase
    // in Gruppen: wo die großen Wolken hell sind viel, daneben fast nichts; auf der Haube wenig
    "    float haube = smoothstep(2., 2.3, p.z) * step(.2, p.y);",
    "    float ansatz = .32 * clamp(gKante, 0., 1.) + .16 * exp(-gNah * 18.) - .16 * haube * (1. - clamp(gKante, 0., 1.)) + .3 * gHaufen + .6 * exp(min(gBruch, 0.) * 14.) + .3 * exp(-max(gLoch, 0.) * 16.);",
    "    gAb = n + ansatz * mix(.75, 1., oben) - (1. - oben) * .06;",
    "  } else if (LACK) {",
    // Triebwerkshülle: Ringfugen, Nieten, Riss im Lack an der Lippe
    "    float zg = p.z - " + gl(GONDEL.z) + "; vec2 rp = vec2(ax - " + gl(GONDEL.x) + ", p.y - " + gl(GONDEL.y) + ");",
    "    float d1 = min(min(abs(zg - .44), abs(zg + .1 + .16 * li)), abs(zg + .66)), wi = atan(rp.y, rp.x);",
    "    float la = min(abs(wi - .9), abs(wi - 2.3)) * .46; if (zg > .44 || zg < -.66) { la = 9.; }",
    "    d = min(d1, la); gNah = d; gNr = 50. + step(.44, zg) + 2. * step(-.1 - .16 * li, zg) + 5. * step(wi, .9) + 3. * step(wi, 2.3) + 11. * li;",
    "    r = linie(d, .008, px); gFuge = r * .8; h -= rille(d, .009, px) * .014; h += (zz(gNr) - .5) * .006;",
    "    float nz = min(abs(zg - .4), abs(zg + .62)), nw = abs(fract(wi * 3.5) - .5) / 3.5 * .47; gNiet = (1. - smoothstep(.009, .016, length(vec2(nz, nw)))) * fein; h += gNiet * .008;",
    "    gAb = n + .42 * smoothstep(.5, .6, zg) + .2 * exp(-d * 18.) + .05 - .3 * (1. - smoothstep(-.75, -.4, zg));",
    "    gFahne = exp(min(zg - .44, 0.) * 2.5) * step(zg, .44);",
    "  } else if (art > .5) {",
    "    gAb = n + .22 * smoothstep(.1, .16, p.y) ; d = abs(ax - 2.16); r = linie(d, .01, px); gFuge = r * .8; h -= r * .015;",
    "  } else if (art > .3) {",
    // Düse außen: drei Verstärkungsringe
    "    float zd = p.z - " + gl(GONDEL.duese) + "; h += .016 * max(max(1. - abs(zd - .5) / .02, 1. - abs(zd - .33) / .018), max(1. - abs(zd - .14) / .018, 0.));",
    "  }",
    "  float ab = smoothstep(.78 - px * 1.5, .81 + px * 2.2, gAb); h -= ab * .0035 * gLuecke * (1. - smoothstep(.006, .03, px));",
    "  h += (rau(p, 2.6).b - .5) * .0011 * fein;",
    "  return h;",
    "}",
    // Farbe von heißem, angelaufenem Stahl: t = 0 kalt … 1 sehr heiß (Stroh, Bronze, Braun, ein schmaler matter
    // Streifen Violett und Blau, dann schwarzgrau). Im Doomsday-Look grünlich-bronzen.
    "vec3 anlauf(float t){",
    "  vec3 c = mix(vec3(.46, .43, .39), vec3(.54, .42, .24), smoothstep(.05, .25, t)); c = mix(c, vec3(.36, .20, .10), smoothstep(.25, .45, t));",
    "  c = mix(c, vec3(.20, .13, .17), smoothstep(.54, .62, t)); c = mix(c, vec3(.14, .17, .23), smoothstep(.64, .7, t)); c = mix(c, vec3(.095, .08, .07), smoothstep(.72, .84, t));",
    "  return mix(c, dot(c, vec3(.35, .5, .15)) * vec3(.98, 1.1, .74), uDoom * .75); }"
  ].join("\n");

  // Farbe, Rauheit, Metall: von unten nach oben wie in echt – Blech, Grundierung, Lack, Schmutz, Ruß
  var FARBE = [
    "float pa = length(dFdx(vO)), pb = length(dFdy(vO)), px = max(pa, pb); gLod = log2(512. * mix(px, min(pa, pb), .35));",
    "float art = vT.y, hell = vT.x; vec3 nO = normalize(vN);",
    "gSeite = 0.; gVorn = 0.;",
    // Steigung aus vier Nachbarpunkten (der letzte ist der Ort selbst – seine Zwischenergebnisse gelten für die Farbe)
    "float e = max(px * .8, .003), f0 = 0., h0 = 0.; vec3 gF = vec3(0.), gH = vec3(0.);",
    "if (RUMPF) { for (int i = 0; i < 4; i++) { vec3 o = vec3(i == 0, i == 1, i == 2); f0 = form(vO + o * e); gF += o * f0; } if (hell > .5) { nO = normalize(gF - f0); } else { gBruch = -9.; } }",
    "gVorn = RUMPF ? 0. : step(.8, abs(nO.z)); gSeite = (1. - gVorn) * smoothstep(.5, .8, abs(nO.x) / max(length(nO.xy), .001));",
    // ändert sich langsam: einmal je Bildpunkt reicht
    "gHaufen = rau(vO, .21).r - .5; gLuecke = smoothstep(.35, .65, rau(vO, 1.1).a);",
    "for (int i = 0; i < 4; i++) { vec3 o = vec3(i == 0, i == 1, i == 2); h0 = hoehe(vO + o * e, art, px); gH += o * h0; }",
    "gH = (gH - h0) / e; gH -= nO * dot(gH, nO);",
    "vec3 nD = nO - gH;",
    "vec4 wo = rau(vO, .23), ko = rau(vO, 1.9);",
    "vec4 st = spur(vO, vec2(.55, .4)), sg = spur(vO + 3.7, vec2(.21, .13));",
    "float ab = smoothstep(.78 - px * 1.5, .81 + px * 2.2, gAb), blank = smoothstep(.83 - px * 1.5, .86 + px * 2.2, gAb);",
    "vec3 stahl = vec3(.33, .315, .30) * (.55 + .8 * ko.b), grund = vec3(.15, .128, .092);",
    "vec3 farbe; float rauh, metall, schatten = 1., rand = 1.; vec3 glut = vec3(0.);",
    "float ax = abs(vO.x), re = step(0., vO.x);",
    "if (LACK) {",
    "  const bool rumpf = RUMPF;",
    "  float yk = vO.y - kanteH(vO.z), oben = rumpf ? smoothstep(-.012, .012, yk) : 1., zg = vO.z - " + gl(GONDEL.z) + ";",
    // Lack: jede Platte etwas anders ausgeblichen, dazu Wolken; jede Platte liegt auch minimal schief
    "  float z1 = gNr == 60. ? .3 : zz(gNr + 3.), z2 = zz(gNr + 7.7), z3 = zz(gNr + 19.);",
    "  nD += vec3(z2 - .5, 0., z3 - .5) * (rumpf ? .085 : .03);",
    "  farbe = mix(uBauch * mix(.55, 1.7, z1), uLack * mix(.5, 1.12, z1), oben);",
    "  farbe *= .66 + .62 * wo.r; farbe = mix(farbe, farbe * vec3(.86, .74, .58), smoothstep(.45, .8, wo.a) * .8 * (1. - smoothstep(1.6, 3., vO.z))); if (rumpf) { farbe *= mix(1., .55, (1. - smoothstep(-3., .2, vO.z)) * oben); }",
    "  rauh = mix(.84, .6, oben) + .3 * (ko.g - .5) + .2 * (wo.r - .5); metall = .06;",
    // Farbstreifen auf der Schulter bzw. Ring am Triebwerk – verblichen, nach vorne abgerieben, links fehlt ein Stück (ersetztes Blech)
    "  float wx = max(px, .006), akz = rumpf ? drin(abs(gSchulter.x - .2) - .115, wx) * step(0., gSchulter.y) * drin(-2.72 - vO.z, wx) * drin(vO.z - 1.98, wx) * (1. - (1. - re) * step(-2.2, vO.z) * step(vO.z, -.8)) : drin(abs(zg - .24) - .12, wx);",
    "  if (rumpf) { akz *= 1. - smoothstep(.42, .6, wo.r * .5 + ko.r * .28 + .3 * smoothstep(.1, 1.8, vO.z) - .06); }",
    "  farbe = mix(farbe, uAkzent * (.75 + .55 * wo.r + .25 * ko.r), akz * (.96 - .3 * smoothstep(.55, .8, wo.a)) * (1. - .75 * smoothstep(.57, .65, ko.r * .6 + wo.r * .4)));",
    "  if (rumpf) {",
    // Flickplatten: ohne Streifen, anderer Ton
    "    float inA = drin(gFlick.x, max(px, .008)), inB = drin(gFlick.y, max(px, .008));",
    "    farbe = mix(farbe, uFlickA * (.8 + .4 * wo.r), inA); farbe = mix(farbe, uFlickB * (.8 + .4 * ko.r), inB); rauh = mix(rauh, .42, inB); metall = mix(metall, .7, inB); akz *= 1. - max(inA, inB);",
    // Haube: Farbfeld mit hellem Schriftzug, Umriss folgt der Form der Nase. Klein bleibt die Schrift ganz, aus der Nähe ist sie abgewetzt
    "    vec2 nf = vec2(vO.x, vO.z - 2.48); float feldD = max(abs(nf.y) - .325, (abs(nf.x) - 1.06 + .5 * nf.y) * .9), feld = drin(feldD, max(px, .012)) * step(.05, vO.y), klein = smoothstep(.012, .03, px);",
    "    farbe = mix(farbe, uAkzent * (.8 + .5 * wo.r + .3 * ko.r), feld * (.97 - .55 * smoothstep(.6, .68, ko.r * .55 + wo.a * .45) * (1. - .6 * klein)));",
    "    vec2 nu = vec2(nf.x / 1.8 + .5, -nf.y / .62 + .5); if (nu.x > 0. && nu.x < 1. && nu.y > 0. && nu.y < 1. && vO.y > .05) { farbe = mix(farbe, uLack * 1.35 * (.8 + .4 * ko.r), textureLod(uName, nu, max(0., gLod - .8)).r * feld * (.97 - .6 * smoothstep(.52, .7, ko.g) * (1. - klein))); }",
    "  }",
    // Schmutz: läuft aus den Fugen nach hinten, sammelt sich darin
    "  float dreck = gFahne * smoothstep(.05, .55, sg.g + st.g * .5) * .85 + .5 * exp(-gNah * 18.) * (.4 + wo.a) + .45 * smoothstep(.5, .8, wo.a) * ko.r + .08 * smoothstep(.2, .7, st.g);",
    "  farbe = mix(farbe, vec3(.075, .058, .042), clamp(dreck, 0., .8) * mix(.4, 1., oben)); rauh += dreck * .15;",
    // Kratzer in Gruppen, nur in manchen Bereichen
    "  float kr = st.r * smoothstep(.46, .62, wo.r + .12 * akz + .3 * (rumpf ? smoothstep(2., 2.3, vO.z) : 0.)) ; farbe = mix(farbe, stahl, kr * .7); metall = mix(metall, .8, kr * .7);",
    "  float pu = st.b * (1. - smoothstep(.02, .05, px)); farbe = mix(farbe, vec3(.05), pu * .7);",
    // Abplatzer: erst Grundierung, dann blankes Blech
    "  farbe = mix(farbe, grund * (.7 + .6 * ko.r), ab * .9); farbe = mix(farbe, stahl, blank); metall = mix(metall, .92, blank); rauh = mix(rauh, .34 + .3 * ko.g, blank);",
    "  farbe = mix(farbe, stahl * .8, gNiet * .7); metall = mix(metall, .8, gNiet * .7);",
    "  if (rumpf && hell > .05 && hell < .95) { farbe = mix(farbe, stahl * .5, smoothstep(.05, .2, hell)); metall = .8; }",
    "  if (rumpf) {",
    // Einschlag und Schramme: blankes, verbogenes Blech, in der Mitte schwarz
    "    float rr = gTreffer.x, br = gTreffer.y, riss = gTreffer.z, ri = gTreffer.w; vec2 t = vO.xz - vec2(" + gl(NARBEN.treffer[0]) + ", " + gl(NARBEN.treffer[1]) + ");",
    "    float qx = t.x + .06 * t.y + .03 * sin(t.y * 5.), hinten = 1. - smoothstep(-.2, .16, t.y + .5 * abs(t.x) - .1);",
    "    float sm = step(.001, br) * (1. - smoothstep(br * .75, br + .012 + px, abs(qx) + .06 * (ko.g - .5))) * smoothstep(.0, .35, ri + .5 - .45 * smoothstep(.5, 1.5, -t.y));",
    "    float kra = (1. - smoothstep(1.05, 1.3, rr + .7 * (ko.g - .5))) * mix(.4, 1., hinten);",
    "    farbe = mix(farbe, grund * .8, (1. - smoothstep(1.35, 1.7, rr + .8 * (ko.g - .5))) * .85);",
    "    farbe = mix(farbe, stahl * mix(.42, .68, hinten), max(sm, kra)); metall = mix(metall, .85, max(sm, kra)); rauh = mix(rauh, .46 + .3 * ri, max(sm, kra));",
    "    farbe = mix(farbe, farbe * .35, 1. - smoothstep(.2, .75, rr)); farbe = mix(farbe, vec3(.01), 1. - smoothstep(.13, .19 + px, riss)); schatten *= 1. - .5 * (1. - smoothstep(.1, .3, riss));",
    // Brandstelle: zerrissener Umriss, nach hinten ausgezogen (Fahrtwind). Verkohlt, dazwischen blanke Blechinseln, außen verbrannter Lack
    "    vec2 b = gBrand + (vec2(wo.r, wo.a) - .5) * 1.5 + (vec2(ko.r, ko.g) - .5) * .5;",
    "    float hin = max(-b.y, 0.), bl = length(vec2(b.x / (1. + .1 * hin), b.y < 0. ? b.y * .36 : b.y * 1.1)) + (sg.g + .6 * st.g - .35) * -.35 * smoothstep(.3, 1.5, hin);",
    "    float br1 = 1. - smoothstep(.95, 1.45, bl), br2 = 1. - smoothstep(.6, .95, bl), kohle = (1. - smoothstep(.45, .8, bl)) * (1. - .5 * smoothstep(1.2, 2.6, hin)), insel = smoothstep(.6, .7, ko.g * .5 + wo.r * .5) * br2;",
    "    farbe = mix(farbe, farbe * vec3(.42, .27, .16), br1); farbe = mix(farbe, anlauf(clamp(1.1 - bl * .85, 0., .8)) * .55, br2 * .75); metall = mix(metall, .7, br2 * .8);",
    "    kohle *= 1. - .85 * insel; farbe = mix(farbe, vec3(.012, .011, .010) * (1. + 2.5 * ko.g), kohle * .97); farbe = mix(farbe, stahl * .5, insel * .6); metall *= 1. - kohle; rauh = mix(rauh, .95, kohle); schatten *= 1. - .5 * kohle;",
    // Ruß: hinter der Brandstelle, an den Flanken neben den Düsen, unter dem Heckschlitz, hinter den Kerben
    "    float fahne = (1. - smoothstep(.0, .6, abs(b.x + .1) - .4)) * (1. - smoothstep(-1.4, -.4, b.y)) * smoothstep(-4.6, -1.6, b.y) * step(.1, vO.y);",
    "    float neben = smoothstep(1.35, 1.75, ax) * (1. - smoothstep(-1.9, -1.1, vO.z)) * mix(.75, 1., 1. - re) * smoothstep(-.5, .0, vO.y);",
    "    float heck = (1. - smoothstep(-3.25, -2.75, vO.z)) * (1. - smoothstep(.7, 1.1, ax));",
    "    float kerb = (1. - smoothstep(.85, .98, vO.z)) * smoothstep(-.2, .75, vO.z) * smoothstep(1.7, 1.9, ax) * (1. - smoothstep(.02, .2, abs(vO.y - .1)));",
    "    float russ = max(fahne * .85, max(neben * .8, max(heck * .6, kerb * .7))) * smoothstep(.05, .6, sg.g + .5 * st.g + .35 * wo.r);",
    "    farbe = mix(farbe, vec3(.018, .016, .014), russ); metall *= 1. - .8 * russ; rauh = mix(rauh, .9, russ);",
    "    schatten *= 1. - .35 * (1. - smoothstep(-.12, .0, yk)) * smoothstep(-.35, -.1, yk);",
    // Bauch: staubige Schlieren, fleckig, drei lange Schleifspuren (irgendwo aufgesetzt) mit blankem Metall, dahinter Hitze von den Düsen
    "    if (oben < .5) { vec2 s1 = drehe(vO.xz - vec2(-1.46, .85), .1), s2 = drehe(vO.xz - vec2(-1.2, .1), .14), s3 = drehe(vO.xz - vec2(1.4, .1), -.08);",
    "      farbe *= .45 + 1.2 * wo.a; farbe = mix(farbe, vec3(.13, .108, .082), .55 * smoothstep(.22, .75, sg.g + .5 * st.g) * (.5 + wo.r)); rand = .3;",
    "      float sl = max(max(drin(kasten(s1, vec2(.13, 1.15), .12), .12), drin(kasten(s2, vec2(.07, .85), .07), .08)), drin(kasten(s3, vec2(.17, 1.), .14), .14)) * smoothstep(.2, .5, st.r * .8 + sg.g * .4 + .9 * (ko.g - .32));",
    "      farbe = mix(farbe, stahl * .95, sl * .9); metall = mix(metall, .75, sl); rauh = mix(rauh, .55, sl);",
    "      farbe = mix(farbe, farbe * vec3(.5, .36, .26), smoothstep(1.2, 1.9, ax) * (1. - smoothstep(-1.8, -.9, vO.z))); }",
    // unter dem losen Blech und in der ausgebrochenen Ecke: dunkle Innereien mit Spanten, am Rand blankes, gerissenes Blech
    "    float loch = drin(gLoch, max(px, .01)), bruch = smoothstep(-.005, .01 + px, gBruch), innen = max(loch, bruch);",
    "    float spant = smoothstep(.3, .36, abs(fract((vO.z + .4 * vO.y) * 6.) - .5)) * (1. - smoothstep(.02, .05, px));",
    "    farbe = mix(farbe, vec3(.03, .025, .02) * (.6 + ko.r) + stahl * .22 * spant, innen); metall = mix(metall, .5, innen); rauh = mix(rauh, .7, innen); schatten *= 1. - .6 * innen;",
    "    farbe = mix(farbe, stahl * .85, smoothstep(-.05 - px, -.02, gBruch) * (1. - bruch) * .9);",
    "  } else {",
    // Triebwerk: vorne blank gescheuert, hinten verrußt (links stärker)
    "    float rf = (1. - smoothstep(-.95, -.25 - .2 * re, zg)) * (.45 + .75 * smoothstep(.1, .7, sg.g + st.g)); farbe = mix(farbe, vec3(.02, .017, .015), clamp(rf, 0., .92)); metall *= 1. - .7 * rf; rauh = mix(rauh, .85, rf * .8);",
    "    farbe = mix(farbe, stahl * .9, smoothstep(.585, .61, zg) * .8); metall = mix(metall, .9, smoothstep(.585, .61, zg) * .8);",
    "  }",
    "} else if (art > .5) {",
    "  farbe = mix(vec3(.13, .125, .12) * (.7 + .6 * wo.r), stahl, blank); farbe = mix(farbe, vec3(.03, .024, .018), .6 * smoothstep(.3, .8, wo.a)); rauh = .55 + .2 * ko.g; metall = .55 + .35 * blank;",
    "} else if (art > .3) {",
    // Düse außen: am Hals schwarzbraun, dann ein schmaler matter Streifen Blau und Violett, Bronze, Stroh, zum Rand hin Ruß
    "  float zd = (vO.z - " + gl(GONDEL.duese) + ") / .84, wt = zd + (wo.r - .5) * .35 + (ko.r - .5) * .12;",
    "  farbe = anlauf(clamp(.1 + wt * 1.05, 0., .95)) * (.42 + .45 * ko.g); metall = .92; rauh = .36 + .3 * ko.b;",
    "  float rs = (1. - smoothstep(.0, .34, zd + .25 * (sg.g - .3) - .2 * (wo.a - .5))); farbe = mix(farbe, vec3(.02, .017, .015), rs * .85); metall *= 1. - .6 * rs; rauh = mix(rauh, .85, rs);",
    "} else if (art > .15) {",
    // Düse innen: verrußt, in der Tiefe glimmt es
    "  float t = clamp((vO.z - " + gl(GONDEL.duese) + ") / .47, 0., 1.);",
    "  farbe = vec3(.028, .022, .018) * (.6 + .9 * ko.g); metall = .3; rauh = .85; schatten = 1. - .8 * smoothstep(.0, .5, t);",
    "  glut = uGlut * (.9 + .1 * sin(uZeit * 17.) * sin(uZeit * 7.3)) * (1.3 * exp((t - 1.) * 14.) + .018 * smoothstep(.1, .7, t)) * (.65 + .7 * ko.g);",
    "} else {",
    // Einlass vorne: Rohr, Nabe, Schaufeln
    "  float ti = clamp((.6 - (vO.z - " + gl(GONDEL.z) + ")) / .42, 0., 1.), rs = length(vec2(ax - " + gl(GONDEL.x) + ", vO.y - " + gl(GONDEL.y) + "));",
    "  farbe = mix(vec3(.02), stahl * .8, hell) * (.6 + .8 * wo.r); farbe = mix(farbe, vec3(.03, .025, .02), smoothstep(.45, .7, ko.r) * .5); metall = .8; rauh = .42 + .3 * ko.g;",
    "  schatten = 1. - .55 * ti * smoothstep(.0, .3, rs);",
    "}",
    "farbe = mix(farbe, vec3(.008, .007, .006), gFuge); rauh = mix(rauh, .95, gFuge * .8); metall *= 1. - gFuge; schatten *= 1. - .6 * gFuge;",
    "diffuseColor.rgb = farbe;"
  ].join("\n");

  // Zwei kleine Programme statt eines großen: eins für den Rumpf, eins für Triebwerke und Kleinteile.
  // Die Grafikkarte übersetzt sie gleichzeitig und muss beim Zeichnen nicht zwischen den Teilen unterscheiden.
  function rumpfMaterial(uni, rumpf) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 1 });
    m.defines.RUMPF = rumpf ? "true" : "false"; m.defines.LACK = rumpf ? "true" : "(art > .7)";
    m.onBeforeCompile = function (sh) {
      Object.keys(uni).forEach(function (k) { sh.uniforms[k] = uni[k]; });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aT; varying vec3 vO; varying vec2 vT; varying vec3 vN;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vO = position; vT = aT; vN = normal;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\n" + DETAIL)
        .replace("#include <color_fragment>", FARBE)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(rauh, .12, 1.);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = clamp(metall, 0., 1.);")
        .replace("#include <normal_fragment_maps>", "normal = normalize(normalMatrix * nD); nonPerturbedNormal = normalize(normalMatrix * nO);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += glut;")
        .replace("#include <opaque_fragment>",
          "{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);\n" +
          "  outgoingLight = outgoingLight * schatten + glut * (1. - schatten) + mix(uRimA, uRimB, smoothstep(-.5, .6, normal.x)) * fr * uRimK * schatten * rand; }\n#include <opaque_fragment>");
    };
    return m;
  }

  // Glas: dunkel und flach, am Rand Staub und Schmutz, zwei feine Kratzer
  function glasMaterial(uni, doom) {
    var m = new THREE.MeshStandardMaterial({ color: doom ? 0x06140e : 0x070c12, metalness: 0.1, roughness: 0.08, envMapIntensity: 1.25 });
    m.onBeforeCompile = function (sh) {
      Object.keys(uni).forEach(function (k) { sh.uniforms[k] = uni[k]; });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vO; varying vec2 vP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vO = position; vP = uv;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vO; varying vec2 vP; uniform vec3 uRimA; uniform vec3 uInnen; uniform sampler2D uRau; uniform sampler2D uSpur;\n" +
          "float strich(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.), px = fwidth(p.x) + fwidth(p.y); return clamp((w - length(p - a - d * t)) / px + .5, 0., 1.) * min(1., 2. * w / px) * smoothstep(0., .15, t) * (1. - smoothstep(.6, 1., t)); }")
        .replace("#include <color_fragment>",
          "vec4 gr = texture2D(uRau, vO.xz * .9), gs = texture2D(uSpur, vO.xz * vec2(.5, .3));\n" +
          "vec2 gq = abs(vec2(vO.x, vO.z - " + gl(GLAS.z) + ")) - vec2(" + gl(GLAS.b) + ", " + gl(GLAS.l) + ");\n" +
          "float amRand = smoothstep(-.12, .02, max(gq.x, gq.y) + .12 * (gr.g - .5)), staub = clamp(amRand * .8 + .12 * gr.r + gs.g * .12, 0., 1.);\n" +
          "float gk = max(strich(vO.xz, vec2(.22, 1.35), vec2(.02, .15), .004), strich(vO.xz, vec2(.27, 1.1), vec2(.12, .35), .003)) + gs.r * .07;\n" +
          "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .18, .15), staub * .55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6), gk * .6);")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness + staub * .3 + gk * .3, .06, 1.);")
        .replace("#include <opaque_fragment>",
          "float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2);\n" +
          // Dichtung am Rand: dunkel und klein nie schmaler als ein Bildpunkt, sonst blitzt der staubige Rand als Punktlinie auf
          "vec2 gd = gq + " + gl(GLAS.r) + "; float gp = fwidth(vO.x) + fwidth(vO.z), gi = -(length(max(gd, 0.)) + min(max(gd.x, gd.y), 0.) - " + gl(GLAS.r) + ");\n" +
          "outgoingLight *= mix(.06, 1., smoothstep(gp * .5 + .012, gp * 1.6 + .03, gi));\n" +
          // schwacher Schein von innen, in der Mitte am stärksten
          "outgoingLight += uInnen * (.04 + .12 * (1. - smoothstep(.1, 1., vP.y))) * (1. - .7 * fr) * (1. - .6 * staub);\n" +
          "outgoingLight += uRimA * fr * .08;\n#include <opaque_fragment>");
    };
    return m;
  }

  /* ========================================== Szene mit Schiff (auch für die Ansichtsseite) */
  function szene(renderer, scene, o) {
    o = o || {};
    var doom = !!o.doom;
    var stufe = o.stufe === undefined ? 1 : o.stufe;
    var weg = [];
    function farbe(normal, gruen) { return { value: new THREE.Color().setRGB.apply(new THREE.Color(), doom ? gruen : normal) }; }

    var pm = new THREE.PMREMGenerator(renderer);
    var umg = umgebungsBild(doom);
    var envRT = pm.fromEquirectangular(umg);
    scene.environment = envRT.texture;
    umg.dispose(); pm.dispose();
    weg.push(envRT);

    var name = namensBild(), rauh = rauBild(), spuren = spurBild();
    // Farben als Anteil des zurückgeworfenen Lichts (linear)
    var uni = {
      uLack: farbe([0.34, 0.33, 0.305], [0.29, 0.315, 0.275]),        // ausgeblichener heller Lack
      uBauch: farbe([0.072, 0.070, 0.070], [0.055, 0.068, 0.060]),  // dunkler Bauch
      uAkzent: farbe([0.105, 0.011, 0.008], [0.006, 0.050, 0.020]),   // Streifen: dunkles Rot, Doomsday dunkles Grün
      uFlickA: farbe([0.115, 0.125, 0.14], [0.10, 0.125, 0.11]),    // Flickplatte: dunkles Grau
      uFlickB: farbe([0.30, 0.25, 0.15], [0.27, 0.28, 0.17]),       // Flickplatte: Grundierung über blankem Blech
      uGlut: farbe([1.0, 0.30, 0.06], [0.16, 1.0, 0.34]),           // Glimmen tief in der Düse
      uRimA: farbe([0.30, 0.36, 0.52], [0.20, 0.46, 0.33]),
      uRimB: farbe([0.55, 0.52, 0.48], [0.45, 0.58, 0.48]),
      uInnen: farbe([0.02, 0.10, 0.13], [0.01, 0.16, 0.09]),
      uDoom: { value: doom ? 1 : 0 }, uRimK: { value: 0.35 }, uZeit: { value: 0 }, uName: { value: name }, uRau: { value: rauh }, uSpur: { value: spuren }
    };
    var rumpfMat = rumpfMaterial(uni, true), teileMat = rumpfMaterial(uni, false), glasMat = glasMaterial(uni, doom);
    weg.push(name, rauh, spuren, rumpfMat, teileMat, glasMat);
    var bau = baueRumpf(stufe);
    var schiff = new THREE.Group();
    schiff.add(new THREE.Mesh(bau.rumpf, rumpfMat));
    schiff.add(new THREE.Mesh(bau.teile, teileMat));
    schiff.add(new THREE.Mesh(baueGlas(stufe), glasMat));

    // Licht: warmes Hauptlicht von rechts oben vorne, kühle Aufhellung von links, Kantenlicht von hinten
    var lichter = [new THREE.AmbientLight(doom ? 0x26332c : 0x2a2d36, 0.9)];
    function strahler(farbe, st, x, y, z) { var l = new THREE.DirectionalLight(farbe, st); l.position.set(x, y, z); lichter.push(l); }
    strahler(doom ? 0xf8fff0 : 0xfff0dd, 3.6, 4, 6, 6);
    strahler(doom ? 0x90cfae : 0xa9b9e0, 0.9, -7, 2, 3);
    strahler(doom ? 0xd2ffe4 : 0xdfe4f2, 1.45, -3, 5, -7);
    strahler(doom ? 0x5aa07c : 0x8a94ad, 1.0, 2, -6, 5);
    lichter.forEach(function (l) { scene.add(l); });
    scene.add(schiff);

    function lichterSetzen(camera, zeit) {
      uni.uZeit.value = zeit;
      schiff.updateMatrixWorld(true);
    }

    return {
      schiff: schiff, doom: doom,
      antrieb: bau.duesen,          // Düsen hinten: [{p (Mitte des Düsenrands), r}], Strahl nach -z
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

  /* ============================================================= ANTRIEB
     Raketenfeuer mit Rauch.
     baueFeuer({ scene, camera, schiff, duesen: [{p, r}], doom, stufe })
       .setze({ dt, zeit, schub (0…1), sprung (0…1) })  – je Bild, nachdem das Schiff steht
       .leeren()  – alles weg (Flugende)      .weg()  – aufräumen

     · Flamme: je Düse ein Streifen, der sich um die Schubachse zur Kamera dreht, dazu
       eine Scheibe für den Blick in die Düse und die glühende Düsenöffnung. Der Shader
       verwirbelt ein kleines gebackenes Rauschbild und färbt nach Hitze (fast weiß –
       gelb – orange – dunkelrot). Alles rechnet in Düsenradien, also unabhängig von der
       Schiffsgröße und von der Streckung beim Sprung.
     · Rauch: fester Vorrat an Wölkchen, die in der Welt stehen bleiben. Sie entstehen
       im letzten Teil der Flamme, glühen kurz nach, werden von ihr angeleuchtet, kühlen
       zu Grau ab, wachsen, zerfasern und verwehen.
     · Flammenfetzen: kurzlebige Stücke am Ende des Strahls (gleicher Shader wie der Rauch).
     · Funken: kurze Striche, die aus der Flamme fliegen.
     · Je Düse ein Punktlicht, das den Rumpf warm anleuchtet und flackert.
     Beim Sprung rast das Schiff: dann entsteht kein Rauch, der vorhandene verweht schneller und
     wird zur Seite gedrückt. Zeigt das Heck zu uns, bläst es den Rauch zur Kamera: Wölkchen vor
     dem Schiff werden dann durchsichtig (verdeckt), damit kein Schleier über dem Rumpf liegt.
     Mischung: „vormultipliziert" (ONE, ONE_MINUS_SRC_ALPHA). Die Deckung ist nie kleiner als die
     Helligkeit (siehe aus() im Shader), so passt es zum durchsichtigen Canvas.
     Farben stehen fertig im Shader (kein Tone Mapping). Zum Einstellen: glutFarben, die
     Zahlen bei „Rauchfarben" und in setze() die Länge 15.5. */

  // Gebackene Bilder als Zahlen: nur einmal rechnen (auch wenn der Look wechselt) und in kleinen Schritten (offen),
  // damit die Seite beim Start nicht stockt. Was beim ersten Flug noch fehlt, holt setze() nach.
  var FEUER_DATEN = null;
  function feuerDaten(fein) {
    if (FEUER_DATEN) { return FEUER_DATEN; }
    var n = 128, r = zufall(4711), i, j, k, offen = [], lagen = [], rau = new Uint8Array(n * n * 4);
    // kachelbares Rauschen: p = Zellen in der ersten Schicht
    function wolken(p, schichten, falten) {
      var aus = new Float32Array(n * n), amp = 1, min = 9, max = -9, o;
      for (o = 0; o < schichten; o++, p *= 2, amp *= 0.5) {
        var g = new Float32Array(p * p);
        for (i = 0; i < g.length; i++) { g[i] = r(); }
        for (j = 0; j < n; j++) {
          var y = j / n * p, y0 = y | 0, fy = y - y0, z0 = (y0 % p) * p, z1 = ((y0 + 1) % p) * p; fy = fy * fy * (3 - 2 * fy);
          for (i = 0; i < n; i++) {
            var x = i / n * p, x0 = x | 0, fx = x - x0, x1 = (x0 + 1) % p; fx = fx * fx * (3 - 2 * fx);
            var a = g[z0 + x0], b = g[z0 + x1], c = g[z1 + x0], d = g[z1 + x1], v = a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
            aus[j * n + i] += (falten ? Math.abs(v * 2 - 1) : v) * amp;
          }
        }
      }
      for (i = 0; i < aus.length; i++) { if (aus[i] < min) { min = aus[i]; } if (aus[i] > max) { max = aus[i]; } }
      for (i = 0; i < aus.length; i++) { aus[i] = (aus[i] - min) / (max - min); }
      return aus;
    }
    [[4, 4], [8, 4], [6, 4, true], [5, 4]].forEach(function (w, kanal) {
      offen.push(function () { var f = lagen[kanal] = wolken(w[0], w[1], w[2]); for (i = 0; i < n * n; i++) { rau[i * 4 + kanal] = f[i] * 255; } });
    });

    // vier Rauchwölkchen (2 × 2): aus vielen weichen Kugeln. Rot/Grün = Wölbung (für Licht), Blau = Dicke, Alpha = Falten
    var h = fein ? 96 : 64, m = h * 2, wolke = new Uint8Array(m * m * 4), KU = fein ? 22 : 18, ku = new Float32Array(KU * 4), mass = 96 / h;
    function woelkchen(v4) {
      var A = lagen[0], B = lagen[1], C = lagen[2], D = lagen[3];
      for (k = 0; k < KU * 4; k += 4) {
        var w = r() * TAU, e = Math.sqrt(r()) * 0.56, R = (0.18 + r() * 0.21) * (1.25 - e * 0.7);
        ku[k] = Math.cos(w) * e; ku[k + 1] = Math.sin(w) * e; ku[k + 2] = 1 / R; ku[k + 3] = 0.55 + r() * 0.85;
      }
      for (j = 0; j < h; j++) {
        for (i = 0; i < h; i++) {
          var mx = (i + 0.5) / h * 2 - 1, my = (j + 0.5) / h * 2 - 1, ab = Math.sqrt(mx * mx + my * my), o4 = ((j + (v4 >> 1) * h) * m + i + (v4 & 1) * h) * 4;
          if (ab > 0.97) { wolke[o4] = wolke[o4 + 1] = 128; continue; }
          var ri = (i * mass) | 0, rj = (j * mass) | 0, q = rj * n + ri, q2 = ((rj + 40) % n) * n + (ri + 71 * v4) % n;
          var px = mx + (A[q2] - 0.5) * 0.34 + (C[q2] - 0.5) * 0.1, py = my + (D[q2] - 0.5) * 0.34 + (B[q2] - 0.5) * 0.1;
          var su = 0, nx = 0, ny = 0, gr = 0;
          for (k = 0; k < KU * 4; k += 4) {
            var kr = ku[k + 2], dx = (px - ku[k]) * kr, dy = (py - ku[k + 1]) * kr, dd = dx * dx + dy * dy;
            if (dd < 1) { var ww = (1 - dd) * (1 - dd) * ku[k + 3]; su += ww; nx += dx * ww; ny += dy * ww; if (ww > gr) { gr = ww; } }
          }
          var dicke = (1 - Math.exp(-0.85 * su)) * (1 - stufig(0.6, 0.97, ab)), ne = su > 1e-4 ? 0.75 / su : 0;
          nx = nx * ne + mx * 0.75; ny = ny * ne + my * 0.75;
          var nl = Math.sqrt(nx * nx + ny * ny); if (nl > 0.96) { nx *= 0.96 / nl; ny *= 0.96 / nl; }
          wolke[o4] = (nx * 0.5 + 0.5) * 255; wolke[o4 + 1] = (ny * 0.5 + 0.5) * 255; wolke[o4 + 2] = dicke * 255;
          wolke[o4 + 3] = Math.min(1, (su > 1e-4 ? 0.35 + 0.75 * gr / su : 0.5) * (0.6 + 0.6 * C[q])) * 255;
        }
      }
    }
    [0, 1, 2, 3].forEach(function (v4) { offen.push(function () { woelkchen(v4); }); });
    return (FEUER_DATEN = { rau: rau, rauN: n, wolke: wolke, wolkeN: m, offen: offen });
  }
  function datenBild(d, n, kachel) {
    var t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
    t.wrapS = t.wrapT = kachel ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = kachel ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;   // Rauschen ohne Verkleinerungen: sonst Naht im Kreis
    t.generateMipmaps = !kachel;
    t.needsUpdate = true;
    return t;
  }

  // Farbe nach Hitze h (0 = aus, 1 = weißglühend)
  var GLUT = [
    "vec3 glut(float h){",
    "  vec3 c = mix(vec3(0.), GA, smoothstep(0., .26, h));",
    "  c = mix(c, GB, smoothstep(.2, .5, h));",
    "  c = mix(c, GC, smoothstep(.45, .74, h));",
    "  return mix(c, GD, smoothstep(WEISS, WEISS + .32, h));",
    "}",
    // Ausgabe: sehr Helles weich begrenzen, ohne dass der Farbton kippt (Orange bliebe sonst nicht Orange). Die Deckung ist nie
    // kleiner als die Helligkeit: so bleibt das Bild auf dem durchsichtigen Canvas in jedem Browser gültig, und Feuer vor
    // hellem Blech oder Rauch überdeckt, statt sich zu Weißgelb aufzuaddieren
    "vec4 aus(vec3 c, float deckt){",
    "  float m = max(c.r, max(c.g, c.b)), w = m > .85 ? .85 + .15 * (1. - exp(-(m - .85) * 6.)) : m;",
    "  return vec4(c * (w / max(m, 1e-4)), max(deckt, w));",
    "}"
  ].join("\n");
  function glutFarben(doom) {
    return doom
      ? { GA: "vec3(.0,.12,.05)", GB: "vec3(.04,.54,.13)", GC: "vec3(.46,.95,.27)", GD: "vec3(.95,1.,.90)", WEISS: ".68", SCHEIN: ".5" }
      : { GA: "vec3(.42,.07,.015)", GB: "vec3(.97,.42,.065)", GC: "vec3(1.,.76,.30)", GD: "vec3(1.,.98,.92)", WEISS: ".7", SCHEIN: "1." };
  }

  function baueFeuer(u) {
    var scene = u.scene, camera = u.camera, schiff = u.schiff, D = u.duesen.length, doom = !!u.doom;
    var stufe = u.stufe === undefined ? 1 : u.stufe, i, k;
    var daten = feuerDaten(stufe > 1), rauBild = datenBild(daten.rau, daten.rauN, true), wolkenBild = datenBild(daten.wolke, daten.wolkeN, false);
    var farben = glutFarben(doom); farben.D = D;
    var MISCH = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false };
    function material(uni, vs, fs) {
      var m = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: fs, defines: farben });
      Object.keys(MISCH).forEach(function (n) { m[n] = MISCH[n]; });
      return m;
    }

    // Der alte blaue Lichtschein der Düsen (Scheibe und Schein-Bilder aus szene()) passt nicht zum Feuer: ausblenden
    var alt = [];
    schiff.children.forEach(function (o) {
      if (!o.isSprite && !(o.geometry && o.geometry.type === "CircleGeometry")) { return; }
      u.duesen.forEach(function (d) { if (o.position.distanceTo(d.p) < d.r * 1.6) { alt.push(o); o.visible = false; } });
    });

    var gemeinsam = {
      uZeit: { value: 0 }, uRau: { value: rauBild }, uAus: { value: new V3(0, 0, -1) }, uStrahl: { value: new THREE.Vector3(1, 0, 0) }, uRe: { value: new V3(1, 0, 0) }, uHo: { value: new V3(0, 1, 0) },
      uOrt: { value: u.duesen.map(function () { return new THREE.Vector4(); }) },     // Welt-Ort der Düse, w = Radius in der Welt
      uKraft: { value: u.duesen.map(function () { return new THREE.Vector4(); }) }    // Länge (in Radien), Helligkeit, Sprung, Zufall
    };

    /* ------------------------------------------------------------- Flamme */
    var ecken = [], art = [], idx = [], ART = [2, 1, 0], v = 0;
    for (k = 0; k < D; k++) {
      ART.forEach(function (a) {
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (e) { ecken.push(e[0], e[1], 0); art.push(a, k); });
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4;
      });
    }
    var flGeo = new THREE.BufferGeometry();
    flGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ecken), 3));
    flGeo.setAttribute("aArt", new THREE.BufferAttribute(new Float32Array(art), 2));
    flGeo.setIndex(idx);
    var flMat = material(gemeinsam, [
      "attribute vec2 aArt; uniform vec4 uOrt[D]; uniform vec4 uKraft[D]; uniform vec3 uAus, uRe, uHo;",
      "varying vec2 vP, vRing, vNeig; varying vec4 vK; varying float vArt; varying float vBlick;",
      "void main(){",
      "  int n = int(aArt.y + .5); vec4 P = uOrt[n]; vec4 K = uKraft[n]; float r = P.w; vec3 w;",
      "  vec3 zc = normalize(cameraPosition - P.xyz);",
      "  vK = K; vArt = aArt.x; vBlick = dot(uAus, zc); vRing = vNeig = vec2(0.);",
      "  if (aArt.x < .5) {",            // Flamme: x = Weg hinter der Düse, y = quer (beides in Düsenradien)
      "    vP = vec2(mix(-4., K.x + 3., position.x * .5 + .5), position.y * 5.);",
      "    vec3 s = cross(uAus, cameraPosition - P.xyz - uAus * r * K.x * .4); s /= max(length(s), 1e-4);",
      "    w = P.xyz + (uAus * vP.x + s * vP.y) * r;",
      "  } else if (aArt.x < 1.5) {",    // Blick in die Düse: Scheibe zur Kamera, genau über der Öffnung
      "    vP = position.xy * (5.5 + 2. * K.z);",
      "    vec3 a = normalize(cross(vec3(0., 1., 0.), zc)), b = cross(zc, a);",
      "    vNeig = vec2(dot(uAus, a), dot(uAus, b)); float se = length(vNeig); vec2 en = vNeig / max(se, 1e-3);",
      "    vRing = vP + en * dot(vP, en) * (1. / max(.25, abs(vBlick)) - 1.);",     // dieselbe Stelle in der Ebene der Öffnung
      "    w = P.xyz + (a * vP.x + b * vP.y + zc * (.2 + 1.15 * se * smoothstep(-.1, .1, vBlick))) * r;",
      "  } else {",                      // glühende Öffnung, fest am Schiff, ein Stück in der Glocke
      "    vP = position.xy; w = P.xyz + (uRe * vP.x * .93 + uHo * vP.y * .93 - uAus * .2) * r;",
      "  }",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);",
      "}"
    ].join("\n"), [
      "varying vec2 vP, vRing, vNeig; varying vec4 vK; varying float vArt; varying float vBlick; uniform sampler2D uRau; uniform float uZeit;",
      GLUT,
      "void main(){",
      "  float t = uZeit, sa = vK.w, hell = vK.y, deckt = 0.; vec3 c;",
      "  if (vArt < .5) {",
      "    float L = vK.x, s = vP.x / L, ss = clamp(s, 0., 1.), wild = smoothstep(.02, .4, s);",
      // zwei Schichten Rauschen, die nach hinten jagen; die erste verbiegt die zweite
      "    vec4 a = texture2D(uRau, vec2(vP.x * .024 - t * 1.15, vP.y * .085 + sa));",
      "    vec4 b = texture2D(uRau, vec2(vP.x * .046 - t * 2.2, vP.y * .17 + sa * 1.7) + (a.rg - .5) * .16);",
      "    float y = vP.y + ((a.r - .5) * 1.9 + (b.a - .5) * 1.1) * wild * (.5 + s);",
      "    float br = mix(.92, 1.6, smoothstep(0., .3, s)) * (1. - .5 * smoothstep(.45, 1.05, s));",
      "    float d = 1. - abs(y) / br, n = a.g * .45 + b.r * .65;",
      // Hitze: innen und vorne am größten, das Rauschen reißt ab dem ersten Drittel dunkle Lücken hinein
      "    float h = smoothstep(-.12, .95, d) * mix(1.06, .62, pow(ss, .8)) + (n - .54) * 1.35 * wild * (.55 + .65 * s) * smoothstep(-.45, .3, d) - .62 * smoothstep(.6, 1.08, s);",
      "    h *= .55 + .45 * smoothstep(0., .1, s);",
      // weißer Kern direkt hinter der Düse, ausgefranst, mit leichten Verdichtungen
      "    float kl = .30 + .08 * vK.z, kb = .74 * (1. - .8 * smoothstep(0., kl, s));",
      "    float kern = (1. - smoothstep(.3, 1., abs(vP.y + (b.a - .5) * .9 * smoothstep(0., kl, s)) / max(kb, .05))) * (1. - smoothstep(kl * .45, kl * 1.2, s + (a.g - .5) * .16));",
      "    h = max(h, kern * (.9 + .24 * b.r + .08 * sin(vP.x * 2.6 - 1.))) + kern * .1;",
      "    float quer = smoothstep(.0, .35, sqrt(max(0., 1. - vBlick * vBlick)));",
      "    c = glut(clamp(h, 0., 1.05)) * smoothstep(.03, .32, h) * (1. + .2 * vK.z);",
      "    float hin = max(0., vBlick), an = smoothstep(-.15, .25 + 2. * hin, vP.x - vP.y * vP.y * .5 * hin + (b.g - .5) * hin);",      // beginnt weich am Düsenrand, schräg von hinten noch weicher
      "    c *= an; deckt = smoothstep(.12, .6, h) * .92 * an;",
      // Hitzeschein drumherum
      "    float g = exp(-abs(vP.y) * .62) * smoothstep(-4., 1.5, vP.x) * (1. - smoothstep(L * .25, L + 3., vP.x)) * (1. - smoothstep(2.5, 5., abs(vP.y)));",
      "    c = (c + (GB * g * .34 + GC * .16 * g * exp(-vP.y * vP.y * .3)) * SCHEIN * (1. - deckt)) * hell * quer; deckt *= quer;",
      "  } else if (vArt < 1.5) {",
      // Von hinten: Zungen, die aus der Öffnung nach außen schlagen; der Düsenrand bleibt als dunkler Ring zu sehen
      "    float blick = smoothstep(.45, .95, vBlick), ring = length(vRing), gr = 5.5 + 2. * vK.z;",
      "    vec2 pf = vP - vNeig * 1.1; float q = length(pf), w = atan(pf.y, pf.x) / 6.2831853;",
      "    vec4 a = texture2D(uRau, vec2(w + sa, q * .10 - t * 1.0));",
      "    vec4 b = texture2D(uRau, vec2(w * 2. - sa + (a.r - .5) * .35, q * .19 - t * 1.7));",
      "    float n = a.g * .5 + b.r * .6;",
      "    float h = 1.12 - q * (.47 - .1 * vK.z) + (n - .57) * 1.8 * smoothstep(.2, 1.4, q);",
      "    h -= .5 * exp(-(ring - 1.04) * (ring - 1.04) * 55.);",
      "    float loch = 1. - smoothstep(.25, .8, length(vRing + (a.ra - .5) * .9));",
      "    h = max(h, loch * (1. + .25 * b.g));",
      "    c = glut(clamp(h, 0., 1.05)) * smoothstep(.04, .38, h) * blick; deckt = smoothstep(.15, .6, h) * .85 * blick;",
      "    float rand = 1. - smoothstep(gr * .4, gr, length(vP)), p2 = dot(vP, vP);",
      "    float vorn = 1. - smoothstep(-.95, -.45, vBlick);",       // von vorne: warmer Kranz rund um die Gondel
      "    c += mix((GB * .3 / (1. + p2 * .4) + GC * .3 * exp(-p2 * .4)) * smoothstep(.15, .75, vBlick), mix(GB, GC, .3) * .85 * exp(-sqrt(p2) * .62), vorn) * SCHEIN * rand * (1. - deckt);",
      "    c *= hell;",
      "  } else {",
      "    float q = length(vP); if (q > 1.) { discard; }",
      "    vec4 n = texture2D(uRau, vP * .2 + vec2(t * .9, sa));",
      "    c = glut(1.0 - .72 * smoothstep(.2, 1.05, q + (n.g - .5) * .5)) * hell; deckt = 1.;",
      "  }",
      "  gl_FragColor = aus(c, deckt);",
      "}"
    ].join("\n"));
    var flamme = new THREE.Mesh(flGeo, flMat);
    flamme.frustumCulled = false; flamme.renderOrder = 5; flamme.visible = false; scene.add(flamme);

    /* -------------------------------------------------------------- Rauch */
    var N = [54, 78, 110][stufe] || 78, LEBEN = [1.5, 1.7, 1.9][stufe] || 1.7, RATE = N / D / (LEBEN * 1.05);
    // je Wölkchen: Ort 3, Tempo 3, Alter, Leben, Größe Anfang, Größe Ende, Drehung, Drehtempo, Zufall, Dichte, Hitze
    var W = 15, rauch = new Float32Array(N * W), reihe = new Uint16Array(N), tiefe = new Float32Array(N);
    // Flammenfetzen: Stücke, die sich vom Strahl losreißen und schnell verglühen. Sie hängen am Strahl (Ort = Weg, rechts, oben),
    // sonst flögen sie in Kurven als einzelne Feuerbälle neben der Flamme her
    var NF = [10, 16, 26][stufe] || 16, FL = 13, fetzen = new Float32Array(NF * FL), FRATE = NF / D / 0.31;   // Ort 3, Tempo 3, Alter, Leben, Größe Anfang, Größe Ende, Winkel, Zufall, Düse
    var ecke2 = new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]);
    function instanz(zahl, namen) {
      var g = new THREE.InstancedBufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(ecke2, 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
      namen.forEach(function (n) { var a = new THREE.InstancedBufferAttribute(new Float32Array(zahl * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); });
      g.instanceCount = 0;
      return g;
    }
    var raGeo = instanz(N + NF, ["iOrt", "iForm", "iGlut"]);
    var raUni = Object.assign({ uWolke: { value: wolkenBild }, uSonne: { value: new V3(4, 6, 6).normalize() }, uBlitz: { value: 0 } }, gemeinsam);
    var raMat = material(raUni, [
      // iForm: Drehung (cos, sin), Bild 0–3 (+4 = Flammenfetzen), Dichte. iGlut: Hitze, Alter 0–1, Streckung längs des Strahls, Zufall
      "attribute vec4 iOrt, iForm, iGlut; uniform vec4 uOrt[D]; uniform vec4 uKraft[D]; uniform vec3 uAus, uSonne, uStrahl;",
      "varying vec2 vUv, vQ; varying vec4 vForm, vGlut; varying vec3 vSonne, vFeuer;",
      "void main(){",
      "  vec4 m = viewMatrix * vec4(iOrt.xyz, 1.); vec2 e = position.xy;",
      "  vQ = e; vForm = iForm; vGlut = iGlut; float bild = mod(iForm.z, 4.);",
      "  vUv = (clamp(e * .5 + .5, .01, .99) + vec2(mod(bild, 2.), floor(bild * .5))) * .5;",
      "  vec2 p = vec2(e.x * iForm.x - e.y * iForm.y, e.x * iForm.y + e.y * iForm.x); p += uStrahl.xy * dot(p, uStrahl.xy) * iGlut.z;",
      "  m.xy += p * iOrt.w;",
      "  vSonne = (viewMatrix * vec4(uSonne, 0.)).xyz; vFeuer = vec3(0.);",
      // Licht der Flammen auf den Rauch (Mitte der Flamme, wird mit dem Abstand schwächer)
      "  for (int i = 0; i < D; i++) { vec3 d = uOrt[i].xyz + uAus * uOrt[i].w * uKraft[i].x * .5 - iOrt.xyz; float l = length(d), q = l / (uOrt[i].w * uKraft[i].x * .6);",
      "    vFeuer += (viewMatrix * vec4(d / max(l, 1e-3), 0.)).xyz * uKraft[i].y / (1. + q * q * q); }",
      "  gl_Position = projectionMatrix * m;",
      "}"
    ].join("\n"), [
      "varying vec2 vUv, vQ; varying vec4 vForm, vGlut; varying vec3 vSonne, vFeuer; uniform sampler2D uWolke, uRau; uniform float uZeit, uBlitz;",
      GLUT,
      "void main(){",
      "  vec4 f = texture2D(uWolke, vUv); if (f.b < .012) { discard; }",
      "  vec4 r = texture2D(uRau, vQ * .3 + vGlut.w * 7. + vec2(0., vGlut.y * .12));",
      "  float alt = vGlut.y, dk = f.b * (.55 + .8 * mix(r.b, r.a, .5));",
      "  if (vForm.z > 3.5) {",
      // Flammenfetzen: werden vom Rand her weggefressen und dabei dunkler, statt als Scheibe zu verblassen
      "    float m = (dk * 1.7 - .42 - .95 * alt + (r.g - .5) * .9) * smoothstep(0., .35, f.b);",
      "    float h = (smoothstep(0., .3, m) * .24 + max(m, 0.) * 1.0) * (1. - .42 * alt) * vGlut.x;",
      "    gl_FragColor = aus(glut(clamp(h, 0., .95)) * smoothstep(.06, .4, h), smoothstep(.12, .55, h) * .8); return;",
      "  }",
      "  vec2 n2 = f.rg * 2. - 1. + (r.rg - .5) * .5; n2 = vec2(n2.x * vForm.x - n2.y * vForm.y, n2.x * vForm.y + n2.y * vForm.x);",
      "  vec3 n = normalize(vec3(n2, sqrt(max(.06, 1. - dot(n2, n2)))));",
      // mit dem Alter fressen sich Löcher hinein: der Rauch zerfasert
      "  float loch = alt * .62;",
      "  float a = smoothstep(loch * .7, loch * .7 + .72 + .2 * alt, dk) * vForm.w;",
      "  float so = .5 + .5 * dot(n, vSonne); so = so * so * (.35 + .65 * so);",
      "  float fl = length(vFeuer), fw = fl > .001 ? .5 + .5 * dot(n, vFeuer) / fl : 0.;",
      "  vec3 farbe = mix(RJ, RA, smoothstep(0., .45, alt)) * (.45 + .75 * f.a);",
      "  float fe = fl * pow(fw, 1.5);",
      "  vec3 c = farbe * (RS * (1. + 1.6 * uBlitz) + RL * so * (1. + .5 * uBlitz)) * (1. - .55 * min(1., fe)) + farbe * RF * fe * 4.6;",
      // Glut im jungen Rauch: sitzt in den Falten, nicht als Schleier darüber
      "  float h = vGlut.x * (.2 + 1.0 * dk + (r.g - .5) * .9) * smoothstep(0., .3, vForm.w);",
      "  vec3 e = glut(clamp(h, 0., 1.)) * smoothstep(.08, .4, h) * smoothstep(0., .4, f.b);",
      "  float ed = smoothstep(.1, .55, h);",
      "  gl_FragColor = aus(c * a * (1. - ed) + e, a);",
      "}"
    ].join("\n"));
    // Rauchfarben: jung, alt, Schatten, Sonnenlicht, Feuerschein
    raMat.defines = Object.assign({}, farben, doom
      ? { RJ: "vec3(.20,.24,.19)", RA: "vec3(.29,.34,.31)", RS: "vec3(.14,.19,.17)", RL: "vec3(1.4,1.6,1.46)", RF: "vec3(.22,.62,.22)" }
      : { RJ: "vec3(.27,.205,.155)", RA: "vec3(.37,.36,.365)", RS: "vec3(.17,.17,.20)", RL: "vec3(1.7,1.62,1.53)", RF: "vec3(1.,.36,.05)" });
    var rauchNetz = new THREE.Mesh(raGeo, raMat);
    rauchNetz.frustumCulled = false; rauchNetz.renderOrder = 4; rauchNetz.visible = false; scene.add(rauchNetz);

    /* ------------------------------------------------------------- Funken */
    var F = [10, 16, 24][stufe] || 16, FW = 9, funken = new Float32Array(F * FW), fNaechst = 0;   // Ort 3, Tempo 3, Alter, Leben, Dicke
    var fuGeo = instanz(F, ["iOrt", "iZug"]);
    var fuUni = Object.assign({ uPx: { value: 0.001 } }, gemeinsam);
    var fuMat = material(fuUni, [
      "attribute vec4 iOrt, iZug; uniform float uPx; varying vec2 vQ; varying float vH, vS;",
      "void main(){",
      "  vec3 zc = cameraPosition - iOrt.xyz; float ab = length(zc), b = max(iZug.w, ab * uPx * 2.2); vS = iZug.w / b;",
      "  vec3 s = cross(iZug.xyz, zc); s /= max(length(s), 1e-4);",
      "  vQ = position.xy; vH = iOrt.w; vec3 zug = iZug.xyz + normalize(iZug.xyz) * b;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(iOrt.xyz + zug * position.y + s * b * position.x, 1.);",
      "}"
    ].join("\n"), [
      "varying vec2 vQ; varying float vH, vS;", GLUT,
      "void main(){ float a = clamp(1. - vQ.x * vQ.x - .8 * vQ.y * vQ.y, 0., 1.); a *= .6 + .4 * vQ.y; gl_FragColor = aus(glut(vH) * a * min(1., vH * 3.) * mix(.6, 1., vS), 0.); }"
    ].join("\n"));
    var funkenNetz = new THREE.Mesh(fuGeo, fuMat);
    funkenNetz.frustumCulled = false; funkenNetz.renderOrder = 6; funkenNetz.visible = false; scene.add(funkenNetz);

    /* -------------------------------------------------------------- Licht */
    var lampen = u.duesen.map(function (d) {
      var l = new THREE.PointLight(doom ? 0x4dff5e : 0xff9a3c, 0, 3.4, 1.5);
      l.position.copy(d.p).add(new V3(0, d.r * 0.6, -d.r * 4.5));
      schiff.add(l);
      return l;
    });

    /* ------------------------------------------------------------- Ablauf */
    var zustand = u.duesen.map(function (d, n) { return { jetzt: new V3(), vorher: new V3(), rest: Math.random(), fetz: Math.random(), takt: Math.random(), taktR: Math.random(), funk: Math.random() * 0.5, sa: 0.21 + n * 0.37, aussen: new V3() }; });
    // grober Körper des Rumpfs (Ellipsoid im Schiff): Rauch, der darin steckt, wird ausgeblendet – sonst schneidet ihn das Blech hart ab
    var kasten = new THREE.Box3(), inv = new THREE.Matrix4(), halb = new V3(2, 1, 3.4), mitte = new V3();
    schiff.children.forEach(function (o) { if (o.isMesh && o.geometry.attributes.position.count > 1000) { o.geometry.computeBoundingBox(); kasten.union(o.geometry.boundingBox); } });
    if (!kasten.isEmpty()) { kasten.getSize(halb).multiplyScalar(0.5); kasten.getCenter(mitte); }
    halb.x = Math.min(halb.x, Math.abs(u.duesen[0].p.x) * 0.8);
    function amRumpf(x, y, z) {
      hilf.set(x, y, z).applyMatrix4(inv).sub(mitte);
      return stufig(0.85, 1.2, Math.sqrt(hilf.x * hilf.x / (halb.x * halb.x) + hilf.y * hilf.y / (halb.y * halb.y) + hilf.z * hilf.z / (halb.z * halb.z)));
    }

    // Rauch zwischen Kamera und Schiff wird durchsichtig, sonst liegt er als grauer Schleier über dem ganzen Rumpf.
    // schiffImBild() merkt sich je Bild die Mitte des Schiffs (Tiefe tiefS, quer mx, my); verdeckt() = 0…1
    var ce = camera.matrixWorld.elements, tiefS = 0, mx = 0, my = 0, breit = 1, hoch = 1, lang = 1;
    function schiffImBild() {
      var x = schiff.position.x - ce[12], y = schiff.position.y - ce[13], z = schiff.position.z - ce[14], sk = schiff.scale.x;
      tiefS = x * blick.x + y * blick.y + z * blick.z; mx = x * ce[0] + y * ce[1] + z * ce[2]; my = x * ce[4] + y * ce[5] + z * ce[6];
      breit = (Math.abs(u.duesen[0].p.x) + u.duesen[0].r) * sk; hoch = halb.y * sk; lang = halb.z * sk;
    }
    function verdeckt(x, y, z, gross, tief) {
      if (tief >= tiefS) { return 0; }
      x -= ce[12]; y -= ce[13]; z -= ce[14];
      var f = tiefS / tief, dx = (x * ce[0] + y * ce[1] + z * ce[2]) * f - mx, dy = (x * ce[4] + y * ce[5] + z * ce[6]) * f - my, g = gross * f * 0.6;
      hilf.set(ce[0] * dx + ce[4] * dy, ce[1] * dx + ce[5] * dy, ce[2] * dx + ce[6] * dy);
      var a = hilf.dot(re) / (breit + g), b = hilf.dot(ho) / (hoch + g), c = hilf.dot(aus) / (lang + g);
      return (1 - stufig(0.7, 1.4, Math.sqrt(a * a + b * b + c * c))) * stufig(0, 2.7 * hoch, tiefS - tief);
    }

    var warm = 0, bekannt = false, tempo = new V3(), traege = new V3(), wind = new V3(), quer = new V3(), aus = new V3(), ho = new V3(), re = new V3(), krumm = new V3(), dreh = 0, hilf = new V3(), blick = new V3(), bereit = false, raus = false;

    // Die Bilder in Pausen fertig rechnen (jeder Schritt wenige Millisekunden)
    function fertig() { bereit = true; rauBild.needsUpdate = wolkenBild.needsUpdate = true; }
    (function schritt() {
      if (bereit) { return; }
      if (!daten.offen.length) { fertig(); return; }
      window.setTimeout(function () { if (!bereit && daten.offen.length) { daten.offen.shift()(); } schritt(); }, 60);
    })();

    function leeren() {
      for (i = 0; i < N; i++) { rauch[i * W + 6] = 1; rauch[i * W + 7] = 0; reihe[i] = i; }
      for (i = 0; i < NF; i++) { fetzen[i * FL + 6] = 1; fetzen[i * FL + 7] = 0; }
      for (i = 0; i < F; i++) { funken[i * FW + 6] = 1; funken[i * FW + 7] = 0; }
      raGeo.instanceCount = 0; fuGeo.instanceCount = 0;
      flamme.visible = rauchNetz.visible = funkenNetz.visible = false;
      lampen.forEach(function (l) { l.intensity = 0; });
      bekannt = raus = false; warm = 0; dreh = 0; wind.set(0, 0, 0);
    }
    leeren();

    // freien Platz suchen, sonst das älteste überschreiben
    function platz(liste, zahl, breite) {
      var best = 0, m = -1;
      for (var p = 0; p < zahl; p++) { var f = liste[p * breite + 6] / Math.max(1e-6, liste[p * breite + 7]); if (f > m) { m = f; best = p; if (f >= 1) { break; } } }
      return best * breite;
    }
    function neuesWoelkchen(s, r, laenge, alter, anteil) {   // r = mittleres Maß, laenge = Flammenlänge in der Welt
      var o = platz(rauch, N, W), w = Math.random() * TAU, q = Math.random() * r * 0.7, teil = 0.42 + ((s.taktR += 0.618) % 1) * 0.36, weg = laenge * teil;
      var v = r * (48 + Math.random() * 6), st = r * (1.5 + Math.random() * 3.5), co = Math.cos(w), si = Math.sin(w), gr = 0.75 + Math.random() * 0.5;
      for (var a = 0; a < 3; a++) {
        var ra = re.getComponent(a) * co + ho.getComponent(a) * si, ri = aus.getComponent(a) + (krumm.getComponent(a) - aus.getComponent(a)) * teil;
        rauch[o + a] = s.jetzt.getComponent(a) + (s.vorher.getComponent(a) - s.jetzt.getComponent(a)) * anteil + ri * weg + ra * q;
        rauch[o + 3 + a] = traege.getComponent(a) + ri * v + ra * st + s.aussen.getComponent(a) * r * 2.5;
      }
      rauch[o + 6] = alter; rauch[o + 7] = LEBEN * (0.7 + Math.random() * 0.42) / (1 + Math.min(0.8, dreh * 0.5));   // beim Wenden kürzer: sonst bleibt eine Schlaufe stehen
      rauch[o + 8] = (s.r + r) * 1.15 * gr; rauch[o + 9] = r * 7.4 * gr;
      rauch[o + 10] = Math.random() * TAU; rauch[o + 11] = (Math.random() - 0.5) * 2.4;
      rauch[o + 12] = Math.random(); rauch[o + 13] = 0.7 + Math.random() * 0.3; rauch[o + 14] = 0.84 / (1 + dreh * 0.8);
    }
    function neuerFetzen(s, r, laenge, alter, n) {
      var o = platz(fetzen, NF, FL), w = Math.random() * TAU, q = Math.random() * r * 0.6, st = r * (1.5 + Math.random() * 5), gr = 0.75 + Math.random() * 0.5;
      fetzen[o] = laenge * (0.2 + ((s.takt += 0.618) % 1) * 0.5); fetzen[o + 1] = Math.cos(w) * q; fetzen[o + 2] = Math.sin(w) * q;
      fetzen[o + 3] = r * (34 + Math.random() * 16); fetzen[o + 4] = Math.cos(w) * st; fetzen[o + 5] = Math.sin(w) * st;
      fetzen[o + 6] = alter; fetzen[o + 7] = 0.2 + Math.random() * 0.2; fetzen[o + 8] = s.r * 1.1 * gr; fetzen[o + 9] = r * 3.3 * gr;
      fetzen[o + 10] = Math.random() * TAU; fetzen[o + 11] = Math.random(); fetzen[o + 12] = n;
    }
    function neuerFunke(s, r, laenge) {
      var o = fNaechst * FW; fNaechst = (fNaechst + 1) % F;
      var w = Math.random() * TAU, weg = laenge * (0.15 + Math.random() * 0.5), v = r * (55 + Math.random() * 60), st = r * (5 + Math.pow(Math.random(), 2) * 26), co = Math.cos(w), si = Math.sin(w);
      for (var a = 0; a < 3; a++) {
        var ra = re.getComponent(a) * co + ho.getComponent(a) * si;
        funken[o + a] = s.jetzt.getComponent(a) + aus.getComponent(a) * weg + ra * r * 0.6;
        funken[o + 3 + a] = traege.getComponent(a) + aus.getComponent(a) * v + ra * st;
      }
      funken[o + 6] = 0; funken[o + 7] = 0.25 + Math.random() * 0.6; funken[o + 8] = r * (0.05 + Math.random() * 0.06);
    }

    function setze(z) {
      var dt = Math.min(0.06, Math.max(0, z.dt || 0)), t = z.zeit, sk = schiff.scale.x, me = schiff.matrixWorld.elements, n, o, a;
      // Achsen des Schiffs in der Welt (ohne Streckung): rechts, oben, Ausstoß
      re.set(me[0], me[1], me[2]).normalize(); ho.set(me[4], me[5], me[6]).normalize(); aus.set(-me[8], -me[9], -me[10]).normalize();
      if (!bereit) { while (daten.offen.length) { daten.offen.shift()(); } fertig(); }
      gemeinsam.uAus.value.copy(aus); gemeinsam.uStrahl.value.copy(aus).transformDirection(camera.matrixWorldInverse); gemeinsam.uRe.value.copy(re); gemeinsam.uHo.value.copy(ho); gemeinsam.uZeit.value = t % 1000;
      var streck = schiff.scale.z / sk, sp = Math.min(1, Math.max(0, z.sprung || 0)), schub = Math.min(1, Math.max(0, z.schub === undefined ? 1 : z.schub));

      for (n = 0; n < D; n++) {
        var s = zustand[n], d = u.duesen[n], r = d.r * sk, m = Math.sqrt(d.r * 0.21) * sk;   // m = Maß für Länge und Rauch: breite Düsen geben eine dickere, aber nicht gleich viel längere Flamme
        s.vorher.copy(s.jetzt); s.jetzt.copy(d.p).applyMatrix4(schiff.matrixWorld);
        if (!bekannt) { s.vorher.copy(s.jetzt); }
        s.aussen.copy(re).multiplyScalar(Math.sign(d.p.x));
        // unruhiges Flackern: mehrere Schwingungen, die sich nie wiederholen
        var fl = 0.5 + 0.5 * Math.sin(t * 31.7 + n * 2.1) * Math.sin(t * 17.3 + n * 4.4), fl2 = Math.sin(t * 47 + n * 1.3) * 0.5 + Math.sin(t * 11.1 + n * 3.7) * 0.5;
        var L = (15.5 + 1.8 * fl2) * m / r * (0.55 + 0.45 * schub) * (1 + 0.9 * sp) * Math.sqrt(streck), hell = (0.96 + 0.2 * fl) * (0.7 + 0.3 * schub) * (1 + 0.25 * sp);
        gemeinsam.uOrt.value[n].set(s.jetzt.x, s.jetzt.y, s.jetzt.z, r);
        gemeinsam.uKraft.value[n].set(L, hell, sp, s.sa);
        lampen[n].intensity = 2.6 * hell * (1 + 0.8 * sp) * sk / 0.55;
        s.L = L; s.r = r; s.m = m;
      }
      // In Kurven hinkt der Strahl hinten nach (krumm); dreh = wie schnell das Schiff gerade schwenkt (Bogenmaß je Sekunde)
      if (!bekannt) { krumm.copy(aus); }
      krumm.lerp(aus, 1 - Math.exp(-14 * dt)).normalize(); dreh = krumm.angleTo(aus) * 14;
      // Tempo des Schiffs (für den Rauch); beim Sprung rast es: dann kein Rauch und keine Funken
      if (bekannt && dt > 0) { tempo.subVectors(zustand[0].jetzt, zustand[0].vorher).divideScalar(dt); } else { tempo.set(0, 0, 0); }
      var v = tempo.length(), ruhig = 1 - stufig(18, 42, v);
      traege.copy(tempo); if (v > 7) { traege.multiplyScalar(7 / v); }
      // Der Rauch wird längs des Strahls halb mitgezogen (sonst reißt die Fahne ab), quer dazu fast ganz
      // (nur im ruhigen Flug, nicht beim Sprung)
      quer.copy(aus).multiplyScalar(tempo.dot(aus));
      hilf.copy(tempo).multiplyScalar(0.9).addScaledVector(quer, -0.4).multiplyScalar(ruhig); wind.lerp(hilf, 1 - Math.exp(-3 * dt));
      // Zeigt das Heck zu uns (vor dem Absprung), bläst es den Rauch zur Kamera: dann weniger davon
      hilf.subVectors(camera.position, schiff.position).normalize();
      var heck = stufig(0.72, 0.97, aus.dot(hilf)), weg;
      raus = sp > 0 && (raus || warm > 0.5); weg = raus ? stufig(0.02, 0.35, sp) : 0;   // weg = 0…1, sobald das Schiff abspringt
      if (bekannt && dt > 0) {
        for (n = 0; n < D; n++) {
          s = zustand[n];
          var rate = RATE * ruhig * stufig(0, 0.4, warm) * (0.35 + 0.65 * schub) * (1 + Math.min(1.4, dreh * 0.8)) * (1 - 0.45 * heck) * (1 - weg), neu = rate * dt;
          s.rest += neu;
          while (s.rest >= 1) { s.rest -= 1; a = neu > 0 ? Math.min(1, s.rest / neu) : 0; neuesWoelkchen(s, s.m, s.L * s.r, a * dt, a); }
          s.fetz += neu = FRATE * dt;
          while (s.fetz >= 1) { s.fetz -= 1; a = neu > 0 ? Math.min(1, s.fetz / neu) : 0; neuerFetzen(s, s.m, s.L * s.r, a * dt, n); }
          s.funk += F / D * 1.1 * ruhig * dt * (0.4 + 0.6 * schub);
          while (s.funk >= 1) { s.funk -= 1; neuerFunke(s, s.m, s.L * s.r); }
        }
      }
      bekannt = true; warm = sp > 0 && ruhig < 0.9 ? 0 : warm + dt;   // warm = Sekunden seit der Ankunft

      // Rauch bewegen
      camera.getWorldDirection(blick);
      var brems = Math.exp(-2.2 * dt), zug = 1 - brems, roll = Math.exp(-0.9 * dt), zahl = 0, r0 = zustand[0].m, wirbel = r0 * 11 * dt, altern = dt * (1 + 4 * sp + 0.6 * Math.min(1, dreh)), stoss = r0 * 150 * dt * weg;   // in der Kurve und vor allem beim Absprung verweht der Rauch schneller; beim Absprung wird er auch zur Seite gedrückt
      for (i = 0; i < N; i++) {
        o = i * W;
        if (rauch[o + 6] >= rauch[o + 7]) { tiefe[i] = -1e9; continue; }
        rauch[o + 6] += altern;
        var x = rauch[o], y = rauch[o + 1], zz = rauch[o + 2], ph = rauch[o + 12] * 1.5;
        // weiche Wirbel, die vom Ort abhängen: benachbarte Wölkchen drehen gemeinsam ein
        rauch[o + 3] = rauch[o + 3] * brems + wind.x * zug + (Math.sin(y * 2.3 + t * 1.1 + ph) + Math.cos(zz * 1.7 - t * 0.7)) * wirbel;
        rauch[o + 4] = rauch[o + 4] * brems + wind.y * zug + (Math.sin(zz * 2.1 - t * 0.9 + ph) + Math.cos(x * 1.9 + t * 0.8)) * wirbel;
        rauch[o + 5] = rauch[o + 5] * brems + wind.z * zug + (Math.sin(x * 2.2 + t * 1.2 + ph) + Math.cos(y * 1.8 + t * 0.6)) * wirbel;
        if (stoss > 0) {
          hilf.set(x, y, zz).sub(schiff.position); hilf.addScaledVector(aus, -hilf.dot(aus)); var sl = stoss / Math.max(0.2, hilf.length());
          rauch[o + 3] += hilf.x * sl; rauch[o + 4] += hilf.y * sl; rauch[o + 5] += hilf.z * sl;
        }
        rauch[o] = x + rauch[o + 3] * dt; rauch[o + 1] = y + rauch[o + 4] * dt; rauch[o + 2] = zz + rauch[o + 5] * dt;
        rauch[o + 11] *= roll; rauch[o + 10] += rauch[o + 11] * dt;
        tiefe[i] = (rauch[o] - camera.position.x) * blick.x + (rauch[o + 1] - camera.position.y) * blick.y + (rauch[o + 2] - camera.position.z) * blick.z;
      }
      // von hinten nach vorne ordnen (fast sortiert, deshalb Einfügen)
      for (i = 1; i < N; i++) {
        var w = reihe[i], tw = tiefe[w]; k = i - 1;
        while (k >= 0 && tiefe[reihe[k]] < tw) { reihe[k + 1] = reihe[k]; k--; }
        reihe[k + 1] = w;
      }
      var A = raGeo.attributes.iOrt.array, B = raGeo.attributes.iForm.array, C = raGeo.attributes.iGlut.array;
      inv.copy(schiff.matrixWorld).invert();
      schiffImBild();
      for (i = 0; i < N; i++) {
        var e = reihe[i]; if (tiefe[e] < 1) { break; }
        o = e * W;
        var al = rauch[o + 6], q = al / rauch[o + 7]; if (q >= 1) { continue; }
        var gross = rauch[o + 8] + (rauch[o + 9] - rauch[o + 8]) * (1 - Math.exp(-2.1 * al)), j = zahl * 4;
        A[j] = rauch[o]; A[j + 1] = rauch[o + 1]; A[j + 2] = rauch[o + 2]; A[j + 3] = gross;
        B[j] = Math.cos(rauch[o + 10]); B[j + 1] = Math.sin(rauch[o + 10]); B[j + 2] = Math.min(3, (rauch[o + 12] * 4) | 0);
        // Dichte: schnell da, beim Wachsen dünner, weich weg; ganz nah an der Kamera durchsichtig
        B[j + 3] = rauch[o + 13] * stufig(0, 0.09, al) * (1 - stufig(0.45, 1, q)) * (0.85 - 0.35 * q) * stufig(3, 8, tiefe[e]);
        B[j + 3] *= amRumpf(A[j], A[j + 1], A[j + 2]) * (1 - (0.45 + 0.45 * heck) * verdeckt(A[j], A[j + 1], A[j + 2], gross, tiefe[e])) * (1 - 0.7 * weg);
        C[j] = Math.exp(-al * 8) * rauch[o + 14]; C[j + 2] = 0.8 * (1 - stufig(0.1, 0.7, al));   // jung: längs des Strahls gestreckt, damit sich die Wölkchen überlappen
        C[j + 1] = q; C[j + 3] = rauch[o + 12];
        zahl++;
      }
      // Flammenfetzen obenauf, längs im Strahl
      var nachher = 1 - 0.45 * heck;   // von hinten liegen alle Fetzen übereinander: dann schwächer, sonst sieht man die Düse nicht mehr
      for (i = 0; i < NF; i++) {
        o = i * FL; if (fetzen[o + 6] >= fetzen[o + 7]) { continue; }
        fetzen[o + 6] += dt; al = fetzen[o + 6]; q = al / fetzen[o + 7]; if (q >= 1) { continue; }
        fetzen[o] += fetzen[o + 3] * dt; fetzen[o + 1] += fetzen[o + 4] * dt; fetzen[o + 2] += fetzen[o + 5] * dt;
        s = zustand[fetzen[o + 12]]; j = zahl * 4;
        var weit = fetzen[o] * (1 + 0.9 * sp), bieg = Math.min(1.5, weit / (s.r * s.L));
        A[j] = s.jetzt.x + (aus.x + (krumm.x - aus.x) * bieg) * weit + re.x * fetzen[o + 1] + ho.x * fetzen[o + 2];
        A[j + 1] = s.jetzt.y + (aus.y + (krumm.y - aus.y) * bieg) * weit + re.y * fetzen[o + 1] + ho.y * fetzen[o + 2];
        A[j + 2] = s.jetzt.z + (aus.z + (krumm.z - aus.z) * bieg) * weit + re.z * fetzen[o + 1] + ho.z * fetzen[o + 2];
        A[j + 3] = fetzen[o + 8] + (fetzen[o + 9] - fetzen[o + 8]) * (1 - Math.exp(-2.1 * al));
        a = fetzen[o + 10]; B[j] = Math.cos(a); B[j + 1] = Math.sin(a); B[j + 2] = 4 + ((fetzen[o + 11] * 3.99) | 0); B[j + 3] = 1;
        // hinter der Flammenspitze schnell aus: kein einzelner Feuerball in der Luft
        C[j] = nachher * stufig(0, 0.12, q) * (1 - stufig(0.85, 1.25, bieg)); C[j + 1] = q; C[j + 2] = 1.5; C[j + 3] = fetzen[o + 11];
        zahl++;
      }
      raGeo.instanceCount = zahl; rauchNetz.visible = zahl > 0;
      raGeo.attributes.iOrt.needsUpdate = raGeo.attributes.iForm.needsUpdate = raGeo.attributes.iGlut.needsUpdate = true;

      // Funken
      var G = fuGeo.attributes.iOrt.array, H = fuGeo.attributes.iZug.array, zf = 0, fb = Math.exp(-1.6 * dt);
      for (i = 0; i < F; i++) {
        o = i * FW; if (funken[o + 6] >= funken[o + 7]) { continue; }
        funken[o + 6] += dt; q = funken[o + 6] / funken[o + 7]; if (q >= 1) { continue; }
        for (a = 0; a < 3; a++) { funken[o + 3 + a] = funken[o + 3 + a] * fb + (Math.random() - 0.5) * r0 * 60 * dt; funken[o + a] += funken[o + 3 + a] * dt; }
        j = zf * 4;
        G[j] = funken[o]; G[j + 1] = funken[o + 1]; G[j + 2] = funken[o + 2]; G[j + 3] = 0.9 * (1 - q * q) * (0.75 + 0.25 * Math.sin(t * 60 + i * 5));
        H[j] = funken[o + 3] * 0.012; H[j + 1] = funken[o + 4] * 0.012; H[j + 2] = funken[o + 5] * 0.012; H[j + 3] = funken[o + 8];
        zf++;
      }
      raUni.uBlitz.value = weg;
      fuGeo.instanceCount = zf; funkenNetz.visible = zf > 0;
      fuUni.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(300, window.innerHeight) * 0.5;
      fuGeo.attributes.iOrt.needsUpdate = fuGeo.attributes.iZug.needsUpdate = true;
      flamme.visible = schiff.visible && sk > 0.03;   // im Sprung kann das Schiff zur Lichtlinie werden
    }

    return {
      setze: setze,
      leeren: leeren,
      weg: function () {
        [flamme, rauchNetz, funkenNetz].forEach(function (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
        lampen.forEach(function (l) { schiff.remove(l); l.dispose(); });
        alt.forEach(function (o) { o.visible = true; });
        rauBild.dispose(); wolkenBild.dispose();
      }
    };
  }


  /* =============================================================== HYPERRAUM
     baueWarp({ scene, camera, doom, stufe })
       .neu()      – neuer Flug (Zufall neu würfeln)
       .setze({ phase: "rein" | "flug" | "raus", k (0…1 in der Phase), nach (1…0 Nachleuchten im Flug),
                ort (Sprungpunkt), richtung (in die Tiefe), groesse, zeit, dt })
       .leeren()   .weg()
     baueWarp.dicke(phase, k)  – wie dick das Schiff im Sprung ist (0 = nur noch Licht, 1 = ganz da)

     Ablauf herein: ein Lichtpunkt in der Tiefe → Striche und farbiger Dunst schießen aus dem Fluchtpunkt und werden
     schneller → der Punkt wird zur Lichtlinie, aus ihr wächst das Schiff und zieht einen Schweif hinter sich her →
     beim Anhalten ein weicher farbiger Schein hinter dem Schiff und eine aufgerissene Druckwelle → die Striche werden
     kürzer und verglühen.
     Hinaus gespiegelt: Striche bauen sich auf, das Schiff streckt sich zur Lichtlinie, die Linie wird in den
     Fluchtpunkt gezogen; ein kleiner Stern und eine zusammenlaufende Welle bleiben kurz stehen.

     Alles liegt in Bildkoordinaten (Einheit = halbe Bildhöhe) und hängt nur von k und nach ab, nichts wird
     aufsummiert. Die Strichlänge ist Tempo mal Belichtungszeit – darum wachsen und schrumpfen sie von selbst.
     Sieben Farbbündel (je ein Winkel und eine Farbe) färben Striche, Dunst, Schein und Welle gemeinsam.
     Farben werden nur addiert (Alpha bleibt unberührt): kein grauer oder dunkler Schleier über der Seite. */
  var WARP_KOPF = [
    "precision highp float;",
    // Körnung unter einer Farbstufe: große weiche Scheine bekommen keine sichtbaren Ringe
    "float korn(vec2 p, float z){ p += 5.588 * fract(z * 7.31) * 64.; return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }",
    // die Bildmitte (Logo) bleibt frei
    "float mitteFrei(vec2 n){ return smoothstep(.28, .6, length(n * vec2(1., .82))); }",
    "vec3 weich(vec3 c){ return 1. - exp(-c); }",
    // weiches Rauschen 0…1
    "float wurf(vec3 p){ p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    "float rau(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);",
    "  return mix(mix(mix(wurf(i), wurf(i + e.yxx), f.x), mix(wurf(i + e.xyx), wurf(i + e.yyx), f.x), f.y),",
    "             mix(mix(wurf(i + e.xxy), wurf(i + e.yxy), f.x), mix(wurf(i + e.xyy), wurf(i + e.yyy), f.x), f.y), f.z); }"
  ].join("\n");
  // halbe Schiffslänge und Abstand der Triebwerke von der Mitte (Schiffsmaß), dazu Weg und Streckung wie in pose()
  var WARP_FORM = { halb: 3.25, gondel: 2.76 };

  var MARVEL = ["255,48,48", "58,123,255", "255,192,64", "160,80,255", "235,240,255", "255,110,40"];
  var MARVEL_DOOM = ["70,255,150", "190,255,225", "60,200,255", "150,110,255", "235,245,240", "120,255,200"];
  function baueWarp(u) {
    var scene = u.scene, camera = u.camera, doom = !!u.doom, i;
    var N = u.stufe >= 1 ? 520 : 260;
    // Die sieben Bündel rundum: [Farbe, Kraft]. Rot und Gold wirken dunkler als Blau, darum mehr Kraft.
    var PLAN = doom ? [[0, 1.25], [5, 1.05], [0, 1.05], [3, 0.45], [1, 0.75], [0, 1.25], [5, 0.95]] : [[0, 1.55], [1, 1.15], [2, 1.2], [0, 1.4], [3, 1.15], [5, 1.4], [1, 1]];
    var bund = PLAN.map(function (p) {
      var t = (doom ? MARVEL_DOOM : MARVEL)[p[0]].split(",");
      var satt = doom && p[0] !== 3 ? 0.72 : 1;   // Doomsday: Mint noch etwas grüner
      return { w: 0, b: 0.2, f: new V3(t[0] / 255 * p[1] * satt, t[1] / 255 * p[1], t[2] / 255 * p[1] * satt) };
    });
    var eis = doom ? [[0.5, 1, 0.7], [0.8, 1, 0.88], [0.3, 0.95, 0.55]] : [[0.62, 0.8, 1], [0.9, 0.94, 1], [0.45, 0.7, 1]];

    var alle = {   // gemeinsam für alle Teile
      uAsp: { value: 1.78 }, uPx: { value: 2 / 900 }, uKorn: { value: 0 }, uSaat: { value: 0 },
      uBund: { value: bund.map(function () { return new THREE.Vector2(1, 0); }) }, uTon: { value: bund.map(function (b) { return b.f; }) }
    };
    function stoff(uni, vert, frag) {
      Object.keys(alle).forEach(function (k) { uni[k] = alle[k]; });
      return new THREE.ShaderMaterial({
        uniforms: uni, vertexShader: vert, fragmentShader: WARP_KOPF + "\n" + frag,
        transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, toneMapped: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
      });
    }

    /* ------------------------------------------------ Striche (ein Aufruf) */
    var geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    geo.instanceCount = N;
    var aA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);   // Winkel, Abstand von der Achse, Start, Tempo
    var aB = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);   // Länge, Breite (px), Helligkeit, Reichweite
    var aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);   // Farbe, Ausdauer beim Verglühen (+ 2 = vor dem Schiff)
    geo.setAttribute("aA", aA); geo.setAttribute("aB", aB); geo.setAttribute("aC", aC);
    var sUni = {
      uFlucht: { value: new THREE.Vector2() }, uR: { value: 0.6 }, uFluss: { value: 0 }, uTempo: { value: 0 }, uRein: { value: 1 },
      uKraft: { value: 0 }, uGlimm: { value: 0 }, uZeit: { value: 0 }
    };
    var sMat = stoff(sUni, [
      "attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;",
      "uniform vec2 uFlucht; uniform float uR, uFluss, uTempo, uRein, uKraft, uGlimm, uZeit, uAsp, uPx;",
      "varying vec3 vF; varying vec4 vL; varying vec3 vR; varying vec2 vN;",
      "void main(){",
      "  float q = aA.z + uFluss * aA.w, vorn = step(1.5, aC.w), zaeh = aC.w - 2. * vorn;",
      "  gl_Position = vec4(3., 3., 3., 1.);",
      "  vF = vec3(0.); vL = vec4(0., 1., 0., 1.); vR = vec3(0.); vN = vec2(0.);",
      "  if (q <= 0. || q >= 1.) { return; }",
      "  float zK, zE, L = aB.x * uTempo;",                                  // Tiefe von Kopf und Ende
      "  if (uRein > .5) { zK = 1. - .955 * q; zE = zK + L * (.6 + zK); zK = max(.05, zK - .7 * L); } else { zK = .045 + .955 * q; zE = max(.045, zK - L); }",
      "  float r = aA.y * uR, rK = r / zK, rE = r / zE, sg = rK >= rE ? 1. : -1., len = abs(rK - rE), rand = 1.15 * aB.w * uR;",
      "  float w = max(aB.y * uPx * (.55 + .55 * min(1.2, max(rK, rE) / uR)), .6 * uPx), m = w * 4.6, von = -m, bis = len + m;",
      // weiter außen als „rand“ ist ohnehin alles durchsichtig: Fläche dort abschneiden (spart viel Füllarbeit)
      "  if (sg > 0.) { bis = min(bis, rand - rE); } else { von = max(von, rE - rand); }",
      "  if (bis <= von) { return; }",
      "  float x = mix(von, bis, position.x);",
      "  vec2 d = vec2(cos(aA.x), sin(aA.x)), n = vec2(-d.y, d.x);",
      "  vec2 p = uFlucht + d * (rE + sg * x) + n * position.y * m;",
      "  float flack = 1. - uGlimm * (.35 + .35 * sin(uZeit * (17. + 9. * aA.w) + aA.x * 40.));",
      "  float a = aB.z * smoothstep(0., .1, q) * (1. - smoothstep(.93, 1., q)) * (uRein > .5 ? 1. : 1. - smoothstep(.55, 1., q));",
      "  a *= mix(.45, 1., smoothstep(.0, .6, uRein > .5 ? q : 1. - q));",
      "  a *= uKraft * flack * (1. - smoothstep(zaeh, zaeh + .3, uGlimm)) * mix(1., smoothstep(.25, .75, q), min(1., uGlimm * 4.));",
      "  if (a < .002) { return; }",
      "  vF = aC.rgb * a; vL = vec4(x, len, position.y * m, w); vN = vec2(p.x / uAsp, p.y); vR = vec3(sg, rE, aB.w * uR);",
      "  gl_Position = vec4(vN, vorn > .5 ? -.5 : .9996, 1.);",
      "}"
    ].join("\n"), [
      "uniform float uKorn;",
      "varying vec3 vF; varying vec4 vL; varying vec3 vR; varying vec2 vN;",
      "void main(){",
      "  float x = vL.x, len = vL.y, w = vL.w, t = clamp(x / max(len, 1e-5), 0., 1.), sg = vR.x;",
      "  float aus = 1. - smoothstep(.35 * vR.z, 1.15 * vR.z, vR.y + sg * x); aus *= aus;",
      "  float e = max(max(-x, x - len), 0.), lang = clamp(len / (w * 9.), 0., 1.);",
      "  float wb = w * mix(1., mix(.8, 1., t), lang), d2 = (vL.z * vL.z + e * e) / (wb * wb);",
      "  float g = exp(-d2) + .07 * exp(-d2 * .13);",
      // Schweif fällt zum Ende hin weich ab, der Kopf läuft weich aus; Rot läuft etwas voraus, Blau etwas nach
      "  vec3 tt = clamp(t + vec3(1., 0., -1.) * " + (doom ? ".014" : ".045") + ", 0., 1.), I = tt * sqrt(tt) * (1. - smoothstep(vec3(sg > 0. ? .42 : .68), vec3(1.02), tt));",
      "  float kp = (t - (sg > 0. ? .62 : .78)) / .12, kopf = exp(-kp * kp) * (1. - smoothstep(.8, 1., t));",
      "  float hell = max(vF.r, max(vF.g, vF.b));",
      "  vec3 c = mix(vF, vF * I * 1.5 + mix(vF, vec3(hell), .22) * kopf * (sg > 0. ? .8 : .95), lang) * g;",
      "  c = weich(c * aus * mitteFrei(vN));",
      "  gl_FragColor = vec4(max(c + korn(gl_FragCoord.xy, uKorn) / 255., 0.), 0.);",
      "}"
    ].join("\n"));
    var striche = new THREE.Mesh(geo, sMat);

    /* ------------------------------------------------ Flächen: Dunst, Schein, Welle (runde Scheiben), Glanz (Rechteck) */
    var rund = new THREE.CircleGeometry(1.03, 48), eck = new THREE.PlaneGeometry(2, 2);
    // vTon = Farbe der Bündel in dieser Richtung, je Ecke gerechnet und dazwischen weich verlaufend
    var QVERT = [
      "uniform vec2 uOrt, uAus, uDreh, uBund[7]; uniform vec3 uTon[7]; uniform float uAsp, uTief; varying vec2 vP; varying vec2 vN; varying vec3 vTon;",
      "void main(){ vec2 e = position.xy * uAus; vP = e; e = vec2(e.x * uDreh.x - e.y * uDreh.y, e.x * uDreh.y + e.y * uDreh.x);",
      "  vec2 d = e / max(length(e), 1e-5); vec3 s = vec3(0.); float g = 1e-4;",
      "  for (int i = 0; i < 7; i++) { float w = exp(15. * (dot(d, uBund[i]) - 1.)); s += uTon[i] * w; g += w; }",
      "  vTon = s / g; e += uOrt; vN = vec2(e.x / uAsp, e.y); gl_Position = vec4(vN, uTief, 1.); }"
    ].join("\n");
    function flaeche(form, tief, uni, frag, ordnung) {
      uni.uOrt = { value: new THREE.Vector2() }; uni.uAus = { value: new THREE.Vector2(1, 1) }; uni.uDreh = { value: new THREE.Vector2(1, 0) };
      uni.uTief = { value: tief };
      var m = new THREE.Mesh(form, stoff(uni, QVERT, "uniform float uKorn, uPx, uSaat; varying vec2 vP; varying vec2 vN; varying vec3 vTon;\n" + frag));
      m.renderOrder = ordnung;
      return m;
    }
    var ENDE = "gl_FragColor = vec4(max(c + korn(gl_FragCoord.xy, uKorn) / 255., 0.), 0.); }";
    var HELL = doom ? "vec3(.8, 1.12, .92)" : "vec3(1., 1.02, 1.12)";   // Farbe des hellsten Lichts

    // waagrechter Glanz: sehr flach, nach außen farbig auslaufend
    var GLANZ = "float lx = abs(vP.x) / uR, ly = abs(vP.y) / (uPx * 1.2 + uR * .004); c += uLinse * exp(-lx * " + (doom ? "vec3(6., 3.4, 5.)" : "vec3(3.9, 5.4, 3.4)") + ") * (exp(-ly * ly * .5) + .16 * exp(-ly * .3));";

    // Farbiger Dunst: weiche, lang gezogene Schwaden, die am Fluchtpunkt beginnen und nach außen (oder hinein) strömen
    var dunst = flaeche(rund, 0.9997, { uR: { value: 1 }, uLauf: { value: 0 }, uDunst: { value: 0 }, uTor: { value: 0 } }, [
      "uniform float uR, uLauf, uDunst, uTor;",
      "void main(){",
      "  float r = length(vP) / uR; vec2 d = vP / max(length(vP), 1e-5); float t = log(r + .03);",
      "  float grob = rau(vec3(d * 2.3 + uSaat, t * .9 - uLauf)), fein = rau(vec3(d * 12. - uSaat, t * .7 - uLauf * 1.3)), faser = rau(vec3(d * 34. + uSaat, t * .8 - uLauf * 1.6));",
      "  float f = smoothstep(.15, .95, grob) * (.2 + 1.1 * fein * (.45 + .9 * faser));",
      // die Schwaden reichen verschieden weit, damit außen kein Kreis zu sehen ist
      "  float r2 = r * (.85 + .7 * rau(vec3(d * 6. - uSaat, 7.))), form = smoothstep(.0, .26, r) * (1. - smoothstep(.12, 1., r2)); form *= form * (1. - smoothstep(.6, 1., r));",
      "  vec3 c = vTon * f * form * uDunst;",
      // Licht, das aus der offenen Stelle in der Tiefe fällt
      "  c += uTor * (exp(-r * 130.) * 2.6 * " + HELL + " + .6 * exp(-r * 13.) * vTon) * (1. - smoothstep(.5, 1., r));",
      "  c = weich(c) * mitteFrei(vN);", "  " + ENDE
    ].join("\n"), 0);

    // Schein hinter dem Schiff: kleiner heller Kern, nach außen in den Farben der Bündel, ungleichmäßige Strahlen
    var schein = flaeche(rund, 0.9995, { uR: { value: 1 }, uSchein: { value: 0 }, uLinse: { value: 0 } }, [
      "uniform float uR, uSchein, uLinse;",
      "void main(){",
      "  float r = length(vP) / uR; vec2 d = vP / max(length(vP), 1e-5); float fen = max(0., 1. - r * r); fen *= fen;",
      "  float st = rau(vec3(d * 4.5 + uSaat * 2., 1.)) * .65 + rau(vec3(d * 15. - uSaat, r * 1.5)) * .5;",
      "  vec3 c = " + HELL + " * exp(-r * 15.) * 1.1 + vTon * (exp(-r * 4.4) * .95 * mix(1., st * st * 2.6, smoothstep(.02, .3, r)));",
      "  c *= uSchein;",
      GLANZ,
      "  c = weich(c * fen) * mitteFrei(vN);", "  " + ENDE
    ].join("\n"), 1);

    // Welle: dünner Ring, aufgerissen und verbeult – nur einzelne Bogenstücke, Farben leicht versetzt
    var welle = flaeche(rund, 0.9994, { uRad: { value: 0.1 }, uDick: { value: 0.01 }, uWelle: { value: 0 } }, [
      "uniform float uRad, uDick, uWelle;",
      "void main(){",
      "  vec2 q = vP * vec2(1.22, 1.); float l = length(q); vec2 d = q / max(l, 1e-5);",
      "  float n1 = rau(vec3(d * 1.9 + uSaat, 2.)), n2 = rau(vec3(d * 7. - uSaat, uRad * 5.));",
      "  float r = l * (1. + .16 * (n1 - .5) + .02 * (n2 - .5)), w = uDick * (.5 + .9 * n2);",
      "  vec3 a = (r - uRad * " + (doom ? "vec3(1.004, 1., .996)" : "vec3(1.012, 1., .988)") + ") / w;",
      "  vec3 linie = mix(exp(a * .3), exp(-a * a), step(0., a)) * .3 + exp(-a * a) * .8;",   // innen läuft sie weich aus
      "  float bogen = rau(vec3(d * 1.3 + uSaat * 1.7, 5.)); bogen = (.05 + smoothstep(.32, .8, bogen)) * (.35 + .9 * n2) * (.4 + .9 * rau(vec3(d * 19. + uSaat, uRad * 9.)));",
      "  vec3 c = weich(linie * (vTon * .9 + .12) * bogen * uWelle) * mitteFrei(vN);", "  " + ENDE
    ].join("\n"), 2);

    // Vor dem Schiff: der Lichtpunkt in der Tiefe, die Lichtlinie, zu der das Schiff wird, und sein waagrechter Glanz
    var glanz = flaeche(eck, -0.6, { uR: { value: 1 }, uPunkt: { value: 0 }, uLinse: { value: 0 }, uKern: { value: 0 }, uAchse: { value: new THREE.Vector2(1, 0) }, uMass: { value: new THREE.Vector2(0.1, 0.01) } }, [
      "uniform float uR, uPunkt, uLinse, uKern; uniform vec2 uAchse, uMass;",
      "void main(){",
      "  vec2 b = abs(vP); float r = length(vP), fen = max(0., 1. - b.x / uR); fen *= fen;",
      // Punkt mit kurzen Zacken
      "  float p = exp(-r * r / 1.1e-4) * 1.7 + .5 * exp(-r * 38.) + .16 * exp(-r * 11.);",
      "  float zack = exp(-b.y * 26.) * exp(-b.x / (uPx * 1.3)) * .55 + exp(-b.x * 20.) * exp(-b.y / (uPx * 1.3)) * .8;",
      "  vec3 c = uPunkt * " + HELL + " * (p + zack);",
      // Lichtlinie längs der Flugrichtung
      "  vec2 l = vec2(dot(vP, uAchse), dot(vP, vec2(-uAchse.y, uAchse.x))) / uMass; float g = l.x * l.x;",
      "  float dl = exp(-g * g) * exp(-l.y * l.y) * 1.8 + .35 * exp(-g - abs(l.y) * .55);",
      "  c += uKern * dl * " + HELL + ";",
      GLANZ,
      "  c = weich(c) * fen * (1. - smoothstep(.55, 1., b.y / (uR * .5))) * smoothstep(-.02, .25, mitteFrei(vN));", "  " + ENDE
    ].join("\n"), 6);

    // Schweif: drei Lichtlinien zwischen Fluchtpunkt und Schiff (Rumpf und beide Triebwerke), ein Aufruf
    var wGeo = new THREE.BufferGeometry(), wPos = [], wIdx = [];
    for (i = 0; i < 3; i++) { wPos.push(0, -1, i, 1, -1, i, 0, 1, i, 1, 1, i); wIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }
    wGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(wPos), 3)); wGeo.setIndex(wIdx);
    var wUni = {
      uKopf: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] }, uEnde: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
      uLinie: { value: (doom ? [[0.25, 1, 0.5], [0.75, 1, 0.88], [0.35, 1, 0.7]] : [[1.3, 0.22, 0.2], [1, 0.9, 0.85], [0.25, 0.5, 1.15]]).map(function (c) { return new V3(c[0], c[1], c[2]); }) },
      uW: { value: 0.01 }, uStark: { value: 0 }, uVoll: { value: 0 }
    };
    var schweif = new THREE.Mesh(wGeo, stoff(wUni, [
      "uniform vec2 uKopf[3]; uniform vec2 uEnde[3]; uniform vec3 uLinie[3]; uniform float uW, uAsp; varying vec3 vF; varying vec3 vS; varying vec2 vN;",
      "void main(){",
      "  int i = int(position.z + .5); vec2 a = uEnde[i], b = uKopf[i], d = b - a; float len = max(length(d), 1e-5); d /= len;",
      "  float m = uW * 3.2, x = mix(-m, len + m, position.x); vec2 p = a + d * x + vec2(-d.y, d.x) * position.y * m;",
      "  vF = uLinie[i]; vS = vec3(x, position.y * m, len); vN = vec2(p.x / uAsp, p.y); gl_Position = vec4(vN, .9993, 1.); }"
    ].join("\n"), [
      "uniform float uKorn, uPx, uStark, uVoll, uW; varying vec3 vF; varying vec3 vS; varying vec2 vN;",
      "void main(){",
      "  float t = clamp(vS.x / vS.z, 0., 1.), e = max(max(-vS.x, vS.x - vS.z), 0.), d2 = vS.y * vS.y + e * e;",
      "  float nah = mix(t, 1. - t, uVoll), wk = max(uW * mix(.06, .3, nah), uPx * .8), ws = uW * mix(.3, 1., nah), kern = exp(-d2 / (wk * wk)), saum = exp(-d2 / (ws * ws));",   // zum Fluchtpunkt hin dünner
      "  vec3 c = weich((mix(vF, vec3(1.), .5) * kern * 1.5 + vF * saum * .6) * mix(t * t, smoothstep(0., .25, t) * (1. - .55 * t), uVoll) * uStark) * mitteFrei(vN);",
      "  " + ENDE
    ].join("\n")));
    schweif.renderOrder = 3;

    var teile = [dunst, striche, schein, welle, schweif, glanz];
    teile.forEach(function (m) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; scene.add(m); });
    // echte Bildgröße für Strichbreiten in Bildpunkten
    var bild = new THREE.Vector2();
    striche.onBeforeRender = function (r) { r.getDrawingBufferSize(bild); alle.uPx.value = 2 / Math.max(1, bild.y); };

    // Licht auf dem Schiff während des Sprungs (immer in der Szene, sonst müssten die Shader neu gebaut werden)
    var lampe = new THREE.PointLight(doom ? 0x9dffc8 : 0xd6ccff, 0, 0, 1.6);
    scene.add(lampe);

    /* ------------------------------------------------ Tempo der Striche: Kurve und aufsummierter Weg
       Herein läuft x über die Ankunft (1) hinaus bis X_ENDE, das Abbremsen reicht ins Nachglühen. */
    var X_ENDE = 1.8, STUFEN = 96, wegRein = new Float32Array(STUFEN + 1), wegRaus = new Float32Array(STUFEN + 1);
    function tempoRein(x) { return 0.04 + 1.15 * stufig(0.02, 0.42, x) * (1 - 0.93 * stufig(0.62, 1.22, x)); }
    function tempoRaus(k) { return 0.04 + Math.pow(stufig(0, 0.5, k), 1.4); }
    [[wegRein, tempoRein, X_ENDE], [wegRaus, tempoRaus, 1]].forEach(function (p) {
      for (var j = 1; j <= STUFEN; j++) { p[0][j] = p[0][j - 1] + p[1]((j - 0.5) / STUFEN * p[2]) / STUFEN * p[2]; }
    });
    function lese(t, k) { var x = Math.min(1, Math.max(0, k)) * STUFEN, j = Math.min(STUFEN - 1, Math.floor(x)); return t[j] + (t[j + 1] - t[j]) * (x - j); }
    var W_REIN = 3.6 / wegRein[STUFEN], W_RAUS = 2.4 / wegRaus[STUFEN];

    var startRein = new Float32Array(N), startRaus = new Float32Array(N), rein = true;
    function zu(a, b) { return a + Math.random() * (b - a); }
    function neu() {
      // Die Winkel häufen sich in den farbigen Bündeln, dazwischen feine weiß-blaue Striche
      var j, o, b, dreh = Math.random() * TAU, sinn = Math.random() < 0.5 ? 1 : -1;
      for (j = 0; j < 7; j++) {
        b = bund[j]; b.w = dreh + sinn * (j + zu(-0.3, 0.3)) / 7 * TAU; b.b = zu(0.12, 0.32);
        alle.uBund.value[j].set(Math.cos(b.w), Math.sin(b.w));
      }
      for (j = 0; j < N; j++) {
        o = j * 4; b = bund[(Math.random() * 7) | 0];
        var farbig = Math.random() < 0.66, gross = Math.random() < 0.08, e = eis[(Math.random() * 3) | 0];
        aA.array[o] = farbig || Math.random() < 0.35 ? b.w + (Math.random() + Math.random() - 1) * b.b * 2.2 : Math.random() * TAU;
        aA.array[o + 1] = 0.03 + 0.15 * Math.pow(Math.random(), 1.3);
        aA.array[o + 3] = zu(0.75, 1.25);
        startRein[j] = 0.25 - 3.1 * Math.random();
        startRaus[j] = zu(-1.05, 0.8);
        aB.array[o] = (0.08 + 0.75 * Math.pow(Math.random(), 1.5)) * (gross ? 1.2 : 1);
        aB.array[o + 1] = gross ? zu(1.05, 1.5) : zu(0.5, 0.95);
        aB.array[o + 2] = (gross ? zu(0.8, 1.2) : 0.14 + 0.7 * Math.pow(Math.random(), 1.9)) * (farbig ? 1.5 : 1);
        aB.array[o + 3] = zu(0.55, 1.2);
        aC.array[o] = farbig ? b.f.x : e[0]; aC.array[o + 1] = farbig ? b.f.y : e[1]; aC.array[o + 2] = farbig ? b.f.z : e[2];
        aC.array[o + 3] = Math.random() < 0.12 ? 2 : 0.02 + 0.7 * Math.pow(Math.random(), 2.2);
      }
      aB.needsUpdate = true; aC.needsUpdate = true;
      alle.uSaat.value = Math.random() * 40;
      setzeStart(true, true);
    }
    // Startwerte für herein oder hinaus (wechselt nur einmal je Flug)
    function setzeStart(r, immer) {
      if (rein === r && !immer) { return; }
      rein = r;
      for (var j = 0; j < N; j++) { aA.array[j * 4 + 2] = r ? startRein[j] : startRaus[j]; }
      aA.needsUpdate = true;
    }
    neu();

    /* ------------------------------------------------ Bildkoordinaten */
    var h1 = new V3(), h2 = new V3(), quer = new V3(), tan = 0.325;
    var s0 = new THREE.Vector2(), sF = new THREE.Vector2(), sS = new THREE.Vector2(), sN = new THREE.Vector2(), sH = new THREE.Vector2(), sL = new THREE.Vector2(), sA = new THREE.Vector2();
    function insBild(p, aus) {
      h1.copy(p).applyMatrix4(camera.matrixWorldInverse);
      var z = Math.max(0.01, -h1.z) * tan;
      return aus.set(h1.x / z, h1.y / z);
    }
    // Punkt „tief“ hinter dem Sprungpunkt
    function hinter(z, tief, aus) { return insBild(h2.copy(z.richtung).multiplyScalar(tief).add(z.ort), aus); }
    function aus() { for (var j = 0; j < teile.length; j++) { teile[j].visible = false; } lampe.intensity = 0; }
    function glocke(x, m, b) { var d = (x - m) / b; return Math.exp(-d * d); }

    function setze(z) {
      var hin = z.phase === "raus", flug = z.phase === "flug", k = flug ? 1 : z.k, g = flug ? 1 - z.nach : 0, i;   // g = Nachglühen 0…1
      if (flug && z.nach <= 0) { if (striche.visible) { aus(); } return; }
      setzeStart(!hin);
      tan = Math.tan(camera.fov * Math.PI / 360);
      var asp = camera.aspect, x = k + g * (X_ENDE - 1), gr = z.groesse;   // x läuft über die Ankunft hinaus weiter
      alle.uAsp.value = asp; alle.uKorn.value = (z.zeit * 60) % 61;

      // Sprungpunkt, Fluchtpunkt, Schiff (Mitte, Nase, Heck) im Bild; Weg und Streckung wie in pose()
      var weg = hin ? 320 * Math.pow(k, 2.6) : 260 * Math.pow(1 - k, 3), dehn = hin ? 6 * k * k : 4 * (1 - k) * (1 - k), dicke = baueWarp.dicke(z.phase, k);
      insBild(z.ort, s0);
      hinter(z, 3000, sF); sF.set(Math.max(-0.95 * asp, Math.min(0.95 * asp, sF.x)), Math.max(-0.92, Math.min(0.92, sF.y)));
      hinter(z, weg + 3.5 * gr * dehn, sS);
      hinter(z, weg - WARP_FORM.halb * gr, sN);
      hinter(z, weg + gr * (3.5 * dehn + WARP_FORM.halb * (1 + dehn)), sH);
      var dist = h1.copy(z.ort).sub(camera.position).length(), G = gr * WARP_FORM.halb / (dist * tan), Gk = gr * WARP_FORM.halb / ((dist + weg) * tan);   // halbe Schiffslänge im Bild: am Sprungpunkt, jetzt
      var R = 0.62 * Math.pow(G / 0.2, 0.35) * Math.min(1, Math.max(0.5, asp / 1.4));
      // Ort des Lichts: der Punkt in der Tiefe, dann das Schiff (hinaus umgekehrt)
      sL.copy(sF).lerp(sS, hin ? 1 - stufig(0.46, 0.68, k) : stufig(0.02, 0.24, k));

      // Striche und Dunst
      var tempo = hin ? tempoRaus(k) : tempoRein(x), fluss = hin ? lese(wegRaus, k) * W_RAUS : lese(wegRein, x / X_ENDE) * W_REIN;
      sUni.uFlucht.value.copy(sF); sUni.uR.value = R; sUni.uRein.value = hin ? 0 : 1; sUni.uFluss.value = fluss; sUni.uTempo.value = tempo; sUni.uZeit.value = z.zeit;
      sUni.uKraft.value = hin ? stufig(0, 0.28, k) * 1.25 * (1 - stufig(0.72, 0.96, k)) : stufig(0.04, 0.25, k) * 1.5 * (1 - stufig(0.35, 1, g));
      sUni.uGlimm.value = hin ? 0 : g;
      striche.visible = true;
      var D = dunst.material.uniforms;
      var Rd = R * (hin ? 1.35 : 0.3 + 1.1 * stufig(0.12, 0.8, k));   // herein reißt der Raum am Fluchtpunkt auf
      D.uOrt.value.copy(sF); D.uR.value = Rd; D.uAus.value.set(Rd, Rd); D.uLauf.value = hin ? -fluss * 0.7 : fluss * 0.7;
      D.uDunst.value = 1.6 * (hin ? stufig(0.05, 0.42, k) * (1 - stufig(0.45, 0.74, k)) : stufig(0.16, 0.7, k) * (1 - stufig(0.74, 1.15, x)));
      D.uTor.value = hin ? 0 : stufig(0.12, 0.34, k) * (1 - stufig(0.28, 0.64, x));
      dunst.visible = D.uDunst.value > 0.004 || D.uTor.value > 0.004;

      // Schein: genau eine weiche Spitze je Sprung
      var gip = hin ? glocke(k, 0.44, k < 0.44 ? 0.18 : 0.15) : (x < 0.82 ? glocke(x, 0.82, 0.22) : 1 / (1 + Math.pow((x - 0.82) / 0.2, 2)) * (1 - stufig(1.0, 1.55, x)));
      var S = schein.material.uniforms;
      S.uOrt.value.copy(sL); S.uR.value = R * 1.15; S.uAus.value.set(R * 1.15, R * 1.15); S.uSchein.value = (hin ? 0.8 : 1.35) * gip; S.uLinse.value = 1.5 * gip;
      schein.visible = gip > 0.004;

      // vor dem Schiff: Punkt in der Tiefe mit Glanz, Lichtlinie
      var punkt = hin ? stufig(0.52, 0.68, k) * (1 - stufig(0.76, 1, k)) : stufig(0, 0.1, k) * (1 - stufig(0.2, 0.46, k));
      var kern = hin ? stufig(0.24, 0.44, k) * (1 - stufig(0.52, 0.7, k)) : stufig(0.08, 0.26, k) * (1 - stufig(0.3, 0.62, k));
      var V = glanz.material.uniforms, lx = sH.x - sN.x, ly = sH.y - sN.y, ll = Math.sqrt(lx * lx + ly * ly);
      V.uOrt.value.copy(sL); V.uR.value = R * 1.3; V.uAus.value.set(R * 1.3, R * 0.65);
      V.uPunkt.value = punkt; V.uKern.value = kern; V.uLinse.value = 0.35 * punkt;
      if (ll > 1e-4) { V.uAchse.value.set(lx / ll, ly / ll); }
      V.uMass.value.set(Math.max(0.012, ll * 0.55), Math.max(0.005, Gk * 0.3 * Math.max(0.2, dicke)));
      glanz.visible = V.uLinse.value > 0.004 || kern > 0.004;

      // Welle: läuft beim Anhalten vom Schiff nach außen, beim Wegspringen am Fluchtpunkt zusammen
      var rk = hin ? (k - 0.5) / 0.4 : (x - 0.8) / 0.34, Q = welle.material.uniforms;
      welle.visible = rk > 0 && rk < 1;
      if (welle.visible) {
        var rad = hin ? R * 0.3 * Math.pow(1 - rk, 1.6) + 0.004 : R * (0.15 + 0.42 * (1 - Math.pow(1 - rk, 2)));
        Q.uOrt.value.copy(hin ? sF : s0); Q.uRad.value = rad; Q.uDick.value = hin ? 0.003 + 0.006 * (1 - rk) : 0.005 + 0.014 * rk;
        if (ll > 1e-4) { Q.uDreh.value.copy(V.uAchse.value); }
        Q.uAus.value.set(rad * 1.25 + 0.06, rad * 1.25 + 0.06);
        Q.uWelle.value = hin ? 0.9 * Math.sin(Math.PI * Math.min(1, rk * 1.1)) : 1.9 * stufig(0, 0.16, rk) * Math.pow(1 - rk, 1.8);
      }

      // Schweif: herein bleiben die Linien hinter dem Schiff zurück und ziehen sich nach dem Anhalten in das Heck zusammen,
      // hinaus spannen sie sich zum Fluchtpunkt und werden hineingezogen
      var a0 = hin ? stufig(0.46, 0.68, k) : stufig(0.72, 1.15, x);
      wUni.uStark.value = hin ? (0.65 + 0.25 * dicke) * stufig(0.14, 0.42, k) * (1 - stufig(0.56, 0.7, k)) : 1.1 * stufig(0.2, 0.5, k) * (1 - stufig(0.86, 1.18, x));
      schweif.visible = wUni.uStark.value > 0.004;
      if (schweif.visible) {
        quer.set(-z.richtung.z, 0, z.richtung.x).normalize().multiplyScalar(WARP_FORM.gondel * gr * dicke);
        for (i = 0; i < 3; i++) {
          insBild(h2.copy(z.richtung).multiplyScalar(weg).add(z.ort).addScaledVector(quer, i - 1), sA);   // Rumpf und Triebwerke jetzt
          var K = wUni.uKopf.value[i], E = wUni.uEnde.value[i];
          if (hin) { K.copy(sF); E.copy(sA).lerp(sF, a0); } else { K.copy(sA); E.copy(sF).lerp(sA, a0); }
        }
        wUni.uVoll.value = hin ? 1 : 0; wUni.uW.value = Math.min(0.026, Math.max(0.011, G * 0.14)) * (hin ? 0.45 + 0.55 * dicke : 1);
      }

      // Licht auf dem Schiff: steht hinter ihm, etwas darüber
      lampe.position.copy(z.richtung).multiplyScalar(weg + 2.2 * gr).add(z.ort); lampe.position.y += 2.6 * gr;
      lampe.intensity = 14 * gip * gr;
    }

    return {
      neu: neu,
      setze: setze,
      leeren: aus,
      weg: function () {
        teile.forEach(function (m) { scene.remove(m); m.material.dispose(); });
        scene.remove(lampe); if (lampe.dispose) { lampe.dispose(); }
        geo.dispose(); rund.dispose(); eck.dispose(); wGeo.dispose();
      }
    };
  }
  baueWarp.dicke = function (phase, k) { return phase === "raus" ? 1 - stufig(0.3, 0.53, k) : (phase === "rein" ? stufig(0.16, 0.5, k) : 1); };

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
    // Shader schon jetzt übersetzen lassen (im Hintergrund), damit der erste Flug nicht stockt
    function vorbereiten() { try { renderer.compile(scene, camera); renderer.getContext().flush(); } catch (e) { /* egal */ } }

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

    /* Der Flug (23.12.2026 neu): Die Nase zeigt IMMER genau in Flugrichtung, das Feuer schiebt also wirklich nach vorn.
       Es ist EINE durchgehende Bahn: geradeaus aus dem Sprung auf uns zu (bremsend, wenig Schub), eine Kurve, dann
       geradeaus mit vollem Schub wieder in die Tiefe und in den Sprung. Auch während der Sprünge gleitet das Schiff auf
       dieser Bahn weiter, es bleibt nie stehen und dreht sich nie auf der Stelle.
       Die Bahn liegt in einer Ebene (nach vorn = her, Kurve nach = quer, oben = auf), die so gekippt ist, dass man
       von schräg oben auf die Oberseite mit dem Glasstreifen schaut. Danach wird sie als Ganzes so verschoben, dass
       sie im äußeren Drittel des Bilds bleibt (ZONE) und nie vor dem Logo liegt.
         tief = Abstand der Kurve von der Kamera, kurve = kleinster Kurvenradius, an/ab = gerade Strecken davor/danach */
    var ARTEN = {
      rand: { tief: [26, 29], kurve: [3.0, 3.4], an: [10, 13], ab: [14, 18], gewicht: 0.45 },
      nah:  { tief: [21, 23], kurve: [2.5, 2.8], an: [10, 13], ab: [15, 19], gewicht: 0.25 },
      fern: { tief: [33, 38], kurve: [3.8, 4.5], an: [10, 13], ab: [14, 18], gewicht: 0.15 },
      hoch: { tief: [27, 30], kurve: [3.2, 3.7], an: [9, 11], ab: [14, 17], gewicht: 0.15, steil: true }
    };
    var ZONE = { innen: 0.48, aussen: 0.92, unten: [-0.68, -0.52] };
    function zufallsArt() {
      var x = Math.random(), s = 0, k;
      for (k in ARTEN) { s += ARTEN[k].gewicht; if (x < s) { return k; } }
      return "rand";
    }

    var T_AN = 0.9, T_AB = 0.95, T_NACH = 0.75;   // Sekunden: Sprung herein, Sprung hinaus, Nachleuchten
    var flug = null, aktiv = false, an = true, raf = 0, letzte = 0, zeit = 0, timer = 0;
    var tor = L && L.tor ? L.tor(L.cfg.fps || 60) : null;
    var BAHN_N = 200;

    function neuerFlug(art) {
      groesse();
      var a = ARTEN[art] ? art : zufallsArt(), w = ARTEN[a], f = { art: a, zeit: 0, skala: rn(0.42, 0.5), wob: Math.random() * TAU }, i;
      var seite = vz();
      // Fluchtpunkt der Sprünge im Bild (dorther kommt es, dorthin geht es): außen oben. Gewendet wird unten im Bild:
      // je weiter beides auseinander liegt, desto mehr sieht man von der Oberseite.
      var flucht = P(seite * rn(0.7, 0.82), rn(0.74, 0.84), 1).normalize();
      var her = flucht.clone().negate();
      // auf = Richtung, aus der man am meisten von der Oberseite sieht; dann ist die Ebene noch etwas gekippt,
      // damit die Kurve im Bild auch hoch oder runter geht
      var zurKam = P(seite * 0.66, -0.5, 1).normalize().negate();
      var auf = zurKam.addScaledVector(her, -zurKam.dot(her)).normalize();
      auf.applyAxisAngle(her, vz() * (w.steil ? rn(0.5, 0.7) : rn(0.1, 0.4)));
      var quer = new V3().crossVectors(auf, her).multiplyScalar(vz());
      var weit = Math.PI + rn(-0.1, 0.1);                       // Kurve: fast genau kehrt
      var radius = rn(w.kurve[0], w.kurve[1]), lAn = rn(w.an[0], w.an[1]), lKurve = weit * radius * 1.5, lAb = rn(w.ab[0], w.ab[1]), lang = lAn + lKurve + lAb;
      // Bahn Punkt für Punkt: Blickrichtung dreht weich ein und aus, der Ort folgt der Nase
      var orte = [], nasen = [], zeiten = [], drehung = [], schuebe = [], ds = lang / BAHN_N, o = new V3(), n = new V3(), t = 0;
      var vAn = rn(8.5, 10), vKurve = rn(5.2, 6) * Math.sqrt(radius / 3.2), vAb = rn(13, 16);
      for (i = 0; i <= BAHN_N; i++) {
        var weg = i * ds, u = (weg - lAn) / lKurve, winkel = weit * stufig(0, 1, u);
        n.copy(her).multiplyScalar(Math.cos(winkel)).addScaledVector(quer, Math.sin(winkel));
        orte.push(o.clone()); nasen.push(n.clone()); zeiten.push(t);
        drehung.push(u > 0 && u < 1 ? 4 * u * (1 - u) : 0);
        var gas = stufig(lAn + 0.5 * lKurve, lAn + lKurve + 0.6 * lAb, weg);
        var v = vAn + (vKurve - vAn) * stufig(0, lAn + 0.15 * lKurve, weg) + (vAb - vKurve) * gas;
        schuebe.push(0.42 + 0.13 * stufig(0, lAn, weg) + 0.45 * stufig(lAn + 0.38 * lKurve, lAn + 0.75 * lKurve, weg));
        o.addScaledVector(n, ds); t += ds / v;
      }
      // ganze Bahn in die Zone am Bildrand schieben; passt sie nicht hinein, rückt sie weiter weg
      var th = Math.tan(camera.fov * Math.PI / 360), tief = rn(w.tief[0], w.tief[1]), mitte = new V3(), nah = -1e9, probe;
      for (i = 0; i <= BAHN_N; i++) { nah = Math.max(nah, orte[i].z); }
      mitte.set(seite * 0.66 * tief * th * camera.aspect, -0.5 * tief * th, -tief - nah);
      var unten = rn(ZONE.unten[0], ZONE.unten[1]);
      for (probe = 0; probe < 40; probe++) {
        var x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (i = 0; i <= BAHN_N; i += 4) {
          var d = -(orte[i].z + mitte.z), sx = (orte[i].x + mitte.x) / d / th / camera.aspect * seite, sy = (orte[i].y + mitte.y) / d / th;
          x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
        }
        if (x1 - x0 > ZONE.aussen - ZONE.innen) { mitte.z -= 1; tief += 1; }
        var fx = Math.max(ZONE.innen - x0, 0) + Math.min(ZONE.aussen - x1, 0), fy = unten - y0;
        if (Math.abs(fx) < 0.004 && Math.abs(fy) < 0.004) { break; }
        mitte.x += seite * fx * tief * th * camera.aspect; mitte.y += fy * tief * th;
      }
      for (i = 0; i <= BAHN_N; i++) { orte[i].add(mitte); }
      f.orte = orte; f.nasen = nasen; f.zeiten = zeiten; f.drehung = drehung; f.schuebe = schuebe; f.auf = auf; f.innen = quer;
      // rechts des Schiffs am Anfang = auf × her; liegt die Kurve auf dieser Seite, senkt es die rechte Seite
      f.neig = (new V3().crossVectors(auf, her).dot(quer) > 0 ? -1 : 1) * 0.12;
      f.vAn = vAn; f.vAb = vAb; f.dauer = t = zeiten[BAHN_N];
      f.anDir = her.clone().negate(); f.abDir = nasen[BAHN_N].clone();
      f.gesamt = T_AN + f.dauer + T_AB;
      warp.neu();
      return f;
    }

    // Stelle der Bahn zur Zeit t (Sekunden seit Ende des Sprungs herein). Davor und danach geht es geradeaus weiter.
    var ort = new V3(), nase = new V3(), sprungOrt = new V3(), hoch = new V3(), rechts = new V3(), mat = new THREE.Matrix4();
    var stelle = { drehung: 0, schub: 0 };
    function aufBahn(f, t) {
      if (t <= 0) { stelle.drehung = 0; stelle.schub = f.schuebe[0]; nase.copy(f.nasen[0]); return ort.copy(f.orte[0]).addScaledVector(nase, t * f.vAn); }
      if (t >= f.dauer) { stelle.drehung = 0; stelle.schub = 1; nase.copy(f.nasen[BAHN_N]); return ort.copy(f.orte[BAHN_N]).addScaledVector(nase, (t - f.dauer) * f.vAb); }
      var lo = 0, hi = BAHN_N, m;
      while (hi - lo > 1) { m = (lo + hi) >> 1; if (f.zeiten[m] > t) { hi = m; } else { lo = m; } }
      var q = (t - f.zeiten[lo]) / (f.zeiten[hi] - f.zeiten[lo]);
      stelle.drehung = f.drehung[lo] + (f.drehung[hi] - f.drehung[lo]) * q;
      stelle.schub = f.schuebe[lo] + (f.schuebe[hi] - f.schuebe[lo]) * q;
      nase.copy(f.nasen[lo]).lerp(f.nasen[hi], q).normalize();
      return ort.copy(f.orte[lo]).lerp(f.orte[hi], q);
    }

    // Zustand zur Flugzeit f.zeit (Sekunden)
    function pose(f, dt) {
      var z = f.zeit, tEnde = T_AN + f.dauer, streck = 1, phase = "flug", k = 0, nach = 0, sprung = 0;
      aufBahn(f, z - T_AN);
      if (z < T_AN) {
        // Sprung herein: aus großer Entfernung auf der verlängerten Bahn, stark gestreckt (nur nach hinten), schnell abbremsend
        k = z / T_AN; phase = "rein"; sprung = 1 - k;
        streck = 1 + 4 * Math.pow(1 - k, 2);
        sprungOrt.copy(ort);
        ort.addScaledVector(f.anDir, 260 * Math.pow(1 - k, 3) + 3.5 * f.skala * (streck - 1));
      } else if (z < tEnde) {
        k = (z - T_AN) / f.dauer; nach = Math.max(0, 1 - (z - T_AN) / T_NACH);
        sprungOrt.copy(f.orte[0]);
      } else {
        // Sprung hinaus: immer schneller geradeaus, gestreckt, und weg
        k = Math.min(1, (z - tEnde) / T_AB); phase = "raus"; sprung = k;
        streck = 1 + 6 * k * k;
        sprungOrt.copy(ort);
        ort.addScaledVector(f.abDir, 320 * Math.pow(k, 2.6) + 3.5 * f.skala * (streck - 1));
      }
      schiff.position.copy(ort);
      // Lage: Nase in Flugrichtung, oben = Ebene der Bahn, in der Kurve leicht nach innen geneigt; dazu ein Hauch Zittern
      rechts.crossVectors(f.auf, nase).normalize(); hoch.crossVectors(nase, rechts);
      mat.makeBasis(rechts, hoch, nase);
      schiff.quaternion.setFromRotationMatrix(mat);
      schiff.rotateZ(f.neig * stelle.drehung + Math.sin(zeit * 0.9 + f.wob) * 0.03);
      schiff.rotateX(Math.sin(zeit * 1.3 + f.wob) * 0.012);
      // im Sprung wird das Schiff zur Lichtlinie: es geht im Licht auf und ist weg
      var duenn = BAU.warp.dicke(phase, k);
      schiff.visible = duenn > 0.02;
      duenn = Math.max(0.001, duenn);
      schiff.scale.set(f.skala * duenn, f.skala * duenn, f.skala * streck);
      schiff.updateMatrixWorld(true);

      welt.lichter(camera, zeit);
      feuer.setze({ dt: dt, zeit: zeit, schub: (phase === "flug" ? stelle.schub : 1) * duenn, sprung: sprung });
      warp.setze({ phase: phase, k: k, nach: nach, ort: sprungOrt, richtung: phase === "raus" ? f.abDir : f.anDir, groesse: f.skala, zeit: zeit, dt: dt });
      // Canvas: zu Beginn schnell einblenden, am Ende ausblenden
      canvas.style.opacity = Math.max(0, Math.min(1, z / 0.12, (f.gesamt - z) / 0.12)).toFixed(3);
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
      if (istDoom() !== doom) { doom = istDoom(); weltBauen(); vorbereiten(); if (!art) { planen(4); return; } }   // Look wurde inzwischen umgeschaltet
      feuer.leeren(); warp.leeren();
      flug = neuerFlug(art);
      aktiv = true; letzte = 0;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(schleife);
    }

    // Look umgeschaltet, während ein Schiff fliegt: dieses Schiff (falsche Farbe) ausblenden, das nächste kommt richtig
    if (window.MutationObserver) {
      new MutationObserver(function () { if (aktiv && istDoom() !== doom) { ende(); planen(4); } })
        .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    }
    window.addEventListener("resize", function () { if (aktiv) { groesse(); } });
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      an = false; aktiv = false; window.clearTimeout(timer); canvas.style.opacity = "0";
      if (opt.fehler) { opt.fehler(); }
    });

    groesse();
    vorbereiten();
    planen(rich ? rn(4, 6.5) : rn(9, 18));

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
      // zum Prüfen der Bewegung: ganzer Flug ohne Bild. abweichung = größter Winkel (Grad) zwischen Nase und Flugrichtung,
      // drehrate = schnellste Drehung (Grad je Sekunde), zone = Bildbereich im normalen Flug, oben = Blick auf die Oberseite (Grad)
      bewegung: function (art) {
        an = false; aktiv = false; window.clearTimeout(timer); window.cancelAnimationFrame(raf);
        feuer.leeren(); warp.leeren();
        var f = neuerFlug(art), alt = new V3(), jetzt = new V3(), n = new V3(), nAlt = new V3(), k = new V3(), th = Math.tan(camera.fov * Math.PI / 360), da = false, e = { art: f.art, dauer: +f.dauer.toFixed(1), abweichung: 0, drehrate: 0, ruck: 0, x: [9, -9], y: [9, -9], obenMin: 90, tempo: [99, 0], bild: [] }, vAlt = 0;
        for (f.zeit = 0; f.zeit < f.gesamt; f.zeit += 1 / 60) {
          zeit += 1 / 60; pose(f, 1 / 60);
          jetzt.copy(schiff.position); schiff.getWorldDirection(n);
          if (da) {
            k.subVectors(jetzt, alt); var v = k.length() * 60;
            e.abweichung = Math.max(e.abweichung, k.angleTo(n) * 57.3); e.drehrate = Math.max(e.drehrate, n.angleTo(nAlt) * 57.3 * 60);
            if (f.zeit > T_AN && f.zeit < T_AN + f.dauer) {
              var sx = jetzt.x / -jetzt.z / th / camera.aspect, sy = jetzt.y / -jetzt.z / th;
              e.x = [Math.min(e.x[0], sx), Math.max(e.x[1], sx)]; e.y = [Math.min(e.y[0], sy), Math.max(e.y[1], sy)]; e.tempo = [Math.min(e.tempo[0], v), Math.max(e.tempo[1], v)];
              if (vAlt) { e.ruck = Math.max(e.ruck, Math.abs(v - vAlt)); } vAlt = v;
              k.set(0, 1, 0).applyQuaternion(schiff.quaternion); e.obenMin = Math.min(e.obenMin, 90 - k.angleTo(jetzt.clone().negate()) * 57.3);
            }
          }
          alt.copy(jetzt); nAlt.copy(n); da = true;
        }
        ["abweichung", "drehrate", "ruck", "obenMin"].forEach(function (q) { e[q] = +e[q].toFixed(2); });
        ["x", "y", "tempo"].forEach(function (q) { e[q] = e[q].map(function (w) { return +w.toFixed(2); }); });
        delete e.bild; feuer.leeren(); warp.leeren();
        return e;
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
