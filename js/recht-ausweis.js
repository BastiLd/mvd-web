/* ==========================================================================
   MUDE – Impressum: „Die Teamkarte“ (08.12.2026)

   Das Impressum als Hologramm:
     · Eine MUDE-Teamkarte schwebt über einem Projektor. Sie kippt mit der
       Maus, schillert wie eine Hologramm-Folie (Farbe hängt vom Blickwinkel
       ab), ein Glanzstreifen wandert beim Kippen über sie. Klick auf die
       Karte = umdrehen (Rückseite mit Projekt-Angaben und Unterschrift).
       Ziehen = drehen, sie federt danach auf die nächste Seite zurück.
     · Um die Karte kreisen Glassplitter (das MUDE-Motiv) mit eigener Physik:
       sie weichen der Maus aus, stoßen sich gegenseitig und die Karte ab.
       Klick neben die Karte = Druckwelle.
     · Die Karte ist Deko: alle Angaben stehen auch als echter Text auf der
       Seite (Pflicht für ein Impressum: leicht auffindbar und lesbar).

   Aufbau: js/recht-buehne.js. Karte und Folie werden auf Leinwänden
   gezeichnet – keine Bilddateien, keine fremden Server.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var KW = 3.3, KH = 2.08, KD = 0.05, KB = 0.012;      // Kartenmaße (ID-1-Format)
  var TW = 2048, TH = 1290;                            // Leinwand-Auflösung der Kartenseiten

  /* ------------------------------------------------------- Zeichnen (2D) */
  function txt(g, s, x, y, font, farbe, ausr, abstand) {
    g.font = font;
    g.fillStyle = farbe;
    g.textAlign = ausr || "left";
    g.textBaseline = "alphabetic";
    if ("letterSpacing" in g) { g.letterSpacing = abstand || "0px"; }
    g.fillText(s, x, y);
    if ("letterSpacing" in g) { g.letterSpacing = "0px"; }
  }
  function fleck(g, x, y, r, farbe) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, farbe);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function guilloche(g, w, h, farbe, breite) {
    g.save();
    g.strokeStyle = farbe;
    g.lineWidth = breite;
    for (var k = 0; k < 28; k++) {
      g.beginPath();
      for (var x = -10; x <= w + 10; x += 8) {
        var y = h * 0.6 + Math.sin(x * 0.0055 + k * 0.41) * 140 * Math.sin(k * 0.27 + 1.1) + Math.sin(x * 0.017 + k * 0.9) * 26 + (k - 14) * 15;
        if (x === -10) { g.moveTo(x, y); } else { g.lineTo(x, y); }
      }
      g.stroke();
    }
    // Rosette rechts oben
    g.translate(w * 0.82, h * 0.42);
    for (var i = 0; i < 60; i++) {
      g.rotate(Math.PI / 30);
      g.beginPath();
      g.ellipse(0, 90, 30, 180, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  function rund(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function ring(g, cx, cy, r, dicke) {
    var stopps = ["#e2231a", "#fbbf24", "#7dd3fc", "#7c3aed", "#e2231a"];
    var gr;
    if (g.createConicGradient) {
      gr = g.createConicGradient(-0.6, cx, cy);
      stopps.forEach(function (s, i) { gr.addColorStop(i / (stopps.length - 1), s); });
    } else {
      gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      stopps.forEach(function (s, i) { gr.addColorStop(i / (stopps.length - 1), s); });
    }
    g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    var innen = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, 0, cx, cy, r - dicke);
    innen.addColorStop(0, "#1d2d6e");
    innen.addColorStop(1, "#060a1e");
    g.fillStyle = innen;
    g.beginPath(); g.arc(cx, cy, r - dicke, 0, Math.PI * 2); g.fill();
  }
  function siegel(g, f, cx, cy, r) {
    // Hologramm-Siegel: Ringe, Stern und umlaufende Schrift
    [g, f].forEach(function (c, i) {
      c.save();
      c.strokeStyle = i ? "#fff" : "rgba(186,230,253,.55)";
      c.fillStyle = i ? "#fff" : "rgba(186,230,253,.55)";
      c.lineWidth = i ? 7 : 3;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, r * 0.72, 0, Math.PI * 2); c.stroke();
      c.translate(cx, cy);
      c.beginPath();
      for (var k = 0; k < 24; k++) {
        var a = k * Math.PI / 12, rr = k % 2 ? r * 0.3 : r * 0.62;
        if (k) { c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } else { c.moveTo(rr, 0); }
      }
      c.closePath();
      if (i) { c.fill(); } else { c.stroke(); }
      c.font = "600 26px Barlow, Arial, sans-serif";
      c.textAlign = "center";
      var spruch = "MUDE · MARVEL UNIVERSE DEUTSCH · MUDE · FAN-PROJEKT · ";
      for (var j = 0; j < spruch.length; j++) {
        c.save();
        c.rotate(j / spruch.length * Math.PI * 2);
        c.fillText(spruch[j], 0, -r * 0.8);
        c.restore();
      }
      c.restore();
    });
  }
  function chip(g, x, y, w, h) {
    var gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, "#f8d77a"); gr.addColorStop(0.5, "#c9962e"); gr.addColorStop(1, "#f3cf6b");
    g.fillStyle = gr;
    rund(g, x, y, w, h, 26); g.fill();
    g.strokeStyle = "rgba(90,60,10,.55)"; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x + w * 0.38, y); g.lineTo(x + w * 0.38, y + h);
    g.moveTo(x + w * 0.62, y); g.lineTo(x + w * 0.62, y + h);
    g.moveTo(x, y + h * 0.5); g.lineTo(x + w * 0.38, y + h * 0.5);
    g.moveTo(x + w * 0.62, y + h * 0.35); g.lineTo(x + w, y + h * 0.35);
    g.moveTo(x + w * 0.62, y + h * 0.68); g.lineTo(x + w, y + h * 0.68);
    g.stroke();
  }
  function feld(g, label, wert, x, y, font, farbe, abstand) {
    txt(g, label, x, y, "600 30px Barlow, Arial, sans-serif", "#fbbf24", "left", "7px");
    txt(g, wert, x, y + (abstand || 74), font, farbe);
  }

  function malVorne(g, f, w, h) {
    var gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, "#15215c"); gr.addColorStop(0.5, "#0a1030"); gr.addColorStop(1, "#250a2c");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    fleck(g, w * 0.88, h * 0.12, 760, "rgba(226,35,26,.3)");
    fleck(g, w * 0.08, h * 0.95, 820, "rgba(37,99,235,.32)");
    f.fillStyle = "#000"; f.fillRect(0, 0, w, h);
    guilloche(g, w, h, "rgba(125,211,252,.12)", 1.6);
    guilloche(f, w, h, "rgba(255,255,255,.22)", 2.4);

    // Kopf: roter MUDE-Balken wie die Überschriften der Seite
    g.save();
    g.translate(110, 78);
    g.transform(1, 0, -0.17, 1, 0, 0);
    g.shadowColor = "rgba(226,35,26,.75)"; g.shadowBlur = 46;
    g.fillStyle = "#e2231a"; g.fillRect(0, 0, 340, 148);
    g.restore();
    txt(g, "MUDE", 128, 200, "124px Bangers, Impact, sans-serif", "#fff", "left", "6px");
    txt(g, "MARVEL UNIVERSE DEUTSCH", 510, 146, "600 42px Barlow, Arial, sans-serif", "#e6ebf8", "left", "9px");
    txt(g, "DIE DEUTSCHSPRACHIGE MARVEL-COMMUNITY", 510, 198, "500 26px Barlow, Arial, sans-serif", "#aab6d6", "left", "4px");
    txt(g, "TEAMKARTE", w - 110, 150, "66px Anton, Impact, sans-serif", "#fbbf24", "right", "8px");
    txt(g, "MEDIENINHABER & HERAUSGEBER", w - 110, 200, "600 26px Barlow, Arial, sans-serif", "#7dd3fc", "right", "5px");
    var lg = g.createLinearGradient(110, 0, w - 110, 0);
    lg.addColorStop(0, "#e2231a"); lg.addColorStop(1, "#fbbf24");
    g.fillStyle = lg; g.fillRect(110, 268, w - 220, 6);
    f.fillStyle = "#fff"; f.fillRect(110, 268, w - 220, 6);

    // Bild: Initialen im Farbring
    ring(g, 360, 640, 232, 18);
    g.save(); g.shadowColor = "rgba(125,211,252,.55)"; g.shadowBlur = 30;
    txt(g, "BK", 360, 728, "248px Bangers, Impact, sans-serif", "#fff", "center", "10px");
    g.restore();
    f.strokeStyle = "#fff"; f.lineWidth = 20; f.beginPath(); f.arc(360, 640, 222, 0, Math.PI * 2); f.stroke();

    chip(g, 175, 960, 230, 172);

    // Angaben
    var x = 730;
    feld(g, "NAME", "Bastian Klaus", x, 370, "124px Bangers, Impact, sans-serif", "#ffffff", 118);
    feld(g, "ROLLE", "COO · CFO · CTO · CRO", x, 590, "700 58px Barlow, Arial, sans-serif", "#e6ebf8");
    txt(g, "stellvertretender CEO", x, 726, "600 40px Barlow, Arial, sans-serif", "#aab6d6");
    feld(g, "ORT", "Arnoldstein, Österreich", x, 830, "700 58px Barlow, Arial, sans-serif", "#e6ebf8");
    feld(g, "KONTAKT", "MUDE-Discord-Server", x, 1000, "700 58px Barlow, Arial, sans-serif", "#e6ebf8");
    txt(g, "OFFENLEGUNG NACH § 25 MEDIENGESETZ (ÖSTERREICH)", x, h - 70, "600 28px Barlow, Arial, sans-serif", "#7dd3fc", "left", "5px");

    siegel(g, f, w - 270, h - 300, 160);
  }

  function malHinten(g, f, w, h) {
    var gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, "#0b1236"); gr.addColorStop(1, "#1d0a2a");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    fleck(g, w * 0.2, h * 0.2, 700, "rgba(124,58,237,.28)");
    fleck(g, w * 0.9, h * 0.85, 760, "rgba(14,165,233,.25)");
    f.fillStyle = "#000"; f.fillRect(0, 0, w, h);
    guilloche(g, w, h, "rgba(186,230,253,.1)", 1.4);
    guilloche(f, w, h, "rgba(255,255,255,.18)", 2);

    // Magnetstreifen
    var ms = g.createLinearGradient(0, 110, 0, 330);
    ms.addColorStop(0, "#020309"); ms.addColorStop(0.5, "#11131c"); ms.addColorStop(1, "#020309");
    g.fillStyle = ms; g.fillRect(0, 110, w, 220);

    // Unterschriftsfeld
    txt(g, "UNTERSCHRIFT", 110, 412, "600 26px Barlow, Arial, sans-serif", "#aab6d6", "left", "6px");
    g.save();
    rund(g, 110, 430, 1100, 160, 14);
    g.fillStyle = "#eef2fb"; g.fill();
    g.clip();
    g.strokeStyle = "rgba(37,99,235,.12)"; g.lineWidth = 3;
    for (var k = -20; k < 60; k++) { g.beginPath(); g.moveTo(110 + k * 30, 430); g.lineTo(110 + k * 30 + 160, 590); g.stroke(); }
    g.restore();
    txt(g, "Bastian Klaus", 150, 545, "italic 400 104px 'Comic Neue', cursive", "#14205a");

    // Großes Hologramm-Logo
    g.save(); g.globalAlpha = 0.18;
    txt(g, "MUDE", w - 140, 640, "330px Bangers, Impact, sans-serif", "#bae6fd", "right", "14px");
    g.restore();
    txt(f, "MUDE", w - 140, 640, "330px Bangers, Impact, sans-serif", "#ffffff", "right", "14px");

    // Angaben zum Projekt
    var x = 110;
    txt(g, "MUDE – MARVEL UNIVERSE DEUTSCH", x, 760, "56px Anton, Impact, sans-serif", "#ffffff", "left", "5px");
    var zeilen = [
      "Ein Zusammenschluss von Marvel-Fans und Creatorn,",
      "ohne eigene Rechtsform · nicht auf Gewinn gerichtet.",
      "Grundlegende Richtung: Information und Unterhaltung",
      "für die deutschsprachige Marvel-Community."
    ];
    zeilen.forEach(function (z, i) { txt(g, z, x, 850 + i * 62, "500 42px Barlow, Arial, sans-serif", "#e6ebf8"); });
    txt(g, "Diese Karte ist Deko – alle Angaben stehen unten auf der Seite auch als Text.", x, h - 70, "500 28px Barlow, Arial, sans-serif", "#aab6d6");
    siegel(g, f, w - 250, h - 250, 120);
  }

  /* ------------------------------------------------------------- Szene */
  function los() {
    var huelle = D.querySelector("[data-rt-ausweis]");
    if (!huelle || !W.RechtBuehne) { return; }
    var canvas = huelle.querySelector(".rt-hero__canvas");
    var buehne = huelle.querySelector(".rt-hero__buehne");
    var b = W.RechtBuehne({ huelle: huelle, canvas: canvas, buehne: buehne, fov: 30 });
    if (!b) { return; }

    var THREE = b.THREE, scene = b.scene, camera = b.camera, renderer = b.renderer;
    var ruhig = b.reduziert;
    var env = b.umgebung();
    scene.environment = env;
    var maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);

    scene.add(new THREE.AmbientLight(0x9fb4ff, 0.5));
    var LICHT = new THREE.Vector3(0.45, 0.6, 1).normalize();
    var haupt = new THREE.DirectionalLight(0xffffff, 2.2);
    haupt.position.copy(LICHT).multiplyScalar(8);
    scene.add(haupt);
    var kante = new THREE.DirectionalLight(0x7dd3fc, 1.6);
    kante.position.set(-4, 2, -3);
    scene.add(kante);
    var rotL = new THREE.PointLight(0xff3b30, 8, 10, 2);
    rotL.position.set(2.6, -1.6, 1.8);
    scene.add(rotL);

    /* ---------------------------------------------------------- Karte */
    function leinwand() {
      var c = D.createElement("canvas");
      c.width = TW; c.height = TH;
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.NoColorSpace;   // eigene Farben, direkt ausgegeben
      t.anisotropy = maxAniso;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return { c: c, g: c.getContext("2d"), t: t };
    }
    var vorneBild = leinwand(), vorneFolie = leinwand(), hintenBild = leinwand(), hintenFolie = leinwand();
    [vorneBild, hintenBild].forEach(function (l) { l.g.fillStyle = "#0a1030"; l.g.fillRect(0, 0, TW, TH); l.t.needsUpdate = true; });

    var FLAECHE_VS = [
      "uniform vec2 uGroesse; varying vec2 vUv; varying vec3 vN; varying vec3 vW;",
      "void main(){",
      "  vUv = position.xy / uGroesse + .5;",
      "  vN = normalize(mat3(modelMatrix) * normal);",
      "  vec4 w = modelMatrix * vec4(position, 1.);",
      "  vW = w.xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * w;",
      "}"
    ].join("\n");
    var FLAECHE_FS = [
      "uniform sampler2D uKarte; uniform sampler2D uFolie; uniform float uZeit; uniform vec3 uLicht; uniform vec2 uKipp; uniform float uScan;",
      "varying vec2 vUv; varying vec3 vN; varying vec3 vW;",
      "vec3 regenbogen(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }",
      "void main(){",
      "  vec3 c = texture2D(uKarte, vUv).rgb;",
      "  float folie = texture2D(uFolie, vUv).r;",
      "  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);",
      // Schillern: Farbe hängt vom Blickwinkel und vom Ort auf der Karte ab
      "  float h = dot(V, vec3(1.4, 1., .3)) * .85 + vUv.x * .75 + vUv.y * .5 + uZeit * .015;",
      "  vec3 holo = regenbogen(fract(h)) * .85 + .15;",
      // Glanzstreifen, der beim Kippen über die Karte wandert
      "  float band = exp(-pow((vUv.x * .8 + vUv.y * .55 - (.62 + uKipp.x * 1.25 - uKipp.y * .8)) * 5., 2.));",
      "  vec3 H = normalize(normalize(uLicht) + V);",
      "  float glanz = pow(max(dot(N, H), 0.), 80.);",
      "  c += holo * folie * (.16 + .6 * band);",
      "  c += vec3(1.) * band * .06 + vec3(1., .97, .9) * glanz * .45;",
      // Aufbau beim ersten Erscheinen: eine Scanlinie zeichnet die Karte von oben nach unten
      "  float y = 1. - vUv.y;",
      "  float da = smoothstep(uScan + .015, uScan - .015, y);",
      "  float linie = exp(-pow((y - uScan) * 90., 2.)) * step(uScan, 1.04);",
      "  vec3 raster = vec3(.12, .34, .7) * (.35 + .9 * step(.93, fract(vUv.x * 48.)) + .9 * step(.93, fract(vUv.y * 30.))) * (.75 + .25 * sin(uZeit * 6.));",
      "  c = mix(raster * .8, c, da) + vec3(.55, .88, 1.) * linie * 1.3;",
      "  gl_FragColor = vec4(c, 1.);",
      "}"
    ].join("\n");
    var gemeinsameUniforms = { uZeit: { value: 0 }, uLicht: { value: LICHT }, uKipp: { value: new THREE.Vector2() }, uScan: { value: ruhig ? 1.1 : -0.05 }, uGroesse: { value: new THREE.Vector2(KW, KH) } };
    function flaechenMat(bild, folie) {
      return new THREE.ShaderMaterial({
        uniforms: {
          uKarte: { value: bild.t }, uFolie: { value: folie.t },
          uZeit: gemeinsameUniforms.uZeit, uLicht: gemeinsameUniforms.uLicht, uKipp: gemeinsameUniforms.uKipp,
          uScan: gemeinsameUniforms.uScan, uGroesse: gemeinsameUniforms.uGroesse
        },
        vertexShader: FLAECHE_VS, fragmentShader: FLAECHE_FS
      });
    }

    function rundesRechteck(w, h, r) {
      var s = new THREE.Shape();
      s.moveTo(-w / 2 + r, -h / 2);
      s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      return s;
    }
    var form = rundesRechteck(KW, KH, 0.16);
    var karte = new THREE.Group();
    scene.add(karte);
    var koerperGeo = new THREE.ExtrudeGeometry(form, { depth: KD, bevelEnabled: true, bevelThickness: KB, bevelSize: KB, bevelSegments: 4, curveSegments: 14 });
    koerperGeo.translate(0, 0, -KD / 2);
    var koerper = new THREE.Mesh(koerperGeo, new THREE.MeshStandardMaterial({ color: 0x101a3e, metalness: 0.92, roughness: 0.2, envMapIntensity: 1.8 }));
    karte.add(koerper);
    var seitenGeo = new THREE.ShapeGeometry(form, 14);
    var vorne = new THREE.Mesh(seitenGeo, flaechenMat(vorneBild, vorneFolie));
    vorne.position.z = KD / 2 + KB + 0.0015;
    karte.add(vorne);
    var hinten = new THREE.Mesh(seitenGeo, flaechenMat(hintenBild, hintenFolie));
    hinten.rotation.y = Math.PI;
    hinten.position.z = -(KD / 2 + KB + 0.0015);
    karte.add(hinten);
    // Leuchtkante um die Karte
    var saum = new THREE.Mesh(
      new THREE.ShapeGeometry(rundesRechteck(KW + 0.34, KH + 0.34, 0.3), 14),
      new THREE.ShaderMaterial({
        uniforms: { uGroesse: { value: new THREE.Vector2(KW + 0.34, KH + 0.34) }, uZeit: gemeinsameUniforms.uZeit },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "uniform vec2 uGroesse; varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: [
          "uniform vec2 uGroesse; uniform float uZeit; varying vec2 vP;",
          "float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }",
          "void main(){",
          "  float d = box(vP, vec2(" + (KW / 2).toFixed(3) + ", " + (KH / 2).toFixed(3) + "), .16);",
          "  float a = exp(-max(d, 0.) * 9.) * step(0., d);",
          "  float lauf = .6 + .4 * sin(atan(vP.y, vP.x) * 3. - uZeit * 1.5);",
          "  gl_FragColor = vec4(vec3(.35, .7, 1.) * a * .55 * lauf + vec3(1., .2, .15) * a * .25 * (1. - lauf), 1.);",
          "}"
        ].join("\n")
      })
    );
    saum.position.z = -KD / 2 - KB - 0.02;
    karte.add(saum);

    /* ------------------------------------------------------- Projektor */
    var projektor = new THREE.Group();
    projektor.position.y = -1.95;
    scene.add(projektor);
    var sockel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.16, 64), new THREE.MeshStandardMaterial({ color: 0x0d1530, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.5 }));
    sockel.position.y = -0.08;
    projektor.add(sockel);
    var ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    var ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.018, 8, 96), ringMat);
    ring1.rotation.x = Math.PI / 2;
    projektor.add(ring1);
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.01, 8, 96), new THREE.MeshBasicMaterial({ color: 0xe2231a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring2.rotation.x = Math.PI / 2;
    projektor.add(ring2);
    var kegelMat = new THREE.ShaderMaterial({
      uniforms: { uZeit: gemeinsameUniforms.uZeit },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: [
        "uniform float uZeit; varying vec2 vUv;",
        "void main(){",
        "  float auf = pow(1. - vUv.y, 1.6);",
        "  float streifen = .55 + .45 * smoothstep(.6, 1., sin(vUv.y * 60. - uZeit * 5.));",
        "  float saeulen = .7 + .3 * sin(vUv.x * 6.2831 * 18.);",
        "  float a = auf * streifen * saeulen * smoothstep(0., .08, vUv.y) * .2;",
        "  gl_FragColor = vec4(vec3(.42, .78, 1.) * a, 1.);",
        "}"
      ].join("\n")
    });
    var kegel = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.08, 1.7, 64, 1, true), kegelMat);
    kegel.position.y = 0.85;
    projektor.add(kegel);
    // aufsteigende Lichtteilchen
    var nStaub = Math.round(160 * Math.max(0.4, b.dichte));
    var staubPos = new Float32Array(nStaub * 3), staubSeed = new Float32Array(nStaub);
    for (var si = 0; si < nStaub; si++) {
      var sa = Math.random() * Math.PI * 2, sr = Math.sqrt(Math.random()) * 1.05;
      staubPos[si * 3] = Math.cos(sa) * sr; staubPos[si * 3 + 1] = Math.random(); staubPos[si * 3 + 2] = Math.sin(sa) * sr;
      staubSeed[si] = Math.random();
    }
    var staubGeo = new THREE.BufferGeometry();
    staubGeo.setAttribute("position", new THREE.BufferAttribute(staubPos, 3));
    staubGeo.setAttribute("aSeed", new THREE.BufferAttribute(staubSeed, 1));
    var punktPx = { value: 1 };
    var staub = new THREE.Points(staubGeo, new THREE.ShaderMaterial({
      uniforms: { uZeit: gemeinsameUniforms.uZeit, uPx: punktPx },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: [
        "attribute float aSeed; uniform float uZeit; uniform float uPx; varying float vA;",
        "void main(){",
        "  float t = fract(position.y + uZeit * (.08 + .1 * aSeed));",
        "  vec3 p = vec3(position.x * (1. + t * .7), t * 1.9, position.z * (1. + t * .7));",
        "  vec4 mv = modelViewMatrix * vec4(p, 1.);",
        "  gl_Position = projectionMatrix * mv;",
        "  gl_PointSize = (.03 + .03 * aSeed) * uPx / -mv.z;",
        "  vA = sin(t * 3.14159) * (.4 + .6 * aSeed);",
        "}"
      ].join("\n"),
      fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.6, .88, 1.) * smoothstep(.5, 0., d) * vA, 1.); }"
    }));
    staub.frustumCulled = false;
    projektor.add(staub);

    /* --------------------------------------------- Glassplitter mit Physik */
    var zufall = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(20261208);
    function splitterGeo() {
      var s = new THREE.Shape(), n = 4 + Math.floor(zufall() * 3), i;
      for (i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + (zufall() - 0.5) * 0.7, r = 0.55 + zufall() * 0.45;
        var x = Math.cos(a) * r, y = Math.sin(a) * r * (0.45 + zufall() * 0.7);
        if (i) { s.lineTo(x, y); } else { s.moveTo(x, y); }
      }
      s.closePath();
      var g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 1 });
      g.center();
      return g;
    }
    // Eigenes Glas (statt MeshPhysicalMaterial): Fresnel-Rand, Regenbogen-Schimmer, Glanzpunkt.
    // Sieht ähnlich aus, ist aber in Millisekunden übersetzt – das Physik-Glas brauchte unter Windows Sekunden.
    var glas = new THREE.ShaderMaterial({
      uniforms: { uZeit: gemeinsameUniforms.uZeit },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: [
        "varying vec3 vN; varying vec3 vW; varying vec3 vFarbe;",
        "void main(){",
        "  mat4 m = modelMatrix * instanceMatrix;",
        "  vec4 w = m * vec4(position, 1.);",
        "  vW = w.xyz;",
        "  vN = normalize(mat3(m) * normal);",
        "  #ifdef USE_INSTANCING_COLOR",
        "    vFarbe = instanceColor;",
        "  #else",
        "    vFarbe = vec3(.84, .94, 1.);",
        "  #endif",
        "  gl_Position = projectionMatrix * viewMatrix * w;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uZeit; varying vec3 vN; varying vec3 vW; varying vec3 vFarbe;",
        "vec3 regenbogen(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }",
        "void main(){",
        "  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);",
        "  if (!gl_FrontFacing) { N = -N; }",
        "  float nv = abs(dot(N, V));",
        "  float fr = pow(1. - nv, 2.);",
        "  vec3 H = normalize(normalize(vec3(.45, .6, 1.)) + V);",
        "  float glanz = pow(max(dot(N, H), 0.), 70.);",
        "  vec3 irid = regenbogen(fract(nv * 1.7 + dot(N, vec3(.3, .5, .2)) + uZeit * .03));",
        "  vec3 c = vFarbe * (.14 + .55 * fr) + irid * fr * .5 + vec3(1.) * glanz * 1.3;",
        "  gl_FragColor = vec4(c, clamp(.16 + .6 * fr + glanz, 0., 1.));",
        "}"
      ].join("\n")
    });
    var nSplitter = Math.round(36 * Math.min(1.3, Math.max(0.5, b.dichte)));
    var SORTEN = 3, splitterMeshes = [], splitter = [];
    for (var so = 0; so < SORTEN; so++) {
      var im = new THREE.InstancedMesh(splitterGeo(), glas, Math.ceil(nSplitter / SORTEN));
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      scene.add(im);
      splitterMeshes.push(im);
    }
    var MITTE = new THREE.Vector3(0, 0.15, 0);
    var farbeTmp = new THREE.Color();
    for (var sp = 0; sp < nSplitter; sp++) {
      var sorte = sp % SORTEN, idx = Math.floor(sp / SORTEN);
      var R0 = 2.25 + zufall() * 1.35, wink = zufall() * Math.PI * 2;
      var p = new THREE.Vector3(Math.cos(wink) * R0 * 1.15, Math.sin(wink) * R0 * 0.8, (zufall() - 0.5) * 1.6).add(MITTE);
      var gr = 0.16 + zufall() * 0.26;
      splitter.push({
        mesh: splitterMeshes[sorte], i: idx,
        p: p, v: new THREE.Vector3(-Math.sin(wink), Math.cos(wink), 0).multiplyScalar(ruhig ? 0 : 0.6 + zufall() * 0.5),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(zufall() * 6, zufall() * 6, zufall() * 6)),
        w: new THREE.Vector3(zufall() - 0.5, zufall() - 0.5, zufall() - 0.5).multiplyScalar(ruhig ? 0.2 : 1.4),
        s: gr, r: gr * 0.62, R0: R0, z0: (zufall() - 0.5) * 1.4
      });
      var ton = zufall();
      farbeTmp.set(ton < 0.14 ? 0xff8a80 : (ton < 0.28 ? 0xffe08a : 0xd6f1ff));
      splitterMeshes[sorte].setColorAt(idx, farbeTmp);
    }
    splitterMeshes.forEach(function (m) {
      m.count = splitter.filter(function (s) { return s.mesh === m; }).length;
      if (m.instanceColor) { m.instanceColor.needsUpdate = true; }
    });

    // Druckwellen-Ringe
    var wellen = [];
    var wellenGeo = new THREE.RingGeometry(0.9, 1, 64);
    function druckwelle(punkt) {
      var m = new THREE.Mesh(wellenGeo, new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.position.copy(punkt);
      scene.add(m);
      wellen.push({ m: m, t: 0 });
      for (var i = 0; i < splitter.length; i++) {
        var s = splitter[i];
        tmp.subVectors(s.p, punkt);
        var e = tmp.length() || 0.01;
        s.v.addScaledVector(tmp.divideScalar(e), 9 / (1 + e * e * 0.55));
        s.w.add(tmp.set(zufall() - 0.5, zufall() - 0.5, zufall() - 0.5).multiplyScalar(7));
      }
      dreh.vy += (punkt.x > 0 ? -1 : 1) * 1.2;
    }

    var tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), nrm = new THREE.Vector3(), dq = new THREE.Quaternion(), mtx = new THREE.Matrix4(), skal = new THREE.Vector3();
    var ACHSE = new THREE.Vector3(0.12, 0.18, 1).normalize();
    var zeigerWelt = new THREE.Vector3(99, 99, 0), zeigerDa = false;

    function physik(dt) {
      var SUB = 2, h = dt / SUB, i, j, s, c;
      for (var st = 0; st < SUB; st++) {
        for (i = 0; i < splitter.length; i++) {
          s = splitter[i];
          tmp.subVectors(s.p, MITTE);
          var d = Math.hypot(tmp.x / 1.15, tmp.y / 0.8) || 0.01;
          nrm.set(tmp.x, tmp.y, 0).normalize();
          s.v.addScaledVector(nrm, -(d - s.R0) * 0.9 * h);                 // Federring um die Karte
          if (!ruhig) { s.v.addScaledVector(tmp2.crossVectors(ACHSE, nrm), 0.5 * h); }   // Umlauf
          s.v.z += -(s.p.z - s.z0) * 0.9 * h;
          if (zeigerDa) {                                                     // der Maus ausweichen
            tmp.subVectors(s.p, zeigerWelt);
            var e = tmp.length();
            if (e < 1.5 && e > 0.001) { s.v.addScaledVector(tmp, (1.5 - e) * 11 * h / e); }
          }
          // nicht durch die Karte
          var lx = s.p.x - MITTE.x, ly = s.p.y - MITTE.y;
          var ux = KW / 2 + 0.25 + s.r - Math.abs(lx), uy = KH / 2 + 0.25 + s.r - Math.abs(ly);
          if (ux > 0 && uy > 0 && Math.abs(s.p.z) < 0.8 + s.r) {
            if (ux < uy) { s.p.x += Math.sign(lx) * ux; if (s.v.x * lx < 0) { s.v.x *= -0.6; } }
            else { s.p.y += Math.sign(ly) * uy; if (s.v.y * ly < 0) { s.v.y *= -0.6; } }
          }
          s.v.multiplyScalar(Math.exp(-0.42 * h));
          var tempo = s.v.length();
          if (tempo > 8) { s.v.multiplyScalar(8 / tempo); }
          s.p.addScaledVector(s.v, h);
        }
        for (i = 0; i < splitter.length; i++) {
          s = splitter[i];
          for (j = i + 1; j < splitter.length; j++) {
            c = splitter[j];
            tmp.subVectors(c.p, s.p);
            var dd = tmp.lengthSq(), rr = s.r + c.r;
            if (dd >= rr * rr || dd < 1e-8) { continue; }
            dd = Math.sqrt(dd);
            nrm.copy(tmp).divideScalar(dd);
            var rel = tmp2.subVectors(c.v, s.v).dot(nrm);
            if (rel < 0) {
              var imp = -(1.7) * rel * 0.5;
              s.v.addScaledVector(nrm, -imp);
              c.v.addScaledVector(nrm, imp);
              s.w.addScaledVector(tmp2.set(nrm.y, -nrm.x, nrm.z), imp * 1.5);
            }
            var ueber = (rr - dd) * 0.5;
            s.p.addScaledVector(nrm, -ueber);
            c.p.addScaledVector(nrm, ueber);
          }
        }
      }
      for (i = 0; i < splitter.length; i++) {
        s = splitter[i];
        var wl = s.w.length();
        if (wl > 1e-4) { dq.setFromAxisAngle(tmp.copy(s.w).divideScalar(wl), wl * dt); s.q.premultiply(dq); }
        s.w.multiplyScalar(Math.exp(-0.25 * dt));
        if (!ruhig && wl < 0.35) { s.w.multiplyScalar(1.02); }
        skal.setScalar(s.s);
        mtx.compose(s.p, s.q, skal);
        s.mesh.setMatrixAt(s.i, mtx);
      }
      for (i = 0; i < splitterMeshes.length; i++) { splitterMeshes[i].instanceMatrix.needsUpdate = true; }
    }

    /* ------------------------------------------- Karte: Feder-Physik */
    var dreh = { x: 0, vx: 0, y: 0, vy: 0, seite: 0, ziehen: null };
    var kipp = { x: 0, y: 0, tx: 0, ty: 0 };
    function umdrehen() { dreh.seite += 1; dreh.vy += 2.5; b.starten(); }

    /* ---------------------------------------------------------- Bedienung */
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ebene = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    function triffKarte(e) {
      b.ndc(e, ndc);
      ray.setFromCamera(ndc, camera);
      return ray.intersectObjects([vorne, hinten, koerper], false).length > 0;
    }
    function zeigerSetzen(e) {
      b.ndc(e, ndc);
      ray.setFromCamera(ndc, camera);
      zeigerDa = !!ray.ray.intersectPlane(ebene, zeigerWelt);
      kipp.tx = Math.max(-1, Math.min(1, ndc.x * (desktop ? 1.4 : 1) - (desktop ? 0.45 : 0)));
      kipp.ty = Math.max(-1, Math.min(1, ndc.y));
    }
    canvas.addEventListener("pointermove", function (e) {
      zeigerSetzen(e);
      if (dreh.ziehen) {
        var dx = e.clientX - dreh.ziehen.x, jetzt = performance.now();
        dreh.y = dreh.ziehen.y0 + dx * 0.012;
        dreh.vy = (e.clientX - dreh.ziehen.lx) * 0.012 / Math.max(0.008, (jetzt - dreh.ziehen.lt) / 1000);
        dreh.ziehen.lx = e.clientX; dreh.ziehen.lt = jetzt;
        if (Math.abs(dx) > 6) { dreh.ziehen.bewegt = true; }
        return;
      }
      if (e.pointerType === "mouse") { canvas.style.cursor = triffKarte(e) ? "pointer" : "crosshair"; }
    });
    canvas.addEventListener("pointerdown", function (e) {
      zeigerSetzen(e);
      if (triffKarte(e)) {
        dreh.ziehen = { x: e.clientX, lx: e.clientX, lt: performance.now(), y0: dreh.y, bewegt: false };
        if (e.pointerType !== "touch") { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } }
      } else if (zeigerDa) {
        druckwelle(zeigerWelt.clone());
      }
      b.starten();
    });
    function loslassen() {
      if (!dreh.ziehen) { return; }
      if (!dreh.ziehen.bewegt) { umdrehen(); }
      else { dreh.seite = Math.round((dreh.y + dreh.vy * 0.25) / Math.PI); }
      dreh.ziehen = null;
    }
    canvas.addEventListener("pointerup", loslassen);
    canvas.addEventListener("pointercancel", function () { if (dreh.ziehen) { dreh.ziehen.bewegt = true; } loslassen(); });
    canvas.addEventListener("pointerleave", function () { zeigerDa = false; kipp.tx = 0; kipp.ty = 0; });
    var knopf = huelle.querySelector("[data-rt-umdrehen]");
    if (knopf) { knopf.addEventListener("click", umdrehen); }

    /* ------------------------------------------------ Größe und Kamera */
    var desktop = true, kamAbstand = 9, tanV = Math.tan(camera.fov * Math.PI / 360);
    function groesse(w, h) {
      desktop = huelle.clientWidth >= 900;
      var aspekt = w / h;
      if (desktop) {
        camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
        kamAbstand = Math.max(2.35 / tanV, 3.1 / (tanV * aspekt));
      } else {
        camera.clearViewOffset();
        kamAbstand = Math.max(2.6 / tanV, 2.05 / (tanV * aspekt));
      }
      punktPx.value = h * b.pixel / (2 * tanV);
    }

    /* ---------------------------------------------------------- Bildschleife */
    var bereitZeit = -1;
    function schritt(dt, zeit) {
      kipp.x += (kipp.tx - kipp.x) * Math.min(1, dt * 4);
      kipp.y += (kipp.ty - kipp.y) * Math.min(1, dt * 4);
      camera.position.set(kipp.x * 0.35, 0.35 + kipp.y * 0.25, kamAbstand);
      camera.lookAt(0, -0.05, 0);

      // Karte: Feder zur Zielhaltung (leicht unterdämpft – sie schwingt nach)
      var schwebe = ruhig ? 0 : 1;
      var zielY = dreh.seite * Math.PI + kipp.x * 0.42 + Math.sin(zeit * 0.5) * 0.07 * schwebe;
      var zielX = -kipp.y * 0.3 + Math.sin(zeit * 0.7) * 0.04 * schwebe;
      if (!dreh.ziehen) {
        dreh.vy += ((zielY - dreh.y) * 24 - dreh.vy * 6.2) * dt;
        dreh.y += dreh.vy * dt;
      }
      dreh.vx += ((zielX - dreh.x) * 30 - dreh.vx * 7) * dt;
      dreh.x += dreh.vx * dt;
      karte.rotation.set(dreh.x, dreh.y, Math.sin(zeit * 0.4) * 0.02 * schwebe);
      karte.position.set(0, 0.15 + Math.sin(zeit * 0.9) * 0.05 * schwebe, 0);
      gemeinsameUniforms.uKipp.value.set(kipp.x + dreh.vy * 0.05, kipp.y);
      gemeinsameUniforms.uZeit.value = zeit;
      if (bereitZeit >= 0 && gemeinsameUniforms.uScan.value < 1.1) {
        gemeinsameUniforms.uScan.value = Math.min(1.1, (zeit - bereitZeit) / 1.5 - 0.05);
      }

      ring1.rotation.z += dt * 0.5;
      ring2.rotation.z -= dt * 0.8;
      ringMat.opacity = 0.65 + 0.3 * Math.sin(zeit * 2.2);

      for (var i = wellen.length - 1; i >= 0; i--) {
        var wv = wellen[i];
        wv.t += dt;
        wv.m.scale.setScalar(0.2 + wv.t * 5.5);
        wv.m.material.opacity = Math.max(0, 0.9 - wv.t * 1.5);
        wv.m.lookAt(camera.position);
        if (wv.t > 0.65) { scene.remove(wv.m); wv.m.material.dispose(); wellen.splice(i, 1); }
      }
      physik(dt);
    }

    // Karte zeichnen, sobald die Schriften da sind
    b.schriften(["124px Bangers", "66px Anton", "700 58px Barlow", "600 30px Barlow", "500 42px Barlow", "italic 400 104px 'Comic Neue'"]).then(function () {
      malVorne(vorneBild.g, vorneFolie.g, TW, TH);
      malHinten(hintenBild.g, hintenFolie.g, TW, TH);
      [vorneBild, vorneFolie, hintenBild, hintenFolie].forEach(function (l) { l.t.needsUpdate = true; });
      bereitZeit = -2;
      W.requestAnimationFrame(function () { bereitZeit = gemeinsameUniforms.uZeit.value + 0.15; });
    });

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
