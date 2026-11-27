/* ==========================================================================
   Geschichte V2 – Zeitleiste

   Links steht jeder Eintrag mit Datum, rechts der ganze Text.

     - Zeigen (Maus drauf oder per Tab hinspringen) markiert rechts die
       passende Überschrift in MUDE-Rot.
     - Ein Klick scrollt sanft zum Eintrag und lässt ihn kurz aufleuchten.
     - Beim Lesen wandert die Markierung links mit: der Eintrag, in dem man
       gerade ist, ist hervorgehoben, die schon gelesenen sind gedimmt.
     - Auf dem Handy wird das Verzeichnis zur Leiste oben, die man aufklappt.

   Die Einträge selbst stehen als normales HTML in der Seite. Ohne dieses
   Skript funktionieren die Links trotzdem – nur ohne Markieren und Mitlaufen.
   ========================================================================== */

(function () {
  "use strict";

  var toc = document.getElementById("gt-toc");
  var panel = document.getElementById("gt-toc-panel");
  var toggle = document.getElementById("gt-toc-toggle");
  var current = document.getElementById("gt-toc-current");
  var bar = document.getElementById("gt-toc-bar");
  if (!toc || !panel) { return; }

  var links = Array.prototype.slice.call(toc.querySelectorAll(".gt-toc__link"));
  var entries = links.map(function (link) {
    return document.getElementById(link.getAttribute("data-target"));
  });
  if (!links.length) { return; }

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var active = -1;
  var flashTimer = 0;

  function titleOf(i) {
    return entries[i] ? entries[i].querySelector(".g-entry__title") : null;
  }

  /* ---------------------------------------------------- Zeigen = markieren */
  links.forEach(function (link, i) {
    function mark() {
      var t = titleOf(i);
      if (t) { t.classList.add("is-marked"); }
    }
    function unmark() {
      var t = titleOf(i);
      if (t) { t.classList.remove("is-marked"); }
    }

    link.addEventListener("mouseenter", mark);
    link.addEventListener("mouseleave", unmark);
    link.addEventListener("focus", mark);
    link.addEventListener("blur", unmark);

    link.addEventListener("click", function (event) {
      var entry = entries[i];
      if (!entry) { return; }
      event.preventDefault();
      closePanel();
      entry.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", "#" + entry.id);
      }
      pin(i);
    });
  });

  /* Nach dem Sprung leuchtet der Eintrag kurz auf und die Überschrift bleibt
     einen Moment markiert – auch wenn die Maus den Link schon verlassen hat. */
  function pin(i) {
    var entry = entries[i];
    var title = titleOf(i);
    entries.forEach(function (e) {
      if (!e) { return; }
      e.classList.remove("is-flash");
      var t = e.querySelector(".g-entry__title");
      if (t) { t.classList.remove("is-pinned"); }
    });
    void entry.offsetWidth; // Animation neu starten
    entry.classList.add("is-flash");
    if (title) { title.classList.add("is-pinned"); }
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(function () {
      entry.classList.remove("is-flash");
      if (title) { title.classList.remove("is-pinned"); }
    }, 2200);
  }

  /* --------------------------------------------- Mitlaufen beim Scrollen */
  function setActive(i) {
    if (i === active) { return; }
    active = i;

    links.forEach(function (link, k) {
      var on = k === i;
      link.classList.toggle("is-active", on);
      link.classList.toggle("is-read", i >= 0 && k < i);
      if (on) { link.setAttribute("aria-current", "true"); }
      else { link.removeAttribute("aria-current"); }
    });

    if (bar) {
      bar.style.width = (i < 0 ? 0 : ((i + 1) / links.length) * 100) + "%";
    }

    if (current) {
      if (i < 0) {
        current.textContent = "Alle Einträge";
      } else {
        var date = links[i].querySelector(".gt-toc__date");
        var name = links[i].querySelector(".gt-toc__name");
        current.innerHTML = "";
        if (date) { current.appendChild(date.cloneNode(true)); }
        current.appendChild(document.createTextNode(" " + (name ? name.textContent : "")));
      }
    }

    if (i >= 0) { keepInView(links[i]); }
  }

  /* Hält den aktiven Eintrag im Verzeichnis sichtbar, ohne die Seite selbst
     zu bewegen (deshalb scrollTop statt scrollIntoView). */
  function keepInView(link) {
    if (panel.clientHeight === 0 || panel.scrollHeight <= panel.clientHeight) { return; }
    var top = 0;
    var el = link;
    while (el && el !== panel) { top += el.offsetTop; el = el.offsetParent; }
    if (el !== panel) { return; }
    var margin = 60;
    var target = null;
    if (top < panel.scrollTop + margin) {
      target = top - margin;
    } else if (top + link.offsetHeight > panel.scrollTop + panel.clientHeight - margin) {
      target = top + link.offsetHeight - panel.clientHeight + margin;
    }
    if (target !== null) {
      if (panel.scrollTo) { panel.scrollTo({ top: target, behavior: reduced ? "auto" : "smooth" }); }
      else { panel.scrollTop = target; }
    }
  }

  var ticking = false;
  function update() {
    ticking = false;
    var line = window.innerHeight * 0.34;
    var idx = -1;
    for (var i = 0; i < entries.length; i++) {
      if (!entries[i]) { continue; }
      if (entries[i].getBoundingClientRect().top <= line) { idx = i; }
      else { break; }
    }
    setActive(idx);
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  update();

  /* --------------------------------------------------- Handy: Aufklappen */
  function openPanel() {
    toc.classList.add("is-open");
    if (toggle) { toggle.setAttribute("aria-expanded", "true"); }
    if (active >= 0) { window.setTimeout(function () { keepInView(links[active]); }, 0); }
  }

  function closePanel() {
    toc.classList.remove("is-open");
    if (toggle) { toggle.setAttribute("aria-expanded", "false"); }
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      if (toc.classList.contains("is-open")) { closePanel(); }
      else { openPanel(); }
    });
  }

  document.addEventListener("click", function (event) {
    if (toc.classList.contains("is-open") && !toc.contains(event.target)) { closePanel(); }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && toc.classList.contains("is-open")) {
      closePanel();
      if (toggle) { toggle.focus(); }
    }
  });

  /* ------------------------------------------- Direktlink auf einen Eintrag */
  if (window.location.hash) {
    var id = window.location.hash.slice(1);
    for (var k = 0; k < entries.length; k++) {
      if (entries[k] && entries[k].id === id) {
        (function (i) {
          window.setTimeout(function () { pin(i); }, 400);
        })(k);
        break;
      }
    }
  }
})();
