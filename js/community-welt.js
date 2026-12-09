/* ==========================================================================
   Community-Seite: die MUDE-Welt oben links als echte, simulierte Welt.

   Der Planet ist derselbe Shader wie im Screensaver (tools/shader/screensaver/
   ss-planet.glsl, gebaut nach js/mude-welt.shader.js): Kontinente, Meere mit
   weichem Sonnenglanz, zwei Wolkenschichten mit Schatten, Lufthülle, Tag- und
   Nachtseite mit Stadtlichtern – und er dreht sich langsam.

   Er liegt genau dort, wo bisher der gezeichnete CSS-Planet war, das Schild
   „MUDE“ bleibt darüber. Ohne WebGL (oder solange der Shader übersetzt) bleibt
   der CSS-Planet stehen. Der Himmel des Shaders ist schwarz (keine Sterne, kein
   Himmelsfoto – deshalb braucht die Seite keine Quellenangabe dafür).
   ========================================================================== */
(function () {
  "use strict";

  var orbit = document.querySelector(".cm-orbit");
  var planet = orbit && orbit.querySelector(".cm-planet");
  var W = window.WeltraumShader;
  if (!orbit || !planet || !W || !W.webgl || !W.quellen || !W.quellen["ss-planet"]) { return; }

  // Hülle um den Planeten: etwas größer als er, damit die Lufthülle Platz hat.
  // GROESSE = Kantenlänge der Hülle geteilt durch den Durchmesser des Planeten (CSS: inset -39.47 %).
  var GROESSE = 1.7895;
  var huelle = document.createElement("div");
  huelle.className = "cm-welt";
  huelle.setAttribute("aria-hidden", "true");
  var nacht = document.createElement("i");
  nacht.className = "cm-welt__nacht";
  var canvas = document.createElement("canvas");
  huelle.appendChild(nacht);
  huelle.appendChild(canvas);
  planet.insertBefore(huelle, planet.firstChild);

  // Kamera so wählen, dass die Kugel genau den Kreis des CSS-Planeten füllt:
  // Radius im Bild (in halben Bildhöhen) = Brennweite / sqrt(Abstand² − 1), und der soll
  // Planetenradius / halbe Hüllenkante = 1 / GROESSE sein.
  var ABSTAND = 3.4;
  var BRENNWEITE = Math.sqrt(ABSTAND * ABSTAND - 1) / GROESSE;
  var kamera = W.kamera(ABSTAND, 0.2, 0.8, 0);

  W.webgl(canvas, {
    name: "ss-planet",
    einblenden: false,                       // eingeblendet wird die ganze Hülle (CSS), nicht nur das Canvas
    massstab: (window.MUDE_LEISTUNG ? window.MUDE_LEISTUNG.dpr(2) : Math.min(2, window.devicePixelRatio || 1)),
    maxKante: 760,
    schein: [0.5, 0.6],
    uniforms: {
      uStars: 0, uFoto: 0,                    // schwarzer Himmel: die Seite dahinter bleibt sichtbar
      uSonne: 0.3, uSonneH: 0.35, uSonneHell: 0.6,
      uWolken: 0.68, uDrehung: 0.035, uStadt: 1.1,
      uSaat: 4, uExposure: 1.5, uRinge: 0, uGas: 0, uLogoAn: 0,
      uMond: [0, 0, 0, 0], uMond2: [0, 0, 0, 0],
      // Doomsday-Look (Dezember): die Lufthülle leuchtet grün statt blau
      uLuft: document.documentElement.classList.contains("doomsday") ? [0.22, 1.0, 0.48] : [0.3, 0.55, 1]
    },
    bild: function (h) { h.kamera(kamera, BRENNWEITE); },
    wennBereit: function () { orbit.classList.add("cm-orbit--welt"); },
    wennAus: function () { if (huelle.parentNode) { huelle.parentNode.removeChild(huelle); } }
  });
})();
