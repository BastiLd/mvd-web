/* ==========================================================================
   Multiversum – der Spiegel-Gang (WebGL-Schicht, Multiversum 2.0)

   Liegt UNTER dem Canvas von js/multiversum.js. Inhalt, Suche, Filter,
   Fenster und Entdeckungen sind dieselben wie auf der Karte – hier kommt
   nur dazu, wie man sich bewegt:

     Gang        Ein langer Gang aus Kristallfacetten. Links und rechts an
                 den Wänden hängen Splitter – jeder Splitter ist eine
                 Schublade (ein Universum), beschriftet wie auf der Karte.
                 Vorn am Eingang MUDE, Creator, Community und die
                 Hauptuniversen, dahinter je Bezirk ein Abschnitt mit
                 leuchtendem Tor. Der Filter nimmt Splitter heraus, der Gang
                 schließt die Lücken.

     Bewegen     Ziehen oder Pfeil links/rechts: umschauen. Mausrad, Wischen
                 nach oben/unten oder Pfeil hoch/runter: vor und zurück.

     Sprung      Ein Klick auf einen Splitter (oder Suche, Zufallssprung,
                 Liste): Hypersprung mit Sternstreifen in die Gangmitte vor
                 den Splitter, Ankunft, die Kamera dreht sich zu ihm, fliegt
                 hinein – er zerbricht. Dahinter liegt die Schublade, genau
                 wie auf der Karte (js/multiversum.js zeichnet sie).
                 Zurück („← Übersicht“, Esc oder hinauszoomen): Die Scherben
                 setzen sich wieder zusammen, die Kamera tritt in den Gang.

   Farben und Muster werden je Besuch neu gewürfelt. „Bewegung reduzieren“
   überspringt die Flüge. Ohne WebGL meldet sich die Schicht nicht an – dann
   zeigt die Seite ruhig die Karte.

   Braucht three.min.js. Meldet sich bei js/multiversum.js über
   window.MUDE_SPIEGEL(api) an.
   ========================================================================== */

