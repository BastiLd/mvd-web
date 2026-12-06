/* ==========================================================================
   Textprüfung – zum gemeinsamen Durchgehen aller Texte (04.12.2026, erweitert 06.12.2026)

   Seit 04.12.2026 IMMER an (Wunsch der Inhaber) – auch ohne ?pruefen. Wer es
   nicht sehen will: „Beenden“ in der Leiste oder ?pruefen=aus (der Browser
   merkt sich das); ?pruefen schaltet es wieder ein.

   Rechts neben jedem Text steht ein runder Knopf:
     - bei jeder Frage (gilt für Frage UND Antwort),
     - bei Überschriften und Absätzen außerhalb der Fragen.

   Kurz tippen schaltet weiter:  grau (noch nicht angeschaut) → Haken (passt)
                                 → Welle (gehört geändert) → X (passt gar nicht) → grau
   2,4 Sekunden gedrückt halten: kleines Fenster direkt am Knopf für eine
   Anmerkung (normal, fett, farbig markiert). Gibt es eine Anmerkung, hat der
   Knopf einen kleinen Punkt.

   Unten rechts zählt eine Leiste mit; „Nächster“ springt zum nächsten grauen Text.

   Gespeichert wird NUR im Browser dieses Geräts (localStorage
   „mude-textpruefung“), für jeden Text einzeln – jedes Gerät hat seine eigenen
   Markierungen. Ändert sich ein Text, ist seine Markierung weg – er muss neu
   geprüft werden.
   Format pro Text: { s: "ok" | "welle" | "x" | "", n: "<Anmerkung als HTML>", d: "JJJJ-MM-TT" }.
   Ältere Einträge sind nur ein Datum ("2026-12-04") – das heißt „Haken“ und
   bleibt so lesbar.
   ========================================================================== */

