/* ==========================================================================
   Hero-Video der Startseite – Standbild oben, Video erst beim Scrollen

   Oben steht immer das Standbild (img.vhero__still). Das Video (Zoom in den
   Nebel, 5 Sekunden, ohne Tonspur) spielt NICHT von selbst. Es läuft mit dem
   Scrollen mit: weiter runter = weiter im Video, wieder hoch = zurück bis zum
   Standbild.

   Normalfall (Scroll-Bühne aktiv, js/start-v3.js): Die Bühne ruft
   window.MudeHero.setze(p) mit p = 0 … 1 auf. Diese Datei springt dann an die
   passende Stelle im Video und blendet das Standbild weg.

   Ohne Bühne (sehr flaches Fenster): Beim ersten Scrollen läuft das Video
   einmal ab und bleibt auf dem letzten Bild stehen; ganz oben kommt wieder
   das Standbild.

   Mit „Bewegung reduzieren“ bleibt es beim Standbild.

   Das Video hat das Video-Standbild als poster und preload="none" im HTML.
   Die Quelle wird erst hier gesetzt. Klappt etwas nicht, bleibt einfach das
   Standbild stehen.
   ========================================================================== */

(function () {
  "use strict";

  var video = document.querySelector(".vhero__video");
  var still = document.querySelector(".vhero__still");
  if (!video) { return; }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { return; }

  var SRC = "assets/videos/hero.mp4";
  var loaded = false, ready = false;
  var want = 0;           // gewünschte Stelle 0 … 1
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

  function load() {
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

  // Standbild ein- und ausblenden: oben ganz da, nach den ersten paar Prozent weg
  function standbild(p) {
    if (!still) { return; }
    var k = ready ? Math.min(1, Math.max(0, p / 0.06)) : 0;
    still.style.opacity = (1 - k).toFixed(3);
  }

  function springe() {
    if (!ready || pending) { return; }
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
    ready = true;
    standbild(want);
    springe();
  });

  video.addEventListener("error", function () {
    ready = false;
    if (still) { still.style.opacity = "1"; }
  }, true);

  // Schnittstelle für die Scroll-Bühne
  window.MudeHero = {
    setze: function (p) {
      want = p < 0 ? 0 : (p > 1 ? 1 : p);
      if (want > 0) { load(); }
      standbild(want);
      springe();
    }
  };

  // Schon vorab laden, damit es beim ersten Scrollen sofort mitläuft
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(load, { timeout: 2500 });
  } else {
    window.setTimeout(load, 800);
  }

  // Rückfall ohne Scroll-Bühne: einmal abspielen, sobald gescrollt wird
  var root = document.documentElement;
  window.addEventListener("scroll", function () {
    if (root.classList.contains("sx-on")) { return; }
    var oben = window.scrollY < 4;
    if (oben) {
      video.pause();
      if (ready) { video.currentTime = 0; }
      if (still) { still.style.opacity = "1"; }
      return;
    }
    load();
    if (!ready || !video.paused || video.ended) { return; }
    if (still) { still.style.opacity = "0"; }
    var pr = video.play();
    if (pr && pr.catch) { pr.catch(function () { if (still) { still.style.opacity = "1"; } }); }
  }, { passive: true });
})();
