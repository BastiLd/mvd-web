/* ==========================================================================
   MUDE – Klang (Spiegelwand und Screensaver)

   Alles wird im Browser erzeugt (WebAudio), es gibt keine Tondateien:

     klirr(staerke)   Kristall zerspringt: heller Splitter-Rauschstoß und Glas-Obertöne
     sprung(staerke)  Hypersprung: helles Rauschen, das nach oben zieht, am Ende ein Glockenton
     schweben(an)     Weltraum im Hintergrund (Spiegel-Gang, Screensaver): ab und zu ein leiser
                      Planetenton oder ein zartes Glasklingen – kein Dauerton, kein Bass
                      (brummen(an) heißt noch genauso, für ältere Aufrufe)

   KEIN BRUMMEN (30.11.2026): Wie in der allerersten Ton-Version gibt es keine
   tiefen Anteile mehr. Entfernt wurden der dumpfe „Bruch“ beim Klirren, der
   Rückkopplungs-Hall (er schnarrte als Flatter-Echo und klang metallisch nach),
   der tiefe Ton beim Hypersprung. (Die Planetentöne im Hintergrund sind seit
   04.12.2026 wieder da.)
   Zur Sicherheit läuft alles durch einen Hochpass: nichts unter 200 Hz.

   Der Ton ist STANDARDMÄSSIG AUS. Erst ein Klick auf den Lautsprecher-Knopf
   schaltet ihn ein; die Wahl wird im Browser gemerkt (localStorage
   „mude-klang“) und gilt dann auf allen Seiten mit Ton.

   Benutzung:
       MudeKlang.knopf(document.getElementById("mv-klang"));   // Knopf anschließen
       MudeKlang.klirr(1);
   ========================================================================== */

