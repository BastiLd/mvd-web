/* ==========================================================================
   Menü-Gruppen (08.12.2026): "Geschichte" und "Multiversum" sind im Kopf je
   ein Aufklapp-Punkt mit mehreren Seiten darunter.

   Oben in der Leiste öffnet sich die Liste beim Darüberfahren (CSS), beim
   Tippen/Klicken und mit der Tastatur (Enter, Leertaste; Esc schließt).
   Im Handy-Menü klappt die Gruppe beim Tippen auf.

   Das Markup schreibt tools/v3-chrome.py:
     [data-navgrp] > button.navgrp__btn + .navgrp__list
   Ohne JavaScript bleibt die Liste oben per Hover/Fokus erreichbar (CSS).
   ========================================================================== */

(function () {
  "use strict";

  var gruppen = Array.prototype.slice.call(document.querySelectorAll("[data-navgrp]"));
  if (!gruppen.length) { return; }

  function knopf(g) { return g.querySelector(".navgrp__btn"); }
  function imMenue(g) { return !!g.closest(".menu"); }

  function setze(g, offen) {
    g.classList.toggle("is-open", offen);
    knopf(g).setAttribute("aria-expanded", offen ? "true" : "false");
  }

  function schliesseAndere(ausser) {
    gruppen.forEach(function (g) {
      if (g !== ausser && !imMenue(g)) { setze(g, false); }
    });
  }

  gruppen.forEach(function (g) {
    var b = knopf(g);
    if (!b) { return; }

    /* Im Handy-Menü steht die Gruppe der aktuellen Seite gleich offen. */
    if (imMenue(g) && g.hasAttribute("data-aktiv")) { setze(g, true); }

    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var offen = !g.classList.contains("is-open");
      if (!imMenue(g)) { schliesseAndere(g); }
      setze(g, offen);
    });

    g.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && g.classList.contains("is-open")) {
        setze(g, false);
        b.focus();
      }
    });

    /* Obere Leiste: Tab aus der Liste heraus schließt sie. */
    if (!imMenue(g)) {
      g.addEventListener("focusout", function (e) {
        if (!g.contains(e.relatedTarget)) { setze(g, false); }
      });
    }
  });

  document.addEventListener("click", function (e) {
    gruppen.forEach(function (g) {
      if (!imMenue(g) && !g.contains(e.target)) { setze(g, false); }
    });
  });
})();
