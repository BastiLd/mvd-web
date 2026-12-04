/* ==========================================================================
   Textprüfung – zum gemeinsamen Durchgehen aller Texte (04.12.2026)

   Nur für das Team, Besucher sehen nichts davon. Einschalten: an die Adresse
   „?pruefen“ hängen (z. B. info-v3.html?pruefen) – der Browser merkt sich das
   dann für alle Seiten. Ausschalten: „Beenden“ in der Leiste oder ?pruefen=aus.

   Rechts neben jedem Text steht dann ein Kreis zum Abhaken:
     - bei jeder Frage (der Haken gilt für Frage UND Antwort),
     - bei Überschriften und Absätzen außerhalb der Fragen.
   Abgehakt = „der Text passt“. Unten rechts zählt eine Leiste mit, wie viel
   schon geprüft ist; „Nächster“ springt zum nächsten offenen Text.

   Gemerkt wird im Browser (localStorage „mude-textpruefung“), für jeden Text
   einzeln. Ändert sich ein Text, ist sein Haken weg – er muss neu geprüft
   werden. Jeder Browser hat seine eigenen Haken.
   ========================================================================== */

(function () {
  "use strict";

  var SCHALTER = "mude-pruefen", SPEICHER = "mude-textpruefung";
  var such = window.location.search || "";
  try {
    if (/[?&]pruefen=aus\b/.test(such)) { localStorage.removeItem(SCHALTER); }
    else if (/[?&]pruefen\b/.test(such)) { localStorage.setItem(SCHALTER, "1"); }
    if (localStorage.getItem(SCHALTER) !== "1") { return; }
  } catch (e) { return; }

  var main = document.querySelector("main") || document.body;   // Info und Creator haben kein <main>
  if (!main) { return; }
  var seite = (window.location.pathname.split("/").pop() || "index.html").replace(/\?.*$/, "");

  var alle = {};
  try { alle = JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch (e) { alle = {}; }
  var haken = alle[seite] = alle[seite] || {};
  function speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(alle)); } catch (e) { /* egal */ } }

  // ein kurzer Schlüssel aus dem Text (ändert sich der Text, ändert sich der Schlüssel)
  function schluessel(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + "-" + text.length;
  }
  function textVon(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }

  /* ------------------------------------------------------------------ Aussehen */
  var css = document.createElement("style");
  css.textContent = [
    ".tp-ziel { position: relative; }",
    ".tp-knopf { position: absolute; top: 0.15em; right: -34px; z-index: 30; width: 24px; height: 24px; padding: 0; border-radius: 50%;",
    "  border: 2px solid rgba(255,255,255,0.75); background: rgba(10,10,20,0.6); cursor: pointer; display: inline-grid; place-items: center;",
    "  box-shadow: 0 0 0 3px rgba(0,0,0,0.25); transition: transform 0.15s ease, background 0.15s ease; }",
    ".tp-knopf:hover { transform: scale(1.12); border-color: #fff; }",
    ".tp-knopf::after { content: ''; width: 7px; height: 12px; border: solid transparent; border-width: 0 3px 3px 0; transform: translateY(-1px) rotate(45deg); }",
    ".tp-knopf.ist-ok { background: #22c55e; border-color: #22c55e; }",
    ".tp-knopf.ist-ok::after { border-color: #fff; }",
    ".tp-ziel.tp-innen { padding-right: 34px; }",
    ".tp-ziel.tp-innen > .tp-knopf { right: 2px; }",
    "summary.tp-ziel > .tp-knopf { top: 50%; margin-top: -12px; }",
    ".tp-ziel.tp-jetzt { outline: 3px solid #facc15; outline-offset: 6px; border-radius: 6px; }",
    ".tp-leiste { position: fixed; right: 14px; bottom: 14px; z-index: 200; display: flex; gap: 8px; align-items: center; padding: 8px 10px 8px 14px;",
    "  border-radius: 999px; background: rgba(10,10,24,0.92); box-shadow: 0 6px 24px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.2);",
    "  color: #fff; font: 600 0.82rem/1.2 var(--font-read, system-ui, sans-serif); }",
    ".tp-leiste b { color: #4ade80; }",
    ".tp-leiste button { border: 0; border-radius: 999px; padding: 6px 11px; cursor: pointer; font: inherit; background: rgba(255,255,255,0.12); color: #fff; }",
    ".tp-leiste button:hover { background: rgba(255,255,255,0.24); }",
    ".tp-leiste .tp-weiter { background: #e23636; }",
    ".tp-leiste .tp-weiter:hover { background: #f05252; }"
  ].join("\n");
  document.head.appendChild(css);

  /* ------------------------------------------------------------------ Was geprüft wird */
  function versteckt(el) { return !!el.closest(".sr-only, [aria-hidden='true'], nav, button, .tp-leiste, .topbar, .menu, footer, .footer, #menu"); }
  var ziele = [];
  // 1. jede Frage (Haken gilt für Frage und Antwort)
  main.querySelectorAll("details > summary").forEach(function (s) {
    if (versteckt(s)) { return; }
    var d = s.parentNode, t = textVon(s) + " || " + textVon(d.querySelector(".qa2__answer, .qa__answer") || d);
    ziele.push({ el: s, key: schluessel(t), name: textVon(s) });
  });
  // 2. Überschriften und Absätze außerhalb der Fragen
  main.querySelectorAll("h1, h2, h3, h4, p, li").forEach(function (el) {
    if (versteckt(el) || el.closest("details") || el.closest("li") !== null && el.tagName !== "LI") { return; }
    if (el.tagName === "LI" && el.closest("details")) { return; }
    var t = textVon(el);
    if (t.length < 3) { return; }
    // Absätze, die nur einen anderen geprüften Block umschließen, nicht doppelt
    if (el.tagName === "LI" && el.querySelector("p, h3, h4")) { return; }
    ziele.push({ el: el, key: schluessel(el.tagName + ":" + t), name: t.slice(0, 60) });
  });

  /* ------------------------------------------------------------------ Kreise */
  function zeigen(z) { z.knopf.classList.toggle("ist-ok", !!haken[z.key]); z.knopf.title = haken[z.key] ? "Geprüft – Text passt (Klick: zurücknehmen)" : "Noch nicht geprüft – Klick: Text passt"; }
  ziele.forEach(function (z) {
    var k = document.createElement("button");
    k.type = "button";
    k.className = "tp-knopf";
    k.setAttribute("aria-label", "Text geprüft: " + z.name);
    z.knopf = k;
    z.el.classList.add("tp-ziel");
    z.el.appendChild(k);
    zeigen(z);
    k.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (haken[z.key]) { delete haken[z.key]; } else { haken[z.key] = new Date().toISOString().slice(0, 10); }
      speichern();
      // derselbe Text kann mehrmals auf der Seite stehen (z. B. Zugriff-Blöcke) – alle gleich
      ziele.forEach(function (y) { if (y.key === z.key) { zeigen(y); } });
      zaehlen();
      if (haken[z.key]) { z.el.classList.remove("tp-jetzt"); }
    });
    // Klicks auf den Kreis öffnen/schließen die Frage nicht
    k.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
  });
  // Liegt rechts kein Platz für den Kreis, kommt er ins Element hinein
  function platz() {
    var b = document.documentElement.clientWidth;
    ziele.forEach(function (z) {
      z.el.classList.remove("tp-innen");
      var r = z.el.getBoundingClientRect();
      if (r.width && r.right + 38 > b) { z.el.classList.add("tp-innen"); }
    });
  }
  platz();
  window.addEventListener("resize", platz);
  window.setTimeout(platz, 1200);

  /* ------------------------------------------------------------------ Leiste */
  var leiste = document.createElement("div");
  leiste.className = "tp-leiste";
  leiste.innerHTML = '<span>Textprüfung: <b class="tp-zahl"></b></span>' +
    '<button type="button" class="tp-weiter">Nächster ↓</button>' +
    '<button type="button" class="tp-null" title="Alle Haken auf dieser Seite entfernen">Zurücksetzen</button>' +
    '<button type="button" class="tp-aus" title="Prüfmodus ausschalten (wieder an mit ?pruefen)">Beenden</button>';
  document.body.appendChild(leiste);
  function eindeutig() { var s = {}; return ziele.filter(function (z) { if (s[z.key]) { return false; } s[z.key] = 1; return true; }); }
  function zaehlen() {
    var e = eindeutig(), ok = e.filter(function (z) { return haken[z.key]; }).length;
    leiste.querySelector(".tp-zahl").textContent = ok + " / " + e.length + (ok === e.length ? " – alles geprüft ✓" : "");
  }
  zaehlen();
  leiste.querySelector(".tp-weiter").addEventListener("click", function () {
    ziele.forEach(function (z) { z.el.classList.remove("tp-jetzt"); });
    var n = ziele.filter(function (z) { return !haken[z.key] && z.el.getClientRects().length; })[0];
    if (!n) { return; }
    n.el.classList.add("tp-jetzt");
    n.el.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  leiste.querySelector(".tp-null").addEventListener("click", function () {
    if (!window.confirm("Alle Haken auf dieser Seite entfernen?")) { return; }
    Object.keys(haken).forEach(function (k) { delete haken[k]; });
    speichern();
    ziele.forEach(zeigen);
    zaehlen();
  });
  leiste.querySelector(".tp-aus").addEventListener("click", function () {
    try { localStorage.removeItem(SCHALTER); } catch (e) { /* egal */ }
    window.location.href = window.location.pathname;
  });
})();
