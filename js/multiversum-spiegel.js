/* ==========================================================================
   Multiversum – der Spiegel-Gang (WebGL-Schicht, Multiversum 2.0)

   Liegt UNTER dem Canvas von js/multiversum.js. Inhalt, Suche, Filter,
   Fenster und Entdeckungen sind dieselben wie auf der Karte – hier kommt
   nur dazu, wie man sich bewegt:

     Schlucht    Eine tiefe Kristallschlucht: links und rechts ragen riesige,
                 glänzende Kristalle in Blau, Türkis, Violett und Pink aus
                 den Wänden, nach oben und unten ohne Ende. Weit vorn in der
                 Mitte steht eine glühende Lichtsäule (weiß, gelb, orange),
                 Funken treiben nach oben. Kein Boden, keine Decke.

     Splitter    An den Wänden, auf Augenhöhe, hängen die Splitter – jeder ist
                 eine Schublade (ein Universum), leuchtet in der Farbe seiner
                 Gruppe und ist beschriftet wie auf der Karte. Vorn MUDE,
                 Creator, Community und die Hauptuniversen, dahinter je
                 Gruppe ein Abschnitt (Name schwebt darüber). Der Filter nimmt
                 Splitter heraus, die Schlucht schließt die Lücken.

     Bewegen     Ziehen oder Pfeil links/rechts: umschauen. Mausrad, Wischen
                 nach oben/unten oder Pfeil hoch/runter: vor und zurück.
                 Klick auf einen Splitter: links die Infos. Doppelklick (oder
                 „Hineinfliegen“): Hypersprung, Drehung zum Splitter, Anflug,
                 er zerspringt – dahinter liegt die Schublade wie auf der Karte.
                 Zurück setzen sich die Scherben wieder zusammen.

   Farben werden je Besuch neu gewürfelt. „Bewegung reduzieren“ überspringt
   die Flüge. Ohne WebGL meldet sich die Schicht nicht an – dann zeigt die
   Seite ruhig die Karte. Braucht three.min.js; meldet sich bei
   js/multiversum.js über window.MUDE_SPIEGEL(api) an.
   ========================================================================== */

