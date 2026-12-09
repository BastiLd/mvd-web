/* ==========================================================================
   weltraum-shader – Hülle für reines WebGL (kein Three.js nötig)

   Zeichnet einen Fragment-Shader des Skills auf ein <canvas>, in kleinerer
   Auflösung als der Bildschirm, und kümmert sich um alles Drumherum:

     · startet gar nicht, wenn WebGL oder highp fehlt  -> wennAus("…"), die Seite
       behält ihren bisherigen Hintergrund (CSS-Rückfall)
     · übersetzt den Shader im Hintergrund (das dauert unter Windows beim ersten
       Mal Sekunden) – die Seite bleibt bedienbar; das Canvas blendet weich ein,
       sobald das erste Bild steht                       -> wennBereit(h)
     · Leuchtschein (Bloom) als zweiter Durchgang: helle Stellen überstrahlen weich
     · lädt ein Himmelsfoto (sechs Würfelbilder) nach und blendet es weich über
       den errechneten Himmel; fehlt es, bleibt es beim errechneten
     · misst alle paar Sekunden die echte Rechenzeit eines Bildes (readPixels)
       und regelt danach die Auflösung – nicht nach der Bildrate, die drosselt
       der Browser selbst
     · rechnet nur, solange das Canvas sichtbar und der Tab vorn ist
     · prefers-reduced-motion: Standbild, neu gezeichnet nur bei Scrollen/Resize
     · verlorener Grafik-Kontext: wennAus("kontext")

   Benutzung (die Quelle kommt aus scripts/bauen.mjs):

     <script src="js/mein-loch.shader.js"></script>     // füllt WeltraumShader.quellen / .vorgaben
     <script src="js/webgl-huelle.js"></script>
     var h = WeltraumShader.webgl(document.getElementById("hintergrund"), {
       name: "mein-loch",                       // oder quelle: "…" und vorgaben: {…}
       bild: function (h, z) {                  // vor jedem Bild
         h.kamera(WeltraumShader.kamera(30, 0.09, 0.6 + z.zeit * 0.011, 0), 3.4);
         h.setze("uDisc", 2.6);
       },
       schein: [0.9, 0.55],                     // Stärke, Schwelle – weglassen = Vorgabe der Szene, 0 = aus
       himmel: ["bilder/himmel/milchstrasse-512", "bilder/himmel/milchstrasse-1024", "bilder/himmel/milchstrasse-1024"],
                                                // Himmelsfoto für Szenen mit himmelbild.glsl: ein Pfad (ohne "-px.jpg")
                                                // oder drei [schwaches, mittleres, starkes Gerät]; weglassen = errechneter Himmel
       wennAus: function (grund) { document.documentElement.classList.add("kein-shader"); }
     });

   h.setze(name, wert) darf jederzeit gerufen werden, auch bevor der Shader fertig
   übersetzt ist – die Werte werden gemerkt und vor jedem Bild gesetzt.
   ========================================================================== */
