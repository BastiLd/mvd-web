/* ==========================================================================
   Schalter Doomsday-Look ↔ normale Version (Startseite „Die Idee“)

   Ein Knopf links unten über dem Icon-Schalter. Die Wahl wird im Browser
   gespeichert (localStorage „mude-doomsday-wahl“ = an|aus) und gilt dann auf
   allen Seiten, auch beim nächsten Besuch – die kleine Zeile im <head> jeder
   Seite (tools/v3-chrome.py) liest sie. Der Klick stellt sofort um, ohne
   Neuladen (Farben, Risse); das Glas im Hintergrund folgt beim nächsten Laden.
   ?doomsday=an|aus in der Adresse geht für den Tab weiterhin vor.
   ========================================================================== */
(function () {
  "use strict";
  var root = document.documentElement;
  var an = root.classList.contains("doomsday");
  var dezember = new Date().getMonth() === 11;
  // Außerhalb des Dezembers nur zeigen, wenn jemand den Look selbst eingeschaltet hat
  if (!dezember && !an) { return; }

  var k = document.createElement("button");
  k.type = "button";
  function beschriften() {
    k.className = "doom-schalter" + (an ? " ist-an" : "");
    k.setAttribute("aria-pressed", an ? "true" : "false");
    k.innerHTML = '<span class="doom-schalter__punkt" aria-hidden="true"></span>' + (an ? "Zur normalen Version" : "Doomsday-Look an");
    k.title = an ? "Doomsday-Look auf allen Seiten ausschalten" : "Doomsday-Look auf allen Seiten einschalten";
  }
  beschriften();
  // Sofort umschalten, ohne Neuladen: Farben über die Klasse, die Risse werden ein- bzw. ausgeblendet
  // (beim ersten Einschalten baut js/doomsday.js sie neu). Die Wahl gilt danach auf allen Seiten.
  k.addEventListener("click", function () {
    an = !an;
    try {
      localStorage.setItem("mude-doomsday-wahl", an ? "an" : "aus");
      sessionStorage.removeItem("mude-doomsday");
    } catch (e) { /* ohne Speicher: gilt nur für diese Seite */ }
    root.classList.toggle("doomsday", an);
    if (an && !window.MUDE_DOOMSDAY) {
      var s = document.createElement("script");
      s.src = "js/doomsday.js?neu=" + Date.now();
      document.body.appendChild(s);
    }
    if (/[?&]doomsday=(an|aus)/.test(location.search) && history.replaceState) {
      history.replaceState(null, "", location.href.replace(/([?&])doomsday=(an|aus)&?/, "$1").replace(/[?&](#|$)/, "$1"));
    }
    beschriften();
    try { window.dispatchEvent(new CustomEvent("mude:doomsday", { detail: { an: an } })); } catch (e) { /* alt */ }
  });
  document.body.appendChild(k);
})();
