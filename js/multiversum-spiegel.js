/* ==========================================================================
   Multiversum – die Spiegelwand (WebGL-Schicht)

   Liegt UNTER dem Canvas von js/multiversum.js. Der Inhalt (Welten, Suche,
   Filter, Fenster, Entdeckungen) ist derselbe wie auf der Karte – hier
   kommt nur dazu, wie es aussieht:

     Wand        Von vorn eine riesige Wand aus Kristallfacetten. Ganz hinten
                 rechnet ein Shader die feinen, dicht gepackten Facetten
                 (js/kristall.shader.js). Davor liegen echte Scherben als
                 Geometrie: Dreiecke, schiefe Vierecke und lange Nadeln in drei
                 Größen, die beim Zoomen ineinander übergehen – immer scharf,
                 egal wie nah. Und ganz vorn die Facetten der Welten, in die
                 js/multiversum.js Nummern und Namen „eingraviert“.

     Bruch       Zoomt man zum ersten Mal tief hinein, bricht die Wand: Vom
                 Zoompunkt läuft eine Welle nach außen, jede Scherbe löst sich,
                 dreht sich und fliegt (Wurf mit Reibung, sie fällt dabei) –
                 dahinter kommt die Schlucht mit der Lichtsäule zum Vorschein.
                 Die Flugbahn steht als Formel im Shader. Deshalb setzt sich
                 beim Hinauszoomen genau derselbe Bruch rückwärts wieder
                 zusammen.

     Schlucht    Die Facetten der Welten schweben jetzt. Zoomt man auf eine
                 zu, zerspringt nur diese und gibt die Welt dahinter frei.

   Regeln, die hier eingehalten werden: Farben und Muster werden bei jedem
   Besuch neu gewürfelt; die Bildrate wird gemessen und die Qualität stufenweise
   gesenkt; „Bewegung reduzieren“ schaltet die Flüge ab; ohne WebGL meldet sich
   die Schicht nicht an – dann zeigt die Seite ruhig die Karte.

   Braucht three.min.js, js/three-huelle.js und js/kristall.shader.js.
   ========================================================================== */

