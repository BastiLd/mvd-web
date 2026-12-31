/* ==========================================================================
   Startseite am Handy – wie ein Onboarding

   Statt der langen Scroll-Seite gibt es 6 Bildschirme mit je einer Sache und
   unten einem Knopf „Weiter“. Beim Wechsel fliegen sechs gleich lange
   Balken mit Motion Blur durchs Bild und fallen um, darunter wechselt die Seite.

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

  /* ----------------------------------------------------------------- Balken */
  // Sechs gleich lange Balken: fliegen links unten von nah herein, werden klein, dann größer,
  // steigen auf, schieben sich rüber, stellen sich auf und fallen um. Vorlage: tools/uebergang-vorschau.html
  // Flugbahn wie Keyframes: Zeit, x (Anteil der Breite), y (Anteil der Höhe), Größe, Drehung in Grad
  var K = [
    [0.00, -0.55, 1.14, 2.6, 0],
    [0.50,  0.16, 0.84, 0.55, 0],
    [0.95,  0.30, 0.50, 1.05, -8],
    [1.45,  0.52, 0.38, 1.10, 0],
    [1.90,  0.68, 0.46, 1.00, 90]
  ];
  var STEHT = 1.90, KIPPEN = 0.55, FALLEN = 0.45, ABSTAND = 0.17;
  var EIN = STEHT + KIPPEN + FALLEN, ANZAHL_BALKEN = 6;
  var ENDE = EIN + ABSTAND * (ANZAHL_BALKEN - 1);
  var TAUSCH = 1.45;                    // hier wechselt darunter die Seite
  var TEMPO = 1.7;                      // schneller als in der Vorschau, damit man nicht warten muss
  var VERSCHLUSS = 0.045, PROBEN = 10;  // Motion Blur: Belichtungszeit und Teilbilder je Bild

  var ctx = faecher.getContext("2d");
  var probe = document.createElement("canvas"), pctx = probe.getContext("2d");

  // weiche Kurve durch alle Punkte
  function wert(t, j) {
    var i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) { i++; }
    var a = K[i], b = K[i + 1], v = K[i - 1] || a, n = K[i + 2] || b;
    var d = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / d));
    var m0 = (b[j] - v[j]) / ((b[0] - v[0]) || 1) * d;
    var m1 = (n[j] - a[j]) / ((n[0] - a[0]) || 1) * d;
    var u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[j] + (u3 - u2) * m1;
  }

  function balken(t, W, H, farbe) {
    if (t < 0 || t > EIN) { return; }
    var lang = W * 0.6, dick = lang * 0.28;
    pctx.save();
    pctx.fillStyle = farbe;
    if (t <= STEHT) {
      var s = wert(t, 3);
      pctx.translate(wert(t, 1) * W, wert(t, 2) * H);
      pctx.rotate(wert(t, 4) * Math.PI / 180);
      pctx.scale(s, s);
      pctx.fillRect(-lang / 2, -dick / 2, lang, dick);
    } else {
      // umfallen: um die untere rechte Ecke kippen, dann aus dem Bild fallen
      var e = K[K.length - 1];
      var k = Math.min(1, (t - STEHT) / KIPPEN), f = Math.max(0, (t - STEHT - KIPPEN) / FALLEN);
      pctx.translate(e[1] * W + dick / 2 + 0.15 * W * f, e[2] * H + lang / 2 + 0.9 * H * f * f);
      pctx.rotate((90 * k * k + 35 * f) * Math.PI / 180);
      pctx.fillRect(-dick, -lang, dick, lang);
    }
    pctx.restore();
  }

  // Das sichtbare Bild: Mittel aus mehreren Teilbildern kurz hintereinander
  function male(t, farben) {
    var W = faecher.width, H = faecher.height;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 / PROBEN;
    for (var i = 0; i < PROBEN; i++) {
      var zeit = t - VERSCHLUSS * i / (PROBEN - 1);
      pctx.clearRect(0, 0, W, H);
      for (var n = 0; n < ANZAHL_BALKEN; n++) { balken(zeit - n * ABSTAND, W, H, farben[n % farben.length]); }
      ctx.drawImage(probe, 0, 0);
    }
    ctx.globalAlpha = 1;
  }

  function wechsle(i) {
    if (laeuft || i === nr || i < 0 || i >= N) { return; }
    if (ruhig || !box.animate) { zeige(i); return; }
    laeuft = true;
    var vorlauf = 0;
    if (nr === 0 && i > 0) { titelWeg(); vorlauf = 0.35; }

    var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    faecher.width = probe.width = Math.round(faecher.clientWidth * dpr);
    faecher.height = probe.height = Math.round(faecher.clientHeight * dpr);
    var farben = root.classList.contains("doomsday")
      ? ["#22c55e", "#0f7a3d", "#bbf7d0", "#ffffff"]
      : ["#e2231a", "#2563eb", "#fbbf24", "#ffffff"];

    // Die alte Seite rutscht nach links weg, während die Balken aufsteigen
    var rutschen = seiten[nr].animate(
      [{ transform: "none", opacity: 1 }, { transform: "translateX(-35%)", opacity: 0 }],
      { duration: (TAUSCH - 0.55) / TEMPO * 1000, delay: (vorlauf + 0.55 / TEMPO) * 1000,
        easing: "cubic-bezier(.55,0,.9,.5)", fill: "forwards" });
    var getauscht = false, beginn = null;

    function takt(jetzt) {
      if (beginn === null) { beginn = jetzt; }
      var t = ((jetzt - beginn) / 1000 - vorlauf) * TEMPO;
      if (!getauscht && t >= TAUSCH) {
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