(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var HALL = 5;          // halbe Gangbreite
  var HOCH = 7;          // Ganghöhe
  var AUGE = 2.1;        // Augenhöhe
  var FOV = 62;          // Bildwinkel (hochkant breiter, sonst sieht man die Wände nicht)
  var LAENGE = 560;      // so lang sind Wände und Boden höchstens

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
    // je Besuch neu gewürfelt
    var LOOK = { ton: 250 + (rnd() - 0.5) * 40, gold: 38 + rnd() * 14, funken: 0.6 + rnd() * 0.8 };

    renderer.setClearColor(0x05030f, 1);
    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(hsl(THREE, LOOK.ton, 0.6, 0.012), 0.034);
    var camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 420);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    scene.add(new THREE.AmbientLight(hsl(THREE, LOOK.ton, 0.5, 0.5), 0.35));
    var hemi = new THREE.HemisphereLight(hsl(THREE, LOOK.ton + 20, 0.6, 0.55), hsl(THREE, LOOK.gold, 0.7, 0.25), 0.3);
    scene.add(hemi);
    var lampe = new THREE.PointLight(0xffe2bf, 22, 26, 1.4);
    scene.add(lampe);

    /* ------------------------------------------------------------ Wände
       Tausende kleine Kristallfacetten (ein Aufruf: Instancing), leicht
       verkippt – so fängt jede das Licht anders. */
    function facetten(anzahlZ, anzahlQ, setze) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.62, -0.55, 0, 0.66, -0.5, 0, 0.02, 0.68, 0], 3));
      geo.computeVertexNormals();
      var mat = new THREE.MeshPhongMaterial({ flatShading: true, shininess: 70, specular: 0x6a5acd, side: THREE.DoubleSide });
      var n = anzahlZ * anzahlQ * 2, mesh = new THREE.InstancedMesh(geo, mat, n);
      var o = new THREE.Object3D(), c = new THREE.Color(), k = 0;
      for (var i = 0; i < anzahlZ; i++) {
        for (var j = 0; j < anzahlQ; j++) {
          for (var t = 0; t < 2; t++) {
            setze(o, i, j, t);
            o.updateMatrix();
            mesh.setMatrixAt(k, o.matrix);
            var r = rnd();
            if (r < 0.012) { c.copy(hsl(THREE, LOOK.gold, 0.8, 0.3)); }
            else if (r < 0.025 * LOOK.funken) { c.copy(hsl(THREE, LOOK.ton - 60, 0.6, 0.22)); }
            else { c.copy(hsl(THREE, LOOK.ton + (rnd() - 0.5) * 40, 0.35 + rnd() * 0.3, 0.025 + rnd() * 0.06)); }
            mesh.setColorAt(k, c);
            k++;
          }
        }
      }
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }
    var ZELLE = 0.95, nZ = Math.ceil(LAENGE / ZELLE);
    [-1, 1].forEach(function (seite) {
      facetten(nZ, Math.ceil(HOCH / ZELLE), function (o, i, j, t) {
        o.position.set(seite * (HALL + 0.15 + rnd() * 0.2), (j + 0.3 + t * 0.4 + rnd() * 0.2) * ZELLE, 6 - (i + t * 0.5 + rnd() * 0.3) * ZELLE);
        o.rotation.set((rnd() - 0.5) * 0.6, seite * Math.PI / 2 + (rnd() - 0.5) * 0.7, rnd() * TAU);
        o.scale.setScalar(ZELLE * (0.75 + rnd() * 0.5));
      });
    });
    // Decke
    facetten(nZ, Math.ceil(HALL * 2 / ZELLE), function (o, i, j, t) {
      o.position.set(-HALL + (j + 0.5 + t * 0.3) * ZELLE, HOCH + rnd() * 0.3, 6 - (i + t * 0.5 + rnd() * 0.3) * ZELLE);
      o.rotation.set(Math.PI / 2 + (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6, rnd() * TAU);
      o.scale.setScalar(ZELLE * (0.75 + rnd() * 0.5));
    });
    // Boden: dunkler Spiegel mit einer goldenen Lichtbahn in der Mitte
    var boden = new THREE.Mesh(new THREE.PlaneGeometry(HALL * 2 + 1, LAENGE),
      new THREE.MeshPhongMaterial({ color: hsl(THREE, LOOK.ton, 0.45, 0.025), shininess: 60, specular: 0x2c2458 }));
    boden.rotation.x = -Math.PI / 2;
    boden.position.set(0, 0, 6 - LAENGE / 2);
    scene.add(boden);
    function bahn(x, breite, farbe, hell) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(breite, LAENGE),
        new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: hell, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.012, 6 - LAENGE / 2);
      scene.add(m);
    }
    bahn(0, 0.07, hsl(THREE, LOOK.gold, 0.9, 0.6), 0.7);
    bahn(0, 0.9, hsl(THREE, LOOK.gold, 0.9, 0.35), 0.08);
    bahn(-HALL + 0.1, 0.12, hsl(THREE, LOOK.ton, 0.9, 0.6), 0.6);
    bahn(HALL - 0.1, 0.12, hsl(THREE, LOOK.ton, 0.9, 0.6), 0.6);

    /* ------------------------------------------------------------ Splitter */
    // Ein Kristallsplitter: flache Doppelpyramide mit unregelmäßigem Rand
    function splitterForm() {
      var n = 7, pts = [], pos = [];
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU + (rnd() - 0.5) * 0.5, r = 0.42 + rnd() * 0.2;
        pts.push([Math.cos(a) * r * 0.72, Math.sin(a) * r * 1.3]);
      }
      var vorn = [0.04, 0.1, 0.24], hinten = [0, 0, -0.08];
      for (var k = 0; k < n; k++) {
        var p = pts[k], q = pts[(k + 1) % n];
        pos.push(vorn[0], vorn[1], vorn[2], p[0], p[1], 0, q[0], q[1], 0);
        pos.push(hinten[0], hinten[1], hinten[2], q[0], q[1], 0, p[0], p[1], 0);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      return geo;
    }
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

    var D_ALL = api.drawers;
    var N = D_ALL.length;
    var splitterMat = new THREE.MeshPhongMaterial({ flatShading: true, shininess: 160, specular: 0xffffff, emissive: 0x2a2050, transparent: true, opacity: 0.95 });
    var splitter = new THREE.InstancedMesh(splitterForm(), splitterMat, N);
    splitter.frustumCulled = false;
    var schein = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: scheinTextur(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N);
    schein.frustumCulled = false;
    scene.add(schein);
    scene.add(splitter);

    // Abschnitte: Eingang (MUDE und Hauptuniversen), MUDE-Welten, dann die Bezirke
    var ORDNUNG = ["eingang", "eigen", "comics", "whatif", "mcuzweige", "spider", "serien", "filme", "spiele", "medien"];
    var NAMEN = { eingang: "MUDE und Hauptuniversen", eigen: "MUDE-Welten" };
    (api.districts || []).forEach(function (d) { NAMEN[d.id] = d.name; });
    var FARBE = { eingang: 44, eigen: 2 };
    (api.districts || []).forEach(function (d) { FARBE[d.id] = d.hue; });

    var E = D_ALL.map(function (D, i) {
      var sec = D.district === "mitte" || D.district === "haupt" ? "eingang" : D.district;
      var s = D.kind === "mude" ? 2.1 : (D.district === "haupt" ? 1.55 + (D.G - 1500) / 1400 :
        (D.kind === "creator" || D.kind === "community" ? 1.1 + D.G / 4000 : 0.72 + (D.G - 520) / 1400));
      var prio = D.kind === "mude" ? 0 : (D.district === "haupt" ? 1 : (D.kind === "creator" ? 2 : (D.kind === "community" ? 3 : 4)));
      s *= 1.3;
      return { D: D, i: i, sec: sec, prio: prio, s: s, y: 2.2 + (rnd() - 0.5) * 1.0, roll: (rnd() - 0.5) * 0.9,
        x: 0, z: 0, tx: 0, tz: 0, seite: 1, sicht: 0, soll: 0, hover: 0, kaputt: 0 };
    });
    E.forEach(function (e) {
      e.col = hsl(THREE, e.D.hue, 0.85, 0.6); e.colH = hsl(THREE, e.D.hue, 0.9, 0.78);
      e.glow = hsl(THREE, e.D.hue, 0.95, 0.42); e.glowH = hsl(THREE, e.D.hue, 0.95, 0.62);
    });
    var byD = new Map();
    E.forEach(function (e) { byD.set(e.D, e); });
    E.sort(function (a, b) { return ORDNUNG.indexOf(a.sec) - ORDNUNG.indexOf(b.sec) || a.prio - b.prio || a.i - b.i; });

    var tore = [];          // [{sec, z, name, hue, gruppe}]
    var torGruppe = new THREE.Group();
    scene.add(torGruppe);
    var gangEnde = -20;

    function torBauen(z, hue) {
      var mat = new THREE.MeshBasicMaterial({ color: hsl(THREE, hue, 0.9, 0.5), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
      var g = new THREE.Group();
      var oben = new THREE.Mesh(new THREE.BoxGeometry(HALL * 2 - 0.4, 0.05, 0.05), mat);
      oben.position.set(0, HOCH - 0.6, z);
      g.add(oben);
      [-1, 1].forEach(function (s) {
        var pfosten = new THREE.Mesh(new THREE.BoxGeometry(0.05, HOCH - 0.6, 0.05), mat);
        pfosten.position.set(s * (HALL - 0.24), (HOCH - 0.6) / 2, z);
        g.add(pfosten);
      });
      torGruppe.add(g);
    }

    // Wohin jeder sichtbare Splitter gehört (Lücken schließen sich)
    function ordnen(sofort) {
      while (torGruppe.children.length) {
        var g = torGruppe.children.pop();
        g.children.forEach(function (m) { m.geometry.dispose(); m.material.dispose(); });
      }
      tore = [];
      var z = -5, links = true;
      ORDNUNG.forEach(function (sec) {
        var liste = E.filter(function (e) { return e.sec === sec && api.passes(e.D.obj); });
        if (!liste.length) { return; }
        if (sec !== "eingang") { z -= 3; }
        tore.push({ sec: sec, z: z + 1.6, name: NAMEN[sec] || sec, hue: FARBE[sec] || LOOK.gold });
        torBauen(z + 1.6, FARBE[sec] || LOOK.gold);
        liste.forEach(function (e, k) {
          e.seite = links ? -1 : 1;
          links = !links;
          e.tx = e.seite * (HALL - 0.32);
          e.tz = z;
          z -= k % 2 ? Math.max(2.4, e.s * 1.6) : 0.9;
        });
        z -= 2;
      });
      gangEnde = z - 4;
      E.forEach(function (e) {
        e.soll = api.passes(e.D.obj) ? 1 : 0;
        if (sofort || e.sicht === 0) { e.x = e.tx; e.z = e.tz; }
        if (sofort) { e.sicht = e.soll; }
      });
      endwand.position.z = gangEnde - 2;
    }

    // das Ende des Gangs: eine leuchtende Wand
    var endwand = new THREE.Mesh(new THREE.PlaneGeometry(HALL * 2, HOCH),
      new THREE.MeshBasicMaterial({ color: hsl(THREE, LOOK.ton, 0.7, 0.12), transparent: true, opacity: 0.9 }));
    endwand.position.set(0, HOCH / 2, -30);
    scene.add(endwand);

    /* ------------------------------------------------------------ Sternstreifen (Hypersprung) */
    var NS = 700;
    var streifPos = new Float32Array(NS * 6);
    var streifDaten = [];
    for (var si = 0; si < NS; si++) {
      var a = rnd() * TAU, r = 0.6 + rnd() * (HALL - 0.8);
      streifDaten.push({ x: Math.cos(a) * r, y: AUGE + Math.sin(a) * r * 0.75, z: -rnd() * 60 });
    }
    var streifGeo = new THREE.BufferGeometry();
    streifGeo.setAttribute("position", new THREE.BufferAttribute(streifPos, 3));
    var streifMat = new THREE.LineBasicMaterial({ color: 0xe0e7ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    var streifen = new THREE.LineSegments(streifGeo, streifMat);
    streifen.frustumCulled = false;
    scene.add(streifen);

    /* ------------------------------------------------------------ Scherben (Zerbrechen) */
    var NF = 56;
    var triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.55, -0.35, 0, 0, 0.6, 0], 3));
    triGeo.computeVertexNormals();
    var scherbMat = new THREE.MeshPhongMaterial({ flatShading: true, shininess: 160, specular: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 1 });
    var scherben = new THREE.InstancedMesh(triGeo, scherbMat, NF);
    scherben.frustumCulled = false;
    scherben.visible = false;
    scene.add(scherben);
    var fliegen = [];
    for (var fi = 0; fi < NF; fi++) { fliegen.push({}); }
    var bruch = null;      // { e, t, dir: +1 auseinander / -1 zusammen }

    function bruchStart(e, dir) {
      var col = hsl(THREE, e.D.hue, 0.8, 0.62);
      fliegen.forEach(function (f, k) {
        f.u = (rnd() - 0.5) * 0.9 * e.s; f.v = (rnd() - 0.5) * 1.5 * e.s;
        f.vn = 1.2 + rnd() * 3.4; f.vu = (rnd() - 0.5) * 4; f.vv = (rnd() - 0.2) * 3;
        f.ax = rnd() * TAU; f.ay = rnd() * TAU; f.sx = (rnd() - 0.5) * 10; f.sy = (rnd() - 0.5) * 10;
        f.g = 0.12 + rnd() * 0.25;
        scherben.setColorAt(k, col.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.25));
      });
      scherben.instanceColor.needsUpdate = true;
      bruch = { e: e, t: dir > 0 ? 0 : 1, dir: dir };
      scherben.visible = true;
      var K = window.MudeKlang;
      if (dir > 0 && K && K.bereit && K.bereit()) { K.klirr(0.8); }
    }
    var dummy = new THREE.Object3D();
    function bruchZeichnen() {
      if (!bruch) { scherben.visible = false; return; }
      var e = bruch.e, t = ease(bruch.t), n = -e.seite;   // n zeigt in den Gang
      fliegen.forEach(function (f, k) {
        dummy.position.set(e.x + n * (0.1 + f.vn * t), e.y + f.v + f.vv * t - 3 * t * t, e.z + f.u + f.vu * t);
        dummy.rotation.set(f.ax + f.sx * t, f.ay + f.sy * t, 0);
        dummy.scale.setScalar(f.g * e.s * (1 - t * 0.3));
        dummy.updateMatrix();
        scherben.setMatrixAt(k, dummy.matrix);
      });
      scherben.instanceMatrix.needsUpdate = true;
      scherbMat.opacity = 1 - t * 0.85;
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
      lampe.position.set(kam.x + dir.x * 1.5, kam.y + 0.8, kam.z + dir.z * 1.5);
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
        var wipp = ruhig ? 0 : Math.sin(zeit * 0.8 + e.i) * 0.04;
        o.position.set(e.x, e.y + wipp, e.z);
        o.rotation.set(0, e.seite < 0 ? Math.PI / 2 : -Math.PI / 2, e.roll + (ruhig ? 0 : Math.sin(zeit * 0.3 + e.i * 1.7) * 0.05));
        o.scale.setScalar(Math.max(0.0001, sc));
        o.updateMatrix();
        splitter.setMatrixAt(k, o.matrix);
        c.copy(e.col).lerp(e.colH, e.hover);
        splitter.setColorAt(k, c);
        // der Schein dahinter, an der Wand
        o.position.set(e.x + e.seite * 0.12, e.y, e.z);
        o.rotation.set(0, e.seite < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        o.scale.setScalar(Math.max(0.0001, sc * (3.2 + e.hover)));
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

    function streifenZeichnen(staerke, tempo) {
      streifMat.opacity = staerke * 0.85;
      if (staerke <= 0.01) { return; }
      var len = 0.4 + tempo * 0.09;
      for (var k = 0; k < NS; k++) {
        var s = streifDaten[k];
        s.z += tempo * 0.016 * 2;
        if (s.z > 2) { s.z -= 60; }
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
      var weit = Math.abs(kam.z - e.tz);
      var gierZiel = e.seite < 0 ? -Math.PI / 2 : Math.PI / 2;
      fahrt([
        { dauer: 0.35, bis: { x: 0, y: AUGE, gier: 0, nick: 0 } },
        { dauer: clamp(0.5 + weit / 140, 0.55, 1.5), bis: { z: e.tz, fov: FOV }, jede: function (t) {
          sprungStaerke = Math.sin(Math.PI * t);
          sprungTempo = weit > 6 ? sprungStaerke * 90 : 0;
          kam.fov = FOV + sprungStaerke * (weit > 6 ? 20 : 4);
        } },
        { dauer: 0.55, bis: { gier: gierZiel, fov: FOV }, jede: function () { sprungStaerke = 0; sprungTempo = 0; } },
        { dauer: 0.65, bis: { x: e.tx - e.seite * (1.25 + e.s * 0.45), y: e.y } },
        { dauer: 0.62, bis: { x: e.tx - e.seite * (0.55 + e.s * 0.3) }, dann: null, jede: function (t) {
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
    // Kamera steht vor dem (zerbrochenen) Splitter, ohne Fahrt
    function vorSplitter(e) {
      if (!e) { return; }
      kam.x = e.tx - e.seite * (0.55 + e.s * 0.3); kam.y = e.y; kam.z = e.tz;
      kam.gier = e.seite < 0 ? -Math.PI / 2 : Math.PI / 2; kam.nick = 0; kam.fov = FOV;
      e.x = e.tx; e.z = e.tz;
    }

    // Aus der Schublade zurück in den Gang: Scherben setzen sich zusammen, Kamera tritt zurück
    function zurueck(D) {
      var e = byD.get(D) || aktiv;
      sichtbar(true);
      if (!e) { modus = "gang"; return; }
      if (modus === "schublade" || modus === "zurueck") { vorSplitter(e); }
      modus = "zurueck";
      e.kaputt = 0;
      bruchStart(e, -1);
      fahrt([
        { dauer: 0.6, bis: { x: e.tx - e.seite * (1.6 + e.s * 0.5) }, jede: function (t) { if (bruch) { bruch.t = 1 - t; } },
          dann: function () { bruch = null; } },
        { dauer: 0.7, bis: { x: 0, y: AUGE, gier: e.seite * 0.35, nick: 0 } }
      ], function () { modus = "gang"; aktiv = null; });
    }

    // Seite lädt mit offener Schublade (#erde=616): gleich drin, Gang dahinter vorbereitet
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
      if (touch) { kam.v += dy * 0.05; } else { kam.nick = clamp(kam.nick + dy * 0.002, -0.35, 0.4); }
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

    var ray = new THREE.Raycaster(), maus = new THREE.Vector2();
    function treffer(px, py) {
      if (modus !== "gang" || !W) { return null; }
      maus.set(px / W * 2 - 1, -(py / H) * 2 + 1);
      ray.setFromCamera(maus, camera);
      var hit = ray.intersectObject(splitter, false)[0];
      if (!hit || hit.instanceId === undefined) { return null; }
      var e = E[hit.instanceId];
      return e && e.soll && hit.distance < 70 ? e : null;
    }
    function pick(px, py) { var e = treffer(px, py); hoverE = e; return e ? e.D : null; }

    /* ------------------------------------------------------------ Schilder für js/multiversum.js */
    var v3 = new THREE.Vector3();
    var schilder = { splitter: [], tore: [] };
    function schilderRechnen() {
      schilder.splitter.length = 0;
      schilder.tore.length = 0;
      if (modus === "schublade") { return; }
      var f = H / (2 * Math.tan(camera.fov * Math.PI / 360));
      E.forEach(function (e) {
        if (e.sicht < 0.3 || e.kaputt) { return; }
        v3.set(e.x, e.y - e.s * 0.72, e.z);
        var rel = v3.clone().sub(camera.position), d = rel.length();
        if (d > 46 || rel.dot(dir) < 0.3) { return; }
        v3.project(camera);
        if (v3.z > 1) { return; }
        var px = e.s / d * f;
        schilder.splitter.push({ D: e.D, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, px: px, d: d,
          a: e.sicht * clamp((46 - d) / 12, 0, 1) });
      });
      schilder.splitter.sort(function (a, b) { return a.d - b.d; });
      tore.forEach(function (t) {
        v3.set(0, HOCH - 0.25, t.z);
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
      splitterSetzen(dt);
      bruchZeichnen();
      streifenZeichnen(sprungStaerke, sprungTempo);
      renderer.render(scene, camera);
      schilderRechnen();
      var ms = performance.now() - t0;
      mess = mess ? lerp(mess, ms, 0.05) : ms;
      // zu langsam? Pixeldichte senken
      if (st.echt && mess > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); groesse(W, H); mess = 0; }
    }

    renderer.domElement.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      schicht.aktiv = false;
      document.body.classList.add("mv-ohne-gl");
      api.toast("Die Grafik ist ausgestiegen – du siehst jetzt die Karte.");
    });
    if (window.MudeKlang) { window.MudeKlang.knopf(document.getElementById("mv-klang")); }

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