(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var FOV = 36, TAN = Math.tan(FOV * Math.PI / 360);
  var Z_BRUCH = 0.58;      // ab diesem Zoom bricht die Wand
  var Z_HEIL = 0.4;        // darunter setzt sie sich wieder zusammen
  var T_GESAMT = 2.4;      // so lange dauert der Bruch (Sekunden)
  var WELLE = 1.7;         // Tempo der Bruchwelle (Bildhöhen je Sekunde)
  var STRIDE = 22;         // Zahlen je Scherbe: 3 Ecken, Ort, Farbe, Flug, Mehr

  window.MUDE_SPIEGEL = function (api) {
    var THREE = window.THREE, WS = window.WeltraumShader;
    var canvas = document.getElementById("mv-gl");
    if (!THREE || !WS || !WS.three || !WS.quellen || !WS.quellen.kristall || !canvas) { return null; }
    // Zum Ausprobieren der Ersatzansicht: multiversum-spiegel.html?ohne-gl
    if (/[?&]ohne-gl\b/.test(window.location.search)) { return null; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch (e) { return null; }
    var glc = renderer.getContext();
    var prec = glc.getShaderPrecisionFormat(glc.FRAGMENT_SHADER, glc.HIGH_FLOAT);
    if (!prec || prec.precision <= 0) { return null; }

    var clamp = api.clamp, lerp = api.lerp, sstep = api.sstep;
    var ruhig = !!api.reduced;
    var rnd = Math.random;

    /* ------------------------------------------------------------ Zufall je Besuch
       Farbton, seltene Farben, Licht und Muster sind bei jedem Besuch etwas anders. */
    var LOOK = {
      ton: -0.045 + rnd() * 0.075,
      gold: 0.6 + rnd() * 0.8,
      rot: 0.5 + rnd() * 1.3,
      gruen: 0.4 + rnd() * 1.4,
      saat: 1 + Math.floor(rnd() * 50),
      licht: [1, 0.72 + rnd() * 0.12, 0.44 + rnd() * 0.2],
      wand: Math.floor(rnd() * 1e6)
    };

    /* ------------------------------------------------------------------- Güte
       Stufe 0 = volle Qualität. Wird nach gemessener Bildrate gesenkt. */
    var stark = WS.stufe ? WS.stufe() : 1;
    var GUETE = [
      { dpr: 2, dichte: 1, schweb: 150, schein: 1 },
      { dpr: 1.5, dichte: 0.8, schweb: 110, schein: 1 },
      { dpr: 1.25, dichte: 0.6, schweb: 70, schein: 1 },
      { dpr: 1, dichte: 0.45, schweb: 40, schein: 0 }
    ];
    var guete = stark >= 2 ? 0 : (stark === 1 ? 1 : 2);
    var Wb = 0, Hb = 0, dpr = 1;

    renderer.setClearColor(0x05030f, 1);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);

    /* --------------------------------------------------------------- Hintergrund
       Der Kristall-Shader: feine Wand, Schlucht und Lichtsäule (in kleinerer
       Auflösung gerechnet, mit Leuchtschein). */
    var hint = WS.three(THREE, renderer, scene, {
      name: "kristall",
      renderOrder: -10,
      massstab: stark >= 2 ? 0.9 : (stark === 1 ? 0.75 : 0.6),
      maxKante: stark >= 2 ? 1700 : (stark === 1 ? 1200 : 700),
      zielMs: [4, 10],
      uniforms: { uTon: LOOK.ton, uGold: LOOK.gold, uRot: LOOK.rot, uGruen: LOOK.gruen, uSaat: LOOK.saat,
        uLichtFarbe: LOOK.licht, uLicht: 1, uGlanz: 1, uFunken: 1, uExposure: 1.02, uBruch: 9 }
    });
    if (!hint) { return null; }

    /* ------------------------------------------------------------------ Shader
       Eine Scherbe = ein Dreieck. Alle Scherben einer Lage werden in EINEM Aufruf
       gezeichnet (Instancing); wohin jede gerade fliegt, rechnet der Vertex-Shader. */
    var GLSL_HELFER = [
      "vec3 zufall3(float s){ return fract(sin(vec3(s * 12.9898, s * 78.233, s * 37.719)) * 43758.5453); }",
      "vec3 drehUm(vec3 v, vec3 a, float w){ float c = cos(w), s = sin(w); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }"
    ].join("\n");

    var VS = [
      "attribute vec3 ecke;",
      "attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute vec3 aOrt;",
      "attribute vec4 aFarbe; attribute vec4 aFlug; attribute vec2 aMehr;",
      "uniform float uZeit; uniform vec4 uBruch; uniform vec3 uMass; uniform float uStufe; uniform float uTiefe; uniform float uRuhig;",
      "varying vec3 vN; varying vec3 vV; varying vec3 vEcke; varying vec4 vFarbe; varying vec3 vArt; varying float vRiss;",
      GLSL_HELFER,
      "void main(){",
      "  vec3 mitte = (aA + aB + aC) / 3.;",
      "  vec3 eck = aA * ecke.x + aB * ecke.y + aC * ecke.z;",
      "  vec3 n = normalize(cross(aB - aA, aC - aA));",
      "  vec3 r = zufall3(aFlug.x + 1.7);",
      "  vec3 achse = normalize(r - .5 + vec3(.0013));",
      "  vec3 welt;",
      "  float deck = aFarbe.w * uStufe;",
      "  vRiss = 0.;",
      "  if (aFlug.y < .5) {",
      // Scherbe der Wand: Die Bruchwelle erreicht sie nach d / Tempo Sekunden. Dann der Wurf:
      // weg vom Bruchort und auf die Kamera zu, von Reibung gebremst, mit Drehung – und sie fällt.
      // Die Welle läuft nicht als Kreis, sondern sternförmig: entlang einiger Strahlen ist sie schneller.
      "    vec2 ort = aOrt.xy + mitte.xy;",
      "    vec2 vom = ort - uBruch.xy;",
      "    float d = length(vom);",
      "    float strahl = pow(abs(cos(atan(vom.y, vom.x) * 3.5 + uMass.z)), 7.);",
      "    float wann = d / uBruch.w * (1. - .5 * strahl) + r.x * .22;",
      "    float tau = max(0., uBruch.z - wann);",
      "    vRiss = uBruch.z > 0. ? (1. - smoothstep(0., .16, wann - uBruch.z)) * (1. - smoothstep(0., .45, tau)) : 0.;",
      "    float flug = (1. - exp(-1.9 * tau)) / 1.9;",
      "    vec2 weg = normalize(ort - uBruch.xy + (r.yz - .5) * uMass.x * .1);",
      "    vec3 bahn = vec3(weg * (.3 + r.y * .9) * uMass.x, (.45 + r.z * 1.25) * uMass.y) * flug;",
      "    bahn.y -= .28 * tau * tau * uMass.x;",
      "    float w = tau * (1.4 + r.x * 5.2);",
      "    welt = aOrt + mitte + drehUm(eck - mitte, achse, w) + bahn;",
      "    n = drehUm(n, achse, w);",
      "    deck *= 1. - smoothstep(.8, 1.7, tau);",
      "  } else {",
      // Facette einer Welt: aFlug.z = wie weit sie zersprungen ist (0 … 1)
      "    float t = clamp(aFlug.z, 0., 1.);",
      "    float tt = t * t * (3. - 2. * t);",
      "    float R = aFlug.w;",
      "    vec2 weg = normalize(mitte.xy + (r.xy - .5) * R * .08);",
      "    vec3 bahn = vec3(weg * R * (.7 + r.y * 1.5), R * (.5 + r.z * 2.4)) * tt;",
      "    float w = tt * (1.8 + r.x * 4.6);",
      "    vec3 p = mitte + drehUm(eck - mitte, achse, w) + bahn;",
      "    float s = aMehr.y, still = uTiefe * (1. - uRuhig);",
      "    float nx = sin(uZeit * .45 + s * 6.3) * .15 * still, ny = cos(uZeit * .37 + s * 4.1) * .15 * still;",
      "    p = drehUm(drehUm(p, vec3(1., 0., 0.), nx), vec3(0., 1., 0.), ny);",
      "    n = drehUm(drehUm(drehUm(n, achse, w), vec3(1., 0., 0.), nx), vec3(0., 1., 0.), ny);",
      "    welt = aOrt + p;",
      "    deck *= 1. - smoothstep(.4, .98, t);",
      "  }",
      "  vN = n; vV = cameraPosition - welt; vEcke = ecke;",
      "  vFarbe = vec4(aFarbe.xyz, deck); vArt = vec3(aFlug.y, aMehr.x, r.x);",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(welt, 1.);",
      "}"
    ].join("\n");

    // Schwebende Scherben der Schlucht: Sie hängen an der Kamera. Beim Ziehen wandern sie
    // je nach Tiefe verschieden schnell, beim Hineinzoomen kommen sie näher und ziehen vorbei.
    var VS_SCHWEB = [
      "attribute vec3 ecke;",
      "attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute vec4 aLage; attribute vec4 aFarbe;",
      "uniform float uZeit; uniform vec4 uSicht; uniform float uTiefe; uniform float uRuhig;",
      "varying vec3 vN; varying vec3 vV; varying vec3 vEcke; varying vec4 vFarbe; varying vec3 vArt; varying float vRiss;",
      GLSL_HELFER,
      "void main(){",
      "  float p = aLage.z;",
      "  float cyc = fract(uSicht.z * (.3 + p * .55) + aLage.w);",
      "  float sc = mix(.22, 2.7, cyc * cyc);",
      "  vec2 basis = fract(aLage.xy - uSicht.xy * (.15 + p * .6)) - .5;",
      "  vec2 ort = basis * 2.5 * sc * vec2(uSicht.w, 1.);",
      "  vec3 r = zufall3(aLage.w * 3.1 + 2.);",
      "  vec3 achse = normalize(r - .5 + vec3(.0013));",
      "  float w = uZeit * (.08 + r.x * .26) * (1. - uRuhig) + r.y * 6.;",
      "  float gr = (.045 + .1 * r.z) * sc;",
      "  vec3 mitte = (aA + aB + aC) / 3.;",
      "  vec3 eck = drehUm(aA * ecke.x + aB * ecke.y + aC * ecke.z - mitte, achse, w) * gr;",
      "  vN = drehUm(normalize(cross(aB - aA, aC - aA)), achse, w);",
      "  vV = vec3(-ort * .4, 1.); vEcke = ecke;",
      "  float deck = smoothstep(0., .14, cyc) * (1. - smoothstep(.78, 1., cyc)) * uTiefe * aFarbe.w;",
      "  vFarbe = vec4(aFarbe.xyz, deck); vArt = vec3(0., 0., r.x); vRiss = 0.;",
      "  vec2 xy = ort + eck.xy;",
      "  gl_Position = vec4(xy.x / uSicht.w, xy.y, .5, 1.);",
      "}"
    ].join("\n");

    var FS = [
      "uniform float uZeit; uniform vec3 uLicht; uniform vec3 uLichtFarbe; uniform vec4 uFarben; uniform float uHell;",
      "varying vec3 vN; varying vec3 vV; varying vec3 vEcke; varying vec4 vFarbe; varying vec3 vArt; varying float vRiss;",
      "vec3 tonDrehen(vec3 c, float w){",
      "  const vec3 k = vec3(.57735); float cw = cos(w * 6.2832), sw = sin(w * 6.2832);",
      "  return c * cw + cross(k, c) * sw + k * dot(k, c) * (1. - cw);",
      "}",
      // dieselbe Farbwahl wie im Hintergrund-Shader (tools/shader/kristall.glsl)
      "vec3 kristallFarbe(float h, float h2){",
      "  vec3 c = mix(vec3(.060, .040, .220), vec3(.200, .120, .560), h2);",
      "  c = mix(c, mix(vec3(.300, .180, .780), vec3(.460, .330, .980), h2), step(.40, h));",
      "  c = mix(c, mix(vec3(.480, .400, .940), vec3(.700, .630, 1.00), h2), step(.74, h));",
      "  c = mix(c, vec3(.860, .820, 1.00), step(.905, h));",
      "  c = tonDrehen(c, uFarben.x);",
      "  float g = 1. - .065 * uFarben.y, r = g - .022 * uFarben.z, n = r - .014 * uFarben.w;",
      "  c = mix(c, mix(vec3(.800, .440, .080), vec3(1.00, .760, .300), h2), step(g, h) * step(h, 1.01));",
      "  c = mix(c, mix(vec3(.520, .040, .090), vec3(.860, .120, .160), h2), step(r, h) * step(h, g));",
      "  c = mix(c, mix(vec3(.260, .900, .120), vec3(.620, 1.00, .300), h2), step(n, h) * step(h, r));",
      "  return c;",
      "}",
      "vec3 farbrad(float h, float s, float v){",
      "  vec3 p = abs(fract(vec3(h) + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.);",
      "  return v * mix(vec3(1.), clamp(p - 1., 0., 1.), s);",
      "}",
      "void main(){",
      "  if (vFarbe.a < .012) { discard; }",
      "  vec3 V = normalize(vV);",
      "  vec3 n = normalize(vN);",
      "  if (dot(n, V) < 0.) { n = -n; }",
      "  float kante = min(vEcke.x, min(vEcke.y, vEcke.z));",
      "  float fw = fwidth(kante);",
      // (bei winzigen Scherben wäre die Kantenlinie breiter als die Fläche – dann fällt sie weg)
      "  float linie = (1. - smoothstep(fw * .5, fw * 1.9, kante)) * (1. - smoothstep(.07, .22, fw));",
      "  vec3 L = normalize(uLicht);",
      "  float sp = pow(max(dot(reflect(-V, n), L), 0.), 22.);",
      "  float diff = max(dot(n, L), 0.);",
      "  float fres = pow(1. - max(dot(n, V), 0.), 2.4);",
      "  vec3 col;",
      "  if (vArt.x < .5) {",
      // Scherbe der Wand
      "    vec3 basis = kristallFarbe(vFarbe.x, vFarbe.y);",
      "    col = basis * (.14 + .34 * vFarbe.y + diff * .62) * uHell + uLichtFarbe * sp * 1.5 + basis * fres * .35;",
      "    col *= .7 + .3 * smoothstep(0., .07, kante);",
      "    col = mix(col, mix(vec3(.80, .44, 1.), vec3(1., .8, .42), step(.62, vArt.z)) * (.55 + sp * 2.), linie * mix(.16, .62, step(.5, vArt.z)));",
      // kurz bevor eine Scherbe fällt, glühen ihre Kanten auf: Das sind die Risse, die über die Wand laufen
      "    float riss = 1. - smoothstep(fw * .4, fw * (1.4 + 2.6 * vRiss), kante);",
      "    col = mix(col, uLichtFarbe * 2.2 + vec3(.6), riss * vRiss);",
      "    col += uLichtFarbe * vRiss * .22;",
      "  } else {",
      // Facette einer Welt: in der Farbe ihrer Kategorie, heller als die Wand
      "    vec3 basis = farbrad(vFarbe.z, .78 - .4 * vFarbe.x, .34 + .5 * vFarbe.x) * vFarbe.y;",
      "    col = basis * (.55 + diff * .75) + uLichtFarbe * sp * 1.7 + vec3(.8, .78, 1.) * fres * .3;",
      "    col *= .7 + .3 * smoothstep(0., .08, kante);",
      "    col = mix(col, vec3(1., .86, .52) * (1. + sp * 1.5), linie * .85);",
      "    col *= 1. + vArt.y * .55;",
      "  }",
      "  gl_FragColor = vec4(col, vFarbe.a);",
      "}"
    ].join("\n");

    var gemeinsam = {
      uZeit: { value: 0 },
      uBruch: { value: new THREE.Vector4(0, 0, 0, 1) },
      uMass: { value: new THREE.Vector3(1, 1, 1) },
      uTiefe: { value: 0 },
      uRuhig: { value: ruhig ? 1 : 0 },
      uLicht: { value: new THREE.Vector3(0.3, 0.4, 1) },
      uLichtFarbe: { value: new THREE.Vector3(LOOK.licht[0], LOOK.licht[1], LOOK.licht[2]) },
      uFarben: { value: new THREE.Vector4(LOOK.ton, LOOK.gold, LOOK.rot, LOOK.gruen) },
      uHell: { value: 0.95 }
    };
    function material(vs, extra) {
      var u = {};
      Object.keys(gemeinsam).forEach(function (k) { u[k] = gemeinsam[k]; });
      Object.keys(extra || {}).forEach(function (k) { u[k] = extra[k]; });
      var m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: FS, transparent: true,
        depthTest: false, depthWrite: false, side: THREE.DoubleSide });
      m.extensions = { derivatives: true };
      return m;
    }
    // Wand: drei Lagen (grob, mittel, fein) mit eigenem Gewicht; dazu die Facetten der Welten
    var matLage = [material(VS, { uStufe: { value: 1 } }), material(VS, { uStufe: { value: 1 } }), material(VS, { uStufe: { value: 1 } })];
    var matInhalt = material(VS, { uStufe: { value: 1 } });
    var sicht = { value: new THREE.Vector4(0, 0, 0, 1) };
    var matSchweb = material(VS_SCHWEB, { uSicht: sicht });

    // Das eine Dreieck, das für jede Scherbe wiederholt wird. (Jede Geometrie bekommt ihre
    // eigenen Attribut-Objekte: Wird eine Kachel weggeräumt, löscht Three.js deren Puffer –
    // geteilte Attribute würden dann allen anderen fehlen.)
    var ECK = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), NULL9 = new Float32Array(9);
    function dreieck(geo) {
      geo.setAttribute("position", new THREE.BufferAttribute(NULL9, 3));
      geo.setAttribute("ecke", new THREE.BufferAttribute(ECK, 3));
    }
    function scherbenGeo(array, anzahl, dynamisch) {
      var geo = new THREE.InstancedBufferGeometry();
      dreieck(geo);
      var buf = new THREE.InstancedInterleavedBuffer(array, STRIDE);
      if (dynamisch) { buf.setUsage(THREE.DynamicDrawUsage); }
      geo.setAttribute("aA", new THREE.InterleavedBufferAttribute(buf, 3, 0));
      geo.setAttribute("aB", new THREE.InterleavedBufferAttribute(buf, 3, 3));
      geo.setAttribute("aC", new THREE.InterleavedBufferAttribute(buf, 3, 6));
      geo.setAttribute("aOrt", new THREE.InterleavedBufferAttribute(buf, 3, 9));
      geo.setAttribute("aFarbe", new THREE.InterleavedBufferAttribute(buf, 4, 12));
      geo.setAttribute("aFlug", new THREE.InterleavedBufferAttribute(buf, 4, 16));
      geo.setAttribute("aMehr", new THREE.InterleavedBufferAttribute(buf, 2, 20));
      geo.instanceCount = anzahl;
      geo.userData.buf = buf;
      return geo;
    }

    /* ------------------------------------------------------------------- WAND
       Die Scherben der Wand entstehen kachelweise aus den Koordinaten – jede
       Kachel sieht bei jedem Besuch gleich aus (fester Seed je Besuch) und kostet
       nur Speicher, solange sie im Bild ist. Drei Größen, kein Raster: Jede
       Scherbe ist gegen ihre Zelle verschoben, gedreht und anders geformt. */
    var ZELLEN = 8;
    var wand = new THREE.Group();
    scene.add(wand);
    var kacheln = new Map();

    // Ein Eckpunkt der Kristallfläche. Er hängt nur an (Stufe, Spalte, Zeile) – deshalb
    // passen benachbarte Kacheln lückenlos aneinander. Jeder Punkt ist gegen das Gitter
    // verschoben und liegt anders tief: So entsteht eine geknickte, geschliffene Fläche.
    function eckpunkt(L, ix, iy, S) {
      var h = api.hash(L, ix, iy, LOOK.wand), g = api.hash(iy, L, ix, LOOK.wand + 7);
      return [(ix + ((h & 0xffff) / 65535 - 0.5) * 0.86) * S, (iy + ((h >>> 16) / 65535 - 0.5) * 0.86) * S,
        -S * (0.5 + (g & 0xffff) / 65535 * 1.05)];
    }

    function baueKachel(L, tx, ty) {
      var S = Math.pow(2, L), dichte = GUETE[guete].dichte;
      var rr = api.rng(api.hash(L, tx, ty, LOOK.wand));
      var a = [], n = 0;
      // p, q, r = Ecken in der Welt; gespeichert werden sie rund um ihren Schwerpunkt
      function tri(p, q, r, h1, h2) {
        var mx = (p[0] + q[0] + r[0]) / 3, my = (p[1] + q[1] + r[1]) / 3, mz = (p[2] + q[2] + r[2]) / 3;
        a.push(p[0] - mx, p[1] - my, p[2] - mz, q[0] - mx, q[1] - my, q[2] - mz, r[0] - mx, r[1] - my, r[2] - mz,
          mx, my, mz, h1, h2, -1, 1, rr() * 91.7, 0, 0, 0, 0, 0);
        n++;
      }
      var x0 = tx * ZELLEN, y0 = ty * ZELLEN, cx, cy;
      var P = [];
      for (cy = 0; cy <= ZELLEN; cy++) {
        for (cx = 0; cx <= ZELLEN; cx++) { P.push(eckpunkt(L, x0 + cx, y0 + cy, S)); }
      }
      var nadeln = [];
      for (cy = 0; cy < ZELLEN; cy++) {
        for (cx = 0; cx < ZELLEN; cx++) {
          var i = cy * (ZELLEN + 1) + cx;
          var p00 = P[i], p10 = P[i + 1], p01 = P[i + ZELLEN + 1], p11 = P[i + ZELLEN + 2];
          var ton = rr(), art = rr();
          // die Farben benachbarter Flächen sind verwandt, damit größere Splitter entstehen
          function h(d) { return clamp(ton + (rr() - 0.5) * d, 0, 0.999); }
          if (art < 0.3) {
            // in der Mitte eine Spitze: vier Flächen
            var m = [(p00[0] + p10[0] + p01[0] + p11[0]) / 4 + (rr() - 0.5) * S * 0.3, (p00[1] + p10[1] + p01[1] + p11[1]) / 4 + (rr() - 0.5) * S * 0.3,
              (p00[2] + p11[2]) / 2 + S * (0.15 + rr() * 0.4)];
            tri(p00, p10, m, h(0.5), rr()); tri(p10, p11, m, h(0.5), rr()); tri(p11, p01, m, h(0.5), rr()); tri(p01, p00, m, h(0.5), rr());
          } else if (art < 0.65) {
            tri(p00, p10, p11, h(0.3), rr()); tri(p00, p11, p01, h(0.9), rr());
          } else {
            tri(p00, p10, p01, h(0.3), rr()); tri(p10, p11, p01, h(0.9), rr());
          }
          if (rr() < 0.13 * dichte) { nadeln.push([(p00[0] + p11[0]) / 2, (p00[1] + p11[1]) / 2, Math.max(p00[2], p11[2])]); }
        }
      }
      // darüber einzelne lange Nadeln und Splitter, die aus der Fläche ragen
      nadeln.forEach(function (c) {
        var rot = rr() * TAU, co = Math.cos(rot), si = Math.sin(rot);
        var len = S * (0.7 + rr() * 1.3), br = S * (0.07 + rr() * 0.16), z = c[2] + S * (0.25 + rr() * 0.3);
        tri([c[0] + co * len, c[1] + si * len, z + S * 0.2], [c[0] - co * len * 0.3 - si * br, c[1] - si * len * 0.3 + co * br, z],
          [c[0] - co * len * 0.3 + si * br, c[1] - si * len * 0.3 - co * br, z - S * 0.1], 0.55 + rr() * 0.44, rr());
      });
      var mesh = new THREE.Mesh(scherbenGeo(new Float32Array(a), n, false), matLage[1]);
      mesh.frustumCulled = false;
      mesh.userData.zuletzt = 0;
      wand.add(mesh);
      return mesh;
    }

    // Zwei Größen liegen übereinander: die mittlere (deckend) und darüber die grobe, die
    // beim Hineinzoomen verblasst – so „teilt“ sich die Wand in immer feinere Facetten.
    function wandZeigen(cam, bild) {
      var lage = Math.log(170 / cam.z) / Math.LN2;
      var L = Math.floor(lage), fr = lage - L;
      var gew = [sstep(0.5, 0.96, fr), 1];        // grob, mittel – meist ist nur eine Größe zu sehen (scharf), der Übergang ist kurz
      wand.children.forEach(function (m) { m.visible = false; });
      for (var k = 0; k < 2; k++) {
        if (gew[k] < 0.02) { continue; }
        matLage[k].uniforms.uStufe.value = gew[k];
        var lev = L + 1 - k, S = Math.pow(2, lev), T = S * ZELLEN;
        // die Fläche liegt hinter den Welten – dort ist mehr von ihr im Bild
        var D = Hb / (2 * cam.z * TAN), weit = (D + S * 1.6) / D;
        var hw = Wb / cam.z * 0.5 * weit + S, hh = Hb / cam.z * 0.5 * weit + S;
        var x0 = Math.floor((cam.x - hw) / T), x1 = Math.floor((cam.x + hw) / T);
        var y0 = Math.floor((-cam.y - hh) / T), y1 = Math.floor((-cam.y + hh) / T);
        for (var tx = x0; tx <= x1; tx++) {
          for (var ty = y0; ty <= y1; ty++) {
            var key = lev + ":" + tx + ":" + ty;
            var m = kacheln.get(key);
            if (!m) { m = baueKachel(lev, tx, ty); kacheln.set(key, m); }
            m.material = matLage[k];
            m.renderOrder = -6 + (1 - k);         // mittel zuerst, grob darüber
            m.visible = true;
            m.userData.zuletzt = bild;
          }
        }
      }
      if (kacheln.size > 150) {
        kacheln.forEach(function (m, key) {
          if (m.userData.zuletzt < bild - 240) {
            wand.remove(m);
            m.geometry.dispose();
            kacheln.delete(key);
          }
        });
      }
    }

    function wandNeu() {
      kacheln.forEach(function (m) { wand.remove(m); m.geometry.dispose(); });
      kacheln.clear();
    }

    /* ------------------------------------------------------- FACETTEN DER WELTEN
       Jede Welt bekommt einen geschliffenen Stein: ein schiefes Vieleck mit
       erhöhter Mitte, zerlegt in Dreiecke. Geschlossen sehen sie aus wie eine
       Facette – offen fliegen sie als Splitter auseinander. */
    var MAX = 7000;
    var inhaltArr = new Float32Array(MAX * STRIDE);
    var inhaltGeo = scherbenGeo(inhaltArr, 0, true);
    var inhalt = new THREE.Mesh(inhaltGeo, matInhalt);
    inhalt.frustumCulled = false;
    inhalt.renderOrder = -1;
    scene.add(inhalt);

    function farbton(o) {
      if (o.type === "core") { return 2; }
      if (o.type === "creator" || o.type === "signal" || o.type === "sun" || o.type === "being") { return o.hue; }
      if (o.khue !== undefined) { return o.khue; }
      if (o.type === "gold" || o.type === "relic" || o.type === "monument" || o.type === "future") { return 45; }
      if (o.type === "portal") { return 26; }
      if (o.type === "blackhole") { return 276; }
      if (o.type === "story" || o.type === "shard") { return 200; }
      return api.KAT[o.kat || "zufall"].hue;
    }

    function steinFuer(o) {
      var rr = api.rng(((o.seed || 7) ^ 0x5ca1ab1e) >>> 0);
      var gross = o.type === "world" ? 1.24 : (o.type === "core" ? 1.3 : (o.type === "story" ? 1.06 : 1.28));
      var R = o.r * gross;
      var aussen = [], n, i;
      if (o.poly) {
        n = o.poly.length;
        for (i = 0; i < n; i++) { aussen.push([o.poly[i][0] * R, -o.poly[i][1] * R]); }
      } else {
        n = 6 + Math.floor(rr() * 3);
        var off = rr() * TAU;
        for (i = 0; i < n; i++) {
          var w = off + (i / n) * TAU + (rr() - 0.5) * (TAU / n) * 0.55, d = R * (0.84 + rr() * 0.3);
          aussen.push([Math.cos(w) * d, Math.sin(w) * d]);
        }
      }
      var mx = (rr() - 0.5) * R * 0.22, my = (rr() - 0.5) * R * 0.22, hoch = R * 0.2;
      var innen = [];
      for (i = 0; i < n; i++) {
        var p = aussen[i], q = aussen[(i + 1) % n], f = 0.46 + rr() * 0.14;
        innen.push([mx + ((p[0] + q[0]) / 2 - mx) * f, my + ((p[1] + q[1]) / 2 - my) * f]);
      }
      var fein = [], grob = [];
      function tri(arr, a, az, b, bz, c, cz) { arr.push(a[0], a[1], az, b[0], b[1], bz, c[0], c[1], cz); }
      for (i = 0; i < n; i++) {
        var a0 = aussen[i], a1 = aussen[(i + 1) % n], i0 = innen[i], iv = innen[(i + n - 1) % n];
        tri(fein, a0, 0, a1, 0, i0, hoch * 0.62);                  // Rand
        tri(fein, a0, 0, i0, hoch * 0.62, iv, hoch * 0.62);        // Zwickel
        tri(fein, iv, hoch * 0.62, i0, hoch * 0.62, [mx, my], hoch);   // Krone
        tri(grob, a0, 0, a1, 0, [mx, my], hoch);
      }
      var st = { R: R, fein: new Float32Array(fein), grob: new Float32Array(grob), saat: rr() * 97, zufall: [] };
      for (i = 0; i < n * 3; i++) { st.zufall.push(rr(), rr(), rr() * 90); }
      st.hue = (((farbton(o) % 360) + 360) % 360) / 360;
      st.hell = o.real || o.kat === "mude" ? 1 : 0.62;             // die Zufallswelten sind nur Füllung
      st.open = 0;
      st.f = -9;
      return st;
    }

    var gesehen = [];        // was js/multiversum.js in diesem Bild gemeldet hat
    var bild = 0, dtLetzt = 0.016, letztesKlirr = 0;

    function zoomFuer(o) { return clamp(88 / Math.max(6, o.r), 0.86, 4.6); }

    function sehen(o, R, vis, hover, neu, alpha) {
      var st = o._sp || (o._sp = steinFuer(o));
      var cam = api.cam, soll = 0;
      if (bruchT >= T_GESAMT * 0.82) {
        var offen = st.open > 0.5;
        var dist = Math.hypot((o.x - cam.x) * cam.z, (o.y - cam.y) * cam.z);
        if (cam.z >= zoomFuer(o) * (offen ? 0.8 : 1) && dist < Math.min(Wb, Hb) * (offen ? 0.98 : 0.6) + R) { soll = 1; }
      }
      if (st.f < bild - 1 || ruhig) { st.open = soll; }               // kam gerade erst ins Bild: ohne Übergang
      else if (st.open !== soll) {
        if (soll && st.open === 0 && R > 24 && performance.now() - letztesKlirr > 260 && window.MudeKlang) {
          letztesKlirr = performance.now();
          window.MudeKlang.klirr(clamp(R / 260, 0.25, 0.8));
        }
        st.open = clamp(st.open + (soll ? 1 : -1) * dtLetzt / 0.85, 0, 1);
      }
      st.f = bild;
      gesehen.push(o, R, vis, hover ? 1 : 0, alpha === undefined ? 1 : alpha);
      return sstep(0.3, 0.95, st.open);
    }

    function inhaltFuellen() {
      var a = inhaltArr, n = 0, betont = api.filterAktiv && api.filterAktiv() ? 0.3 : 0;
      for (var g = 0; g < gesehen.length; g += 5) {
        var o = gesehen[g], R = gesehen[g + 1], vis = gesehen[g + 2], hover = gesehen[g + 3], alpha = gesehen[g + 4];
        var st = o._sp;
        if (R < 2.2 || alpha < 0.02) { continue; }
        var t = Math.max(st.open, 1 - vis);
        if (t >= 0.985) { continue; }
        var src = R < 15 ? st.grob : st.fein, cnt = src.length / 9;
        if (n + cnt > MAX) { break; }
        var ox = o.x, oy = -o.y, hue = st.hue, hell = st.hell, saat = st.saat, R3 = st.R;
        var hov = Math.max(hover, betont * vis);
        for (var i = 0; i < cnt; i++) {
          var b = n * STRIDE, s = i * 9, z = i * 3;
          a[b] = src[s]; a[b + 1] = src[s + 1]; a[b + 2] = src[s + 2];
          a[b + 3] = src[s + 3]; a[b + 4] = src[s + 4]; a[b + 5] = src[s + 5];
          a[b + 6] = src[s + 6]; a[b + 7] = src[s + 7]; a[b + 8] = src[s + 8];
          a[b + 9] = ox; a[b + 10] = oy; a[b + 11] = 0;
          a[b + 12] = st.zufall[z]; a[b + 13] = hell * (0.72 + 0.28 * st.zufall[z + 1]); a[b + 14] = hue; a[b + 15] = alpha;
          a[b + 16] = st.zufall[z + 2]; a[b + 17] = 1; a[b + 18] = t; a[b + 19] = R3;
          a[b + 20] = hov; a[b + 21] = saat;
          n++;
        }
      }
      inhaltGeo.instanceCount = n;
      var buf = inhaltGeo.userData.buf;
      if (buf.addUpdateRange) { buf.clearUpdateRanges(); buf.addUpdateRange(0, Math.max(1, n) * STRIDE); }
      buf.needsUpdate = true;
      gesehen.length = 0;
    }

    /* -------------------------------------------------------- SCHWEBENDE SCHERBEN
       Nur in der Schlucht: ein paar Dutzend Scherben treiben zwischen den Welten. */
    var schweb = null;
    function baueSchweb() {
      if (schweb) { scene.remove(schweb); schweb.geometry.dispose(); schweb = null; }
      var N = GUETE[guete].schweb;
      var geo = new THREE.InstancedBufferGeometry();
      dreieck(geo);
      var a = new Float32Array(N * 17);
      for (var i = 0; i < N; i++) {
        var b = i * 17, rot = rnd() * TAU, nadel = rnd() < 0.35;
        for (var k = 0; k < 3; k++) {
          var w = rot + k * 2.094 + (rnd() - 0.5) * 1.2, d = nadel ? (k === 0 ? 2.4 : 0.35) : 0.6 + rnd() * 0.8;
          a[b + k * 3] = Math.cos(w) * d; a[b + k * 3 + 1] = Math.sin(w) * d; a[b + k * 3 + 2] = (rnd() - 0.5) * 0.5;
        }
        a[b + 9] = rnd(); a[b + 10] = rnd(); a[b + 11] = rnd(); a[b + 12] = rnd() * 10;
        a[b + 13] = rnd(); a[b + 14] = rnd(); a[b + 15] = -1; a[b + 16] = 0.75 + rnd() * 0.25;
      }
      var buf = new THREE.InstancedInterleavedBuffer(a, 17);
      geo.setAttribute("aA", new THREE.InterleavedBufferAttribute(buf, 3, 0));
      geo.setAttribute("aB", new THREE.InterleavedBufferAttribute(buf, 3, 3));
      geo.setAttribute("aC", new THREE.InterleavedBufferAttribute(buf, 3, 6));
      geo.setAttribute("aLage", new THREE.InterleavedBufferAttribute(buf, 4, 9));
      geo.setAttribute("aFarbe", new THREE.InterleavedBufferAttribute(buf, 4, 13));
      geo.instanceCount = N;
      schweb = new THREE.Mesh(geo, matSchweb);
      schweb.frustumCulled = false;
      schweb.renderOrder = -3;
      scene.add(schweb);
    }
    baueSchweb();

    /* ------------------------------------------------------------------ BRUCH */
    var bruchT = 0;             // Sekunden seit dem Bruch (0 = Wand ganz, T_GESAMT = alles weg)
    var bruchZiel = 0;          // 0 = ganz, 1 = gebrochen
    var bruchOrt = [0, 0];      // wo er begann (Welt, y nach oben)
    var erstesBild = true;
    var schwenkX = 0, schwenkY = 0, flug = 0, altX = null, altY = 0, altZ = 1;
    var neigX = 0, neigY = 0;

    function brich(x, y, cam) {
      bruchZiel = 1;
      bruchOrt = [x, -y];
      var D = Hb / (2 * cam.z * TAN);
      gemeinsam.uMass.value.set(Hb / cam.z, D, rnd() * 6.28);
      gemeinsam.uBruch.value.set(x, -y, 0, WELLE * Hb / cam.z);
      if (window.MudeKlang) { window.MudeKlang.klirr(1.2); }
    }

    /* ------------------------------------------------------------------- GÜTE
       Gemessen wird zweierlei: die echte Rechenzeit eines Bildes (zeichnen, dann
       einen Bildpunkt zurücklesen – das wartet, bis die Grafikkarte fertig ist)
       und der Abstand zwischen den Bildern. Die Bildrate allein sagt wenig, weil
       der Browser sie selbst drosselt. Ist es zu langsam, geht es eine Stufe
       herunter: geringere Pixeldichte, weniger Scherben, zuletzt ohne Leuchtschein. */
    var messSumme = 0, messBilder = 0, gutSeit = 0, hochErlaubt = 1, pixel = new Uint8Array(4);
    function setzeGuete(g) {
      guete = clamp(g, 0, GUETE.length - 1);
      schicht.guete = guete;
      groesse(Wb, Hb);
      wandNeu();
      baueSchweb();
      hint.schein(GUETE[guete].schein ? 0.9 : 0, 0.52);
    }
    // liefert true, wenn in diesem Bild die Rechenzeit gestoppt werden soll
    function messen(dt) {
      if (dt > 0.09) { return false; }              // Tab im Hintergrund oder ein einzelner Hänger: zählt nicht
      messSumme += dt; messBilder++;
      return messSumme >= 2.4;
    }
    function werte(rechenMs) {
      var ms = messSumme / messBilder * 1000;
      messSumme = 0; messBilder = 0;
      var gesamt = rechenMs + (hint.kosten || 0);
      schicht.bildMs = ms;
      schicht.rechenMs = gesamt;
      if ((gesamt > 15 || ms > 27) && guete < GUETE.length - 1) { setzeGuete(guete + 1); gutSeit = 0; hochErlaubt = 0; }
      else if (gesamt < 6 && ms < 18.5) { gutSeit += 2.4; if (gutSeit > 12 && guete > 0 && hochErlaubt) { setzeGuete(guete - 1); gutSeit = 0; hochErlaubt = 0; } }
      else { gutSeit = 0; }
    }

    function groesse(w, h) {
      Wb = w || canvas.clientWidth; Hb = h || canvas.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, GUETE[guete].dpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(Wb, Hb, false);
      camera.aspect = Wb / Math.max(1, Hb);
      camera.updateProjectionMatrix();
      hint.groesse(Math.round(Wb * dpr), Math.round(Hb * dpr));
    }

    function zeichne(st) {
      bild++;
      var dt = Math.min(0.1, st.dt);
      dtLetzt = dt;
      var cam = st;

      // ---- Wand: brechen oder wieder zusammensetzen ----
      if (erstesBild) {
        erstesBild = false;
        if (cam.z >= Z_BRUCH) { brich(cam.x, cam.y, cam); bruchT = T_GESAMT; }      // schon tief drin: ohne Vorspiel
      }
      if (!bruchZiel && cam.z >= Z_BRUCH) {
        if (st.flug) { brich(cam.x, cam.y, cam); } else { brich(st.zx, st.zy, cam); }
      } else if (bruchZiel && cam.z < Z_HEIL && !st.flug) {
        bruchZiel = 0;
        // weit weg vom alten Bruchort? Dann schließt sich die Wand um die Bildmitte
        if (Math.hypot(cam.x - bruchOrt[0], -cam.y - bruchOrt[1]) * cam.z > Hb * 1.2) {
          bruchOrt = [cam.x, -cam.y];
          var D0 = Hb / (2 * cam.z * TAN);
          gemeinsam.uMass.value.set(Hb / cam.z, D0, gemeinsam.uMass.value.z);
          gemeinsam.uBruch.value.set(cam.x, -cam.y, bruchT, WELLE * Hb / cam.z);
        }
        if (window.MudeKlang) { window.MudeKlang.klirr(0.5); }
      }
      if (ruhig) { bruchT = bruchZiel ? T_GESAMT : 0; }
      else { bruchT = clamp(bruchT + (bruchZiel ? dt : -dt * 1.15), 0, T_GESAMT); }
      var tiefe = sstep(0.25, 1, bruchT / T_GESAMT);
      schicht.tiefe = tiefe;
      gemeinsam.uBruch.value.z = bruchT;
      gemeinsam.uTiefe.value = tiefe;
      gemeinsam.uZeit.value = st.zeit % 3600;

      // ---- Kamera: frontal vor der Wand; der Zoom ist der Abstand ----
      var D = Hb / (2 * cam.z * TAN);
      camera.position.set(cam.x, -cam.y, D);
      camera.near = Math.max(0.5, D * 0.02);
      camera.far = D * 60;
      camera.lookAt(cam.x, -cam.y, 0);
      camera.updateProjectionMatrix();

      // ---- wie weit wurde geschwenkt und gezoomt (für Schlucht und schwebende Scherben) ----
      if (altX === null) { altX = cam.x; altY = cam.y; altZ = cam.z; }
      var sx = (cam.x - altX) * cam.z / Hb, sy = -(cam.y - altY) * cam.z / Hb;
      if (Math.abs(sx) > 3 || Math.abs(sy) > 3) { sx = 0; sy = 0; }     // Sprung (Portal, Suche): nicht mitreißen
      schwenkX += sx; schwenkY += sy;
      flug += Math.log(cam.z / altZ) * 1.5 + (ruhig ? 0 : dt * 0.02);
      altX = cam.x; altY = cam.y; altZ = cam.z;
      // die Schlucht „lehnt“ sich beim Schwenken kurz mit
      neigX += (clamp(sx / Math.max(dt, 0.001) * 0.22, -0.35, 0.35) - neigX) * Math.min(1, dt * 3);
      neigY += (clamp(sy / Math.max(dt, 0.001) * 0.22, -0.25, 0.25) - neigY) * Math.min(1, dt * 3);

      // ---- Licht: wandert langsam; in der Schlucht kommt es von der Säule ----
      var heimX = -cam.x * cam.z / Hb, heimY = cam.y * cam.z / Hb, heimD = Math.hypot(heimX, heimY);
      var nah = heimD > 0.0001 ? (1 - Math.exp(-heimD * 0.4)) / heimD : 0;
      var sKx = heimX * nah * 0.62 * (Wb / Hb) - neigX, sKy = heimY * nah * 0.3 - neigY;      // Lichtsäule: zeigt Richtung MUDE
      var t = st.zeit;
      gemeinsam.uLicht.value.set(
        lerp(Math.sin(t * 0.21) * 0.85, sKx * 0.9, tiefe),
        lerp(Math.cos(t * 0.17) * 0.65, sKy * 0.9 + 0.25, tiefe),
        lerp(1.1, 0.95, tiefe));

      // ---- Hintergrund-Shader ----
      var m = Hb / (2 * cam.z);
      hint.setze("uWand", [cam.x, cam.y, m * 1.14]);
      hint.setze("uOrt", [(bruchOrt[0] - cam.x) * cam.z / (Hb / 2), (bruchOrt[1] + cam.y) * cam.z / (Hb / 2)]);
      // Solange die Wand ganz ist, verdeckt sie alles – dann muss der Shader dahinter nicht rechnen.
      // Sobald sie bricht, zeigt er die Schlucht mit der Lichtsäule.
      hint.setze("uBruch", 9);
      hint.setze("uSaeule", [sKx, sKy]);
      hint.setze("uKam", [clamp(neigX * 0.4, -0.3, 0.3), schwenkY * 1.4, flug]);
      hint.setze("uLicht", 0.55 + 0.45 * tiefe + (bruchZiel ? Math.max(0, 1 - bruchT / 0.9) * 1.4 : 0));   // beim Bruch blitzt die Säule auf
      hint.zeige(bruchT > 0 ? 1 : 0);
      hint.zeichne(dt, st.zeit % 3600);

      // ---- Wand und Facetten ----
      wand.visible = bruchT < T_GESAMT;
      if (wand.visible) { wandZeigen(cam, bild); }
      if (schweb) {
        schweb.visible = tiefe > 0.01;
        sicht.value.set(schwenkX * 0.4, schwenkY * 0.4, Math.log(cam.z) / Math.LN2 * 0.55 + (ruhig ? 0 : st.zeit * 0.004), Wb / Math.max(1, Hb));
      }
      inhaltFuellen();

      if (st.echt && messen(st.dt)) {
        var t0 = performance.now();
        renderer.render(scene, camera);
        glc.readPixels(0, 0, 1, 1, glc.RGBA, glc.UNSIGNED_BYTE, pixel);
        werte(performance.now() - t0);
      } else {
        renderer.render(scene, camera);
      }
      hummen(tiefe);
    }

    /* ------------------------------------------------------------------- KLANG
       In der Schlucht brummt leise der Weltraum (nur wenn der Ton an ist). */
    var summt = false;
    function hummen(tiefe) {
      var K = window.MudeKlang;
      if (!K) { return; }
      var soll = tiefe > 0.5 && K.bereit();
      if (soll !== summt) { summt = soll; K.brummen(soll); }
    }
    if (window.MudeKlang) {
      window.MudeKlang.knopf(document.getElementById("mv-klang"));
      window.MudeKlang.wechsel.push(function () { summt = false; });
    }

    renderer.domElement.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      schicht.aktiv = false;
      document.body.classList.add("mv-ohne-gl");
      api.toast("Die Grafik ist ausgestiegen – du siehst jetzt die Karte.");
    });

    var schicht = {
      aktiv: true,
      tiefe: 0,
      guete: guete,
      bildMs: 0,
      sehen: sehen,
      zu: function (o) { return !o._sp || o._sp.open < 0.5; },
      zoomFuer: zoomFuer,
      groesse: groesse,
      zeichne: zeichne,
      // zum Ausprobieren in der Konsole
      look: LOOK,
      zustand: function () { return { bruchT: bruchT, guete: guete, bildMs: schicht.bildMs, kacheln: kacheln.size, scherben: inhaltGeo.instanceCount, shaderMs: hint.kosten }; }
    };
    document.body.classList.add("mv-gl-an");
    return schicht;
  };
})();
