/* ==========================================================================
   Scroll-Flug: Elemente fliegen beim Scrollen herein und wieder hinaus

   Jedes Element mit data-fly="…" hängt an der Scrollposition: Kommt es von
   unten ins Bild, fliegt es aus seiner Richtung an seinen Platz; verlässt es
   das Bild oben, kippt es weg. Rückwärts scrollen spielt alles rückwärts.

     data-fly="left"   von links (mit Drehung)
     data-fly="right"  von rechts
     data-fly="up"     von unten
     data-fly="down"   von oben
     data-fly="zoom"   aus der Tiefe
     data-fly="flip"   klappt auf
     data-fly-delay="1"  kommt etwas später als seine Nachbarn (0–3)

   Ohne JavaScript oder mit „Bewegung reduzieren“ stehen die Elemente einfach da.
   ========================================================================== */

(function () {
  "use strict";

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
  var els = Array.prototype.slice.call(document.querySelectorAll("[data-fly]"));
  if (!els.length || !window.requestAnimationFrame) { return; }

  var FROM = {
    left: { x: -0.62, y: 0.06, rx: 0, ry: 42, rz: -10, s: 0.84 },
    right: { x: 0.62, y: 0.06, rx: 0, ry: -42, rz: 10, s: 0.84 },
    up: { x: 0, y: 0.36, rx: -34, ry: 0, rz: 0, s: 0.88 },
    down: { x: 0, y: 0, rx: 28, ry: 0, rz: 0, s: 1.1 },   // Überschriften: nur wenig von oben, sonst liegen sie noch über dem Text davor
    zoom: { x: 0, y: 0.04, rx: 0, ry: 0, rz: -6, s: 0.4 },
    flip: { x: 0, y: 0.1, rx: 0, ry: 88, rz: 0, s: 0.82 }
  };

  var vw = window.innerWidth, vh = window.innerHeight, ticking = false;
  var items = els.map(function (el) {
    // Das einfache Einblenden (.reveal) würde dazwischenfunken
    el.classList.remove("reveal");
    el.classList.add("is-visible");
    return {
      el: el,
      from: FROM[el.getAttribute("data-fly")] || FROM.up,
      delay: parseFloat(el.getAttribute("data-fly-delay")) || 0,
      top: 0, h: 0, rest: false
    };
  });

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t; }

  function docTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }

  function measure() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    items.forEach(function (it) {
      it.top = docTop(it.el);
      it.h = it.el.offsetHeight;
    });
  }

  function update() {
    ticking = false;
    var sy = window.scrollY || 0;
    var atEnd = sy >= document.documentElement.scrollHeight - vh - 2;
    for (var i = 0; i < items.length; i++) {
      var it = items[i], top = it.top - sy, bottom = top + it.h;
      // Überschriften („down“) starten erst, wenn ihr Platz ein Stück im Bild ist – sonst blenden sie zu früh
      // über dem Ende der Abschnitts davor ein
      var start = it.from === FROM.down ? 0.6 : 1;
      var e = clamp01((vh * (start - it.delay * 0.07) - top) / (vh * 0.36));
      if (atEnd && top < vh) { e = 1; }
      var x = clamp01((vh * 0.16 - bottom) / (vh * 0.26));
      var k = 1 - easeOut(e), out = easeIn(x);
      if (k < 0.001 && out < 0.001) {
        if (!it.rest) {
          it.rest = true;
          it.el.style.transform = "";
          it.el.style.opacity = "";
          it.el.classList.remove("fly-on");
        }
        continue;
      }
      it.rest = false;
      var f = it.from;
      var tx = f.x * vw * k, ty = f.y * vh * k - out * vh * 0.2;
      var rx = f.rx * k + out * 30, ry = f.ry * k, rz = f.rz * k;
      var s = (1 + (f.s - 1) * k) * (1 - out * 0.22);
      it.el.classList.add("fly-on");
      it.el.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0) perspective(900px) rotateX(" +
        rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) rotate(" + rz.toFixed(2) + "deg) scale(" + s.toFixed(4) + ")";
      it.el.style.opacity = (easeOut(e) * (1 - out)).toFixed(3);
    }
  }

  function request() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }

  var rt = 0;
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", function () {
    window.clearTimeout(rt);
    rt = window.setTimeout(function () { measure(); update(); }, 150);
  });
  window.addEventListener("load", function () { measure(); update(); });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { measure(); update(); }); }

  measure();
  update();
})();
