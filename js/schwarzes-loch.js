/* ==========================================================================
   MUDE – Das Schwarze Loch (Geschichte, Design V3)

   Ein Shader zeichnet ein Schwarzes Loch so, wie es die Physik vorgibt: Für
   jeden Bildpunkt wird ein Lichtstrahl rückwärts verfolgt und von der
   Schwerkraft gebogen. Daraus entsteht alles von selbst – der Schatten, die
   leuchtende Scheibe samt ihrer Rückseite über und unter dem Loch, der feine
   Lichtring, die hellere Seite (Doppler-Effekt) und der verzerrte Himmel.
   Dahinter liegt ein echtes Foto der Milchstraße (ESO/S. Brunier).

   Gebraucht wird er zweimal:

     1. INTRO – am Ende des Sturzflugs fällt die Kamera in ein blaues
        Schwarzes Loch (Andockstelle window.MVDIntroHook von
        js/geschichte-intro.js).
     2. ZEITLEISTE – hinter den Einträgen steht ein großes Schwarzes Loch,
        das oben rot leuchtet (im Dezember: Doom-Grün) und bis ganz unten
        blau wird. Drei Planeten kreisen darum, Gasschlieren fallen hinein.

   Der Shader selbst steht in js/mude-loch.shader.js (gebaut aus
   tools/shader/mude-loch.glsl, dort steht auch der Bau-Befehl). Das
   Drumherum – kleinere Auflösung, Nachregeln nach Rechenzeit, Übersetzen im
   Hintergrund, Leuchtschein, Himmelsfoto laden – erledigen
   js/webgl-huelle.js (Zeitleiste) und js/three-huelle.js (Intro).

   Stellschrauben stehen gleich hier oben. Ohne WebGL bleibt der bisherige
   Sternenhintergrund stehen.
   ========================================================================== */

