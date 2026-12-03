/* ==========================================================================
   Team-Übersicht auf der Startseite (neben „Die Vision“)

   In der Mitte das Profilbild des Projekts, außen im Kreis die Creator aus
   js/creators.js (Kanalbild + Name), die übrigen Plätze sind Platzhalter
   (gestrichelter Kreis mit Plus). Zwischen Mitte und jedem Platz ein
   Doppelpfeil: Jeder Creator bringt etwas ins Projekt – und das Projekt
   gibt jedem etwas zurück.

   Neuer Creator in js/creators.js → erscheint hier von selbst.
   ========================================================================== */

(function () {
  "use strict";

  var box = document.getElementById("team-rad");
  if (!box) { return; }

  var PLAETZE = 8;
  var NS = "http://www.w3.org/2000/svg";
  var creators = ((window.MUDE_CREATORS && window.MUDE_CREATORS.liste) || []).slice(0, PLAETZE);
  var W = 600, H = 600, cx = 300, cy = 305, R = 192, rMitte = 76, rPlatz = 40;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) { if (attrs.hasOwnProperty(k)) { e.setAttribute(k, attrs[k]); } }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "team-rad__svg", role: "img" });
  var namen = creators.map(function (c) { return c.name; }).join(", ");
  el("title", {}, svg).textContent = "Team-Übersicht: in der Mitte das Projekt, außen die Creator" +
    (namen ? " (" + namen + ")" : "") + " und freie Plätze für neue Creator";

  var defs = el("defs", {}, svg);
  var pfeil = el("marker", { id: "tr-spitze", viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "5", markerHeight: "5", orient: "auto-start-reverse" }, defs);
  el("path", { d: "M0 0 L10 5 L0 10 z", fill: "#7dd3fc" }, pfeil);
  var glow = el("filter", { id: "tr-glow", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
  el("feGaussianBlur", { stdDeviation: "3", result: "b" }, glow);
  var merge = el("feMerge", {}, glow);
  el("feMergeNode", { in: "b" }, merge);
  el("feMergeNode", { in: "SourceGraphic" }, merge);
  el("clipPath", { id: "tr-mitte-clip" }, defs).appendChild(el("circle", { cx: cx, cy: cy, r: rMitte - 6 }));

  // Pfeile zuerst, damit die Kreise darüber liegen
  var pfeile = el("g", { class: "team-rad__pfeile", filter: "url(#tr-glow)" }, svg);
  var punkte = [];
  for (var i = 0; i < PLAETZE; i++) {
    var a = -Math.PI / 2 + i * (Math.PI * 2 / PLAETZE);
    var x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    punkte.push({ x: x, y: y, a: a });
    var x1 = cx + Math.cos(a) * (rMitte + 12), y1 = cy + Math.sin(a) * (rMitte + 12);
    var x2 = x - Math.cos(a) * (rPlatz + 12), y2 = y - Math.sin(a) * (rPlatz + 12);
    el("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: "#7dd3fc", "stroke-width": "4",
      "stroke-linecap": "round", "marker-start": "url(#tr-spitze)", "marker-end": "url(#tr-spitze)",
      class: i < creators.length ? "team-rad__pfeil is-aktiv" : "team-rad__pfeil" }, pfeile);
  }

  // Mitte: Profilbild des Projekts
  var mitte = el("g", { class: "team-rad__mitte" }, svg);
  el("circle", { cx: cx, cy: cy, r: rMitte, fill: "#0b1230", stroke: "#bae6fd", "stroke-width": "5" }, mitte);
  el("image", { href: "assets/images/hero-video-poster.jpg", x: cx - rMitte + 6, y: cy - rMitte + 6,
    width: (rMitte - 6) * 2, height: (rMitte - 6) * 2, "clip-path": "url(#tr-mitte-clip)",
    preserveAspectRatio: "xMidYMid slice" }, mitte);
  var tm = el("text", { x: cx, y: cy + rMitte + 30, class: "team-rad__titel", "text-anchor": "middle" }, mitte);
  tm.textContent = "MUDE";

  // Außen: Creator und freie Plätze
  punkte.forEach(function (p, idx) {
    var g = el("g", { class: "team-rad__platz" }, svg);
    var c = creators[idx];
    var unten = p.y > cy + 10;
    var ty = unten ? p.y + rPlatz + 22 : p.y - rPlatz - 12;
    if (c) {
      var id = "tr-clip-" + idx;
      el("clipPath", { id: id }, defs).appendChild(el("circle", { cx: p.x, cy: p.y, r: rPlatz - 4 }));
      el("circle", { cx: p.x, cy: p.y, r: rPlatz, fill: "#0b1230", stroke: "#fbbf24", "stroke-width": "4" }, g);
      if (c.avatar) {
        el("image", { href: c.avatar, x: p.x - rPlatz + 4, y: p.y - rPlatz + 4, width: (rPlatz - 4) * 2,
          height: (rPlatz - 4) * 2, "clip-path": "url(#" + id + ")", preserveAspectRatio: "xMidYMid slice" }, g);
      }
      var t = el("text", { x: p.x, y: ty, class: "team-rad__name", "text-anchor": "middle" }, g);
      t.textContent = c.name;
      if (c.alias) {
        var t2 = el("text", { x: p.x, y: ty + (unten ? 18 : -22), class: "team-rad__alias", "text-anchor": "middle" }, g);
        t2.textContent = c.alias;
      }
    } else {
      el("circle", { cx: p.x, cy: p.y, r: rPlatz, fill: "rgba(11,18,48,0.55)", stroke: "#7dd3fc",
        "stroke-width": "3", "stroke-dasharray": "7 7", class: "team-rad__frei" }, g);
      el("path", { d: "M" + (p.x - 14) + " " + p.y + " H" + (p.x + 14) + " M" + p.x + " " + (p.y - 14) + " V" + (p.y + 14),
        stroke: "#bae6fd", "stroke-width": "5", "stroke-linecap": "round" }, g);
      var tf = el("text", { x: p.x, y: ty, class: "team-rad__frei-text", "text-anchor": "middle" }, g);
      tf.textContent = "Platz frei";
    }
  });

  box.appendChild(svg);
})();
