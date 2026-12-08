/* ==========================================================================
   Leistungs-Zentrale – Dashboard (leistung-zentrale-k9r4.html)

   Versteckte Seite, nur per Link. Alles läuft im Browser dieses Geräts:
   - Übersicht:     Gerät, Grafikkarte, Bildschirm-Frequenz, wirksame Einstellungen
   - Einstellungen: Qualität je Gerätegruppe (Handy, Tablet, Schwacher PC, Standard-PC, Starker PC) mit einem
                    Klick, dazu alle Einzelwerte. „Standard für alle Besucher“ gilt in diesem Browser sofort und
                    wird über die GitHub-Schnittstelle in config/leistung-standard.json veröffentlicht (mit einem
                    Zugang, den du einrichtest; das Token liegt nur verschlüsselt in diesem Browser); jede Seite
                    holt die Datei und übernimmt Änderungen ohne Neuladen. „Nur dieses Gerät“ gilt nur hier.
   - Geräte-Vorschau: jede Seite in einem simulierten Gerät (Pixeldichte, Touch, langsamer
                    Prozessor, zusätzliche Grafiklast), mit Live-Werten
   - Tests:         Messlauf über alle Seiten und Geräteprofile, Grafik-Benchmark, Video-Spulen,
                    Textur-Hochladen, Bildschirm-Frequenz
   - Statistik:     alle Messungen dieses Geräts, Diagramme, Export und Import
   - Bericht:       die Messungen vom 06./07.12.2026 und was daraufhin geändert wurde
   ========================================================================== */
