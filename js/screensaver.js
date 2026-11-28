/* ==========================================================================
   Screensaver – eine endlose Reise, die sich selbst steuert

   Niemand muss scrollen: Die Kamera fliegt von allein, und ein kleiner
   „Regisseur“ reiht Szenen aneinander – jedes Mal in anderer Reihenfolge und
   mit neuen Zufallswerten:

     flug     durch ein Feld aus Glassplittern und Bildkarten
     planet   Anflug auf eine Welt, einmal ganz herum, dann darüber hinweg
     spiegel  Scherben setzen sich zu einem Spiegel mit dem MUDE-Logo zusammen –
              und zerbrechen wieder, die Kamera stürzt hindurch
     galaxie  Überflug über eine drehende Spiralgalaxie

   Zwischen den Szenen liegt ein kurzer Sprung mit Lichtstreifen.
   Bedienung: Vollbild, nächste Szene, Pause. Nach ein paar Sekunden ohne
   Mausbewegung verschwindet alles außer dem Bild.

   Braucht three.min.js. Ohne WebGL bleibt der normale V3-Hintergrund stehen.
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var stage = document.getElementById("ss-stage");
  var canvas = document.getElementById("ss-canvas");
  var captionEl = document.getElementById("ss-caption");
  var THREE = window.THREE;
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
  if (!THREE) { fallback(); return; }

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" });
  } catch (e) { fallback(); return; }
  root.classList.add("ss-gl");

  var TAU = Math.PI * 2;
  var rnd = Math.random;
  function rr(a, b) { return a + rnd() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function pick(list) { return list[Math.floor(rnd() * list.length)]; }

  var cores = navigator.hardwareConcurrency || 4;
  var small = Math.min(window.innerWidth, window.innerHeight) < 560;
  var TIER = (cores >= 8 && !small) ? 2 : ((cores >= 4 && !small) ? 1 : 0);
  var Q = [{ shards: 240, stars: 1600, dpr: 1.25, pics: 8 }, { shards: 380, stars: 2600, dpr: 1.6, pics: 12 }, { shards: 540, stars: 4000, dpr: 2, pics: 16 }][TIER];

  renderer.setClearColor(0x03050d, 1);
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3000);
  scene.add(new THREE.AmbientLight(0x3a4a7a, 0.9));
  var sun = new THREE.DirectionalLight(0xffffff, 1.5);
  scene.add(sun);
  scene.add(sun.target);

  var Art = window.MVDComicArt;

  /* ==========================================================================
     HIMMEL: Sterne und Nebel wandern mit der Kamera mit (sie sind „unendlich weit“)
     ========================================================================== */
  var sky = new THREE.Group();
  scene.add(sky);
  (function () {
    var n = Q.stars, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(900 + rnd() * 700);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      var warm = rnd() < 0.12, cool = rnd() < 0.3;
      col[i * 3] = warm ? 1 : (cool ? 0.75 : 0.95);
      col[i * 3 + 1] = warm ? 0.86 : (cool ? 0.88 : 0.95);
      col[i * 3 + 2] = warm ? 0.6 : 1;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    sky.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })));
  })();

  function cloudTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var x = c.getContext("2d");
    x.globalCompositeOperation = "lighter";
    for (var i = 0; i < 24; i++) {
      var px = 128 + (rnd() - 0.5) * 120, py = 128 + (rnd() - 0.5) * 120, r = 30 + rnd() * 80;
      var g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(255,255,255," + (0.05 + rnd() * 0.08).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    }
    x.globalCompositeOperation = "destination-in";
    var m = x.createRadialGradient(128, 128, 40, 128, 128, 128);
    m.addColorStop(0, "rgba(0,0,0,1)");
    m.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = m;
    x.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }
  var cloudTex = cloudTexture();
  [0x2563eb, 0x7c3aed, 0xe2231a, 0x0ea5e9, 0x6d28d9, 0xfb923c, 0x1d4ed8].forEach(function (c) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }));
    var v = new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.7, rnd() - 0.5).normalize().multiplyScalar(800);
    sp.position.copy(v);
    var s = rr(500, 900);
    sp.scale.set(s, s, 1);
    sky.add(sp);
  });

  /* ==========================================================================
     GLASSPLITTER: ein endloser Tunnel um die Flugbahn
     ========================================================================== */
  var TUNNEL = 420; // Länge, nach der sich die Splitter wiederholen
  function prismGeometry() {
    // dünnes, dreieckiges Glasprisma mit harten Kanten
    var a = [-0.6, -0.45], b = [0.75, -0.2], c = [-0.1, 0.85], t = 0.06;
    var P = [], N = [];
    function tri(p, q, r) {
      var ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      [p, q, r].forEach(function (k) { P.push(k[0], k[1], k[2]); N.push(nx / l, ny / l, nz / l); });
    }
    var A = [a[0], a[1], t], B = [b[0], b[1], t], C = [c[0], c[1], t], A2 = [a[0], a[1], -t], B2 = [b[0], b[1], -t], C2 = [c[0], c[1], -t];
    tri(A, B, C); tri(A2, C2, B2);
    tri(A, A2, B2); tri(A, B2, B); tri(B, B2, C2); tri(B, C2, C); tri(C, C2, A2); tri(C, A2, A);
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    return g;
  }

  var shardMat = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(-0.4, 0.7, 0.6).normalize() }, uFade: { value: 1 } },
    vertexShader: [
      "attribute vec3 aTint;",
      "varying vec3 vN;",
      "varying vec3 vV;",
      "varying vec3 vTint;",
      "varying float vDist;",
      "void main() {",
      "  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);",
      "  vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);",
      "  vV = normalize(-mv.xyz);",
      "  vTint = aTint;",
      "  vDist = -mv.z;",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uLight;",
      "uniform float uFade;",
      "varying vec3 vN;",
      "varying vec3 vV;",
      "varying vec3 vTint;",
      "varying float vDist;",
      "void main() {",
      "  vec3 n = normalize(vN);",
      "  if (!gl_FrontFacing) n = -n;",
      "  float ndv = abs(dot(n, vV));",
      "  float fres = pow(1.0 - ndv, 2.2);",
      "  vec3 l = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);",
      "  float spec = pow(max(dot(reflect(-l, n), vV), 0.0), 48.0);",
      "  float a = (0.1 + fres * 0.75 + spec * 0.9) * uFade;",
      "  a *= smoothstep(0.6, 3.0, vDist) * (1.0 - smoothstep(170.0, 240.0, vDist));",
      "  vec3 c = vTint * (0.25 + fres * 1.1) + vec3(1.0) * spec * 1.4;",
      "  gl_FragColor = vec4(c, a);",
      "}"
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  var shardGeo = prismGeometry();
  var SN = Q.shards;
  var shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SN);
  shardMesh.frustumCulled = false;
  var shardData = [];
  (function () {
    var tint = new Float32Array(SN * 3);
    var palette = [[0.55, 0.84, 1], [0.55, 0.84, 1], [0.7, 0.9, 1], [0.62, 0.66, 1], [1, 0.45, 0.4], [1, 0.8, 0.4]];
    for (var i = 0; i < SN; i++) {
      var a = rnd() * TAU, r = 2.6 + Math.pow(rnd(), 0.75) * 46;
      shardData.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8, z: -rnd() * TUNNEL,
        s: 0.35 + Math.pow(rnd(), 2.2) * 3.4,
        ax: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
        a0: rnd() * TAU, sp: (rnd() - 0.5) * 1.6
      });
      var c = palette[Math.floor(rnd() * palette.length)];
      tint[i * 3] = c[0]; tint[i * 3 + 1] = c[1]; tint[i * 3 + 2] = c[2];
    }
    shardGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
  })();
  scene.add(shardMesh);

  /* Bildkarten zwischen den Splittern: Comic-Bilder und Vorschaubilder der Creator */
  var pics = [];
  function addPic(tex) {
    var w = rr(3.2, 5.4), h = w * 0.64;
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, opacity: 0.96 }));
    var frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w * 1.03, h * 1.04)),
      new THREE.LineBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.8 }));
    m.add(frame);
    var a = rnd() * TAU, r = rr(5, 20);
    m.userData = { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7, z: -rnd() * TUNNEL, ry: rnd() * TAU, sp: rr(-0.5, 0.5), tilt: rr(-0.4, 0.4) };
    scene.add(m);
    pics.push(m);
  }
  (function () {
    var n = Q.pics, made = 0;
    if (Art) {
      for (var i = 0; i < Math.ceil(n * 0.55); i++) {
        var c = document.createElement("canvas");
        c.width = 400; c.height = 256;
        var x = c.getContext("2d");
        try { Art.paint(x, 0, -72, 400, Art.rng((rnd() * 4294967296) >>> 0)); } catch (e) { x.fillStyle = "#1e3a8a"; x.fillRect(0, 0, 400, 256); }
        addPic(new THREE.CanvasTexture(c));
        made++;
      }
    }
    var ids = [];
    ((window.MUDE_CREATORS && window.MUDE_CREATORS.liste) || []).forEach(function (cr) { (cr.videos || []).forEach(function (id) { ids.push(id); }); });
    ids.slice(0, n - made).forEach(function (id) {
      var im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = function () {
        var t = new THREE.Texture(im);
        t.needsUpdate = true;
        addPic(t);
      };
      im.src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
    });
  })();

  /* Lichtstreifen für den Sprung */
  var streaks = (function () {
    var n = [240, 380, 520][TIER], pos = new Float32Array(n * 6), col = new Float32Array(n * 6);
    var data = [];
    for (var i = 0; i < n; i++) {
      var a = rnd() * TAU, r = 1.5 + Math.pow(rnd(), 0.7) * 30;
      data.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -rnd() * 300, l: 2 + rnd() * 6 });
      var c = pick([[0.8, 0.92, 1], [0.55, 0.75, 1], [1, 1, 1], [0.75, 0.6, 1], [1, 0.8, 0.5]]);
      for (var k = 0; k < 2; k++) { col[i * 6 + k * 3] = c[0] * (k ? 0 : 1); col[i * 6 + k * 3 + 1] = c[1] * (k ? 0 : 1); col[i * 6 + k * 3 + 2] = c[2] * (k ? 0 : 1); }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    var m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.frustumCulled = false;
    m.userData.data = data;
    scene.add(m);
    return m;
  })();

  /* ==========================================================================
     PLANETEN
     ========================================================================== */
  function planetTexture(kind, logo) {
    var c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    var x = c.getContext("2d"), i, g;
    if (kind === "gas") {
      var hue = Math.floor(rnd() * 360), y = 0;
      while (y < 512) {
        var h = 8 + rnd() * 46;
        x.fillStyle = "hsl(" + (hue + rr(-25, 25)) + "," + rr(40, 80) + "%," + rr(35, 70) + "%)";
        x.fillRect(0, y, 1024, h + 1);
        y += h;
      }
      // Wirbel
      for (i = 0; i < 26; i++) {
        var sx = rnd() * 1024, sy = rnd() * 512, sr = rr(8, 46);
        g = x.createRadialGradient(sx, sy, 0, sx, sy, sr);
        g.addColorStop(0, "hsla(" + (hue + rr(-40, 40)) + ",80%," + rr(50, 80) + "%,0.7)");
        g.addColorStop(1, "hsla(" + hue + ",80%,60%,0)");
        x.fillStyle = g;
        x.save(); x.translate(sx, sy); x.scale(2.6, 1); x.beginPath(); x.arc(0, 0, sr, 0, TAU); x.fill(); x.restore();
      }
    } else if (kind === "lava") {
      x.fillStyle = "#1a0f0c"; x.fillRect(0, 0, 1024, 512);
      x.lineCap = "round";
      for (i = 0; i < 70; i++) {
        var px = rnd() * 1024, py = rnd() * 512;
        x.beginPath(); x.moveTo(px, py);
        for (var s = 0; s < 6; s++) { px += rr(-60, 60); py += rr(-40, 40); x.lineTo(px, py); }
        x.strokeStyle = "rgba(255," + Math.floor(rr(80, 190)) + ",30," + rr(0.5, 1).toFixed(2) + ")";
        x.shadowColor = "#ff6a00"; x.shadowBlur = 14; x.lineWidth = rr(1.5, 5);
        x.stroke();
      }
      x.shadowBlur = 0;
    } else if (kind === "ice") {
      g = x.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#f0f9ff"); g.addColorStop(0.5, "#93c5fd"); g.addColorStop(1, "#e0f2fe");
      x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
      for (i = 0; i < 160; i++) {
        var gx = rnd() * 1024, gy = rnd() * 512, gr = rr(14, 90);
        g = x.createRadialGradient(gx, gy, 0, gx, gy, gr);
        g.addColorStop(0, pick(["rgba(255,255,255,0.55)", "rgba(56,130,246,0.35)", "rgba(15,60,140,0.3)", "rgba(186,230,253,0.5)"]));
        g.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = g;
        x.save(); x.translate(gx, gy); x.scale(rr(1, 2.6), 1); x.beginPath(); x.arc(0, 0, gr, 0, TAU); x.fill(); x.restore();
      }
      x.fillStyle = "rgba(255,255,255,0.9)";
      x.fillRect(0, 0, 1024, 34); x.fillRect(0, 478, 1024, 34);
      x.shadowColor = "rgba(255,255,255,0.8)"; x.shadowBlur = 4;
      for (i = 0; i < 150; i++) {
        var ix = rnd() * 1024, iy = rnd() * 512;
        x.beginPath(); x.moveTo(ix, iy);
        for (var k = 0; k < 4; k++) { ix += rr(-70, 70); iy += rr(-50, 50); x.lineTo(ix, iy); }
        x.strokeStyle = "rgba(30,64,175," + rr(0.15, 0.5).toFixed(2) + ")"; x.lineWidth = rr(1, 3); x.stroke();
      }
      x.shadowBlur = 0;
    } else {
      // erdähnlich: Meer, Kontinente aus vielen Flecken, Polkappen
      g = x.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#0b2a6b"); g.addColorStop(0.5, "#1d5fa8"); g.addColorStop(1, "#0b2a6b");
      x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
      for (i = 0; i < 9; i++) {
        var cx = rnd() * 1024, cy = rr(90, 420);
        for (var b = 0; b < 26; b++) {
          var bx = cx + rr(-110, 110), by = cy + rr(-70, 70), br = rr(14, 54);
          x.fillStyle = "hsl(" + rr(70, 135) + "," + rr(30, 55) + "%," + rr(26, 46) + "%)";
          x.beginPath(); x.arc(bx, by, br, 0, TAU); x.fill();
          if (bx < br) { x.beginPath(); x.arc(bx + 1024, by, br, 0, TAU); x.fill(); }
          if (bx > 1024 - br) { x.beginPath(); x.arc(bx - 1024, by, br, 0, TAU); x.fill(); }
        }
      }
      x.fillStyle = "rgba(240,249,255,0.95)";
      x.fillRect(0, 0, 1024, 26); x.fillRect(0, 486, 1024, 26);
    }
    if (logo) {
      // Das Logo sitzt bei u = 0.25 – dorthin schaut die Kamera beim Anflug
      var fs = 78;
      x.save();
      x.translate(256, 256); x.rotate(-0.06);
      x.font = fs + "px Bangers, Anton, Impact, sans-serif";
      x.textAlign = "center"; x.textBaseline = "middle";
      var tw = x.measureText(logo).width, bw = tw + fs * 0.7, bh = fs * 1.2;
      x.shadowColor = "rgba(226,35,26,0.9)"; x.shadowBlur = 30;
      x.fillStyle = "#e2231a"; x.fillRect(-bw / 2, -bh / 2, bw, bh);
      x.shadowBlur = 0;
      x.lineWidth = 5; x.strokeStyle = "#fff"; x.strokeRect(-bw / 2, -bh / 2, bw, bh);
      x.fillStyle = "#05060c"; x.fillText(logo, 4, 8);
      x.fillStyle = "#fff"; x.fillText(logo, 0, 2);
      x.restore();
    }
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  var planet = new THREE.Group();
  planet.visible = false;
  scene.add(planet);
  var planetBody = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), new THREE.MeshPhongMaterial({ shininess: 14, specular: 0x223344 }));
  planet.add(planetBody);
  var planetAtmo = new THREE.Mesh(new THREE.SphereGeometry(1.13, 48, 32), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x4cc3ff) } },
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.6); gl_FragColor = vec4(uColor * f * 1.7, f); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  planet.add(planetAtmo);
  // Ringe: viele feine Bänder mit Lücken statt einer vollen Scheibe
  var ringTex = (function () {
    var c = document.createElement("canvas");
    c.width = c.height = 1024;
    var x = c.getContext("2d");
    for (var r = 322; r < 512; r += 1) {
      var k = (r - 322) / 190;
      var a = (0.25 + 0.6 * Math.abs(Math.sin(k * 23) * Math.sin(k * 7.3 + 1))) * (k > 0.44 && k < 0.5 ? 0.08 : 1) * Math.min(1, k * 14) * Math.min(1, (1 - k) * 10);
      x.strokeStyle = "rgba(255,255,255," + a.toFixed(3) + ")";
      x.lineWidth = 1.6;
      x.beginPath(); x.arc(512, 512, r, 0, TAU); x.stroke();
    }
    return new THREE.CanvasTexture(c);
  })();
  var planetRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.3, 128), new THREE.MeshBasicMaterial({ map: ringTex, color: 0xcbd5e1, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  planetRing.rotation.x = Math.PI / 2 - 0.35;
  planet.add(planetRing);
  var planetMoon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), new THREE.MeshPhongMaterial({ color: 0x9ca3af, shininess: 4 }));
  planet.add(planetMoon);

  var PLANETS = [
    { kind: "terra", logo: "MUDE", name: "Die MUDE-Erde", atmo: 0x4cc3ff },
    { kind: "terra", name: "Erde-616", atmo: 0x4cc3ff },
    { kind: "terra", name: "Erde-3131", atmo: 0xff7ab8 },
    { kind: "gas", name: "Gasriese", atmo: 0xfbbf24, ring: true },
    { kind: "gas", name: "Ringwelt", atmo: 0xa78bfa, ring: true },
    { kind: "lava", name: "Lavawelt", atmo: 0xff6a00 },
    { kind: "ice", name: "Eiswelt", atmo: 0xbae6fd }
  ];

  function setupPlanet(center, radius) {
    var def = pick(PLANETS);
    if (planetBody.material.map) { planetBody.material.map.dispose(); }
    planetBody.material.map = planetTexture(def.kind, def.logo);
    planetBody.material.emissive = new THREE.Color(def.kind === "lava" ? 0x3a1200 : 0x04081a);
    planetBody.material.needsUpdate = true;
    planetAtmo.material.uniforms.uColor.value.set(def.atmo);
    planetRing.visible = !!def.ring || rnd() < 0.25;
    planetRing.material.color.set(def.ring ? def.atmo : 0xcbd5e1);
    planet.scale.setScalar(radius);
    planet.position.copy(center);
    planetBody.rotation.set(0, 0, 0);
    planet.visible = true;
    return def;
  }

  /* ==========================================================================
     SPIEGEL: Scherben, die sich zusammensetzen und wieder zerspringen
     ========================================================================== */
  var mirror = new THREE.Group();
  mirror.visible = false;
  scene.add(mirror);
  var mirrorPieces = [];
  var MW = 32, MH = 20;
  (function () {
    // Bild für den Spiegel
    var c = document.createElement("canvas");
    c.width = 1280; c.height = 800;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(640, 340, 0, 640, 340, 900);
    g.addColorStop(0, "#1a2a6c"); g.addColorStop(0.5, "#080e2c"); g.addColorStop(1, "#020309");
    x.fillStyle = g; x.fillRect(0, 0, 1280, 800);
    x.globalCompositeOperation = "lighter";
    [[220, 200, "37,99,235"], [1060, 180, "124,58,237"], [640, 320, "251,146,60"], [240, 660, "226,35,26"], [1040, 640, "56,189,248"]].forEach(function (b) {
      var gg = x.createRadialGradient(b[0], b[1], 0, b[0], b[1], 420);
      gg.addColorStop(0, "rgba(" + b[2] + ",0.45)"); gg.addColorStop(1, "rgba(" + b[2] + ",0)");
      x.fillStyle = gg; x.fillRect(0, 0, 1280, 800);
    });
    for (var i = 0; i < 500; i++) { x.fillStyle = "rgba(255,255,255," + rr(0.2, 0.9).toFixed(2) + ")"; x.fillRect(rnd() * 1280, rnd() * 800, rr(1, 2.4), rr(1, 2.4)); }
    x.globalCompositeOperation = "source-over";
    var bgCopy = document.createElement("canvas");
    bgCopy.width = 1280; bgCopy.height = 800;
    bgCopy.getContext("2d").drawImage(c, 0, 0);
    function paintText() {
      x.drawImage(bgCopy, 0, 0); // Hintergrund frisch, damit Schrift nie doppelt liegt
      x.save();
      x.translate(640, 370); x.rotate(-0.05);
      x.font = "230px Bangers, Anton, Impact, sans-serif";
      x.textAlign = "center"; x.textBaseline = "middle";
      var tw = x.measureText("MUDE").width;
      x.shadowColor = "rgba(226,35,26,0.9)"; x.shadowBlur = 60;
      x.fillStyle = "#e2231a"; x.fillRect(-tw / 2 - 70, -150, tw + 140, 290);
      x.shadowBlur = 0;
      x.lineWidth = 10; x.strokeStyle = "#fff"; x.strokeRect(-tw / 2 - 70, -150, tw + 140, 290);
      x.fillStyle = "#05060c"; x.fillText("MUDE", 10, 22);
      x.fillStyle = "#fff"; x.fillText("MUDE", 0, 6);
      x.restore();
      x.font = "600 44px Barlow, Arial, sans-serif";
      x.textAlign = "center";
      x.fillStyle = "rgba(226,236,255,0.92)";
      x.fillText("MARVEL UNIVERSE DEUTSCH", 640, 640);
    }
    paintText();
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load("230px Bangers"), document.fonts.load("600 44px Barlow")]).then(function () {
        paintText(); tex.needsUpdate = true;
      }, function () {});
    }
    var mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true });
    var edgeMat = new THREE.LineBasicMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.85 });

    // Verzogenes Raster, jedes Viereck in zwei Dreiecke geteilt
    var nx = 9, ny = 6, pts = [], ix, iy;
    for (iy = 0; iy <= ny; iy++) {
      for (ix = 0; ix <= nx; ix++) {
        var jx = (ix === 0 || ix === nx) ? 0 : rr(-0.34, 0.34), jy = (iy === 0 || iy === ny) ? 0 : rr(-0.34, 0.34);
        pts.push([(ix + jx) / nx, (iy + jy) / ny]);
      }
    }
    function piece(a, b, cc) {
      var cxp = (a[0] + b[0] + cc[0]) / 3, cyp = (a[1] + b[1] + cc[1]) / 3;
      var P = [], U = [];
      [a, b, cc].forEach(function (p) {
        P.push((p[0] - cxp) * MW, (cyp - p[1]) * MH, 0);
        U.push(p[0], 1 - p[1]);
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      var m = new THREE.Mesh(geo, mat);
      var line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(P[0], P[1], 0.01), new THREE.Vector3(P[3], P[4], 0.01), new THREE.Vector3(P[6], P[7], 0.01)]), edgeMat);
      m.add(line);
      var home = new THREE.Vector3((cxp - 0.5) * MW, (0.5 - cyp) * MH, 0);
      var dir = new THREE.Vector3(home.x, home.y, 0);
      var dl = dir.length() || 1;
      mirror.add(m);
      mirrorPieces.push({
        mesh: m, home: home,
        from: new THREE.Vector3(home.x * rr(2.4, 5) + rr(-12, 12), home.y * rr(2.4, 5) + rr(-12, 12), rr(-70, 50)),
        out: new THREE.Vector3((dir.x / dl) * rr(26, 80), (dir.y / dl) * rr(26, 80), rr(10, 110)),
        ax: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
        spin: rr(3, 9) * (rnd() < 0.5 ? -1 : 1), d: dl / (MW * 0.6), delay: rnd() * 0.25
      });
    }
    for (iy = 0; iy < ny; iy++) {
      for (ix = 0; ix < nx; ix++) {
        var p00 = pts[iy * (nx + 1) + ix], p10 = pts[iy * (nx + 1) + ix + 1], p01 = pts[(iy + 1) * (nx + 1) + ix], p11 = pts[(iy + 1) * (nx + 1) + ix + 1];
        if (rnd() < 0.5) { piece(p00, p10, p11); piece(p00, p11, p01); } else { piece(p00, p10, p01); piece(p10, p11, p01); }
      }
    }
  })();

  var qTmp = new THREE.Quaternion();
  function updateMirror(assemble, burst) {
    for (var i = 0; i < mirrorPieces.length; i++) {
      var p = mirrorPieces[i], m = p.mesh;
      var a = ease(clamp((assemble - p.delay) / (1 - 0.25), 0, 1));
      var b = clamp((burst - p.d * 0.25) / 0.75, 0, 1);
      var be = 1 - Math.pow(1 - b, 3);
      m.position.lerpVectors(p.from, p.home, a);
      if (b > 0) { m.position.addScaledVector(p.out, be); }
      qTmp.setFromAxisAngle(p.ax, p.spin * (1 - a) + p.spin * 0.6 * be);
      m.quaternion.copy(qTmp);
    }
  }

  /* ==========================================================================
     GALAXIE
     ========================================================================== */
  var galaxy = (function () {
    var n = [9000, 16000, 26000][TIER], pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var arm = i % 3, t = Math.pow(rnd(), 0.6), r = 6 + t * 150;
      var a = (arm / 3) * TAU + t * 5.2 + (rnd() - 0.5) * (0.5 + (1 - t) * 0.9);
      var spread = (1 - t) * 6 + 2;
      pos[i * 3] = Math.cos(a) * r + (rnd() - 0.5) * spread * 2;
      pos[i * 3 + 1] = (rnd() - 0.5) * spread * (t < 0.15 ? 2.4 : 0.7);
      pos[i * 3 + 2] = Math.sin(a) * r + (rnd() - 0.5) * spread * 2;
      var core = 1 - t;
      col[i * 3] = lerp(0.45, 1, core) + (rnd() < 0.08 ? 0.4 : 0);
      col[i * 3 + 1] = lerp(0.6, 0.86, core);
      col[i * 3 + 2] = lerp(1, 0.62, core);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    var m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    var coreSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xfff1c9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    coreSprite.scale.set(90, 90, 1);
    m.add(coreSprite);
    m.userData.core = coreSprite;
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  })();

  /* ==========================================================================
     DER REGISSEUR
     ========================================================================== */
  var O = new THREE.Vector3();           // Startpunkt der laufenden Szene
  var cur = null, tScene = 0, lastKind = "", paused = false, time = 0;
  var camPos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  var fovBase = 60, warp = 0, roll = 0;
  // Geglättete Werte: Am Szenenwechsel darf nichts springen.
  var warpS = 1, rollS = 0, cutFlash = 0, skip = null;
  var axis = new THREE.Vector3(), dirS = new THREE.Vector3(0, 0, -1), dirT = new THREE.Vector3();
  var center = new THREE.Vector3();

  var SCENES = {
    flug: {
      name: function () { return pick(["Splitterfeld", "Zwischen den Welten", "Glasregen", "Tausend Splitter"]); },
      start: function () { cur.dur = rr(12, 17); cur.swayA = rnd() * TAU; cur.v = rr(13, 19); cur.rollDir = rnd() < 0.5 ? -1 : 1; },
      update: function (t, u) {
        var z = -cur.v * t - 90 * Math.pow(sstep(0.82, 1, u), 2);
        camPos.set(O.x + Math.sin(t * 0.23 + cur.swayA) * 3.2, O.y + Math.cos(t * 0.19 + cur.swayA) * 2.2, O.z + z);
        look.set(camPos.x + Math.sin(t * 0.17) * 0.12, camPos.y + Math.cos(t * 0.13) * 0.08, camPos.z - 1);
        roll = Math.sin(t * 0.21) * 0.22 * cur.rollDir;
        warp = sstep(0.82, 0.96, u) * (1 - sstep(0.97, 1, u));
      }
    },
    planet: {
      start: function () {
        cur.R = rr(26, 44);
        cur.dist = cur.R * 3.1;
        center.set(O.x, O.y, O.z - 300);
        cur.def = setupPlanet(center, cur.R);
        cur.dur = rr(24, 30);
        cur.dir = rnd() < 0.5 ? -1 : 1;
        cur.tiltY = rr(-0.18, 0.28);
        sun.position.set(center.x - 220, center.y + 160, center.z + 260);
        sun.target.position.copy(center);
      },
      name: function () { return cur.def.name; },
      update: function (t, u) {
        var a = ease(sstep(0, 0.22, u));          // Anflug
        var o = sstep(0.2, 0.8, u);                // Umrundung
        var e = ease(sstep(0.78, 1, u));           // Abflug über den Pol
        var ang = o * TAU * cur.dir;
        var d = lerp(300, cur.dist, a);
        tmp.set(Math.sin(ang) * d, Math.sin(o * Math.PI) * cur.dist * cur.tiltY, Math.cos(ang) * d);
        camPos.copy(center).add(tmp);
        // Abflug: über die Welt hinweg nach vorn
        if (e > 0) {
          tmp2.set(center.x, center.y + cur.R * 1.7 * Math.sin(e * Math.PI), center.z + lerp(cur.dist, -cur.dist * 1.25, e));
          camPos.lerp(tmp2, sstep(0, 0.25, e));
          if (e > 0.25) { camPos.copy(tmp2); }
        }
        look.copy(center);
        if (e > 0) { tmp.set(camPos.x, camPos.y, camPos.z - 60); look.lerp(tmp, ease(sstep(0.3, 0.95, e))); }
        roll = Math.sin(o * Math.PI) * 0.12 * cur.dir;
        warp = (1 - sstep(0.02, 0.12, u)) * 0.9 + sstep(0.93, 1, u) * 0.6;
        planetBody.rotation.y = t * 0.03;
        var ma = t * 0.22;
        planetMoon.position.set(Math.cos(ma) * 2.9, 0.4 * Math.sin(ma * 0.7), Math.sin(ma) * 2.9);
      },
      end: function () { planet.visible = false; }
    },
    spiegel: {
      name: function () { return "Der Spiegel"; },
      start: function () {
        cur.dur = rr(17, 21);
        mirror.position.set(O.x, O.y, O.z - 72);
        mirror.visible = true;
        updateMirror(0, 0);
      },
      update: function (t, u) {
        var asm = sstep(0.02, 0.38, u);
        var burst = sstep(0.62, 0.86, u);
        updateMirror(asm, burst);
        var z = lerp(0, -44, ease(sstep(0, 0.6, u))) - 130 * Math.pow(sstep(0.66, 1, u), 2);
        camPos.set(O.x + Math.sin(t * 0.3) * 1.6 * (1 - burst), O.y + Math.cos(t * 0.24) * 1.1 * (1 - burst), O.z + z);
        look.set(O.x, O.y, O.z - 1000);
        roll = Math.sin(t * 0.2) * 0.05 + sstep(0.66, 1, u) * 0.35;
        warp = sstep(0.8, 0.95, u) * (1 - sstep(0.97, 1, u));
        cur.flash = sstep(0.6, 0.63, u) * (1 - sstep(0.63, 0.7, u));
      },
      end: function () { mirror.visible = false; }
    },
    galaxie: {
      name: function () { return pick(["Galaxie MUDE", "Die Spirale", "Heimatgalaxie"]); },
      start: function () {
        cur.dur = rr(20, 26);
        center.set(O.x, O.y - 46, O.z - 330);
        galaxy.position.copy(center);
        galaxy.rotation.set(rr(-0.12, 0.12), rnd() * TAU, rr(-0.1, 0.1));
        galaxy.visible = true;
        cur.side = rnd() < 0.5 ? -1 : 1;
      },
      update: function (t, u) {
        var fade = sstep(0, 0.12, u) * (1 - sstep(0.9, 1, u));
        galaxy.material.opacity = 0.95 * fade;
        galaxy.userData.core.material.opacity = 0.7 * fade;
        galaxy.rotation.y += 0.0009;
        var f = ease(u);
        camPos.set(O.x + Math.sin(f * Math.PI) * 70 * cur.side, O.y + Math.sin(f * Math.PI) * 24, O.z - 660 * f);
        tmp.set(camPos.x, camPos.y, camPos.z - 80);
        look.copy(center).lerp(tmp, ease(sstep(0.55, 1, u)));
        roll = Math.sin(f * Math.PI) * 0.3 * cur.side;
        warp = (1 - sstep(0, 0.08, u)) * 0.7 + sstep(0.93, 1, u) * 0.7;
      },
      end: function () { galaxy.visible = false; }
    }
  };
  var ORDER = ["flug", "planet", "flug", "spiegel", "galaxie", "planet"];
  var orderIx = Math.floor(rnd() * ORDER.length);

  function showCaption(text) {
    if (!captionEl) { return; }
    captionEl.textContent = text;
    captionEl.classList.remove("is-on");
    void captionEl.offsetWidth;
    captionEl.classList.add("is-on");
  }

  function nextScene(kind) {
    if (cur && SCENES[cur.kind].end) { SCENES[cur.kind].end(); }
    O.copy(camera.position);
    if (!kind) {
      // feste Grundfolge, aber ab und zu wird gewürfelt – nie zweimal dasselbe
      kind = rnd() < 0.3 ? pick(["flug", "planet", "spiegel", "galaxie"]) : ORDER[orderIx++ % ORDER.length];
      if (kind === lastKind) { kind = kind === "flug" ? "planet" : "flug"; }
    }
    lastKind = kind;
    cur = { kind: kind, dur: 15, flash: 0 };
    tScene = 0;
    skip = null;
    cutFlash = 0.3;
    SCENES[kind].start();
    showCaption(SCENES[kind].name());
  }

  /* ==========================================================================
     JEDES BILD
     ========================================================================== */
  var m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  var flashEl = document.getElementById("ss-flash");

  function wrapZ(z, camZ) {
    // hält alles in einem Fenster vor und hinter der Kamera
    var rel = (z - camZ) % TUNNEL;
    if (rel > 40) { rel -= TUNNEL; }
    if (rel < -TUNNEL + 40) { rel += TUNNEL; }
    return camZ + rel;
  }

  // Wechsel anfordern (Knopf, Taste): erst in den Sprung beschleunigen, dann wechseln
  function requestNext(kind) {
    if (!skip) { skip = { t: 0, kind: kind || "" }; }
  }

  function update(dt) {
    time += dt;
    tScene += dt;
    var u = clamp(tScene / cur.dur, 0, 1);
    SCENES[cur.kind].update(tScene, u);

    // Jede Szene beginnt und endet im Sprung: Lichtstreifen und weiter Blick
    // laufen über den Wechsel hinweg durch – so gibt es keinen Schnitt.
    var jump = Math.max(1 - sstep(0, 1.7, tScene), sstep(cur.dur - 1.9, cur.dur - 0.1, tScene));
    if (skip) { skip.t += dt; jump = Math.max(jump, sstep(0, 0.7, skip.t)); }
    var warpT = Math.max(warp, jump);
    warpS += (warpT - warpS) * (1 - Math.exp(-dt * 7));
    rollS += (roll - rollS) * (1 - Math.exp(-dt * 3.5));
    warp = warpS;
    axis.x += (O.x - axis.x) * (1 - Math.exp(-dt * 1.1));
    axis.y += (O.y - axis.y) * (1 - Math.exp(-dt * 1.1));

    // Blickrichtung weich nachführen
    dirT.subVectors(look, camPos).normalize();
    dirS.lerp(dirT, 1 - Math.exp(-dt * 4.5)).normalize();
    look.copy(camPos).add(dirS);

    camera.position.copy(camPos);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.rotateZ(rollS);
    var fov = fovBase + warp * 32;
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    sky.position.copy(camPos);
    if (cur.kind !== "planet") {
      sun.position.set(camPos.x - 60, camPos.y + 80, camPos.z + 40);
      sun.target.position.set(camPos.x, camPos.y, camPos.z - 60);
    }

    // Splitter: um die Flugachse der Szene verteilt, in z endlos wiederholt
    var cz = camPos.z;
    for (var i = 0; i < SN; i++) {
      var d = shardData[i];
      q4.setFromAxisAngle(d.ax, d.a0 + time * d.sp);
      p3.set(axis.x + d.x, axis.y + d.y, wrapZ(d.z, cz));
      s3.set(d.s, d.s, d.s);
      m4.compose(p3, q4, s3);
      shardMesh.setMatrixAt(i, m4);
    }
    shardMesh.instanceMatrix.needsUpdate = true;
    // am Spiegel und in der Galaxie tritt das Splitterfeld zurück
    var want = cur.kind === "galaxie" ? 0.35 : (cur.kind === "spiegel" ? 0.55 : 1);
    shardMat.uniforms.uFade.value += (want - shardMat.uniforms.uFade.value) * (1 - Math.exp(-dt * 1.5));

    for (var p = 0; p < pics.length; p++) {
      var pm = pics[p], pd = pm.userData;
      pm.position.set(axis.x + pd.x, axis.y + pd.y, wrapZ(pd.z, cz));
      pm.rotation.set(pd.tilt, pd.ry + time * pd.sp, pd.tilt * 0.5);
      var dist = cz - pm.position.z;
      pm.material.opacity = 0.96 * shardMat.uniforms.uFade.value * sstep(-3, 4, dist) * (1 - sstep(150, 220, dist));
      pm.visible = pm.material.opacity > 0.01;
    }

    // Lichtstreifen
    var sm = streaks.material;
    sm.opacity = warp;
    streaks.visible = warp > 0.01;
    if (streaks.visible) {
      var arr = streaks.geometry.attributes.position.array, data = streaks.userData.data, len = 1 + warp * 16;
      for (var k = 0; k < data.length; k++) {
        var sd = data[k];
        var rel = (sd.z - cz) % 300;
        if (rel > 10) { rel -= 300; }
        var zz = cz + rel;
        arr[k * 6] = camPos.x + sd.x; arr[k * 6 + 1] = camPos.y + sd.y; arr[k * 6 + 2] = zz;
        arr[k * 6 + 3] = camPos.x + sd.x; arr[k * 6 + 4] = camPos.y + sd.y; arr[k * 6 + 5] = zz - sd.l * len;
      }
      streaks.geometry.attributes.position.needsUpdate = true;
    }

    cutFlash = Math.max(0, cutFlash - dt * 1.4);
    if (flashEl) { flashEl.style.opacity = Math.max(cur.flash || 0, cutFlash).toFixed(3); }
    if (skip && skip.t >= 0.75) { nextScene(skip.kind || undefined); }
    else if (tScene >= cur.dur) { nextScene(); }
  }

  /* ==========================================================================
     GRÖSSE, SCHLEIFE, BEDIENUNG
     ========================================================================== */
  var dpr = Math.min(window.devicePixelRatio || 1, Q.dpr);
  function layout() {
    var w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fovBase = w < h ? 78 : 60; // hochkant: weiter Blick, sonst sieht man zu wenig
    camera.updateProjectionMatrix();
  }

  var last = 0, running = false, perfT = 0, perfN = 0;
  function frame(now) {
    if (document.hidden) { running = false; return; }
    window.requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!paused) { update(dt); }
    renderer.render(scene, camera);
    perfT += dt; perfN++;
    if (perfT > 3) {
      var fps = perfN / perfT;
      perfT = 0; perfN = 0;
      if (fps < 32 && dpr > 1) { dpr = Math.max(1, dpr - 0.3); layout(); }
    }
  }
  function start() {
    if (running) { return; }
    running = true;
    last = performance.now();
    window.requestAnimationFrame(frame);
  }

  var rt = 0;
  window.addEventListener("resize", function () { window.clearTimeout(rt); rt = window.setTimeout(layout, 120); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { start(); } });
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); running = false; fallback(); });

  // Vollbild, weiter, Pause
  var btnFull = document.getElementById("ss-full"), btnNext = document.getElementById("ss-next"), btnPause = document.getElementById("ss-pause");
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
    window.setTimeout(layout, 60);
  }
  document.addEventListener("fullscreenchange", onFullChange);
  document.addEventListener("webkitfullscreenchange", onFullChange);
  if (btnFull) { btnFull.addEventListener("click", toggleFull); }
  if (btnNext) { btnNext.addEventListener("click", function () { requestNext(); }); }
  if (btnPause) {
    btnPause.addEventListener("click", function () {
      paused = !paused;
      btnPause.textContent = paused ? "Weiter" : "Pause";
      btnPause.setAttribute("aria-pressed", paused ? "true" : "false");
    });
  }
  canvas.addEventListener("dblclick", toggleFull);

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|BUTTON|A/.test(tag) && e.key !== "f" && e.key !== "F") { return; }
    if (e.key === "f" || e.key === "F") { toggleFull(); }
    else if (e.key === " " || e.key === "p" || e.key === "P") { if (btnPause) { btnPause.click(); } e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "n" || e.key === "N") { requestNext(); }
    else if (e.key === "1") { requestNext("flug"); }
    else if (e.key === "2") { requestNext("planet"); }
    else if (e.key === "3") { requestNext("spiegel"); }
    else if (e.key === "4") { requestNext("galaxie"); }
    wakeUi();
  });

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

  layout();
  camera.position.set(0, 0, 0);
  nextScene("flug");
  wakeUi();
  start();
})();
