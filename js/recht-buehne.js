/* ==========================================================================
   MUDE – 3D-Bühne für Impressum und Datenschutz (08.12.2026)

   Gemeinsamer Unterbau der beiden Szenen js/recht-schild.js (Datenschutz)
   und js/recht-ausweis.js (Impressum):
     · Three.js-Zeichner auf einer durchsichtigen Leinwand – der Sternen-
       Hintergrund der Seite (cosmos-v3.js) scheint durch
     · Pixeldichte und Kantenglättung aus der Leistungs-Zentrale (leistung.js)
     · Bildschleife läuft nur, solange die Bühne zu sehen ist und der Tab
       vorne liegt
     · Spiegelungen: eine kleine, selbst gerechnete Umgebung (PMREM) aus
       rotem, eisblauem und goldenem Licht – keine Bilddatei, kein Server
     · Ohne WebGL oder ohne Three.js bekommt die Hülle die Klasse
       „rt-ohne-3d“; die Seite bleibt dann einfach eine Textseite.

   Alles läuft lokal. Es wird nichts nachgeladen – wichtig, weil genau das auf
   der Datenschutzseite versprochen wird.

   Benutzung:
     var b = RechtBuehne({ huelle: el, canvas: c, buehne: wrapper, fov: 34 });
     if (b) { …Szene aufbauen…; b.los(schritt, groesse); }
       schritt(dt, zeit)  – einmal je Bild, vor dem Zeichnen
       groesse(w, h)      – bei jeder Größenänderung (CSS-Pixel)
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;

  function reduziert() {
    return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function webglDa() {
    try {
      var c = D.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch (e) { return false; }
  }

  W.RechtBuehne = function (opt) {
    var THREE = W.THREE, L = W.MUDE_LEISTUNG;
    var huelle = opt.huelle, canvas = opt.canvas, buehne = opt.buehne || canvas.parentNode;
    function aufgeben() { huelle.classList.add("rt-ohne-3d"); return null; }
    if (!THREE || !webglDa()) { return aufgeben(); }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: L ? L.msaa(true) : true,
        powerPreference: "high-performance"
      });
    } catch (e) { return aufgeben(); }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(opt.fov || 34, 1, 0.1, 120);
    var b = {
      THREE: THREE, renderer: renderer, scene: scene, camera: camera,
      breite: 1, hoehe: 1, pixel: 1,
      reduziert: reduziert(),
      dichte: L ? L.dichte() : 1,
      sichtbar: true
    };

    var schritt = null, groesse = null, laeuft = false, letzt = 0, zeit = 0, erstes = true;
    var t0 = performance.now();
    b.zeiten = { skript: Math.round(t0) };
    (W.MUDE_BUEHNEN = W.MUDE_BUEHNEN || []).push(b);   // Prüf-Zugang

    function messen() {
      var r = buehne.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      var px = L ? L.dpr(2) : Math.min(2, W.devicePixelRatio || 1);
      if (w === b.breite && h === b.hoehe && px === b.pixel) { return; }
      b.breite = w; b.hoehe = h; b.pixel = px;
      renderer.setPixelRatio(px);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (groesse) { groesse(w, h); }
    }

    function bild(ts) {
      if (!b.sichtbar || D.hidden) { laeuft = false; return; }
      var dt = letzt ? Math.min(0.05, Math.max(0.001, (ts - letzt) / 1000)) : 1 / 60;
      letzt = ts;
      zeit += dt;
      if (schritt) { schritt(dt, zeit); }
      renderer.render(scene, camera);
      if (erstes) { erstes = false; huelle.classList.add("rt-3d-bereit"); b.zeiten.erstesBild = Math.round(performance.now() - t0); }
      W.requestAnimationFrame(bild);
    }

    function starten() {
      if (laeuft || !schritt) { return; }
      laeuft = true;
      letzt = 0;
      W.requestAnimationFrame(bild);
    }
    b.starten = starten;

    // Spiegel-Umgebung: weiche Lichtflecken in den MUDE-Farben
    b.umgebung = function () {
      var pm = new THREE.PMREMGenerator(renderer);
      var s = new THREE.Scene();
      var geo = new THREE.SphereGeometry(10, 48, 24);
      var mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: [
          "varying vec3 vP;",
          "float fleck(vec3 p, vec3 d, float k){ return pow(max(dot(p, normalize(d)), 0.), k); }",
          "void main(){",
          "  vec3 p = normalize(vP);",
          "  vec3 c = mix(vec3(.008, .012, .035), vec3(.05, .08, .2), smoothstep(-.4, .9, p.y));",
          "  c += vec3(1., .22, .16) * 2.4 * fleck(p, vec3(-.8, .25, .45), 18.);",
          "  c += vec3(.45, .78, 1.) * 3.0 * fleck(p, vec3(.75, .55, .5), 14.);",
          "  c += vec3(1., .78, .3) * 1.8 * fleck(p, vec3(.15, -.55, .9), 26.);",
          "  c += vec3(.55, .35, 1.) * 1.2 * fleck(p, vec3(-.3, .9, -.4), 10.);",
          "  c += vec3(.6, .75, 1.) * .35 * smoothstep(.93, 1., abs(sin(p.x * 9.) * sin(p.y * 6.)));",
          "  gl_FragColor = vec4(c, 1.);",
          "}"
        ].join("\n")
      });
      s.add(new THREE.Mesh(geo, mat));
      var rt = pm.fromScene(s, 0.02);
      pm.dispose(); geo.dispose(); mat.dispose();
      return rt.texture;
    };

    // Zeiger in Bildschirmkoordinaten (-1 … 1) der Bühne
    b.ndc = function (e, ziel) {
      var r = canvas.getBoundingClientRect();
      ziel = ziel || new THREE.Vector2();
      ziel.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      return ziel;
    };

    // Weltpunkt → Pixel in der Bühne (für Beschriftungen)
    var proj = new THREE.Vector3();
    b.aufBild = function (v, ziel) {
      proj.copy(v).project(camera);
      ziel.x = (proj.x * 0.5 + 0.5) * b.breite;
      ziel.y = (-proj.y * 0.5 + 0.5) * b.hoehe;
      ziel.vorne = proj.z < 1;
      return ziel;
    };

    // Schriften für Leinwand-Texturen abwarten (höchstens 2,5 Sekunden)
    b.schriften = function (liste) {
      if (!D.fonts || !D.fonts.load) { return Promise.resolve(); }
      var alle = Promise.all(liste.map(function (f) { return D.fonts.load(f).catch(function () {}); }));
      var frist = new Promise(function (ok) { W.setTimeout(ok, 2500); });
      return Promise.race([alle, frist]);
    };

    b.los = function (s, g) {
      schritt = s; groesse = g;
      messen();
      if (W.ResizeObserver) { new W.ResizeObserver(messen).observe(buehne); }
      else { W.addEventListener("resize", messen); }
      if (L && L.onAenderung) { L.onAenderung(messen); }
      if (W.IntersectionObserver) {
        new W.IntersectionObserver(function (e) {
          b.sichtbar = e[e.length - 1].isIntersecting;
          if (b.sichtbar) { starten(); }
        }, { rootMargin: "120px" }).observe(buehne);
      }
      D.addEventListener("visibilitychange", function () { if (!D.hidden && b.sichtbar) { starten(); } });
      // Shader vorab übersetzen, damit das erste Bild nicht hängt
      b.zeiten.aufbau = Math.round(performance.now() - t0);
      var fertig = function () { b.zeiten.uebersetzt = Math.round(performance.now() - t0); starten(); };
      if (renderer.compileAsync) { renderer.compileAsync(scene, camera).then(fertig, fertig); }
      else { try { renderer.compile(scene, camera); } catch (e) { /* egal */ } fertig(); }
    };

    return b;
  };
})();
