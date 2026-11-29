/* ==========================================================================
   MUDE – Klang (Spiegelwand und Screensaver)

   Alles wird im Browser erzeugt (WebAudio), es gibt keine Tondateien:

     klirr(staerke)   Kristall zerspringt: dumpfer Bruch, helle Glas-Obertöne, Hall
     sprung(staerke)  Hypersprung: anschwellendes Rauschen, das nach oben zieht
     brummen(an)      schwebender Klangteppich im Hintergrund (Schlucht, Screensaver)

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

  var ctx = null, master = null, summer = null, rauschen = null, hall = null;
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
      // Hall: zwei Verzögerungen mit Rückkopplung, gedämpft – klingt wie eine große Kristallhalle
      hall = ctx.createGain();
      hall.gain.value = 0.55;
      [[0.113, 0.5], [0.171, 0.45], [0.241, 0.38]].forEach(function (d) {
        var dl = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
        dl.delayTime.value = d[0]; fb.gain.value = d[1];
        lp.type = "lowpass"; lp.frequency.value = 3800;
        hall.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
      });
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

  // Kristall: ein dumpfer Bruch, ein heller Rauschstoß und darüber viele kleine
  // Glas-Glocken (unharmonische Obertöne wie bei echtem Glas), links und rechts
  // verteilt, mit Hall.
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
    ziel.connect(master); ziel.connect(hall);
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
    src.connect(fl); fl.connect(g); g.connect(master); g.connect(hall);
    src.start(t, Math.random()); src.stop(t + dauer + 0.05);
    return fl;
  }
  function klirr(staerke) {
    if (!an || !start() || ctx.state !== "running") { return; }
    var s = Math.max(0.15, Math.min(1.4, staerke || 1));
    var t0 = ctx.currentTime + 0.01;
    rausch(t0, 0.12, 0.35 * s, "lowpass", 380);              // der Bruch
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

  // Hypersprung: Rauschen schwillt an und zieht nach oben, darunter ein Ton, der
  // mitsteigt – am Ende ein weicher, tiefer Stoß.
  function sprung(staerke) {
    if (!an || !start() || ctx.state !== "running") { return; }
    var s = Math.max(0.3, Math.min(1.4, staerke || 1));
    var t0 = ctx.currentTime + 0.01, d = 0.7 + 0.6 * s;
    var src = ctx.createBufferSource();
    src.buffer = rauschen; src.loop = true;
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(220, t0);
    bp.frequency.exponentialRampToValueAtTime(3200, t0 + d * 0.8);
    bp.frequency.exponentialRampToValueAtTime(900, t0 + d);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5 * s, t0 + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.25);
    src.connect(bp); bp.connect(g); g.connect(master); g.connect(hall);
    src.start(t0); src.stop(t0 + d + 0.3);
    var o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(70, t0);
    o.frequency.exponentialRampToValueAtTime(420, t0 + d);
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 900;
    var og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.06 * s, t0 + d * 0.7);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.1);
    o.connect(lp); lp.connect(og); og.connect(master);
    o.start(t0); o.stop(t0 + d + 0.2);
    stimme(t0 + d, 48, 0.9, 0.35 * s, 0, "sine");              // der Stoß bei der Ankunft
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
    // darüber ein schwebender Akkord (A – E – A – Cis), weich gefiltert, das Filter atmet
    var pad = ctx.createBiquadFilter();
    pad.type = "lowpass"; pad.frequency.value = 520; pad.Q.value = 0.7;
    var pg = ctx.createGain();
    pg.gain.value = 0.11;
    pad.connect(pg); pg.connect(gain);
    if (hall) { pg.connect(hall); }
    [110, 164.8, 220, 277.2].forEach(function (f, i) {
      [-4, 4].forEach(function (cent) {
        var o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        o.detune.value = cent + i;
        var g = ctx.createGain();
        g.gain.value = 0.18 / (1 + i * 0.5);
        o.connect(g); g.connect(pad);
        o.start();
        quellen.push(o);
      });
    });
    var flfo = ctx.createOscillator(), flg = ctx.createGain();
    flfo.frequency.value = 0.045; flg.gain.value = 260;
    flfo.connect(flg); flg.connect(pad.frequency);
    flfo.start();
    quellen.push(flfo);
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
    sprung: sprung,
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
