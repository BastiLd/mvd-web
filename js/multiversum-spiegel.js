/* ==========================================================================
   Multiversum – der Spiegel-Gang (WebGL-Schicht, Multiversum 2.0)

   Liegt UNTER dem Canvas von js/multiversum.js. Inhalt, Suche, Filter,
   Fenster und Entdeckungen sind dieselben wie auf der Karte – hier kommt
   nur dazu, wie man sich bewegt und wie es aussieht. Vorbild sind die
   Videos und Bilder der Inhaber (die Kristallschlucht aus „What If…?“) und
   der Spiegel der Geschichte-Seite:

     Spiegelwand  Links und rechts eine Wand aus zerbrochenem Spiegel: lauter
                  flache Scherben, jede etwas anders gekippt – darum zeigt jede
                  ein anderes Licht (Violett, Indigo, Blau, Magenta, Türkis und
                  das Glühen der Lichtsäule). Zwischen den Scherben feine Spalten
                  mit heller Schliffkante. Nach oben und unten ohne Ende, kein
                  Boden, keine Decke. Ein paar Scherben stehen aus der Wand,
                  kleine Splitter schweben in der Luft.

     Lichtsäule   Weit vorn in der Mitte eine senkrechte Säule aus Licht (weißer
                  Kern, gelb, orange, rot), Funken steigen auf, Glitzer fällt.

     Welten       Auf Augenhöhe hängen große Spiegel – jeder ist eine Schublade
                  (ein Universum) und zeigt seine Galaxie in seiner Farbe, mit
                  leuchtendem Rand, beschriftet wie auf der Karte. Vorn MUDE,
                  Creator, Community und die Hauptuniversen, dahinter je Gruppe
                  ein Abschnitt. Der Filter nimmt Spiegel heraus, die Lücken
                  schließen sich.

     Bewegen      Ziehen oder Pfeil links/rechts: umschauen. Mausrad, Wischen
                  oder Pfeil hoch/runter: vor und zurück. Klick: links die Infos.
                  Doppelklick (oder „Hineinfliegen“): Hypersprung, Drehung zum
                  Spiegel, Anflug – dann zerbricht er wie der Spiegel der
                  Geschichte-Seite: Risse laufen vom Aufprall aus, die Scherben
                  kippen, blitzen und fliegen an einem vorbei, dahinter liegt
                  das Licht der Welt – und man landet bei ihrer Erde (Karte).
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
  var HALL = 4.2;            // so weit von der Mitte hängen die Spiegel der Welten
  var WAND = 4.95;           // dahinter die Spiegelwand
  var AUGE = 0;              // Augenhöhe (die Wände gehen nach oben und unten weiter)
  var FOV = 62;              // Bildwinkel (hochkant breiter, sonst sieht man die Wände nicht)
  var KIPP = Math.atan2(1, 0.45);   // die Welten-Spiegel drehen sich etwas zum Eingang hin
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
    "  float saeule = exp(-quer * quer * 12.0) * smoothstep(0.05, 0.5, vorn);",
    "  c += mix(uSaeule * vec3(1.0, 0.5, 0.42), vec3(1.0, 0.93, 0.78), exp(-quer * quer * 80.0)) * saeule * 2.3;",
    "  c += uSaeule * pow(vorn, 5.0) * 0.42;",
    "  c += uOben * pow(max(0.0, r.y), 6.0) * 0.7;",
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

  window.MUDE_SPIEGEL = function (api) {
    var THREE = window.THREE;
    var canvas = document.getElementById("mv-gl");
    if (!THREE || !canvas || !api.drawers) { return null; }
    // Zum Ausprobieren der Ersatzansicht: multiversum-spiegel.html?ohne-gl
    if (/[?&]ohne-gl\b/.test(window.location.search)) { return null; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch (e) { return null; }
    if (!renderer.getContext()) { return null; }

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
      uF4: { value: farbe(ST.farben[4]) }
    };
    var LOOK = { stimmung: ST.name, dreh: Math.round(DREH), saat: Math.floor(rnd() * 900) };

    var dunst = U.uDunst.value;
    renderer.setClearColor(new THREE.Color(dunst.x * 0.7, dunst.y * 0.7, dunst.z * 0.7), 1);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 420);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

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
      "varying vec3 vW;",
      "void main() {",
      "  vec2 q = vec2(vW.z, vW.y) / 0.95 + uSaat;",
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
      // jede Scherbe ist in zwei spitze Hälften gebrochen (eigene Neigung) – so entstehen die
      // dreieckigen Facetten wie in der Schlucht aus dem Video
      "  vec2 mitte = n + mg + 0.12 + 0.76 * h22(n + mg);",
      "  float wa = h.x * 6.2831;",
      "  vec2 ri = vec2(cos(wa), sin(wa));",
      "  float teil = dot(n + f - mitte, ri) - (h.y - 0.5) * 0.3;",
      "  float halb = step(0.0, teil);",
      "  vec3 hh = fract(h * (1.0 + halb * 7.31) + halb * 0.37);",
      // jede Fläche etwas anders gekippt – deshalb fängt jede ein anderes Licht
      "  vec3 nn = normalize(vec3(-uSeite, 0.0, 0.0) + vec3(0.0, (hh.y - 0.5) * 1.3, (hh.x - 0.5) * 1.5));",
      "  vec3 V = normalize(vW - uKam);",
      "  vec3 R = reflect(V, nn);",
      "  float ndv = max(0.0, dot(-V, nn));",
      "  float fres = pow(1.0 - ndv, 2.5);",
      "  vec3 col = tonVon(hh.z) * (0.1 + 0.32 * ndv) + umgebung(R) * (0.2 + 0.9 * hh.x * hh.x) * (0.35 + 0.65 * fres);",
      // Glanz: Flächen, die genau zur Lichtsäule oder nach oben zeigen, blitzen hell auf
      "  float glanzS = pow(max(0.0, dot(R, normalize(vec3(0.0, 0.15, -1.0)))), 40.0);",
      "  float glanzO = pow(max(0.0, dot(R, normalize(vec3(0.0, 1.0, -0.3)))), 18.0);",
      "  col += mix(uSaeule, vec3(1.0, 0.95, 0.85), 0.35) * glanzS * 1.1 + mix(uOben, vec3(1.0), 0.5) * glanzO * 0.8;",
      // Funkeln: ab und zu blitzt eine Scherbe auf
      "  float funk = pow(max(0.0, sin(uZeit * (0.35 + h.y) + h.x * 50.0)), 30.0) * step(0.55, h.y);",
      "  col += vec3(0.95, 0.9, 1.0) * funk;",
      // Kanten: schmaler dunkler Spalt, daneben eine helle Schliffkante; in der Ferne weich (kein Flimmern)
      "  float w = fwidth(kante) + 0.002;",
      "  float weit = clamp(fwidth(q.x) * 7.0, 0.0, 1.0);",
      "  float spalt = smoothstep(0.003, 0.003 + w * 1.6, kante);",
      "  float bruchlinie = smoothstep(0.0, fwidth(teil) * 1.5 + 0.004, abs(teil));",   // der Bruch quer durch die Scherbe
      "  float schliff = (1.0 - smoothstep(0.006 + w, 0.03 + w * 2.0, kante)) * spalt;",
      "  col = mix(col * (0.45 + 0.55 * spalt) * (0.62 + 0.38 * bruchlinie), col * 0.85, weit)",
      "      + vec3(0.92, 0.9, 1.0) * schliff * (0.35 + 0.8 * fres) * (1.0 - weit);",
      // das Licht der Säule fällt auf die Wand, nach oben und unten wird es dunkler
      "  float zurSaeule = length(vec2(vW.x, vW.z - (uKam.z - " + SAEULE_WEIT.toFixed(1) + ")));",
      "  col += uSaeule * exp(-zurSaeule * 0.05) * 0.35;",
      "  col *= 1.0 - smoothstep(5.0, 34.0, abs(vW.y - uKam.y)) * 0.55;",
      "  float d = length(vW - uKam);",
      "  vec3 ferne = mix(uDunst, uSaeule * 0.32, smoothstep(45.0, 90.0, -(vW.z - uKam.z)) * 0.6);",
      "  col = mix(col, ferne, smoothstep(12.0, 95.0, d) * 0.9);",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");
    function wandFlaeche(seite) {
      var g = new THREE.PlaneGeometry(190, 130, 1, 1);
      g.rotateY(seite < 0 ? Math.PI / 2 : -Math.PI / 2);
      g.translate(seite * WAND, 0, -62);
      var m = new THREE.ShaderMaterial({
        uniforms: Object.assign({}, U, { uSeite: { value: seite }, uSaat: { value: LOOK.saat + (seite > 0 ? 37 : 0) } }),
        vertexShader: WAND_VS, fragmentShader: WAND_FS, side: THREE.DoubleSide,
        extensions: { derivatives: true }
      });
      var mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }
    var waende = [wandFlaeche(-1), wandFlaeche(1)];

    /* ------------------------------------------------------------ Scherben aus der Wand und in der Luft
       Flache Spiegelstücke, die etwas aus der Wand ragen (oben und unten, nicht auf Augenhöhe),
       und kleine Splitter, die in der Schlucht schweben. Sie wandern mit der Kamera mit. */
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
      "  vec3 col = tonVon(vTon.x) * 0.35 + umgebung(R) * (0.45 + 0.55 * fres);",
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
    // ein schmales, spitzes Spiegelstück (zwei Dreiecke)
    var klinge = new THREE.BufferGeometry();
    klinge.setAttribute("position", new THREE.Float32BufferAttribute([-0.35, -0.9, 0, 0.4, -0.75, 0, 0.05, 1.1, 0, -0.35, -0.9, 0, 0.05, 1.1, 0, -0.42, 0.35, 0], 3));
    var splitterForm = new THREE.BufferGeometry();
    splitterForm.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.55, -0.3, 0, 0, 0.7, 0], 3));
    var FELD = 170;           // so lang ist das Stück der Schlucht um die Kamera, in dem sie stehen
    var ragend = scherbenFeld(ruhig ? 260 : 520, klinge, function (d) {
      d.seite = rnd() < 0.5 ? -1 : 1;
      var oben = rnd() < 0.5 ? 1 : -1;
      d.y = oben * (3.4 + Math.pow(rnd(), 1.4) * 26);
      d.z = -rnd() * FELD;
      d.x = d.seite * (WAND - 0.05 - rnd() * 0.5);
      d.rx = (rnd() - 0.5) * 0.7; d.ry = -d.seite * (0.35 + rnd() * 0.9); d.rz = (rnd() - 0.5) * 0.9;
      d.s = 0.5 + Math.pow(rnd(), 2) * 2.6;
      return d;
    });
    var schwebend = scherbenFeld(ruhig ? 90 : 220, splitterForm, function (d) {
      d.x = (rnd() - 0.5) * (HALL * 1.9); d.y = AUGE + (rnd() - 0.5) * 9; d.z = -rnd() * 80;
      d.rx = rnd() * TAU; d.ry = rnd() * TAU; d.vx = (rnd() - 0.5) * 0.6; d.vy = (rnd() - 0.5) * 0.5;
      d.s = 0.04 + Math.pow(rnd(), 3) * 0.22; d.w = rnd() * TAU;
      return d;
    });
    var dummy = new THREE.Object3D();
    function felderSetzen(dt) {
      ragend.daten.forEach(function (d, k) {
        var zz = d.z + Math.round((kam.z - d.z) / FELD) * FELD;          // bleibt fest in der Welt, kommt immer wieder
        if (zz > kam.z + 20) { zz -= FELD; }
        if (zz < kam.z - FELD + 20) { zz += FELD; }
        dummy.position.set(d.x, d.y, zz);
        dummy.rotation.set(d.rx, d.ry, d.rz);
        dummy.scale.setScalar(d.s);
        dummy.updateMatrix();
        ragend.mesh.setMatrixAt(k, dummy.matrix);
      });
      ragend.mesh.instanceMatrix.needsUpdate = true;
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
      "varying vec2 vP;",
      "varying float vRand;",
      "varying vec3 vFarbe;",
      "varying vec4 vDaten;",
      "varying vec3 vW;",
      "varying vec3 vN;",
      "void main() {",
      "  vec3 c = bildDerWelt(vP, vFarbe, vDaten.x);",
      "  vec3 N = normalize(vN);",
      "  vec3 V = normalize(vW - uKam);",
      "  if (dot(N, V) > 0.0) { N = -N; }",
      "  vec3 R = reflect(V, N);",
      "  float fres = pow(1.0 - max(0.0, dot(-V, N)), 3.0);",
      "  c = c * (0.85 + 0.35 * vDaten.y) + umgebung(R) * (0.14 + 0.6 * fres);",
      "  c += mix(uSaeule, vec3(1.0), 0.5) * pow(max(0.0, dot(R, normalize(vec3(0.0, 0.15, -1.0)))), 30.0) * 0.8;",
      // ein Lichtstreif wandert langsam über das Glas
      "  float glanz = 1.0 - smoothstep(0.0, 0.1, abs(fract(dot(vP, vec2(0.5, 0.35)) - uZeit * 0.09 + vDaten.x) - 0.5));",
      "  c += vec3(0.75, 0.82, 1.0) * glanz * 0.2;",
      // leuchtender Rand in der Farbe der Gruppe
      "  float rand = 1.0 - smoothstep(0.0, 0.06, vRand);",
      "  c = mix(c, vFarbe * 1.4 + vec3(0.2), rand * (0.6 + 0.5 * vDaten.y));",
      "  c += vec3(1.0) * (1.0 - smoothstep(0.0, 0.03, vRand)) * (0.55 + 0.6 * vDaten.y);",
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
    var welten = new THREE.InstancedMesh(weltGeo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: WELT_VS, fragmentShader: WELT_FS, side: THREE.DoubleSide }), N);
    welten.frustumCulled = false;
    scene.add(welten);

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
      return { D: D, i: i, sec: sec, prio: prio, s: s, y: AUGE - 0.4 + rnd() * 1.0, saat: rnd(), dreh: rnd() * TAU / ECKEN, radien: radien,
        x: 0, z: 0, tx: 0, tz: 0, seite: 1, sicht: 0, soll: 0, hover: 0, kaputt: 0, sx: -1, sy: -1, spx: 0, sd: 0 };
    });
    (function () {
      var fa = weltGeo.attributes.aFarbe.array, da = weltGeo.attributes.aDaten.array, e1 = weltGeo.attributes.aE1.array, e2 = weltGeo.attributes.aE2.array;
      E.forEach(function (e) {
        var c = new THREE.Color().setHSL(((e.D.hue % 360) + 360) % 360 / 360, 0.85, 0.58);
        e.farbe = c;
        fa[e.i * 3] = c.r; fa[e.i * 3 + 1] = c.g; fa[e.i * 3 + 2] = c.b;
        da[e.i * 4] = e.saat; da[e.i * 4 + 1] = 0; da[e.i * 4 + 2] = e.dreh; da[e.i * 4 + 3] = 0;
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

    // Lage und Ausrichtung eines Welten-Spiegels (Mitte, Normale zur Schlucht hin, Größe)
    function groesseVon(e) { return e.s * 0.75; }
    function drehungVon(e) { return -e.seite * KIPP; }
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
          e.tx = e.seite * HALL;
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
      uFarbe: { value: new THREE.Vector3(1, 1, 1) }, uSaat: { value: 0 }, uRiss: { value: 0 }, uAlpha: { value: 1 }, uBlitz: { value: 0 }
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
        "uniform vec3 uFarbe;",
        "uniform float uSaat;",
        "uniform float uRiss;",
        "uniform float uAlpha;",
        "uniform float uBlitz;",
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
        "    c = bildDerWelt(vP, uFarbe, uSaat) + umgebung(R) * (0.1 + 0.6 * fres);",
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
      // es liegt zwischen Spiegel und Wand, gleichlaufend zur Wand – die Kamera fliegt bis kurz davor
      var gr = groesseVon(e) * (2.6 + sstep(0.35, 1, t) * 6);
      weltLicht.position.set(e.seite * (HALL + 0.5), e.y, e.tz);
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
      reihe.forEach(function (e) {
        var k = e.i;
        var ziel = e.soll * (bruch && bruch.e === e ? 0 : 1) * (e.kaputt ? 0 : 1);
        e.sicht = ruhig ? ziel : clamp(e.sicht + (ziel > e.sicht ? 1 : -1) * dt * 3, Math.min(e.sicht, ziel), Math.max(e.sicht, ziel));
        if (e.sicht === 0 && ziel === 0) { e.x = e.tx; e.z = e.tz; }
        e.x = lerp(e.x, e.tx, ruhig ? 1 : 1 - Math.exp(-dt * 4));
        e.z = lerp(e.z, e.tz, ruhig ? 1 : 1 - Math.exp(-dt * 4));
        e.hover = lerp(e.hover, hoverE === e ? 1 : 0, 1 - Math.exp(-dt * 10));
        var sc = groesseVon(e) * e.sicht * (1 + e.hover * 0.07);
        var wipp = ruhig ? 0 : Math.sin(zeit * 0.8 + e.i) * 0.05;
        dummy.position.set(e.x, e.y + wipp, e.z);
        dummy.rotation.set(0, drehungVon(e) + (ruhig ? 0 : Math.sin(zeit * 0.3 + e.i) * 0.04), 0);
        dummy.scale.setScalar(Math.max(0.0001, sc));
        dummy.updateMatrix();
        welten.setMatrixAt(k, dummy.matrix);
        da[k * 4 + 1] = e.hover;
      });
      welten.instanceMatrix.needsUpdate = true;
      weltGeo.attributes.aDaten.needsUpdate = true;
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
      return { x: e.tx + n[0] * weit, y: e.y, z: e.tz + n[2] * weit, gier: e.seite * KIPP, nick: 0, fov: FOV };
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
        { dauer: 1.7, rein: true, bis: { x: e.seite * (HALL + 0.12), z: e.tz, gier: e.seite * Math.PI / 2, fov: FOV + 14 }, jede: function (t) {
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
