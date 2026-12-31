/* ==========================================================================
   MUDE – Himmelskörper in hoher Qualität (js/mv-koerper.js)

   Malt Planeten, Monde, Sonnen und den lebenden Planeten Ego als echte,
   beleuchtete Kugeln: mit der Grafikkarte (WebGL), einmal je Körper und
   Größe, in ein unsichtbares Canvas. js/multiversum.js kopiert das fertige
   Bild dann nur noch auf die Karte (wie vorher die gemalten Kreise) und
   dreht es so, dass die helle Seite zur Sonne zeigt.

   Was ein Körper bekommt (alles aus Rauschen berechnet, kein Foto):
     terra     Kontinente, Gebirge, Eiskappen, Wolken, Meeresglanz, Stadtlichter
               auf der Nachtseite
     ozean     fast nur Wasser, ein paar Inseln
     wueste    rostrot wie der Mars, dunkle Gebiete, Krater, kleine Polkappe
     lava      dunkle Kruste mit glühenden Rissen (leuchtet selbst)
     eis       weiß-blau mit Rissen wie Europa
     gas       Gasriese mit Bändern und Sturm (Jupiter, Saturn)
     eisriese  glatter Riese mit zarten Bändern und dunklem Fleck (Neptun, Uranus, Venus)
     mond      grau, Krater, dunkle Mare (unser Mond, Merkur); auf Wunsch mit Lichtern
     kristall  Facetten mit leuchtenden Kanten
     ego       lebender Planet: verschlungene Muster, leuchtende Adern
     sonne     brodelnde Oberfläche, Randverdunklung, Leuchten
   Zerstörte Körper bekommen glühende Risse (riss: 0…1, Farbe rissF).

   Schnell zu übersetzen: Jede Rauschfunktion steht nur an EINER Stelle im
   Shader (F1, F2, F3, V1, V2, G, Z1, Z2). Die Arten unterscheiden sich nur
   darin, mit welcher Frequenz diese Werte gerechnet und wie sie gemischt
   werden (Tabelle FREQ unten). Mehr Aufrufstellen = Sekunden mehr Wartezeit.

   Benutzung (immer mit Rückfall, falls WebGL fehlt):
     var K = window.MV_KOERPER;
     K && K.bereit() && K.bild({ art: "terra", saat: 12, a: [r,g,b], b: [...], c: [...] }, 256)
       → Canvas (Kantenlänge 256, Kugelradius = 256 / (2 · K.RAND)) oder null

   Rauschen: Hash-Funktionen nach Dave Hoskins ("Hash without Sine", MIT-Lizenz).
   ========================================================================== */