(function () {
  "use strict";

  var KEY = "mude-klang";
  var an = false;
  try { an = localStorage.getItem(KEY) === "1"; } catch (e) { an = false; }

  var ctx = null, master = null, summer = null, rauschen = null;   // summer: der laufende Weltraumklang
  var wach = false;        // der Browser erlaubt Ton erst nach einer Eingabe
  var knoepfe = [];

  function start() {
    if (ctx) { return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { return false; }
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      // Hochpass vor allem anderen: nichts unter 200 Hz, also kein Brummen und kein Bass
      var hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter();
      hp1.type = "highpass"; hp2.type = "highpass";
      hp1.frequency.value = 200; hp2.frequency.value = 200;
      // Ein weicher Begrenzer, damit nie etwas knallt
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 6;
      master.connect(hp1); hp1.connect(hp2); hp2.connect(comp);
      comp.connect(ctx.destination);
      // Rauschen einmal erzeugen (2 Sekunden), es wird für Klirren und den Hypersprung
      // gebraucht. Weißes Rauschen – das frühere war stark ins Tiefe gedreht und brummte.
      var n = Math.floor(ctx.sampleRate * 2);
      rauschen = ctx.createBuffer(1, n, ctx.sampleRate);
      var d = rauschen.getChannelData(0);
      for (var i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * 0.8; }
    } catch (e) { ctx = null; return false; }
    return true;
  }

  function weck() {
    if (!ctx) { return; }
    if (ctx.state === "suspended" && ctx.resume) { ctx.resume(); }
    wach = true;
  }

  // Kristall: ein heller Rauschstoß und darüber viele kleine Glas-Glocken
  // (unharmonische Obertöne wie bei echtem Glas), links und rechts verteilt.
  function stimme(t, f, dauer, laut, pan, typ) {
    var o = ctx.createOscillator();
    o.type = typ || "sine";
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.992, t + dauer);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(laut, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g);
    var ziel = g;
    if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); ziel = p; }
    ziel.connect(master);
    o.start(t); o.stop(t + dauer + 0.05);
  }
  function rausch(t, dauer, laut, typ, f, q) {
    var src = ctx.createBufferSource();
    src.buffer = rauschen;
    var fl = ctx.createBiquadFilter();
    fl.type = typ; fl.frequency.value = f; if (q) { fl.Q.value = q; }
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(laut, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    src.connect(fl); fl.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dauer + 0.05);
    return fl;
  }
  function klirr(staerke) {
    if (!an || !start() || ctx.state !== "running") { return; }
    var s = Math.max(0.15, Math.min(1.4, staerke || 1));
    var t0 = ctx.currentTime + 0.01;
    rausch(t0, 0.22 + 0.15 * s, 0.22 * s, "highpass", 4200);  // das Splittern
    var n = Math.round(8 + 10 * s);
    var VERH = [1, 2.32, 4.25, 6.63];                        // Glas klingt unharmonisch
    for (var i = 0; i < n; i++) {
      var at = t0 + 0.01 + Math.pow(Math.random(), 1.8) * (0.25 + 0.6 * s);
      var f = 900 + Math.pow(Math.random(), 1.4) * 3600;
      var laut = (0.12 / Math.sqrt(n)) * (0.5 + Math.random());
      var pan = Math.random() * 1.6 - 0.8;
      VERH.forEach(function (v, k) {
        if (f * v > 14000) { return; }
        stimme(at, f * v, (0.35 + Math.random() * 0.9) / (1 + k * 0.6), laut / (1 + k * 1.4), pan, "sine");
      });
    }
  }

  // Hypersprung: helles Rauschen schwillt an und zieht nach oben, am Ende ein
  // Glockenton. (Der tiefe Ton, der früher mitstieg, ist raus – er brummte.)
  function sprung(staerke) {
    if (!an || !start() || ctx.state !== "running") { return; }
    var s = Math.max(0.3, Math.min(1.4, staerke || 1));
    var t0 = ctx.currentTime + 0.01, d = 0.7 + 0.6 * s;
    var src = ctx.createBufferSource();
    src.buffer = rauschen; src.loop = true;
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(900, t0);
    bp.frequency.exponentialRampToValueAtTime(4200, t0 + d * 0.8);
    bp.frequency.exponentialRampToValueAtTime(1800, t0 + d);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.3 * s, t0 + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.25);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + d + 0.3);
    // Ankunft: ein heller Glockenton statt eines tiefen Stoßes
    [1, 2.32].forEach(function (v, k) { stimme(t0 + d, 1180 * v, 1.2 / (1 + k), 0.05 * s / (1 + k * 1.5), 0, "sine"); });
  }

  // Weltraum im Hintergrund: KEIN Dauerton und kein Bass, sondern ab und zu ein
  // leiser, heller Klang –
  //   Planetenton   ein langsam gleitender Pfeifton mit sanftem Beben, wie die
  //                 „Klänge der Planeten“ aus Raumsonden-Aufnahmen (3–6 Sekunden)
  //   Glasklang     ein bis drei zarte Glastöne, wie Splitter, die sich berühren
  // Dazwischen ist Stille. (Die Planetentöne waren vom 30.11. bis 04.12.2026 raus,
  // auf Wunsch sind sie wieder da – genau wie vorher.)
  function planetenton(t, ziel) {
    var f0 = 330 + Math.random() * 640, f1 = f0 * (0.72 + Math.random() * 0.7), d = 3 + Math.random() * 3;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03 + Math.random() * 0.015, t + d * 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    var aus = g;
    if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7; g.connect(p); aus = p; }
    aus.connect(ziel);
    var beben = ctx.createOscillator(), bg = ctx.createGain();
    beben.frequency.value = 3.5 + Math.random() * 3;
    bg.gain.value = f0 * 0.011;
    beben.connect(bg);
    // Grundton und eine leise Quinte darüber
    [[1, 1], [1.5, 0.3]].forEach(function (s) {
      var o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(f0 * s[0], t);
      o.frequency.exponentialRampToValueAtTime(f1 * s[0], t + d);
      bg.connect(o.frequency);
      var og = ctx.createGain();
      og.gain.value = s[1];
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + d + 0.05);
    });
    beben.start(t); beben.stop(t + d + 0.05);
  }
  function glasklang(t, ziel) {
    var n = 1 + Math.floor(Math.random() * 3), VERH = [1, 2.32, 4.25];
    for (var i = 0; i < n; i++) {
      var at = t + i * (0.09 + Math.random() * 0.16), f = 1300 + Math.random() * 2600, pan = Math.random() * 1.6 - 0.8;
      VERH.forEach(function (v, k) {
        if (f * v > 12000) { return; }
        var o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = f * v;
        var g = ctx.createGain(), d = (1.1 + Math.random() * 1.4) / (1 + k * 0.7);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.022 / (1 + k * 1.5), at + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        o.connect(g);
        var aus = g;
        if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); aus = p; }
        aus.connect(ziel);
        o.start(at); o.stop(at + d + 0.05);
      });
    }
  }
  // nurPlaneten: nur Planetentöne, kein Glasklingen (Screensaver, seit 04.12.2026)
  function schweben(soll, nurPlaneten) {
    if (!soll || !an) {
      if (summer) {
        var alt = summer;
        summer = null;
        window.clearTimeout(alt.timer);
        try { alt.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4); } catch (e) { /* egal */ }
      }
      return;
    }
    if (summer || !start() || ctx.state !== "running") { return; }
    var bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    bus.connect(master);
    var s = { bus: bus, timer: 0, nur: !!nurPlaneten };
    summer = s;
    function naechster() {
      if (summer !== s) { return; }
      var t = ctx.currentTime + 0.05;
      if (s.nur || Math.random() < 0.5) { planetenton(t, bus); } else { glasklang(t, bus); }
      s.timer = window.setTimeout(naechster, 2200 + Math.random() * 4200);
    }
    s.timer = window.setTimeout(naechster, 600);
  }

  function zeig() {
    knoepfe.forEach(function (b) {
      b.setAttribute("aria-pressed", an ? "true" : "false");
      b.setAttribute("aria-label", an ? "Ton ausschalten" : "Ton einschalten");
      b.title = an ? "Ton ist an" : "Ton ist aus";
      b.classList.toggle("is-on", an);
    });
  }

  function setze(wert) {
    an = !!wert;
    try { localStorage.setItem(KEY, an ? "1" : "0"); } catch (e) { /* egal */ }
    if (an) { if (start()) { weck(); } } else { schweben(false); }
    zeig();
    api.wechsel.forEach(function (f) { f(an); });
  }

  // War der Ton vom letzten Besuch noch an, darf er erst nach der ersten Eingabe starten
  function ersteEingabe() {
    if (an && start()) {
      weck();
      api.wechsel.forEach(function (f) { f(an); });
    }
    window.removeEventListener("pointerdown", ersteEingabe, true);
    window.removeEventListener("keydown", ersteEingabe, true);
  }
  window.addEventListener("pointerdown", ersteEingabe, true);
  window.addEventListener("keydown", ersteEingabe, true);

  var api = {
    wechsel: [],                 // Funktionen, die bei An/Aus gerufen werden
    istAn: function () { return an; },
    bereit: function () { return !!(an && ctx && ctx.state === "running"); },
    setze: setze,
    klirr: klirr,
    sprung: sprung,
    schweben: schweben,
    brummen: schweben,
    // Einen Knopf anschließen: Klick schaltet um, der Zustand steht in aria-pressed
    knopf: function (b) {
      if (!b) { return; }
      knoepfe.push(b);
      b.addEventListener("click", function () {
        setze(!an);
        if (an) { window.setTimeout(function () { klirr(0.5); }, 120); }
      });
      zeig();
    }
  };
  window.MudeKlang = api;
})();
