/* ==========================================================================
   MUDE – Datenschutz: „Der Schild“ (08.12.2026)

   Die Datenschutzerklärung als begehbare Szene:
     · In der Mitte DU – ein Planet (dein Browser) unter einem Energieschild.
     · Um ihn herum fliegen die Dinge, die es auf MUDE NICHT gibt: Cookies,
       Tracker, Werbung, Newsletter, Formulare, Statistik. Eine kleine eigene
       Physik lässt sie vom Schild abprallen – jeder Treffer schlägt eine Welle
       in den Schild. Mit der Maus kann man sie packen und dagegen werfen
       (am Handy: antippen = dagegen schleudern).
     · Drei Datenströme gehen trotzdem raus – genau die drei aus der
       Erklärung: GitHub (bei jedem Besuch), YouTube-Vorschaubilder (beim
       Laden) und das YouTube-Video, das erst nach einem Klick fließt.
       Der Knopf „Video-Klick simulieren“ zeigt das.

   Aufbau: js/recht-buehne.js (Zeichner, Bildschleife, Leistung).
   Alles wird hier errechnet – keine Bilder, keine fremden Server.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;

  var R_P = 1;       // Planet
  var R_S = 1.72;    // Schild

  var NAMEN = {
    keks: "Cookie", auge: "Tracker", werbung: "Werbung",
    brief: "Newsletter", formular: "Formular", statistik: "Statistik"
  };

  function los() {
    var huelle = D.querySelector("[data-rt-schild]");
    if (!huelle || !W.RechtBuehne) { return; }
    var canvas = huelle.querySelector(".rt-hero__canvas");
    var buehne = huelle.querySelector(".rt-hero__buehne");
    var b = W.RechtBuehne({ huelle: huelle, canvas: canvas, buehne: buehne, fov: 34 });
    if (!b) { return; }

    var THREE = b.THREE, scene = b.scene, camera = b.camera, renderer = b.renderer;
    var ruhig = b.reduziert;
    var env = b.umgebung();
    var maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);

    /* ---------------------------------------------------------------- Licht */
    scene.add(new THREE.AmbientLight(0x8aa4ff, 0.42));
    var SONNE = new THREE.Vector3(-0.55, 0.38, 0.75).normalize();
    var sonne = new THREE.DirectionalLight(0xfff1dc, 2.3);
    sonne.position.copy(SONNE).multiplyScalar(10);
    scene.add(sonne);
    var kante = new THREE.DirectionalLight(0x7dd3fc, 1.4);
    kante.position.set(3, 2, -4);
    scene.add(kante);
    var rot = new THREE.PointLight(0xff3b30, 6, 9, 2);
    rot.position.set(-2.6, -1.4, 2.2);
    scene.add(rot);

    /* ----------------------------------------------------------- Hilfsmittel */
    function leinwand(w, h, malen) {
      var c = D.createElement("canvas");
      c.width = w; c.height = h;
      malen(c.getContext("2d"), w, h);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      return t;
    }
    var glanzTex = leinwand(128, 128, function (g, w) {
      var r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, "rgba(255,255,255,1)");
      r.addColorStop(0.25, "rgba(255,255,255,.55)");
      r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r; g.fillRect(0, 0, w, w);
    });
    function glanz(farbe, groesse, staerke) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glanzTex, color: farbe, transparent: true, opacity: staerke,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      s.scale.setScalar(groesse);
      return s;
    }

    /* --------------------------------------------------------------- Welt */
    var welt = new THREE.Group();
    scene.add(welt);

    // Planet „DU“ – Kontinente, Städte, Eis und Wolken werden EINMAL in JavaScript als Karte
    // errechnet (Perlin-Rauschen). Vorher stand das Rauschen im Shader: Windows brauchte beim
    // ersten Besuch Sekunden, um ihn zu übersetzen, und die Seite stockte so lange.
    function rauschen(seed) {
      var p = new Uint8Array(512), i, j, t, s = seed;
      for (i = 0; i < 256; i++) { p[i] = i; }
      for (i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; j = s % (i + 1); t = p[i]; p[i] = p[j]; p[j] = t; }
      for (i = 0; i < 256; i++) { p[i + 256] = p[i]; }
      function fade(x) { return x * x * x * (x * (x * 6 - 15) + 10); }
      function lerp(a, b, x) { return a + x * (b - a); }
      function grad(h, x, y, z) { h &= 15; var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
      return function (x, y, z) {
        var fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
        var X = fx & 255, Y = fy & 255, Z = fz & 255;
        x -= fx; y -= fy; z -= fz;
        var u = fade(x), v = fade(y), w = fade(z);
        var A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
        return lerp(lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
                    lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
      };
    }
    function fbm(n, x, y, z, okt) {
      var s = 0, a = 0.5, f = 1;
      for (var o = 0; o < okt; o++) { s += a * n(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
      return s;
    }
    function stelle(arr, anteil) {
      var probe = [];
      for (var i = 0; i < arr.length; i += 7) { probe.push(arr[i]); }
      probe.sort(function (a, b) { return a - b; });
      return probe[Math.min(probe.length - 1, Math.floor(anteil * probe.length))];
    }
    function sanft(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    function misch(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

    function planetKarten() {
      var BW = 400, BH = 200, N = BW * BH;
      var nLand = rauschen(1208), nWolke = rauschen(77), nStadt = rauschen(4242);
      var hoehe = new Float32Array(N), wolke = new Float32Array(N), stadt = new Float32Array(N), pol = new Float32Array(N);
      var x, y, i;
      for (y = 0; y < BH; y++) {
        // Zuordnung wie bei THREE.SphereGeometry (Zeile 0 der Leinwand = Nordpol)
        var theta = (y + 0.5) / BH * Math.PI, st = Math.sin(theta), py = Math.cos(theta);
        for (x = 0; x < BW; x++) {
          var phi = (x + 0.5) / BW * Math.PI * 2;
          var px = -Math.cos(phi) * st, pz = Math.sin(phi) * st;
          i = y * BW + x;
          hoehe[i] = fbm(nLand, px * 1.7 + 3.1, py * 1.7 + 1.7, pz * 1.7 + 0.4, 5);
          wolke[i] = fbm(nWolke, px * 2.2, py * 3.6, pz * 2.2, 4);
          stadt[i] = nStadt(px * 30, py * 30, pz * 30);
          pol[i] = Math.abs(py) + 0.07 * nLand(px * 6, py * 6, pz * 6);
        }
      }
      var schwelle = stelle(hoehe, 0.62), hMax = stelle(hoehe, 0.995), hMin = stelle(hoehe, 0.005);
      var wSchwelle = stelle(wolke, 0.5), wMax = stelle(wolke, 0.97);
      function leinwand() {
        var c = D.createElement("canvas"); c.width = BW; c.height = BH;
        var g = c.getContext("2d");
        return { c: c, g: g, bild: g.createImageData(BW, BH) };
      }
      var kF = leinwand(), kD = leinwand(), kW = leinwand();
      var TIEF = [0.015, 0.05, 0.16], FLACH = [0.05, 0.24, 0.52], GRUEN = [0.11, 0.33, 0.15], OLIV = [0.3, 0.36, 0.17], BRAUN = [0.46, 0.37, 0.22], SCHNEE = [0.86, 0.88, 0.93], EIS = [0.9, 0.95, 1];
      for (i = 0; i < N; i++) {
        var h = hoehe[i], f, land = sanft(schwelle - 0.01, schwelle + 0.01, h);
        var tief = (schwelle - h) / (schwelle - hMin), berg = (h - schwelle) / (hMax - schwelle);
        var meer = misch(FLACH, TIEF, Math.pow(Math.max(0, Math.min(1, tief)), 0.45));
        var boden = berg < 0.3 ? misch(GRUEN, OLIV, berg / 0.3) : (berg < 0.62 ? misch(OLIV, BRAUN, (berg - 0.3) / 0.32) : misch(BRAUN, SCHNEE, sanft(0.7, 0.9, berg)));
        f = misch(meer, boden, land);
        var eis = sanft(0.78, 0.86, pol[i]);
        f = misch(f, EIS, eis);
        var licht = land * (1 - eis) * sanft(0.3, 0.6, stadt[i]) * sanft(0.0, 0.25, berg) * (1 - sanft(0.55, 0.8, berg));
        var w = sanft(wSchwelle, wMax, wolke[i]);
        var o = i * 4;
        kF.bild.data[o] = f[0] * 255; kF.bild.data[o + 1] = f[1] * 255; kF.bild.data[o + 2] = f[2] * 255; kF.bild.data[o + 3] = 255;
        kD.bild.data[o] = land * 255; kD.bild.data[o + 1] = licht * 255; kD.bild.data[o + 2] = eis * 255; kD.bild.data[o + 3] = 255;
        kW.bild.data[o] = w * 255; kW.bild.data[o + 1] = w * 255; kW.bild.data[o + 2] = w * 255; kW.bild.data[o + 3] = 255;
      }
      return [kF, kD, kW].map(function (k) {
        k.g.putImageData(k.bild, 0, 0);
        var t = new THREE.CanvasTexture(k.c);
        t.colorSpace = THREE.NoColorSpace;   // eigene Werte, der Shader gibt sie direkt aus
        t.anisotropy = maxAniso;
        return t;
      });
    }
    var karten = planetKarten();

    var KUGEL_VS = "varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
    var planetMat = new THREE.ShaderMaterial({
      uniforms: { uSonne: { value: SONNE }, uFarbe: { value: karten[0] }, uDaten: { value: karten[1] } },
      vertexShader: KUGEL_VS,
      fragmentShader: [
        "uniform vec3 uSonne; uniform sampler2D uFarbe; uniform sampler2D uDaten;",
        "varying vec2 vUv; varying vec3 vN; varying vec3 vW;",
        "void main(){",
        "  vec3 c = texture2D(uFarbe, vUv).rgb;",
        "  vec3 d = texture2D(uDaten, vUv).rgb;",
        "  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);",
        "  float dl = dot(N, uSonne);",
        "  float licht = smoothstep(-.12, .4, dl);",
        "  vec3 farbe = c * (.035 + 1.15 * licht);",
        "  vec3 H = normalize(uSonne + V);",
        "  farbe += vec3(1., .9, .75) * pow(max(dot(N, H), 0.), 70.) * (1. - d.r) * (1. - d.b) * licht * .9;",
        "  farbe += vec3(1., .6, .24) * d.g * smoothstep(.15, -.25, dl) * 1.7;",
        "  float rand = pow(1. - max(dot(N, V), 0.), 3.);",
        "  farbe += vec3(.35, .62, 1.) * rand * .7 * (.25 + licht);",
        "  gl_FragColor = vec4(farbe, 1.);",
        "}"
      ].join("\n")
    });
    var planet = new THREE.Mesh(new THREE.SphereGeometry(R_P, 96, 64), planetMat);
    planet.rotation.z = 0.35;
    welt.add(planet);

    // Wolken
    var wolkenMat = new THREE.ShaderMaterial({
      uniforms: { uSonne: { value: SONNE }, uWolken: { value: karten[2] } },
      transparent: true, depthWrite: false,
      vertexShader: KUGEL_VS,
      fragmentShader: [
        "uniform vec3 uSonne; uniform sampler2D uWolken; varying vec2 vUv; varying vec3 vN; varying vec3 vW;",
        "void main(){",
        "  float a = texture2D(uWolken, vUv).r * .7;",
        "  float licht = smoothstep(-.1, .45, dot(normalize(vN), uSonne));",
        "  gl_FragColor = vec4(vec3(.95, .97, 1.) * (.06 + licht), a * (.25 + .75 * licht));",
        "}"
      ].join("\n")
    });
    var wolken = new THREE.Mesh(new THREE.SphereGeometry(R_P * 1.018, 64, 48), wolkenMat);
    wolken.rotation.z = 0.35;
    welt.add(wolken);

    // Atmosphäre (Leuchtsaum)
    var luft = new THREE.Mesh(new THREE.SphereGeometry(R_P * 1.09, 64, 48), new THREE.ShaderMaterial({
      uniforms: { uSonne: { value: SONNE } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: [
        "uniform vec3 uSonne; varying vec3 vN; varying vec3 vW;",
        "void main(){",
        "  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);",
        "  float f = pow(1. - max(dot(N, V), 0.), 4.);",
        "  float licht = .35 + .9 * smoothstep(-.3, .6, dot(N, uSonne));",
        "  gl_FragColor = vec4(vec3(.32, .62, 1.) * f * licht * 1.6, 1.);",
        "}"
      ].join("\n")
    }));
    welt.add(luft);

    // Der Schild: Ikosaeder-Netz mit Kanten, Fresnel-Saum und Trefferwellen
    var schildGeo = new THREE.IcosahedronGeometry(R_S, 7);
    var anz = schildGeo.attributes.position.count, bary = new Float32Array(anz * 3);
    for (var bi = 0; bi < anz; bi++) { bary[bi * 3 + (bi % 3)] = 1; }
    schildGeo.setAttribute("bary", new THREE.BufferAttribute(bary, 3));
    var TREFFER = 8, trefferListe = [], trefferPos = 0;
    for (var ti = 0; ti < TREFFER; ti++) { trefferListe.push(new THREE.Vector4(0, 1, 0, -99)); }
    var schildMat = new THREE.ShaderMaterial({
      uniforms: {
        uZeit: { value: 0 },
        uTreffer: { value: trefferListe },
        uFarbe: { value: new THREE.Vector3(0.36, 0.78, 1.0) },
        uRot: { value: new THREE.Vector3(1.0, 0.25, 0.18) },
        uStaerke: { value: 1 }
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      extensions: { derivatives: true },
      vertexShader: [
        "attribute vec3 bary; varying vec3 vBary; varying vec3 vN; varying vec3 vW;",
        "void main(){",
        "  vBary = bary;",
        "  vN = normalize(mat3(modelMatrix) * normal);",
        "  vec4 w = modelMatrix * vec4(position, 1.);",
        "  vW = w.xyz;",
        "  gl_Position = projectionMatrix * viewMatrix * w;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uZeit; uniform vec4 uTreffer[" + TREFFER + "]; uniform vec3 uFarbe; uniform vec3 uRot; uniform float uStaerke;",
        "varying vec3 vBary; varying vec3 vN; varying vec3 vW;",
        "void main(){",
        "  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);",
        "  float fr = pow(1. - abs(dot(N, V)), 2.3);",
        "  vec3 fw = fwidth(vBary);",
        "  vec3 k = smoothstep(vec3(0.), fw * 1.5, vBary);",
        "  float linie = 1. - min(min(k.x, k.y), k.z);",
        "  vec3 n = normalize(vW);",
        "  float welle = 0., blitz = 0.;",
        "  for (int i = 0; i < " + TREFFER + "; i++){",
        "    vec4 t = uTreffer[i];",
        "    float alter = uZeit - t.w;",
        "    if (alter < 0. || alter > 2.4) { continue; }",
        "    float ang = acos(clamp(dot(n, t.xyz), -1., 1.));",
        "    float front = alter * 1.75;",
        "    welle += exp(-pow((ang - front) * 9., 2.)) * (1. - alter / 2.4);",
        "    blitz += exp(-ang * 7.) * exp(-alter * 4.5);",
        "  }",
        "  welle = min(welle, 1.3); blitz = min(blitz, 1.1);",
        "  float scan = smoothstep(.985, 1., sin(n.y * 13. - uZeit * 1.6)) * .45;",
        "  float hinten = gl_FrontFacing ? 1. : .38;",
        "  vec3 farbe = uFarbe * (.025 + fr * .5 + linie * (.05 + fr * .75) + scan * fr) * uStaerke",
        "             + mix(uFarbe, uRot, .7) * (welle * (.42 + linie * 1.7) + blitz * 1.5);",
        "  gl_FragColor = vec4(farbe * hinten, 1.);",
        "}"
      ].join("\n")
    });
    var schild = new THREE.Mesh(schildGeo, schildMat);
    scene.add(schild);   // nicht in der drehbaren Welt: Wellen rechnen in Weltrichtung

    function treffer(n, staerke, zeit) {
      var t = trefferListe[trefferPos];
      t.set(n.x, n.y, n.z, zeit);
      trefferPos = (trefferPos + 1) % TREFFER;
      abgewehrt += 1;
      zaehlerAlt = true;
    }

    /* ------------------------------------------------- Stationen und Ströme */
    var FARBE = { immer: 0xfbbf24, laden: 0x7dd3fc, klick: 0x34d399 };

    function station(art) {
      var g = new THREE.Group();
      var metall = new THREE.MeshStandardMaterial({ color: 0x141c36, metalness: 0.85, roughness: 0.28, envMap: env, envMapIntensity: 1.4 });
      if (art === "github") {
        // kleines Rechenzentrum: drei Schübe mit Lichtleisten
        var led = new THREE.MeshBasicMaterial({ color: FARBE.immer });
        for (var i = 0; i < 3; i++) {
          var s = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.38), metall);
          s.position.y = (i - 1) * 0.16;
          g.add(s);
          var l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.018, 0.01), led);
          l.position.set(-0.02, (i - 1) * 0.16, 0.196);
          g.add(l);
          var p = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: i === 1 ? 0x34d399 : 0xfbbf24 }));
          p.position.set(0.23, (i - 1) * 0.16, 0.196);
          g.add(p);
        }
        g.add(glanz(FARBE.immer, 1.6, 0.35));
      } else if (art === "vorschau") {
        // ein schwebendes Vorschaubild
        var bild = leinwand(320, 200, function (c, w, h) {
          var gr = c.createLinearGradient(0, 0, 0, h);
          gr.addColorStop(0, "#1b3a8a"); gr.addColorStop(0.6, "#7dd3fc"); gr.addColorStop(1, "#fbbf24");
          c.fillStyle = gr; c.fillRect(0, 0, w, h);
          c.fillStyle = "#fff6d5"; c.beginPath(); c.arc(w * 0.72, h * 0.36, 26, 0, 7); c.fill();
          c.fillStyle = "#0b1a44"; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.3, h * 0.5); c.lineTo(w * 0.55, h); c.fill();
          c.fillStyle = "#13265e"; c.beginPath(); c.moveTo(w * 0.35, h); c.lineTo(w * 0.62, h * 0.58); c.lineTo(w, h); c.fill();
          c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.arc(w / 2, h / 2, 34, 0, 7); c.fill();
          c.fillStyle = "#fff"; c.beginPath(); c.moveTo(w / 2 - 11, h / 2 - 17); c.lineTo(w / 2 + 17, h / 2); c.lineTo(w / 2 - 11, h / 2 + 17); c.fill();
          c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
        });
        var flaeche = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), new THREE.MeshBasicMaterial({ map: bild, toneMapped: false }));
        g.add(flaeche);
        var rahmen = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.51, 0.03), metall);
        rahmen.position.z = -0.02;
        g.add(rahmen);
        g.userData.zurKamera = true;
        g.add(glanz(FARBE.laden, 1.7, 0.32));
      } else {
        // Video: abgerundeter roter Knopf mit weißem Dreieck
        var form = new THREE.Shape(), bw = 0.62, bh = 0.44, r = 0.12;
        form.moveTo(-bw / 2 + r, -bh / 2);
        form.lineTo(bw / 2 - r, -bh / 2); form.quadraticCurveTo(bw / 2, -bh / 2, bw / 2, -bh / 2 + r);
        form.lineTo(bw / 2, bh / 2 - r); form.quadraticCurveTo(bw / 2, bh / 2, bw / 2 - r, bh / 2);
        form.lineTo(-bw / 2 + r, bh / 2); form.quadraticCurveTo(-bw / 2, bh / 2, -bw / 2, bh / 2 - r);
        form.lineTo(-bw / 2, -bh / 2 + r); form.quadraticCurveTo(-bw / 2, -bh / 2, -bw / 2 + r, -bh / 2);
        var knopfMat = new THREE.MeshStandardMaterial({ color: 0xe2231a, roughness: 0.35, metalness: 0.1, envMap: env, emissive: 0x330000 });
        var knopf = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 }), knopfMat);
        knopf.position.z = -0.045;
        g.add(knopf);
        var drei = new THREE.Shape();
        drei.moveTo(-0.07, -0.1); drei.lineTo(0.12, 0); drei.lineTo(-0.07, 0.1); drei.lineTo(-0.07, -0.1);
        var dreieck = new THREE.Mesh(new THREE.ExtrudeGeometry(drei, { depth: 0.03, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, envMap: env }));
        dreieck.position.z = 0.07;
        g.add(dreieck);
        g.userData.knopfMat = knopfMat;
        g.userData.zurKamera = true;
        var gl = glanz(FARBE.klick, 1.8, 0);
        g.add(gl);
        g.userData.glanz = gl;
      }
      return g;
    }

    var STATIONEN = [
      { id: "github", pos: new THREE.Vector3(-1.1, 1.85, -0.4), farbe: FARBE.immer, tempo: 0.22, an: 1 },
      { id: "vorschau", pos: new THREE.Vector3(2.8, 0.85, -0.45), farbe: FARBE.laden, tempo: 0.18, an: 1 },
      { id: "video", pos: new THREE.Vector3(1.95, -2.0, 0.55), farbe: FARBE.klick, tempo: 0.3, an: 0 }
    ];

    var STROM_VS = [
      "attribute float aT; attribute float aSeed; attribute float aRein;",
      "uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uZeit; uniform float uTempo; uniform float uAn; uniform float uGroesse; uniform float uPx;",
      "varying float vA; varying float vRein;",
      "vec3 bez(float s){ float u = 1. - s; return u * u * uA + 2. * u * s * uC + s * s * uB; }",
      "void main(){",
      "  float s = fract(aT + uZeit * uTempo * (.75 + .5 * aSeed));",
      "  if (aRein > .5) { s = 1. - s; }",
      "  vec3 p = bez(s);",
      "  vec3 tang = normalize(bez(min(s + .01, 1.)) - bez(max(s - .01, 0.)));",
      "  vec3 q = normalize(cross(tang, vec3(.0, 1., .001)));",
      "  vec3 r = cross(tang, q);",
      "  float a = aSeed * 6.2831 + uZeit * 2.3;",
      "  p += (q * cos(a) + r * sin(a)) * .045 * (.4 + aSeed);",
      "  vec4 mv = modelViewMatrix * vec4(p, 1.);",
      "  gl_Position = projectionMatrix * mv;",
      "  gl_PointSize = uGroesse * uPx * (aRein > .5 ? 1.35 : 1.) / -mv.z;",
      "  vA = uAn * sin(3.14159 * s);",
      "  vRein = aRein;",
      "}"
    ].join("\n");
    var STROM_FS = [
      "uniform vec3 uFarbe; varying float vA; varying float vRein;",
      "void main(){",
      "  vec2 d = gl_PointCoord - .5;",
      "  float m = vRein > .5 ? (1. - smoothstep(.28, .4, max(abs(d.x), abs(d.y)))) * .8 : smoothstep(.5, 0., length(d));",
      "  vec3 c = vRein > .5 ? mix(uFarbe, vec3(1.), .6) : uFarbe;",
      "  gl_FragColor = vec4(c * m * vA * 1.4, 1.);",
      "}"
    ].join("\n");

    var stroeme = [];
    var punktGroesse = { value: 1 };
    // Verlauf eines Stroms (Bezier vom Planeten zur Station) und der Durchlass-Ring im Schild.
    // Wird bei jeder Größenänderung neu gelegt, weil die Stationen am Handy näher rücken.
    var Z_ACHSE = new THREE.Vector3(0, 0, 1), P = new THREE.Vector3(), P2 = new THREE.Vector3();
    function stromLegen(s) {
      var st = s.st, A = s.A, B = s.B, C = s.C;
      var richtung = P.copy(st.basis).normalize();
      A.copy(richtung).multiplyScalar(R_P * 1.03);
      B.copy(st.basis).addScaledVector(richtung, -0.32);
      C.copy(A).add(B).multiplyScalar(0.5);
      C.addScaledVector(P2.copy(C).normalize(), 0.55);
      function bez(t, ziel) { var u = 1 - t; return ziel.set(0, 0, 0).addScaledVector(A, u * u).addScaledVector(C, 2 * u * t).addScaledVector(B, t * t); }
      var s0 = 0.5, beste = 9;
      for (var k = 0; k <= 80; k++) {
        var ab = Math.abs(bez(k / 80, P).length() - R_S);
        if (ab < beste) { beste = ab; s0 = k / 80; }
      }
      bez(s0, s.tor.position);
      bez(Math.min(1, s0 + 0.02), P2).sub(s.tor.position).normalize();
      s.tor.quaternion.setFromUnitVectors(Z_ACHSE, P2);
      s.torGlanz.position.copy(s.tor.position);
      st.objekt.position.copy(st.basis);
    }

    STATIONEN.forEach(function (st) {
      var g = station(st.id);
      g.position.copy(st.pos);
      welt.add(g);
      st.objekt = g;
      st.basis = st.pos.clone();

      var A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
      var n = Math.round(110 * Math.max(0.5, b.dichte));
      var aT = new Float32Array(n), aSeed = new Float32Array(n), aRein = new Float32Array(n), pos = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) { aT[i] = Math.random(); aSeed[i] = Math.random(); aRein[i] = i % 4 === 0 ? 1 : 0; }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aT", new THREE.BufferAttribute(aT, 1));
      geo.setAttribute("aSeed", new THREE.BufferAttribute(aSeed, 1));
      geo.setAttribute("aRein", new THREE.BufferAttribute(aRein, 1));
      var farbe = new THREE.Color(st.farbe);
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uA: { value: A }, uB: { value: B }, uC: { value: C },
          uZeit: { value: 0 }, uTempo: { value: ruhig ? st.tempo * 0.25 : st.tempo },
          uAn: { value: st.an }, uGroesse: { value: 0.075 }, uPx: punktGroesse,
          uFarbe: { value: new THREE.Vector3(farbe.r, farbe.g, farbe.b) }
        },
        vertexShader: STROM_VS, fragmentShader: STROM_FS,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      var punkte = new THREE.Points(geo, mat);
      punkte.frustumCulled = false;
      welt.add(punkte);

      // Durchlass im Schild: ein leuchtender Ring dort, wo der Strom den Schild kreuzt
      var tor = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 40), new THREE.MeshBasicMaterial({
        color: st.farbe, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      welt.add(tor);
      var torGlanz = glanz(st.farbe, 0.55, 0.5);
      welt.add(torGlanz);

      var strom = { st: st, mat: mat, tor: tor, torGlanz: torGlanz, an: st.an, ziel: st.an, A: A, B: B, C: C };
      stromLegen(strom);
      stroeme.push(strom);
    });

    /* ------------------------------------------------- Die Störenfriede */
    var gemeinsam = {};
    function stoff(farbe, rau, glanzStaerke) {
      return new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: 0, envMap: env, envMapIntensity: glanzStaerke == null ? 0.6 : glanzStaerke });
    }

    function keks() {
      if (!gemeinsam.keks) {
        var geo = new THREE.SphereGeometry(0.27, 36, 16), pos = geo.attributes.position, v = new THREE.Vector3();
        for (var i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i);
          var a = Math.atan2(v.z, v.x);
          var k = 1 + 0.05 * Math.sin(a * 7 + 1.3) + 0.03 * Math.sin(a * 13 + 0.4);
          v.x *= k; v.z *= k; v.y *= 0.36;
          pos.setXYZ(i, v.x, v.y, v.z);
        }
        geo.computeVertexNormals();
        gemeinsam.keks = { geo: geo, teig: stoff(0xc98a4b, 0.85, 0.35), chip: stoff(0x3a2214, 0.5, 0.8), chipGeo: new THREE.IcosahedronGeometry(0.045, 0) };
      }
      var G = gemeinsam.keks, g = new THREE.Group();
      g.add(new THREE.Mesh(G.geo, G.teig));
      for (var j = 0; j < 10; j++) {
        var ang = j * 2.39996, rr = 0.05 + 0.15 * Math.sqrt((j + 0.5) / 10), oben = j % 3 !== 2;
        var m = new THREE.Mesh(G.chipGeo, G.chip);
        m.position.set(Math.cos(ang) * rr, (oben ? 1 : -1) * 0.08, Math.sin(ang) * rr);
        m.rotation.set(j, j * 1.7, 0);
        g.add(m);
      }
      return g;
    }

    function auge() {
      if (!gemeinsam.auge) {
        gemeinsam.auge = {
          apfel: new THREE.SphereGeometry(0.2, 32, 20),
          iris: new THREE.SphereGeometry(0.202, 32, 6, 0, Math.PI * 2, 0, 0.5),
          pupille: new THREE.SphereGeometry(0.204, 24, 4, 0, Math.PI * 2, 0, 0.22),
          weiss: stoff(0xf3f6fb, 0.2, 1.1),
          rot: new THREE.MeshStandardMaterial({ color: 0xe2231a, emissive: 0x7a0b06, roughness: 0.3, envMap: env }),
          schwarz: stoff(0x05060a, 0.2, 1.2)
        };
      }
      var G = gemeinsam.auge, g = new THREE.Group();
      g.add(new THREE.Mesh(G.apfel, G.weiss));
      var iris = new THREE.Mesh(G.iris, G.rot); iris.rotation.x = Math.PI / 2; g.add(iris);
      var pup = new THREE.Mesh(G.pupille, G.schwarz); pup.rotation.x = Math.PI / 2; g.add(pup);
      return g;
    }

    function tafel(art) {
      // Werbung, Newsletter und Formular: flache Gegenstände mit bemalter Vorder- und Rückseite
      if (!gemeinsam[art]) {
        var tex, groesse, rand;
        if (art === "werbung") {
          groesse = [0.52, 0.32, 0.05]; rand = 0xff6b1a;
          tex = leinwand(320, 200, function (g, w, h) {
            var gr = g.createLinearGradient(0, 0, w, h);
            gr.addColorStop(0, "#ffd23f"); gr.addColorStop(1, "#ff6b1a");
            g.fillStyle = gr; g.fillRect(0, 0, w, h);
            g.fillStyle = "#e2231a"; g.font = "118px Bangers, Impact, sans-serif";
            g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("-50%", w / 2, h / 2 + 6);
            g.strokeStyle = "#fff"; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
          });
        } else if (art === "brief") {
          groesse = [0.5, 0.32, 0.03]; rand = 0xe6ebf8;
          tex = leinwand(320, 200, function (g, w, h) {
            g.fillStyle = "#f4f6fb"; g.fillRect(0, 0, w, h);
            g.strokeStyle = "#9aa7c7"; g.lineWidth = 5;
            g.beginPath(); g.moveTo(6, 8); g.lineTo(w / 2, h * 0.58); g.lineTo(w - 6, 8); g.stroke();
            g.beginPath(); g.moveTo(6, h - 8); g.lineTo(w * 0.4, h * 0.48); g.moveTo(w - 6, h - 8); g.lineTo(w * 0.6, h * 0.48); g.stroke();
            g.fillStyle = "#e2231a"; g.beginPath(); g.arc(w / 2, h * 0.58, 30, 0, 7); g.fill();
            g.fillStyle = "#fff"; g.font = "bold 40px Barlow, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText("@", w / 2, h * 0.58 + 1);
          });
        } else {
          groesse = [0.34, 0.46, 0.02]; rand = 0xe6ebf8;
          tex = leinwand(200, 270, function (g, w, h) {
            g.fillStyle = "#fbfcff"; g.fillRect(0, 0, w, h);
            g.fillStyle = "#1b2a55"; g.font = "bold 22px Barlow, Arial, sans-serif"; g.fillText("FORMULAR", 18, 34);
            g.strokeStyle = "#b9c3dc"; g.lineWidth = 3;
            for (var i = 0; i < 6; i++) {
              var y = 70 + i * 32;
              g.strokeRect(18, y - 14, 16, 16);
              g.beginPath(); g.moveTo(44, y); g.lineTo(w - 18, y); g.stroke();
            }
            g.strokeStyle = "#e2231a"; g.lineWidth = 4;
            g.beginPath(); g.moveTo(20, 60); g.lineTo(27, 68); g.lineTo(36, 52); g.stroke();
          });
        }
        var seite = new THREE.MeshStandardMaterial({ color: rand, roughness: 0.6, envMap: env, envMapIntensity: 0.5 });
        var bildMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, envMap: env, envMapIntensity: 0.35 });
        gemeinsam[art] = { geo: new THREE.BoxGeometry(groesse[0], groesse[1], groesse[2]), mats: [seite, seite, seite, seite, bildMat, bildMat] };
      }
      var G = gemeinsam[art];
      return new THREE.Mesh(G.geo, G.mats);
    }

    function statistik() {
      if (!gemeinsam.statistik) {
        gemeinsam.statistik = {
          sockel: new THREE.BoxGeometry(0.44, 0.04, 0.2),
          saeule: new THREE.BoxGeometry(0.09, 1, 0.09),
          sockelMat: new THREE.MeshStandardMaterial({ color: 0x1b2440, metalness: 0.7, roughness: 0.3, envMap: env }),
          farben: [0xfbbf24, 0x7dd3fc, 0xe2231a].map(function (f) { return new THREE.MeshStandardMaterial({ color: f, emissive: f, emissiveIntensity: 0.25, roughness: 0.35, envMap: env }); })
        };
      }
      var G = gemeinsam.statistik, g = new THREE.Group();
      var sockel = new THREE.Mesh(G.sockel, G.sockelMat); sockel.position.y = -0.14; g.add(sockel);
      [0.14, 0.28, 0.2].forEach(function (hoehe, i) {
        var s = new THREE.Mesh(G.saeule, G.farben[i]);
        s.scale.y = hoehe;
        s.position.set(-0.13 + i * 0.13, -0.12 + hoehe / 2, 0);
        g.add(s);
      });
      return g;
    }

    var BAUER = {
      keks: keks, auge: auge, statistik: statistik,
      werbung: function () { return tafel("werbung"); },
      brief: function () { return tafel("brief"); },
      formular: function () { return tafel("formular"); }
    };
    var RADIUS = { keks: 0.29, auge: 0.22, werbung: 0.3, brief: 0.29, formular: 0.28, statistik: 0.26 };

    var koerper = [];
    function neuerKoerper(typ, p, v, leben) {
      var m = BAUER[typ]();
      scene.add(m);
      var gl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glanzTex, color: 0xff3b30, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      gl.scale.setScalar(1.1);
      m.add(gl);
      var k = {
        typ: typ, m: m, gl: gl, r: RADIUS[typ],
        p: p.clone(), v: v.clone(),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
        w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(ruhig ? 0.3 : 2.2),
        blitz: 0, letzterTreffer: -9, leben: leben || Infinity, alter: 0
      };
      m.position.copy(k.p);
      koerper.push(k);
      return k;
    }
    function entferne(k) {
      scene.remove(k.m);
      k.gl.material.dispose();
      koerper.splice(koerper.indexOf(k), 1);
    }

    var START = ["keks", "keks", "keks", "keks", "auge", "auge", "werbung", "werbung", "brief", "brief", "formular", "statistik", "keks", "auge", "werbung", "statistik"];
    var anzahl = Math.max(8, Math.round(START.length * Math.min(1.2, b.dichte)));
    var v0 = new THREE.Vector3(), p0 = new THREE.Vector3();
    for (var si = 0; si < anzahl; si++) {
      var typ = START[si % START.length];
      var theta = si * 2.39996 + 0.4, hoch = (Math.random() - 0.5) * 2.6;
      var rad = 2.5 + Math.random() * 1.3;
      p0.set(Math.cos(theta) * rad, hoch, Math.min(0.6, Math.sin(theta) * rad * 0.7));
      v0.set(-Math.sin(theta), (Math.random() - 0.5) * 0.4, Math.cos(theta)).multiplyScalar(ruhig ? 0 : 0.9 + Math.random() * 0.8);
      neuerKoerper(typ, p0, v0);
    }

    /* --------------------------------------------------------------- Physik */
    var ANZUG = ruhig ? 0.35 : 1.05, WIRBEL = ruhig ? 0 : 0.42, DAEMPF = 0.12, ABPRALL = 0.84;
    // vorn knapp: so fliegt nichts vor dem Planeten vorbei und wirkt, als wäre es im Schild
    var grenze = { links: -4.2, rechts: 4.6, oben: 3.0, unten: -3.0, vorn: 0.85, hinten: -2.2 };
    var gegriffen = null, griffZiel = new THREE.Vector3(), griffAlt = new THREE.Vector3(), wurf = new THREE.Vector3();
    var tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), nrm = new THREE.Vector3(), dq = new THREE.Quaternion();
    var abgewehrt = 0, zaehlerAlt = false;

    function wand(k, h) {
      var f = 9;
      if (k.p.x < grenze.links) { k.v.x += (grenze.links - k.p.x) * f * h; }
      if (k.p.x > grenze.rechts) { k.v.x -= (k.p.x - grenze.rechts) * f * h; }
      if (k.p.y > grenze.oben) { k.v.y -= (k.p.y - grenze.oben) * f * h; }
      if (k.p.y < grenze.unten) { k.v.y += (grenze.unten - k.p.y) * f * h; }
      if (k.p.z > grenze.vorn) { k.v.z -= (k.p.z - grenze.vorn) * f * h; }
      if (k.p.z < grenze.hinten) { k.v.z += (grenze.hinten - k.p.z) * f * h; }
    }

    function physik(dt, zeit) {
      var SUB = 3, h = dt / SUB, i, j, k, a, c;
      for (var s = 0; s < SUB; s++) {
        for (i = 0; i < koerper.length; i++) {
          k = koerper[i];
          if (k === gegriffen) {
            tmp.copy(griffZiel).sub(k.p).multiplyScalar(18);
            k.v.lerp(tmp, Math.min(1, h * 22));
          } else {
            var d = k.p.length() || 1;
            nrm.copy(k.p).divideScalar(d);
            k.v.addScaledVector(nrm, -ANZUG * h * (d > R_S + 0.6 ? 1 : 0.6));
            tmp.set(-nrm.z, 0, nrm.x);
            k.v.addScaledVector(tmp, WIRBEL * h);
            wand(k, h);
            k.v.multiplyScalar(Math.exp(-DAEMPF * h));
          }
          var sp = k.v.length();
          if (sp > 10) { k.v.multiplyScalar(10 / sp); }
          k.p.addScaledVector(k.v, h);

          // Schild
          var d2 = k.p.length(), rand = R_S + k.r;
          if (d2 < rand) {
            nrm.copy(k.p).divideScalar(d2 || 1);
            var vn = k.v.dot(nrm);
            if (vn < 0) {
              k.v.addScaledVector(nrm, -(1 + ABPRALL) * vn);
              tmp.crossVectors(nrm, k.v);
              k.w.addScaledVector(tmp, 0.9);
              if (-vn > 0.35 && zeit - k.letzterTreffer > 0.16) {
                treffer(nrm, -vn, zeit);
                k.letzterTreffer = zeit;
                k.blitz = Math.min(1, 0.45 + -vn * 0.18);
              }
            }
            k.p.copy(nrm).multiplyScalar(rand);
          }
        }
        // Zusammenstöße untereinander
        for (i = 0; i < koerper.length; i++) {
          a = koerper[i];
          for (j = i + 1; j < koerper.length; j++) {
            c = koerper[j];
            tmp.subVectors(c.p, a.p);
            var dd = tmp.lengthSq(), rr = a.r + c.r;
            if (dd >= rr * rr || dd < 1e-8) { continue; }
            dd = Math.sqrt(dd);
            nrm.copy(tmp).divideScalar(dd);
            var mA = a === gegriffen ? 0 : 1, mC = c === gegriffen ? 0 : 1;
            if (mA + mC === 0) { continue; }
            var rel = tmp2.subVectors(c.v, a.v).dot(nrm);
            if (rel < 0) {
              var imp = -(1 + 0.75) * rel / (mA + mC);
              a.v.addScaledVector(nrm, -imp * mA);
              c.v.addScaledVector(nrm, imp * mC);
              a.w.addScaledVector(tmp2.set(nrm.y, -nrm.x, nrm.z), -imp * 0.6 * mA);
            }
            var ueber = (rr - dd) / (mA + mC);
            a.p.addScaledVector(nrm, -ueber * mA);
            c.p.addScaledVector(nrm, ueber * mC);
          }
        }
      }
      // Drehung, Glühen, Lebensdauer – und auf die Modelle übertragen
      for (i = koerper.length - 1; i >= 0; i--) {
        k = koerper[i];
        k.alter += dt;
        var wl = k.w.length();
        if (wl > 1e-4) {
          dq.setFromAxisAngle(tmp.copy(k.w).divideScalar(wl), wl * dt);
          k.q.premultiply(dq);
        }
        k.w.multiplyScalar(Math.exp(-0.35 * dt));
        k.m.position.copy(k.p);
        if (k.typ === "auge") {
          k.m.lookAt(0, 0, 0);   // Tracker starren immer auf dich
        } else {
          k.m.quaternion.copy(k.q);
        }
        k.blitz = Math.max(0, k.blitz - dt * 2.4);
        k.gl.material.opacity = k.blitz * 0.95;
        var mass = 1;
        if (k.alter < 0.5) { mass = k.alter / 0.5; }
        if (k.leben - k.alter < 1) { mass = Math.max(0, k.leben - k.alter); }
        k.m.scale.setScalar(Math.max(0.001, mass));
        if (k.alter > k.leben) {
          if (k === gegriffen) { gegriffen = null; }
          entferne(k);
        }
      }
    }

    /* ----------------------------------------------------- Beschriftungen */
    var labelBox = huelle.querySelector(".rt-hero__labels");
    var tipp = huelle.querySelector(".rt-tipp");
    var labels = [];
    function label(html, cls, obj, versatz) {
      var el = D.createElement("div");
      el.className = "rt-label3d " + (cls || "");
      el.innerHTML = '<div class="rt-label3d__in">' + html + "</div>";
      labelBox.appendChild(el);
      var l = { el: el, obj: obj, versatz: versatz || new THREE.Vector3(), w: new THREE.Vector3(), px: { x: 0, y: 0, vorne: true } };
      labels.push(l);
      return l;
    }
    var LBL = {
      github: '<strong>GitHub</strong><span class="rt-zeit rt-zeit--immer">Bei jedem Besuch</span><small>liefert die Seite · sieht deine IP</small>',
      vorschau: '<strong>YouTube-Vorschaubilder</strong><span class="rt-zeit rt-zeit--laden">Beim Laden</span><small>kommen von Google · sieht deine IP</small>',
      video: '<strong>YouTube-Video</strong><span class="rt-zeit rt-zeit--klick">Nur nach Klick</span><small>ohne Klick fließt nichts</small>'
    };
    STATIONEN.forEach(function (st) {
      var versatz = st.id === "video" ? new THREE.Vector3(0, -0.42, 0) : new THREE.Vector3(0, 0.4, 0);
      st.label = label(LBL[st.id], "rt-label3d--" + st.id, st.objekt, versatz);
      st.label.obenDrauf = st.id !== "video";
    });
    var duLabel = label('<strong>DU</strong><small>dein Browser</small>', "rt-label3d--du", planet, new THREE.Vector3(0, -1.32, 0));

    function labelsSetzen() {
      for (var i = 0; i < labels.length; i++) {
        var l = labels[i];
        l.obj.getWorldPosition(l.w);
        if (l.obj === planet) { l.w.set(0, 0, 0); }
        l.w.add(l.versatz);
        b.aufBild(l.w, l.px);
        var sichtbar = l.px.vorne && l.px.x > -40 && l.px.x < b.breite + 40 && l.px.y > -40 && l.px.y < b.hoehe + 40;
        l.el.style.opacity = sichtbar ? "" : "0";
        // nie über den Bildrand hinaus
        if (!l.halb) {   // einmal messen, nicht in jedem Bild
          l.halb = l.el.firstChild.offsetWidth / 2 + 6;
          l.hoch = l.el.firstChild.offsetHeight;
        }
        var halb = l.halb;
        var x = halb * 2 < b.breite ? Math.max(halb, Math.min(b.breite - halb, l.px.x)) : l.px.x;
        // Beschriftungen über ihrem Ding (GitHub, Vorschau) bleiben unter der Menüleiste
        var y = l.obenDrauf ? Math.max(l.hoch + 74, l.px.y) : l.px.y;
        l.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      }
    }

    /* ------------------------------------------------------- Bedienung */
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ebene = new THREE.Plane(), blick = new THREE.Vector3();
    var maus = { x: 0, y: 0, tx: 0, ty: 0 }, drehen = null, gier = 0, nick = 0, gierV = 0, griffZeit = 0;

    function trifft(e) {
      b.ndc(e, ndc);
      ray.setFromCamera(ndc, camera);
      var bester = null, bestT = Infinity;
      for (var i = 0; i < koerper.length; i++) {
        var k = koerper[i];
        tmp.subVectors(k.p, ray.ray.origin);
        var t = tmp.dot(ray.ray.direction);
        if (t < 0) { continue; }
        var abst2 = tmp.lengthSq() - t * t, r = k.r * 1.35;
        if (abst2 < r * r && t < bestT) { bestT = t; bester = k; }
      }
      return bester;
    }

    function zeigeTipp(k, e) {
      if (!tipp) { return; }
      if (!k) { tipp.classList.remove("ist-an"); return; }
      var r = buehne.getBoundingClientRect();
      tipp.innerHTML = "<strong>" + NAMEN[k.typ] + "</strong> – gibt es auf MUDE nicht. Wirf es gegen den Schild!";
      tipp.style.transform = "translate3d(" + Math.round(e.clientX - r.left + 16) + "px," + Math.round(e.clientY - r.top + 14) + "px,0)";
      tipp.classList.add("ist-an");
    }

    canvas.addEventListener("pointermove", function (e) {
      b.ndc(e, ndc);
      maus.tx = ndc.x; maus.ty = ndc.y;
      if (gegriffen) {
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(ebene, tmp)) {
          var jetzt = performance.now(), dts = Math.max(0.008, (jetzt - griffZeit) / 1000);
          wurf.lerp(tmp2.subVectors(tmp, griffAlt).divideScalar(dts), 0.5);
          griffAlt.copy(tmp); griffZiel.copy(tmp); griffZeit = jetzt;
        }
        return;
      }
      if (drehen) {
        gier = drehen.gier + (e.clientX - drehen.x) * 0.005;
        nick = Math.max(-0.5, Math.min(0.5, drehen.nick + (e.clientY - drehen.y) * 0.003));
        gierV = (e.clientX - drehen.lx) * 0.005 / Math.max(0.008, (performance.now() - drehen.lt) / 1000) * 0.016;
        drehen.lx = e.clientX; drehen.lt = performance.now();
        return;
      }
      if (e.pointerType === "mouse") {
        var k = trifft(e);
        canvas.style.cursor = k ? "grab" : "";
        zeigeTipp(k, e);
      }
    });

    canvas.addEventListener("pointerdown", function (e) {
      var k = trifft(e);
      zeigeTipp(null);
      if (k) {
        if (e.pointerType === "touch") {
          // Antippen: mit Schwung gegen den Schild
          k.v.copy(k.p).normalize().multiplyScalar(-7.5);
          k.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8);
          return;
        }
        gegriffen = k;
        camera.getWorldDirection(blick);
        ebene.setFromNormalAndCoplanarPoint(blick, k.p);
        griffZiel.copy(k.p); griffAlt.copy(k.p); wurf.set(0, 0, 0); griffZeit = performance.now();
        try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
        canvas.style.cursor = "grabbing";
        e.preventDefault();
      } else {
        drehen = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), gier: gier, nick: nick };
        if (e.pointerType !== "touch") { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } }
      }
    });

    function loslassen() {
      if (gegriffen) {
        gegriffen.v.copy(wurf).clampLength(0, 11);
        gegriffen.w.add(tmp.set(wurf.y, -wurf.x, 0).multiplyScalar(0.6));
        gegriffen = null;
      }
      drehen = null;
      canvas.style.cursor = "";
    }
    canvas.addEventListener("pointerup", loslassen);
    canvas.addEventListener("pointercancel", loslassen);
    canvas.addEventListener("pointerleave", function () { zeigeTipp(null); maus.tx = 0; maus.ty = 0; });

    // Knöpfe
    var zaehlerEl = huelle.querySelector("[data-rt-abgewehrt]");
    var regenKnopf = huelle.querySelector("[data-rt-regen]");
    var videoKnopf = huelle.querySelector("[data-rt-video]");
    var videoAus = 0;
    if (regenKnopf) {
      regenKnopf.addEventListener("click", function () {
        var platz = 44 - koerper.length;
        for (var i = 0; i < Math.min(12, platz); i++) {
          p0.set((Math.random() - 0.5) * 2.4, 3.2 + Math.random() * 1.4, -0.4 - Math.random() * 0.9);
          v0.set((Math.random() - 0.5) * 0.8, -2.5 - Math.random() * 2.5, (Math.random() - 0.5) * 0.8);
          neuerKoerper("keks", p0, v0, 11 + Math.random() * 4);
        }
        b.starten();
      });
    }
    function videoSetzen(an) {
      var st = stroeme[2];
      st.ziel = an ? 1 : 0;
      videoAus = an ? 14 : 0;
      if (videoKnopf) {
        videoKnopf.setAttribute("aria-pressed", an ? "true" : "false");
        videoKnopf.querySelector("span").textContent = an ? "Video stoppen" : "Video-Klick simulieren";
      }
      STATIONEN[2].label.el.classList.toggle("ist-aktiv", an);
    }
    if (videoKnopf) {
      videoKnopf.addEventListener("click", function () { videoSetzen(videoKnopf.getAttribute("aria-pressed") !== "true"); b.starten(); });
    }

    /* ------------------------------------------------- Größe und Kamera */
    var kamAbstand = 11, desktop = true, tanV = Math.tan(camera.fov * Math.PI / 360);
    function groesse(w, h) {
      desktop = huelle.clientWidth >= 900;
      var aspekt = w / h;
      if (desktop) {
        // Planet bei 66 % der Breite: rechts davon muss die Vorschau-Station samt Schild Platz haben
        camera.setViewOffset(w, h, -w * 0.16, 0, w, h);
        kamAbstand = Math.max(3.35 / tanV, 5.6 / (tanV * aspekt));
      } else {
        camera.clearViewOffset();
        kamAbstand = Math.max(3.75 / tanV, 2.95 / (tanV * aspekt));
      }
      labels.forEach(function (l) { l.halb = 0; });
      // Am Handy rücken die Stationen näher an den Planeten, damit er größer sein darf
      STATIONEN.forEach(function (st, i) {
        st.basis.copy(st.pos);
        if (!desktop) { st.basis.x *= 0.74; }
        stromLegen(stroeme[i]);
      });
      camera.position.set(0, 0.3, kamAbstand);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      punktGroesse.value = h * b.pixel / (2 * tanV);
      var halbW = tanV * kamAbstand * aspekt, proEinheit = w / (2 * halbW);
      if (desktop) {
        // linke Wand genau an der Textspalte – die Störenfriede fliegen nicht hinter den Text
        var text = huelle.querySelector(".rt-hero__text"), cr = canvas.getBoundingClientRect();
        var rechtsPx = text ? text.getBoundingClientRect().right - cr.left + 24 : w * 0.4;
        grenze.links = Math.min(-2.2, (rechtsPx - w * 0.66) / proEinheit + 0.6);
        grenze.rechts = (w * 0.34) / proEinheit - 0.45;
      } else {
        grenze.links = -halbW + 0.4;
        grenze.rechts = halbW - 0.4;
      }
      grenze.oben = tanV * kamAbstand * 0.86;
      grenze.unten = -grenze.oben;
    }

    /* ------------------------------------------------------- Bildschleife */
    var zaehlerZeit = 0;
    function schritt(dt, zeit) {
      // Kamera folgt sanft der Maus
      maus.x += (maus.tx - maus.x) * Math.min(1, dt * 3);
      maus.y += (maus.ty - maus.y) * Math.min(1, dt * 3);
      camera.position.set(maus.x * 0.45, 0.3 + maus.y * 0.3, kamAbstand);
      camera.lookAt(0, 0, 0);

      // Welt: leichtes Pendeln, vom Nutzer drehbar, federt zurück
      if (!drehen) {
        gier += gierV; gierV *= Math.exp(-dt * 3);
        gier += (0 - gier) * Math.min(1, dt * 0.8);
        nick += (0 - nick) * Math.min(1, dt * 0.8);
      }
      var pendel = ruhig ? 0 : Math.sin(zeit * 0.16) * 0.22;
      welt.rotation.set(nick, gier + pendel, 0);
      planet.rotation.y += dt * (ruhig ? 0.01 : 0.06);
      wolken.rotation.y += dt * (ruhig ? 0.014 : 0.085);

      schildMat.uniforms.uZeit.value = zeit;
      schildMat.uniforms.uStaerke.value = 0.85 + 0.15 * Math.sin(zeit * 1.3);

      // Stationen schweben, Ströme fließen
      for (var i = 0; i < stroeme.length; i++) {
        var s = stroeme[i], st = s.st;
        s.an += (s.ziel - s.an) * Math.min(1, dt * 2.5);
        s.mat.uniforms.uZeit.value = zeit;
        s.mat.uniforms.uAn.value = s.an;
        s.tor.material.opacity = 0.15 + 0.85 * s.an;
        s.torGlanz.material.opacity = 0.5 * s.an * (0.7 + 0.3 * Math.sin(zeit * 4 + i));
        s.tor.rotation.z += dt * 0.8;
        st.objekt.position.y = st.basis.y + Math.sin(zeit * 1.1 + i * 2) * 0.07;
        if (st.objekt.userData.zurKamera) {
          st.objekt.lookAt(camera.position);
        } else {
          st.objekt.rotation.y += dt * 0.35;
        }
        if (st.objekt.userData.knopfMat) {
          st.objekt.userData.knopfMat.emissive.setRGB(0.2 + 0.6 * s.an, 0.02, 0.01);
          st.objekt.userData.glanz.material.opacity = 0.45 * s.an;
        }
      }
      if (videoAus > 0) { videoAus -= dt; if (videoAus <= 0) { videoSetzen(false); } }

      physik(dt, zeit);
      labelsSetzen();

      zaehlerZeit += dt;
      if (zaehlerAlt && zaehlerZeit > 0.25 && zaehlerEl) {
        zaehlerEl.textContent = abgewehrt.toLocaleString("de-DE");
        zaehlerAlt = false; zaehlerZeit = 0;
      }
    }

    // Prüf-Zugang (wie MUDE_MV & Co.): Stand und Bildschirmlage der Störenfriede
    W.MUDE_SCHILD = {
      stand: function () { return { abgewehrt: abgewehrt, koerper: koerper.length, gegriffen: !!gegriffen }; },
      lage: function () {
        var r = canvas.getBoundingClientRect();
        return koerper.map(function (k) {
          var px = b.aufBild(k.p, {});
          return { typ: k.typ, x: Math.round(r.left + px.x), y: Math.round(r.top + px.y) };
        });
      }
    };

    b.los(schritt, groesse);
  }

  // Erst wenn die Seite gezeichnet ist: die 3D-Arbeit soll den ersten Eindruck nicht ausbremsen
  function spaeter() {
    if (W.requestIdleCallback) { W.requestIdleCallback(los, { timeout: 700 }); }
    else { W.setTimeout(los, 120); }
  }
  if (D.readyState === "loading") { D.addEventListener("DOMContentLoaded", spaeter); }
  else { spaeter(); }
})();
