/* ==========================================================================
   Hero der Startseite – Standbild oben, Titel-Zoom erst beim Scrollen

   Oben steht immer das Standbild (img.vhero__still). Der Zoom in den Nebel
   (5 Sekunden, ohne Tonspur) läuft NICHT von selbst, sondern mit dem Scrollen
   mit: weiter runter = weiter im Zoom, wieder hoch = zurück bis zum Standbild.

   Normalfall (Scroll-Bühne aktiv, js/start-v3.js): Die Bühne ruft
   window.MudeHero.setze(p) mit p = 0 … 1 auf. Diese Datei zeigt dann die
   passende Stelle und blendet das Standbild weg.

   Zwei Wege (Einstellung „hero“ der Leistungs-Zentrale, js/leistung.js):
   - „bilder“ (Standard): 41 Einzelbilder als AVIF (assets/hero/1080/ oder
     720/, zusammen nur 2,8 bzw. 2,0 MB) auf einer Zeichenfläche, zwischen
     zwei Bildern wird übergeblendet. Sie laden grob → fein, zeichnen kostet
     fast nichts, und es gibt keinen Video-Decoder, der beim ersten Scrollen
     erst anlaufen muss (das hing auf neuen Geräten bis zu 1,5 Sekunden).
     Kann der Browser kein AVIF, kommt automatisch das Video.
   - „video“ (alt): assets/videos/hero.mp4 (8 MB), wird einmal ganz geladen
     und beim Scrollen mit currentTime gespult.
   - „standbild“: gar kein Zoom.

   Ohne Bühne (sehr flaches Fenster): Beim ersten Scrollen läuft der Zoom
   einmal ab und bleibt auf dem letzten Bild stehen; ganz oben kommt wieder
   das Standbild. Mit „Bewegung reduzieren“ bleibt es beim Standbild.

   Das Video hat das Standbild als poster und preload="none" im HTML.
   Klappt etwas nicht, bleibt einfach das Standbild stehen.
   ========================================================================== */

