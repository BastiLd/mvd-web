/* ==========================================================================
   Startseite am Handy – wie ein Onboarding

   Statt der langen Scroll-Seite gibt es 6 Bildschirme mit je einer Sache und
   unten einem Knopf „Weiter“. Beim Wechsel wird die Seite leicht
   unscharf und gleitet zur Seite, die neue kommt von der anderen Seite herein.

   Gilt nur auf schmalen Bildschirmen (unter 760 px) – die Zeile im Kopf von
   index.html setzt html.handy. Die Texte stehen hier eigens in Kurzform.
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  if (!root.classList.contains("handy")) { return; }

  var DISCORD = "https://discord.gg/M64PfNtug2";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Die Karten-Bilder haben oben eine eingebaute Überschrift – sie wird weggeschnitten (css)
  function bild(datei, klasse) {
    return '<img class="hb__bild ' + (klasse || "") + '" src="assets/images/' + datei + '" alt="">';
  }

  var SEITEN = [
    '<div class="hb__titel"><img class="hb__still" src="assets/images/hero-video-poster.jpg" alt="Marvel Universe – Logo im Weltall"></div>' +
      '<h2 class="hb__marke">Marvel Universe Deutsch</h2>' +
      '<p>Ein Netzwerk deutscher Marvel-Creator – eigenständig, aber gemeinsam stärker.</p>',

    bild("HAUPT.jpg", "hb__bild--ganz") +
      '<h2>Die <span class="hl">Vision</span></h2>' +
      '<p>Eine zentrale Anlaufstelle für Marvel auf Deutsch. Wir stehen ganz am Anfang und suchen die ersten Creator.</p>',

    '<div class="hb__rad"></div>' +
      '<h2><span class="hl">Gemeinsam</span></h2>' +
      '<p>Du bringst etwas ein, und du bekommst etwas zurück.</p>',

    bild("karte-kanal.jpg") +
      '<h2>Dein Kanal <span class="hl">bleibt deiner</span></h2>' +
      '<p>Du behältst deine Kanäle und deine Marke. Dazu kommt ein gemeinsamer Kanal: „Marvel Universe DE“.</p>',

    bild("karte-vorteile.jpg") +
      '<h2>Das hast du <span class="hl">davon</span></h2>' +
      '<p>Gegenseitige Werbung, Kollaborationen und ein gemeinsamer Kanal. Wie viel Zeit du einbringst, bestimmst du selbst.</p>',

    '<h2>Sei von <span class="hl">Anfang an</span> dabei</h2>' +
      '<p>Melde dich – Kontakt läuft über Discord.</p>' +
      '<a class="btn btn--discord hb__discord" href="' + DISCORD + '" target="_blank" rel="noopener">Zum Discord-Server</a>' +
      '<a class="hb__weg" href="creator-v3.html">So funktioniert es</a>' +
      '<a class="hb__weg" href="geschichte-v3.html">Geschichte</a>' +
      '<a class="hb__weg" href="multiversum.html">Multiversum</a>' +
      '<a class="hb__weg" href="community-v3.html">Community</a>' +
      '<p class="hb__recht"><a href="impressum.html">Impressum</a> · <a href="datenschutz.html">Datenschutz</a></p>'
  ];
  var N = SEITEN.length;

  var box = document.createElement("div");
  box.className = "hb";
  box.innerHTML =
    '<div class="hb__oben">' +
      '<button type="button" class="hb__klein hb__zurueck">Zurück</button>' +
      '<div class="hb__punkte" aria-hidden="true">' + new Array(N + 1).join("<i></i>") + '</div>' +
      '<button type="button" class="hb__klein hb__ueber">Überspringen</button>' +
    '</div>' +
    '<div class="hb__buehne">' +
      SEITEN.map(function (s, i) {
        return '<section class="hb__seite" aria-label="Schritt ' + (i + 1) + " von " + N + '">' + s + '</section>';
      }).join("") +
    '</div>' +
    '<button type="button" class="hb__weiter">Weiter</button>';

  document.body.appendChild(box);

  var seiten = box.querySelectorAll(".hb__seite");
  var punkte = box.querySelectorAll(".hb__punkte i");
  var weiter = box.querySelector(".hb__weiter");
  var zurueck = box.querySelector(".hb__zurueck");
  var ueber = box.querySelector(".hb__ueber");
  var nr = -1, laeuft = false;

  // Das Diagramm ist schon gezeichnet (js/team-rad.js) – hierher umziehen
  var rad = document.getElementById("team-rad");
  if (rad) { box.querySelector(".hb__rad").appendChild(rad); }

  function zeige(i) {
    nr = i;
    for (var k = 0; k < N; k++) {
      seiten[k].classList.toggle("ist-da", k === i);
      punkte[k].classList.toggle("ist-da", k === i);
    }
    seiten[i].scrollTop = 0;
    zurueck.style.visibility = i === 0 ? "hidden" : "";
    ueber.style.visibility = i === N - 1 ? "hidden" : "";
    weiter.style.display = i === N - 1 ? "none" : "";
  }

  /* --------------------------------------------------------------- Wechsel */
  // Die alte Seite wird leicht unscharf und gleitet weg, die neue kommt von der anderen Seite herein.
  // Weiter: nach links weg, von rechts herein. Zurück: umgekehrt.
  function wechsle(i) {
    if (laeuft || i === nr || i < 0 || i >= N) { return; }
    if (ruhig || !box.animate) { zeige(i); return; }
    laeuft = true;
    var richtung = i > nr ? 1 : -1;
    var alt = seiten[nr], neu = seiten[i];
    var wie = { duration: 420, easing: "cubic-bezier(.45,0,.2,1)", fill: "both" };

    zeige(i);
    alt.classList.add("geht");
    var raus = alt.animate([
      { transform: "none", filter: "blur(0px)", opacity: 1 },
      { transform: "translateX(" + (-105 * richtung) + "%)", filter: "blur(8px)", opacity: 0 }
    ], wie);
    var rein = neu.animate([
      { transform: "translateX(" + (105 * richtung) + "%)", filter: "blur(8px)", opacity: 0 },
      { transform: "none", filter: "blur(0px)", opacity: 1 }
    ], wie);
    rein.onfinish = function () {
      alt.classList.remove("geht");
      raus.cancel();
      rein.cancel();
      laeuft = false;
    };
  }

  weiter.addEventListener("click", function () { wechsle(nr + 1); });
  zurueck.addEventListener("click", function () { wechsle(nr - 1); });
  ueber.addEventListener("click", function () { wechsle(N - 1); });

  // Menü-Punkte „Die Idee“ und „Kontakt“ sowie alte Sprungmarken
  var ZIEL = { "#top": 0, "#idee": 1, "#creator": 3, "#kontakt": 5 };
  window.addEventListener("hashchange", function () {
    var z = ZIEL[location.hash];
    if (z !== undefined) { wechsle(z); }
  });

  zeige(ZIEL[location.hash] || 0);
})();
