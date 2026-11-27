/* ==========================================================================
   Design V3 – lebendiger Hintergrund

   Ein festes Canvas hinter der Seite: Sterne in drei Tiefen (wandern beim
   Scrollen verschieden schnell mit), ab und zu eine Sternschnuppe und ein
   paar Glassplitter, die langsam durchs Bild treiben und Licht fangen.
   Sehr selten zieht ein winziges rotes MUDE-Schiff vorbei.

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

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;
  var W = 0, H = 0, DPR = 1;
  var stars = [], shards = [], meteors = [];
  var ship = null;
  var time = 0, last = 0, nextMeteor = 3, nextShip = 25 + Math.random() * 40;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    var count = Math.round((W * H) / 5200);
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
    var n = Math.max(5, Math.round(W / 170));
    for (var k = 0; k < n; k++) {
      var pts = [], m = 3 + Math.floor(Math.random() * 2), off = Math.random() * TAU;
      for (var j = 0; j < m; j++) {
        var a = off + (j / m) * TAU + rnd(-0.3, 0.3);
        pts.push([Math.cos(a) * rnd(0.6, 1.1), Math.sin(a) * rnd(0.6, 1.1)]);
      }
      shards.push({
        x: Math.random() * W, y: Math.random() * H * 2.5, size: rnd(10, 46), d: rnd(0.15, 0.7),
        rot: Math.random() * TAU, vr: rnd(-0.12, 0.12), vx: rnd(-6, 6), vy: rnd(-4, 4),
        pts: pts, hue: Math.random() < 0.2 ? 0 : 205, ph: Math.random() * TAU
      });
    }
  }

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

    // Glassplitter
    for (var k = 0; k < shards.length; k++) {
      var g = shards[k];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rot += g.vr * dt;
      if (g.x < -60) { g.x = W + 60; }
      if (g.x > W + 60) { g.x = -60; }
      var gy = (g.y - sy * g.d * 0.6) % (H * 2.5);
      if (gy < -80) { gy += H * 2.5; }
      if (gy > H + 80) { continue; }
      var glint = Math.pow(Math.max(0, Math.sin(time * 0.7 + g.ph)), 14);
      ctx.save();
      ctx.translate(g.x, gy);
      ctx.rotate(g.rot);
      ctx.beginPath();
      for (var j = 0; j < g.pts.length; j++) {
        var px = g.pts[j][0] * g.size, py = g.pts[j][1] * g.size;
        if (j === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
      }
      ctx.closePath();
      var col = g.hue === 0 ? "226,35,26" : "125,211,252";
      ctx.fillStyle = "rgba(" + col + "," + (0.04 + glint * 0.18).toFixed(3) + ")";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(" + (g.hue === 0 ? "252,165,165" : "186,230,253") + "," + (0.18 + glint * 0.6).toFixed(3) + ")";
      ctx.stroke();
      ctx.restore();
    }

    // Sternschnuppen
    nextMeteor -= dt;
    if (nextMeteor <= 0) {
      nextMeteor = rnd(4, 10);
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
    timer = window.setTimeout(function () { build(); if (reduced) { draw(0); } }, 200);
  });

  build();
  if (reduced) {
    draw(0);
    window.addEventListener("scroll", function () { draw(0); }, { passive: true });
  } else {
    window.requestAnimationFrame(frame);
  }
})();
