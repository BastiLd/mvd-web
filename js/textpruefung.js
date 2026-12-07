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
   Anmerkung (normal oder fett). Gibt es eine Anmerkung, hat der Knopf einen
   kleinen Punkt.
   Textstellen: Markiert man vorher im Text eine Stelle (oder bei offener
   Anmerkung), kommt sie als eigener Eintrag ins Fenster – mit eigener Farbe
   und eigener Anmerkung; beliebig viele Stellen je Text. Die Stellen werden im
   Text eingefärbt (kräftig, solange die Anmerkung offen ist). Oben im Fenster
   bleibt Platz für eine Anmerkung zum ganzen Text.

   Unten rechts zählt eine Leiste mit; „Nächster“ springt zum nächsten grauen Text.
   Daneben der Fortschritt in Prozent über alle drei Seiten (Die Idee, Für
   Creator, Info; darüberfahren zeigt jede Seite einzeln; abschaltbar) und
   „Daten“: Exportieren (JSON), Importieren (ersetzt alles – mit Warnung) und
   Vergleichen mit einer exportierten Datei (standardmäßig nur Unterschiede).

   Gespeichert wird NUR im Browser dieses Geräts (localStorage
   „mude-textpruefung“), für jeden Text einzeln – jedes Gerät hat seine eigenen
   Markierungen. Ändert sich ein Text, ist seine Markierung weg – er muss neu
   geprüft werden.
   Format pro Text: { s: "ok" | "welle" | "x" | "", n: "<Anmerkung als HTML>", d: "JJJJ-MM-TT",
   st: [ { a, e, txt, f, n } ] (Textstellen mit eigener Anmerkung, optional) } – ältere Einträge mit
   einer einzelnen Stelle „t“ werden weiter gelesen. Die Liste der Texte je Seite steht in
   „mude-textpruefung-namen“ (für Fortschritt und Vergleich).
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

  // 07.12.2026, Leistungs-Zentrale (js/leistung.js): Das Prüfwerkzeug ist nicht mehr für ALLE Besucher an (es legt auf
  // jeder Seite viele Knöpfe an und kostet Grafikspeicher). An ist es mit ?pruefen (merkt sich der Browser), auf
  // Geräten, auf denen schon Markierungen gemacht wurden, und wenn das Dashboard es für alle einschaltet.
  var LEI = window.MUDE_LEISTUNG;
  if (LEI && !LEI.textpruefungAn()) { return; }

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

  /* ------------------------------------------------------------------ Speicher
     Vor jeder Änderung wird frisch gelesen: was ein anderer Tab inzwischen gespeichert hat, bleibt. */
  var SEITEN = [["index.html", "Die Idee"], ["creator-v3.html", "Für Creator"], ["info-v3.html", "Info"]];
  var NAMEN_SPEICHER = "mude-textpruefung-namen", PROZENT_SCHALTER = "mude-textpruefung-prozent";
  function lesen() { try { var v = JSON.parse(localStorage.getItem(SPEICHER)); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
  // Texte, die bewusst geändert wurden: Markierung und Anmerkung ziehen auf die neue Fassung um,
  // statt verloren zu gehen (gilt auch beim Import und Vergleich alter Dateien). Alt → neu je Seite.
  var UMZUG = {
    "info-v3.html": {
      "1bhcbr1-1065": "14vs2ph-1048"   // 06.12.2026: „Wofür sind die einzelnen Seiten da?“ (Idee-Seite statt Startseite, Multiversum neu)
    }
  };
  function umziehen(m) {
    var geaendert = false;
    for (var runde = 0; runde < 5; runde++) {      // auch Ketten (alt → neu → neuer)
      var etwas = false;
      Object.keys(UMZUG).forEach(function (p) {
        var karte = m && m[p];
        if (!karte || typeof karte !== "object") { return; }
        Object.keys(UMZUG[p]).forEach(function (alt) {
          if (karte[alt] === undefined) { return; }
          var neu = UMZUG[p][alt];
          if (karte[neu] === undefined) { karte[neu] = karte[alt]; }
          delete karte[alt];
          etwas = geaendert = true;
        });
      });
      if (!etwas) { break; }
    }
    return geaendert;
  }
  var alle = lesen();
  if (umziehen(alle)) { try { localStorage.setItem(SPEICHER, JSON.stringify(alle)); } catch (e) { /* egal */ } }
  var haken = alle[seite] = alle[seite] || {};
  function neuLesen() { alle = lesen(); haken = alle[seite] = alle[seite] || {}; }
  function speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(alle)); } catch (e) { /* egal */ } }
  function heute() { return new Date().toISOString().slice(0, 10); }

  // st = die Textstellen der Anmerkung (beliebig viele), je { a, e } = Anfang/Ende im Text des Elements,
  // txt = der markierte Text (zur Kontrolle), f = Farbe, n = Anmerkung genau zu dieser Stelle.
  // n am Eintrag selbst = Anmerkung zum ganzen Text. (Früher gab es nur eine Stelle „t“ ohne eigene
  // Anmerkung – solche Einträge werden weiter gelesen: die Stelle ist dann die erste in der Liste.)
  function stelleOk(t) {
    return !!(t && typeof t === "object" && typeof t.txt === "string" && t.txt && t.txt.length <= 600 &&
      Number.isInteger(t.a) && Number.isInteger(t.e) && t.a >= 0 && t.e > t.a && FARBEN.some(function (f) { return f.id === t.f; }));
  }
  function stellenVon(v) {
    var liste = [];
    if (Array.isArray(v.st)) {
      v.st.forEach(function (t) { if (stelleOk(t)) { liste.push({ a: t.a, e: t.e, txt: t.txt, f: t.f, n: typeof t.n === "string" ? t.n : "" }); } });
    } else if (stelleOk(v.t)) {
      liste.push({ a: v.t.a, e: v.t.e, txt: v.t.txt, f: v.t.f, n: "" });
    }
    return liste;
  }
  function holenAus(karte, key) {
    var v = karte && karte[key];
    if (!v) { return { s: "", n: "", st: [] }; }
    if (typeof v === "string") { return { s: "ok", n: "", d: v, st: [] }; }   // alter Eintrag = Haken
    return { s: REIHE.indexOf(v.s) > 0 ? v.s : "", n: v.n || "", d: v.d, st: stellenVon(v) };
  }
  function holen(key) { return holenAus(haken, key); }
  function hatNotiz(e) { return !!(nurText(e.n) || (e.st || []).some(function (t) { return nurText(t.n); })); }
  function setzen(key, e) {
    neuLesen();
    var st = (e.st || []).filter(stelleOk).map(function (t) { return { a: t.a, e: t.e, txt: t.txt, f: t.f, n: nurText(t.n) ? t.n : "" }; });
    if (!e.s && !nurText(e.n) && !st.length) { delete haken[key]; }
    else { haken[key] = { s: e.s, n: nurText(e.n) ? e.n : "", d: heute() }; if (st.length) { haken[key].st = st; } }
    speichern();
  }

  // ein kurzer Schlüssel aus dem Text (ändert sich der Text, ändert sich der Schlüssel)
  function schluessel(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + "-" + text.length;
  }
  function textVon(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }
  // „tote“ Hilfsseite: HTML darin wird nur gelesen, nie ausgeführt (auch keine Bilder geladen) –
  // wichtig für Anmerkungen aus importierten Dateien
  var INERT = document.implementation.createHTMLDocument("tp");
  function nurText(html) {
    if (!html) { return ""; }
    var d = INERT.createElement("div");
    d.innerHTML = html;
    return textVon(d);
  }

  /* ------------------------------------------------------------------ Aussehen */
  // Die Textstelle einer Anmerkung wird im Seitentext eingefärbt (CSS Custom Highlight – die Seite selbst
  // wird dabei nicht verändert): sonst leicht, bei offener Anmerkung kräftig.
  var farbCss = FARBEN.map(function (f) {
    var c = "rgba(" + f.rgb.join(",") + ",";
    return "::highlight(tp-" + f.id + ") { background-color: " + c + "0.34); text-decoration: underline; text-decoration-color: " + c + "1); text-decoration-thickness: 2px; }\n" +
      "::highlight(tp-" + f.id + "-an) { background-color: " + c + "0.85); color: #0b0b16; }\n" +
      ".tp-n-werkzeug [data-farbe='" + f.id + "'] i, .tp-v-stelle[data-farbe='" + f.id + "'] mark { background: " + c + "1); }\n" +
      ".tp-n-st[data-farbe='" + f.id + "'] q { background: " + c + "0.3); box-shadow: inset 0 -2px 0 " + c + "1); }\n" +
      ".tp-n-st[data-farbe='" + f.id + "'] { border-left-color: " + c + "1); }\n" +
      ".tp-n-st[data-farbe='" + f.id + "'] .tp-n-st-farbe i { background: " + c + "1); }";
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
    ".tp-notiz { position: fixed; z-index: 250; width: 300px; max-width: calc(100vw - 16px); box-sizing: border-box; padding: 8px;",
    "  border-radius: 12px; background: rgba(14,14,30,0.97); color: #fff; box-shadow: 0 10px 32px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.18);",
    "  font: 400 0.92rem/1.45 var(--font-read, system-ui, sans-serif); text-align: left; letter-spacing: normal; text-transform: none; }",
    ".tp-notiz[hidden] { display: none; }",
    ".tp-notiz::before { content: ''; position: absolute; left: var(--pfeil, 50%); width: 12px; height: 12px; margin-left: -6px; background: rgba(14,14,30,0.97); transform: rotate(45deg); }",
    ".tp-notiz.unten::before { top: -6px; box-shadow: -1px -1px 0 0 rgba(255,255,255,0.18); }",
    ".tp-notiz.oben::before { bottom: -6px; box-shadow: 1px 1px 0 0 rgba(255,255,255,0.18); }",
    ".tp-notiz.ohne-pfeil::before { display: none; }",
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
    ".tp-n-trenn { width: 1px; align-self: stretch; margin: 2px 3px; background: rgba(255,255,255,0.18); }",
    ".tp-n-wort { font-size: 0.74rem; font-weight: 600; opacity: 0.7; margin-right: 2px; }",
    ".tp-n-werkzeug [data-farbe].an { box-shadow: inset 0 0 0 2px #fff; background: rgba(255,255,255,0.18); }",
    ".tp-notiz button:disabled { opacity: 0.35; cursor: default; }",
    // die Textstellen: je ein Eintrag mit Farbpunkt, Zitat und eigener Anmerkung
    ".tp-n-innen { overflow-y: auto; overscroll-behavior: contain; }",
    ".tp-n-stellen { display: grid; gap: 6px; margin-top: 6px; }",
    ".tp-n-st { padding: 6px 7px 7px 9px; border-radius: 9px; background: rgba(255,255,255,0.05); border-left: 3px solid rgba(255,255,255,0.4); }",
    ".tp-n-st-kopf { display: flex; gap: 6px; align-items: flex-start; font-size: 0.8rem; line-height: 1.4; }",
    ".tp-n-st-kopf q { flex: 1; min-width: 0; padding: 0 0.15em; border-radius: 3px; quotes: '„' '“'; overflow-wrap: anywhere; -webkit-box-decoration-break: clone; box-decoration-break: clone; }",
    ".tp-notiz .tp-n-st-farbe, .tp-notiz .tp-n-st-weg { height: 22px; min-width: 22px; padding: 0; flex: none; }",
    ".tp-n-st-farbe i { display: block; width: 12px; height: 12px; border-radius: 50%; }",
    ".tp-notiz .tp-n-st-weg { background: transparent; opacity: 0.6; font-size: 1.05rem; line-height: 1; } .tp-notiz .tp-n-st-weg:hover { opacity: 1; }",
    ".tp-n-st-feld { margin-top: 5px; min-height: 1.9em; padding: 4px 7px; border-radius: 7px; outline: none; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.88rem;",
    "  background: rgba(0,0,0,0.25); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12); cursor: text; }",
    ".tp-n-st-feld:focus { box-shadow: inset 0 0 0 1px rgba(255,255,255,0.4); }",
    ".tp-n-st-feld:empty::before { content: attr(data-leer); opacity: 0.45; pointer-events: none; }",
    ".tp-n-st-feld b, .tp-n-st-feld strong { font-weight: 700; }",
    ".tp-n-tipp { opacity: 0.6; font-size: 0.78rem; line-height: 1.4; }",
    ".tp-v-stelle { margin-top: 6px; padding-left: 8px; border-left: 2px solid rgba(255,255,255,0.18); font-size: 0.86rem; } .tp-v-stelle mark { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; vertical-align: 1px; }",
    ".tp-v-stelle q { quotes: '„' '“'; font-style: italic; }",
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
    // Fortschritt in Prozent
    ".tp-leiste .tp-prozent { display: inline-flex; align-items: center; gap: 7px; background: rgba(74,222,128,0.14); }",
    ".tp-leiste .tp-prozent[hidden] { display: none; }",
    ".tp-balken { position: relative; display: inline-block; width: 46px; height: 6px; border-radius: 99px; background: rgba(255,255,255,0.18); overflow: hidden; }",
    ".tp-balken i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 99px; background: linear-gradient(90deg, #22c55e, #4ade80); }",
    ".tp-pinfo, .tp-menue { position: fixed; z-index: 210; min-width: 250px; max-width: calc(100vw - 16px); box-sizing: border-box; padding: 10px 12px; border-radius: 12px;",
    "  background: rgba(14,14,30,0.97); color: #fff; box-shadow: 0 10px 32px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.18);",
    "  font: 500 0.84rem/1.35 var(--font-read, system-ui, sans-serif); text-align: left; letter-spacing: normal; text-transform: none; }",
    ".tp-pinfo[hidden], .tp-menue[hidden] { display: none; }",
    ".tp-pinfo p { margin: 0; }",
    ".tp-pi-kopf { padding-bottom: 7px; margin-bottom: 6px !important; border-bottom: 1px solid rgba(255,255,255,0.14); }",
    ".tp-pi-kopf b { color: #4ade80; font-size: 1.05rem; } .tp-pinfo small { opacity: 0.7; font-weight: 500; }",
    ".tp-pi-zeile { display: grid; grid-template-columns: 1fr 70px 42px 46px; gap: 8px; align-items: center; padding: 3px 0; }",
    ".tp-pi-zeile .tp-balken { width: 70px; } .tp-pi-zeile b { text-align: right; } .tp-pi-zeile small { text-align: right; }",
    ".tp-pi-zeile.hier span:first-child { color: #facc15; }",
    ".tp-menue { padding: 6px; min-width: 270px; }",
    ".tp-menue button { display: flex; flex-direction: column; align-items: flex-start; width: 100%; border: 0; border-radius: 8px; padding: 8px 10px; background: transparent;",
    "  color: #fff; font: 600 0.88rem/1.25 var(--font-read, system-ui, sans-serif); text-align: left; cursor: pointer; }",
    ".tp-menue button:hover, .tp-menue button:focus-visible { background: rgba(255,255,255,0.12); outline: none; }",
    ".tp-menue small { font-weight: 500; opacity: 0.65; font-size: 0.76rem; }",
    ".tp-menue hr { border: 0; border-top: 1px solid rgba(255,255,255,0.14); margin: 5px 4px; }",
    ".tp-menue [data-m='prozent'] { flex-direction: row; align-items: center; gap: 9px; }",
    ".tp-haekchen { width: 16px; height: 16px; border-radius: 4px; box-shadow: inset 0 0 0 2px rgba(255,255,255,0.6); display: inline-grid; place-items: center; flex: none; }",
    ".tp-menue [aria-checked='true'] .tp-haekchen { background: #22c55e; box-shadow: none; }",
    ".tp-menue [aria-checked='true'] .tp-haekchen::after { content: ''; width: 4px; height: 8px; border: solid #fff; border-width: 0 2px 2px 0; transform: translateY(-1px) rotate(45deg); }",
    ".tp-toast { position: fixed; left: 50%; bottom: 84px; z-index: 260; transform: translate(-50%, 12px); opacity: 0; pointer-events: none; padding: 9px 16px; border-radius: 999px;",
    "  background: rgba(14,14,30,0.97); color: #fff; box-shadow: 0 8px 26px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.2);",
    "  font: 600 0.86rem/1.3 var(--font-read, system-ui, sans-serif); transition: opacity 0.2s ease, transform 0.2s ease; max-width: calc(100vw - 24px); text-align: center; }",
    ".tp-toast.an { opacity: 1; transform: translate(-50%, 0); }",
    // Fenster für Import und Vergleich
    ".tp-dialog { width: min(880px, calc(100vw - 20px)); max-height: min(86vh, 900px); padding: 0; border: 0; border-radius: 16px; overflow: hidden;",
    "  background: #10101f; color: #fff; box-shadow: 0 20px 60px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.18);",
    "  font: 400 0.92rem/1.45 var(--font-read, system-ui, sans-serif); text-align: left; letter-spacing: normal; text-transform: none; }",
    ".tp-dialog[open] { display: flex; flex-direction: column; }",
    ".tp-dialog::backdrop { background: rgba(2,2,10,0.6); }",
    ".tp-dialog h2 { margin: 0; font: 400 1.5rem/1.1 var(--font-comic, Bangers, sans-serif); letter-spacing: 0.04em; color: #fff; }",
    ".tp-d-kopf { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px 10px; border-bottom: 1px solid rgba(255,255,255,0.12); }",
    ".tp-d-inhalt { padding: 14px 18px; overflow-y: auto; flex: 1; }",
    ".tp-d-inhalt p { margin: 0 0 10px; }",
    ".tp-d-fuss { display: flex; gap: 8px; align-items: center; padding: 12px 18px; border-top: 1px solid rgba(255,255,255,0.12); flex-wrap: wrap; }",
    ".tp-d-luecke { flex: 1; }",
    ".tp-dialog button { border: 0; border-radius: 999px; padding: 8px 14px; cursor: pointer; font: 600 0.86rem/1.2 var(--font-read, system-ui, sans-serif); background: rgba(255,255,255,0.12); color: #fff; }",
    ".tp-dialog button:hover { background: rgba(255,255,255,0.24); }",
    ".tp-dialog .tp-d-x { background: transparent; font-size: 1.5rem; line-height: 1; padding: 2px 8px; opacity: 0.75; }",
    ".tp-dialog .tp-d-gefahr { background: #e23636; } .tp-dialog .tp-d-gefahr:hover { background: #f05252; }",
    ".tp-warnung { padding: 10px 12px; border-radius: 10px; background: rgba(226,54,54,0.16); box-shadow: inset 0 0 0 1px rgba(248,113,113,0.5); }",
    ".tp-d-tabelle { width: 100%; border-collapse: collapse; margin-top: 4px; } .tp-d-tabelle th, .tp-d-tabelle td { padding: 7px 8px; border-bottom: 1px solid rgba(255,255,255,0.1); text-align: left; }",
    ".tp-d-tabelle td:not(:first-child), .tp-d-tabelle th:not(:first-child) { text-align: right; width: 120px; } .tp-d-tabelle small { display: block; opacity: 0.65; }",
    ".tp-v-info { opacity: 0.8; font-size: 0.86rem; } .tp-v-zahlen b { color: #fbbf24; font-size: 1.05rem; } .tp-v-zahlen small { opacity: 0.6; }",
    ".tp-v-filter { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin: 4px 0 12px; }",
    ".tp-v-filter label { display: inline-flex; gap: 7px; align-items: center; cursor: pointer; }",
    ".tp-v-filter select { background: #1b1b33; color: #fff; border: 1px solid rgba(255,255,255,0.25); border-radius: 8px; padding: 5px 8px; font: inherit; }",
    ".tp-v-liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }",
    ".tp-v-zeile { padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.05); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.1); }",
    ".tp-v-zeile.gleich { opacity: 0.6; }",
    ".tp-v-text { font-weight: 600; margin: 0 0 8px !important; } .tp-v-seite { display: inline-block; margin-right: 8px; padding: 1px 8px; border-radius: 99px; background: rgba(255,255,255,0.12); font-size: 0.74rem; font-weight: 600; opacity: 0.85; }",
    ".tp-v-paar { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } @media (max-width: 560px) { .tp-v-paar { grid-template-columns: 1fr; } }",
    ".tp-v-paar > div { padding: 8px 10px; border-radius: 9px; background: rgba(0,0,0,0.25); min-width: 0; }",
    ".tp-v-wer { display: block; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.6; margin-bottom: 4px; }",
    ".tp-v-chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px 2px 6px; border-radius: 99px; font-weight: 700; font-size: 0.8rem; background: rgba(255,255,255,0.14); }",
    ".tp-v-chip svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; }",
    ".tp-v-ok { background: #22c55e; } .tp-v-welle { background: #f59e0b; } .tp-v-x { background: #ef4444; } .tp-v-grau { color: rgba(255,255,255,0.75); }",
    ".tp-v-notiz { margin-top: 6px; white-space: pre-wrap; overflow-wrap: anywhere; } .tp-v-notiz b, .tp-v-notiz strong { font-weight: 700; }",
    ".tp-v-leer { margin-top: 6px; opacity: 0.5; font-style: italic; font-size: 0.85rem; }",
    ".tp-v-aktion { display: flex; gap: 8px; margin: 8px 0 0 !important; flex-wrap: wrap; } .tp-v-aktion button { padding: 6px 12px; font-size: 0.8rem; }",
    ".tp-v-nichts { padding: 18px; text-align: center; opacity: 0.85; }",
    // Handy: die Leiste nur eine Zeile hoch (verdeckt weniger Text) – die Zähler stehen beim Antippen der
    // Prozentanzeige, „Beenden“ im Menü „Daten“
    ".tp-pi-zaehler { display: none; margin-top: 4px; }",
    ".tp-pinfo .tp-c-ok { color: #4ade80; } .tp-pinfo .tp-c-welle { color: #fbbf24; } .tp-pinfo .tp-c-x { color: #f87171; } .tp-pinfo .tp-c-offen { color: rgba(255,255,255,0.6); }",
    "@media (max-width: 560px) { .tp-leiste { left: 50%; right: auto; transform: translateX(-50%); bottom: 8px; gap: 6px; padding: 5px 6px; border-radius: 999px; }",
    "  .tp-leiste .tp-stand, .tp-leiste .tp-aus { display: none; } .tp-leiste button { padding: 6px 11px; }",
    "  .tp-leiste .tp-prozent[hidden] + .tp-weiter { margin-left: 2px; } .tp-pi-zaehler { display: block; }",
    "  .tp-toast { bottom: 64px; } }"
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
  function versteckt(el) { return !!el.closest(".sr-only, [aria-hidden='true'], nav, button, .tp-leiste, .tp-notiz, .tp-dialog, .topbar, .menu, footer, .footer, #menu"); }
  // dieselbe Suche für diese Seite und (für den Fortschritt) für die anderen beiden Seiten
  function zieleSuchen(wurzel) {
    var liste = [];
    // 1. jede Frage (gilt für Frage und Antwort)
    wurzel.querySelectorAll("details > summary").forEach(function (s) {
      if (versteckt(s)) { return; }
      var d = s.parentNode, t = textVon(s) + " || " + textVon(d.querySelector(".qa2__answer, .qa__answer") || d);
      liste.push({ el: s, key: schluessel(t), name: textVon(s) });
    });
    // 2. Überschriften und Absätze außerhalb der Fragen
    wurzel.querySelectorAll("h1, h2, h3, h4, p, li").forEach(function (el) {
      if (versteckt(el) || el.closest("details") || el.closest("li") !== null && el.tagName !== "LI") { return; }
      if (el.tagName === "LI" && el.closest("details")) { return; }
      var t = textVon(el);
      if (t.length < 3) { return; }
      // Absätze, die nur einen anderen geprüften Block umschließen, nicht doppelt
      if (el.tagName === "LI" && el.querySelector("p, h3, h4")) { return; }
      liste.push({ el: el, key: schluessel(el.tagName + ":" + t), name: t.slice(0, 60) });
    });
    return liste;
  }
  var ziele = zieleSuchen(main);

  /* ------------------------------------------------------------------ Knöpfe */
  function zeigen(z) {
    var e = holen(z.key), k = z.knopf;
    if (k.dataset.s !== e.s) {
      k.dataset.s = e.s;
      k.innerHTML = ZEICHEN[e.s] + RING + '<span class="tp-punkt"></span>';
    }
    REIHE.forEach(function (s) { if (s) { k.classList.toggle("ist-" + s, e.s === s); } });
    var notiz = nurText(e.n), stellen = e.st.length;
    k.classList.toggle("hat-notiz", !!notiz || stellen > 0);
    k.title = NAMEN[e.s] + (notiz ? "\nAnmerkung: " + (notiz.length > 140 ? notiz.slice(0, 140) + " …" : notiz) : "") +
      (stellen ? "\n" + stellen + (stellen === 1 ? " markierte Stelle" : " markierte Stellen") : "") +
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
      z._vor = auswahlIn(z);   // ist gerade eine Stelle in diesem Text markiert? (fürs lange Drücken)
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
      z._vor = null;
      var s = holen(z.key).s;
      standSetzen(z, REIHE[(REIHE.indexOf(s) + 1) % REIHE.length]);
    });
    // Tastatur: Umschalt+Enter (oder Kontextmenü-Taste) öffnet die Anmerkung
    k.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" && e.shiftKey) || e.key === "ContextMenu") { e.preventDefault(); notizOeffnen(z); }
    });
  });

  // Liegt rechts kein Platz für den Knopf, kommt er ins Element hinein: am Bildrand, in Karten, die
  // alles Überstehende abschneiden, und immer auf der Scroll-Bühne der Idee-Seite (dort fliegen die
  // Texte herum – wo am Ende Platz ist, lässt sich beim Laden nicht messen).
  function innenNoetig(z) {
    if (z.el.closest("#sx")) { return true; }
    var r = z.el.getBoundingClientRect();
    if (!r.width) { return false; }
    var grenze = document.documentElement.clientWidth;
    for (var a = z.el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (/(hidden|clip|auto|scroll)/.test(window.getComputedStyle(a).overflowX)) { grenze = Math.min(grenze, a.getBoundingClientRect().right); break; }
    }
    return r.right + 38 > grenze;
  }
  function platz() {
    ziele.forEach(function (z) { z.el.classList.remove("tp-innen"); });
    ziele.forEach(function (z) { if (innenNoetig(z)) { z.el.classList.add("tp-innen"); } });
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
    '<div class="tp-n-innen">' + '<div class="tp-n-kopf"><span class="tp-n-titel">Anmerkung</span><span class="tp-n-stand">' +
      '<button type="button" data-s="" title="' + NAMEN[""] + '"><i></i></button>' +
      '<button type="button" data-s="ok" title="' + NAMEN.ok + '">' + ZEICHEN.ok.replace(' class="tp-zeichen"', "") + '</button>' +
      '<button type="button" data-s="welle" title="' + NAMEN.welle + '">' + ZEICHEN.welle.replace(' class="tp-zeichen"', "") + '</button>' +
      '<button type="button" data-s="x" title="' + NAMEN.x + '">' + ZEICHEN.x.replace(' class="tp-zeichen"', "") + '</button>' +
    '</span><button type="button" class="tp-n-zu" title="Schließen (Esc)" aria-label="Schließen">×</button></div>' +
    '<div class="tp-n-feld" contenteditable="true" spellcheck="true" data-leer="Anmerkung zum ganzen Text …"></div>' +
    '<div class="tp-n-stellen"></div>' +
    '<div class="tp-n-werkzeug">' +
      '<button type="button" class="tp-n-fett" title="Fett (Strg+B)" aria-label="Fett">B</button>' +
      '<span class="tp-n-trenn"></span><span class="tp-n-wort">Neue Stelle:</span>' +
      FARBEN.map(function (f) { return '<button type="button" data-farbe="' + f.id + '" title="Farbe für die nächste markierte Stelle: ' + f.id + '" aria-label="Farbe für neue Stellen ' + f.id + '"><i></i></button>'; }).join("") +
    '</div></div>';
  document.body.appendChild(notiz);
  var feld = notiz.querySelector(".tp-n-feld");
  var fettKnopf = notiz.querySelector(".tp-n-fett");
  var offen = null;

  // Was im Feld erlaubt ist: Text, Zeilenumbrüche und fett – sonst nichts. (Farben gab es früher in der
  // Anmerkung selbst; seit 06.12.2026 wird stattdessen die Textstelle im Seitentext eingefärbt – alte
  // Farben fallen hier einfach weg, der Text bleibt.)
  function saeubern(wurzel) {
    var doc = wurzel.ownerDocument || document;
    Array.prototype.slice.call(wurzel.childNodes).forEach(function (n) {
      if (n.nodeType === 3) { return; }
      if (n.nodeType !== 1) { n.parentNode.removeChild(n); return; }
      saeubern(n);
      var tag = n.tagName, fett = tag === "B" || tag === "STRONG" || /^(bold|[6-9]00)$/.test(n.style && n.style.fontWeight || "");
      if (tag === "BR") { return; }
      if (tag === "DIV" || tag === "P") { while (n.attributes.length) { n.removeAttribute(n.attributes[0].name); } return; }
      if (fett) {
        var b = n;
        if (tag !== "B") { b = doc.createElement("b"); while (n.firstChild) { b.appendChild(n.firstChild); } n.parentNode.replaceChild(b, n); }
        while (b.attributes.length) { b.removeAttribute(b.attributes[0].name); }
        return;
      }
      // alles andere: Hülle weg, Inhalt bleibt
      while (n.firstChild) { n.parentNode.insertBefore(n.firstChild, n); }
      n.parentNode.removeChild(n);
    });
  }
  function sauberesHtml(html) {
    var d = INERT.createElement("div");
    d.innerHTML = html || "";
    saeubern(d);
    return d.innerHTML;
  }

  /* ------------------------------------------------------------------ Textstellen
     Markiert man im Text eine Stelle und drückt dann lange auf den Knopf (oder markiert sie, während die
     Anmerkung offen ist), gehört die Anmerkung genau zu dieser Stelle. Sie wird im Text eingefärbt. */
  var stellFarbe = "gelb", hlOk = !!(window.CSS && CSS.highlights && window.Highlight);
  // bei Fragen gilt die ganze Frage samt Antwort
  function stellWurzel(z) { return z.el.tagName === "SUMMARY" && z.el.parentNode ? z.el.parentNode : z.el; }
  function textKnoten(wurzel) {
    var w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT, null), out = [], n;
    while ((n = w.nextNode())) { if (!(n.parentNode && n.parentNode.closest && n.parentNode.closest(".tp-knopf"))) { out.push(n); } }
    return out;
  }
  function versatz(wurzel, knoten, off) {
    var r = document.createRange(), n = 0;
    r.setStart(wurzel, 0);
    r.setEnd(knoten, off);
    textKnoten(wurzel).forEach(function (t) {
      if (!r.intersectsNode(t)) { return; }
      n += t === r.endContainer ? r.endOffset : t.data.length;
    });
    return n;
  }
  function bereichAus(wurzel, a, e) {
    var nodes = textKnoten(wurzel), pos = 0, r = document.createRange(), start = false;
    for (var i = 0; i < nodes.length; i++) {
      var len = nodes[i].data.length;
      if (!start && a < pos + len) { r.setStart(nodes[i], a - pos); start = true; }
      if (start && e <= pos + len) { r.setEnd(nodes[i], e - pos); return r; }
      pos += len;
    }
    return null;
  }
  function bereichFuer(z, t) {
    var w = stellWurzel(z), r = bereichAus(w, t.a, t.e);
    if (r && r.toString() === t.txt) { return r; }
    // verschoben (z. B. durch ein anderes Leerzeichen): den markierten Text selbst suchen
    var ganz = textKnoten(w).map(function (n) { return n.data; }).join(""), i = ganz.indexOf(t.txt);
    return i < 0 ? null : bereichAus(w, i, i + t.txt.length);
  }
  function stellenZeigen() {
    if (!hlOk) { return; }
    var mengen = {};
    FARBEN.forEach(function (f) { mengen["tp-" + f.id] = []; mengen["tp-" + f.id + "-an"] = []; });
    ziele.forEach(function (z) {
      var e = holen(z.key), an = offen && offen.key === z.key;
      e.st.forEach(function (t) {
        var r = bereichFuer(z, t);
        if (r) { mengen["tp-" + t.f + (an ? "-an" : "")].push(r); }
      });
    });
    Object.keys(mengen).forEach(function (name) {
      if (!mengen[name].length) { CSS.highlights.delete(name); return; }
      var h = new Highlight();
      mengen[name].forEach(function (r) { h.add(r); });
      if (/-an$/.test(name)) { h.priority = 1; }
      CSS.highlights.set(name, h);
    });
  }
  // die aktuelle Auswahl, wenn sie ganz im Text dieses Knopfs liegt
  function auswahlIn(z) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) { return null; }
    var r = sel.getRangeAt(0), w = stellWurzel(z);
    if (!w.contains(r.startContainer) || !w.contains(r.endContainer) || notiz.contains(r.startContainer)) { return null; }
    return r.toString().trim() ? r.cloneRange() : null;
  }
  // eine neue Stelle (in der Farbe für neue Stellen) – oder, ist genau diese Stelle schon da, zu ihr
  function stelleSetzen(z, r) {
    var w = stellWurzel(z), txt = r.toString();
    var a = versatz(w, r.startContainer, r.startOffset), e = versatz(w, r.endContainer, r.endOffset);
    var vorne = txt.length - txt.replace(/^\s+/, "").length, hinten = txt.length - txt.replace(/\s+$/, "").length;
    a += vorne; e -= hinten; txt = txt.trim();
    if (!txt || e <= a) { return; }
    if (txt.length > 600) { toast("Die Textstelle ist zu lang – bitte höchstens ein paar Sätze markieren."); return; }
    var en = holen(z.key), i = -1;
    en.st.forEach(function (t, j) { if (t.a === a && t.e === e) { i = j; } });
    if (i < 0) {
      if (en.st.length >= 50) { toast("Mehr als 50 Stellen gehen nicht."); return; }
      en.st.push({ a: a, e: e, txt: txt, f: stellFarbe, n: "" });
      i = en.st.length - 1;
      setzen(z.key, en);
      alleGleichen(z.key);
    }
    var sel = window.getSelection();
    if (sel) { sel.removeAllRanges(); }
    stellenZeigen();
    if (offen === z) {
      stelleAnzeigen();
      var f = notiz.querySelector('.tp-n-st[data-i="' + i + '"] .tp-n-st-feld'), liste = notiz.querySelector(".tp-n-innen");
      notizPlatz();
      if (f) {
        f.focus({ preventScroll: true });
        // nur die Liste im Fenster zur Stelle rollen – nie die Seite (sonst wäre der Text weg)
        var box = f.closest(".tp-n-st");
        if (box && liste) { liste.scrollTop = Math.max(0, box.offsetTop - liste.offsetTop - 4); }
      }
    }
  }
  function stelleAnzeigen() {
    if (!offen) { return; }
    var e = holen(offen.key), box = notiz.querySelector(".tp-n-stellen");
    if (!e.st.length) {
      box.innerHTML = '<p class="tp-n-tipp">Tipp: Markiere im Text eine Stelle, um die es geht – sie wird eingefärbt und bekommt hier eine eigene Anmerkung. Mehrere Stellen gehen auch.</p>';
    } else {
      box.innerHTML = e.st.map(function (t, i) {
        return '<div class="tp-n-st" data-i="' + i + '" data-farbe="' + t.f + '">' +
          '<div class="tp-n-st-kopf"><button type="button" class="tp-n-st-farbe" title="Farbe dieser Stelle wechseln" aria-label="Farbe dieser Stelle wechseln"><i></i></button>' +
          '<q>' + esc(t.txt.length > 110 ? t.txt.slice(0, 110) + " …" : t.txt) + '</q>' +
          '<button type="button" class="tp-n-st-weg" title="Diese Stelle entfernen" aria-label="Diese Stelle entfernen">×</button></div>' +
          '<div class="tp-n-st-feld" contenteditable="true" spellcheck="true" data-leer="Anmerkung zu dieser Stelle …">' + sauberesHtml(t.n) + '</div></div>';
      }).join("");
    }
    notiz.querySelectorAll(".tp-n-werkzeug [data-farbe]").forEach(function (b) { b.classList.toggle("an", b.getAttribute("data-farbe") === stellFarbe); });
  }
  // die Anmerkung zu einer Stelle speichern (aus ihrem Feld)
  function stellNotizSpeichern(fe) {
    if (!offen || !fe) { return; }
    var box = fe.closest(".tp-n-st"), i = box ? +box.getAttribute("data-i") : -1;
    var en = holen(offen.key);
    if (!en.st[i]) { return; }
    saeubern(fe);
    if (!nurText(fe.innerHTML)) { fe.innerHTML = ""; }
    en.st[i].n = fe.innerHTML;
    setzen(offen.key, en);
    alleGleichen(offen.key);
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
  // Freier Bereich des Bildschirms: unter der Kopfleiste, über der Prüf-Leiste unten
  function bereichOben() {
    var t = document.querySelector(".topbar");
    if (!t) { return 0; }
    var pos = window.getComputedStyle(t).position, r = t.getBoundingClientRect();
    return (pos === "fixed" || pos === "sticky") && r.bottom > 0 ? r.bottom : 0;
  }
  function bereichUnten() {
    var l = typeof leiste !== "undefined" && leiste ? leiste.getBoundingClientRect() : null;
    return l && l.height ? l.top : window.innerHeight;
  }
  // Das Fenster steht neben, unter oder über dem ganzen Text – nie auf ihm (sonst kann man die Stelle
  // nicht markieren). Es ist am Bildschirm festgemacht und wandert beim Scrollen mit dem Text mit.
  function notizPlatz() {
    if (!offen) { return; }
    var vw = document.documentElement.clientWidth;
    var k = offen.knopf.getBoundingClientRect(), t = stellWurzel(offen).getBoundingClientRect();
    var oben = bereichOben() + 8, unten = bereichUnten() - 8;
    // nie höher als der freie Platz – dann rollt das Fenster innen
    var innen = notiz.querySelector(".tp-n-innen");
    if (innen) { innen.style.maxHeight = Math.max(140, unten - oben - 16) + "px"; }
    var w = notiz.offsetWidth, h = notiz.offsetHeight;
    var tt = Math.max(t.top, oben), tb = Math.min(t.bottom, unten);       // sichtbarer Teil des Texts
    var x = Math.max(8, Math.min(vw - 8 - w, k.right + 10 - w)), y, art;
    if (tb + 12 + h <= unten) { y = tb + 12; art = "unten"; }                       // unter dem Text
    else if (tt - 12 - h >= oben) { y = tt - 12 - h; art = "oben"; }                // über dem Text
    else if (vw - t.right - 20 >= w) { x = t.right + 12; y = Math.max(oben, Math.min(unten - h, k.top - 16)); art = "seite"; }   // rechts daneben
    else if (t.left - 20 >= w) { x = t.left - 12 - w; y = Math.max(oben, Math.min(unten - h, k.top - 16)); art = "seite"; }    // links daneben
    else { y = Math.max(oben, unten - h); art = "unten-bild"; }                     // geht nicht anders: unten im Bild
    notiz.classList.toggle("unten", art === "unten");
    notiz.classList.toggle("oben", art === "oben");
    notiz.classList.toggle("ohne-pfeil", art === "seite" || art === "unten-bild");
    notiz.style.left = Math.round(x) + "px";
    notiz.style.top = Math.round(y) + "px";
    notiz.style.setProperty("--pfeil", Math.max(14, Math.min(w - 14, k.left + k.width / 2 - x)) + "px");
  }
  // Beim Öffnen: passt das Fenster nirgends neben den Text, die Seite so scrollen, dass Text und Fenster
  // zusammen zu sehen sind (nicht auf der Scroll-Bühne der Idee-Seite – dort hängt alles am Scrollen)
  function notizEinpassen() {
    if (!offen || offen.el.closest("#sx")) { return; }
    var t = stellWurzel(offen).getBoundingClientRect(), h = notiz.offsetHeight, w = notiz.offsetWidth;
    var vw = document.documentElement.clientWidth, oben = bereichOben() + 8, unten = bereichUnten() - 8;
    var passt = t.bottom + 12 + h <= unten || t.top - 12 - h >= oben || vw - t.right - 20 >= w || t.left - 20 >= w;
    if (passt) { return; }
    var noetig = Math.min(t.height, unten - oben - h - 24);
    if (noetig <= 0) { return; }
    // so scrollen, dass der Text oben anfängt und das Fenster darunter Platz hat
    window.scrollBy({ top: t.top - oben, behavior: "instant" });
  }
  var platzUhr = 0;
  window.addEventListener("scroll", function () {
    if (!offen || platzUhr) { return; }
    platzUhr = window.requestAnimationFrame(function () { platzUhr = 0; notizPlatz(); });
  }, { passive: true });
  function notizOeffnen(z) {
    if (offen && offen !== z) { notizSchliessen(); }
    offen = z;
    feld.innerHTML = sauberesHtml(holen(z.key).n);
    notiz.querySelector(".tp-n-titel").textContent = "Anmerkung";
    // war beim Drücken im Text eine Stelle markiert: die Anmerkung gehört zu ihr
    if (z._vor) { var vor = z._vor; z._vor = null; stelleSetzen(z, vor); }
    notiz.hidden = false;
    notizStand();
    stelleAnzeigen();
    stellenZeigen();
    notizEinpassen();
    notizPlatz();
    feld.focus({ preventScroll: true });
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
    stellenZeigen();
    if (notiz.contains(document.activeElement)) { k.focus({ preventScroll: true }); }
  }

  // das Schreibfeld, in dem man zuletzt war (Anmerkung zum ganzen Text oder zu einer Stelle)
  var aktivFeld = null;
  notiz.addEventListener("focusin", function (e) { if (e.target.isContentEditable) { aktivFeld = e.target; fettZeigen(); } });
  function zielFeld() { return aktivFeld && notiz.contains(aktivFeld) ? aktivFeld : feld; }
  function feldSpeichern(fe) { if (fe === feld) { notizSpeichern(); } else { stellNotizSpeichern(fe); } }
  function befehl(name, wert, mitCss) {
    var fe = zielFeld();
    fe.focus({ preventScroll: true });
    try { document.execCommand("styleWithCSS", false, !!mitCss); } catch (e) { /* egal */ }
    try { document.execCommand(name, false, wert); } catch (e) { /* egal */ }
    feldSpeichern(fe);
    notizPlatz();
    fettZeigen();
  }
  function auswahlImFeld() {
    var sel = window.getSelection();
    if (!sel.rangeCount) { return false; }
    var n = sel.getRangeAt(0).commonAncestorContainer;
    var el = n.nodeType === 1 ? n : n.parentElement;
    return !!(el && notiz.contains(el) && el.closest("[contenteditable='true']"));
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
    if (b.hasAttribute("data-s")) { standSetzen(offen, b.getAttribute("data-s")); zielFeld().focus({ preventScroll: true }); return; }
    if (b === fettKnopf) { befehl("bold", null, false); return; }
    var box = b.closest(".tp-n-st");
    if (box) {                                         // eine Stelle: Farbe wechseln oder entfernen
      var i = +box.getAttribute("data-i"), en = holen(offen.key);
      if (!en.st[i]) { return; }
      if (b.classList.contains("tp-n-st-weg")) {
        var hatText = nurText(en.st[i].n);
        if (hatText && !window.confirm("Diese Stelle samt ihrer Anmerkung entfernen?")) { return; }
        en.st.splice(i, 1);
      } else if (b.classList.contains("tp-n-st-farbe")) {
        var j = FARBEN.map(function (f) { return f.id; }).indexOf(en.st[i].f);
        en.st[i].f = FARBEN[(j + 1) % FARBEN.length].id;
      }
      setzen(offen.key, en);
      alleGleichen(offen.key);
      stellenZeigen();
      stelleAnzeigen();
      notizPlatz();
      return;
    }
    var f = FARBEN.filter(function (x) { return x.id === b.getAttribute("data-farbe"); })[0];
    if (f) {                                           // Farbe für die nächste Stelle
      stellFarbe = f.id;
      stelleAnzeigen();
      zielFeld().focus({ preventScroll: true });
    }
  });
  // Stelle markiert, während die Anmerkung offen ist: sie kommt als neue Stelle dazu
  var auswahlUhr = 0;
  function auswahlPruefen() {
    if (!offen) { return; }
    var r = auswahlIn(offen);
    if (r) { stelleSetzen(offen, r); }
  }
  document.addEventListener("pointerup", function () { if (offen) { window.setTimeout(auswahlPruefen, 0); } });
  document.addEventListener("keyup", function (e) { if (offen && e.shiftKey) { auswahlPruefen(); } });
  document.addEventListener("selectionchange", function () {          // am Handy (Auswahl mit den Griffen)
    if (!offen) { return; }
    window.clearTimeout(auswahlUhr);
    auswahlUhr = window.setTimeout(auswahlPruefen, 1200);
  });
  // Schreiben: in allen Feldern des Fensters (ganzer Text und jede Stelle)
  notiz.addEventListener("input", function (e) {
    if (!e.target.isContentEditable) { return; }
    feldSpeichern(e.target);
    notizPlatz();
  });
  notiz.addEventListener("keyup", function (e) { if (e.target.isContentEditable) { fettZeigen(); } });
  notiz.addEventListener("mouseup", function (e) { if (e.target.isContentEditable) { fettZeigen(); } });
  document.addEventListener("selectionchange", function () { if (offen) { fettZeigen(); } });
  // Einfügen nur als reiner Text (keine fremden Formate)
  notiz.addEventListener("paste", function (e) {
    if (!e.target.closest || !e.target.closest("[contenteditable='true']")) { return; }
    var t = (e.clipboardData || window.clipboardData);
    if (!t) { return; }
    e.preventDefault();
    var text = t.getData("text/plain") || "";
    try { document.execCommand("insertText", false, text); } catch (er) { /* egal */ }
  });
  notiz.addEventListener("keydown", function (e) {
    if (!e.target.isContentEditable) { return; }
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
    if (stellWurzel(offen).contains(e.target)) { return; }   // im eigenen Text darf man eine Stelle markieren
    notizSchliessen();
  }, true);

  /* ------------------------------------------------------------------ Alte Farben aus Anmerkungen entfernen
     (früher konnte man in der Anmerkung selbst einfärben; jetzt wird die Textstelle eingefärbt).
     Nur die Farbe fällt weg – Text, Fett, Zeichen und Datum bleiben. Gilt für alle drei Seiten. */
  (function farbenRaus() {
    var a = lesen(), geaendert = false;
    Object.keys(a).forEach(function (p) {
      var karte = a[p];
      if (!karte || typeof karte !== "object") { return; }
      Object.keys(karte).forEach(function (k) {
        var v = karte[k];
        if (v && typeof v === "object" && typeof v.n === "string" && /data-farbe|background-color/i.test(v.n)) {
          var neu = sauberesHtml(v.n);
          v.n = nurText(neu) ? neu : "";
          geaendert = true;
        }
      });
    });
    if (geaendert) { try { localStorage.setItem(SPEICHER, JSON.stringify(a)); } catch (e) { /* egal */ } neuLesen(); ziele.forEach(zeigen); }
  })();
  stellenZeigen();

  /* ------------------------------------------------------------------ Leiste */
  var leiste = document.createElement("div");
  leiste.className = "tp-leiste";
  leiste.innerHTML = '<span class="tp-stand"><span class="tp-name">Textprüfung: </span><span class="tp-zahl"></span></span>' +
    '<button type="button" class="tp-prozent" aria-describedby="tp-pinfo" aria-label="Fortschritt auf allen drei Seiten"><span class="tp-balken"><i></i></span><b>–</b></button>' +
    '<button type="button" class="tp-weiter">Nächster ↓</button>' +
    '<button type="button" class="tp-daten" aria-haspopup="menu" aria-expanded="false" title="Exportieren, Importieren, Vergleichen …">Daten ▾</button>' +
    '<button type="button" class="tp-aus" title="Prüfmodus ausschalten (wieder an mit ?pruefen)">Beenden</button>';
  document.body.appendChild(leiste);
  var pinfo = document.createElement("div");
  pinfo.className = "tp-pinfo";
  pinfo.id = "tp-pinfo";
  pinfo.setAttribute("role", "tooltip");
  pinfo.hidden = true;
  document.body.appendChild(pinfo);
  var menue = document.createElement("div");
  menue.className = "tp-menue";
  menue.setAttribute("role", "menu");
  menue.hidden = true;
  menue.innerHTML =
    '<button type="button" role="menuitem" data-m="export">Exportieren <small>als JSON-Datei</small></button>' +
    '<button type="button" role="menuitem" data-m="import">Importieren … <small>ersetzt deine Markierungen</small></button>' +
    '<button type="button" role="menuitem" data-m="vergleich">Vergleichen … <small>mit einer exportierten Datei</small></button>' +
    '<hr>' +
    '<button type="button" role="menuitemcheckbox" data-m="prozent" aria-checked="true"><span class="tp-haekchen"></span>Fortschritt in % anzeigen</button>' +
    '<button type="button" role="menuitem" data-m="null">Diese Seite zurücksetzen <small>alle Markierungen hier löschen</small></button>' +
    '<button type="button" role="menuitem" data-m="aus">Prüfmodus beenden <small>wieder an mit ?pruefen in der Adresse</small></button>';
  document.body.appendChild(menue);
  var toastEl = document.createElement("div");
  toastEl.className = "tp-toast";
  toastEl.setAttribute("role", "status");
  document.body.appendChild(toastEl);
  var toastUhr = 0;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("an");
    window.clearTimeout(toastUhr);
    toastUhr = window.setTimeout(function () { toastEl.classList.remove("an"); }, 2800);
  }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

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
    prozentZeigen();
    stellenZeigen();
  }

  /* ------------------------------------------------------------------ Welche Texte es gibt (für Fortschritt und Vergleich)
     „mude-textpruefung-namen“: je Seite die Texte (Schlüssel → Anfang des Texts). Beim Besuch einer
     Seite wird ihre Liste erneuert; Seiten, die man auf diesem Gerät noch nicht offen hatte, werden
     einmal im Hintergrund geladen und durchsucht. */
  function namenLesen() { try { var v = JSON.parse(localStorage.getItem(NAMEN_SPEICHER)); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
  function namenSchreiben(idx) { try { localStorage.setItem(NAMEN_SPEICHER, JSON.stringify(idx)); } catch (e) { /* egal */ } }
  var index = (function () {
    var idx = namenLesen(), m = {};
    eindeutig().forEach(function (z) { m[z.key] = z.name.slice(0, 90); });
    idx[seite] = { d: heute(), quelle: "besucht", namen: m };
    namenSchreiben(idx);
    return idx;
  })();
  SEITEN.forEach(function (sp) {
    if (sp[0] === seite || (index[sp[0]] && index[sp[0]].namen) || !window.fetch || !window.DOMParser) { return; }
    fetch(sp[0], { credentials: "same-origin" }).then(function (r) { return r.ok ? r.text() : null; }).then(function (html) {
      if (!html) { return; }
      var doc = new DOMParser().parseFromString(html, "text/html"), m = {};
      zieleSuchen(doc.querySelector("main") || doc.body).forEach(function (z) { if (!m[z.key]) { m[z.key] = z.name.slice(0, 90); } });
      var idx = namenLesen();
      if (idx[sp[0]] && idx[sp[0]].quelle === "besucht") { index = idx; return; }
      idx[sp[0]] = { d: heute(), quelle: "geladen", namen: m };
      namenSchreiben(idx);
      index = idx;
      prozentZeigen();
    }).catch(function () { /* offline – dann eben ohne diese Seite */ });
  });

  /* ------------------------------------------------------------------ Fortschritt in Prozent (alle drei Seiten) */
  function prozentAn() { try { return localStorage.getItem(PROZENT_SCHALTER) !== "0"; } catch (e) { return true; } }
  function fortschritt() {
    var aus = { gesamt: 0, fertig: 0, seiten: [] };
    SEITEN.forEach(function (sp) {
      var e = index[sp[0]], karte = alle[sp[0]] || {};
      if (!e || !e.namen) { aus.seiten.push({ datei: sp[0], name: sp[1], unbekannt: true }); return; }
      var keys = Object.keys(e.namen), f = keys.filter(function (k) { return holenAus(karte, k).s; }).length;
      aus.seiten.push({ datei: sp[0], name: sp[1], fertig: f, gesamt: keys.length });
      aus.gesamt += keys.length; aus.fertig += f;
    });
    return aus;
  }
  function pz(f, g) { return g ? Math.floor(f / g * 100) : 0; }
  var pKnopf = leiste.querySelector(".tp-prozent");
  function prozentZeigen() {
    var an = prozentAn();
    pKnopf.hidden = !an;
    var mi = menue.querySelector('[data-m="prozent"]');
    if (mi) { mi.setAttribute("aria-checked", an ? "true" : "false"); }
    if (!an) { pinfo.hidden = true; return; }
    var f = fortschritt(), p = pz(f.fertig, f.gesamt);
    pKnopf.querySelector("b").textContent = p + " %";
    pKnopf.querySelector("i").style.width = p + "%";
    pinfo.innerHTML = '<p class="tp-pi-kopf">Geschafft: <b>' + p + ' %</b><br><small>' + f.fertig + ' von ' + f.gesamt + ' Texten angeschaut (Haken, Welle oder X)</small>' +
      '<span class="tp-pi-zaehler">Diese Seite: ' + leiste.querySelector(".tp-zahl").innerHTML + '</span></p>' +
      f.seiten.map(function (s) {
        if (s.unbekannt) { return '<p class="tp-pi-zeile"><span>' + esc(s.name) + '</span><small>wird noch geladen …</small></p>'; }
        var q = pz(s.fertig, s.gesamt);
        return '<p class="tp-pi-zeile' + (s.datei === seite ? " hier" : "") + '"><span>' + esc(s.name) + (s.datei === seite ? " <small>(hier)</small>" : "") + '</span>' +
          '<span class="tp-balken"><i style="width:' + q + '%"></i></span><b>' + q + ' %</b><small>' + s.fertig + '/' + s.gesamt + '</small></p>';
      }).join("");
  }
  function pinfoZeigen(an) {
    if (!prozentAn()) { an = false; }
    pinfo.hidden = !an;
    if (an) {
      var r = pKnopf.getBoundingClientRect();
      pinfo.style.right = Math.max(8, document.documentElement.clientWidth - r.right) + "px";
      pinfo.style.bottom = (window.innerHeight - r.top + 10) + "px";
    }
  }
  pKnopf.addEventListener("mouseenter", function () { pinfoZeigen(true); });
  pKnopf.addEventListener("mouseleave", function () { pinfoZeigen(false); });
  pKnopf.addEventListener("focus", function () { pinfoZeigen(true); });
  pKnopf.addEventListener("blur", function () { pinfoZeigen(false); });
  pKnopf.addEventListener("click", function () { pinfoZeigen(pinfo.hidden); });   // am Handy: antippen
  zaehlen();

  // „Nächster“: der Reihe nach (so wie die Texte auf der Seite stehen) zum nächsten grauen Text – auch
  // wenn er in einer zugeklappten Frage steckt (z. B. die Team-Karten): die wird dann aufgeklappt.
  function aufklappen(el) {
    var kette = [], start = el.tagName === "SUMMARY" ? el.parentElement && el.parentElement.parentElement : el.parentElement;
    var d = start ? start.closest("details") : null;
    while (d) { if (!d.open) { kette.unshift(d); } d = d.parentElement ? d.parentElement.closest("details") : null; }
    kette.forEach(function (dd) {                     // von außen nach innen
      var s = dd.querySelector(":scope > summary");
      if (s) { s.click(); } else { dd.open = true; }  // über den Klick, damit js/qa.js sauber aufklappt (und offen lässt)
    });
    return kette.length > 0;
  }
  function erreichbar(el) { return el.getClientRects().length > 0 || !!(el.closest("details:not([open])")); }
  function inReihe() {
    var gesehen = {};
    return ziele.slice().sort(function (a, b) { return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; })
      .filter(function (z) { if (gesehen[z.key]) { return false; } gesehen[z.key] = 1; return true; });
  }
  var letzterSprung = null;
  function hinZu(z) {
    ziele.forEach(function (y) { y.el.classList.remove("tp-jetzt"); });
    var warte = aufklappen(z.el) ? 360 : 0;
    letzterSprung = z;
    window.setTimeout(function () {
      z.el.classList.add("tp-jetzt");
      // Idee-Seite: auf der Scroll-Bühne steht ein Text nur bei einer bestimmten Scrollposition fertig da
      var y = window.MUDE_SX && window.MUDE_SX.an && window.MUDE_SX.an() ? window.MUDE_SX.yFuer(z.el) : null;
      if (typeof y === "number") { window.scrollTo({ top: y, behavior: "smooth" }); }
      else { inDieMitte(z.el); }
      platz();
    }, warte);
  }
  // mittig in den freien Bereich (unter der Kopfleiste, über der Prüf-Leiste) – lange Texte oben anfangen
  function inDieMitte(el) {
    var r = el.getBoundingClientRect(), oben = bereichOben() + 12, unten = bereichUnten() - 12, frei = unten - oben;
    var ziel = r.height < frei ? oben + (frei - r.height) / 2 : oben;
    window.scrollTo({ top: Math.max(0, window.scrollY + r.top - ziel), behavior: "smooth" });
  }
  leiste.querySelector(".tp-weiter").addEventListener("click", function () {
    var reihe = inReihe(), offenListe = reihe.filter(function (z) { return !holen(z.key).s && erreichbar(z.el); });
    if (!offenListe.length) { toast(reihe.length ? "Auf dieser Seite ist alles angeschaut. ✓" : "Hier gibt es nichts zu prüfen."); return; }
    // der nächste nach dem zuletzt angesprungenen (am Ende wieder von vorn)
    var ab = letzterSprung ? reihe.indexOf(letzterSprung) : -1;
    var n = offenListe.filter(function (z) { return reihe.indexOf(z) > ab; })[0] || offenListe[0];
    hinZu(n);
    toast(offenListe.length === 1 ? "Das ist der letzte offene Text auf dieser Seite." : "Noch " + offenListe.length + " offen auf dieser Seite");
  });
  leiste.querySelector(".tp-aus").addEventListener("click", function () {
    try { localStorage.setItem(SCHALTER, "0"); } catch (e) { /* egal */ }
    window.location.href = window.location.pathname;
  });

  /* ------------------------------------------------------------------ Menü „Daten“ */
  var datenKnopf = leiste.querySelector(".tp-daten");
  function menueZeigen(an) {
    menue.hidden = !an;
    datenKnopf.setAttribute("aria-expanded", an ? "true" : "false");
    if (an) {
      pinfoZeigen(false);
      var r = datenKnopf.getBoundingClientRect();
      menue.style.right = Math.max(8, document.documentElement.clientWidth - r.right) + "px";
      menue.style.bottom = (window.innerHeight - r.top + 10) + "px";
      var erster = menue.querySelector("button");
      if (erster) { erster.focus(); }
    }
  }
  datenKnopf.addEventListener("click", function () { menueZeigen(menue.hidden); });
  document.addEventListener("pointerdown", function (e) {
    if (!menue.hidden && !menue.contains(e.target) && !datenKnopf.contains(e.target)) { menueZeigen(false); }
    if (!pinfo.hidden && !pKnopf.contains(e.target)) { pinfoZeigen(false); }
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menue.hidden) { menueZeigen(false); datenKnopf.focus(); } });
  menue.addEventListener("click", function (e) {
    var b = e.target.closest("[data-m]");
    if (!b) { return; }
    var m = b.getAttribute("data-m");
    if (m === "prozent") {
      try { localStorage.setItem(PROZENT_SCHALTER, prozentAn() ? "0" : "1"); } catch (er) { /* egal */ }
      prozentZeigen();
      return;
    }
    menueZeigen(false);
    if (m === "aus") { leiste.querySelector(".tp-aus").click(); return; }
    if (m === "export") { exportieren(); }
    else if (m === "import") { dateiWaehlen(importFragen); }
    else if (m === "vergleich") { dateiWaehlen(vergleichOeffnen); }
    else if (m === "null") {
      if (!window.confirm("Alle Markierungen UND Anmerkungen auf DIESER Seite entfernen?")) { return; }
      notizSchliessen();
      neuLesen();
      Object.keys(haken).forEach(function (k) { delete haken[k]; });
      speichern();
      ziele.forEach(zeigen);
      zaehlen();
    }
  });

  /* ------------------------------------------------------------------ Exportieren */
  function zaehleDaten(m) {
    var n = { mark: 0, notiz: 0 };
    Object.keys(m || {}).forEach(function (p) {
      Object.keys(m[p] || {}).forEach(function (k) { var e = holenAus(m[p], k); if (e.s) { n.mark++; } if (hatNotiz(e)) { n.notiz++; } });
    });
    return n;
  }
  function exportieren() {
    neuLesen();
    var daten = { art: "mude-textpruefung", version: 2, exportiert: new Date().toISOString(),
      hinweis: "Textprüfung von MUDE (Die Idee, Für Creator, Info). Importieren oder Vergleichen über „Daten“ in der Leiste unten rechts.",
      markierungen: alle, namen: namenLesen() };
    var blob = new Blob([JSON.stringify(daten, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mude-textpruefung-" + heute() + ".json";
    document.body.appendChild(a);
    a.click();
    window.setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    var n = zaehleDaten(alle);
    toast("Exportiert: " + n.mark + " Markierungen, " + n.notiz + " Anmerkungen");
  }

  /* ------------------------------------------------------------------ Datei lesen (für Import und Vergleich) */
  function dateiWaehlen(dann) {
    var inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json,application/json";
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      if (!f) { return; }
      var r = new FileReader();
      r.onload = function () {
        var d = dateiPruefen(String(r.result || ""));
        if (!d) { toast("Diese Datei ist keine Textprüfung (JSON aus „Exportieren“)."); return; }
        d.dateiname = f.name;
        dann(d);
      };
      r.onerror = function () { toast("Die Datei konnte nicht gelesen werden."); };
      r.readAsText(f);
    });
    inp.click();
  }
  // nur, was die Textprüfung selbst schreibt, wird übernommen (Anmerkungen werden gesäubert)
  function dateiPruefen(text) {
    var d;
    try { d = JSON.parse(text); } catch (e) { return null; }
    if (!d || typeof d !== "object" || Array.isArray(d)) { return null; }
    var m = d.art === "mude-textpruefung" ? d.markierungen : d;     // auch der reine Speicherinhalt geht
    if (!m || typeof m !== "object" || Array.isArray(m)) { return null; }
    var sauber = {}, ok = false;
    Object.keys(m).forEach(function (p) {
      var karte = m[p];
      if (!karte || typeof karte !== "object" || Array.isArray(karte) || !/^[\w.-]{1,80}$/.test(p)) { return; }
      sauber[p] = {};
      ok = true;
      Object.keys(karte).forEach(function (k) {
        if (!/^[0-9a-z]{1,16}-\d{1,7}$/.test(k)) { return; }
        var v = karte[k];
        if (typeof v === "string") { if (/^\d{4}-\d{2}-\d{2}/.test(v)) { sauber[p][k] = v.slice(0, 10); } return; }
        if (!v || typeof v !== "object") { return; }
        var s = REIHE.indexOf(v.s) > 0 ? v.s : "", n = typeof v.n === "string" ? sauberesHtml(v.n.slice(0, 20000)) : "";
        if (!nurText(n)) { n = ""; }
        var st = stellenVon(v).slice(0, 50).map(function (t) {
          var tn = sauberesHtml(String(t.n || "").slice(0, 20000));
          return { a: t.a, e: t.e, txt: t.txt, f: t.f, n: nurText(tn) ? tn : "" };
        });
        if (s || n || st.length) {
          sauber[p][k] = { s: s, n: n, d: typeof v.d === "string" ? v.d.slice(0, 10) : heute() };
          if (st.length) { sauber[p][k].st = st; }
        }
      });
    });
    if (!ok) { return null; }
    umziehen(sauber);                                 // alte Datei: geänderte Texte auf die neue Fassung
    var namen = {};
    if (d.namen && typeof d.namen === "object") {
      Object.keys(d.namen).forEach(function (p) {
        var e = d.namen[p];
        if (!e || typeof e !== "object" || !e.namen || typeof e.namen !== "object" || !/^[\w.-]{1,80}$/.test(p)) { return; }
        var m2 = {};
        Object.keys(e.namen).forEach(function (k) { if (typeof e.namen[k] === "string" && /^[0-9a-z]{1,16}-\d{1,7}$/.test(k)) { m2[k] = e.namen[k].slice(0, 90); } });
        namen[p] = { d: typeof e.d === "string" ? e.d.slice(0, 10) : "", quelle: "datei", namen: m2 };
      });
    }
    return { markierungen: sauber, namen: namen, exportiert: typeof d.exportiert === "string" ? d.exportiert.slice(0, 30) : "" };
  }
  function datumText(iso) {
    var t = Date.parse(iso || "");
    return isNaN(t) ? "" : new Date(t).toLocaleString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  /* ------------------------------------------------------------------ Fenster für Import und Vergleich */
  var dialog = document.createElement("dialog");
  dialog.className = "tp-dialog";
  document.body.appendChild(dialog);
  function dialogOeffnen(html) {
    notizSchliessen();
    dialog.innerHTML = html;
    if (!dialog.open) { if (dialog.showModal) { dialog.showModal(); } else { dialog.setAttribute("open", ""); } }
  }
  function dialogZu() { if (dialog.close) { dialog.close(); } else { dialog.removeAttribute("open"); } }
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) { dialogZu(); return; }        // Klick neben das Fenster
    if (e.target.closest("[data-zu]")) { dialogZu(); }
  });

  // Importieren: erst warnen (ersetzt alles), dann ersetzen
  function importFragen(d) {
    neuLesen();
    var ich = zaehleDaten(alle), sie = zaehleDaten(d.markierungen), wann = datumText(d.exportiert);
    dialogOeffnen(
      '<div class="tp-d-kopf"><h2>Importieren?</h2><button type="button" class="tp-d-x" data-zu aria-label="Abbrechen">×</button></div>' +
      '<div class="tp-d-inhalt">' +
        '<p class="tp-warnung"><b>Achtung:</b> Das <b>ersetzt alle deine Markierungen und Anmerkungen</b> auf allen drei Seiten (Die Idee, Für Creator, Info) auf diesem Gerät. Das lässt sich nicht rückgängig machen – außer du exportierst vorher.</p>' +
        '<table class="tp-d-tabelle"><tr><th></th><th>Markierungen</th><th>Anmerkungen</th></tr>' +
          '<tr><td>Jetzt bei dir</td><td>' + ich.mark + '</td><td>' + ich.notiz + '</td></tr>' +
          '<tr><td>In der Datei <small>' + esc(d.dateiname) + (wann ? " · " + esc(wann) : "") + '</small></td><td>' + sie.mark + '</td><td>' + sie.notiz + '</td></tr></table>' +
      '</div>' +
      '<div class="tp-d-fuss"><button type="button" data-imp="sichern">Erst meine exportieren</button><span class="tp-d-luecke"></span>' +
        '<button type="button" data-zu>Abbrechen</button><button type="button" class="tp-d-gefahr" data-imp="ja">Ersetzen</button></div>');
    dialog.querySelector('[data-imp="sichern"]').addEventListener("click", function () { exportieren(); });
    dialog.querySelector('[data-imp="ja"]').addEventListener("click", function () {
      try { localStorage.setItem(SPEICHER, JSON.stringify(d.markierungen)); } catch (er) { toast("Speichern ging nicht (Speicher voll?)."); return; }
      // die Textlisten der Datei ergänzen, wo es hier noch keine gibt
      var idx = namenLesen();
      Object.keys(d.namen).forEach(function (p) { if (!idx[p] || !idx[p].namen) { idx[p] = d.namen[p]; } });
      namenSchreiben(idx);
      index = idx;
      neuLesen();
      ziele.forEach(zeigen);
      zaehlen();
      dialogZu();
      toast("Importiert: " + sie.mark + " Markierungen, " + sie.notiz + " Anmerkungen");
    });
  }

  // Vergleichen: standardmäßig nur, wo etwas anders ist (anderes Zeichen oder andere Anmerkung)
  var VKURZ = { "": "grau", ok: "Haken", welle: "Welle", x: "X" };
  var verg = null;
  function vergleichOeffnen(d) {
    verg = { d: d, alles: false, seite: "alle" };
    vergleichZeichnen();
  }
  function textGleich(a, b) { return nurText(a).replace(/\s+/g, " ").trim() === nurText(b).replace(/\s+/g, " ").trim(); }
  // alle Stellen samt ihrer Anmerkungen als ein Vergleichstext (Reihenfolge egal, Farbe egal)
  function stelleText(e) {
    return (e.st || []).map(function (t) { return t.txt.replace(/\s+/g, " ") + "|" + nurText(t.n).replace(/\s+/g, " ").trim(); }).sort().join("§");
  }
  function chip(e) {
    return '<span class="tp-v-chip tp-v-' + (e.s || "grau") + '">' + (ZEICHEN[e.s] || "") + esc(VKURZ[e.s]) + '</span>' +
      (nurText(e.n) ? '<div class="tp-v-notiz">' + sauberesHtml(e.n) + '</div>' : "") +
      (e.st || []).map(function (t) {
        return '<div class="tp-v-stelle" data-farbe="' + t.f + '"><mark></mark><q>' + esc(t.txt.length > 140 ? t.txt.slice(0, 140) + " …" : t.txt) + '</q>' +
          (nurText(t.n) ? '<div class="tp-v-notiz">' + sauberesHtml(t.n) + '</div>' : "") + '</div>';
      }).join("") +
      (e.s || nurText(e.n) || (e.st && e.st.length) ? "" : '<div class="tp-v-leer">noch nicht angeschaut</div>');
  }
  function vergleichZeichnen() {
    if (!verg) { return; }
    neuLesen();
    var d = verg.d, idx = namenLesen(), zeilen = [], n = { anders: 0, gleich: 0, leer: 0 }, alt = 0;
    SEITEN.forEach(function (sp) {
      var p = sp[0], meine = alle[p] || {}, ihre = d.markierungen[p] || {};
      var namen = {}, reihe = [];
      [idx[p], d.namen[p]].forEach(function (e) { if (e && e.namen) { Object.keys(e.namen).forEach(function (k) { if (!(k in namen)) { namen[k] = e.namen[k]; reihe.push(k); } }); } });
      Object.keys(meine).concat(Object.keys(ihre)).forEach(function (k) { if (!(k in namen)) { namen[k] = null; alt++; } });
      reihe.forEach(function (k) {
        var a = holenAus(meine, k), b = holenAus(ihre, k);
        var leer = !a.s && !b.s && !nurText(a.n) && !nurText(b.n) && !a.st.length && !b.st.length;
        var gleich = a.s === b.s && textGleich(a.n, b.n) && stelleText(a) === stelleText(b);
        if (leer) { n.leer++; } else if (gleich) { n.gleich++; } else { n.anders++; }
        if (verg.seite !== "alle" && verg.seite !== p) { return; }
        if (!verg.alles && gleich) { return; }
        zeilen.push({ p: p, seitenName: sp[1], k: k, name: namen[k], a: a, b: b, gleich: gleich });
      });
    });
    var wann = datumText(d.exportiert);
    var html =
      '<div class="tp-d-kopf"><h2>Vergleich</h2><button type="button" class="tp-d-x" data-zu aria-label="Schließen">×</button></div>' +
      '<div class="tp-d-inhalt">' +
        '<p class="tp-v-info"><b>Ich</b> = dieses Gerät · <b>Datei</b> = ' + esc(d.dateiname) + (wann ? " (exportiert " + esc(wann) + ")" : "") + '</p>' +
        '<p class="tp-v-zahlen"><b>' + n.anders + '</b> unterschiedlich · ' + n.gleich + ' gleich · ' + n.leer + ' bei beiden noch grau' +
          (alt ? ' <small>· ' + alt + ' alte Einträge zu Texten, die es so nicht mehr gibt, ausgelassen</small>' : '') + '</p>' +
        '<div class="tp-v-filter"><label><input type="checkbox" data-v="alles"' + (verg.alles ? " checked" : "") + '> Auch Gleiches anzeigen</label>' +
          '<select data-v="seite" aria-label="Seite"><option value="alle">Alle drei Seiten</option>' +
          SEITEN.map(function (sp) { return '<option value="' + sp[0] + '"' + (verg.seite === sp[0] ? " selected" : "") + '>' + esc(sp[1]) + '</option>'; }).join("") + '</select></div>' +
        (zeilen.length ? '<ol class="tp-v-liste">' + zeilen.map(function (z, i) {
          return '<li class="tp-v-zeile' + (z.gleich ? " gleich" : "") + '">' +
            '<p class="tp-v-text"><span class="tp-v-seite">' + esc(z.seitenName) + '</span>' + esc(z.name || "(Text)") + '</p>' +
            '<div class="tp-v-paar"><div><span class="tp-v-wer">Ich</span>' + chip(z.a) + '</div><div><span class="tp-v-wer">Datei</span>' + chip(z.b) + '</div></div>' +
            '<p class="tp-v-aktion"><button type="button" data-zum="' + i + '">Zum Text</button>' +
              (z.gleich ? "" : '<button type="button" data-nehmen="' + i + '" title="Zeichen und Anmerkung aus der Datei bei mir übernehmen">Datei übernehmen</button>') + '</p></li>';
        }).join("") + '</ol>' : '<p class="tp-v-nichts">' + (verg.alles ? "Keine Texte gefunden." : "Keine Unterschiede – ihr habt alles gleich bewertet. 🎉") + '</p>') +
      '</div>' +
      '<div class="tp-d-fuss"><span class="tp-d-luecke"></span><button type="button" data-zu>Schließen</button></div>';
    var scroll = dialog.querySelector(".tp-d-inhalt") ? dialog.querySelector(".tp-d-inhalt").scrollTop : 0;
    dialogOeffnen(html);
    dialog.querySelector(".tp-d-inhalt").scrollTop = scroll;
    dialog.querySelector('[data-v="alles"]').addEventListener("change", function (e) { verg.alles = e.target.checked; vergleichZeichnen(); });
    dialog.querySelector('[data-v="seite"]').addEventListener("change", function (e) { verg.seite = e.target.value; vergleichZeichnen(); });
    dialog.querySelectorAll("[data-zum]").forEach(function (b) {
      b.addEventListener("click", function () {
        var z = zeilen[+b.getAttribute("data-zum")];
        if (z.p === seite) { dialogZu(); zuText(z.k); } else { window.location.href = z.p + "#tp-" + z.k; }
      });
    });
    dialog.querySelectorAll("[data-nehmen]").forEach(function (b) {
      b.addEventListener("click", function () {
        var z = zeilen[+b.getAttribute("data-nehmen")];
        neuLesen();
        alle[z.p] = alle[z.p] || {};
        var v = d.markierungen[z.p] && d.markierungen[z.p][z.k];
        if (v) {
          alle[z.p][z.k] = typeof v === "string" ? v : { s: v.s, n: v.n, d: heute() };
          if (typeof v !== "string" && v.st) { alle[z.p][z.k].st = v.st; }
        } else { delete alle[z.p][z.k]; }
        speichern();
        neuLesen();
        if (z.p === seite) { alleGleichen(z.k); zaehlen(); stellenZeigen(); } else { prozentZeigen(); }
        vergleichZeichnen();
      });
    });
  }

  // zu einem Text springen (aus dem Vergleich, auch von einer anderen Seite über #tp-<schlüssel>)
  function zuText(key) {
    var z = ziele.filter(function (y) { return y.key === key; })[0];
    if (!z) { toast("Diesen Text gibt es auf der Seite so nicht mehr."); return; }
    hinZu(z);
  }
  if (/^#tp-[0-9a-z]+-\d+$/.test(window.location.hash)) {
    var sprung = window.location.hash.slice(4);
    window.setTimeout(function () { zuText(sprung); }, 500);
  }

  // Ein anderer Tab hat gespeichert: hier gleich mitziehen
  window.addEventListener("storage", function (e) {
    if (e.key === SPEICHER || e.key === null) {
      neuLesen();
      ziele.forEach(zeigen);
      if (offen && !notiz.contains(document.activeElement)) { feld.innerHTML = sauberesHtml(holen(offen.key).n); notizStand(); stelleAnzeigen(); }
    }
    if (e.key === NAMEN_SPEICHER || e.key === null) { index = namenLesen(); }
    zaehlen();
  });
})();
