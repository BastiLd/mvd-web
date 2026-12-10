/* ==========================================================================
   MUDE-Countdowns – eine Datei, zwei Einstellungen (ersetzt js/geburtstag.js)

   1. DOOMSDAY (nur Startseite): groß unter dem Logo, grüne Ziffern
      TT : HH : MM : SS, darunter „Kinostart Avengers: Doomsday · 16.12.2026“.
      Zu sehen vom 1. Dezember bis zum Kinostart; ab dem Kinostart bis 31.12.
      steht dort „Jetzt im Kino“. Danach verschwindet er von selbst.
      Den Termin ändert man unten bei DOOMSDAY.ziel (Deutschland 16.12.2026,
      USA 18.12.2026).

   2. GEBURTSTAG von MUDE (31. August – 2026 wurden an dem Tag alle Kanäle
      erstellt, 1939 Timely Publications gegründet): erscheint genau eine
      Woche vorher (ab 24. August) und zählt herunter, am 31. August steht ein
      Glückwunsch da. Auf der Startseite groß unter dem Logo (rot/gold), auf
      allen anderen Seiten als schmale Leiste oben, die man schließen kann.

   Zum Ausprobieren:
     ?countdown-vorschau           Geburtstag ist „in 2 Tagen“ (Design ansehen)
     ?countdown-vorschau=kino      Doomsday: so sieht „Jetzt im Kino“ aus
     ?geburtstag=2027-08-27T18:30  die Seite tut so, als wäre es dieser Zeitpunkt
   Alles steckt in dieser einen Datei (auch das Aussehen).
   ========================================================================== */