(function () {
  "use strict";

  var video = document.querySelector(".vhero__video");
  var still = document.querySelector(".vhero__still");
  if (!video) { return; }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { return; }

  // Leistungs-Zentrale: bilder | video | standbild. Ohne sie (oder bei Trailer-Aufnahmen) wie früher das Video.
  var LEI = window.MUDE_LEISTUNG;
  var modus = LEI ? LEI.heroModus("video") : "video";
  if (modus === "standbild") { return; }

  var want = 0;            // gewünschte Stelle 0 … 1
  var ready = false;       // etwas zum Zeigen ist da (Bilder oder Video)
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  // Standbild ein- und ausblenden: oben ganz da, nach den ersten paar Prozent weg
  function standbild(p) {
    if (!still) { return; }
    var k = ready ? Math.min(1, Math.max(0, p / 0.06)) : 0;
    still.style.opacity = (1 - k).toFixed(3);
  }

  /* =================================================================== BILDER */
  var B = { N: 41, px: 1080, ordner: "", frames: [], anzahl: 0, reihe: [], naechster: 0, laufend: 0, canvas: null, ctx: null, letztes: -1, schmutzig: true, gestartet: false };

  function bilderAufbauen() {
    var klein = LEI && (LEI.gruppe === "handy" || LEI.gruppe === "tablet" || LEI.gruppe === "schwach" || LEI.q.stufe >= 3);
    B.px = klein ? 720 : 1080;
    B.ordner = "assets/hero/" + B.px + "/";
    var c = document.createElement("canvas");
    c.className = "vhero__video vhero__bilder";
    c.width = c.height = B.px;
    c.setAttribute("aria-hidden", "true");
    video.parentNode.insertBefore(c, video);
    video.hidden = true;
    video.style.display = "none";
    B.canvas = c;
    B.ctx = c.getContext("2d");
    // grob → fein: erst jedes 8., dann jedes 4., 2. und zuletzt alle – so kann man sofort losscrollen
    [8, 4, 2, 1].forEach(function (s) {
      for (var i = 0; i < B.N; i += s) { if (B.reihe.indexOf(i) < 0) { B.reihe.push(i); } }
    });
    if (B.reihe.indexOf(B.N - 1) < 0) { B.reihe.splice(1, 0, B.N - 1); }
  }

  function ladeWeiter() {
    while (B.laufend < 4 && B.naechster < B.reihe.length) {
      (function (i) {
        var url = B.ordner + "f" + ("00" + i).slice(-3) + ".avif";
        B.laufend++;
        function fertig(bild) {
          B.laufend--;
          if (modus !== "bilder") { if (bild && bild.close) { bild.close(); } return; }       // inzwischen zurück beim Video
          if (bild) {
            B.frames[i] = bild; B.anzahl++; B.schmutzig = true;
            if (B.anzahl >= 2) { ready = true; }
            zeigen();
          } else if (i === 0 && !B.anzahl) {
            zumVideo();           // schon das erste Bild geht nicht (z. B. kein AVIF) → das alte Video
            return;
          }
          ladeWeiter();
        }
        if (window.createImageBitmap && window.fetch) {
          // Bytes holen und in einem Hintergrund-Thread zu einem fertigen Bild entpacken (ImageBitmap): Beim Scrollen
          // wird dann nur noch kopiert – ein <img> würde erst beim ersten Zeichnen entpackt und ließ die Seite hängen
          fetch(url, { priority: "low" }).then(function (r) { if (!r.ok) { throw new Error("HTTP " + r.status); } return r.blob(); })
            .then(function (b) { return window.createImageBitmap(b); })
            .then(fertig, function () { fertig(null); });
        } else {
          var im = new Image();
          im.decoding = "async";
          im.onload = function () { if (im.decode) { im.decode().then(function () { fertig(im); }, function () { fertig(im); }); } else { fertig(im); } };
          im.onerror = function () { fertig(null); };
          im.src = url;
        }
      })(B.reihe[B.naechster++]);
    }
  }

  function bildBei(i, richtung) {
    for (var j = i; j >= 0 && j < B.N; j += richtung) { if (B.frames[j]) { return j; } }
    return -1;
  }

  function zeichne() {
    var f = want * (B.N - 1), i0 = Math.floor(f);
    var j0 = bildBei(i0, -1), j1 = bildBei(Math.min(B.N - 1, i0 + 1), 1);
    if (j0 < 0 && j1 < 0) { return false; }
    var c = B.ctx, px = B.px;
    c.globalAlpha = 1;
    c.drawImage(B.frames[j0 >= 0 ? j0 : j1], 0, 0, px, px);
    if (j0 >= 0 && j1 >= 0 && j1 !== j0) {
      var a = clamp01((f - j0) / Math.max(1, j1 - j0));
      if (a > 0.004) { c.globalAlpha = a; c.drawImage(B.frames[j1], 0, 0, px, px); c.globalAlpha = 1; }
    }
    return true;
  }

  function zeigen() {
    if (modus !== "bilder" || !B.canvas) { return; }
    if (Math.abs(want - B.letztes) < 1e-4 && !B.schmutzig) { return; }
    if (zeichne()) { B.letztes = want; B.schmutzig = false; }
    standbild(want);
  }

  /* ==================================================================== VIDEO */
  var SRC = "assets/videos/hero.mp4";
  var loaded = false, vready = false;
  var pending = false;    // gerade wird gesprungen

  video.muted = true;     // sicherheitshalber – die Datei hat ohnehin keinen Ton

  // Das Video wird einmal ganz geladen und liegt dann im Speicher (Blob). So kann
  // man darin auf jedem Server frei hin- und herspringen – auch dort, wo der
  // Server keine Teil-Downloads kann – und das Scrollen läuft ohne Nachladen.
  function direkt() {
    var source = document.createElement("source");
    source.src = SRC;
    source.type = "video/mp4";
    video.appendChild(source);
    video.preload = "auto";
    video.load();
  }

  function videoLaden() {
    if (loaded) { return; }
    loaded = true;
    if (!window.fetch || !window.URL || !URL.createObjectURL) { direkt(); return; }
    fetch(SRC).then(function (r) {
      if (!r.ok) { throw new Error("Video nicht gefunden"); }
      return r.blob();
    }).then(function (b) {
      video.preload = "auto";
      video.src = URL.createObjectURL(b);
    }).catch(direkt);
  }

  function dauer() {
    var d = video.duration;
    return d && isFinite(d) ? d : 0;
  }

  function springe() {
    if (modus !== "video" || !vready || pending) { return; }
    var d = dauer();
    if (!d) { return; }
    var ziel = Math.min(d - 0.04, Math.max(0, want * d));
    if (Math.abs(video.currentTime - ziel) < 1 / 60) { return; }
    pending = true;
    video.currentTime = ziel;
  }

  video.addEventListener("seeked", function () {
    pending = false;
    springe();          // inzwischen weitergescrollt? Dann gleich weiter
  });

  video.addEventListener("loadeddata", function () {
    if (modus !== "video") { return; }
    vready = true;
    ready = true;
    standbild(want);
    springe();
  });

  video.addEventListener("error", function () {
    if (modus !== "video") { return; }
    vready = false;
    ready = false;
    if (still) { still.style.opacity = "1"; }
  }, true);

  // Die Bilder gehen nicht: zurück zum Video
  function zumVideo() {
    if (modus === "video") { return; }
    modus = "video";
    ready = false;
    if (B.canvas && B.canvas.parentNode) { B.canvas.parentNode.removeChild(B.canvas); }
    B.canvas = null;
    video.hidden = false;
    video.style.display = "";
    if (want > 0) { videoLaden(); }
  }

  /* ==================================================== Schnittstelle + Start */
  function laden() {
    if (modus === "bilder") {
      if (!B.gestartet) { B.gestartet = true; bilderAufbauen(); ladeWeiter(); }
    } else {
      videoLaden();
    }
  }

  // Schnittstelle für die Scroll-Bühne
  window.MudeHero = {
    setze: function (p) {
      want = clamp01(p);
      if (want > 0) { laden(); }
      if (modus === "bilder") { zeigen(); } else { standbild(want); springe(); }
    }
  };

  // Schon vorab laden, damit es beim ersten Scrollen sofort mitläuft
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(laden, { timeout: 2500 });
  } else {
    window.setTimeout(laden, 800);
  }

  // Rückfall ohne Scroll-Bühne: beim ersten Scrollen einmal ablaufen lassen
  var root = document.documentElement;
  var abspielt = false;
  function abspielen() {
    if (abspielt) { return; }
    abspielt = true;
    var t0 = performance.now();
    (function schritt(jetzt) {
      var a = clamp01((jetzt - t0) / 5000);
      want = a;
      if (modus === "bilder") { zeigen(); } else { standbild(want); }
      if (a < 1 && !root.classList.contains("sx-on") && window.scrollY >= 4) { window.requestAnimationFrame(schritt); } else { abspielt = false; }
    })(t0);
  }
  window.addEventListener("scroll", function () {
    if (root.classList.contains("sx-on")) { return; }
    var oben = window.scrollY < 4;
    if (oben) {
      if (modus === "video") {
        video.pause();
        if (vready) { video.currentTime = 0; }
      } else { want = 0; zeigen(); }
      if (still) { still.style.opacity = "1"; }
      return;
    }
    laden();
    if (modus === "bilder") {
      if (ready && !abspielt) { if (still) { still.style.opacity = "0"; } abspielen(); }
      return;
    }
    if (!vready || !video.paused || video.ended) { return; }
    if (still) { still.style.opacity = "0"; }
    var pr = video.play();
    if (pr && pr.catch) { pr.catch(function () { if (still) { still.style.opacity = "1"; } }); }
  }, { passive: true });
})();
