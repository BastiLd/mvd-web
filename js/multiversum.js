/* ==========================================================================
   Multiversum – eine Karte ohne Rand

   Was auf der Karte liegt:

     - Der Ursprung (0/0): der Spiegel, aus dem MVD kommt.
     - Links davon die Creator.
     - Nach rechts ein Lichtfaden mit allen Einträgen der Geschichte
       (aus js/story-data.js), am Ende „Fortsetzung folgt“.
     - Überall sonst: Welten, Portale, Splitter mit Sätzen aus der
       Geschichte, Funksprüche, Fundstücke, Nebel, selten der Watcher und
       freie Plätze für neue Creator.

   Die Welt ist in Sektoren aufgeteilt. Was in einem Sektor liegt, wird aus
   seinen Koordinaten berechnet (gleiche Koordinaten = gleicher Inhalt). So
   ist die Karte unendlich groß, kostet keinen Speicher und sieht beim
   Zurückkommen wieder genauso aus. Was man schon geöffnet hat, merkt sich
   der Browser – deshalb zählt oben „entdeckt“ mit.

   Bedienung: ziehen/wischen, Mausrad oder zwei Finger zum Zoomen,
   Pfeiltasten/WASD, Enter öffnet, was in der Mitte liegt.
   ========================================================================== */

