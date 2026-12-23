/* ==========================================================================
   MUDE – Schalter „Live-Version | Letzte Version“ (Nutzer, 23.12.2026)

   Vom Multiversum gibt es immer genau ZWEI Versionen:
     Live-Version     die aktuellen Dateien in js/ (multiversum-daten.js,
                      multiversum-erden-mehr.js, multiversum-welten.js,
                      multiversum-karte-mehr.js). Jede Änderung kommt hierher.
     Letzte Version   der feste Stand vom 23.12.2026 in js/letzte-version/ – so
                      war alles VOR der großen Prüfung der Erdennummern.
                      Diese Dateien werden NIE geändert, NIE neu erzeugt und NIE
                      durch eine neuere Version ersetzt.

   So geht es: Die Seite lädt immer die Live-Dateien. Ist „Letzte Version“ gewählt,
   hängt dieses Skript danach die festen Dateien an; sie überschreiben die
   Live-Daten, bevor das Skript der Seite losläuft. Für die Live-Version ändert
   sich dadurch gar nichts.

   Einbau (nach den Daten, vor dem Skript der Seite, OHNE defer):
     <script src="js/version-wahl.js" data-letzte="multiversum-daten.js …"></script>
   und an der gewünschten Stelle: <div class="vs" id="version-schalter"></div>

   Die Wahl gilt nur für diesen Tab (sessionStorage). Ein neuer Besuch beginnt
   immer mit der Live-Version. Zum Verlinken: ?version=letzte oder ?version=live.
   ========================================================================== */
(function () {
  "use strict";
  var STAND = "23.12.2026";
  var WAHL = "mude-version", MERK = "mude-version-merk";
  var ich = document.currentScript, ausAdresse = /[?&]version=(live|letzte)\b/.exec(window.location.search);
  var wahl = ausAdresse ? ausAdresse[1] : "live", speicher = true;
  try {
    if (ausAdresse) { sessionStorage.setItem(WAHL, wahl); }
    wahl = sessionStorage.getItem(WAHL) === "letzte" ? "letzte" : "live";
  } catch (e) { speicher = false; }
  var letzte = wahl === "letzte";
  window.MUDE_VERSION = { letzte: letzte, stand: STAND };

  if (letzte) {
    document.documentElement.classList.add("version-letzte");
    // Diese Zeilen laufen, während der Browser die Seite noch liest: So stehen die festen Dateien
    // genau hier in der Reihe – nach den Live-Daten und vor dem Skript der Seite.
    ((ich && ich.getAttribute("data-letzte")) || "").split(/\s+/).forEach(function (datei) {
      if (/^[a-z-]+\.js$/.test(datei)) { document.write('<script defer src="js/letzte-version/' + datei + '"><\/script>'); }
    });
  }

  /* ---- Beim Umschalten lädt die Seite neu. Suche, Gruppe, offene Zeilen und Stelle bleiben. ---- */
  var FELDER = ["mt-suche", "mt-gruppe", "mt-unlogisch"];
  function el(id) { return document.getElementById(id); }
  function merken() {
    var m = { y: window.pageYOffset, felder: {}, offen: [], rahmen: 0 };
    FELDER.forEach(function (id) { var f = el(id); if (f) { m.felder[id] = f.type === "checkbox" ? f.checked : f.value; } });
    Array.prototype.forEach.call(document.querySelectorAll(".mt-zeile.is-offen"), function (z) { m.offen.push(z.getAttribute("data-key")); });
    if (el("mt-rahmen")) { m.rahmen = el("mt-rahmen").scrollTop; }
    sessionStorage.setItem(MERK, JSON.stringify(m));
  }
  function erinnern() {
    var m = null;
    try { m = JSON.parse(sessionStorage.getItem(MERK)); sessionStorage.removeItem(MERK); } catch (e) { /* egal */ }
    if (!m) { return; }
    // „ohne-intro“ (nur für das Neuladen gebraucht) wieder aus der Adresse nehmen
    adresse(function (p) { p.delete("ohne-intro"); });
    FELDER.forEach(function (id) {
      var f = el(id);
      if (!f || m.felder[id] === undefined) { return; }
      if (f.type === "checkbox") { f.checked = m.felder[id]; } else { f.value = m.felder[id]; if (f.value !== m.felder[id]) { f.value = ""; } }
    });
    if (el("mt-gruppe")) { el("mt-gruppe").dispatchEvent(new Event("change")); }   // zeichnet die Tabelle neu
    m.offen.forEach(function (key) {
      Array.prototype.some.call(document.querySelectorAll(".mt-zeile"), function (z) {
        if (z.getAttribute("data-key") !== key) { return false; }
        if (!z.classList.contains("is-offen")) { z.click(); }
        return true;
      });
    });
    if (el("mt-rahmen")) { el("mt-rahmen").scrollTop = m.rahmen; }
    window.scrollTo(0, m.y);
  }
  function adresse(tu) {
    try {
      var u = new URL(window.location.href);
      tu(u.searchParams);
      var neu = u.pathname + u.search.replace(/=(?=&|$)/g, "") + u.hash;
      if (neu !== window.location.pathname + window.location.search + window.location.hash) { window.history.replaceState(window.history.state, "", neu); }
    } catch (e) { /* egal */ }
  }
  function wechseln(neu) {
    if (neu === wahl) { return; }
    if (speicher) { try { sessionStorage.setItem(WAHL, neu); merken(); } catch (e) { speicher = false; } }
    adresse(function (p) {
      if (speicher) { p.delete("version"); } else { p.set("version", neu); }
      if (document.body.classList.contains("page-mv-wand") && window.location.hash.length < 2) { p.set("ohne-intro", ""); }
    });
    window.location.reload();
  }

  /* ---- Der Schalter selbst ---- */
  function bauen() {
    var platz = el("version-schalter");
    if (!platz) { return; }
    platz.setAttribute("role", "group");
    platz.setAttribute("aria-label", "Version des Multiversums");
    platz.innerHTML = [["live", "Live-Version", "Der aktuelle Stand"], ["letzte", "Letzte Version", "Der Stand vor der großen Prüfung aller Erdennummern (" + STAND + ")"]].map(function (v) {
      return '<button type="button" class="vs__knopf" data-version="' + v[0] + '" aria-pressed="' + (v[0] === wahl) + '" title="' + v[2] + '">' + v[1] + "</button>";
    }).join("") + (letzte ? '<span class="vs__stand">vor der großen Prüfung (' + STAND + ")</span>" : "");
    platz.addEventListener("click", function (e) {
      var k = e.target.closest("[data-version]");
      if (k) { wechseln(k.getAttribute("data-version")); }
    });
  }
  bauen();
  if (document.readyState === "complete") { erinnern(); } else { window.addEventListener("load", erinnern); }
})();