(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var HALL = 4.2;        // so weit von der Mitte hängen die Splitter
  var AUGE = 0;          // Augenhöhe (die Schlucht geht nach oben und unten weiter)
  var FOV = 62;          // Bildwinkel (hochkant breiter, sonst sieht man die Wände nicht)
  var LAENGE = 560;      // so lang ist die Schlucht höchstens

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function hsl(THREE, h, s, l) { return new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, s, l); }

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
    // je Besuch neu gewürfelt: Grundton der Kristalle und Farbe der Lichtsäule
    var LOOK = { ton: 220 + (rnd() - 0.5) * 30, saeule: 28 + rnd() * 16, funken: 0.7 + rnd() * 0.6 };
    var PALETTE = [LOOK.ton, LOOK.ton + 45, LOOK.ton - 45, 300 + rnd() * 20, 180 + rnd() * 15];

    renderer.setClearColor(0x07031a, 1);
    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(hsl(THREE, LOOK.ton + 40, 0.65, 0.07), 0.026);
    var camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 420);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Himmel hinter allem: oben tiefes Blau-Violett, in der Mitte ein warmer Schein, unten Dunkel
    (function () {
      var c = document.createElement("canvas");
      c.width = 8; c.height = 256;
      var g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, "#0a0626");
      gr.addColorStop(0.42, "#2a1150");
      gr.addColorStop(0.5, "#5a1d4f");
      gr.addColorStop(0.58, "#2a1150");
      gr.addColorStop(1, "#05020f");
      g.fillStyle = gr;
      g.fillRect(0, 0, 8, 256);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      scene.background = t;
    })();

    /* ------------------------------------------------------------ Licht */
    scene.add(new THREE.AmbientLight(0x2a1d55, 0.7));
    scene.add(new THREE.HemisphereLight(hsl(THREE, LOOK.ton, 0.8, 0.6), hsl(THREE, 305, 0.7, 0.45), 1.1));
    var saeulenLicht = new THREE.DirectionalLight(hsl(THREE, LOOK.saeule, 1, 0.62), 2.4);   // die Lichtsäule beleuchtet die Kristalle von vorn
    scene.add(saeulenLicht);
    scene.add(saeulenLicht.target);
    var lampe = new THREE.PointLight(0xd8e6ff, 22, 20, 1.5);
    scene.add(lampe);
    var farbLichter = [hsl(THREE, 305, 1, 0.6), hsl(THREE, 185, 1, 0.55)].map(function (c) {
      var l = new THREE.PointLight(c, 40, 30, 1.4);
      scene.add(l);
      return l;
    });

    // Glanz am Rand (Fresnel) und ein eigenes Leuchten – so sehen die Kristalle aus wie Glas
    function kristallMaterial(selbst, rand) {
      var mat = new THREE.MeshPhongMaterial({ flatShading: true, shininess: 180, specular: 0xffffff, transparent: true, opacity: 0.96 });
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uRand = { value: rand };
        sh.uniforms.uSelbst = { value: selbst };
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec3 uRand; uniform float uSelbst;")
          .replace("#include <opaque_fragment>",
            "float fres = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.2);\n" +
            "#if defined( USE_COLOR )\n outgoingLight += vColor * uSelbst + vColor * fres * 0.9;\n#endif\n" +
            "outgoingLight += uRand * fres * 0.55;\n#include <opaque_fragment>");
      };
      return mat;
    }

    // Ein Kristall: sechseckige Säule mit Spitzen an beiden Enden, leicht unregelmäßig
    function kristallForm(spitzig) {
      var n = 6, ring = [], pos = [];
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU + (rnd() - 0.5) * 0.35, r = 0.42 + rnd() * 0.16;
        ring.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      var oben = [0.04, 1.1 + spitzig * 0.4, 0.02], unten = [-0.03, -1.1 - spitzig * 0.3, 0.0];
      for (var k = 0; k < n; k++) {
        var p = ring[k], q = ring[(k + 1) % n];
        // Seitenfläche (zwei Dreiecke) – Reihenfolge so, dass die Flächen nach außen zeigen
        pos.push(p[0], -0.55, p[1], q[0], 0.55, q[1], q[0], -0.55, q[1]);
        pos.push(p[0], -0.55, p[1], p[0], 0.55, p[1], q[0], 0.55, q[1]);
        // Spitzen
        pos.push(p[0], 0.55, p[1], oben[0], oben[1], oben[2], q[0], 0.55, q[1]);
        pos.push(q[0], -0.55, q[1], unten[0], unten[1], unten[2], p[0], -0.55, p[1]);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      return geo;
    }

    /* ------------------------------------------------------------ Schlucht: Kristallwände */
    var dummy = new THREE.Object3D();
    var wandMat = kristallMaterial(0.12, hsl(THREE, LOOK.ton - 20, 0.9, 0.75));
    (function () {
      var proSeite = 1500, n = proSeite * 2, mesh = new THREE.InstancedMesh(kristallForm(0.3), wandMat, n);
      var c = new THREE.Color(), k = 0;
      [-1, 1].forEach(function (seite) {
        for (var i = 0; i < proSeite; i++) {
          var tief = Math.pow(rnd(), 0.75);
          var y = -20 + rnd() * 46;
          // nahe an der Augenhöhe bleiben die Wände weiter weg – die Mitte der Schlucht bleibt frei
          var frei = Math.abs(y - AUGE) < 5 ? 1.3 : 0.6;
          dummy.position.set(seite * (HALL + frei + tief * 7.5), y, 6 - rnd() * LAENGE);
          // sie wachsen steil aus der Wand, leicht schräg
          dummy.rotation.set((rnd() - 0.5) * 0.9, rnd() * TAU, -seite * (0.05 + rnd() * 0.45));
          var breit = 0.5 + rnd() * 1.5;
          dummy.scale.set(breit, (1.2 + rnd() * 3.2) * (0.6 + tief * 0.9), breit * (0.7 + rnd() * 0.5));
          dummy.updateMatrix();
          mesh.setMatrixAt(k, dummy.matrix);
          var h = PALETTE[Math.floor(rnd() * PALETTE.length)] + (rnd() - 0.5) * 18;
          var hell = rnd() < 0.08 ? 0.72 : 0.3 + rnd() * 0.32;
          c.copy(hsl(THREE, h, 0.7 + rnd() * 0.25, hell * (0.55 + 0.45 * (1 - tief))));
          mesh.setColorAt(k, c);
          k++;
        }
      });
      mesh.frustumCulled = false;
      scene.add(mesh);
    })();

    /* ------------------------------------------------------------ Lichtsäule weit vorn */
    var saeule = new THREE.Mesh(new THREE.PlaneGeometry(30, 160), new THREE.ShaderMaterial({
      uniforms: { uZeit: { value: 0 }, uFarbe: { value: hsl(THREE, LOOK.saeule, 1, 0.55) } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: [
        "uniform float uZeit; uniform vec3 uFarbe; varying vec2 vUv;",
        "void main(){",
        "  float x = abs(vUv.x - 0.5) * 2.0;",
        "  float flack = 0.85 + 0.15 * sin(vUv.y * 40.0 + uZeit * 3.0) * sin(vUv.y * 13.0 - uZeit * 1.7);",
        "  float kern = exp(-x * x * 260.0) * flack;",
        "  float mitte = exp(-x * x * 45.0) * (0.8 + 0.2 * flack);",
        "  float aussen = exp(-x * x * 7.0) * 0.45;",
        "  vec3 c = vec3(1.0, 0.98, 0.9) * kern * 1.6 + mix(uFarbe, vec3(1.0, 0.85, 0.4), 0.4) * mitte + vec3(0.9, 0.2, 0.15) * aussen;",
        "  float rand = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);",
        "  gl_FragColor = vec4(c * rand, 1.0);",
        "}"
      ].join("\n"),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    scene.add(saeule);

    // Schein-Textur (runder, weicher Fleck) für Glühen und Funken
    function scheinTextur() {
      var c = document.createElement("canvas");
      c.width = c.height = 128;
      var g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.25, "rgba(255,255,255,0.45)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    var SCHEIN = scheinTextur();
    var saeulenSchein = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({
      map: SCHEIN, color: hsl(THREE, LOOK.saeule, 1, 0.5), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    scene.add(saeulenSchein);

    // Funken: treiben langsam nach oben, rund um die Kamera
    var NFU = 520, funkPos = new Float32Array(NFU * 3), funkDaten = [];
    for (var fu = 0; fu < NFU; fu++) {
      funkDaten.push({ x: (rnd() - 0.5) * HALL * 2.2, y: -8 + rnd() * 18, z: -rnd() * 70, v: 0.2 + rnd() * 0.7, w: rnd() * TAU });
    }
    var funkGeo = new THREE.BufferGeometry();
    funkGeo.setAttribute("position", new THREE.BufferAttribute(funkPos, 3));
    var funken = new THREE.Points(funkGeo, new THREE.PointsMaterial({ map: SCHEIN, color: hsl(THREE, LOOK.saeule + 6, 1, 0.65), size: 0.12 * LOOK.funken,
      transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    funken.frustumCulled = false;
    scene.add(funken);

    /* ------------------------------------------------------------ Splitter (die Universen) */
    var D_ALL = api.drawers;
    var N = D_ALL.length;
    var splitterMat = kristallMaterial(0.75, new THREE.Color(0xffffff));
    var splitter = new THREE.InstancedMesh(kristallForm(0.6), splitterMat, N);
    splitter.frustumCulled = false;
    var schein = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: SCHEIN, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N);
    schein.frustumCulled = false;
    scene.add(schein);
    scene.add(splitter);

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
      return { D: D, i: i, sec: sec, prio: prio, s: s, y: AUGE - 0.6 + rnd() * 1.6, roll: (rnd() - 0.5) * 0.7,
        x: 0, z: 0, tx: 0, tz: 0, seite: 1, sicht: 0, soll: 0, hover: 0, kaputt: 0, sx: -1, sy: -1, spx: 0, sd: 0 };
    });
    E.forEach(function (e) {
      e.col = hsl(THREE, e.D.hue, 0.85, 0.55); e.colH = hsl(THREE, e.D.hue, 0.9, 0.75);
      e.glow = hsl(THREE, e.D.hue, 0.95, 0.4); e.glowH = hsl(THREE, e.D.hue, 0.95, 0.62);
    });
    var byD = new Map();
    E.forEach(function (e) { byD.set(e.D, e); });
    E.sort(function (a, b) { return ORDNUNG.indexOf(a.sec) - ORDNUNG.indexOf(b.sec) || a.prio - b.prio || a.i - b.i; });

    var tore = [];          // Abschnitte: [{sec, z, name, hue}] – ihr Name schwebt über den Splittern
    var gangEnde = -20;

    // Wohin jeder sichtbare Splitter gehört (Lücken schließen sich)
    function ordnen(sofort) {
      tore = [];
      var z = -6, links = true;
      ORDNUNG.forEach(function (sec) {
        var liste = E.filter(function (e) { return e.sec === sec && api.passes(e.D.obj); });
        if (!liste.length) { return; }
        if (sec !== "eingang") { z -= 4; }
        tore.push({ sec: sec, z: z + 2, name: NAMEN[sec] || sec, hue: FARBE[sec] || LOOK.saeule });
        liste.forEach(function (e, k) {
          e.seite = links ? -1 : 1;
          links = !links;
          e.tx = e.seite * HALL;
          e.tz = z;
          z -= k % 2 ? Math.max(2.8, e.s * 1.5) : 1.1;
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
    for (var si = 0; si < NS; si++) {
      var a = rnd() * TAU, r = 0.6 + rnd() * (HALL + 2);
      streifDaten.push({ x: Math.cos(a) * r, y: AUGE + Math.sin(a) * r * 0.9, z: -rnd() * 60 });
    }
    var streifGeo = new THREE.BufferGeometry();
    streifGeo.setAttribute("position", new THREE.BufferAttribute(streifPos, 3));
    var streifMat = new THREE.LineBasicMaterial({ color: 0xffe8c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    var streifen = new THREE.LineSegments(streifGeo, streifMat);
    streifen.frustumCulled = false;
    scene.add(streifen);

    /* ------------------------------------------------------------ Scherben (Zerspringen) */
    var NF = 150;
    var triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.55, -0.35, 0.05, 0, 0.7, -0.04, -0.5, -0.4, 0, 0, 0.7, -0.04, 0.05, 0.1, 0.18], 3));
    triGeo.computeVertexNormals();
    var scherbMat = kristallMaterial(0.9, new THREE.Color(0xffffff));
    scherbMat.side = THREE.DoubleSide;
    var scherben = new THREE.InstancedMesh(triGeo, scherbMat, NF);
    scherben.frustumCulled = false;
    scherben.visible = false;
    scene.add(scherben);
    var blitz = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: SCHEIN, color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    scene.add(blitz);
    var fliegen = [];
    for (var fi = 0; fi < NF; fi++) { fliegen.push({}); }
    var bruch = null;      // { e, t, dir: +1 auseinander / -1 zusammen }

    function bruchStart(e, dir) {
      var col = e.col;
      fliegen.forEach(function (f, k) {
        f.u = (rnd() - 0.5) * 0.9 * e.s; f.v = (rnd() - 0.5) * 1.6 * e.s;
        f.vn = 0.8 + rnd() * 4.2; f.vu = (rnd() - 0.5) * 6; f.vv = (rnd() - 0.4) * 5;
        f.ax = rnd() * TAU; f.ay = rnd() * TAU; f.sx = (rnd() - 0.5) * 14; f.sy = (rnd() - 0.5) * 14;
        f.g = 0.06 + Math.pow(rnd(), 2) * 0.32;
        var c = rnd() < 0.18 ? new THREE.Color(0xffffff) : col.clone().offsetHSL((rnd() - 0.5) * 0.06, 0, (rnd() - 0.3) * 0.3);
        scherben.setColorAt(k, c);
      });
      scherben.instanceColor.needsUpdate = true;
      bruch = { e: e, t: dir > 0 ? 0 : 1, dir: dir };
      scherben.visible = true;
      var K = window.MudeKlang;
      if (dir > 0 && K && K.bereit && K.bereit()) { K.klirr(1.1); }
      if (dir < 0 && K && K.bereit && K.bereit()) { K.klirr(0.35); }
    }
    function bruchZeichnen() {
      if (!bruch) { scherben.visible = false; blitz.material.opacity = 0; return; }
      var e = bruch.e, t = ease(bruch.t), n = -e.seite;   // n zeigt in die Schlucht
      fliegen.forEach(function (f, k) {
        dummy.position.set(e.x + n * (0.1 + f.vn * t), e.y + f.v + f.vv * t - 2.4 * t * t, e.z + f.u + f.vu * t);
        dummy.rotation.set(f.ax + f.sx * t, f.ay + f.sy * t, 0);
        dummy.scale.setScalar(f.g * e.s * (1 - t * 0.25));
        dummy.updateMatrix();
        scherben.setMatrixAt(k, dummy.matrix);
      });
      scherben.instanceMatrix.needsUpdate = true;
      scherbMat.opacity = 1 - t * 0.8;
      // ein Lichtblitz in der Mitte des Splitters
      blitz.position.set(e.x + n * 0.3, e.y, e.z);
      blitz.lookAt(camera.position);
      blitz.scale.setScalar(e.s * (1.5 + t * 7));
      blitz.material.opacity = Math.sin(Math.PI * clamp(t * 1.4, 0, 1)) * 0.95;
      blitz.material.color.copy(e.colH).lerp(new THREE.Color(0xffffff), 0.6);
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
      lampe.position.set(kam.x + dir.x * 1.5, kam.y + 1.2, kam.z + dir.z * 1.5);
      // Säule, ihr Schein und ihr Licht bleiben immer weit vorn in der Mitte
      saeule.position.set(0, 0, kam.z - 75);
      saeulenSchein.position.set(0, 0, kam.z - 74);
      saeulenLicht.position.set(0, 3, kam.z - 60);
      saeulenLicht.target.position.set(0, 0, kam.z + 10);
      farbLichter[0].position.set(-HALL - 2, 5, kam.z - 14);
      farbLichter[1].position.set(HALL + 2, -4, kam.z - 22);
    }

    function splitterSetzen(dt) {
      var o = dummy, c = new THREE.Color();
      E.forEach(function (e, k) {
        var ziel = e.soll * (bruch && bruch.e === e ? 0 : 1) * (e.kaputt ? 0 : 1);
        e.sicht = ruhig ? ziel : clamp(e.sicht + (ziel > e.sicht ? 1 : -1) * dt * 3, Math.min(e.sicht, ziel), Math.max(e.sicht, ziel));
        if (e.sicht === 0 && ziel === 0) { e.x = e.tx; e.z = e.tz; }
        e.x = lerp(e.x, e.tx, ruhig ? 1 : 1 - Math.exp(-dt * 4));
        e.z = lerp(e.z, e.tz, ruhig ? 1 : 1 - Math.exp(-dt * 4));
        e.hover = lerp(e.hover, hoverE === e ? 1 : 0, 1 - Math.exp(-dt * 10));
        var sc = e.s * e.sicht * (1 + e.hover * 0.12);
        var wipp = ruhig ? 0 : Math.sin(zeit * 0.8 + e.i) * 0.05;
        o.position.set(e.x, e.y + wipp, e.z);
        o.rotation.set(0, (e.seite < 0 ? Math.PI / 2 : -Math.PI / 2) + (ruhig ? 0 : zeit * 0.15 + e.i), e.roll);
        o.scale.set(Math.max(0.0001, sc * 0.55), Math.max(0.0001, sc * 0.62), Math.max(0.0001, sc * 0.55));
        o.updateMatrix();
        splitter.setMatrixAt(k, o.matrix);
        c.copy(e.col).lerp(e.colH, e.hover);
        splitter.setColorAt(k, c);
        // der Schein dahinter
        o.position.set(e.x + e.seite * 0.25, e.y, e.z);
        o.rotation.set(0, e.seite < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        o.scale.setScalar(Math.max(0.0001, sc * (3.4 + e.hover * 1.2)));
        o.updateMatrix();
        schein.setMatrixAt(k, o.matrix);
        c.copy(e.glow).lerp(e.glowH, e.hover);
        schein.setColorAt(k, c);
      });
      splitter.instanceMatrix.needsUpdate = true;
      splitter.instanceColor.needsUpdate = true;
      schein.instanceMatrix.needsUpdate = true;
      schein.instanceColor.needsUpdate = true;
    }

    function funkenZeichnen(dt) {
      for (var k = 0; k < NFU; k++) {
        var f = funkDaten[k];
        f.y += f.v * dt * (ruhig ? 0 : 1);
        if (f.y > 10) { f.y -= 18; }
        var zz = kam.z + f.z;
        if (zz > kam.z + 3) { f.z -= 70; zz -= 70; }
        if (zz < kam.z - 70) { f.z += 70; zz += 70; }
        funkPos[k * 3] = f.x + Math.sin(zeit * 0.7 + f.w) * 0.3;
        funkPos[k * 3 + 1] = f.y;
        funkPos[k * 3 + 2] = zz;
      }
      funkGeo.attributes.position.needsUpdate = true;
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
      var k = st.lin ? clamp(ablauf.t, 0, 1) : ease(ablauf.t);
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

    // Hypersprung zu einer Schublade – und hinein
    function springe(D, dann) {
      var e = byD.get(D);
      if (!e) { if (dann) { dann(); } return; }
      if (modus === "schublade") { sichtbar(true); vorSplitter(e === aktiv ? e : null); }
      if (!api.passes(D.obj)) { ordnen(); }
      e.x = e.tx; e.z = e.tz;
      modus = "sprung";
      aktiv = e;
      hoverE = null;
      var weit = Math.abs(kam.z - e.tz);
      var gierZiel = e.seite < 0 ? -Math.PI / 2 : Math.PI / 2;
      var K = window.MudeKlang;
      if (weit > 6 && K && K.bereit && K.bereit() && K.sprung) { K.sprung(clamp(weit / 80, 0.4, 1.3)); }
      fahrt([
        { dauer: 0.35, bis: { x: 0, y: AUGE, gier: 0, nick: 0 } },
        { dauer: clamp(0.5 + weit / 140, 0.55, 1.5), bis: { z: e.tz, fov: FOV }, jede: function (t) {
          sprungStaerke = Math.sin(Math.PI * t);
          sprungTempo = weit > 6 ? sprungStaerke * 90 : 0;
          kam.fov = FOV + sprungStaerke * (weit > 6 ? 22 : 4);
        } },
        { dauer: 0.55, bis: { gier: gierZiel, fov: FOV }, jede: function () { sprungStaerke = 0; sprungTempo = 0; } },
        { dauer: 0.65, bis: { x: e.tx - e.seite * (1.3 + e.s * 0.5), y: e.y } },
        { dauer: 0.7, bis: { x: e.tx - e.seite * (0.6 + e.s * 0.3) }, jede: function (t) {
          if (!bruch) { bruchStart(e, 1); }
          bruch.t = t;
        } }
      ], function () {
        bruch = null;
        e.kaputt = 1;
        modus = "schublade";
        sichtbar(false);
        if (dann) { dann(); }
      });
    }

    var aktiv = null;
    // Kamera steht vor dem (zersprungenen) Splitter, ohne Fahrt
    function vorSplitter(e) {
      if (!e) { return; }
      kam.x = e.tx - e.seite * (0.6 + e.s * 0.3); kam.y = e.y; kam.z = e.tz;
      kam.gier = e.seite < 0 ? -Math.PI / 2 : Math.PI / 2; kam.nick = 0; kam.fov = FOV;
      e.x = e.tx; e.z = e.tz;
    }

    // Aus der Schublade zurück in die Schlucht: Scherben setzen sich zusammen, Kamera tritt zurück
    function zurueck(D) {
      var e = byD.get(D) || aktiv;
      sichtbar(true);
      if (!e) { modus = "gang"; return; }
      if (modus === "schublade" || modus === "zurueck") { vorSplitter(e); }
      modus = "zurueck";
      e.kaputt = 0;
      bruchStart(e, -1);
      fahrt([
        { dauer: 0.7, bis: { x: e.tx - e.seite * (1.8 + e.s * 0.5) }, jede: function (t) { if (bruch) { bruch.t = 1 - t; } },
          dann: function () { bruch = null; } },
        { dauer: 0.7, bis: { x: 0, y: AUGE, gier: e.seite * 0.35, nick: 0 } }
      ], function () { modus = "gang"; aktiv = null; });
    }

    // Seite lädt mit offener Schublade (#erde=616): gleich drin, Schlucht dahinter vorbereitet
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

    // Treffer: über die Lage auf dem Bildschirm (Splitter und sein Schild darunter) –
    // so zählt jeder Klick, auch am Rand eines Splitters.
    function pick(px, py) {
      if (modus !== "gang" || !W) { hoverE = null; return null; }
      var best = null, bestS = Infinity;
      E.forEach(function (e) {
        if (e.sicht < 0.5 || e.kaputt || e.sx < 0) { return; }
        var r = Math.max(18, e.spx * 0.8);
        var dx = px - e.sx, dy = py - e.sy, d = Math.hypot(dx, dy * 0.7);
        var aufSchild = Math.abs(dx) < Math.max(70, e.spx) && dy > 0 && dy < e.spx * 0.75 + 46;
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
        if (e.sicht < 0.3 || e.kaputt) { return; }
        v3.set(e.x, e.y, e.z);
        var rel = v3.clone().sub(camera.position), d = rel.length();
        if (d > 50 || rel.dot(dir) < 0.3) { return; }
        v3.project(camera);
        if (v3.z > 1) { return; }
        var px = e.s / d * f;
        e.sx = (v3.x + 1) / 2 * W; e.sy = (1 - v3.y) / 2 * H; e.spx = px; e.sd = d;
        schilder.splitter.push({ D: e.D, x: e.sx, y: e.sy + px * 0.72, px: px, d: d, a: e.sicht * clamp((50 - d) / 12, 0, 1) });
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
      saeule.material.uniforms.uZeit.value = zeit;
      splitterSetzen(dt);
      funkenZeichnen(dt);
      bruchZeichnen();
      streifenZeichnen(sprungStaerke, sprungTempo);
      renderer.render(scene, camera);
      schilderRechnen();
      var ms = performance.now() - t0;
      mess = mess ? lerp(mess, ms, 0.05) : ms;
      // zu langsam? Pixeldichte senken
      if (st.echt && mess > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); groesse(W, H); mess = 0; }
    }

    // In der Schlucht schwebt leise ein Klangteppich (nur wenn der Ton an ist)
    var summt = false;
    function hummen() {
      var K = window.MudeKlang;
      if (!K) { return; }
      var soll = modus !== "schublade" && K.bereit();
      if (soll !== summt) { summt = soll; K.brummen(soll); }
    }
    window.setInterval(hummen, 500);

    renderer.domElement.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      schicht.aktiv = false;
      document.body.classList.add("mv-ohne-gl");
      api.toast("Die Grafik ist ausgestiegen – du siehst jetzt die Karte.");
    });
    if (window.MudeKlang) {
      window.MudeKlang.knopf(document.getElementById("mv-klang"));
      window.MudeKlang.wechsel.push(function () { summt = false; });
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
      zustand: function () { return { modus: modus, kamera: Object.assign({}, kam), msProBild: +mess.toFixed(2), dpr: dpr, gangEnde: gangEnde, look: LOOK }; }
    };
    document.body.classList.add("mv-gl-an");
    return schicht;
  };
})();
