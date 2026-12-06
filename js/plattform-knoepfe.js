/* ==========================================================================
   Plattform-Knöpfe – Creator-Seite, Bereich „Allgemein“ (06.12.2026)

   Manche Fragen gelten für alle Plattformen, die Antwort ist aber je
   Plattform ein bisschen anders (z. B. „Soll ich auf meinen eigenen Kanälen
   auf MUDE hinweisen?“). Im HTML steht so eine Frage nur einmal, darin eine
   Reihe Knöpfe (YouTube, Twitch …) und darunter je Plattform die Antwort –
   wortwörtlich so, wie sie vorher beim jeweiligen Kanal stand.

   Dieses Skript zeigt immer nur die Antwort der gewählten Plattform.
   Ohne JavaScript stehen alle Antworten einfach untereinander.

   Aufbau im HTML:
     <div class="pf-wahl" data-pf-wahl>
       <div class="pf-wahl__knoepfe" role="tablist">
         <button role="tab" aria-controls="ID" aria-selected="true">…</button> …
       </div>
       <div class="pf-wahl__inhalt" role="tabpanel" id="ID">…</div> …
     </div>
   Bedienung: Klick/Tippen, oder mit der Tastatur Pfeil links/rechts, Pos1, Ende.
   ========================================================================== */

(function () {
  "use strict";

  Array.prototype.forEach.call(document.querySelectorAll("[data-pf-wahl]"), function (wahl) {
    var knoepfe = Array.prototype.slice.call(wahl.querySelectorAll('[role="tab"]'));
    if (!knoepfe.length) { return; }

    function waehle(knopf, fokus) {
      knoepfe.forEach(function (k) {
        var an = k === knopf;
        k.setAttribute("aria-selected", an ? "true" : "false");
        k.tabIndex = an ? 0 : -1;
        var inhalt = document.getElementById(k.getAttribute("aria-controls"));
        if (inhalt) { inhalt.hidden = !an; }
      });
      if (fokus) { knopf.focus(); }
    }

    knoepfe.forEach(function (k, i) {
      k.addEventListener("click", function () { waehle(k, false); });
      k.addEventListener("keydown", function (e) {
        var ziel = null;
        if (e.key === "ArrowRight") { ziel = i + 1; }
        else if (e.key === "ArrowLeft") { ziel = i - 1; }
        else if (e.key === "Home") { ziel = 0; }
        else if (e.key === "End") { ziel = knoepfe.length - 1; }
        if (ziel === null) { return; }
        e.preventDefault();
        waehle(knoepfe[(ziel + knoepfe.length) % knoepfe.length], true);
      });
    });

    var start = knoepfe.filter(function (k) { return k.getAttribute("aria-selected") === "true"; })[0] || knoepfe[0];
    waehle(start, false);
  });
})();
