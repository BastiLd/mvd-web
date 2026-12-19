/* ==========================================================================
   Screensaver 2.0 – „Das wäre ein toller Hintergrund!“

   Eine endlose Reise, die sich selbst steuert. Ein kleiner „Regisseur“ reiht
   Bilder aneinander – bei jedem Besuch in anderer Reihenfolge und mit neu
   gewürfelten Farben, Blickwinkeln und Formen:

     Schwarzes Loch (flach und von schräg oben) · Wurmloch · die MUDE-Erde ·
     Sonnenaufgang über dem Horizont · Ringplanet · Nachtseite mit Stadtlichtern ·
     Stern mit Protuberanzen · Spiralgalaxie mit Galaxienhaufen · Flug durch
     einen Nebel · Milchstraße · Kristallschlucht (mit Creator-Videos als
     Scherben) · Spiegelwand mit dem MUDE-Schriftzug

   Zwischen zwei Bildern liegt ein Übergang, nie zweimal derselbe hintereinander:
   der Spiegel zerspringt · ein Wurmloch öffnet sich (darin ist das nächste Bild
   schon zu sehen) · Lichtsprung · Überblendung durch Nebel.

   Technik: reines WebGL (kein Three.js mehr). Jedes Bild ist EIN Fragment-Shader
   aus js/screensaver-szenen.js bzw. js/kristall.shader.js (gebaut mit dem Skill
   weltraum-shader, Quellen in tools/shader/). Diese Datei ist die Regie:

     · übersetzt die Shader im Hintergrund – den nächsten schon, während das
       aktuelle Bild läuft; ein Wechsel beginnt erst, wenn er fertig ist
     · zeichnet Bild A und Bild B in Zwischenbilder, mischt sie im Übergang
       und legt den Leuchtschein darüber (WeltraumShader.schein)
     · misst alle paar Sekunden die echte Rechenzeit eines Bildes (readPixels)
       und senkt oder hebt danach die Auflösung – je Shader gemerkt
     · rechnet nur, solange der Tab vorn ist; „Bewegung reduzieren“ zeigt
       Standbilder, die ruhig überblenden; ohne WebGL bleibt der normale
       Glas-Hintergrund der Seite (testen: screensaver.html?ohne-gl)

   Bedienung wie bisher: Vollbild, nächste Szene, Pause; nach ein paar Sekunden
   Ruhe verschwindet alles außer dem Bild. Neu: Ton (standardmäßig aus), Wischen
   nach links = nächste Szene, Tasten 1–9 und 0 wählen ein Bild direkt.

   Zum Testen: window.MUDE_SS (zeige, vor, zustand, messe).
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var stage = document.getElementById("ss-stage");
  var canvas = document.getElementById("ss-canvas");
  var captionEl = document.getElementById("ss-caption");
  var quelleEl = document.getElementById("ss-quelle");
  var WS = window.WeltraumShader;
  if (!stage || !canvas) { return; }

  var fellBack = false;
  function fallback() {
    if (fellBack) { return; }
    fellBack = true;
    root.classList.remove("ss-gl");
    root.classList.add("ss-static");
    // Ohne 3D läuft wenigstens der Glas-Hintergrund der übrigen Seiten
    var s = document.createElement("script");
    s.src = "js/cosmos-v3.js";
    document.body.appendChild(s);
  }

  if (!WS || !WS.quellen || !WS.schein || /[?&]ohne-gl\b/.test(window.location.search || "")) { fallback(); return; }
  var gl = null;
  try {
    var wie = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" };
    gl = canvas.getContext("webgl2", wie) || canvas.getContext("webgl", wie);
  } catch (e) { gl = null; }
  if (!gl) { fallback(); return; }
  var prec = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  if (!prec || prec.precision <= 0) { fallback(); return; }
  root.classList.add("ss-gl");

  var TAU = Math.PI * 2;
  var rnd = Math.random;
  function rr(a, b) { return a + rnd() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function pick(list) { return list[Math.floor(rnd() * list.length)]; }
  function pm() { return rnd() < 0.5 ? -1 : 1; }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function mix3(a, sa, b, sb, c, sc) {
    return [a[0] * sa + b[0] * sb + c[0] * sc, a[1] * sa + b[1] * sb + c[1] * sc, a[2] * sa + b[2] * sb + c[2] * sc];
  }

  /* ==========================================================================
     GERÄT UND GÜTE
     ========================================================================== */
  var STUFE = WS.stufe();                       // 0 = schwach (Handy), 1 = mittel, 2 = stark
  var Q = WS.STUFEN[STUFE];
  var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
             || /[?&]ruhig\b/.test(window.location.search || "");        // zum Testen: screensaver.html?ruhig
  var ZIEL =[[9, 24], [8, 17], [6.5, 12.5]][STUFE];       // ms je Bild: darunter Auflösung rauf, darüber runter
  // Leistungs-Zentrale (js/leistung.js): Pixeldichte, Auflösungsfaktor und Leuchtschein je Gerät
  var Lz = window.MUDE_LEISTUNG;
  var DPR = Lz ? Lz.dpr(2) : Math.min(window.devicePixelRatio || 1, 2);
  var SCHWER = { "ss-loch": 1, "ss-wurmloch": 1 };          // Shader mit Lichtweg: kleinere Auflösung von Anfang an
  var EIGENE = {
    "ss-galaxie": { GAL_LAGEN: [3, 5, 5][STUFE] },
    "ss-nebel": { NEBEL_LAGEN: [2, 3, 3][STUFE] }
  };
  var guete = {};
  function gueteVon(shader) {
    if (!guete[shader]) {
      var schwer = !!SCHWER[shader];
      // Start vorsichtig; misst das Gerät gute Zeiten, geht es schrittweise bis „max“ hinauf
      var los = schwer ? Q.massstab : [0.75, 1, Math.min(DPR, 1.5)][STUFE];
      var max = schwer ? Q.massstab : [Math.min(DPR, 1.25), Math.min(DPR, 1.4), Math.min(DPR, 1.5)][STUFE];
      var sf = Lz ? Lz.shader() : 1;
      guete[shader] = { m: Math.min(los, max) * sf, max: max * sf, kante: (schwer ? Q.maxKante : [1100, 1800, 2560][STUFE]) * sf, kosten: 0, ms: 0 };
    }
    return guete[shader];
  }
  var scheinAn = Lz ? Lz.schein() : true;       // letzte Stufe: Leuchtschein aus
  // Der Regler hat die Stufe gewechselt oder eine Einstellung ist neu: Güte neu bestimmen
  if (Lz) { Lz.onAenderung(function () { guete = {}; scheinAn = Lz.schein(); }); }

  /* ==========================================================================
     WEBGL-GRUNDLAGEN
     ========================================================================== */
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var par = gl.getExtension("KHR_parallel_shader_compile");
  var VS = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }";

  // Ein Programm anlegen; das Übersetzen läuft im Hintergrund (pruefe() fragt nach).
  function programm(fsText) {
    var p = gl.createProgram();
    var v = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(v, VS);
    gl.compileShader(v);
    var f = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(f, fsText);
    gl.compileShader(f);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.bindAttribLocation(p, 0, "aPos");
    gl.linkProgram(p);
    return { p: p, f: f, U: {}, fertig: false, fehler: false, warm: false, t0: performance.now(), ms: 0 };
  }
  function pruefe(pr) {
    if (pr.fertig || pr.fehler) { return pr.fertig; }
    if (par && !gl.getProgramParameter(pr.p, par.COMPLETION_STATUS_KHR)) { return false; }
    if (!gl.getProgramParameter(pr.p, gl.LINK_STATUS)) {
      pr.fehler = true;
      if (window.console) { console.warn("Screensaver-Shader: " + (gl.getShaderInfoLog(pr.f) || gl.getProgramInfoLog(pr.p))); }
      return false;
    }
    var n = gl.getProgramParameter(pr.p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(pr.p, i);
      pr.U[info.name] = gl.getUniformLocation(pr.p, info.name);
    }
    pr.fertig = true;
    pr.ms = Math.round(performance.now() - pr.t0);
    return true;
  }
  function setze(pr, werte) {
    for (var name in werte) {
      var u = pr.U[name], v = werte[name];
      if (!u || v == null) { continue; }
      if (typeof v === "number") { gl.uniform1f(u, v); }
      else if (v.length === 2) { gl.uniform2fv(u, v); }
      else if (v.length === 3) { gl.uniform3fv(u, v); }
      else { gl.uniform4fv(u, v); }
    }
  }

  var szenenProg = {};
  function szenenProgramm(shader) {
    if (!szenenProg[shader]) {
      var q = WS.quellen[shader];
      szenenProg[shader] = programm(WS.mitStufen(q, WS.stufenFuer(q, EIGENE[shader])));
    }
    return szenenProg[shader];
  }

  function ziel(w, h) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t: t, f: f, w: w, h: h };
  }
  function weg(z) { if (z) { gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f); } }
  function textur(bild) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  var fbA = null, fbB = null, fbWarm = ziel(32, 18);
  var schein = WS.schein(gl);                   // null, wenn seine Shader nicht übersetzen

  // Himmelsfoto (Würfelbild auf Einheit 5). Bis es geladen ist, zeigen die Szenen ihren errechneten Himmel.
  var HIMMEL = ["assets/himmel/milchstrasse-512", "assets/himmel/milchstrasse-1024", "assets/himmel/milchstrasse-1024"][STUFE];
  var himmelGeladen = false, himmelDa = 0;
  var himmelTex = WS.himmelLaden(gl, HIMMEL, function (ok) { himmelGeladen = !!ok; dirty = true; });

  /* --------------------------------------------------------------------------
     Der MUDE-Schriftzug als Bild: liegt als Zeichen auf der MUDE-Erde und
     leuchtet in der Spiegelwand.
     -------------------------------------------------------------------------- */
  var logoTex = null;
  function logoMalen() {
    var c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    var x = c.getContext("2d");
    x.font = "400 380px Bangers, Anton, Impact, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineJoin = "round";
    x.strokeStyle = "rgba(5, 6, 12, 0.92)";
    x.lineWidth = 34;
    x.strokeText("MUDE", 512, 276);
    x.fillStyle = "#fff";
    x.fillText("MUDE", 512, 276);
    if (logoTex) { gl.deleteTexture(logoTex); }
    logoTex = textur(c);
    dirty = true;
  }

  // Vorschaubilder der Creator-Videos: erst holen, wenn die Kristallschlucht an der Reihe ist
  // Nur Marvel-Videos, dazu höchstens eins von Bastis eigenen (js/creators.js)
  var videoIds = [];
  var CR = window.MUDE_CREATORS;
  if (CR && CR.splitterVideos) {
    CR.splitterVideos().forEach(function (v) { videoIds.push(v.id); });
  }
  var bildCache = {};
  function videoBild(id) {
    if (bildCache[id]) { return bildCache[id]; }
    var e = bildCache[id] = { tex: null };
    var im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = function () { try { e.tex = textur(im); } catch (err) { e.tex = null; } };
    im.src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
    return e;
  }
  // Bilder aus dem Multiversum (js/welten-bilder.js): quadratisch, darum für
  // die 16:9-Scherben mittig ausgeschnitten
  var WB = window.MUDE_WELTBILDER;
  function weltBild(b) {
    var key = "welt:" + b.id;
    if (bildCache[key]) { return bildCache[key]; }
    var e = bildCache[key] = { tex: null };
    var im = new Image();
    im.onload = function () {
      try {
        var c = document.createElement("canvas");
        c.width = 480; c.height = 270;
        var x = c.getContext("2d"), s = Math.min(480 / im.naturalWidth, 270 / im.naturalHeight);   // ganzes Bild, nichts abgeschnitten
        x.fillStyle = "#05060c";
        x.fillRect(0, 0, 480, 270);
        x.drawImage(im, (480 - im.naturalWidth * s) / 2, (270 - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
        e.tex = textur(c);
      } catch (err) { e.tex = null; }
    };
    im.src = WB.mittel ? WB.mittel(b) : (WB.klein ? WB.klein(b) : WB.datei(b));
    return e;
  }

  /* ==========================================================================
     ÜBERGÄNGE (je ein kleiner Shader: mischt Bild A und Bild B)
     ========================================================================== */
  var MISCH_KOPF = [
    "precision highp float;",
    "uniform sampler2D uA; uniform sampler2D uB;",
    "uniform float uT; uniform float uSeite; uniform vec2 uOrt; uniform float uSaat; uniform vec3 uFarbe;",
    "varying vec2 vUv;",
    "vec2 pq(vec2 uv){ return (uv - .5) * vec2(2. * uSeite, 2.); }",          // Bildpunkt in halben Bildhöhen
    "vec2 uvq(vec2 p){ return p / vec2(2. * uSeite, 2.) + .5; }",
    "vec2 gespiegelt(vec2 uv){ return 1. - abs(1. - mod(uv, 2.)); }",          // über den Rand hinaus: gespiegelt weiter
    "float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }",
    "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);",
    "  return mix(mix(h12(i), h12(i + vec2(1., 0.)), f.x), mix(h12(i + vec2(0., 1.)), h12(i + vec2(1., 1.)), f.x), f.y); }",
    "float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }"
  ].join("\n");

  var MISCH = {
    // ruhige Überblendung (für „Bewegung reduzieren“)
    blende: [
      "void main(){",
      "  gl_FragColor = vec4(mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, smoothstep(0., 1., uT)), 1.);",
      "}"
    ],
    // Überblendung durch Nebel: Gaswolken ziehen auf, wo sie stehen, wechselt das Bild
    nebel: [
      "void main(){",
      "  vec2 p = pq(vUv);",
      "  float n = fb(p * 1.25 + uSaat) * .72 + fb(p * 3.3 - uSaat * 1.7 + vec2(uT * .5, 0.)) * .28;",
      "  float lauf = mix(-.22, 1.22, uT);",
      "  float m = smoothstep(-.09, .09, lauf - n);",
      "  vec3 col = mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, m);",
      "  float band = exp(-pow((lauf - n) / .14, 2.));",
      "  float f2 = fb(p * 5.2 + uSaat * 3.);",
      "  vec3 gas = mix(uFarbe * uFarbe, uFarbe.brg, f2 * .8) * (.28 + .85 * f2 * f2);",
      "  col = col * (1. - band * .8) + gas * band;",
      "  col += gas * sin(3.14159 * uT) * .06;",
      "  gl_FragColor = vec4(col, 1.);",
      "}"
    ],
    // Lichtsprung: das Bild zieht sich zu Strahlen, ein Blitz, das neue Bild kommt aus den Strahlen zurück
    sprung: [
      "void main(){",
      "  vec2 p = pq(vUv) - uOrt;",
      "  float s = sin(3.14159 * uT);",
      "  float kraft = s * s * .62;",
      "  float wechsel = smoothstep(.44, .56, uT);",
      "  float streu = h12(gl_FragCoord.xy);",
      "  vec3 col = vec3(0.);",
      "  for (int i = 0; i < 12; i++) {",
      "    vec2 uv = gespiegelt(uvq(p * (1. - kraft * (float(i) + streu) / 12.) + uOrt));",
      "    col += mix(texture2D(uA, uv).rgb, texture2D(uB, uv).rgb, wechsel);",
      "  }",
      "  col = col / 12. * (1. + kraft * 1.3);",
      "  float w = atan(p.y, p.x), r = length(p);",
      "  float strahl = pow(vn(vec2(w * 46., uSaat)), 4.) * smoothstep(.05, .9, r) * kraft * 2.6;",
      "  col += mix(uFarbe, vec3(1.), .4) * strahl;",
      "  col += vec3(.82, .9, 1.) * exp(-pow((uT - .5) / .075, 2.)) * max(.95 - .45 * r, 0.);",
      "  gl_FragColor = vec4(col, 1.);",
      "}"
    ],
    // Wurmloch: eine Kugel öffnet sich, darin ist das nächste Bild schon zu sehen; sie wächst über das ganze Bild
    wurmloch: [
      "void main(){",
      "  vec2 p = pq(vUv) - uOrt;",
      "  float r = length(p);",
      "  vec2 dir = p / max(r, 1e-5);",
      "  float R = pow(uT, 2.3) * 3.3 * max(1., uSeite);",
      "  float g = smoothstep(.5, 1., uT);",
      "  float auf = smoothstep(0., .06, uT);",
      // außen: das alte Bild, von der Kugel weggedrückt (Linse)
      "  float ra = max(r - R * R / max(r, 1e-4) * .4, 0.);",
      "  vec3 a = texture2D(uA, gespiegelt(uvq(dir * ra + uOrt))).rgb;",
      // innen: die nächste Welt – erst als ganze Kugel verkleinert und verdreht, dann wächst sie auf das volle Bild
      "  float x = clamp(r / max(R, 1e-4), 0., 1.);",
      "  float fisch = x / sqrt(1.02 - x * x) * .62;",
      "  float dw = (1. - g) * .7, cw = cos(dw), sw = sin(dw);",
      "  vec2 pk = vec2(cw * dir.x - sw * dir.y, sw * dir.x + cw * dir.y) * fisch * 1.25 * max(1., uSeite * .8);",
      "  vec3 b = texture2D(uB, gespiegelt(uvq(mix(pk, p + uOrt, g)))).rgb * (1. - .55 * pow(x, 7.) * (1. - g));",
      "  float innen = (1. - smoothstep(R - .006, R + .006, r)) * auf;",
      "  vec3 col = mix(a, b, innen);",
      "  float ring = exp(-pow((r - R) / (.012 + .02 * R), 2.)) * (1. - g) * auf;",
      "  col += mix(uFarbe, vec3(1.), .55) * ring * 1.6;",
      "  col += uFarbe * exp(-abs(r - R) * 7.) * .2 * (1. - g) * auf;",
      "  gl_FragColor = vec4(col, 1.);",
      "}"
    ],
    // Der Spiegel zerspringt wie echtes Glas: vom Einschlag laufen Radialrisse nach außen, dazwischen
    // versetzte Ringrisse (Spinnennetz), die Scherben sind innen winzig und außen groß. Erst spiegeln die
    // Scherben das alte Bild leicht versetzt, dann kippen sie, blitzen im Licht und fallen nach hinten weg.
    spiegel: [
      "const float N = 13., QF = 1.55, R0 = .07;",
      "float bnd(float s){ return s + (h12(vec2(mod(s, N) + .5, uSaat)) - .5) * .55; }",          // Grenze von Sektor s
      "float ringJ(float sm){ return h12(vec2(sm * 1.7 + .3, uSaat + 3.)) * .75; }",               // Ringe je Sektor versetzt
      "float winkel(float b){ return (b / N - .5) * 6.28318; }",
      "vec2 ecke(float b, float rr, float wm){ float a = winkel(b); return uOrt + vec2(cos(a), sin(a)) * rr / max(cos(a - wm), .3); }",
      // Lage eines Punkts im Rissnetz: x = Sektor, y = Ring, z = Hälfte, w = Abstand zum nächsten Riss
      "vec4 netz(vec2 q){",
      "  vec2 p = q - uOrt;",
      "  float r = length(p), w = atan(p.y, p.x);",
      "  float ws = (w / 6.28318 + .5) * N + (vn(q * 3.2 + uSaat) - .5) * .2 * smoothstep(0., .25, r);",
      "  float s = floor(ws);",
      "  if (ws < bnd(s)) { s -= 1.; } else if (ws >= bnd(s + 1.)) { s += 1.; }",
      "  float b0 = bnd(s), b1 = bnd(s + 1.), sm = mod(s, N);",
      "  float wm = winkel((b0 + b1) * .5);",
      "  float rr = max(r * cos(w - wm), 1e-4);",                                                // Ringrisse sind gerade Sehnen
      "  float rho = log(rr / R0) / log(QF) + ringJ(sm);",
      "  float k = max(floor(rho), -1.);",
      "  float u = clamp((ws - b0) / (b1 - b0), 0., 1.), v = clamp(rho - k, 0., 1.);",
      "  float teil = step(.35, h12(vec2(sm, k) + uSaat * .37));",
      "  float linie = mix(u, 1. - u, step(.5, h12(vec2(k, sm) * 1.3 + uSaat)));",
      "  float lq = log(QF) * rr;",
      "  float d = min(ws - b0, b1 - ws) * 6.28318 / N * r;",
      "  d = min(d, (k < -.5 ? 1. - v : min(v, 1. - v)) * lq);",
      "  if (teil > .5) { d = min(d, abs(v - linie) * lq * .7); }",
      "  return vec4(s, k, teil * step(linie, v), d);",
      "}",
      "void main(){",
      "  vec2 p = pq(vUv);",
      "  float rp = length(p - uOrt);",
      "  vec4 basis = netz(p);",
      "  float front = smoothstep(0., .3, uT) * 3.2;",                                             // so weit sind die Risse gelaufen
      "  float best = -1., dE = 1., lum = 1., glanz = 0., deck = 0., krach = 0., rQ = rp;",
      "  vec2 qa = p;",
      "  for (int j = -1; j <= 1; j++) {",
      "    for (int i = -1; i <= 1; i++) {",
      "      float s = basis.x + float(i), k = basis.y + float(j);",
      "      if (k < -1.) { continue; }",
      "      float sm = mod(s, N), J = ringJ(sm);",
      "      float b0 = bnd(s), b1 = bnd(s + 1.), wm = winkel((b0 + b1) * .5);",
      "      float rIn = k < -.5 ? 0. : R0 * pow(QF, k - J), rOut = R0 * pow(QF, k + 1. - J);",
      "      vec2 e00 = ecke(b0, rIn, wm), e10 = ecke(b1, rIn, wm), e01 = ecke(b0, rOut, wm), e11 = ecke(b1, rOut, wm);",
      "      float teil = step(.35, h12(vec2(sm, k) + uSaat * .37));",
      "      float dir = step(.5, h12(vec2(k, sm) * 1.3 + uSaat));",
      "      for (int hh = 0; hh < 2; hh++) {",
      "        float halb = float(hh);",
      "        if (halb > teil) { continue; }",                                                    // ungeteilte Zellen: nur eine Scherbe
      "        vec2 c = teil < .5 ? (e00 + e10 + e01 + e11) * .25",
      "               : (dir < .5 ? (halb < .5 ? e00 + e10 + e11 : e00 + e01 + e11) : (halb < .5 ? e00 + e10 + e01 : e10 + e11 + e01)) / 3.;",
      "        vec3 h = vec3(h12(c * 7.31 + uSaat), h12(c * 3.17 + uSaat + 5.), h12(c * 5.71 + uSaat + 9.));",
      "        float rc = length(c - uOrt);",
      "        float gr = length(e11 - e00) * .5 + .015;",                                          // Größe der Scherbe
      "        float t0 = .24 + min(rc, 2.5) * .1 + h.x * .1;",                                     // innen fallen sie zuerst
      "        float lt = clamp((uT - t0) / .4, 0., 1.), le = lt * lt;",
      "        float sc = 1. - .72 * le;",                                                          // fällt nach hinten weg
      "        vec2 off = (normalize(c - uOrt + vec2(1e-4)) * (.2 + .35 * h.y) * lt + vec2(0., -1.1) * le) * gr;",
      "        float ro = (h.z - .5) * 1.8 * le, cr = cos(ro), sr = sin(ro);",
      "        float ph = le * (1.4 + 2.6 * h.x), kipp = max(abs(cos(ph)), .12);",
      "        vec2 d = p - c - off;",                                                              // Bildpunkt zurück auf die Scherbe rechnen
      "        d = vec2(cr * d.x + sr * d.y, -sr * d.x + cr * d.y);",
      "        vec2 ax = vec2(cos(h.y * 6.28), sin(h.y * 6.28));",
      "        d += ax * dot(d, ax) * (1. / kipp - 1.);",
      "        vec2 q = c + d / sc;",
      "        vec4 n = netz(q);",
      "        if (abs(mod(n.x, N) - sm) < .5 && abs(n.y - k) < .5 && abs(n.z - halb) < .5 && sc > best) {",
      "          best = sc;",
      "          float da = smoothstep(0., .1, front - rc);",
      "          qa = q + (h.yz - .5) * .014 * da;",                                                 // jede Scherbe spiegelt etwas versetzt
      "          dE = n.w * sc * kipp;",
      "          rQ = length(q - uOrt);",
      "          lum = 1. + (h.x - .5) * .28 * da - .45 * le;",
      "          float verlauf = clamp(.5 + dot(q - c, ax) / (gr * 1.6), 0., 1.);",
      "          glanz = pow(max(0., sin(ph * 1.6 + h.z * 6.)), 10.) * step(.001, lt) * (.25 + .75 * verlauf * verlauf);",   // Lichtschein läuft über die Scherbe
      "          deck = 1. - smoothstep(.65, 1., lt);",
      "          krach = step(k, -.5);",
      "        }",
      "      }",
      "    }",
      "  }",
      "  vec3 a = texture2D(uA, clamp(uvq(qa), 0., 1.)).rgb * lum;",
      "  vec3 b = texture2D(uB, vUv).rgb * (.55 + .45 * smoothstep(.25, .9, uT));",
      "  float da = smoothstep(0., .04, front - rQ);",                                               // ist der Riss schon hier?
      "  float riss = (1. - smoothstep(.0008, .0032, dE)) * da;",
      "  float rand = (1. - smoothstep(0., .012, dE)) * smoothstep(0., .1, front - rQ);",
      "  vec3 glas = mix(uFarbe, vec3(1.), .6);",
      "  vec3 sch = a + glas * (rand * .2 + glanz * .5) + vec3(.95, .97, 1.) * riss * (.55 + 1.1 * exp(-abs(front - rQ) * 6.) * (1. - uT));",
      "  sch += krach * da * .35 * vn(qa * 90. + uSaat);",                                          // am Einschlag: zermahlenes Glas
      "  vec3 col = mix(b, sch, deck);",
      "  col += vec3(.9, .95, 1.) * exp(-uT * 14.) * exp(-rp * 2.2) * 1.2;",
      "  gl_FragColor = vec4(col, 1.);",
      "}"
    ]
  };
  var DAUER = { blende: 1.8, nebel: 2.8, sprung: 1.6, wurmloch: 3.6, spiegel: 3.2 };
  var mischProg = {};
  Object.keys(MISCH).forEach(function (n) { mischProg[n] = programm(MISCH_KOPF + "\n" + MISCH[n].join("\n")); });

  // „Stempel“: legt ein Bild in die Szene – eine Videokarte als Glasscherbe oder den leuchtenden Schriftzug
  var stempel = programm([
    "precision highp float;",
    "uniform sampler2D uBild; uniform vec2 uRes; uniform vec2 uOrt; uniform vec2 uGr;",
    "uniform float uWinkel; uniform float uKeil; uniform float uDeck; uniform float uArt; uniform float uZeit; uniform vec3 uTon;",
    "void main(){",
    "  vec2 p = (gl_FragCoord.xy - .5 * uRes) / (.5 * uRes.y) - uOrt;",
    "  float c = cos(uWinkel), s = sin(uWinkel);",
    "  vec2 l = vec2(c * p.x + s * p.y, -s * p.x + c * p.y) / uGr;",
    "  l.y *= 1. + l.x * uKeil;",
    "  vec4 t = texture2D(uBild, vec2(l.x * .5 + .5, .5 - l.y * .5));",
    "  float im = step(abs(l.x), 1.) * step(abs(l.y), 1.);",
    "  if (uArt > .5) {",
    "    float a = t.a * im * uDeck;",
    "    gl_FragColor = vec4(mix(uTon, vec3(1.), t.r * .65) * a, a * .3);",
    "    return;",
    "  }",
    "  float d = max(max(abs(l.x), abs(l.y)) - 1., max(l.x + l.y - 1.55, -l.x - l.y - 1.7) * .7);",
    "  float px = 2. / uRes.y / min(uGr.x, uGr.y);",
    "  float innen = 1. - smoothstep(-px, px, d);",
    "  float kante = (1. - smoothstep(0., .06, -d)) * innen;",
    "  float glanz = pow(max(0., 1. - abs(l.x * .7 + l.y + 1.6 - 3.2 * fract(uZeit * .06))), 6.) * .3;",
    "  vec3 col = t.rgb * .9 + uTon * kante * .9 + vec3(1.) * glanz;",
    "  float a = innen * uDeck;",
    "  gl_FragColor = vec4(col * a, a);",
    "}"
  ].join("\n"));

  /* ==========================================================================
     DIE BILDER (Kompositionen)
     Jede hat: start(s) würfelt die Werte dieses Besuchs, bild(s, t, seite) stellt
     vor jedem Bild Kamera und bewegte Werte. s.werte = Uniforms des Shaders,
     s.kam / s.brenn / s.mitte = Kamera, Brennweite, Verschiebung des Motivs
     (Drittel-Regel: das Motiv sitzt selten in der Mitte), s.karten = Bilder
     in der Szene, s.z = alles, was die Szene sich merkt.
     ========================================================================== */
  var K = WS.kamera;
  function quer(seite) { return clamp(seite / 1.6, 0.42, 1); }          // 1 = Querformat, kleiner = Hochformat (weiter weg)
  function seitlich(seite) { return Math.min(1, seite / 1.78); }

  //            Land                 Meer                 Lufthülle
  var FELS = [
    [[0.30, 0.36, 0.16], [0.03, 0.12, 0.32], [0.30, 0.55, 1.00]],
    [[0.45, 0.25, 0.12], [0.04, 0.22, 0.27], [0.35, 0.70, 0.92]],
    [[0.33, 0.21, 0.38], [0.10, 0.05, 0.30], [0.60, 0.46, 1.00]],
    [[0.60, 0.66, 0.72], [0.07, 0.19, 0.36], [0.50, 0.76, 1.00]],
    [[0.52, 0.40, 0.22], [0.20, 0.09, 0.06], [1.00, 0.62, 0.36]]
  ];
  var ERDE = FELS[0];
  //            Band 1               Band 2               Lufthülle
  var GAS = [
    [[0.72, 0.56, 0.38], [0.42, 0.28, 0.20], [0.92, 0.76, 0.55]],
    [[0.22, 0.44, 0.82], [0.08, 0.20, 0.50], [0.40, 0.66, 1.00]],
    [[0.80, 0.52, 0.56], [0.46, 0.23, 0.40], [1.00, 0.62, 0.80]],
    [[0.46, 0.70, 0.60], [0.15, 0.35, 0.40], [0.50, 1.00, 0.85]]
  ];
  var SCHEIBEN = [
    [[1.0, 0.07, 0.02], [1.0, 0.40, 0.10]],
    [[0.03, 0.19, 1.0], [0.30, 0.70, 1.0]],
    [[0.50, 0.08, 1.0], [1.0, 0.36, 0.90]],
    [[1.0, 0.48, 0.05], [1.0, 0.90, 0.60]],
    [[0.04, 0.80, 0.60], [0.60, 1.0, 0.90]]
  ];
  //            dünne Ränder         dichte Kerne         Staubrand / Licht
  var NEBEL = [
    [[0.08, 0.32, 0.58], [0.86, 0.22, 0.42], [1.00, 0.66, 0.36]],
    [[0.12, 0.18, 0.62], [0.62, 0.26, 0.86], [1.00, 0.80, 0.46]],
    [[0.06, 0.42, 0.36], [0.90, 0.36, 0.30], [1.00, 0.88, 0.62]],
    [[0.46, 0.10, 0.12], [1.00, 0.46, 0.14], [0.70, 0.86, 1.00]],
    [[0.10, 0.36, 0.50], [0.30, 0.80, 0.62], [1.00, 0.60, 0.70]]
  ];
  var GALAXIEN = [
    [[1.0, 0.84, 0.60], [0.40, 0.60, 1.00], [1.0, 0.22, 0.42]],
    [[1.0, 0.80, 0.55], [0.30, 0.74, 0.92], [1.0, 0.42, 0.30]],
    [[1.0, 0.78, 0.70], [0.60, 0.50, 1.00], [1.0, 0.26, 0.62]]
  ];
  var AKZENTE = [[0.55, 0.82, 1.0], [1.0, 0.45, 0.72], [1.0, 0.80, 0.42], [0.66, 0.50, 1.0], [0.42, 1.0, 0.86]];

  function sonne(w, L) {                       // Richtung zur Sonne -> die zwei Regler des Planeten-Shaders
    w.uSonne = Math.atan2(L[2], L[0]);
    w.uSonneH = L[1] / Math.max(1e-4, Math.hypot(L[0], L[2]));
  }
  function himmelWuerfeln(w) { w.uFotoN = rr(0.15, 0.95); w.uFotoW = rr(-3.1, 3.1); }

  function planetStart(s, pal, gas) {
    var z = s.z, w = s.werte;
    z.seite = pm();
    z.roll = rr(-0.12, 0.12);
    z.az0 = rnd() * TAU;
    z.azV = rr(0.004, 0.008) * pm();
    w.uGas = gas ? 1 : 0;
    w.uColA = pal[0]; w.uColB = pal[1]; w.uLuft = pal[2];
    w.uWolken = gas ? 0 : rr(0.55, 0.85);
    w.uDrehung = gas ? 0.03 : 0.018;
    w.uRinge = 0; w.uStadt = gas ? 0 : 1.1; w.uSaat = rr(0, 50);
    w.uExposure = 1.45; w.uLogoAn = 0; w.uSonneHell = 1; w.uStars = 1; w.uFoto = 1;
    w.uMond = [0, 0, 0, 0]; w.uMond2 = [0, 0, 0, 0];
    himmelWuerfeln(w);
  }
  // Ein Mond, vom Betrachter aus gesehen seitlich/oben/hinter dem Planeten (in Planetenradien)
  function mondBei(k, zurSeite, hoch, hinten, radius) {
    var p = mix3(k.r, zurSeite, k.u, hoch, k.f, hinten);
    return [p[0], p[1], p[2], radius];
  }
  function lochStart(s, steil) {
    var z = s.z, w = s.werte;
    z.seite = pm();
    z.d = steil ? rr(26, 31) : rr(22, 28);
    z.h = steil ? rr(0.36, 0.6) : rr(0.045, 0.13);
    z.az0 = rnd() * TAU;
    z.azV = rr(0.008, 0.014) * pm();
    z.f = steil ? rr(2.6, 3.1) : rr(2.9, 3.5);
    z.mx = z.seite * rr(0.25, 0.6);
    z.my = rr(-0.15, 0.12);
    z.roll = rr(-0.14, 0.14) * (steil ? 0.5 : 1);
    if (document.documentElement.classList.contains("doomsday")) {   // Doomsday-Look (Dezember): das Schwarze Loch in Doom-Grün
      w.uTemp = 0; w.uColA = [0.03, 1.0, 0.30]; w.uColB = [0.60, 1.0, 0.62]; w.uDisc = rr(2.8, 3.6); w.uDoppler = rr(0.7, 1);
    } else if (rnd() < 0.45) {                         // Glut wie im Vorbild: gleißender Kern, gelbe bis rote Ringe
      w.uTemp = rr(3000, 3700); w.uDisc = rr(13, 18); w.uDoppler = 0.2;
    } else {                                    // zwei kräftige Farben, eine Seite heller (Doppler)
      var p = pick(SCHEIBEN);
      w.uTemp = 0; w.uColA = p[0]; w.uColB = p[1]; w.uDisc = rr(2.6, 3.6); w.uDoppler = rr(0.7, 1);
    }
    w.uSpin = rr(0.6, 0.97); w.uRinge = rr(0.6, 0.95); w.uDicke = rr(0.2, 0.45); w.uHaze = rr(0.15, 0.4);
    w.uGlut = 0.3; w.uExposure = 1.5; w.uStars = 1.3; w.uFoto = 1;
    himmelWuerfeln(w);
  }
  function lochBild(s, t, seite) {
    var z = s.z, q = quer(seite);
    s.kam = K(z.d, z.h, z.az0 + z.azV * t, z.roll);
    s.brenn = z.f * (0.5 + 0.5 * q);
    s.mitte = [z.mx * seitlich(seite), z.my];
  }
  function kristallStart(s) {
    var w = s.werte;
    w.uTon = rr(-0.045, 0.03); w.uGold = rr(0.6, 1.5); w.uRot = rr(0.5, 1.6); w.uGruen = rr(0.4, 1.4);
    w.uSaat = rr(0, 60);
    w.uLichtFarbe = pick([[1.0, 0.76, 0.52], [1.0, 0.86, 0.66], [0.80, 0.86, 1.0], [1.0, 0.70, 0.80]]);
    w.uLicht = 0.9; w.uGlanz = 1; w.uFunken = 1; w.uExposure = 1.05;
    w.uOrt = [0, 0];
  }

  var SZENEN = [
    {
      id: "loch-flach", shader: "ss-loch", namen: ["Am Ereignishorizont"],
      start: function (s) { lochStart(s, false); },
      bild: lochBild
    },
    {
      id: "loch-steil", shader: "ss-loch", namen: ["Der Lichtstrudel"],
      start: function (s) { lochStart(s, true); },
      bild: lochBild
    },
    {
      id: "wurmloch", shader: "ss-wurmloch", namen: ["Das Wurmloch"],
      start: function (s) {
        var z = s.z, w = s.werte, hier = pick(NEBEL), dort = pick(NEBEL);
        z.d0 = rr(5.6, 6.6); z.dv = rr(0.02, 0.035); z.h = rr(-0.25, 0.3);
        z.az0 = rnd() * TAU; z.azV = rr(0.006, 0.012) * pm();
        z.seite = pm(); z.mx = z.seite * rr(0.2, 0.5); z.my = rr(-0.12, 0.12); z.f = rr(2.0, 2.4); z.roll = rr(-0.1, 0.1);
        w.uRho = 1; w.uLaenge = rr(0.05, 0.5); w.uMasse = rr(0.06, 0.14); w.uFlug = 0;
        w.uHierA = hier[0]; w.uHierB = hier[1]; w.uHier = rr(0.4, 0.8);
        w.uDortA = dort[1].map(function (c) { return c * 0.5; }); w.uDortB = dort[2]; w.uDort = rr(0.9, 1.4);
        w.uStars = 1.8; w.uExposure = 1.4; w.uFoto = 1.2;
        himmelWuerfeln(w);
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        s.kam = K(Math.max(3.6, z.d0 - z.dv * t), z.h, z.az0 + z.azV * t, z.roll);
        s.brenn = z.f * (0.55 + 0.45 * q);
        s.mitte = [z.mx * seitlich(seite), z.my];
      }
    },
    {
      id: "erde", shader: "ss-planet", namen: ["Die MUDE-Erde"],
      start: function (s) {
        var z = s.z, w = s.werte;
        planetStart(s, ERDE, false);
        z.d = rr(2.7, 3.3); z.h = rr(0.05, 0.26);
        z.mx = z.seite * rr(0.62, 0.95); z.my = rr(-0.3, 0.05);
        w.uLogoAn = 1;
        // Der Schriftzug sitzt bei Länge 0; zur Halbzeit schaut die Kamera genau darauf
        var tm = s.dauer * 0.5;
        z.az0 = Math.PI / 2 + (tm + s.zeit0) * w.uDrehung - z.azV * tm;
        var k0 = K(z.d, z.h, z.az0 + z.azV * tm, 0);
        w.uSonne = z.az0 + z.seite * rr(0.85, 1.2) - Math.PI / 2;      // Licht von der Bildmitte her: die helle Seite bleibt im Bild
        w.uSonneH = rr(0.15, 0.4);
        w.uMond = mondBei(k0, -z.seite * rr(1.5, 2.1), rr(0.35, 0.9), rr(0.6, 1.6), rr(0.1, 0.17));
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        s.kam = K(z.d, z.h, z.az0 + z.azV * t, z.roll);
        s.brenn = 2.2 * (0.45 + 0.55 * q);
        s.mitte = [z.mx * seitlich(seite) * (seite < 1 ? 0.25 : 1), z.my];     // hochkant bleibt der Schriftzug im Bild
      }
    },
    {
      id: "aufgang", shader: "ss-planet", namen: ["Sonnenaufgang"],
      start: function (s) {
        var z = s.z, w = s.werte;
        planetStart(s, pick(FELS), false);
        z.d = rr(1.5, 1.85); z.h = rr(-0.3, 0.3); z.rho = rr(-0.42, 0.42);
        z.horizont = rr(-0.5, -0.25); z.mx = rr(-0.45, 0.45); z.azV = 0.004 * pm();
        w.uStadt = 1.3; w.uWolken = rr(0.65, 0.9); w.uSonneHell = 0.7; w.uExposure = 1.3; w.uFoto = 0.6;
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        var alpha = Math.asin(1 / z.d);                       // so weit über der Mitte liegt der Rand des Planeten
        var k = K(z.d, z.h, z.az0 + z.azV * t, 0);
        var f = 2.7 * (0.6 + 0.4 * q);                        // lange Brennweite: der Rand wird zum weiten, flachen Bogen
        s.kam = k;
        s.brenn = f;
        s.mitte = [z.mx * seitlich(seite), z.horizont - f * Math.tan(alpha)];      // der Horizont liegt im unteren Drittel
        // Die Sonne steigt während der Szene hinter dem Rand hervor
        var a = alpha - 0.035 + 0.11 * sstep(0, 1, t / s.dauer) + Math.max(0, t - s.dauer) * 0.002;
        var cr = Math.cos(z.rho), sr = Math.sin(z.rho), ca = Math.cos(a), sa = Math.sin(a);
        sonne(s.werte, norm(mix3(k.f, ca, k.u, sa * cr, k.r, sa * sr)));
      }
    },
    {
      id: "ringe", shader: "ss-planet", namen: ["Der Ringplanet"],
      start: function (s) {
        var z = s.z, w = s.werte;
        planetStart(s, pick(GAS), true);
        z.d = rr(5.0, 6.2); z.h = rr(0.16, 0.36);
        z.mx = z.seite * rr(0.3, 0.6); z.my = rr(-0.2, 0.1);
        w.uRinge = 1; w.uExposure = 1.4;
        var k0 = K(z.d, z.h, z.az0, 0);
        w.uSonne = z.az0 + z.seite * rr(0.6, 1.1) - Math.PI / 2;
        w.uSonneH = rr(0.3, 0.6);                              // steil genug, damit die Ringe ihren Schatten auf den Planeten werfen
        w.uMond = mondBei(k0, -z.seite * rr(2.9, 3.5), rr(0.1, 0.5), rr(-0.4, 1.2), rr(0.12, 0.2));
        w.uMond2 = mondBei(k0, z.seite * rr(0.6, 1.6), rr(0.9, 1.4), rr(1.5, 2.6), rr(0.06, 0.1));
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        s.kam = K(z.d, z.h, z.az0 + z.azV * t, z.roll * 2);
        s.brenn = 2.2 * (0.5 + 0.5 * q);
        s.mitte = [z.mx * seitlich(seite), z.my];
      }
    },
    {
      id: "nacht", shader: "ss-planet", namen: ["Nachtseite"],
      start: function (s) {
        var z = s.z, w = s.werte;
        planetStart(s, pick(FELS), false);
        z.d = rr(2.3, 2.9); z.h = rr(-0.15, 0.2);
        z.mx = z.seite * rr(0.75, 1.05); z.my = rr(-0.3, 0.2);
        w.uStadt = 1.7; w.uWolken = rr(0.4, 0.6); w.uExposure = 1.6;
        var k0 = K(z.d, z.h, z.az0, 0);
        w.uSonne = z.az0 + z.seite * rr(2.35, 2.75) - Math.PI / 2;     // die Sonne steht fast hinter dem Planeten: nur eine Sichel ist hell
        w.uSonneH = rr(-0.15, 0.25);
        w.uMond = mondBei(k0, -z.seite * rr(1.3, 2.0), rr(0.3, 0.9), rr(0.2, 1.2), rr(0.1, 0.16));
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        s.kam = K(z.d, z.h, z.az0 + z.azV * t, z.roll);
        s.brenn = 2.2 * (0.55 + 0.45 * q);
        s.mitte = [z.mx * seitlich(seite), z.my];
      }
    },
    {
      id: "stern", shader: "ss-stern", namen: ["Die Sonne"],
      start: function (s) {
        var z = s.z, w = s.werte;
        var art = pick([[3300, "Roter Zwerg", 1.3], [4300, "Orange Sonne", 1.2], [5600, "Die Sonne", 1.05], [7200, "Weißer Stern", 1.0], [10500, "Blauer Riese", 0.95]]);
        s.name = art[1];
        z.seite = pm(); z.d = rr(2.2, 2.7); z.h = rr(-0.2, 0.25);
        z.az0 = rnd() * TAU; z.azV = 0.003 * pm(); z.roll = rr(-0.2, 0.2);
        z.mx = z.seite * rr(0.9, 1.3); z.my = rr(-0.4, 0.4);
        w.uTemp = art[0]; w.uExposure = art[2];
        w.uKorona = rr(0.9, 1.4); w.uBogen = rr(0.9, 1.6); w.uHell = 2; w.uTempo = rr(1.2, 2);
        w.uDrehung = 0.015; w.uSaat = rr(0, 50); w.uStars = 0.8; w.uFoto = 0.7;
        himmelWuerfeln(w);
        z.pr = rnd() < 0.75 ? rr(0.05, 0.09) : 0;              // meist zieht ein dunkler Planet vor dem Stern vorbei
        z.py = rr(-0.45, 0.45); z.pd = pm();
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        var k = K(z.d, z.h, z.az0 + z.azV * t, z.roll);
        s.kam = k;
        s.brenn = 2.2 * (0.55 + 0.45 * q);
        s.mitte = [z.mx * seitlich(seite), z.my];
        var x = z.pd * (-1.05 + 2.1 * t / (s.dauer * 1.25));
        var p = mix3(k.f, -1.45, k.r, x, k.u, z.py);
        s.werte.uPlanet = [p[0], p[1], p[2], z.pr];
      }
    },
    {
      id: "galaxie", shader: "ss-galaxie", namen: ["Die Spiralgalaxie"],
      start: function (s) {
        var z = s.z, w = s.werte, pal = pick(GALAXIEN);
        z.seite = pm(); z.d = rr(3.3, 4.2); z.h = rr(0.42, 0.8);
        z.az0 = rnd() * TAU; z.azV = rr(0.004, 0.008) * pm(); z.roll = rr(-0.2, 0.2);
        z.mx = z.seite * rr(0.3, 0.55); z.my = rr(-0.2, 0.05); z.dreh0 = rnd() * TAU;
        w.uArme = pick([2, 2, 3, 4]);
        w.uWindung = w.uArme > 3 ? rr(1.6, 2.2) : rr(2.1, 3.3);
        w.uKern = pal[0]; w.uArmFarbe = pal[1]; w.uGas = pal[2];
        w.uStaub = rr(0.9, 1.5); w.uHaufen = 1; w.uSaat = rr(0, 50); w.uExposure = 1.3; w.uStars = 0.8;
        var k0 = K(z.d, z.h, z.az0, z.roll);
        w.uHaufenOrt = norm(mix3(k0.f, 1, k0.u, 0.36, k0.r, -z.seite * 0.62));     // der Haufen steht schräg gegenüber in der Ferne
      },
      bild: function (s, t, seite) {
        var z = s.z, q = quer(seite);
        s.kam = K(z.d, z.h, z.az0 + z.azV * t, z.roll);
        s.brenn = 2.5 * (0.5 + 0.5 * q);
        s.mitte = [z.mx * seitlich(seite), z.my];
        s.werte.uDreh = z.dreh0 + t * 0.01;
      }
    },
    {
      id: "nebel", shader: "ss-nebel", namen: ["Sternenwiege"],
      start: function (s) {
        var z = s.z, w = s.werte, pal = pick(NEBEL);
        z.f0 = rnd(); z.fv = rr(0.012, 0.018);
        z.q = [pm() * rr(0.3, 0.7), rr(0.05, 0.35)];
        z.az0 = rnd() * TAU; z.h = rr(-0.3, 0.5); z.roll0 = rr(-0.3, 0.3); z.rollV = rr(0.003, 0.007) * pm();
        w.uColA = pal[0]; w.uColB = pal[1]; w.uColC = pal[2];
        w.uDichte = rr(0.9, 1.2); w.uStaub = rr(0.8, 1.2); w.uJung = 1; w.uSaat = rr(0, 50);
        w.uExposure = 1.3; w.uStars = 1; w.uFoto = 0.7;
        himmelWuerfeln(w);
      },
      bild: function (s, t, seite) {
        var z = s.z;
        s.kam = K(1, z.h, z.az0 + t * 0.004, z.roll0 + z.rollV * t);
        s.brenn = 1.6;
        s.mitte = [0, 0];
        s.werte.uFlug = z.f0 + t * z.fv;
        s.werte.uQuelle = [z.q[0] * seitlich(seite), z.q[1]];
      }
    },
    {
      id: "milchstrasse", shader: "ss-himmel", namen: ["Die Milchstraße"],
      start: function (s) {
        var z = s.z, w = s.werte, pal = pick(NEBEL);
        z.az0 = 0.6 + rr(-0.4, 0.4); z.azV = rr(0.005, 0.009) * pm(); z.h0 = rr(0.05, 0.35); z.roll = rr(-0.25, 0.25);
        w.uStars = 1.4; w.uNebel = rr(0.5, 1.1); w.uNebA = pal[0]; w.uNebB = pal[1];
        w.uSaat = rr(0, 60); w.uDrift = 0; w.uExposure = 1.4;
        w.uFoto = 1.5; w.uFotoN = 0.35 + rr(-0.25, 0.25); w.uFotoW = -2.2 + rr(-0.5, 0.5);
      },
      bild: function (s, t) {
        var z = s.z;
        s.kam = K(1, z.h0 + 0.03 * Math.sin(t * 0.05), z.az0 + z.azV * t, z.roll);
        s.brenn = 1.5;
        s.mitte = [0, 0];
      }
    },
    {
      id: "schlucht", shader: "kristall", namen: ["Die Kristallschlucht"],
      start: function (s) {
        var z = s.z, w = s.werte;
        kristallStart(s);
        z.seite = pm(); z.sx = z.seite * rr(0.15, 0.45); z.sy = rr(-0.05, 0.12); z.ph = rnd() * TAU;
        w.uBruch = 9; w.uWand = [rr(-4000, 4000), rr(-4000, 4000), 1600];
        // Scherben links und rechts der Lichtsäule: Marvel-Videos der Creator
        // und Bilder aus dem Multiversum, bunt gemischt
        var anzahl = STUFE > 0 ? 4 : 3;
        var bilder = videoIds.slice().sort(function () { return rnd() - 0.5; }).slice(0, 1).map(videoBild);
        if (WB && WB.zufall) {
          WB.zufall(anzahl - bilder.length).forEach(function (b) { bilder.push(weltBild(b)); });
        }
        bilder.sort(function () { return rnd() - 0.5; });
        z.karten = bilder.slice(0, anzahl).map(function (bild, i) {
          var links = (i % 2 === 0) === (z.seite > 0);
          return {
            bild: bild, x: (links ? -1 : 1) * rr(0.62, 1.2), y: rr(-0.42, 0.46),
            gr: rr(0.26, 0.36), winkel: rr(-0.16, 0.16), keil: (links ? 1 : -1) * rr(0.1, 0.24), ph: rnd() * TAU, ab: 1.5 + i * 1.3
          };
        });
      },
      bild: function (s, t, seite) {
        var z = s.z, w = s.werte, sl = seitlich(seite);
        s.kam = K(10, 0, 0, 0);
        s.brenn = 2;
        s.mitte = [0, 0];
        w.uSaeule = [(z.sx + Math.sin(t * 0.07 + z.ph) * 0.07) * sl, z.sy];
        w.uKam = [Math.sin(t * 0.05 + z.ph) * 0.22, Math.sin(t * 0.037) * 0.15, t * 0.12];
        s.karten = z.karten.map(function (c) {
          return {
            tex: c.bild.tex, art: 0,
            ort: [c.x * sl + Math.sin(t * 0.21 + c.ph) * 0.02, c.y + Math.sin(t * 0.33 + c.ph) * 0.035],
            gr: [c.gr * (0.7 + 0.3 * sl), c.gr * (0.7 + 0.3 * sl) * 0.5625],
            winkel: c.winkel + Math.sin(t * 0.17 + c.ph) * 0.03, keil: c.keil,
            deck: sstep(c.ab, c.ab + 2.2, t) * 0.94, ton: w.uLichtFarbe
          };
        });
      }
    },
    {
      id: "spiegelwand", shader: "kristall", namen: ["Die Spiegelwand"], geht: "spiegel",
      start: function (s) {
        var z = s.z, w = s.werte;
        kristallStart(s);
        z.x0 = rr(-4000, 4000); z.y0 = rr(-4000, 4000); z.m0 = rr(1400, 2400);
        z.w = rnd() * TAU; z.ton = pick(AKZENTE);
        w.uBruch = 0; w.uSaeule = [0, 0]; w.uKam = [0, 0, 0]; w.uExposure = 1.15;
      },
      bild: function (s, t, seite) {
        var z = s.z, m = z.m0 * (1 - 0.0035 * Math.min(t, 90));
        s.kam = K(10, 0, 0, 0);
        s.brenn = 2;
        s.mitte = [0, 0];
        s.werte.uWand = [z.x0 + Math.cos(z.w) * t * z.m0 * 0.004, z.y0 + Math.sin(z.w) * t * z.m0 * 0.004, m];
        var gr = 0.92 * Math.min(1, seite / 1.25);
        s.karten = [{
          tex: logoTex, art: 1, ort: [0, 0.04], gr: [gr, gr * 0.5], winkel: 0, keil: 0,
          deck: sstep(1.5, 5, t) * (0.5 + 0.14 * Math.sin(t * 0.55)), ton: z.ton
        }];
      }
    }
  ];
  var szeneVon = {};
  SZENEN.forEach(function (d) { szeneVon[d.id] = d; });

  function neueInstanz(def) {
    var vorg = WS.vorgaben[def.shader] || {};
    var s = {
      def: def, id: def.id, shader: def.shader, pr: szenenProgramm(def.shader),
      t: 0, alter: 0, zeit0: rr(0, 40), dauer: rr(24, 34), name: pick(def.namen),
      werte: {}, z: {}, kam: K(10, 0.2, 0.6, 0), brenn: 2, mitte: [0, 0], karten: [],
      schein: (vorg.schein || [0.8, 0.5]).slice()
    };
    Object.keys(vorg.uniforms || {}).forEach(function (n) { s.werte[n] = vorg.uniforms[n]; });
    def.start(s);
    if (reduced) { s.t = s.dauer * rr(0.35, 0.75); }      // Standbild aus der Mitte der Szene
    return s;
  }

  /* ==========================================================================
     REGIE
     ========================================================================== */
  var akt = null, naechste = null, ueber = null;
  var wunsch = false, wunschArt = "", wunschFest = false;
  var letzteArt = "", defekt = {};
  var paused = false, dirty = true, lost = false;
  var topf = [];

  function waehle() {
    if (!topf.length) {
      topf = SZENEN.filter(function (d) { return !defekt[d.shader]; }).map(function (d) { return d.id; });
      topf.sort(function () { return rnd() - 0.5; });
    }
    // lieber kein Bild mit demselben Shader wie das laufende (zwei Planeten hintereinander wirken gleich)
    var i, best = -1;
    for (i = 0; i < topf.length; i++) {
      var d = szeneVon[topf[i]];
      if (akt && d.id === akt.id) { continue; }
      if (best < 0) { best = i; }
      if (!akt || d.shader !== akt.shader) { best = i; break; }
    }
    if (best < 0) { best = 0; }
    return szeneVon[topf.splice(best, 1)[0]];
  }

  function showCaption(text) {
    if (!captionEl) { return; }
    captionEl.classList.remove("is-on");
    captionEl.textContent = text;
    void captionEl.offsetWidth;                 // die Animation neu starten
    captionEl.classList.add("is-on");
  }

  function waehleArt() {
    if (reduced) { return "blende"; }
    if (wunschArt && mischProg[wunschArt]) { var a = wunschArt; wunschArt = ""; return a; }
    if (akt && akt.def.geht && letzteArt !== akt.def.geht && pruefe(mischProg[akt.def.geht])) { return akt.def.geht; }
    var arten = ["nebel", "sprung", "wurmloch", "spiegel"].filter(function (n) { return n !== letzteArt && pruefe(mischProg[n]); });
    return arten.length ? pick(arten) : "blende";
  }

  function starteUebergang() {
    var art = waehleArt();
    if (!pruefe(mischProg[art])) { return; }
    letzteArt = art;
    wunsch = false;
    wunschFest = false;
    var seite = canvas.width / Math.max(1, canvas.height);
    var ga = gueteVon(akt.shader), gb = gueteVon(naechste.shader);
    ueber = {
      art: art, t: 0, dauer: DAUER[art], saat: rr(0, 60), farbe: pick(AKZENTE),
      ort: art === "sprung" ? [rr(-0.15, 0.15), rr(-0.1, 0.1)] : [rr(-0.5, 0.5) * seitlich(seite), rr(-0.3, 0.3)],
      // Beide Bilder zugleich zu rechnen ist teuer: auf schwächeren Geräten bleibt das alte Bild stehen
      starr: art === "spiegel" || STUFE < 2 || (ga.kosten || 6) + (gb.kosten || 6) > 13,
      aDa: false, gezeigt: false
    };
    // (Kein Glas-Klirren mehr beim Spiegel-Übergang – im Weltall nur Planetentöne, 04.12.2026)
  }

  function beendeUebergang() {
    akt = naechste;
    akt.alter = 0;
    naechste = null;
    ueber = null;
    dirty = true;
    probeT = 1.2;                               // bald messen, ob die Auflösung für das neue Bild passt
  }

  // Ein Bild anfordern (Knopf, Taste, Wischen). id = bestimmtes Bild, art = bestimmter Übergang
  function requestNext(id, art) {
    if (ueber) { return; }
    wunsch = true;
    wunschArt = art || "";
    wunschFest = false;
    if (id && szeneVon[id] && !defekt[szeneVon[id].shader]) {
      naechste = neueInstanz(szeneVon[id]);
      wunschFest = true;                        // ein bestimmtes Bild: darauf wird gewartet
    }
    dirty = true;
  }

  /* ==========================================================================
     ZEICHNEN
     ========================================================================== */
  var Wd = 0, Hd = 0;
  function groesse() {
    var g = gueteVon(akt.shader);
    var cw = Math.max(1, stage.clientWidth || window.innerWidth), ch = Math.max(1, stage.clientHeight || window.innerHeight);
    var k = Math.min(g.m, g.kante / Math.max(cw, ch));
    var w = Math.max(64, Math.round(cw * k)), h = Math.max(64, Math.round(ch * k));
    if (w === Wd && h === Hd) { return; }
    Wd = w; Hd = h;
    canvas.width = w;
    canvas.height = h;
    weg(fbA); weg(fbB);
    fbA = ziel(w, h);
    fbB = ziel(w, h);
    if (ueber) { ueber.aDa = false; }
  }

  // Zeichnet eine Szene in das gerade gebundene Ziel (Größe w × h)
  function zeichneSzene(s, w, h) {
    var pr = s.pr, U = pr.U, W = s.werte, k;
    s.def.bild(s, s.t, w / h);
    k = s.kam;
    W.uRes = [w, h];
    W.uTime = s.zeit0 + s.t;
    W.uCamP = k.p; W.uCamR = k.r; W.uCamU = k.u; W.uCamF = k.f;
    W.uFocal = s.brenn;
    W.uCenter = s.mitte;
    W.uPix = 2 / h / s.brenn;
    W.uShow = 1;
    W.uHimmelDa = himmelDa * himmelDa * (3 - 2 * himmelDa);
    gl.viewport(0, 0, w, h);
    gl.useProgram(pr.p);
    if (U.uHimmel) {
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, himmelTex);
      gl.uniform1i(U.uHimmel, 5);
    }
    if (U.uLogo) {
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, logoTex);
      gl.uniform1i(U.uLogo, 6);
    }
    gl.activeTexture(gl.TEXTURE0);
    setze(pr, W);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Bilder in der Szene (Videokarten, Schriftzug)
    if (s.karten.length && pruefe(stempel)) {
      var su = stempel.U, i, c, rad;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      gl.useProgram(stempel.p);
      gl.uniform2f(su.uRes, w, h);
      gl.uniform1i(su.uBild, 0);
      gl.uniform1f(su.uZeit, s.t);
      for (i = 0; i < s.karten.length; i++) {
        c = s.karten[i];
        if (!c.tex || c.deck < 0.004) { continue; }
        rad = Math.hypot(c.gr[0], c.gr[1]) * h * 0.5 * 1.25 + 2;
        gl.scissor(Math.floor(w / 2 + c.ort[0] * h / 2 - rad), Math.floor(h / 2 + c.ort[1] * h / 2 - rad), Math.ceil(rad * 2), Math.ceil(rad * 2));
        gl.bindTexture(gl.TEXTURE_2D, c.tex);
        gl.uniform2f(su.uOrt, c.ort[0], c.ort[1]);
        gl.uniform2f(su.uGr, c.gr[0], c.gr[1]);
        gl.uniform1f(su.uWinkel, c.winkel);
        gl.uniform1f(su.uKeil, c.keil);
        gl.uniform1f(su.uDeck, c.deck);
        gl.uniform1f(su.uArt, c.art);
        gl.uniform3fv(su.uTon, c.ton || [0.7, 0.85, 1]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
    }
  }

  var erstesBild = false;
  function rendere() {
    groesse();
    var w = Wd, h = Hd;
    var mitSchein = scheinAn && !!schein;
    var st, sw;
    if (!ueber) {
      st = akt.schein[0]; sw = akt.schein[1];
      if (mitSchein && st > 0.001) {
        schein.beginne(w, h);
        zeichneSzene(akt, w, h);
        schein.beende(st, sw);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        zeichneSzene(akt, w, h);
      }
    } else {
      var u = clamp(ueber.t / ueber.dauer, 0, 1);
      if (!ueber.starr || !ueber.aDa) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbA.f);
        zeichneSzene(akt, w, h);
        ueber.aDa = true;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbB.f);
      zeichneSzene(naechste, w, h);
      st = lerp(akt.schein[0], naechste.schein[0], u) + (ueber.art === "sprung" ? Math.sin(Math.PI * u) * 0.25 : 0);
      sw = lerp(akt.schein[1], naechste.schein[1], u);
      if (mitSchein && st > 0.001) { schein.beginne(w, h); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); }
      var mp = mischProg[ueber.art], mu = mp.U;
      gl.useProgram(mp.p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fbB.t);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fbA.t);
      gl.uniform1i(mu.uA, 0);
      gl.uniform1i(mu.uB, 1);
      gl.uniform1f(mu.uT, u);
      gl.uniform1f(mu.uSeite, w / h);
      gl.uniform2fv(mu.uOrt, ueber.ort);
      gl.uniform1f(mu.uSaat, ueber.saat);
      gl.uniform3fv(mu.uFarbe, ueber.farbe);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (mitSchein && st > 0.001) { schein.beende(st, sw); }
    }
    if (!erstesBild) {
      erstesBild = true;
      canvas.style.transition = reduced ? "none" : "opacity 1.4s ease";
      canvas.style.opacity = "1";
      showCaption(akt.name);
      zeigeQuelle();
    }
  }

  // Die Nennung des Himmelsfotos blendet mit jedem Bild kurz ein, das es zeigt
  function zeigeQuelle() {
    if (!quelleEl) { return; }
    quelleEl.classList.remove("is-on");
    if (akt && akt.pr.U.uHimmel && himmelGeladen) {
      void quelleEl.offsetWidth;
      quelleEl.classList.add("is-on");
    }
  }

  /* ==========================================================================
     JEDES BILD
     ========================================================================== */
  var probeT = 0, px = new Uint8Array(4);

  function messe() {                            // echte Rechenzeit eines Bildes in ms
    var t0 = performance.now();
    rendere();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return performance.now() - t0;
  }

  function regle() {
    // Solange nebenher ein Shader übersetzt wird, hält das die Grafikkarte auf: dann nicht messen
    if (naechste && !naechste.pr.warm) { rendere(); return; }
    var g = gueteVon(akt.shader);
    var ms = messe();
    if (ms > ZIEL[1]) { ms = Math.min(ms, messe()); }        // ein einzelner Ausreißer zählt nicht
    g.kosten = ms;
    g.ms = ms;
    if (g.kosten > ZIEL[1]) {
      if (g.m > 0.3) { g.m = Math.max(0.3, g.m * 0.82); }
      else if (scheinAn) { scheinAn = false; }                 // letzte Stufe: ohne Leuchtschein
    } else if (g.kosten < ZIEL[0] && g.m < g.max) {
      g.m = Math.min(g.max, g.m * 1.12);
    }
  }

  // dt = vergangene Zeit, echt = wirklich ein Bild des Browsers (nicht die Test-Schleife)
  function tick(dt, echt) {
    if (lost || !akt) { return; }
    if (!pruefe(akt.pr)) {
      if (akt.pr.fehler) {                      // dieser Shader läuft hier nicht: ein anderes Bild nehmen
        defekt[akt.shader] = true;
        if (Object.keys(defekt).length >= 8) { fallback(); lost = true; return; }
        akt = neueInstanz(waehle());
      }
      return;
    }
    if (himmelGeladen && himmelDa < 1) { himmelDa = reduced ? 1 : Math.min(1, himmelDa + dt / 1.2); dirty = true; }

    var dts = (paused || reduced) ? 0 : dt;
    if (!paused) {
      akt.t += dts;
      akt.alter += dt;
      if (ueber) {
        ueber.t += dt;
        naechste.t += dts;
        if (!ueber.gezeigt && ueber.t > ueber.dauer * 0.55) {
          ueber.gezeigt = true;
          showCaption(naechste.name);
        }
        if (ueber.t >= ueber.dauer) { beendeUebergang(); zeigeQuelle(); }
      }
    }

    // Das nächste Bild früh vorbereiten: sein Shader übersetzt im Hintergrund
    if (!ueber && !paused) {
      if (!naechste && (akt.alter > 1.2 || wunsch)) { naechste = neueInstanz(waehle()); }
      if (naechste && wunsch && !wunschFest && !pruefe(naechste.pr) && !naechste.pr.fehler) {
        // „Nächste Szene“ gedrückt, aber der Shader ist noch nicht übersetzt: ein Bild nehmen,
        // das schon bereit ist – das andere kommt danach an die Reihe
        var bereit = SZENEN.filter(function (d) {
          return d.id !== akt.id && szenenProg[d.shader] && szenenProg[d.shader].warm && !defekt[d.shader];
        });
        if (bereit.length) {
          topf.unshift(naechste.id);
          var ersatz = pick(bereit), wo = topf.indexOf(ersatz.id);
          if (wo >= 0) { topf.splice(wo, 1); }
          naechste = neueInstanz(ersatz);
        }
      }
      if (naechste) {
        if (naechste.pr.fehler) { defekt[naechste.shader] = true; naechste = null; }
        else if (pruefe(naechste.pr) && !naechste.pr.warm) {
          // einmal klein zeichnen: dann hat der Treiber alles bereit, und der Wechsel ruckelt nicht
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbWarm.f);
          zeichneSzene(naechste, fbWarm.w, fbWarm.h);
          naechste.pr.warm = true;
        }
      }
      var zeitUm = akt.alter >= (reduced ? 20 : akt.dauer);
      if ((wunsch || zeitUm) && naechste && naechste.pr.warm) { starteUebergang(); }
    }

    var bewegt = !paused && (!reduced || !!ueber);
    if (!bewegt && !dirty) { return; }
    dirty = false;
    probeT += dt;
    if (echt && !ueber && !paused && !reduced && probeT > 2.5) {
      probeT = 0;
      regle();
      return;
    }
    rendere();
  }

  var last = 0, running = false;
  function frame(now) {
    if (document.hidden || lost) { running = false; return; }
    window.requestAnimationFrame(frame);
    var dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
    last = now;
    tick(dt, true);
  }
  function start() {
    if (running || lost) { return; }
    running = true;
    last = performance.now();
    window.requestAnimationFrame(frame);
  }

  var rt = 0;
  window.addEventListener("resize", function () { window.clearTimeout(rt); rt = window.setTimeout(function () { dirty = true; }, 120); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { dirty = true; start(); }
    brummen();
  });
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; running = false; fallback(); });

  /* ==========================================================================
     BEDIENUNG: Vollbild, weiter, Pause, Ton
     ========================================================================== */
  var btnFull = document.getElementById("ss-full"), btnNext = document.getElementById("ss-next"), btnPause = document.getElementById("ss-pause");
  var btnKlang = document.getElementById("ss-klang");
  var wake = null;
  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFull() {
    if (isFull()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      var el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { var pr = req.call(el); if (pr && pr.catch) { pr.catch(function () {}); } }
    }
  }
  function onFullChange() {
    var on = isFull();
    root.classList.toggle("ss-full", on);
    if (btnFull) { btnFull.textContent = on ? "Vollbild beenden" : "Vollbild"; btnFull.setAttribute("aria-pressed", on ? "true" : "false"); }
    // Bildschirm wach halten, solange das Vollbild läuft (wo der Browser es kann)
    try {
      if (on && navigator.wakeLock) { navigator.wakeLock.request("screen").then(function (w) { wake = w; }, function () {}); }
      else if (!on && wake) { wake.release(); wake = null; }
    } catch (e) { /* egal */ }
    window.setTimeout(function () { dirty = true; }, 60);
  }
  document.addEventListener("fullscreenchange", onFullChange);
  document.addEventListener("webkitfullscreenchange", onFullChange);
  if (btnFull) { btnFull.addEventListener("click", toggleFull); }
  if (btnNext) { btnNext.addEventListener("click", function () { requestNext(); }); }
  function setPause(on) {
    paused = on;
    if (btnPause) {
      btnPause.textContent = paused ? "Weiter" : "Pause";
      btnPause.setAttribute("aria-pressed", paused ? "true" : "false");
    }
    brummen();
    wakeUi();
  }
  if (btnPause) { btnPause.addEventListener("click", function () { setPause(!paused); }); }
  canvas.addEventListener("dblclick", toggleFull);

  // Ton: standardmäßig aus (js/mude-klang.js merkt die Wahl). Der Weltraumklang läuft nur, solange das Bild läuft –
  // im Screensaver der allererste Ton: das tiefe Weltraum-Brummen (seit 04.12.2026 wieder), kein Glas.
  function brummen() {
    if (window.MudeKlang) { window.MudeKlang.weltraum(!paused && !document.hidden && !fellBack); }
  }
  if (window.MudeKlang) {
    window.MudeKlang.knopf(btnKlang, true);
    window.MudeKlang.wechsel.push(brummen);
  } else if (btnKlang) {
    btnKlang.hidden = true;
  }

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|BUTTON|A/.test(tag) && e.key !== "f" && e.key !== "F") { return; }
    if (e.key === "f" || e.key === "F") { toggleFull(); }
    else if (e.key === " " || e.key === "p" || e.key === "P") { if (btnPause) { btnPause.click(); } e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "n" || e.key === "N") { requestNext(); }
    else if (/^[0-9]$/.test(e.key)) {
      var d = SZENEN[e.key === "0" ? 9 : (+e.key - 1)];
      if (d) { requestNext(d.id); }
    }
    wakeUi();
  });

  // Wischen nach links (Handy): nächste Szene
  var wischX = null, wischY = 0;
  stage.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1) { wischX = e.touches[0].clientX; wischY = e.touches[0].clientY; } else { wischX = null; }
  }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (wischX == null || !e.changedTouches.length) { return; }
    var dx = e.changedTouches[0].clientX - wischX, dy = e.changedTouches[0].clientY - wischY;
    wischX = null;
    if (dx < -60 && Math.abs(dy) < Math.abs(dx) * 0.7 && !(e.target && e.target.closest && e.target.closest(".ss__bar, .topbar, .menu"))) { requestNext(); }
  }, { passive: true });

  // Nach ein paar Sekunden Ruhe verschwindet alles außer dem Bild
  var idleTimer = 0;
  function wakeUi() {
    root.classList.remove("ss-idle");
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(function () {
      if (!paused && !document.querySelector(".menu:not([hidden])")) { root.classList.add("ss-idle"); }
    }, 3500);
  }
  ["pointermove", "pointerdown", "touchstart", "wheel"].forEach(function (t) {
    window.addEventListener(t, wakeUi, { passive: true });
  });

  /* ==========================================================================
     START
     ========================================================================== */
  canvas.style.opacity = "0";
  logoMalen();
  if (document.fonts && document.fonts.load) {
    document.fonts.load("380px Bangers").then(logoMalen, function () {});
  }
  // Das erste Bild soll schnell da sein: eines nehmen, dessen Shader in unter einer Sekunde übersetzt
  // (Planet, Nebel, Loch und Wurmloch brauchen beim ersten Besuch länger – die kommen danach).
  var wunschSzene = (/[?&]szene=([a-z-]+)/.exec(window.location.search || "") || [])[1];
  var erste = szeneVon[wunschSzene] || szeneVon[pick(["milchstrasse", "galaxie", "stern", "schlucht", "spiegelwand"])];
  akt = neueInstanz(erste);
  topf = SZENEN.map(function (d) { return d.id; }).filter(function (id) { return id !== erste.id; });
  topf.sort(function () { return rnd() - 0.5; });
  wakeUi();
  start();

  // Zum Testen (der eingebaute Browser drosselt Bilder im Hintergrund)
  window.MUDE_SS = {
    szenen: SZENEN.map(function (d) { return d.id; }),
    zeige: function (id, art) { requestNext(id, art); },
    // ohne Übergang sofort zu einem Bild springen
    direkt: function (id) {
      if (!szeneVon[id]) { return; }
      akt = neueInstanz(szeneVon[id]);
      naechste = null; ueber = null; dirty = true;
      showCaption(akt.name);
    },
    // sek Sekunden in festen Schritten vorspulen und zeichnen
    vor: function (sek, schritt) {
      var d = schritt || 1 / 30, n = Math.round(sek / d);
      for (var i = 0; i < n; i++) { tick(d, false); }
      dirty = true;
      tick(0.0001, false);
      return this.zustand();
    },
    messe: function (n) {
      var best = 1e9;
      for (var i = 0; i < (n || 3); i++) { best = Math.min(best, messe()); }
      return Math.round(best * 10) / 10;
    },
    setze: function (name, wert) { if (akt) { akt.werte[name] = wert; dirty = true; } },
    pause: setPause,
    zustand: function () {
      var g = akt ? gueteVon(akt.shader) : null;
      return {
        szene: akt && akt.id, name: akt && akt.name, shader: akt && akt.shader, t: akt && Math.round(akt.t * 10) / 10,
        dauer: akt && Math.round(akt.dauer), bereit: !!(akt && akt.pr.fertig), uebersetzMs: akt && akt.pr.ms,
        naechste: naechste && naechste.id, naechsteBereit: !!(naechste && naechste.pr.warm),
        uebergang: ueber && (ueber.art + " " + Math.round(ueber.t / ueber.dauer * 100) + "%"),
        bild: Wd + "x" + Hd, massstab: g && Math.round(g.m * 100) / 100, kostenMs: g && Math.round(g.kosten * 10) / 10,
        stufe: STUFE, schein: scheinAn && !!schein, himmel: himmelGeladen, ruhig: reduced, pause: paused,
        guete: guete, fehler: Object.keys(defekt)
      };
    }
  };
})();