(function () {
  "use strict";

  if (window.MV_KOERPER) { return; }

  var RAND = 1.3;            // Bildrand: halbe Kantenlänge ÷ Kugelradius (Platz für den Lichtschein)
  var MAX = 2048;            // größte Kantenlänge
  var ARTEN = { terra: 0, ozean: 1, wueste: 2, lava: 3, eis: 4, gas: 5, eisriese: 6, mond: 7, kristall: 8, ego: 9, sonne: 10 };

  // Frequenzen je Art: F1 Hauptmuster, F2 Einzelheiten, F3 verwirbelt (Wolken, Mare, Muster) mit Stärke W,
  // V1/V2 feines Rauschen, G Grate (Risse, Adern), K Zellen (Krater, Facetten). Dreier = je Achse.
  var FREQ = {
    terra:    { F1: [1.9, 1.9, 1.9], F2: 6.1, F3: 3.4, W: 1.7, V1: [42, 42, 42], V2: 9, G: 3.1, K: 5 },
    ozean:    { F1: [1.9, 1.9, 1.9], F2: 6.1, F3: 3.4, W: 1.7, V1: [42, 42, 42], V2: 9, G: 3.1, K: 5 },
    wueste:   { F1: [2.4, 2.4, 2.4], F2: 9, F3: 1.4, W: 0.5, V1: [16, 16, 16], V2: 30, G: 3.1, K: 7 },
    lava:     { F1: [2, 2, 2], F2: 6, F3: 2, W: 1, V1: [20, 20, 20], V2: 9, G: 3.2, K: 5 },
    eis:      { F1: [2.2, 2.2, 2.2], F2: 6, F3: 2, W: 1, V1: [20, 20, 20], V2: 9, G: 4.5, K: 5 },
    gas:      { F1: [1.6, 6, 1.6], F2: 9, F3: 3, W: 1, V1: [3, 24, 3], V2: 9, G: 3, K: 5 },
    eisriese: { F1: [1.2, 4, 1.2], F2: 6, F3: 2, W: 1, V1: [3, 30, 3], V2: 9, G: 3, K: 5 },
    mond:     { F1: [2, 2, 2], F2: 7, F3: 1.3, W: 0.35, V1: [16, 16, 16], V2: 38, G: 3.1, K: 5 },
    kristall: { F1: [3, 3, 3], F2: 6, F3: 2, W: 1, V1: [16, 16, 16], V2: 9, G: 3.1, K: 4.5 },
    ego:      { F1: [1.7, 1.7, 1.7], F2: 2.9, F3: 2.7, W: 3.2, V1: [24, 24, 24], V2: 9, G: 4.4, K: 5 },
    sonne:    { F1: [9, 9, 9], F2: 26, F3: 3, W: 1, V1: [16, 16, 16], V2: 9, G: 5, K: 5 }
  };

  var VS = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos; gl_Position = vec4(aPos, 0., 1.); }";

  var FS = [
    "precision highp float;",
    "varying vec2 vUv;",
    "uniform float uArt, uSaat, uWolken, uLichter, uPad, uPix, uMeer, uLuftS, uRiss;",
    "uniform vec3 uA, uB, uC, uLuft, uL, uRissF;",
    "uniform vec3 uF1, uV1;",
    "uniform float uF2, uF3, uW, uV2, uG, uK;",

    "float hash13(vec3 q){ q = fract(q * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }",
    "vec3 hash33(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }",
    "float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);",
    "  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z); }",
    "float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s / .96875; }",
    "float grat(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { float n = 1. - abs(2. * vnoise(p) - 1.); s += a * n * n; p = p * 2.11 + 9.7; a *= .5; } return s / .9375; }",
    // Zellen: Abstand zum nächsten und zweitnächsten Zufallspunkt
    "vec2 zelle(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;",
    "  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {",
    "    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = hash33(i + g); float d = length(g + o - f);",
    "    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; } }",
    "  return vec2(d1, d2); }",
    // Krater aus einer Zelle: Mulde mit hellem Wall
    "float krater(vec2 z, vec3 p){ float h = hash13(floor(p) + 3.1); float r = .12 + .26 * h * h; float x = z.x / r;",
    "  float k = -smoothstep(1., .15, x) * .8 + exp(-pow((x - 1.05) * 6., 2.)) * .55;",
    "  return x < 1.6 && hash13(floor(p) + 7.7) > .3 ? k : 0.; }",
    "vec3 dreheY(vec3 p, float w){ float c = cos(w), s = sin(w); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }",

    "void main(){",
    "  vec2 p = vUv * uPad;",
    "  float r2 = dot(p, p), r = sqrt(r2);",
    "  vec3 L = normalize(uL);",
    "  float art = uArt;",
    "  bool sonne = art > 9.5;",
    "  bool leuchtet = sonne || abs(art - 3.) < .5 || abs(art - 9.) < .5;",
    "  vec3 col = vec3(0.); float alpha = 0.;",
    // ---- Schein außerhalb der Kugel (ohne Rauschen)
    "  if (r > 1. - 2. * uPix) {",
    "    vec2 rd = p / max(r, 1e-4);",
    "    float seite = smoothstep(-.55, .65, dot(vec3(rd, 0.), L));",
    "    float aussen = max(r - 1., 0.);",
    "    float g; vec3 gc;",
    "    if (sonne) { g = exp(-aussen * 5.5) * .95 + exp(-aussen * 18.) * .5; gc = mix(uB, uA, exp(-aussen * 9.)); }",
    "    else if (leuchtet) { g = exp(-aussen * 9.) * .7; gc = uLuft; }",
    "    else { g = exp(-aussen * 26.) * uLuftS * (.12 + .88 * seite); gc = uLuft; }",
    "    g *= smoothstep(uPad, uPad * .82, r);",
    "    col = gc * g; alpha = clamp(g, 0., 1.);",
    "  }",
    // ---- Die Kugel
    "  float kante = smoothstep(1. + uPix, 1. - uPix, r);",
    "  if (kante > 0.) {",
    "    float z = sqrt(max(1. - r2, 0.));",
    "    vec3 n = vec3(p, z);",
    "    vec3 ns = dreheY(n, uSaat * 1.7);",
    "    vec3 sp = ns + vec3(uSaat * 3.1, uSaat * 1.3, uSaat * 2.2);",
    // Die gemeinsamen Rauschwerte – jede Funktion genau einmal
    "    float F1 = fbm(sp * uF1);",
    "    float F2 = fbm(sp * uF2 + 4.);",
    "    float V1 = vnoise(sp * uV1);",
    "    vec3 wv = vec3(F1, F2, V1) - .5;",
    "    float F3 = fbm(dreheY(sp, uSaat * 1.2) * uF3 + wv * uW + uSaat);",
    "    float V2 = vnoise(sp * uV2 + 3.);",
    "    float G = grat(sp * uG + 11.);",
    "    vec2 Z1 = zelle(sp * uK);",
    "    vec2 Z2 = zelle(sp * uK * 2.7 + 2.2);",
    "    float K1 = krater(Z1, sp * uK), K2 = krater(Z2, sp * uK * 2.7 + 2.2);",
    "    float nl = dot(n, L);",
    "    float diff = smoothstep(-.06, .62, nl);",
    "    float nacht = 1. - smoothstep(-.22, .18, nl);",
    "    float rim = pow(1. - z, 2.4);",
    "    vec3 c = vec3(0.); vec3 glut = vec3(0.);",
    "    float wasser = 0., wolke = 0.;",
    "    if (art < 1.5) {",                                          // terra, ozean
    "      float h = F1 * .68 + F2 * .32;",
    "      float land = smoothstep(uMeer, uMeer + .025, h);",
    "      float hoehe = clamp((h - uMeer) / (1. - uMeer), 0., 1.);",
    "      float breite = abs(n.y);",
    "      float duerre = smoothstep(.42, .78, F2 * .7 + (.25 - abs(breite - .3)) * .9 + (V2 - .5) * .2);",
    "      vec3 lc = mix(uA * (.82 + .36 * V2), uB * (.86 + .28 * V2), duerre);",
    "      lc = mix(lc, vec3(.42, .38, .33), smoothstep(.35, .7, hoehe));",
    "      lc = mix(lc, vec3(.93, .95, .98), smoothstep(.72, .85, hoehe));",
    "      vec3 mc = mix(uC * .55, mix(uC, vec3(.1, .55, .6), .45), smoothstep(uMeer - .14, uMeer, h));",
    "      c = mix(mc, lc, land);",
    "      float eis = smoothstep(.8, .9, breite + (h - .5) * .25);",
    "      c = mix(c, vec3(.92, .95, .99), eis);",
    "      wasser = (1. - land) * (1. - eis);",
    "      wolke = smoothstep(.52, .78, F3) * uWolken;",
    "      float stadt = smoothstep(.62, .9, V1) * smoothstep(.45, .75, V2) * land * (1. - eis) * (1. - duerre * .6);",
    "      glut = vec3(1., .72, .38) * stadt * uLichter * nacht * (1. - wolke) * 1.4;",
    "    } else if (art < 2.5) {",                                   // wueste
    "      c = mix(uB, uA, smoothstep(.3, .7, F1));",
    "      c *= .78 + .35 * F2;",
    "      c = mix(c, uC, smoothstep(.55, .75, F3) * .6);",
    "      c += vec3(.25, .2, .17) * K1 * .35;",
    "      c = mix(c, vec3(.95, .93, .9), smoothstep(.88, .95, abs(n.y)));",
    "    } else if (art < 3.5) {",                                   // lava
    "      float riss = smoothstep(.62, .9, G);",
    "      c = uC * (.5 + .6 * F2);",
    "      glut = mix(uB, uA, smoothstep(.75, .98, G)) * riss * 2.2;",
    "    } else if (art < 4.5) {",                                   // eis
    "      c = mix(uB, uA, smoothstep(.25, .75, F1));",
    "      c = mix(c, uC, smoothstep(.86, .97, G) * .75);",
    "      c *= .9 + .2 * V1;",
    "    } else if (art < 5.5) {",                                   // gas
    "      float y = ns.y * 8. + (F1 - .5) * 2.6;",
    "      float band = .5 + .5 * sin(y * 2.2 + sin(y * .7) * 1.4);",
    "      c = mix(uA, uB, smoothstep(.15, .85, band)) * (.78 + .36 * V1);",
    "      c = mix(c, uC, smoothstep(.6, .95, sin(y * .9 + 1.3)) * .3);",
    "      vec2 sd = vec2(ns.x - .35, (ns.y + .28) * 1.9);",
    "      c = mix(c, uC * 1.1, smoothstep(.2, .1, length(sd) + (F2 - .5) * .06) * .85);",
    "    } else if (art < 6.5) {",                                   // eisriese
    "      float y = ns.y * 5. + (F1 - .5) * 1.4;",
    "      float band = .5 + .5 * sin(y * 1.9);",
    "      c = mix(uA, uB, smoothstep(.2, .8, band) * .55 + ns.y * .2 + .2);",
    "      vec2 sd = vec2(ns.x + .25, (ns.y + .22) * 2.2);",
    "      c = mix(c, uC, smoothstep(.17, .08, length(sd)) * .8);",
    "      c = mix(c, vec3(.92, .96, 1.), smoothstep(.93, 1., V1) * .45);",
    "    } else if (art < 7.5) {",                                   // mond
    "      float mare = smoothstep(.5, .62, F3);",
    "      c = mix(uA, uB, mare);",
    "      c *= .86 + .22 * F2;",
    "      c += vec3(K1 * .6 + K2 * .4) * .3 * (1. - mare * .4);",
    "      c = max(c, vec3(0.));",
    "      glut = vec3(1., .66, .3) * smoothstep(.55, .85, V2) * smoothstep(.5, .8, F2) * uLichter * nacht * 1.6;",
    "    } else if (art < 8.5) {",                                   // kristall
    "      float facette = hash13(floor(sp * uK) + 1.7);",
    "      c = mix(uB, uA, facette) * (.7 + .5 * F1);",
    "      glut = uC * smoothstep(.07, .0, Z1.y - Z1.x) * 1.3;",
    "    } else if (art < 9.5) {",                                   // ego
    "      c = mix(uA, uB, smoothstep(.35, .7, F3));",
    "      c = mix(c, uA * .45, smoothstep(.62, .82, F2));",
    "      glut = uC * smoothstep(.3, .8, pow(G, 3.)) * 1.05;",
    "      c *= .85 + .3 * V1;",
    "    } else {",                                                  // sonne
    "      vec3 heiss = mix(uB, uA, smoothstep(.2, 1., z));",
    "      glut = heiss * (.6 + .4 * pow(z, .45)) * (.82 + .3 * F1 + .12 * F2) * 1.25;",
    "      glut += vec3(1., .95, .8) * smoothstep(.72, .95, G) * .25 * z;",
    "    }",
    "    if (uRiss > 0.) {",                                         // zerstört: glühende Risse quer über die Kugel
    "      float riss = smoothstep(.8, .95, G) * uRiss;",
    "      c *= 1. - .35 * uRiss - riss * .6;",
    "      glut += uRissF * riss * 2.4 + uRissF * smoothstep(.7, .95, G) * uRiss * .25;",
    "    }",
    "    vec3 licht = c * (diff * 1.08 + .035);",
    "    if (art < 1.5) {",
    "      vec3 hv = normalize(L + vec3(0., 0., 1.));",
    "      licht += wasser * (1. - wolke) * pow(max(dot(n, hv), 0.), 70.) * .9 * diff * vec3(1., .96, .88);",
    "      licht = mix(licht, vec3(.97) * (diff * 1.05 + .03), wolke * .88);",
    "    }",
    "    if (sonne) { licht = vec3(0.); }",
    "    float daemm = smoothstep(.0, .45, diff) * (1. - diff);",
    "    licht = mix(licht, licht * mix(vec3(1.), uLuft * 1.6, .45), daemm * uLuftS);",
    "    licht += uLuft * rim * (.04 + diff) * .9 * uLuftS;",
    "    vec3 farbe = licht + glut;",
    "    farbe = 1. - exp(-farbe * 1.25);",
    "    farbe = pow(farbe, vec3(.92));",
    "    col = mix(col, farbe, kante);",
    "    alpha = mix(alpha, 1., kante);",
    "  }",
    "  gl_FragColor = vec4(col, alpha);",
    "}"
  ].join("\n");

  var gl = null, prog = null, cv = null, uni = {}, ext = null, fertig = false, kaputt = false, pruefStart = 0;
  var UNIFORMS = ["uArt", "uSaat", "uWolken", "uLichter", "uPad", "uPix", "uMeer", "uLuftS", "uRiss", "uA", "uB", "uC", "uLuft", "uL", "uRissF",
    "uF1", "uV1", "uF2", "uF3", "uW", "uV2", "uG", "uK"];

  function start() {
    try {
      cv = document.createElement("canvas");
      cv.width = cv.height = MAX;
      var opt = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true };
      gl = cv.getContext("webgl", opt) || cv.getContext("experimental-webgl", opt);
      if (!gl) { kaputt = true; return; }
      var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (!hp || hp.precision <= 0) { kaputt = true; return; }
      ext = gl.getExtension("KHR_parallel_shader_compile");
      var vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vs, VS); gl.compileShader(vs);
      var fs = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fs, FS); gl.compileShader(fs);
      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos");
      gl.linkProgram(prog);
      prog._vs = vs; prog._fs = fs;
      pruefStart = performance.now();
      cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); fertig = false; kaputt = true; }, false);
    } catch (e) { kaputt = true; }
  }

  // Ist der Shader übersetzt? Ohne die Erweiterung (oder nach 20 s) wird einmal fest gewartet.
  function pruefen() {
    if (fertig || kaputt || !gl) { return fertig; }
    if (ext && !gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) {
      if (performance.now() - pruefStart < 20000) { return false; }
    }
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      try { console.warn("MV_KOERPER:", gl.getShaderInfoLog(prog._fs) || gl.getProgramInfoLog(prog)); } catch (e) {}
      kaputt = true; return false;
    }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    UNIFORMS.forEach(function (k) { uni[k] = gl.getUniformLocation(prog, k); });
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    fertig = true;
    return true;
  }

  function v3(a, d) { return (a && a.length === 3) ? a : d; }

  // spec: { art, saat, a, b, c, luft, luftS, wolken, lichter, meer, riss (0…1), rissF:[r,g,b], licht:[x,y,z] }
  function bild(spec, groesse) {
    if (!pruefen()) { return null; }
    var S = Math.max(8, Math.min(MAX, Math.round(groesse)));
    var art = ARTEN[spec.art];
    if (art === undefined) { spec = Object.assign({}, spec, { art: "terra" }); art = 0; }
    var f = FREQ[spec.art];
    gl.viewport(0, 0, S, S);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uni.uArt, art);
    gl.uniform1f(uni.uSaat, ((spec.saat >>> 0) % 997) * 0.0173);
    gl.uniform1f(uni.uWolken, spec.wolken == null ? 0.6 : spec.wolken);
    gl.uniform1f(uni.uLichter, spec.lichter == null ? 0 : spec.lichter);
    gl.uniform1f(uni.uMeer, spec.meer == null ? (spec.art === "ozean" ? 0.62 : 0.52) : spec.meer);
    gl.uniform1f(uni.uLuftS, spec.luftS == null ? 0.8 : spec.luftS);
    gl.uniform1f(uni.uRiss, spec.riss || 0);
    gl.uniform3fv(uni.uRissF, v3(spec.rissF, [1, 0.45, 0.12]));
    gl.uniform1f(uni.uPad, RAND);
    gl.uniform1f(uni.uPix, (2 * RAND / S) * 1.2);
    gl.uniform3fv(uni.uA, v3(spec.a, [0.3, 0.45, 0.2]));
    gl.uniform3fv(uni.uB, v3(spec.b, [0.6, 0.5, 0.3]));
    gl.uniform3fv(uni.uC, v3(spec.c, [0.05, 0.2, 0.45]));
    gl.uniform3fv(uni.uLuft, v3(spec.luft, [0.35, 0.6, 1]));
    gl.uniform3fv(uni.uL, v3(spec.licht, [0.86, 0.2, 0.47]));
    gl.uniform3fv(uni.uF1, f.F1);
    gl.uniform3fv(uni.uV1, f.V1);
    gl.uniform1f(uni.uF2, f.F2);
    gl.uniform1f(uni.uF3, f.F3);
    gl.uniform1f(uni.uW, f.W);
    gl.uniform1f(uni.uV2, f.V2);
    gl.uniform1f(uni.uG, f.G);
    gl.uniform1f(uni.uK, f.K);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    var out = document.createElement("canvas");
    out.width = out.height = S;
    var g = out.getContext("2d");
    // WebGL zeichnet von unten links: das Bild liegt im Canvas unten
    g.drawImage(cv, 0, MAX - S, S, S, 0, 0, S, S);
    return out;
  }

  start();

  window.MV_KOERPER = {
    RAND: RAND,
    MAX: MAX,
    bereit: function () { return pruefen(); },
    kaputt: function () { return kaputt; },
    bild: bild
  };
})();
