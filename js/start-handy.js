/* ==========================================================================
   Startseite am Handy – wie ein Onboarding

   Statt der langen Scroll-Seite gibt es 6 Bildschirme mit je einer Sache und
   unten einem Knopf „Weiter“. Beim Wechsel schwingt ein Fächer um die Ecke rechts
   unten: Schwarz und drei Farben mit Motion Blur, dahinter steht der nächste
   Bildschirm.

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
    '<div class="hb__titel"><canvas class="hb__zoom" width="1080" height="1080" aria-hidden="true"></canvas>' +
      '<img class="hb__still" src="assets/images/hero-video-poster.jpg" alt="Marvel Universe – Logo im Weltall"></div>' +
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
      '<p>Gegenseitige Werbung, gemeinsame Videos und Streams – und du gestaltest von Anfang an mit.</p>',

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

  var faecher = document.createElement("canvas");
  faecher.className = "hb-faecher";
  faecher.setAttribute("aria-hidden", "true");

  document.body.appendChild(box);
  document.body.appendChild(faecher);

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
    if (i === 0) { titelZurueck(); }
  }

  /* -------------------------------------------------- Titelbild: Zoom + Kippen */
  var titel = box.querySelector(".hb__titel");
  var canvas = box.querySelector(".hb__zoom");
  var still = box.querySelector(".hb__still");
  var bilder = [], ANZAHL = 41;

  function ladeZoom() {
    if (ruhig || bilder.length) { return; }
    for (var i = 0; i < ANZAHL; i++) {
      var im = new Image();
      im.src = "assets/hero/1080/f" + ("00" + i).slice(-3) + ".avif";
      bilder.push(im);
    }
  }

  function titelZurueck() {
    titel.getAnimations && titel.getAnimations().forEach(function (a) { a.cancel(); });
    still.style.opacity = "";
  }

  // Der Zoom läuft weiter, während das Bild nach hinten klappt
  function titelWeg() {
    if (!titel.animate) { return; }
    var ctx = canvas.getContext("2d"), start = null, DAUER = 900;
    function takt(jetzt) {
      if (start === null) { start = jetzt; }
      var p = Math.min(1, (jetzt - start) / DAUER);
      var im = bilder[Math.round(p * (ANZAHL - 1))];
      if (im && im.complete && im.naturalWidth) {
        ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
        still.style.opacity = "0";
      }
      if (p < 1) { window.requestAnimationFrame(takt); }
    }
    window.requestAnimationFrame(takt);
    titel.animate([
      { transform: "perspective(900px) rotateX(0deg)", opacity: 1 },
      { transform: "perspective(900px) rotateX(0deg) scale(1.04)", opacity: 1, offset: 0.25 },
      { transform: "perspective(900px) rotateX(80deg) scale(0.92)", opacity: 0.2 }
    ], { duration: DAUER, easing: "cubic-bezier(.55,0,.8,.4)", fill: "forwards" });
  }

  /* ----------------------------------------------------------------- Fächer */
  // Drehpunkt ist die Ecke rechts unten. Winkel: 90 = Kante steht am rechten Rand, 180 = liegt unten.
  // Schwarz deckt alles zu, darüber schwingen die Farben – jede mit eigener Größe (r), Breite,
  // Startzeit und Dauer (Sekunden). Zum Schluss wischt dieselbe Bewegung die neue Seite frei.
  var SCHWARZ = { start: 0, dauer: 0.46 };
  var BLAETTER = [
    { farbe: 1, start: 0.07, dauer: 0.66, breit: 36, r: 1 },
    { farbe: 2, start: 0.18, dauer: 0.88, breit: 23, r: 0.77 },
    { farbe: 3, start: 0.33, dauer: 0.52, breit: 13, r: 0.53 }
  ];
  var AUF = { start: 0.72, dauer: 0.52 };
  var ENDE = 1.26;
  var VERSCHLUSS = 0.05, PROBEN = 10;   // Motion Blur: so lange „belichtet“ jedes Bild, aus so vielen Teilbildern

  var ctx = faecher.getContext("2d");
  var probe = document.createElement("canvas"), pctx = probe.getContext("2d");

  function weich(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }

  function keil(c, W, H, r, von, bis) {
    if (bis - von < 0.05) { return; }
    c.beginPath();
    c.moveTo(W, H);
    c.arc(W, H, r, -bis * Math.PI / 180, -von * Math.PI / 180);
    c.closePath();
    c.fill();
  }

  // Ein scharfes Teilbild zur Zeit t
  function teilbild(t, W, H, farben) {
    var R = Math.sqrt(W * W + H * H) + 4;
    pctx.clearRect(0, 0, W, H);
    pctx.globalCompositeOperation = "source-over";
    pctx.fillStyle = farben[0];
    keil(pctx, W, H, R, 89, 90 + 91 * weich((t - SCHWARZ.start) / SCHWARZ.dauer));
    BLAETTER.forEach(function (b) {
      var vorn = 90 + (91 + b.breit) * weich((t - b.start) / b.dauer);
      pctx.fillStyle = farben[b.farbe];
      keil(pctx, W, H, R * b.r, Math.max(90, vorn - b.breit), Math.min(181, vorn));
    });
    pctx.globalCompositeOperation = "destination-out";
    keil(pctx, W, H, R, 89, 90 + 91 * weich((t - AUF.start) / AUF.dauer));
  }

  // Das sichtbare Bild: Mittel aus mehreren Teilbildern kurz hintereinander
  function male(t, farben) {
    var W = faecher.width, H = faecher.height;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 / PROBEN;
    for (var i = 0; i < PROBEN; i++) {
      teilbild(t - VERSCHLUSS * i / (PROBEN - 1), W, H, farben);
      ctx.drawImage(probe, 0, 0);
    }
    ctx.globalAlpha = 1;
  }

  function wechsle(i) {
    if (laeuft || i === nr || i < 0 || i >= N) { return; }
    if (ruhig || !box.animate) { zeige(i); return; }
    laeuft = true;
    var vorlauf = 0;
    if (nr === 0 && i > 0) { titelWeg(); vorlauf = 0.52; }

    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    faecher.width = probe.width = Math.round(faecher.clientWidth * dpr);
    faecher.height = probe.height = Math.round(faecher.clientHeight * dpr);
    var farben = root.classList.contains("doomsday")
      ? ["#000000", "#0f5132", "#22c55e", "#bbf7d0"]
      : ["#000000", "#e2231a", "#2563eb", "#fbbf24"];

    var rutschen = seiten[nr].animate(
      [{ transform: "none" }, { transform: "translateX(-18%)" }],
      { duration: SCHWARZ.dauer * 1000, delay: vorlauf * 1000, easing: "cubic-bezier(.6,0,.8,.4)", fill: "forwards" });
    var getauscht = false, beginn = null;

    function takt(jetzt) {
      if (beginn === null) { beginn = jetzt; }
      var t = (jetzt - beginn) / 1000 - vorlauf;
      // Alles ist schwarz: unbemerkt die Seite tauschen
      if (!getauscht && t >= SCHWARZ.dauer + VERSCHLUSS) {
        getauscht = true;
        zeige(i);
        rutschen.cancel();
      }
      if (t >= ENDE + VERSCHLUSS) {
        ctx.clearRect(0, 0, faecher.width, faecher.height);
        laeuft = false;
        return;
      }
      if (t > 0) { male(t, farben); }
      window.requestAnimationFrame(takt);
    }
    window.requestAnimationFrame(takt);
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
  ladeZoom();
})();
