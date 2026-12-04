/* ==========================================================================
   Multiversum-Karte in 3D – der Spiegel-Raum (WebGL-Schicht, 04.12.2026)

   Liegt UNTER dem Canvas von js/multiversum.js, genau wie der Spiegel-Gang
   (js/multiversum-spiegel.js) – Inhalt, Suche, Filter, Infos, Schubladen und
   Entdeckungen kommen von dort. Hier steht nur, wie es aussieht und wie man
   sich bewegt:

     Raum       Hinter allem der Weltraum der Karte (js/mv-kosmos.shader.js) –
                er dreht sich beim Umschauen richtig mit. Davor schweben alle
                Welten als Spiegel im Raum, jede mit ihrem Bild (js/welten-bilder.js).
                Jeder Spiegel ist in sieben Keile gesprungen (feine helle Risse)
                und dreht sich immer zum Betrachter.

     Verstreut  (Standard) MUDE in der Mitte, die Hauptuniversen, Creator und
                Community eng darum, die echten Welten als Wolke ringsum, die
                erfundenen MUDE-Welten ganz weit draußen – und noch weiter draußen
                viele kleine namenlose Splitter (der Zufallsraum). Die echten
                erschlagen die erfundenen: groß und nah gegen klein und fern.

     Bezirke    („Bezirke anzeigen“ im Filter) Die wichtigen Welten finden sich in
                der Mitte zusammen, um MUDE. Jede Gruppe (Comics, Serien, Filme …)
                bildet ringsum eine Wand aus Spiegeln, die zur Mitte schaut, mit
                ihrem Namen darüber; die erfundenen MUDE-Welten bleiben weit weg.
                Beim Umschalten FALTEN sich die Spiegel an ihren Rissen zusammen
                wie Papier (die Risse leuchten auf), fliegen in einem Bogen an
                ihren neuen Platz und falten sich dort wieder auf.

     Bewegen    Ziehen: umschauen. Mausrad runter / Pfeil runter / Wischen nach
                oben: vorwärts fliegen (wie beim Weltenbaum), hoch: zurück.
                Klick: links die Infos. Doppelklick, Suche oder Zufallssprung:
                eine weiche Kamerafahrt – erst ein Stück nach vorn, dann dreht sie
                sich sanft zum Ziel und fliegt in einem Bogen hin, davor zerspringt
                der Spiegel und man ist in der Welt (die Schublade wie bisher).
                Zurück setzen sich die Scherben wieder zusammen.

   Am Anfang steht davor eine flache Spiegelwand (js/multiversum-wand.js);
   erst wenn sie zerbricht, fliegen die Spiegel herein (mude:wand-bricht).
   Braucht three.min.js; meldet sich über window.MUDE_RAUM(api) an. Ohne WebGL
   zeigt die Seite ruhig die alte flache Karte.
   Zum Prüfen: MUDE_MV.spiegel.zustand(), .ansicht("bezirke"), .einflug().
   ========================================================================== */