(function () {
  "use strict";

  var W = window.WeltraumShader;
  var NAME = "mude-loch";
  var root = document.documentElement;
  if (!W || !W.quellen || !W.quellen[NAME]) { return; }

  /* ----------------------------------------------------------- Himmelsfoto
     Sechs Würfelbilder je Satz: der kleine für Handys, der große für alle
     anderen. Quelle: ESO/S. Brunier (CC BY 4.0) – die Nennung steht unten auf
     der Seite und muss dort bleiben, solange das Foto verwendet wird. */
  var HIMMEL = ["assets/himmel/milchstrasse-512", "assets/himmel/milchstrasse-1024", "assets/himmel/milchstrasse-1024"];

  /* ----------------------------------------------------------------- Farben
     Je nachdem, wie weit man in der Zeitleiste ist: 0 = ganz oben (rot),
     1 = ganz unten (blau). a = Grundfarbe der Scheibe, b = ihre heißen,
     hellen Stellen, sky = Schimmer des errechneten Himmels (nur solange das
     Foto lädt), gasA/gasB = Ränder und Kerne der Gaswolken am Himmel. */
  var FARBEN = [
    { at: 0.00, a: [1.00, 0.070, 0.020], b: [1.00, 0.40, 0.10], sky: [0.060, 0.012, 0.016], gasA: [0.30, 0.10, 0.14], gasB: [0.85, 0.30, 0.16] },
    { at: 0.34, a: [1.00, 0.045, 0.34], b: [1.00, 0.42, 0.62], sky: [0.055, 0.012, 0.040], gasA: [0.26, 0.10, 0.34], gasB: [0.85, 0.22, 0.50] },
    { at: 0.67, a: [0.46, 0.110, 1.00], b: [0.78, 0.62, 1.00], sky: [0.030, 0.016, 0.070], gasA: [0.14, 0.16, 0.52], gasB: [0.70, 0.26, 0.70] },
    { at: 1.00, a: [0.030, 0.19, 1.00], b: [0.50, 0.74, 1.00], sky: [0.006, 0.018, 0.060], gasA: [0.08, 0.28, 0.58], gasB: [0.60, 0.30, 0.72] }
  ];
  // Doomsday-Look (Dezember, <html class="doomsday">): oben Doom-Grün statt Rot, unten bleibt es blau
  var DOOM = document.documentElement.classList.contains("doomsday");
  if (DOOM) {
    FARBEN[0] = { at: 0.00, a: [0.03, 1.00, 0.30], b: [0.60, 1.00, 0.62], sky: [0.008, 0.050, 0.022], gasA: [0.08, 0.34, 0.18], gasB: [0.30, 0.85, 0.42] };
    FARBEN[1] = { at: 0.34, a: [0.02, 0.95, 0.52], b: [0.55, 1.00, 0.78], sky: [0.008, 0.046, 0.034], gasA: [0.08, 0.32, 0.26], gasB: [0.26, 0.80, 0.56] };
    FARBEN[2] = { at: 0.67, a: [0.02, 0.62, 0.90], b: [0.50, 0.90, 1.00], sky: [0.006, 0.030, 0.054], gasA: [0.08, 0.30, 0.44], gasB: [0.34, 0.60, 0.72] };
  }
  var BLAU = FARBEN[FARBEN.length - 1];
  var INTRO_FARBE = DOOM ? FARBEN[0] : BLAU;   // das Loch im Intro: sonst blau, im Dezember grün

  /* ------------------------------------------------------------ Stellwerte
     Für beide Einsätze gleich; was sich je Bild ändert, steht weiter unten. */
  var FEST = {
    uTemp: 0,          // 0 = die Farben von oben; eine Zahl (Kelvin) = Glutfarben
    uDisc: 2.6,        // Helligkeit der Scheibe
    uDicke: 0.3,       // Dicke der Scheibe
    uRinge: 0.85,      // feine, scharfe Ringe in der Scheibe (0 = nur weiche Schlieren)
    uDoppler: 1,       // 1 = eine Seite deutlich heller (Natur), 0 = beide gleich
    uExposure: 1.5,
    uGlut: 0.3,
    uStars: 1.3,       // errechnete Sterne (bleiben in jeder Vergrößerung scharf)
    uPlanets: 1,
    uFoto: 0.95,       // Helligkeit des Himmelsfotos (0 = errechneter Himmel)
    uFuelle: 0.4,      // wie viele der schwachen Sterne des Fotos bleiben (mehr = körniger)
    uFotoN: 0.6,       // Neigung der Milchstraße gegen die Scheibe
    uNebel: W.stufe() > 0 ? 0.9 : 0   // farbige Gaswolken; auf schwachen Geräten aus
  };
  var SCHEIN_ZEITLEISTE = [0.7, 0.52];   // Leuchtschein: Stärke, ab welcher Helligkeit
  var SCHEIN_INTRO = [0.85, 0.55];
  // Zeitleiste „krasser“ (Dezember 2026): heller, heißer Lichtring, mehr Sterne; die Scheibe dreht sichtbar (TEMPO),
  // ab und zu fallen Gasschlieren hinein (uSchliere). Die Textkarten davor sind aus Glas (css: .bh-glas).
  var ZEITLEISTE = { uDisc: 3.2, uGlut: 0.34, uExposure: 1.5, uStars: 1.8, uSchliere: 1.6 };
  var TEMPO = 2.4;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  function farbe(s) {
    s = clamp(s, 0, 1);
    for (var i = 1; i < FARBEN.length; i++) {
      if (s <= FARBEN[i].at) {
        var f0 = FARBEN[i - 1], f1 = FARBEN[i];
        var t = (s - f0.at) / (f1.at - f0.at);
        return { a: mix3(f0.a, f1.a, t), b: mix3(f0.b, f1.b, t), sky: mix3(f0.sky, f1.sky, t), gasA: mix3(f0.gasA, f1.gasA, t), gasB: mix3(f0.gasB, f1.gasB, t) };
      }
    }
    return BLAU;
  }
  function setzeFarben(h, f) {
    h.setze("uColA", f.a);
    h.setze("uColB", f.b);
    h.setze("uSky", f.sky);
    h.setze("uNebA", f.gasA);
    h.setze("uNebB", f.gasB);
  }

  /* ==========================================================================
     1. ZEITLEISTE – der Hintergrund (reines WebGL, braucht kein Three.js)
     ========================================================================== */

  function zeitleiste() {
    var sec = document.getElementById("zeitleiste");
    var canvas = document.getElementById("gt-hole");
    if (!sec || !canvas) { return; }

    var werteZeitleiste = {};
    Object.keys(FEST).forEach(function (n) { werteZeitleiste[n] = FEST[n]; });
    Object.keys(ZEITLEISTE).forEach(function (n) { werteZeitleiste[n] = ZEITLEISTE[n]; });
    var Lz = window.MUDE_LEISTUNG;
    var glas = !!Lz && (Lz.gruppe === "pc" || Lz.gruppe === "stark");   // Glas mit Unschärfe nur auf Computern

    var s = 0, sTarget = 0, erstes = true;
    function readScroll() {
      var r = sec.getBoundingClientRect();
      var total = Math.max(1, r.height - window.innerHeight);
      sTarget = clamp(-r.top / total, 0, 1);
    }

    W.webgl(canvas, {
      name: NAME,
      himmel: HIMMEL,
      schein: SCHEIN_ZEITLEISTE,
      sichtbarIn: sec,        // das Canvas selbst ist bis zum ersten Bild ausgeblendet
      einblenden: false,      // das Einblenden macht wennBereit (siehe unten)
      uniforms: werteZeitleiste,
      tempo: TEMPO,
      bild: function (h, z) {
        readScroll();
        if (erstes || z.ruhig) { s = sTarget; erstes = false; }      // "Bewegung reduzieren": ohne Nachziehen
        else { s += (sTarget - s) * (1 - Math.exp(-z.dt * 5)); }

        // Oben schaut man flach über die Scheibe (wie in Interstellar), unten
        // steht man höher und näher – dort sieht man in den Wirbel hinein.
        // Die Kamera umkreist das Loch langsam von selbst und beim Scrollen deutlich (insgesamt gut 85°).
        var breit = z.seite > 1.2;
        var dist = lerp(30, 24, s);
        var incl = lerp(0.14, 0.42, sstep(0, 1, s));        // Neigung 8° → 24°
        var az = 0.6 + z.zeit * 0.02 + s * 1.5;
        var roll = lerp(-0.26, 0.16, s);
        // Groß: Die Scheibe ragt über den Bildschirm hinaus; Schatten und Lichtring füllen gut zwei Drittel der Höhe.
        // Auf breiten Bildschirmen sitzt das Loch rechts der Mitte – dort ragt es neben den Textkarten heraus.
        var half = breit ? Math.min(z.seite * 1.18, 2.15) : 1.15;
        var focal = half / (13.5 / dist);
        h.kamera(W.kamera(dist, incl, az, roll), focal, [breit ? 0.4 * z.seite : 0, breit ? 0.04 : 0.1]);
        setzeFarben(h, farbe(s));
        h.setze("uHaze", 0.62);
        // Der Himmel dreht sich mit dem Scrollen mit: etwa in der Mitte der Zeitleiste steht die
        // helle Mitte der Milchstraße hinter dem Loch und wird als Bogen um den Schatten gezogen.
        h.setze("uFotoW", -1.9);
      },
      wennBereit: function () {
        // Erst jetzt den alten Sternenhintergrund gegen das Loch tauschen – und weich einblenden.
        canvas.style.opacity = "0";
        root.classList.add("bh-on");
        if (glas) { root.classList.add("bh-glas"); }
        window.requestAnimationFrame(function () {
          canvas.style.transition = "opacity 1.4s ease";
          canvas.style.opacity = "1";
        });
      },
      wennAus: function () { root.classList.remove("bh-on"); root.classList.remove("bh-glas"); }
    });
  }

  /* ==========================================================================
     2. INTRO – der Sturz in das blaue Schwarze Loch
     js/geschichte-intro.js ruft diese Andockstelle auf. Das Loch wird in ein
     kleineres Zwischenbild gerechnet und als Hintergrund hinter Splitter,
     Staub und Lichtstreifen gelegt.
     ========================================================================== */

  // Abschnitt des Intros (0…1), in dem das Loch näher kommt. 21.12.2026: erst ab 0.6 (vorher 0.5) –
  // man fliegt länger zwischen den Splittern, bevor das Loch auftaucht.
  var A = 0.6, B = 0.992;

  function introHook() {
    var api = null, h = null;

    return {
      noFlash: true,   // kein weißer Blitz am Ende – man fällt ins Schwarze
      lochAb: A, lochBis: B,   // js/geschichte-intro.js rechnet damit aus, wie groß das Loch im Bild ist

      init: function (a) {
        api = a;
        var blau = {};
        Object.keys(FEST).forEach(function (n) { blau[n] = FEST[n]; });
        blau.uHaze = 0.3;
        blau.uFotoW = -1.2;
        h = W.three(a.THREE, a.renderer, a.scene, {
          name: NAME,
          himmel: HIMMEL,
          schein: SCHEIN_INTRO,
          renderOrder: -2,   // nach den Sternen des Intros (-3), vor allem anderen
          uniforms: blau
        });
        if (h) { setzeFarben(h, INTRO_FARBE); h.zeige(0); }
      },

      layout: function (w, hh) {
        // Die Hülle will Geräte-Pixel; das Intro meldet CSS-Pixel. Vorher wurde das Loch auf einem
        // 2×-Bildschirm (4K) deshalb nur in halber Auflösung gerechnet.
        var pr = api && api.renderer ? api.renderer.getPixelRatio() : 1;
        if (h) { h.groesse(Math.round(w * pr), Math.round(hh * pr)); }
      },

      update: function (dt, t, q) {
        if (!h) { return; }
        var show = sstep(A, A + 0.1, q);
        h.zeige(show);
        if (show > 0.001) {
          // Erst weit weg und klein, dann immer schneller hinein
          var s = clamp((q - A) / (B - A), 0, 1);
          var dist = Math.exp(lerp(Math.log(500), Math.log(1.05), s));
          var incl = lerp(0.44, 0.2, s);
          var az = 0.9 + s * 1.7 + t * 0.012;
          h.kamera(W.kamera(dist, incl, az, api.camera.rotation.z), 1 / Math.tan((api.camera.fov * Math.PI) / 360));
        }
        h.zeichne(dt, t);   // auch bei show = 0 aufrufen: erst das blendet die Fläche wieder aus
      }
    };
  }

  // Die Andockstelle muss stehen, bevor js/geschichte-intro.js geladen wird.
  if (document.getElementById("gx-track") && !window.MVDIntroHook) {
    window.MVDIntroHook = introHook();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", zeitleiste);
  } else {
    zeitleiste();
  }
})();