(function () {
  "use strict";

  var such = window.location.search || "";
  var TAG = 24 * 3600 * 1000;

  // Testzeit aus der Adresse – sonst die echte Uhr
  var versatz = 0;
  var m = /[?&]geburtstag=([^&#]+)/.exec(such);
  if (m) {
    var falsch = new Date(decodeURIComponent(m[1]));
    if (!isNaN(falsch.getTime())) { versatz = falsch.getTime() - Date.now(); }
  }
  function jetzt() { return new Date(Date.now() + versatz); }
  var vorschau = /[?&]countdown-vorschau(?:=([a-z]+))?/.exec(such);
  var n0 = jetzt(), jahr = n0.getFullYear();

  /* ------------------------------------------------------------------ die zwei Einstellungen */
  var DOOMSDAY = {
    art: "doom",
    ziel: new Date(2026, 11, 16, 0, 0, 0),                 // Kinostart (Ortszeit des Besuchers)
    von: new Date(2026, 11, 1, 0, 0, 0),
    bis: new Date(2027, 0, 1, 0, 0, 0),
    kopf: "Doomsday in",
    unter: "Kinostart Avengers: Doomsday · 16.12.2026",
    da: "Jetzt im Kino",
    daUnter: "Avengers: Doomsday · seit 16.12.2026",
    nurStart: true
  };
  var alter = jahr - 2026;
  var GEBURTSTAG = {
    art: "bday",
    ziel: new Date(jahr, 7, 31, 0, 0, 0),
    von: new Date(jahr, 7, 24, 0, 0, 0),
    bis: new Date(jahr, 8, 1, 0, 0, 0),
    kopf: alter > 0 ? "Bis zum " + alter + ". Geburtstag von MUDE" : "Bis Tag 0 von MUDE",
    unter: "31. August – der Tag, an dem alle Kanäle entstanden sind",
    da: alter > 0 ? "MUDE wird " + alter + (alter === 1 ? " Jahr" : " Jahre") + " alt" : "Tag 0: MUDE ist da!",
    daUnter: "31. August – alles Gute!",
    nurStart: false
  };
  if (vorschau && !vorschau[1]) {            // Vorschau: Geburtstag in 2 Tagen
    GEBURTSTAG.ziel = new Date(n0.getTime() + 2 * TAG + 3 * 3600 * 1000 + 17 * 60 * 1000);
    GEBURTSTAG.von = new Date(n0.getTime() - TAG); GEBURTSTAG.bis = new Date(GEBURTSTAG.ziel.getTime() + TAG);
    if (alter < 1) { GEBURTSTAG.kopf = "Bis zum 1. Geburtstag von MUDE"; }
  }
  if (vorschau && vorschau[1] === "kino") { DOOMSDAY.ziel = new Date(n0.getTime() - 1000); DOOMSDAY.von = new Date(n0.getTime() - TAG); DOOMSDAY.bis = new Date(n0.getTime() + TAG); }

  var istStart = !!(document.body && document.body.classList.contains("page-start"));
  function aktiv(e) { return n0 >= e.von && n0 < e.bis && (!e.nurStart || istStart); }
  // In der Geburtstags-Vorschau soll man nur den Geburtstag sehen
  var liste = [GEBURTSTAG, DOOMSDAY].filter(aktiv);
  if (vorschau && !vorschau[1]) { liste = [GEBURTSTAG]; }
  if (!liste.length) { return; }
  var E = liste[0];

  /* ------------------------------------------------------------------ Aussehen */
  var css =
    ".cd{--cd-a:#5dfc9b;--cd-b:#b7ffd3;--cd-rand:rgba(201,211,207,.45);--cd-glut:rgba(93,252,155,.55);--cd-grund:rgba(3,14,9,.72);" +
    "position:relative;display:inline-flex;flex-direction:column;align-items:center;gap:6px;margin:18px auto 0;padding:14px 26px 12px;" +
    "border-radius:18px;background:var(--cd-grund);box-shadow:inset 0 0 0 1px var(--cd-rand),0 0 44px -6px var(--cd-glut),0 18px 50px rgba(0,0,0,.55);" +
    "color:#fff;text-align:center;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:cdRein .7s cubic-bezier(.2,.9,.2,1.1) both}" +
    ".cd--bday{--cd-a:#fbbf24;--cd-b:#fde68a;--cd-rand:rgba(251,191,36,.5);--cd-glut:rgba(226,35,26,.6);--cd-grund:linear-gradient(140deg,rgba(120,14,10,.86),rgba(40,6,10,.9))}" +
    ".cd__kopf{margin:0;font:400 .82rem/1.2 Anton,Impact,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--cd-b)}" +
    ".cd__zahlen{display:flex;align-items:flex-start;gap:clamp(6px,1.4vw,14px);font-family:Anton,Impact,sans-serif}" +
    ".cd__z{display:flex;flex-direction:column;align-items:center;min-width:1.25em;font-size:clamp(2.3rem,7vw,4.4rem);line-height:1}" +
    ".cd__z b{font-weight:400;color:var(--cd-a);text-shadow:0 0 18px var(--cd-glut),0 0 2px #fff;font-variant-numeric:tabular-nums}" +
    ".cd__z i{margin-top:4px;font:600 .68rem/1 Barlow,Arial,sans-serif;font-style:normal;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.72)}" +
    ".cd__p{font-size:clamp(2rem,6vw,3.8rem);line-height:1;color:var(--cd-rand);animation:cdBlink 1s steps(1,end) infinite}" +
    ".cd__da{margin:2px 0;font:400 clamp(2rem,7vw,4rem)/1.05 Anton,Impact,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--cd-a);text-shadow:0 0 22px var(--cd-glut)}" +
    ".cd__unter{margin:2px 0 0;font:600 .86rem/1.3 Barlow,Arial,sans-serif;color:rgba(255,255,255,.86)}" +
    ".cd-halter{display:flex;justify-content:center;width:100%}" +
    // Doomsday-Countdown nur im Doomsday-Look; in der „normalen Version“ (Schalter auf der Startseite) ist er weg, sofort und ohne Neuladen
    "html:not(.doomsday) .cd--doom{display:none!important}" +
    // schmale Leiste auf den anderen Seiten
    ".cd--leiste{position:fixed;left:50%;top:calc(var(--topbar-h,64px) + 10px);z-index:60;flex-direction:row;gap:14px;margin:0;padding:8px 10px 8px 18px;border-radius:999px;" +
    "max-width:calc(100vw - 20px);transform:translateX(-50%);animation:cdLeiste .6s cubic-bezier(.2,.9,.2,1.2) both}" +
    ".cd--leiste .cd__kopf{font-size:.72rem;letter-spacing:.14em;text-align:left}" +
    ".cd--leiste .cd__z{font-size:1.5rem;min-width:1.2em}.cd--leiste .cd__z i{font-size:.52rem;margin-top:2px}.cd--leiste .cd__p{font-size:1.3rem}" +
    ".cd--leiste .cd__unter{display:none}.cd--leiste .cd__da{font-size:1.25rem;margin:0}" +
    ".cd__x{flex:none;width:30px;height:30px;border:0;border-radius:50%;background:rgba(0,0,0,.35);color:#fff;font-size:1.1rem;line-height:1;cursor:pointer}" +
    ".cd__x:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
    "@keyframes cdRein{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:none}}" +
    "@keyframes cdLeiste{from{opacity:0;transform:translate(-50%,-30px) scale(.9)}to{opacity:1;transform:translate(-50%,0)}}" +
    "@keyframes cdBlink{50%{opacity:.35}}" +
    "@media (max-width:560px){.cd{padding:12px 16px 10px}.cd__unter{font-size:.76rem}.cd--leiste{gap:8px;padding-left:12px}.cd--leiste .cd__kopf{font-size:.6rem}}" +
    "@media (prefers-reduced-motion:reduce){.cd,.cd__p{animation:none}}";
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ------------------------------------------------------------------ Aufbau */
  function el(tag, klasse, text) {
    var e = document.createElement(tag);
    if (klasse) { e.className = klasse; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function zwei(v) { return v < 10 ? "0" + v : String(v); }

  var gross = istStart && document.querySelector(".vhero__claim");
  var SCHLUESSEL = "mude-countdown-zu-" + E.art + "-" + jahr;
  if (!gross && !vorschau && !m) {
    try { if (window.sessionStorage.getItem(SCHLUESSEL) === "1") { return; } } catch (e) { /* egal */ }
  }

  var box = el("div", "cd cd--" + E.art + (gross ? "" : " cd--leiste"));
  box.setAttribute("role", "timer");
  var kopf = el("p", "cd__kopf", E.kopf);
  var zahlen = el("div", "cd__zahlen");
  var teile = {};
  [["t", "Tage"], ["h", "Std"], ["m", "Min"], ["s", "Sek"]].forEach(function (p, i) {
    if (i) { zahlen.appendChild(el("span", "cd__p", ":")); }
    var z = el("span", "cd__z"), b = el("b", "", "00");
    z.appendChild(b); z.appendChild(el("i", "", p[1]));
    zahlen.appendChild(z); teile[p[0]] = b;
  });
  zahlen.setAttribute("aria-hidden", "true");
  var da = el("p", "cd__da", E.da);
  var unter = el("p", "cd__unter", E.unter);
  var sr = el("span", "sr-only");
  box.appendChild(kopf); box.appendChild(zahlen); box.appendChild(da); box.appendChild(unter); box.appendChild(sr);
  if (!gross) {
    var zu = el("button", "cd__x", "×");
    zu.type = "button";
    zu.setAttribute("aria-label", "Hinweis schließen");
    zu.addEventListener("click", function () {
      try { window.sessionStorage.setItem(SCHLUESSEL, "1"); } catch (e) { /* egal */ }
      weg();
    });
    box.appendChild(zu);
  }

  var uhr = 0, letzteMinute = -1;
  function weg() {
    window.clearInterval(uhr);
    var h = box.parentNode;
    if (h) { h.removeChild(box); if (h.className === "cd-halter" && h.parentNode) { h.parentNode.removeChild(h); } }
  }
  function tick() {
    var t = jetzt();
    if (vorschau) { t = new Date(Date.now()); }
    if (t >= E.bis) { weg(); return; }
    var rest = Math.floor((E.ziel.getTime() - t.getTime()) / 1000);
    var vorbei = rest <= 0;
    zahlen.hidden = vorbei; kopf.hidden = vorbei; da.hidden = !vorbei;
    zahlen.style.display = vorbei ? "none" : "";
    unter.textContent = vorbei ? E.daUnter : E.unter;
    if (vorbei) { sr.textContent = E.da + ". " + E.daUnter; return; }
    var tage = Math.floor(rest / 86400), std = Math.floor((rest % 86400) / 3600), min = Math.floor((rest % 3600) / 60), sek = rest % 60;
    teile.t.textContent = zwei(tage); teile.h.textContent = zwei(std); teile.m.textContent = zwei(min); teile.s.textContent = zwei(sek);
    if (min !== letzteMinute) {       // für Screenreader nur einmal je Minute
      letzteMinute = min;
      sr.textContent = E.kopf + ": " + tage + (tage === 1 ? " Tag, " : " Tage, ") + std + " Stunden, " + min + " Minuten. " + E.unter;
    }
  }

  function einhaengen() {
    if (gross) {
      var halter = el("div", "cd-halter");
      halter.appendChild(box);
      gross.parentNode.insertBefore(halter, gross.nextSibling);
    } else {
      document.body.appendChild(box);
    }
    tick();
    uhr = window.setInterval(tick, 1000);
  }
  if (document.body) { einhaengen(); } else { document.addEventListener("DOMContentLoaded", einhaengen); }

  window.MUDE_COUNTDOWN = { ereignis: E.art, gross: !!gross };
})();
