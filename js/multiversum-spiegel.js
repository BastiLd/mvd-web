/* ==========================================================================
   Multiversum – der Spiegel-Gang (WebGL-Schicht, Multiversum 2.0)

   Liegt UNTER dem Canvas von js/multiversum.js. Inhalt, Suche, Filter,
   Fenster und Entdeckungen sind dieselben wie auf der Karte – hier kommt
   nur dazu, wie man sich bewegt und wie es aussieht. Vorbild sind die
   Videos und Bilder der Inhaber (die Kristallschlucht aus „What If…?“) und
   der Spiegel der Geschichte-Seite:

     Spiegelwand  Links und rechts eine Wand aus zerbrochenem Spiegel: lauter
                  flache Scherben, jede etwas anders gekippt – darum zeigt jede
                  ein anderes, verschobenes Stück Spiegelbild (Gaswolken in den
                  Farben der Stimmung, Lichtpunkte, das Glühen der Lichtsäule).
                  Dazwischen feine helle Risse. Nach oben und unten ohne Ende,
                  kein Boden, keine Decke. Kleine Splitter schweben in der Luft.

     Lichtsäule   Weit vorn in der Mitte eine senkrechte Säule aus Licht (weißer
                  Kern, gelb, orange, rot), Funken steigen auf, Glitzer fällt.

     Welten       Auf Augenhöhe sind große Stücke der Wand selbst Welten – bündig
                  in der Wand, nichts schwebt davor. Jedes ist eine Schublade (ein
                  Universum), zeigt seine Galaxie in seiner Farbe, hat eine feine
                  helle Risskante, und von ihm laufen Sprünge in die Wand wie um
                  einen Einschlag. Beschriftet wie auf der Karte. Vorn MUDE,
                  Creator, Community und die Hauptuniversen, dahinter je Gruppe
                  ein Abschnitt. Der Filter nimmt Spiegel heraus, die Lücken
                  schließen sich.

     Bewegen      Ziehen oder Pfeil links/rechts: umschauen. Mausrad, Wischen
                  oder Pfeil hoch/runter: vor und zurück. Klick: links die Infos.
                  Doppelklick (oder „Hineinfliegen“): Hypersprung, Drehung zum
                  Spiegel, Anflug – dann zerbricht er wie der Spiegel der
                  Geschichte-Seite: Risse laufen vom Aufprall aus, die Scherben
                  kippen, blitzen und fliegen an einem vorbei, die Wand dahinter
                  ist offen und zeigt das Licht der Welt – man fliegt hindurch
                  und landet bei ihrer Erde (Karte).
                  Zurück setzen sich die Scherben wieder zusammen.

   Die Stimmung (Violett, Türkis oder Rosa wie in den Videos) wird je Besuch
   neu gewürfelt. „Bewegung reduzieren“ überspringt die Flüge. Ohne WebGL
   meldet sich die Schicht nicht an – dann zeigt die Seite ruhig die Karte.
   Braucht three.min.js; meldet sich bei js/multiversum.js über
   window.MUDE_SPIEGEL(api) an.
   ========================================================================== */

