/* ==========================================================================
   Dauer-Animationen pausieren, solange man sie nicht sieht (25.12.2026)

   Drehende Ringe, Roboter und Strahlen liefen auch weiter, wenn sie weit weg vom Bild waren. Dieses Skript setzt an
   Bereiche, die gerade nicht im Bild sind, die Klasse „ruht“; css/style-v3.css hält dort die Animationen an. Kommt der
   Bereich in die Nähe (200 Pixel vorher), laufen sie an derselben Stelle weiter – man sieht keinen Unterschied.

   Einbau: <script defer src="js/ruhe.js" data-ruhe=".cm-bot, .cm-orbit"></script>
   Szenen der Startseite schaltet js/start-v3.js selbst (sie stehen fest im Bild und werden nur unsichtbar).
   ========================================================================== */
(function () {
  "use strict";
  var ich = document.currentScript, wahl = ich && ich.getAttribute("data-ruhe");
  if (!wahl || !("IntersectionObserver" in window)) { return; }
  var wache = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle("ruht", !e.isIntersecting); });
  }, { rootMargin: "200px 0px" });
  Array.prototype.forEach.call(document.querySelectorAll(wahl), function (el) { wache.observe(el); });
})();
