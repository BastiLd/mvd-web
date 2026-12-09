/* ==========================================================================
   Schalter Doomsday-Look ↔ normale Version (Startseite „Die Idee“)

   Ein Knopf links unten über dem Icon-Schalter. Die Wahl wird im Browser
   gespeichert (localStorage „mude-doomsday-wahl“ = an|aus) und gilt dann auf
   allen Seiten, auch beim nächsten Besuch – die kleine Zeile im <head> jeder
   Seite (tools/v3-chrome.py) liest sie. Nach dem Klick lädt die Seite neu,
   damit sich alles (Farben, Risse, Shader-Szenen) sauber umstellt.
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
  k.className = "doom-schalter" + (an ? " ist-an" : "");
  k.setAttribute("aria-pressed", an ? "true" : "false");
  k.innerHTML = an
    ? '<span class="doom-schalter__punkt" aria-hidden="true"></span>Zur normalen Version'
    : '<span class="doom-schalter__punkt" aria-hidden="true"></span>Doomsday-Look an';
  k.title = an ? "Doomsday-Look auf allen Seiten ausschalten" : "Doomsday-Look auf allen Seiten einschalten";
  k.addEventListener("click", function () {
    try {
      localStorage.setItem("mude-doomsday-wahl", an ? "aus" : "an");
      sessionStorage.removeItem("mude-doomsday");
    } catch (e) { /* ohne Speicher: nur über die Adresse */ }
    var u = location.href.replace(/([?&])doomsday=(an|aus)&?/, "$1").replace(/[?&]$/, "");
    location.replace(u);
  });
  document.body.appendChild(k);
})();
