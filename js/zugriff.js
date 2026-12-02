/* ==========================================================================
   Zugriff-Knöpfe auf der Creator-Seite (creator-v3.html)

   Die Texte stehen nur einmal im HTML: unten im Abschnitt „Zugriff“, ein
   <details class="qa2 qa2--zugriff" data-zugriff="…"> pro Plattform.
   Dieses Skript kopiert jeden Knopf zusätzlich an das Ende seines Kanal-
   Abschnitts oben (an die Stelle <div class="zg-slot" data-zugriff="…">).
   So kann man den Zugriff direkt beim Kanal lesen und unten trotzdem alles
   auf einen Blick sehen.

   Muss VOR js/qa.js laufen (im HTML davor eingebunden), damit qa.js auch die
   Kopien zum Auf- und Zuklappen einrichtet. Ohne JavaScript fehlen nur die
   Kopien oben – unten steht weiterhin alles.
   ========================================================================== */

(function () {
  "use strict";

  var quelle = document.getElementById("zugriff");
  if (!quelle) { return; }

  var slots = document.querySelectorAll(".zg-slot[data-zugriff]");
  Array.prototype.forEach.call(slots, function (slot) {
    var name = slot.getAttribute("data-zugriff");
    var original = quelle.querySelector('details.qa2--zugriff[data-zugriff="' + name + '"]');
    if (!original) { return; }

    var kopie = original.cloneNode(true);
    kopie.open = false;
    kopie.classList.add("zg-kopie");
    slot.parentNode.replaceChild(kopie, slot);
  });
})();
