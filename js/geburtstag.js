/* ==========================================================================
   MUDE-Geburtstag: Countdown zum 31. August

   Am 31. August 2026 wurden alle Kanäle erstellt (und 1939 wurde an diesem
   Tag Timely Publications gegründet). Der Countdown steht nicht das ganze
   Jahr da: Er erscheint genau eine Woche vorher (ab dem 24. August) und
   zählt bis zum 31. August herunter. Am 31. August selbst steht ein
   Glückwunsch da. An allen anderen Tagen macht dieses Skript nichts.

   Zum Ausprobieren: ?geburtstag=2027-08-27T18:30 an die Adresse hängen –
   die Seite tut dann so, als wäre es dieser Zeitpunkt.

   Alles steckt in dieser einen Datei (auch das Aussehen). Zum Entfernen
   genügt es, die <script>-Zeile aus den Seiten zu löschen.
   ========================================================================== */

(function () {
  "use strict";

  var START_YEAR = 2026, MONTH = 7, DAY = 31; // 31. August (Monate zählen ab 0)
  var WEEK = 7 * 24 * 3600 * 1000;

  // Testzeit aus der Adresse – sonst die echte Uhr
  var offset = 0;
  var m = /[?&]geburtstag=([^&#]+)/.exec(window.location.search);
  if (m) {
    var fake = new Date(decodeURIComponent(m[1]));
    if (!isNaN(fake.getTime())) { offset = fake.getTime() - Date.now(); }
  }
  function now() { return new Date(Date.now() + offset); }

  var n = now();
  var target = new Date(n.getFullYear(), MONTH, DAY, 0, 0, 0, 0);
  var dayEnd = new Date(n.getFullYear(), MONTH, DAY + 1, 0, 0, 0, 0);
  var diff = target.getTime() - n.getTime();
  var isDay = n >= target && n < dayEnd;
  if (!isDay && (diff <= 0 || diff > WEEK)) { return; }

  var KEY = "mude-geburtstag-zu-" + n.getFullYear();
  try { if (!m && window.sessionStorage.getItem(KEY) === "1") { return; } } catch (e) { /* egal */ }

  var age = n.getFullYear() - START_YEAR;

  var style = document.createElement("style");
  style.textContent =
    ".bday{position:fixed;left:50%;top:calc(var(--topbar-h,64px) + 10px);z-index:60;display:flex;align-items:center;gap:12px;" +
    "max-width:calc(100vw - 20px);padding:9px 10px 9px 16px;transform:translateX(-50%);border-radius:999px;" +
    "background:linear-gradient(120deg,rgba(226,35,26,.95),rgba(124,58,237,.95));color:#fff;" +
    "box-shadow:0 14px 40px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.25) inset;font:600 .92rem/1.25 Barlow,Arial,sans-serif;" +
    "animation:bdayIn .6s cubic-bezier(.2,.9,.2,1.2) both}" +
    ".bday__star{font-size:1.2rem;animation:bdaySpin 6s linear infinite}" +
    ".bday__time{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:1.15rem;letter-spacing:.06em;white-space:nowrap}" +
    ".bday__x{flex:none;width:30px;height:30px;border:0;border-radius:50%;background:rgba(0,0,0,.28);color:#fff;font-size:1.1rem;line-height:1;cursor:pointer}" +
    ".bday__x:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
    "@keyframes bdayIn{from{opacity:0;transform:translate(-50%,-30px) scale(.9)}to{opacity:1;transform:translate(-50%,0)}}" +
    "@keyframes bdaySpin{to{transform:rotate(360deg)}}" +
    "@media (max-width:560px){.bday{font-size:.8rem;gap:8px;padding-left:12px}.bday__time{font-size:1rem}}" +
    "@media (prefers-reduced-motion:reduce){.bday,.bday__star{animation:none}}";
  document.head.appendChild(style);

  var box = document.createElement("div");
  box.className = "bday";
  box.setAttribute("role", "status");
  var star = document.createElement("span");
  star.className = "bday__star";
  star.setAttribute("aria-hidden", "true");
  star.textContent = "★";
  var text = document.createElement("span");
  var time = document.createElement("span");
  time.className = "bday__time";
  var close = document.createElement("button");
  close.type = "button";
  close.className = "bday__x";
  close.setAttribute("aria-label", "Hinweis schließen");
  close.textContent = "×";
  box.appendChild(star);
  box.appendChild(text);
  box.appendChild(time);
  box.appendChild(close);

  function pad(v) { return v < 10 ? "0" + v : String(v); }

  var timer = 0;
  function tick() {
    var t = now();
    if (t >= dayEnd) { remove(); return; }
    if (t >= target) {
      text.textContent = age > 0
        ? "Heute wird MUDE " + age + (age === 1 ? " Jahr" : " Jahre") + " alt – alles Gute!"
        : "Heute ist Tag 0: MUDE ist da!";
      time.textContent = "31. August";
      return;
    }
    var s = Math.floor((target.getTime() - t.getTime()) / 1000);
    var d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), mi = Math.floor((s % 3600) / 60), se = s % 60;
    text.textContent = age > 0 ? "Bis zum " + age + ". Geburtstag von MUDE:" : "Bis Tag 0 von MUDE:";
    time.textContent = (d > 0 ? d + (d === 1 ? " Tag " : " Tage ") : "") + pad(h) + ":" + pad(mi) + ":" + pad(se);
  }

  function remove() {
    window.clearInterval(timer);
    if (box.parentNode) { box.parentNode.removeChild(box); }
  }

  close.addEventListener("click", function () {
    try { window.sessionStorage.setItem(KEY, "1"); } catch (e) { /* egal */ }
    remove();
  });

  function mount() {
    document.body.appendChild(box);
    tick();
    timer = window.setInterval(tick, 1000);
  }
  if (document.body) { mount(); } else { document.addEventListener("DOMContentLoaded", mount); }
})();
