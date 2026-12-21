/* ==========================================================================
   Community-Seite: der Anflug auf die MUDE-Welt

   Unter dem Kopf der Seite bleibt beim Scrollen ein Bild stehen, und das Scrollen
   spielt einen Flug ab: vom Planeten im All durch die Lufthülle bis über die
   leuchtende Stadt der MUDE-Welt mit dem roten Ring in der Mitte.
   Rückwärts scrollen fliegt wieder hinaus.

   Seit 21.12.2026 in zwei Teilen:
     1. Der Planet und der Sturzflug bis knapp über die Stadt werden in Echtzeit
        gerechnet (js/community-anflug.shader.js über js/webgl-huelle.js): eine scharfe,
        beleuchtete Welt mit Meeren, Kontinenten, Wolken, Lufthülle und Stadtlichtern,
        die sich langsam dreht. Je näher man kommt, desto mehr Einzelheiten.
     2. Ab dem Blick über den Horizont übernimmt der Flug über die Stadt aus dem Clip
        (Higgsfield, Kling 3.0, 29.11.2026; Einzelbilder assets/anflug/f036 … f052.webp).
        Die beiden Teile werden weich ineinander überblendet.
   Ohne WebGL (oder solange der Shader noch übersetzt) läuft wie früher der ganze
   Clip (f000 … f052, auch das alte Planeten-Standbild am Anfang).

   Die Bilder laden erst, wenn man in die Nähe kommt – grob → fein; zwischen zwei
   Bildern wird überblendet.
   Bei „Bewegung reduzieren“ steht nur das letzte Bild (die Stadt) still da.
   Zum Prüfen: MUDE_ANFLUG.zustand(), MUDE_ANFLUG.setze(p) (Fortschritt 0…1 festhalten)
   ========================================================================== */

