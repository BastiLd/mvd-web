/* ==========================================================================
   weltraum-shader – Hülle für Three.js (geprüft mit r160)

   Rechnet den Shader in ein kleineres Zwischenbild (WebGLRenderTarget) und legt
   es als Fläche ganz hinten in eine bestehende Szene – hinter alles, was die
   Szene sonst zeigt (Partikel, Modelle, Lichtstreifen).

   Fest eingebaut, woran so etwas sonst scheitert:
     · vormultipliziertes Alpha (der Shader gibt Farbe·uShow aus, die Fläche
       mischt mit premultipliedAlpha) – sonst dunkle Ränder beim Einblenden
     · Tiefe am hinteren Rand (z = 0.9999 im Clip-Raum, depthWrite aus) –
       sonst verdeckt die Fläche die Szene
     · renderOrder (Vorgabe -2) – sonst hängt die Reihenfolge vom Zufall ab
     · Übersetzen im Hintergrund (renderer.compileAsync, ab r158): die Szene
       läuft weiter, die Fläche blendet ein, sobald der Shader fertig ist
     · Leuchtschein (Bloom) mit denselben Shader-Texten wie die WebGL-Hülle

   Benutzung:

     var h = WeltraumShader.three(THREE, renderer, scene, {
       name: "mein-loch",
       himmel: ["bilder/himmel/milchstrasse-512", "bilder/himmel/milchstrasse-1024", "bilder/himmel/milchstrasse-1024"]
     });                                          // himmel: nur für Szenen mit himmelbild.glsl; weglassen = errechneter Himmel
     if (h) {
       h.groesse(breite, hoehe);                  // bei jedem Resize (Geräte-Pixel)
       // in der Bildschleife, VOR renderer.render(scene, camera):
       h.kamera(WeltraumShader.kamera(30, 0.1, winkel, camera.rotation.z), 1 / Math.tan(camera.fov * Math.PI / 360));
       h.setze("uDisc", 2.6);
       h.zeige(1);                                // 0…1 einblenden
       h.zeichne(dt, zeit);
     }

   Läuft allein; ist webgl-huelle.js auch geladen, teilen sich beide
   WeltraumShader.kamera/.stufe/.STUFEN und die Shader-Texte des Leuchtscheins.
   ========================================================================== */