(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var HALL = 4.2;            // so breit ist der freie Raum in der Mitte (Funken, Splitter)
  var WAND = 4.95;           // so weit von der Mitte stehen die Spiegelwände
  var FLAECHE = WAND - 0.02; // die Welten-Spiegel sitzen bündig in der Wand (ein Hauch davor, sonst flimmert es)
  var AUGE = 0;              // Augenhöhe (die Wände gehen nach oben und unten weiter)
  var FOV = 62;              // Bildwinkel (hochkant breiter, sonst sieht man die Wände nicht)
  var ECKEN = 7;             // Ecken eines Welten-Spiegels
  var SAEULE_WEIT = 75;      // so weit vorn steht die Lichtsäule

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // Drei Stimmungen wie in den Videos der Inhaber – je Besuch eine, leicht verschoben
  var STIMMUNGEN = [
    { name: "Violett", w: 0.5,
      farben: [[0.20, 0.10, 0.56], [0.10, 0.22, 0.74], [0.52, 0.10, 0.56], [0.32, 0.16, 0.72], [0.06, 0.34, 0.56]],
      oben: [0.36, 0.09, 0.48], mitte: [0.12, 0.17, 0.62], unten: [0.05, 0.03, 0.17], saeule: [1.0, 0.52, 0.16], dunst: [0.13, 0.05, 0.22] },
    { name: "Türkis", w: 0.25,
      farben: [[0.04, 0.36, 0.52], [0.06, 0.20, 0.64], [0.05, 0.52, 0.40], [0.16, 0.12, 0.52], [0.03, 0.30, 0.44]],
      oben: [0.05, 0.36, 0.44], mitte: [0.05, 0.18, 0.52], unten: [0.02, 0.05, 0.12], saeule: [1.0, 0.34, 0.08], dunst: [0.03, 0.10, 0.16] },
    { name: "Rosa", w: 0.25,
      farben: [[0.42, 0.08, 0.44], [0.20, 0.08, 0.56], [0.66, 0.18, 0.50], [0.10, 0.16, 0.60], [0.34, 0.06, 0.26]],
      oben: [0.50, 0.12, 0.44], mitte: [0.20, 0.10, 0.50], unten: [0.06, 0.02, 0.13], saeule: [1.0, 0.62, 0.46], dunst: [0.16, 0.04, 0.18] }
  ];

  // dieselbe Drehung wie CSS hue-rotate (Helligkeit bleibt)
  function farbDreh(c, grad) {
    var a = grad * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    return [
      clamp((0.213 + co * 0.787 - si * 0.213) * c[0] + (0.715 - co * 0.715 - si * 0.715) * c[1] + (0.072 - co * 0.072 + si * 0.928) * c[2], 0, 1),
      clamp((0.213 - co * 0.213 + si * 0.143) * c[0] + (0.715 + co * 0.285 + si * 0.14) * c[1] + (0.072 - co * 0.072 - si * 0.283) * c[2], 0, 1),
      clamp((0.213 - co * 0.213 - si * 0.787) * c[0] + (0.715 - co * 0.715 + si * 0.715) * c[1] + (0.072 + co * 0.928 + si * 0.072) * c[2], 0, 1)
    ];
  }

  /* ------------------------------------------------------------ GLSL, das alle teilen */
  var GLSL = [
    "uniform vec3 uKam;",
    "uniform float uZeit;",
    "uniform vec3 uOben;",
    "uniform vec3 uMitte;",
    "uniform vec3 uUnten;",
    "uniform vec3 uSaeule;",
    "uniform vec3 uDunst;",
    "uniform vec3 uF0;",
    "uniform vec3 uF1;",
    "uniform vec3 uF2;",
    "uniform vec3 uF3;",
    "uniform vec3 uF4;",
    "float h11(float x) { return fract(sin(x * 12.9898) * 43758.5453); }",
    "vec2 h22(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }",
    "vec3 h32(vec2 p) { return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); }",
    // die Farbe einer Scherbe (fünf Töne der Stimmung)
    "vec3 tonVon(float k) {",
    "  vec3 c = uF0;",
    "  c = mix(c, uF1, step(0.4, k));",
    "  c = mix(c, uF2, step(0.6, k));",
    "  c = mix(c, uF3, step(0.76, k));",
    "  c = mix(c, uF4, step(0.9, k));",
    "  return c;",
    "}",
    // Was sich in den Spiegeln zeigt (r = Richtung in der Welt): oben Violett/Magenta, unten
    // tiefes Indigo, quer ein blaues Band – und vorn die Lichtsäule (weißer Kern, orange, rot).
    "vec3 umgebung(vec3 r) {",
    "  vec3 c = mix(uUnten, uMitte * 0.7, smoothstep(-0.7, 0.0, r.y));",
    "  c = mix(c, uOben * 0.8, smoothstep(0.0, 0.85, r.y));",
    // ein paar helle Flecken ringsum (wie andere Scherben, die Licht zurückwerfen)
    "  float fleck = pow(max(0.0, sin(r.x * 7.0 + 1.3) * sin(r.y * 6.0 - 0.7) * sin(r.z * 5.0 + 2.1)), 3.0);",
    "  c += mix(uMitte, vec3(0.9, 0.85, 1.0), 0.3) * fleck * 1.2;",
    "  float vorn = max(0.0, -r.z);",
    "  float quer = abs(r.x) / max(0.08, vorn);",
    "  float saeule = exp(-quer * quer * 7.0) * smoothstep(0.05, 0.5, vorn);",
    "  c += mix(uSaeule * vec3(1.0, 0.5, 0.42), vec3(1.0, 0.93, 0.78), exp(-quer * quer * 60.0)) * saeule * 1.7;",
    "  c += uSaeule * pow(vorn, 5.0) * 0.24;",
    "  c += uOben * pow(max(0.0, r.y), 6.0) * 0.7;",
    "  return c;",
    "}",
    "float h31(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }",
    "float vnoise3(vec3 p) {",
    "  vec3 i = floor(p);",
    "  vec3 f = fract(p);",
    "  f = f * f * (3.0 - 2.0 * f);",
    "  float a = h31(i), b = h31(i + vec3(1.0, 0.0, 0.0)), c = h31(i + vec3(0.0, 1.0, 0.0)), d = h31(i + vec3(1.0, 1.0, 0.0));",
    "  float e = h31(i + vec3(0.0, 0.0, 1.0)), g = h31(i + vec3(1.0, 0.0, 1.0)), k = h31(i + vec3(0.0, 1.0, 1.0)), l = h31(i + vec3(1.0, 1.0, 1.0));",
    "  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, g, f.x), mix(k, l, f.x), f.y), f.z);",
    "}",
    // Was ein Spiegelstück zeigt: die Umgebung und darin bunte Gaswolken (andere Welten) und
    // Lichtpunkte. Weil jede Scherbe anders gekippt ist, zeigt jede ein verschobenes Stück davon –
    // genau das macht einen zerbrochenen Spiegel aus (statt flacher Farbflächen wie ein Kirchenfenster).
    // Die Lichtsäule, wie man sie von p aus in Richtung r sähe (sie steht bei x = 0, weit vorn) –
    // so leuchtet sie in der Wand nur dort, wo das Spiegelbild wirklich auf sie trifft
    "vec3 saeuleIm(vec3 p, vec3 r) {",
    "  if (r.z > -0.02) { return vec3(0.0); }",
    "  float t = (uKam.z - " + SAEULE_WEIT.toFixed(1) + " - p.z) / r.z;",
    "  float hx = p.x + r.x * t;",
    "  float hy = p.y + r.y * t - uKam.y;",
    "  float hoehe = 1.0 - smoothstep(30.0, 70.0, abs(hy));",
    "  return (vec3(1.0, 0.93, 0.78) * exp(-hx * hx * 4.0) * 1.5 + uSaeule * exp(-hx * hx * 0.06) * 0.75) * hoehe;",
    "}",
    "vec3 himmelImSpiegel(vec3 r) {",
    "  vec3 c = mix(uUnten, uMitte * 0.7, smoothstep(-0.7, 0.0, r.y));",
    "  c = mix(c, uOben * 0.8, smoothstep(0.0, 0.85, r.y));",
    "  float fleck = pow(max(0.0, sin(r.x * 7.0 + 1.3) * sin(r.y * 6.0 - 0.7) * sin(r.z * 5.0 + 2.1)), 3.0);",
    "  c += mix(uMitte, vec3(0.9, 0.85, 1.0), 0.3) * fleck * 1.2;",
    "  c += uOben * pow(max(0.0, r.y), 6.0) * 0.7;",
    "  return c;",
    "}",
    "vec3 spiegelbildAn(vec3 p, vec3 r) {",
    "  vec3 c = himmelImSpiegel(r) + saeuleIm(p, r);",
    "  float n1 = vnoise3(r * 2.3 + 1.7);",
    "  float n2 = vnoise3(r * 5.7 + 9.1);",
    "  float wolke = smoothstep(0.45, 0.92, n1 * 0.62 + n2 * 0.38);",
    "  c += tonVon(fract(n1 * 2.3 + n2 * 0.7)) * wolke * 1.25;",
    "  vec3 g = r * 26.0;",
    "  float hs = h31(floor(g));",
    "  float stern = step(0.955, hs) * (1.0 - smoothstep(0.0, 0.3, length(fract(g) - 0.5)));",
    "  c += vec3(1.0, 0.95, 0.9) * stern * 1.5;",
    "  return c;",
    "}",
    "vec3 spiegelbild(vec3 r) {",
    "  vec3 c = umgebung(r);",
    "  float n1 = vnoise3(r * 2.3 + 1.7);",
    "  float n2 = vnoise3(r * 5.7 + 9.1);",
    "  float wolke = smoothstep(0.45, 0.92, n1 * 0.62 + n2 * 0.38);",
    "  c += tonVon(fract(n1 * 2.3 + n2 * 0.7)) * wolke * 1.25;",
    "  vec3 g = r * 26.0;",
    "  float hs = h31(floor(g));",
    "  float stern = step(0.955, hs) * (1.0 - smoothstep(0.0, 0.3, length(fract(g) - 0.5)));",
    "  c += vec3(1.0, 0.95, 0.9) * stern * 1.5;",
    "  return c;",
    "}",
    // Das Bild einer Welt: ihre Galaxie in ihrer Farbe, Gas dahinter, Sterne
    "vec3 bildDerWelt(vec2 p, vec3 farbe, float saat) {",
    "  float r = length(p);",
    "  float a = atan(p.y, p.x);",
    "  float arme = 2.0 + floor(fract(saat * 7.31) * 2.0);",
    "  float spirale = a * arme + log(r + 0.04) * 5.5 - uZeit * 0.15 + saat * 6.2831;",
    "  float arm = pow(0.5 + 0.5 * cos(spirale), 2.5);",
    "  float scheibe = exp(-r * 3.3);",
    "  vec3 c = mix(vec3(0.02, 0.015, 0.06), farbe * 0.24, 0.45 + 0.35 * sin(p.x * 2.3 + saat * 17.0) * cos(p.y * 1.9 - saat * 9.0));",
    "  c += farbe * (arm * scheibe * 2.2 + scheibe * 0.35);",
    "  c += mix(farbe, vec3(1.0), 0.6) * exp(-r * r * 40.0) * 1.6;",
    "  vec2 g = p * 14.0 + saat * 31.0;",
    "  vec2 ip = floor(g);",
    "  vec2 fp = fract(g) - 0.5;",
    "  vec3 hs = h32(ip);",
    "  float st = step(0.86, hs.x) * (1.0 - smoothstep(0.0, 0.12, length(fp - (hs.yz - 0.5) * 0.6)));",
    "  c += vec3(0.9, 0.92, 1.0) * st * (0.4 + hs.y);",
    "  return c;",
    "}"
  ].join("\n");

  // Das echte Bild einer Welt aus dem Atlas (js/welten-bilder.js): p wie in bildDerWelt
  // (der Spiegel reicht in der Höhe von -1.12 bis 1.12, in der Breite bis 0.9), platz = Feld im Atlas.
  // Das quadratische Bild füllt die Höhe; links und rechts fällt ein schmaler Rand weg.
  var ATLAS_GLSL = [
    "uniform sampler2D uAtlas;",
    "uniform float uAtlasAn;",
    "uniform float uAtlasSp;",
    "vec3 atlasBild(vec2 p, float platz) {",
    // runden: beim Weiterreichen an den Pixel-Shader wird aus 0.0 sonst gern -0.0000001 (= Spalte 6, Streifen)
    "  platz = floor(platz + 0.5);",
    "  vec2 uv = clamp(p / 2.3 + 0.5, 0.012, 0.988);",
    "  vec2 zelle = vec2(mod(platz, uAtlasSp), floor(platz / uAtlasSp));",
    "  vec2 a = vec2((zelle.x + uv.x) / uAtlasSp, 1.0 - (zelle.y + 1.0 - uv.y) / uAtlasSp);",
    "  return texture2D(uAtlas, a).rgb;",
    "}"
  ].join("\n");

  window.MUDE_SPIEGEL = function (api) {
    var THREE = window.THREE;
    var canvas = document.getElementById("mv-gl");
    if (!THREE || !canvas || !api.drawers) { return null; }
    // Zum Ausprobieren der Ersatzansicht: multiversum-spiegel.html?ohne-gl
    if (/[?&]ohne-gl\b/.test(window.location.search)) { return null; }

    // Leistungs-Zentrale (js/leistung.js): Kantenglättung, Pixeldichte und Atlas-Größe je Gerät
    var L = window.MUDE_LEISTUNG;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: L ? L.msaa(true) : true, alpha: false, powerPreference: "high-performance" });
    } catch (e) { return null; }
    if (!renderer.getContext()) { return null; }
    if (L && L.meldeGl) { L.meldeGl(renderer.getContext()); }

    var rnd = Math.random;
    var ruhig = !!api.reduced;

    /* ------------------------------------------------------------ Stimmung dieses Besuchs */
    var wurf = rnd(), ST = STIMMUNGEN[0];
    for (var si = 0, acc = 0; si < STIMMUNGEN.length; si++) { acc += STIMMUNGEN[si].w; if (wurf <= acc) { ST = STIMMUNGEN[si]; break; } }
    // zum Prüfen: multiversum-spiegel.html?stimmung=0 (Violett), 1 (Türkis), 2 (Rosa)
    var erzwungen = /[?&]stimmung=(\d)/.exec(window.location.search);
    if (erzwungen && STIMMUNGEN[+erzwungen[1]]) { ST = STIMMUNGEN[+erzwungen[1]]; }
    var DREH = (rnd() - 0.5) * 24;
    function farbe(c) { var d = farbDreh(c, DREH); return new THREE.Vector3(d[0], d[1], d[2]); }
    var U = {
      uKam: { value: new THREE.Vector3() },
      uZeit: { value: 0 },
      uOben: { value: farbe(ST.oben) },
      uMitte: { value: farbe(ST.mitte) },
      uUnten: { value: farbe(ST.unten) },
      uSaeule: { value: new THREE.Vector3(ST.saeule[0], ST.saeule[1], ST.saeule[2]) },
      uDunst: { value: farbe(ST.dunst) },
      uF0: { value: farbe(ST.farben[0]) },
      uF1: { value: farbe(ST.farben[1]) },
      uF2: { value: farbe(ST.farben[2]) },
      uF3: { value: farbe(ST.farben[3]) },
      uF4: { value: farbe(ST.farben[4]) },
      // Bilder der Welten (js/welten-bilder.js): ein Atlas mit allen Bildern, blendet ein, sobald geladen
      uAtlas: { value: null },
      uAtlasAn: { value: 0 },
      uAtlasSp: { value: 6 }
    };
    var LOOK = { stimmung: ST.name, dreh: Math.round(DREH), saat: Math.floor(rnd() * 900) };

    var dunst = U.uDunst.value;
    renderer.setClearColor(new THREE.Color(dunst.x * 0.7, dunst.y * 0.7, dunst.z * 0.7), 1);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 420);
    var grob = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var dprMax = grob ? 1.5 : 2;
    var dpr = L ? L.dpr(dprMax) : Math.min(window.devicePixelRatio || 1, dprMax);   // die Wand ist ein teurer Shader

    /* ------------------------------------------------------------ Spiegelwand (links und rechts)
       Zwei große Flächen, die mit der Kamera mitwandern. Das Muster aus Scherben steht fest in der
       Welt (Voronoi-Zellen über Länge und Höhe der Wand); jede Scherbe ist etwas anders gekippt. */
    var WAND_VS = [
      "varying vec3 vW;",
      "void main() {",
      "  vec4 w = modelMatrix * vec4(position, 1.0);",
      "  vW = w.xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * w;",
      "}"
    ].join("\n");
    var WAND_FS = [
      GLSL,
      "uniform float uSeite;",
      "uniform float uSaat;",
      "uniform vec4 uLoch;",          // Loch für einen zerbrechenden Welten-Spiegel: y, z, halbe Breite, halbe Höhe
      "uniform float uLochAn;",
      "uniform vec4 uScheiben[8];",   // die nächsten Welten-Spiegel dieser Wand: y, z, Größe, Saat
      "varying vec3 vW;",
      "void main() {",
      // hinter einem zerbrechenden Welten-Spiegel ist die Wand offen – dort liegt seine Welt
      "  if (uLochAn > 0.5) {",
      "    vec2 lp = vec2((vW.z - uLoch.y) / uLoch.z, (vW.y - uLoch.x) / uLoch.w);",
      "    if (dot(lp, lp) < 1.0) { discard; }",
      "  }",
      "  vec2 q = vec2(vW.z, vW.y) / 0.62 + uSaat;",
      "  vec2 n = floor(q);",
      "  vec2 f = fract(q);",
      "  vec2 mg = vec2(0.0);",
      "  vec2 mr = vec2(0.0);",
      "  float md = 8.0;",
      "  for (int j = -1; j <= 1; j++) {",
      "    for (int i = -1; i <= 1; i++) {",
      "      vec2 g = vec2(float(i), float(j));",
      "      vec2 r = g + 0.12 + 0.76 * h22(n + g) - f;",
      "      float d = dot(r, r);",
      "      if (d < md) { md = d; mr = r; mg = g; }",
      "    }",
      "  }",
      "  float kante = 8.0;",
      "  for (int j = -2; j <= 2; j++) {",
      "    for (int i = -2; i <= 2; i++) {",
      "      vec2 g = mg + vec2(float(i), float(j));",
      "      vec2 r = g + 0.12 + 0.76 * h22(n + g) - f;",
      "      vec2 dd = r - mr;",
      "      if (dot(dd, dd) > 0.00001) { kante = min(kante, dot(0.5 * (mr + r), normalize(dd))); }",
      "    }",
      "  }",
      "  vec3 h = h32(n + mg);",
      // jede Scherbe ist in zwei spitze Hälften gebrochen (eigene Neigung)
      "  vec2 mitte = n + mg + 0.12 + 0.76 * h22(n + mg);",
      "  float wa = h.x * 6.2831;",
      "  vec2 ri = vec2(cos(wa), sin(wa));",
      "  float teil = dot(n + f - mitte, ri) - (h.y - 0.5) * 0.3;",
      "  float halb = step(0.0, teil);",
      "  vec3 hh = fract(h * (1.0 + halb * 7.31) + halb * 0.37);",
      "  float fern = clamp(fwidth(q.x) * 4.0, 0.0, 1.0);",
      "  vec3 nn = normalize(vec3(-uSeite, 0.0, 0.0) + vec3(0.0, (hh.y - 0.5) * 0.22, (hh.x - 0.5) * 0.26) * (1.0 - fern));",
      "  vec3 V = normalize(vW - uKam);",
      "  vec3 R = reflect(V, nn);",
      "  float ndv = max(0.0, dot(-V, nn));",
      "  float fres = pow(1.0 - ndv, 2.5);",
      // jede Scherbe zeigt ihr eigenes, verschobenes Stück Spiegelbild
      "  vec3 col = tonVon(hh.z) * (0.035 + 0.09 * ndv) * (1.0 - fern * 0.6) + spiegelbildAn(vW, R) * (0.45 + 0.55 * fres) * (0.8 + 0.2 * mix(hh.x, 0.5, fern));",
      "  float funk = pow(max(0.0, sin(uZeit * (0.35 + h.y) + h.x * 50.0)), 30.0) * step(0.6, h.y);",
      "  col += vec3(0.95, 0.9, 1.0) * funk * 0.8;",
      // Risse: feine helle Linien (das Licht fängt sich im gebrochenen Glas), daneben ein Hauch
      // Schatten – keine dunklen Bleistege wie bei einem Kirchenfenster. In der Ferne weich.
      "  float w = fwidth(kante) + 0.0015;",
      "  float weit = clamp(fwidth(q.x) * 10.0, 0.0, 1.0);",
      "  float riss = 1.0 - smoothstep(0.0, w * 1.4, kante);",
      "  float wt = fwidth(teil) + 0.0015;",
      "  float riss2 = (1.0 - smoothstep(0.0, wt * 1.3, abs(teil))) * 0.6;",
      "  float schatten = smoothstep(w, w * 5.0, kante);",
      "  col *= mix(0.72 + 0.28 * schatten, 1.0, weit);",
      "  col += vec3(0.85, 0.9, 1.0) * max(riss, riss2) * (0.4 + 0.6 * fres) * (1.0 - weit);",
      // Sprünge, die von den Welten-Spiegeln aus in die Wand laufen (wie um einen Einschlag):
      // Speichen nach außen und ein Ring aus kurzen Querrissen
      "  float sprung = 0.0;",
      "  for (int i = 0; i < 8; i++) {",
      "    vec4 s = uScheiben[i];",
      "    if (s.z > 0.0) {",
      "      vec2 d = vec2(vW.z - s.y, vW.y - s.x);",
      "      float r = length(d * vec2(1.25, 1.0)) / s.z;",
      "      if (r > 0.85 && r < 3.4) {",
      "        float a0 = atan(d.y, d.x);",
      "        float zahl = 9.0 + floor(fract(s.w * 7.3) * 6.0);",
      "        float k0 = a0 / 6.2831853 * zahl + s.w * 13.0;",
      "        float nr = floor(k0 + 0.5);",
      "        float sek = mod(nr, zahl);",
      // ein kleiner Knick je Stück: der Riss läuft gerade, springt aber an zwei, drei Stellen etwas zur Seite
      "        float knick = (fract(sin(sek * 37.1 + floor(r * 2.2) * 5.3 + s.w * 11.0) * 43758.5453) - 0.5) * 0.05;",
      "        float k = (a0 + knick) / 6.2831853 * zahl + s.w * 13.0;",
      "        float laenge = 1.5 + fract(sin(sek * 12.9898 + s.w * 78.233) * 43758.5453) * 1.9;",
      "        float halbB = 0.016 * zahl / (6.2831853 * max(0.2, length(d)));",
      "        float linie = (1.0 - smoothstep(halbB, halbB * 2.6, abs(k - nr))) * (1.0 - smoothstep(laenge - 0.6, laenge, r));",
      // der Ring: kurze gerade Querrisse zwischen zwei Speichen (je Stück ein eigener Abstand)
      "        float sektor = mod(floor(k0), zahl);",
      "        float u = fract(k0) - 0.5;",
      "        float ringR = (1.16 + fract(sin(sektor * 7.7 + s.w * 3.1) * 43758.5453) * 0.3) / cos(u * 6.2831853 / zahl);",
      "        float ring = (1.0 - smoothstep(0.01, 0.026, abs(r - ringR) * s.z)) * step(0.35, fract(sin(sektor * 3.3 + s.w) * 43758.5453));",
      "        sprung = max(sprung, max(linie, ring * 0.8));",
      "      }",
      "    }",
      "  }",
      "  col += vec3(0.92, 0.95, 1.0) * sprung * (0.55 + 0.5 * fres) * (1.0 - weit * 0.7);",
      // das Licht der Säule fällt auf die Wand, nach oben und unten wird es dunkler
      "  float zurSaeule = length(vec2(vW.x, vW.z - (uKam.z - " + SAEULE_WEIT.toFixed(1) + ")));",
      "  col += uSaeule * exp(-zurSaeule * 0.05) * 0.35;",
      "  col *= 1.0 - smoothstep(5.0, 34.0, abs(vW.y - uKam.y)) * 0.55;",
      "  float dist = length(vW - uKam);",
      "  vec3 ferne = mix(uDunst, uSaeule * 0.32, smoothstep(45.0, 90.0, -(vW.z - uKam.z)) * 0.3);",
      "  col = mix(col, ferne, smoothstep(9.0, 75.0, dist) * 0.92);",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");
    function wandFlaeche(seite) {
      var g = new THREE.PlaneGeometry(190, 130, 1, 1);
      g.rotateY(seite < 0 ? Math.PI / 2 : -Math.PI / 2);
      g.translate(seite * WAND, 0, -62);
      var scheiben = [];
      for (var k = 0; k < 8; k++) { scheiben.push(new THREE.Vector4(0, 0, 0, 0)); }
      var m = new THREE.ShaderMaterial({
        uniforms: Object.assign({}, U, {
          uSeite: { value: seite }, uSaat: { value: LOOK.saat + (seite > 0 ? 37 : 0) },
          uLoch: { value: new THREE.Vector4(0, 0, 1, 1) }, uLochAn: { value: 0 }, uScheiben: { value: scheiben }
        }),
        vertexShader: WAND_VS, fragmentShader: WAND_FS, side: THREE.DoubleSide,
        extensions: { derivatives: true }
      });
      var mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }
    var waende = [wandFlaeche(-1), wandFlaeche(1)];

    /* ------------------------------------------------------------ Splitter in der Luft
       Kleine Spiegelsplitter, die in der Schlucht schweben und Licht fangen. Sie wandern mit
       der Kamera mit. (Aus der Wand ragt nichts mehr – die Wand ist eine glatte Spiegelwand.) */
    var SCHERBE_VS = [
      "attribute vec4 aTon;",
      "varying vec3 vW;",
      "varying vec3 vN;",
      "varying vec4 vTon;",
      "void main() {",
      "  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);",
      "  vW = w.xyz;",
      "  vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));",
      "  vTon = aTon;",
      "  gl_Position = projectionMatrix * viewMatrix * w;",
      "}"
    ].join("\n");
    var SCHERBE_FS = [
      GLSL,
      "varying vec3 vW;",
      "varying vec3 vN;",
      "varying vec4 vTon;",
      "void main() {",
      "  vec3 N = normalize(vN);",
      "  vec3 V = normalize(vW - uKam);",
      "  if (dot(N, V) > 0.0) { N = -N; }",
      "  vec3 R = reflect(V, N);",
      "  float fres = pow(1.0 - max(0.0, dot(-V, N)), 2.5);",
      "  vec3 col = tonVon(vTon.x) * 0.3 + spiegelbild(R) * (0.55 + 0.45 * fres);",
      "  col += vec3(1.0) * pow(max(0.0, sin(uZeit * (0.5 + vTon.y) + vTon.z * 40.0)), 40.0) * 0.8;",
      "  float d = length(vW - uKam);",
      "  col = mix(col, uDunst, smoothstep(12.0, 90.0, d) * 0.9);",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");
    var scherbenMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: SCHERBE_VS, fragmentShader: SCHERBE_FS, side: THREE.DoubleSide });
    function scherbenFeld(anzahl, form, setze) {
      var geo = form.clone();
      var ton = new Float32Array(anzahl * 4);
      for (var i = 0; i < anzahl; i++) { ton[i * 4] = rnd(); ton[i * 4 + 1] = rnd(); ton[i * 4 + 2] = rnd(); ton[i * 4 + 3] = rnd(); }
      geo.setAttribute("aTon", new THREE.InstancedBufferAttribute(ton, 4));
      var mesh = new THREE.InstancedMesh(geo, scherbenMat, anzahl);
      mesh.frustumCulled = false;
      var daten = [];
      for (var k = 0; k < anzahl; k++) { daten.push(setze({}, k)); }
      scene.add(mesh);
      return { mesh: mesh, daten: daten };
    }
    var splitterForm = new THREE.BufferGeometry();
    splitterForm.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.55, -0.3, 0, 0, 0.7, 0], 3));
    var schwebend = scherbenFeld(ruhig ? 60 : 140, splitterForm, function (d) {
      d.x = (rnd() - 0.5) * (HALL * 1.9); d.y = AUGE + (rnd() - 0.5) * 9; d.z = -rnd() * 80;
      d.rx = rnd() * TAU; d.ry = rnd() * TAU; d.vx = (rnd() - 0.5) * 0.6; d.vy = (rnd() - 0.5) * 0.5;
      d.s = 0.03 + Math.pow(rnd(), 3) * 0.15; d.w = rnd() * TAU;
      return d;
    });
    var dummy = new THREE.Object3D();
    function felderSetzen(dt) {
      schwebend.daten.forEach(function (d, k) {
        if (!ruhig) {
          d.rx += dt * d.vx; d.ry += dt * d.vy;
          d.y += Math.sin(zeit * 0.4 + d.w) * dt * 0.05;
        }
        var zz = d.z + Math.round((kam.z - 30 - d.z) / 80) * 80;
        dummy.position.set(d.x + Math.sin(zeit * 0.2 + d.w) * 0.2, d.y, zz);
        dummy.rotation.set(d.rx, d.ry, 0);
        dummy.scale.setScalar(d.s);
        dummy.updateMatrix();
        schwebend.mesh.setMatrixAt(k, dummy.matrix);
      });
      schwebend.mesh.instanceMatrix.needsUpdate = true;
    }

    /* ------------------------------------------------------------ Lichtsäule weit vorn */
    var saeule = new THREE.Mesh(new THREE.PlaneGeometry(34, 170), new THREE.ShaderMaterial({
      uniforms: { uZeit: U.uZeit, uSaeule: U.uSaeule },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: [
        "uniform float uZeit;",
        "uniform vec3 uSaeule;",
        "varying vec2 vUv;",
        "float h(float x) { return fract(sin(x * 91.7) * 43758.5453); }",
        "void main() {",
        "  float x = (vUv.x - 0.5) * 2.0;",
        "  float ax = abs(x);",
        // senkrechte Lichtfasern, die nach oben ziehen
        "  float spalte = floor((x + 1.0) * 70.0);",
        "  float faser = 0.6 + 0.4 * sin(vUv.y * (30.0 + h(spalte) * 60.0) - uZeit * (2.0 + h(spalte + 3.0) * 4.0) + h(spalte) * 40.0);",
        "  float kern = exp(-ax * ax * 900.0) * 2.2;",
        "  float mitte = exp(-ax * ax * 120.0) * (0.75 + 0.25 * faser);",
        "  float aussen = exp(-ax * ax * 14.0) * (0.55 + 0.45 * faser);",
        "  float hof = exp(-ax * 2.6) * 0.35;",
        "  vec3 c = vec3(1.0, 0.98, 0.92) * kern + mix(uSaeule, vec3(1.0, 0.9, 0.55), 0.55) * mitte",
        "          + uSaeule * aussen * 0.9 + vec3(0.85, 0.16, 0.10) * hof;",
        "  float rand = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);",
        "  gl_FragColor = vec4(c * rand, 1.0);",
        "}"
      ].join("\n"),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    scene.add(saeule);

    // Schein-Textur (runder, weicher Fleck) für Funken und Glitzer
    function scheinTextur() {
      var c = document.createElement("canvas");
      c.width = c.height = 64;
      var g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.3, "rgba(255,255,255,0.45)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    var SCHEIN = scheinTextur();

    // Funken steigen auf (warm), Glitzer fällt (kalt) – rund um die Kamera
    function teilchen(n, farbe, groesse, steigt) {
      var pos = new Float32Array(n * 3), daten = [];
      for (var i = 0; i < n; i++) {
        daten.push({ x: (rnd() - 0.5) * HALL * 2.1, y: -8 + rnd() * 18, z: -rnd() * 70, v: (0.2 + rnd() * 0.8) * steigt, w: rnd() * TAU });
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      var p = new THREE.Points(geo, new THREE.PointsMaterial({ map: SCHEIN, color: farbe, size: groesse,
        transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      p.frustumCulled = false;
      scene.add(p);
      return { n: n, pos: pos, daten: daten, geo: geo };
    }
    var funken = teilchen(ruhig ? 160 : 420, new THREE.Color(1.0, 0.62, 0.25), 0.11, 1);
    var glitzer = teilchen(ruhig ? 120 : 300, new THREE.Color(0.8, 0.85, 1.0), 0.07, -0.45);
    function teilchenZeichnen(T, dt) {
      for (var k = 0; k < T.n; k++) {
        var f = T.daten[k];
        f.y += f.v * dt * (ruhig ? 0 : 1);
        if (f.y > 10) { f.y -= 18; }
        if (f.y < -8) { f.y += 18; }
        var zz = kam.z + f.z;
        if (zz > kam.z + 3) { f.z -= 70; zz -= 70; }
        if (zz < kam.z - 70) { f.z += 70; zz += 70; }
        T.pos[k * 3] = f.x + Math.sin(zeit * 0.7 + f.w) * 0.3;
        T.pos[k * 3 + 1] = f.y;
        T.pos[k * 3 + 2] = zz;
      }
      T.geo.attributes.position.needsUpdate = true;
    }

    /* ------------------------------------------------------------ Welten-Spiegel (die Universen) */
    var D_ALL = api.drawers;
    var N = D_ALL.length;
    var WELT_VS = [
      "attribute float aEcke;",
      "attribute float aRand;",
      "attribute vec3 aFarbe;",
      "attribute vec4 aDaten;",    // x = Saat, y = Maus darüber, z = Drehung der Ecken
      "attribute vec4 aE1;",       // Radien der Ecken 0–3
      "attribute vec4 aE2;",       // Radien der Ecken 4–6
      "varying vec2 vP;",
      "varying float vRand;",
      "varying vec3 vFarbe;",
      "varying vec4 vDaten;",
      "varying vec3 vW;",
      "varying vec3 vN;",
      "void main() {",
      "  vec2 p = vec2(0.0);",
      "  if (aEcke >= 0.0) {",
      "    float r = aEcke < 4.0 ? (aEcke < 2.0 ? (aEcke < 1.0 ? aE1.x : aE1.y) : (aEcke < 3.0 ? aE1.z : aE1.w))",
      "                          : (aEcke < 6.0 ? (aEcke < 5.0 ? aE2.x : aE2.y) : aE2.z);",
      "    float a = (aEcke + 0.5) / " + ECKEN.toFixed(1) + " * 6.2831853 + aDaten.z;",
      "    p = vec2(cos(a) * 0.8, sin(a)) * r;",
      "  }",
      "  vP = p;",
      "  vRand = aRand;",
      "  vFarbe = aFarbe;",
      "  vDaten = aDaten;",
      "  vec4 w = modelMatrix * instanceMatrix * vec4(p, 0.0, 1.0);",
      "  vW = w.xyz;",
      "  vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));",
      "  gl_Position = projectionMatrix * viewMatrix * w;",
      "}"
    ].join("\n");
    var WELT_FS = [
      GLSL,
      ATLAS_GLSL,
      "varying vec2 vP;",
      "varying float vRand;",
      "varying vec3 vFarbe;",
      "varying vec4 vDaten;",   // w = Platz des Bildes im Atlas + 1 (0 = kein Bild, dann die gemalte Galaxie)
      "varying vec3 vW;",
      "varying vec3 vN;",
      "void main() {",
      "  vec3 c = bildDerWelt(vP, vFarbe, vDaten.x) * (0.82 + 0.4 * vDaten.y);",
      // Hat die Welt ein Bild, zeigt ihr Spiegel es – zum Rand hin etwas dunkler, beim Darüberfahren heller
      "  if (vDaten.w > 0.5 && uAtlasAn > 0.0) {",
      "    vec3 b = atlasBild(vP, vDaten.w - 1.0);",
      "    b *= mix(0.5, 1.0, smoothstep(0.0, 0.5, vRand)) * (0.9 + 0.28 * vDaten.y);",
      "    c = mix(c, b, uAtlasAn);",
      "  }",
      "  vec3 N = normalize(vN);",
      "  vec3 V = normalize(vW - uKam);",
      "  if (dot(N, V) > 0.0) { N = -N; }",
      "  vec3 R = reflect(V, N);",
      "  float fres = pow(1.0 - max(0.0, dot(-V, N)), 3.0);",
      "  c = c + spiegelbildAn(vW, R) * (0.1 + 0.5 * fres);",
      // ein Lichtstreif wandert langsam über das Glas
      "  float glanz = 1.0 - smoothstep(0.0, 0.1, abs(fract(dot(vP, vec2(0.5, 0.35)) - uZeit * 0.09 + vDaten.x) - 0.5));",
      "  c += vec3(0.75, 0.82, 1.0) * glanz * 0.18;",
      // der Rand: eine feine helle Risskante wie in der Wand, innen ein Hauch der Farbe der Gruppe
      "  float kante = 1.0 - smoothstep(0.0, 0.016 + fwidth(vRand) * 1.5, vRand);",
      "  float innen = 1.0 - smoothstep(0.0, 0.16, vRand);",
      "  c += vFarbe * innen * (0.25 + 0.45 * vDaten.y);",
      "  c += vec3(0.92, 0.95, 1.0) * kante * (0.8 + 0.6 * vDaten.y);",
      "  float d = length(vW - uKam);",
      "  c = mix(c, uDunst, smoothstep(18.0, 95.0, d) * 0.85);",
      "  gl_FragColor = vec4(c, 1.0);",
      "}"
    ].join("\n");
    var weltGeo = (function () {
      var pos = [], ecke = [], rand = [];
      for (var i = 0; i < ECKEN; i++) {
        pos.push(0, 0, 0, 0, 0, 0, 0, 0, 0);
        ecke.push(-1, i, (i + 1) % ECKEN);
        rand.push(1, 0, 0);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("aEcke", new THREE.Float32BufferAttribute(ecke, 1));
      g.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 1));
      g.setAttribute("aFarbe", new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute("aDaten", new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4));
      g.setAttribute("aE1", new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4));
      g.setAttribute("aE2", new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4));
      return g;
    })();
    var welten = new THREE.InstancedMesh(weltGeo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: WELT_VS, fragmentShader: WELT_FS, side: THREE.DoubleSide,
      extensions: { derivatives: true } }), N);
    welten.frustumCulled = false;
    scene.add(welten);

    // Das Bild einer Welt (js/welten-bilder.js) – oder null, dann bleibt die gemalte Galaxie
    function bildVon(D) {
      var W = window.MUDE_WELTBILDER, o = D.obj || {};
      var b = W && W.fuer ? W.fuer(o.real ? o.real.id : o.id) : null;
      return b && b.platz >= 0 ? b : null;       // nur Bilder mit einem Platz im Atlas
    }
    // Der Atlas mit allen Bildern: am Handy die kleine Fassung (256 statt 512 Pixel je Bild)
    var atlasDa = false;
    (function () {
      var W = window.MUDE_WELTBILDER;
      if (!W || !W.atlas) { return; }
      U.uAtlasSp.value = W.atlas.spalten;
      // gross (4032 px, 62 MB Grafikspeicher), mittel (3024) oder klein (2016) – je nach Gerätegruppe und Einstellung
      var sorte = L ? L.atlas(grob ? "klein" : "gross") : (grob ? "klein" : "gross");
      new THREE.TextureLoader().load(W.atlas[sorte] || W.atlas.gross, function (tex) {
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        U.uAtlas.value = tex;
        atlasDa = true;
        if (ruhig) { U.uAtlasAn.value = 1; }
      });
    })();

    // Abschnitte: Eingang (MUDE und Hauptuniversen), MUDE-Welten, dann die Gruppen
    var ORDNUNG = ["eingang", "eigen", "comics", "whatif", "mcuzweige", "spider", "serien", "filme", "spiele", "medien"];
    var NAMEN = { eingang: "MUDE und Hauptuniversen", eigen: "MUDE-Welten" };
    (api.districts || []).forEach(function (d) { NAMEN[d.id] = d.name; });
    var FARBE = { eingang: 44, eigen: 2 };
    (api.districts || []).forEach(function (d) { FARBE[d.id] = d.hue; });

    var E = D_ALL.map(function (D, i) {
      var sec = D.district === "mitte" || D.district === "haupt" ? "eingang" : D.district;
      var s = D.kind === "mude" ? 2.6 : (D.district === "haupt" ? 2 + (D.G - 1500) / 1200 :
        (D.kind === "creator" || D.kind === "community" ? 1.45 + D.G / 3600 : 0.95 + (D.G - 560) / 1100));
      var prio = D.kind === "mude" ? 0 : (D.district === "haupt" ? 1 : (D.kind === "creator" ? 2 : (D.kind === "community" ? 3 : 4)));
      // die Form des Spiegels: sieben Ecken, jede etwas anders weit draußen (bleibt konvex)
      var radien = [];
      for (var k = 0; k < ECKEN; k++) { radien.push(0.88 + rnd() * 0.24); }
      return { D: D, i: i, sec: sec, prio: prio, s: s, y: AUGE - 0.4 + rnd() * 1.0, saat: rnd(), dreh: rnd() * TAU / ECKEN, radien: radien, bild: bildVon(D),
        x: 0, z: 0, tx: 0, tz: 0, seite: 1, sicht: 0, soll: 0, hover: 0, kaputt: 0, sx: -1, sy: -1, spx: 0, sd: 0 };
    });
    (function () {
      var fa = weltGeo.attributes.aFarbe.array, da = weltGeo.attributes.aDaten.array, e1 = weltGeo.attributes.aE1.array, e2 = weltGeo.attributes.aE2.array;
      E.forEach(function (e) {
        var c = new THREE.Color().setHSL(((e.D.hue % 360) + 360) % 360 / 360, 0.85, 0.58);
        e.farbe = c;
        fa[e.i * 3] = c.r; fa[e.i * 3 + 1] = c.g; fa[e.i * 3 + 2] = c.b;
        da[e.i * 4] = e.saat; da[e.i * 4 + 1] = 0; da[e.i * 4 + 2] = e.dreh; da[e.i * 4 + 3] = e.bild ? e.bild.platz + 1 : 0;
        e1[e.i * 4] = e.radien[0]; e1[e.i * 4 + 1] = e.radien[1]; e1[e.i * 4 + 2] = e.radien[2]; e1[e.i * 4 + 3] = e.radien[3];
        e2[e.i * 4] = e.radien[4]; e2[e.i * 4 + 1] = e.radien[5]; e2[e.i * 4 + 2] = e.radien[6]; e2[e.i * 4 + 3] = 1;
      });
      weltGeo.attributes.aFarbe.needsUpdate = true;
      weltGeo.attributes.aE1.needsUpdate = true;
      weltGeo.attributes.aE2.needsUpdate = true;
    })();
    var byD = new Map();
    E.forEach(function (e) { byD.set(e.D, e); });
    var reihe = E.slice().sort(function (a, b) { return ORDNUNG.indexOf(a.sec) - ORDNUNG.indexOf(b.sec) || a.prio - b.prio || a.i - b.i; });

    // Lage und Ausrichtung eines Welten-Spiegels: bündig in der Wand, Blick zur Schlucht hin
    function groesseVon(e) { return e.s * 0.8; }
    function drehungVon(e) { return -e.seite * Math.PI / 2; }
    function gierVon(e) { return e.seite * Math.PI / 2; }           // so schaut die Kamera genau auf ihn
    function normaleVon(e) { var r = drehungVon(e); return [Math.sin(r), 0, Math.cos(r)]; }
    function eckenVon(e) {           // die Ecken im Spiegel selbst (wie im Shader)
      var out = [];
      for (var k = 0; k < ECKEN; k++) {
        var a = (k + 0.5) / ECKEN * TAU + e.dreh, r = e.radien[k];
        out.push([Math.cos(a) * 0.8 * r, Math.sin(a) * r]);
      }
      return out;
    }

    var tore = [];          // Abschnitte: [{sec, z, name, hue}] – ihr Name schwebt über den Spiegeln
    var gangEnde = -20;

    // Wohin jeder sichtbare Spiegel gehört (Lücken schließen sich)
    function ordnen(sofort) {
      tore = [];
      var z = -6, links = true;
      ORDNUNG.forEach(function (sec) {
        var liste = reihe.filter(function (e) { return e.sec === sec && api.passes(e.D.obj); });
        if (!liste.length) { return; }
        if (sec !== "eingang") { z -= 4; }
        tore.push({ sec: sec, z: z + 2, name: NAMEN[sec] || sec, hue: FARBE[sec] || 44 });
        liste.forEach(function (e, k) {
          e.seite = links ? -1 : 1;
          links = !links;
          e.tx = e.seite * FLAECHE;
          e.tz = z;
          z -= k % 2 ? Math.max(2.9, e.s * 1.55) : 1.1;
        });
        z -= 2;
      });
      gangEnde = z - 4;
      E.forEach(function (e) {
        e.soll = api.passes(e.D.obj) ? 1 : 0;
        if (sofort || e.sicht === 0) { e.x = e.tx; e.z = e.tz; }
        if (sofort) { e.sicht = e.soll; }
      });
    }

    /* ------------------------------------------------------------ Sternstreifen (Hypersprung) */
    var NS = 900;
    var streifPos = new Float32Array(NS * 6);
    var streifDaten = [];
    for (var sti = 0; sti < NS; sti++) {
      var sa = rnd() * TAU, sr = 0.6 + rnd() * (HALL + 2);
      streifDaten.push({ x: Math.cos(sa) * sr, y: AUGE + Math.sin(sa) * sr * 0.9, z: -rnd() * 60 });
    }
    var streifGeo = new THREE.BufferGeometry();
    streifGeo.setAttribute("position", new THREE.BufferAttribute(streifPos, 3));
    var streifMat = new THREE.LineBasicMaterial({ color: 0xffe8c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    var streifen = new THREE.LineSegments(streifGeo, streifMat);
    streifen.frustumCulled = false;
    scene.add(streifen);

    /* ------------------------------------------------------------ Der Bruch eines Welten-Spiegels
       Wie der Spiegel der Geschichte-Seite (js/geschichte-intro.js): Voronoi-Zellen um den
       Aufprall – innen winzige Splitter, außen lange Scherben. Jede Scherbe ist ein flaches
       Prisma: vorn das Bild der Welt, hinten Spiegelglas, dazwischen eine helle Kante. */
    function schnitt(poly, nx, ny, c) {
      var out = [];
      for (var i = 0; i < poly.length; i++) {
        var a = poly[i], b = poly[(i + 1) % poly.length];
        var da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
        if (da <= 0) { out.push(a); }
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          var t = da / (da - db);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      return out;
    }
    function flaeche(p) {
      var a = 0, cx = 0, cy = 0;
      for (var i = 0; i < p.length; i++) {
        var x0 = p[i][0], y0 = p[i][1], x1 = p[(i + 1) % p.length][0], y1 = p[(i + 1) % p.length][1], cr = x0 * y1 - x1 * y0;
        a += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
      }
      a *= 0.5;
      if (Math.abs(a) < 1e-7) { return { a: 0, x: p[0][0], y: p[0][1] }; }
      return { a: Math.abs(a), x: cx / (6 * a), y: cy / (6 * a) };
    }
    function bruchMuster(umriss, ix, iy, ziel) {
      var seeds = [];
      function add(x, y) { if (Math.abs(x) < 1.2 && Math.abs(y) < 1.2) { seeds.push([x, y]); } }
      for (var i = 0; i < Math.round(ziel * 0.16); i++) {
        var a = rnd() * TAU, r = 0.02 + Math.pow(rnd(), 0.8) * 0.16;
        add(ix + Math.cos(a) * r, iy + Math.sin(a) * r);
      }
      var sp = [], nSp = 8 + Math.floor(rnd() * 5);
      for (var k = 0; k < nSp; k++) { sp.push(k / nSp * TAU + (rnd() - 0.5) * 0.45); }
      var rr = 0.22;
      for (var ring = 0; ring < 5; ring++) {
        for (var j = 0; j < sp.length; j++) {
          if (rnd() < 0.2) { continue; }
          var a0 = sp[j], a1 = j + 1 < sp.length ? sp[j + 1] : sp[0] + TAU;
          var am = a0 + (a1 - a0) * (0.35 + rnd() * 0.3), r2 = rr * (0.85 + rnd() * 0.3);
          add(ix + Math.cos(am) * r2, iy + Math.sin(am) * r2);
        }
        rr *= 1.45 + rnd() * 0.3;
      }
      var rect = [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]], zellen = [];
      seeds.forEach(function (s, i) {
        var order = [];
        seeds.forEach(function (o, j) { if (j !== i) { order.push([(o[0] - s[0]) * (o[0] - s[0]) + (o[1] - s[1]) * (o[1] - s[1]), j]); } });
        order.sort(function (a, b) { return a[0] - b[0]; });
        var poly = rect;
        for (var q = 0; q < order.length && poly.length >= 3; q++) {
          var o = seeds[order[q][1]], nx = o[0] - s[0], ny = o[1] - s[1];
          poly = schnitt(poly, nx, ny, (nx * (o[0] + s[0]) + ny * (o[1] + s[1])) / 2);
        }
        // auf den Umriss des Spiegels zuschneiden
        for (var u = 0; u < umriss.length && poly.length >= 3; u++) {
          var A = umriss[u], B = umriss[(u + 1) % umriss.length];
          var ex = B[0] - A[0], ey = B[1] - A[1];
          poly = schnitt(poly, ey, -ex, ey * A[0] - ex * A[1]);
        }
        if (poly.length < 3) { return; }
        var f = flaeche(poly);
        if (f.a < 0.0006) { return; }
        zellen.push({ poly: poly, cx: f.x, cy: f.y });
      });
      return zellen;
    }
    function scherbenGeo(z, ix, iy) {
      var p = z.poly, n = p.length, cx = z.cx, cy = z.cy, hz = 0.02;
      var pos = [], nor = [], ap = [], face = [], edge = [], dist = [];
      function v(x, y, zz, nx, ny, nz, f, e) {
        pos.push(x - cx, y - cy, zz); nor.push(nx, ny, nz); ap.push(x, y); face.push(f); edge.push(e);
        dist.push(Math.hypot(x - ix, y - iy));
      }
      for (var i = 0; i < n; i++) {
        var a = p[i], b = p[(i + 1) % n];
        var ex = b[0] - a[0], ey = b[1] - a[1], el = Math.hypot(ex, ey) || 1;
        var h = Math.abs((a[0] - cx) * ey - (a[1] - cy) * ex) / el;   // Abstand Mitte – Kante (für die Risslinie)
        v(cx, cy, hz, 0, 0, 1, 0, h); v(a[0], a[1], hz, 0, 0, 1, 0, 0); v(b[0], b[1], hz, 0, 0, 1, 0, 0);
        v(cx, cy, -hz, 0, 0, -1, 1, h); v(b[0], b[1], -hz, 0, 0, -1, 1, 0); v(a[0], a[1], -hz, 0, 0, -1, 1, 0);
        var nx = ey / el, ny = -ex / el;
        v(a[0], a[1], hz, nx, ny, 0, 2, 0); v(a[0], a[1], -hz, nx, ny, 0, 2, 0); v(b[0], b[1], hz, nx, ny, 0, 2, 0);
        v(b[0], b[1], hz, nx, ny, 0, 2, 0); v(a[0], a[1], -hz, nx, ny, 0, 2, 0); v(b[0], b[1], -hz, nx, ny, 0, 2, 0);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute("aP", new THREE.Float32BufferAttribute(ap, 2));
      g.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 1));
      g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
      g.setAttribute("aD", new THREE.Float32BufferAttribute(dist, 1));
      return g;
    }
    var BRUCH_U = Object.assign({}, U, {
      uFarbe: { value: new THREE.Vector3(1, 1, 1) }, uSaat: { value: 0 }, uRiss: { value: 0 }, uAlpha: { value: 1 }, uBlitz: { value: 0 },
      uBildPlatz: { value: 0 }   // Platz des Weltbilds im Atlas + 1 (0 = kein Bild)
    });
    var bruchMat = new THREE.ShaderMaterial({
      uniforms: BRUCH_U,
      vertexShader: [
        "attribute vec2 aP;",
        "attribute float aFace;",
        "attribute float aEdge;",
        "attribute float aD;",
        "varying vec2 vP;",
        "varying float vFace;",
        "varying float vEdge;",
        "varying float vD;",
        "varying vec3 vW;",
        "varying vec3 vN;",
        "void main() {",
        "  vP = aP; vFace = aFace; vEdge = aEdge; vD = aD;",
        "  vec4 w = modelMatrix * vec4(position, 1.0);",
        "  vW = w.xyz;",
        "  vN = normalize(mat3(modelMatrix) * normal);",
        "  gl_Position = projectionMatrix * viewMatrix * w;",
        "}"
      ].join("\n"),
      fragmentShader: [
        GLSL,
        ATLAS_GLSL,
        "uniform vec3 uFarbe;",
        "uniform float uSaat;",
        "uniform float uRiss;",
        "uniform float uAlpha;",
        "uniform float uBlitz;",
        "uniform float uBildPlatz;",
        "varying vec2 vP;",
        "varying float vFace;",
        "varying float vEdge;",
        "varying float vD;",
        "varying vec3 vW;",
        "varying vec3 vN;",
        "void main() {",
        "  vec3 N = normalize(vN);",
        "  vec3 V = normalize(vW - uKam);",
        "  if (dot(N, V) > 0.0) { N = -N; }",
        "  vec3 R = reflect(V, N);",
        "  float fres = pow(1.0 - max(0.0, dot(-V, N)), 2.5);",
        "  vec3 c;",
        "  if (vFace < 0.5) {",
        "    c = bildDerWelt(vP, uFarbe, uSaat);",
        "    if (uBildPlatz > 0.5 && uAtlasAn > 0.0) { c = mix(c, atlasBild(vP, uBildPlatz - 1.0) * 1.05, uAtlasAn); }",
        "    c += umgebung(R) * (0.1 + 0.6 * fres);",
        "  } else if (vFace < 1.5) {",
        "    c = mix(uF0, uF2, 0.5) * 0.35 + umgebung(R) * (0.45 + 0.55 * fres);",
        "  } else {",
        "    c = vec3(0.78, 0.86, 1.0) * (0.9 + fres);",
        "  }",
        // der Riss: eine helle Linie an der Kante, sobald er hier angekommen ist
        "  float da = step(vD, uRiss) * step(vFace, 1.5);",
        "  float riss = (1.0 - smoothstep(0.0, 0.006 + fwidth(vEdge) * 1.2, vEdge)) * da;",
        "  float schein = (1.0 - smoothstep(0.0, 0.05, vEdge)) * da;",
        "  c += vec3(1.0, 0.97, 0.92) * riss * 1.6 + mix(uFarbe, vec3(0.75, 0.85, 1.0), 0.5) * schein * 0.35;",
        "  c += vec3(0.85, 0.9, 1.0) * uBlitz * (0.3 + fres);",
        "  gl_FragColor = vec4(c, uAlpha);",
        "}"
      ].join("\n"),
      transparent: true, side: THREE.DoubleSide,
      extensions: { derivatives: true }
    });
    // Das Licht der Welt hinter dem Spiegel: scheint durch die Risse und füllt am Ende das Bild
    var weltLicht = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { uFarbe: BRUCH_U.uFarbe, uLicht: { value: 0 }, uZeit: U.uZeit },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: [
        "uniform vec3 uFarbe;",
        "uniform float uLicht;",
        "uniform float uZeit;",
        "varying vec2 vUv;",
        "void main() {",
        "  vec2 p = (vUv - 0.5) * 2.0;",
        "  float r = length(p);",
        "  float kern = exp(-r * r * 9.0);",
        "  float wolke = 0.5 + 0.5 * sin(p.x * 6.0 + uZeit * 0.5 + sin(p.y * 5.0) * 1.3) * sin(p.y * 4.5 - uZeit * 0.35 + sin(p.x * 3.0));",
        "  vec2 g = floor(p * 110.0);",
        "  float st = step(0.94, fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453)) * (1.0 - smoothstep(0.0, 0.3, length(fract(p * 110.0) - 0.5)));",
        "  vec3 tief = mix(vec3(0.02, 0.03, 0.09), uFarbe * 0.42, 0.25 + 0.75 * wolke);",
        "  vec3 c = tief + uFarbe * wolke * wolke * 0.35 + mix(uFarbe, vec3(1.0, 0.97, 0.92), 0.5) * kern * 0.55 + vec3(1.0) * st * 0.9;",
        // deckend: dahinter liegt die neue Welt, nicht mehr die Wand
        "  gl_FragColor = vec4(c * (0.7 + 0.25 * uLicht), clamp(uLicht, 0.0, 1.0) * smoothstep(1.0, 0.72, r));",
        "}"
      ].join("\n"),
      transparent: true, depthWrite: false
    }));
    weltLicht.visible = false;
    scene.add(weltLicht);
    var bruchGruppe = new THREE.Group();
    scene.add(bruchGruppe);
    var bruch = null;      // { e, t, scherben: [...] }

    function bruchStart(e, dir) {
      bruchEnde();
      var umriss = eckenVon(e);
      var ix = (rnd() - 0.5) * 0.12, iy = (rnd() - 0.5) * 0.12;
      var zellen = bruchMuster(umriss, ix, iy, ruhig ? 26 : 46);
      var maxD = 0.3;
      zellen.forEach(function (z) { maxD = Math.max(maxD, Math.hypot(z.cx - ix, z.cy - iy)); });
      var scherben = zellen.map(function (z) {
        var mesh = new THREE.Mesh(scherbenGeo(z, ix, iy), bruchMat);
        mesh.frustumCulled = false;
        bruchGruppe.add(mesh);
        var d = Math.hypot(z.cx - ix, z.cy - iy), dn = d / maxD;
        var u = rnd() * 2 - 1, th = rnd() * TAU, rr = Math.sqrt(1 - u * u);
        return {
          mesh: mesh, cx: z.cx, cy: z.cy, dn: dn,
          los: 0.3 + dn * 0.2 + rnd() * 0.05,                     // innen zuerst: dort öffnet sich das Loch
          ux: (z.cx - ix) / (d || 1), uy: (z.cy - iy) / (d || 1),
          weit: 0.8 + rnd() * 2.2 + dn * 1.2,
          vor: 1.5 + rnd() * 4.5 - dn * 1.2,                       // auf die Kamera zu
          achse: new THREE.Vector3(rr * Math.cos(th), rr * Math.sin(th), u),
          dreh: (rnd() < 0.5 ? -1 : 1) * (2.5 + rnd() * 7)
        };
      });
      bruchGruppe.position.set(e.tx, e.y, e.tz);
      bruchGruppe.rotation.set(0, drehungVon(e), 0);
      bruchGruppe.scale.setScalar(groesseVon(e));
      bruchGruppe.updateMatrixWorld(true);
      BRUCH_U.uFarbe.value.set(e.farbe.r, e.farbe.g, e.farbe.b);
      BRUCH_U.uSaat.value = e.saat;
      BRUCH_U.uBildPlatz.value = e.bild ? e.bild.platz + 1 : 0;
      bruch = { e: e, t: dir > 0 ? 0 : 1, dir: dir, scherben: scherben, maxD: maxD };
      var K = window.MudeKlang;
      if (K && K.bereit && K.bereit()) { K.klirr(dir > 0 ? 1.15 : 0.4); }
    }
    function bruchEnde() {
      if (!bruch) { return; }
      bruch.scherben.forEach(function (s) { bruchGruppe.remove(s.mesh); s.mesh.geometry.dispose(); });
      bruch = null;
      weltLicht.visible = false;
    }
    var qTmp = new THREE.Quaternion();
    function bruchZeichnen() {
      if (!bruch) { weltLicht.visible = false; return; }
      var t = bruch.t, e = bruch.e;
      // 1. Risse laufen vom Aufprall nach außen, 2. die Scherben lösen sich, 3. sie fliegen auf einen zu
      BRUCH_U.uRiss.value = bruch.maxD * 1.15 * sstep(0.0, 0.3, t);
      BRUCH_U.uBlitz.value = Math.sin(Math.PI * clamp((t - 0.28) / 0.35, 0, 1)) * 0.5;
      BRUCH_U.uAlpha.value = 1 - sstep(0.8, 1, t);
      bruch.scherben.forEach(function (s) {
        var p = clamp((t - s.los) / (1 - s.los), 0, 1), k = p * p;
        var spalt = sstep(0.22, 0.42, t) * 0.03;
        s.mesh.position.set(s.cx + s.ux * (spalt + k * s.weit), s.cy + s.uy * (spalt + k * s.weit) - k * k * 0.8, k * s.vor);
        qTmp.setFromAxisAngle(s.achse, k * s.dreh + sstep(0.25, 0.45, t) * 0.12);
        s.mesh.quaternion.copy(qTmp);
      });
      // das Licht der Welt hinter dem Spiegel
      weltLicht.visible = true;
      // es liegt hinter der Wand (dort ist sie offen), gleichlaufend zu ihr – die Kamera fliegt durch das Loch bis kurz davor
      var gr = groesseVon(e) * (2.6 + sstep(0.35, 1, t) * 6);
      weltLicht.position.set(e.seite * (WAND + 0.8), e.y, e.tz);
      weltLicht.rotation.set(0, -e.seite * Math.PI / 2, 0);
      weltLicht.scale.set(gr, gr, 1);
      weltLicht.material.uniforms.uLicht.value = sstep(0.12, 0.55, t) * 1.05 + sstep(0.82, 1, t) * 0.7;
    }

    /* ------------------------------------------------------------ Kamera und Zustand */
    var kam = { x: 0, y: AUGE, z: 3, gier: 0, nick: 0, fov: FOV, v: 0 };
    var modus = "gang";     // gang · sprung · schublade · zurueck
    var ablauf = null;      // die laufende Kamerafahrt
    var hoverE = null;
    var W = 0, H = 0;
    var dir = new THREE.Vector3();

    function blick() {
      dir.set(Math.sin(kam.gier) * Math.cos(kam.nick), Math.sin(kam.nick), -Math.cos(kam.gier) * Math.cos(kam.nick));
      camera.position.set(kam.x, kam.y, kam.z);
      camera.lookAt(kam.x + dir.x, kam.y + dir.y, kam.z + dir.z);
      if (Math.abs(camera.fov - kam.fov) > 0.01) { camera.fov = kam.fov; camera.updateProjectionMatrix(); }
      U.uKam.value.set(kam.x, kam.y, kam.z);
      // Wände, Säule: wandern mit der Kamera (das Muster der Wand steht trotzdem fest in der Welt)
      waende[0].position.z = kam.z;
      waende[1].position.z = kam.z;
      saeule.position.set(0, AUGE, kam.z - SAEULE_WEIT);
    }

    function weltenSetzen(dt) {
      var da = weltGeo.attributes.aDaten.array;
      // die Bilder der Welten blenden weich ein, sobald der Atlas da ist
      if (atlasDa && U.uAtlasAn.value < 1) { U.uAtlasAn.value = Math.min(1, U.uAtlasAn.value + dt * 1.2); }
      reihe.forEach(function (e) {
        var k = e.i;
        var ziel = e.soll * (bruch && bruch.e === e ? 0 : 1) * (e.kaputt ? 0 : 1);
        e.sicht = ruhig ? ziel : clamp(e.sicht + (ziel > e.sicht ? 1 : -1) * dt * 3, Math.min(e.sicht, ziel), Math.max(e.sicht, ziel));
        if (e.sicht === 0 && ziel === 0) { e.x = e.tx; e.z = e.tz; }
        e.x = lerp(e.x, e.tx, ruhig ? 1 : 1 - Math.exp(-dt * 4));
        e.z = lerp(e.z, e.tz, ruhig ? 1 : 1 - Math.exp(-dt * 4));
        e.hover = lerp(e.hover, hoverE === e ? 1 : 0, 1 - Math.exp(-dt * 10));
        // fest in der Wand – kein Schweben, kein Wackeln
        var sc = groesseVon(e) * e.sicht;
        dummy.position.set(e.x, e.y, e.z);
        dummy.rotation.set(0, drehungVon(e), 0);
        dummy.scale.setScalar(Math.max(0.0001, sc));
        dummy.updateMatrix();
        welten.setMatrixAt(k, dummy.matrix);
        da[k * 4 + 1] = e.hover;
      });
      welten.instanceMatrix.needsUpdate = true;
      weltGeo.attributes.aDaten.needsUpdate = true;
    }

    // Für die Wände: je Seite die acht nächsten Welten-Spiegel (von ihnen laufen Sprünge in die
    // Wand) und das Loch, wenn gerade einer zerbricht
    function wandDaten() {
      [-1, 1].forEach(function (seite, wi) {
        var u = waende[wi].material.uniforms;
        var liste = E.filter(function (e) {
          return e.seite === seite && !e.kaputt && (e.sicht > 0.3 || (bruch && bruch.e === e));
        });
        liste.sort(function (a, b) { return Math.abs(a.z - kam.z + 8) - Math.abs(b.z - kam.z + 8); });
        for (var k = 0; k < 8; k++) {
          var e = liste[k];
          if (e) { u.uScheiben.value[k].set(e.y, e.z, groesseVon(e) * (bruch && bruch.e === e ? 1 : e.sicht), e.saat); }
          else { u.uScheiben.value[k].set(0, 0, 0, 0); }
        }
        if (bruch && bruch.e.seite === seite) {
          var G = groesseVon(bruch.e);
          u.uLoch.value.set(bruch.e.y, bruch.e.tz, G * 0.8 * 0.74, G * 0.74);
          u.uLochAn.value = 1;
        } else { u.uLochAn.value = 0; }
      });
    }

    function streifenZeichnen(staerke, tempo) {
      streifMat.opacity = staerke * 0.9;
      if (staerke <= 0.01) { return; }
      var len = 0.4 + Math.abs(tempo) * 0.1;
      for (var k = 0; k < NS; k++) {
        var s = streifDaten[k];
        s.z += tempo * 0.032;
        if (s.z > 2) { s.z -= 60; }
        if (s.z < -60) { s.z += 60; }
        var zz = kam.z + s.z - 30;
        streifPos[k * 6] = s.x; streifPos[k * 6 + 1] = s.y; streifPos[k * 6 + 2] = zz;
        streifPos[k * 6 + 3] = s.x; streifPos[k * 6 + 4] = s.y; streifPos[k * 6 + 5] = zz - len;
      }
      streifGeo.attributes.position.needsUpdate = true;
    }

    /* ------------------------------------------------------------ Fahrten
       Eine Fahrt ist eine Liste von Stücken; jedes Stück blendet die Kamera
       von „von“ nach „bis“ über (Ort, Blickrichtung, Bildwinkel). */
    function fahrt(stuecke, fertig) {
      var start = { x: kam.x, y: kam.y, z: kam.z, gier: kam.gier, nick: kam.nick, fov: kam.fov };
      stuecke.forEach(function (st) {
        st.von = start;
        st.bis = Object.assign({}, start, st.bis);
        start = st.bis;
      });
      ablauf = { stuecke: stuecke, i: 0, t: 0, fertig: fertig };
    }
    function fahrtSchritt(dt) {
      if (!ablauf) { return; }
      var st = ablauf.stuecke[ablauf.i];
      ablauf.t += dt / (ruhig ? 0.001 : st.dauer);
      var k = st.lin ? clamp(ablauf.t, 0, 1) : (st.rein ? Math.pow(clamp(ablauf.t, 0, 1), 2.2) : ease(ablauf.t));
      ["x", "y", "z", "gier", "nick", "fov"].forEach(function (p) { kam[p] = lerp(st.von[p], st.bis[p], k); });
      if (st.jede) { st.jede(clamp(ablauf.t, 0, 1)); }
      if (ablauf.t >= 1) {
        if (st.dann) { st.dann(); }
        ablauf.i++;
        ablauf.t = 0;
        if (ablauf.i >= ablauf.stuecke.length) { var f = ablauf.fertig; ablauf = null; if (f) { f(); } }
      }
    }

    var sprungTempo = 0, sprungStaerke = 0;

    // Wo die Kamera vor einem Welten-Spiegel steht: auf seiner Normalen, so weit weg, dass er gut drei Viertel des Bildes füllt
    function vorDem(e, faktor) {
      var n = normaleVon(e), weit = groesseVon(e) / Math.tan(FOV * Math.PI / 360) / 0.78 * (faktor || 1);
      return { x: e.tx + n[0] * weit, y: e.y, z: e.tz + n[2] * weit, gier: gierVon(e), nick: 0, fov: FOV };
    }

    // Hypersprung zu einer Schublade – und durch ihren Spiegel hindurch
    function springe(D, dann) {
      var e = byD.get(D);
      if (!e) { if (dann) { dann(); } return; }
      if (modus === "schublade") { sichtbar(true); vorSplitter(e === aktiv ? e : null); }
      if (!api.passes(D.obj)) { ordnen(); }
      e.x = e.tx; e.z = e.tz;
      modus = "sprung";
      aktiv = e;
      hoverE = null;
      var ziel = vorDem(e, 1.05), nah = vorDem(e, 0.9), n = normaleVon(e);
      var weit = Math.abs(kam.z - ziel.z);
      var K = window.MudeKlang;
      if (weit > 6 && K && K.bereit && K.bereit() && K.sprung) { K.sprung(clamp(weit / 80, 0.4, 1.3)); }
      fahrt([
        { dauer: 0.35, bis: { x: 0, y: AUGE, gier: 0, nick: 0 } },
        { dauer: clamp(0.5 + weit / 140, 0.55, 1.5), bis: { z: ziel.z + 1.5, fov: FOV }, jede: function (t) {
          sprungStaerke = Math.sin(Math.PI * t);
          sprungTempo = weit > 6 ? sprungStaerke * 90 : 0;
          kam.fov = FOV + sprungStaerke * (weit > 6 ? 22 : 4);
        } },
        { dauer: 0.55, bis: { gier: ziel.gier, fov: FOV }, jede: function () { sprungStaerke = 0; sprungTempo = 0; } },
        { dauer: 0.7, bis: { x: ziel.x, y: ziel.y, z: ziel.z } },
        { dauer: 0.45, bis: { x: nah.x, z: nah.z } },
        // der Bruch: Risse, Scherben lösen sich und fliegen vorbei, die Kamera fliegt durch das Loch
        { dauer: 1.7, rein: true, bis: { x: e.seite * (WAND + 0.45), z: e.tz, gier: gierVon(e), fov: FOV + 14 }, jede: function (t) {
          if (!bruch) { bruchStart(e, 1); }
          bruch.t = t;
        } }
      ], function () {
        bruchEnde();
        e.kaputt = 1;
        modus = "schublade";
        sichtbar(false);
        if (dann) { dann(); }
      });
    }

    var aktiv = null;
    // Kamera steht vor dem (zersprungenen) Spiegel, ohne Fahrt
    function vorSplitter(e) {
      if (!e) { return; }
      var v = vorDem(e, 0.6);
      kam.x = v.x; kam.y = v.y; kam.z = v.z; kam.gier = v.gier; kam.nick = 0; kam.fov = FOV;
      e.x = e.tx; e.z = e.tz;
    }

    // Aus der Schublade zurück in die Schlucht: die Scherben setzen sich zusammen, die Kamera tritt zurück
    function zurueck(D) {
      var e = byD.get(D) || aktiv;
      sichtbar(true);
      if (!e) { modus = "gang"; return; }
      if (modus === "schublade" || modus === "zurueck") { vorSplitter(e); }
      modus = "zurueck";
      e.kaputt = 0;
      bruchStart(e, -1);
      var weg = vorDem(e, 1.25);
      fahrt([
        { dauer: 0.9, bis: { x: weg.x, z: weg.z }, jede: function (t) { if (bruch) { bruch.t = 0.62 * (1 - t); } },
          dann: function () { bruchEnde(); e.sicht = 1; } },     // wieder ganz – ohne Aufblenden
        { dauer: 0.7, bis: { x: 0, y: AUGE, z: weg.z + 1, gier: e.seite * 0.35, nick: 0 } }
      ], function () { modus = "gang"; aktiv = null; });
    }

    // Seite lädt mit offener Schublade (#erde=616): gleich drin, die Schlucht dahinter vorbereitet
    function setzeSchublade(D) {
      var e = byD.get(D);
      if (!e) { return; }
      aktiv = e;
      vorSplitter(e);
      e.kaputt = 1;
      modus = "schublade";
      sichtbar(false);
    }

    function zumAnfang() {
      if (modus !== "gang") { return; }
      var weit = Math.abs(kam.z - 3);
      fahrt([{ dauer: clamp(0.6 + weit / 160, 0.7, 1.6), bis: { x: 0, y: AUGE, z: 3, gier: 0, nick: 0, fov: FOV }, jede: function (t) {
        sprungStaerke = weit > 20 ? Math.sin(Math.PI * t) : 0;
        sprungTempo = -sprungStaerke * 90;
      } }], function () { sprungStaerke = 0; sprungTempo = 0; });
    }

    function sichtbar(an) {
      document.body.classList.toggle("mv-gang-zu", !an);
    }

    /* ------------------------------------------------------------ Eingabe (von js/multiversum.js weitergereicht) */
    function ziehen(dx, dy, touch) {
      if (modus !== "gang") { return; }
      ablauf = null;
      kam.gier = clamp(kam.gier - dx * 0.0042, -1.45, 1.45);
      if (touch) { kam.v += dy * 0.05; } else { kam.nick = clamp(kam.nick + dy * 0.002, -0.45, 0.45); }
    }
    function fahren(d) {
      if (modus !== "gang") { return; }
      ablauf = null;
      kam.v += d;
    }
    function steuern(kx, ky, dt) {
      if (modus !== "gang" || (!kx && !ky)) { return; }
      ablauf = null;
      kam.gier = clamp(kam.gier + kx * dt * 1.6, -1.45, 1.45);
      kam.v -= ky * dt * 40;
    }

    // Treffer: über die Lage auf dem Bildschirm (Spiegel und sein Schild darunter) –
    // so zählt jeder Klick, auch am Rand eines Spiegels.
    function pick(px, py) {
      if (modus !== "gang" || !W) { hoverE = null; return null; }
      var best = null, bestS = Infinity;
      E.forEach(function (e) {
        if (e.sicht < 0.5 || e.kaputt || e.sx < 0) { return; }
        var r = Math.max(18, e.spx * 0.8);
        var dx = px - e.sx, dy = py - e.sy, d = Math.hypot(dx, dy * 0.7);
        var aufSchild = Math.abs(dx) < Math.max(70, e.spx) && dy > 0 && dy < e.spx * 0.85 + 46;
        if (d < r || aufSchild) {
          var sc = e.sd + (aufSchild && d >= r ? 2 : 0);
          if (sc < bestS) { bestS = sc; best = e; }
        }
      });
      hoverE = best;
      return best ? best.D : null;
    }

    /* ------------------------------------------------------------ Schilder für js/multiversum.js */
    var v3 = new THREE.Vector3();
    var schilder = { splitter: [], tore: [] };
    function schilderRechnen() {
      schilder.splitter.length = 0;
      schilder.tore.length = 0;
      E.forEach(function (e) { e.sx = -1; });
      if (modus === "schublade") { return; }
      var f = H / (2 * Math.tan(camera.fov * Math.PI / 360));
      E.forEach(function (e) {
        if (e.sicht < 0.3 || e.kaputt || (bruch && bruch.e === e)) { return; }
        v3.set(e.x, e.y, e.z);
        var rel = v3.clone().sub(camera.position), d = rel.length();
        if (d > 50 || rel.dot(dir) < 0.3) { return; }
        v3.project(camera);
        if (v3.z > 1) { return; }
        var px = e.s / d * f;
        e.sx = (v3.x + 1) / 2 * W; e.sy = (1 - v3.y) / 2 * H; e.spx = px; e.sd = d;
        schilder.splitter.push({ D: e.D, x: e.sx, y: e.sy + px * 0.8, px: px, d: d, a: e.sicht * clamp((50 - d) / 12, 0, 1) });
      });
      schilder.splitter.sort(function (a, b) { return a.d - b.d; });
      tore.forEach(function (t) {
        v3.set(0, AUGE + 3.4, t.z);
        var rel = v3.clone().sub(camera.position), d = rel.length();
        if (d > 60 || rel.dot(dir) < 0.4) { return; }
        v3.project(camera);
        if (v3.z > 1) { return; }
        schilder.tore.push({ name: t.name, hue: t.hue, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, px: 1.1 / d * f, a: clamp((60 - d) / 15, 0, 1) });
      });
    }

    /* ------------------------------------------------------------ Zeichnen */
    var zeit = 0, mess = 0;
    function groesse(w, h) {
      W = w; H = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      var alt = FOV;
      FOV = camera.aspect < 1 ? 62 + (1 - camera.aspect) * 34 : 62;
      if (!ablauf && Math.abs(kam.fov - alt) < 0.01) { kam.fov = FOV; }
      camera.fov = kam.fov;
      camera.updateProjectionMatrix();
    }

    // Der Regler (js/leistung.js) hat die Stufe gewechselt: Pixeldichte nachziehen
    if (L) {
      L.onAenderung(function () {
        var n = L.dpr(dprMax);
        if (W && Math.abs(n - dpr) > 0.01) { dpr = n; groesse(W, H); }
      });
    }

    function zeichne(st) {
      var dt = Math.min(0.05, st.dt || 0.016);
      zeit += dt;
      if (W !== st.W || H !== st.H) { groesse(st.W, st.H); }
      if (modus === "schublade") { schilderRechnen(); return; }
      var t0 = performance.now();
      fahrtSchritt(dt);
      if (modus === "gang" && !ablauf) {
        kam.z = clamp(kam.z + kam.v * dt, gangEnde, 4);
        kam.v *= Math.exp(-dt * 3.2);
        if (kam.z <= gangEnde || kam.z >= 4) { kam.v = 0; }
      }
      blick();
      U.uZeit.value = zeit;
      weltenSetzen(dt);
      felderSetzen(dt);
      teilchenZeichnen(funken, dt);
      teilchenZeichnen(glitzer, dt);
      bruchZeichnen();
      wandDaten();
      streifenZeichnen(sprungStaerke, sprungTempo);
      renderer.render(scene, camera);
      schilderRechnen();
      var ms = performance.now() - t0;
      mess = mess ? lerp(mess, ms, 0.05) : ms;
      // zu langsam? Pixeldichte senken
      if (st.echt && mess > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); groesse(W, H); mess = 0; }
    }

    // Im Gang klingt leise der Weltraum (Planetentöne, Glasklingen – kein Dröhnen), nur wenn der Ton an ist
    var klingt = false;
    function klangraum() {
      var K = window.MudeKlang;
      if (!K) { return; }
      var soll = modus !== "schublade" && K.bereit();
      if (soll !== klingt) { klingt = soll; (K.schweben || K.brummen)(soll); }
    }
    window.setInterval(klangraum, 500);

    renderer.domElement.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      schicht.aktiv = false;
      document.body.classList.add("mv-ohne-gl");
      api.toast("Die Grafik ist ausgestiegen – du siehst jetzt die Karte.");
    });
    if (window.MudeKlang) {
      window.MudeKlang.knopf(document.getElementById("mv-klang"));
      window.MudeKlang.wechsel.push(function () { klingt = false; });
    }

    ordnen(true);
    blick();

    var schicht = {
      aktiv: true,
      gang: true,
      modus: function () { return modus; },
      groesse: groesse,
      zeichne: zeichne,
      schilder: function () { return schilder; },
      pick: pick,
      ziehen: ziehen,
      fahren: fahren,
      steuern: steuern,
      springe: springe,
      zurueck: zurueck,
      setzeSchublade: setzeSchublade,
      zumAnfang: zumAnfang,
      filter: function () { ordnen(); },
      abschnitt: function () {
        var best = null;
        tore.forEach(function (t) { if (kam.z <= t.z + 0.5 && (!best || t.z < best.z)) { best = t; } });
        return best ? best.name : "Eingang";
      },
      // zum Ausprobieren in der Konsole: MUDE_MV.spiegel.zustand()
      zustand: function () {
        return { modus: modus, kamera: Object.assign({}, kam), msProBild: +mess.toFixed(2), dpr: dpr, gangEnde: gangEnde, look: LOOK,
          bruch: bruch ? +bruch.t.toFixed(3) : null };
      }
    };
    document.body.classList.add("mv-gl-an");
    return schicht;
  };
})();
