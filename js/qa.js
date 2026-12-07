/* ==========================================================================
   Aufklapp-Verhalten der Frage/Antwort-Blöcke (V1 und V2).

   Die Blöcke sind im HTML native <details>. Ohne JavaScript funktionieren sie
   also ganz normal – dieses Skript legt sich nur darüber und ergänzt:

     - Maus drüber   -> geht auf
     - Maus weg      -> geht wieder zu
     - Klick         -> bleibt offen (angeheftet)
     - nochmal Klick -> Heftung weg, schließt beim Weggehen
     - ohne Zeiger (Touch) -> Tippen klappt schlicht auf und zu

   Geöffnet und geschlossen wird über die Höhe, damit es von oben nach unten
   läuft statt zu springen.
   ========================================================================== */

(function () {
  "use strict";

  var DURATION = 280; // muss zur CSS-Transition der Antwort passen

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var animate = !(reduced && reduced.matches);

  /* Auf Touchgeräten gibt es kein echtes Hover – dort würde ein Tipp den
     Block sonst öffnen und sofort "hängen" lassen. */
  var pointer = window.matchMedia && window.matchMedia("(hover: hover)");
  var canHover = pointer ? pointer.matches : false;

  /* Creator-Seite: kein Aufgehen beim Drüberfahren (man rutscht sonst beim
     Scrollen versehentlich in offene Fragen). Dort öffnet nur der Klick, und
     es ist immer nur eine Frage offen. */
  var nurKlick = !!(document.body && document.body.classList.contains("page-creator"));
  var alle = [];

  /* Alle anderen offenen Fragen sofort schließen. Liegen sie über der
     angeklickten, würde diese sonst nach oben rutschen – das gleichen wir
     über die Scrollposition wieder aus. */
  function andereZu(aktuell, summary) {
    var vorher = summary.getBoundingClientRect().top;
    var geschlossen = false;
    alle.forEach(function (d) {
      if (d !== aktuell && d.open) { d._sofortZu(); geschlossen = true; }
    });
    if (geschlossen) {
      var delta = summary.getBoundingClientRect().top - vorher;
      if (Math.abs(delta) > 1) { window.scrollBy(0, delta); }
    }
  }

  /* "Mehr lesen": Wo in einer Antwort eine <strong class="kurz"> steht, ist
     das die fette Kurz-Antwort. Alles dahinter (Rest des Absatzes und die
     folgenden Elemente) bleibt zunächst eingeklappt und geht mit einem Knopf
     auf. Der Text selbst wird nicht verändert und nicht verschoben; der Knopf
     trägt seine Beschriftung per CSS, damit er den Text der Antwort nicht
     ergänzt. Ohne dieses Skript steht die ganze Antwort einfach da. */
  function mehrLesen(inner) {
    var kurz = inner.querySelector(".kurz");
    if (!kurz) { return; }
    var absatz = kurz;
    while (absatz && absatz.parentNode !== inner) { absatz = absatz.parentNode; }
    if (!absatz) { return; }

    var rest = document.createElement("span");
    rest.className = "qa2__rest";
    while (kurz.nextSibling) { rest.appendChild(kurz.nextSibling); }
    if (rest.childNodes.length) { kurz.parentNode.appendChild(rest); }

    var weiter = document.createElement("div");
    weiter.className = "qa2__mehr";
    while (absatz.nextSibling) { weiter.appendChild(absatz.nextSibling); }
    if (weiter.childNodes.length) { inner.appendChild(weiter); }
    if (!rest.childNodes.length && !weiter.childNodes.length) { return; }

    var knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = "qa2__mehr-knopf";
    knopf.setAttribute("aria-expanded", "false");
    knopf.setAttribute("aria-label", "Mehr lesen");
    inner.insertBefore(knopf, weiter.parentNode ? weiter : null);
    inner.classList.add("qa2__inner--kurz");

    knopf.addEventListener("click", function (e) {
      e.stopPropagation();
      var auf = inner.classList.toggle("ist-mehr");
      knopf.setAttribute("aria-expanded", auf ? "true" : "false");
      knopf.setAttribute("aria-label", auf ? "Weniger lesen" : "Mehr lesen");
      inner.parentNode.parentNode.dispatchEvent(new Event("qa2-mehr"));   // Mittig-Prüfung neu
      var panel = inner.parentNode;
      if (panel && panel.style.height && panel.style.height !== "auto") { panel.style.height = "auto"; }
    });
  }

  function setup(details) {
    var summary = details.querySelector("summary");
    var panel = details.querySelector(".qa__answer, .qa2__answer");
    if (!summary || !panel) { return; }

    /* Erst jetzt setzen: die Höhen-Animation im CSS greift nur, wenn dieses
       Skript auch wirklich läuft. */
    details.classList.add("qa--js");

    var pinned = false;
    var hovering = false;
    var timer = null;

    /* Sofort zu, ohne Animation – für die anderen Fragen, wenn eine aufgeht. */
    function sofortZu() {
      clearTimer();
      pinned = false;
      details.open = false;
      panel.style.height = "";
    }
    details._sofortZu = sofortZu;

    function clearTimer() {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    }

    function open() {
      clearTimer();

      if (!animate) {
        details.open = true;
        return;
      }

      if (!details.open) {
        details.open = true;
        panel.style.height = "0px";
      }

      /* Layout erzwingen, sonst fasst der Browser das Setzen auf 0 und den
         Zielwert zu einem Schritt zusammen und es springt doch. */
      var reflow = panel.offsetHeight;
      if (reflow < 0) { return; }

      panel.style.height = panel.scrollHeight + "px";

      timer = window.setTimeout(function () {
        /* Danach auf auto, damit der Block mitwächst, wenn sich der Text
           umbricht (Fenstergröße, Schriftgröße). */
        panel.style.height = "auto";
        timer = null;
      }, DURATION);
    }

    function close() {
      clearTimer();

      if (!details.open) { return; }

      if (!animate) {
        details.open = false;
        return;
      }

      panel.style.height = panel.scrollHeight + "px";
      var reflow = panel.offsetHeight;
      if (reflow < 0) { return; }

      panel.style.height = "0px";

      timer = window.setTimeout(function () {
        details.open = false;
        panel.style.height = "";
        timer = null;
      }, DURATION);
    }

    summary.addEventListener("click", function (event) {
      /* Wir steuern das Auf- und Zuklappen selbst, sonst schaltet der Browser
         zusätzlich um und die Animation kommt aus dem Takt. */
      event.preventDefault();

      if (nurKlick) {
        if (details.open) { close(); } else { andereZu(details, summary); open(); }
        return;
      }

      if (!canHover) {
        if (details.open) { close(); } else { open(); }
        return;
      }

      if (pinned) {
        pinned = false;
        /* Angeheftet bleibt es nur bis zum nächsten Klick. Solange der Zeiger
           noch drauf ist, bleibt es offen und schließt erst beim Weggehen. */
        if (!hovering) { close(); }
      } else {
        pinned = true;
        open();
      }
    });

    alle.push(details);

    if (canHover && !nurKlick) {
      details.addEventListener("mouseenter", function () {
        hovering = true;
        open();
      });

      details.addEventListener("mouseleave", function () {
        hovering = false;
        if (!pinned) { close(); }
      });
    }
  }

  if (nurKlick) {
    Array.prototype.forEach.call(document.querySelectorAll("details.qa2 .qa2__inner"), mehrLesen);
  }

  var items = document.querySelectorAll("details.qa, details.qa2");
  Array.prototype.forEach.call(items, setup);

  /* Einzeilige Antworten stehen mittig (V3: Creator- und Info-Seite).
     Passt die ganze Antwort in eine Zeile – ein einziger Absatz oder eine
     einzige Reihe Stichwörter –, bekommt sie die Klasse qa2__inner--einzeilig.
     Wie viele Zeilen es sind, hängt von der Breite ab: gemessen wird beim
     Aufklappen (zu ist nichts gesetzt) und nach jeder Größenänderung neu. */
  var body = document.body;
  if (!body || !body.classList.contains("v3") ||
      !(body.classList.contains("page-creator") || body.classList.contains("page-info"))) { return; }

  function zeilen(el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    var oben = [];
    Array.prototype.forEach.call(r.getClientRects(), function (rc) {
      if (rc.width < 1) { return; }
      if (!oben.some(function (o) { return Math.abs(o - rc.top) < 6; })) { oben.push(rc.top); }
    });
    return oben.length;
  }
  function istEinzeilig(inner) {
    /* Der "Mehr lesen"-Knopf zählt nicht als Inhalt: steht nur ein einzeiliger Satz da,
       wird er samt Knopf mittig gesetzt. */
    var kinder = Array.prototype.filter.call(inner.children, function (k) {
      return k.getClientRects().length > 0 && !k.classList.contains("qa2__mehr-knopf");
    });
    if (kinder.length !== 1) { return false; }
    var k = kinder[0];
    if (k.tagName === "P") { return zeilen(k) === 1; }
    if (k.classList.contains("tag-list") && k.children.length) {
      var oben = k.children[0].offsetTop;
      return Array.prototype.every.call(k.children, function (li) { return Math.abs(li.offsetTop - oben) < 4; });
    }
    return false;
  }
  function pruefen(details) {
    if (!details.open) { return; }
    var inner = details.querySelector(".qa2__inner");
    if (!inner) { return; }
    inner.classList.remove("qa2__inner--einzeilig");   // erst ohne Mitte messen
    if (istEinzeilig(inner)) { inner.classList.add("qa2__inner--einzeilig"); }
  }
  var qa2 = document.querySelectorAll("details.qa2");
  Array.prototype.forEach.call(qa2, function (d) {
    d.addEventListener("toggle", function () { pruefen(d); });
    d.addEventListener("qa2-mehr", function () { pruefen(d); });
    pruefen(d);
  });
  var uhr = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(uhr);
    uhr = window.setTimeout(function () { Array.prototype.forEach.call(qa2, pruefen); }, 150);
  });
})();
