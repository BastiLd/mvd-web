/* ==========================================================================
   MUDE als Web-App

   1. Meldet den Service Worker an (sw.js) – damit lässt sich die Seite auf
      dem Handy „zum Startbildschirm hinzufügen“ und startet wie eine App.
   2. Läuft die Seite als App (ohne Browserleiste), bekommt sie unten eine
      Leiste zum Wechseln der Seiten. In der Mitte sitzt die Startseite als
      rotes Auge: Die Farbe der Leiste zieht sich wie Lider darüber und
      darunter, und beim Antippen blinzelt es.

   Zum Ausprobieren im normalen Browser: ?app=1 an die Adresse hängen
   (bleibt für den Tab an, ?app=0 schaltet es wieder aus).
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* dann eben ohne */ });
    });
  }

  // Kann der Browser die Seite installieren (Android, Chrome, Edge)? Dann
  // bekommt das Menü oben einen Punkt „Als App installieren“.
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    var ul = document.querySelector("#menu ul");
    if (!ul || ul.querySelector(".menu__install")) { return; }
    var li = document.createElement("li");
    var a = document.createElement("a");
    a.href = "#";
    a.className = "menu__version menu__install";
    a.textContent = "Als App installieren";
    a.addEventListener("click", function (ev) {
      ev.preventDefault();
      e.prompt();
      li.remove();
    });
    li.appendChild(a);
    ul.appendChild(li);
  });

  // App-Modus erkennen
  var forced = null;
  try {
    var m = /[?&]app=([01])/.exec(location.search);
    if (m) { sessionStorage.setItem("mude-app", m[1]); }
    forced = sessionStorage.getItem("mude-app");
  } catch (e) { /* egal */ }
  var standalone = (window.matchMedia && (window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches || window.matchMedia("(display-mode: minimal-ui)").matches)) ||
    window.navigator.standalone === true;
  var appMode = forced === "1" || (forced !== "0" && standalone);
  if (!appMode) { return; }
  root.classList.add("app-mode");

  var ICON = {
    community: '<path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 19c0-3 2.7-5 6-5s6 2 6 5M14.5 14.2c.5-.1 1-.2 1.5-.2 3.3 0 6 2 6 5"/>',
    geschichte: '<path d="M12 3l8 4-3 6 2 7-7-3-7 3 2-7-3-6z"/><path d="M12 3v14M4 7l8 6 8-6"/>',
    multiversum: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)"/><circle cx="19" cy="5" r="1" fill="currentColor"/>',
    mehr: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  };
  var here = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  function btn(href, key, label) {
    var a = document.createElement(href ? "a" : "button");
    if (href) { a.href = href; } else { a.type = "button"; }
    a.className = "appbar__btn";
    if (href && here === href) { a.setAttribute("aria-current", "page"); }
    a.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      ICON[key] + "</svg><span></span>";
    a.lastChild.textContent = label;
    return a;
  }

  function build() {
    if (document.querySelector(".appbar")) { return; }
    var bar = document.createElement("nav");
    bar.className = "appbar";
    bar.setAttribute("aria-label", "App-Navigation");

    var eye = document.createElement("a");
    eye.href = "index.html";
    eye.className = "appbar__eye";
    eye.setAttribute("aria-label", "Startseite");
    if (here === "index.html" || here === "") { eye.setAttribute("aria-current", "page"); }
    // Das Auge: außen die Leistenfarbe als Lider, innen die rote Iris
    eye.innerHTML =
      '<svg viewBox="0 0 120 80" aria-hidden="true">' +
      '<defs><radialGradient id="ab-iris" cx="42%" cy="36%" r="70%"><stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#e2231a"/><stop offset="1" stop-color="#7f0d08"/></radialGradient>' +
      '<clipPath id="ab-open"><path d="M16 40 Q60 6 104 40 Q60 74 16 40Z"/></clipPath></defs>' +
      '<path class="ab-socket" d="M0 40 Q60 -20 120 40 Q60 100 0 40Z"/>' +
      '<g clip-path="url(#ab-open)">' +
      '<rect class="ab-white" x="0" y="0" width="120" height="80"/>' +
      '<circle class="ab-iris" cx="60" cy="40" r="25" fill="url(#ab-iris)"/>' +
      '<circle class="ab-pupil" cx="60" cy="40" r="11"/>' +
      '<path class="ab-m" d="M53.5 45.5v-11h3l3.5 4.6 3.5-4.6h3v11h-2.8v-6.3L60 44.4l-3.7-5.2v6.3z"/>' +
      '<circle class="ab-glint" cx="51" cy="30" r="4.2"/>' +
      '<rect class="ab-lid ab-lid--top" x="0" y="0" width="120" height="41"/>' +
      '<rect class="ab-lid ab-lid--bot" x="0" y="39" width="120" height="41"/>' +
      "</g>" +
      '<path class="ab-rim" d="M16 40 Q60 6 104 40 Q60 74 16 40Z"/>' +
      "</svg>";

    var more = btn("", "mehr", "Mehr");
    more.addEventListener("click", function () {
      var t = document.getElementById("menu-toggle");
      if (t) { t.click(); window.scrollTo({ top: window.scrollY, behavior: "auto" }); }
    });

    bar.appendChild(btn("community-v3.html", "community", "Community"));
    bar.appendChild(btn("geschichte-v3.html", "geschichte", "Geschichte"));
    bar.appendChild(eye);
    bar.appendChild(btn("multiversum-spiegel.html", "multiversum", "Multiversum"));
    bar.appendChild(more);
    document.body.appendChild(bar);

    // Blinzeln: beim Antippen (erst zu, dann weiter) und ab und zu von allein
    function blink() {
      eye.classList.remove("is-blink");
      void eye.offsetWidth;
      eye.classList.add("is-blink");
    }
    eye.addEventListener("click", function (e) {
      e.preventDefault();
      blink();
      window.setTimeout(function () {
        if (here === "index.html" || here === "") { window.scrollTo({ top: 0, behavior: "smooth" }); }
        else { window.location.href = "index.html"; }
      }, 300);
    });
    (function idle() {
      window.setTimeout(function () { if (!document.hidden) { blink(); } idle(); }, 4000 + Math.random() * 6000);
    })();
  }

  if (document.body) { build(); } else { document.addEventListener("DOMContentLoaded", build); }
})();