(function () {
  "use strict";

  var L = window.MUDE_LEISTUNG, DATEN = window.LZ_DATEN || {};
  if (!L) {
    document.querySelector(".lz-main").innerHTML = '<p class="lz-warnung lz-warnung--rot">js/leistung.js konnte nicht geladen werden – ohne sie gibt es hier nichts zu sehen.</p>';
    return;
  }

  var GRUPPEN_IDS = ["handy", "tablet", "schwach", "pc", "stark"];
  var LS_DASH = "mude-leistung-dash";

  var SEITEN = [
    ["index.html", "Start"], ["creator-v3.html", "Creator"], ["community-v3.html", "Community"], ["geschichte-v3.html", "Geschichte"],
    ["geschichte2-v3.html", "Geschichte 2"], ["multiversum-spiegel.html?ohne-intro", "Multiversum (Gang)"], ["multiversum-spiegel.html?intro", "Multiversum (mit Yggdrasil-Eingang)"],
    ["multiversum.html", "Multiversum Karte"], ["multiversum-tabelle.html", "Multiversum-Tabelle"], ["mfu-app.html", "MFU-App"], ["info-v3.html", "Info"], ["screensaver.html", "Screensaver"]
  ];

  // Geräteprofile für Vorschau und Tests (w × h in CSS-Pixeln; sim = was die Leistungs-Zentrale in der Seite vorspielt)
  var GERAETE = [
    { id: "echt", name: "Dieses Gerät (echt, ohne Simulation)", w: 0, h: 0, sim: null },
    { id: "handy-klein", name: "Handy klein (360 × 740, 3-fache Pixeldichte)", w: 360, h: 740, sim: { gruppe: "handy", dpr: 3, touch: true, kerne: 6, ram: 4, cpu: 3 } },
    { id: "handy-gross", name: "Handy groß (412 × 915, 2,6-fach)", w: 412, h: 915, sim: { gruppe: "handy", dpr: 2.6, touch: true, kerne: 8, ram: 6, cpu: 2 } },
    { id: "tablet", name: "Tablet (820 × 1180, 2-fach)", w: 820, h: 1180, sim: { gruppe: "tablet", dpr: 2, touch: true, kerne: 8, ram: 4, cpu: 2 } },
    { id: "laptop-schwach", name: "Schwacher Laptop mit Intel-Grafik (1366 × 768)", w: 1366, h: 768, sim: { gruppe: "schwach", dpr: 1, touch: false, kerne: 4, ram: 4, cpu: 4, gpuLast: 0.45, gpuName: "Intel(R) UHD Graphics" } },
    { id: "laptop-fhd", name: "Standard-Laptop (1920 × 1080)", w: 1920, h: 1080, sim: { gruppe: "pc", dpr: 1, touch: false, kerne: 8, ram: 8, cpu: 1.5 } },
    { id: "laptop-qhd", name: "Gaming-Laptop RTX 4060 (2560 × 1440 bei 125 % = 2048 × 1152)", w: 2048, h: 1152, sim: { gruppe: "stark", dpr: 1.25, touch: false, kerne: 16, ram: 16, cpu: 1, gpuName: "NVIDIA GeForce RTX 4060 Laptop GPU" } },
    { id: "pc-4k", name: "PC mit 4K-Bildschirm (3840 × 2160 bei 150 % = 2560 × 1440)", w: 2560, h: 1440, sim: { gruppe: "stark", dpr: 1.5, touch: false, kerne: 16, ram: 32, cpu: 1, gpuName: "NVIDIA GeForce RTX 4070" } }
  ];

  /* ------------------------------------------------------------------ Hilfen */
  function $(s, w) { return (w || document).querySelector(s); }
  function $$(s, w) { return Array.prototype.slice.call((w || document).querySelectorAll(s)); }
  function h(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function z(v, n) { if (v == null || !isFinite(v)) { return "–"; } var f = Math.pow(10, n || 0); return String(Math.round(v * f) / f).replace(".", ","); }
  function lsGet(k) { try { var s = window.localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } }
  function schlaf(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function stelle(a, p) { if (!a.length) { return 0; } var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
  function datum(t) { var d = new Date(t); return d.toLocaleDateString("de-AT") + " " + d.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }); }
  var toastT = 0;
  function toast(t) { var e = $("#lz-toast"); e.textContent = t; e.classList.add("an"); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove("an"); }, 2800); }
  function herunterladen(name, text) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
  }
  function kopieren(text) {
    var p = (navigator.clipboard && navigator.clipboard.writeText) ? navigator.clipboard.writeText(text) : Promise.reject();
    return p.then(function () { toast("Kopiert."); }, function () { window.prompt("Zum Kopieren markieren und Strg+C:", text); });
  }
  function kurzGpu(s) {
    var m = /ANGLE \(([^,]+), ([^(]+?)(?: \(|,|$)/.exec(s || "");
    return m ? (m[2] || s).trim() : (s || "");
  }
  function gruppenName(g) { return (L.GRUPPEN[g] && L.GRUPPEN[g].name) || g; }

  /* -------------------------------------------------------------- Kopfzeile */
  function kopfChips() {
    var e = L.erkenne(), c = [], k = e.gpuKlasse;
    c.push('<span class="lz-chip lz-chip--gold">Gruppe: ' + h(e.gruppeName) + "</span>");
    c.push('<span class="lz-chip">' + (e.hz ? e.hz + " Hz" : "Hz wird gemessen") + "</span>");
    c.push('<span class="lz-chip ' + (k === "schwach" ? "lz-chip--rot" : (k === "stark" ? "lz-chip--gruen" : "")) + '">' + (e.gpu ? h(kurzGpu(e.gpu)) : "Grafikkarte noch unbekannt") + "</span>");
    var s = L.siteStatus(), p = pub.phase;
    if (p === "sende") { c.push('<span class="lz-chip lz-chip--gold">Veröffentliche …</span>'); }
    else if (p === "warte") { c.push('<span class="lz-chip lz-chip--gold">Wartet auf GitHub Pages</span>'); }
    else if (p === "fehler" || p === "konflikt") { c.push('<span class="lz-chip lz-chip--rot">Veröffentlichen: Problem</span>'); }
    else if (s.quelle === "entwurf") { c.push('<span class="lz-chip lz-chip--gold">Entwurf – nicht veröffentlicht</span>'); }
    else { c.push('<span class="lz-chip lz-chip--gruen">Standard live ✔</span>'); }
    $("#lz-chips").innerHTML = c.join("");
  }

  /* ---------------------------------------------------------------- Reiter */
  var gebaut = {};
  var RENDER = {};
  function zeigeTab(name) {
    if (!RENDER[name]) { name = "uebersicht"; }
    $$(".lz-tabs button").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === name ? "true" : "false"); });
    $$(".lz-tab").forEach(function (s) { s.hidden = s.id !== "tab-" + name; });
    if (!gebaut[name] || name === "uebersicht" || name === "statistik" || name === "einstellungen") { RENDER[name](); gebaut[name] = true; }
    if (window.location.hash.slice(1) !== name) { try { history.replaceState(null, "", "#" + name); } catch (e) { /* egal */ } }
  }
  $$(".lz-tabs button").forEach(function (b) { b.addEventListener("click", function () { zeigeTab(b.getAttribute("data-tab")); }); });

  /* ========================================================== 1. ÜBERSICHT */
  function herkunft(k) {
    var g = L.gruppe, lok = L.lokal(), site = L.site();
    if (new RegExp("[?&]l-" + k + "=").test(window.location.search)) { return "Adresszeile"; }
    if (lok.gruppen[g] && lok.gruppen[g][k] !== undefined) { return "dieses Gerät (" + gruppenName(g) + ")"; }
    if (lok.global[k] !== undefined) { return "dieses Gerät (alle Gruppen)"; }
    if (site.gruppen && site.gruppen[g] && site.gruppen[g][k] !== undefined) { return "Standard für alle (" + gruppenName(g) + ")"; }
    if (site.global && site.global[k] !== undefined) { return "Standard für alle Besucher"; }
    if (L.GRUPPEN[g] && L.GRUPPEN[g][k] !== undefined) { return "Gruppen-Wert (" + gruppenName(g) + ")"; }
    return "Grundwert";
  }

  function wertText(f, v) {
    if (f.k === "hz" && !v) { return "automatisch"; }
    if (f.k === "fps" && !v) { return "frei"; }
    if (f.typ === "schalter") { return v ? "an" : "aus"; }
    if (f.typ === "zahl") { return z(v, 2) + (f.einheit ? " " + f.einheit : ""); }
    return String(v);
  }

  function hinweise(e) {
    var hw = [];
    if (e.gpuKlasse === "schwach") {
      hw.push(["rot", "<b>Dein Browser rechnet auf einer schwachen oder integrierten Grafik</b> (" + h(kurzGpu(e.gpu)) + "). Bei einem Laptop mit zusätzlicher Grafikkarte (NVIDIA/AMD) ist das die häufigste Ursache fürs Ruckeln. " +
        "Windows → Einstellungen → System → Bildschirm → Grafik → Chrome hinzufügen → Optionen → <b>Hohe Leistung</b>; danach Chrome ganz schließen und neu starten. Kontrolle: <code>chrome://gpu</code>, Zeile „GL_RENDERER“."]);
    }
    if (!e.gpu) { hw.push(["gold", "Die Grafikkarte ist noch unbekannt. Sie wird gemeldet, sobald du eine Seite mit WebGL öffnest (Geschichte, Multiversum, Screensaver, Community) – oder unten „Grafikkarte erfragen“ drücken."]); }
    if (e.hz >= 100) { hw.push(["gruen", "Dein Bildschirm hat <b>" + e.hz + " Hz</b>. Die Seiten zeichnen deshalb nur jedes <b>" + L.schritt() + ". Bild</b> (" + z(L.zielFps(), 0) + " fps) – gleichmäßig, ohne Ruckeln und mit einem Drittel der Arbeit."]); }
    if (!e.hz) { hw.push(["gold", "Die Bildschirm-Frequenz ist noch nicht gemessen (die Messung braucht, dass der Tab sichtbar ist)."]); }
    if (e.akku) { hw.push(["gold", "Akkubetrieb erkannt: höchstens 30 fps und Pixeldichte 1,5. Am Netzteil gilt wieder der volle Wert. Außerdem begrenzt Chrome im <b>Energiesparmodus</b> die Bildrate selbst (Chrome → Einstellungen → Leistung)."]); }
    if (e.weniger) { hw.push(["gold", "In Windows ist „Animationen anzeigen“ aus (Weniger Bewegung): Die Seiten zeigen dann überall nur Standbilder."]); }
    if (L.sim) { hw.push(["gold", "Diese Seite läuft gerade in einer Simulation."]); }
    if (!hw.length) { hw.push(["gruen", "Keine Auffälligkeiten erkannt."]); }
    return hw.map(function (x) { return '<div class="lz-warnung' + (x[0] === "rot" ? " lz-warnung--rot" : (x[0] === "gruen" ? " lz-warnung--gruen" : "")) + '">' + x[1] + "</div>"; }).join("");
  }

  RENDER.uebersicht = function () {
    var e = L.erkenne(), root = $("#tab-uebersicht");
    var zeilen = [
      ["Gerätegruppe", "<b>" + h(e.gruppeName) + "</b> <span class=\"lz-leise\">(automatisch erkannt)</span>"],
      ["Grafikkarte", e.gpu ? h(e.gpu) + ' <span class="lz-leise">· Klasse ' + h(e.gpuKlasse || "?") + "</span>" : '<span class="lz-leise">noch unbekannt</span>'],
      ["Bildschirm", e.bildschirm[0] + " × " + e.bildschirm[1] + " Pixel, Fenster " + e.fenster[0] + " × " + e.fenster[1] + ", Pixeldichte " + z(e.dpr, 2)],
      ["Bildwiederholrate", e.hz ? e.hz + " Hz <span class=\"lz-leise\">(" + h(e.hzQuelle || "?") + ")</span> – Zielbildrate der Seiten: " + z(L.zielFps(), 0) + " fps, jedes " + L.schritt() + ". Bild" : "wird gemessen …"],
      ["Prozessor / Speicher", (e.kerne || "?") + " Kerne" + (e.ram ? ", mindestens " + e.ram + " GB Arbeitsspeicher" : "")],
      ["Bedienung", e.touch ? "Touch (grob)" : "Maus (fein)"],
      ["Stromversorgung", e.akku ? "Akku" : "Netz oder unbekannt"],
      ["Standard für alle", (function () {
        var s = L.siteStatus();
        return (s.stand ? "Stand " + h(datum(s.stand)) : "Werkseinstellung") + ' <span class="lz-leise">(' + (s.quelle === "entwurf" ? "Entwurf – noch nicht veröffentlicht" : (s.quelle === "server" ? "vom Server" : "fest eingebaut")) +
          (s.geholt ? ", zuletzt geprüft " + h(datum(s.geholt)) : "") + (s.fehler ? ", Abruf: " + h(s.fehler) : "") + ")</span>";
      })()],
      ["Browser", '<span class="lz-leise">' + h(e.browser) + "</span>"]
    ];
    var eff = L.FELDER.map(function (f) {
      return "<tr><td>" + h(f.titel) + '</td><td class="zahl"><b>' + h(wertText(f, L.cfg[f.k])) + '</b></td><td class="lz-leise">' + h(herkunft(f.k)) + "</td></tr>";
    }).join("");
    root.innerHTML =
      '<div class="lz-raster">' +
      '<div class="lz-karte"><h2>Dieses Gerät</h2><p>So sieht die Leistungs-Zentrale dein Gerät gerade.</p><table class="lz-tab-l"><tbody>' +
      zeilen.map(function (r) { return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("") + "</tbody></table>" +
      '<div class="lz-zeile"><button class="lz-knopf" id="u-gpu">Grafikkarte erfragen</button><button class="lz-knopf" id="u-hz">Bildschirm-Frequenz neu messen</button><button class="lz-knopf" id="u-bericht">Bericht kopieren</button></div>' +
      '<p id="u-meldung" class="lz-leise"></p></div>' +
      '<div class="lz-karte"><h2>Hinweise</h2><p>Was auf diesem Gerät auffällt.</p>' + hinweise(e) +
      '<h3>Schnell prüfen</h3><div class="lz-zeile"><a class="lz-knopf" href="index.html?perf" target="_blank" rel="noopener">Startseite mit Messanzeige</a>' +
      '<a class="lz-knopf" href="geschichte-v3.html?perf" target="_blank" rel="noopener">Geschichte</a><a class="lz-knopf" href="multiversum-spiegel.html?perf" target="_blank" rel="noopener">Multiversum</a>' +
      '<a class="lz-knopf" href="screensaver.html?perf" target="_blank" rel="noopener">Screensaver</a></div>' +
      '<p class="lz-leise">Mit <code>?perf</code> hängt unten links eine kleine Anzeige in der Seite (Klick = Bericht kopieren). Ruckelt es dort, schick mir den kopierten Text.</p>' +
      '<div class="lz-zeile"><a class="lz-knopf lz-knopf--gold" href="index.html?pruefen" target="_blank" rel="noopener">Textprüfung auf diesem Gerät einschalten</a></div></div>' +
      '<div class="lz-karte lz-karte--breit"><h2>Wirksame Einstellungen auf diesem Gerät</h2><p>Reihenfolge: Grundwert → Wert der Gerätegruppe → Standard für alle Besucher → Einstellungen dieses Geräts → Adresszeile. Die Stufe des Reglers (jetzt ' + L.q.stufe + " von 4) senkt bei Überlast Pixeldichte, Menge und Shader-Auflösung.</p>" +
      '<table class="lz-tab-l"><thead><tr><th>Einstellung</th><th class="zahl">Wert</th><th>kommt von</th></tr></thead><tbody>' + eff + "</tbody></table></div></div>";
    $("#u-gpu").addEventListener("click", function () {
      $("#u-meldung").textContent = "Frage die Grafikkarte ab … (dauert beim ersten Mal bis zu einer Sekunde)";
      setTimeout(function () {
        var s = L.gpuErkennen();
        if (s) { L.meldeGpu(s); }
        $("#u-meldung").textContent = s ? "Erkannt: " + s : "Keine Grafikkarte gemeldet (WebGL aus?).";
        kopfChips(); RENDER.uebersicht();
      }, 60);
    });
    $("#u-hz").addEventListener("click", function () {
      $("#u-meldung").textContent = "Messe … (Tab sichtbar lassen)";
      L.hzMessen().then(function (r) {
        if (r.hz) { L.hzSetzen(r.hz); }
        $("#u-meldung").textContent = r.hz ? "Gemessen: " + r.hz + " Hz (" + r.quelle + ")." : "Messung nicht möglich – ist der Tab im Vordergrund?";
        kopfChips();
      });
    });
    $("#u-bericht").addEventListener("click", function () { kopieren(JSON.stringify(L.bericht(), null, 1)); });
  };

  /* ====================================================== 2. EINSTELLUNGEN */
  // Zwei Ebenen: „Standard für alle Besucher“ (Voreinstellung; liegt in config/leistung-standard.json, jede Seite holt sie) und
  // „nur dieses Gerät“. Was hier geändert wird, gilt sofort in allen Tabs dieses Browsers; für die Besucher wird die Datei
  // über die GitHub-Schnittstelle geschrieben (mit dem Zugang, den du unten einrichtest) und ist nach dem Pages-Build live.
  var GH = { repo: "BastiLd/mvd-web", branch: "main", pfad: "config/leistung-standard.json" };
  var GH_API = "https://api.github.com/repos/" + GH.repo + "/contents/" + GH.pfad;
  var LS_TOKEN = "mude-leistung-token", SS_TOKEN = "mude-leistung-token-sitzung";

  var dash = lsGet(LS_DASH) || {};
  var modus = dash.modus === "lokal" ? "lokal" : "alle";      // Vorgabe: Standard für alle Besucher
  if (dash.auto === undefined) { dash.auto = true; }
  if (dash.merken === undefined) { dash.merken = true; }
  function dashSichern() { lsSet(LS_DASH, dash); }

  var GRUPPEN_INFO = {
    handy: "Touch-Geräte mit schmalem Bildschirm (unter 540 Pixeln)",
    tablet: "Touch-Geräte mit breitem Bildschirm",
    schwach: "PC oder Laptop mit eingebauter oder alter Grafik, höchstens 4 Kernen oder 4 GB Arbeitsspeicher",
    pc: "alle übrigen PCs und Laptops – auch beim ersten Besuch, solange die Grafikkarte noch unbekannt ist",
    stark: "PC oder Laptop mit schneller Grafikkarte (z. B. RTX 2060 aufwärts, RX 6600 aufwärts, Apple M) und mindestens 8 Kernen"
  };
  var DETAIL_AUTO = { handy: "niedrig", tablet: "niedrig", schwach: "niedrig", pc: "mittel", stark: "hoch" };

  function basis() { return modus === "lokal" ? L.lokal() : L.site(); }
  function lese(ebene, k) {
    var s = basis(), o = ebene === "global" ? s.global : (s.gruppen || {})[ebene.slice(7)];
    return o && o[k] !== undefined ? o[k] : undefined;
  }
  // Was ein Gerät dieser Gruppe damit bekäme (im Modus „alle“: ohne die Einstellungen dieses Geräts)
  function effektiv(g, k) {
    var site = L.site(), lok = L.lokal();
    var teile = [L.BASIS, L.GRUPPEN[g], site.global, (site.gruppen || {})[g]];
    if (modus === "lokal") { teile.push(lok.global, (lok.gruppen || {})[g]); }
    var v;
    teile.forEach(function (t) { if (t && t[k] !== undefined && t[k] !== null) { v = t[k]; } });
    return v;
  }
  function norm(g, k, v) { return (k === "detail" && v === "auto") ? DETAIL_AUTO[g] : v; }
  function stufeVon(g) {
    var felder = L.FELDER.filter(function (f) { return f.q; }), treffer = "";
    Object.keys(L.PRESETS).some(function (id) {
      var p = L.PRESETS[id].werte;
      if (felder.every(function (f) { return norm(g, f.k, effektiv(g, f.k)) === norm(g, f.k, p[f.k]); })) { treffer = id; return true; }
      return false;
    });
    return treffer;
  }
  function kurzWerte(g) {
    var fps = effektiv(g, "fps");
    return "Pixeldichte " + z(effektiv(g, "dpr"), 2) + " · Shader " + z(effektiv(g, "shader"), 2) + "× · Menge " + z(effektiv(g, "dichte"), 2) + "× · " +
      (fps ? z(fps, 0) + " fps" : "Bildrate frei") + " · Detail " + norm(g, "detail", effektiv(g, "detail"));
  }

  var selbst = false;                  // wir ändern gerade selbst: nicht doppelt neu zeichnen
  function aendern(fn) {
    selbst = true;
    try {
      if (modus === "lokal") { var l = L.lokal(); fn(l); L.lokalErsetzen(l); }
      else { var d = L.site(); fn(d); L.siteErsetzen(d); planen(); }
    } finally { selbst = false; }
  }
  function setze(d, ebene, k, wert) {
    var o;
    if (ebene === "global") { d.global = d.global || {}; o = d.global; }
    else { var g = ebene.slice(7); d.gruppen = d.gruppen || {}; o = d.gruppen[g] = d.gruppen[g] || {}; }
    if (wert === undefined) { delete o[k]; } else { o[k] = wert; }
  }

  function eingabe(f, ebene, wert, erbt) {
    var daten = ' data-ebene="' + ebene + '" data-k="' + f.k + '"';
    if (f.typ === "zahl") {
      return '<input type="number"' + daten + ' min="' + f.min + '" max="' + f.max + '" step="' + f.schritt + '" value="' + (wert === undefined ? "" : wert) + '" placeholder="' + h(erbt) + '">';
    }
    var opt = f.typ === "schalter" ? [["", "(erbt)"], ["1", "an"], ["0", "aus"]] : [["", "(erbt)"]].concat(f.optionen.map(function (o) { return [o, o]; }));
    var sel = wert === undefined ? "" : (f.typ === "schalter" ? (wert ? "1" : "0") : String(wert));
    return "<select" + daten + ">" + opt.map(function (o) { return '<option value="' + h(o[0]) + '"' + (o[0] === sel ? " selected" : "") + ">" + h(o[1]) + "</option>"; }).join("") + "</select>";
  }

  function matrixBauen() {
    var ebenen = ["global"].concat(GRUPPEN_IDS.map(function (g) { return "gruppe:" + g; }));
    var kopf = "<tr><th>Einstellung</th>" + ebenen.map(function (e) {
      var name = e === "global" ? "Alle Geräte" : gruppenName(e.slice(7));
      return "<th>" + h(name) + ' <button class="weg" data-leeren="' + e + '" title="Diese Spalte leeren (zurück auf die Werkseinstellung)">×</button></th>';
    }).join("") + "</tr>";
    var zeilen = [], bereich = "";
    L.FELDER.forEach(function (f) {
      if (f.bereich !== bereich) { bereich = f.bereich; zeilen.push('<tr class="bereich"><td colspan="' + (ebenen.length + 1) + '">' + h(bereich) + "</td></tr>"); }
      var tds = ebenen.map(function (e) {
        var w = lese(e, f.k), g = e === "global" ? null : e.slice(7);
        var erb = e === "global" ? "–" : wertText(f, effektiv(g, f.k));
        var effText = e === "global" ? (w === undefined ? '<span class="erbe">je Gruppe</span>' : "") : (w === undefined ? '<span class="erbe">erbt: ' + h(erb) + "</span>" : '<span class="erbe">gilt hier</span>');
        return '<td class="zelle' + (w !== undefined ? " gesetzt" : "") + '">' + eingabe(f, e, w, erb) + effText + "</td>";
      }).join("");
      zeilen.push('<tr><td class="name"><b>' + h(f.titel) + "</b>" + (f.neu ? ' <span class="lz-neu" title="Wirkt erst nach dem Neuladen der Seite">↻</span>' : "") + "<small>" + h(f.hilfe) + "</small></td>" + tds + "</tr>");
    });
    return '<table class="lz-matrix"><thead>' + kopf + "</thead><tbody>" + zeilen.join("") + "</tbody></table>";
  }

  // Hat diese Gruppe (in der gerade bearbeiteten Ebene) eigene Werte, oder gelten die Werkseinstellungen?
  function hatEigene(g) {
    var s = basis(), n = function (o) { return o ? Object.keys(o).length : 0; };
    return n(s.global) + n((s.gruppen || {})[g]) > 0;
  }
  function stufenKarten() {
    return GRUPPEN_IDS.map(function (g) {
      var id = stufeVon(g);
      var opt = (id ? "" : '<option value="" selected disabled>' + (hatEigene(g) ? "Eigene Werte (siehe Tabelle unten)" : "Werkseinstellung") + "</option>") + Object.keys(L.PRESETS).map(function (p) {
        return '<option value="' + p + '"' + (p === id ? " selected" : "") + ">" + h(L.PRESETS[p].name) + "</option>";
      }).join("");
      return '<div class="lz-gruppe' + (g === L.gruppe ? " lz-gruppe--hier" : "") + '"><h3>' + h(gruppenName(g)) + (g === L.gruppe ? ' <span class="lz-chip lz-chip--gold">dieses Gerät</span>' : "") + "</h3>" +
        '<p class="lz-leise">' + h(GRUPPEN_INFO[g]) + '</p><select data-stufe="' + g + '" aria-label="Qualität für ' + h(gruppenName(g)) + '">' + opt + "</select>" +
        '<p class="lz-kurz">' + h(kurzWerte(g)) + "</p></div>";
    }).join("");
  }

  /* ---- Unterschiede und Commit-Text */
  function diffListe(a, b) {
    var res = [];
    ["global"].concat(GRUPPEN_IDS).forEach(function (g) {
      var x = (g === "global" ? a.global : (a.gruppen || {})[g]) || {}, y = (g === "global" ? b.global : (b.gruppen || {})[g]) || {};
      L.FELDER.forEach(function (f) {
        if (JSON.stringify(x[f.k]) !== JSON.stringify(y[f.k])) {
          res.push((g === "global" ? "Alle Geräte" : gruppenName(g)) + " · " + f.titel + ": " + (x[f.k] === undefined ? "Werkswert" : wertText(f, x[f.k])) + " → " + (y[f.k] === undefined ? "Werkswert" : wertText(f, y[f.k])));
        }
      });
    });
    return res;
  }
  function commitText(alt, neu) {
    var d = diffListe(alt, neu);
    return "Leistungs-Zentrale: Standard für alle Besucher " + (d.length ? "geändert (" + d.length + (d.length === 1 ? " Einstellung" : " Einstellungen") + ")" : "bestätigt") + " – veröffentlicht aus dem Dashboard" +
      (d.length ? "\n\n" + d.slice(0, 14).map(function (x) { return "- " + x; }).join("\n") + (d.length > 14 ? "\n- … und " + (d.length - 14) + " weitere" : "") : "");
  }

  /* ---- Zugang (GitHub-Token, mit Passwort verschlüsselt im Browser) */
  var tokenKlar = "";
  try { tokenKlar = window.sessionStorage.getItem(SS_TOKEN) || ""; } catch (eS) { tokenKlar = ""; }
  function b64(buf) { var s = "", a = new Uint8Array(buf), i; for (i = 0; i < a.length; i++) { s += String.fromCharCode(a[i]); } return window.btoa(s); }
  function vonB64(s) { var b = window.atob(s), a = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) { a[i] = b.charCodeAt(i); } return a; }
  function schluessel(pw, salz) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (k) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salz, iterations: 250000, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function tokenVerschluesseln(token, pw) {
    var salz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return schluessel(pw, salz).then(function (key) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(token));
    }).then(function (c) { return { v: 1, salz: b64(salz), iv: b64(iv), daten: b64(c) }; });
  }
  function tokenEntschluesseln(pw) {
    var blob = lsGet(LS_TOKEN);
    if (!blob) { return Promise.reject(new Error("Es ist noch kein Zugang eingerichtet.")); }
    return schluessel(pw, vonB64(blob.salz)).then(function (key) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: vonB64(blob.iv) }, key, vonB64(blob.daten));
    }).then(function (p) { return new TextDecoder().decode(p); }, function () { throw new Error("Falsches Passwort."); });
  }
  function sitzungMerken(token) {
    try { if (token && dash.merken) { window.sessionStorage.setItem(SS_TOKEN, token); } else { window.sessionStorage.removeItem(SS_TOKEN); } } catch (e) { /* egal */ }
  }
  function zugangZustand() { return tokenKlar ? "bereit" : (lsGet(LS_TOKEN) ? "gesperrt" : "fehlt"); }

  /* ---- GitHub-Schnittstelle */
  function kodiere(text) { return window.btoa(unescape(encodeURIComponent(text))); }
  function dekodiere(b) { return decodeURIComponent(escape(window.atob(String(b).replace(/\s/g, "")))); }
  function fehlerText(status, j) {
    var m = (j && j.message) ? String(j.message) : "";
    if (status === 401) { return "GitHub lehnt den Zugang ab: Das Token ist ungültig, widerrufen oder abgelaufen. Richte den Zugang neu ein."; }
    if (status === 403) { return /rate limit/i.test(m) ? "GitHub-Limit erreicht – bitte in ein paar Minuten noch einmal." : "Keine Schreibberechtigung: Das Token braucht für " + GH.repo + " die Berechtigung „Contents: Read and write“."; }
    if (status === 404) { return "Repository oder Datei nicht gefunden – gehört das Token zum richtigen GitHub-Konto und hat es Zugriff auf " + GH.repo + "?"; }
    if (status === 409) { return "Die Datei wurde gerade gleichzeitig geändert – bitte noch einmal veröffentlichen."; }
    if (status === 422) { return "GitHub hat die Änderung abgelehnt: " + m; }
    return "GitHub-Fehler " + status + (m ? ": " + m : "");
  }
  function ghFetch(methode, url, body) {
    var kopf = { "Accept": "application/vnd.github+json", "Authorization": "Bearer " + tokenKlar, "X-GitHub-Api-Version": "2022-11-28" };
    if (body) { kopf["Content-Type"] = "application/json"; }
    return window.fetch(url, { method: methode, headers: kopf, body: body ? JSON.stringify(body) : undefined, cache: "no-store", credentials: "omit" }).then(function (r) {
      if (r.ok || (r.status === 404 && methode === "GET" && url.indexOf("/contents/") > 0)) { return r; }
      return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(fehlerText(r.status, j)); e.status = r.status; throw e; });
    }, function () { var e = new Error("Keine Verbindung zu GitHub (offline oder blockiert)."); e.status = 0; throw e; });
  }

  /* ---- Veröffentlichen */
  var pub = { phase: "", text: "", commit: "", stand: 0, seit: 0, laeuft: false, nochmal: false, runde: 0, konflikt: null };
  var planUhr = 0, tickUhr = 0;

  function planen() {
    if (pub.phase !== "sende") { pub.phase = ""; }
    pub.runde++;                       // eine laufende Warte-Schleife auf einen älteren Stand endet damit
    pubStatusZeichnen();
    clearTimeout(planUhr);
    if (dash.auto === false || modus !== "alle" || !tokenKlar) { return; }
    planUhr = setTimeout(function () { veroeffentlichen(); }, 1500);
  }

  function veroeffentlichen(opt) {
    opt = opt || {};
    clearTimeout(planUhr);
    if (!tokenKlar) { pub.phase = "fehler"; pub.text = "Der Zugang ist noch nicht freigeschaltet: unten das Passwort eingeben (oder den Zugang einrichten)."; pubStatusZeichnen(); return Promise.resolve(); }
    if (pub.laeuft) { pub.nochmal = true; return Promise.resolve(); }
    pub.laeuft = true; pub.phase = "sende"; pub.konflikt = null; pubStatusZeichnen();
    var daten = L.site(), alt = L.siteServer() || L.siteFest();
    var versuche = 0;

    function einmal() {
      versuche++;
      return ghFetch("GET", GH_API + "?ref=" + GH.branch).then(function (r) {
        if (r.status === 404) { return { sha: null, remote: null }; }
        return r.json().then(function (j) {
          var rem = null;
          try { rem = JSON.parse(dekodiere(j.content)); } catch (e) { rem = null; }
          return { sha: j.sha, remote: rem };
        });
      }).then(function (g) {
        var remStand = (g.remote && g.remote.stand) || 0;
        if (remStand > daten.stand) {
          if (!opt.ueberschreiben) { var k = new Error("konflikt"); k.konflikt = g.remote; throw k; }
          L.siteErsetzen(daten, remStand);                                // mein Stand wird neuer als der auf GitHub
          daten = L.site();
        }
        var sauber = L.bereinigen(daten); sauber.stand = daten.stand;
        var body = { message: commitText(alt, sauber), content: kodiere(JSON.stringify(sauber, null, 2) + "\n"), branch: GH.branch };
        if (g.sha) { body.sha = g.sha; }
        return ghFetch("PUT", GH_API, body).then(function (r) { return r.json(); }).then(function (j) { return { commit: j && j.commit && j.commit.sha ? j.commit.sha.slice(0, 7) : "", stand: sauber.stand }; });
      }).catch(function (e) {
        if (e && e.status === 409 && versuche < 2) { return einmal(); }
        throw e;
      });
    }

    return einmal().then(function (erg) {
      pub.laeuft = false; pub.phase = "warte"; pub.commit = erg.commit; pub.stand = erg.stand; pub.seit = Date.now(); pub.text = "";
      L.siteMarkieren(erg.stand);
      pubStatusZeichnen(); kopfChips();
      warteAufLive(pub.runde);
      if (pub.nochmal) { pub.nochmal = false; veroeffentlichen(); }
    }, function (e) {
      pub.laeuft = false;
      if (e && e.konflikt) { pub.phase = "konflikt"; pub.konflikt = e.konflikt; }
      else {
        pub.phase = "fehler"; pub.text = (e && e.message) || "Unbekannter Fehler.";
        if (e && e.status === 401) {          // das Token taugt nicht mehr: gespeicherte Fassung löschen, damit der Zugang neu eingerichtet werden kann
          tokenKlar = ""; sitzungMerken("");
          try { window.localStorage.removeItem(LS_TOKEN); } catch (e401) { /* egal */ }
          zugangZeichnen();
        }
      }
      pubStatusZeichnen(); kopfChips();
    });
  }

  // GitHub Pages braucht nach dem Speichern noch einen Moment, bis die Datei bei den Besuchern ankommt – so lange fragen wir nach
  function warteAufLive(runde) {
    function pruefen() {
      if (pub.runde !== runde || pub.phase !== "warte") { return; }
      L.siteHolen({ sofort: true, frisch: true }).then(function (r) {
        if (pub.runde !== runde || pub.phase !== "warte") { return; }
        if (r.ok && r.stand >= pub.stand) { pub.phase = "live"; pubStatusZeichnen(); kopfChips(); return; }
        if (Date.now() - pub.seit > 15 * 60000) {
          pub.phase = "fehler"; pub.text = "Auch nach 15 Minuten liefert GitHub Pages die neue Datei nicht aus. Prüfe auf github.com/" + GH.repo + " unter „Actions“, ob der Pages-Build läuft oder fehlgeschlagen ist.";
          pubStatusZeichnen(); return;
        }
        setTimeout(pruefen, 8000);
      });
    }
    setTimeout(pruefen, 6000);
  }

  function pubStatusZeichnen() {
    var el = $("#pub-status");
    clearInterval(tickUhr);
    if (pub.phase === "warte") { tickUhr = setInterval(pubStatusZeichnen, 1000); }
    if (!el) { return; }
    var st = L.siteStatus(), art = "", txt = "", knoepfe = "";
    if (pub.phase === "sende") { art = "gold"; txt = "<b>Veröffentliche …</b> (schreibt <code>" + h(GH.pfad) + "</code> bei GitHub)"; }
    else if (pub.phase === "warte") {
      art = "gold"; txt = "<b>Bei GitHub gespeichert</b> (Commit <code>" + h(pub.commit) + "</code>). GitHub Pages baut die Seite jetzt neu – das dauert meist 1 bis 3 Minuten (bisher " + Math.round((Date.now() - pub.seit) / 1000) + " s). Danach ist es für alle Besucher live. In diesem Browser gilt es schon jetzt.";
    }
    else if (pub.phase === "konflikt") {
      art = "rot"; txt = "<b>Auf GitHub liegt ein neuerer Stand</b> (" + h(datum(pub.konflikt && pub.konflikt.stand)) + ") – jemand hat inzwischen von einem anderen Gerät veröffentlicht.";
      knoepfe = '<button class="lz-knopf lz-knopf--rot" data-pub="ueberschreiben">Meinen Stand trotzdem veröffentlichen</button><button class="lz-knopf" data-pub="verwerfen">Den Stand von GitHub übernehmen</button>';
    }
    else if (pub.phase === "fehler") { art = "rot"; txt = "<b>Das hat nicht geklappt:</b> " + h(pub.text); knoepfe = '<button class="lz-knopf" data-pub="jetzt">Noch einmal versuchen</button>'; }
    else if (st.quelle === "entwurf") {
      art = "gold";
      var z0 = zugangZustand();
      txt = "<b>Noch nicht veröffentlicht.</b> Die Änderungen gelten bisher nur in diesem Browser (alle offenen Tabs, sofort). " +
        (z0 === "bereit" ? (dash.auto === false ? "Automatisches Veröffentlichen ist aus – mit „Jetzt veröffentlichen“ geht es raus." : "Sie werden gleich automatisch veröffentlicht.") :
          (z0 === "gesperrt" ? "Zum Veröffentlichen unten das Passwort eingeben." : "Zum Veröffentlichen unten einmalig den Zugang einrichten."));
      knoepfe = (z0 === "bereit" ? '<button class="lz-knopf lz-knopf--gold" data-pub="jetzt">Jetzt veröffentlichen</button>' : "") + '<button class="lz-knopf" data-pub="verwerfen">Änderungen verwerfen</button>';
    }
    else {
      art = "gruen";
      txt = "<b>Live für alle Besucher.</b> Stand " + h(st.stand ? datum(st.stand) : "(Werkseinstellung)") + (pub.phase === "live" ? " – eben veröffentlicht und jetzt ausgeliefert ✔" : "") + ".";
      if (zugangZustand() === "bereit") { knoepfe = '<button class="lz-knopf" data-pub="jetzt">Trotzdem noch einmal veröffentlichen</button>'; }
    }
    el.innerHTML = '<div class="lz-warnung' + (art === "rot" ? " lz-warnung--rot" : (art === "gruen" ? " lz-warnung--gruen" : "")) + '">' + txt + "</div>" + (knoepfe ? '<div class="lz-zeile">' + knoepfe + "</div>" : "");
    $$("[data-pub]", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var was = b.getAttribute("data-pub");
        if (was === "jetzt") { veroeffentlichen(); }
        else if (was === "ueberschreiben") { veroeffentlichen({ ueberschreiben: true }); }
        else if (was === "verwerfen") {
          L.siteVerwerfen().then(function () { pub.phase = ""; pub.runde++; toast("Zurück auf den veröffentlichten Stand."); RENDER.einstellungen(); kopfChips(); });
        }
      });
    });
  }

  function zugangZeichnen() {
    var el = $("#pub-zugang");
    if (!el) { return; }
    var z0 = zugangZustand(), html = "";
    if (z0 === "bereit") {
      html = '<div class="lz-zeile"><span class="lz-chip lz-chip--gruen">Zugang freigeschaltet</span><span class="lz-leise">gilt für diese Browser-Sitzung</span>' +
        '<button class="lz-knopf" data-zg="sperren">Sperren</button><button class="lz-knopf" data-zg="entfernen">Zugang entfernen</button></div>';
    } else if (z0 === "gesperrt") {
      html = '<div class="lz-warnung">Der Zugang ist eingerichtet, aber gesperrt. Gib das Passwort ein, das du beim Einrichten gewählt hast.</div>' +
        '<div class="lz-zeile"><input type="password" id="zg-pw" placeholder="Passwort" autocomplete="current-password" style="min-width:220px"><button class="lz-knopf lz-knopf--gold" data-zg="entsperren">Entsperren</button>' +
        '<label><input type="checkbox" id="zg-merken"' + (dash.merken ? " checked" : "") + '> für diese Sitzung merken</label><button class="lz-knopf" data-zg="entfernen">Zugang entfernen</button></div>';
    } else {
      html = '<div class="lz-warnung">Damit Änderungen <b>automatisch für alle Besucher</b> veröffentlicht werden, braucht diese Seite einmalig einen Zugang zu GitHub (ein „Token“). Ohne Zugang gelten Änderungen nur in diesem Browser – du kannst sie dann auch als Text kopieren und mir schicken.</div>' +
        '<details class="lz-anleitung"><summary>So richtest du den Zugang ein (2 Minuten)</summary><ol class="lz-liste">' +
        '<li>Öffne <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">github.com/settings/personal-access-tokens/new</a> (du musst bei GitHub angemeldet sein).</li>' +
        '<li><b>Token name:</b> „MUDE Leistungs-Zentrale“. <b>Expiration:</b> z. B. 90 Tage (danach einfach ein neues erzeugen).</li>' +
        '<li><b>Repository access:</b> „Only select repositories“ → <code>' + h(GH.repo) + '</code> auswählen. Nur dieses eine.</li>' +
        '<li><b>Permissions → Repository permissions → Contents:</b> auf „Read and write“ stellen. Sonst nichts.</li>' +
        '<li>„Generate token“ drücken, den angezeigten Text (beginnt mit <code>github_pat_</code>) kopieren – GitHub zeigt ihn nur dieses eine Mal – und unten einfügen.</li>' +
        '<li>Ein <b>Passwort</b> ausdenken (nur für diese Seite). Damit wird das Token hier im Browser verschlüsselt gespeichert; ohne das Passwort ist es wertlos. Das Passwort kenne nur ich nicht – und merken musst du es dir.</li>' +
        '</ol><p class="lz-leise">Das Token verlässt diesen Browser nur Richtung <code>api.github.com</code>. Es steht nirgends im Quelltext der Seite und ich (Claude) sehe es nie.</p></details>' +
        '<div class="lz-zeile lz-zeile--spalte" style="max-width:520px"><input type="password" id="zg-token" placeholder="github_pat_…" autocomplete="off" spellcheck="false">' +
        '<input type="password" id="zg-pw" placeholder="Passwort zum Verschlüsseln (mindestens 6 Zeichen)" autocomplete="new-password">' +
        '<label><input type="checkbox" id="zg-merken"' + (dash.merken ? " checked" : "") + '> für diese Browser-Sitzung merken (dann nicht bei jedem Neuladen das Passwort)</label>' +
        '<div><button class="lz-knopf lz-knopf--gold" data-zg="einrichten">Prüfen und speichern</button></div><p id="zg-meldung" class="lz-leise"></p></div>';
    }
    el.innerHTML = html;
    function meldung(t, rot) { var m = $("#zg-meldung"); if (m) { m.textContent = t; m.style.color = rot ? "#ff8a82" : ""; } else { toast(t); } }
    $$("[data-zg]", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var was = b.getAttribute("data-zg"), merken = $("#zg-merken");
        if (merken) { dash.merken = merken.checked; dashSichern(); }
        if (was === "sperren") { tokenKlar = ""; sitzungMerken(""); zugangZeichnen(); pubStatusZeichnen(); }
        else if (was === "entfernen") {
          if (!window.confirm("Den gespeicherten Zugang aus diesem Browser entfernen? (Das Token selbst bleibt bei GitHub gültig – dort kannst du es unter Settings → Developer settings widerrufen.)")) { return; }
          try { window.localStorage.removeItem(LS_TOKEN); } catch (e) { /* egal */ }
          tokenKlar = ""; sitzungMerken(""); zugangZeichnen(); pubStatusZeichnen();
        }
        else if (was === "entsperren") {
          meldung("Entsperre …");
          tokenEntschluesseln($("#zg-pw").value).then(function (t) {
            tokenKlar = t; sitzungMerken(t); zugangZeichnen(); pubStatusZeichnen();
            toast("Zugang freigeschaltet.");
            if (L.siteStatus().quelle === "entwurf" && dash.auto !== false && modus === "alle") { planen(); }
          }, function (e) { meldung(e.message, true); toast(e.message); });
        }
        else if (was === "einrichten") {
          var token = $("#zg-token").value.trim(), pw = $("#zg-pw").value;
          if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) { meldung("Das sieht nicht wie ein GitHub-Token aus – es beginnt mit github_pat_.", true); return; }
          if (pw.length < 6) { meldung("Das Passwort braucht mindestens 6 Zeichen.", true); return; }
          meldung("Prüfe den Zugang bei GitHub …");
          tokenKlar = token;
          ghFetch("GET", "https://api.github.com/repos/" + GH.repo).then(function (r) { return r.json(); }).then(function (j) {
            if (j && j.permissions && j.permissions.push === false) { throw new Error("Das Token darf in " + GH.repo + " nur lesen. Stelle unter „Repository permissions“ → Contents auf „Read and write“."); }
            return tokenVerschluesseln(token, pw);
          }).then(function (blob) {
            lsSet(LS_TOKEN, blob); sitzungMerken(token);
            zugangZeichnen(); pubStatusZeichnen();
            toast("Zugang eingerichtet und verschlüsselt gespeichert.");
            if (L.siteStatus().quelle === "entwurf" && dash.auto !== false && modus === "alle") { planen(); }
          }).catch(function (e) { tokenKlar = ""; meldung(e.message || "Das hat nicht geklappt.", true); });
        }
      });
    });
  }

  RENDER.einstellungen = function () {
    var root = $("#tab-einstellungen"), keep = window.scrollY;
    var alleModus = modus === "alle";
    var textJson = JSON.stringify(L.site(), null, 2);
    var diff = diffListe(L.siteServer() || L.siteFest(), L.site());
    var nurLokal = L.lokal();
    var lokalAnz = Object.keys(nurLokal.global || {}).length + Object.keys(nurLokal.gruppen || {}).reduce(function (n, g) { return n + Object.keys(nurLokal.gruppen[g] || {}).length; }, 0);
    root.innerHTML =
      '<div class="lz-raster">' +
      '<div class="lz-karte lz-karte--breit"><h2>Qualität je Gerätetyp</h2>' +
      "<p>Jedes Gerät wird automatisch einer Gruppe zugeordnet (Handy, Tablet, Schwacher PC, Standard-PC, Starker PC). Hier wählst du für jede Gruppe die Qualität – die Seiten übernehmen sie <b>sofort</b>, auch wenn sie gerade offen sind. " +
      "Der Regler im Hintergrund senkt die Qualität trotzdem, wenn ein Gerät nicht mitkommt.</p>" +
      '<div class="lz-zeile"><label><input type="radio" name="modus" value="alle"' + (alleModus ? " checked" : "") + '> <b>Standard für alle Besucher</b></label>' +
      '<label><input type="radio" name="modus" value="lokal"' + (!alleModus ? " checked" : "") + '> <b>Nur dieses Gerät</b> (' + (lokalAnz ? lokalAnz + " eigene Werte gesetzt" : "nichts gesetzt") + ")</label></div>" +
      (alleModus ? "" : '<div class="lz-warnung lz-warnung--gruen">Du änderst nur <b>die Einstellungen dieses Browsers</b>. Besucher sehen davon nichts. Sie liegen über dem Standard für alle.</div>') +
      '<div class="lz-gruppen">' + stufenKarten() + "</div>" +
      '<div class="lz-zeile"><button class="lz-knopf" data-empfehlung="1" title="PC und starker PC auf Höchste Qualität, alles andere Werkseinstellung">Empfehlung: PCs höchste Qualität, Handy Werkswerte</button>' +
      '<button class="lz-knopf" data-alles-leeren="1">Alles auf Werkseinstellung</button></div></div>' +

      (alleModus ?
        '<div class="lz-karte lz-karte--breit" id="pub"><h2>Veröffentlichung für alle Besucher</h2>' +
        "<p>Deine Änderungen gelten in diesem Browser sofort. Für die Besucher werden sie in <code>" + h(GH.pfad) + "</code> geschrieben; jede Seite holt die Datei beim Öffnen und danach alle 90 Sekunden und übernimmt Neues, ohne neu zu laden.</p>" +
        '<div id="pub-status"></div>' +
        '<div class="lz-zeile"><label><input type="checkbox" id="pub-auto"' + (dash.auto === false ? "" : " checked") + '> Automatisch veröffentlichen, sobald ich etwas ändere</label></div>' +
        '<div id="pub-zugang"></div>' +
        '<h3>Unterschiede zu dem, was veröffentlicht ist</h3>' + (diff.length ? '<ul class="lz-liste">' + diff.map(function (u) { return "<li>" + h(u) + "</li>"; }).join("") + "</ul>" : '<p class="lz-leise">Keine – alles ist veröffentlicht.</p>') +
        '<details><summary>Ohne Zugang: Text kopieren und mir schicken</summary><p class="lz-leise">Schick ihn mir im Chat mit „Übernimm die Leistungs-Einstellungen“; ich trage ihn mit <code>tools/leistung-uebernehmen.py</code> ein und veröffentliche ihn.</p>' +
        '<textarea readonly id="e-text">' + h(textJson) + '</textarea><div class="lz-zeile"><button class="lz-knopf" id="e-kopieren">Kopieren</button><button class="lz-knopf" id="e-datei">Als Datei speichern</button></div></details></div>' : "") +

      '<div class="lz-karte lz-karte--breit"><h2>Alle Einstellungen im Einzelnen</h2>' +
      "<p>Leer = erbt den Wert der Gruppe. <b>Alle Geräte</b> gilt für jede Gruppe (und überschreibt deren Werkswerte), eine Gruppen-Spalte gilt nur dort und gewinnt gegen „Alle Geräte“. Mit <span class=\"lz-neu\">↻</span> markierte Einstellungen wirken erst nach dem Neuladen der Seite.</p>" +
      '<div class="lz-matrix-rahmen">' + matrixBauen() + "</div></div></div>";
    window.scrollTo(0, keep);

    $$("input[name=modus]", root).forEach(function (r) { r.addEventListener("change", function () { modus = r.value; dash.modus = modus; dashSichern(); RENDER.einstellungen(); }); });
    $$("[data-stufe]", root).forEach(function (s) {
      s.addEventListener("change", function () {
        var g = s.getAttribute("data-stufe"), id = s.value;
        if (!id || !L.PRESETS[id]) { return; }
        var p = L.PRESETS[id].werte;
        aendern(function (d) { Object.keys(p).forEach(function (k) { setze(d, "gruppe:" + g, k, p[k]); }); });
        toast(gruppenName(g) + ": " + L.PRESETS[id].name + (alleModus ? " – gilt hier sofort" : " – nur dieses Gerät"));
        RENDER.einstellungen();
      });
    });
    $$("[data-empfehlung]", root).forEach(function (b) {
      b.addEventListener("click", function () {
        var p = L.PRESETS.hoechste.werte;
        aendern(function (d) {
          d.global = {}; d.gruppen = {};
          ["pc", "stark"].forEach(function (g) { Object.keys(p).forEach(function (k) { setze(d, "gruppe:" + g, k, p[k]); }); });
        });
        toast("Empfehlung eingetragen: PC und starker PC auf Höchste Qualität."); RENDER.einstellungen();
      });
    });
    $$("[data-leeren]", root).forEach(function (b) {
      b.addEventListener("click", function () {
        var e = b.getAttribute("data-leeren");
        aendern(function (d) { L.FELDER.forEach(function (f) { setze(d, e, f.k, undefined); }); });
        RENDER.einstellungen();
      });
    });
    $$("[data-alles-leeren]", root).forEach(function (b) {
      b.addEventListener("click", function () {
        if (!window.confirm(alleModus ? "Alle Einstellungen für alle Besucher auf die Werkseinstellung zurücksetzen? (Der PC läuft dann wieder in „Mittel“.)" : "Alle Einstellungen dieses Geräts löschen?")) { return; }
        aendern(function (d) { d.global = {}; d.gruppen = {}; d.seiten = alleModus ? {} : (d.seiten || {}); });
        toast("Zurückgesetzt."); RENDER.einstellungen();
      });
    });
    $$("[data-k]", root).forEach(function (el) {
      el.addEventListener("change", function () {
        var f = L.FELDER.filter(function (x) { return x.k === el.getAttribute("data-k"); })[0], wert;
        var roh = el.value;
        if (roh === "") { wert = undefined; }
        else if (f.typ === "zahl") { wert = parseFloat(roh); if (!isFinite(wert)) { wert = undefined; } }
        else if (f.typ === "schalter") { wert = roh === "1"; }
        else { wert = roh; }
        aendern(function (d) { setze(d, el.getAttribute("data-ebene"), f.k, wert); });
        toast(alleModus ? "Gilt sofort in diesem Browser." : "Gespeichert (nur dieses Gerät).");
        RENDER.einstellungen();
      });
    });
    if (alleModus) {
      var auto = $("#pub-auto");
      auto.addEventListener("change", function () {
        dash.auto = auto.checked; dashSichern();
        if (auto.checked && L.siteStatus().quelle === "entwurf" && tokenKlar) { planen(); } else { pubStatusZeichnen(); }
      });
      $("#e-kopieren").addEventListener("click", function () { kopieren(textJson); });
      $("#e-datei").addEventListener("click", function () { herunterladen("leistung-standard-entwurf.json", textJson); });
      pubStatusZeichnen(); zugangZeichnen();
    }
  };

  /* ==================================================== 3. GERÄTE-VORSCHAU */
  var vorschau = { geraet: "laptop-qhd", seite: SEITEN[3][0], gruppe: "", cpu: 1, gpu: 0, hz: 0, timer: 0 };

  function simVon(g) {
    if (!g.sim) { return null; }
    var s = JSON.parse(JSON.stringify(g.sim));
    if (vorschau.gruppe) { s.gruppe = vorschau.gruppe; }
    if (vorschau.cpu > 1) { s.cpu = Math.max(s.cpu || 1, vorschau.cpu); }
    if (vorschau.gpu > 0) { s.gpuLast = Math.max(s.gpuLast || 0, vorschau.gpu); }
    if (vorschau.hz > 0) { s.hz = vorschau.hz; }
    return s;
  }
  function urlMit(seite, sim) {
    if (!sim) { return seite; }
    return seite + (seite.indexOf("?") >= 0 ? "&" : "?") + "sim=" + encodeURIComponent(JSON.stringify(sim));
  }
  function geraetById(id) { return GERAETE.filter(function (g) { return g.id === id; })[0] || GERAETE[0]; }

  // Rahmen mit Seite im Gerät; skaliert so, dass er in die Bühne passt
  function geraetBauen(bühne, g, url, extra) {
    bühne.innerHTML = "";
    var bw = Math.max(280, bühne.clientWidth - 28), bh = Math.max(420, Math.round(window.innerHeight * 0.78));
    var w = g.w || bw, hh = g.h || Math.round(bw * 0.58);
    var k = Math.min(1, bw / w, bh / hh);
    var rahmen = document.createElement("div");
    rahmen.className = "lz-geraet";
    rahmen.style.width = Math.round(w * k) + "px";
    rahmen.style.height = Math.round(hh * k) + "px";
    var f = document.createElement("iframe");
    f.title = "Vorschau";
    f.style.width = w + "px"; f.style.height = hh + "px";
    f.style.transform = "scale(" + k + ")";
    f.setAttribute("allow", "autoplay");
    f.src = url;
    rahmen.appendChild(f);
    bühne.appendChild(rahmen);
    if (extra) { extra(f, k, w, hh); }
    return f;
  }

  RENDER.vorschau = function () {
    var root = $("#tab-vorschau");
    root.innerHTML =
      '<div class="lz-vorschau"><div class="lz-karte"><h2>Geräte-Vorschau</h2><p>Spielt dir ein anderes Gerät vor: Fenstergröße, Pixeldichte, Touch, Gerätegruppe, langsamer Prozessor und zusätzliche Grafiklast. Die Einstellungen der Gruppe (Reiter „Einstellungen“) gelten dabei.</p>' +
      '<div class="lz-zeile"><label>Seite <select id="v-seite">' + SEITEN.map(function (s) { return '<option value="' + h(s[0]) + '"' + (s[0] === vorschau.seite ? " selected" : "") + ">" + h(s[1]) + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="lz-zeile"><label>Gerät <select id="v-geraet">' + GERAETE.map(function (g) { return '<option value="' + g.id + '"' + (g.id === vorschau.geraet ? " selected" : "") + ">" + h(g.name) + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="lz-zeile"><label>Gruppe erzwingen <select id="v-gruppe"><option value="">(wie im Gerät)</option>' + GRUPPEN_IDS.map(function (g) { return '<option value="' + g + '"' + (g === vorschau.gruppe ? " selected" : "") + ">" + h(gruppenName(g)) + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="lz-zeile lz-zeile--spalte"><label>Prozessor langsamer: <b id="v-cpu-w">×' + vorschau.cpu + '</b></label><input type="range" id="v-cpu" min="1" max="8" step="0.5" value="' + vorschau.cpu + '"></div>' +
      '<div class="lz-zeile lz-zeile--spalte"><label>Zusätzliche Grafiklast: <b id="v-gpu-w">' + Math.round(vorschau.gpu * 100) + ' %</b></label><input type="range" id="v-gpu" min="0" max="1" step="0.05" value="' + vorschau.gpu + '"></div>' +
      '<div class="lz-zeile"><label>Bildrate begrenzen <select id="v-hz"><option value="0">(echte Frequenz)</option><option value="30">30 Hz</option><option value="60">60 Hz</option><option value="90">90 Hz</option><option value="120">120 Hz</option></select></label></div>' +
      '<div class="lz-zeile"><button class="lz-knopf lz-knopf--rot" id="v-los">Laden</button><button class="lz-knopf" id="v-neu">Neu laden</button><button class="lz-knopf" id="v-tab">In neuem Tab</button></div>' +
      '<p class="lz-leise">Die Simulation kann die Frequenz nur senken, nie über die echte erhöhen (ein 60-Hz-Bildschirm zeigt keine 165 Hz). Die Seite läuft in einem eingebetteten Fenster; Tab im Vordergrund lassen.</p>' +
      '<h3>Live aus der Seite</h3><div class="lz-live" id="v-live"></div><div id="v-bericht" class="lz-leise"></div></div>' +
      '<div class="lz-buehne" id="v-buehne"></div></div>';
    $("#v-hz").value = String(vorschau.hz);

    function ladeVorschau() {
      var g = geraetById(vorschau.geraet), sim = simVon(g);
      geraetBauen($("#v-buehne"), g, urlMit(vorschau.seite, sim));
    }
    $("#v-seite").addEventListener("change", function (e) { vorschau.seite = e.target.value; ladeVorschau(); });
    $("#v-geraet").addEventListener("change", function (e) { vorschau.geraet = e.target.value; ladeVorschau(); });
    $("#v-gruppe").addEventListener("change", function (e) { vorschau.gruppe = e.target.value; ladeVorschau(); });
    $("#v-cpu").addEventListener("input", function (e) { vorschau.cpu = parseFloat(e.target.value); $("#v-cpu-w").textContent = "×" + vorschau.cpu; });
    $("#v-cpu").addEventListener("change", ladeVorschau);
    $("#v-gpu").addEventListener("input", function (e) { vorschau.gpu = parseFloat(e.target.value); $("#v-gpu-w").textContent = Math.round(vorschau.gpu * 100) + " %"; });
    $("#v-gpu").addEventListener("change", ladeVorschau);
    $("#v-hz").addEventListener("change", function (e) { vorschau.hz = parseInt(e.target.value, 10); ladeVorschau(); });
    $("#v-los").addEventListener("click", ladeVorschau);
    $("#v-neu").addEventListener("click", ladeVorschau);
    $("#v-tab").addEventListener("click", function () { window.open(urlMit(vorschau.seite, simVon(geraetById(vorschau.geraet))), "_blank", "noopener"); });
    ladeVorschau();

    clearInterval(vorschau.timer);
    vorschau.timer = setInterval(function () {
      var f = $("#v-buehne iframe"), live = $("#v-live");
      if (!f || !live || $("#tab-vorschau").hidden) { return; }
      try {
        var M = f.contentWindow.MUDE_LEISTUNG;
        if (!M) { return; }
        var l = M.live(), e = M.erkenne();
        live.innerHTML = [["Bilder/s", z(l.fps, 0)], ["Bildzeit ms", z(l.ms, 1)], ["P95 ms", z(l.p95, 1)], ["Hänger", l.haenger], ["Stufe", M.q.stufe + "/4"], ["Gruppe", gruppenName(M.gruppe)],
          ["Ziel fps", M.zielFps() ? z(M.zielFps(), 0) : "frei"], ["Hz", e.hz || "–"], ["Pixeldichte", z(f.contentWindow.devicePixelRatio, 2)]]
          .map(function (x) { return "<div><b>" + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
        $("#v-bericht").textContent = e.gpu ? "Grafik in der Vorschau: " + e.gpu : "";
      } catch (err) { /* Seite lädt noch */ }
    }, 500);
  };

  /* ============================================================== 4. TESTS */
  var testLauf = false;

  function protokoll(text) {
    var p = $("#t-protokoll");
    if (!p) { return; }
    p.textContent += (p.textContent ? "\n" : "") + text;
    p.scrollTop = p.scrollHeight;
  }

  function bewertung(r, hz) {
    var ziel = hz || 60;
    var flu = r.ruhig && r.ruhig.fps >= ziel * 0.93 && r.ruhig.ueber50 === 0 && (!r.scroll || (r.scroll.fps >= ziel * 0.9 && r.scroll.max < 200));
    var mit = r.ruhig && r.ruhig.fps >= ziel * 0.75 && (!r.scroll || r.scroll.fps >= ziel * 0.6);
    return flu ? ["gut", "flüssig"] : (mit ? ["mittel", "kleine Ruckler"] : ["schlecht", "ruckelt"]);
  }

  // Eine Seite in einem Profil messen: Rahmen anlegen, laden, bench() in der Seite laufen lassen
  function messeSeite(seite, profil) {
    return new Promise(function (ok) {
      var bühne = $("#t-buehne"), sim = profil.sim;
      var fertig = false;
      var f = geraetBauen(bühne, profil.w ? profil : { w: 0, h: 0 }, urlMit(seite, sim));
      function ende(erg) { if (fertig) { return; } fertig = true; try { bühne.innerHTML = ""; } catch (e) { /* egal */ } ok(erg); }
      var wachhund = setTimeout(function () { ende({ fehler: "Zeitüberschreitung beim Laden" }); }, 60000);
      f.addEventListener("load", function () {
        var win = f.contentWindow;
        var start = Date.now();
        (function warte() {
          var M = win.MUDE_LEISTUNG;
          if (M && M.bench) {
            M.bench({ settle: 2500, ruhig: 4000, scroll: 4000, tempo: 1500 }).then(function (erg) { clearTimeout(wachhund); ende(erg); }, function (e) { clearTimeout(wachhund); ende({ fehler: String(e) }); });
          } else if (Date.now() - start > 8000) { clearTimeout(wachhund); ende({ fehler: "Leistungs-Zentrale in der Seite nicht gefunden" }); }
          else { setTimeout(warte, 200); }
        })();
      });
    });
  }

  function ergebnisZeile(seiteName, profil, r) {
    if (r.fehler) { return '<tr><td>' + h(seiteName) + "</td><td>" + h(profil.name) + '</td><td colspan="9" class="lz-schlecht">' + h(r.fehler) + "</td></tr>"; }
    var b = bewertung(r, r.hz), kl = b[0] === "gut" ? "lz-gut" : (b[0] === "mittel" ? "lz-mittel" : "lz-schlecht");
    var s = r.scroll;
    return "<tr><td>" + h(seiteName) + "</td><td>" + h(profil.name.split(" (")[0]) + "</td><td>" + h(gruppenName(r.gruppe)) + '</td><td class="zahl">' + z(r.ruhig.fps, 0) + '</td><td class="zahl">' + z(r.ruhig.p95, 1) +
      '</td><td class="zahl">' + (s ? z(s.fps, 0) : "–") + '</td><td class="zahl">' + (s ? z(s.max, 0) : "–") + '</td><td class="zahl">' + (r.ruhig.long + (s ? s.long : 0)) + '</td><td class="zahl">' + r.stufe + "/4</td><td>" + (r.hz || "?") + ' Hz → ' + z(r.ziel, 0) + ' fps</td><td class="' + kl + '"><b>' + b[1] + "</b></td></tr>";
  }

  function gpuBench() {
    return new Promise(function (ok) {
      var c = document.createElement("canvas");
      c.width = 1280; c.height = 720;
      var gl = c.getContext("webgl", { powerPreference: "high-performance", antialias: false, alpha: false });
      if (!gl) { ok({ fehler: "WebGL nicht verfügbar" }); return; }
      function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
      var p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, "precision highp float;uniform float t;void main(){vec2 p=gl_FragCoord.xy/vec2(1280.,720.);float a=0.;for(int i=0;i<160;i++){float f=float(i);a+=sin(p.x*(5.+f*.07)+t+f)*cos(p.y*(7.+f*.05)-t*1.3+f*.5)/(1.+f*.02);}gl_FragColor=vec4(.5+.5*sin(a),.5+.5*cos(a*1.3),.5+.5*sin(a*.7),1.);}"));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { ok({ fehler: "Shader nicht übersetzbar" }); return; }
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      var ut = gl.getUniformLocation(p, "t"), px = new Uint8Array(4), zeiten = [], n = 0, t0 = performance.now();
      var name = ""; try { var e = gl.getExtension("WEBGL_debug_renderer_info"); name = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (x) { /* egal */ }
      function schritt() {
        var a = performance.now();
        gl.uniform1f(ut, n * 0.03);
        gl.viewport(0, 0, 1280, 720);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);       // wartet, bis die Grafikkarte fertig ist
        var d = performance.now() - a;
        n++;
        if (n > 8) { zeiten.push(d); }                                   // die ersten Bilder (Übersetzen) zählen nicht
        if (performance.now() - t0 < 3500 && n < 600) { setTimeout(schritt, 0); }
        else {
          var med = stelle(zeiten, 0.5);
          var lose = gl.getExtension("WEBGL_lose_context"); if (lose) { lose.loseContext(); }
          ok({ ms: med, p95: stelle(zeiten, 0.95), bilder: zeiten.length, gpu: name,
            // Faustwerte: RTX 3050 (Desktop) ≈ 1,1 ms; eine RTX 4060 liegt darunter, integrierte Grafiken (Intel Iris Xe, UHD) bei 6 ms und mehr
            urteil: med < 0.9 ? "sehr stark" : (med < 2 ? "stark" : (med < 6 ? "mittel" : "schwach")) });
        }
      }
      schritt();
    });
  }

  // 40 Sprünge im Video – gestoppt wird, bis das neue Bild wirklich da ist (so führt die Seite beim Scrollen das Video nach)
  function videoTest(url) {
    return new Promise(function (ok) {
      var v = document.createElement("video");
      v.muted = true; v.preload = "auto"; v.playsInline = true;
      v.style.cssText = "position:fixed;left:0;top:0;width:96px;height:54px;opacity:.02;pointer-events:none;z-index:-1";
      document.body.appendChild(v);
      var zeichen = document.createElement("canvas"); zeichen.width = 64; zeichen.height = 36;
      var zg = zeichen.getContext("2d");
      function raus(erg) { clearTimeout(wach); try { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); } catch (e) { /* egal */ } ok(erg); }
      var wach = setTimeout(function () { raus({ fehler: "Video lädt nicht (Zeitüberschreitung)" }); }, 60000);
      v.addEventListener("error", function () { raus({ fehler: "Video nicht abspielbar" }); });
      v.addEventListener("loadeddata", function () {
        var dauer = v.duration, N = 40, i = 0, zeiten = [], t0 = 0, aktuell = null;
        function weiter() {
          if (i >= N) { var sum = 0; zeiten.forEach(function (x) { sum += x; }); raus({ spruenge: N, med: stelle(zeiten, 0.5), p95: stelle(zeiten, 0.95), max: stelle(zeiten, 1), proSek: 1000 / (sum / N) }); return; }
          var t = ((i * 0.618034) % 1) * (dauer - 0.2), erledigt = false, notaus = 0;
          function f() { if (erledigt) { return; } erledigt = true; clearTimeout(notaus); aktuell = null; zeiten.push(performance.now() - t0); weiter(); }
          notaus = setTimeout(f, 800);                       // Notausgang, falls kein neues Bild gemeldet wird
          aktuell = f;
          // das neue Bild abwarten (Chrome: requestVideoFrameCallback, vorher anmelden; sonst nach „seeked“ ein Bild zeichnen)
          if (v.requestVideoFrameCallback) { v.requestVideoFrameCallback(function () { f(); }); }
          i++;
          t0 = performance.now();
          v.currentTime = t;
        }
        v.addEventListener("seeked", function () {
          if (!v.requestVideoFrameCallback && aktuell) { try { zg.drawImage(v, 0, 0, 64, 36); } catch (e) { /* egal */ } aktuell(); }
        });
        weiter();
      });
      v.src = url;
      v.load();
    });
  }

  // Lädt einen der echten Welten-Atlanten (gross 4032, mittel 3024, klein 2016) und misst, wie lange es dauert, ihn auf die
  // Grafikkarte zu legen – das ist der Hänger, den man beim Betreten des Multiversums spürt
  var ATLAS_DATEIEN = { 4032: "assets/welten/atlas.webp", 3024: "assets/welten/atlas-mittel.webp", 2016: "assets/welten/atlas-klein.webp" };
  function texturTest(kante) {
    return new Promise(function (ok) {
      var url = ATLAS_DATEIEN[kante];
      if (!url) { ok({ fehler: "unbekannte Größe" }); return; }
      var oc = document.createElement("canvas"); oc.width = oc.height = 64;
      var gl = oc.getContext("webgl", { antialias: false });
      if (!gl) { ok({ fehler: "WebGL nicht verfügbar" }); return; }
      var maxT = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (kante > maxT) { ok({ fehler: "Textur zu groß für diese Grafikkarte (max. " + maxT + ")" }); return; }
      var img = new Image();
      var tl0 = performance.now();
      img.onerror = function () { ok({ fehler: "Atlas konnte nicht geladen werden" }); };
      img.onload = function () {
        (img.decode ? img.decode() : Promise.resolve()).then(function () {
          var ladenMs = performance.now() - tl0;
          function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
          var p = gl.createProgram();
          gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}"));
          gl.attachShader(p, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 u;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,u);}"));
          gl.linkProgram(p); gl.useProgram(p);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          var t0 = performance.now();
          var tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          var t1 = performance.now();
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          var px = new Uint8Array(4);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);        // wartet, bis alles auf der Grafikkarte liegt
          var t2 = performance.now();
          var lose = gl.getExtension("WEBGL_lose_context"); if (lose) { lose.loseContext(); }
          ok({ kante: kante, mb: kante * kante * 4 / 1048576, ladenMs: ladenMs, hochladenMs: t1 - t0, mipmapZeichnenMs: t2 - t1, gesamtMs: t2 - t0 });
        }, function () { ok({ fehler: "Atlas lässt sich nicht entpacken" }); });
      };
      img.src = url + "?t=" + Date.now();      // frisch laden: so zählt auch das Entpacken
    });
  }

  RENDER.tests = function () {
    var root = $("#tab-tests");
    var seitenChecks = SEITEN.map(function (s, i) { return '<label><input type="checkbox" data-seite="' + i + '"' + (i < 5 || i === 5 || i === 7 || i === 11 ? " checked" : "") + "> " + h(s[1]) + "</label>"; }).join("");
    var geraeteChecks = GERAETE.map(function (g) { return '<label><input type="checkbox" data-geraet="' + g.id + '"' + (g.id === "echt" ? " checked" : "") + "> " + h(g.name) + "</label>"; }).join("");
    root.innerHTML =
      '<div class="lz-raster"><div class="lz-karte lz-karte--breit"><h2>Messlauf über Seiten und Geräteprofile</h2>' +
      "<p>Jede gewählte Seite wird in jedem gewählten Profil geladen, 4 Sekunden ruhig und (wenn die Seite lang ist) 4 Sekunden mit Scrollen gemessen. Dauer je Seite etwa 14 Sekunden. <b>Den Tab im Vordergrund lassen</b> – sonst bremst der Browser die Animationen.</p>" +
      "<h3>Seiten</h3><div class=\"lz-checks\">" + seitenChecks + '</div><h3>Geräteprofile</h3><div class="lz-checks">' + geraeteChecks + "</div>" +
      '<div class="lz-zeile"><button class="lz-knopf lz-knopf--rot" id="t-start">Messlauf starten</button><button class="lz-knopf" id="t-stop" disabled>Abbrechen</button><span id="t-status" class="lz-leise"></span></div>' +
      '<div class="lz-balken"><i id="t-fortschritt"></i></div>' +
      '<div class="lz-raster" style="margin-top:14px"><div><h3>Ergebnisse</h3><div style="overflow-x:auto"><table class="lz-tab-l" id="t-tabelle"><thead><tr><th>Seite</th><th>Profil</th><th>Gruppe</th><th class="zahl">fps ruhig</th><th class="zahl">P95 ms</th><th class="zahl">fps scrollen</th><th class="zahl">max ms</th><th class="zahl">lange Aufgaben</th><th class="zahl">Stufe</th><th>Ziel</th><th>Urteil</th></tr></thead><tbody></tbody></table></div></div>' +
      '<div><h3>Prüfstand</h3><div class="lz-buehne" id="t-buehne"></div></div></div></div>' +

      '<div class="lz-karte"><h2>Bildschirm-Frequenz</h2><p>Zählt Bildschirm-Takte in einem Hintergrund-Arbeiter (stimmt auch bei schwerer Last).</p><div class="lz-zeile"><button class="lz-knopf" id="t-hz">Messen</button></div><div id="t-hz-erg" class="lz-leise"></div></div>' +
      '<div class="lz-karte"><h2>Grafik-Benchmark</h2><p>Ein fester Rechen-Shader in 1280 × 720, 3,5 Sekunden. Zeigt, wie schnell die Grafikkarte ist, die der Browser benutzt (RTX 4060 ≈ „sehr stark“, integrierte Grafik ≈ „schwach“).</p><div class="lz-zeile"><button class="lz-knopf" id="t-gpu">Starten</button></div><div id="t-gpu-erg" class="lz-leise"></div></div>' +
      '<div class="lz-karte"><h2>Video-Spulen (Yggdrasil)</h2><p>40 Sprünge in <code>flug-1080.mp4</code> (13 MB) – so schnell kann dein Gerät das Video beim Scrollen nachführen. Über 30 Sprünge je Sekunde ist flüssig.</p><div class="lz-zeile"><button class="lz-knopf" id="t-video">Starten</button></div><div id="t-video-erg" class="lz-leise"></div></div>' +
      '<div class="lz-karte"><h2>Texturen hochladen</h2><p>Wie lange der Welten-Atlas in drei Größen braucht, bis er auf der Grafikkarte liegt (Hänger beim Betreten des Multiversums).</p><div class="lz-zeile"><button class="lz-knopf" id="t-tex">Starten</button></div><div id="t-tex-erg" class="lz-leise"></div></div>' +
      '<div class="lz-karte lz-karte--breit"><h2>Protokoll</h2><div class="lz-protokoll" id="t-protokoll"></div></div></div>';

    var stopp = false;
    $("#t-stop").addEventListener("click", function () { stopp = true; });
    $("#t-start").addEventListener("click", function () {
      if (testLauf) { return; }
      var seiten = $$("[data-seite]:checked", root).map(function (c) { return SEITEN[+c.getAttribute("data-seite")]; });
      var profile = $$("[data-geraet]:checked", root).map(function (c) { return geraetById(c.getAttribute("data-geraet")); });
      if (!seiten.length || !profile.length) { toast("Bitte mindestens eine Seite und ein Profil wählen."); return; }
      testLauf = true; stopp = false;
      $("#t-start").disabled = true; $("#t-stop").disabled = false;
      $("#t-tabelle tbody").innerHTML = "";
      $("#t-buehne").scrollIntoView({ block: "center", behavior: "smooth" });
      var gesamt = seiten.length * profile.length, nr = 0;
      var jobs = [];
      profile.forEach(function (p) { seiten.forEach(function (s) { jobs.push([s, p]); }); });
      (function weiter() {
        if (stopp || !jobs.length) {
          testLauf = false; $("#t-start").disabled = false; $("#t-stop").disabled = true;
          $("#t-status").textContent = stopp ? "Abgebrochen." : "Fertig – " + nr + " Messungen gespeichert (Reiter „Statistik“).";
          $("#t-fortschritt").style.width = stopp ? $("#t-fortschritt").style.width : "100%";
          return;
        }
        var job = jobs.shift(), s = job[0], p = job[1];
        nr++;
        $("#t-status").textContent = "Messung " + nr + " von " + gesamt + ": " + s[1] + " – " + p.name.split(" (")[0];
        $("#t-fortschritt").style.width = Math.round((nr - 1) / gesamt * 100) + "%";
        messeSeite(s[0], p).then(function (r) {
          if (!r.fehler) { L.testSpeichern("seite", { seite: s[1], datei: s[0], profil: p.id, profilName: p.name.split(" (")[0], gruppe: r.gruppe, hz: r.hz, ziel: r.ziel, stufe: r.stufe, gpu: r.gpu, ruhig: r.ruhig, scroll: r.scroll }, { id: p.id }); }
          $("#t-tabelle tbody").insertAdjacentHTML("beforeend", ergebnisZeile(s[1], p, r));
          protokoll(s[1] + " · " + p.name.split(" (")[0] + ": " + (r.fehler ? r.fehler : "ruhig " + z(r.ruhig.fps, 0) + " fps (P95 " + z(r.ruhig.p95, 1) + " ms)" + (r.scroll ? ", scrollen " + z(r.scroll.fps, 0) + " fps (max " + z(r.scroll.max, 0) + " ms)" : "")));
          weiter();
        });
      })();
    });

    $("#t-hz").addEventListener("click", function () {
      $("#t-hz-erg").textContent = "Messe …";
      L.hzMessen().then(function (r) {
        var min = r.luecken.length ? Math.min.apply(null, r.luecken) : 0, max = r.luecken.length ? Math.max.apply(null, r.luecken) : 0;
        $("#t-hz-erg").innerHTML = r.hz ? "<b>" + r.hz + " Hz</b> (" + h(r.quelle) + "), Takt " + z(min, 2) + "–" + z(max, 2) + " ms " + '<button class="lz-knopf" id="t-hz-ok">Merken</button>' : "Nicht möglich – Tab im Vordergrund?";
        if (r.hz) { L.testSpeichern("hz", { hz: r.hz, quelle: r.quelle, min: min, max: max }, null); var b = $("#t-hz-ok"); if (b) { b.addEventListener("click", function () { L.hzSetzen(r.hz); kopfChips(); toast("Frequenz gemerkt."); }); } }
        protokoll("Frequenz: " + (r.hz || "?") + " Hz (" + r.quelle + ")");
      });
    });
    $("#t-gpu").addEventListener("click", function () {
      $("#t-gpu-erg").textContent = "Läuft … (3,5 Sekunden)";
      setTimeout(function () {
        gpuBench().then(function (r) {
          if (r.fehler) { $("#t-gpu-erg").textContent = r.fehler; return; }
          if (r.gpu) { L.meldeGpu(r.gpu); kopfChips(); }
          $("#t-gpu-erg").innerHTML = "<b>" + z(r.ms, 2) + " ms je Bild</b> (P95 " + z(r.p95, 2) + ", " + r.bilder + " Bilder) → <b>" + h(r.urteil) + "</b><br>" + h(r.gpu || "");
          L.testSpeichern("gpu", { ms: r.ms, p95: r.p95, urteil: r.urteil, gpu: r.gpu }, null);
          protokoll("Grafik-Benchmark: " + z(r.ms, 2) + " ms/Bild – " + r.urteil + " – " + (r.gpu || ""));
        });
      }, 80);
    });
    $("#t-video").addEventListener("click", function () {
      $("#t-video-erg").textContent = "Lädt das Video (13 MB) und springt …";
      videoTest("assets/yggdrasil/flug-1080.mp4").then(function (r) {
        if (r.fehler) { $("#t-video-erg").textContent = r.fehler; return; }
        $("#t-video-erg").innerHTML = "<b>" + z(r.proSek, 1) + " Sprünge je Sekunde</b> (Median " + z(r.med, 0) + " ms, P95 " + z(r.p95, 0) + " ms, längster " + z(r.max, 0) + " ms) → " + (r.proSek >= 30 ? "<b class=\"lz-gut\">flüssig</b>" : (r.proSek >= 15 ? "<b class=\"lz-mittel\">geht so</b>" : "<b class=\"lz-schlecht\">ruckelt – Einzelbilder nehmen</b>"));
        L.testSpeichern("video", { proSek: r.proSek, med: r.med, p95: r.p95, max: r.max }, null);
        protokoll("Video-Spulen: " + z(r.proSek, 1) + " Sprünge/s (Median " + z(r.med, 0) + " ms)");
      });
    });
    $("#t-tex").addEventListener("click", function () {
      $("#t-tex-erg").textContent = "Läuft …";
      var aus = [], i = 0, groessen = [2016, 3024, 4032];
      (function weiter() {
        if (i >= groessen.length) {
          $("#t-tex-erg").innerHTML = aus.join("<br>");
          protokoll("Texturen hochladen: " + aus.join(" | ").replace(/<[^>]+>/g, ""));
          return;
        }
        var k = groessen[i++];
        setTimeout(function () {
          texturTest(k).then(function (r) {
            if (r.fehler) { aus.push(k + ": " + r.fehler); }
            else { aus.push("<b>" + k + " px</b> (" + z(r.mb, 0) + " MB Grafikspeicher): laden + entpacken " + z(r.ladenMs, 0) + " ms, hochladen " + z(r.hochladenMs, 0) + " ms, Mipmaps + erstes Bild " + z(r.mipmapZeichnenMs, 0) + " ms → <b>Hänger " + z(r.gesamtMs, 0) + " ms</b>"); L.testSpeichern("textur", r, null); }
            weiter();
          });
        }, 60);
      })();
    });
  };

  /* ========================================================== 5. STATISTIK */
  var FARBEN = { handy: "#f472b6", tablet: "#a78bfa", schwach: "#fb923c", pc: "#7dd3fc", stark: "#4ade80", sonst: "#93a4c8" };

  // Einfaches Balkendiagramm als SVG: kategorien = ["Start", …], serien = [{ name, farbe, werte: [..] }]
  function balkenDiagramm(kategorien, serien, einheit, ziel) {
    var B = 760, H = 270, l = 44, r = 10, o = 14, u = 62, innen = B - l - r, hoehe = H - o - u;
    var max = 10;
    serien.forEach(function (s) { s.werte.forEach(function (v) { if (v != null && v > max) { max = v; } }); });
    if (ziel && ziel > max) { max = ziel; }
    max = Math.ceil(max / 10) * 10;
    var gruppeB = innen / Math.max(1, kategorien.length), bw = Math.max(5, Math.min(26, (gruppeB - 8) / Math.max(1, serien.length)));
    var svg = '<svg class="lz-diagramm" viewBox="0 0 ' + B + " " + H + '" role="img">';
    for (var t = 0; t <= 4; t++) {
      var y = o + hoehe - hoehe * t / 4;
      svg += '<line class="achse" x1="' + l + '" x2="' + (B - r) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (l - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(max * t / 4) + "</text>";
    }
    if (ziel) { var yz = o + hoehe - hoehe * ziel / max; svg += '<line x1="' + l + '" x2="' + (B - r) + '" y1="' + yz + '" y2="' + yz + '" stroke="#fbbf24" stroke-dasharray="4 4"/>'; }
    kategorien.forEach(function (k, i) {
      var x0 = l + i * gruppeB + (gruppeB - bw * serien.length) / 2;
      serien.forEach(function (s, j) {
        var v = s.werte[i];
        if (v == null) { return; }
        var bh = hoehe * Math.min(v, max) / max;
        svg += '<rect x="' + (x0 + j * bw) + '" y="' + (o + hoehe - bh) + '" width="' + (bw - 2) + '" height="' + bh + '" rx="3" fill="' + s.farbe + '"><title>' + h(s.name + ": " + z(v, 1) + " " + einheit) + "</title></rect>";
      });
      svg += '<text x="' + (l + i * gruppeB + gruppeB / 2) + '" y="' + (H - u + 14) + '" text-anchor="end" transform="rotate(-32 ' + (l + i * gruppeB + gruppeB / 2) + " " + (H - u + 14) + ')">' + h(k) + "</text>";
    });
    svg += "</svg>";
    var leg = '<div class="lz-legende">' + serien.map(function (s) { return '<span><i style="background:' + s.farbe + '"></i>' + h(s.name) + "</span>"; }).join("") + "</div>";
    return svg + leg;
  }

  function mehrfach(a) { var u = {}; a.forEach(function (x) { u[x] = 1; }); return Object.keys(u); }

  RENDER.statistik = function () {
    var root = $("#tab-statistik"), S = L.stats();
    var besuche = S.besuche.filter(function (b) { return !b.sim; }), tests = S.tests.filter(function (t) { return t.art === "seite"; });

    // Diagramm 1: echte Besuche, mittlere Bildrate je Seite und Gruppe
    var seitenNamen = mehrfach(besuche.map(function (b) { return b.s; })).sort();
    var gruppenV = mehrfach(besuche.map(function (b) { return b.g; }));
    var serien1 = gruppenV.map(function (g) {
      return { name: gruppenName(g), farbe: FARBEN[g] || FARBEN.sonst, werte: seitenNamen.map(function (s) {
        var l = besuche.filter(function (b) { return b.s === s && b.g === g; }), sum = 0, gew = 0;
        l.forEach(function (b) { sum += b.fps * Math.max(1, b.d); gew += Math.max(1, b.d); });
        return gew ? sum / gew : null;
      }) };
    });

    // Diagramm 2: Messläufe, ruhige Bildrate je Seite und Profil (jeweils der letzte)
    var seitenT = mehrfach(tests.map(function (t) { return t.werte.seite; }));
    var profile = mehrfach(tests.map(function (t) { return t.werte.profilName || t.werte.profil; }));
    var serien2 = profile.map(function (p, i) {
      var farben = ["#7dd3fc", "#f472b6", "#fbbf24", "#4ade80", "#a78bfa", "#fb923c", "#93a4c8", "#e2231a"];
      return { name: p, farbe: farben[i % farben.length], werte: seitenT.map(function (s) {
        var l = tests.filter(function (t) { return t.werte.seite === s && (t.werte.profilName || t.werte.profil) === p; });
        return l.length ? l[l.length - 1].werte.ruhig.fps : null;
      }) };
    });

    var letzte = tests.slice(-40).reverse().map(function (t) {
      var w = t.werte;
      return "<tr><td>" + datum(t.t) + "</td><td>" + h(w.seite) + "</td><td>" + h(w.profilName || w.profil) + "</td><td>" + h(gruppenName(w.gruppe)) + '</td><td class="zahl">' + z(w.ruhig.fps, 0) + '</td><td class="zahl">' + z(w.ruhig.p95, 1) + '</td><td class="zahl">' + (w.scroll ? z(w.scroll.fps, 0) : "–") + '</td><td class="zahl">' + (w.scroll ? z(w.scroll.max, 0) : "–") + "</td><td>" + h(kurzGpu(w.gpu || t.gpu)) + "</td></tr>";
    }).join("");
    var einzel = S.tests.filter(function (t) { return t.art !== "seite"; }).slice(-25).reverse().map(function (t) {
      var w = t.werte, txt = t.art === "hz" ? (w.hz + " Hz (" + w.quelle + ")") : (t.art === "gpu" ? (z(w.ms, 2) + " ms/Bild – " + w.urteil) : (t.art === "video" ? (z(w.proSek, 1) + " Sprünge/s") : (t.art === "textur" ? (w.kante + " px: " + z(w.gesamtMs, 0) + " ms") : "")));
      return "<tr><td>" + datum(t.t) + "</td><td>" + h(t.art) + "</td><td>" + h(txt) + "</td><td>" + h(kurzGpu(t.gpu)) + "</td></tr>";
    }).join("");
    var besucheT = S.besuche.slice(-30).reverse().map(function (b) {
      return "<tr><td>" + datum(b.t) + "</td><td>" + h(b.s) + "</td><td>" + h(gruppenName(b.g)) + '</td><td class="zahl">' + z(b.fps, 0) + '</td><td class="zahl">' + z(b.p5, 0) + '</td><td class="zahl">' + b.h + '</td><td class="zahl">' + b.st + "</td><td>" + (b.hz || "–") + " Hz</td><td>" + h(kurzGpu(b.gpu)) + (b.sim ? " (Simulation)" : "") + "</td></tr>";
    }).join("");

    root.innerHTML =
      '<div class="lz-raster"><div class="lz-karte lz-karte--breit"><h2>Statistik dieses Geräts</h2>' +
      "<p>Gesammelt wird <b>nur in diesem Browser</b> (localStorage): jeder Besuch einer Seite mit mindestens zwei Sekunden Animation und jeder Test hier. Um mehrere Geräte (Laptop, Handy, PC) zusammenzuführen: auf jedem exportieren, hier einlesen.</p>" +
      '<div class="lz-live"><div><b>' + S.besuche.length + "</b><span>Besuche</span></div><div><b>" + S.tests.length + "</b><span>Tests</span></div><div><b>" + mehrfach(S.besuche.concat(S.tests).map(function (x) { return kurzGpu(x.gpu); })).filter(Boolean).length + "</b><span>Grafikkarten</span></div><div><b>" + mehrfach(S.besuche.map(function (b) { return b.s; })).length + "</b><span>Seiten gesehen</span></div></div>" +
      '<div class="lz-zeile"><button class="lz-knopf" id="s-export">Alles exportieren (Datei)</button><button class="lz-knopf" id="s-kopie">Als Text kopieren</button><button class="lz-knopf" id="s-import">Einlesen …</button><button class="lz-knopf" id="s-tests-weg">Nur Tests löschen</button><button class="lz-knopf" id="s-weg">Alles löschen</button></div>' +
      '<div id="s-importfeld" hidden><textarea id="s-text" placeholder="Hier den exportierten Text einfügen"></textarea><div class="lz-zeile"><button class="lz-knopf lz-knopf--gold" id="s-import-los">Einlesen und zusammenführen</button></div></div></div>' +
      '<div class="lz-karte lz-karte--breit"><h2>Bildrate echter Besuche je Seite</h2><p>Mittel über die Besuchsdauer, je Gerätegruppe. Gestrichelt: 60 fps.</p>' +
      (besuche.length ? balkenDiagramm(seitenNamen, serien1, "fps", 60) : '<p class="lz-leise">Noch keine Besuche gesammelt – öffne ein paar Seiten (mit mindestens zwei Sekunden Animation).</p>') + "</div>" +
      '<div class="lz-karte lz-karte--breit"><h2>Messläufe (Reiter „Tests“): Bildrate ruhig</h2><p>Der jeweils letzte Messlauf je Seite und Profil.</p>' +
      (tests.length ? balkenDiagramm(seitenT, serien2, "fps", 60) : '<p class="lz-leise">Noch keine Messläufe – starte im Reiter „Tests“ einen.</p>') + "</div>" +
      '<div class="lz-karte lz-karte--breit"><h2>Letzte Messläufe</h2><div style="overflow-x:auto"><table class="lz-tab-l"><thead><tr><th>Wann</th><th>Seite</th><th>Profil</th><th>Gruppe</th><th class="zahl">fps ruhig</th><th class="zahl">P95 ms</th><th class="zahl">fps scrollen</th><th class="zahl">max ms</th><th>Grafik</th></tr></thead><tbody>' + (letzte || '<tr><td colspan="9" class="lz-leise">noch nichts</td></tr>') + "</tbody></table></div></div>" +
      '<div class="lz-karte"><h2>Einzeltests</h2><table class="lz-tab-l"><thead><tr><th>Wann</th><th>Art</th><th>Ergebnis</th><th>Grafik</th></tr></thead><tbody>' + (einzel || '<tr><td colspan="4" class="lz-leise">noch nichts</td></tr>') + "</tbody></table></div>" +
      '<div class="lz-karte"><h2>Letzte echte Besuche</h2><div style="overflow-x:auto"><table class="lz-tab-l"><thead><tr><th>Wann</th><th>Seite</th><th>Gruppe</th><th class="zahl">fps</th><th class="zahl">schlechtester</th><th class="zahl">Hänger</th><th class="zahl">Stufe</th><th>Hz</th><th>Grafik</th></tr></thead><tbody>' + (besucheT || '<tr><td colspan="9" class="lz-leise">noch nichts</td></tr>') + "</tbody></table></div></div></div>";

    function exportText() { return JSON.stringify(L.stats(), null, 1); }
    $("#s-export").addEventListener("click", function () { herunterladen("mude-leistung-statistik-" + new Date().toISOString().slice(0, 10) + ".json", exportText()); });
    $("#s-kopie").addEventListener("click", function () { kopieren(exportText()); });
    $("#s-import").addEventListener("click", function () { $("#s-importfeld").hidden = !$("#s-importfeld").hidden; });
    $("#s-import-los").addEventListener("click", function () {
      try { var n = L.statsImport($("#s-text").value); toast(n + " neue Einträge übernommen."); RENDER.statistik(); }
      catch (e) { toast("Das ist kein gültiger Export."); }
    });
    $("#s-tests-weg").addEventListener("click", function () { if (window.confirm("Alle Tests dieses Geräts löschen?")) { L.statsLeeren("tests"); RENDER.statistik(); } });
    $("#s-weg").addEventListener("click", function () { if (window.confirm("Die ganze Statistik dieses Geräts löschen?")) { L.statsLeeren(); RENDER.statistik(); } });
  };

  /* ============================================================== 6. BERICHT */
  RENDER.bericht = function () {
    var root = $("#tab-bericht");
    var vor = (DATEN.vorher || []).map(function (r) {
      return "<tr><td>" + h(r.seite) + '</td><td class="zahl">' + z(r.ruhig, 1) + ' %</td><td class="zahl">' + (r.scroll == null ? "–" : z(r.scroll, 1) + " %") + '</td><td class="zahl">' + h(r.vram) + " MB</td><td>" + h(r.haenger) + "</td></tr>";
    }).join("");
    var nach = DATEN.nachher || [];
    var nachT = nach.length ? nach.map(function (r) {
      return "<tr><td>" + h(r.seite) + '</td><td class="zahl">' + z(r.ruhig, 1) + ' %</td><td class="zahl">' + (r.scroll == null ? "–" : z(r.scroll, 1) + " %") + '</td><td class="zahl">' + h(r.vram) + " MB</td><td>" + h(r.haenger || "") + "</td></tr>";
    }).join("") : "";
    var bremse = Object.keys(DATEN.ohneBremse || {}).map(function (k) {
      return "<tr><td>" + h(k) + '</td><td class="zahl">' + DATEN.ohneBremse[k] + " %</td></tr>";
    }).join("");
    var gewicht = Object.keys(DATEN.gewichtVorher || {}).map(function (k) {
      var a = DATEN.gewichtVorher[k], b = (DATEN.gewichtNachher || {})[k];
      return "<tr><td>" + h(k) + '</td><td class="zahl">' + z(a, 2) + ' MB</td><td class="zahl">' + (b == null ? "–" : z(b, 2) + " MB") + "</td></tr>";
    }).join("");
    var befunde = (DATEN.befunde || []).map(function (b) {
      var st = b.status === "erledigt" ? '<span class="lz-chip lz-chip--gruen">erledigt</span>' : '<span class="lz-chip lz-chip--gold">offen</span>';
      return "<li><b>" + b.nr + ". " + h(b.titel) + "</b> " + st + '<br><span class="lz-leise">Befund: ' + h(b.text) + "</span><br>" + h(b.tat) + "</li>";
    }).join("");
    root.innerHTML =
      '<div class="lz-raster"><div class="lz-karte lz-karte--breit"><h2>Bericht zur Leistung</h2><p>Gemessen auf: ' + h(DATEN.messgeraet || "") + ".<br>Gemeldet vom Inhaber: " + h(DATEN.laptop || "") + "</p>" +
      '<div class="lz-warnung">Die Messungen stammen von einem <b>Desktop-PC</b>, nicht vom Gaming-Laptop. Die Last ist hier der günstige Fall; auf einem 165-Hz-Laptop kommen bis zu 2,7-mal so viele Bilder dazu – das fängt der neue Deckel ab. Echte Zahlen vom Laptop liefern „Tests“ und die Messanzeige <code>?perf</code>.</div></div>' +
      '<div class="lz-karte lz-karte--breit"><h2>Grafikkarten-Last vorher</h2><p>RTX 3050 bei 60 Hz, 1920 × 1080 (Windows-Leistungsindikator „GPU Engine 3D“).</p><div style="overflow-x:auto"><table class="lz-tab-l"><thead><tr><th>Seite</th><th class="zahl">ruhig</th><th class="zahl">scrollen</th><th class="zahl">Video-RAM</th><th>auffällig</th></tr></thead><tbody>' + vor + "</tbody></table></div></div>" +
      '<div class="lz-karte lz-karte--breit"><h2>Grafikkarten-Last nachher</h2>' + (nachT ? '<div style="overflow-x:auto"><table class="lz-tab-l"><thead><tr><th>Seite</th><th class="zahl">ruhig</th><th class="zahl">scrollen</th><th class="zahl">Video-RAM</th><th>auffällig</th></tr></thead><tbody>' + nachT + "</tbody></table></div>" : '<p class="lz-leise">Wird nach dem Messlauf ergänzt.</p>') + "</div>" +
      '<div class="lz-karte"><h2>Ohne Bildraten-Bremse</h2><p>Alte Fassung mit unbegrenzter Bildrate (so, als hätte der Bildschirm sehr viele Hz): so stark lasteten die Seiten die RTX 3050 aus. Jetzt halten sie bei 60 fps die Werte oben.</p><table class="lz-tab-l"><thead><tr><th>Seite</th><th class="zahl">GPU-Last</th></tr></thead><tbody>' + bremse + "</tbody></table></div>" +
      '<div class="lz-karte"><h2>Download je Seite</h2><table class="lz-tab-l"><thead><tr><th>Seite</th><th class="zahl">vorher</th><th class="zahl">nachher</th></tr></thead><tbody>' + gewicht + "</tbody></table></div>" +
      '<div class="lz-karte"><h2>Was bei dir zu prüfen ist</h2><ul class="lz-liste"><li><b>Welche Grafikkarte rechnet?</b> Bei einem Laptop mit RTX 4060 und eingebauter Grafik nimmt Chrome oft die schwache. Windows → Einstellungen → System → Bildschirm → Grafik → Chrome → Optionen → Hohe Leistung, Chrome neu starten, dann <code>chrome://gpu</code> prüfen.</li>' +
      "<li><b>Netzteil und Energiesparmodus:</b> Auf dem Akku drosseln Windows, Treiber und Chrome die Grafikkarte stark.</li>" +
      "<li><b>Messanzeige:</b> <code>?perf</code> an die Adresse hängen (z. B. <code>geschichte-v3.html?perf</code>); Klick auf die Anzeige kopiert einen Bericht, den du mir schicken kannst.</li>" +
      '<li><b>Tests:</b> Reiter „Tests“ → Grafik-Benchmark und Messlauf mit „Dieses Gerät“; danach im Reiter „Statistik“ exportieren.</li></ul></div>' +
      '<div class="lz-karte lz-karte--breit"><h2>Was geändert wurde</h2><ol class="lz-liste">' + befunde + "</ol></div></div>";
  };

  /* ------------------------------------------------------------------ Start */
  kopfChips();
  setInterval(kopfChips, 1500);
  var hash = window.location.hash.slice(1);
  zeigeTab(RENDER[hash] ? hash : "uebersicht");
  window.addEventListener("hashchange", function () { var n = window.location.hash.slice(1); if (RENDER[n]) { zeigeTab(n); } });
  // Die Einstellungen haben sich geändert (anderer Tab, Server): Reiter nachziehen, außer man tippt gerade
  L.onAenderung(function (l, grund) {
    kopfChips();
    if (grund === "einstellung" && !selbst && !$("#tab-einstellungen").hidden) {
      var a = document.activeElement;
      if (!(a && a.closest && a.closest("#tab-einstellungen") && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) { RENDER.einstellungen(); }
    }
  });
  L.siteHolen({ sofort: true, frisch: true }).then(function () { kopfChips(); });
  window.LZ_DASHBOARD = { gpuBench: gpuBench, videoTest: videoTest, texturTest: texturTest, messeSeite: messeSeite, GERAETE: GERAETE, SEITEN: SEITEN };
})();