(function (W) {
  "use strict";

  W.quellen = W.quellen || {};
  W.vorgaben = W.vorgaben || {};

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
  W.stufe = W.stufe || function () {
    var cores = navigator.hardwareConcurrency || 4;
    var mem = navigator.deviceMemory || 4;
    var small = Math.min(window.innerWidth, window.innerHeight) < 560;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (cores >= 8 && mem >= 8 && !small && !coarse) { return 2; }
    if (cores >= 4 && mem >= 4 && !small) { return 1; }
    return 0;
  };
  W.STUFEN = W.STUFEN || [
    { schritte: 120, k: 0.125, lagen: 1, massstab: 0.70, maxKante: 600 },
    { schritte: 170, k: 0.095, lagen: 3, massstab: 0.62, maxKante: 1000 },
    { schritte: 230, k: 0.075, lagen: 3, massstab: 0.70, maxKante: 1340 }
  ];
  W.mitStufen = W.mitStufen || function (quelle, stufen) {
    var kopf = "";
    Object.keys(stufen || {}).forEach(function (n) {
      var v = stufen[n];
      kopf += "#define " + n + " " + (/SCHRITTE$|LAGEN$|ANZAHL$/.test(n) ? String(Math.round(v)) : (+v).toFixed(4)) + "\n";
    });
    return kopf + quelle;
  };
  W.stufenFuer = W.stufenFuer || function (quelle, eigene) {
    var q = W.STUFEN[W.stufe()], s = {};
    if (/\bSCHRITTE\b/.test(quelle)) { s.SCHRITTE = q.schritte; }
    if (/\bSCHRITT_K\b/.test(quelle)) { s.SCHRITT_K = q.k; }
    if (/\bSCHEIBE_LAGEN\b/.test(quelle)) { s.SCHEIBE_LAGEN = q.lagen; }
    Object.keys(eigene || {}).forEach(function (n) { s[n] = eigene[n]; });
    return s;
  };

  // Leuchtschein: dieselben Texte wie in webgl-huelle.js (dort erklärt)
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
    ].join("\n")
  };

  W.three = function (THREE, renderer, scene, opt) {
    opt = opt || {};
    var vorg = opt.vorgaben || W.vorgaben[opt.name] || {};
    var quelle = opt.quelle || W.quellen[opt.name];
    if (!THREE || !renderer || !quelle) { return null; }
    var gl = renderer.getContext();
    var prec = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!prec || prec.precision <= 0) { return null; }

    var q = W.STUFEN[W.stufe()];
    var stufen = W.stufenFuer(quelle, opt.stufen);
    // Leistungs-Zentrale (js/leistung.js): Faktor auf die Auflösung (Einstellung „shader“, Regler-Stufe) und Leuchtschein an/aus
    var Lz = window.MUDE_LEISTUNG, sf = Lz ? Lz.shader() : 1;
    // SCHÄRFE (09.12.2026, siehe js/webgl-huelle.js → W.vollScharf): auf Computern in voller Auflösung rechnen.
    // groesse() bekommt hier schon Geräte-Pixel, darum ist der Maßstab 1 (begrenzt auf Pixelverhältnis 2).
    var voll = W.vollScharf && W.vollScharf() && !opt.klein;
    if (voll) {
      sf = Math.min(1, sf);
      opt = Object.assign({}, opt, { massstab: Math.min(1, 2 / (window.devicePixelRatio || 1)), maxKante: 4096 });
    }
    var maxMassstab = (opt.massstab || q.massstab) * sf;
    var minAnteil = opt.minAnteil || 0.4;        // unter diesen Anteil von maxMassstab regelt die Hülle nicht
    var maxKante = (opt.maxKante || q.maxKante) * sf;
    var ziel = opt.zielMs || [5, 18];
    var sch = opt.schein != null ? (typeof opt.schein === "number" ? [opt.schein, 0.55] : opt.schein) : (vorg.schein || [0, 0.55]);
    if (Lz && !Lz.schein()) { sch = [0, sch[1]]; }

    // Uniforms aus der Quelle ablesen und passend anlegen
    var uniforms = {};
    var re = /uniform\s+(float|vec2|vec3|vec4)\s+([^;]+);/g, m;
    while ((m = re.exec(quelle))) {
      m[2].split(",").forEach(function (name) {
        name = name.trim();
        uniforms[name] = { value: m[1] === "float" ? 0 : m[1] === "vec2" ? new THREE.Vector2() : m[1] === "vec3" ? new THREE.Vector3() : new THREE.Vector4() };
      });
    }

    // Himmelsfoto (sechs Würfelbilder aus scripts/himmel.py) für den Baustein himmelbild.glsl.
    // opt.himmel = Pfad ohne "-px.jpg" oder drei Pfade [schwach, mittel, stark].
    var himmelGeladen = false, himmelDa = 0;
    if (/samplerCube\s+uHimmel\b/.test(quelle)) {
      var hp = opt.himmel instanceof Array ? opt.himmel[Math.min(W.stufe(), opt.himmel.length - 1)] : (opt.himmel || "");
      var wuerfel;
      if (hp) {
        wuerfel = new THREE.CubeTextureLoader().load(
          ["px", "nx", "py", "ny", "pz", "nz"].map(function (n) { return hp + "-" + n + ".jpg"; }),
          function () { himmelGeladen = true; },
          undefined,
          function () { if (window.console) { console.warn("weltraum-shader: Himmelsfoto nicht ladbar (" + hp + ") – es bleibt beim errechneten Himmel"); } }
        );
      } else {
        wuerfel = new THREE.CubeTexture();
      }
      // Die Bilder enthalten schon unsere eigene Kodierung – Three.js darf sie nicht als sRGB umrechnen.
      if (THREE.NoColorSpace !== undefined) { wuerfel.colorSpace = THREE.NoColorSpace; }
      uniforms.uHimmel = { value: wuerfel };
    }

    function neuesZiel() {
      return new THREE.WebGLRenderTarget(4, 4, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        depthBuffer: false, stencilBuffer: false
      });
    }
    var VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
    function durchgang(fs, u) {
      return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
    }

    var rt = neuesZiel();
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: W.mitStufen(quelle, stufen),
      depthTest: false,
      depthWrite: false
    });
    var geo = new THREE.PlaneGeometry(2, 2);
    var innen = new THREE.Scene();
    var netz = new THREE.Mesh(geo, mat);
    netz.frustumCulled = false;
    innen.add(netz);
    var innenKam = new THREE.Camera();

    // Leuchtschein: drei Größen, je zwei Zwischenbilder
    var A = [neuesZiel(), neuesZiel(), neuesZiel()], B = [neuesZiel(), neuesZiel(), neuesZiel()];
    var G = W.scheinGlsl;
    var mHell = durchgang(G.hell, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uSchwelle: { value: 0.55 } });
    var mRunter = durchgang(G.runter, { uT: { value: null }, uPx: { value: new THREE.Vector2() } });
    var mBlur = durchgang(G.blur, { uT: { value: null }, uDir: { value: new THREE.Vector2() } });

    // Das fertige Bild (samt Schein) als Fläche ganz hinten in der Szene
    var flaecheMat = new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: rt.texture }, uB1: { value: A[0].texture }, uB2: { value: A[1].texture }, uB3: { value: A[2].texture },
        uStaerke: { value: 0 }, uZeige: { value: 1 }
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, .9999, 1.); }",
      fragmentShader: G.misch,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false
    });
    var flaeche = new THREE.Mesh(geo, flaecheMat);
    flaeche.frustumCulled = false;
    flaeche.renderOrder = opt.renderOrder != null ? opt.renderOrder : -2;
    flaeche.visible = false;
    if (scene) { scene.add(flaeche); }

    var rw = 0, rh = 0, lw = 0, lh = 0, anteil = voll ? 0.75 : 1, probeT = 1, proben = 0, px = new Uint8Array(4), brennweite = 2, zeit = 0;
    var gewollt = 1, ein = 0;

    function lauf(material, quellTex, nach) {
      material.uniforms.uT.value = quellTex;
      netz.material = material;
      renderer.setRenderTarget(nach);
      renderer.render(innen, innenKam);
    }

    var h = {
      flaeche: flaeche, material: mat, ziel: rt, kosten: 0, bereit: false,
      setze: function (name, v) {
        var u = uniforms[name];
        if (!u) { return; }
        if (typeof v === "number") { u.value = v; } else { u.value.fromArray(v); }
      },
      kamera: function (k, brennw, mitte) {
        brennweite = brennw || brennweite;
        h.setze("uCamP", k.p); h.setze("uCamR", k.r); h.setze("uCamU", k.u); h.setze("uCamF", k.f);
        h.setze("uFocal", brennweite);
        h.setze("uPix", 2 / Math.max(1, rh) / brennweite);
        h.setze("uCenter", mitte || [0, 0]);
      },
      // Größe der Zeichenfläche (in Geräte-Pixeln); das Zwischenbild wird kleiner angelegt
      groesse: function (w, hh) {
        lw = w; lh = hh;
        var k = Math.min(maxMassstab, maxKante / Math.max(w, hh)) * anteil;
        var nw = Math.max(64, Math.round(w * k)), nh = Math.max(64, Math.round(hh * k));
        if (nw === rw && nh === rh) { return; }
        rw = nw; rh = nh;
        rt.setSize(nw, nh);
        for (var i = 0; i < 3; i++) {
          var t = 4 << i, zw = Math.max(4, Math.round(nw / t)), zh = Math.max(4, Math.round(nh / t));
          A[i].setSize(zw, zh); B[i].setSize(zw, zh);
        }
        h.setze("uRes", [nw, nh]);
        h.setze("uPix", 2 / nh / brennweite);
      },
      // Für Prüfungen: [Breite, Höhe] des gerechneten Zwischenbilds und der Zeichenfläche (Geräte-Pixel)
      pixel: function () { return [rw, rh, lw, lh]; },
      // 0…1 ein- und ausblenden (zusätzlich blendet die Fläche nach dem Übersetzen von selbst weich ein)
      zeige: function (a) { gewollt = a; },
      // Leuchtschein zur Laufzeit ändern (0 = aus)
      schein: function (staerke, schwelle) { sch = [staerke, schwelle != null ? schwelle : sch[1]]; },
      // Einmal je Bild, bevor die eigentliche Szene gerendert wird. zeit weglassen = selbst mitzählen.
      zeichne: function (dt, t) {
        if (!h.bereit) { return; }
        ein = Math.min(1, ein + dt / 1.2);
        var a = gewollt * ein * ein * (3 - 2 * ein);
        flaecheMat.uniforms.uZeige.value = a;
        flaeche.visible = a > 0.001;
        if (!flaeche.visible) { return; }
        if (!rw) { var s = renderer.getDrawingBufferSize(new THREE.Vector2()); h.groesse(s.x, s.y); }
        zeit = t != null ? t : zeit + dt;
        h.setze("uTime", zeit);
        if (himmelGeladen && himmelDa < 1) { himmelDa = Math.min(1, himmelDa + dt / 1.2); }   // Foto weich einblenden
        h.setze("uHimmelDa", himmelDa * himmelDa * (3 - 2 * himmelDa));
        probeT += dt;
        var t0 = probeT > 2 ? performance.now() : 0;
        var alt = renderer.getRenderTarget();
        netz.material = mat;
        renderer.setRenderTarget(rt);
        renderer.render(innen, innenKam);
        if (t0) {
          // Rechenzeit eines Bildes stoppen und die Auflösung danach regeln
          probeT = 0;
          renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px);
          h.kosten = performance.now() - t0;
          if (voll) {
            // volle Schärfe (wie in js/webgl-huelle.js): gleich auf die Auflösung springen, die ein Bild in rund 11 ms schafft
            if (h.kosten > ziel[1] || (h.kosten < 7 && anteil < 1)) {
              var f = Math.max(0.6, Math.min(1.5, Math.sqrt(11 / Math.max(1.5, h.kosten))));
              var neu = Math.max(minAnteil, Math.min(1, anteil * f));
              if (Math.abs(neu - anteil) > 0.015) { anteil = neu; h.groesse(lw, lh); }
            }
            if (++proben < 4) { probeT = 1; }
          }
          else if (h.kosten > ziel[1] && anteil > minAnteil) { anteil = Math.max(minAnteil, anteil * 0.8); h.groesse(lw, lh); }
          else if (h.kosten < ziel[0] && anteil < 1) { anteil = Math.min(1, anteil * 1.12); h.groesse(lw, lh); }
        }
        flaecheMat.uniforms.uStaerke.value = sch[0];
        if (sch[0] > 0.001) {
          mHell.uniforms.uPx.value.set(1 / rw, 1 / rh);
          mHell.uniforms.uSchwelle.value = sch[1];
          lauf(mHell, rt.texture, A[0]);
          for (var i = 0; i < 3; i++) {
            mBlur.uniforms.uDir.value.set(1 / A[i].width, 0);
            lauf(mBlur, A[i].texture, B[i]);
            mBlur.uniforms.uDir.value.set(0, 1 / A[i].height);
            lauf(mBlur, B[i].texture, A[i]);
            if (i < 2) {
              mRunter.uniforms.uPx.value.set(1 / A[i].width, 1 / A[i].height);
              lauf(mRunter, A[i].texture, A[i + 1]);
            }
          }
        }
        netz.material = mat;
        renderer.setRenderTarget(alt);
      },
      entferne: function () {
        if (flaeche.parent) { flaeche.parent.remove(flaeche); }
        rt.dispose(); mat.dispose(); flaecheMat.dispose(); geo.dispose();
        A.concat(B).forEach(function (z) { z.dispose(); });
        mHell.dispose(); mRunter.dispose(); mBlur.dispose();
      }
    };

    Object.keys(vorg.uniforms || {}).forEach(function (name) { h.setze(name, vorg.uniforms[name]); });
    Object.keys(opt.uniforms || {}).forEach(function (name) { h.setze(name, opt.uniforms[name]); });
    h.setze("uShow", 1);
    var kam = vorg.kamera || [10, 0.2, 0.6, 2];
    h.kamera(W.kamera(kam[0], kam[1], kam[2], 0), kam[3]);

    // Übersetzen, ohne die Szene anzuhalten (unter Windows dauert das beim ersten Mal Sekunden)
    var t0 = performance.now();
    // Die Grafikkarte übersetzt den Shader (3,7–4,3 Sekunden Hänger beim ersten Sichtbarwerden des Schwarzen Lochs, gemessen
    // 07.12.2026) erst beim ERSTEN Zeichnen – compileAsync allein reicht nicht. Darum jeder Durchgang einmal winzig
    // (4 × 4 Pixel) in zwei Wegwerf-Ziele zeichnen, solange noch nichts zu sehen ist.
    function waermen() {
      var wa = null, wb = null, alt = renderer.getRenderTarget();
      try {
        wa = new THREE.WebGLRenderTarget(4, 4);
        wb = new THREE.WebGLRenderTarget(4, 4);
        netz.material = mat;
        renderer.setRenderTarget(wa);
        renderer.render(innen, innenKam);
        lauf(mHell, wa.texture, wb);
        lauf(mBlur, wb.texture, wa);
        lauf(mRunter, wa.texture, wb);
      } catch (e) { /* egal – dann eben beim ersten Zeigen */ }
      netz.material = mat;
      renderer.setRenderTarget(alt);
      if (wa) { wa.dispose(); }
      if (wb) { wb.dispose(); }
    }
    function fertig() {
      h.uebersetzMs = Math.round(performance.now() - t0);
      h.bereit = true;
      waermen();
      if (opt.wennBereit) { opt.wennBereit(h); }
    }
    if (renderer.compileAsync) {
      // Three.js baut je nach Ziel eine andere Fassung des Shaders (Bildschirm oder Zwischenbild). Gezeichnet wird ins
      // Zwischenbild rt – also muss es beim Übersetzen eingestellt sein. Sonst wird hier die falsche Fassung im Hintergrund
      // übersetzt und die richtige erst beim Zeichnen: Die Seite stand dann beim ersten Besuch über 5 Sekunden still (25.12.2026).
      var zielVorher = renderer.getRenderTarget(), versprechen;
      renderer.setRenderTarget(rt);
      try { versprechen = renderer.compileAsync(innen, innenKam); }
      finally { renderer.setRenderTarget(zielVorher); }
      versprechen.then(fertig, fertig);
    } else { fertig(); }
    (W.alle = W.alle || []).push(h);       // alle laufenden Hüllen (für das Schärfe-Prüfskript)
    return h;
  };
})(window.WeltraumShader = window.WeltraumShader || {});
