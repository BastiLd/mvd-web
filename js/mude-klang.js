/* ==========================================================================
   MUDE – Klang (Spiegelwand und Screensaver)

   Alles wird im Browser erzeugt (WebAudio), es gibt keine Tondateien:

     klirr(staerke)   leises Glas-Klirren, wenn ein Spiegel zerbricht
     brummen(an)      tiefes Weltraum-Brummen im Hintergrund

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

  var ctx = null, master = null, summer = null, rauschen = null;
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
      // Ein weicher Begrenzer, damit nie etwas knallt
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 6;
      master.connect(comp);
      comp.connect(ctx.destination);
      // Rauschen einmal erzeugen (2 Sekunden), es wird für Klirren und Brummen gebraucht
      var n = Math.floor(ctx.sampleRate * 2);
      rauschen = ctx.createBuffer(1, n, ctx.sampleRate);
      var d = rauschen.getChannelData(0), last = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;       // etwas dunkler als weißes Rauschen
        d[i] = w * 0.6 + last * 6;
      }
    } catch (e) { ctx = null; return false; }
    return true;
  }

  function weck() {
    if (!ctx) { return; }
    if (ctx.state === "suspended" && ctx.resume) { ctx.resume(); }
    wach = true;
  }

  // Glas: ein kurzer, heller Rauschstoß und darüber ein paar sehr hohe, schnell
  // verklingende Töne, die leicht gegeneinander verstimmt sind.
  function klirr(staerke) {
    if (!an || !start() || ctx.state !== "running") { return; }
    var s = Math.max(0.15, Math.min(1.4, staerke || 1));
    var t0 = ctx.currentTime + 0.01;
    var out = ctx.createGain();
    out.gain.value = 0.16 * s;
    out.connect(master);

    var src = ctx.createBufferSource();
    src.buffer = rauschen;
    var hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3200;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16 + 0.1 * s);
    src.connect(hp); hp.connect(g); g.connect(out);
    src.start(t0, Math.random());
    src.stop(t0 + 0.5);

    var n = Math.round(5 + 7 * s);
    for (var i = 0; i < n; i++) {
      var o = ctx.createOscillator();
      o.type = i % 3 === 0 ? "triangle" : "sine";
      var f = 1700 + Math.pow(Math.random(), 1.6) * 5600;
      var at = t0 + Math.random() * (0.05 + 0.4 * s) * (i / n);
      var dauer = 0.07 + Math.random() * 0.38;
      o.frequency.setValueAtTime(f, at);
      o.frequency.exponentialRampToValueAtTime(f * (0.985 - Math.random() * 0.02), at + dauer);
      var og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, at);
      og.gain.exponentialRampToValueAtTime(0.22 / Math.sqrt(n) * (0.5 + Math.random()), at + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, at + dauer);
      o.connect(og); og.connect(out);
      o.start(at);
      o.stop(at + dauer + 0.05);
    }
  }

  // Weltraum: zwei tiefe, leicht verstimmte Töne (sie schweben langsam), ein
  // noch tieferer darunter und ein Hauch dunkles Rauschen.
  function brummen(soll) {
    if (!soll || !an) {
      if (summer) {
        var alt = summer;
        summer = null;
        try {
          alt.gain.gain.cancelScheduledValues(ctx.currentTime);
          alt.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.5);
          window.setTimeout(function () { alt.quellen.forEach(function (q) { try { q.stop(); } catch (e) { /* schon aus */ } }); }, 2600);
        } catch (e) { /* egal */ }
      }
      return;
    }
    if (summer || !start() || ctx.state !== "running") { return; }
    var t0 = ctx.currentTime;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.setTargetAtTime(0.085, t0, 1.6);
    gain.connect(master);
    var quellen = [];
    [[41.2, 0.5], [43.6, 0.42], [27.5, 0.6], [82.9, 0.07]].forEach(function (p) {
      var o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = p[0];
      var g = ctx.createGain();
      g.gain.value = p[1];
      o.connect(g); g.connect(gain);
      o.start();
      quellen.push(o);
    });
    var src = ctx.createBufferSource();
    src.buffer = rauschen;
    src.loop = true;
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 150;
    var ng = ctx.createGain();
    ng.gain.value = 0.5;
    src.connect(lp); lp.connect(ng); ng.connect(gain);
    src.start();
    quellen.push(src);
    // langsames Atmen
    var lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    var lg = ctx.createGain();
    lg.gain.value = 0.025;
    lfo.connect(lg); lg.connect(gain.gain);
    lfo.start();
    quellen.push(lfo);
    summer = { gain: gain, quellen: quellen };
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
    if (an) { if (start()) { weck(); } } else { brummen(false); }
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
    brummen: brummen,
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