(function () {
  "use strict";

  var canvas = document.getElementById("mv-canvas");
  if (!canvas || !canvas.getContext) { return; }
  var ctx = canvas.getContext("2d");
  var Art = window.MVDComicArt;
  var STORY = window.MVD_STORY || [];
  if (!Art) { return; }

  var TAU = Math.PI * 2;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var $ = function (id) { return document.getElementById(id); };
  var posEl = $("mv-pos"), foundEl = $("mv-found"), storyEl = $("mv-story"), storyTotalEl = $("mv-story-total");
  var panel = $("mv-panel"), panelBody = $("mv-panel-body"), panelClose = $("mv-panel-close");
  var toastEl = $("mv-toast"), flashEl = $("mv-flash"), helpEl = $("mv-help");

  /* ----------------------------------------------------------------- Helfer */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function pick(r, list) { return list[Math.floor(r() * list.length) % list.length]; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmt(n) { return Math.round(n).toLocaleString("de-DE"); }

  /* ================================================================ INHALTE */

  var SECTOR = 1100;
  var WORLD_SEED = 616;

  var HEROES = ["Iron Man", "Spider-Man", "Black Panther", "Moon Knight", "Deadpool", "Hulk", "Thor",
    "Doctor Strange", "Captain Marvel", "Loki", "Groot", "Rocket", "Ms. Marvel", "Daredevil", "Shuri",
    "Kate Bishop", "Nick Fury", "Wanda", "Vision", "Ant-Man", "Black Widow", "Star-Lord", "Gamora",
    "Wolverine", "Storm", "Silver Surfer", "Howard the Duck", "Squirrel Girl"];

  var TWISTS = ["in Deutschland aufgewachsen wäre", "einen eigenen YouTube-Kanal hätte",
    "den MVD-Discord moderieren würde", "jeden Montag ein News-Video drehen würde",
    "statt eines Anzugs eine Lederhose trüge", "die Avengers in Berlin gegründet hätte",
    "in einer Bäckerei in München arbeiten würde", "vom Watcher als Praktikant eingestellt worden wäre",
    "auf Platin-Trophäen-Jagd wäre", "die Infinity-Steine als Sammelkarten tauschen würde",
    "das eigene Funko Pop sammeln würde", "nur noch in Reimen sprechen könnte",
    "Hamburg regieren würde", "mit der S-Bahn zu jeder Mission fahren müsste",
    "eine Kochshow im Fernsehen hätte", "den Trailer eine Woche zu früh gesehen hätte",
    "einen Zwilling aus Erde-616 treffen würde", "im Spiegel ein anderes Universum sähe",
    "nie wieder einen Cliffhanger ertragen würde", "die Discord-Bots Jarvis und Ultron verwechseln würde",
    "jeden Streit mit Schere-Stein-Papier lösen würde", "die Zeitlinie mit einem USB-Stick reparieren müsste",
    "in einem Schrebergarten wohnen würde", "das Multiversum mit dem Zug bereisen würde",
    "nur nachts Superkräfte hätte", "einen Podcast über Gartenzwerge moderieren würde",
    "jedes Gespräch mit „Was wäre, wenn …?“ beginnen würde", "auf jedem Splitter ein Autogramm geben würde"];

  var FEATURES = ["Nach jedem Kampf gibt es Schnitzel statt Shawarma.", "Alle Portale öffnen sich nur sonntags.",
    "Der Himmel ist dauerhaft lila.", "Die Sonne geht hier im Norden auf.",
    "Jeder Bewohner hat einen eigenen Discord-Server.", "Trailer erscheinen hier eine Woche früher.",
    "Comics sind hier Pflichtlektüre in der Schule.", "Es regnet gelegentlich Glassplitter – ganz ungefährlich.",
    "Hier wurde MVD schon 1939 gegründet.", "Statt Autos fahren alle mit Gleitern.",
    "Alle sprechen nur in Sprechblasen.", "Jeder Tag ist hier der 31. August.",
    "Die Schwerkraft macht montags Pause.", "Es gibt keine Spoiler. Niemand weiß, warum.",
    "Die Bäume wachsen nach unten.", "Hier hat jeder Kater eine Geheimidentität."];

  var NEBULA_A = ["Kristall", "Splitter", "Spiegel", "Funken", "Comic", "Trailer", "Echo", "Schatten", "Glanz", "Zeitlinien", "Lichtjahr"];
  var NEBULA_B = ["nebel", "schleier", "wolke", "strom", "wirbel", "meer", "dunst"];

  var SIGNALS = ["Wir haben auch einen Spiegel. Er ist ebenfalls kaputt.",
    "Hat jemand unseren Watcher gesehen? Zuletzt am Rand des Multiversums beobachtet.",
    "Bitte keine Spoiler senden. Wir sind erst bei Phase 3.",
    "Wir suchen Creator! Bezahlung in Glassplittern.",
    "Grüße an MVD! Euer Lichtfaden ist bis hierher zu sehen.",
    "Kann uns jemand erklären, was „Tag 0“ bedeutet?",
    "Notruf: Unser Spider-Man hat sich im eigenen Netz verfangen.",
    "Wir feiern heute den 31. August. Wie jeden Tag.",
    "Achtung: In diesem Sektor treibt ein Trailer, der noch nicht erschienen ist.",
    "Doomsday-Hype erreicht! Wiederhole: Doomsday-Hype erreicht!",
    "Hier ist alles ruhig. Verdächtig ruhig.",
    "Wer hat das Portal offen gelassen?"];

  var RELICS = ["Ein verbogener Schild-Splitter", "Ein Controller mit Platin-Trophäe",
    "Eine Funko-Pop-Figur ohne Kopf", "Ein Kinoticket für „Doomsday“", "Eine Sammelkarte, die es nie gab",
    "Ein Notizzettel: „Spiegel nicht anfassen!“", "Eine Seite aus dem ersten deutschen Marvel-Heft",
    "Ein Discord-Einladungslink, der nie abläuft", "Ein verirrter Bot namens Jarvis",
    "Ein verirrter Bot namens Ultron", "Ein Countdown, der rückwärts läuft",
    "Eine Tasse mit der Aufschrift „Dann mach es.“", "Eine Sprachnachricht, 126 Minuten lang"];

  var MILESTONES = { 1: "Erste Entdeckung!", 5: "Neugierig geworden", 10: "Multiversums-Reisende*r",
    25: "Fast schon ein Watcher", 50: "Hüter*in der Splitter", 100: "Das Multiversum kennt dich" };

  /* ------------------------------------------------------- feste Objekte */
  var fixed = [];
  fixed.push({ id: "core", type: "core", x: 0, y: 0, r: 120, name: "Marvel Universe DE", sub: "Der Ursprung" });

  var CREATORS = [
    { id: "c-mittelkap7", name: "MittelKap7", role: "CEO & Gründer", x: -470, y: -360, hue: 140, letter: "M",
      handle: "@Kingisda", url: "https://www.youtube.com/@Kingisda",
      bio: "Die Wurzel, aus der alles kommt. MittelKap7 hatte die Idee, Marvel-Creator zusammenzubringen, und hat sie so lange weitergetragen, bis daraus MVD wurde – und sucht jetzt die Leute, die als Nächstes dazugehören." },
    { id: "c-basti", name: "Basti", role: "CEO & COO · Technik", x: -510, y: 380, hue: 212, letter: "B",
      handle: "@LightningDart", url: "https://www.youtube.com/@LightningDart",
      bio: "Die Wurzel, die trägt. Basti baut und pflegt alles Technische – Websites, Discord-Bots, Struktur – und ist bei jeder Entscheidung dabei." },
    { id: "c-montrigor", name: "Montrigor", role: "Der Funke", x: -1010, y: 10, hue: 275, letter: "M",
      img: "assets/images/montrigor-avatar.jpg", handle: "@Montrigor", url: "https://www.youtube.com/@Montrigor",
      bio: "Die Wurzel, an der der Gedanke entstand. In Montrigors Marvel-Community kam zum ersten Mal die Idee auf, dass Creator gemeinsam mehr erreichen. Montrigor gehört nicht zu MVD – aber ohne diese Community gäbe es MVD nicht." }
  ];
  CREATORS.forEach(function (c) {
    c.type = "creator";
    c.r = 64;
    if (c.img) {
      c.image = new Image();
      c.image.src = c.img;
    }
    fixed.push(c);
  });

  var storyNodes = STORY.map(function (s, i) {
    var node = {
      id: s.id, type: "story", index: i, data: s, r: 52,
      x: 760 + i * 640,
      y: Math.round(Math.sin(i * 0.9) * 230 + Math.sin(i * 0.37 + 1) * 120),
      seed: Art.hash(i, 77)
    };
    node.poly = shardPoly(Art.rng(node.seed), 6 + (i % 3));
    return node;
  });
  var lastNode = storyNodes[storyNodes.length - 1];
  var future = { id: "future", type: "future", x: (lastNode ? lastNode.x : 760) + 780, y: 0, r: 70, name: "Fortsetzung folgt" };
  fixed.push(future);

  var anchors = fixed.concat(storyNodes);

  function shardPoly(r, n) {
    var pts = [];
    var off = r() * TAU;
    for (var i = 0; i < n; i++) {
      var a = off + (i / n) * TAU + (r() - 0.5) * (TAU / n) * 0.5;
      var rad = 0.7 + r() * 0.45;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    return pts;
  }

  function blocked(x, y) {
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      if (Math.abs(a.x - x) < 300 && Math.abs(a.y - y) < 300) { return true; }
    }
    return false;
  }

  /* ---------------------------------------------- Sektoren (unendlich) */
  var cache = new Map();

  function sector(sx, sy) {
    var key = sx + ":" + sy;
    var s = cache.get(key);
    if (s) { return s; }
    s = makeSector(sx, sy);
    cache.set(key, s);
    if (cache.size > 900) { cache.delete(cache.keys().next().value); }
    return s;
  }

  function makeSector(sx, sy) {
    var r = Art.rng(Art.hash(sx, sy, WORLD_SEED));
    var objs = [];
    var nearOrigin = Math.abs(sx) <= 1 && Math.abs(sy) <= 1;
    var n = nearOrigin ? (r() < 0.6 ? 1 : 0) : 1 + Math.floor(r() * 3.3);
    for (var i = 0; i < n; i++) {
      var x = (sx + 0.08 + r() * 0.84) * SECTOR;
      var y = (sy + 0.08 + r() * 0.84) * SECTOR;
      var roll = r();
      var seed = Art.hash(sx, sy, i, 99);
      if (blocked(x, y)) { continue; }
      var o = { id: "s:" + sx + ":" + sy + ":" + i, x: x, y: y, seed: seed, sx: sx, sy: sy };
      var rr = Art.rng(seed);
      if (roll < 0.36) {
        o.type = "world"; o.r = 40 + rr() * 50; o.hue = Math.floor(rr() * 360);
        o.ring = rr() < 0.4; o.tilt = (rr() - 0.5) * 0.9; o.moon = rr() < 0.55; o.moonSpeed = 0.2 + rr() * 0.5;
        var num = 100 + (seed % 99900);
        if (seed % 613 === 0) { num = 616; }
        o.name = "Erde-" + num;
      } else if (roll < 0.56) {
        o.type = "shard"; o.r = 34 + rr() * 16; o.hue = 195 + rr() * 30;
        o.pieces = [];
        for (var k = 0; k < 3 + Math.floor(rr() * 3); k++) {
          o.pieces.push({ a: rr() * TAU, d: 0.3 + rr() * 0.7, s: 0.35 + rr() * 0.45, spin: (rr() - 0.5) * 0.8, poly: shardPoly(rr, 3 + Math.floor(rr() * 2)) });
        }
        o.entry = STORY.length ? Math.floor(rr() * STORY.length) : -1;
        o.name = "Splitter der Geschichte";
      } else if (roll < 0.66) {
        o.type = "portal"; o.r = 52 + rr() * 22; o.hue = 20 + rr() * 30;
        o.target = { x: Math.round((rr() < 0.5 ? -1 : 1) * (20000 + rr() * 140000)), y: Math.round((rr() < 0.5 ? -1 : 1) * (20000 + rr() * 140000)) };
        o.name = "Portal nach Erde-" + (100 + (Art.hash(seed, 5) % 99900));
      } else if (roll < 0.78) {
        o.type = "nebula"; o.r = 150 + rr() * 130; o.hue = Math.floor(rr() * 360);
        o.blobs = [];
        for (var b = 0; b < 4; b++) { o.blobs.push({ x: (rr() - 0.5) * 1.1, y: (rr() - 0.5) * 0.8, s: 0.45 + rr() * 0.55, h: o.hue + (rr() - 0.5) * 60 }); }
        o.name = pick(rr, NEBULA_A) + pick(rr, NEBULA_B);
      } else if (roll < 0.88) {
        o.type = "signal"; o.r = 30; o.hue = 160 + rr() * 40;
        o.name = "Funkspruch von Erde-" + (100 + (Art.hash(seed, 9) % 99900));
      } else if (roll < 0.94) {
        o.type = "relic"; o.r = 26; o.hue = 42;
        o.name = "Fundstück";
      } else if (roll < 0.975) {
        o.type = "join"; o.r = 52; o.hue = 0;
        o.name = "Dein Universum?";
      } else {
        o.type = "watcher"; o.r = 74; o.hue = 220;
        o.name = "Der Watcher";
      }
      objs.push(o);
    }
    var neb = null;
    if (r() < 0.55) {
      neb = { x: (sx + r()) * SECTOR, y: (sy + r()) * SECTOR, r: 420 + r() * 700, hue: Math.floor(r() * 360), a: 0.05 + r() * 0.07 };
    }
    return { objs: objs, neb: neb };
  }

  /* ================================================================ KAMERA */
  var W = 0, H = 0, DPR = 1;
  var cam = { x: -120, y: 0, z: 0.85 };
  var vel = { x: 0, y: 0 };
  var fly = null;
  var MIN_Z = 0.28, MAX_Z = 2.4;
  var time = 0;
  var pointer = { x: -9999, y: -9999, inside: false };
  var hover = null;
  var visibleObjs = [];
  var keys = {};
  var comets = [];
  var nextComet = 2;
  var warpFx = 0;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
  }

  function toScreen(x, y) { return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; }
  function toWorld(px, py) { return [(px - W / 2) / cam.z + cam.x, (py - H / 2) / cam.z + cam.y]; }

  function zoomAt(px, py, factor) {
    var before = toWorld(px, py);
    cam.z = clamp(cam.z * factor, MIN_Z, MAX_Z);
    var after = toWorld(px, py);
    cam.x += before[0] - after[0];
    cam.y += before[1] - after[1];
  }

  function flyTo(x, y, z, dur, then) {
    fly = { fx: cam.x, fy: cam.y, fz: cam.z, tx: x, ty: y, tz: clamp(z || cam.z, MIN_Z, MAX_Z), t: 0,
      dur: reduced ? 0.01 : (dur || 1.1), then: then };
    vel.x = vel.y = 0;
  }

  function warpTo(x, y) {
    closePanel();
    warpFx = 1;
    if (flashEl && !reduced) {
      flashEl.style.transition = "none";
      flashEl.style.opacity = "0.9";
      void flashEl.offsetWidth;
      flashEl.style.transition = "opacity 0.9s ease";
      flashEl.style.opacity = "0";
    }
    cam.x = x;
    cam.y = y;
    cam.z = 0.8;
    vel.x = vel.y = 0;
    fly = null;
  }

  /* ========================================================== ENTDECKUNGEN */
  var STORE = "mvd-multiversum-v1";
  var found = new Set();
  try { (JSON.parse(localStorage.getItem(STORE)) || []).forEach(function (id) { found.add(id); }); } catch (e) { /* leer */ }

  function storyFound() {
    var n = 0;
    storyNodes.forEach(function (s) { if (found.has(s.id)) { n++; } });
    return n;
  }

  function updateCounters() {
    if (foundEl) { foundEl.textContent = found.size; }
    if (storyEl) { storyEl.textContent = storyFound(); }
    if (storyTotalEl) { storyTotalEl.textContent = storyNodes.length; }
  }

  function discover(o) {
    if (found.has(o.id)) { return; }
    found.add(o.id);
    try { localStorage.setItem(STORE, JSON.stringify(Array.from(found))); } catch (e) { /* voll oder gesperrt */ }
    updateCounters();
    if (MILESTONES[found.size]) {
      toast(MILESTONES[found.size] + " · " + found.size + " entdeckt");
    } else if (o.type === "story" && storyFound() === storyNodes.length) {
      toast("Die ganze Geschichte gesammelt!");
    }
  }

  var toastTimer = 0;
  function toast(msg) {
    if (!toastEl) { return; }
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove("is-on"); }, 2800);
  }

  /* ========================================================== DETAILFENSTER */
  var openObj = null;
  var lastFocus = null;

  function sentences(text) {
    return (text.match(/[^.!?]+[.!?]+["“”]*/g) || [text]).map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 30 && s.length < 260; });
  }

  function distanceLy(o) { return Math.hypot(o.x, o.y) / 10; }

  function panelHtml(o) {
    var r = Art.rng(o.seed || Art.hash(7, o.x | 0, o.y | 0));
    var h = "";
    switch (o.type) {
      case "core":
        h += '<p class="mv-panel__kicker">Der Ursprung</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">Marvel Universe DE</h2>';
        h += '<div class="mv-panel__text"><p>Ein Spiegel, viele Welten. MVD verbindet deutsche Marvel-Creator – ' +
             'jede und jeder behält den eigenen Kanal, zusammen wird alles größer.</p>' +
             '<p>Nach rechts läuft der Lichtfaden mit der ganzen Geschichte. Links warten die Creator. ' +
             'Und überall sonst: Welten, die noch niemand gesehen hat.</p></div>';
        h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="story0">Geschichte entlangfliegen</button>' +
             '<a class="btn btn--ghost" href="geschichte-v2.html#zeitleiste">Als Text lesen</a></p>';
        break;

      case "creator":
        h += '<p class="mv-panel__kicker">' + esc(o.role) + "</p>";
        if (o.img) { h += '<img class="mv-panel__avatar" src="' + esc(o.img) + '" alt="Kanalbild von ' + esc(o.name) + '" width="96" height="96">'; }
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(o.name) + "</h2>";
        h += '<div class="mv-panel__text"><p>' + esc(o.bio) + "</p></div>";
        h += '<p class="mv-panel__actions"><a class="btn btn--red" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.handle) + " auf YouTube</a></p>";
        break;

      case "story":
        h += '<p class="mv-panel__kicker">' + esc(o.data.dateLabel) + " · " + (o.index + 1) + " / " + storyNodes.length + "</p>";
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(o.data.title) + "</h2>";
        h += '<div class="mv-panel__text">' + o.data.html + "</div>";
        h += '<p class="mv-panel__actions">' +
             (o.index > 0 ? '<button class="btn btn--ghost" type="button" data-go="prev">◀ Früher</button>' : "") +
             (o.index < storyNodes.length - 1 ? '<button class="btn btn--red" type="button" data-go="next">Später ▶</button>' : "") +
             '<a class="btn btn--ghost" href="geschichte-v2.html#' + esc(o.id) + '">Auf der Geschichte-Seite</a></p>';
        break;

      case "future":
        h += '<p class="mv-panel__kicker">Hier endet der Faden – vorerst</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">Fortsetzung folgt</h2>';
        h += '<div class="mv-panel__text"><p>Die nächsten Kapitel werden gerade geschrieben. Jeder Creator, der dazukommt, ' +
             'verlängert den Faden ein Stück.</p></div>';
        h += '<p class="mv-panel__actions"><a class="btn btn--red" href="creator-v2.html">Für Creator</a>' +
             '<button class="btn btn--ghost" type="button" data-go="home">Zurück zum Ursprung</button></p>';
        break;

      case "world":
        var hero = pick(r, HEROES), twist = pick(r, TWISTS), feature = pick(r, FEATURES);
        h += '<p class="mv-panel__kicker">Eine andere Realität</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(o.name) + "</h2>";
        h += '<canvas class="mv-panel__art" data-art="' + o.seed + '" width="480" height="480" aria-hidden="true"></canvas>';
        h += '<div class="mv-panel__text"><p><strong>Was wäre, wenn ' + esc(hero) + " " + esc(twist) + "?</strong></p>" +
             "<p>" + esc(feature) + "</p></div>";
        h += '<dl class="mv-panel__stats">' +
             "<dt>Bewohner</dt><dd>" + (1 + Math.floor(r() * 14)) + "," + Math.floor(r() * 10) + " Mrd.</dd>" +
             "<dt>Stabilität</dt><dd>" + (40 + Math.floor(r() * 60)) + " %</dd>" +
             "<dt>Entfernung</dt><dd>" + fmt(distanceLy(o)) + " Lichtjahre vom Ursprung</dd></dl>";
        if (o.name === "Erde-616") { h += '<p class="mv-panel__note">Moment … Erde-616? Die Hauptrealität! Du hast sie gefunden.</p>'; }
        break;

      case "shard":
        var e = STORY[o.entry];
        h += '<p class="mv-panel__kicker">Splitter der Geschichte</p>';
        if (e) {
          var pool = sentences(e.teaser + " " + (e.summary || ""));
          var quote = pool.length ? pool[Math.floor(r() * pool.length)] : e.title;
          h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(e.dateLabel) + "</h2>";
          h += '<blockquote class="mv-panel__quote">' + esc(quote) + "</blockquote>";
          h += '<div class="mv-panel__text"><p>Aus dem Eintrag „' + esc(e.title) + "“.</p></div>";
          h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="entry:' + o.entry + '">Zum Eintrag fliegen</button>' +
               '<a class="btn btn--ghost" href="geschichte-v2.html#' + esc(e.id) + '">Ganzen Eintrag lesen</a></p>';
        } else {
          h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">Ein leerer Splitter</h2>';
        }
        break;

      case "portal":
        h += '<p class="mv-panel__kicker">Portal</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(o.name) + "</h2>";
        h += '<div class="mv-panel__text"><p>Dahinter liegt eine Gegend, ' + fmt(Math.hypot(o.target.x - o.x, o.target.y - o.y) / 10) +
             " Lichtjahre entfernt. Was dort wartet, weiß niemand – auch dieses Portal nicht.</p></div>";
        h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="portal">Durchreisen</button></p>';
        break;

      case "nebula":
        h += '<p class="mv-panel__kicker">Nebel</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(o.name) + "</h2>";
        h += '<div class="mv-panel__text"><p>' + esc(pick(r, ["Hier entstehen neue Welten. Ganz langsam.",
             "Wer lange genug hineinschaut, sieht Comic-Panels.", "Es riecht nach frisch gedrucktem Papier.",
             "Angeblich treiben hier die Splitter alter Trailer.", "Ein guter Ort zum Nachdenken."])) + "</p></div>";
        break;

      case "signal":
        h += '<p class="mv-panel__kicker">Funkspruch empfangen</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(o.name) + "</h2>";
        h += '<blockquote class="mv-panel__quote">' + esc(pick(r, SIGNALS)) + "</blockquote>";
        break;

      case "relic":
        h += '<p class="mv-panel__kicker">Fundstück</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(pick(r, RELICS)) + "</h2>";
        h += '<div class="mv-panel__text"><p>Treibt hier seit ' + (2 + Math.floor(r() * 900)) + " Jahren. Niemand weiß, wem es gehört.</p></div>";
        break;

      case "join":
        h += '<p class="mv-panel__kicker">Freier Platz</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">Dein Universum?</h2>';
        h += '<div class="mv-panel__text"><p>Du machst selbst Marvel-Content? Hier ist noch Platz für deinen Splitter – ' +
             "dein Kanal bleibt deiner, zusammen wird alles größer.</p></div>";
        h += '<p class="mv-panel__actions"><a class="btn btn--red" href="creator-v2.html">So funktioniert es</a></p>';
        break;

      case "watcher":
        h += '<p class="mv-panel__kicker">Selten gesehen</p>';
        h += '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">Der Watcher</h2>';
        h += '<div class="mv-panel__text"><p>Du wurdest beobachtet. Bisher hast du ' + found.size +
             " Dinge entdeckt – und " + storyFound() + " von " + storyNodes.length + " Einträgen der Geschichte gefunden.</p>" +
             "<p>Der Watcher greift nie ein. Aber er notiert alles.</p></div>";
        break;
    }
    return h;
  }

  function openPanel(o) {
    if (!panel || !panelBody) { return; }
    if (!panel.hidden && openObj === o) { return; }
    openObj = o;
    if (panel.hidden) { lastFocus = document.activeElement; }
    panelBody.innerHTML = panelHtml(o);
    panelBody.scrollTop = 0;
    panel.hidden = false;
    var art = panelBody.querySelector("canvas[data-art]");
    if (art) {
      var actx = art.getContext("2d");
      Art.paint(actx, 0, 0, art.width, Art.rng(Number(art.getAttribute("data-art")) >>> 0));
    }
    var title = $("mv-panel-title");
    if (title) { title.focus({ preventScroll: true }); }
    discover(o);
  }

  function closePanel() {
    if (!panel || panel.hidden) { return; }
    panel.hidden = true;
    openObj = null;
    if (lastFocus && lastFocus.focus) { lastFocus.focus({ preventScroll: true }); }
    else { canvas.focus({ preventScroll: true }); }
  }

  if (panelClose) { panelClose.addEventListener("click", closePanel); }

  if (panelBody) {
    panelBody.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-go]");
      if (!btn) { return; }
      var go = btn.getAttribute("data-go");
      if (go === "home") { goHome(); }
      else if (go === "story0") { goStory(0); }
      else if (go === "prev" && openObj) { goStory(openObj.index - 1); }
      else if (go === "next" && openObj) { goStory(openObj.index + 1); }
      else if (go === "portal" && openObj) { var t = openObj.target; warpTo(t.x, t.y); toast("Willkommen in einer neuen Gegend"); }
      else if (go.indexOf("entry:") === 0) { goStory(Number(go.slice(6))); }
    });
  }

  /* ================================================================ REISEN */
  function goHome() {
    closePanel();
    var z = clamp(Math.min(W / 2200, H / 1250), 0.42, 0.9);
    if (Math.hypot(cam.x, cam.y) > 40000) { warpTo(-200, 0); cam.z = z; return; }
    flyTo(-200, 0, z, 1.4);
  }

  function goStory(i) {
    if (!storyNodes.length) { return; }
    i = clamp(i, 0, storyNodes.length - 1);
    var n = storyNodes[i];
    var far = Math.hypot(n.x - cam.x, n.y - cam.y) > 40000;
    if (far) { warpTo(n.x, n.y); openPanel(n); return; }
    flyTo(n.x + (W > 700 ? 160 / Math.max(cam.z, 0.9) : 0), n.y + (W > 700 ? 0 : 120), Math.max(cam.z, 0.9), 1.1, function () { openPanel(n); });
  }

  function currentStoryIndex() {
    if (!storyNodes.length) { return -1; }
    var best = -1, bestD = Infinity;
    storyNodes.forEach(function (n, i) {
      var d = Math.hypot(n.x - cam.x, (n.y - cam.y) * 2);
      if (d < bestD) { bestD = d; best = i; }
    });
    return bestD < 2600 ? best : -1;
  }

  function step(dir) {
    if (openObj && openObj.type === "story") { goStory(openObj.index + dir); return; }
    var i = currentStoryIndex();
    if (i < 0) { goStory(dir > 0 ? 0 : storyNodes.length - 1); return; }
    var n = storyNodes[i];
    var ahead = dir > 0 ? n.x > cam.x + 40 : n.x < cam.x - 40;
    goStory(ahead ? i : i + dir);
  }

  function randomJump() {
    var a = Math.random() * TAU, d = 30000 + Math.random() * 250000;
    warpTo(Math.cos(a) * d, Math.sin(a) * d);
    toast("Zufallssprung · " + fmt(d / 10) + " Lichtjahre weit");
  }

  ["mv-prev", "mv-next", "mv-home", "mv-jump", "mv-zoom-in", "mv-zoom-out"].forEach(function (id) {
    var el = $(id);
    if (!el) { return; }
    el.addEventListener("click", function () {
      hideHelp();
      if (id === "mv-prev") { step(-1); }
      else if (id === "mv-next") { step(1); }
      else if (id === "mv-home") { goHome(); }
      else if (id === "mv-jump") { randomJump(); }
      else if (id === "mv-zoom-in") { zoomAt(W / 2, H / 2, 1.3); }
      else { zoomAt(W / 2, H / 2, 1 / 1.3); }
    });
  });

  var helpGone = false;
  function hideHelp() {
    if (helpGone || !helpEl) { return; }
    helpGone = true;
    window.setTimeout(function () { helpEl.classList.add("is-gone"); }, 1500);
  }

  /* ============================================================= ZEICHNEN */
  function glow(x, y, r, color, alpha) {
    if (r <= 0) { return; }
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  function hsl(h, s, l, a) { return "hsla(" + Math.round(h) + "," + s + "%," + l + "%," + (a === undefined ? 1 : a) + ")"; }

  function label(text, x, y, size, color, family, weight) {
    ctx.font = (weight ? weight + " " : "") + Math.round(size) + "px " + (family || "Bangers, Impact, sans-serif");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var w = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(3,4,11,0.62)";
    var ph = size * 0.45;
    roundRect(x - w / 2 - ph, y - size * 0.72, w + ph * 2, size * 1.44, size * 0.5);
    ctx.fill();
    ctx.fillStyle = color || "#fff";
    ctx.fillText(text, x, y + size * 0.04);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function polyPath(poly, x, y, s, rot) {
    var c = Math.cos(rot || 0), sn = Math.sin(rot || 0);
    ctx.beginPath();
    for (var i = 0; i < poly.length; i++) {
      var px = poly[i][0] * s, py = poly[i][1] * s;
      var rx = x + px * c - py * sn, ry = y + px * sn + py * c;
      if (i === 0) { ctx.moveTo(rx, ry); } else { ctx.lineTo(rx, ry); }
    }
    ctx.closePath();
  }

  function sparkle(x, y, size, phase) {
    var a = 0.45 + 0.55 * Math.abs(Math.sin(time * 2.2 + phase));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * 0.25, y - size * 0.25);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size * 0.25, y + size * 0.25);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * 0.25, y + size * 0.25);
    ctx.lineTo(x - size, y);
    ctx.lineTo(x - size * 0.25, y - size * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* Sterne in drei Ebenen, die verschieden schnell mitwandern (Tiefe) */
  var STAR_LAYERS = [
    { f: 0.12, cell: 140, n: 2, size: 1, a: 0.5, seed: 11 },
    { f: 0.3, cell: 190, n: 2, size: 1.4, a: 0.65, seed: 23 },
    { f: 0.6, cell: 260, n: 1, size: 2, a: 0.85, seed: 37 }
  ];

  function drawStars() {
    STAR_LAYERS.forEach(function (L) {
      var z = Math.pow(cam.z, 0.35);
      var ox = cam.x * L.f * z, oy = cam.y * L.f * z;
      var cell = L.cell;
      var x0 = Math.floor((ox - W / 2) / cell) - 1, x1 = Math.floor((ox + W / 2) / cell) + 1;
      var y0 = Math.floor((oy - H / 2) / cell) - 1, y1 = Math.floor((oy + H / 2) / cell) + 1;
      for (var cx = x0; cx <= x1; cx++) {
        for (var cy = y0; cy <= y1; cy++) {
          var r = Art.rng(Art.hash(cx, cy, L.seed));
          for (var k = 0; k < L.n; k++) {
            var sx = cx * cell + r() * cell - ox + W / 2;
            var sy = cy * cell + r() * cell - oy + H / 2;
            var b = r();
            var tw = 0.65 + 0.35 * Math.sin(time * (0.6 + b * 2) + b * 40);
            ctx.globalAlpha = L.a * tw * (0.4 + b * 0.6);
            ctx.fillStyle = b > 0.93 ? "#fde68a" : (b > 0.75 ? "#bae6fd" : "#ffffff");
            var s = L.size * (b > 0.9 ? 1.8 : 1);
            ctx.fillRect(sx, sy, s, s);
          }
        }
      }
    });
    ctx.globalAlpha = 1;
  }

  function drawStrand() {
    if (!storyNodes.length) { return; }
    var pts = [[0, 0]].concat(storyNodes.map(function (n) { return [n.x, n.y]; }), [[future.x, future.y]]);
    var sp = pts.map(function (p) { return toScreen(p[0], p[1]); });
    if (sp[sp.length - 1][0] < -200 || sp[0][0] > W + 200) { return; }
    function trace() {
      ctx.beginPath();
      ctx.moveTo(sp[0][0], sp[0][1]);
      for (var i = 1; i < sp.length - 1; i++) {
        var mx = (sp[i][0] + sp[i + 1][0]) / 2, my = (sp[i][1] + sp[i + 1][1]) / 2;
        ctx.quadraticCurveTo(sp[i][0], sp[i][1], mx, my);
      }
      ctx.lineTo(sp[sp.length - 1][0], sp[sp.length - 1][1]);
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    trace();
    ctx.strokeStyle = "rgba(125,211,252,0.1)";
    ctx.lineWidth = Math.max(6, 26 * cam.z);
    ctx.stroke();
    ctx.strokeStyle = "rgba(186,230,253,0.35)";
    ctx.lineWidth = Math.max(1, 2 * cam.z);
    ctx.stroke();
    if (!reduced) {
      ctx.setLineDash([3, 18]);
      ctx.lineDashOffset = -time * 46;
      ctx.strokeStyle = "rgba(240,249,255,0.9)";
      ctx.lineWidth = Math.max(1.5, 3 * cam.z);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawNebulaBg(n) {
    var p = toScreen(n.x, n.y);
    var r = n.r * cam.z;
    if (p[0] + r < 0 || p[0] - r > W || p[1] + r < 0 || p[1] - r > H) { return; }
    ctx.globalCompositeOperation = "lighter";
    glow(p[0], p[1], r, hsl(n.hue, 80, 45, 1), n.a);
    ctx.globalCompositeOperation = "source-over";
  }

  var DRAW = {
    core: function (o, x, y, R) {
      glow(x, y, R * 3.4, "rgba(37,99,235,1)", 0.32);
      glow(x, y, R * 1.8, "rgba(226,35,26,1)", 0.22);
      for (var k = 0; k < 12; k++) {
        var a = time * 0.15 + (k / 12) * TAU;
        var d = R * (1.28 + Math.sin(time * 0.8 + k) * 0.06);
        polyPath([[0, -1], [0.55, 0.6], [-0.6, 0.45]], x + Math.cos(a) * d, y + Math.sin(a) * d, R * 0.16, a + time * 0.4);
        ctx.fillStyle = k % 3 === 0 ? "rgba(251,191,36,0.85)" : "rgba(186,230,253,0.75)";
        ctx.fill();
      }
      var g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R * 0.85);
      g.addColorStop(0, "#2a3f8f");
      g.addColorStop(1, "#05060c");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R * 0.85, 0, TAU);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, R * 0.03);
      ctx.strokeStyle = "rgba(125,211,252,0.9)";
      ctx.stroke();
      var fs = R * 0.36;
      ctx.font = Math.round(fs) + "px Anton, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var w = ctx.measureText("MVD").width;
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1, 0, -0.07, 1, 0, 0);
      ctx.fillStyle = "#e2231a";
      ctx.fillRect(-w / 2 - fs * 0.25, -fs * 0.62, w + fs * 0.5, fs * 1.22);
      ctx.restore();
      ctx.fillStyle = "#fff";
      ctx.fillText("MVD", x, y + fs * 0.04);
    },

    creator: function (o, x, y, R) {
      glow(x, y, R * 2.6, hsl(o.hue, 90, 60, 1), 0.32);
      ctx.save();
      ctx.setLineDash([R * 0.18, R * 0.12]);
      ctx.lineDashOffset = -time * 12;
      ctx.strokeStyle = hsl(o.hue, 90, 70, 0.75);
      ctx.lineWidth = Math.max(1, R * 0.05);
      ctx.beginPath();
      ctx.arc(x, y, R * 1.3, 0, TAU);
      ctx.stroke();
      ctx.restore();
      var a = time * 0.6 + o.hue;
      ctx.fillStyle = hsl(o.hue, 95, 75, 1);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * R * 1.3, y + Math.sin(a) * R * 1.3, Math.max(2, R * 0.08), 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.clip();
      if (o.image && o.image.complete && o.image.naturalWidth) {
        ctx.drawImage(o.image, x - R, y - R, R * 2, R * 2);
      } else {
        var g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
        g.addColorStop(0, hsl(o.hue, 80, 60, 1));
        g.addColorStop(1, hsl(o.hue, 70, 18, 1));
        ctx.fillStyle = g;
        ctx.fillRect(x - R, y - R, R * 2, R * 2);
        ctx.font = Math.round(R * 1.1) + "px Bangers, Impact, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText(o.letter, x, y + R * 0.06);
      }
      ctx.restore();
      ctx.lineWidth = Math.max(1.5, R * 0.06);
      ctx.strokeStyle = hsl(o.hue, 90, 72, 1);
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.stroke();
      label(o.name, x, y + R * 1.75, Math.max(13, R * 0.42), "#fff");
      if (cam.z > 0.5) { label(o.role, x, y + R * 1.75 + Math.max(13, R * 0.42) * 1.35, Math.max(10, R * 0.24), hsl(o.hue, 90, 80, 1), "Barlow, sans-serif", 600); }
    },

    story: function (o, x, y, R, isHover, isNew) {
      var pulse = isNew ? 0.5 + 0.5 * Math.sin(time * 2.4 + o.index) : 0;
      glow(x, y, R * (2.2 + pulse * 0.5), "rgba(56,189,248,1)", 0.25 + pulse * 0.15);
      polyPath(o.poly, x, y, R, Math.sin(time * 0.3 + o.index) * 0.12);
      var g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
      g.addColorStop(0, "rgba(186,230,253,0.55)");
      g.addColorStop(0.5, "rgba(37,99,235,0.35)");
      g.addColorStop(1, "rgba(226,35,26,0.35)");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = isHover ? 3 : 1.8;
      ctx.strokeStyle = isHover ? "#fff" : "rgba(224,242,254,0.95)";
      ctx.stroke();
      var d = o.data.date.split("-");
      ctx.font = Math.round(Math.max(11, R * 0.42)) + "px Bangers, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(2, R * 0.08);
      ctx.strokeStyle = "rgba(3,4,11,0.85)";
      ctx.strokeText(d[2] + "." + d[1] + ".", x, y + R * 0.03);
      ctx.fillStyle = "#fff";
      ctx.fillText(d[2] + "." + d[1] + ".", x, y + R * 0.03);
      if (cam.z > 0.62 || isHover) {
        var t = o.data.title.length > 46 ? o.data.title.slice(0, 44) + " …" : o.data.title;
        label(t, x, y - R * 1.55, Math.max(12, Math.min(20, R * 0.32)), "#fde68a", "Barlow, sans-serif", 700);
      }
    },

    future: function (o, x, y, R) {
      glow(x, y, R * 2.6, "rgba(251,191,36,1)", 0.18);
      ctx.save();
      ctx.setLineDash([R * 0.2, R * 0.16]);
      ctx.lineDashOffset = time * 10;
      ctx.lineWidth = Math.max(1.5, R * 0.05);
      ctx.strokeStyle = "rgba(251,191,36,0.85)";
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.font = Math.round(R * 0.9) + "px Bangers, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("?", x, y + R * 0.05);
      label("Fortsetzung folgt", x, y + R * 1.6, Math.max(13, R * 0.32), "#fde68a");
    },

    world: function (o, x, y, R, isHover, isNew, lod) {
      if (!lod) { glow(x, y, R * 1.9, hsl(o.hue, 85, 60, 1), 0.28); }
      function ring(front) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(o.tilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.75, R * 0.45, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.strokeStyle = hsl(o.hue + 40, 80, 72, 0.8);
        ctx.lineWidth = Math.max(1.5, R * 0.12);
        ctx.stroke();
        ctx.restore();
      }
      if (o.ring) { ring(false); }
      if (lod) {
        ctx.fillStyle = hsl(o.hue, 70, 50, 1);
        ctx.beginPath();
        ctx.arc(x, y, R, 0, TAU);
        ctx.fill();
      } else {
        var g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.1, x, y, R);
        g.addColorStop(0, hsl(o.hue, 85, 78, 1));
        g.addColorStop(0.45, hsl(o.hue, 70, 48, 1));
        g.addColorStop(1, hsl(o.hue, 70, 12, 1));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, R, 0, TAU);
        ctx.fill();
      }
      if (o.ring) { ring(true); }
      if (o.moon) {
        var a = time * o.moonSpeed + o.seed;
        ctx.fillStyle = hsl(o.hue + 180, 30, 80, 1);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * R * 1.6, y + Math.sin(a) * R * 0.7, Math.max(1.5, R * 0.14), 0, TAU);
        ctx.fill();
      }
      if (isHover || cam.z > 0.75) { label(o.name, x, y + R + 18, 14, o.name === "Erde-616" ? "#fde68a" : "#fff"); }
    },

    shard: function (o, x, y, R, isHover) {
      if (!isHover) { glow(x, y, R * 1.8, "rgba(125,211,252,1)", 0.18); }
      o.pieces.forEach(function (p, i) {
        var a = p.a + time * 0.15 * (i % 2 ? 1 : -1);
        var px = x + Math.cos(a) * p.d * R, py = y + Math.sin(a) * p.d * R;
        polyPath(p.poly, px, py, R * p.s, p.a + time * p.spin);
        var glint = Math.pow(Math.max(0, Math.sin(time * 1.3 + i * 2 + o.seed)), 12);
        ctx.fillStyle = "rgba(186,230,253," + (0.3 + glint * 0.6).toFixed(2) + ")";
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(240,249,255,0.9)";
        ctx.stroke();
      });
      if (isHover) { label("Splitter der Geschichte", x, y + R * 1.5, 14, "#bae6fd"); }
    },

    portal: function (o, x, y, R, isHover, isNew, lod) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, "rgba(10,6,30,1)");
      g.addColorStop(0.7, hsl(o.hue + 220, 70, 25, 0.9));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.lineCap = "round";
      for (var k = 0; k < 3; k++) {
        ctx.setLineDash([R * (0.08 + k * 0.05), R * (0.05 + k * 0.03)]);
        ctx.lineDashOffset = time * (k % 2 ? -30 : 40) * (1 + k * 0.3);
        ctx.strokeStyle = k === 1 ? "rgba(253,224,71,0.9)" : "rgba(251,146,60,0.9)";
        ctx.lineWidth = Math.max(1.2, R * (0.05 + k * 0.02));
        ctx.beginPath();
        ctx.arc(x, y, R * (0.88 + k * 0.08), 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      if (!lod) {
        for (var s = 0; s < 10; s++) {
          var a = time * 1.4 + s * 0.63 + o.seed;
          var d = R * (1.05 + 0.2 * Math.sin(time * 3 + s));
          ctx.fillStyle = "rgba(253,224,71,0.9)";
          ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 2);
        }
      }
      if (isHover || cam.z > 0.75) { label("Portal", x, y + R * 1.35, 14, "#fdba74"); }
    },

    nebula: function (o, x, y, R, isHover) {
      ctx.globalCompositeOperation = "lighter";
      o.blobs.forEach(function (b) {
        glow(x + b.x * R, y + b.y * R, R * b.s, hsl(b.h, 85, 55, 1), 0.16);
      });
      ctx.globalCompositeOperation = "source-over";
      if (isHover || cam.z > 0.9) { label(o.name, x, y, 15, hsl(o.hue, 90, 82, 1)); }
    },

    signal: function (o, x, y, R, isHover) {
      for (var k = 0; k < 3; k++) {
        var f = (time * 0.5 + k / 3) % 1;
        ctx.strokeStyle = hsl(o.hue, 90, 65, 1 - f);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, R * (0.3 + f * 1.8), 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = hsl(o.hue, 95, 70, 1);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(3, R * 0.22), 0, TAU);
      ctx.fill();
      if (isHover) { label("Funkspruch", x, y + R * 1.9, 14, hsl(o.hue, 90, 80, 1)); }
    },

    relic: function (o, x, y, R, isHover) {
      glow(x, y, R * 2.2, "rgba(251,191,36,1)", 0.3);
      polyPath([[0, -1], [0.7, 0], [0, 1], [-0.7, 0]], x, y, R * 0.8, time * 0.8 + o.seed);
      ctx.fillStyle = "rgba(253,230,138,0.95)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      if (isHover) { label("Fundstück", x, y + R * 1.8, 14, "#fde68a"); }
    },

    join: function (o, x, y, R, isHover) {
      glow(x, y, R * 2, "rgba(226,35,26,1)", 0.22);
      ctx.save();
      ctx.setLineDash([R * 0.15, R * 0.12]);
      ctx.lineDashOffset = time * 14;
      ctx.lineWidth = Math.max(1.5, R * 0.06);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = Math.max(2, R * 0.1);
      ctx.beginPath();
      ctx.moveTo(x - R * 0.35, y);
      ctx.lineTo(x + R * 0.35, y);
      ctx.moveTo(x, y - R * 0.35);
      ctx.lineTo(x, y + R * 0.35);
      ctx.stroke();
      if (isHover || cam.z > 0.45) { label("Dein Universum?", x, y + R * 1.45, 14, "#fff"); }
    },

    watcher: function (o, x, y, R) {
      glow(x, y, R * 2.4, "rgba(96,165,250,1)", 0.3);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - R, y);
      ctx.quadraticCurveTo(x, y - R * 0.9, x + R, y);
      ctx.quadraticCurveTo(x, y + R * 0.9, x - R, y);
      ctx.closePath();
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
      ctx.clip();
      // Die Pupille schaut dir hinterher
      var dx = pointer.inside ? pointer.x - x : Math.sin(time * 0.5) * 60;
      var dy = pointer.inside ? pointer.y - y : 0;
      var dl = Math.hypot(dx, dy) || 1;
      var off = Math.min(R * 0.42, dl * 0.2);
      var ix = x + (dx / dl) * off, iy = y + (dy / dl) * off * 0.6;
      var g = ctx.createRadialGradient(ix, iy, 0, ix, iy, R * 0.42);
      g.addColorStop(0, "#93c5fd");
      g.addColorStop(0.7, "#1d4ed8");
      g.addColorStop(1, "#05060c");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ix, iy, R * 0.42, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#05060c";
      ctx.beginPath();
      ctx.arc(ix, iy, R * 0.16, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = Math.max(2, R * 0.06);
      ctx.strokeStyle = "#05060c";
      ctx.beginPath();
      ctx.moveTo(x - R, y);
      ctx.quadraticCurveTo(x, y - R * 0.9, x + R, y);
      ctx.quadraticCurveTo(x, y + R * 0.9, x - R, y);
      ctx.stroke();
      label("Der Watcher", x, y + R * 1.05, 15, "#bfdbfe");
    }
  };

  function hitRadius(o) {
    if (o.type === "nebula") { return o.r * 0.45; }
    if (o.type === "creator" || o.type === "core") { return o.r * 1.2; }
    return o.r * 1.15;
  }

  function drawComets(dt) {
    nextComet -= dt;
    if (nextComet <= 0 && !reduced) {
      nextComet = 3 + Math.random() * 6;
      var a = Math.random() * TAU, span = Math.max(W, H) / cam.z;
      var sx = cam.x + Math.cos(a) * span * 0.7, sy = cam.y + Math.sin(a) * span * 0.7;
      var tx = cam.x + (Math.random() - 0.5) * span * 0.5, ty = cam.y + (Math.random() - 0.5) * span * 0.5;
      var d = Math.hypot(tx - sx, ty - sy) || 1, sp = (500 + Math.random() * 700) / Math.max(0.4, cam.z);
      comets.push({ x: sx, y: sy, vx: ((tx - sx) / d) * sp, vy: ((ty - sy) / d) * sp, life: 0, hue: Math.random() < 0.7 ? 200 : 35 });
    }
    for (var i = comets.length - 1; i >= 0; i--) {
      var c = comets[i];
      c.life += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.life > 7) { comets.splice(i, 1); continue; }
      var p = toScreen(c.x, c.y), tail = 0.22;
      var q = toScreen(c.x - c.vx * tail, c.y - c.vy * tail);
      var g = ctx.createLinearGradient(p[0], p[1], q[0], q[1]);
      g.addColorStop(0, hsl(c.hue, 100, 85, 0.95));
      g.addColorStop(1, hsl(c.hue, 100, 60, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();
    }
  }

  function drawOriginArrow() {
    var p = toScreen(0, 0);
    var m = 60;
    if (p[0] > -40 && p[0] < W + 40 && p[1] > -40 && p[1] < H + 40) { return; }
    var cx = W / 2, cy = H / 2, dx = p[0] - cx, dy = p[1] - cy;
    var k = Math.min((W / 2 - m) / Math.abs(dx || 1), (H / 2 - m - 40) / Math.abs(dy || 1));
    var ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(226,35,26,0.9)";
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    var dist = Math.hypot(cam.x, cam.y) / 10;
    label("Ursprung · " + (dist > 9999 ? fmt(dist / 1000) + "k" : fmt(dist)) + " Lj", ax - Math.cos(ang) * 58, ay - Math.sin(ang) * 26, 12, "#fff", "Barlow, sans-serif", 600);
  }

  function draw(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#03040b";
    ctx.fillRect(0, 0, W, H);

    drawStars();

    var lod = cam.z < 0.45;
    var hw = W / 2 / cam.z, hh = H / 2 / cam.z;
    var x0 = Math.floor((cam.x - hw) / SECTOR) - 1, x1 = Math.floor((cam.x + hw) / SECTOR) + 1;
    var y0 = Math.floor((cam.y - hh) / SECTOR) - 1, y1 = Math.floor((cam.y + hh) / SECTOR) + 1;

    visibleObjs.length = 0;
    var secs = [];
    for (var sx = x0; sx <= x1; sx++) {
      for (var sy = y0; sy <= y1; sy++) {
        var s = sector(sx, sy);
        secs.push(s);
        if (s.neb) { drawNebulaBg(s.neb); }
      }
    }

    drawStrand();
    drawComets(dt);

    function drawObj(o) {
      var p = toScreen(o.x, o.y);
      var R = o.r * cam.z;
      var reach = R * (o.type === "nebula" ? 1.4 : 3) + 60;
      if (p[0] < -reach || p[0] > W + reach || p[1] < -reach || p[1] > H + reach) { return; }
      visibleObjs.push(o);
      var isHover = hover === o || openObj === o;
      var isNew = !found.has(o.id);
      DRAW[o.type](o, p[0], p[1], R, isHover, isNew, lod);
      if (isNew && o.type !== "nebula" && R > 6) { sparkle(p[0] + R * 0.95, p[1] - R * 0.95, Math.max(4, Math.min(9, R * 0.16)), o.x * 0.01); }
    }

    // Nebel zuerst (liegt hinten), dann alles andere
    secs.forEach(function (s) { s.objs.forEach(function (o) { if (o.type === "nebula") { drawObj(o); } }); });
    secs.forEach(function (s) { s.objs.forEach(function (o) { if (o.type !== "nebula") { drawObj(o); } }); });
    fixed.forEach(drawObj);
    storyNodes.forEach(drawObj);

    if (warpFx > 0) {
      ctx.save();
      ctx.globalAlpha = warpFx;
      ctx.strokeStyle = "rgba(219,234,254,0.8)";
      ctx.lineWidth = 2;
      for (var i = 0; i < 70; i++) {
        var a = (i / 70) * TAU + i;
        var r0 = (0.15 + ((i * 37) % 50) / 100) * Math.max(W, H);
        var r1 = r0 + (1 - warpFx) * 0 + warpFx * 0.35 * Math.max(W, H);
        ctx.beginPath();
        ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
        ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawOriginArrow();
  }

  /* ============================================================== EINGABE */
  var pointers = new Map();
  var drag = null;
  var pinch = null;

  function pickAt(px, py) {
    var best = null, bestD = Infinity;
    for (var i = 0; i < visibleObjs.length; i++) {
      var o = visibleObjs[i];
      var p = toScreen(o.x, o.y);
      var d = Math.hypot(p[0] - px, p[1] - py);
      var r = hitRadius(o) * cam.z + 10;
      // Kleine Dinge vor großen (Nebel liegt hinten)
      var score = d / r + (o.type === "nebula" ? 0.6 : 0);
      if (d < r && score < bestD) { bestD = score; best = o; }
    }
    return best;
  }

  function localXY(e) {
    var r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  canvas.addEventListener("pointerdown", function (e) {
    var xy = localXY(e);
    pointers.set(e.pointerId, { x: xy[0], y: xy[1] });
    canvas.setPointerCapture(e.pointerId);
    fly = null;
    hideHelp();
    if (pointers.size === 1) {
      drag = { x: xy[0], y: xy[1], sx: xy[0], sy: xy[1], t: performance.now(), moved: 0, vx: 0, vy: 0, lt: performance.now() };
      vel.x = vel.y = 0;
    } else if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
      drag = null;
    }
  });

  canvas.addEventListener("pointermove", function (e) {
    var xy = localXY(e);
    pointer.x = xy[0];
    pointer.y = xy[1];
    pointer.inside = true;
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === "mouse") {
        hover = pickAt(xy[0], xy[1]);
        canvas.classList.toggle("is-hover", !!hover);
      }
      return;
    }
    pointers.set(e.pointerId, { x: xy[0], y: xy[1] });
    if (pinch && pointers.size >= 2) {
      var pts = Array.from(pointers.values());
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      cam.x -= (mx - pinch.mx) / cam.z;
      cam.y -= (my - pinch.my) / cam.z;
      if (pinch.d > 0) { zoomAt(mx, my, d / pinch.d); }
      pinch.d = d;
      pinch.mx = mx;
      pinch.my = my;
    } else if (drag) {
      var dx = xy[0] - drag.x, dy = xy[1] - drag.y;
      var now = performance.now(), dtm = Math.max(1, now - drag.lt) / 1000;
      cam.x -= dx / cam.z;
      cam.y -= dy / cam.z;
      drag.vx = lerp(drag.vx, -dx / cam.z / dtm, 0.35);
      drag.vy = lerp(drag.vy, -dy / cam.z / dtm, 0.35);
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = xy[0];
      drag.y = xy[1];
      drag.lt = now;
      if (drag.moved > 6) { canvas.classList.add("is-dragging"); }
    }
  });

  function endPointer(e) {
    if (!pointers.has(e.pointerId)) { return; }
    pointers.delete(e.pointerId);
    canvas.classList.remove("is-dragging");
    if (pinch) {
      if (pointers.size < 2) { pinch = null; }
      if (pointers.size === 1) {
        var rest = Array.from(pointers.values())[0];
        drag = { x: rest.x, y: rest.y, sx: rest.x, sy: rest.y, t: performance.now(), moved: 99, vx: 0, vy: 0, lt: performance.now() };
      }
      return;
    }
    if (!drag) { return; }
    var quick = performance.now() - drag.t < 450;
    if (drag.moved < 8 && quick && e.type === "pointerup") {
      var o = pickAt(drag.sx, drag.sy);
      if (o) { openPanel(o); } else { closePanel(); }
    } else if (performance.now() - drag.lt < 80) {
      vel.x = clamp(drag.vx, -4000, 4000);
      vel.y = clamp(drag.vy, -4000, 4000);
    }
    drag = null;
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("pointerleave", function () { pointer.inside = false; if (!drag) { hover = null; canvas.classList.remove("is-hover"); } });

  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    hideHelp();
    fly = null;
    var xy = localXY(e);
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(xy[0], xy[1], Math.exp(-clamp(dy, -300, 300) * 0.0015));
  }, { passive: false });

  var MOVE_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var t = e.target;
    var inPanel = panel && panel.contains(t);
    var typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
    if (typing) { return; }
    if (e.key === "Escape") { closePanel(); return; }
    if (inPanel) { return; } // im Fenster scrollen die Pfeiltasten den Text
    if (MOVE_KEYS[e.key]) { keys[e.key.toLowerCase()] = MOVE_KEYS[e.key]; fly = null; hideHelp(); e.preventDefault(); }
    else if (e.key === "+" || e.key === "=") { zoomAt(W / 2, H / 2, 1.25); }
    else if (e.key === "-" || e.key === "_") { zoomAt(W / 2, H / 2, 0.8); }
    else if (e.key === "0") { goHome(); }
    else if (e.key === "Enter" && t === canvas) {
      var o = pickAt(W / 2, H / 2) || nearestTo(W / 2, H / 2, 180);
      if (o) { openPanel(o); }
    }
  });

  document.addEventListener("keyup", function (e) { delete keys[e.key.toLowerCase()]; });
  window.addEventListener("blur", function () { keys = {}; });

  function nearestTo(px, py, maxD) {
    var best = null, bestD = maxD;
    visibleObjs.forEach(function (o) {
      if (o.type === "nebula") { return; }
      var p = toScreen(o.x, o.y), d = Math.hypot(p[0] - px, p[1] - py);
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  /* =============================================================== SCHLEIFE */
  var lastPosText = "";
  function updateHud() {
    if (!posEl) { return; }
    var sx = Math.floor(cam.x / SECTOR), sy = Math.floor(cam.y / SECTOR);
    var txt;
    if (storyNodes.length && cam.x > 450 && cam.x < future.x + 600 && Math.abs(cam.y) < 900) {
      var i = currentStoryIndex();
      txt = i >= 0 ? "Zeitfaden · " + storyNodes[i].data.dateLabel : "Zeitfaden";
    } else if (Math.abs(cam.x) < 1600 && Math.abs(cam.y) < 1200) {
      txt = "Ursprung";
    } else {
      txt = "Sektor " + sx + " / " + sy;
    }
    if (txt !== lastPosText) { posEl.textContent = txt; lastPosText = txt; }
  }

  var last = performance.now();
  function frame(now) {
    window.requestAnimationFrame(frame);
    var raw = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
    var dt = Math.min(0.05, raw);
    last = now;
    time += dt;

    // Tastatur
    var kx = 0, ky = 0;
    Object.keys(keys).forEach(function (k) { kx += keys[k][0]; ky += keys[k][1]; });
    if (kx || ky) {
      var speed = 900 / cam.z;
      vel.x = lerp(vel.x, kx * speed, 1 - Math.exp(-dt * 6));
      vel.y = lerp(vel.y, ky * speed, 1 - Math.exp(-dt * 6));
    } else if (!drag && !pinch) {
      var damp = Math.exp(-dt * 3.2);
      vel.x *= damp;
      vel.y *= damp;
    }
    if (!drag && !pinch) {
      cam.x += vel.x * dt;
      cam.y += vel.y * dt;
    }

    if (fly) {
      fly.t += raw / fly.dur; // echte Zeit: ein Flug dauert immer gleich lang, auch wenn es ruckelt
      var k = easeInOut(clamp(fly.t, 0, 1));
      cam.x = lerp(fly.fx, fly.tx, k);
      cam.y = lerp(fly.fy, fly.ty, k);
      cam.z = lerp(fly.fz, fly.tz, k);
      if (fly.t >= 1) {
        var then = fly.then;
        fly = null;
        if (then) { then(); }
      }
    }

    if (warpFx > 0) { warpFx = Math.max(0, warpFx - dt * 1.6); }

    draw(dt);
    updateHud();
  }

  /* ==================================================================== Los */
  try {
    var saved = JSON.parse(sessionStorage.getItem("mvd-mv-cam"));
    if (saved && isFinite(saved.x) && isFinite(saved.y) && isFinite(saved.z)) {
      cam.x = saved.x; cam.y = saved.y; cam.z = clamp(saved.z, MIN_Z, MAX_Z);
    }
  } catch (e) { /* egal */ }

  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem("mvd-mv-cam", JSON.stringify({ x: cam.x, y: cam.y, z: cam.z })); } catch (e) { /* egal */ }
  });

  resize();
  window.addEventListener("resize", resize);
  updateCounters();

  // Erster Besuch: so weit herausgezoomt, dass Ursprung und Creator ins Bild passen
  var restored = false;
  try { restored = !!sessionStorage.getItem("mvd-mv-cam"); } catch (e) { /* egal */ }
  if (!restored) {
    cam.x = -200;
    cam.y = 0;
    cam.z = clamp(Math.min(W / 2200, H / 1250), 0.42, 0.9);
  }

  // Direktlink: multiversum.html#tag-2026-01-09 fliegt zum Eintrag
  var hash = window.location.hash.slice(1);
  if (hash) {
    var target = storyNodes.filter(function (n) { return n.id === hash; })[0];
    if (target) {
      cam.x = target.x - 600; cam.y = target.y; cam.z = 0.9;
      window.setTimeout(function () { goStory(target.index); }, 300);
    }
  }

  window.requestAnimationFrame(frame);
})();
