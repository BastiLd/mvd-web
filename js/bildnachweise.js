/* ==========================================================================
   Bildnachweise (bildnachweise.html)

   Baut die beiden Listen aus js/welten-bilder.js:
     - Fotos: Bild, Welt, Fotograf, Lizenz (Link) und Quelle (Link)
     - KI-Bilder: Bild und Welt
   Die Namen der Welten kommen aus js/multiversum-daten.js.
   ========================================================================== */

(function () {
  "use strict";

  var W = window.MUDE_WELTBILDER;
  var D = window.MUDE_MULTIVERSUM;
  var fotos = document.getElementById("bn-fotos");
  var ki = document.getElementById("bn-ki");
  if (!W || !fotos || !ki) { return; }

  var namen = {};
  if (D) {
    (D.universen || []).forEach(function (u) { namen[u.id] = (u.erde || u.titel || "") + (u.name ? " – " + u.name : ""); });
  }
  namen["universum-31081939"] = "Erde-31081939 – MUDE Ursprungs-Universum";
  namen["delta-38-e"] = "Delta-38 e – MittelKaps MUDE-Planet";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c];
    });
  }

  function eintrag(b) {
    var li = document.createElement("li");
    li.className = "bn-eintrag";
    var name = namen[b.id] || W.titel(b);
    var html = '<img src="' + esc(W.klein ? W.klein(b) : W.datei(b)) + '" alt="' + esc(b.alt) + '" width="96" height="96" loading="lazy" decoding="async">' +
      '<div class="bn-eintrag__text"><p class="bn-eintrag__welt">' + esc(name) + "</p>";
    if (b.foto) {
      var f = b.foto;
      var lizenz = f.lizenzUrl ? '<a href="' + esc(f.lizenzUrl) + '" target="_blank" rel="noopener">' + esc(f.lizenz) + "</a>" : esc(f.lizenz);
      html += '<p class="bn-eintrag__foto">Foto: ' + esc(f.autor) + " · " + lizenz +
        (f.seite ? ' · <a href="' + esc(f.seite) + '" target="_blank" rel="noopener">Quelle</a>' : "") + "</p>";
      if (f.titel) { html += '<p class="bn-eintrag__titel">„' + esc(f.titel) + "“</p>"; }
    } else {
      html += '<p class="bn-eintrag__foto">KI-Bild (Higgsfield)</p>';
    }
    li.innerHTML = html + "</div>";
    return li;
  }

  W.liste.forEach(function (b) {
    (b.foto ? fotos : ki).appendChild(eintrag(b));
  });
})();