(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var FOV = 60;
  var ECKEN = 7;
  var START = { x: 0, y: 2.6, z: 30, gier: 0, nick: -0.07 };
  var UEBERSICHT = [0, 24, 50];   // von hier sieht man die Bezirke ringsum
  var GRENZE = 175;          // so weit darf man hinausfliegen

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function weich(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }   // noch sanfter (Anfang und Ende ganz ruhig)
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function winkelDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) { d -= TAU; } if (d < -Math.PI) { d += TAU; } return d; }

  /* ------------------------------------------------------------ GLSL, das alle teilen */
  var GLSL = [
    "uniform vec3 uKam;",
    "uniform float uZeit;",
    "uniform vec3 uNA;",
    "uniform vec3 uNB;",
    "uniform vec3 uNC;",
    "uniform vec3 uND;",
    "uniform vec3 uGrund;",
    "float h31(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }",
    "vec3 h32(vec2 p) { return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); }",
    "float vnoise3(vec3 p) {",
    "  vec3 i = floor(p);",
    "  vec3 f = fract(p);",
    "  f = f * f * (3.0 - 2.0 * f);",
    "  float a = h31(i), b = h31(i + vec3(1.0, 0.0, 0.0)), c = h31(i + vec3(0.0, 1.0, 0.0)), d = h31(i + vec3(1.0, 1.0, 0.0));",
    "  float e = h31(i + vec3(0.0, 0.0, 1.0)), g = h31(i + vec3(1.0, 0.0, 1.0)), k = h31(i + vec3(0.0, 1.0, 1.0)), l = h31(i + vec3(1.0, 1.0, 1.0));",
    "  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, g, f.x), mix(k, l, f.x), f.y), f.z);",
    "}",
    // Was sich in einem Spiegel zeigt: der Weltraum der Karte (Nebel in ihren Farben, Sterne)
    "vec3 kosmos(vec3 r) {",
    "  float n1 = vnoise3(r * 2.1 + 1.7);",
    "  float n2 = vnoise3(r * 4.9 + 9.1);",
    "  float w = smoothstep(0.42, 0.9, n1 * 0.62 + n2 * 0.38);",
    "  vec3 c = uGrund * 1.6 + mix(uNA, uNC, n2) * w * 0.5 + mix(uNB, uND, n1) * w * w * 0.45;",
    "  c += mix(uNA, vec3(0.8, 0.85, 1.0), 0.5) * pow(max(0.0, r.y), 5.0) * 0.25;",
    "  vec3 g = r * 28.0;",
    "  float st = step(0.955, h31(floor(g))) * (1.0 - smoothstep(0.0, 0.3, length(fract(g) - 0.5)));",
    "  c += vec3(1.0, 0.95, 0.9) * st * 1.4;",
    "  return c;",
    "}",
    // Das Bild einer Welt ohne Foto: ihre Galaxie in ihrer Farbe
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

  // Das echte Bild einer Welt aus dem Atlas (wie im Spiegel-Gang)
  var ATLAS_GLSL = [
    "uniform sampler2D uAtlas;",
    "uniform float uAtlasAn;",
    "uniform float uAtlasSp;",
    "vec3 atlasBild(vec2 p, float platz) {",
    "  platz = floor(platz + 0.5);",
    "  vec2 uv = clamp(p / 2.3 + 0.5, 0.012, 0.988);",
    "  vec2 zelle = vec2(mod(platz, uAtlasSp), floor(platz / uAtlasSp));",
    "  vec2 a = vec2((zelle.x + uv.x) / uAtlasSp, 1.0 - (zelle.y + 1.0 - uv.y) / uAtlasSp);",
    "  return texture2D(uAtlas, a).rgb;",
    "}"
  ].join("\n");

  window.MUDE_RAUM = function (api) {
    var THREE = window.THREE;
    var canvas = document.getElementById("mv-gl");
    if (!THREE || !canvas || !api.drawers) { return null; }
    if (/[?&]ohne-gl\b/.test(window.location.search)) { return null; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    } catch (e) { return null; }
    if (!renderer.getContext()) { return null; }
    renderer.setClearColor(0x000000, 0);   // durchsichtig: dahinter liegt der Weltraum der Karte

    var rnd = Math.random;
    var ruhig = !!api.reduced;
    var grob = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var dpr = Math.min(window.devicePixelRatio || 1, grob ? 1.5 : 2);

    // die Farben des Weltraums der Karte (dieselben Nebel spiegeln sich im Glas)
    var KV = ((window.WeltraumShader || {}).vorgaben || {})["mv-kosmos"];
    var KU = (KV && KV.uniforms) || {};
    function v3(a, b) { a = a || b; return new THREE.Vector3(a[0], a[1], a[2]); }
    var U = {
      uKam: { value: new THREE.Vector3() },
      uZeit: { value: 0 },
      uNA: { value: v3(KU.uNebA, [0.03, 0.16, 0.86]) },
      uNB: { value: v3(KU.uNebB, [0.78, 0.1, 0.62]) },
      uNC: { value: v3(KU.uNebC, [0.02, 0.4, 0.78]) },
      uND: { value: v3(KU.uNebD, [0.95, 0.3, 0.18]) },
      uGrund: { value: v3(KU.uGrund, [0.02, 0.025, 0.075]) },
      uAtlas: { value: null },
      uAtlasAn: { value: 0 },
      uAtlasSp: { value: 6 }
    };

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 600);

    /* ------------------------------------------------------------ Welten-Spiegel
       Ein Spiegel ist ein Siebeneck aus sieben Keilen (Mitte – Ecke – Ecke). Die
       Grenzen der Keile sind die Risse. aE2.w = wie weit er gerade zusammengefaltet
       ist (0 = offen … 1 = gefaltet): Dann schwenken alle Ecken zur ersten hin wie ein
       Fächer, der sich schließt, und die Keile kippen abwechselnd vor und zurück. Das
       Bild bleibt dabei auf dem Glas (es faltet sich mit). */
    var WELT_VS = [
      "attribute float aEcke;",
      "attribute float aRand;",
      "attribute vec3 aBary;",
      "attribute vec3 aFarbe;",
      "attribute vec4 aDaten;",    // x = Saat, y = Maus darüber, z = Drehung der Ecken, w = Bild im Atlas + 1
      "attribute vec4 aE1;",
      "attribute vec4 aE2;",       // Radien der Ecken 4–6, w = gefaltet (0…1)
      "varying vec2 vP;",
      "varying float vRand;",
      "varying vec3 vBary;",
      "varying vec3 vFarbe;",
      "varying vec4 vDaten;",
      "varying float vFalt;",
      "varying vec3 vW;",
      "varying vec3 vN;",
      "void main() {",
      "  float falt = aE2.w;",
      "  vec2 p0 = vec2(0.0);",
      "  vec2 p = vec2(0.0);",
      "  float hz = 0.0;",
      "  if (aEcke >= 0.0) {",
      "    float r = aEcke < 4.0 ? (aEcke < 2.0 ? (aEcke < 1.0 ? aE1.x : aE1.y) : (aEcke < 3.0 ? aE1.z : aE1.w))",
      "                          : (aEcke < 6.0 ? (aEcke < 5.0 ? aE2.x : aE2.y) : aE2.z);",
      "    float a = (aEcke + 0.5) / " + ECKEN.toFixed(1) + " * 6.2831853 + aDaten.z;",
      "    p0 = vec2(cos(a) * 0.8, sin(a)) * r;",
      "    float az = aDaten.z + 0.5 / " + ECKEN.toFixed(1) + " * 6.2831853 + (aEcke - 3.0) * 0.07;",
      "    float af = mix(a, az, falt);",
      "    p = vec2(cos(af) * 0.8, sin(af)) * r * (1.0 - 0.3 * falt);",
      "    hz = sin(falt * 3.14159) * 0.3 * (mod(aEcke, 2.0) - 0.5) * r;",
      "  }",
      "  vP = p0;",
      "  vRand = aRand;",
      "  vBary = aBary;",
      "  vFarbe = aFarbe;",
      "  vDaten = aDaten;",
      "  vFalt = falt;",
      "  vec4 w = modelMatrix * instanceMatrix * vec4(p, hz, 1.0);",
      "  vW = w.xyz;",
      "  vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));",
      "  gl_Position = projectionMatrix * viewMatrix * w;",
      "}"
    ].join("\n");
    var WELT_FS = [
      GLSL,
      ATLAS_GLSL,
      "uniform float uDunkel;",
      "varying vec2 vP;",
      "varying float vRand;",
      "varying vec3 vBary;",
      "varying vec3 vFarbe;",
      "varying vec4 vDaten;",
      "varying float vFalt;",
      "varying vec3 vW;",
      "varying vec3 vN;",
      "void main() {",
      "  vec3 c = bildDerWelt(vP, vFarbe, vDaten.x) * (0.82 + 0.4 * vDaten.y);",
      "  if (vDaten.w > 0.5 && uAtlasAn > 0.0) {",
      "    vec3 b = atlasBild(vP, vDaten.w - 1.0);",
      "    b *= mix(0.55, 1.0, smoothstep(0.0, 0.5, vRand)) * (0.92 + 0.28 * vDaten.y);",
      "    c = mix(c, b, uAtlasAn);",
      "  }",
      "  vec3 N = normalize(vN);",
      "  vec3 V = normalize(vW - uKam);",
      "  if (dot(N, V) > 0.0) { N = -N; }",
      "  vec3 R = reflect(V, N);",
      "  float fres = pow(1.0 - max(0.0, dot(-V, N)), 3.0);",
      "  c += kosmos(R) * (0.12 + 0.55 * fres);",
      "  float glanz = 1.0 - smoothstep(0.0, 0.1, abs(fract(dot(vP, vec2(0.5, 0.35)) - uZeit * 0.09 + vDaten.x) - 0.5));",
      "  c += vec3(0.75, 0.82, 1.0) * glanz * 0.16;",
      // die Risse zwischen den Keilen – beim Falten leuchten sie hell auf
      "  float nahtD = min(vBary.y, vBary.z);",
      "  float naht = 1.0 - smoothstep(0.0, 0.035 + fwidth(nahtD) * 1.5, nahtD);",
      "  c += vec3(0.88, 0.94, 1.0) * naht * (0.16 + 1.5 * vFalt) * smoothstep(0.02, 0.25, 1.0 - vBary.x);",
      // der Rand: feine helle Kante, innen ein Hauch der Farbe der Gruppe
      "  float kante = 1.0 - smoothstep(0.0, 0.016 + fwidth(vRand) * 1.5, vRand);",
      "  float innen = 1.0 - smoothstep(0.0, 0.16, vRand);",
      "  c += vFarbe * innen * (0.25 + 0.45 * vDaten.y + 0.6 * vFalt);",
      "  c += vec3(0.92, 0.95, 1.0) * kante * (0.8 + 0.6 * vDaten.y + vFalt);",
      "  float d = length(vW - uKam);",
      "  c *= 1.0 - smoothstep(60.0, 190.0, d) * 0.7;",
      "  c *= uDunkel;",
      "  gl_FragColor = vec4(c, 1.0);",
      "}"
    ].join("\n");
    function weltGeometrie(anzahl) {
      var pos = [], ecke = [], rand = [], bary = [];
      for (var i = 0; i < ECKEN; i++) {
        pos.push(0, 0, 0, 0, 0, 0, 0, 0, 0);
        ecke.push(-1, i, (i + 1) % ECKEN);
        rand.push(1, 0, 0);
        bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("aEcke", new THREE.Float32BufferAttribute(ecke, 1));
      g.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 1));
      g.setAttribute("aBary", new THREE.Float32BufferAttribute(bary, 3));
      g.setAttribute("aFarbe", new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 3), 3));
      g.setAttribute("aDaten", new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 4), 4));
      g.setAttribute("aE1", new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 4), 4));
      g.setAttribute("aE2", new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 4), 4));
      return g;
    }
    function weltMaterial(dunkel) {
      return new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { uDunkel: { value: dunkel } }),
        vertexShader: WELT_VS, fragmentShader: WELT_FS, side: THREE.DoubleSide, extensions: { derivatives: true } });
    }

    var D_ALL = api.drawers;
    var N = D_ALL.length;
    var weltGeo = weltGeometrie(N);
    var welten = new THREE.InstancedMesh(weltGeo, weltMaterial(1), N);
    welten.frustumCulled = false;
    scene.add(welten);

    function bildVon(D) {
      var W = window.MUDE_WELTBILDER, o = D.obj || {};
      return W && W.fuer ? W.fuer(o.real ? o.real.id : o.id) : null;
    }
    var atlasDa = false;
    (function () {
      var W = window.MUDE_WELTBILDER;
      if (!W || !W.atlas) { return; }
      U.uAtlasSp.value = W.atlas.spalten;
      new THREE.TextureLoader().load(grob ? W.atlas.klein : W.atlas.gross, function (tex) {
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        U.uAtlas.value = tex;
        atlasDa = true;
        if (ruhig) { U.uAtlasAn.value = 1; }
      });
    })();

    // Größe: die echten Welten groß, die erfundenen klein
    function groesseFuer(D) {
      if (D.kind === "mude") { return 2.7; }
      if (D.district === "haupt") { return 1.95 + (D.G - 1700) / 900; }
      if (D.kind === "creator") { return 1.6; }
      if (D.kind === "community") { return 1.35; }
      if (D.kind === "eigen") { return 0.78; }
      return 0.95 + (D.G - 560) / 1300;
    }

    var E = D_ALL.map(function (D, i) {
      var radien = [];
      for (var k = 0; k < ECKEN; k++) { radien.push(0.86 + rnd() * 0.26); }
      return { D: D, i: i, s: groesseFuer(D), saat: rnd(), dreh: rnd() * TAU / ECKEN, roll: (rnd() - 0.5) * 0.5, radien: radien, bild: bildVon(D),
        x: 0, y: 0, z: 0, frei: null, bez: null, ziel: null, von: null, wT: -1, wDauer: 2.2, ein: 0, einT: -1, einVon: null,
        falt: 0, sicht: 0, soll: 1, hover: 0, kaputt: 0, sx: -1, sy: -1, spx: 0, sd: 0, wackel: rnd() * TAU };
    });
    var byD = new Map();
    E.forEach(function (e) { byD.set(e.D, e); });
    function attributeSetzen(geo, liste) {
      var fa = geo.attributes.aFarbe.array, da = geo.attributes.aDaten.array, e1 = geo.attributes.aE1.array, e2 = geo.attributes.aE2.array;
      liste.forEach(function (e, i) {
        var c = e.farbe;
        fa[i * 3] = c.r; fa[i * 3 + 1] = c.g; fa[i * 3 + 2] = c.b;
        da[i * 4] = e.saat; da[i * 4 + 1] = 0; da[i * 4 + 2] = e.dreh; da[i * 4 + 3] = e.bild ? e.bild.platz + 1 : 0;
        e1[i * 4] = e.radien[0]; e1[i * 4 + 1] = e.radien[1]; e1[i * 4 + 2] = e.radien[2]; e1[i * 4 + 3] = e.radien[3];
        e2[i * 4] = e.radien[4]; e2[i * 4 + 1] = e.radien[5]; e2[i * 4 + 2] = e.radien[6]; e2[i * 4 + 3] = 0;
      });
      ["aFarbe", "aDaten", "aE1", "aE2"].forEach(function (n) { geo.attributes[n].needsUpdate = true; });
    }
    E.forEach(function (e) { e.farbe = new THREE.Color().setHSL(((e.D.hue % 360) + 360) % 360 / 360, 0.85, 0.58); });
    attributeSetzen(weltGeo, E);

    /* ------------------------------------------------------------ Der Zufallsraum
       Ganz weit draußen viele kleine, namenlose Splitter – erfundene Welten ohne
       Bild. Man kann sie nicht anklicken; sie geben dem Raum nur Tiefe. */
    var NZ = ruhig ? 120 : 260;
    var zufall = [];
    for (var zi = 0; zi < NZ; zi++) {
      var zu = rnd() * 2 - 1, zt = rnd() * TAU, zr = 95 + Math.pow(rnd(), 0.7) * 70, zq = Math.sqrt(1 - zu * zu);
      var zRad = [];
      for (var zk = 0; zk < ECKEN; zk++) { zRad.push(0.8 + rnd() * 0.35); }
      zufall.push({ x: Math.cos(zt) * zq * zr, y: zu * zr * 0.6, z: Math.sin(zt) * zq * zr, s: 0.6 + Math.pow(rnd(), 2) * 1.6,
        saat: rnd(), dreh: rnd() * TAU, roll: rnd() * TAU, radien: zRad, bild: null, farbe: new THREE.Color().setHSL(rnd(), 0.7, 0.55) });
    }
    var zufallGeo = weltGeometrie(NZ);
    attributeSetzen(zufallGeo, zufall);
    var zufallMesh = new THREE.InstancedMesh(zufallGeo, weltMaterial(0.75), NZ);
    zufallMesh.frustumCulled = false;
    scene.add(zufallMesh);
    var zufallSicht = 0;

    /* ------------------------------------------------------------ Sternenstaub rund um die Kamera
       (damit man beim Fliegen sieht, dass man sich bewegt) */
    function scheinTextur() {
      var c = document.createElement("canvas");
      c.width = c.height = 64;
      var g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.3, "rgba(255,255,255,0.4)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    var NSTAUB = ruhig ? 300 : 900, STAUB_W = 70;
    var staubPos = new Float32Array(NSTAUB * 3), staubDaten = [];
    for (var si = 0; si < NSTAUB; si++) { staubDaten.push([(rnd() - 0.5) * STAUB_W, (rnd() - 0.5) * STAUB_W, (rnd() - 0.5) * STAUB_W]); }
    var staubGeo = new THREE.BufferGeometry();
    staubGeo.setAttribute("position", new THREE.BufferAttribute(staubPos, 3));
    var staubMat = new THREE.PointsMaterial({ map: scheinTextur(), color: new THREE.Color(0.75, 0.8, 1.0), size: 0.09, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false });
    var staub = new THREE.Points(staubGeo, staubMat);
    staub.frustumCulled = false;
    scene.add(staub);
    function staubSetzen() {
      var h = STAUB_W / 2;
      for (var k = 0; k < NSTAUB; k++) {
        var s = staubDaten[k];
        // jeder Punkt hat eine feste Lage in der Welt, nur in Kisten von 70 m Kante um die Kamera gelegt
        staubPos[k * 3] = kam.x + ((s[0] - kam.x) % STAUB_W + STAUB_W * 1.5) % STAUB_W - h;
        staubPos[k * 3 + 1] = kam.y + ((s[1] - kam.y) % STAUB_W + STAUB_W * 1.5) % STAUB_W - h;
        staubPos[k * 3 + 2] = kam.z + ((s[2] - kam.z) % STAUB_W + STAUB_W * 1.5) % STAUB_W - h;
      }
      staubGeo.attributes.position.needsUpdate = true;
    }

    /* ------------------------------------------------------------ Lage der Spiegel */
    function zufallsRichtung(rr, flach) {
      var u = rr() * 2 - 1, t = rr() * TAU, q = Math.sqrt(1 - u * u);
      return [Math.cos(t) * q, u * (flach || 1), Math.sin(t) * q];
    }
    // Verstreut: MUDE in der Mitte, die wichtigen eng darum, die echten als Wolke, die erfundenen weit draußen
    function freiRechnen() {
      var gesetzt = [];
      function frei(p, s) {
        return gesetzt.every(function (q) { var dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return dx * dx + dy * dy + dz * dz > Math.pow((q[3] + s) * 0.95 + 0.9, 2); });
      }
      // nichts direkt vor der Kamera am Anfang und nichts zwischen ihr und MUDE
      function imBlick(p, s) {
        var sx = START.x, sy = START.y, sz = START.z;
        if (Math.hypot(p[0] - sx, p[1] - sy, p[2] - sz) < 9 + s) { return true; }
        var L = Math.hypot(sx, sy, sz), u = clamp((p[0] * sx + p[1] * sy + p[2] * sz) / (L * L), 0, 1);
        return Math.hypot(p[0] - sx * u, p[1] - sy * u, p[2] - sz * u) < 3.6 + s && u > 0.12;
      }
      var ord = E.slice().sort(function (a, b) {
        function rang(e) { var D = e.D; return D.kind === "mude" ? 0 : (D.district === "haupt" || D.district === "mitte" ? 1 : (D.kind === "eigen" ? 3 : 2)); }
        return rang(a) - rang(b) || b.s - a.s || a.i - b.i;
      });
      var wichtig = 0;
      ord.forEach(function (e) {
        var D = e.D, rr = api.rng(api.hash((D.obj.seed || e.i + 1), 9177)), p = null;
        if (D.kind === "mude") { p = [0, 0, 0]; }
        else if (D.district === "haupt" || D.district === "mitte") {
          // ein lockerer Kranz um MUDE, quer zum Blick vom Anfang aus – MUDE bleibt frei
          var a = (wichtig++ / 8) * TAU + 0.35;
          for (var t = 0; t < 30 && !p; t++) {
            var r = 6.2 + rr() * 1.6 + t * 0.2, aa = a + (rr() - 0.5) * 0.3;
            var q = [Math.cos(aa) * r, Math.sin(aa) * r * 0.72, (rr() - 0.5) * 5];
            if (frei(q, e.s) || t > 24) { p = q; }
          }
        } else if (D.kind === "eigen") {
          for (var t2 = 0; t2 < 40 && !p; t2++) {
            var d2 = zufallsRichtung(rr, 0.5), r2 = 64 + rr() * 12;
            var q2 = [d2[0] * r2, d2[1] * r2, d2[2] * r2];
            if (frei(q2, e.s)) { p = q2; }
          }
        } else {
          // je größer (bekannter), desto näher an der Mitte
          var nah = clamp((e.s - 0.95) / 0.35, 0, 1);
          for (var t3 = 0; t3 < 60 && !p; t3++) {
            var d3 = zufallsRichtung(rr, 0.6), r3 = 13 + Math.pow(rr(), 0.7) * (46 - nah * 16) + t3 * 0.3;
            var q3 = [d3[0] * r3, d3[1] * r3, d3[2] * r3];
            if (frei(q3, e.s) && !imBlick(q3, e.s)) { p = q3; }
          }
        }
        if (!p) { var d4 = zufallsRichtung(rr, 0.6); p = [d4[0] * 44, d4[1] * 44, d4[2] * 44]; }
        gesetzt.push([p[0], p[1], p[2], e.s]);
        e.frei = p;
      });
    }
    // Bezirke: die wichtigen um MUDE, jede Gruppe eine Wand ringsum, die zur Mitte schaut
    var tore = [];
    function bezirkeRechnen() {
      tore = [];
      var mitte = E.filter(function (e) { return e.D.district === "haupt" || e.D.district === "mitte"; });
      mitte.forEach(function (e, k) {
        var a = k / mitte.length * TAU + 0.2;
        e.bez = [Math.cos(a) * 4.6, Math.sin(a) * 3.6, (k % 2 ? 0.8 : -0.8)];
      });
      E.forEach(function (e) { if (e.D.kind === "mude") { e.bez = [0, 0, 0]; } });
      var gruppen = (api.districts || []).map(function (d) {
        var liste = E.filter(function (e) { return e.D.district === d.id; });
        liste.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
        return { d: d, liste: liste, rad: 1.12 * Math.sqrt(liste.length) + 0.9 };
      }).filter(function (g) { return g.liste.length; });
      var ring = gruppen.filter(function (g) { return g.d.id !== "eigen"; });
      ring.sort(function (a, b) { return a.d.pref - b.d.pref; });
      var luecke = 4.5, summe = 0;
      ring.forEach(function (g) { summe += g.rad * 2 + luecke; });
      var R = Math.max(26, summe / TAU), a0 = (ring[0] ? ring[0].d.pref * Math.PI / 180 : 0);
      var lauf = 0;
      ring.forEach(function (g, gi) {
        var a = a0 + (lauf + g.rad + luecke / 2) / R;
        lauf += g.rad * 2 + luecke;
        var y = gi % 2 ? 2.5 : -2.5;
        g.mitte = [Math.cos(a) * R, y, Math.sin(a) * R];
        g.a = a;
      });
      gruppen.forEach(function (g) {
        if (g.d.id === "eigen") {
          var ae = g.d.pref * Math.PI / 180;
          g.a = ae;
          g.mitte = [Math.cos(ae) * 66, 9, Math.sin(ae) * 66];
        }
        var u = [Math.cos(g.a), 0, Math.sin(g.a)], v1 = [-Math.sin(g.a), 0, Math.cos(g.a)];
        g.liste.forEach(function (e, k) {
          var rr = api.rng(api.hash((e.D.obj.seed || e.i + 1), 3301));
          var rho = g.rad * Math.sqrt((k + 0.5) / g.liste.length), phi = k * 2.39996323;
          var tiefe = (rr() - 0.5) * 1.6;
          e.bez = [g.mitte[0] + v1[0] * rho * Math.cos(phi) + u[0] * tiefe, g.mitte[1] + rho * Math.sin(phi) * 0.8, g.mitte[2] + v1[2] * rho * Math.cos(phi) + u[2] * tiefe];
        });
        tore.push({ name: g.d.name, hue: g.d.hue, x: g.mitte[0], y: g.mitte[1] + g.rad * 0.8 + 2.2, z: g.mitte[2] });
      });
      E.forEach(function (e) { if (!e.bez) { e.bez = e.frei; } });
    }
    freiRechnen();
    bezirkeRechnen();
    var ansicht = api.ansicht ? api.ansicht() : "frei";
    E.forEach(function (e) { e.ziel = ansicht === "bezirke" ? e.bez : e.frei; e.x = e.ziel[0]; e.y = e.ziel[1]; e.z = e.ziel[2]; });

    // Umschalten: falten, im Bogen hinüberfliegen, wieder auffalten
    function ansichtSetzen(neu) {
      if (neu !== "bezirke") { neu = "frei"; }
      if (neu === ansicht) { return; }
      ansicht = neu;
      E.forEach(function (e) {
        e.von = [e.x, e.y, e.z];
        e.ziel = ansicht === "bezirke" ? e.bez : e.frei;
        var d = Math.hypot(e.x, e.y, e.z);
        e.wT = zeit + (ruhig ? 0 : clamp(d / 60, 0, 0.9) + rnd() * 0.35);
        e.wDauer = ruhig ? 0.01 : 2.1 + rnd() * 0.5;
      });
      var K = window.MudeKlang;
      if (K && K.bereit && K.bereit() && K.sprung && !ruhig) { K.sprung(0.5); }
      // die Kamera fährt dorthin, wo man das Umordnen gut sieht: bei den Bezirken nach oben
      // hinaus (der Ring liegt um einen herum), sonst zurück vor MUDE
      if (modus === "gang") {
        var ziel = ansicht === "bezirke" ? UEBERSICHT : [START.x, START.y, START.z];
        var weg = Math.hypot(kam.x - ziel[0], kam.y - ziel[1], kam.z - ziel[2]);
        if (weg > 1) { fahrt([blickFahrt([0, ansicht === "bezirke" ? -3 : 0, 0], ziel, clamp(1.8 + weg / 35, 2.2, 3.4))]); }
      }
    }

    /* ------------------------------------------------------------ Der Bruch eines Welten-Spiegels
       (wie im Spiegel-Gang: Voronoi-Scherben, vorn das Bild, hinten Spiegelglas) */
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
    function eckenVon(e) {
      var out = [];
      for (var k = 0; k < ECKEN; k++) {
        var a = (k + 0.5) / ECKEN * TAU + e.dreh, r = e.radien[k];
        out.push([Math.cos(a) * 0.8 * r, Math.sin(a) * r]);
      }
      return out;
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
        var h = Math.abs((a[0] - cx) * ey - (a[1] - cy) * ex) / el;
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
      uBildPlatz: { value: 0 }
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
        "    c += kosmos(R) * (0.1 + 0.6 * fres);",
        "  } else if (vFace < 1.5) {",
        "    c = mix(uNA, uNB, 0.5) * 0.25 + kosmos(R) * (0.5 + 0.5 * fres);",
        "  } else {",
        "    c = vec3(0.78, 0.86, 1.0) * (0.9 + fres);",
        "  }",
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
        "  gl_FragColor = vec4(c * (0.7 + 0.25 * uLicht), clamp(uLicht, 0.0, 1.0) * smoothstep(1.0, 0.72, r));",
        "}"
      ].join("\n"),
      transparent: true, depthWrite: false
    }));
    weltLicht.visible = false;
    scene.add(weltLicht);
    var bruchGruppe = new THREE.Group();
    scene.add(bruchGruppe);
    var bruch = null;
    var qBlick = new THREE.Quaternion();
    var oTmp = new THREE.Object3D();

    function groesseVon(e) { return e.s * 0.8; }
    // die Ausrichtung eines Spiegels: zum Punkt p hin (sein Bild schaut dorthin)
    function blickZu(px, py, pz, x, y, z, roll, q) {
      oTmp.position.set(x, y, z);
      oTmp.rotation.set(0, 0, 0);
      oTmp.lookAt(px, py, pz);
      oTmp.rotateZ(roll);
      q.copy(oTmp.quaternion);
      return q;
    }

    function bruchStart(e, richtung) {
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
          los: 0.3 + dn * 0.2 + rnd() * 0.05,
          ux: (z.cx - ix) / (d || 1), uy: (z.cy - iy) / (d || 1),
          weit: 0.8 + rnd() * 2.2 + dn * 1.2,
          vor: 1.5 + rnd() * 4.5 - dn * 1.2,
          achse: new THREE.Vector3(rr * Math.cos(th), rr * Math.sin(th), u),
          dreh: (rnd() < 0.5 ? -1 : 1) * (2.5 + rnd() * 7)
        };
      });
      var n = e.anflugN || [0, 0, 1];
      bruchGruppe.position.set(e.x, e.y, e.z);
      blickZu(e.x + n[0], e.y + n[1], e.z + n[2], e.x, e.y, e.z, e.roll, qBlick);
      bruchGruppe.quaternion.copy(qBlick);
      bruchGruppe.scale.setScalar(groesseVon(e));
      bruchGruppe.updateMatrixWorld(true);
      BRUCH_U.uFarbe.value.set(e.farbe.r, e.farbe.g, e.farbe.b);
      BRUCH_U.uSaat.value = e.saat;
      BRUCH_U.uBildPlatz.value = e.bild ? e.bild.platz + 1 : 0;
      bruch = { e: e, t: richtung > 0 ? 0 : 1, scherben: scherben, maxD: maxD };
      var K = window.MudeKlang;
      if (K && K.bereit && K.bereit()) { K.klirr(richtung > 0 ? 1.15 : 0.4); }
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
      var t = bruch.t, e = bruch.e, n = e.anflugN || [0, 0, 1];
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
      weltLicht.visible = true;
      var gr = groesseVon(e) * (2.6 + sstep(0.35, 1, t) * 6);
      weltLicht.position.set(e.x - n[0] * 0.8, e.y - n[1] * 0.8, e.z - n[2] * 0.8);
      weltLicht.quaternion.copy(bruchGruppe.quaternion);
      weltLicht.scale.set(gr, gr, 1);
      weltLicht.material.uniforms.uLicht.value = sstep(0.12, 0.55, t) * 1.05 + sstep(0.82, 1, t) * 0.7;
    }

    /* ------------------------------------------------------------ Kamera und Zustand */
    var kam = { x: START.x, y: START.y, z: START.z, gier: START.gier, nick: START.nick, fov: FOV, v: 0 };
    var modus = "gang";     // gang · sprung · schublade · zurueck
    var ablauf = null;
    var hoverE = null;
    var aktiv = null;
    var W = 0, H = 0;
    var dir = new THREE.Vector3();
    var zeit = 0, mess = 0;

    function blick() {
      dir.set(Math.sin(kam.gier) * Math.cos(kam.nick), Math.sin(kam.nick), -Math.cos(kam.gier) * Math.cos(kam.nick));
      camera.position.set(kam.x, kam.y, kam.z);
      camera.lookAt(kam.x + dir.x, kam.y + dir.y, kam.z + dir.z);
      if (Math.abs(camera.fov - kam.fov) > 0.01) { camera.fov = kam.fov; camera.updateProjectionMatrix(); }
      U.uKam.value.set(kam.x, kam.y, kam.z);
    }
    function richtungZuWinkel(d) {
      var l = Math.hypot(d[0], d[1], d[2]) || 1;
      return { gier: Math.atan2(d[0] / l, -d[2] / l), nick: Math.asin(clamp(d[1] / l, -1, 1)) };
    }

    /* ------------------------------------------------------------ Einflug nach dem Zerbrechen der Wand
       Die Spiegel kommen aus der Tiefe hinter MUDE, drehen sich, falten sich auf und
       setzen sich an ihren Platz – MUDE zuerst, dann die wichtigen, dann alle anderen. */
    var eingeflogen = false;
    function einflug(sofort) {
      eingeflogen = true;
      E.forEach(function (e) {
        var D = e.D, d = Math.hypot(e.ziel[0], e.ziel[1], e.ziel[2]);
        var vor = D.kind === "mude" ? 0 : (D.district === "haupt" || D.district === "mitte" ? 0.25 + rnd() * 0.2 : 0.55 + clamp(d / 45, 0, 1) * 1.1 + rnd() * 0.5);
        e.einT = zeit + (sofort || ruhig ? -10 : vor);
        var a = rnd() * TAU;
        e.einVon = [e.ziel[0] * 0.15 + Math.cos(a) * 6, e.ziel[1] * 0.15 + Math.sin(a) * 4, -110 - rnd() * 60];
        e.einDreh = (rnd() < 0.5 ? -1 : 1) * (3 + rnd() * 5);
      });
    }
    window.addEventListener("mude:wand-bricht", function () { if (!eingeflogen) { einflug(false); } });

    var dummy = new THREE.Object3D();
    var cp = new THREE.Vector3();
    function weltenSetzen(dt) {
      var da = weltGeo.attributes.aDaten.array, e2 = weltGeo.attributes.aE2.array;
      if (atlasDa && U.uAtlasAn.value < 1) { U.uAtlasAn.value = Math.min(1, U.uAtlasAn.value + dt * 1.2); }
      cp.copy(camera.position);
      E.forEach(function (e) {
        var k = e.i, falt = 0, sc = 1;
        // Einflug
        var ein = e.einT < 0 ? 0 : clamp((zeit - e.einT) / 1.9, 0, 1);
        e.ein = ein;
        // Umschalten der Ansicht: falten – fliegen – auffalten
        if (e.wT >= 0) {
          var w = clamp((zeit - e.wT) / e.wDauer, 0, 1);
          if (zeit >= e.wT) {
            falt = sstep(0, 0.24, w) * (1 - sstep(0.76, 1, w));
            var m = weich(sstep(0.18, 0.82, w));
            var dx = e.ziel[0] - e.von[0], dy = e.ziel[1] - e.von[1], dz = e.ziel[2] - e.von[2], weg = Math.hypot(dx, dy, dz);
            var bogen = Math.sin(Math.PI * m) * Math.min(9, weg * 0.22);
            e.x = lerp(e.von[0], e.ziel[0], m);
            e.y = lerp(e.von[1], e.ziel[1], m) + bogen;
            e.z = lerp(e.von[2], e.ziel[2], m);
            sc = 1 - 0.38 * falt;
          }
          if (w >= 1) { e.wT = -1; e.x = e.ziel[0]; e.y = e.ziel[1]; e.z = e.ziel[2]; }
        }
        var px = e.x, py = e.y, pz = e.z, extraRoll = 0;
        if (ein < 1) {
          var ke = weich(ein);
          px = lerp(e.einVon ? e.einVon[0] : e.x, e.x, ke);
          py = lerp(e.einVon ? e.einVon[1] : e.y, e.y, ke);
          pz = lerp(e.einVon ? e.einVon[2] : e.z, e.z, ke);
          falt = Math.max(falt, 1 - sstep(0.45, 1, ein));
          extraRoll = (1 - ke) * (e.einDreh || 0);
          sc *= sstep(0, 0.3, ein);
        }
        e.falt = falt;
        e.px3 = px; e.py3 = py; e.pz3 = pz;
        // Filter: ausgeblendete Spiegel werden klein und verschwinden
        var ziel = e.soll * (bruch && bruch.e === e ? 0 : 1) * (e.kaputt ? 0 : 1);
        e.sicht = ruhig ? ziel : clamp(e.sicht + (ziel > e.sicht ? 1 : -1) * dt * 3, Math.min(e.sicht, ziel), Math.max(e.sicht, ziel));
        e.hover = lerp(e.hover, hoverE === e ? 1 : 0, 1 - Math.exp(-dt * 10));
        // ein ganz leichtes Schweben
        var wy = ruhig ? 0 : Math.sin(zeit * 0.5 + e.wackel) * 0.06;
        blickZu(cp.x, cp.y, cp.z, px, py + wy, pz, e.roll + extraRoll + (ruhig ? 0 : Math.sin(zeit * 0.3 + e.wackel) * 0.04), dummy.quaternion);
        dummy.position.set(px, py + wy, pz);
        dummy.scale.setScalar(Math.max(0.0001, groesseVon(e) * e.sicht * sc * (1 + 0.06 * e.hover)));
        dummy.updateMatrix();
        welten.setMatrixAt(k, dummy.matrix);
        da[k * 4 + 1] = e.hover;
        e2[k * 4 + 3] = falt;
      });
      welten.instanceMatrix.needsUpdate = true;
      weltGeo.attributes.aDaten.needsUpdate = true;
      weltGeo.attributes.aE2.needsUpdate = true;
      // der Zufallsraum blendet mit dem Einflug ein
      if (eingeflogen) { zufallSicht = Math.min(1, zufallSicht + dt * 0.5); }
      zufall.forEach(function (z, k) {
        blickZu(cp.x, cp.y, cp.z, z.x, z.y, z.z, z.roll, dummy.quaternion);
        dummy.position.set(z.x, z.y, z.z);
        dummy.scale.setScalar(Math.max(0.0001, z.s * 0.8 * weich(zufallSicht)));
        dummy.updateMatrix();
        zufallMesh.setMatrixAt(k, dummy.matrix);
      });
      zufallMesh.instanceMatrix.needsUpdate = true;
      staubMat.opacity = 0.85 * (eingeflogen ? Math.min(1, zufallSicht * 2) : 0);
    }

    /* ------------------------------------------------------------ Fahrten
       Ein Stück blendet die Kamera von „von“ nach „bis“ über – oder folgt einem eigenen Pfad. */
    function fahrt(stuecke, fertig) {
      ablauf = { stuecke: stuecke, i: 0, t: 0, fertig: fertig };
    }
    // Jedes Stück beginnt genau dort, wo die Kamera gerade ist (kein Ruck zwischen den Stücken)
    function stueckAnfang(st) {
      st.von = { x: kam.x, y: kam.y, z: kam.z, gier: kam.gier, nick: kam.nick, fov: kam.fov };
      st.bis = Object.assign({}, st.von, st.ziel || st.bis || {});
      st.ziel = st.ziel || st.bis;
      // Winkel immer den kurzen Weg herum
      st.bis.gier = st.von.gier + winkelDiff(st.von.gier, st.bis.gier);
    }
    function fahrtSchritt(dt) {
      if (!ablauf) { return; }
      var st = ablauf.stuecke[ablauf.i];
      if (ablauf.t === 0) { stueckAnfang(st); }
      ablauf.t += dt / (ruhig ? 0.001 : st.dauer);
      var tt = clamp(ablauf.t, 0, 1);
      if (st.pfad) { st.pfad(tt); }
      else {
        var k = st.lin ? tt : (st.rein ? Math.pow(tt, 2.2) : ease(tt));
        ["x", "y", "z", "gier", "nick", "fov"].forEach(function (p) { kam[p] = lerp(st.von[p], st.bis[p], k); });
      }
      if (st.jede) { st.jede(tt); }
      if (ablauf.t >= 1) {
        if (st.dann) { st.dann(); }
        ablauf.i++;
        ablauf.t = 0;
        if (ablauf.i >= ablauf.stuecke.length) { var f = ablauf.fertig; ablauf = null; if (f) { f(); } }
      }
    }

    // Wie weit vor einem Spiegel die Kamera steht, damit er gut drei Viertel des Bildes füllt
    function abstandVor(e, faktor) { return groesseVon(e) / Math.tan(kam.fov * Math.PI / 360) / 0.78 * (faktor || 1); }

    // Die weiche Kamerafahrt zu einem Ziel: erst ein Stück geradeaus, dabei dreht sie sich
    // schon sanft, dann im Bogen hin (Bézier-Kurve), der Blick gleitet von der Flugrichtung
    // zum Ziel. Endet vor dem Ziel, Blick genau darauf.
    function kurvenFahrt(zielPunkt, ende, dauer, jede) {
      var P0 = [kam.x, kam.y, kam.z];
      var d0 = [dir.x, dir.y, dir.z];
      var abstand = Math.hypot(ende[0] - P0[0], ende[1] - P0[1], ende[2] - P0[2]);
      var L = clamp(abstand * 0.38, 2.5, 34);
      var P1 = [P0[0] + d0[0] * L, P0[1] + d0[1] * L, P0[2] + d0[2] * L];
      var nE = [ende[0] - zielPunkt[0], ende[1] - zielPunkt[1], ende[2] - zielPunkt[2]], ln = Math.hypot(nE[0], nE[1], nE[2]) || 1;
      nE = [nE[0] / ln, nE[1] / ln, nE[2] / ln];
      var L2 = clamp(abstand * 0.3, 2, 26);
      var P2 = [ende[0] + nE[0] * L2, ende[1] + nE[1] * L2, ende[2] + nE[2] * L2];
      var fov0 = kam.fov, gier0 = kam.gier, nick0 = kam.nick;
      function B(u, i) { var a = 1 - u; return a * a * a * P0[i] + 3 * a * a * u * P1[i] + 3 * a * u * u * P2[i] + u * u * u * ende[i]; }
      function dB(u, i) { var a = 1 - u; return 3 * a * a * (P1[i] - P0[i]) + 6 * a * u * (P2[i] - P1[i]) + 3 * u * u * (ende[i] - P2[i]); }
      return {
        dauer: dauer,
        pfad: function (t) {
          var u = weich(t);
          kam.x = B(u, 0); kam.y = B(u, 1); kam.z = B(u, 2);
          var tg = [dB(u, 0), dB(u, 1), dB(u, 2)], tl = Math.hypot(tg[0], tg[1], tg[2]);
          var hin = [zielPunkt[0] - kam.x, zielPunkt[1] - kam.y, zielPunkt[2] - kam.z], hl = Math.hypot(hin[0], hin[1], hin[2]) || 1;
          var m = sstep(0.12, 0.7, u);
          var r = tl > 1e-4 ? [lerp(tg[0] / tl, hin[0] / hl, m), lerp(tg[1] / tl, hin[1] / hl, m), lerp(tg[2] / tl, hin[2] / hl, m)] : [hin[0] / hl, hin[1] / hl, hin[2] / hl];
          var wk = richtungZuWinkel(r);
          // ganz am Anfang aus der alten Blickrichtung heraus (kein Ruck)
          var k0 = sstep(0, 0.12, u);
          kam.gier = gier0 + winkelDiff(gier0, wk.gier) * k0;
          kam.nick = lerp(nick0, wk.nick, k0);
          kam.fov = fov0 + Math.sin(Math.PI * u) * clamp(abstand / 9, 0, 9);
          if (jede) { jede(t); }
        }
      };
    }

    // Eine Fahrt im weichen Bogen, der Blick bleibt dabei immer auf „mitte“
    function blickFahrt(mitte, ende, dauer) {
      var P0 = [kam.x, kam.y, kam.z];
      var hoch = Math.hypot(ende[0] - P0[0], ende[1] - P0[1], ende[2] - P0[2]) * 0.18;
      var P1 = [P0[0], P0[1] + hoch, P0[2]], P2 = [ende[0], ende[1] + hoch, ende[2]];
      var gier0 = kam.gier, nick0 = kam.nick, fov0 = kam.fov;
      function B(u, i) { var a = 1 - u; return a * a * a * P0[i] + 3 * a * a * u * P1[i] + 3 * a * u * u * P2[i] + u * u * u * ende[i]; }
      return {
        dauer: dauer,
        pfad: function (t) {
          var u = weich(t);
          kam.x = B(u, 0); kam.y = B(u, 1); kam.z = B(u, 2);
          var wk = richtungZuWinkel([mitte[0] - kam.x, mitte[1] - kam.y, mitte[2] - kam.z]);
          var k0 = sstep(0, 0.25, t);
          kam.gier = gier0 + winkelDiff(gier0, wk.gier) * k0;
          kam.nick = lerp(nick0, wk.nick, k0);
          kam.fov = lerp(fov0, FOV, u);
        }
      };
    }

    function springe(D, dann) {
      var e = byD.get(D);
      if (!e) { if (dann) { dann(); } return; }
      if (modus === "schublade") { sichtbar(true); vorSplitter(aktiv); if (aktiv) { aktiv.kaputt = 0; } }
      if (!eingeflogen) { einflug(true); }
      // ein ausgeblendeter Spiegel kommt für den Besuch zurück
      e.soll = 1;
      e.wT = -1; e.x = e.ziel[0]; e.y = e.ziel[1]; e.z = e.ziel[2];
      e.einT = zeit - 10;
      modus = "sprung";
      aktiv = e;
      hoverE = null;
      blick();
      var T = [e.x, e.y, e.z];
      // von wo man ankommt: von der Seite, auf der die Kamera jetzt ist (etwas nach vorn verschoben)
      var von = [kam.x + dir.x * 4 - T[0], kam.y + dir.y * 4 - T[1], kam.z + dir.z * 4 - T[2]], lv = Math.hypot(von[0], von[1], von[2]) || 1;
      var n = [von[0] / lv, von[1] / lv, von[2] / lv];
      e.anflugN = n;
      var weit = abstandVor(e, 1.05), nah = abstandVor(e, 0.88);
      var ende = [T[0] + n[0] * weit, T[1] + n[1] * weit, T[2] + n[2] * weit];
      var strecke = Math.hypot(ende[0] - kam.x, ende[1] - kam.y, ende[2] - kam.z);
      var K = window.MudeKlang;
      if (strecke > 25 && K && K.bereit && K.bereit() && K.sprung) { K.sprung(clamp(strecke / 90, 0.3, 1)); }
      var wk = richtungZuWinkel([-n[0], -n[1], -n[2]]);
      fahrt([
        kurvenFahrt(T, ende, clamp(1.5 + strecke / 32, 1.9, 4.0)),
        { dauer: 0.4, bis: { x: T[0] + n[0] * nah, y: T[1] + n[1] * nah, z: T[2] + n[2] * nah, gier: wk.gier, nick: wk.nick, fov: FOV } },
        // der Bruch: Risse, Scherben lösen sich und fliegen vorbei, die Kamera fliegt durch das Loch
        { dauer: 1.5, rein: true, bis: { x: T[0] - n[0] * 0.5, y: T[1] - n[1] * 0.5, z: T[2] - n[2] * 0.5, fov: FOV + 14 }, jede: function (t) {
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

    // Kamera steht vor dem (zersprungenen) Spiegel, ohne Fahrt
    function vorSplitter(e) {
      if (!e) { return; }
      var n = e.anflugN || [0, 0, 1], w = abstandVor(e, 0.6);
      var wk = richtungZuWinkel([-n[0], -n[1], -n[2]]);
      kam.x = e.x + n[0] * w; kam.y = e.y + n[1] * w; kam.z = e.z + n[2] * w;
      kam.gier = wk.gier; kam.nick = wk.nick; kam.fov = FOV;
      blick();
    }

    // Aus der Schublade zurück in den Raum: die Scherben setzen sich zusammen, die Kamera tritt zurück
    function zurueck(D) {
      var e = byD.get(D) || aktiv;
      sichtbar(true);
      if (!e) { modus = "gang"; return; }
      if (modus === "schublade" || modus === "zurueck") { vorSplitter(e); }
      modus = "zurueck";
      e.kaputt = 0;
      bruchStart(e, -1);
      var n = e.anflugN || [0, 0, 1], w = abstandVor(e, 2.2);
      fahrt([
        { dauer: 0.9, bis: { x: e.x + n[0] * w * 0.55, y: e.y + n[1] * w * 0.55, z: e.z + n[2] * w * 0.55 }, jede: function (t) { if (bruch) { bruch.t = 0.62 * (1 - t); } },
          dann: function () { bruchEnde(); e.sicht = 1; } },
        { dauer: 0.8, bis: { x: e.x + n[0] * w, y: e.y + n[1] * w + 0.6, z: e.z + n[2] * w } }
      ], function () { modus = "gang"; aktiv = null; });
    }

    // Seite lädt mit offener Schublade (#erde=616)
    function setzeSchublade(D) {
      var e = byD.get(D);
      if (!e) { return; }
      if (!eingeflogen) { einflug(true); }
      aktiv = e;
      e.anflugN = [0, 0.15, 1];
      vorSplitter(e);
      e.kaputt = 1;
      modus = "schublade";
      sichtbar(false);
    }

    // „Ursprung“: weich zurück an den Anfang (vor MUDE)
    function zumAnfang() {
      if (modus !== "gang") { return; }
      var ende = [START.x, START.y, START.z];
      var weg = Math.hypot(kam.x - ende[0], kam.y - ende[1], kam.z - ende[2]);
      if (weg < 0.5) { return; }
      fahrt([blickFahrt([0, 0, 0], ende, clamp(1.4 + weg / 35, 1.6, 3.4)), { dauer: 0.5, bis: { gier: START.gier, nick: START.nick, fov: FOV } }]);
    }

    function sichtbar(an) {
      document.body.classList.toggle("mv-gang-zu", !an);
    }

    /* ------------------------------------------------------------ Eingabe (von js/multiversum.js weitergereicht) */
    function ziehen(dx, dy, touch) {
      if (modus !== "gang") { return; }
      ablauf = null;
      kam.gier -= dx * 0.0042;
      if (touch) {
        kam.v += dy * 0.05;
        kam.nick = clamp(kam.nick, -1.25, 1.25);
      } else { kam.nick = clamp(kam.nick + dy * 0.0024, -1.25, 1.25); }
    }
    function fahren(d) {
      if (modus !== "gang") { return; }
      ablauf = null;
      kam.v += d * 1.5;
    }
    function steuern(kx, ky, dt) {
      if (modus !== "gang" || (!kx && !ky)) { return; }
      ablauf = null;
      kam.gier += kx * dt * 1.6;
      kam.v -= ky * dt * 55;
    }

    function pick(px, py) {
      if (modus !== "gang" || !W) { hoverE = null; return null; }
      var best = null, bestS = Infinity;
      E.forEach(function (e) {
        if (e.sicht < 0.5 || e.kaputt || e.sx < 0 || e.ein < 0.9 || e.falt > 0.3) { return; }
        var r = Math.max(16, e.spx * 0.82);
        var dx = px - e.sx, dy = py - e.sy, d = Math.hypot(dx, dy * 0.75);
        var aufSchild = Math.abs(dx) < Math.max(60, e.spx) && dy > 0 && dy < e.spx * 0.85 + 40;
        if (d < r || aufSchild) {
          var sc = e.sd + (aufSchild && d >= r ? 2 : 0);
          if (sc < bestS) { bestS = sc; best = e; }
        }
      });
      hoverE = best;
      return best ? best.D : null;
    }

    /* ------------------------------------------------------------ Schilder für js/multiversum.js */
    var vv = new THREE.Vector3();
    var schilder = { splitter: [], tore: [] };
    function schilderRechnen() {
      schilder.splitter.length = 0;
      schilder.tore.length = 0;
      E.forEach(function (e) { e.sx = -1; });
      if (modus === "schublade") { return; }
      var f = H / (2 * Math.tan(camera.fov * Math.PI / 360));
      E.forEach(function (e) {
        if (e.sicht < 0.3 || e.kaputt || (bruch && bruch.e === e) || e.ein < 0.85) { return; }
        vv.set(e.px3, e.py3, e.pz3);
        var rx = vv.x - camera.position.x, ry = vv.y - camera.position.y, rz = vv.z - camera.position.z, d = Math.hypot(rx, ry, rz);
        if (d > 80 || (rx * dir.x + ry * dir.y + rz * dir.z) < d * 0.25) { return; }
        vv.project(camera);
        if (vv.z > 1) { return; }
        var px = e.s / d * f;
        e.sx = (vv.x + 1) / 2 * W; e.sy = (1 - vv.y) / 2 * H; e.spx = px; e.sd = d;
        var a = e.sicht * clamp((80 - d) / 16, 0, 1) * (1 - sstep(0.05, 0.3, e.falt));
        if (a > 0.02) { schilder.splitter.push({ D: e.D, x: e.sx, y: e.sy + px * 0.85, px: px, d: d, a: a }); }
      });
      schilder.splitter.sort(function (a, b) { return a.d - b.d; });
      // nicht zu viele Namen auf einmal: die nahen, großen – der Rest zeigt seinen Namen beim Darüberfahren
      var behalten = [], gross = 0;
      schilder.splitter.forEach(function (s) {
        var D = s.D, wichtig = D.kind === "mude" || D.district === "haupt" || D.district === "mitte";
        if ((s.px >= 15 || (wichtig && s.px >= 9)) && gross < 26) { behalten.push(s); gross++; }
        else if (hoverE && hoverE.D === D) { behalten.push(s); }
      });
      schilder.splitter = behalten;
      if (ansicht === "bezirke") {
        var umbau = E.some(function (e) { return e.wT >= 0; });
        tore.forEach(function (t) {
          vv.set(t.x, t.y, t.z);
          var rx = vv.x - camera.position.x, ry = vv.y - camera.position.y, rz = vv.z - camera.position.z, d = Math.hypot(rx, ry, rz);
          if (d > 140 || (rx * dir.x + ry * dir.y + rz * dir.z) < d * 0.3) { return; }
          vv.project(camera);
          if (vv.z > 1) { return; }
          schilder.tore.push({ name: t.name, hue: t.hue, x: (vv.x + 1) / 2 * W, y: (1 - vv.y) / 2 * H, px: 2.6 / d * f, a: clamp((140 - d) / 30, 0, 1) * (umbau ? 0 : 1) });
        });
      }
    }

    /* ------------------------------------------------------------ Zeichnen */
    function groesse(w, h) {
      W = w; H = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      var alt = FOV;
      FOV = camera.aspect < 1 ? 60 + (1 - camera.aspect) * 30 : 60;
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
        // vorwärts heißt: in Blickrichtung (v < 0)
        var s = -kam.v * dt;
        kam.x += dir.x * s; kam.y += dir.y * s; kam.z += dir.z * s;
        var r = Math.hypot(kam.x, kam.y, kam.z);
        if (r > GRENZE) { kam.x *= GRENZE / r; kam.y *= GRENZE / r; kam.z *= GRENZE / r; kam.v = 0; }
        kam.v *= Math.exp(-dt * 2.6);
        if (Math.abs(kam.v) < 0.01) { kam.v = 0; }
      }
      blick();
      U.uZeit.value = zeit;
      weltenSetzen(dt);
      staubSetzen();
      bruchZeichnen();
      renderer.render(scene, camera);
      schilderRechnen();
      var ms = performance.now() - t0;
      mess = mess ? lerp(mess, ms, 0.05) : ms;
      if (st.echt && mess > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); groesse(W, H); mess = 0; }
    }

    // Im Raum klingt – wenn der Ton an ist – das tiefe Weltraum-Brummen (wie im Screensaver)
    var klingt = false;
    function klangraum() {
      var K = window.MudeKlang;
      if (!K) { return; }
      var soll = modus !== "schublade" && K.bereit() && !document.documentElement.classList.contains("wand-an");
      if (soll !== klingt) { klingt = soll; (K.weltraum || K.schweben)(soll); }
    }
    window.setInterval(klangraum, 500);
    if (window.MudeKlang) {
      window.MudeKlang.knopf(document.getElementById("mv-klang"), true);
      window.MudeKlang.wechsel.push(function () { klingt = false; });
    }

    renderer.domElement.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      schicht.aktiv = false;
      document.body.classList.add("mv-ohne-gl");
      api.toast("Die Grafik ist ausgestiegen – du siehst jetzt die flache Karte.");
    });

    // Ohne Spiegelwand davor (übersprungen, #erde=…, „Bewegung reduzieren“): gleich da
    window.setTimeout(function () {
      if (!eingeflogen && !document.documentElement.classList.contains("wand-an")) { einflug(ruhig); }
    }, 60);
    blick();

    var schicht = {
      aktiv: true,
      gang: true,
      raum: true,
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
      ansicht: ansichtSetzen,
      einflug: function () { einflug(false); },
      filter: function () { E.forEach(function (e) { e.soll = api.passes(e.D.obj) ? 1 : 0; }); },
      // Blickrichtung für den Weltraum dahinter (js/multiversum.js dreht ihn mit)
      himmel: function () { return { az: Math.PI + kam.gier, ho: -kam.nick }; },
      abschnitt: function () {
        if (modus !== "gang") { return "Hypersprung …"; }
        var r = Math.hypot(kam.x, kam.y, kam.z);
        if (ansicht === "bezirke") {
          var best = null, bd = Infinity;
          tore.forEach(function (t) { var d = Math.hypot(t.x - kam.x, t.y - kam.y, t.z - kam.z); if (d < bd) { bd = d; best = t; } });
          if (best && bd < 22) { return best.name; }
        }
        return r < 16 ? "Mitte" : (r < 50 ? (ansicht === "bezirke" ? "Bezirke" : "Verstreut") : "weit draußen");
      },
      zustand: function () {
        return { modus: modus, ansicht: ansicht, kamera: Object.assign({}, kam), msProBild: +mess.toFixed(2), dpr: dpr, eingeflogen: eingeflogen,
          bruch: bruch ? +bruch.t.toFixed(3) : null, umbau: E.filter(function (e) { return e.wT >= 0; }).length,
          sichtbar: E.filter(function (e) { return e.sicht > 0.5; }).length };
      }
    };
    E.forEach(function (e) { e.soll = api.passes(e.D.obj) ? 1 : 0; e.sicht = 0; });
    document.body.classList.add("mv-gl-an");
    return schicht;
  };
})();