(function (W) {
  "use strict";

  W.quellen = W.quellen || {};
  W.vorgaben = W.vorgaben || {};

  // Kamera, die aus dem Abstand auf den Ursprung schaut. hoehe = Winkel über der
  // Ebene y = 0, azimut = Winkel ringsum, rolle = Schräglage des Bildes.
  W.kamera = W.kamera || function (abstand, hoehe, azimut, rolle) {
    var ci = Math.cos(hoehe), si = Math.sin(hoehe), d = abstand;
    var p = [d * ci * Math.sin(azimut), d * si, -d * ci * Math.cos(azimut)];
    var f = [-p[0] / d, -p[1] / d, -p[2] / d];
    var r = [-f[2], 0, f[0]];
    var rl = Math.hypot(r[0], r[2]) || 1;
    r[0] /= rl; r[2] /= rl;
    var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    var c = Math.cos(rolle || 0), s = Math.sin(rolle || 0);
    return {
      p: p, f: f,
      r: [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s],
      u: [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s]
    };
  };

  // Grobe Einschätzung des Geräts: 0 = schwach (Handy), 1 = mittel, 2 = stark.
  W.stufe = W.stufe || function () {
    var cores = navigator.hardwareConcurrency || 4;
    var mem = navigator.deviceMemory || 4;
    var small = Math.min(window.innerWidth, window.innerHeight) < 560;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var alt = 0;
    if (cores >= 8 && mem >= 8 && !small && !coarse) { alt = 2; }
    else if (cores >= 4 && mem >= 4 && !small) { alt = 1; }
    // Leistungs-Zentrale (js/leistung.js): Gerätegruppe und Grafikkarte entscheiden, nicht nur Kerne und RAM
    var Lz = window.MUDE_LEISTUNG;
    return Lz ? Lz.stufe(alt) : alt;
  };

  // Bewährte Einstellungen je Stufe für Szenen mit Lichtweg (Schwarzes Loch, Wurmloch).
  // schritte/k -> #define SCHRITTE / SCHRITT_K, lagen -> SCHEIBE_LAGEN (Dicke der Scheibe),
  // massstab = Anteil der Bildschirmauflösung, maxKante = längste Kante des gerechneten Bildes.
  W.STUFEN = W.STUFEN || [
    { schritte: 120, k: 0.125, lagen: 1, massstab: 0.70, maxKante: 600 },
    { schritte: 170, k: 0.095, lagen: 3, massstab: 0.62, maxKante: 1000 },
    { schritte: 230, k: 0.075, lagen: 3, massstab: 0.70, maxKante: 1340 }
  ];

  // SCHÄRFE (09.12.2026): Auf Computern (Gerätegruppen „pc“ und „stark“ der Leistungs-Zentrale) werden die Shader in
  // echten Gerätepixeln gerechnet (bis Pixelverhältnis 2) statt in einem verkleinerten Zwischenbild – das war das
  // „Pixelige“. Handys, Tablets und schwache PCs bleiben bei den Werten aus STUFEN. Wird ein Bild zu teuer
  // (über 20 ms), regelt die Hülle wie bisher von selbst herunter. Zum Vergleichen: ?l-voll=0 schaltet es ab.
  W.vollScharf = W.vollScharf || function () {
    var Lz = window.MUDE_LEISTUNG;
    if (!Lz || /[?&]l-voll=0\b/.test(window.location.search)) { return false; }
    return Lz.gruppe === "pc" || Lz.gruppe === "stark";      // gilt auch für Aufnahmen (dort ist die Gruppe fest „pc“)
  };

  // "#define"-Zeilen vor die Quelle setzen (die Szenen fragen mit #ifndef danach).
  // Namen mit SCHRITTE, LAGEN oder ANZAHL werden ganze Zahlen, alles andere Kommazahlen.
  W.mitStufen = function (quelle, stufen) {
    var kopf = "";
    Object.keys(stufen || {}).forEach(function (n) {
      var v = stufen[n];
      kopf += "#define " + n + " " + (/SCHRITTE$|LAGEN$|ANZAHL$/.test(n) ? String(Math.round(v)) : (+v).toFixed(4)) + "\n";
    });
    return kopf + quelle;
  };

  // Welche Stufen eine Quelle kennt, mit den Werten für dieses Gerät
  W.stufenFuer = function (quelle, eigene) {
    var q = W.STUFEN[W.stufe()], s = {};
    if (/\bSCHRITTE\b/.test(quelle)) { s.SCHRITTE = q.schritte; }
    if (/\bSCHRITT_K\b/.test(quelle)) { s.SCHRITT_K = q.k; }
    if (/\bSCHEIBE_LAGEN\b/.test(quelle)) { s.SCHEIBE_LAGEN = q.lagen; }
    Object.keys(eigene || {}).forEach(function (n) { s[n] = eigene[n]; });
    return s;
  };

  /* ------------------------------------------------------------------------
     Leuchtschein (Bloom). Das fertige Bild wird in ein Zwischenbild gezeichnet;
     seine hellen Stellen werden in drei Größen (1/4, 1/8, 1/16) weichgezeichnet
     und als Licht wieder addiert. Kostet fast nichts (wenige kleine Durchgänge).

     Zwei Kniffe:
       · Das Bild ist schon gestaucht (Tonwert 1 − exp(−Licht)). Vor dem
         Weichzeichnen wird das zurückgerechnet (−log(1 − c)), danach im
         Lichtraum addiert: c' = 1 − (1 − c)·exp(−Schein). So überstrahlt eine
         gleißende Stelle stärker als eine nur helle, und nichts schneidet ab.
       · Die Zwischenbilder haben 8 Bit. Gespeichert wird die Wurzel des
         Lichts – sonst zeigt der schwache Rand des Scheins Stufen.

     Dieselben Shader-Texte nutzt die Three.js-Hülle.
     ------------------------------------------------------------------------ */
  W.scheinGlsl = W.scheinGlsl || {
    hell: [
      "uniform sampler2D uT; uniform vec2 uPx; uniform float uSchwelle; varying vec2 vUv;",
      "vec3 lies(vec2 o){",
      "  vec3 c = texture2D(uT, vUv + uPx * o).rgb;",
      "  float l = max(c.r, max(c.g, c.b));",
      "  return -log(1. - min(c, vec3(.985))) * smoothstep(uSchwelle, uSchwelle + .35, l);",
      "}",
      "void main(){",
      "  vec3 s = (lies(vec2(-1., -1.)) + lies(vec2(1., -1.)) + lies(vec2(-1., 1.)) + lies(vec2(1., 1.))) * .25;",
      "  gl_FragColor = vec4(sqrt(s / 4.2), 1.);",
      "}"
    ].join("\n"),
    runter: [
      "uniform sampler2D uT; uniform vec2 uPx; varying vec2 vUv;",
      "vec3 lies(vec2 o){ vec3 e = texture2D(uT, vUv + uPx * o).rgb; return e * e; }",
      "void main(){",
      "  gl_FragColor = vec4(sqrt((lies(vec2(-.5, -.5)) + lies(vec2(.5, -.5)) + lies(vec2(-.5, .5)) + lies(vec2(.5, .5))) * .25), 1.);",
      "}"
    ].join("\n"),
    blur: [
      "uniform sampler2D uT; uniform vec2 uDir; varying vec2 vUv;",
      "vec3 lies(float o){ vec3 e = texture2D(uT, vUv + uDir * o).rgb; return e * e; }",
      "void main(){",
      "  vec3 s = lies(0.) * .2270270 + (lies(1.3846154) + lies(-1.3846154)) * .3162162 + (lies(3.2307692) + lies(-3.2307692)) * .0702703;",
      "  gl_FragColor = vec4(sqrt(s), 1.);",
      "}"
    ].join("\n"),
    misch: [
      "uniform sampler2D uT; uniform sampler2D uB1; uniform sampler2D uB2; uniform sampler2D uB3;",
      "uniform float uStaerke; uniform float uZeige; varying vec2 vUv;",
      "void main(){",
      "  vec4 c = texture2D(uT, vUv);",
      "  vec3 a = texture2D(uB1, vUv).rgb, b = texture2D(uB2, vUv).rgb, d = texture2D(uB3, vUv).rgb;",
      "  vec3 licht = (a * a * .45 + b * b * .33 + d * d * .22) * 4.2 * uStaerke;",
      "  gl_FragColor = vec4(1. - (1. - c.rgb) * exp(-licht), c.a) * uZeige;",
      "}"
    ].join("\n"),
    // Wie „misch“, aber das Szenenbild ist KLEINER als die Zeichenfläche und wird scharf hochgerechnet:
    // bikubisch (Catmull-Rom, mit 9 statt 16 Abrufen) und danach leicht nachgeschärft – begrenzt auf die
    // Helligkeiten der Nachbarschaft, damit keine hellen Säume entstehen. uPx = 1 / Größe des Szenenbilds.
    scharf: [
      "uniform sampler2D uT; uniform sampler2D uB1; uniform sampler2D uB2; uniform sampler2D uB3;",
      "uniform float uStaerke; uniform float uZeige; uniform vec2 uPx; uniform float uScharf; varying vec2 vUv;",
      "vec3 kubisch(vec2 uv){",
      "  vec2 p = uv / uPx - .5;",
      "  vec2 f = fract(p), i = floor(p) + .5;",
      "  vec2 w0 = f * (-.5 + f * (1. - .5 * f));",
      "  vec2 w1 = 1. + f * f * (-2.5 + 1.5 * f);",
      "  vec2 w2 = f * (.5 + f * (2. - 1.5 * f));",
      "  vec2 w3 = f * f * (-.5 + .5 * f);",
      "  vec2 w12 = w1 + w2;",
      "  vec2 t0 = (i - 1.) * uPx, t3 = (i + 2.) * uPx, t12 = (i + w2 / w12) * uPx;",
      "  vec3 c = (texture2D(uT, vec2(t0.x, t0.y)).rgb * w0.x + texture2D(uT, vec2(t12.x, t0.y)).rgb * w12.x + texture2D(uT, vec2(t3.x, t0.y)).rgb * w3.x) * w0.y",
      "         + (texture2D(uT, vec2(t0.x, t12.y)).rgb * w0.x + texture2D(uT, vec2(t12.x, t12.y)).rgb * w12.x + texture2D(uT, vec2(t3.x, t12.y)).rgb * w3.x) * w12.y",
      "         + (texture2D(uT, vec2(t0.x, t3.y)).rgb * w0.x + texture2D(uT, vec2(t12.x, t3.y)).rgb * w12.x + texture2D(uT, vec2(t3.x, t3.y)).rgb * w3.x) * w3.y;",
      "  return c;",
      "}",
      "void main(){",
      "  vec3 c = kubisch(vUv);",
      "  vec3 n1 = texture2D(uT, vUv + uPx * vec2(-.75, -.75)).rgb, n2 = texture2D(uT, vUv + uPx * vec2(.75, -.75)).rgb;",
      "  vec3 n3 = texture2D(uT, vUv + uPx * vec2(-.75, .75)).rgb, n4 = texture2D(uT, vUv + uPx * vec2(.75, .75)).rgb;",
      "  vec3 m0 = texture2D(uT, vUv).rgb;",
      "  vec3 mi = min(m0, min(min(n1, n2), min(n3, n4))), ma = max(m0, max(max(n1, n2), max(n3, n4)));",
      "  vec3 weich = (n1 + n2 + n3 + n4) * .25;",
      "  c = clamp(c + (c - weich) * uScharf, mi * .92, ma * 1.06 + .01);     // die Spanne der Nachbarschaft, mit etwas Luft: Sternpunkte bleiben hell",
      "  vec3 a = texture2D(uB1, vUv).rgb, b = texture2D(uB2, vUv).rgb, d = texture2D(uB3, vUv).rgb;",
      "  vec3 licht = (a * a * .45 + b * b * .33 + d * d * .22) * 4.2 * uStaerke;",
      "  gl_FragColor = vec4(1. - (1. - c) * exp(-licht), 1.) * uZeige;",
      "}"
    ].join("\n")
  };

  // Für reines WebGL. Voraussetzung: das Dreieck, das den Bildschirm füllt, liegt als
  // Attribut 0 an (so machen es diese Hülle und die Vorschau).
  //   var s = WeltraumShader.schein(gl);
  //   s.beginne(w, h);  … Szene zeichnen …  s.beende(staerke, schwelle);
  W.schein = function (gl) {
    var G = W.scheinGlsl;
    function prog(fs) {
      function sh(type, src) {
        var s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      }
      var p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }"));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, "precision highp float;\n" + fs));
      gl.bindAttribLocation(p, 0, "aPos");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        if (window.console) { console.warn("weltraum-shader (Leuchtschein): " + gl.getProgramInfoLog(p)); }
        return null;
      }
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
      return { p: p, u: u };
    }
    var P = { hell: prog(G.hell), runter: prog(G.runter), blur: prog(G.blur), misch: prog(G.misch), scharf: prog(G.scharf) };
    if (!P.hell || !P.runter || !P.blur || !P.misch) { return null; }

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
      return { t: t, f: f, w: w, h: h };
    }
    function weg(z) { if (z) { gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f); } }
    var S = null, A = [], B = [], bw = 0, bh = 0;
    function passe(w, h) {
      if (w === bw && h === bh) { return; }
      weg(S); A.forEach(weg); B.forEach(weg);
      bw = w; bh = h; A = []; B = [];
      S = ziel(w, h);
      for (var i = 0; i < 3; i++) {
        var k = 4 << i;
        var zw = Math.max(4, Math.round(w / k)), zh = Math.max(4, Math.round(h / k));
        A.push(ziel(zw, zh)); B.push(ziel(zw, zh));
      }
    }
    var ausW = 0, ausH = 0;      // Größe der Zeichenfläche, wenn sie größer ist als das Szenenbild (sonst 0)
    function lauf(pr, quelle, nach, setz) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, nach ? nach.f : null);
      gl.viewport(0, 0, nach ? nach.w : (ausW || bw), nach ? nach.h : (ausH || bh));
      gl.useProgram(pr.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, quelle.t);
      gl.uniform1i(pr.u.uT, 0);
      setz(pr.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return {
      // Vor dem Zeichnen der Szene: das Bild in das Zwischenbild lenken
      beginne: function (w, h) {
        passe(w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.f);
        gl.viewport(0, 0, w, h);
      },
      // Danach: Schein rechnen und alles zusammen auf das Canvas bringen.
      // breite/hoehe (optional) = Größe des Canvas, wenn es GRÖSSER ist als das Szenenbild: dann wird scharf
      // hochgerechnet (siehe scheinGlsl.scharf). staerke 0 = ohne Schein, nur hochrechnen.
      kannScharf: !!P.scharf,
      beende: function (staerke, schwelle, breite, hoehe) {
        var hoch = !!P.scharf && breite > 0 && hoehe > 0 && (breite > bw * 1.02 || hoehe > bh * 1.02);
        if (staerke > 0.001) {
          lauf(P.hell, S, A[0], function (u) { gl.uniform2f(u.uPx, 1 / bw, 1 / bh); gl.uniform1f(u.uSchwelle, schwelle); });
          for (var i = 0; i < 3; i++) {
            (function (a, b) {
              lauf(P.blur, a, b, function (u) { gl.uniform2f(u.uDir, 1 / a.w, 0); });
              lauf(P.blur, b, a, function (u) { gl.uniform2f(u.uDir, 0, 1 / a.h); });
            })(A[i], B[i]);
            if (i < 2) { (function (a) { lauf(P.runter, a, A[i + 1], function (u) { gl.uniform2f(u.uPx, 1 / a.w, 1 / a.h); }); })(A[i]); }
          }
        }
        ausW = breite > 0 ? breite : 0; ausH = hoehe > 0 ? hoehe : 0;
        lauf(hoch ? P.scharf : P.misch, S, null, function (u) {
          for (var j = 0; j < 3; j++) {
            gl.activeTexture(gl.TEXTURE1 + j);
            gl.bindTexture(gl.TEXTURE_2D, A[j].t);
            gl.uniform1i(u["uB" + (j + 1)], j + 1);
          }
          gl.uniform1f(u.uStaerke, staerke > 0.001 ? staerke : 0);
          gl.uniform1f(u.uZeige, 1);
          if (hoch) {
            gl.uniform2f(u.uPx, 1 / bw, 1 / bh);
            // je stärker vergrößert wird, desto mehr nachschärfen (1,2-fach: 0,35 … 2-fach und mehr: 0,8)
            gl.uniform1f(u.uScharf, Math.max(0.35, Math.min(0.8, 0.35 + (breite / bw - 1.2) * 0.56)));
          }
        });
        ausW = ausH = 0;
      },
      frei: function () { weg(S); A.forEach(weg); B.forEach(weg); S = null; A = []; B = []; bw = bh = 0; }
    };
  };

  /* ------------------------------------------------------------------------
     Himmelsfoto: sechs Würfelbilder (aus scripts/himmel.py) für den Baustein
     himmelbild.glsl laden. basis = Pfad ohne Endung, geladen werden
     basis-px.jpg, -nx, -py, -ny, -pz, -nz. Bis sie da sind (oder ohne basis)
     ist die Textur ein schwarzer Punkt – die Szene zeigt dann ihren errechneten
     Himmel. fertig(true/false) meldet, ob es geklappt hat.
     ------------------------------------------------------------------------ */
  W.himmelLaden = function (gl, basis, fertig) {
    var Z = gl.TEXTURE_CUBE_MAP, tex = gl.createTexture(), bilder = [], da = 0, gemeldet = false, i;
    gl.bindTexture(Z, tex);
    for (i = 0; i < 6; i++) {
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    }
    gl.texParameteri(Z, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(Z, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(Z, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(Z, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    function melde(ok) { if (!gemeldet) { gemeldet = true; if (fertig) { fertig(ok); } } }
    function hoch() {
      gl.bindTexture(Z, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      for (var k = 0; k < 6; k++) {
        gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bilder[k]);
      }
      var n = bilder[0].width;
      if ((n & (n - 1)) === 0) {
        // Verkleinerte Stufen: ohne sie flimmert der Himmel, wo eine Linse ihn zusammendrückt
        gl.generateMipmap(Z);
        gl.texParameteri(Z, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      melde(true);
    }
    if (basis) {
      ["px", "nx", "py", "ny", "pz", "nz"].forEach(function (n, k) {
        var im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = function () { da++; if (da === 6 && !gemeldet) { hoch(); } };
        im.onerror = function () { melde(false); };
        im.src = basis + "-" + n + ".jpg";
        bilder[k] = im;
      });
    }
    return tex;
  };

  /* ------------------------------------------------------------------------ */

  W.webgl = function (canvas, opt) {
    opt = opt || {};
    var aus = opt.wennAus || function () {};
    var vorg = opt.vorgaben || W.vorgaben[opt.name] || {};
    var quelle = opt.quelle || W.quellen[opt.name];
    if (!canvas || !quelle) { aus("quelle"); return null; }

    var q = W.STUFEN[W.stufe()];
    var stufen = W.stufenFuer(quelle, opt.stufen);
    // Leistungs-Zentrale (js/leistung.js): Faktor auf die Auflösung (Einstellung „shader“, Regler-Stufe)
    var Lz = window.MUDE_LEISTUNG;
    var basisMass = opt.massstab || q.massstab, basisKante = opt.maxKante || q.maxKante;
    var sf = Lz ? Lz.shader() : 1;
    var voll = W.vollScharf() && !opt.klein;
    if (voll) {
      // volle Schärfe: so viele Pixel wie der Bildschirm hat (das Canvas misst in CSS-Pixeln, darum × Pixelverhältnis)
      basisMass = Math.min(window.devicePixelRatio || 1, 2);
      basisKante = 4096;
      sf = Math.min(1, sf);
    }
    var maxMassstab = basisMass * sf;
    var minMassstab = (opt.minMassstab || 0.26) * Math.min(1, sf);
    var maxKante = basisKante * sf;
    var ziel = opt.zielMs || [6, 20];        // unter 6 ms: Auflösung rauf, über 20 ms: runter

    var gl = null;
    try {
      // WebGL 2, wo es geht (die Shader bleiben dieselben): nur dort werden die verkleinerten Stufen des
      // Himmelsfotos über die Würfelkanten hinweg geglättet; mit WebGL 1 kann dort eine feine Naht stehen.
      // behalten: true = das letzte Bild bleibt stehen (preserveDrawingBuffer) – nur nötig, wenn die
      // Seite es mit drawImage abgreift (die Multiversum-Karte für ihren Spiegelbruch)
      var wie = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance",
        preserveDrawingBuffer: !!opt.behalten };
      gl = canvas.getContext("webgl2", wie) || canvas.getContext("webgl", wie);
    } catch (e) { gl = null; }
    if (!gl) { aus("webgl"); return null; }
    if (Lz && Lz.meldeGl) { Lz.meldeGl(gl); }
    var prec = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!prec || prec.precision <= 0) { aus("highp"); return null; }

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var einblenden = opt.einblenden !== false;
    if (einblenden) { canvas.style.opacity = "0"; }

    function shader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }
    var vs = shader(gl.VERTEX_SHADER, "attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }");
    var fs = shader(gl.FRAGMENT_SHADER, W.mitStufen(quelle, stufen));
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.linkProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    var U = {}, werte = {};
    // Volle Schärfe startet vorsichtig (drei Viertel) und springt nach der ersten Messung auf das, was die Grafikkarte schafft
    var massstab = voll ? Math.min(maxMassstab, 0.75 * sf) : maxMassstab, Wd = 0, Hd = 0, brennweite = 2;
    var zeit = 0, last = 0, dirty = true, visible = false, running = false, lost = false, gestoppt = false;
    var probeT = voll ? 1.7 : 1.5, proben = 0, skip = false, px = new Uint8Array(4);
    var halbeRate = opt.halbeRate != null ? opt.halbeRate : W.stufe() < 2;
    var sch = opt.schein != null ? (typeof opt.schein === "number" ? [opt.schein, 0.55] : opt.schein) : (vorg.schein || [0, 0.55]);
    var scheinWunsch = sch;
    if (Lz && !Lz.schein()) { sch = [0, sch[1]]; }
    var schein = null;
    // Himmelsfoto: ein Pfad oder drei Pfade [schwach, mittel, stark] – je nach Gerät die kleineren Bilder
    var himmelPfad = opt.himmel instanceof Array ? opt.himmel[Math.min(W.stufe(), opt.himmel.length - 1)] : (opt.himmel || "");
    var himmelTex = null, himmelDa = 0, himmelGeladen = false;

    var h = {
      gl: gl, kosten: 0, bereit: false,
      // Zahl -> float, Feld mit 2/3/4 Zahlen -> vec2/vec3/vec4. Unbekannte Namen werden still übergangen.
      setze: function (name, v) { werte[name] = v; },
      // k = WeltraumShader.kamera(…); mitte = [x, y] verschiebt das Motiv (in halben Bildhöhen)
      kamera: function (k, brennw, mitte) {
        brennweite = brennw || brennweite;
        werte.uCamP = k.p; werte.uCamR = k.r; werte.uCamU = k.u; werte.uCamF = k.f;
        werte.uFocal = brennweite;
        werte.uCenter = mitte || [0, 0];
      },
      // Leuchtschein zur Laufzeit ändern (0 = aus)
      schein: function (staerke, schwelle) { sch = [staerke, schwelle != null ? schwelle : sch[1]]; scheinWunsch = sch; dirty = true; },
      neu: function () { dirty = true; start(); },
      massstab: function () { return massstab; },
      // Für Prüfungen: [Breite, Höhe] des gerechneten Bilds und der Fläche auf dem Bildschirm (Geräte-Pixel)
      pixel: function () {
        var r = canvas.getBoundingClientRect(), d = window.devicePixelRatio || 1;
        return [Wd, Hd, Math.round(r.width * d), Math.round(r.height * d), canvas.width, canvas.height];
      },
      stopp: function () { gestoppt = true; }
    };

    // Vorgaben aus der Szene (die Startwerte der Regler) und die Kamera aus @kamera
    Object.keys(vorg.uniforms || {}).forEach(function (name) { werte[name] = vorg.uniforms[name]; });
    Object.keys(opt.uniforms || {}).forEach(function (name) { werte[name] = opt.uniforms[name]; });
    werte.uShow = 1;
    var kam = vorg.kamera || [10, 0.2, 0.6, 2];

    // Volle Schärfe: Das Canvas hat so viele Pixel wie der Bildschirm (bis Pixelverhältnis 2). Die Szene wird in ein
    // Zwischenbild gerechnet, so groß wie die Grafikkarte es schafft (Wd × Hd, geregelt), und beim letzten Durchgang
    // scharf auf das Canvas hochgerechnet. Ohne volle Schärfe wie früher: Canvas = Szenenbild, der Browser zieht es groß.
    var Wa = 0, Ha = 0;          // Größe des Canvas (nur bei voller Schärfe von Wd × Hd verschieden)
    function resize() {
      var cw = canvas.clientWidth || window.innerWidth, ch = canvas.clientHeight || window.innerHeight;
      var k = Math.min(massstab, maxKante / Math.max(cw, ch));
      var w = Math.max(64, Math.round(cw * k)), hh = Math.max(64, Math.round(ch * k));
      if (voll) {
        var ka = Math.min(basisMass, 4096 / Math.max(cw, ch));
        var wa = Math.max(64, Math.round(cw * ka)), ha = Math.max(64, Math.round(ch * ka));
        if (wa !== Wa || ha !== Ha) { Wa = wa; Ha = ha; canvas.width = wa; canvas.height = ha; }
        Wd = Math.min(w, wa); Hd = Math.min(hh, ha);
        return;
      }
      if (w === Wd && hh === Hd) { return; }
      Wd = w; Hd = hh;
      canvas.width = w;
      canvas.height = hh;
    }

    function draw(dt) {
      resize();
      h.kamera(W.kamera(kam[0], kam[1], kam[2], 0), kam[3]);     // Vorgabe; opt.bild darf alles überschreiben
      if (opt.bild) { opt.bild(h, { zeit: zeit, dt: dt, breite: Wd, hoehe: Hd, seite: Wd / Hd, ruhig: reduced }); }
      werte.uRes = [Wd, Hd];
      werte.uTime = zeit * (opt.tempo || 1);      // tempo: die Uhr im Shader läuft schneller (Scheibe, Planeten)
      werte.uPix = 2 / Math.max(1, Hd) / brennweite;
      if (himmelGeladen && himmelDa < 1) {                       // Foto weich über den errechneten Himmel blenden
        himmelDa = reduced ? 1 : Math.min(1, himmelDa + dt / 1.2);
      }
      werte.uHimmelDa = himmelDa * himmelDa * (3 - 2 * himmelDa);
      var mitSchein = sch[0] > 0.001 || voll;       // volle Schärfe braucht das Zwischenbild immer (zum Hochrechnen)
      if (mitSchein && !schein) {
        schein = W.schein(gl);
        if (!schein || (voll && !schein.kannScharf)) {
          // kein Zwischenbild möglich: wie früher direkt aufs Canvas (das dann so groß ist wie das Szenenbild)
          if (!schein) { sch = [0, sch[1]]; }
          if (voll) { voll = false; Wd = Hd = 0; massstab = Math.min(massstab, 1); maxMassstab = Math.min(maxMassstab, 1); resize(); }
          mitSchein = sch[0] > 0.001 && !!schein;
        }
      }
      if (mitSchein) { schein.beginne(Wd, Hd); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, Wd, Hd); }
      gl.useProgram(prog);
      if (himmelTex) {
        // Einheit 5: die Einheiten 0–3 braucht der Leuchtschein für seine Zwischenbilder
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, himmelTex);
        gl.uniform1i(U.uHimmel, 5);
        gl.activeTexture(gl.TEXTURE0);
      }
      for (var name in werte) {
        var u = U[name], v = werte[name];
        if (!u) { continue; }
        if (typeof v === "number") { gl.uniform1f(u, v); }
        else if (v.length === 2) { gl.uniform2fv(u, v); }
        else if (v.length === 3) { gl.uniform3fv(u, v); }
        else { gl.uniform4fv(u, v); }
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (mitSchein) { schein.beende(sch[0], sch[1], voll ? Wa : 0, voll ? Ha : 0); }
      if (!h.bereit) {
        h.bereit = true;
        if (einblenden) {
          if (!reduced) { canvas.style.transition = "opacity 1.2s ease"; }
          canvas.style.opacity = "1";
        }
        if (opt.wennBereit) { opt.wennBereit(h); }
      }
    }

    function frame(now) {
      if (!visible || document.hidden || lost || gestoppt) { running = false; return; }
      window.requestAnimationFrame(frame);
      var dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (reduced) {
        if (!dirty) { return; }
      } else {
        zeit += dt;
        if (halbeRate) { skip = !skip; if (skip && !dirty) { return; } }   // schwächere Geräte: jedes zweite Bild
      }
      dirty = false;
      probeT += dt;
      if (probeT > 2.5 && !reduced) {
        // Ein Bild stoppen: readPixels wartet, bis die Grafikkarte wirklich fertig ist.
        probeT = 0;
        var t0 = performance.now();
        draw(dt);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        h.kosten = performance.now() - t0;
        if (voll) {
          // Volle Schärfe: nicht in kleinen Schritten tasten, sondern gleich auf die Auflösung gehen, die ein Bild in rund
          // 12 ms schafft (die Rechenzeit wächst mit der Zahl der Pixel, also mit dem Quadrat des Maßstabs).
          // Zwischen 8 und 20 ms bleibt alles, wie es ist. Die ersten Messungen kommen dichter hintereinander.
          if (h.kosten > ziel[1] || (h.kosten < 8 && massstab < maxMassstab)) {
            var f = Math.max(0.6, Math.min(1.5, Math.sqrt(12 / Math.max(1.5, h.kosten))));
            var neu = Math.max(minMassstab, Math.min(maxMassstab, massstab * f));
            if (Math.abs(neu - massstab) > 0.015) { massstab = neu; dirty = true; }
          }
          if (++proben < 4) { probeT = 1.5; }
        }
        else if (h.kosten > ziel[1] && massstab > minMassstab) { massstab = Math.max(minMassstab, massstab * 0.8); dirty = true; }
        else if (h.kosten < ziel[0] && massstab < maxMassstab) { massstab = Math.min(maxMassstab, massstab * 1.12); dirty = true; }
        return;
      }
      draw(dt);
    }
    var uebersetzt = false;
    function start() {
      if (running || lost || gestoppt || !visible || !uebersetzt) { return; }
      running = true;
      last = performance.now();
      window.requestAnimationFrame(frame);
    }

    // Übersetzen abwarten, ohne die Seite anzuhalten. Mit der Erweiterung
    // KHR_parallel_shader_compile kann man fragen, ob der Treiber fertig ist; ohne sie
    // blockiert die erste Abfrage (dann eben wie früher).
    var t0 = performance.now();
    var par = gl.getExtension("KHR_parallel_shader_compile");
    function fertig() {
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        if (window.console) { console.warn("weltraum-shader: " + (gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog))); }
        aus("shader");
        return;
      }
      h.uebersetzMs = Math.round(performance.now() - t0);
      var n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(prog, i); U[info.name] = gl.getUniformLocation(prog, info.name); }
      if (U.uHimmel) {
        himmelTex = W.himmelLaden(gl, himmelPfad, function (ok) {
          if (!ok) { if (window.console) { console.warn("weltraum-shader: Himmelsfoto nicht ladbar (" + himmelPfad + ") – es bleibt beim errechneten Himmel"); } return; }
          himmelGeladen = true;
          dirty = true;
          start();
        });
        gl.useProgram(prog);
      }
      uebersetzt = true;
      dirty = true;
      waermen();
      start();
    }

    // Die Grafikkarte übersetzt den Shader (unter Windows oft Sekunden) erst beim ERSTEN Zeichnen – sonst passiert
    // das mitten im Scrollen. Darum einmal winzig (1 × 1 Pixel) zeichnen, solange noch nichts zu sehen ist.
    var warm = false;
    function waermen() {
      if (warm || lost || gestoppt) { return; }
      warm = true;
      try {
        gl.useProgram(prog);
        if (himmelTex) {
          gl.activeTexture(gl.TEXTURE5);
          gl.bindTexture(gl.TEXTURE_CUBE_MAP, himmelTex);
          gl.uniform1i(U.uHimmel, 5);
          gl.activeTexture(gl.TEXTURE0);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, 1, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } catch (e) { /* egal */ }
    }
    (function warte() {
      if (lost || gestoppt) { return; }
      if (!par || gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) { fertig(); }
      else { window.setTimeout(warte, 50); }
    })();

    var wache = opt.sichtbarIn || canvas;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) { dirty = true; start(); }
      }, { rootMargin: "80px 0px" }).observe(wache);
    } else {
      visible = true;
      start();
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { dirty = true; start(); } });
    window.addEventListener("resize", function () { dirty = true; start(); });
    window.addEventListener("scroll", function () { if (reduced) { dirty = true; start(); } }, { passive: true });
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      lost = true;
      aus("kontext");
    });
    // Der Regler (js/leistung.js) hat die Stufe gewechselt oder eine Einstellung ist neu: Auflösung und Leuchtschein anpassen
    if (Lz) {
      Lz.onAenderung(function () {
        sf = voll ? Math.min(1, Lz.shader()) : Lz.shader();
        maxMassstab = basisMass * sf;
        maxKante = basisKante * sf;
        minMassstab = (opt.minMassstab || 0.26) * Math.min(1, sf);
        if (massstab > maxMassstab) { massstab = maxMassstab; }
        proben = 0;                                  // neu einmessen
        sch = Lz.schein() ? scheinWunsch : [0, scheinWunsch[1]];
        dirty = true;
        start();
      });
    }
    (W.alle = W.alle || []).push(h);       // alle laufenden Hüllen (für das Schärfe-Prüfskript)
    return h;
  };
})(window.WeltraumShader = window.WeltraumShader || {});
