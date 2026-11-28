/* ==========================================================================
   MUDE – Das Schwarze Loch (Geschichte, Design V3)

   Ein einziger Shader zeichnet ein Schwarzes Loch so, wie es die Physik
   vorgibt: Für jeden Bildpunkt wird ein Lichtstrahl rückwärts verfolgt und
   Schritt für Schritt von der Schwerkraft gebogen (Schwarzschild-Lösung,
   Längen in Schwarzschild-Radien). Daraus entsteht alles von selbst:

     · der schwarze Schatten (alles, was näher als 1 Radius kommt, ist weg),
     · die leuchtende Scheibe, deren Rückseite über und unter dem Loch
       sichtbar wird, weil das Licht um das Loch herumläuft,
     · der dünne Lichtring direkt am Schatten,
     · die helle Seite (das Gas dort fliegt auf uns zu – Doppler-Effekt),
     · verzerrte Sterne und Planeten hinter dem Loch.

   Gebraucht wird er zweimal:

     1. INTRO – am Ende des Sturzflugs fällt die Kamera in ein blaues
        Schwarzes Loch (Andockstelle window.MVDIntroHook von
        js/geschichte-intro.js, gerechnet in halber Auflösung).
     2. ZEITLEISTE – hinter den Einträgen steht ein großes Schwarzes Loch,
        das oben rot leuchtet und bis ganz unten blau wird. Drei Planeten
        kreisen darum.

   Stellschrauben stehen gleich hier oben. Ohne WebGL bleibt der bisherige
   Sternenhintergrund stehen.
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;

  /* ----------------------------------------------------------------- Farben
     Das Licht der Scheibe, je nachdem wie weit man in der Zeitleiste ist:
     0 = ganz oben (rot), 1 = ganz unten (blau). a = Grundfarbe, b = die
     heißen, hellen Stellen, sky = der Schimmer im Hintergrund. */
  var FARBEN = [
    { at: 0.00, a: [1.00, 0.070, 0.020], b: [1.00, 0.40, 0.10], sky: [0.060, 0.012, 0.016] },
    { at: 0.34, a: [1.00, 0.045, 0.34], b: [1.00, 0.42, 0.62], sky: [0.055, 0.012, 0.040] },
    { at: 0.67, a: [0.46, 0.110, 1.00], b: [0.78, 0.62, 1.00], sky: [0.030, 0.016, 0.070] },
    { at: 1.00, a: [0.030, 0.19, 1.00], b: [0.50, 0.74, 1.00], sky: [0.006, 0.018, 0.060] }
  ];
  var BLAU = FARBEN[FARBEN.length - 1];

  /* --------------------------------------------------------------- Planeten
     Kreisen um das Loch (Bahnradius a, Neigung inc, Größe R – alles in
     Schwarzschild-Radien). Frei nach Interstellar: Wasser-, Eis-, Wüstenwelt. */
  var PLANETEN = [
    { a: 16.5, inc: 0.10, node: 0.4, speed: 0.050, ph: 0.3, R: 0.62, col: [0.16, 0.36, 0.72] },
    { a: 20.0, inc: -0.17, node: 2.1, speed: 0.036, ph: 2.6, R: 0.82, col: [0.80, 0.85, 0.92] },
    { a: 23.5, inc: 0.25, node: 4.0, speed: 0.027, ph: 4.4, R: 0.46, col: [0.80, 0.50, 0.27] }
  ];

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
        return { a: mix3(f0.a, f1.a, t), b: mix3(f0.b, f1.b, t), sky: mix3(f0.sky, f1.sky, t) };
      }
    }
    return BLAU;
  }

  // Kamera, die aus dem Abstand dist auf das Loch schaut. incl = Höhe über der
  // Scheibe, az = Winkel um das Loch herum, roll = Schräglage des Bildes.
  function kamera(dist, incl, az, roll) {
    var ci = Math.cos(incl), si = Math.sin(incl);
    var p = [dist * ci * Math.sin(az), dist * si, -dist * ci * Math.cos(az)];
    var f = [-p[0] / dist, -p[1] / dist, -p[2] / dist];
    var r = [-f[2], 0, f[0]];                       // f × (0,1,0)
    var rl = Math.hypot(r[0], r[2]) || 1;
    r[0] /= rl; r[2] /= rl;
    var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    var c = Math.cos(roll), s = Math.sin(roll);
    return {
      p: p, f: f,
      r: [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s],
      u: [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s]
    };
  }

  function planeten(t) {
    return PLANETEN.map(function (pl) {
      var ang = pl.ph + pl.speed * t;
      var x = pl.a * Math.cos(ang), z = pl.a * Math.sin(ang);
      // Bahn um die Knotenlinie kippen
      var cn = Math.cos(pl.node), sn = Math.sin(pl.node);
      var lx = x * cn + z * sn, lz = -x * sn + z * cn;
      var y = lz * Math.sin(pl.inc);
      lz = lz * Math.cos(pl.inc);
      return [lx * cn - lz * sn, y, lx * sn + lz * cn, pl.R];
    });
  }

  /* ==========================================================================
     DER SHADER
     ========================================================================== */

  var FRAG = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform vec2 uRes;",
    "uniform float uTime;",
    "uniform vec3 uCamP, uCamR, uCamU, uCamF;",
    "uniform float uFocal, uPix;",
    "uniform vec2 uCenter;",
    "uniform vec3 uColA, uColB, uSky;",
    "uniform float uExposure, uDisc, uHaze, uMask, uShow, uPlanets, uStars;",
    "uniform vec4 uP0, uP1, uP2;",
    "uniform vec3 uPC0, uPC1, uPC2;",
    "",
    "#define RIN 3.0",      // innerster stabiler Orbit: ab hier gibt es Scheibe
    "#define ROUT 13.5",
    "#define RBOUND 34.0",  // weiter draußen wird das Licht nicht mehr gebogen
    "#define PERIOD 26.0",
    "",
    "float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }",
    "float hash13(vec3 q){ q = fract(q * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }",
    "vec3 hash33(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }",
    "",
    "float vnoise(vec3 p){",
    "  vec3 i = floor(p), f = fract(p);",
    "  f = f * f * (3. - 2. * f);",
    "  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);",
    "}",
    "float fbm(vec3 p){",
    "  float a = .5, s = 0.;",
    "  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; }",
    "  return s / .9375;",
    "}",
    "",
    // Sterne: ein Würfelgitter, das die Himmelskugel schneidet – pro Zelle ein Stern
    "vec3 starLayer(vec3 d, float N, float seed){",
    "  vec3 g = d * N;",
    "  vec3 id = floor(g);",
    "  vec3 h = hash33(id + seed);",
    "  vec3 sp = id + .5 + (h - .5) * .7;",
    "  float rad = clamp(uPix * N * 1.15, .07, .15);",
    "  float s = 1. - smoothstep(0., rad, length(g - sp));",
    "  float br = pow(hash13(id * 1.7 + seed), 7.) * 4. + .2;",
    "  vec3 tint = mix(vec3(1., .84, .7), vec3(.7, .85, 1.), h.x);",
    "  return tint * s * s * br * (.07 / rad);",
    "}",
    "vec3 skyColor(vec3 d){",
    "  vec3 c = (starLayer(d, 40., 0.) + starLayer(d, 83., 41.) * .8 + starLayer(d, 131., 77.) * .5) * uStars;",
    "  float n = fbm(d * 1.9 + 11.);",
    "  float lane = dot(d, vec3(.31, .52, .79));",
    "  float band = exp(-pow(lane * 2.4 + (n - .5) * 1.5, 2.));",
    "  c += uSky * (pow(n, 2.6) * .9 + band * n * .7);",
    "  return c;",
    "}",
    "",
    // Die Scheibe: Schlieren, die mit dem Gas um das Loch laufen (innen schneller)
    "float discPattern(vec2 xz, float r, float t, float off){",
    "  float w = .34 * pow(RIN / r, 1.5);",
    "  float a = .95 * log(r) - w * t;",
    "  float c = cos(a), s = sin(a);",
    "  vec2 d = vec2(c * xz.x - s * xz.y, s * xz.x + c * xz.y) / r;",
    "  float rr = r + (vnoise(vec3(d * 2.0, r * .4) + off + 5.) - .5) * 1.7;",
    "  float lobes = vnoise(vec3(d * .95, rr * .2) + off * .7);",
    "  float n = fbm(vec3(d * 1.35, rr * .95) + off);",
    "  float fine = vnoise(vec3(d * 3.0, rr * 3.1) + off * 1.7);",
    "  return (n * .8 + fine * .2) * (.3 + .95 * smoothstep(.2, .7, lobes));",
    "}",
    "vec4 discLight(vec3 hp, vec3 vdir){",
    "  float r = length(hp.xz);",
    "  if (r < RIN * .96 || r > ROUT) { return vec4(0.); }",
    "  float x = (r - RIN) / (ROUT - RIN);",
    "  float ph = fract(uTime / PERIOD);",
    "  float wA = 1. - abs(2. * ph - 1.), wB = 1. - wA;",
    "  float n = wA * discPattern(hp.xz, r, ph * PERIOD, 0.) + wB * discPattern(hp.xz, r, fract(ph + .5) * PERIOD, 23.7);",
    "  n = (n - .4) / sqrt(wA * wA + wB * wB) + .4;",
    "  float prof = pow(RIN / r, 1.75);",
    "  float inner = smoothstep(-.012, .04, x);",
    "  float outer = 1. - smoothstep(.3, 1., x + (n - .45) * .8);",
    "  float streak = smoothstep(.24, .66, n);",
    "  float dens = inner * outer * (.05 + .95 * streak);",
    // Doppler-Effekt und Rotverschiebung durch die Schwerkraft
    "  vec3 tang = vec3(-hp.z, 0., hp.x) / r;",
    "  float beta = sqrt(.5 / (r - 1.));",
    "  float dop = sqrt(1. - beta * beta) / (1. - beta * dot(tang, -normalize(vdir)));",
    "  float g = dop * sqrt(1. - 1. / r);",
    "  float boost = min(mix(1., g * g * g, .85), 3.2);",
    "  vec3 c = mix(uColA, uColB, clamp(prof * streak * .9 + (g - 1.) * .8, 0., 1.));",
    "  float e = dens * (.22 + prof) * boost * uDisc;",
    "  float a = clamp(dens * (.3 + .7 * prof) * 1.25, 0., .97);",
    "  return vec4(c * e, a);",
    "}",
    "",
    "vec3 planetColor(vec3 hp, vec3 view, vec4 s, vec3 alb){",
    "  vec3 n = normalize(hp - s.xyz);",
    "  vec3 L = normalize(-s.xyz);",
    "  float nl = dot(n, L);",
    "  float diff = smoothstep(-.12, .9, nl);",
    "  float nz = fbm(n * 2.6 + alb * 9.);",
    "  float bands = .5 + .5 * sin(n.y * 9. + nz * 5.);",
    "  vec3 surf = alb * (.45 + .75 * nz) * (.8 + .2 * bands);",
    "  surf = mix(surf, vec3(.9), smoothstep(.56, .76, fbm(n * 4.4 + 5. + alb * 3.)) * .65);",
    "  vec3 light = mix(vec3(1.), uColB, .75);",
    "  float rim = pow(1. - max(dot(n, -view), 0.), 3.);",
    "  return surf * light * (diff * .95 + .012) + rim * light * mix(alb, vec3(1.), .4) * (.04 + diff) * .5;",
    "}",
    // Ein Planet auf dem Stück Lichtweg von o nach o + d * len
    "bool planetStep(vec3 o, vec3 d, float len, vec4 s, vec3 alb, inout vec3 col, float T){",
    "  vec3 oc = o - s.xyz;",
    "  float b = dot(oc, d);",
    "  float c2 = dot(oc, oc);",
    "  float q = b * b - c2 + s.w * s.w;",
    "  if (q > 0.) {",
    "    float t = -b - sqrt(q);",
    "    if (t > 0. && t < len) { col += T * planetColor(o + d * t, d, s, alb); return true; }",
    "  }",
    "  float tc = -b;",                         // dichteste Stelle: dünner Schein der Lufthülle
    "  if (tc > 0. && tc < len) {",
    "    float dm = sqrt(max(c2 - b * b, 0.));",
    "    float gl = 1. - smoothstep(s.w, s.w * 1.22, dm);",
    "    vec3 n = normalize(oc + d * tc);",
    "    float lit = smoothstep(-.3, .7, dot(n, normalize(-s.xyz)));",
    "    col += T * gl * gl * mix(alb, mix(vec3(1.), uColB, .6), .55) * (.04 + lit) * .3;",
    "  }",
    "  return false;",
    "}",
    "",
    "void main(){",
    "  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / (.5 * uRes.y) - uCenter;",
    "  vec3 v = normalize(uCamR * uv.x + uCamU * uv.y + uCamF * uFocal);",
    "  vec3 p = uCamP;",
    "  vec3 hv = cross(p, v);",
    "  float h2 = dot(hv, hv);",
    "  float lens = mix(1., 1. - smoothstep(8., 21., sqrt(h2)), uMask);",
    "  vec3 col = vec3(0.);",
    "  float T = 1.;",
    "  float nCross = 0.;",
    "  bool march = true;",
    // Kamera weit draußen: geradeaus bis an die Kugel, in der gebogen wird
    "  float b = dot(p, v), cc = dot(p, p) - RBOUND * RBOUND;",
    "  if (cc > 0.) {",
    "    float q = b * b - cc;",
    "    if (q < 0. || b > 0.) { march = false; } else { p += v * (-b - sqrt(q)); }",
    "  }",
    "  if (!march && uMask > .5) { gl_FragColor = vec4(0.); return; }",
    "  if (march) {",
    "    float jit = hash12(gl_FragCoord.xy);",
    "    p += v * jit * STEPK * length(p) * .6;",
    "    for (int i = 0; i < STEPS; i++) {",
    "      float r2 = dot(p, p);",
    "      float r = sqrt(r2);",
    "      if (r < 1.015) { T = 0.; break; }",
    "      if (r > RBOUND * 1.01 && dot(p, v) > 0.) { break; }",
    "      float dt = clamp(STEPK * r * (.4 + .6 * smoothstep(1.4, 5.5, r)), .02, 3.);",
    "      v += -1.5 * h2 * p / (r2 * r2 * r) * dt;",
    "      vec3 np = p + v * dt;",
    "      vec3 sd = np - p;",
    "      float sl = length(sd);",
    "      sd /= sl;",
    // Dunst über und unter der Scheibe (gibt den weichen Schein)
    "      vec3 m = (p + np) * .5;",
    "      float mr = length(m.xz);",
    "      float hz = exp(-abs(m.y) / (.2 + .075 * mr)) * smoothstep(1.7, 3.8, mr) * exp(-mr * .24);",
    "      col += T * mix(uColA, uColB, .12) * hz * sl * uHaze;",
    // Licht, das das Loch fast umkreist (bei 1,5 Radien), ergibt den feinen Ring am Schatten
    "      float pr = (r - 1.5) * 9.;",
    "      col += T * mix(uColA, uColB, .7) * exp(-pr * pr) * sl * uDisc * .032;",
    "      if (uPlanets > .5) {",
    "        if (planetStep(p, sd, sl, uP0, uPC0, col, T) || planetStep(p, sd, sl, uP1, uPC1, col, T) || planetStep(p, sd, sl, uP2, uPC2, col, T)) { T = 0.; break; }",
    "      }",
    "      if (p.y * np.y < 0.) {",
    "        vec4 d = discLight(mix(p, np, p.y / (p.y - np.y)), v);",
    "        d.rgb *= 1. / (1. + max(nCross - 1., 0.) * 1.6);",   // Bilder höherer Ordnung flimmern sonst
    "        nCross += 1.;",
    "        col += T * d.rgb;",
    "        T *= 1. - d.a;",
    "      }",
    "      p = np;",
    "    }",
    "  }",
    "  if (T > .003) { col += T * skyColor(normalize(v)) * lens; }",
    "  col = 1. - exp(-col * uExposure);",
    "  float alpha = (1. - T) + T * lens;",
    "  gl_FragColor = vec4(col, alpha) * uShow;",
    "}"
  ].join("\n");

  function fragSource(steps, k) {
    return "#define STEPS " + steps + "\n#define STEPK " + k.toFixed(3) + "\n" + FRAG;
  }

  function pickTier() {
    var cores = navigator.hardwareConcurrency || 4;
    var mem = navigator.deviceMemory || 4;
    var small = Math.min(window.innerWidth, window.innerHeight) < 560;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (cores >= 8 && mem >= 8 && !small && !coarse) { return 2; }
    if (cores >= 4 && mem >= 4 && !small) { return 1; }
    return 0;
  }
  var TIER = pickTier();
  // Schritte je Lichtstrahl, Schrittweite, Anteil der Bildschirmauflösung
  var Q = [
    { steps: 120, k: 0.125, scale: 0.7, max: 600 },
    { steps: 170, k: 0.095, scale: 0.62, max: 1000 },
    { steps: 230, k: 0.075, scale: 0.7, max: 1340 }
  ][TIER];

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ==========================================================================
     1. ZEITLEISTE – der Hintergrund (reines WebGL, braucht kein Three.js)
     ========================================================================== */

  function zeitleiste() {
    var sec = document.getElementById("zeitleiste");
    var canvas = document.getElementById("gt-hole");
    if (!sec || !canvas) { return; }

    var gl = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: false, antialias: false, depth: false, stencil: false,
        powerPreference: "high-performance"
      });
    } catch (e) { gl = null; }
    if (!gl) { return; }
    var prec = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!prec || prec.precision <= 0) { return; }

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        if (window.console) { console.warn("Schwarzes Loch: " + gl.getShaderInfoLog(sh)); }
        return null;
      }
      return sh;
    }
    var vs = compile(gl.VERTEX_SHADER, "attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }");
    var fs = compile(gl.FRAGMENT_SHADER, fragSource(Q.steps, Q.k));
    if (!vs || !fs) { return; }
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { return; }
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ["uRes", "uTime", "uCamP", "uCamR", "uCamU", "uCamF", "uFocal", "uPix", "uCenter", "uColA", "uColB", "uSky",
      "uExposure", "uDisc", "uHaze", "uMask", "uShow", "uPlanets", "uStars", "uP0", "uP1", "uP2", "uPC0", "uPC1", "uPC2"
    ].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    gl.uniform1f(U.uMask, 0);
    gl.uniform1f(U.uShow, 1);
    gl.uniform1f(U.uPlanets, 1);
    gl.uniform1f(U.uStars, 1);
    gl.uniform3fv(U.uPC0, PLANETEN[0].col);
    gl.uniform3fv(U.uPC1, PLANETEN[1].col);
    gl.uniform3fv(U.uPC2, PLANETEN[2].col);

    root.classList.add("bh-on");

    var scale = Q.scale, W = 0, H = 0;
    function resize() {
      var cw = canvas.clientWidth || window.innerWidth, ch = canvas.clientHeight || window.innerHeight;
      var k = Math.min(scale, Q.max / Math.max(cw, ch));
      var w = Math.max(64, Math.round(cw * k)), h = Math.max(64, Math.round(ch * k));
      if (w === W && h === H) { return; }
      W = w; H = h;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    var s = 0, sTarget = 0, time = 0, last = 0, dirty = true;
    function readScroll() {
      var r = sec.getBoundingClientRect();
      var total = Math.max(1, r.height - window.innerHeight);
      sTarget = clamp(-r.top / total, 0, 1);
    }

    function draw() {
      resize();
      var aspect = W / H;
      var f = farbe(s);
      // Oben schaut man flach über die Scheibe (wie in Interstellar), unten
      // steht man höher und näher – dort sieht man in den Wirbel hinein.
      var dist = lerp(32, 27, s);
      var incl = lerp(0.085, 0.42, sstep(0, 1, s));
      var az = 0.6 + time * 0.011 + s * 1.5;
      var roll = lerp(-0.26, 0.16, s);
      var cam = kamera(dist, incl, az, roll);
      var half = Math.min(aspect * 0.95, 1.75);          // so breit darf die Scheibe im Bild sein
      var focal = half / (13.5 / dist);
      var pl = planeten(time);

      gl.uniform2f(U.uRes, W, H);
      gl.uniform1f(U.uTime, time);
      gl.uniform3fv(U.uCamP, cam.p);
      gl.uniform3fv(U.uCamR, cam.r);
      gl.uniform3fv(U.uCamU, cam.u);
      gl.uniform3fv(U.uCamF, cam.f);
      gl.uniform1f(U.uFocal, focal);
      gl.uniform1f(U.uPix, 2 / H / focal);
      gl.uniform2f(U.uCenter, aspect > 1.2 ? 0.12 * aspect : 0, 0.04);
      gl.uniform3fv(U.uColA, f.a);
      gl.uniform3fv(U.uColB, f.b);
      gl.uniform3fv(U.uSky, f.sky);
      gl.uniform1f(U.uExposure, 1.5);
      gl.uniform1f(U.uDisc, 2.6);
      gl.uniform1f(U.uHaze, 0.5);
      gl.uniform4fv(U.uP0, pl[0]);
      gl.uniform4fv(U.uP1, pl[1]);
      gl.uniform4fv(U.uP2, pl[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    var visible = false, running = false, lost = false;
    var probeT = 1.5, skip = false, px = new Uint8Array(4);

    function frame(now) {
      if (!visible || document.hidden || lost) { running = false; return; }
      window.requestAnimationFrame(frame);
      var dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
      last = now;
      readScroll();
      var moved = Math.abs(sTarget - s) > 0.0004;
      s += (sTarget - s) * (1 - Math.exp(-dt * 5));
      if (reduced) {
        if (!moved && !dirty) { return; }
      } else {
        time += dt;
        // Schwächere Geräte: nur jedes zweite Bild rechnen
        if (TIER < 2) { skip = !skip; if (skip && !dirty) { return; } }
      }
      dirty = false;

      // Alle paar Sekunden wird ein Bild gestoppt (bis die Grafikkarte wirklich
      // fertig ist). Dauert es zu lange, sinkt die Auflösung des Hintergrunds;
      // ist viel Luft, steigt sie wieder. Die Bildrate selbst taugt dafür
      // nicht – die drosselt der Browser auch von sich aus.
      probeT += dt;
      if (probeT > 2.5) {
        probeT = 0;
        var t0 = performance.now();
        draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        var cost = performance.now() - t0;
        if (cost > 20 && scale > 0.26) { scale = Math.max(0.26, scale * 0.8); dirty = true; }
        else if (cost < 6 && scale < Q.scale) { scale = Math.min(Q.scale, scale * 1.12); dirty = true; }
        return;
      }
      draw();
    }
    function start() {
      if (running || lost) { return; }
      running = true;
      last = performance.now();
      window.requestAnimationFrame(frame);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) { start(); }
      }, { rootMargin: "80px 0px" }).observe(sec);
    } else {
      visible = true;
      start();
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { dirty = true; start(); } });
    window.addEventListener("resize", function () { dirty = true; });
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      lost = true;
      root.classList.remove("bh-on");
    });
    readScroll();
    s = sTarget;
  }

  /* ==========================================================================
     2. INTRO – der Sturz in das blaue Schwarze Loch
     js/geschichte-intro.js ruft diese Andockstelle auf. Das Loch wird in ein
     kleineres Zwischenbild gerechnet und als Hintergrund hinter Splitter,
     Staub und Lichtstreifen gelegt.
     ========================================================================== */

  var A = 0.5, B = 0.992;   // Abschnitt des Intros (0…1), in dem das Loch näher kommt

  function introHook() {
    var api = null, THREE = null;
    var rt = null, bhScene = null, bhCam = null, bhMat = null, quad = null, quadMat = null;
    var rw = 0, rh = 0, lw = 0, lh = 0, rtScale = 1, probeT = 1, px = new Uint8Array(4);

    function vec(a) { return new THREE.Vector3(a[0], a[1], a[2]); }

    return {
      noFlash: true,   // kein weißer Blitz am Ende – man fällt ins Schwarze

      init: function (a) {
        api = a;
        THREE = a.THREE;
        rt = new THREE.WebGLRenderTarget(4, 4, {
          minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
          depthBuffer: false, stencilBuffer: false
        });
        bhMat = new THREE.ShaderMaterial({
          uniforms: {
            uRes: { value: new THREE.Vector2(4, 4) },
            uTime: { value: 0 },
            uCamP: { value: new THREE.Vector3() }, uCamR: { value: new THREE.Vector3() },
            uCamU: { value: new THREE.Vector3() }, uCamF: { value: new THREE.Vector3() },
            uFocal: { value: 2 }, uPix: { value: 0.002 },
            uCenter: { value: new THREE.Vector2(0, 0) },
            uColA: { value: vec(BLAU.a) }, uColB: { value: vec(BLAU.b) }, uSky: { value: vec(BLAU.sky) },
            uExposure: { value: 1.5 }, uDisc: { value: 2.6 }, uHaze: { value: 0.3 },
            uMask: { value: 1 }, uShow: { value: 1 }, uPlanets: { value: 1 }, uStars: { value: 1 },
            uP0: { value: new THREE.Vector4() }, uP1: { value: new THREE.Vector4() }, uP2: { value: new THREE.Vector4() },
            uPC0: { value: vec(PLANETEN[0].col) }, uPC1: { value: vec(PLANETEN[1].col) }, uPC2: { value: vec(PLANETEN[2].col) }
          },
          vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }",
          fragmentShader: fragSource(Q.steps, Q.k),
          depthTest: false,
          depthWrite: false
        });
        var geo = new THREE.PlaneGeometry(2, 2);
        bhScene = new THREE.Scene();
        var m = new THREE.Mesh(geo, bhMat);
        m.frustumCulled = false;
        bhScene.add(m);
        bhCam = new THREE.Camera();

        // Das fertige Bild als Fläche ganz hinten in der Szene
        quadMat = new THREE.ShaderMaterial({
          uniforms: { uTex: { value: rt.texture }, uShow: { value: 0 } },
          vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, .9999, 1.); }",
          fragmentShader: "uniform sampler2D uTex; uniform float uShow; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uTex, vUv) * uShow; }",
          transparent: true,
          premultipliedAlpha: true,
          depthWrite: false
        });
        quad = new THREE.Mesh(geo, quadMat);
        quad.frustumCulled = false;
        quad.renderOrder = -2;   // nach den Sternen (-3), vor allem anderen
        quad.visible = false;
        a.scene.add(quad);
      },

      layout: function (w, h) {
        if (!rt) { return; }
        lw = w; lh = h;
        var k = Math.min(Q.scale, Q.max / Math.max(w, h)) * rtScale;
        var nw = Math.max(64, Math.round(w * k)), nh = Math.max(64, Math.round(h * k));
        if (nw === rw && nh === rh) { return; }
        rw = nw; rh = nh;
        rt.setSize(nw, nh);
        bhMat.uniforms.uRes.value.set(nw, nh);
      },

      update: function (dt, t, q) {
        if (!quad) { return; }
        var show = sstep(A, A + 0.1, q);
        if (show <= 0.001) { quad.visible = false; return; }
        quad.visible = true;
        quadMat.uniforms.uShow.value = show;

        // Erst weit weg und klein, dann immer schneller hinein
        var s = clamp((q - A) / (B - A), 0, 1);
        var dist = Math.exp(lerp(Math.log(500), Math.log(1.05), s));
        var incl = lerp(0.44, 0.2, s);
        var az = 0.9 + s * 1.7 + t * 0.012;
        var cam = kamera(dist, incl, az, api.camera.rotation.z);
        var focal = 1 / Math.tan((api.camera.fov * Math.PI) / 360);
        var u = bhMat.uniforms;
        u.uTime.value = t;
        u.uCamP.value.fromArray(cam.p);
        u.uCamR.value.fromArray(cam.r);
        u.uCamU.value.fromArray(cam.u);
        u.uCamF.value.fromArray(cam.f);
        u.uFocal.value = focal;
        u.uPix.value = 2 / Math.max(1, rh) / focal;
        var pl = planeten(t + 40);
        u.uP0.value.fromArray(pl[0]);
        u.uP1.value.fromArray(pl[1]);
        u.uP2.value.fromArray(pl[2]);

        var r = api.renderer;
        // Wie in der Zeitleiste: ab und zu ein Bild stoppen und die Auflösung anpassen
        probeT += dt;
        var t0 = probeT > 2 ? performance.now() : 0;
        r.setRenderTarget(rt);
        r.render(bhScene, bhCam);
        if (t0) {
          probeT = 0;
          r.readRenderTargetPixels(rt, 0, 0, 1, 1, px);
          var cost = performance.now() - t0;
          if (cost > 18 && rtScale > 0.4) { rtScale = Math.max(0.4, rtScale * 0.8); this.layout(lw, lh); }
          else if (cost < 5 && rtScale < 1) { rtScale = Math.min(1, rtScale * 1.12); this.layout(lw, lh); }
        }
        r.setRenderTarget(null);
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