(function () {
  "use strict";

  var SCHALTER = "mude-pruefen", SPEICHER = "mude-textpruefung";
  var such = window.location.search || "";
  try {
    if (/[?&]pruefen=aus\b/.test(such)) { localStorage.setItem(SCHALTER, "0"); }
    else if (/[?&]pruefen\b/.test(such)) { localStorage.setItem(SCHALTER, "1"); }
    if (localStorage.getItem(SCHALTER) === "0") { return; }
  } catch (e) { return; }

  var main = document.querySelector("main") || document.body;   // Info und Creator haben kein <main>
  if (!main) { return; }
  var seite = (window.location.pathname.split("/").pop() || "index.html").replace(/\?.*$/, "");

  var HALTEN_MS = 2400;
  var REIHE = ["", "ok", "welle", "x"];
  var NAMEN = { "": "Noch nicht angeschaut", ok: "Passt", welle: "Gehört geändert", x: "Passt gar nicht" };
  var FARBEN = [   // Markierfarben für die Anmerkung
    { id: "gelb", rgb: [250, 204, 21] },
    { id: "gruen", rgb: [74, 222, 128] },
    { id: "blau", rgb: [96, 165, 250] },
    { id: "rot", rgb: [248, 113, 113] }
  ];

  /* ------------------------------------------------------------------ Speicher */
  var alle = {};
  try { alle = JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch (e) { alle = {}; }
  var haken = alle[seite] = alle[seite] || {};
  function speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(alle)); } catch (e) { /* egal */ } }
  function heute() { return new Date().toISOString().slice(0, 10); }

  function holen(key) {
    var v = haken[key];
    if (!v) { return { s: "", n: "" }; }
    if (typeof v === "string") { return { s: "ok", n: "", d: v }; }   // alter Eintrag = Haken
    return { s: REIHE.indexOf(v.s) > 0 ? v.s : "", n: v.n || "", d: v.d };
  }
  function setzen(key, e) {
    if (!e.s && !nurText(e.n)) { delete haken[key]; }
    else { haken[key] = { s: e.s, n: nurText(e.n) ? e.n : "", d: heute() }; }
    speichern();
  }

  // ein kurzer Schlüssel aus dem Text (ändert sich der Text, ändert sich der Schlüssel)
  function schluessel(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + "-" + text.length;
  }
  function textVon(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }
  function nurText(html) {
    if (!html) { return ""; }
    var d = document.createElement("div");
    d.innerHTML = html;
    return textVon(d);
  }

  /* ------------------------------------------------------------------ Aussehen */
  var farbCss = FARBEN.map(function (f) {
    var c = "rgba(" + f.rgb.join(",") + ",";
    return ".tp-n-feld span[data-farbe='" + f.id + "'] { background: linear-gradient(transparent 58%, " + c + "0.9) 58%) !important; }\n" +
      ".tp-n-werkzeug [data-farbe='" + f.id + "'] i { background: " + c + "1); }";
  }).join("\n");

  var css = document.createElement("style");
  css.textContent = [
    ".tp-ziel { position: relative; }",
    ".tp-knopf { position: absolute; top: 0.15em; right: -34px; z-index: 30; width: 24px; height: 24px; padding: 0; border-radius: 50%;",
    "  border: 2px solid rgba(255,255,255,0.45); background: rgba(10,10,20,0.6); color: #fff; cursor: pointer; display: inline-grid; place-items: center;",
    "  box-shadow: 0 0 0 3px rgba(0,0,0,0.25); transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease;",
    "  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }",
    ".tp-knopf:hover { transform: scale(1.12); border-color: rgba(255,255,255,0.85); }",
    ".tp-knopf:focus-visible { outline: 2px solid #facc15; outline-offset: 3px; }",
    ".tp-knopf > svg.tp-zeichen { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }",
    ".tp-knopf.ist-ok { background: #22c55e; border-color: #22c55e; }",
    ".tp-knopf.ist-welle { background: #f59e0b; border-color: #f59e0b; }",
    ".tp-knopf.ist-x { background: #ef4444; border-color: #ef4444; }",
    // Fortschrittsring beim Gedrückthalten
    ".tp-knopf > svg.tp-ring { position: absolute; left: -8px; top: -8px; width: 36px; height: 36px; pointer-events: none; transform: rotate(-90deg); overflow: visible; }",
    ".tp-knopf > svg.tp-ring circle { fill: none; stroke: #fff; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 101; stroke-dashoffset: 101; opacity: 0; }",
    ".tp-knopf.tp-halten > svg.tp-ring circle { opacity: 1; stroke-dashoffset: 0; transition: stroke-dashoffset " + (HALTEN_MS - 200) + "ms linear 200ms, opacity 0.1s linear 200ms; }",
    // Punkt = es gibt eine Anmerkung
    ".tp-knopf > .tp-punkt { position: absolute; top: -5px; right: -5px; width: 10px; height: 10px; border-radius: 50%; background: #60a5fa;",
    "  box-shadow: 0 0 0 2px rgba(10,10,20,0.9); display: none; pointer-events: none; }",
    ".tp-knopf.hat-notiz > .tp-punkt { display: block; }",
    ".tp-ziel.tp-innen { padding-right: 34px; }",
    ".tp-ziel.tp-innen > .tp-knopf { right: 2px; }",
    "summary.tp-ziel > .tp-knopf { top: 50%; margin-top: -12px; }",
    ".tp-ziel.tp-jetzt { outline: 3px solid #facc15; outline-offset: 6px; border-radius: 6px; }",
    // Anmerkungs-Fenster (klein, direkt am Knopf)
    ".tp-notiz { position: absolute; z-index: 250; width: 300px; max-width: calc(100vw - 16px); box-sizing: border-box; padding: 8px;",
    "  border-radius: 12px; background: rgba(14,14,30,0.97); color: #fff; box-shadow: 0 10px 32px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.18);",
    "  font: 400 0.92rem/1.45 var(--font-read, system-ui, sans-serif); text-align: left; letter-spacing: normal; text-transform: none; }",
    ".tp-notiz[hidden] { display: none; }",
    ".tp-notiz::before { content: ''; position: absolute; left: var(--pfeil, 50%); width: 12px; height: 12px; margin-left: -6px; background: rgba(14,14,30,0.97); transform: rotate(45deg); }",
    ".tp-notiz.unten::before { top: -6px; box-shadow: -1px -1px 0 0 rgba(255,255,255,0.18); }",
    ".tp-notiz.oben::before { bottom: -6px; box-shadow: 1px 1px 0 0 rgba(255,255,255,0.18); }",
    ".tp-n-kopf { display: flex; align-items: center; gap: 4px; margin-bottom: 6px; }",
    ".tp-n-kopf .tp-n-titel { flex: 1; font-weight: 600; font-size: 0.8rem; opacity: 0.75; padding-left: 2px; }",
    ".tp-notiz button { border: 0; cursor: pointer; font: inherit; color: #fff; background: rgba(255,255,255,0.1); border-radius: 7px; height: 28px; min-width: 28px; padding: 0 6px;",
    "  display: inline-grid; place-items: center; }",
    ".tp-notiz button:hover { background: rgba(255,255,255,0.22); }",
    ".tp-notiz button svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }",
    ".tp-n-stand button.an[data-s=''] { background: rgba(255,255,255,0.35); }",
    ".tp-n-stand button.an[data-s='ok'] { background: #22c55e; }",
    ".tp-n-stand button.an[data-s='welle'] { background: #f59e0b; }",
    ".tp-n-stand button.an[data-s='x'] { background: #ef4444; }",
    ".tp-n-stand button[data-s=''] i { width: 10px; height: 10px; border-radius: 50%; border: 2px solid currentColor; }",
    ".tp-n-stand { display: flex; gap: 4px; }",
    ".tp-notiz .tp-n-zu { margin-left: 8px; font-size: 1.25rem; line-height: 1; background: transparent; opacity: 0.7; }",
    ".tp-notiz .tp-n-zu:hover { opacity: 1; }",
    ".tp-n-feld { min-height: 2.6em; max-height: 45vh; overflow-y: auto; padding: 7px 9px; border-radius: 8px; outline: none; white-space: pre-wrap; overflow-wrap: anywhere;",
    "  background: rgba(255,255,255,0.07); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14); cursor: text; }",
    ".tp-n-feld:focus { box-shadow: inset 0 0 0 1px rgba(255,255,255,0.4); }",
    ".tp-n-feld:empty::before { content: attr(data-leer); opacity: 0.45; pointer-events: none; }",
    ".tp-n-feld b, .tp-n-feld strong { font-weight: 700; }",
    ".tp-n-werkzeug { display: flex; gap: 4px; margin-top: 6px; align-items: center; }",
    ".tp-n-werkzeug i { display: block; width: 14px; height: 14px; border-radius: 50%; }",
    ".tp-n-werkzeug .tp-n-fett { font-weight: 800; }",
    ".tp-n-werkzeug .tp-n-fett.an { background: rgba(255,255,255,0.32); }",
    ".tp-n-werkzeug .tp-n-ohne i { background: transparent; border: 2px solid rgba(255,255,255,0.6); position: relative; }",
    ".tp-n-werkzeug .tp-n-ohne i::after { content: ''; position: absolute; left: 50%; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; background: rgba(255,255,255,0.8); transform: rotate(45deg); }",
    ".tp-n-trenn { width: 1px; align-self: stretch; margin: 2px 3px; background: rgba(255,255,255,0.18); }",
    farbCss,
    // Leiste
    ".tp-leiste { position: fixed; right: 14px; bottom: 14px; z-index: 200; display: flex; gap: 8px; align-items: center; padding: 8px 10px 8px 14px;",
    "  border-radius: 999px; background: rgba(10,10,24,0.92); box-shadow: 0 6px 24px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.2);",
    "  color: #fff; font: 600 0.82rem/1.2 var(--font-read, system-ui, sans-serif); }",
    ".tp-leiste .tp-c-ok { color: #4ade80; } .tp-leiste .tp-c-welle { color: #fbbf24; } .tp-leiste .tp-c-x { color: #f87171; } .tp-leiste .tp-c-offen { color: rgba(255,255,255,0.6); }",
    ".tp-leiste button { border: 0; border-radius: 999px; padding: 6px 11px; cursor: pointer; font: inherit; background: rgba(255,255,255,0.12); color: #fff; }",
    ".tp-leiste button:hover { background: rgba(255,255,255,0.24); }",
    ".tp-leiste .tp-weiter { background: #e23636; }",
    ".tp-leiste .tp-weiter:hover { background: #f05252; }",
    ".tp-leiste .tp-zahl, .tp-leiste button { white-space: nowrap; }",
    "@media (max-width: 560px) { .tp-leiste { left: 8px; right: 8px; bottom: 8px; gap: 6px; padding: 7px 8px; justify-content: center; flex-wrap: wrap; border-radius: 16px; }",
    "  .tp-leiste > span:first-child { flex-basis: 100%; text-align: center; } .tp-leiste .tp-name { display: none; } .tp-leiste button { padding: 6px 10px; } }"
  ].join("\n");
  document.head.appendChild(css);

  var ZEICHEN = {
    "": "",
    ok: '<svg class="tp-zeichen" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    welle: '<svg class="tp-zeichen" viewBox="0 0 24 24"><path d="M3.5 13.5c2.6-4.5 5.4-4.5 8.5 0s5.9 4.5 8.5 0"/></svg>',
    x: '<svg class="tp-zeichen" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>'
  };
  var RING = '<svg class="tp-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16"/></svg>';

  /* ------------------------------------------------------------------ Was geprüft wird */
  function versteckt(el) { return !!el.closest(".sr-only, [aria-hidden='true'], nav, button, .tp-leiste, .tp-notiz, .topbar, .menu, footer, .footer, #menu"); }
  var ziele = [];
  // 1. jede Frage (gilt für Frage und Antwort)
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

  /* ------------------------------------------------------------------ Knöpfe */
  function zeigen(z) {
    var e = holen(z.key), k = z.knopf;
    if (k.dataset.s !== e.s) {
      k.dataset.s = e.s;
      k.innerHTML = ZEICHEN[e.s] + RING + '<span class="tp-punkt"></span>';
    }
    REIHE.forEach(function (s) { if (s) { k.classList.toggle("ist-" + s, e.s === s); } });
    var notiz = nurText(e.n);
    k.classList.toggle("hat-notiz", !!notiz);
    k.title = NAMEN[e.s] + (notiz ? "\nAnmerkung: " + (notiz.length > 140 ? notiz.slice(0, 140) + " …" : notiz) : "") +
      "\n\nTippen: weiterschalten · 2,4 s gedrückt halten: Anmerkung";
    k.setAttribute("aria-label", "Textprüfung (" + NAMEN[e.s] + "): " + z.name);
  }
  function alleGleichen(key) { ziele.forEach(function (y) { if (y.key === key) { zeigen(y); } }); }

  function standSetzen(z, s) {
    var e = holen(z.key);
    e.s = s;
    setzen(z.key, e);
    // derselbe Text kann mehrmals auf der Seite stehen (z. B. Zugriff-Blöcke) – alle gleich
    alleGleichen(z.key);
    zaehlen();
    if (s) { z.el.classList.remove("tp-jetzt"); }
    if (offen === z) { notizStand(); }
  }

  ziele.forEach(function (z) {
    var k = document.createElement("button");
    k.type = "button";
    k.className = "tp-knopf";
    z.knopf = k;
    z.el.classList.add("tp-ziel");
    z.el.appendChild(k);
    zeigen(z);

    var uhr = null, start = null, lang = false;
    function abbrechen() {
      if (uhr) { window.clearTimeout(uhr); uhr = null; }
      k.classList.remove("tp-halten");
    }
    k.addEventListener("pointerdown", function (e) {
      e.stopPropagation();   // öffnet/schließt die Frage nicht
      if (e.button) { return; }
      lang = false;
      start = { x: e.clientX, y: e.clientY };
      abbrechen();
      void k.offsetWidth;    // Ring-Animation neu starten
      k.classList.add("tp-halten");
      uhr = window.setTimeout(function () {
        uhr = null;
        lang = true;
        k.classList.remove("tp-halten");
        if (navigator.vibrate) { try { navigator.vibrate(15); } catch (er) { /* egal */ } }
        notizOeffnen(z);
      }, HALTEN_MS);
    });
    k.addEventListener("pointermove", function (e) {
      if (uhr && start && Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 12) { abbrechen(); }
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { k.addEventListener(t, abbrechen); });
    k.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    k.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (lang) { lang = false; return; }   // war ein langes Drücken – nicht weiterschalten
      var s = holen(z.key).s;
      standSetzen(z, REIHE[(REIHE.indexOf(s) + 1) % REIHE.length]);
    });
    // Tastatur: Umschalt+Enter (oder Kontextmenü-Taste) öffnet die Anmerkung
    k.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" && e.shiftKey) || e.key === "ContextMenu") { e.preventDefault(); notizOeffnen(z); }
    });
  });

  // Liegt rechts kein Platz für den Knopf, kommt er ins Element hinein
  function platz() {
    var b = document.documentElement.clientWidth;
    ziele.forEach(function (z) {
      z.el.classList.remove("tp-innen");
      var r = z.el.getBoundingClientRect();
      if (r.width && r.right + 38 > b) { z.el.classList.add("tp-innen"); }
    });
    if (offen) { notizPlatz(); }
  }
  platz();
  window.addEventListener("resize", platz);
  window.setTimeout(platz, 1200);

  /* ------------------------------------------------------------------ Anmerkungs-Fenster */
  var notiz = document.createElement("div");
  notiz.className = "tp-notiz";
  notiz.hidden = true;
  notiz.setAttribute("role", "dialog");
  notiz.setAttribute("aria-label", "Anmerkung zum Text");
  notiz.innerHTML =
    '<div class="tp-n-kopf"><span class="tp-n-titel">Anmerkung</span><span class="tp-n-stand">' +
      '<button type="button" data-s="" title="' + NAMEN[""] + '"><i></i></button>' +
      '<button type="button" data-s="ok" title="' + NAMEN.ok + '">' + ZEICHEN.ok.replace(' class="tp-zeichen"', "") + '</button>' +
      '<button type="button" data-s="welle" title="' + NAMEN.welle + '">' + ZEICHEN.welle.replace(' class="tp-zeichen"', "") + '</button>' +
      '<button type="button" data-s="x" title="' + NAMEN.x + '">' + ZEICHEN.x.replace(' class="tp-zeichen"', "") + '</button>' +
    '</span><button type="button" class="tp-n-zu" title="Schließen (Esc)" aria-label="Schließen">×</button></div>' +
    '<div class="tp-n-feld" contenteditable="true" spellcheck="true" data-leer="Anmerkung schreiben …"></div>' +
    '<div class="tp-n-werkzeug">' +
      '<button type="button" class="tp-n-fett" title="Fett (Strg+B)" aria-label="Fett">B</button>' +
      '<span class="tp-n-trenn"></span>' +
      FARBEN.map(function (f) { return '<button type="button" data-farbe="' + f.id + '" title="Mit Farbe markieren: ' + f.id + '" aria-label="Markieren ' + f.id + '"><i></i></button>'; }).join("") +
      '<button type="button" class="tp-n-ohne" title="Markierung entfernen" aria-label="Markierung entfernen"><i></i></button>' +
    '</div>';
  document.body.appendChild(notiz);
  var feld = notiz.querySelector(".tp-n-feld");
  var fettKnopf = notiz.querySelector(".tp-n-fett");
  var offen = null;

  // Was im Feld erlaubt ist: Text, Zeilenumbrüche, fett, farbig markiert – sonst nichts
  function farbeVon(css) {
    var m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/.exec(css || "");
    if (!m || (m[4] !== undefined && parseFloat(m[4]) === 0)) { return null; }
    var best = null, abst = 1e9;
    FARBEN.forEach(function (f) {
      var a = Math.abs(f.rgb[0] - m[1]) + Math.abs(f.rgb[1] - m[2]) + Math.abs(f.rgb[2] - m[3]);
      if (a < abst) { abst = a; best = f; }
    });
    return abst < 60 ? best : null;
  }
  function saeubern(wurzel) {
    Array.prototype.slice.call(wurzel.childNodes).forEach(function (n) {
      if (n.nodeType === 3) { return; }
      if (n.nodeType !== 1) { n.parentNode.removeChild(n); return; }
      saeubern(n);
      var tag = n.tagName, fett = tag === "B" || tag === "STRONG" || /^(bold|[6-9]00)$/.test(n.style && n.style.fontWeight || "");
      var f = farbeVon(n.style && n.style.backgroundColor);
      if (tag === "BR") { return; }
      if (tag === "DIV" || tag === "P") { while (n.attributes.length) { n.removeAttribute(n.attributes[0].name); } return; }
      if (f) {
        var sp = n;
        if (tag !== "SPAN") { sp = document.createElement("span"); while (n.firstChild) { sp.appendChild(n.firstChild); } n.parentNode.replaceChild(sp, n); }
        while (sp.attributes.length) { sp.removeAttribute(sp.attributes[0].name); }
        sp.style.backgroundColor = "rgb(" + f.rgb.join(", ") + ")";
        sp.setAttribute("data-farbe", f.id);
        if (fett) { var b0 = document.createElement("b"); while (sp.firstChild) { b0.appendChild(sp.firstChild); } sp.appendChild(b0); }
        return;
      }
      if (fett) {
        var b = n;
        if (tag !== "B") { b = document.createElement("b"); while (n.firstChild) { b.appendChild(n.firstChild); } n.parentNode.replaceChild(b, n); }
        while (b.attributes.length) { b.removeAttribute(b.attributes[0].name); }
        return;
      }
      // alles andere: Hülle weg, Inhalt bleibt
      while (n.firstChild) { n.parentNode.insertBefore(n.firstChild, n); }
      n.parentNode.removeChild(n);
    });
  }
  function sauberesHtml(html) {
    var d = document.createElement("div");
    d.innerHTML = html || "";
    saeubern(d);
    return d.innerHTML;
  }

  function notizStand() {
    var s = holen(offen.key).s;
    notiz.querySelectorAll(".tp-n-stand button").forEach(function (b) { b.classList.toggle("an", b.getAttribute("data-s") === s); });
  }
  function notizSpeichern() {
    if (!offen) { return; }
    saeubern(feld);
    if (!nurText(feld.innerHTML)) { feld.innerHTML = ""; }
    var e = holen(offen.key);
    e.n = feld.innerHTML;
    setzen(offen.key, e);
    alleGleichen(offen.key);
  }
  function notizPlatz() {
    if (!offen) { return; }
    var r = offen.knopf.getBoundingClientRect();
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var w = notiz.offsetWidth, h = notiz.offsetHeight;
    var mitte = r.left + r.width / 2;
    var links = Math.max(8, Math.min(vw - 8 - w, r.right + 10 - w));
    var unten = r.bottom + 10 + h <= vh - 8 || r.top - 10 - h < 8;
    var oben = unten ? r.bottom + 10 : r.top - 10 - h;
    notiz.classList.toggle("unten", unten);
    notiz.classList.toggle("oben", !unten);
    notiz.style.left = (links + window.scrollX) + "px";
    notiz.style.top = (oben + window.scrollY) + "px";
    notiz.style.setProperty("--pfeil", Math.max(14, Math.min(w - 14, mitte - links)) + "px");
  }
  function notizOeffnen(z) {
    if (offen && offen !== z) { notizSchliessen(); }
    offen = z;
    feld.innerHTML = sauberesHtml(holen(z.key).n);
    notiz.querySelector(".tp-n-titel").textContent = "Anmerkung";
    notiz.hidden = false;
    notizStand();
    notizPlatz();
    feld.focus();
    var sel = window.getSelection(), r = document.createRange();
    r.selectNodeContents(feld);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
    fettZeigen();
  }
  function notizSchliessen() {
    if (!offen) { return; }
    notizSpeichern();
    var k = offen.knopf;
    offen = null;
    notiz.hidden = true;
    if (notiz.contains(document.activeElement)) { k.focus({ preventScroll: true }); }
  }

  function befehl(name, wert, mitCss) {
    feld.focus();
    try { document.execCommand("styleWithCSS", false, !!mitCss); } catch (e) { /* egal */ }
    try { document.execCommand(name, false, wert); } catch (e) { /* egal */ }
    notizSpeichern();
    notizPlatz();
    fettZeigen();
  }
  function auswahlImFeld() {
    var sel = window.getSelection();
    return sel.rangeCount && feld.contains(sel.getRangeAt(0).commonAncestorContainer);
  }
  function fettZeigen() {
    var an = false;
    try { an = auswahlImFeld() && document.queryCommandState("bold"); } catch (e) { an = false; }
    fettKnopf.classList.toggle("an", !!an);
  }

  // Knöpfe im Fenster nehmen dem Textfeld nicht den Fokus (sonst ist die Auswahl weg)
  notiz.addEventListener("mousedown", function (e) { if (e.target.closest("button")) { e.preventDefault(); } });
  notiz.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
  notiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !offen) { return; }
    e.preventDefault();
    if (b.classList.contains("tp-n-zu")) { notizSchliessen(); return; }
    if (b.hasAttribute("data-s")) { standSetzen(offen, b.getAttribute("data-s")); feld.focus(); return; }
    if (b === fettKnopf) { befehl("bold", null, false); return; }
    if (b.classList.contains("tp-n-ohne")) { befehl("hiliteColor", "transparent", true); return; }
    var f = FARBEN.filter(function (x) { return x.id === b.getAttribute("data-farbe"); })[0];
    if (f) {
      if (!auswahlImFeld() || window.getSelection().isCollapsed) { feld.focus(); return; }   // erst Text auswählen
      befehl("hiliteColor", "rgb(" + f.rgb.join(", ") + ")", true);
    }
  });
  feld.addEventListener("input", function () { notizSpeichern(); notizPlatz(); });
  feld.addEventListener("keyup", fettZeigen);
  feld.addEventListener("mouseup", fettZeigen);
  document.addEventListener("selectionchange", function () { if (offen) { fettZeigen(); } });
  // Einfügen nur als reiner Text (keine fremden Formate)
  feld.addEventListener("paste", function (e) {
    var t = (e.clipboardData || window.clipboardData);
    if (!t) { return; }
    e.preventDefault();
    var text = t.getData("text/plain") || "";
    try { document.execCommand("insertText", false, text); } catch (er) { /* egal */ }
  });
  feld.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[biu]$/i.test(e.key)) {
      e.preventDefault();
      if (e.key.toLowerCase() === "b") { befehl("bold", null, false); }
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && offen) { e.preventDefault(); notizSchliessen(); }
  });
  // Klick irgendwo anders schließt das Fenster
  document.addEventListener("pointerdown", function (e) {
    if (!offen) { return; }
    if (notiz.contains(e.target) || offen.knopf.contains(e.target)) { return; }
    notizSchliessen();
  }, true);

  /* ------------------------------------------------------------------ Leiste */
  var leiste = document.createElement("div");
  leiste.className = "tp-leiste";
  leiste.innerHTML = '<span><span class="tp-name">Textprüfung: </span><span class="tp-zahl"></span></span>' +
    '<button type="button" class="tp-weiter">Nächster ↓</button>' +
    '<button type="button" class="tp-null" title="Alle Markierungen und Anmerkungen auf dieser Seite entfernen">Zurücksetzen</button>' +
    '<button type="button" class="tp-aus" title="Prüfmodus ausschalten (wieder an mit ?pruefen)">Beenden</button>';
  document.body.appendChild(leiste);
  function eindeutig() { var s = {}; return ziele.filter(function (z) { if (s[z.key]) { return false; } s[z.key] = 1; return true; }); }
  function zaehlen() {
    var e = eindeutig(), n = { "": 0, ok: 0, welle: 0, x: 0 };
    e.forEach(function (z) { n[holen(z.key).s]++; });
    var zahl = leiste.querySelector(".tp-zahl");
    zahl.innerHTML = '<span class="tp-c-ok" title="' + NAMEN.ok + '">✓ ' + n.ok + '</span> · ' +
      '<span class="tp-c-welle" title="' + NAMEN.welle + '">∼ ' + n.welle + '</span> · ' +
      '<span class="tp-c-x" title="' + NAMEN.x + '">✕ ' + n.x + '</span> · ' +
      '<span class="tp-c-offen" title="' + NAMEN[""] + '">offen ' + n[""] + '</span>' +
      (n[""] === 0 && e.length ? " – alles angeschaut" : "");
  }
  zaehlen();
  leiste.querySelector(".tp-weiter").addEventListener("click", function () {
    ziele.forEach(function (z) { z.el.classList.remove("tp-jetzt"); });
    var n = ziele.filter(function (z) { return !holen(z.key).s && z.el.getClientRects().length; })[0];
    if (!n) { return; }
    n.el.classList.add("tp-jetzt");
    n.el.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  leiste.querySelector(".tp-null").addEventListener("click", function () {
    if (!window.confirm("Alle Markierungen UND Anmerkungen auf dieser Seite entfernen?")) { return; }
    notizSchliessen();
    Object.keys(haken).forEach(function (k) { delete haken[k]; });
    speichern();
    ziele.forEach(zeigen);
    zaehlen();
  });
  leiste.querySelector(".tp-aus").addEventListener("click", function () {
    try { localStorage.setItem(SCHALTER, "0"); } catch (e) { /* egal */ }
    window.location.href = window.location.pathname;
  });
})();