(function () {
  "use strict";

  var sec = document.querySelector(".cm-anflug");
  var canvas = sec && sec.querySelector(".cm-anflug__bild");
  if (!sec || !canvas || !canvas.getContext) { return; }
  var ctx = canvas.getContext("2d");
  var N = 53;
  var PFAD = "assets/anflug/f";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function glatt(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // ---- Aufteilung des Scrollwegs, wenn die gerechnete Welt läuft ----
  // 21.12.2026: Übergabe erst bei Bild 36 (davor ist der Clip verschwommen und zeigt eine Wolken-Schüssel).
  // Die gerechnete Welt endet genau im Blickwinkel von Bild 36 (Horizont, Lage und Größe des roten Rings),
  // dann wird kurz überblendet, solange das Video noch auf Bild 36 steht – so entsteht kein Doppelbild.
  var STADT0 = 36;          // erstes Videobild, das übernommen wird
  // 21.12.2026 (Nutzer): schon im Sturzflug von oben überblenden – die flache gerechnete Stadt
  // aus der Nähe soll man gar nicht sehen. Das Video taucht dabei aus der Tiefe auf: Bild 36 ist
  // anfangs stark vergrößert (roter Ring in der Bildmitte) und zieht sich auf normale Größe zurück.
  var UEB = [0.335, 0.425]; // in diesem Bereich wird von der Welt auf das Video überblendet (Video steht still)
  var PW = 0.5;             // Zeitplan der gerechneten Kamera (unverändert; ab UEB[1] unsichtbar)
  var RING = [0.5, 0.375];  // Lage des roten Rings in Bild 36 (Anteil an Breite/Höhe)
  var welt = null;          // Hülle des Shaders (null = ohne, wie früher)
  var weltDreh = null;
  var weltCanvas = null, weltAn = false;

  var bilder = new Array(N);
  var reihe = [], naechster = 0, laufend = 0, gestartet = false, schmutzig = true;
  function baueReihe() {
    reihe = [];
    naechster = 0;
    var von = weltAn ? STADT0 : 0;
    if (ruhig) { reihe = [N - 1]; return; }
    [16, 8, 4, 2, 1].forEach(function (s) {
      for (var i = von; i < N; i += s) { if (reihe.indexOf(i) < 0) { reihe.push(i); } }
    });
    if (reihe.indexOf(N - 1) < 0) { reihe.splice(1, 0, N - 1); }
  }
  baueReihe();
  function ladeWeiter() {
    while (laufend < 4 && naechster < reihe.length) {
      (function (i) {
        if (bilder[i]) { return; }
        var im = new Image();
        im.decoding = "async";
        laufend++;
        im.onload = function () { bilder[i] = im; laufend--; schmutzig = true; weck(); ladeWeiter(); };
        im.onerror = function () { laufend--; ladeWeiter(); };
        im.src = PFAD + ("00" + i).slice(-3) + ".webp";
      })(reihe[naechster++]);
    }
  }

  var cw = 0, ch = 0;
  function groesse() {
    var dpr = (window.MUDE_LEISTUNG ? window.MUDE_LEISTUNG.dpr(2) : Math.min(window.devicePixelRatio || 1, 2));
    var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    var s = Math.min(dpr, 2560 / Math.max(1, w));
    cw = canvas.width = Math.round(w * s);
    ch = canvas.height = Math.round(h * s);
    schmutzig = true;
  }
  function cover(im, alpha, zoom) {
    if (!im || alpha <= 0.002) { return; }
    var iw = im.naturalWidth, ih = im.naturalHeight;
    var s = Math.max(cw / iw, ch / ih);
    var x = (cw - iw * s) / 2, y = (ch - ih * s) / 2, w = iw * s, h = ih * s;
    if (zoom > 0) {
      // zoom 1 = ganz eingetaucht (Ring groß in der Bildmitte), 0 = normales Bild
      var k = 1 + 1.8 * zoom;
      var rx = x + RING[0] * w, ry = y + RING[1] * h;            // Ring im normalen Bild
      var zx = lerp(rx, cw / 2, 0.5 * zoom), zy = lerp(ry, ch / 2, 0.5 * zoom); // dort soll er jetzt liegen
      x = zx - (rx - x) * k; y = zy - (ry - y) * k; w *= k; h *= k;
      if (zoom > 0.02) { ctx.filter = "blur(" + (zoom * 6).toFixed(1) + "px)"; }
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.filter = "none";
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function bildBei(i, richtung, min) {
    for (var j = i; j >= min && j < N; j += richtung) { if (bilder[j]) { return j; } }
    return -1;
  }
  // Wie weit ist man durch den Abschnitt gescrollt? 0 = Bild steht gerade oben, 1 = gleich geht es weiter
  var fest = -1;
  function fortschritt() {
    if (ruhig) { return 1; }
    if (fest >= 0) { return fest; }
    var r = sec.getBoundingClientRect(), weg = r.height - window.innerHeight;
    return weg > 0 ? clamp(-r.top / weg, 0, 1) : 0;
  }

  var p = -1, sichtbar = false, laeuft = false;
  function zeichne() {
    var von = 0, f;
    if (weltAn) {
      // Video erst ab der Überblendung, dann Bild 32 … 52 über den Rest des Wegs
      von = STADT0;
      f = STADT0 + clamp((p - UEB[1] - 0.03) / (1 - UEB[1] - 0.03), 0, 1) * (N - 1 - STADT0);
      var a = 1 - glatt(UEB[0], UEB[1], p);
      weltCanvas.style.opacity = a.toFixed(3);
      // Ist die Welt ganz ausgeblendet, rechnet die Grafikkarte sie auch nicht mehr (die Hülle merkt das am Canvas)
      var zeigen = a > 0.001;
      if ((weltCanvas.style.display !== "none") !== zeigen) { weltCanvas.style.display = zeigen ? "block" : "none"; }
      if (a >= 0.999) { ctx.clearRect(0, 0, cw, ch); return; }
    } else {
      f = p * (N - 1);
    }
    var i0 = Math.floor(f);
    var j0 = bildBei(i0, -1, von), j1 = bildBei(Math.min(N - 1, i0 + 1), 1, von);
    if (j0 < 0 && j1 < 0) { return; }
    ctx.clearRect(0, 0, cw, ch);
    var zoom = weltAn ? 1 - glatt(UEB[0], UEB[1] + 0.03, p) : 0;
    zoom = zoom * zoom * (3 - 2 * zoom);
    if (j0 >= 0) { cover(bilder[j0], 1, zoom); }
    if (j1 >= 0 && j1 !== j0) { cover(bilder[j1], j0 < 0 ? 1 : clamp((f - j0) / Math.max(1, j1 - j0), 0, 1), zoom); }
  }
  function bild() {
    if (!sichtbar) { laeuft = false; return; }
    window.requestAnimationFrame(bild);
    var ziel = fortschritt();
    // ein Hauch Trägheit, damit es beim Mausrad nicht ruckelt
    var neu = p < 0 ? ziel : p + (ziel - p) * 0.35;
    if (Math.abs(ziel - neu) < 0.0005) { neu = ziel; }
    if (neu !== p || schmutzig) { p = neu; schmutzig = false; zeichne(); }
  }
  function weck() {
    if (sichtbar && !laeuft) { laeuft = true; window.requestAnimationFrame(bild); }
  }

  /* ------------------------------------------------------------------------
     Die gerechnete Welt: Kamera-Flug aus dem All bis knapp über die Stadt
     ------------------------------------------------------------------------ */
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function kreuz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  var TAU = Math.PI * 2;
  // wie dreheY() im Shader: Drehung um die Hochachse
  function dreheY(v, w) { var c = Math.cos(w), s = Math.sin(w); return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; }
  function slerp(a, b, t) {
    var c = clamp(dot(a, b), -1, 1), w = Math.acos(c);
    if (w < 1e-4) { return a; }
    var s = Math.sin(w);
    return norm(add(mul(a, Math.sin((1 - t) * w) / s), b, Math.sin(t * w) / s));
  }

  function starteWelt() {
    var W = window.WeltraumShader;
    if (ruhig || !W || !W.webgl || !W.quellen || !W.quellen["cm-anflug-welt"]) { return; }
    var buehne = sec.querySelector(".cm-anflug__buehne");
    weltCanvas = document.createElement("canvas");
    weltCanvas.className = "cm-anflug__welt";
    weltCanvas.setAttribute("aria-hidden", "true");
    buehne.appendChild(weltCanvas);

    // Die Stadt T (Richtung vom Mittelpunkt), die Flugrichtung F über den Boden (zum Sonnenaufgang hin)
    // und die Sonne L, die knapp unter dem Horizont der Stadt steht: dort ist es Nacht, am Horizont dämmert es.
    var T = norm([-0.18, 0.36, -1]);
    var hoch = norm(add([0, 1, 0], T, -dot([0, 1, 0], T)));
    var seite = norm(kreuz(hoch, T));
    var F = norm(add(mul(hoch, Math.cos(0.42)), seite, Math.sin(0.42)));
    // Sonne vorne links unter dem Horizont (wie in den Videobildern: Morgenrot links am Horizont)
    var Lh = norm(add(mul(F, 0.6), kreuz(T, F), 0.8));
    var L = norm(add(mul(Lh, Math.cos(-0.24)), T, Math.sin(-0.24)));
    var S0 = slerp(T, L, 0.42);                      // Startblick: halb Tag, halb Nacht
    // Endpunkt so ausgemessen, dass das Bild wie Videobild 36 aussieht (Horizont oben, roter Ring
    // etwas über der Mitte, gleich groß): Höhe, Abstand hinter der Stadt, Neigung, Brennweite, Ringgröße
    var RS = 0.0034;                                 // Radius des roten Rings (Planetenradius = 1)
    var ENDE_H = 0.0058;                             // Flughöhe am Ende
    var ABST = 0.0162;                               // so weit (Bogenmaß) liegt die Kamera am Ende hinter der Stadtmitte
    var NEIG = 0.4714;                               // so weit schaut die Kamera am Ende unter den eigenen Horizont
    var P_END = norm(add(mul(T, Math.cos(ABST)), F, -Math.sin(ABST)));
    var vorH = norm(add(mul(T, Math.sin(ABST)), F, Math.cos(ABST)));   // waagrecht nach vorne am Endpunkt
    var BLICK_END = norm(add(mul(vorH, Math.cos(NEIG)), P_END, -Math.sin(NEIG)));
    var D0 = 4.3, B0 = 2.05, B1 = 1.8;               // Startabstand, Brennweite fern / nah

    var doom = document.documentElement.classList.contains("doomsday");
    var dreh = 0.4, wolkDreh = 0.4;
    weltDreh = function (v) { wolkDreh += v - dreh; dreh = v; };

    welt = W.webgl(weltCanvas, {
      name: "cm-anflug-welt",
      einblenden: false,
      sichtbarIn: weltCanvas,
      schein: [0.55, 0.6],
      halbeRate: false,
      // Auflösung: bis zur Pixeldichte des Geräts (höchstens 1,5); die Hülle regelt selbst herunter, wenn ein Bild zu teuer wird
      massstab: Math.min(1.5, window.MUDE_LEISTUNG ? window.MUDE_LEISTUNG.dpr(2) : (window.devicePixelRatio || 1)),
      minMassstab: 0.35,
      maxKante: 1600,                        // längste Kante des gerechneten Bilds (die Leistungs-Zentrale kann sie noch senken)
      uniforms: {
        uL: L, uZiel: T, uBel: 0.34, uSterne: 1, uStadt: 1, uWolkAn: 1,
        // Streukraft der Luft (Rot, Grün, Blau): normal blau; im Doomsday-Look (Dezember) ein Hauch Grün
        uLuft: doom ? [6, 17, 20] : [5.2, 12, 29],
        uRing: [1, 0.12, 0.08],
        uFlug: F, uRS: RS, uNah: 0, uWolkR: 1 + ENDE_H * 0.45
      },
      bild: function (h, z) {
        var s = clamp((p < 0 ? 0 : p) / PW, 0, 1);
        // langsame Drehung; je näher man kommt, desto ruhiger (am Ende steht der Boden still unter der Stadt)
        var ruhe = 1 - glatt(0.15, 0.75, s);
        dreh += z.dt * 0.028 * ruhe;
        wolkDreh += z.dt * (0.04 * ruhe + 0.004);
        // 21.12.2026: Die Stadt dreht mit der Erde. Statt den Boden unter der festen Stadt zu drehen,
        // steht der Planet (mit Stadt) still und Kamera und Sonne kreisen um ihn – sieht genauso aus.
        // Beim Hineinscrollen wird die Drehung auf dem kürzesten Weg zurückgenommen: liegt die Stadt
        // gerade hinten, fliegt man um die Erde herum zu ihr.
        var wink = dreh % TAU; if (wink > Math.PI) { wink -= TAU; }
        var a = wink * (1 - glatt(0.04, 0.6, s));
        h.setze("uDreh", 0);
        h.setze("uWolkDreh", wolkDreh - dreh);
        h.setze("uL", dreheY(L, -a));

        var e = glatt(0, 1, s);
        var eb = Math.pow(s, 1.35);
        // Höhe über dem Boden: logarithmisch von weit draußen bis knapp über die Dächer; am Ende stürzt man schneller
        var dist = 1 + Math.exp(Math.log(D0 - 1) + (Math.log(ENDE_H) - Math.log(D0 - 1)) * Math.pow(e, 2.5));
        // 21.12.2026 (Nutzer): nicht senkrecht von oben, sondern im Gleitflug schräg von hinten auf die
        // Stadt zu – immer im selben flachen Winkel wie am Ende (Höhe : Abstand wie Videobild 36), so dass
        // der Horizont früh oben im Bild steht und die Perspektive beim Überblenden schon stimmt.
        var zurueck = 0.5 * (1 - Math.exp(-ABST * (dist - 1) / ENDE_H / 0.5));   // hoch oben steiler, unten flach
        var gleit = norm(add(mul(T, Math.cos(zurueck)), F, -Math.sin(zurueck)));
        var dir = slerp(S0, gleit, glatt(0, 0.5, s));
        var pos = mul(dir, dist);
        var zurMitte = mul(dir, -1);
        // Blick: zuerst auf die Kugel, dann auf die Stadt, ganz am Ende in den Blickwinkel von Videobild 36
        var zurStadt = norm(add(T, pos, -1));
        var w = glatt(0.3, 0.75, eb);
        var vor = norm(add(mul(zurMitte, 1 - w), zurStadt, w));
        var w2 = glatt(0.8, 1, s);
        vor = norm(add(mul(vor, 1 - w2), BLICK_END, w2));
        var rechts = norm(kreuz(vor, F));
        var oben = kreuz(rechts, vor);
        // Hochformat (Handy): am Anfang weiter weg zoomen, damit die ganze Kugel aufs Bild passt;
        // am Ende wie auf dem Computer (die Videobilder danach werden ebenso nach der Höhe eingepasst)
        var hochformat = Math.min(1, z.seite / 0.8);
        var b = B0 * (hochformat + (1 - hochformat) * glatt(0.25, 0.95, s));
        // Breiter als 16:9: die Videobilder werden dann nach der Breite eingepasst (oben/unten beschnitten) –
        // die Welt zoomt am Ende genauso weit hinein, damit Ring und Horizont beim Überblenden deckungsgleich sind
        var b1 = B1 * Math.max(1, z.seite / (16 / 9));
        h.kamera({ p: dreheY(pos, -a), f: dreheY(vor, -a), r: dreheY(rechts, -a), u: dreheY(oben, -a) }, b + (b1 - b) * glatt(0.3, 1, s));
        // ganz nah wird die Stadt sichtbar heller
        h.setze("uStadt", 0.8 + 1.05 * glatt(0.3, 1, s));
        h.setze("uNah", glatt(0.78, 0.97, s));   // Wolken über der Stadt, Turm und Horizont-Saum erst ganz nah
      },
      wennBereit: function () {
        weltAn = true;
        baueReihe();
        if (gestartet) { ladeWeiter(); }
        schmutzig = true;
        weck();
      },
      wennAus: function () {
        // kein WebGL / Shader kaputt / Grafik-Kontext verloren: wie früher nur der Clip
        weltAn = false;
        welt = null;
        if (weltCanvas && weltCanvas.parentNode) { weltCanvas.parentNode.removeChild(weltCanvas); }
        baueReihe();
        if (gestartet) { ladeWeiter(); }
        schmutzig = true;
        weck();
      }
    });
  }
  starteWelt();

  // Erst laden, wenn man in die Nähe kommt; zeichnen nur, solange der Abschnitt zu sehen ist
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting && !gestartet) { gestartet = true; ladeWeiter(); }
    }, { rootMargin: "150% 0px" }).observe(sec);
    new IntersectionObserver(function (e) {
      sichtbar = e[0].isIntersecting;
      if (sichtbar) { groesse(); weck(); }
    }).observe(sec);
  } else {
    gestartet = sichtbar = true;
    ladeWeiter();
    groesse();
    weck();
  }
  window.addEventListener("resize", function () { if (sichtbar) { groesse(); weck(); } });

  window.MUDE_ANFLUG = {
    zustand: function () {
      return { p: p, sichtbar: sichtbar, geladen: bilder.filter(Boolean).length, von: N, welt: weltAn,
        weltPixel: welt ? welt.pixel() : null, weltKosten: welt ? welt.kosten : null };
    },
    // Fortschritt festhalten (0…1) – nur zum Prüfen; setze(-1) gibt das Scrollen wieder frei
    setze: function (v) { fest = v; schmutzig = true; weck(); },
    welt: function () { return welt; },
    // nur zum Prüfen: Drehwinkel der Erde setzen (z. B. Math.PI = Stadt hinten)
    dreh: function (v) { if (weltDreh) { weltDreh(v); } }
  };
})();
