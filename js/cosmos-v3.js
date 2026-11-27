/* ==========================================================================
   Design V3 – lebendiger Hintergrund

   Ein festes Canvas hinter der Seite: Sterne in drei Tiefen (wandern beim
   Scrollen verschieden schnell mit), ab und zu eine Sternschnuppe, Glassplitter,
   die durchs Bild trudeln und Licht fangen, und Raketen mit Flamme und
   Rauchspur, die in Bögen vorbeiziehen. Sehr selten kommt das kleine rote
   MUDE-Schiff – und noch seltener eine goldene Rakete.

   Auf der Startseite (body.page-start) und mit data-cosmos="rich" ist mehr
   los: mehr und größere Splitter, öfter Raketen.

   Spart Strom: läuft nur, solange der Tab sichtbar ist. Bei „Bewegung
   reduzieren“ wird einmal ein ruhiges Bild gezeichnet.
   ========================================================================== */

(function () {
  "use strict";

  if (!document.body || !document.body.classList.contains("v3")) { return; }

  var canvas = document.createElement("canvas");
  canvas.className = "cosmos-v3";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext("2d");
  if (!ctx) { return; }

  var body = document.body;
  var rich = body.classList.contains("page-start") || body.getAttribute("data-cosmos") === "rich";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;
  var W = 0, H = 0, DPR = 1;
  var stars = [], shards = [], meteors = [], rockets = [], smoke = [];
  var ship = null;
  var time = 0, last = 0, nextMeteor = 3, nextShip = 25 + Math.random() * 40;
  var nextRocket = rich ? 2.5 : 8 + Math.random() * 10;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function makeShard(big) {
    var pts = [], m = 3 + Math.floor(Math.random() * 3), off = Math.random() * TAU;
    for (var j = 0; j < m; j++) {
      var a = off + (j / m) * TAU + rnd(-0.35, 0.35);
      pts.push([Math.cos(a) * rnd(0.55, 1.1), Math.sin(a) * rnd(0.55, 1.1)]);
    }
    var size = big ? rnd(60, 130) : (rich ? rnd(8, 58) : rnd(10, 46));
    return {
      x: Math.random() * W, y: Math.random() * H * 2.5, size: size,
      d: big ? rnd(0.7, 1.1) : rnd(0.15, 0.75),
      rot: Math.random() * TAU, vr: rnd(-0.14, 0.14), vx: rnd(-7, 7), vy: rnd(-5, 5),
      flip: Math.random() * TAU, vf: rnd(-0.5, 0.5) * (rich ? 1 : 0.5),
      pts: pts, hue: Math.random() < 0.2 ? 0 : (Math.random() < 0.15 ? 45 : 205),
      ph: Math.random() * TAU, big: !!big
    };
  }

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    var count = Math.round((W * H) / (rich ? 4200 : 5200));
    stars = [];
    for (var i = 0; i < count; i++) {
      var depth = Math.random();
      stars.push({
        x: Math.random() * W, y: Math.random() * H * 3, d: depth,
        s: depth > 0.92 ? rnd(1.4, 2.2) : rnd(0.5, 1.3),
        c: Math.random() < 0.08 ? "253,230,138" : (Math.random() < 0.25 ? "186,230,253" : "255,255,255"),
        tw: rnd(0.6, 2.4), ph: Math.random() * TAU
      });
    }

    shards = [];
    var n = rich ? Math.max(10, Math.round(W / 85)) : Math.max(5, Math.round(W / 170));
    for (var k = 0; k < n; k++) { shards.push(makeShard(false)); }
    if (rich) { for (var b = 0; b < Math.max(3, Math.round(W / 420)); b++) { shards.push(makeShard(true)); } }
  }

  /* ---------------------------------------------------------------- Raketen */
  function spawnRocket() {
    // Start und Ziel außerhalb des Bildes, dazwischen ein weicher Bogen
    var side = Math.floor(Math.random() * 4);
    var m = 80;
    var p0, p2;
    if (side === 0) { p0 = [-m, rnd(H * 0.15, H * 0.9)]; p2 = [W + m, rnd(-H * 0.1, H * 0.7)]; }
    else if (side === 1) { p0 = [W + m, rnd(H * 0.15, H * 0.9)]; p2 = [-m, rnd(-H * 0.1, H * 0.7)]; }
    else if (side === 2) { p0 = [rnd(W * 0.1, W * 0.9), H + m]; p2 = [rnd(-W * 0.2, W * 1.2), -m]; }
    else { p0 = [rnd(W * 0.05, W * 0.4), H + m]; p2 = [W + m, rnd(H * 0.05, H * 0.5)]; }
    var p1 = [(p0[0] + p2[0]) / 2 + rnd(-W, W) * 0.3, (p0[1] + p2[1]) / 2 + rnd(-H, H) * 0.35];
    var len = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * 1.15;
    var roll = Math.random();
    var kind = roll < 0.04 ? "gold" : (roll < 0.4 ? "mude" : "classic");
    var scale = rich ? rnd(0.7, 1.6) : rnd(0.55, 1.05);
    rockets.push({
      p0: p0, p1: p1, p2: p2, t: 0, dur: len / rnd(150, 270),
      kind: kind, scale: scale, puff: 0, wob: Math.random() * TAU
    });
  }

  function bez(r, t) {
    var u = 1 - t;
    return [
      u * u * r.p0[0] + 2 * u * t * r.p1[0] + t * t * r.p2[0],
      u * u * r.p0[1] + 2 * u * t * r.p1[1] + t * t * r.p2[1]
    ];
  }

  function drawRocket(r, x, y, ang) {
    var s = r.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(s, s);

    // Flamme
    var fl = 16 + Math.random() * 12;
    var fg = ctx.createLinearGradient(-14, 0, -14 - fl, 0);
    fg.addColorStop(0, "rgba(255,255,255,0.95)");
    fg.addColorStop(0.25, "rgba(253,224,71,0.9)");
    fg.addColorStop(0.6, "rgba(249,115,22,0.6)");
    fg.addColorStop(1, "rgba(239,68,68,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-13, -4);
    ctx.quadraticCurveTo(-14 - fl * 0.6, -2.5 - Math.random() * 1.5, -14 - fl, 0);
    ctx.quadraticCurveTo(-14 - fl * 0.6, 2.5 + Math.random() * 1.5, -13, 4);
    ctx.closePath();
    ctx.fill();

    var bodyA, bodyB, nose, fin;
    if (r.kind === "gold") { bodyA = "#fde68a"; bodyB = "#b45309"; nose = "#fbbf24"; fin = "#92400e"; }
    else if (r.kind === "mude") { bodyA = "#f87171"; bodyB = "#991b1b"; nose = "#ffffff"; fin = "#e2e8f0"; }
    else { bodyA = "#f8fafc"; bodyB = "#94a3b8"; nose = "#e2231a"; fin = "#e2231a"; }

    // Flossen
    ctx.fillStyle = fin;
    ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-15, -11); ctx.lineTo(-13, -4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-15, 11); ctx.lineTo(-13, 4); ctx.closePath(); ctx.fill();

    // Rumpf
    var bg = ctx.createLinearGradient(0, -6, 0, 6);
    bg.addColorStop(0, bodyA);
    bg.addColorStop(1, bodyB);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(10, -5.5);
    ctx.quadraticCurveTo(22, -3, 25, 0);
    ctx.quadraticCurveTo(22, 3, 10, 5.5);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();

    // Spitze
    ctx.fillStyle = nose;
    ctx.beginPath();
    ctx.moveTo(15, -4.6);
    ctx.quadraticCurveTo(22, -3, 25, 0);
    ctx.quadraticCurveTo(22, 3, 15, 4.6);
    ctx.closePath();
    ctx.fill();

    // Streifen und Fenster
    if (r.kind === "mude") {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(-9, -5.2, 2.2, 10.4);
      if (s > 1.15) {
        ctx.font = "700 5px Anton, Impact, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("MUDE", -1.5, 0.3);
      }
    }
    ctx.fillStyle = "rgba(15,23,42,0.9)";
    ctx.beginPath(); ctx.arc(7, 0, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(125,211,252,0.95)";
    ctx.beginPath(); ctx.arc(7, 0, 2.3, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.arc(6.2, -0.9, 0.8, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function updateRockets(dt) {
    nextRocket -= dt;
    if (nextRocket <= 0 && rockets.length < (rich ? 3 : 1)) {
      spawnRocket();
      nextRocket = rich ? rnd(4, 9) : rnd(18, 45);
    }

    // Rauch zuerst, damit die Rakete darüber liegt
    for (var i = smoke.length - 1; i >= 0; i--) {
      var p = smoke[i];
      p.life += dt;
      if (p.life >= p.max) { smoke.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.g * dt;
      var a = (1 - p.life / p.max) * p.a;
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, "rgba(" + p.c + "," + a.toFixed(3) + ")");
      g.addColorStop(1, "rgba(" + p.c + ",0)");
      ctx.fillStyle = g;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }

    for (var k = rockets.length - 1; k >= 0; k--) {
      var r = rockets[k];
      r.t += dt / r.dur;
      if (r.t >= 1) { rockets.splice(k, 1); continue; }
      var pos = bez(r, r.t), ahead = bez(r, Math.min(1, r.t + 0.01));
      var ang = Math.atan2(ahead[1] - pos[1], ahead[0] - pos[0]);
      var wob = Math.sin(time * 6 + r.wob) * 0.04;
      // Rauchwölkchen hinter dem Heck
      r.puff -= dt;
      if (r.puff <= 0 && smoke.length < 260) {
        r.puff = 0.028;
        var bx = pos[0] - Math.cos(ang) * 20 * r.scale, by = pos[1] - Math.sin(ang) * 20 * r.scale;
        smoke.push({
          x: bx + rnd(-2, 2), y: by + rnd(-2, 2), vx: rnd(-8, 8), vy: rnd(-8, 8),
          r: 3 * r.scale, g: rnd(10, 22) * r.scale, life: 0, max: rnd(0.9, 1.7),
          a: r.kind === "gold" ? 0.3 : 0.2, c: r.kind === "gold" ? "253,230,138" : "203,213,225"
        });
      }
      drawRocket(r, pos[0], pos[1], ang + wob);
    }
  }

  /* --------------------------------------------------------------- Zeichnen */
  function draw(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var sy = window.scrollY || 0;

    // Sterne
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var y = (s.y - sy * (0.05 + s.d * 0.25)) % (H * 3);
      if (y < 0) { y += H * 3; }
      if (y > H) { continue; }
      var a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.tw + s.ph));
      ctx.fillStyle = "rgba(" + s.c + "," + (a * (0.4 + s.d * 0.6)).toFixed(3) + ")";
      ctx.fillRect(s.x, y, s.s, s.s);
    }

    // Glassplitter – trudeln (die Breite pendelt wie bei einer Drehung im Raum)
    for (var k = 0; k < shards.length; k++) {
      var g = shards[k];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rot += g.vr * dt;
      g.flip += g.vf * dt;
      if (g.x < -150) { g.x = W + 150; }
      if (g.x > W + 150) { g.x = -150; }
      var gy = (g.y - sy * g.d * 0.6) % (H * 2.5);
      if (gy < -160) { gy += H * 2.5; }
      if (gy > H + 160) { continue; }
      var face = Math.cos(g.flip);
      var glint = Math.pow(Math.max(0, Math.sin(time * 0.7 + g.ph)), 14) + Math.pow(Math.abs(face), 30) * 0.6;
      ctx.save();
      ctx.translate(g.x, gy);
      ctx.rotate(g.rot);
      ctx.scale(0.25 + 0.75 * Math.abs(face), 1);
      ctx.beginPath();
      for (var j = 0; j < g.pts.length; j++) {
        var px = g.pts[j][0] * g.size, py = g.pts[j][1] * g.size;
        if (j === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
      }
      ctx.closePath();
      var col = g.hue === 0 ? "226,35,26" : (g.hue === 45 ? "251,191,36" : "125,211,252");
      var edge = g.hue === 0 ? "252,165,165" : (g.hue === 45 ? "253,230,138" : "186,230,253");
      var base = g.big ? 0.025 : 0.04;
      if (g.big || g.size > 30) {
        var lg = ctx.createLinearGradient(-g.size, -g.size, g.size, g.size);
        lg.addColorStop(0, "rgba(" + edge + "," + (base + glint * 0.22).toFixed(3) + ")");
        lg.addColorStop(0.5, "rgba(" + col + "," + (base * 0.6).toFixed(3) + ")");
        lg.addColorStop(1, "rgba(" + col + "," + (base + glint * 0.1).toFixed(3) + ")");
        ctx.fillStyle = lg;
      } else {
        ctx.fillStyle = "rgba(" + col + "," + (base + glint * 0.18).toFixed(3) + ")";
      }
      ctx.fill();
      ctx.lineWidth = g.big ? 1.4 : 1;
      ctx.strokeStyle = "rgba(" + edge + "," + ((g.big ? 0.12 : 0.18) + glint * 0.6).toFixed(3) + ")";
      ctx.stroke();
      ctx.restore();
    }

    // Sternschnuppen
    nextMeteor -= dt;
    if (nextMeteor <= 0) {
      nextMeteor = rich ? rnd(2.5, 7) : rnd(4, 10);
      var ang = rnd(0.35, 0.75);
      meteors.push({ x: rnd(W * 0.1, W * 1.1), y: rnd(-40, H * 0.4), vx: -Math.cos(ang) * rnd(500, 800), vy: Math.sin(ang) * rnd(500, 800), life: 0 });
    }
    for (var m = meteors.length - 1; m >= 0; m--) {
      var me = meteors[m];
      me.life += dt;
      me.x += me.vx * dt;
      me.y += me.vy * dt;
      if (me.life > 1.4) { meteors.splice(m, 1); continue; }
      var fade = Math.min(1, me.life * 5) * Math.max(0, 1 - me.life / 1.4);
      var gr = ctx.createLinearGradient(me.x, me.y, me.x - me.vx * 0.12, me.y - me.vy * 0.12);
      gr.addColorStop(0, "rgba(240,249,255," + fade.toFixed(3) + ")");
      gr.addColorStop(1, "rgba(125,211,252,0)");
      ctx.strokeStyle = gr;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(me.x, me.y);
      ctx.lineTo(me.x - me.vx * 0.12, me.y - me.vy * 0.12);
      ctx.stroke();
    }

    if (!reduced) { updateRockets(dt); }

    // Easter Egg: das kleine rote MUDE-Schiff
    nextShip -= dt;
    if (!ship && nextShip <= 0) {
      var dir = Math.random() < 0.5 ? 1 : -1;
      ship = { x: dir > 0 ? -40 : W + 40, y: rnd(H * 0.2, H * 0.8), vx: dir * rnd(60, 110), t: 0 };
      nextShip = rnd(60, 140);
    }
    if (ship) {
      ship.t += dt;
      ship.x += ship.vx * dt;
      var bob = Math.sin(ship.t * 2) * 4;
      ctx.save();
      ctx.translate(ship.x, ship.y + bob);
      if (ship.vx < 0) { ctx.scale(-1, 1); }
      ctx.fillStyle = "rgba(251,146,60,0.75)";
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.lineTo(-18 - Math.random() * 6, 0);
      ctx.lineTo(-11, 2);
      ctx.fill();
      ctx.fillStyle = "#e2231a";
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-10, -5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(1, -1.5, 4, 3);
      ctx.restore();
      if (ship.x < -60 || ship.x > W + 60) { ship = null; }
    }
  }

  function frame(now) {
    if (document.hidden) { last = 0; window.requestAnimationFrame(frame); return; }
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    draw(dt);
    window.requestAnimationFrame(frame);
  }

  var timer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      // Handy: Die Adressleiste ändert nur die Höhe – dann nur die Fläche anpassen,
      // nicht alle Sterne und Splitter neu verteilen.
      if (window.innerWidth === W && Math.abs(window.innerHeight - H) < 160) {
        H = window.innerHeight;
        canvas.height = Math.round(H * DPR);
        canvas.style.height = H + "px";
      } else {
        build();
      }
      if (reduced) { draw(0); }
    }, 200);
  });

  build();
  if (reduced) {
    draw(0);
    window.addEventListener("scroll", function () { draw(0); }, { passive: true });
  } else {
    window.requestAnimationFrame(frame);
  }
})();
