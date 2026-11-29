/* ==========================================================================
   Multiversum – eine Karte ohne Rand, auf allen Größenordnungen

   Ebenen, die beim Zoomen ineinander übergehen:

     Galaxien   ganz weit draußen: jede Galaxie hat Namen, Form und Farbe
     Sterne     dazwischen: die Welten als Lichtpunkte – sie drängen sich in
                den Spiralarmen, zwischen den Galaxien ist es leer und still
     Welten     nah dran: Planeten mit Oberflächen, Ringen, Monden und
                Stadtlichtern, Sonnensysteme, Portale, Schwarze Löcher …
     Details    ganz nah: Satelliten, Inschriften und kleine Easter Eggs

   Fest auf der Karte: der Ursprung, links die Creator, nach rechts der
   Lichtfaden mit allen Einträgen der Geschichte (js/story-data.js), dazu ein
   paar versteckte Orte. Alles andere wird aus den Koordinaten berechnet:
   unendlich groß, kostet keinen Speicher und sieht beim Zurückkommen genauso
   aus. Geöffnetes zählt als entdeckt (im Browser gespeichert).

   Bedienung: ziehen/wischen, Mausrad oder zwei Finger, Doppelklick zoomt
   hinein, Pfeiltasten/WASD, Enter öffnet, was in der Mitte liegt.

   Seit dem Spiegel-Multiversum gibt es diese Karte zweimal – mit demselben
   Inhalt und derselben Bedienung:

     multiversum.html          die Karte (alles wird hier auf das Canvas gemalt)
     multiversum-spiegel.html  die Spiegelwand: dort malt dieses Skript nur
                               noch die Beschriftungen und das, was hinter
                               einer zerbrochenen Facette zum Vorschein kommt;
                               Wand, Splitter und Schlucht zeichnet
                               js/multiversum-spiegel.js mit WebGL darunter.

   Die echten Marvel-Welten kommen aus js/multiversum-daten.js (gebaut von
   tools/build-multiversum-daten.py). Wo sie liegen, wird hier aus festen
   Seeds berechnet – daraus ergibt sich auch die „Entfernung zu MUDE“.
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

  // Spiegelwand-Seite? Dann liegt unter diesem Canvas die WebGL-Schicht (GL).
  var SPIEGEL = document.body.classList.contains("page-mv-spiegel");
  var GL = null;
  var DATA = window.MUDE_MULTIVERSUM || null;

  var $ = function (id) { return document.getElementById(id); };
  var posEl = $("mv-pos"), foundEl = $("mv-found"), storyEl = $("mv-story"), storyTotalEl = $("mv-story-total");
  var scaleEl = $("mv-scale"), levelEl = $("mv-level");
  var panel = $("mv-panel"), panelBody = $("mv-panel-body"), panelClose = $("mv-panel-close");
  var toastEl = $("mv-toast"), flashEl = $("mv-flash"), helpEl = $("mv-help");

  /* ----------------------------------------------------------------- Helfer */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function pick(r, list) { return list[Math.floor(r() * list.length) % list.length]; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmt(n) { return Math.round(n).toLocaleString("de-DE"); }
  function hsl(h, s, l, a) { return "hsla(" + Math.round(h) + "," + s + "%," + l + "%," + (a === undefined ? 1 : a) + ")"; }

  /* ================================================================ INHALTE */

  var SECTOR = 1100;            // Kantenlänge eines Abschnitts (Welten)
  var GAL = 16 * SECTOR;        // Kantenlänge eines Galaxie-Feldes
  var WORLD_SEED = 616;
  var MIN_Z = 0.006, MAX_Z = 8;
  // Die zufällig erzeugten Spaß-Welten sind nur noch Füllung zwischen den
  // echten Marvel-Welten – deshalb sichtbar kleiner als früher.
  var KLEIN = DATA ? 0.62 : 1;

  /* Kategorien des Filters: Name und Farbton (für Schein, Beschriftung und die
     Facetten der Spiegelwand). Die Reihenfolge ist die der Chips. */
  var KATS = [
    { id: "haupt", name: "Hauptuniversen", hue: 44 },
    { id: "comic", name: "Comic-Realitäten", hue: 266 },
    { id: "spider", name: "Spider-Verse", hue: 352 },
    { id: "mcu", name: "MCU & What If…?", hue: 216 },
    { id: "film", name: "Filme (außerhalb MCU)", hue: 26 },
    { id: "serie", name: "Serien & Animation", hue: 174 },
    { id: "spiel", name: "Videospiele", hue: 104 },
    { id: "medien", name: "Weitere Medien", hue: 318 },
    { id: "planet", name: "Planeten & Monde", hue: 196 },
    { id: "reich", name: "Reiche & Dimensionen", hue: 286 },
    { id: "wesen", name: "Kosmische Wesen", hue: 52 },
    { id: "mude", name: "MUDE & Creator", hue: 2 },
    { id: "zufall", name: "Zufallswelten", hue: 232 }
  ];
  var KAT = {};
  KATS.forEach(function (k) { KAT[k.id] = k; });

  var HEROES = ["Iron Man", "Spider-Man", "Black Panther", "Moon Knight", "Deadpool", "Hulk", "Thor",
    "Doctor Strange", "Captain Marvel", "Loki", "Groot", "Rocket", "Ms. Marvel", "Daredevil", "Shuri",
    "Kate Bishop", "Nick Fury", "Wanda", "Vision", "Ant-Man", "Black Widow", "Star-Lord", "Gamora",
    "Wolverine", "Storm", "Silver Surfer", "Howard the Duck", "Squirrel Girl"];

  var TWISTS = ["in Deutschland aufgewachsen wäre", "einen eigenen YouTube-Kanal hätte",
    "den MUDE-Discord moderieren würde", "jeden Montag ein News-Video drehen würde",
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
    "Hier wurde MUDE schon 1939 gegründet.", "Statt Autos fahren alle mit Gleitern.",
    "Alle sprechen nur in Sprechblasen.", "Jeder Tag ist hier der 31. August.",
    "Die Schwerkraft macht montags Pause.", "Es gibt keine Spoiler. Niemand weiß, warum.",
    "Die Bäume wachsen nach unten.", "Hier hat jeder Kater eine Geheimidentität."];

  var KIND_NAMES = { terra: "Erdähnlich", ocean: "Ozeanwelt", gas: "Gasriese", lava: "Lavawelt", ice: "Eiswelt",
    desert: "Wüstenwelt", crystal: "Kristallwelt", comic: "Comic-Welt" };

  var NEBULA_A = ["Kristall", "Splitter", "Spiegel", "Funken", "Comic", "Trailer", "Echo", "Schatten", "Glanz", "Zeitlinien", "Lichtjahr"];
  var NEBULA_B = ["nebel", "schleier", "wolke", "strom", "wirbel", "meer", "dunst"];
  var GALAXY_A = ["Kirby", "Lee", "Ditko", "Timely", "Atlas", "Kree", "Skrull", "Nova", "Xandar", "Hala", "Sakaar",
    "Knowhere", "Titan", "Asgard", "Vanaheim", "Kamar", "Wakanda", "Latveria", "Genosha", "Madripoor", "Attilan"];
  var GALAXY_B = ["-Wirbel", "-Spirale", "-Haufen", "-Nebel", " Major", " Minor", "-Ring", "-Schleier"];
  var STAR_A = ["Alpha", "Beta", "Gamma", "Delta", "Sigma", "Omega", "Nova", "Vega", "Rigel", "Sol"];

  var SIGNALS = ["Wir haben auch einen Spiegel. Er ist ebenfalls kaputt.",
    "Hat jemand unseren Watcher gesehen? Zuletzt am Rand des Multiversums beobachtet.",
    "Bitte keine Spoiler senden. Wir sind erst bei Phase 3.",
    "Wir suchen Creator! Bezahlung in Glassplittern.",
    "Grüße an MUDE! Euer Lichtfaden ist bis hierher zu sehen.",
    "Kann uns jemand erklären, was „Tag 0“ bedeutet?",
    "Notruf: Unser Spider-Man hat sich im eigenen Netz verfangen.",
    "Wir feiern heute den 31. August. Wie jeden Tag.",
    "Achtung: In diesem Sektor treibt ein Trailer, der noch nicht erschienen ist.",
    "Doomsday-Hype erreicht! Wiederhole: Doomsday-Hype erreicht!",
    "Hier ist alles ruhig. Verdächtig ruhig.",
    "Wer hat das Portal offen gelassen?",
    "Habt ihr einen goldenen Splitter gesehen? Es soll sie wirklich geben.",
    "Testsignal. Eins, zwei. Ist dieses Universum an?"];

  var RELICS = [
    { name: "Ein verbogener Schild-Splitter", icon: "shield" },
    { name: "Ein Controller mit Platin-Trophäe", icon: "controller" },
    { name: "Eine Funko-Pop-Figur ohne Kopf", icon: "funko" },
    { name: "Ein Kinoticket für „Doomsday“", icon: "ticket" },
    { name: "Eine Sammelkarte, die es nie gab", icon: "card" },
    { name: "Ein Notizzettel: „Spiegel nicht anfassen!“", icon: "note" },
    { name: "Eine Seite aus dem ersten deutschen Marvel-Heft", icon: "page" },
    { name: "Ein Discord-Einladungslink, der nie abläuft", icon: "link" },
    { name: "Ein verirrter Bot namens Jarvis", icon: "bot" },
    { name: "Ein verirrter Bot namens Ultron", icon: "bot" },
    { name: "Ein Countdown, der rückwärts läuft", icon: "clock" },
    { name: "Eine Tasse mit der Aufschrift „Dann mach es.“", icon: "mug" },
    { name: "Eine Sprachnachricht, 126 Minuten lang", icon: "voice" }
  ];

  var STATION_LINES = ["Die Lichter blinken im Takt der Discord-Benachrichtigungen.",
    "Hier wird gerade die nächste Community-Aktion geplant. Streng geheim. Fast.",
    "Besatzung: zwei Bots und eine Kaffeemaschine.", "Letzter Funkspruch: „Website läuft. Alles grün.“"];

  var MILESTONES = { 1: "Erste Entdeckung!", 5: "Neugierig geworden", 10: "Multiversums-Reisende*r",
    25: "Fast schon ein Watcher", 50: "Hüter*in der Splitter", 100: "Das Multiversum kennt dich",
    250: "Legende des Multiversums" };

  /* ---------------------------------------------------- feste Orte & Wesen */
  function shardPoly(r, n) {
    var pts = [], off = r() * TAU;
    for (var i = 0; i < n; i++) {
      var a = off + (i / n) * TAU + (r() - 0.5) * (TAU / n) * 0.5;
      var rad = 0.7 + r() * 0.45;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    return pts;
  }

  var fixed = [];
  // Das Universum, in dem MUDE liegt, trägt die Nummer 31081939 (so findet es auch die Suche).
  var core = { id: "core", type: "core", x: 0, y: 0, r: 120, name: "Marvel Universe DE", seed: 9012026, special: "31081939" };
  fixed.push(core);

  var CREATORS = [
    { id: "c-mittelkap7", name: "MittelKap7", role: "CEO & Gründer", x: -470, y: -360, hue: 140, letter: "M",
      img: "https://yt3.googleusercontent.com/Smf-p2pu69k9js6fhknxjEwFIA8IxHAoutCatnxJABeTPTJ1t5cjUDY-pOwnxIZMrrdvuRgBAA=s240-c-k-c0x00ffffff-no-rj",
      handle: "@Kingisda", url: "https://www.youtube.com/@Kingisda", discord: "https://discord.gg/z83sCuQSdT",
      bio: "Die Wurzel, aus der alles kommt. MittelKap7 hatte die Idee, Marvel-Creator zusammenzubringen, und hat sie so lange weitergetragen, bis daraus MUDE wurde – und sucht jetzt die Leute, die als Nächstes dazugehören.",
      sats: [{ name: "Platin-Trophäe", icon: "trophy", hue: 48, orbit: 1.9, speed: 0.45,
        text: "Eine Platin-Trophäe auf Umlaufbahn. Trophäen sammeln gehört bei MittelKap7 einfach dazu." }] },
    { id: "c-basti", name: "Basti", role: "CEO & COO · Technik", x: -510, y: 380, hue: 212, letter: "B",
      img: "https://yt3.googleusercontent.com/T2GiSzhbPc80UMSvljs_IEe2fE6wS23jhAXBuRzv0R_NPqcy6CxyfCwIGHPer48sc6u960RJ3yc=s240-c-k-c0x00ffffff-no-rj",
      handle: "@LightningDart", url: "https://www.youtube.com/@LightningDart",
      bio: "Die Wurzel, die trägt. Basti baut und pflegt alles Technische – Websites, Discord-Bots, Struktur – und ist bei jeder Entscheidung dabei.",
      sats: [{ name: "Jarvis", icon: "bot", hue: 195, orbit: 1.8, speed: 0.5,
          text: "Jarvis, einer der Discord-Bots von MUDE. Meldet sich mit: „Alle Systeme bereit.“" },
        { name: "Ultron", icon: "bot", hue: 0, orbit: 2.4, speed: -0.33,
          text: "Ultron, der zweite Discord-Bot. Behauptet, nur ein harmloser Bot zu sein. Ehrlich." }] },
    { id: "c-montrigor", name: "Montrigor", role: "Der Funke", x: -1010, y: 10, hue: 275, letter: "M",
      img: "assets/images/montrigor-avatar.jpg", handle: "@Montrigor", url: "https://www.youtube.com/@Montrigor",
      bio: "Die Wurzel, an der der Gedanke entstand. In Montrigors Marvel-Community kam zum ersten Mal die Idee auf, dass Creator gemeinsam mehr erreichen. Montrigor gehört nicht zu MUDE – aber ohne diese Community gäbe es MUDE nicht.",
      sats: [{ name: "MFU-App", icon: "app", hue: 280, orbit: 1.9, speed: 0.38,
        text: "Ein kleines App-Symbol auf Umlaufbahn: die Marvel-Fan-Universe-App, über die alles angefangen hat." }] }
  ];
  CREATORS.forEach(function (c) {
    c.type = "creator";
    c.r = 64;
    c.seed = Art.hash(c.x, c.y, 3);
    if (c.img) { c.image = new Image(); c.image.src = c.img; }
    c.children = c.sats.map(function (s, k) {
      return { id: c.id + ":sat" + k, type: "satellite", parent: c, name: s.name, icon: s.icon, hue: s.hue,
        orbit: s.orbit, speed: s.speed, text: s.text, r: 14, x: c.x, y: c.y, minZ: 0.8, seed: Art.hash(k, c.x) };
    });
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

  // Versteckte Orte
  var ERDE616 = { id: "erde-616", type: "world", special: "616", x: 61600, y: -6160, r: 120, hue: 212, kind: "terra",
    ring: true, tilt: -0.3, moons: [{ d: 1.9, s: 0.16, sp: 0.4 }, { d: 2.6, s: 0.1, sp: -0.25 }], inhabited: true,
    name: "Erde-616", seed: 616616 };
  fixed.push(ERDE616);
  fixed.push({ id: "erde-0815", type: "world", special: "0815", x: -8150, y: 4400, r: 46, hue: 90, kind: "terra",
    ring: false, tilt: 0, moons: [], inhabited: true, name: "Erde-0815", seed: 815 });

  // Echte Erden aus dem Marvel-Multiversum – als Easter Eggs über die Karte
  // verstreut (die Suche findet sie nach Nummer und Stichwort) – und am Ende
  // zwei Erden, die es nur bei MUDE gibt.
  var EARTHS = [
    { n: "199999", x: 19999, y: 9999, r: 110, hue: 215, kind: "terra", ring: true, icon: "\uD83C\uDFAC", words: "mcu kino film cinematic universe avengers",
      text: "Das Marvel Cinematic Universe. In den Handbüchern trägt die Filmwelt die Nummer 199999 – in den Filmen selbst nennt sie sich 616." },
    { n: "1610", x: 16100, y: -16100, r: 96, hue: 205, kind: "terra", icon: "\uD83D\uDD77\uFE0F", words: "ultimate miles morales",
      text: "Das Ultimate-Universum: eine modernere Neuerzählung der Marvel-Helden – und die Heimat von Miles Morales." },
    { n: "838", x: 8380, y: 3800, r: 92, hue: 285, kind: "crystal", ring: true, icon: "\uD83D\uDC41\uFE0F", words: "illuminati doctor strange multiverse of madness",
      text: "Die Welt der Illuminati aus „Doctor Strange in the Multiverse of Madness“. Dort heißt unsere Filmwelt 616." },
    { n: "818", x: -8180, y: -8180, r: 88, hue: 20, kind: "desert", icon: "\uD83D\uDC1C", words: "avengers forever tony stark ant-man antman",
      text: "Aus „Avengers Forever“: Auf dieser Erde wurde Tony Stark nicht Iron Man, sondern Ant-Man." },
    { n: "2149", x: -21490, y: 2149, r: 100, hue: 95, kind: "lava", icon: "\uD83E\uDDDF", words: "zombies marvel zombies seuche",
      text: "Marvel Zombies. Eine Seuche hat hier alle Helden erwischt. Schön anzusehen – aber besser nicht landen." },
    { n: "8311", x: 8311, y: 18311, r: 84, hue: 330, kind: "comic", icon: "\uD83D\uDC37", words: "spider-ham spiderham peter porker tiere",
      text: "Die Heimat von Spider-Ham (Peter Porker) und vielen anderen Tier-Helden." },
    { n: "90214", x: -9021, y: 14000, r: 90, hue: 220, kind: "ice", icon: "\uD83D\uDD75\uFE0F", words: "noir marvel noir krimi",
      text: "Marvel Noir: die Helden als düstere Krimi-Figuren – viel Schatten, viel Regen." },
    { n: "928", x: 29280, y: -20990, r: 120, hue: 190, kind: "gas", ring: true, icon: "\uD83D\uDE80", words: "2099 zukunft miguel ohara spider-man 2099",
      text: "Marvel 2099: die Zukunft. Von hier kommt Spider-Man 2099, Miguel O’Hara." },
    { n: "65", x: 6500, y: -1965, r: 80, hue: 320, kind: "ocean", icon: "\uD83E\uDD41", words: "spider-gwen gwen stacy ghost-spider",
      text: "Die Heimat von Spider-Gwen (Ghost-Spider). Die Nummer erinnert an 1965 – das Jahr, in dem Gwen Stacy zum ersten Mal auftrat." },
    { n: "10005", x: -10005, y: -20000, r: 100, hue: 48, kind: "terra", icon: "\u2716\uFE0F", words: "x-men xmen filme kino mutanten",
      text: "Die Welt der X-Men-Kinofilme, die im Jahr 2000 begonnen haben." },
    { n: "96283", x: 9628, y: -30000, r: 96, hue: 0, kind: "terra", icon: "\uD83D\uDD78\uFE0F", words: "spider-man raimi filme",
      text: "Die Welt der Spider-Man-Filme von Sam Raimi." },
    // Nur bei MUDE:
    { n: "3131", x: -3131, y: 1313, r: 86, hue: 350, kind: "terra", ring: true, icon: "\uD83C\uDFE0", own: true, words: "montrigor scarlet witch wanda vision butler familie",
      text: "Auf dieser Erde ist Montrigor mit Scarlet Witch zusammen. Die beiden haben eine Familie gegründet – und Vision ist der Butler." },
    { n: "404", x: 4040, y: 4040, r: 78, hue: 0, kind: "comic", icon: "\uD83D\uDE2D", own: true, words: "deadpool weint thor fragt warum",
      text: "Hier ist alles andersherum: Deadpool weint – und Thor fragt sich, warum." }
  ];
  var earthByNo = { "616": ERDE616 };
  ERDE616.icon = "\uD83D\uDCDA";
  ERDE616.words = "hauptwelt comics hauptrealitaet";
  EARTHS.forEach(function (e) {
    var o = { id: "erde-" + e.n, type: "world", special: e.n, x: e.x, y: e.y, r: e.r, hue: e.hue, kind: e.kind,
      ring: !!e.ring, tilt: ((Math.abs(e.x) % 7) - 3) * 0.08, moons: [{ d: 1.8, s: 0.12, sp: 0.35 }],
      inhabited: e.kind !== "gas", name: "Erde-" + e.n, seed: Art.hash(parseInt(e.n, 10), 616),
      text: e.text, icon: e.icon, own: !!e.own, words: e.words };
    earthByNo[e.n] = o;
    fixed.push(o);
  });
  fixed.push({ id: "tag0", type: "monument", x: 34650, y: 9350, r: 60, name: "Monument Tag 0", label: "31.08.",
    text: "Ein Denkmal für den 31. August: 1939 wurde an diesem Tag Timely Publications gegründet, aus dem später Marvel Comics wurde – und 2026 wurden an diesem Tag alle MUDE-Kanäle erstellt.", seed: 3108 });
  fixed.push({ id: "timely", type: "monument", x: 20900, y: 42900, r: 60, name: "Timely-Leuchtturm", label: "1939",
    text: "Ein Leuchtturm aus dem Jahr 1939. Damals hieß Marvel noch Timely Publications. Das Licht ist bis zum Ursprung zu sehen – wenn man weiß, wo man hinschauen muss.", seed: 1939 });
  fixed.push({ id: "fragezeichen", type: "monument", x: future.x + 900, y: 160, r: 34, name: "Noch frei", label: "+",
    text: "Dieser Platz ist für das nächste Kapitel reserviert. Selbst eintragen kann man hier nichts – neue Splitter kommen dazu, sobald neue Creator dabei sind.", link: "creator-v3.html", seed: 7 });
  fixed.push({ id: "rand", type: "edge", x: 1000000, y: 0, r: 900, name: "Der Rand des Multiversums",
    text: "Du hast den Rand gefunden. Er ist nur gemalt. Dahinter geht es einfach weiter – das Multiversum hört nirgends auf.", seed: 1e6 });

  // Ein kleines Schiff, das um den Ursprung kreist
  var ship = { id: "mvd-1", type: "ship", x: 0, y: 0, r: 18, minZ: 0.45, name: "MUDE-1",
    text: "Das Testschiff von MUDE. Fliegt seit dem ersten Website-Entwurf Runden um den Ursprung und wartet auf neue Creator, die mitfliegen.", seed: 11 };
  fixed.push(ship);

  var anchors = fixed.concat(storyNodes);
  // Alles Feste gehört zur Kategorie „MUDE & Creator“ (die echten Marvel-Erden bekommen weiter unten ihre eigene).
  anchors.forEach(function (a) { a.kat = "mude"; });
  CREATORS.forEach(function (c) { c.children.forEach(function (s) { s.kat = "mude"; }); });

  // Die zufälligen Welten weichen den festen Orten aus. Damit sich an ihnen nie
  // etwas ändert (gespeicherte Entdeckungen!), gilt dafür die Lage der festen
  // Orte von früher – auch wenn die echten Marvel-Erden inzwischen näher an
  // MUDE gerückt sind.
  var anchorPts = anchors.map(function (a) { return [a.x, a.y]; });

  function blocked(x, y) {
    for (var i = 0; i < anchorPts.length; i++) {
      var a = anchorPts[i];
      if (Math.abs(a[0] - x) < 320 && Math.abs(a[1] - y) < 320) { return true; }
    }
    return false;
  }

  /* ================================================================ GALAXIEN */
  var galCache = new Map();

  function galaxy(gx, gy) {
    var key = gx + ":" + gy;
    var g = galCache.get(key);
    if (g) { return g; }
    var r = Art.rng(Art.hash(gx, gy, 4242));
    var home = gx === 0 && gy === 0;
    var kindRoll = r();
    g = {
      id: "gal:" + key, type: "galaxy", gx: gx, gy: gy,
      x: gx * GAL + (home ? 0 : (r() - 0.5) * GAL * 0.24),
      y: gy * GAL + (home ? 0 : (r() - 0.5) * GAL * 0.24),
      R: home ? 7400 : 2600 + r() * 3800,
      arms: home ? 2 : 2 + Math.floor(r() * 3),
      twist: 0.8 + r() * 1.5,
      rot: r() * TAU,
      hue: home ? 215 : Math.floor(r() * 360),
      kind: home ? "spiral" : (kindRoll < 0.62 ? "spiral" : (kindRoll < 0.84 ? "ellipse" : "irregular")),
      seed: Art.hash(gx, gy, 77)
    };
    g.name = home ? "31081939" : pick(r, GALAXY_A) + pick(r, GALAXY_B) + (r() < 0.4 ? " " + (2 + Math.floor(r() * 98)) : "");
    g.worlds = Math.round(800 + r() * 9000);
    galCache.set(key, g);
    if (galCache.size > 3000) { galCache.delete(galCache.keys().next().value); }
    return g;
  }

  // Wie dicht stehen hier Welten? Spiralarme dicht, Kern sehr dicht, dazwischen fast leer.
  function density(x, y) {
    var g = galaxy(Math.round(x / GAL), Math.round(y / GAL));
    var dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy) / g.R;
    var base = 0.22;
    if (d > 1.5) { return base; }
    var coreD = Math.exp(-d * d * 10) * 2.4;
    var arm;
    if (g.kind === "spiral") {
      var th = Math.atan2(dy, dx);
      var ph = g.arms * (th - g.rot) - g.twist * g.arms * Math.log(d + 0.08);
      arm = Math.pow(0.5 + 0.5 * Math.cos(ph), 3) * Math.exp(-d * 1.3) * 1.9;
    } else if (g.kind === "ellipse") {
      arm = Math.exp(-d * 2.1) * 1.3;
    } else {
      arm = (0.5 + 0.5 * Math.sin(dx * 0.0009 + g.seed % 7) * Math.cos(dy * 0.0011)) * Math.exp(-d * 1.5) * 1.5;
    }
    return base + coreD + arm;
  }

  /* ================================================================ ABSCHNITTE */
  var cache = new Map();

  function sector(sx, sy) {
    var key = sx + ":" + sy;
    var s = cache.get(key);
    if (s) { return s; }
    s = makeSector(sx, sy);
    cache.set(key, s);
    if (cache.size > 6000) { cache.delete(cache.keys().next().value); }
    return s;
  }

  function worldBody(o, rr, sizeClass) {
    o.type = "world";
    o.r = sizeClass === 0 ? 20 + rr() * 18 : (sizeClass === 1 ? 40 + rr() * 40 : 95 + rr() * 80);
    var kinds = sizeClass === 2 ? ["gas", "gas", "gas", "ice", "crystal", "lava"] :
      ["terra", "ocean", "desert", "lava", "ice", "crystal", "gas", "terra", "ocean", "comic"];
    o.kind = pick(rr, kinds);
    o.hue = o.kind === "terra" ? 200 + rr() * 30 : (o.kind === "lava" ? rr() * 25 : (o.kind === "desert" ? 28 + rr() * 18 :
      (o.kind === "ice" ? 185 + rr() * 25 : Math.floor(rr() * 360))));
    o.ring = rr() < (sizeClass === 2 ? 0.6 : 0.22);
    o.tilt = (rr() - 0.5) * 0.9;
    o.inhabited = (o.kind === "terra" || o.kind === "ocean" || o.kind === "desert") && rr() < 0.6;
    o.moons = [];
    var nm = Math.floor(rr() * (sizeClass === 2 ? 4 : 2.6));
    for (var m = 0; m < nm; m++) { o.moons.push({ d: 1.6 + m * 0.55 + rr() * 0.3, s: 0.07 + rr() * 0.1, sp: (rr() < 0.5 ? -1 : 1) * (0.15 + rr() * 0.5) }); }
    o.name = "Erde-" + (100 + (o.seed % 99900));
    return o;
  }

  function makeSector(sx, sy) {
    var r = Art.rng(Art.hash(sx, sy, WORLD_SEED));
    var cx = (sx + 0.5) * SECTOR, cy = (sy + 0.5) * SECTOR;
    var dens = density(cx, cy);
    var nearOrigin = Math.abs(sx) <= 1 && Math.abs(sy) <= 1;
    var want = dens * (0.7 + r() * 1.3);
    var n = nearOrigin ? (r() < 0.6 ? 1 : 0) : Math.min(7, Math.floor(want) + (r() < want % 1 ? 1 : 0));
    var objs = [];
    for (var i = 0; i < n; i++) {
      var x = (sx + 0.08 + r() * 0.84) * SECTOR;
      var y = (sy + 0.08 + r() * 0.84) * SECTOR;
      var roll = r();
      var seed = Art.hash(sx, sy, i, 99);
      if (blocked(x, y)) { continue; }
      var o = { id: "s:" + sx + ":" + sy + ":" + i, x: x, y: y, seed: seed, sx: sx, sy: sy };
      var rr = Art.rng(seed);
      if (roll < 0.30) {
        var sc = rr();
        worldBody(o, rr, sc < 0.3 ? 0 : (sc < 0.82 ? 1 : 2));
      } else if (roll < 0.40) {
        o.type = "sun";
        o.r = 45 + rr() * 70;
        var spectral = rr();
        o.hue = spectral < 0.15 ? 210 : (spectral < 0.55 ? 45 : (spectral < 0.85 ? 28 : 8));
        o.name = pick(rr, STAR_A) + "-" + (10 + (seed % 989));
        o.children = [];
        var np = 1 + Math.floor(rr() * 4);
        var orbit = o.r * 2.2;
        for (var p = 0; p < np; p++) {
          orbit += 70 + rr() * 90;
          var child = { id: o.id + ":p" + p, parent: o, seed: Art.hash(seed, p, 5), orbit: orbit,
            speed: (0.05 + rr() * 0.12) * (rr() < 0.15 ? -1 : 1), phase: rr() * TAU, minZ: 0.12 };
          worldBody(child, Art.rng(child.seed), rr() < 0.25 ? 2 : (rr() < 0.5 ? 0 : 1));
          child.r *= 0.55;
          child.name = o.name + " " + "bcdefg".charAt(p);
          o.children.push(child);
        }
      } else if (roll < 0.55) {
        o.type = "shard"; o.r = 34 + rr() * 16; o.hue = 195 + rr() * 30;
        o.pieces = [];
        for (var k = 0; k < 3 + Math.floor(rr() * 3); k++) {
          o.pieces.push({ a: rr() * TAU, d: 0.3 + rr() * 0.7, s: 0.35 + rr() * 0.45, spin: (rr() - 0.5) * 0.8, poly: shardPoly(rr, 3 + Math.floor(rr() * 2)) });
        }
        o.entry = STORY.length ? Math.floor(rr() * STORY.length) : -1;
        o.name = "Splitter der Geschichte";
      } else if (roll < 0.62) {
        o.type = "portal"; o.r = 52 + rr() * 22; o.hue = 20 + rr() * 30;
        o.target = { x: Math.round((rr() < 0.5 ? -1 : 1) * (20000 + rr() * 140000)), y: Math.round((rr() < 0.5 ? -1 : 1) * (20000 + rr() * 140000)) };
        o.name = "Portal nach Erde-" + (100 + (Art.hash(seed, 5) % 99900));
      } else if (roll < 0.72) {
        o.type = "nebula"; o.r = 150 + rr() * 130; o.hue = Math.floor(rr() * 360);
        o.blobs = [];
        for (var b = 0; b < 5; b++) { o.blobs.push({ x: (rr() - 0.5) * 1.1, y: (rr() - 0.5) * 0.8, s: 0.4 + rr() * 0.6, h: o.hue + (rr() - 0.5) * 60 }); }
        o.name = pick(rr, NEBULA_A) + pick(rr, NEBULA_B);
      } else if (roll < 0.80) {
        o.type = "signal"; o.r = 30; o.hue = 160 + rr() * 40;
        o.name = "Funkspruch von Erde-" + (100 + (Art.hash(seed, 9) % 99900));
      } else if (roll < 0.87) {
        o.type = "relic"; o.r = 26; o.hue = 42;
        o.relic = Math.floor(rr() * RELICS.length);
        o.name = "Fundstück";
      } else if (roll < 0.91) {
        o.type = "station"; o.r = 36; o.hue = 0;
        o.name = "MUDE-Außenposten " + (1 + (seed % 97));
      } else if (roll < 0.94) {
        o.type = "join"; o.r = 52; o.hue = 0;
        o.name = "Dein Universum?";
      } else if (roll < 0.962) {
        o.type = "blackhole"; o.r = 60 + rr() * 50; o.hue = 270;
        o.name = "Schwarzes Loch " + String.fromCharCode(65 + (seed % 26)) + "-" + (seed % 999);
        o.target = { x: Math.round((rr() < 0.5 ? -1 : 1) * (200000 + rr() * 600000)), y: Math.round((rr() < 0.5 ? -1 : 1) * (200000 + rr() * 600000)) };
      } else if (roll < 0.975) {
        o.type = "watcher"; o.r = 74; o.hue = 220;
        o.name = "Der Watcher";
      } else if (roll < 0.982) {
        o.type = "gold"; o.r = 24; o.hue = 45;
        o.name = "Goldener Splitter";
      } else {
        var sc2 = rr();
        worldBody(o, rr, sc2 < 0.3 ? 0 : (sc2 < 0.85 ? 1 : 2));
      }
      o.kat = "zufall";
      o.r *= KLEIN;
      if (o.children) {
        o.children.forEach(function (ch) { ch.kat = "zufall"; ch.orbit *= KLEIN; ch.r *= KLEIN; });
      }
      objs.push(o);
    }
    var belt = null;
    if (!nearOrigin && r() < 0.22) {
      belt = { x: (sx + r()) * SECTOR, y: (sy + r()) * SECTOR, rad: 200 + r() * 300, a0: r() * TAU, span: 1 + r() * 3, seed: Art.hash(sx, sy, 33) };
    }
    var neb = null;
    if (r() < 0.35 + Math.min(0.4, dens * 0.12)) {
      neb = { x: (sx + r()) * SECTOR, y: (sy + r()) * SECTOR, r: 420 + r() * 700, hue: Math.floor(r() * 360), a: 0.04 + r() * 0.06 };
    }
    return { objs: objs, neb: neb, belt: belt, dens: dens };
  }

  /* ====================================================== ECHTE MARVEL-WELTEN
     Alles aus js/multiversum-daten.js wird zu Orten auf der Karte:

       Universen   große, helle, beschriftete Welten – nach Kategorien in
                   Haufen gruppiert, die Hauptuniversen ganz nah an MUDE
       Planeten, Reiche, Dimensionen, Orte   liegen rund um ihr Universum
       Kosmische Wesen   Leuchterscheinungen dazwischen

     Die Lage wird hier berechnet: fest über Seeds (jeder Besuch sieht dieselbe
     Karte), organisch verteilt (jeder Platz ist der beste aus vielen
     Versuchen, dazwischen bleiben Leerräume) und so, dass keine der zufälligen
     Welten von früher verdrängt wird. Aus der Lage ergibt sich die
     „Entfernung zu MUDE“ – 10 Karteneinheiten sind ein Lichtjahr.            */
  var realObjs = [];        // alles aus dem Lexikon
  var uniByNr = {};         // Erde-Nummer -> Universum
  var countable = [];       // alles, was der Zähler des Filters mitzählt
  var mudeDelta = null;     // „Delta-38 e“ – MittelKaps MUDE-eigener Planet

  function realLook(o, text, rr) {
    var w = text.toLowerCase();
    var kind;
    if (/lava|asche|feuer|höllen|glut/.test(w)) { kind = "lava"; }
    else if (/eis|frost|winter/.test(w)) { kind = "ice"; }
    else if (/kristall|sphäre|spiegel|maschine|techno|cyber|roboter|gold|künstlich|symbiont|energie/.test(w)) { kind = "crystal"; }
    else if (/wüste|ödland|prärie|verwüstet|tote|ruine|postapokal|zombie|atomkrieg|dystop|müll|gefängnis/.test(w)) { kind = "desert"; }
    else if (/gasriese/.test(w)) { kind = "gas"; }
    else if (/ozean|überflutet|wasser/.test(w)) { kind = "ocean"; }
    else if (/comic|cartoon|chibi|parodie|anime|lego|stilisiert|manga|tier-|humor|lebender/.test(w)) { kind = "comic"; }
    else { kind = rr() < 0.74 ? "terra" : pick(rr, ["ocean", "ice", "desert", "crystal", "gas"]); }
    o.kind = kind;
    o.hue = kind === "terra" ? 200 + rr() * 30 : (kind === "lava" ? rr() * 25 : (kind === "desert" ? 24 + rr() * 22 :
      (kind === "ice" ? 185 + rr() * 25 : (kind === "ocean" ? 195 + rr() * 30 : Math.floor(rr() * 360)))));
    o.ring = /ring/.test(w) || rr() < 0.16;
    o.tilt = (rr() - 0.5) * 0.8;
    o.inhabited = kind === "terra" || kind === "ocean" || (kind === "desert" && rr() < 0.4);
  }

  function moonList(n, rr) {
    var list = [];
    for (var m = 0; m < n; m++) { list.push({ d: 1.6 + m * 0.5 + rr() * 0.3, s: 0.08 + rr() * 0.08, sp: (rr() < 0.5 ? -1 : 1) * (0.14 + rr() * 0.4) }); }
    return list;
  }

  function buildReal() {
    if (!DATA) { return; }
    var eggs = {};
    fixed.forEach(function (o) { if (o.type === "world" && o.special && !o.own && o.special !== "0815") { eggs[o.special] = o; } });

    // ---- Universen ----
    DATA.universen.forEach(function (u) {
      var seed = Art.hash(u.id.length, parseInt(String(u.nr || "").replace(/\D/g, "").slice(-8), 10) | 0, 2026) ^ Art.hash(u.name.length, u.name.charCodeAt(0), u.name.charCodeAt(u.name.length - 1));
      var rr = Art.rng(seed >>> 0);
      var mk = u.mk && u.mk[0];
      var o = eggs[u.nr];
      if (o) {
        // gab es schon als Easter Egg: Aussehen, Zeichen und Notiz bleiben
        o.note = o.text || "";
        o.alias = o.name;
        if (u.nr === "616") { o.note = "Die Hauptrealität. Hier spielen die Comics, die alles ins Rollen gebracht haben. Wer sie findet, hat genau hingeschaut."; }
      } else {
        o = { id: u.id, type: "world", seed: seed >>> 0, x: 0, y: 0 };
        realLook(o, (mk ? mk.welt : "") + " " + (u.typ || "") + " " + (u.status || "") + " " + u.name, rr);
        var nm = mk && /^\d+$/.test(mk.monde) ? Math.min(4, parseInt(mk.monde, 10)) : Math.floor(rr() * 2.3);
        o.moons = moonList(nm, rr);
        fixed.push(o);
      }
      o.real = u;
      o.kat = u.kat;
      o.name = u.nr ? "Earth-" + u.nr : u.titel;
      o.sub = u.name;
      o.rich = (u.helden || u.ereignisse) ? 1 : 0;
      o.r = u.kat === "haupt" ? (u.nr === "616" || u.nr === "199999" ? 200 : 170) : (o.rich ? 142 : (u.nr ? 112 : 100));
      if (u.zustand === "zerstoert" && !eggs[u.nr]) { o.kind = rr() < 0.5 ? "lava" : "desert"; o.hue = o.kind === "lava" ? rr() * 20 : 20 + rr() * 16; o.inhabited = false; }
      o.khue = KAT[u.kat].hue;
      o.kids = [];
      if (u.nr) { u.nrs.forEach(function (n) { if (!uniByNr[n]) { uniByNr[n] = o; } }); }
      realObjs.push(o);
    });

    // ---- Planeten, Reiche, Dimensionen, Orte ----
    function child(d, type, r, minZ) {
      var seed = Art.hash(d.id.length, d.name.charCodeAt(0), d.name.charCodeAt(d.name.length - 1), d.name.length, 77);
      var o = { id: d.id, type: type, real: d, kat: d.kat, name: d.name, r: r, x: 0, y: 0, seed: seed, minZ: minZ, khue: KAT[d.kat].hue };
      o.parent = uniByNr[d.heim] || null;
      if (o.parent) { o.parent.kids.push(o); }
      (d.auchin || []).forEach(function (n) { if (uniByNr[n]) { uniByNr[n].kids.push(o); } });
      fixed.push(o);
      realObjs.push(o);
      return o;
    }
    DATA.planeten.forEach(function (p) {
      var o = child(p, "world", p.ereignisse ? 44 : 36, 0.09);
      var rr = Art.rng(o.seed);
      realLook(o, p.typ + " " + p.name + " " + (p.status || ""), rr);
      if (/mond/i.test(p.typ)) { o.kind = "ice"; o.hue = 210; o.ring = false; }
      if (/gold/i.test(p.typ)) { o.hue = 46; }
      if (/symbiont/i.test(p.typ)) { o.hue = 280; }
      o.moons = moonList(/phobos/i.test(p.monde) ? 2 : (rr() < 0.3 ? 1 : 0), rr);
    });
    DATA.reiche.forEach(function (d) {
      var o = d.art === "ort" ? child(d, "place", 15, 0.5) : child(d, "realm", 30, 0.09);
      o.art = d.art;
      o.hue = d.art === "yggdrasil" ? 40 + (o.seed % 30) : (d.art === "ort" ? 150 + (o.seed % 60) : 255 + (o.seed % 90));
    });

    // ---- Kosmische Wesen ----
    DATA.wesen.forEach(function (d, i) {
      var seed = Art.hash(d.id.length, d.name.charCodeAt(0), d.name.length, i, 5);
      var o = { id: d.id, type: "being", real: d, kat: "wesen", name: d.name, r: 62, x: 0, y: 0, seed: seed, khue: KAT.wesen.hue,
        hue: [48, 205, 265, 0, 150, 190, 285, 215, 330, 120][i % 10], near: d.bei ? uniByNr[d.bei] : null };
      fixed.push(o);
      realObjs.push(o);
    });

    layoutDrawers();
  }

  /* ============================================================= SCHUBLADEN
     Multiversum 2.0: Jede Erde ist eine Galaxie mit festem Platz – eine
     „Schublade“. Von draußen sieht man alle Galaxien beschriftet, nach
     Bezirken geordnet (eine Kategorie = ein Bezirk), die Hauptuniversen im
     Ring um MUDE. Zoomt man in eine hinein, geht sie auf: Dann ist nur noch
     sie zu sehen, mit immer demselben Aufbau – Sonne in der Mitte, die Erde
     mit ihrem deutschen Namen, Monde, Planeten, Reiche, Orte und außen im
     Ring die fünf Sonderorte. Die anderen bleiben zu, bis man hinauszoomt.

     Neben MUDE liegen zwei Schubladen, die mitwachsen: Creator (aus
     js/creators.js) und Community (aus js/community-welten.js). Die
     Geschichte liegt als Lichtfaden in der MUDE-Schublade.               */
  var drawers = [];            // alle Schubladen
  var drawerOf = {};           // Kennung des Objekts -> Schublade
  var bodyHome = {};           // Kennung eines Himmelskörpers -> seine Schublade (für die festen MUDE-Dinge)
  var districts = [];          // die Bezirke (je Kategorie)
  var RB = 0;                  // so weit reicht das geordnete Multiversum – dahinter beginnt der Zufallsraum
  var SQ = 0.88;               // die Bahnen sind leicht schräg (von schräg oben gesehen)
  var DM = null, DC = null, DK = null;   // die Schubladen MUDE, Creator, Community
  var focus = null;            // die Schublade, in deren Bereich die Kamera gerade steht
  var openness = 0;            // wie weit sie aufgezogen ist (0 = zu … 1 = ganz offen)
  var openD = null;            // die offene Schublade (ab halb aufgezogen)
  var forcedReal = null;       // diese Erde zeigen, obwohl der Filter sie versteckt (nach einer Suche)
  var SONDER = [
    { key: "dunkel", name: "Dunkle Dimension", lex: "Dark Dimension", hue: 286 },
    { key: "tva", name: "TVA", lex: "TVA-Hauptquartier", hue: 32 },
    { key: "quanten", name: "Quantenebene", lex: "Quantenreich / Microverse", hue: 190 },
    { key: "anderswelt", name: "Anderswelt", lex: "Otherworld (Avalon)", hue: 140 },
    { key: "nexus", name: "Omniversal Nexus", lex: "Nexus of All Realities", hue: 50 }
  ];
  var SONDER_BY_LEX = {};
  SONDER.forEach(function (s) { SONDER_BY_LEX[s.lex] = s; });
  // Bezirke: Kategorie, Name, bevorzugte Richtung (Grad, 0 = rechts, im Uhrzeigersinn)
  var DISTRICT_DEF = [
    ["comic", "Comic-Realitäten", 200], ["serie", "Serien & Animation", 140], ["film", "Filme (außerhalb MCU)", 90],
    ["mcu", "MCU & What If…?", 38], ["spider", "Spider-Verse", 322], ["spiel", "Videospiele", 262],
    ["medien", "Weitere Medien", 292], ["eigen", "MUDE-Welten", 350]
  ];
  // Die Universen, die es nur bei MUDE gibt (Easter Eggs der alten Karte): kurze Untertitel
  var EIGEN_SUB = { "3131": "Montrigor & Wanda", "404": "Alles andersherum", "0815": "Die Standard-Erde" };

  var mudeUni = { id: "universum-31081939", type: "schublade", kat: "mude", name: "Erde-31081939", sub: "Marvel Universe DE",
    seed: 31081939, x: 0, y: 0, r: 200, special: "31081939" };
  fixed.forEach(function (o) { if (o.type === "edge") { o.raum = true; } });   // der „Rand“ liegt draußen im Zufallsraum
  var creatorUni = { id: "schublade-creator", type: "schublade", kat: "mude", name: "Creator", sub: "", seed: 70711, x: 0, y: 0, r: 120 };
  var communityUni = { id: "schublade-community", type: "schublade", kat: "mude", name: "Community", sub: "", seed: 70712, x: 0, y: 0, r: 90 };

  // Creator: wer in js/creators.js steht, bekommt eine Welt in der Creator-Schublade.
  // Bekannte Creator behalten Text und Satelliten der alten Karte.
  var CREATOR_LIST = (window.MUDE_CREATORS && window.MUDE_CREATORS.liste) || null;
  var montrigor = CREATORS.filter(function (c) { return c.id === "c-montrigor"; })[0] || null;
  var creatorWorlds = [];
  (CREATOR_LIST || CREATORS.filter(function (c) { return c !== montrigor; })).forEach(function (c, i) {
    var known = CREATORS.filter(function (k) { return k.name === c.name; })[0];
    if (known) { creatorWorlds.push(known); return; }
    var id = "c-" + String(c.name).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    var o = { id: id, type: "creator", kat: "mude", name: c.name, role: c.rolle || "Creator", hue: Art.hash(c.name.length, i, 9) % 360,
      letter: c.name.charAt(0).toUpperCase(), img: c.avatar || "", url: c.kanal || "", handle: c.alias ? "@" + c.alias : c.name,
      bio: "", r: 64, x: 0, y: 0, seed: Art.hash(c.name.length, i, 3), children: [] };
    if (o.img) { o.image = new Image(); o.image.src = o.img; }
    creatorWorlds.push(o);
  });
  var COMMUNITY_LIST = (window.MUDE_COMMUNITY && window.MUDE_COMMUNITY.liste) || [];

  function uniG(u) { return u.kat === "haupt" ? 1500 + 420 * (u.groesse || 0) : 520 + 680 * Math.pow(u.groesse || 0, 0.8); }

  function addDrawer(obj, kind, G, hue, line1, line2, district) {
    var D = { id: obj.id, kind: kind, obj: obj, G: G, hue: hue, line1: line1, line2: line2, district: district,
      x: 0, y: 0, bodies: null, byId: {}, rings: [] };
    var rr = Art.rng(Art.hash(obj.seed || 1, G | 0, 5));
    var own = kind !== "uni" || district === "haupt";
    // Die vielen kleinen Galaxien eines Bezirks teilen sich sechs Bildvorlagen (gedreht und
    // verschieden groß sehen sie trotzdem alle anders aus) – das spart Speicher und Rechenzeit.
    var variant = own ? -1 : (obj.seed >>> 0) % 6;
    var vr = own ? rr : Art.rng(Art.hash(variant, hue | 0, 31));
    var roll = vr();
    D.gal = { id: own ? "sd:" + obj.id : "dv:" + hue + ":" + variant, S: own ? 360 : 224,
      kind: (own || roll < 0.6) ? "spiral" : (roll < 0.85 ? "ellipse" : "irregular"),
      arms: 2 + Math.floor(vr() * 3), twist: 0.8 + vr() * 1.4, hue: hue + (vr() - 0.5) * 26, seed: Art.hash(own ? obj.seed || 3 : variant + 7, 99) };
    D.gal.rot = rr() * TAU;
    if (obj === mudeUni) { D.gal.gx = 0; D.gal.gy = 0; D.gal.arms = 2; D.gal.hue = 215; }
    obj.drawer = D;
    drawers.push(D);
    drawerOf[obj.id] = D;
    return D;
  }

  function place(D, x, y) {
    D.x = Math.round(x); D.y = Math.round(y);
    D.obj.x = D.x; D.obj.y = D.y;
  }

  // Sonnenblumen-Muster: n Plätze, keiner näher als „gap“ am anderen
  function vogel(n, gap) {
    var c = gap * 0.5, pts;
    for (var round = 0; round < 60; round++) {
      pts = [];
      for (var i = 0; i < n; i++) {
        var r = c * Math.sqrt(i + 0.6), a = i * 2.399963;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      var min = Infinity;
      for (var p = 0; p < n; p++) {
        for (var q = p + 1; q < n; q++) { min = Math.min(min, Math.hypot(pts[p][0] - pts[q][0], pts[p][1] - pts[q][1])); }
      }
      if (min >= gap) { break; }
      c *= 1.04;
    }
    return pts;
  }

  function layoutDrawers() {
    // 1. MUDE in der Mitte
    DM = addDrawer(mudeUni, "mude", clamp(2200 + storyNodes.length * 16, 2400, 3600), 215, "Erde-31081939", "Marvel Universe DE", "mitte");
    place(DM, 0, 0);

    // 2. Im Ring um MUDE: die sechs Hauptuniversen, dazu Creator und Community
    var rA = 6800;
    var RING = [["616", -90], ["199999", -45], ["838", 0], ["828", 45], ["6160", 90], ["1610", 135]];
    RING.forEach(function (s) {
      var o = uniByNr[s[0]];
      if (!o || !o.kids) { return; }
      var D = addDrawer(o, "uni", uniG(o.real), KAT.haupt.hue, o.real.erde, o.real.untertitel, "haupt");
      place(D, Math.cos(s[1] * Math.PI / 180) * rA, Math.sin(s[1] * Math.PI / 180) * rA);
    });
    var nC = creatorWorlds.length, nK = COMMUNITY_LIST.length;
    DC = addDrawer(creatorUni, "creator", clamp(1000 + 260 * nC, 1100, 2400), 140, "Creator",
      nC ? nC + " Creator · wächst mit jedem neuen" : "noch leer · Platz für dich", "mitte");
    creatorUni.sub = DC.line2;
    place(DC, Math.cos(Math.PI) * rA, 0);
    DK = addDrawer(communityUni, "community", clamp(760 + 260 * nK, 760, 2200), 300, "Community",
      nK ? nK + (nK === 1 ? " Welt" : " Welten") + " · wächst mit" : "noch klein · wächst mit", "mitte");
    communityUni.sub = DK.line2;
    place(DK, Math.cos(225 * Math.PI / 180) * rA, Math.sin(225 * Math.PI / 180) * rA);

    // 3. Die Bezirke: je Kategorie ein Feld mit festen Plätzen (Sonnenblumen-Muster),
    //    die großen Welten in der Mitte des Bezirks
    var members = {};
    realObjs.forEach(function (o) {
      if (o.type !== "world" || !o.kids || o.drawer) { return; }
      (members[o.kat] = members[o.kat] || []).push(o);
    });
    members.eigen = fixed.filter(function (o) { return o.type === "world" && (o.own || o.special === "0815"); });
    var inner = rA + 1900 + 2600;
    var discs = [{ x: 0, y: 0, r: inner }];
    var defs = DISTRICT_DEF.filter(function (d) { return members[d[0]] && members[d[0]].length; }).map(function (d) {
      var list = members[d[0]];
      var eigen = d[0] === "eigen";
      list.sort(function (a, b) { return ((b.real ? b.real.groesse : 0) - (a.real ? a.real.groesse : 0)) || (a.seed - b.seed); });
      var Gs = list.map(function (o) { return eigen ? 640 : uniG(o.real); });
      var Gmax = Math.max.apply(null, Gs);
      var pts = vogel(list.length, 2 * Gmax + 1100);
      var rho = 0;
      pts.forEach(function (p) { rho = Math.max(rho, Math.hypot(p[0], p[1])); });
      return { id: d[0], name: d[1], pref: d[2], list: list, Gs: Gs, pts: pts, rho: rho + Gmax + 1400,
        hue: eigen ? 2 : KAT[d[0]].hue };
    });
    // die kleinen MUDE-Welten zuerst (nah an MUDE), dann die großen Bezirke zuerst
    defs.slice().sort(function (a, b) { return (b.id === "eigen") - (a.id === "eigen") || b.rho - a.rho; }).forEach(function (d) {
      var best = null;
      for (var dist = inner + d.rho + 600; !best; dist += 1200) {
        for (var k = 0; k <= 30 && !best; k++) {
          var ang = (d.pref + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6) * Math.PI / 180;
          var cx = Math.cos(ang) * dist, cy = Math.sin(ang) * dist;
          var free = discs.every(function (o) { return Math.hypot(o.x - cx, o.y - cy) >= o.r + d.rho + 900; });
          if (free) { best = [cx, cy]; }
        }
      }
      d.x = Math.round(best[0]); d.y = Math.round(best[1]); d.r = d.rho;
      discs.push({ x: d.x, y: d.y, r: d.rho });
      d.list.forEach(function (o, i) {
        var D = d.id === "eigen"
          ? addDrawer(o, "eigen", d.Gs[i], 2, o.name, EIGEN_SUB[o.special] || "nur bei MUDE", "eigen")
          : addDrawer(o, "uni", d.Gs[i], KAT[o.kat].hue, o.real.erde, o.real.untertitel, d.id);
        place(D, d.x + d.pts[i][0], d.y + d.pts[i][1]);
      });
      districts.push(d);
    });
    drawers.forEach(function (D) { RB = Math.max(RB, Math.hypot(D.x, D.y) + D.G); });
    RB += 3000;

    // Universen: Namen auf Deutsch, Kreis für die Trefferfläche
    drawers.forEach(function (D) {
      if (D.kind === "uni") { D.obj.name = D.obj.real.erde; D.obj.sub = D.obj.real.untertitel; }
      D.obj.r = D.G * 0.06;
    });
    // Die MUDE-Schubladen werden gleich gebaut (die Geschichte braucht ihre Plätze sofort)
    ensureBodies(DM); ensureBodies(DC); ensureBodies(DK);
  }

  // Ab welchem Zoom eine Schublade aufgeht (sie füllt dann gut 80 % der kürzeren Bildschirmseite)
  // (Auf breiten Bildschirmen steht links die Karte der Schublade – gerechnet wird mit dem Platz daneben.)
  // (Auf breiten Bildschirmen steht links die Karte der Schublade, am Handy unten – gerechnet
  //  wird mit dem freien Platz daneben bzw. darüber.)
  function freeBox() {
    var w = W || 800, h = H || 600, phone = w <= 640;
    var left = w > 900 ? 360 : 0, top = phone ? 250 : 110, bottom = phone ? h - 84 - 175 : h - 100;
    return { cx: (left + w) / 2, cy: (top + bottom) / 2, w: w - left, h: Math.max(200, bottom - top) };
  }
  function zOpen(D) { var f = freeBox(); return 0.44 * Math.max(240, Math.min(f.w, f.h)) / D.G; }
  // Kamera für eine offene Schublade: so, dass sie mitten im freien Platz liegt
  function drawerCam(D, z) { var f = freeBox(); return [D.x - (f.cx - W / 2) / z, D.y - (f.cy - H / 2) / z]; }

  function onRing(D, r, a) { return [D.x + Math.cos(a) * r, D.y + Math.sin(a) * r * SQ]; }

  // Ein Himmelskörper in einer Schublade, der auf ein Objekt der Daten zeigt
  // (dieselben Reiche können in zwei Schubladen liegen – je eine eigene Lage)
  function proxy(src, D, xy, extra) {
    var p = Object.create(src);
    p.x = Math.round(xy[0]); p.y = Math.round(xy[1]); p.inD = D; p._fv = 0; p.vis = undefined; p._f = 0;
    if (extra) { Object.keys(extra).forEach(function (k) { p[k] = extra[k]; }); }
    return p;
  }

  function starOf(D) {
    var m = D.obj.real && D.obj.real.mk && D.obj.real.mk[0];
    var txt = m && m.sonne ? m.sonne : "";
    var name = txt ? txt.replace(/^\d+\s*/, "").replace(/^\(|\)$/g, "").trim() : "";
    if (D.kind === "mude") { name = "MUDE-Zentralstern"; }
    else if (D.kind === "creator") { name = "Creator-Stern"; }
    else if (D.kind === "community") { name = "Community-Stern"; }
    if (!name) { name = "Sonne"; }
    var w = (txt + " " + name).toLowerCase();
    var hue = /rot/.test(w) ? 10 : (/blau/.test(w) ? 212 : (/weiß|weiss/.test(w) ? 56 : (/orange/.test(w) ? 28 : 44)));
    if (D.kind === "creator") { hue = 140; }
    if (D.kind === "community") { hue = 300; }
    return { id: D.id + ":stern", type: "stern", name: name, sonneText: txt, x: D.x, y: D.y, r: D.G * 0.07, hue: hue,
      seed: Art.hash(D.obj.seed || 5, 17), children: [], inD: D };
  }

  // Der feste Aufbau einer Schublade
  function ensureBodies(D) {
    if (D.bodies) { return D.bodies; }
    var G = D.G, b = [], rings = [];
    var rr = Art.rng(Art.hash(D.obj.seed || 1, 404));
    function add(o) { b.push(o); D.byId[o.id] = o; bodyHome[o.id] = D; return o; }
    D.star = add(starOf(D));
    var rE = G * 0.27, aE = Math.PI;
    var earthXY = onRing(D, rE, aE);
    var kids = D.obj.kids || [];

    if (D.kind === "uni" || D.kind === "eigen") {
      rings.push(rE);
      D.earth = add(proxy(D.obj, D, earthXY, { r: G * 0.055, erde: true }));
      // Orte auf der Erde: kleine Markierungen rund um die Erde (unten bleibt Platz für ihren Namen)
      var places = kids.filter(function (k) { return k.type === "place"; });
      places.forEach(function (k, i) {
        var a = Math.PI / 2 + 0.75 + (i + 0.5) / places.length * (TAU - 1.5);
        var rp = D.earth.r * (2.3 + (i % 2) * 0.75);
        add(proxy(k, D, [earthXY[0] + Math.cos(a) * rp, earthXY[1] + Math.sin(a) * rp * SQ], { r: Math.max(8, G * 0.011), home: D.obj }));
      });
      // Planeten und Monde: auf bis zu fünf Bahnen
      var planets = kids.filter(function (k) { return k.kat === "planet"; });
      var nP = Math.min(5, Math.max(1, Math.ceil(planets.length / 6)));
      var offs = [];
      for (var j = 0; j < nP; j++) { rings.push(G * (nP > 1 ? lerp(0.4, 0.6, j / (nP - 1)) : 0.48)); offs.push(rr() * TAU); }
      var perP = []; planets.forEach(function (k, i) { (perP[i % nP] = perP[i % nP] || []).push(k); });
      perP.forEach(function (list, j) {
        var rO = G * (nP > 1 ? lerp(0.4, 0.6, j / (nP - 1)) : 0.48);
        list.forEach(function (k, m) {
          add(proxy(k, D, onRing(D, rO, offs[j] + m / list.length * TAU), { r: Math.max(12, G * 0.024), home: D.obj }));
        });
      });
      // Reiche und Dimensionen (ohne die Sonderorte): auf ein bis zwei Bahnen weiter draußen
      var realms = kids.filter(function (k) { return k.type === "realm" && !SONDER_BY_LEX[k.real.name]; });
      var nR = realms.length > 14 ? 2 : 1;
      for (var jr = 0; jr < nR && realms.length; jr++) { rings.push(G * (nR > 1 ? 0.68 + jr * 0.09 : 0.72)); }
      var offR = rr() * TAU;
      realms.forEach(function (k, i) {
        var jr2 = i % nR, cnt = Math.ceil(realms.length / nR);
        var rO = G * (nR > 1 ? 0.68 + jr2 * 0.09 : 0.72);
        add(proxy(k, D, onRing(D, rO, offR + jr2 * 0.4 + Math.floor(i / nR) / cnt * TAU), { r: Math.max(12, G * 0.018), home: D.obj }));
      });
      // Kosmische Wesen dieser Welt (Wesen ohne Heimat stehen bei 616)
      var beings = realObjs.filter(function (o) { return o.type === "being" && (o.near === D.obj || (!o.near && D.obj.real && D.obj.real.nr === "616")); });
      beings.forEach(function (k, i) {
        var a = (-90 + 36) * Math.PI / 180 + i / Math.max(1, beings.length) * TAU;
        add(proxy(k, D, onRing(D, G * 0.835, a), { r: Math.max(12, G * 0.022), home: D.obj }));
      });
    }

    if (D.kind === "mude") {
      // MUDE: Zentralstern, die MUDE-Erde, Montrigor (der Funke), Delta-38 – und der Lichtfaden der Geschichte
      rings.push(rE);
      core.x = Math.round(earthXY[0]); core.y = Math.round(earthXY[1]); core.r = G * 0.065; core.inD = D;
      D.earth = add(core);
      if (montrigor) {
        var mp = onRing(D, G * 0.2, 0);
        montrigor.x = Math.round(mp[0]); montrigor.y = Math.round(mp[1]); montrigor.r = G * 0.03; montrigor.inD = D;
        add(montrigor);
      }
      if (DATA && DATA.mude && DATA.mude.delta38) {
        var dp = onRing(D, G * 0.19, -Math.PI / 2);
        var delta = { id: "delta-38-e", type: "world", kat: "mude", name: "Delta-38 e", x: Math.round(dp[0]), y: Math.round(dp[1]),
          r: G * 0.022, kind: "crystal", hue: 168, ring: true, tilt: -0.35, inhabited: false, moons: moonList(1, rr), seed: 3838,
          delta: DATA.mude.delta38, inD: D };
        mudeDelta = delta;
        add(delta);
      }
      // Lichtfaden: von der MUDE-Erde aus spiralförmig nach außen
      var thread = storyNodes.concat([future]);
      var extra = fixed.filter(function (o) { return o.id === "fragezeichen"; })[0];
      if (extra) { thread.push(extra); }
      var turns = clamp(thread.length / 16, 1.1, 3.2);
      var nodeR = 52 * G / 2600;
      thread.forEach(function (o, k) {
        var t = thread.length > 1 ? k / (thread.length - 1) : 0;
        var p = onRing(D, G * lerp(0.36, 0.8, t), Math.PI + t * turns * TAU);
        o.x = Math.round(p[0]); o.y = Math.round(p[1]); o.inD = D;
        o.r = o.type === "story" ? nodeR : (o === future ? nodeR * 1.3 : nodeR * 0.7);
        add(o);
      });
      // Denkmäler am Rand, zwischen den Sonderorten
      ["tag0", "timely"].forEach(function (id, i) {
        var m = fixed.filter(function (o) { return o.id === id; })[0];
        if (!m) { return; }
        var p = onRing(D, G * 0.88, (-90 + 36 + i * 144) * Math.PI / 180);
        m.x = Math.round(p[0]); m.y = Math.round(p[1]); m.r = G * 0.024; m.inD = D;
        add(m);
      });
      ship.inD = D;
      add(ship);
    }

    if (D.kind === "creator" || D.kind === "community") {
      var worlds = D.kind === "creator" ? creatorWorlds : COMMUNITY_LIST.map(function (e, i) {
        var seed = Art.hash(String(e.name).length, i, 4711);
        var o = { id: "community-" + String(e.name).toLowerCase().replace(/[^a-z0-9]+/g, "-"), type: "world", kat: "mude",
          name: e.name, sub: e.titel || "", community: e, seed: seed, ring: false, tilt: 0, moons: [] };
        realLook(o, (e.text || "") + " " + (e.titel || ""), Art.rng(seed));
        if (e.farbe !== undefined) { o.hue = e.farbe; }
        return o;
      });
      worlds.forEach(function (o, i) {
        var p = onRing(D, G * (0.34 + (i % 2) * 0.24), -Math.PI / 2 + i * 2.399963);
        o.x = Math.round(p[0]); o.y = Math.round(p[1]); o.r = G * (D.kind === "creator" ? 0.085 : 0.075); o.inD = D;
        add(o);
      });
      rings.push(G * 0.34);
      if (worlds.length > 1) { rings.push(G * 0.58); }
      // ein freier Platz für den Nächsten
      var n = worlds.length;
      var pf = onRing(D, G * (0.34 + (n % 2) * 0.24), -Math.PI / 2 + n * 2.399963);
      add({ id: D.id + ":platz", type: "join", kat: "mude", inD: D, x: Math.round(pf[0]), y: Math.round(pf[1]), r: G * 0.06, seed: 77 + n,
        name: D.kind === "creator" ? "Platz für dich" : "Bald: Community-Welten",
        platz: D.kind === "creator" ? "" : "Hier entstehen bald die ersten Community-Welten. Jede neue Welt macht diese Schublade ein Stück größer." });
    }

    // Die fünf Sonderorte – in jedem Universum an denselben Stellen
    if (D.kind === "uni" || D.kind === "eigen" || D.kind === "mude") {
      var belegt = (D.obj.real && D.obj.real.sonder) || [];
      SONDER.forEach(function (s, k) {
        var p = onRing(D, G * 0.93, (-90 + k * 72) * Math.PI / 180);
        var realm = belegt.indexOf(s.key) >= 0 ? realObjs.filter(function (o) { return o.type === "realm" && o.real.name === s.lex; })[0] : null;
        if (realm) {
          add(proxy(realm, D, p, { r: Math.max(14, G * 0.03), home: D.obj, sonder: s, name: s.name }));
        } else {
          add({ id: D.id + ":" + s.key, type: "sonder", kat: "std", inD: D, sonder: s, leer: true, name: s.name,
            x: Math.round(p[0]), y: Math.round(p[1]), r: Math.max(12, G * 0.026), hue: s.hue, seed: Art.hash(k, 61) });
        }
      });
    }
    D.rings = rings;
    D.bodies = b;
    return b;
  }

  // Wohin gehört ein Ding aus den Daten (Planet, Reich, Wesen)? In die Schublade seiner Welt.
  function homeDrawer(o) {
    if (o.inD) { return o.inD; }
    if (drawerOf[o.id]) { return drawerOf[o.id]; }
    if (bodyHome[o.id]) { return bodyHome[o.id]; }
    var home = o.parent || o.near || (o.type === "being" ? uniByNr["616"] : null) || (o.parent && o.parent.parent);
    return home && home.drawer ? home.drawer : null;
  }

  // Das Ding, wie es in einer Schublade liegt (bei Reichen, die in zwei Welten vorkommen, die offene zuerst)
  function bodyFor(o) {
    if (o.inD) { return o; }
    if (openD && openD.bodies && openD.byId[o.id]) { return openD.byId[o.id]; }
    var D = homeDrawer(o);
    if (!D) { return o; }
    ensureBodies(D);
    return D.byId[o.id] || o;
  }

  buildReal();
  // Gezählt, gelistet und gefiltert werden die Schubladen
  countable = drawers.map(function (D) { return D.obj; });

  /* ================================================================== FILTER
     Welche Welten zu sehen sind. Die Auswahl gilt für beide Fassungen des
     Multiversums, wird im Browser gemerkt und steht in der Adresse
     (#filter=videospiele), damit man sie teilen kann.                        */
  /* Oben stehen vier Schalter (Multiversum 2.0):
       Hauptuniversen          die sechs großen Marvel-Welten           Standard: an
       Alle Erden anzeigen     alle echten Marvel-Erden (mit den Haupt) Standard: aus
       MUDE-Projekt            alles, was MUDE selbst erfunden hat      Standard: an
       Unlogisches ausblenden  Zufallswelten, Witz-/Meta-Welten und
                               ungeprüfte Einträge verschwinden         Standard: an
     MUDE-Welten sind nie „unlogisch“: Ist MUDE an, bleiben sie sichtbar.
     Darunter (aufklappbar, „Mehr Filter“) die feinen Chips wie bisher.        */
  var FILTER_KEY = "mude-multiversum-filter-2";
  var STATUS = [["aktiv", "aktiv"], ["zerstoert", "zerstört"], ["unbekannt", "unbekannt"]];
  var GRADE = [["OFF-Story", "Nummer steht direkt im Comic, Film oder Spiel"], ["OFF-HB", "Nummer aus einem offiziellen Handbuch"],
    ["OFF-Extern", "von Regie oder Studio genannt, nicht im Werk selbst"], ["DB", "Zuordnung der Fan-Wiki Marvel Database"],
    ["ohne", "Welt hat (noch) keine Nummer"]];
  var HASH_NAMES = { haupt: "hauptuniversen", comic: "comics", spider: "spider-verse", mcu: "mcu", film: "filme", serie: "serien",
    spiel: "videospiele", medien: "medien", planet: "planeten", reich: "reiche", wesen: "wesen", mude: "mude", zufall: "zufall" };
  // Die Chips unter „Mehr Filter“: Haupt, MUDE und Zufall regeln jetzt die Schalter
  var CHIP_KATS = KATS.filter(function (k) { return k.id !== "haupt" && k.id !== "mude" && k.id !== "zufall"; });
  var SWITCHES = [
    ["haupt", "Hauptuniversen", "Die sechs großen Marvel-Welten: Comics, MCU, Ultimate …"],
    ["alle", "Alle Erden anzeigen", "Alle echten Marvel-Erden aus Comics, Filmen, Serien und Spielen"],
    ["mude", "MUDE-Projekt", "Alles, was MUDE selbst erfunden hat: Erde-31081939, Geschichte, Creator, Community"],
    ["unlogisch", "Unlogisches ausblenden", "Nur logische Welten: blendet Gag-, Kids- und abgedrehte Welten aus (dazu Zufallswelten und ungeprüfte Einträge)"]
  ];
  var SWITCH_DEFAULT = { haupt: true, alle: false, mude: true, unlogisch: true };

  /* Feinfilter: Gruppen mit Untergruppen. Eine Gruppe lässt sich ganz aus- und
     einschalten oder aufklappen und Stück für Stück wählen. Die ersten acht
     betreffen die Erden (Schubladen), die letzten zwei das, was in einer
     Schublade liegt. Die Untergruppe jeder Erde steht in den Daten („unter“). */
  var FEIN = [
    { id: "comics", name: "Comics", hue: 266, subs: [["comic-haupt", "Hauptwelten (616, 1610, 6160)"], ["comic-alt", "Alternative Realitäten"], ["comic-corps", "Captain-Britain-Corps & Exiles"]] },
    { id: "mcu", name: "MCU Filme & Serien", hue: 216, subs: [["mcu-haupt", "MCU-Hauptwelten (199999, 838, 828)"], ["mcu-zweige", "Zweige & Varianten"]] },
    { id: "whatif", name: "What If…?", hue: 190, subs: [["whatif-serie", "What If…? (Serie)"], ["whatif-comic", "What If? (Comics)"]] },
    { id: "spider", name: "Spider-Man & Spider-Verse", hue: 352, subs: [["spider", "Spider-Verse"]] },
    { id: "serien", name: "Serien & Animation", hue: 174, subs: [["anim-modern", "Marvel Animationsserien"], ["anim-retro", "Retro & Klassiker (Animation)"], ["anim-kids", "Kids & Junior"], ["realserien", "Realserien"]] },
    { id: "filme", name: "Filme außerhalb des MCU", hue: 26, subs: [["filme", "Sony, Fox & Co."]] },
    { id: "spiele", name: "Videospiele", hue: 104, subs: [["spiele", "Videospiele"]] },
    { id: "medien", name: "Weitere Medien", hue: 318, subs: [["medien", "Romane, Musical, Parks …"]] },
    { id: "sonder", name: "Sonderorte & Dimensionen", hue: 286, innen: true, subs: [["sonder-tva", "TVA"], ["sonder-dunkel", "Dunkle Dimension"], ["sonder-quanten", "Quantenebene"], ["sonder-anderswelt", "Anderswelt"], ["sonder-nexus", "Omniversal Nexus"], ["reiche", "weitere Reiche & Dimensionen"]] },
    { id: "inhalt", name: "Planeten, Orte & Wesen", hue: 196, innen: true, subs: [["planeten", "Planeten & Monde"], ["orte", "Orte auf der Erde"], ["wesen", "Kosmische Wesen"]] }
  ];
  var FEIN_SUBS = [];
  FEIN.forEach(function (g) { g.subs.forEach(function (sb) { FEIN_SUBS.push(sb[0]); }); });
  var feinOffen = {};     // welche Gruppen im Filterfeld aufgeklappt sind
  var filter = { kat: {}, status: {}, grad: {}, unter: {}, q: "", sort: "nah", haupt: true, alle: false, mude: true, unlogisch: true };
  var filterVersion = 1;

  function filterAll() {
    KATS.forEach(function (k) { filter.kat[k.id] = true; });
    STATUS.forEach(function (s) { filter.status[s[0]] = true; });
    GRADE.forEach(function (g) { filter.grad[g[0]] = true; });
    SWITCHES.forEach(function (s) { filter[s[0]] = SWITCH_DEFAULT[s[0]]; });
    FEIN_SUBS.forEach(function (id) { filter.unter[id] = true; });
    filter.q = "";
  }
  filterAll();

  function allOn(map, list) { return list.every(function (e) { return map[e.id || e[0]]; }); }
  function switchesDefault() { return SWITCHES.every(function (s) { return filter[s[0]] === SWITCH_DEFAULT[s[0]]; }); }
  function feinDefault() { return FEIN_SUBS.every(function (id) { return filter.unter[id]; }); }
  function filterIsDefault() { return switchesDefault() && feinDefault() && allOn(filter.kat, KATS) && allOn(filter.status, STATUS) && allOn(filter.grad, GRADE) && !filter.q; }

  function normText(s) {
    return String(s).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function searchKey(o) {
    if (o._key) { return o._key; }
    var d = o.real, parts = [o.name, o.sub || "", o.alias || ""];
    if (d) {
      parts.push(d.name, d.titel || "", (d.nrs || []).join(" "), (d.nrs || []).map(function (n) { return "erde " + n + " earth " + n; }).join(" "),
        d.helden || "", d.db || "", d.typ || "", d.alt || "");
      (d.mk || []).forEach(function (m) { parts.push(m.name, m.nr); });
    }
    if (o.data) { parts.push(o.data.title, o.data.dateLabel); }
    if (o.words) { parts.push(o.words); }
    if (o.role) { parts.push(o.role, o.handle || ""); }
    o._key = normText(parts.join(" "));
    return o._key;
  }

  // Wozu gehört dieses Ding? mude · zufall · erde (echtes Universum) · koerper (Planet, Reich, Wesen)
  function groupOf(o) {
    if (o.inD && !o.real && o.kat !== "mude") { return "teil"; }     // Sonne, leere Sonderorte: wie ihre Schublade
    if (o.kat === "mude") { return "mude"; }
    if (o.kat === "zufall" || o.type === "galaxy" || o.raum) { return "zufall"; }
    if (o.real && o.kids) { return "erde"; }
    if (o.real) { return "koerper"; }
    return "mude";
  }

  // Untergruppe eines Dings in einer Schublade (für „Sonderorte & Dimensionen“, „Planeten, Orte & Wesen“)
  function innenGruppe(o) {
    if (o.sonder) { return "sonder-" + o.sonder.key; }
    if (o.type === "realm") { return SONDER_BY_LEX[o.real.name] ? "sonder-" + SONDER_BY_LEX[o.real.name].key : "reiche"; }
    if (o.type === "place") { return "orte"; }
    if (o.type === "being") { return "wesen"; }
    return "planeten";
  }

  // Ist diese echte Erde nach den Schaltern und Chips zu sehen?
  function erdePasses(d) {
    if (d === forcedReal) { return true; }
    var ok = d.kat === "haupt" ? (filter.haupt || filter.alle) : filter.alle;
    if (ok && filter.unlogisch && (d.unlogisch || d.kids)) { ok = false; }
    if (ok && d.unter && filter.unter[d.unter] === false) { ok = false; }
    if (ok && d.zustand && !filter.status[d.zustand]) { ok = false; }
    if (ok && d.grad && !filter.grad[d.grad]) { ok = false; }
    return ok;
  }

  // Passt dieses Ding zur Auswahl?
  function passes(o) {
    if (o._fv === filterVersion) { return o._pass; }
    var g = groupOf(o), ok;
    if (g === "teil") {
      ok = passes(o.inD.obj) && !(o.sonder && filter.unter["sonder-" + o.sonder.key] === false);
    }
    else if (g === "mude") { ok = filter.mude; }
    else if (g === "zufall") { ok = !filter.unlogisch || o.gesucht; }
    else if (g === "erde") { ok = erdePasses(o.real); }
    else {
      // Planeten, Reiche, Wesen: ihr Chip muss an sein, und ihre Welt muss zu sehen sein
      ok = filter.unter[innenGruppe(o)] !== false;
      var home = o.home || o.parent || o.near || null;
      if (ok && home && home.real) { ok = erdePasses(home.real); }
      else if (ok && !home) { ok = filter.haupt || filter.alle; }
    }
    // Die Suche im Filter gilt für die Schubladen selbst – was darin liegt, bleibt dort sichtbar
    if (ok && filter.q && o.drawer && o.drawer.obj === o && o.real !== forcedReal) {
      var key = searchKey(o), words = filter.q.split(" ");
      ok = words.every(function (w) { return key.indexOf(w) >= 0; });
    }
    o._fv = filterVersion;
    o._pass = ok;
    return ok;
  }

  function saveFilter() {
    try {
      if (filterIsDefault()) { localStorage.removeItem(FILTER_KEY); }
      else { localStorage.setItem(FILTER_KEY, filterToString()); }
    } catch (e) { /* egal */ }
    writeHash();
  }

  // Die Adresse: Filter und die offene Schublade (#erde=616&erden=alle)
  function drawerKey(D) {
    if (D.kind === "mude") { return "31081939"; }
    if (D.kind === "creator") { return "creator"; }
    if (D.kind === "community") { return "community"; }
    if (D.obj.real) { return D.obj.real.nr || D.obj.id; }
    return D.obj.special || D.obj.id;
  }
  function drawerByKey(k) {
    k = String(k || "").toLowerCase();
    for (var i = 0; i < drawers.length; i++) {
      var D = drawers[i];
      if (drawerKey(D).toLowerCase() === k || D.obj.id.toLowerCase() === k) { return D; }
    }
    return null;
  }
  function writeHash() {
    try {
      var parts = [];
      if (typeof openD !== "undefined" && openD) { parts.push("erde=" + encodeURIComponent(drawerKey(openD))); }
      if (!filterIsDefault()) { parts.push(filterToString()); }
      var s = parts.length ? "#" + parts.join("&") : "";
      if (window.history && window.history.replaceState && s !== window.location.hash) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search + s);
      }
    } catch (e2) { /* egal */ }
  }

  // erden=alle&mude=aus&unlogisch=aus&filter=videospiele,filme&status=zerstoert&grad=off-story&q=spider
  function filterToString() {
    var parts = [];
    if (filter.haupt !== SWITCH_DEFAULT.haupt || filter.alle !== SWITCH_DEFAULT.alle) {
      parts.push("erden=" + (filter.alle ? "alle" : (filter.haupt ? "haupt" : "keine")));
    }
    if (!filter.mude) { parts.push("mude=aus"); }
    if (!filter.unlogisch) { parts.push("unlogisch=aus"); }
    if (!feinDefault()) { parts.push("ohne=" + FEIN_SUBS.filter(function (id) { return !filter.unter[id]; }).join(",")); }
    if (!allOn(filter.kat, CHIP_KATS)) { parts.push("filter=" + CHIP_KATS.filter(function (k) { return filter.kat[k.id]; }).map(function (k) { return HASH_NAMES[k.id]; }).join(",")); }
    if (!allOn(filter.status, STATUS)) { parts.push("status=" + STATUS.filter(function (s) { return filter.status[s[0]]; }).map(function (s) { return s[0]; }).join(",")); }
    if (!allOn(filter.grad, GRADE)) { parts.push("grad=" + GRADE.filter(function (g) { return filter.grad[g[0]]; }).map(function (g) { return g[0].toLowerCase(); }).join(",")); }
    if (filter.q) { parts.push("q=" + encodeURIComponent(filter.q)); }
    return parts.join("&");
  }

  function filterFromString(str) {
    if (!str || str.indexOf("=") < 0) { return false; }
    var found = false;
    str.split("&").forEach(function (pair) {
      var kv = pair.split("="), k = kv[0], vals = decodeURIComponent(kv[1] || "").toLowerCase().split(",");
      if (k === "erden") {
        found = true;
        filter.alle = vals[0] === "alle";
        filter.haupt = vals[0] !== "keine";
      } else if (k === "ohne") {
        found = true;
        FEIN_SUBS.forEach(function (id) { filter.unter[id] = vals.indexOf(id) < 0; });
      } else if (k === "mude" || k === "unlogisch") {
        found = true;
        filter[k] = vals[0] !== "aus";
      } else if (k === "filter") {
        found = true;
        CHIP_KATS.forEach(function (c) { filter.kat[c.id] = vals.indexOf(HASH_NAMES[c.id]) >= 0 || vals.indexOf(c.id) >= 0; });
      } else if (k === "status") {
        found = true;
        STATUS.forEach(function (s) { filter.status[s[0]] = vals.indexOf(s[0]) >= 0 || vals.indexOf(s[1]) >= 0; });
      } else if (k === "grad") {
        found = true;
        GRADE.forEach(function (g) { filter.grad[g[0]] = vals.indexOf(g[0].toLowerCase()) >= 0; });
      } else if (k === "q") {
        found = true;
        filter.q = normText(decodeURIComponent(kv[1] || ""));
      }
    });
    return found;
  }

  // Beim Laden: erst die Adresse (geteilter Link), sonst die gemerkte Auswahl
  var filterFromHash = filterFromString(window.location.hash.slice(1));
  if (!filterFromHash) {
    try { filterFromString(localStorage.getItem(FILTER_KEY) || ""); } catch (e) { /* egal */ }
  }

  /* ================================================================ KAMERA */
  var W = 0, H = 0, DPR = 1;
  var cam = { x: -200, y: 0, z: 0.85 };
  var vel = { x: 0, y: 0 };
  var fly = null;
  var time = 0;
  var pointer = { x: -9999, y: -9999, inside: false };
  var hover = null;
  var visibleObjs = [];
  var visibleGals = [];
  var keys = {};
  var comets = [];
  var nextComet = 2;
  var warpFx = 0;
  var corePulse = 0;
  var goldMode = false;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    if (GL && GL.aktiv) { GL.groesse(W, H); }
  }

  function toScreen(x, y) { return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; }
  function toWorld(px, py) { return [(px - W / 2) / cam.z + cam.x, (py - H / 2) / cam.z + cam.y]; }

  var zoomFocus = [0, 0];   // wohin zuletzt gezoomt wurde – dort bricht die Spiegelwand zuerst
  function zoomAt(px, py, factor) {
    var before = toWorld(px, py);
    zoomFocus = before;
    cam.z = clamp(cam.z * factor, MIN_Z, MAX_Z);
    var after = toWorld(px, py);
    cam.x += before[0] - after[0];
    cam.y += before[1] - after[1];
    // Wer auf eine Galaxie zu zoomt, wird zu ihr hingezogen – so geht ihre Schublade auf
    if (factor > 1 && !openD) {
      var D = drawerAt(before[0], before[1]);
      if (D) {
        var k = 1 - Math.pow(1 / factor, 1.1);
        cam.x += (D.x - cam.x) * k;
        cam.y += (D.y - cam.y) * k;
      }
    }
  }

  // Welche (sichtbare) Schublade liegt an dieser Stelle?
  function drawerAt(x, y) {
    var best = null, bd = Infinity;
    drawers.forEach(function (D) {
      var d = Math.hypot(D.x - x, D.y - y) / D.G;
      if (d < 1.15 && d < bd && passes(D.obj)) { bd = d; best = D; }
    });
    return best;
  }

  // Der Zoom wird logarithmisch geflogen – sonst rast man durch die Ebenen
  function flyTo(x, y, z, dur, then, ziel) {
    fly = { fx: cam.x, fy: cam.y, fz: cam.z, tx: x, ty: y, tz: clamp(z || cam.z, MIN_Z, MAX_Z), t: 0,
      dur: reduced ? 0.01 : (dur || 1.1), then: then, ziel: ziel || null, arc: 0 };
    vel.x = vel.y = 0;
  }

  // Wie nah muss man heran, damit dieses Ding gut zu sehen ist?
  function viewZoom(o) {
    var z = clamp(105 / Math.max(8, o.r), 0.75, 3.4);
    if (GL && GL.aktiv && GL.zoomFuer) { z = Math.max(z, GL.zoomFuer(o)); }
    return clamp(z, MIN_Z, MAX_Z);
  }

  // Hinfliegen – bei weiten Strecken erst hinaus, hinüber und wieder hinein.
  // Unterwegs zeigt die Anzeige oben links „noch 4.218 Lj bis Erde-838“.
  // Ziel ist eine Schublade (dann geht sie auf) oder ein Ding darin (dann
  // öffnet sich danach sein Fenster).
  function travelTo(o, z, quiet) {
    hideHelp();
    if (!o) { return; }
    var whole = !!(o.drawer && o.drawer.obj === o);
    if (!whole) { o = bodyFor(o); }
    var D = whole ? o.drawer : o.inD || null;
    showAnyway(D, o);
    // Spiegel-Gang: Hypersprung zum Splitter, er zerbricht – dahinter die Schublade
    if (GL && GL.gang && GL.aktiv && D && (GL.modus() !== "schublade" || D !== openD)) {
      closePanel();
      var ziel = o;
      if (GL.modus() === "schublade") { openD = null; renderDrawerCard(); }
      GL.springe(D, function () {
        enterDrawer(D);
        if (!whole) { window.setTimeout(function () { travelTo(ziel, z, quiet); }, 250); }
      });
      return;
    }
    var zz, tx = o.x, ty = o.y;
    if (whole) { zz = zOpen(D) * 1.02; var dc = drawerCam(D, zz); tx = dc[0]; ty = dc[1]; quiet = true; }
    else if (D) { zz = clamp(Math.max(z || 0, 64 / Math.max(6, o.r)), zOpen(D) * 1.25, 3.2); }
    else { zz = Math.max(z || 0, viewZoom(o)); }
    var done = quiet ? null : function () { openPanel(o); };
    var d = Math.hypot(tx - cam.x, ty - cam.y);
    if (reduced || d > 900000) { warpTo(tx, ty, zz); if (done) { done(); } return; }
    closePanel();
    // neben das Fenster rücken, das gleich aufgeht (auf dem Handy: darüber)
    var ox = quiet ? 0 : (W > 700 ? 190 / zz : 0), oy = quiet ? 0 : (W > 700 ? 0 : 110 / zz);
    flyTo(tx + ox, ty + oy, zz, clamp(0.85 + Math.log(1 + d / 1400) * 0.62, 1.1, 3.6), done, o);
    var zLow = Math.min(cam.z, zz);
    if (d * zLow > Math.max(W, H) * 1.1) { fly.arc = clamp(Math.max(W, H) / (d * 1.45), MIN_Z * 3, zLow); }
  }

  // Wohin die Reise geht, soll auch zu sehen sein – notfalls gegen den Filter
  function showAnyway(D, o) {
    if (!D || passes(D.obj)) { return; }
    if (D.obj.kat === "mude") {
      filter.mude = true;
      applyFilter();
      toast("„MUDE-Projekt“ ist wieder eingeschaltet");
    } else if (D.obj.real) {
      forcedReal = D.obj.real;
      filterVersion++;
      toast(D.line1 + " wird gezeigt, obwohl der Filter sie ausblendet");
    }
  }

  function warpTo(x, y, z) {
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
    cam.z = z || 0.8;
    vel.x = vel.y = 0;
    fly = null;
  }

  /* ========================================================== ENTDECKUNGEN */
  var STORE = "mvd-multiversum-v1";
  var found = new Set();
  try { (JSON.parse(localStorage.getItem(STORE)) || []).forEach(function (id) { found.add(id); }); } catch (e) { /* leer */ }
  var flags = {};
  try { flags = JSON.parse(localStorage.getItem("mvd-multiversum-flags")) || {}; } catch (e) { flags = {}; }
  function saveFlags() { try { localStorage.setItem("mvd-multiversum-flags", JSON.stringify(flags)); } catch (e) { /* egal */ } }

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
    toastTimer = window.setTimeout(function () { toastEl.classList.remove("is-on"); }, 3000);
  }

  function once(flag, msg) {
    if (flags[flag]) { return; }
    flags[flag] = true;
    saveFlags();
    toast(msg);
  }

  /* =================================================================== BILDER
     Aufwendige Dinge (Planeten-Oberflächen, Galaxien, Leuchten, Comic-Bilder)
     werden einmal in ein kleines Canvas gemalt und danach nur noch
     hineinkopiert. Planeten gibt es in mehreren Auflösungen: zoomt man
     heran, wird eine schärfere Fassung nachgemalt. */
  var imgCache = new Map(), imgPixels = 0;
  // Die scharfen Fassungen sind groß – deshalb zählt nicht nur die Anzahl, sondern auch die Fläche
  var IMG_BUDGET = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ? 14e6 : 46e6;
  function cached(key, make) {
    var c = imgCache.get(key);
    if (c) { imgCache.delete(key); imgCache.set(key, c); return c; }
    c = make();
    imgCache.set(key, c);
    imgPixels += c.width * c.height;
    while ((imgCache.size > 260 || imgPixels > IMG_BUDGET) && imgCache.size > 1) {
      var oldKey = imgCache.keys().next().value, old = imgCache.get(oldKey);
      imgPixels -= old.width * old.height;
      imgCache.delete(oldKey);
    }
    return c;
  }

  function glowImg(rgb) {
    return cached("glow:" + rgb, function () {
      var c = document.createElement("canvas");
      c.width = c.height = 128;
      var g = c.getContext("2d");
      var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(" + rgb + ",1)");
      gr.addColorStop(0.35, "rgba(" + rgb + ",0.35)");
      gr.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      return c;
    });
  }

  function hueRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return Math.round(f(0) * 255) + "," + Math.round(f(8) * 255) + "," + Math.round(f(4) * 255);
  }

  function glow(x, y, r, rgb, alpha) {
    if (r <= 0.5) { return; }
    var prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.drawImage(glowImg(rgb), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prev;
  }

  function planetImg(o, screenR) {
    // Größen in echten Bildpunkten (Retina zählt mit); nah herangezoomt bis 1024
    var buckets = [24, 48, 96, 192, 384, 768, 1024];
    var b = buckets[buckets.length - 1], want = screenR * DPR;
    for (var i = 0; i < buckets.length; i++) { if (buckets[i] >= want) { b = buckets[i]; break; } }
    return cached("pl:" + o.seed + ":" + o.kind + ":" + b, function () { return renderPlanet(o, b); });
  }

  function renderPlanet(o, R) {
    var pad = 1.32, S = Math.ceil(R * 2 * pad);
    var c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    var cx = S / 2, cy = S / 2;
    var r = Art.rng((o.seed ^ 0x2f6b) >>> 0);
    var h = o.hue;

    var atm = g.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * pad);
    atm.addColorStop(0, hsl(o.kind === "lava" ? 20 : h, 90, 68, 0.5));
    atm.addColorStop(1, hsl(h, 90, 60, 0));
    g.fillStyle = atm;
    g.fillRect(0, 0, S, S);

    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.clip();

    var pal = {
      terra: [hsl(h, 70, 62), hsl(h, 75, 38), hsl(h + 10, 80, 12)],
      ocean: [hsl(h, 85, 60), hsl(h, 85, 32), hsl(h + 10, 90, 10)],
      gas: [hsl(h, 70, 72), hsl(h + 15, 60, 45), hsl(h + 30, 60, 14)],
      lava: ["#7f1d1d", "#2a0a06", "#0a0303"],
      ice: [hsl(h, 70, 92), hsl(h, 55, 70), hsl(h + 10, 50, 28)],
      desert: [hsl(h, 70, 70), hsl(h - 6, 60, 45), hsl(h - 10, 60, 16)],
      crystal: [hsl(h, 80, 78), hsl(h, 70, 45), hsl(h + 20, 80, 14)],
      comic: [hsl(h, 90, 66), hsl(h, 85, 48), hsl(h, 80, 20)]
    }[o.kind] || [hsl(h, 70, 62), hsl(h, 70, 38), hsl(h, 70, 12)];
    var base = g.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R * 1.05);
    base.addColorStop(0, pal[0]);
    base.addColorStop(0.55, pal[1]);
    base.addColorStop(1, pal[2]);
    g.fillStyle = base;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);

    var i, k;
    if (o.kind === "gas") {
      for (i = 0; i < 14; i++) {
        var by = cy - R + (i + r()) * (2 * R / 14), bh = R * (0.04 + r() * 0.12);
        g.fillStyle = hsl(h + (r() - 0.5) * 50, 60, 35 + r() * 40, 0.35);
        g.beginPath();
        g.moveTo(cx - R, by);
        for (k = 0; k <= 20; k++) { g.lineTo(cx - R + (k / 20) * 2 * R, by + Math.sin(k * 0.9 + i) * bh * 0.4); }
        g.lineTo(cx + R, by + bh);
        g.lineTo(cx - R, by + bh);
        g.fill();
      }
      g.fillStyle = hsl(h + 25, 80, 60, 0.7);
      g.beginPath();
      g.ellipse(cx + (r() - 0.5) * R, cy + (r() - 0.2) * R * 0.6, R * 0.2, R * 0.1, 0, 0, TAU);
      g.fill();
      g.strokeStyle = hsl(h + 25, 80, 85, 0.5);
      g.lineWidth = R * 0.02;
      g.stroke();
    } else if (o.kind === "terra" || o.kind === "ocean") {
      var nc = o.kind === "ocean" ? 6 : 10;
      for (i = 0; i < nc; i++) {
        var px = cx + (r() - 0.5) * 1.8 * R, py = cy + (r() - 0.5) * 1.6 * R, cr = R * (o.kind === "ocean" ? 0.06 : 0.12) * (0.6 + r());
        g.fillStyle = r() < 0.7 ? hsl(110 + r() * 40, 40, 32 + r() * 12) : hsl(32 + r() * 12, 45, 38);
        for (k = 0; k < 9; k++) {
          g.beginPath();
          g.arc(px + (r() - 0.5) * cr * 2.4, py + (r() - 0.5) * cr * 1.8, cr * (0.5 + r() * 0.8), 0, TAU);
          g.fill();
        }
      }
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.beginPath(); g.ellipse(cx, cy - R * 0.95, R * 0.5, R * 0.14, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(cx, cy + R * 0.97, R * 0.4, R * 0.1, 0, 0, TAU); g.fill();
      for (i = 0; i < 18; i++) {
        g.fillStyle = "rgba(255,255,255," + (0.18 + r() * 0.35).toFixed(2) + ")";
        g.beginPath();
        g.ellipse(cx + (r() - 0.5) * 2 * R, cy + (r() - 0.5) * 2 * R, R * (0.08 + r() * 0.22), R * (0.02 + r() * 0.05), (r() - 0.5) * 0.6, 0, TAU);
        g.fill();
      }
    } else if (o.kind === "lava") {
      g.lineCap = "round";
      for (i = 0; i < 16; i++) {
        var lx = cx + (r() - 0.5) * 2 * R, ly = cy + (r() - 0.5) * 2 * R;
        g.beginPath();
        g.moveTo(lx, ly);
        for (k = 0; k < 5; k++) { lx += (r() - 0.5) * R * 0.4; ly += (r() - 0.5) * R * 0.4; g.lineTo(lx, ly); }
        g.strokeStyle = "rgba(251,146,60,0.9)";
        g.lineWidth = R * (0.015 + r() * 0.03);
        g.shadowColor = "#f97316";
        g.shadowBlur = R * 0.08;
        g.stroke();
      }
      g.shadowBlur = 0;
    } else if (o.kind === "ice") {
      for (i = 0; i < 26; i++) {
        var gx2 = cx + (r() - 0.5) * 2 * R, gy2 = cy + (r() - 0.5) * 2 * R, gr2 = R * (0.08 + r() * 0.3);
        var ig = g.createRadialGradient(gx2, gy2, 0, gx2, gy2, gr2);
        ig.addColorStop(0, r() < 0.6 ? "rgba(255,255,255,0.55)" : hsl(h + 8, 70, 45, 0.4));
        ig.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = ig;
        g.beginPath(); g.ellipse(gx2, gy2, gr2 * (1 + r()), gr2 * 0.6, (r() - 0.5) * 1.2, 0, TAU); g.fill();
      }
      g.lineCap = "round";
      for (i = 0; i < 34; i++) {
        var ix = cx + (r() - 0.5) * 2 * R, iy = cy + (r() - 0.5) * 2 * R;
        g.beginPath();
        g.moveTo(ix, iy);
        for (k = 0; k < 4; k++) { ix += (r() - 0.5) * R * 0.3; iy += (r() - 0.5) * R * 0.3; g.lineTo(ix, iy); }
        g.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.75)" : hsl(h + 10, 70, 35, 0.45);
        g.lineWidth = Math.max(0.6, R * (0.006 + r() * 0.01));
        g.stroke();
      }
    } else if (o.kind === "desert") {
      for (i = 0; i < 10; i++) {
        g.strokeStyle = hsl(h - 8, 50, 30 + r() * 20, 0.35);
        g.lineWidth = R * 0.04;
        g.beginPath();
        g.arc(cx + (r() - 0.5) * R, cy + R * 1.2, R * (0.8 + i * 0.12), Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      }
      for (i = 0; i < 12; i++) {
        var kx = cx + (r() - 0.5) * 1.7 * R, ky = cy + (r() - 0.5) * 1.7 * R, kr = R * (0.03 + r() * 0.09);
        g.fillStyle = "rgba(0,0,0,0.22)";
        g.beginPath(); g.arc(kx, ky, kr, 0, TAU); g.fill();
        g.fillStyle = "rgba(255,255,255,0.12)";
        g.beginPath(); g.arc(kx - kr * 0.2, ky - kr * 0.2, kr * 0.7, 0, TAU); g.fill();
      }
    } else if (o.kind === "crystal") {
      // viele kleine, geschliffene Facetten – jede mit eigenem Lichtverlauf
      for (i = 0; i < 90; i++) {
        var fx = cx + (r() - 0.5) * 2 * R, fy = cy + (r() - 0.5) * 2 * R, fs = R * (0.04 + r() * 0.11), fa = r() * TAU;
        var fc = Math.cos(fa), fn = Math.sin(fa);
        g.beginPath();
        g.moveTo(fx + fc * fs * 1.5, fy + fn * fs * 1.5);
        g.lineTo(fx - fn * fs * 0.6, fy + fc * fs * 0.6);
        g.lineTo(fx - fc * fs * 1.5, fy - fn * fs * 1.5);
        g.lineTo(fx + fn * fs * 0.6, fy - fc * fs * 0.6);
        g.closePath();
        var fg = g.createLinearGradient(fx - fs, fy - fs, fx + fs, fy + fs);
        fg.addColorStop(0, hsl(h + (r() - 0.5) * 50, 95, 86, 0.5));
        fg.addColorStop(1, hsl(h + (r() - 0.5) * 50, 85, 40, 0.12));
        g.fillStyle = fg;
        g.fill();
        g.strokeStyle = "rgba(240,249,255,0.28)";
        g.lineWidth = Math.max(0.4, R * 0.004);
        g.stroke();
      }
      for (i = 0; i < 14; i++) {
        var sx2 = cx + (r() - 0.5) * 1.7 * R, sy2 = cy + (r() - 0.5) * 1.7 * R, ss = R * (0.02 + r() * 0.04);
        g.fillStyle = "rgba(255,255,255,0.85)";
        g.beginPath();
        g.moveTo(sx2, sy2 - ss * 2.4); g.lineTo(sx2 + ss * 0.4, sy2 - ss * 0.4); g.lineTo(sx2 + ss * 2.4, sy2);
        g.lineTo(sx2 + ss * 0.4, sy2 + ss * 0.4); g.lineTo(sx2, sy2 + ss * 2.4); g.lineTo(sx2 - ss * 0.4, sy2 + ss * 0.4);
        g.lineTo(sx2 - ss * 2.4, sy2); g.lineTo(sx2 - ss * 0.4, sy2 - ss * 0.4);
        g.closePath(); g.fill();
      }
    } else if (o.kind === "comic") {
      var step = R / 9;
      for (var hx = cx - R; hx < cx + R; hx += step) {
        for (var hy = cy - R; hy < cy + R; hy += step) {
          var dd = Math.hypot(hx - (cx - R * 0.4), hy - (cy - R * 0.4)) / (2 * R);
          g.fillStyle = "rgba(255,255,255,0.35)";
          g.beginPath(); g.arc(hx, hy, step * 0.42 * Math.max(0, 1 - dd), 0, TAU); g.fill();
        }
      }
    }

    // Feine Körnung, damit keine Fläche glatt wie Plastik wirkt
    if (R >= 48) {
      var grains = Math.min(2600, Math.round(R * R * 0.03));
      for (i = 0; i < grains; i++) {
        var qx = cx + (r() - 0.5) * 2 * R, qy = cy + (r() - 0.5) * 2 * R, qs = Math.max(0.5, R * 0.006 * (0.5 + r()));
        g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,10,0.09)";
        g.fillRect(qx, qy, qs, qs);
      }
    }
    // Glanzlicht oben links und dunkler Rand (Kugelform)
    var hl = g.createRadialGradient(cx - R * 0.42, cy - R * 0.44, 0, cx - R * 0.42, cy - R * 0.44, R * 0.75);
    hl.addColorStop(0, "rgba(255,255,255,0.26)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hl;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    var limb = g.createRadialGradient(cx, cy, R * 0.62, cx, cy, R);
    limb.addColorStop(0, "rgba(0,0,10,0)");
    limb.addColorStop(1, "rgba(0,0,10,0.5)");
    g.fillStyle = limb;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Nachtseite + Stadtlichter
    var sh = g.createLinearGradient(cx - R * 0.6, cy - R * 0.6, cx + R, cy + R);
    sh.addColorStop(0.42, "rgba(0,0,8,0)");
    sh.addColorStop(1, "rgba(0,0,8,0.85)");
    g.fillStyle = sh;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (o.inhabited) {
      for (i = 0; i < 70; i++) {
        var ax = cx + (r() - 0.5) * 2 * R, ay = cy + (r() - 0.5) * 2 * R;
        if ((ax - cx) + (ay - cy) < R * 0.45 || Math.hypot(ax - cx, ay - cy) > R * 0.97) { continue; }
        g.fillStyle = r() < 0.8 ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.9)";
        var ls = Math.max(0.6, R * (0.008 + r() * 0.01));
        g.fillRect(ax, ay, ls, ls);
      }
    }
    g.restore();

    g.lineWidth = o.kind === "comic" ? Math.max(1.5, R * 0.06) : Math.max(1, R * 0.025);
    g.strokeStyle = o.kind === "comic" ? "#05060c" : hsl(h, 90, 82, 0.4);
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.stroke();
    return c;
  }

  function galaxyImg(g) {
    return cached("gal:" + g.id, function () {
      var S = g.S || 360, c = document.createElement("canvas");
      c.width = c.height = S;
      var x = c.getContext("2d"), cx = S / 2, cy = S / 2;
      var r = Art.rng(g.seed);
      var halo = x.createRadialGradient(cx, cy, 0, cx, cy, S * 0.5);
      halo.addColorStop(0, hsl(g.hue, 80, 65, 0.35));
      halo.addColorStop(1, hsl(g.hue, 80, 50, 0));
      x.fillStyle = halo;
      x.fillRect(0, 0, S, S);
      x.globalCompositeOperation = "lighter";
      var n = Math.round((g.kind === "spiral" ? 3400 : 2400) * S / 360);
      for (var i = 0; i < n; i++) {
        var t, ang, rad, px, py;
        if (g.kind === "spiral") {
          var arm = i % g.arms;
          t = Math.pow(r(), 0.85);
          ang = g.rot + arm * (TAU / g.arms) + t * g.twist * 4 + (r() - 0.5) * 0.55 * (1.1 - t);
          rad = t * S * 0.45;
          px = cx + Math.cos(ang) * rad + (r() - 0.5) * 6;
          py = cy + Math.sin(ang) * rad + (r() - 0.5) * 6;
        } else if (g.kind === "ellipse") {
          t = Math.pow(r(), 1.6);
          ang = r() * TAU;
          px = cx + Math.cos(ang) * t * S * 0.42;
          py = cy + Math.sin(ang) * t * S * 0.28;
        } else {
          var cl = Math.floor(r() * 5);
          var ccx = cx + Math.cos(cl * 1.7 + g.rot) * S * 0.18, ccy = cy + Math.sin(cl * 2.3 + g.rot) * S * 0.15;
          t = r();
          px = ccx + (r() - 0.5) * S * 0.25;
          py = ccy + (r() - 0.5) * S * 0.25;
        }
        var warm = t < 0.18;
        x.fillStyle = warm ? "rgba(255,236,190," + (0.5 + r() * 0.4).toFixed(2) + ")" :
          hsl(g.hue + (r() - 0.5) * 60, 85, 65 + r() * 25, 0.25 + (1 - t) * 0.5);
        var sz = r() < 0.04 ? 2.4 : (0.7 + r() * 1.1);
        x.fillRect(px, py, sz, sz);
        if (r() < 0.012) {
          x.fillStyle = "rgba(244,114,182,0.7)";
          x.beginPath(); x.arc(px, py, 2.2, 0, TAU); x.fill();
        }
      }
      var coreG = x.createRadialGradient(cx, cy, 0, cx, cy, S * 0.12);
      coreG.addColorStop(0, "rgba(255,248,230,0.95)");
      coreG.addColorStop(1, hsl(g.hue, 80, 60, 0));
      x.fillStyle = coreG;
      x.fillRect(0, 0, S, S);
      if (g.gx === 0 && g.gy === 0) {
        x.fillStyle = "rgba(226,35,26,0.9)";
        x.beginPath(); x.arc(cx, cy, 4, 0, TAU); x.fill();
      }
      return c;
    });
  }

  // Comic-Bild eines Splitters – in der Schärfe, die gerade gebraucht wird
  // (Zoom und Pixeldichte des Bildschirms zählen mit, Stufen bis 1024).
  function artImg(seed, screenSize) {
    var buckets = [128, 256, 512, 1024];
    var b = buckets[buckets.length - 1], want = (screenSize || 256) * DPR;
    for (var i = 0; i < buckets.length; i++) { if (buckets[i] >= want) { b = buckets[i]; break; } }
    return cached("art:" + seed + ":" + b, function () {
      var c = document.createElement("canvas");
      c.width = c.height = b;
      Art.paint(c.getContext("2d"), 0, 0, b, Art.rng(seed >>> 0));
      return c;
    });
  }

  /* ========================================================== DETAILFENSTER */
  var openObj = null;
  var lastFocus = null;

  function sentences(t) {
    return (t.match(/[^.!?]+[.!?]+["“”]*/g) || [t]).map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 30 && s.length < 260; });
  }

  function distanceLy(o) { return Math.hypot(o.x, o.y) / 10; }

  function title(t) { return '<h2 class="mv-panel__title" id="mv-panel-title" tabindex="-1">' + esc(t) + "</h2>"; }
  function kicker(t) { return '<p class="mv-panel__kicker">' + esc(t) + "</p>"; }
  function para(t) { return '<div class="mv-panel__text"><p>' + esc(t) + "</p></div>"; }

  /* ---- Bausteine für die Fenster der echten Welten ---- */
  var objById = {};
  realObjs.forEach(function (o) { objById[o.id] = o; });
  drawers.forEach(function (D) {
    objById[D.obj.id] = D.obj;
    (D.bodies || []).forEach(function (b) { if (!objById[b.id]) { objById[b.id] = b; } });
  });
  fixed.forEach(function (o) { if (o.id && !objById[o.id]) { objById[o.id] = o; } });
  var GRADE_TIP = {};
  GRADE.forEach(function (g) { GRADE_TIP[g[0]] = g[1]; });
  var ZUSTAND_NAME = { aktiv: "aktiv", zerstoert: "zerstört", unbekannt: "Status unbekannt" };

  // Die Entfernung steht bei allem – berechnet aus der Lage auf der Karte.
  function distText(o) { return fmt(distanceLy(o)) + " Lj"; }
  function distLine(o) {
    return '<p class="mv-panel__dist"><span>Entfernung zu MUDE</span><strong>' + distText(o) + '</strong>' +
      '<em title="Aus der Lage auf der Karte berechnet. Marvel selbst nennt keine Entfernungen zwischen Universen.">MUDE-Wert</em></p>';
  }
  function badge(cls, text, tip) {
    return '<span class="mv-badge mv-badge--' + cls + '"' + (tip ? ' title="' + esc(tip) + '"' : "") + ">" + esc(text) + "</span>";
  }
  function statRows(rows) {
    var h = rows.filter(function (r) { return r[1]; }).map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("");
    return h ? '<dl class="mv-panel__stats">' + h + "</dl>" : "";
  }
  function section(head, text) { return text ? "<h4>" + esc(head) + "</h4><p>" + esc(text) + "</p>" : ""; }
  function goBtn(o, text, cls) {
    return '<button class="btn btn--' + (cls || "ghost") + '" type="button" data-go="obj:' + esc(o.id) + '">' + esc(text) + "</button>";
  }
  function kidChips(head, list) {
    if (!list.length) { return ""; }
    return '<h4>' + esc(head) + ' (' + list.length + ')</h4><p class="mv-kids">' + list.map(function (k) {
      return '<button class="mv-kid" type="button" data-go="obj:' + esc(k.id) + '">' + esc(k.name) + "</button>";
    }).join("") + "</p>";
  }
  // MittelKaps Text: kommt immer zusätzlich dazu, nie anstelle der Lexikon-Angaben
  function mkBlocks(list) {
    var h = "";
    (list || []).forEach(function (m) {
      if (!m.text) { return; }
      h += '<div class="mv-mk"><p class="mv-mk__head">MittelKap schreibt <span>' + esc(m.name) + "</span></p><p>" + esc(m.text) + "</p>" +
        '<p class="mv-mk__foot">' + esc(m.start) + (m.wer ? " · " + esc(m.wer) : "") + "</p>" +
        (m.zweifel ? '<p class="mv-mk__warn">Hinweis: Diese Beschreibung passt nicht zum Lexikon-Eintrag und ist noch nicht geprüft.</p>' : "") + "</div>";
    });
    return h;
  }
  // Monde, Sonne, Bewohner aus MittelKaps Daten – sichtbar als MUDE-Fanwert
  function fanBlock(m) {
    if (!m) { return ""; }
    return '<div class="mv-fan"><p class="mv-fan__head">MUDE-Steckbrief <em>MUDE-Fanwerte</em></p>' +
      statRows([["Welt", m.welt], ["Monde", m.monde], ["Sonne", m.sonne], ["Bewohner", m.bewohner]]) +
      '<p class="mv-fan__foot">Aus MittelKaps MUDE-Sternenkarte. In keinem Marvel-Werk steht das so.</p></div>';
  }

  function realPanelHtml(o) {
    var d = o.real, h = "", t = "";
    if (o.type === "being") {
      h += kicker("Kosmisches Wesen · Leuchterscheinung") + title(d.name) + distLine(o);
      h += statRows([["Rolle", d.typ], ["Erstauftritt", d.erst], ["Schöpfer", d.schoepfer], ["Im MCU / in Filmen", d.medien],
        ["Erscheint bei", o.near ? o.near.name + " – " + o.near.sub : "im Ring um MUDE"]]);
      h += '<p class="mv-panel__note">Wesen und Wächter des Multiversums zeigen sich hier nur als Licht – nie als Figur.</p>';
      if (o.near) { h += '<p class="mv-panel__actions">' + goBtn(o.near, "Zu " + o.near.name, "red") + "</p>"; }
      return h;
    }
    if (o.kat === "planet" || o.kat === "reich") {
      var art = o.type === "place" ? "Ort auf der Erde" : (o.type === "realm" ? (o.art === "yggdrasil" ? "Reich von Yggdrasil" : "Dimension") : "Planet");
      h += kicker(art + (o.parent ? " · gehört zu " + o.parent.name : "")) + title(d.name);
      h += '<p class="mv-badges">' + (d.bereich ? badge("kat", d.bereich) : "") +
        (o.kat === "planet" && d.zustand !== "unbekannt" ? badge(d.zustand, ZUSTAND_NAME[d.zustand]) : "") + "</p>";
      h += distLine(o);
      h += statRows([["Universum", d.universum || (o.parent ? o.parent.name : "")], [o.type === "place" ? "Lage" : "Ort / Galaxie", d.ort],
        ["Typ", d.typ], ["Sonne", d.sonne], ["Monde", d.monde], ["Bewohner", d.bewohner],
        [o.type === "place" ? "Wer lebt / herrscht dort" : (o.art === "dimension" ? "Herrscher / Bewohner" : "Herrscher"), d.herrscher],
        ["Schöpfer", d.schoepfer], ["Erstauftritt", d.erst], ["Datum", d.datum], ["Status", d.status]]);
      t = section(o.art === "yggdrasil" ? "Wichtig" : "Wichtige Ereignisse", d.ereignisse) +
        section(o.art === "yggdrasil" ? "Im MCU" : (o.type === "place" ? "Im MCU / in Filmen" : "Film / TV / Spiele"), d.medien) +
        section("Extra-Info", d.extra);
      if (t) { h += '<div class="mv-panel__text">' + t + "</div>"; }
      var homes = [];
      if (o.parent) { homes.push(o.parent); }
      (d.auchin || []).forEach(function (n) { if (uniByNr[n] && homes.indexOf(uniByNr[n]) < 0) { homes.push(uniByNr[n]); } });
      if (homes.length) {
        h += '<p class="mv-panel__actions">' + homes.map(function (p, i) { return goBtn(p, "Zu " + p.name, i ? "ghost" : "red"); }).join("") + "</p>";
      }
      return h;
    }

    // ---- ein Universum ----
    h += kicker(KAT[d.kat].name + (d.medium ? " · " + d.medium : "")) + title(o.name);
    h += '<p class="mv-panel__sub">' + esc(d.name) + "</p>";
    h += '<p class="mv-badges">' + badge("grad", d.grad === "ohne" ? "ohne Nummer" : d.grad, GRADE_TIP[d.grad]) +
      badge(d.zustand, ZUSTAND_NAME[d.zustand]) +
      (d.nurmk ? badge("mk", "nur bei MittelKap", "Dieser Eintrag steht nur in MittelKaps Datenbank. Die Nummer ist mit der Marvel Database abgeglichen.") : "") + "</p>";
    h += distLine(o);
    h += statRows([["Nummer", d.nr ? d.titel : "keine"], ["Medium", d.medium], ["Schöpfer / Studio", d.schoepfer], ["Typ", d.typ],
      ["Erstauftritt", d.erst], ["Datum", d.datum], ["Status", d.status || (d.dbstatus ? d.dbstatus + " (laut Marvel Database)" : "")],
      ["Planeten / Orte", d.orte], ["Alte / andere Namen", d.alt], ["In der Marvel Database", d.db]]);
    t = section("Bekannte Helden", d.helden) + section("Wichtige Ereignisse", d.ereignisse) + section("Extra-Info", d.extra) +
      section("Avengers: Endgame – Encore", d.encore) + section("MUDE-Notiz", o.note);
    if (d.namen) {
      t += "<h4>Namensgeschichte</h4>" + d.namen.map(function (n) {
        return "<p><strong>" + esc(n[0]) + "</strong> – " + esc(n[1]) + " <em>(" + esc(n[2]) + ")</em></p>";
      }).join("");
    }
    var kids = o.kids || [];
    t += kidChips("Planeten und Monde", kids.filter(function (k) { return k.kat === "planet"; }));
    t += kidChips("Reiche und Dimensionen", kids.filter(function (k) { return k.type === "realm"; }));
    t += kidChips("Orte auf der Erde", kids.filter(function (k) { return k.type === "place"; }));
    if (t) { h += '<div class="mv-panel__text">' + t + "</div>"; }
    h += mkBlocks(d.mk);
    h += fanBlock(d.mk && d.mk[0]);
    if (d.liste) {
      h += '<details class="mv-liste"><summary>' + esc(d.liste.titel) + " (" + d.liste.zeilen.length + ")</summary><div class=\"mv-liste__wrap\"><table><thead><tr>" +
        d.liste.kopf.map(function (k) { return "<th>" + esc(k) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        d.liste.zeilen.map(function (z) { return "<tr>" + z.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
        "</tbody></table></div></details>";
    }
    if (o.special && earthByNo[o.special]) {
      var all = Object.keys(earthByNo), got = all.filter(function (k) { return found.has(earthByNo[k].id) || earthByNo[k] === o; }).length;
      h += '<p class="mv-panel__note">Besondere Erden entdeckt: ' + got + " von " + all.length + "." +
        (o.special === "616" ? " Gefunden! Vielleicht auch, weil du „616“ getippt hast?" : "") + "</p>";
    }
    h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="near">Nachbarwelt besuchen</button>' +
      '<button class="btn btn--ghost" type="button" data-go="home">Zurück zu MUDE</button>' +
      (d.nr ? '<a class="btn btn--ghost" href="https://marvel.fandom.com/wiki/Earth-' + encodeURIComponent(d.nr) + '" target="_blank" rel="noopener">Marvel Database</a>' : "") + "</p>";
    return h;
  }

  // Fenster für die festen Teile einer Schublade: Sonne, leere Sonderorte, die Schublade selbst
  function drawerPartHtml(o) {
    var D = o.inD || o.drawer, h = "";
    if (D.kind === "mude" && o.type === "schublade") { return panelHtml(core); }
    if (o.type === "stern") {
      h += kicker("Sonne · " + D.line1) + title(o.name) + distLine(o);
      if (o.sonneText) {
        h += statRows([["Sonne", o.sonneText]]) +
          '<p class="mv-panel__note">Aus MittelKaps MUDE-Sternenkarte (MUDE-Fanwert). In keinem Marvel-Werk steht das so.</p>';
      } else {
        h += para(D.kind === "creator" ? "Um diesen Stern kreisen die Creator von MUDE – jeder mit seiner eigenen Welt."
          : (D.kind === "community" ? "Um diesen Stern werden die Welten der Community kreisen."
          : "Jede Schublade hat ihre Sonne in der Mitte. Für dieses Universum nennt Marvel keine eigene Sonne – sie steht hier als Mittelpunkt."));
      }
      return h;
    }
    if (o.type === "sonder") {
      h += kicker("Sonderort · " + D.line1) + title(o.name) +
        para("In diesem Universum nicht belegt: Weder Lexikon noch Marvel Database zeigen hier eine " + o.name + ". " +
          "Jede Schublade hält ihr trotzdem denselben Platz frei – so sieht man auf einen Blick, wo es sie gibt.");
      var where = drawers.filter(function (x) { return x.obj.real && (x.obj.real.sonder || []).indexOf(o.sonder.key) >= 0; });
      if (where.length) {
        h += '<p class="mv-panel__actions">' + where.map(function (x, i) { return goBtn(x.obj, "Zu " + x.line1, i ? "ghost" : "red"); }).join("") + "</p>";
      }
      return h;
    }
    // die Schublade selbst (Creator, Community)
    h += kicker("Schublade") + title(D.line1) + '<p class="mv-panel__sub">' + esc(D.line2) + "</p>";
    h += para(D.kind === "creator" ? "Hier hat jeder Creator von MUDE seine eigene Welt. Mit jedem neuen wird die Schublade voller – und größer."
      : "Hier entstehen die Welten der Community. Noch ist die Schublade klein – sie wächst mit jeder neuen Welt.");
    h += '<p class="mv-panel__actions"><a class="btn btn--red" href="creator-v3.html">Für Creator</a>' +
      '<a class="btn btn--discord" href="https://discord.gg/M64PfNtug2" target="_blank" rel="noopener">Zum MUDE-Discord</a></p>';
    return h;
  }

  function panelHtml(o) {
    if (o.type === "stern" || o.type === "sonder" || o.type === "schublade") { return drawerPartHtml(o); }
    if (o.real) {
      var hr = realPanelHtml(o);
      if (o.sonder) { hr = hr.replace('<p class="mv-panel__kicker">', '<p class="mv-panel__kicker">Sonderort ' + esc(o.sonder.name) + " · "); }
      return hr;
    }
    var h = panelHtmlOld(o);
    // Die Entfernung steht bei allem (außer beim Ursprung selbst)
    if (o.type !== "core") { h = h.replace("</h2>", "</h2>" + distLine(o)); }
    return h;
  }

  function panelHtmlOld(o) {
    var r = Art.rng(o.seed || Art.hash(7, o.x | 0, o.y | 0));
    var h = "";
    switch (o.type) {
      case "core":
        h += kicker("Der Ursprung · Universum " + core.special) + title("Marvel Universe DE");
        h += '<div class="mv-panel__text"><p>Ein Spiegel, viele Welten. MUDE verbindet deutsche Marvel-Creator – ' +
             'jede und jeder behält den eigenen Kanal, zusammen wird alles größer.</p>' +
             '<p>Nach rechts läuft der Lichtfaden mit der ganzen Geschichte. Links warten die Creator. ' +
             'Zoom ganz weit hinaus, und du siehst ganze Galaxien – zoom ganz nah heran, und du findest Dinge, die man sonst übersieht.</p></div>';
        h += '<dl class="mv-panel__stats"><dt>Universum</dt><dd>' + core.special + '</dd>' +
             (DATA ? "<dt>Mittelpunkt</dt><dd>Von hier aus wird jede Entfernung im Multiversum gemessen.</dd>" : "") + "</dl>";
        if (DATA && DATA.mude && DATA.mude.mude) { h += mkBlocks([DATA.mude.mude]) + fanBlock(DATA.mude.mude); }
        h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="story0">Geschichte entlangfliegen</button>' +
             '<a class="btn btn--ghost" href="geschichte-v3.html#zeitleiste">Als Text lesen</a>' +
             '<a class="btn btn--discord" href="https://discord.gg/M64PfNtug2" target="_blank" rel="noopener">Zum MUDE-Discord</a></p>';
        break;

      case "creator":
        h += kicker(o.role);
        if (o.img) { h += '<img class="mv-panel__avatar" src="' + esc(o.img) + '" alt="Kanalbild von ' + esc(o.name) + '" width="96" height="96">'; }
        h += title(o.name) + (o.bio ? para(o.bio) : "");
        if (o.children && o.children.length) { h += '<p class="mv-panel__note">Tipp: Zoom nah heran – um ' + esc(o.name) + ' kreist etwas.</p>'; }
        h += '<p class="mv-panel__actions">' + (o.url ? '<a class="btn btn--red" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.handle) + " auf YouTube</a>" : "") +
             (o.discord ? '<a class="btn btn--discord" href="' + esc(o.discord) + '" target="_blank" rel="noopener">Sein Discord-Server</a>' : "") + "</p>";
        break;

      case "satellite":
        h += kicker("Auf Umlaufbahn um " + o.parent.name) + title(o.name) + para(o.text);
        break;

      case "story":
        h += kicker(o.data.dateLabel + " · " + (o.index + 1) + " / " + storyNodes.length) + title(o.data.title);
        h += '<div class="mv-panel__text">' + o.data.html + "</div>";
        h += '<p class="mv-panel__actions">' +
             (o.index > 0 ? '<button class="btn btn--ghost" type="button" data-go="prev">◀ Früher</button>' : "") +
             (o.index < storyNodes.length - 1 ? '<button class="btn btn--red" type="button" data-go="next">Später ▶</button>' : "") +
             '<a class="btn btn--ghost" href="geschichte-v3.html#' + esc(o.id) + '">Auf der Geschichte-Seite</a></p>';
        break;

      case "future":
        h += kicker("Hier endet der Faden – vorerst") + title("Fortsetzung folgt");
        h += para("Die nächsten Kapitel werden gerade geschrieben. Jeder Creator, der dazukommt, verlängert den Faden ein Stück.");
        h += '<p class="mv-panel__actions"><a class="btn btn--red" href="creator-v3.html">Für Creator</a>' +
             '<button class="btn btn--ghost" type="button" data-go="home">Zurück zum Ursprung</button></p>';
        break;

      case "world":
        if (o.community) {
          h += kicker("Community-Welt" + (o.community.von ? " · von " + o.community.von : "")) + title(o.name);
          if (o.sub) { h += '<p class="mv-panel__sub">' + esc(o.sub) + "</p>"; }
          if (o.community.text) { h += para(o.community.text); }
          break;
        }
        var hero = pick(r, HEROES), twist = pick(r, TWISTS), feature = pick(r, FEATURES);
        h += kicker(o.own ? "Easter Egg · gibt es nur bei MUDE" :
          (o.text ? "Easter Egg · echte Erde aus dem Marvel-Multiversum" :
          (o.searched ? "Über die Suche gefunden" :
          (o.parent ? "Planet im System " + o.parent.name : (KIND_NAMES[o.kind] || "Eine andere Realität"))))) + title(o.name);
        h += '<canvas class="mv-panel__art" data-art="' + o.seed + '" width="480" height="480" aria-hidden="true"></canvas>';
        if (o.special === "616") {
          h += para("Die Hauptrealität. Hier spielen die Comics, die alles ins Rollen gebracht haben. Wer sie findet, hat genau hingeschaut.");
        } else if (o.special === "0815") {
          h += para("Die Standard-Erde. Hier passiert nichts Besonderes. Wirklich gar nichts. Keine Helden, keine Portale … oder?");
        } else if (o.text) {
          h += para(o.text);
        } else {
          h += '<div class="mv-panel__text"><p><strong>Was wäre, wenn ' + esc(hero) + " " + esc(twist) + "?</strong></p>" +
               "<p>" + esc(feature) + "</p></div>";
        }
        h += '<dl class="mv-panel__stats">' +
             "<dt>Typ</dt><dd>" + esc(KIND_NAMES[o.kind] || "Unbekannt") + (o.ring ? " mit Ringen" : "") + "</dd>" +
             "<dt>Monde</dt><dd>" + (o.moons ? o.moons.length : 0) + "</dd>" +
             "<dt>Bewohner</dt><dd>" + (o.inhabited ? (1 + Math.floor(r() * 14)) + "," + Math.floor(r() * 10) + " Mrd." : "keine bekannt") + "</dd></dl>";
        // MittelKap hat diesen Planeten der Karte in seine Datenbank aufgenommen – ein MUDE-eigener Eintrag
        if (o === mudeDelta && DATA && DATA.mude && DATA.mude.delta38) { h += mkBlocks([DATA.mude.delta38]); }
        if (o.special === "616") { h += '<p class="mv-panel__note">Gefunden! Vielleicht auch, weil du „616“ getippt hast?</p>'; }
        if (o.special && earthByNo[o.special]) {
          var all = Object.keys(earthByNo), got = all.filter(function (k) { return found.has(earthByNo[k].id) || earthByNo[k] === o; }).length;
          h += '<p class="mv-panel__note">Besondere Erden entdeckt: ' + got + " von " + all.length + ".</p>";
        }
        break;

      case "sun":
        h += kicker("Sonnensystem") + title(o.name);
        h += para("Ein Stern mit " + o.children.length + " Planeten. Zoom heran – jeder Planet lässt sich einzeln öffnen.");
        h += '<dl class="mv-panel__stats"><dt>Planeten</dt><dd>' + o.children.map(function (c) { return esc(c.name); }).join(", ") + "</dd>" +
             "<dt>Farbe</dt><dd>" + (o.hue > 180 ? "blauer Riese" : (o.hue > 35 ? "gelber Stern" : (o.hue > 20 ? "orangener Stern" : "roter Zwerg"))) + "</dd></dl>";
        break;

      case "galaxy":
        h += kicker(o.kind === "spiral" ? "Spiralgalaxie" : (o.kind === "ellipse" ? "Elliptische Galaxie" : "Irreguläre Galaxie")) + title(o.name);
        h += para(o.gx === 0 && o.gy === 0
          ? "Hier liegt der Ursprung, der Lichtfaden der Geschichte und die Creator. Zoom hinein, um sie zu finden."
          : "Zoom hinein: zwischen den Spiralarmen liegen Welten, Sonnen, Portale und vielleicht etwas Goldenes.");
        h += '<dl class="mv-panel__stats"><dt>Welten</dt><dd>etwa ' + fmt(o.worlds) + "</dd>" +
             "<dt>Durchmesser</dt><dd>" + fmt(o.R * 2 / 10) + " Lichtjahre</dd></dl>";
        h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="enter">Hineinzoomen</button></p>';
        break;

      case "shard":
        var e = STORY[o.entry];
        h += kicker("Splitter der Geschichte");
        if (e) {
          var pool = sentences(e.teaser + " " + (e.summary || ""));
          var quote = pool.length ? pool[Math.floor(r() * pool.length)] : e.title;
          h += title(e.dateLabel);
          h += '<blockquote class="mv-panel__quote">' + esc(quote) + "</blockquote>";
          h += para("Aus dem Eintrag „" + e.title + "“.");
          h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="entry:' + o.entry + '">Zum Eintrag fliegen</button>' +
               '<a class="btn btn--ghost" href="geschichte-v3.html#' + esc(e.id) + '">Ganzen Eintrag lesen</a></p>';
        } else {
          h += title("Ein leerer Splitter");
        }
        break;

      case "portal":
        h += kicker("Portal") + title(o.name);
        h += para("Dahinter liegt eine Gegend, " + fmt(Math.hypot(o.target.x - o.x, o.target.y - o.y) / 10) +
             " Lichtjahre entfernt. Was dort wartet, weiß niemand – auch dieses Portal nicht.");
        h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="portal">Durchreisen</button></p>';
        break;

      case "blackhole":
        h += kicker("Vorsicht") + title(o.name);
        h += para("Ein Schwarzes Loch. Wer hineinfällt, kommt sehr, sehr weit weg wieder heraus – ganz sicher an einem Ort, an dem noch niemand war.");
        h += '<p class="mv-panel__actions"><button class="btn btn--red" type="button" data-go="portal">Hineinspringen</button></p>';
        break;

      case "nebula":
        h += kicker("Nebel") + title(o.name);
        h += para(pick(r, ["Hier entstehen neue Welten. Ganz langsam.", "Wer lange genug hineinschaut, sieht Comic-Panels.",
          "Es riecht nach frisch gedrucktem Papier.", "Angeblich treiben hier die Splitter alter Trailer.", "Ein guter Ort zum Nachdenken."]));
        break;

      case "signal":
        h += kicker("Funkspruch empfangen") + title(o.name);
        h += '<blockquote class="mv-panel__quote">' + esc(pick(r, SIGNALS)) + "</blockquote>";
        break;

      case "relic":
        var rel = RELICS[o.relic] || RELICS[0];
        h += kicker("Fundstück") + title(rel.name);
        h += para("Treibt hier seit " + (2 + Math.floor(r() * 900)) + " Jahren. Niemand weiß, wem es gehört.");
        break;

      case "station":
        h += kicker("Außenposten") + title(o.name) + para(pick(r, STATION_LINES));
        break;

      case "gold":
        var golds = flags.gold || 0;
        h += kicker("Selten!") + title("Goldener Splitter");
        h += para("Einer der seltensten Splitter im ganzen Multiversum. Du hast bisher " + golds + (golds === 1 ? " goldenen Splitter" : " goldene Splitter") + " gefunden.");
        break;

      case "join":
        if (o.platz) { h += kicker("Freier Platz") + title(o.name) + para(o.platz); break; }
        h += kicker("Freier Platz") + title(o.name || "Dein Universum?");
        h += para("Du machst selbst Marvel-Content? Hier ist noch Platz für deinen Splitter – dein Kanal bleibt deiner, zusammen wird alles größer.");
        h += '<p class="mv-panel__actions"><a class="btn btn--red" href="creator-v3.html">So funktioniert es</a></p>';
        break;

      case "watcher":
        h += kicker("Selten gesehen") + title("Der Watcher");
        h += '<div class="mv-panel__text"><p>Du wurdest beobachtet. Bisher hast du ' + found.size +
             " Dinge entdeckt – und " + storyFound() + " von " + storyNodes.length + " Einträgen der Geschichte gefunden.</p>" +
             "<p>Der Watcher greift nie ein. Aber er notiert alles.</p></div>";
        break;

      case "monument":
        h += kicker("Versteckter Ort") + title(o.name) + para(o.text);
        if (o.link) { h += '<p class="mv-panel__actions"><a class="btn btn--red" href="' + esc(o.link) + '">Für Creator</a></p>'; }
        break;

      case "edge":
        h += kicker("Unglaublich weit draußen") + title(o.name) + para(o.text);
        break;

      case "ship":
        h += kicker("Raumschiff") + title(o.name) + para(o.text);
        break;
    }
    return h;
  }

  function openPanel(o) {
    if (!panel || !panelBody) { return; }
    if (!panel.hidden && openObj === o) { return; }
    openObj = o;
    if (panel.hidden) { lastFocus = document.activeElement; }
    if (o.type === "gold" && !found.has(o.id)) {
      flags.gold = (flags.gold || 0) + 1;
      saveFlags();
      toast("Goldener Splitter! (" + flags.gold + ")");
    }
    panelBody.innerHTML = panelHtml(o);
    panelBody.scrollTop = 0;
    panel.hidden = false;
    var art = panelBody.querySelector("canvas[data-art]");
    if (art) {
      // in voller Bildschirmschärfe malen
      var px = Math.round(art.clientWidth * (window.devicePixelRatio || 1)) || 480;
      art.width = art.height = Math.min(1024, Math.max(480, px));
      Art.paint(art.getContext("2d"), 0, 0, art.width, Art.rng(Number(art.getAttribute("data-art")) >>> 0));
    }
    var t = $("mv-panel-title");
    if (t) { t.focus({ preventScroll: true }); }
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
      else if (go === "enter" && openObj) { var g = openObj; closePanel(); flyTo(g.x, g.y, 0.2, 1.8); }
      else if (go === "portal" && openObj) {
        var t = openObj.target, bh = openObj.type === "blackhole";
        warpTo(t.x, t.y, bh ? 0.35 : 0.8);
        toast(bh ? "Spaghettifiziert … und wieder zusammengesetzt." : "Willkommen in einer neuen Gegend");
      }
      else if (go.indexOf("entry:") === 0) { goStory(Number(go.slice(6))); }
      else if (go.indexOf("obj:") === 0 && objById[go.slice(4)]) { travelTo(objById[go.slice(4)]); }
      else if (go === "near" && openObj) { var nb = neighbour(openObj); if (nb) { travelTo(nb); } }
    });
  }

  // Die nächste Schublade, die zur Auswahl passt und noch nicht besucht wurde (sonst einfach die nächste)
  function neighbour(from) {
    var fromD = from.drawer && from.drawer.obj === from ? from.drawer : (from.inD || homeDrawer(from));
    var fx = fromD ? fromD.x : from.x, fy = fromD ? fromD.y : from.y;
    var best = null, bestD = Infinity, bestNew = null, bestNewD = Infinity;
    drawers.forEach(function (D) {
      if (D === fromD || !passes(D.obj)) { return; }
      var d = Math.hypot(D.x - fx, D.y - fy);
      if (d < bestD) { bestD = d; best = D.obj; }
      if (!found.has(D.obj.id) && d < bestNewD) { bestNewD = d; bestNew = D.obj; }
    });
    return bestNew && bestNewD < bestD * 4 ? bestNew : best;
  }

  /* ================================================================ REISEN */
  // So weit draußen, dass alle sichtbaren Schubladen ins Bild passen
  function fitVisible() {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    drawers.forEach(function (D) {
      if (!passes(D.obj)) { return; }
      x0 = Math.min(x0, D.x - D.G * 1.5); x1 = Math.max(x1, D.x + D.G * 1.5);   // links und rechts: Platz für die Namen
      y0 = Math.min(y0, D.y - D.G); y1 = Math.max(y1, D.y + D.G * 1.8);   // unten stehen die Namen
    });
    if (x0 > x1) { return { x: 0, y: 0, z: 0.05 }; }
    var z = Math.min((W - 40) / (x1 - x0), (H - 260) / (y1 - y0));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 40 / Math.max(z, MIN_Z), z: clamp(z, MIN_Z, 0.2) };
  }

  function homeZoom() { return fitVisible().z; }

  function goHome() {
    closePanel();
    if (GL && GL.gang && GL.aktiv) {
      if (openD) { closeDrawer(); } else { GL.zumAnfang(); }
      return;
    }
    var f = fitVisible();
    if (Math.hypot(cam.x - f.x, cam.y - f.y) > Math.max(400000, RB * 3)) { warpTo(f.x, f.y, f.z); return; }
    flyTo(f.x, f.y, f.z, 1.4);
  }

  function goStory(i) {
    if (!storyNodes.length) { return; }
    i = clamp(i, 0, storyNodes.length - 1);
    travelTo(storyNodes[i]);
  }

  function currentStoryIndex() {
    if (!storyNodes.length || openD !== DM || cam.z < zOpen(DM) * 1.8) { return -1; }
    var best = -1, bestD = Infinity;
    storyNodes.forEach(function (n, i) {
      var d = Math.hypot(n.x - cam.x, n.y - cam.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    return bestD < DM.G * 0.25 ? best : -1;
  }

  function step(dir) {
    if (openObj && openObj.type === "story") { goStory(openObj.index + dir); return; }
    var i = currentStoryIndex();
    if (i < 0) { goStory(dir > 0 ? 0 : storyNodes.length - 1); return; }
    goStory(i + dir);
  }

  // Zufallssprung: in eine zufällige Schublade, die gerade zu sehen ist
  // (ohne „Unlogisches ausblenden“ manchmal auch weit hinaus in den Zufallsraum)
  function randomJump() {
    if (!filter.unlogisch && Math.random() < 0.3) {
      var a = Math.random() * TAU, d = RB + 30000 + Math.random() * 250000;
      warpTo(Math.cos(a) * d, Math.sin(a) * d, 0.5 + Math.random() * 0.5);
      toast("Zufallssprung · " + fmt(d / 10) + " Lichtjahre weit, mitten in den Zufallsraum");
      return;
    }
    var list = drawers.filter(function (D) { return D !== openD && passes(D.obj); });
    if (!list.length) { toast("Kein Ziel – der Filter blendet alles aus."); return; }
    var D = list[Math.floor(Math.random() * list.length)];
    if (GL && GL.gang && GL.aktiv) { toast("Zufallssprung · " + D.line1); travelTo(D.obj); return; }
    var dj = drawerCam(D, zOpen(D) * 1.02);
    warpTo(dj[0], dj[1], zOpen(D) * 1.02);
    toast("Zufallssprung · " + D.line1 + " · " + fmt(Math.hypot(D.x, D.y) / 10) + " Lj von MUDE");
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
      else if (gangAn()) { GL.fahren(id === "mv-zoom-in" ? 14 : -14); }
      else if (id === "mv-zoom-in") { zoomAt(W / 2, H / 2, 1.6); }
      else { zoomAt(W / 2, H / 2, 1 / 1.6); }
    });
  });

  var helpGone = false;
  function hideHelp() {
    if (helpGone || !helpEl) { return; }
    helpGone = true;
    window.setTimeout(function () { helpEl.classList.add("is-gone"); }, 1500);
  }

  /* ============================================================= ZEICHNEN */
  var labelsOff = false;     // in der offenen Schublade beschriftet drawBodyLabels (ohne Überdeckung)
  function label(txt, x, y, size, color, family, weight, force) {
    if (labelsOff && !force) { return; }
    ctx.font = (weight ? weight + " " : "") + Math.round(size) + "px " + (family || "Bangers, Impact, sans-serif");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var w = ctx.measureText(txt).width;
    ctx.fillStyle = "rgba(3,4,11,0.62)";
    var ph = size * 0.45;
    roundRect(x - w / 2 - ph, y - size * 0.72, w + ph * 2, size * 1.44, size * 0.5);
    ctx.fill();
    ctx.fillStyle = color || "#fff";
    ctx.fillText(txt, x, y + size * 0.04);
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
    ctx.globalAlpha *= a;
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

  /* Kleine Symbole (Fundstücke, Satelliten) */
  function icon(kind, x, y, s, hue) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, s * 0.12);
    var ink = "#05060c", lite = hsl(hue || 45, 90, 70);
    switch (kind) {
      case "shield":
        ctx.fillStyle = "#e2231a"; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
        ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, TAU); ctx.fill();
        ctx.fillStyle = "#1d4ed8"; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, TAU); ctx.fill();
        ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(-s, -s * 0.2); ctx.lineTo(s * 0.2, s); ctx.stroke();
        break;
      case "controller":
        ctx.fillStyle = "#334155"; roundRect(-s, -s * 0.55, s * 2, s * 1.1, s * 0.5); ctx.fill();
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(-s * 0.7, -s * 0.08, s * 0.5, s * 0.16); ctx.fillRect(-s * 0.53, -s * 0.25, s * 0.16, s * 0.5);
        ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.1, s * 0.13, 0, TAU); ctx.fill();
        ctx.fillStyle = "#22d3ee"; ctx.beginPath(); ctx.arc(s * 0.32, s * 0.12, s * 0.13, 0, TAU); ctx.fill();
        break;
      case "funko":
        ctx.fillStyle = "#94a3b8"; roundRect(-s * 0.6, -s * 0.1, s * 1.2, s * 1.1, s * 0.2); ctx.fill();
        ctx.strokeStyle = "#cbd5e1"; ctx.setLineDash([s * 0.2, s * 0.15]); ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        break;
      case "ticket":
        ctx.fillStyle = "#fbbf24"; ctx.rotate(-0.3); roundRect(-s, -s * 0.5, s * 2, s, s * 0.15); ctx.fill();
        ctx.strokeStyle = "#92400e"; ctx.setLineDash([s * 0.12, s * 0.1]); ctx.beginPath(); ctx.moveTo(s * 0.4, -s * 0.5); ctx.lineTo(s * 0.4, s * 0.5); ctx.stroke(); ctx.setLineDash([]);
        break;
      case "card":
        ctx.fillStyle = "#7c3aed"; ctx.rotate(0.2); roundRect(-s * 0.7, -s, s * 1.4, s * 2, s * 0.15); ctx.fill();
        ctx.strokeStyle = "#fde68a"; ctx.strokeRect(-s * 0.5, -s * 0.8, s, s * 1.6);
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.fill();
        break;
      case "note":
        ctx.fillStyle = "#fef08a"; ctx.rotate(-0.15); ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeStyle = "#a16207"; ctx.lineWidth = Math.max(0.8, s * 0.08);
        for (var l = 0; l < 3; l++) { ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.4 + l * s * 0.4); ctx.lineTo(s * 0.7, -s * 0.4 + l * s * 0.4); ctx.stroke(); }
        break;
      case "page":
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(-s * 0.75, -s, s * 1.5, s * 2);
        ctx.fillStyle = "#e2231a"; ctx.fillRect(-s * 0.6, -s * 0.85, s * 1.2, s * 0.45);
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(-s * 0.6, -s * 0.25, s * 0.55, s * 0.9); ctx.fillRect(s * 0.05, -s * 0.25, s * 0.55, s * 0.9);
        break;
      case "link":
        ctx.strokeStyle = "#818cf8"; ctx.lineWidth = Math.max(1.2, s * 0.22);
        ctx.beginPath(); ctx.ellipse(-s * 0.35, 0, s * 0.55, s * 0.3, -0.6, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(s * 0.35, 0, s * 0.55, s * 0.3, -0.6, 0, TAU); ctx.stroke();
        break;
      case "bot":
        ctx.fillStyle = "rgba(56,189,248,0.7)"; ctx.fillRect(-s * 1.7, -s * 0.25, s * 0.8, s * 0.5); ctx.fillRect(s * 0.9, -s * 0.25, s * 0.8, s * 0.5);
        ctx.fillStyle = lite; roundRect(-s * 0.8, -s * 0.6, s * 1.6, s * 1.2, s * 0.3); ctx.fill();
        ctx.fillStyle = ink; ctx.fillRect(-s * 0.45, -s * 0.2, s * 0.25, s * 0.25); ctx.fillRect(s * 0.2, -s * 0.2, s * 0.25, s * 0.25);
        ctx.strokeStyle = lite; ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(0, -s); ctx.stroke();
        ctx.fillStyle = hsl(hue || 0, 90, 60); ctx.beginPath(); ctx.arc(0, -s, s * 0.16, 0, TAU); ctx.fill();
        break;
      case "clock":
        ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
        ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(-time) * s * 0.7, Math.sin(-time) * s * 0.7); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.5); ctx.stroke();
        break;
      case "mug":
        ctx.fillStyle = "#f8fafc"; roundRect(-s * 0.7, -s * 0.7, s * 1.2, s * 1.5, s * 0.2); ctx.fill();
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = Math.max(1, s * 0.2); ctx.beginPath(); ctx.arc(s * 0.55, 0, s * 0.35, -1.2, 1.2); ctx.stroke();
        ctx.fillStyle = "#e2231a"; ctx.fillRect(-s * 0.55, -s * 0.2, s * 0.9, s * 0.3);
        break;
      case "voice":
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = Math.max(1, s * 0.18);
        for (var b = -3; b <= 3; b++) { var hh = s * (0.3 + 0.7 * Math.abs(Math.sin(time * 4 + b))); ctx.beginPath(); ctx.moveTo(b * s * 0.3, -hh); ctx.lineTo(b * s * 0.3, hh); ctx.stroke(); }
        break;
      case "trophy":
        ctx.fillStyle = "#e5e7eb";
        ctx.beginPath(); ctx.moveTo(-s * 0.7, -s); ctx.lineTo(s * 0.7, -s); ctx.lineTo(s * 0.45, 0); ctx.lineTo(-s * 0.45, 0); ctx.closePath(); ctx.fill();
        ctx.fillRect(-s * 0.12, 0, s * 0.24, s * 0.55); ctx.fillRect(-s * 0.5, s * 0.55, s, s * 0.25);
        ctx.strokeStyle = "#e5e7eb"; ctx.beginPath(); ctx.arc(-s * 0.7, -s * 0.6, s * 0.3, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(s * 0.7, -s * 0.6, s * 0.3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
        break;
      case "app":
        ctx.fillStyle = "#7c3aed"; roundRect(-s, -s, s * 2, s * 2, s * 0.45); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = Math.round(s * 0.8) + "px Bangers, Impact, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("MFU", 0, s * 0.05);
        break;
    }
    ctx.restore();
  }

  /* Sterne in vier Ebenen – die hintere wandert kaum mit, die vordere stark */
  var STAR_LAYERS = [
    { f: 0.04, cell: 110, n: 3, size: 0.8, a: 0.4, seed: 5, zf: 0.1 },
    { f: 0.12, cell: 140, n: 2, size: 1, a: 0.5, seed: 11, zf: 0.25 },
    { f: 0.3, cell: 190, n: 2, size: 1.4, a: 0.65, seed: 23, zf: 0.35 },
    { f: 0.6, cell: 260, n: 1, size: 2, a: 0.85, seed: 37, zf: 0.45 }
  ];

  function drawStars() {
    STAR_LAYERS.forEach(function (L) {
      var z = Math.pow(cam.z, L.zf);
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
            var tw = reduced ? 1 : 0.65 + 0.35 * Math.sin(time * (0.6 + b * 2) + b * 40);
            ctx.globalAlpha = L.a * tw * (0.4 + b * 0.6);
            ctx.fillStyle = b > 0.93 ? "#fde68a" : (b > 0.75 ? "#bae6fd" : (b > 0.7 ? "#fca5a5" : "#ffffff"));
            var s = L.size * (b > 0.9 ? 1.8 : 1);
            ctx.fillRect(sx, sy, s, s);
            if (b > 0.985 && L.size >= 1.4) {
              ctx.globalAlpha *= 0.5;
              ctx.fillRect(sx - s * 2, sy + s * 0.35, s * 5, s * 0.3);
              ctx.fillRect(sx + s * 0.35, sy - s * 2, s * 0.3, s * 5);
            }
          }
        }
      }
    });
    ctx.globalAlpha = 1;
  }

  function drawStrand(alpha) {
    if (!storyNodes.length || alpha <= 0) { return; }
    var pts = [[core.x, core.y]].concat(storyNodes.map(function (n) { return [n.x, n.y]; }), [[future.x, future.y]]);
    var sp = pts.map(function (p) { return toScreen(p[0], p[1]); });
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
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    trace();
    ctx.strokeStyle = "rgba(125,211,252,0.1)";
    ctx.lineWidth = Math.max(4, 26 * cam.z);
    ctx.stroke();
    ctx.strokeStyle = "rgba(186,230,253,0.35)";
    ctx.lineWidth = Math.max(1, 2 * cam.z);
    ctx.stroke();
    if (!reduced && cam.z > 0.15) {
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
    glow(p[0], p[1], r, hueRgb(n.hue, 80, 45), n.a);
    ctx.globalCompositeOperation = "source-over";
  }

  function drawBelt(b) {
    var p = toScreen(b.x, b.y), R = b.rad * cam.z;
    if (p[0] + R < -20 || p[0] - R > W + 20 || p[1] + R < -20 || p[1] - R > H + 20) { return; }
    var r = Art.rng(b.seed);
    ctx.fillStyle = "rgba(203,213,225,0.55)";
    for (var i = 0; i < 70; i++) {
      var a = b.a0 + r() * b.span + time * 0.01, d = R * (0.85 + r() * 0.3);
      var s = Math.max(0.8, (1 + r() * 3) * cam.z);
      ctx.fillRect(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * 0.6, s, s);
    }
  }

  function ringPath(x, y, R, tilt, front, color, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.8, R * 0.46, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.55, R * 0.38, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.lineWidth = width * 0.4;
    ctx.globalAlpha *= 0.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawPlanetBody(o, x, y, R) {
    var img = planetImg(o, R);
    var S = R * 2 * 1.32;
    if (o.ring) { ringPath(x, y, R, o.tilt, false, hsl(o.hue + 40, 70, 72, 0.75), Math.max(1, R * 0.14)); }
    ctx.drawImage(img, x - S / 2, y - S / 2, S, S);
    if (o.ring) { ringPath(x, y, R, o.tilt, true, hsl(o.hue + 40, 70, 72, 0.85), Math.max(1, R * 0.14)); }
    if (o.moons && R > 6) {
      o.moons.forEach(function (m, k) {
        var a = time * m.sp + k * 2.1 + o.seed % 7;
        var mx = x + Math.cos(a) * R * m.d, my = y + Math.sin(a) * R * m.d * 0.55;
        var mr = Math.max(1, R * m.s);
        var mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
        mg.addColorStop(0, "#f1f5f9");
        mg.addColorStop(1, "#475569");
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      });
    }
  }

  function emblem(x, y, fs, word) {
    ctx.font = Math.round(fs) + "px Anton, Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var w = ctx.measureText(word).width;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, 0, -0.07, 1, 0, 0);
    ctx.fillStyle = "#e2231a";
    ctx.fillRect(-w / 2 - fs * 0.25, -fs * 0.62, w + fs * 0.5, fs * 1.22);
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.fillText(word, x, y + fs * 0.04);
  }

  // Der Planet im Ursprung: eine erdähnliche Welt, auf der das Logo sitzt
  var CORE_WORLD = { seed: 20260109, kind: "terra", hue: 214, inhabited: true };

  var DRAW = {
    core: function (o, x, y, R) {
      var pulse = corePulse > 0 ? corePulse : 0;
      glow(x, y, R * 3.6, "37,99,235", 0.34);
      glow(x, y, R * 1.9, "226,35,26", 0.24 + pulse * 0.4);
      if (pulse > 0) {
        ctx.strokeStyle = "rgba(251,191,36," + pulse.toFixed(2) + ")";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, R * (1 + (1 - pulse) * 3), 0, TAU); ctx.stroke();
      }
      // zwei Bahnen mit Lichtperlen
      var b2;
      for (b2 = 0; b2 < 2; b2++) {
        var tilt = b2 ? -0.5 : 0.42, rx = R * (b2 ? 1.75 : 1.5), ry = rx * 0.34;
        ctx.strokeStyle = b2 ? "rgba(251,191,36,0.35)" : "rgba(125,211,252,0.45)";
        ctx.lineWidth = Math.max(0.8, R * 0.012);
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, tilt, 0, TAU); ctx.stroke();
        for (var bd = 0; bd < 3; bd++) {
          var ba = time * (b2 ? -0.35 : 0.5) + bd * (TAU / 3);
          var bx = Math.cos(ba) * rx, by = Math.sin(ba) * ry;
          var ex = x + bx * Math.cos(tilt) - by * Math.sin(tilt), ey = y + bx * Math.sin(tilt) + by * Math.cos(tilt);
          glow(ex, ey, R * 0.16, b2 ? "251,191,36" : "186,230,253", 0.9);
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(ex, ey, Math.max(1, R * 0.025), 0, TAU); ctx.fill();
        }
      }
      // Splitterkranz: schlanke Glasrauten, sauber im Kreis, langsam drehend
      for (var k = 0; k < 18; k++) {
        var a = time * 0.1 + (k / 18) * TAU;
        var d = R * (1.16 + (k % 2) * 0.1 + Math.sin(time * 0.7 + k) * 0.02);
        var cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d, sz = R * (k % 3 === 0 ? 0.17 : 0.11);
        polyPath([[0, -1.25], [0.34, 0], [0, 1.25], [-0.34, 0]], cx, cy, sz, a + Math.PI / 2);
        var sg = ctx.createLinearGradient(cx - sz, cy - sz, cx + sz, cy + sz);
        sg.addColorStop(0, k % 3 === 0 ? "rgba(254,243,199,0.95)" : "rgba(240,249,255,0.95)");
        sg.addColorStop(0.5, k % 3 === 0 ? "rgba(251,191,36,0.55)" : "rgba(125,211,252,0.5)");
        sg.addColorStop(1, k % 3 === 0 ? "rgba(180,83,9,0.5)" : "rgba(37,99,235,0.45)");
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = Math.max(0.6, R * 0.006);
        ctx.stroke();
      }
      // der Planet selbst (wie die anderen Welten gemalt, in voller Schärfe)
      var PR = R * 0.86;
      var pimg = planetImg(CORE_WORLD, PR), PS = PR * 2 * 1.32;
      ctx.drawImage(pimg, x - PS / 2, y - PS / 2, PS, PS);
      ctx.lineWidth = Math.max(1.5, R * 0.025);
      ctx.strokeStyle = "rgba(125,211,252,0.85)";
      ctx.beginPath(); ctx.arc(x, y, PR, 0, TAU); ctx.stroke();
      // Logo mit Schatten, leicht schräg
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.06);
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = R * 0.12;
      ctx.shadowOffsetY = R * 0.04;
      emblem(0, 0, R * 0.36, "MUDE");
      ctx.restore();
      if (cam.z > 2.6) {
        ctx.font = "600 " + Math.round(R * 0.045) + "px Barlow, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(186,230,253,0.85)";
        ctx.fillText("9. Januar 2026 – hier fing alles an", x, y + R * 0.42);
        ctx.fillText("(Wer das liest, hat sehr nah hingeschaut.)", x, y + R * 0.5);
      }
    },

    creator: function (o, x, y, R) {
      glow(x, y, R * 2.6, hueRgb(o.hue, 90, 60), 0.32);
      ctx.save();
      ctx.setLineDash([R * 0.18, R * 0.12]);
      ctx.lineDashOffset = -time * 12;
      ctx.strokeStyle = hsl(o.hue, 90, 70, 0.75);
      ctx.lineWidth = Math.max(1, R * 0.05);
      ctx.beginPath(); ctx.arc(x, y, R * 1.3, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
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
      var sh = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
      sh.addColorStop(0, "rgba(255,255,255,0.18)");
      sh.addColorStop(0.5, "rgba(255,255,255,0)");
      ctx.fillStyle = sh;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
      ctx.restore();
      ctx.lineWidth = Math.max(1.5, R * 0.06);
      ctx.strokeStyle = hsl(o.hue, 90, 72, 1);
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
      label(o.name, x, y + R * 1.75, Math.max(13, R * 0.42), "#fff");
      if (cam.z > 0.5) { label(o.role, x, y + R * 1.75 + Math.max(13, R * 0.42) * 1.35, Math.max(10, R * 0.24), hsl(o.hue, 90, 80, 1), "Barlow, sans-serif", 600); }
    },

    satellite: function (o, x, y, R, isHover) {
      glow(x, y, R * 2.4, hueRgb(o.hue, 90, 60), 0.35);
      icon(o.icon, x, y, R, o.hue);
      if (isHover || cam.z > 1.4) { label(o.name, x, y - R * 2.1, Math.max(11, Math.min(16, R * 0.9)), hsl(o.hue, 90, 82, 1)); }
    },

    story: function (o, x, y, R, isHover, isNew) {
      var pulse = isNew && !reduced ? 0.5 + 0.5 * Math.sin(time * 2.4 + o.index) : 0;
      glow(x, y, R * (2.2 + pulse * 0.5), "56,189,248", 0.25 + pulse * 0.15);
      var rot = Math.sin(time * 0.3 + o.index) * 0.12;
      polyPath(o.poly, x, y, R, rot);
      ctx.save();
      ctx.clip();
      if (R > 18) {
        var pa = ctx.globalAlpha;
        ctx.globalAlpha = pa * 0.55;
        ctx.drawImage(artImg(o.seed, R * 2.3), x - R * 1.15, y - R * 1.15, R * 2.3, R * 2.3);
        ctx.globalAlpha = pa;
      }
      var g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
      g.addColorStop(0, "rgba(186,230,253,0.45)");
      g.addColorStop(0.5, "rgba(37,99,235,0.3)");
      g.addColorStop(1, "rgba(226,35,26,0.35)");
      ctx.fillStyle = g;
      ctx.fillRect(x - R * 1.3, y - R * 1.3, R * 2.6, R * 2.6);
      ctx.restore();
      polyPath(o.poly, x, y, R, rot);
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
      if (cam.z > 2.2) {
        ctx.font = "600 " + Math.round(R * 0.09) + "px Barlow, sans-serif";
        ctx.fillStyle = "rgba(224,242,254,0.9)";
        var tz = o.data.teaser.length > 90 ? o.data.teaser.slice(0, 88) + " …" : o.data.teaser;
        ctx.fillText(tz, x, y + R * 1.35, R * 3.2);
      }
    },

    future: function (o, x, y, R) {
      glow(x, y, R * 2.6, "251,191,36", 0.18);
      ctx.save();
      ctx.setLineDash([R * 0.2, R * 0.16]);
      ctx.lineDashOffset = time * 10;
      ctx.lineWidth = Math.max(1.5, R * 0.05);
      ctx.strokeStyle = "rgba(251,191,36,0.85)";
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.font = Math.round(R * 0.9) + "px Bangers, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("?", x, y + R * 0.05);
      label("Fortsetzung folgt", x, y + R * 1.6, Math.max(13, R * 0.32), "#fde68a");
    },

    world: function (o, x, y, R, isHover) {
      var uni = o.real && o.kids;          // ein echtes Universum: größer, heller, in der Farbe seiner Kategorie
      if (uni && R < 5.5) {
        // von ganz weit draußen: ein Lichtpunkt in der Farbe der Kategorie
        ctx.globalCompositeOperation = "lighter";
        glow(x, y, o.kat === "haupt" ? 11 : 7.5, hueRgb(o.khue, 95, 66), 0.95);
        ctx.globalCompositeOperation = "source-over";
        if (isHover || (o.kat === "haupt" && R > 2.2)) { label(o.name, x, y + 16, 12, hsl(o.khue, 95, 82, 1)); }
        return;
      }
      if (uni) { glow(x, y, R * 2.7, hueRgb(o.khue, 90, 62), 0.4); }
      else { glow(x, y, R * 2, hueRgb(o.hue, 85, 60), o.special || o.real ? 0.45 : 0.22); }
      drawPlanetBody(o, x, y, R);
      if (uni && R > 7) {
        ctx.strokeStyle = hsl(o.khue, 95, 74, 0.6);
        ctx.lineWidth = Math.max(1, R * 0.028);
        ctx.beginPath(); ctx.arc(x, y, R * 1.17, 0, TAU); ctx.stroke();
      }
      if (o.real && o.real.zustand === "zerstoert" && R > 10) {
        // zerstörte Welt: dunkler, mit glühenden Rissen
        var cr = Art.rng(o.seed ^ 0x51ed);
        ctx.save();
        ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
        ctx.fillStyle = "rgba(10,2,6,0.38)";
        ctx.fillRect(x - R, y - R, R * 2, R * 2);
        ctx.lineCap = "round";
        for (var ck = 0; ck < 4; ck++) {
          var ca = cr() * TAU, cxp = x + Math.cos(ca) * R * 0.15, cyp = y + Math.sin(ca) * R * 0.15;
          ctx.beginPath(); ctx.moveTo(cxp, cyp);
          for (var cs = 0; cs < 5; cs++) { ca += (cr() - 0.5) * 1.1; cxp += Math.cos(ca) * R * 0.26; cyp += Math.sin(ca) * R * 0.26; ctx.lineTo(cxp, cyp); }
          ctx.strokeStyle = "rgba(251,113,60,0.85)"; ctx.lineWidth = Math.max(1, R * 0.035); ctx.stroke();
          ctx.strokeStyle = "rgba(254,240,200,0.8)"; ctx.lineWidth = Math.max(0.5, R * 0.012); ctx.stroke();
        }
        ctx.restore();
      }
      if (o.real) {
        var showName = isHover || (uni ? (R > 16 || o.kat === "haupt") : cam.z > 0.62);
        if (showName) {
          var fs = clamp(R * 0.2, uni ? 13 : 12, 20);
          label(o.name, x, y + R * 1.3 + fs * 0.9, fs, hsl(o.khue, 95, uni ? 82 : 86, 1));
          if (uni && (isHover || R > 44)) {
            var sub = o.sub.length > 44 ? o.sub.slice(0, 42) + " …" : o.sub;
            label(sub, x, y + R * 1.3 + fs * 0.9 + fs * 1.5, Math.max(11, fs * 0.72), "#fff", "Barlow, sans-serif", 600);
          }
        }
      }
      if (o.icon && R > 16) {
        // ein kleines Zeichen kreist um die Welt und verrät, was hier los ist
        var ia = time * 0.45 + (o.seed % 628) / 100;
        var ix = x + Math.cos(ia) * R * 1.62, iy = y + Math.sin(ia) * R * 0.62;
        var back = Math.sin(ia) < 0;
        ctx.save();
        ctx.globalAlpha = back ? 0.55 : 1;
        ctx.font = Math.round(Math.max(12, R * (back ? 0.3 : 0.38))) + "px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(o.icon, ix, iy);
        ctx.restore();
      }
      if (!o.real && (isHover || cam.z > 0.75 || o.special)) {
        label(o.name, x, y + R * 1.32 + 16, o.special ? 16 : 14, o.special ? "#fde68a" : "#fff");
      }
    },

    // Reich oder Dimension: ein schwebendes Prisma, in dem es wirbelt
    realm: function (o, x, y, R, isHover) {
      var ygg = o.art === "yggdrasil";
      if (o.sonder) {
        // ein belegter Sonderort: goldener Kranz
        glow(x, y, R * 3.4, "251,191,36", 0.22);
        ctx.strokeStyle = "rgba(253,230,138,0.75)";
        ctx.lineWidth = Math.max(1, R * 0.06);
        ctx.beginPath(); ctx.arc(x, y, R * 1.75, 0, TAU); ctx.stroke();
      }
      glow(x, y, R * 2.6, hueRgb(o.hue, 90, 62), 0.34);
      var pts = ygg ? [[0, -1.15], [1, -0.55], [1, 0.55], [0, 1.15], [-1, 0.55], [-1, -0.55]] : [[0, -1.3], [0.8, 0], [0, 1.3], [-0.8, 0]];
      var rot = Math.sin(time * 0.3 + o.seed % 9) * 0.14;
      polyPath(pts, x, y, R, rot);
      var g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
      g.addColorStop(0, hsl(o.hue, 95, 84, 0.9));
      g.addColorStop(0.5, hsl(o.hue + 25, 85, 46, 0.78));
      g.addColorStop(1, hsl(o.hue + 50, 80, 16, 0.9));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      // der Wirbel im Inneren
      ctx.translate(x, y);
      ctx.rotate(time * (ygg ? 0.25 : -0.45) + o.seed % 7);
      ctx.lineCap = "round";
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        for (var s = 0; s <= 14; s++) {
          var t = s / 14, a = k * (TAU / 3) + t * 3.6, d = t * R * 0.95;
          if (s === 0) { ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); } else { ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
        }
        ctx.strokeStyle = hsl(o.hue - 20, 100, 90, 0.5);
        ctx.lineWidth = Math.max(0.8, R * 0.05);
        ctx.stroke();
      }
      ctx.restore();
      polyPath(pts, x, y, R, rot);
      ctx.lineWidth = isHover ? 2.4 : Math.max(1, R * 0.05);
      ctx.strokeStyle = isHover ? "#fff" : hsl(ygg ? 46 : o.hue, 95, 86, 0.95);
      ctx.stroke();
      if ((isHover || cam.z > 1.05)) { label(o.name, x, y + R * 1.3 + 13, 13, hsl(o.hue, 95, 88, 1)); }
    },

    // Ort auf der Erde: eine kleine Markierung
    place: function (o, x, y, R, isHover) {
      glow(x, y, R * 2.4, hueRgb(o.hue, 90, 60), 0.4);
      ctx.fillStyle = hsl(o.hue, 85, 62, 0.95);
      ctx.beginPath();
      ctx.moveTo(x, y + R * 1.1);
      ctx.bezierCurveTo(x - R * 1.3, y - R * 0.3, x - R * 0.8, y - R * 1.3, x, y - R * 1.3);
      ctx.bezierCurveTo(x + R * 0.8, y - R * 1.3, x + R * 1.3, y - R * 0.3, x, y + R * 1.1);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = Math.max(1, R * 0.09);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(x, y - R * 0.45, R * 0.34, 0, TAU); ctx.fill();
      if ((isHover || cam.z > 1.5)) { label(o.name, x, y + R * 1.3 + 12, 12, hsl(o.hue, 90, 88, 1)); }
    },

    // Kosmisches Wesen: eine Leuchterscheinung – nur Licht, keine Figur
    being: function (o, x, y, R, isHover) {
      var rgb = hueRgb(o.hue, 95, 66);
      var pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.1 + o.seed % 11);
      ctx.globalCompositeOperation = "lighter";
      glow(x, y, R * (3.4 + pulse * 0.5), rgb, 0.3);
      glow(x, y, R * 1.7, rgb, 0.55);
      glow(x, y, R * 0.8, "255,250,235", 0.9);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.06 * (o.seed % 2 ? 1 : -1) + o.seed % 6);
      var rays = 5 + (o.seed % 4);
      for (var k = 0; k < rays * 2; k++) {
        var a = (k / (rays * 2)) * TAU, long = k % 2 === 0;
        var len = R * (long ? 2.5 + pulse * 0.5 : 1.3), wdt = R * (long ? 0.085 : 0.05);
        var g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        g.addColorStop(0, "rgba(255,255,255,0.85)");
        g.addColorStop(0.3, "rgba(" + rgb + ",0.5)");
        g.addColorStop(1, "rgba(" + rgb + ",0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a + 1.57) * wdt, Math.sin(a + 1.57) * wdt);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.lineTo(Math.cos(a - 1.57) * wdt, Math.sin(a - 1.57) * wdt);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "rgba(" + rgb + "," + (0.35 + pulse * 0.3).toFixed(2) + ")";
      ctx.lineWidth = Math.max(0.8, R * 0.025);
      ctx.beginPath(); ctx.ellipse(x, y, R * 1.5, R * 0.5, 0.5 + (o.seed % 5) * 0.3, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, R * 1.2, R * 0.36, -0.7 + (o.seed % 3) * 0.4, 0, TAU); ctx.stroke();
      if ((isHover || cam.z > 0.42)) { label(o.name, x, y + R * 1.5 + 14, 14, "#fef3c7"); }
    },

    sun: function (o, x, y, R, isHover) {
      var rgb = hueRgb(o.hue, 95, 62);
      var lw = Math.max(0.6, cam.z * 1.2);
      o.children.forEach(function (c) {
        var oR = c.orbit * cam.z;
        ctx.strokeStyle = "rgba(186,230,253,0.14)";
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(x, y, oR, oR * 0.82, 0, 0, TAU);
        ctx.stroke();
      });
      glow(x, y, R * 5.5, rgb, 0.3);
      glow(x, y, R * 2.3, rgb, 0.8);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.05);
      ctx.strokeStyle = "rgba(" + rgb + ",0.35)";
      ctx.lineWidth = Math.max(1, R * 0.04);
      for (var k = 0; k < 12; k++) {
        var a = (k / 12) * TAU, l = R * (1.5 + 0.35 * Math.sin(time * 1.3 + k * 1.7));
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); ctx.stroke();
      }
      ctx.restore();
      var g = ctx.createRadialGradient(x - R * 0.25, y - R * 0.25, R * 0.05, x, y, R);
      g.addColorStop(0, "#fffbeb");
      g.addColorStop(0.5, hsl(o.hue, 100, 70));
      g.addColorStop(1, hsl(o.hue, 100, 48));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      if (isHover || cam.z > 0.75) { label(o.name, x, y + R * 1.5 + 14, 14, "#fde68a"); }
    },

    shard: function (o, x, y, R, isHover) {
      if (!isHover) { glow(x, y, R * 1.8, "125,211,252", 0.18); }
      o.pieces.forEach(function (p, i) {
        var a = p.a + time * 0.15 * (i % 2 ? 1 : -1);
        var px = x + Math.cos(a) * p.d * R, py = y + Math.sin(a) * p.d * R;
        polyPath(p.poly, px, py, R * p.s, p.a + time * p.spin);
        var glint = Math.pow(Math.max(0, Math.sin(time * 1.3 + i * 2 + o.seed)), 12);
        var sg = ctx.createLinearGradient(px - R * p.s, py - R * p.s, px + R * p.s, py + R * p.s);
        sg.addColorStop(0, "rgba(224,242,254," + (0.45 + glint * 0.5).toFixed(2) + ")");
        sg.addColorStop(1, "rgba(37,99,235," + (0.2 + glint * 0.4).toFixed(2) + ")");
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(240,249,255,0.9)";
        ctx.stroke();
      });
      if (isHover) { label("Splitter der Geschichte", x, y + R * 1.5, 14, "#bae6fd"); }
    },

    portal: function (o, x, y, R, isHover) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, "rgba(10,6,30,1)");
      g.addColorStop(0.7, hsl(o.hue + 220, 70, 25, 0.9));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-time * 0.8);
      ctx.strokeStyle = hsl(o.hue + 220, 80, 70, 0.4);
      ctx.lineWidth = Math.max(1, R * 0.03);
      for (var s = 0; s < 4; s++) {
        ctx.beginPath();
        for (var k = 0; k < 30; k++) {
          var t = k / 30, a = s * (TAU / 4) + t * 5;
          var px = Math.cos(a) * t * R * 0.85, py = Math.sin(a) * t * R * 0.85;
          if (k === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.lineCap = "round";
      for (var r = 0; r < 3; r++) {
        ctx.setLineDash([R * (0.08 + r * 0.05), R * (0.05 + r * 0.03)]);
        ctx.lineDashOffset = time * (r % 2 ? -30 : 40) * (1 + r * 0.3);
        ctx.strokeStyle = r === 1 ? "rgba(253,224,71,0.9)" : "rgba(251,146,60,0.9)";
        ctx.lineWidth = Math.max(1.2, R * (0.05 + r * 0.02));
        ctx.beginPath(); ctx.arc(x, y, R * (0.88 + r * 0.08), 0, TAU); ctx.stroke();
      }
      ctx.restore();
      for (var f = 0; f < 14; f++) {
        var fa = time * 1.4 + f * 0.45 + o.seed;
        var fd = R * (1.05 + 0.22 * Math.sin(time * 3 + f));
        ctx.fillStyle = f % 3 ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.9)";
        ctx.fillRect(x + Math.cos(fa) * fd, y + Math.sin(fa) * fd, 2, 2);
      }
      if (isHover || cam.z > 0.75) { label("Portal", x, y + R * 1.35, 14, "#fdba74"); }
    },

    blackhole: function (o, x, y, R, isHover) {
      glow(x, y, R * 3, "124,58,237", 0.3);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, R * (2 - k * 0.3), R * (0.55 - k * 0.08), 0, 0, TAU);
        ctx.strokeStyle = k === 0 ? "rgba(251,146,60,0.55)" : (k === 1 ? "rgba(253,224,71,0.6)" : "rgba(147,197,253,0.6)");
        ctx.lineWidth = Math.max(1, R * (0.18 - k * 0.04));
        ctx.setLineDash([R * 0.3, R * 0.08]);
        ctx.lineDashOffset = -time * 40 * (k + 1);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.arc(x, y, R * 0.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(254,243,199,0.85)";
      ctx.lineWidth = Math.max(1, R * 0.05);
      ctx.beginPath(); ctx.arc(x, y, R * 0.85, 0, TAU); ctx.stroke();
      if (isHover || cam.z > 0.75) { label("Schwarzes Loch", x, y + R * 1.3, 14, "#c4b5fd"); }
    },

    nebula: function (o, x, y, R, isHover) {
      ctx.globalCompositeOperation = "lighter";
      o.blobs.forEach(function (b) { glow(x + b.x * R, y + b.y * R, R * b.s, hueRgb(b.h, 85, 55), 0.16); });
      ctx.globalCompositeOperation = "source-over";
      if (isHover || cam.z > 0.9) { label(o.name, x, y, 15, hsl(o.hue, 90, 82, 1)); }
    },

    signal: function (o, x, y, R, isHover) {
      for (var k = 0; k < 3; k++) {
        var f = reduced ? k / 3 : (time * 0.5 + k / 3) % 1;
        ctx.strokeStyle = hsl(o.hue, 90, 65, 1 - f);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x, y, R * (0.3 + f * 1.8), 0, TAU); ctx.stroke();
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.6 + Math.sin(time * 0.4 + o.seed) * 0.3);
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath(); ctx.arc(0, 0, R * 0.45, Math.PI * 0.15, Math.PI * 0.85, true); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = Math.max(1, R * 0.06);
      ctx.beginPath(); ctx.moveTo(0, -R * 0.05); ctx.lineTo(0, -R * 0.5); ctx.stroke();
      ctx.fillStyle = hsl(o.hue, 95, 65);
      ctx.beginPath(); ctx.arc(0, -R * 0.5, Math.max(1.5, R * 0.1), 0, TAU); ctx.fill();
      ctx.restore();
      if (isHover) { label("Funkspruch", x, y + R * 1.9, 14, hsl(o.hue, 90, 80, 1)); }
    },

    relic: function (o, x, y, R, isHover) {
      glow(x, y, R * 2.2, "251,191,36", 0.3);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 0.6 + o.seed) * 0.4);
      icon((RELICS[o.relic] || RELICS[0]).icon, 0, 0, R * 0.75, 45);
      ctx.restore();
      if (isHover) { label("Fundstück", x, y + R * 1.8, 14, "#fde68a"); }
    },

    station: function (o, x, y, R, isHover) {
      glow(x, y, R * 2.4, "56,189,248", 0.16);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35 + Math.sin(time * 0.3 + o.seed) * 0.06);
      var u = R / 10; // Zeicheneinheit
      // Träger zwischen den Sonnensegeln
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = Math.max(1, u * 0.7);
      ctx.beginPath(); ctx.moveTo(-u * 13, 0); ctx.lineTo(u * 13, 0); ctx.stroke();
      // Sonnensegel links und rechts
      for (var sd = -1; sd <= 1; sd += 2) {
        for (var row = -1; row <= 1; row += 2) {
          var px = sd * u * 8.2 - u * 3.6, py = row * u * 2.6 - u * 1.9;
          var pg = ctx.createLinearGradient(px, py, px + u * 7.2, py + u * 3.8);
          pg.addColorStop(0, "#1d4ed8"); pg.addColorStop(0.5, "#60a5fa"); pg.addColorStop(1, "#1e3a8a");
          ctx.fillStyle = pg;
          ctx.fillRect(px, py, u * 7.2, u * 3.8);
          ctx.strokeStyle = "rgba(226,232,240,0.7)";
          ctx.lineWidth = Math.max(0.5, u * 0.18);
          ctx.strokeRect(px, py, u * 7.2, u * 3.8);
          ctx.beginPath();
          for (var gl = 1; gl < 4; gl++) { ctx.moveTo(px + gl * u * 1.8, py); ctx.lineTo(px + gl * u * 1.8, py + u * 3.8); }
          ctx.moveTo(px, py + u * 1.9); ctx.lineTo(px + u * 7.2, py + u * 1.9);
          ctx.stroke();
        }
      }
      // Rumpf: Kapsel mit rotem Band und Fenstern
      var hg = ctx.createLinearGradient(0, -u * 3.2, 0, u * 3.2);
      hg.addColorStop(0, "#f8fafc"); hg.addColorStop(0.55, "#cbd5e1"); hg.addColorStop(1, "#64748b");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-u * 3.2, -u * 3.2); ctx.lineTo(u * 3.2, -u * 3.2);
      ctx.quadraticCurveTo(u * 4.6, 0, u * 3.2, u * 3.2);
      ctx.lineTo(-u * 3.2, u * 3.2);
      ctx.quadraticCurveTo(-u * 4.6, 0, -u * 3.2, -u * 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = Math.max(0.6, u * 0.22);
      ctx.stroke();
      ctx.fillStyle = "#e2231a";
      ctx.fillRect(-u * 3.5, -u * 1.05, u * 7, u * 2.1);
      if (R > 16) {
        ctx.fillStyle = "#fff";
        ctx.font = Math.round(u * 1.7) + "px Anton, Impact, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("MUDE", 0, u * 0.1);
      }
      for (var w = -1; w <= 1; w++) {
        var lit = Math.sin(time * 2.2 + w * 2 + o.seed) > -0.3;
        ctx.fillStyle = lit ? "#fde68a" : "#475569";
        ctx.beginPath(); ctx.arc(w * u * 1.7, -u * 2.1, u * 0.45, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(w * u * 1.7, u * 2.1, u * 0.45, 0, TAU); ctx.fill();
      }
      // Antenne mit Blinklicht
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = Math.max(0.6, u * 0.28);
      ctx.beginPath(); ctx.moveTo(0, -u * 3.2); ctx.lineTo(0, -u * 6.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -u * 6.4, u * 1.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      var blink = Math.sin(time * 4 + o.seed) > 0.4;
      if (blink) { glow(0, -u * 7, u * 2.4, "248,113,113", 0.9); }
      ctx.fillStyle = blink ? "#f87171" : "#7f1d1d";
      ctx.beginPath(); ctx.arc(0, -u * 7, u * 0.5, 0, TAU); ctx.fill();
      // Andockring unten
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(-u * 1.2, u * 3.2, u * 2.4, u * 1.1);
      ctx.restore();
      if (isHover || cam.z > 0.9) { label("Außenposten", x, y + R * 1.7, 14, "#bae6fd"); }
    },

    gold: function (o, x, y, R, isHover) {
      var pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 3 + o.seed);
      glow(x, y, R * (3 + pulse), "251,191,36", 0.55);
      polyPath([[0, -1.2], [0.75, 0.1], [0.2, 1], [-0.7, 0.4]], x, y, R, time * 0.5);
      var g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
      g.addColorStop(0, "#fef3c7");
      g.addColorStop(0.5, "#fbbf24");
      g.addColorStop(1, "#b45309");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#fff7d6";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (isHover) { label("Goldener Splitter", x, y + R * 2, 14, "#fde68a"); }
    },

    join: function (o, x, y, R, isHover) {
      glow(x, y, R * 2, "226,35,26", 0.22);
      ctx.save();
      ctx.setLineDash([R * 0.15, R * 0.12]);
      ctx.lineDashOffset = time * 14;
      ctx.lineWidth = Math.max(1.5, R * 0.06);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      polyPath([[0, -1], [0.95, -0.3], [0.6, 0.85], [-0.6, 0.85], [-0.95, -0.3]], x, y, R, Math.sin(time * 0.4) * 0.1);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = Math.max(2, R * 0.1);
      ctx.beginPath();
      ctx.moveTo(x - R * 0.32, y); ctx.lineTo(x + R * 0.32, y);
      ctx.moveTo(x, y - R * 0.32); ctx.lineTo(x, y + R * 0.32);
      ctx.stroke();
      if (isHover || cam.z > 0.45) { label("Dein Universum?", x, y + R * 1.45, 14, "#fff"); }
    },

    watcher: function (o, x, y, R) {
      glow(x, y, R * 2.4, "96,165,250", 0.3);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - R, y);
      ctx.quadraticCurveTo(x, y - R * 0.9, x + R, y);
      ctx.quadraticCurveTo(x, y + R * 0.9, x - R, y);
      ctx.closePath();
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = "rgba(239,68,68,0.35)";
      ctx.lineWidth = Math.max(0.6, R * 0.012);
      for (var v = 0; v < 6; v++) {
        var va = v * 1.1 + o.seed;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(va) * R, y + Math.sin(va) * R * 0.5); ctx.quadraticCurveTo(x + Math.cos(va) * R * 0.6, y, x + Math.cos(va) * R * 0.45, y + Math.sin(va) * R * 0.2); ctx.stroke();
      }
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
      ctx.beginPath(); ctx.arc(ix, iy, R * 0.42, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(191,219,254,0.5)";
      for (var s = 0; s < 14; s++) {
        var sa = s * (TAU / 14);
        ctx.beginPath(); ctx.moveTo(ix + Math.cos(sa) * R * 0.18, iy + Math.sin(sa) * R * 0.18); ctx.lineTo(ix + Math.cos(sa) * R * 0.4, iy + Math.sin(sa) * R * 0.4); ctx.stroke();
      }
      ctx.fillStyle = "#05060c";
      ctx.beginPath(); ctx.arc(ix, iy, R * 0.16, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.arc(ix - R * 0.12, iy - R * 0.12, R * 0.06, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.lineWidth = Math.max(2, R * 0.06);
      ctx.strokeStyle = "#05060c";
      ctx.beginPath();
      ctx.moveTo(x - R, y);
      ctx.quadraticCurveTo(x, y - R * 0.9, x + R, y);
      ctx.quadraticCurveTo(x, y + R * 0.9, x - R, y);
      ctx.stroke();
      label("Der Watcher", x, y + R * 1.05, 15, "#bfdbfe");
    },

    monument: function (o, x, y, R, isHover) {
      if (o.id === "fragezeichen") {
        // Noch frei: ein leerer, gestrichelter Splitter-Rahmen, der sanft pulsiert
        var pu = 0.5 + 0.5 * Math.sin(time * 1.6);
        glow(x, y, R * 2.6, "125,211,252", 0.14 + pu * 0.12);
        ctx.save();
        ctx.setLineDash([R * 0.22, R * 0.16]);
        ctx.lineDashOffset = -time * 10;
        polyPath([[-0.2, -1.2], [0.9, -0.5], [0.7, 0.9], [-0.5, 1.1], [-1, 0.1]], x, y, R, 0);
        ctx.fillStyle = "rgba(125,211,252," + (0.05 + pu * 0.05).toFixed(3) + ")";
        ctx.fill();
        ctx.strokeStyle = "rgba(186,230,253," + (0.6 + pu * 0.35).toFixed(3) + ")";
        ctx.lineWidth = Math.max(1.2, R * 0.05);
        ctx.stroke();
        ctx.restore();
        if (R > 10) {
          ctx.fillStyle = "rgba(240,249,255,0.9)";
          ctx.fillRect(x - R * 0.34, y - R * 0.05, R * 0.68, R * 0.1);
          ctx.fillRect(x - R * 0.05, y - R * 0.34, R * 0.1, R * 0.68);
        }
        if (isHover || cam.z > 0.7) { label(o.name, x, y + R * 1.6, 14, "#bae6fd"); }
        return;
      }
      glow(x, y, R * 3, "251,191,36", 0.25);
      ctx.save();
      ctx.translate(x, y);
      // Sockel
      ctx.fillStyle = "#78350f";
      ctx.fillRect(-R * 0.62, R * 0.95, R * 1.24, R * 0.2);
      ctx.fillStyle = "#b45309";
      ctx.fillRect(-R * 0.46, R * 0.78, R * 0.92, R * 0.2);
      // Stele
      ctx.beginPath();
      ctx.moveTo(0, -R * 1.25); ctx.lineTo(R * 0.42, -R * 0.4); ctx.lineTo(R * 0.32, R * 0.8); ctx.lineTo(-R * 0.32, R * 0.8); ctx.lineTo(-R * 0.42, -R * 0.4);
      ctx.closePath();
      var g = ctx.createLinearGradient(-R * 0.5, -R, R * 0.5, R);
      g.addColorStop(0, "#fef3c7");
      g.addColorStop(0.5, "#fbbf24");
      g.addColorStop(1, "#b45309");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#fff7d6";
      ctx.lineWidth = Math.max(1, R * 0.03);
      ctx.stroke();
      // Lichtkante und Gravurlinien
      ctx.beginPath(); ctx.moveTo(0, -R * 1.25); ctx.lineTo(0, R * 0.8);
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = Math.max(0.6, R * 0.015); ctx.stroke();
      ctx.strokeStyle = "rgba(120,53,15,0.55)";
      for (var gl2 = 0; gl2 < 3; gl2++) {
        ctx.beginPath(); ctx.moveTo(-R * 0.2, R * (0.4 + gl2 * 0.11)); ctx.lineTo(R * 0.2, R * (0.4 + gl2 * 0.11)); ctx.stroke();
      }
      ctx.restore();
      if (R > 10) {
        ctx.font = Math.round(R * 0.36) + "px Bangers, Impact, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "#3b1d06";
        ctx.fillText(o.label, x, y + R * 0.05);
      }
      if (isHover || cam.z > 0.7) { label(o.name, x, y + R * 1.6, 14, "#fde68a"); }
    },

    edge: function (o, x, y, R) {
      var g = ctx.createLinearGradient(x - R, y, x + R, y);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(240,249,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - R * 0.1, 0, R * 0.2, H);
      label(o.name, x, y, 18, "#fff");
    },

    // Die Sonne in der Mitte einer Schublade
    stern: function (o, x, y, R, isHover) { DRAW.sun(o, x, y, R, isHover); },

    // Ein Sonderort, den es in diesem Universum (noch) nicht gibt: blass, gestrichelt, mit Fragezeichen
    sonder: function (o, x, y, R, isHover) {
      glow(x, y, R * 2, hueRgb(o.hue, 60, 55), isHover ? 0.22 : 0.1);
      ctx.save();
      ctx.setLineDash([Math.max(2, R * 0.16), Math.max(2, R * 0.14)]);
      ctx.lineDashOffset = -time * 6;
      ctx.lineWidth = Math.max(1, R * 0.07);
      ctx.strokeStyle = isHover ? "rgba(255,255,255,0.85)" : hsl(o.hue, 40, 72, 0.55);
      polyPath([[0, -1.3], [0.8, 0], [0, 1.3], [-0.8, 0]], x, y, R, 0);
      ctx.stroke();
      ctx.restore();
      if (R > 7) {
        ctx.font = Math.round(R * 0.95) + "px Bangers, Impact, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = hsl(o.hue, 40, 78, 0.7);
        ctx.fillText("?", x, y + R * 0.05);
      }
    },

    ship: function (o, x, y, R, isHover) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(o.dir || 0);
      var u = R / 10;
      // Flamme
      var fl = u * (9 + Math.random() * 5);
      var fg = ctx.createLinearGradient(-u * 9, 0, -u * 9 - fl, 0);
      fg.addColorStop(0, "rgba(255,255,255,0.95)");
      fg.addColorStop(0.25, "rgba(253,224,71,0.9)");
      fg.addColorStop(0.6, "rgba(249,115,22,0.6)");
      fg.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-u * 8.6, -u * 2.4);
      ctx.quadraticCurveTo(-u * 9 - fl * 0.6, -u * 1.6, -u * 9 - fl, 0);
      ctx.quadraticCurveTo(-u * 9 - fl * 0.6, u * 1.6, -u * 8.6, u * 2.4);
      ctx.closePath(); ctx.fill();
      // Flossen
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.moveTo(-u * 5, -u * 3); ctx.lineTo(-u * 10, -u * 7); ctx.lineTo(-u * 8.6, -u * 2.6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-u * 5, u * 3); ctx.lineTo(-u * 10, u * 7); ctx.lineTo(-u * 8.6, u * 2.6); ctx.closePath(); ctx.fill();
      // Rumpf
      var bg = ctx.createLinearGradient(0, -u * 3.6, 0, u * 3.6);
      bg.addColorStop(0, "#fca5a5"); bg.addColorStop(0.45, "#e2231a"); bg.addColorStop(1, "#7f1d1d");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-u * 9, -u * 3.1);
      ctx.lineTo(u * 4, -u * 3.4);
      ctx.quadraticCurveTo(u * 9.5, -u * 2, u * 11, 0);
      ctx.quadraticCurveTo(u * 9.5, u * 2, u * 4, u * 3.4);
      ctx.lineTo(-u * 9, u * 3.1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#0b1020"; ctx.lineWidth = Math.max(0.5, u * 0.3); ctx.stroke();
      // Spitze, Band, Fenster
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.moveTo(u * 6.6, -u * 2.9); ctx.quadraticCurveTo(u * 9.6, -u * 1.8, u * 11, 0); ctx.quadraticCurveTo(u * 9.6, u * 1.8, u * 6.6, u * 2.9); ctx.closePath(); ctx.fill();
      ctx.fillRect(-u * 6, -u * 3.2, u * 1.3, u * 6.4);
      if (R > 20) {
        ctx.fillStyle = "#fff";
        ctx.font = Math.round(u * 2.6) + "px Anton, Impact, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("MUDE-1", -u * 0.6, u * 0.2);
      }
      ctx.fillStyle = "#0f172a";
      ctx.beginPath(); ctx.arc(u * 4.6, 0, u * 1.9, 0, TAU); ctx.fill();
      ctx.fillStyle = "#7dd3fc";
      ctx.beginPath(); ctx.arc(u * 4.6, 0, u * 1.3, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.arc(u * 4.2, -u * 0.5, u * 0.45, 0, TAU); ctx.fill();
      ctx.restore();
      if (isHover || cam.z > 1.4) { label(o.name, x, y - R * 1.6, 12, "#fca5a5"); }
    }
  };

  function hitRadius(o) {
    if (o.type === "nebula") { return o.r * 0.45; }
    if (o.type === "creator" || o.type === "core") { return o.r * 1.2; }
    if (o.type === "sun" || o.type === "stern") { return o.r * 1.1; }
    if (o.type === "sonder") { return o.r * 1.4; }
    if (o.type === "satellite" || o.type === "ship" || o.type === "place") { return o.r * 1.8; }
    if (o.type === "being" || o.type === "realm") { return o.r * 1.3; }
    return o.r * 1.15;
  }

  /* Filter: Was nicht zur Auswahl passt, wird dunkel und splittert weg. */
  var frameNo = 0;
  var bursts = [];
  function visOf(o, dt) {
    var want = passes(o) ? 1 : 0;
    if (o.vis === undefined || o._f < frameNo - 1) { o.vis = want; }      // war gerade nicht im Bild: ohne Übergang
    else if (o.vis !== want) {
      // (auf der Spiegelwand lässt die WebGL-Schicht die Facette selbst zerspringen)
      if (!want && o.vis === 1 && !reduced && !(GL && GL.aktiv) && bursts.length < 90) {
        bursts.push({ x: o.x, y: o.y, r: o.r, t: 0, hue: o.khue || o.hue || 210, seed: o.seed || 1 });
      }
      o.vis = reduced ? want : clamp(o.vis + (want ? 1 : -1) * dt * 2.4, 0, 1);
    }
    o._f = frameNo;
    return o.vis;
  }

  function drawBursts(dt) {
    for (var i = bursts.length - 1; i >= 0; i--) {
      var b = bursts[i];
      b.t += dt * 1.5;
      if (b.t >= 1) { bursts.splice(i, 1); continue; }
      var p = toScreen(b.x, b.y), R = Math.max(5, b.r * cam.z);
      if (p[0] < -200 || p[0] > W + 200 || p[1] < -200 || p[1] > H + 200) { continue; }
      var rr = Art.rng(b.seed);
      for (var k = 0; k < 8; k++) {
        var a = rr() * TAU, sp = 0.8 + rr() * 1.8, sz = R * (0.14 + rr() * 0.24);
        var d = R * (0.3 + b.t * sp * 1.6), px = p[0] + Math.cos(a) * d, py = p[1] + Math.sin(a) * d + b.t * b.t * R * 0.5;
        polyPath([[0, -1.2], [0.8, 0.5], [-0.7, 0.8]], px, py, sz, a + b.t * (rr() - 0.5) * 9);
        ctx.fillStyle = hsl(b.hue + (rr() - 0.5) * 40, 80, 72, (1 - b.t) * 0.75);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255," + ((1 - b.t) * 0.8).toFixed(2) + ")";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  /* Hover-Schild am Mauszeiger: Name und Entfernung zu MUDE */
  function typeLabel(o) {
    return o.name || ({ shard: "Splitter der Geschichte", gold: "Goldener Splitter", join: "Dein Universum?", comet: "Komet" })[o.type] || "";
  }
  function drawHoverTag() {
    if (!hover || !pointer.inside || drag || hover.type === "comet") { return; }
    var txt = hover.type === "core" ? "MUDE · Mittelpunkt des Multiversums" :
      typeLabel(hover) + " · " + distText(hover) + " bis MUDE";
    ctx.font = "600 13px Barlow, sans-serif";
    var w = ctx.measureText(txt).width + 22;
    var x = clamp(pointer.x + 18 + w / 2, w / 2 + 8, W - w / 2 - 8);
    var y = clamp(pointer.y + 30, 90, H - 20);
    ctx.globalAlpha = 1;
    label(txt, x, y, 13, "#fde68a", "Barlow, sans-serif", 600);
  }

  /* Beschriftung einer geschlossenen Facette der Spiegelwand – wie eingraviert,
     mit einem Schimmer, der langsam darüberläuft. */
  function facetText(o) {
    var d = o.real;
    switch (o.type) {
      case "core": return ["MUDE", "31081939"];
      case "creator": return [o.name, o.role];
      case "story": var dp = o.data.date.split("-"); return [dp[2] + "." + dp[1] + ".", o.data.title];
      case "world":
        if (d && o.kids) { return [d.nr ? d.nr : o.name, d.name]; }
        if (d) { return [o.name, ""]; }
        return [o.name.replace(/^Erde-/, ""), o.special ? "Erde" : ""];
      case "future": return ["?", "Fortsetzung folgt"];
      case "portal": return ["Portal", ""];
      case "blackhole": return ["Schwarzes Loch", ""];
      case "shard": return ["Splitter", ""];
      case "signal": return ["Funkspruch", ""];
      case "relic": return ["Fundstück", ""];
      case "station": return ["Außenposten", ""];
      case "gold": return ["Gold", ""];
      case "join": return ["+", "Dein Universum?"];
      case "watcher": return ["Auge", ""];
      case "monument": return [o.label || o.name, o.name];
      default: return [o.name || "", ""];
    }
  }
  function facetLabel(o, x, y, R, a, isHover) {
    if (R < 9 || a < 0.02) { return; }
    var t = facetText(o), main = String(t[0]);
    if (!main) { return; }
    var fs = Math.min(R * 0.58, 64);
    ctx.font = Math.round(fs) + "px Anton, Impact, sans-serif";
    var w = ctx.measureText(main).width, maxW = R * 1.62;
    if (w > maxW) { fs *= maxW / w; w = maxW; }
    if (fs < 8) { return; }
    ctx.font = Math.round(fs) + "px Anton, Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var prev = ctx.globalAlpha;
    var sub = t[1] && fs > 15 && R > 46;
    var ty = y - (sub ? fs * 0.16 : 0);
    // eingraviert: dunkle Kante unten rechts, helle oben links
    ctx.globalAlpha = prev * a * 0.6;
    ctx.fillStyle = "#07041a";
    ctx.fillText(main, x + Math.max(1, fs * 0.045), ty + Math.max(1, fs * 0.055));
    ctx.globalAlpha = prev * a * 0.35;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(main, x - Math.max(0.6, fs * 0.03), ty - Math.max(0.6, fs * 0.03));
    // der Schimmer
    var sh = reduced ? 0.3 : ((time * 0.11 + (o.seed % 97) / 97) % 1);
    var g = ctx.createLinearGradient(x - w, ty - fs, x + w, ty + fs);
    var c0 = isHover ? "#ffffff" : "#efe6ff", c1 = "#fde68a";
    g.addColorStop(0, c0);
    g.addColorStop(clamp(sh - 0.12, 0, 1), c0);
    g.addColorStop(clamp(sh, 0, 1), c1);
    g.addColorStop(clamp(sh + 0.12, 0, 1), c0);
    g.addColorStop(1, c0);
    ctx.globalAlpha = prev * a * (isHover ? 1 : 0.92);
    ctx.fillStyle = g;
    ctx.fillText(main, x, ty);
    if (sub) {
      var st = String(t[1]);
      var ss = Math.max(10, Math.min(fs * 0.34, 15));
      ctx.font = "600 " + Math.round(ss) + "px Barlow, sans-serif";
      while (st.length > 6 && ctx.measureText(st).width > R * 1.5) { st = st.slice(0, -4) + "…"; }
      ctx.globalAlpha = prev * a * 0.55;
      ctx.fillStyle = "#07041a";
      ctx.fillText(st, x + 1, ty + fs * 0.62 + 1);
      ctx.globalAlpha = prev * a * 0.9;
      ctx.fillStyle = "#f5f0ff";
      ctx.fillText(st, x, ty + fs * 0.62);
    }
    ctx.globalAlpha = prev;
  }

  // Lichtpunkt-Fassung für die mittlere Zoomstufe
  function dotColor(o) {
    switch (o.type) {
      case "sun": return "255,240,200";
      case "portal": return "251,146,60";
      case "shard": return "186,230,253";
      case "gold": return "251,191,36";
      case "blackhole": return "167,139,250";
      case "station": return "248,113,113";
      case "nebula": return null;
      default: return hueRgb(o.hue || 210, 80, 70);
    }
  }

  function drawComets(dt) {
    nextComet -= dt;
    if (nextComet <= 0 && !reduced && cam.z > 0.1) {
      nextComet = 3 + Math.random() * 6;
      var a = Math.random() * TAU, span = Math.max(W, H) / cam.z;
      var sx = cam.x + Math.cos(a) * span * 0.7, sy = cam.y + Math.sin(a) * span * 0.7;
      var tx = cam.x + (Math.random() - 0.5) * span * 0.5, ty = cam.y + (Math.random() - 0.5) * span * 0.5;
      var d = Math.hypot(tx - sx, ty - sy) || 1, sp = (500 + Math.random() * 700) / Math.max(0.4, cam.z);
      comets.push({ id: "comet", type: "comet", x: sx, y: sy, vx: ((tx - sx) / d) * sp, vy: ((ty - sy) / d) * sp, life: 0, hue: Math.random() < 0.7 ? 200 : 35 });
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
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.4, 0, TAU); ctx.fill();
    }
  }

  function drawOriginArrow() {
    var p = toScreen(0, 0);
    var m = 60;
    if (p[0] > -40 && p[0] < W + 40 && p[1] > -40 && p[1] < H + 40) { return; }
    // der Pfeil bleibt unter den Anzeigen oben und über den Knöpfen unten
    var top = 150, bot = H - 118;
    var cx = W / 2, cy = (top + bot) / 2, dx = p[0] - cx, dy = p[1] - cy;
    var k = Math.min((W / 2 - m) / Math.abs(dx || 1), ((bot - top) / 2) / Math.abs(dy || 1));
    var ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(226,35,26,0.9)";
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
    var dist = Math.hypot(cam.x, cam.y) / 10;
    label("Ursprung · " + (dist > 9999 ? fmt(dist / 1000) + "k" : fmt(dist)) + " Lj", ax - Math.cos(ang) * 58, ay - Math.sin(ang) * 26, 12, "#fff", "Barlow, sans-serif", 600);
  }

  function drawGalaxies(alpha) {
    visibleGals.length = 0;
    var hw = W / 2 / cam.z, hh = H / 2 / cam.z;
    var g0 = Math.round((cam.x - hw) / GAL) - 1, g1 = Math.round((cam.x + hw) / GAL) + 1;
    var h0 = Math.round((cam.y - hh) / GAL) - 1, h1 = Math.round((cam.y + hh) / GAL) + 1;
    ctx.globalCompositeOperation = "lighter";
    for (var gx = g0; gx <= g1; gx++) {
      for (var gy = h0; gy <= h1; gy++) {
        var g = galaxy(gx, gy);
        if (!outsideRB(g.x, g.y, g.R)) { continue; }
        var p = toScreen(g.x, g.y);
        var S = g.R * 2.25 * cam.z;
        if (p[0] + S < 0 || p[0] - S > W || p[1] + S < 0 || p[1] - S > H) { continue; }
        visibleGals.push(g);
        ctx.globalAlpha = alpha;
        if (S < 6) {
          ctx.fillStyle = hsl(g.hue, 80, 75, 1);
          ctx.fillRect(p[0] - 1, p[1] - 1, 2, 2);
        } else {
          ctx.save();
          ctx.translate(p[0], p[1]);
          ctx.rotate(time * 0.004 * (g.seed % 2 ? 1 : -1));
          ctx.drawImage(galaxyImg(g), -S / 2, -S / 2, S, S);
          ctx.restore();
        }
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    if (alpha > 0.4) {
      visibleGals.forEach(function (g) {
        var p = toScreen(g.x, g.y), S = g.R * 2.25 * cam.z;
        if (S > 70 || hover === g) {
          ctx.globalAlpha = alpha;
          label(g.name, p[0], p[1] + S * 0.36 + 14, 14, g.gx === 0 && g.gy === 0 ? "#fca5a5" : hsl(g.hue, 90, 82, 1));
          ctx.globalAlpha = 1;
        }
      });
    }
  }

  /* Ein Ding zeichnen (aus der Schublade oder dem Zufallsraum), samt
     allem, was um es kreist. a = Deckkraft von außen (Schublade halb offen …) */
  var gl0 = null;
  function drawObj(o, a, dt) {
    var z = cam.z;
    if (o.minZ && z < o.minZ && !o.inD) { return; }
    var p = toScreen(o.x, o.y);
    var R = o.r * z;
    var reach;
    if (o.type === "sun") { reach = (o.children.length ? o.children[o.children.length - 1].orbit * z + 40 : R * 6) + 60; }
    else if (o.type === "edge") { reach = Infinity; }
    else { reach = R * (o.type === "nebula" ? 1.4 : 3) + 60; }
    if (p[0] < -reach || p[0] > W + reach || p[1] < -reach || p[1] > H + reach) { return; }
    var vis = visOf(o, dt);
    if (vis <= 0.01) { return; }
    if (vis > 0.4 && a > 0.5) { visibleObjs.push(o); }
    var isHover = hover === o || openObj === o;
    var isNew = !found.has(o.id);
    var open = 1;
    if (gl0 && o.type !== "nebula" && o.type !== "edge") {
      open = gl0.sehen(o, R, vis, isHover, isNew, a);
      if (open < 0.98) { ctx.globalAlpha = a * vis; facetLabel(o, p[0], p[1], R, 1 - open, isHover); }
    }
    if (open > 0.02) {
      ctx.globalAlpha = a * vis * open;
      DRAW[gl0 && o.type === "watcher" ? "being" : o.type](o, p[0], p[1], R, isHover, isNew);
    }
    if (isNew && o.type !== "nebula" && o.type !== "edge" && o.type !== "stern" && R > 6) {
      ctx.globalAlpha = a * vis;
      sparkle(p[0] + R * 0.95, p[1] - R * 0.95, Math.max(4, Math.min(9, R * 0.16)), o.x * 0.01);
    }
    ctx.globalAlpha = 1;
    if (o.inD && vis > 0.4) { bodyLabels.push({ o: o, x: p[0], y: p[1], R: R, a: a * vis, hover: isHover }); }
    if (o.children) {
      o.children.forEach(function (c) {
        if (c.type === "satellite") {
          var sa = time * c.speed + c.seed % 7;
          c.x = o.x + Math.cos(sa) * o.r * c.orbit;
          c.y = o.y + Math.sin(sa) * o.r * c.orbit * 0.7;
        } else {
          var pa = time * c.speed + c.phase;
          c.x = o.x + Math.cos(pa) * c.orbit;
          c.y = o.y + Math.sin(pa) * c.orbit * 0.82;
        }
        drawObj(c, a, dt);
      });
    }
  }

  /* ---- Beschriftungen: nichts darf sich überdecken ----
     Jede Galaxie und jeder Himmelskörper bekommt ein Schild. Wichtiges zuerst;
     was sich mit einem schon gezeichneten Schild überschneiden würde, wartet,
     bis man nah genug heran ist (unter dem Mauszeiger steht es immer).    */
  var bodyLabels = [];
  var labelBoxes = [];
  function boxFree(x0, y0, x1, y1) {
    for (var i = 0; i < labelBoxes.length; i++) {
      var b = labelBoxes[i];
      if (x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) { return false; }
    }
    return true;
  }
  function textW(txt, size, family, weight) {
    ctx.font = (weight ? weight + " " : "") + Math.round(size) + "px " + (family || "Bangers, Impact, sans-serif");
    return ctx.measureText(txt).width;
  }
  // zwei Zeilen: oben der Name (Comic-Schrift), darunter der deutsche Untertitel
  function twoLines(l1, l2, x, y, fs1, fs2, c1, c2, a, force) {
    var w1 = textW(l1, fs1) + fs1 * 0.9, w2 = l2 ? textW(l2, fs2, "Barlow, sans-serif", 600) + fs2 * 0.9 : 0;
    var w = Math.max(w1, w2), h = fs1 * 1.44 + (l2 ? fs2 * 1.5 : 0);
    var x0 = x - w / 2, y0 = y - fs1 * 0.72, x1 = x + w / 2, y1 = y0 + h;
    if (!force && !boxFree(x0, y0, x1, y1)) {
      // kein Platz für beide Zeilen? Dann wenigstens der Name
      if (!l2 || !boxFree(x - w1 / 2, y0, x + w1 / 2, y0 + fs1 * 1.44)) { return null; }
      l2 = ""; x0 = x - w1 / 2; x1 = x + w1 / 2; y1 = y0 + fs1 * 1.44;
    }
    labelBoxes.push([x0, y0, x1, y1]);
    ctx.globalAlpha = a;
    label(l1, x, y, fs1, c1, null, null, true);
    if (l2) { label(l2, x, y + fs1 * 0.72 + fs2 * 0.78, fs2, c2, "Barlow, sans-serif", 600, true); }
    ctx.globalAlpha = 1;
    return [x0, y0, x1, y1];
  }

  /* ---- Zufallsraum: nur ohne „Unlogisches ausblenden“, und nur außerhalb des
     geordneten Multiversums (dort liegen die Schubladen) ---- */
  function outsideRB(x, y, pad) { return Math.hypot(x, y) > RB + (pad || 0); }

  function drawRandomSpace(dt) {
    var z = cam.z;
    var galA = 1 - sstep(0.07, 0.14, z);
    var objA = sstep(0.055, 0.11, z);
    var dotMode = z < 0.28;
    if (galA > 0.01) { drawGalaxies(galA); } else { visibleGals.length = 0; }
    if (objA <= 0.01) { return; }
    var hw = W / 2 / z, hh = H / 2 / z;
    // ganz im geordneten Bereich? Dann gibt es hier keinen Zufallsraum zu sehen
    if (Math.hypot(cam.x, cam.y) + Math.hypot(hw, hh) < RB) { return; }
    var x0 = Math.floor((cam.x - hw) / SECTOR) - 1, x1 = Math.floor((cam.x + hw) / SECTOR) + 1;
    var y0 = Math.floor((cam.y - hh) / SECTOR) - 1, y1 = Math.floor((cam.y + hh) / SECTOR) + 1;
    if ((x1 - x0) * (y1 - y0) > 4000) { return; }
    var secs = [];
    for (var sx = x0; sx <= x1; sx++) {
      for (var sy = y0; sy <= y1; sy++) {
        if (!outsideRB((sx + 0.5) * SECTOR, (sy + 0.5) * SECTOR, SECTOR)) { continue; }
        secs.push(sector(sx, sy));
      }
    }
    function ok(o) { return outsideRB(o.x, o.y, 400); }
    if (!dotMode) {
      ctx.globalAlpha = objA;
      secs.forEach(function (s) { if (s.neb && ok(s.neb)) { drawNebulaBg(s.neb); } });
      secs.forEach(function (s) { if (s.belt && ok(s.belt)) { drawBelt(s.belt); } });
      ctx.globalAlpha = 1;
      secs.forEach(function (s) { s.objs.forEach(function (o) { if (o.type === "nebula" && ok(o)) { drawObj(o, objA, dt); } }); });
      secs.forEach(function (s) { s.objs.forEach(function (o) { if (o.type !== "nebula" && ok(o)) { drawObj(o, objA, dt); } }); });
    } else {
      ctx.globalCompositeOperation = "lighter";
      secs.forEach(function (s) {
        s.objs.forEach(function (o) {
          var col = dotColor(o);
          if (!col || !ok(o) || !passes(o)) { return; }
          var p = toScreen(o.x, o.y);
          if (p[0] < -10 || p[0] > W + 10 || p[1] < -10 || p[1] > H + 10) { return; }
          visibleObjs.push(o);
          var rr = clamp(o.r * z * 0.9, 1.1, 7);
          ctx.globalAlpha = objA * (o.type === "sun" ? 1 : 0.85);
          ctx.drawImage(glowImg(col), p[0] - rr * 2.4, p[1] - rr * 2.4, rr * 4.8, rr * 4.8);
        });
      });
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    fixed.forEach(function (o) { if (o.raum) { drawObj(o, objA, dt); } });
    drawComets(dt);
  }

  /* ---- Die Bezirke: eine Kategorie = ein Feld mit Namen ---- */
  function drawDistricts(a) {
    var z = cam.z;
    districts.forEach(function (d) {
      var p = toScreen(d.x, d.y), R = d.r * z;
      if (p[0] + R < 0 || p[0] - R > W || p[1] + R < 0 || p[1] - R > H) { return; }
      var any = false;
      for (var i = 0; i < d.list.length && !any; i++) { if (passes(d.list[i])) { any = true; } }
      if (!any) { return; }        // leere Bezirke (alles ausgefiltert) bleiben unsichtbar
      var da = a;
      ctx.globalAlpha = da;
      var g = ctx.createRadialGradient(p[0], p[1], R * 0.2, p[0], p[1], R);
      g.addColorStop(0, hsl(d.hue, 70, 40, 0.07));
      g.addColorStop(1, hsl(d.hue, 70, 40, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, TAU); ctx.fill();
      ctx.save();
      ctx.setLineDash([6, 10]);
      ctx.strokeStyle = hsl(d.hue, 80, 70, 0.22);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(p[0], p[1], R * 0.97, 0, TAU); ctx.stroke();
      ctx.restore();
      var fs = clamp(R * 0.075, 13, 34);
      var ty = Math.max(p[1] - R * 0.97 + fs * 0.4, 70);
      ctx.globalAlpha = da * 0.95;
      label(d.name, p[0], ty, fs, hsl(d.hue, 90, 80, 1), null, null, true);
      labelBoxes.push([p[0] - fs * d.name.length * 0.3, ty - fs * 0.72, p[0] + fs * d.name.length * 0.3, ty + fs * 0.72]);
      ctx.globalAlpha = 1;
    });
  }

  /* ---- Die Übersicht: jede Schublade als Galaxie, beschriftet ---- */
  function drawOverview(dt) {
    var z = cam.z, shut = 1 - openness;
    if (shut > 0.02) { drawDistricts(shut); }
    var lab = [];
    ctx.globalCompositeOperation = "lighter";
    drawers.forEach(function (D) {
      var vis = visOf(D.obj, dt);
      if (vis <= 0.01) { return; }
      var a = (D === focus ? 1 - openness * 0.84 : shut) * vis;
      if (a <= 0.01) { return; }
      var p = toScreen(D.x, D.y), Rs = D.G * z;
      if (p[0] + Rs * 1.3 + 200 < 0 || p[0] - Rs * 1.3 - 200 > W || p[1] + Rs * 1.3 + 120 < 0 || p[1] - Rs * 1.3 - 120 > H) { return; }
      if (vis > 0.4 && D !== openD && a > 0.3) { D._p = p; D._Rs = Rs; visibleGals.push(D); }
      var S = Rs * 2.25;
      ctx.globalAlpha = a;
      if (S < 7) {
        ctx.drawImage(glowImg(hueRgb(D.gal.hue, 90, 66)), p[0] - 7, p[1] - 7, 14, 14);
      } else {
        ctx.save();
        ctx.translate(p[0], p[1]);
        ctx.rotate(time * 0.006 * (D.gal.seed % 2 ? 1 : -1) + D.gal.rot);
        ctx.drawImage(galaxyImg(D.gal), -S / 2, -S / 2, S, S);
        ctx.restore();
      }
      if (D !== focus || openness < 0.6) { lab.push({ D: D, p: p, Rs: Rs, a: (D === focus ? 1 - openness : shut) * vis }); }
    });
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    // Hover-Ring
    if (hover && hover.drawer && hover.drawer.obj === hover && hover.drawer._p && hover.drawer !== openD) {
      var hp = hover.drawer._p, hr = Math.max(10, hover.drawer._Rs * 0.95);
      ctx.strokeStyle = "rgba(253,230,138,0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hp[0], hp[1], hr, 0, TAU); ctx.stroke();
    }
    // Schilder: Haupt und MUDE zuerst, dann die großen
    var prio = function (e) { return (e.D.district === "haupt" || e.D.district === "mitte" ? 10 : 0) + e.D.G / 1000 + (hover === e.D.obj ? 100 : 0); };
    lab.sort(function (a, b) { return prio(b) - prio(a); });
    lab.forEach(function (e) {
      if (e.a < 0.03) { return; }
      var D = e.D, isH = hover === D.obj;
      var fs1 = clamp(e.Rs * 0.26, 11, 24), fs2 = clamp(fs1 * 0.7, 10, 16);
      var y = e.p[1] + Math.max(e.Rs * 0.92, 7) + fs1 * 0.95;
      var c1 = D.kind === "uni" ? hsl(D.hue, 95, 82, 1) : (D.kind === "mude" ? "#fca5a5" : hsl(D.hue, 90, 80, 1));
      var unl = D.obj.real && (D.obj.real.unlogisch ? " · unlogisch" : (D.obj.real.kids ? " · Kids" : ""));
      D._lb = twoLines(D.line1, e.Rs > 9 || isH ? D.line2 + (unl || "") : "", e.p[0], y, fs1, fs2, c1, "#fff", e.a, isH);
    });
  }

  /* ---- Die offene Schublade ---- */
  function drawDrawer(D, a, dt) {
    ensureBodies(D);
    var z = cam.z, p = toScreen(D.x, D.y);
    var Rg = D.G * z;
    // die Hülle: hier endet dieses Universum
    ctx.globalAlpha = a;
    var hg = ctx.createRadialGradient(p[0], p[1], Rg * 0.7, p[0], p[1], Rg * 1.04);
    hg.addColorStop(0, hsl(D.hue, 70, 45, 0));
    hg.addColorStop(0.92, hsl(D.hue, 80, 55, 0.1));
    hg.addColorStop(1, hsl(D.hue, 80, 55, 0));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(p[0], p[1], Rg * 1.04, 0, TAU); ctx.fill();
    ctx.strokeStyle = hsl(D.hue, 90, 75, 0.35);
    ctx.lineWidth = Math.max(1, 2.2 * Math.min(1, z * 4));
    ctx.beginPath(); ctx.arc(p[0], p[1], Rg, 0, TAU); ctx.stroke();
    // Bahnen
    ctx.lineWidth = Math.max(0.8, z * 1.6);
    D.rings.forEach(function (r) {
      ctx.strokeStyle = "rgba(186,230,253,0.16)";
      ctx.beginPath(); ctx.ellipse(p[0], p[1], r * z, r * z * SQ, 0, 0, TAU); ctx.stroke();
    });
    if (D.kind === "uni" || D.kind === "eigen" || D.kind === "mude") {
      ctx.save();
      ctx.setLineDash([4, 9]);
      ctx.strokeStyle = "rgba(253,230,138,0.22)";
      ctx.beginPath(); ctx.ellipse(p[0], p[1], D.G * 0.93 * z, D.G * 0.93 * z * SQ, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (D.kind === "mude") {
      drawStrand(a * (filter.mude ? 1 : 0.15));
      var sa2 = time * 0.12;
      ship.x = core.x + Math.cos(sa2) * core.r * 3.1;
      ship.y = core.y + Math.sin(sa2) * core.r * 2.2;
      ship.dir = sa2 + Math.PI / 2;
    }
    D.bodies.forEach(function (o) { drawObj(o, a, dt); });
  }

  // Schilder der Himmelskörper in der offenen Schublade
  function drawBodyLabels() {
    var order = function (e) {
      var o = e.o;
      return (e.hover ? 100 : 0) + (o.erde || o === core ? 50 : 0) + (o.type === "stern" ? 40 : 0) + (o.sonder ? 30 : 0) +
        (o.type === "creator" ? 35 : 0) + e.R / 10;
    };
    bodyLabels.sort(function (a, b) { return order(b) - order(a); });
    bodyLabels.forEach(function (e) {
      var o = e.o, D = o.inD;
      if (e.R < 5 && !e.hover) { return; }
      if (o.type === "satellite" || o.type === "ship") { if (!e.hover && e.R < 10) { return; } }
      var l1 = o.name || typeLabel(o), l2 = "", c1 = "#fff";
      var fs1 = clamp(e.R * 0.42, 11, 20), fs2 = clamp(fs1 * 0.75, 10, 15);
      if (o.erde || o === core) {
        l1 = D.line1; l2 = D.line2; c1 = o === core ? "#fca5a5" : hsl(D.hue, 95, 84, 1);
        fs1 = clamp(e.R * 0.5, 14, 30); fs2 = clamp(fs1 * 0.7, 11, 19);
      } else if (o.type === "stern") { l2 = "Sonne"; c1 = "#fde68a"; }
      else if (o.sonder) { l2 = o.leer ? "in diesem Universum nicht belegt" : "Sonderort · belegt"; c1 = o.leer ? "#9fb0d6" : "#fde68a"; }
      else if (o.type === "story") { l1 = o.data.title.length > 46 ? o.data.title.slice(0, 44) + " …" : o.data.title; l2 = o.data.dateLabel; c1 = "#fde68a"; }
      else if (o.type === "creator") { l2 = o.role; c1 = hsl(o.hue, 90, 82, 1); }
      else if (o.type === "world" && o.sub) { l2 = o.sub; }
      else if (o.type === "join") { c1 = "#fff"; }
      var off = o.type === "core" ? e.R * 1.3 : (o.type === "story" ? e.R * 1.25 : (o.type === "stern" ? e.R * 1.55 : e.R * 1.35));
      twoLines(l1, e.R > 14 || e.hover || o.erde || o === core || o.sonder ? l2 : "", e.x, e.y + off + fs1 * 0.8, fs1, fs2, c1, "#e6ebf8", e.a, e.hover);
    });
  }

  // Spiegel-Gang: Die WebGL-Schicht zeichnet den Gang, hier kommen nur die Schilder dazu
  function gangAn() { return !!(GL && GL.gang && GL.aktiv && GL.modus() !== "schublade"); }
  function drawGang() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    labelBoxes.length = 0;
    visibleObjs.length = 0;
    visibleGals.length = 0;
    var S = GL.schilder();
    S.splitter.forEach(function (e) {
      var D = e.D, isH = hover === D.obj;
      if (e.px < 9 && !isH) { return; }
      var fs1 = clamp(e.px * 0.2, 11, 26), fs2 = clamp(fs1 * 0.7, 10, 17);
      var c1 = D.kind === "mude" ? "#fca5a5" : hsl(D.hue, 95, 84, 1);
      var l2 = e.px > 46 || isH ? D.line2 : "";
      // am Bildrand nicht abschneiden
      var halb = Math.max(textW(D.line1, fs1), l2 ? textW(l2, fs2, "Barlow, sans-serif", 600) : 0) / 2 + fs1;
      twoLines(D.line1, l2, clamp(e.x, halb + 6, W - halb - 6), e.y + fs1 * 0.9, fs1, fs2, c1, "#fff", e.a, isH);
    });
    S.tore.forEach(function (t) {
      var fs = clamp(t.px * 0.3, 12, 30);
      if (t.a < 0.05) { return; }
      ctx.globalAlpha = t.a;
      label(t.name, t.x, t.y, fs, hsl(t.hue, 90, 80, 1), null, null, true);
      ctx.globalAlpha = 1;
    });
    drawHoverTag();
  }

  function draw(dt) {
    frameNo++;
    if (gangAn()) { drawGang(); return; }
    var gl = GL && GL.aktiv && GL.sehen ? GL : null;
    gl0 = gl;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (gl) {
      ctx.clearRect(0, 0, W, H);
    } else {
      ctx.fillStyle = "#03040b";
      ctx.fillRect(0, 0, W, H);
      drawStars();
    }
    visibleObjs.length = 0;
    visibleGals.length = 0;
    bodyLabels.length = 0;
    labelBoxes.length = 0;

    // 1. Zufallsraum (nur wenn „Unlogisches ausblenden“ aus ist) – und gesuchte Erden
    if (!filter.unlogisch && openness < 0.99) { drawRandomSpace(dt); }
    else { fixed.forEach(function (o) { if (o.gesucht) { drawObj(o, sstep(0.055, 0.11, cam.z), dt); } }); }
    var randomGals = visibleGals.slice();
    visibleGals.length = 0;

    // 2. Bezirke und Galaxien
    drawOverview(dt);
    // 3. die offene Schublade
    if (focus && openness > 0.01) {
      labelsOff = true;      // die Körper beschriftet drawBodyLabels – ohne Überdeckung
      drawDrawer(focus, openness, dt);
      labelsOff = false;
    }
    drawBursts(dt);
    drawBodyLabels();
    visibleGals = visibleGals.concat(randomGals);

    if (warpFx > 0) {
      ctx.save();
      ctx.globalAlpha = warpFx;
      ctx.strokeStyle = "rgba(219,234,254,0.8)";
      ctx.lineWidth = 2;
      for (var i = 0; i < 90; i++) {
        var a = (i / 90) * TAU + i;
        var r0 = (0.12 + ((i * 37) % 50) / 100) * Math.max(W, H);
        var r1 = r0 + warpFx * 0.35 * Math.max(W, H);
        ctx.beginPath();
        ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
        ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (goldMode) {
      ctx.globalCompositeOperation = "overlay";
      ctx.fillStyle = "rgba(251,191,36,0.28)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }

    if (!openD) { drawOriginArrow(); }
    drawHoverTag();
  }

  /* ================================================================= SUCHE
     Nach Zahlen (Erde-Nummern, Daten) und Namen (Creator, Einträge, Orte).
     Eine Zahl, die es noch nicht gibt, führt zu einer neuen Erde mit genau
     dieser Nummer – das Multiversum hört ja nirgends auf. */
  var searchForm = document.getElementById("mv-search");
  var searchInput = document.getElementById("mv-search-input");
  var searchList = document.getElementById("mv-search-list");
  var virtualEarths = {};
  var SEARCH = null;

  function norm(s) {
    return String(s).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function searchIndex() {
    var list = [];
    function add(o, label, sub, words, z) {
      list.push({ o: o, label: label, sub: sub || "", key: norm(label + " " + (sub || "") + " " + (words || "")), z: z });
    }
    // die Schubladen: Universen, MUDE, Creator, Community, MUDE-Welten
    drawers.forEach(function (D) {
      var o = D.obj;
      if (D.kind === "mude") { add(o, "Erde-31081939", "Marvel Universe DE · MUDE · Ursprung", "start mitte home mude mvd ursprung 31081939"); return; }
      if (D.kind === "creator" || D.kind === "community") { add(o, D.line1 + "-Schublade", D.line2, "mude schublade"); return; }
      if (D.kind === "eigen") { add(o, D.line1, D.line2 + " · nur bei MUDE", (o.words || "") + " erde " + o.special); return; }
      add(o, D.line1, D.line2 + " · " + distText(o), searchKey(o));
    });
    add(core, "MUDE-Erde", "Erde-31081939 · Marvel Universe DE", "ursprung mude mvd erde");
    creatorWorlds.concat(montrigor ? [montrigor] : []).forEach(function (c) {
      add(c, c.name, c.role, (c.handle || "") + " creator");
      (c.children || []).forEach(function (s) { add(s, s.name, "kreist um " + c.name, ""); });
    });
    storyNodes.forEach(function (s, i) {
      add(s, s.data.title, s.data.dateLabel, s.data.date + " eintrag geschichte " + (i + 1));
    });
    // Planeten, Reiche, Orte und Wesen aus den Daten
    realObjs.forEach(function (o) {
      if (o.kids) { return; }
      var home = homeDrawer(o);
      var what = o.type === "being" ? "Kosmisches Wesen" : KAT[o.kat].name;
      var sd = SONDER_BY_LEX[o.real.name];
      add(o, sd ? sd.name : o.name, what + (home ? " · in " + home.line1 : ""), searchKey(o) + (sd ? " sonderort " + norm(o.name) : ""));
    });
    fixed.forEach(function (o) {
      if (o.type === "monument" || o.type === "edge" || o.type === "future" || o.type === "ship") {
        add(o, o.name, o.type === "edge" ? "ganz weit draußen im Zufallsraum" : "in der MUDE-Schublade", (o.label || "") + " " + (o.text || ""));
      }
    });
    if (mudeDelta) { add(mudeDelta, mudeDelta.name, "MUDE-Sternenkarte · Planet in der MUDE-Schublade", "delta 38 e mude sternenkarte"); }
    return list;
  }

  function earthFor(num) {
    if (num === core.special) { return mudeUni; }
    if (uniByNr[num]) { return uniByNr[num]; }
    if (earthByNo[num]) { return earthByNo[num]; }
    if (virtualEarths[num]) { return virtualEarths[num]; }
    // Eine Nummer, die es (noch) nicht gibt: eine neue Erde draußen im Zufallsraum
    var seed = Art.hash(parseInt(num.slice(-9), 10) | 0, num.length, 4711);
    var rr = Art.rng(seed);
    var ang = rr() * TAU, dist = RB + 9000 + rr() * 150000;
    var o = { id: "erde-n" + num, seed: seed, x: Math.round(Math.cos(ang) * dist), y: Math.round(Math.sin(ang) * dist), searched: true, gesucht: true, raum: true };
    worldBody(o, rr, 1);
    o.name = "Erde-" + num;
    o.kat = "zufall";
    virtualEarths[num] = o;
    fixed.push(o);
    return o;
  }

  function searchResults(q) {
    if (!SEARCH) { SEARCH = searchIndex(); }
    var n = norm(q), out = [];
    if (!n) { return out; }
    var parts = n.split(" ");
    // „616“, „erde 616“, „earth 838“, „trn1446“, „1610b“
    var num = /^(?:erde |earth )?((?:trn)?\d{1,12}[a-z]?)$/.exec(n);
    var nr = num ? num[1].toUpperCase() : "";
    SEARCH.forEach(function (it) {
      if (!parts.every(function (p) { return it.key.indexOf(p) >= 0; })) { return; }
      var lab = norm(it.label);
      var score = lab === n ? 0 : (lab.indexOf(n) === 0 ? 1 : (lab.indexOf(n) >= 0 ? 2 : 3));
      if (it.o.real && it.o.kids) { score -= 0.4; }          // die echten Universen sind die Hauptsache
      if (num && (it.o.special === nr || (it.o.real && it.o.real.nrs && it.o.real.nrs.indexOf(nr) >= 0))) { score = -1; }
      out.push({ it: it, score: score });
    });
    out.sort(function (a, b) { return a.score - b.score; });
    out = out.slice(0, 9).map(function (r) { return r.it; });
    // Reine Zahl (oder „Erde 1234“): es gibt immer eine Erde mit dieser Nummer
    if (num && /^\d+$/.test(nr) && !earthByNo[nr] && !uniByNr[nr] && nr !== core.special) { out.push({ virtual: nr, label: "Erde-" + nr, sub: "dorthin springen" }); }
    return out;
  }

  function goToObject(o, z) { travelTo(o, z); }

  function chooseResult(r) {
    searchList.hidden = true;
    searchInput.blur();
    if (r.virtual) {
      goToObject(earthFor(r.virtual), 0.9);
      toast("Erde-" + r.virtual + " – die hat vor dir noch niemand besucht.");
    } else {
      goToObject(r.o, r.z);
    }
  }

  function renderSearch(q) {
    var res = searchResults(q);
    searchList.innerHTML = "";
    if (!norm(q)) { searchList.hidden = true; return; }
    if (!res.length) {
      var none = document.createElement("li");
      none.className = "mv-search__none";
      none.textContent = "Nichts gefunden. Probier eine Zahl (616, 3131 …) oder einen Namen.";
      searchList.appendChild(none);
    }
    res.forEach(function (r) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mv-search__item";
      var l = document.createElement("span");
      l.className = "mv-search__label";
      l.textContent = r.label;
      var s = document.createElement("span");
      s.className = "mv-search__sub";
      s.textContent = r.sub || "";
      b.appendChild(l);
      b.appendChild(s);
      b.addEventListener("click", function () { chooseResult(r); });
      li.appendChild(b);
      searchList.appendChild(li);
    });
    searchList.hidden = false;
  }

  if (searchForm && searchInput && searchList) {
    searchInput.addEventListener("input", function () { renderSearch(searchInput.value); });
    searchInput.addEventListener("focus", function () { if (searchInput.value) { renderSearch(searchInput.value); } });
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var res = searchResults(searchInput.value);
      if (res.length) { chooseResult(res[0]); }
      else if (norm(searchInput.value)) { toast("Nichts gefunden. Probier eine Zahl oder einen Namen."); }
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { searchList.hidden = true; searchInput.blur(); }
      e.stopPropagation();
    });
    document.addEventListener("pointerdown", function (e) {
      if (!searchForm.contains(e.target)) { searchList.hidden = true; }
    });
  }

  /* ====================================================== FILTER-BEDIENUNG
     Das Feld mit den Chips (links, auf dem Handy von unten): Kategorien an- und
     abwählen, Status, Offiziell-Grad, Suche – und darunter die Liste der
     sichtbaren Welten, sortierbar nach Entfernung zu MUDE.                   */
  var filterBox = $("mv-filter"), filterToggle = $("mv-filter-toggle"), filterN = $("mv-filter-n");
  var filterMore = false, filterTimer = 0;
  var countById = {};
  countable.forEach(function (o) { countById[o.id] = o; });

  function listName(o) {
    if (o.type === "story") { return [o.data.dateLabel, o.data.title]; }
    if (o.type === "creator") { return [o.name, o.role]; }
    if (o.type === "core") { return ["MUDE", "Ursprung · Universum " + core.special]; }
    if (o.type === "schublade") { return [o.name, o.sub]; }
    if (o.real && o.kids) { return [o.name, o.sub]; }
    if (o.real) { return [o.name, (o.type === "being" ? "Kosmisches Wesen" : (o.real.typ || KAT[o.kat].name)) + (o.parent ? " · " + o.parent.name : "")]; }
    return [o.name || "", o.type === "monument" ? "Versteckter Ort" : (o.own ? "nur bei MUDE" : "")];
  }

  function chipHtml(group, id, text, on, tip, hue) {
    return '<button class="mv-chip" type="button" data-g="' + group + '" data-id="' + esc(id) + '" aria-pressed="' + (on ? "true" : "false") + '"' +
      (tip ? ' title="' + esc(tip) + '"' : "") + (hue !== undefined ? ' style="--h:' + hue + '"' : "") + ">" + esc(text) + "</button>";
  }

  // Ein Schalter (an/aus) – oben im Filterfeld und auf breiten Bildschirmen auch direkt unter der Suche
  function switchHtml(s) {
    return '<button class="mv-switch" type="button" role="switch" data-sw="' + s[0] + '" aria-checked="' + (filter[s[0]] ? "true" : "false") + '" title="' + esc(s[2]) + '">' +
      '<span class="mv-switch__track" aria-hidden="true"><span class="mv-switch__knob"></span></span><span class="mv-switch__text">' + esc(s[1]) + "</span></button>";
  }

  function toggleSwitch(id) {
    if (id === "haupt" && filter.alle) { toast("Die Hauptuniversen gehören zu „Alle Erden“ – erst dort ausschalten."); return; }
    filter[id] = !filter[id];
    applyFilter();
  }

  function buildSwitchBar() {
    var bar = $("mv-schalter");
    if (!bar) { return; }
    bar.innerHTML = SWITCHES.map(switchHtml).join("");
    bar.hidden = false;
    bar.addEventListener("click", function (e) {
      var sw = e.target.closest("[data-sw]");
      if (sw) { toggleSwitch(sw.getAttribute("data-sw")); }
    });
  }

  function buildFilterUi() {
    if (!filterBox) { return; }
    var h = '<div class="mv-filter__head"><h2 class="mv-filter__title">Welten filtern</h2>' +
      '<button class="mv-filter__close" type="button" data-act="close" aria-label="Filter schließen">×</button></div>' +
      '<p class="mv-filter__sum" id="mv-filter-sum" aria-live="polite"></p>' +
      '<div class="mv-filter__switches" role="group" aria-label="Was ist zu sehen?">' + SWITCHES.map(switchHtml).join("") + "</div>" +
      '<div class="mv-filter__scroll">';
    h += '<div class="mv-fein" id="mv-fein"></div>';
    h += '<details class="mv-filter__more"' + (allOn(filter.status, STATUS) && allOn(filter.grad, GRADE) ? "" : " open") + '>' +
      '<summary>Mehr Filter <small>Status, Offiziell-Grad</small></summary>';
    h += '<fieldset class="mv-filter__set"><legend>Status <small>der echten Welten</small></legend><div class="mv-chips">' +
      STATUS.map(function (s) { return chipHtml("status", s[0], s[1], filter.status[s[0]]); }).join("") + "</div></fieldset>";
    h += '<fieldset class="mv-filter__set"><legend>Wie offiziell ist die Nummer?</legend><div class="mv-chips">' +
      GRADE.map(function (g) { return chipHtml("grad", g[0], g[0] === "ohne" ? "ohne Nummer" : g[0], filter.grad[g[0]], g[1]); }).join("") + "</div></fieldset>";
    h += '<p class="mv-filter__quick"><button class="mv-quick" type="button" data-act="standard">Alles auf Standard</button></p></details>';
    h += '<div class="mv-filter__find"><label class="sr-only" for="mv-filter-q">In den Welten suchen (Nummer oder Name)</label>' +
      '<input class="mv-filter__q" id="mv-filter-q" type="search" placeholder="Nummer oder Name" autocomplete="off" spellcheck="false" enterkeyhint="search">' +
      '<label class="sr-only" for="mv-filter-sort">Sortieren</label><select class="mv-filter__sort" id="mv-filter-sort">' +
      '<option value="nah">nächste zuerst</option><option value="fern">fernste zuerst</option>' +
      '<option value="nr">nach Nummer</option><option value="name">nach Name</option></select></div>';
    h += '<ol class="mv-filter__list" id="mv-filter-list"></ol>';
    h += '<p class="mv-filter__fact" id="mv-filter-fact"></p></div>';
    filterBox.innerHTML = h;
    $("mv-filter-q").value = filter.q;
    $("mv-filter-sort").value = filter.sort;

    filterBox.addEventListener("click", function (e) {
      var chip = e.target.closest(".mv-chip"), act = e.target.closest("[data-act]"), item = e.target.closest("[data-obj]");
      var sw = e.target.closest("[data-sw]");
      if (sw) { toggleSwitch(sw.getAttribute("data-sw")); return; }
      var fg = e.target.closest("[data-fein]");
      if (fg) { feinKlick(fg.getAttribute("data-fein"), fg.getAttribute("data-was")); return; }
      if (chip) {
        var g = chip.getAttribute("data-g"), id = chip.getAttribute("data-id");
        filter[g][id] = !filter[g][id];
        applyFilter();
      } else if (act) {
        var a = act.getAttribute("data-act");
        if (a === "close") { toggleFilter(false); }
        else if (a === "more") { filterMore = true; renderFilterList(); }
        else { quickFilter(a); }
      } else if (item && countById[item.getAttribute("data-obj")]) {
        if (W < 700) { toggleFilter(false); }
        travelTo(countById[item.getAttribute("data-obj")]);
      }
    });
    $("mv-filter-q").addEventListener("input", function () {
      filter.q = normText(this.value);
      window.clearTimeout(filterTimer);
      filterTimer = window.setTimeout(applyFilter, 140);
    });
    $("mv-filter-q").addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") { this.blur(); } });
    $("mv-filter-sort").addEventListener("change", function () { filter.sort = this.value; filterMore = false; renderFilterList(); });
  }

  /* ---- Feinfilter: Gruppen und Untergruppen ---- */
  function feinZustand(g) {
    var an = g.subs.filter(function (sb) { return filter.unter[sb[0]]; }).length;
    return an === g.subs.length ? "true" : (an ? "mixed" : "false");
  }
  function renderFein() {
    var box = $("mv-fein");
    if (!box) { return; }
    var h = '<p class="mv-fein__head">Gruppen <small>ganz an/aus – oder aufklappen und einzeln wählen</small></p>';
    FEIN.forEach(function (g, i) {
      if (i === 8) { h += '<p class="mv-fein__head">In den Schubladen</p>'; }
      var multi = g.subs.length > 1, offen = !!feinOffen[g.id];
      h += '<div class="mv-fein__g" style="--h:' + g.hue + '">' +
        '<button class="mv-chip mv-fein__chip" type="button" data-fein="' + g.id + '" data-was="gruppe" aria-pressed="' + feinZustand(g) + '">' + esc(g.name) + "</button>" +
        (multi ? '<button class="mv-fein__auf" type="button" data-fein="' + g.id + '" data-was="auf" aria-expanded="' + offen + '" aria-label="' + esc(g.name) + ' aufklappen">' + (offen ? "▴" : "▾") + "</button>" : "") +
        (g.innen ? "" : '<button class="mv-fein__nur" type="button" data-fein="' + g.id + '" data-was="nur" title="Nur diese Gruppe zeigen">nur</button>') + "</div>";
      if (multi && offen) {
        h += '<div class="mv-chips mv-fein__subs">' + g.subs.map(function (sb) {
          return '<button class="mv-chip" type="button" data-fein="' + sb[0] + '" data-was="unter" aria-pressed="' + (filter.unter[sb[0]] ? "true" : "false") + '" style="--h:' + g.hue + '">' + esc(sb[1]) + "</button>";
        }).join("") + "</div>";
      }
    });
    box.innerHTML = h;
  }
  function feinGruppe(id) { return FEIN.filter(function (g) { return g.id === id; })[0]; }
  // Wer eine Erden-Gruppe einschaltet, will sie sehen – dafür muss „Alle Erden“ an sein
  function alleNoetig(g) {
    if (!g.innen && !filter.alle) { filter.alle = true; toast("„Alle Erden anzeigen“ ist jetzt an"); }
  }
  function feinKlick(id, was) {
    var g;
    if (was === "auf") { feinOffen[id] = !feinOffen[id]; renderFein(); return; }
    if (was === "unter") {
      g = FEIN.filter(function (x) { return x.subs.some(function (sb) { return sb[0] === id; }); })[0];
      filter.unter[id] = !filter.unter[id];
      if (filter.unter[id]) { alleNoetig(g); }
    } else if (was === "gruppe") {
      g = feinGruppe(id);
      var an = feinZustand(g) !== "true";
      g.subs.forEach(function (sb) { filter.unter[sb[0]] = an; });
      if (an) { alleNoetig(g); }
    } else if (was === "nur") {
      g = feinGruppe(id);
      FEIN.forEach(function (x) { if (!x.innen) { x.subs.forEach(function (sb) { filter.unter[sb[0]] = x === g; }); } });
      alleNoetig(g);
      toast("Nur " + g.name);
    }
    applyFilter();
    // „nur …“: die Karte zeigt gleich, wo diese Welten liegen
    if (was === "nur" && !(GL && GL.gang && GL.aktiv)) {
      var f = fitVisible();
      closePanel();
      flyTo(f.x, f.y, f.z, 1.5);
    }
  }

  // „Alles auf Standard“: Hauptuniversen und MUDE an, Unlogisches aus, alle Chips an
  function quickFilter() {
    filterAll();
    var q = $("mv-filter-q");
    if (q) { q.value = ""; }
    applyFilter();
  }

  function fitTo(list) {
    if (!list.length) { return; }
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    list.forEach(function (o) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); });
    var z = clamp(Math.min(W / (x1 - x0 + 1400), (H - 160) / (y1 - y0 + 1400)), 0.06, 0.7);
    closePanel();
    flyTo((x0 + x1) / 2, (y0 + y1) / 2, z, 1.7);
  }

  function countVisible() {
    var n = 0;
    countable.forEach(function (o) { if (passes(o)) { n++; } });
    return n;
  }

  function nrValue(o) {
    var d = o.real;
    if (!d || !d.nr) { return 1e15; }
    var n = parseInt(String(d.nr).replace(/\D/g, ""), 10);
    return (/^TRN/.test(d.nr) ? 1e13 : 0) + (isNaN(n) ? 1e12 : n);
  }

  function renderFilterList() {
    var listEl = $("mv-filter-list");
    if (!listEl || !filterBox || filterBox.hidden) { return; }
    var list = countable.filter(passes);
    var s = filter.sort;
    // Bei „nach Name“ zählt bei Universen der Name der Welt, nicht „Earth-…“
    function nameOf(o) { var n = listName(o); return o.real && o.kids ? n[1] : n[0]; }
    list.sort(s === "fern" ? function (a, b) { return distanceLy(b) - distanceLy(a); } :
      (s === "nr" ? function (a, b) { return nrValue(a) - nrValue(b) || distanceLy(a) - distanceLy(b); } :
      (s === "name" ? function (a, b) { return nameOf(a).localeCompare(nameOf(b), "de"); } :
      function (a, b) { return distanceLy(a) - distanceLy(b); })));
    var max = filterMore ? list.length : 60;
    var h = list.slice(0, max).map(function (o) {
      var n = listName(o);
      return '<li><button class="mv-fl" type="button" data-obj="' + esc(o.id) + '" style="--h:' + (o.khue !== undefined ? o.khue : KAT[o.kat || "mude"].hue) + '">' +
        '<span class="mv-fl__name">' + esc(n[0]) + '</span><span class="mv-fl__dist">' + distText(o) + '</span>' +
        '<span class="mv-fl__sub">' + esc(n[1] || "") + "</span></button></li>";
    }).join("");
    if (list.length > max) { h += '<li><button class="mv-fl mv-fl--more" type="button" data-act="more">… und ' + (list.length - max) + " weitere zeigen</button></li>"; }
    if (!list.length) { h = '<li class="mv-filter__none">Keine Welt passt zu dieser Auswahl.</li>'; }
    listEl.innerHTML = h;
  }

  function refreshFilterUi() {
    var n = countVisible(), total = countable.length;
    var sum = n + " von " + total + " Welten sichtbar" + (!filter.unlogisch ? " · dazu die Zufallswelten" : "");
    var sumEl = $("mv-filter-sum");
    if (sumEl) { sumEl.textContent = sum; }
    if (filterN) { filterN.textContent = n + "/" + total; }
    if (filterToggle) { filterToggle.classList.toggle("is-set", !filterIsDefault()); filterToggle.title = sum; }
    if (filterBox) {
      Array.prototype.forEach.call(filterBox.querySelectorAll(".mv-chip[data-g]"), function (c) {
        c.setAttribute("aria-pressed", filter[c.getAttribute("data-g")][c.getAttribute("data-id")] ? "true" : "false");
      });
    }
    renderFein();
    // die Schalter – im Filterfeld und in der Leiste unter der Suche
    Array.prototype.forEach.call(document.querySelectorAll("[data-sw]"), function (b) {
      var id = b.getAttribute("data-sw"), on = id === "haupt" ? filter.haupt || filter.alle : filter[id];
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.classList.toggle("is-locked", id === "haupt" && filter.alle);
    });
    renderFilterList();
  }

  function applyFilter() {
    filterVersion++;
    forcedReal = null;
    if (GL && GL.gang && GL.aktiv) { GL.filter(); }
    filterMore = false;
    saveFilter();
    refreshFilterUi();
  }

  function toggleFilter(on) {
    if (!filterBox) { return; }
    var show = on === undefined ? filterBox.hidden : on;
    filterBox.hidden = !show;
    if (filterToggle) { filterToggle.setAttribute("aria-expanded", show ? "true" : "false"); }
    document.body.classList.toggle("mv-filter-open", show);
    if (show) {
      renderFilterList();
      var fact = $("mv-filter-fact");
      if (fact && DATA && DATA.wusstest && DATA.wusstest.length) {
        fact.textContent = "Wusstest du? " + DATA.wusstest[Math.floor(Math.random() * DATA.wusstest.length)];
      }
      hideHelp();
    }
  }

  if (filterBox && DATA) {
    buildSwitchBar();
    buildFilterUi();
    refreshFilterUi();
    if (filterToggle) { filterToggle.addEventListener("click", function () { toggleFilter(); }); }
    if (filterFromHash && window.matchMedia && window.matchMedia("(min-width: 900px)").matches) { toggleFilter(true); }
  } else if (filterToggle) {
    filterToggle.hidden = true;
  }

  /* =================================================== SCHUBLADEN-KARTE
     Geht eine Schublade auf, steht links (am Handy unten) eine Karte mit
     ihrem Namen, dem Weg zurück zur Übersicht und allem, was darin liegt. */
  var drawerEl = $("mv-drawer");

  function drawerChanged(vorher) {
    // Spiegel-Gang: Schublade zu (hinausgezoomt oder „← Übersicht“) → zurück in den Gang
    if (GL && GL.gang && GL.aktiv && !openD && GL.modus() === "schublade") { GL.zurueck(vorher || null); }
    writeHash();
    if (openD) { discover(openD.obj); }
    if (openObj && openObj.inD && openObj.inD !== openD) { closePanel(); }
    renderDrawerCard();
    if (GL && GL.schublade) { GL.schublade(openD); }
  }

  function bodyChips(head, list, D) {
    if (!list.length) { return ""; }
    return '<h3 class="mv-drawer__h">' + esc(head) + (list.length > 1 ? " <small>" + list.length + "</small>" : "") + '</h3><p class="mv-kids">' +
      list.map(function (o) {
        var cls = "mv-kid" + (o.leer ? " mv-kid--leer" : "") + (o.sonder && !o.leer ? " mv-kid--sonder" : "");
        var name = o.type === "story" ? o.data.dateLabel : (o.erde || o === core ? D.line1 : o.name);
        return '<button class="' + cls + '" type="button" data-body="' + esc(o.id) + '"' + (o.leer ? ' title="in diesem Universum nicht belegt"' : "") + ">" + esc(name) + "</button>";
      }).join("") + "</p>";
  }

  // Die Tabelle einer Schublade: Bewohner, Entfernung, Schöpfer, Erscheinungsjahr, Helden, Ereignisse
  function drawerTable(D) {
    var u = D.obj.real, m = u && u.mk && u.mk[0], rows = [];
    function row(k, v, note, lang) { if (v) { rows.push([k, v, note || "", !!lang]); } }
    if (D.kind === "uni") {
      row("Bewohner", m && m.bewohner, m && m.bewohner ? "MUDE-Fanwert" : "");
      row("Entfernung zu MUDE", distText(D.obj), "MUDE-Wert");
      row("Schöpfer", u.schoepfer || (m && m.wer), "", true);
      row("Erscheinungsjahr", u.jahr ? String(u.jahr) : "");
      row("Helden", u.helden, "", true);
      row("Ereignisse", u.ereignisse, "", true);
      if (!u.helden && !u.ereignisse && m && m.text) { row("Kurz", m.text, "MittelKap", true); }
    } else if (D.kind === "mude") {
      var mm = DATA && DATA.mude && DATA.mude.mude;
      row("Bewohner", mm ? mm.bewohner : "Creator-Netzwerk", "MUDE-Fanwert");
      row("Entfernung zu MUDE", "0 Lj", "Ursprung");
      row("Schöpfer", mm ? mm.wer : "MUDE-Team");
      row("Erscheinungsjahr", "2026", "Nummer nach dem 31.08.1939");
      row("Helden", creatorWorlds.map(function (c) { return c.name; }).join(", "), "die Creator");
      row("Ereignisse", storyNodes.length + " Einträge der Geschichte, vom " + (storyNodes[0] ? storyNodes[0].data.dateLabel : "") +
        " bis zum " + (storyNodes.length ? storyNodes[storyNodes.length - 1].data.dateLabel : ""), "", true);
    } else if (D.kind === "creator") {
      row("Bewohner", creatorWorlds.length + " Creator");
      row("Entfernung zu MUDE", distText(D.obj), "MUDE-Wert");
      row("Helden", creatorWorlds.map(function (c) { return c.name + (c.role ? " (" + c.role + ")" : ""); }).join(", "), "", true);
    } else if (D.kind === "community") {
      row("Bewohner", COMMUNITY_LIST.length ? COMMUNITY_LIST.length + (COMMUNITY_LIST.length === 1 ? " Welt" : " Welten") : "noch niemand – bald die ersten Welten");
      row("Entfernung zu MUDE", distText(D.obj), "MUDE-Wert");
    } else {
      row("Entfernung zu MUDE", distText(D.obj), "MUDE-Wert");
      row("Schöpfer", "MUDE");
      row("Kurz", D.obj.text || "", "", true);
    }
    if (!rows.length) { return ""; }
    return '<table class="mv-tab"><tbody>' + rows.map(function (r) {
      var v = esc(r[1]) + (r[2] ? " <em>" + esc(r[2]) + "</em>" : "");
      return "<tr><th scope=\"row\">" + esc(r[0]) + "</th><td>" +
        (r[3] ? '<span class="mv-tab__lang" role="button" tabindex="0" title="Antippen für alles">' + v + "</span>" : v) + "</td></tr>";
    }).join("") + "</tbody></table>";
  }

  function drawerCardHtml(D) {
    var b = ensureBodies(D), h = "";
    var kind = D.kind === "uni" ? KAT[D.obj.kat].name : (D.kind === "eigen" ? "nur bei MUDE" : "MUDE-Projekt");
    h += '<p class="mv-drawer__kicker">Schublade · ' + esc(kind) + "</p>";
    h += '<h2 class="mv-drawer__title" id="mv-drawer-title">' + esc(D.line1) + "</h2>";
    h += '<p class="mv-drawer__sub">' + esc(D.line2) + "</p>";
    var u = D.obj.real;
    if (u && (u.unlogisch || u.kids)) {
      h += '<p class="mv-badges">' + (u.unlogisch ? badge("unlogisch", "unlogisch", u.unlogisch) : "") +
        (u.kids ? badge("unlogisch", "Kids & Junior", "Kinderwelt – „Unlogisches ausblenden“ blendet sie aus") : "") + "</p>";
    }
    h += '<p class="mv-drawer__actions"><button class="mv-drawer__btn" type="button" data-d="zu">' + (GL && GL.gang ? "← zurück in den Gang" : "← Übersicht") + "</button>" +
      '<button class="mv-drawer__btn mv-drawer__btn--info" type="button" data-d="info">' +
      (D.kind === "creator" || D.kind === "community" ? "Über diese Schublade" : "Alles über diese Welt") + "</button></p>";
    // am Handy steckt auch die Tabelle im Aufklapp-Bereich – so bleibt die Schublade selbst zu sehen
    var phone = W <= 640;
    if (!phone) { h += drawerTable(D); }
    h += '<details class="mv-drawer__more"' + (phone ? "" : " open") + '><summary>' + (phone ? "Daten und Inhalt" : "Was liegt in dieser Schublade?") +
      '</summary><div class="mv-drawer__scroll">' + (phone ? drawerTable(D) : "");

    var pick = function (f) { return b.filter(f); };
    h += bodyChips("Sonne", pick(function (o) { return o.type === "stern"; }), D);
    if (D.earth) {
      var moons = D.earth.moons ? D.earth.moons.length : 0;
      h += bodyChips("Erde" + (D.kind === "mude" ? "" : (moons ? " · " + moons + (moons === 1 ? " Mond" : " Monde") : " · ohne Mond")), [D.earth], D);
    }
    h += bodyChips("Orte auf der Erde", pick(function (o) { return o.type === "place"; }), D);
    h += bodyChips("Planeten und Monde", pick(function (o) { return o.real && o.kat === "planet"; }), D);
    h += bodyChips("Reiche und Dimensionen", pick(function (o) { return o.type === "realm" && !o.sonder; }), D);
    h += bodyChips("Kosmische Wesen", pick(function (o) { return o.type === "being"; }), D);
    h += bodyChips("Creator", pick(function (o) { return o.type === "creator"; }), D);
    h += bodyChips("Welten", pick(function (o) { return o.community || o === mudeDelta; }), D);
    h += bodyChips("Geschichte", pick(function (o) { return o.type === "story"; }), D);
    h += bodyChips("Besondere Orte", pick(function (o) { return o.type === "monument" || o === future || o.type === "join"; }), D);
    h += bodyChips("Sonderorte", pick(function (o) { return !!o.sonder; }), D);
    h += "</div></details>";
    return h;
  }

  function renderDrawerCard() {
    if (!drawerEl) { return; }
    if (!openD) { drawerEl.hidden = true; drawerEl.innerHTML = ""; document.body.classList.remove("mv-schublade-offen"); return; }
    drawerEl.innerHTML = drawerCardHtml(openD);
    drawerEl.hidden = false;
    document.body.classList.add("mv-schublade-offen");
  }

  // Spiegel-Gang: direkt in eine Schublade (nach dem Zerbrechen des Splitters)
  function enterDrawer(D) {
    fly = null;
    vel.x = vel.y = 0;
    cam.z = zOpen(D) * 1.02;
    var c = drawerCam(D, cam.z);
    cam.x = c[0]; cam.y = c[1];
    updateFocus();
    if (flashEl && !reduced) {
      flashEl.style.transition = "none";
      flashEl.style.opacity = "0.85";
      void flashEl.offsetWidth;
      flashEl.style.transition = "opacity 0.8s ease";
      flashEl.style.opacity = "0";
    }
  }

  // Schublade schließen: hinauszoomen, bis die Nachbarn wieder zu sehen sind
  // (im Spiegel-Gang: zurück in den Gang)
  function closeDrawer() {
    if (!openD) { return; }
    if (GL && GL.gang && GL.aktiv) {
      var Dz = openD;
      closePanel();
      openD = null; focus = null; openness = 0;
      drawerChanged(Dz);
      return;
    }
    var D = openD;
    closePanel();
    flyTo(D.x, D.y + D.G * 0.4, Math.max(MIN_Z, zOpen(D) * 0.22), 1.1);
  }

  if (drawerEl) {
    drawerEl.addEventListener("keydown", function (e) {
      var lang = e.target.closest && e.target.closest(".mv-tab__lang");
      if (lang && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); lang.classList.toggle("is-offen"); }
    });
    drawerEl.addEventListener("click", function (e) {
      var lang = e.target.closest(".mv-tab__lang");
      if (lang) { lang.classList.toggle("is-offen"); return; }
      var btn = e.target.closest("[data-d], [data-body]");
      if (!btn || !openD) { return; }
      var D = openD;
      if (btn.getAttribute("data-d") === "zu") { closeDrawer(); }
      else if (btn.getAttribute("data-d") === "info") {
        openPanel(D.kind === "mude" ? core : (D.kind === "eigen" ? D.earth : D.obj));
      } else if (btn.hasAttribute("data-body") && D.byId[btn.getAttribute("data-body")]) {
        if (W < 700) { var det = drawerEl.querySelector("details"); if (det) { det.open = false; } }
        travelTo(D.byId[btn.getAttribute("data-body")]);
      }
    });
  }

  /* ============================================================== EINGABE */
  var pointers = new Map();
  var drag = null;
  var pinch = null;
  var lastTap = { t: 0, x: 0, y: 0 };

  function pickAt(px, py) {
    if (gangAn()) { var Dg = GL.pick(px, py); return Dg ? Dg.obj : null; }
    var best = null, bestD = Infinity;
    for (var i = 0; i < visibleObjs.length; i++) {
      var o = visibleObjs[i];
      var p = toScreen(o.x, o.y);
      var d = Math.hypot(p[0] - px, p[1] - py);
      var r = Math.max(hitRadius(o) * cam.z, cam.z < 0.28 && !o.inD ? 9 : 0) + 10;
      var score = d / r + (o.type === "nebula" ? 0.6 : 0) + (o.type === "sun" || o.type === "stern" ? 0.3 : 0);
      if (d < r && score < bestD) { bestD = score; best = o; }
    }
    for (var c = 0; c < comets.length; c++) {
      var cp = toScreen(comets[c].x, comets[c].y);
      if (Math.hypot(cp[0] - px, cp[1] - py) < 26) { return comets[c]; }
    }
    if (best) { return best; }
    // Galaxien der Übersicht (Schubladen) – auch ihr Namensschild zählt
    for (var g = 0; g < visibleGals.length; g++) {
      var D = visibleGals[g];
      if (D.obj) {
        var dd = Math.hypot(D._p[0] - px, D._p[1] - py), rr = Math.max(16, D._Rs * 0.95);
        var onLabel = D._lb && px >= D._lb[0] && px <= D._lb[2] && py >= D._lb[1] && py <= D._lb[3];
        var sc = onLabel ? 0.5 : dd / rr;
        if ((dd < rr || onLabel) && sc < bestD) { bestD = sc; best = D.obj; }
      } else if (cam.z < 0.14) {
        var gp = toScreen(D.x, D.y), d2 = Math.hypot(gp[0] - px, gp[1] - py), r2 = Math.max(14, D.R * cam.z * 0.75);
        if (d2 < r2 && d2 / r2 < bestD) { bestD = d2 / r2; best = D; }
      }
    }
    return best;
  }

  function activate(o) {
    if (!o) { closePanel(); return; }
    if (o.type === "comet") {
      comets.splice(comets.indexOf(o), 1);
      flags.comets = (flags.comets || 0) + 1;
      saveFlags();
      toast("Komet gefangen! (" + flags.comets + ")");
      return;
    }
    // eine Galaxie der Übersicht: hineinfliegen, die Schublade geht auf
    if (o.drawer && o.drawer.obj === o) { travelTo(o); return; }
    // Spiegelwand: Eine geschlossene Facette wird angeflogen – dabei zerspringt sie und gibt die Welt frei
    if (GL && GL.aktiv && GL.zu && o.type !== "galaxy" && GL.zu(o)) { travelTo(o); return; }
    openPanel(o);
  }

  function localXY(e) {
    var r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  canvas.addEventListener("pointerdown", function (e) {
    var xy = localXY(e);
    pointers.set(e.pointerId, { x: xy[0], y: xy[1] });
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* manche Browser lehnen das ab – dann eben ohne */ }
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
    if (pinch && pointers.size >= 2 && gangAn()) {
      var gp = Array.from(pointers.values()), gd = Math.hypot(gp[0].x - gp[1].x, gp[0].y - gp[1].y);
      GL.fahren((gd - pinch.d) * 0.12);
      pinch.d = gd;
    } else if (pinch && pointers.size >= 2) {
      var pts = Array.from(pointers.values());
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      cam.x -= (mx - pinch.mx) / cam.z;
      cam.y -= (my - pinch.my) / cam.z;
      if (pinch.d > 0) { zoomAt(mx, my, d / pinch.d); }
      pinch.d = d;
      pinch.mx = mx;
      pinch.my = my;
    } else if (drag && gangAn()) {
      var gdx = xy[0] - drag.x, gdy = xy[1] - drag.y;
      GL.ziehen(gdx, gdy, e.pointerType !== "mouse");
      drag.moved += Math.abs(gdx) + Math.abs(gdy);
      drag.x = xy[0]; drag.y = xy[1]; drag.lt = performance.now();
      if (drag.moved > 6) { canvas.classList.add("is-dragging"); }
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
    var now = performance.now();
    var quick = now - drag.t < 450;
    if (gangAn()) {
      if (drag.moved < 8 && quick && e.type === "pointerup") { activate(pickAt(drag.sx, drag.sy)); }
      drag = null;
      return;
    }
    if (drag.moved < 8 && quick && e.type === "pointerup") {
      if (now - lastTap.t < 320 && Math.hypot(drag.sx - lastTap.x, drag.sy - lastTap.y) < 30) {
        // Doppeltipp/-klick: an dieser Stelle hineinzoomen
        lastTap.t = 0;
        var tw = toWorld(drag.sx, drag.sy);
        flyTo(tw[0], tw[1], cam.z * 2.4, 0.6);
      } else {
        lastTap = { t: now, x: drag.sx, y: drag.sy };
        activate(pickAt(drag.sx, drag.sy));
      }
    } else if (now - drag.lt < 80) {
      vel.x = clamp(drag.vx, -4000 / cam.z, 4000 / cam.z);
      vel.y = clamp(drag.vy, -4000 / cam.z, 4000 / cam.z);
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
    if (gangAn()) { GL.fahren(clamp(dy, -300, 300) * 0.06); return; }
    zoomAt(xy[0], xy[1], Math.exp(-clamp(dy, -300, 300) * 0.0018));
  }, { passive: false });

  var MOVE_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };

  // Easter Eggs über die Tastatur
  var KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  var keyLog = [];
  function secretKeys(key) {
    keyLog.push(key.toLowerCase());
    if (keyLog.length > 12) { keyLog.shift(); }
    var typed = keyLog.filter(function (k) { return k.length === 1; }).join("");
    if (keyLog.slice(-10).join(",") === KONAMI.join(",")) {
      goldMode = !goldMode;
      toast(goldMode ? "Watcher-Modus: Der Watcher sieht alles." : "Watcher-Modus aus");
      keyLog = [];
    } else if (/616$/.test(typed)) {
      keyLog = [];
      warpTo(ERDE616.x, ERDE616.y, 0.9);
      openPanel(ERDE616);
    } else if (/mvd$/.test(typed) || /mude$/.test(typed)) {
      keyLog = [];
      corePulse = 1;
      toast("Gerufen – der Ursprung leuchtet!");
    } else if (/watcher$/.test(typed)) {
      keyLog = [];
      toast("Er sieht dich auch.");
    }
  }

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var t = e.target;
    var inPanel = panel && panel.contains(t);
    var typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
    if (typing) { return; }
    if (e.key === "Escape") {
      if (panel && !panel.hidden) { closePanel(); }
      else if (filterBox && !filterBox.hidden) { toggleFilter(false); }
      else if (openD) { closeDrawer(); }
      return;
    }
    if (filterBox && filterBox.contains(t)) { return; }   // im Filterfeld scrollen die Pfeiltasten die Liste
    if (drawerEl && drawerEl.contains(t)) { return; }
    if (inPanel) { return; } // im Fenster scrollen die Pfeiltasten den Text
    if (e.key.length === 1 || e.key.indexOf("Arrow") === 0) { secretKeys(e.key); }
    if (MOVE_KEYS[e.key]) { keys[e.key.toLowerCase()] = MOVE_KEYS[e.key]; fly = null; hideHelp(); e.preventDefault(); }
    else if ((e.key === "+" || e.key === "=") && gangAn()) { GL.fahren(10); }
    else if ((e.key === "-" || e.key === "_") && gangAn()) { GL.fahren(-10); }
    else if (e.key === "+" || e.key === "=") { zoomAt(W / 2, H / 2, 1.35); }
    else if (e.key === "-" || e.key === "_") { zoomAt(W / 2, H / 2, 1 / 1.35); }
    else if (e.key === "0") { goHome(); }
    else if (e.key === "Enter" && t === canvas) {
      var o = pickAt(W / 2, H / 2) || nearestTo(W / 2, H / 2, 180);
      if (o) { activate(o); }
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
  var lastPosText = "", lastScale = "";
  function updateHud() {
    var z = cam.z;
    var txt;
    if (gangAn()) {
      txt = GL.modus() === "gang" ? "Spiegel-Gang · " + GL.abschnitt() : "Hypersprung …";
    } else if (fly && fly.ziel) {
      // unterwegs: die Entfernung zum Ziel läuft live herunter
      var rest = Math.hypot(fly.tx - cam.x, fly.ty - cam.y) / 10;
      txt = rest < 1 ? "Angekommen: " + typeLabel(fly.ziel) : "noch " + fmt(rest) + " Lj bis " + typeLabel(fly.ziel);
    } else if (openD) {
      var si = openD === DM ? currentStoryIndex() : -1;
      txt = si >= 0 ? "Zeitfaden · " + storyNodes[si].data.dateLabel : "Schublade · " + openD.line1 + " · " + openD.line2;
    } else if (focus && openness > 0.05) {
      txt = focus.line1 + " · " + focus.line2;
    } else if (Math.hypot(cam.x, cam.y) < RB) {
      var dn = null, dd = Infinity;
      districts.forEach(function (d) { var e = Math.hypot(d.x - cam.x, d.y - cam.y) / d.r; if (e < 1 && e < dd) { dd = e; dn = d; } });
      txt = dn ? "Bezirk · " + dn.name : "Übersicht · " + countVisible() + " Welten";
    } else if (z < 0.14) {
      txt = "Zufallsraum · " + galaxy(Math.round(cam.x / GAL), Math.round(cam.y / GAL)).name;
    } else {
      txt = "Zufallsraum · Sektor " + Math.floor(cam.x / SECTOR) + " / " + Math.floor(cam.y / SECTOR);
    }
    if (posEl && txt !== lastPosText) { posEl.textContent = txt; lastPosText = txt; }

    var lvl = gangAn() ? "Gang" : openD ? (z < zOpen(openD) * 2.5 ? "Universum" : "Details") : (Math.hypot(cam.x, cam.y) < RB ? "Übersicht" :
      (z < 0.07 ? "Galaxien" : (z < 0.28 ? "Sterne" : (z < 2 ? "Welten" : "Details"))));
    var ly = 120 / z / 10;
    var sc = lvl + " · 120 px ≈ " + (ly >= 1000 ? fmt(ly / 1000) + " Tsd." : fmt(ly)) + " Lj";
    if (scaleEl && sc !== lastScale) { scaleEl.textContent = sc; lastScale = sc; }
    if (levelEl) { levelEl.style.width = Math.round(clamp((Math.log(z) - Math.log(MIN_Z)) / (Math.log(MAX_Z) - Math.log(MIN_Z)), 0, 1) * 100) + "%"; }

    if (z >= MAX_Z * 0.97) { once("micro", "Mikroskop-Modus: So nah war noch kaum jemand."); }
    if (z <= MIN_Z * 1.05) { once("tele", "Teleskop-Modus: Weiter raus geht es nicht – das Multiversum ist trotzdem unendlich."); }
    if (Math.abs(cam.x) > 900000) { once("rand", "Du bist sehr, sehr weit draußen …"); }
  }

  /* Welche Schublade ist im Blick, wie weit ist sie offen? Offen hält sie die
     Kamera in ihren Grenzen; zwischen den Galaxien geht es nur bis zu einer
     gewissen Nähe hinein (dort gibt es nichts zu sehen). */
  function updateFocus() {
    var best = null, bd = Infinity;
    for (var i = 0; i < drawers.length; i++) {
      var D = drawers[i];
      var d = Math.hypot(cam.x - D.x, cam.y - D.y) / D.G;
      if (d < (D === openD ? 1.08 : 1) && d < bd && passes(D.obj)) { bd = d; best = D; }
    }
    focus = best;
    openness = focus ? sstep(0.35, 0.8, cam.z / zOpen(focus)) : 0;
    var now = openness > 0.5 ? focus : null;
    if (now !== openD) { var vorher = openD; openD = now; drawerChanged(vorher); }
    if (openD && !fly) {
      var lim = openD.G * 0.92, dx = cam.x - openD.x, dy = cam.y - openD.y, dd = Math.hypot(dx, dy);
      if (dd > lim) { cam.x = openD.x + dx / dd * lim; cam.y = openD.y + dy / dd * lim; vel.x *= 0.5; vel.y *= 0.5; }
    }
    if (!focus && !fly && Math.hypot(cam.x, cam.y) < RB) {
      var cap = 0.34 * Math.min(W, H) / 900;
      if (cam.z > cap) { cam.z = Math.max(cap, cam.z * 0.86); }   // sanft zurück, kein Sprung
    }
  }

  var last = performance.now();
  var echtesBild = false;   // true = vom Browser angestoßen (nicht beim Vorspulen zum Prüfen)
  function frame(now) {
    window.requestAnimationFrame(frame);
    echtesBild = true;
    tick(now);
    echtesBild = false;
  }
  function tick(now) {
    var raw = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
    var dt = Math.min(0.05, raw);
    last = now;
    time += dt;

    var kx = 0, ky = 0;
    Object.keys(keys).forEach(function (k) { kx += keys[k][0]; ky += keys[k][1]; });
    if (gangAn()) { GL.steuern(kx, ky, dt); kx = ky = 0; vel.x = vel.y = 0; }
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
      var lz = lerp(Math.log(fly.fz), Math.log(fly.tz), k);
      if (fly.arc) { var bow = Math.sin(Math.PI * k); lz = Math.min(lz, lerp(lz, Math.log(fly.arc), bow * bow)); }
      cam.z = Math.exp(lz);
      if (fly.t >= 1) {
        var then = fly.then;
        fly = null;
        if (then) { then(); }
      }
    }

    if (warpFx > 0) { warpFx = Math.max(0, warpFx - dt * 1.6); }
    if (corePulse > 0) { corePulse = Math.max(0, corePulse - dt * 0.5); }

    if (!gangAn()) { updateFocus(); }
    draw(dt);
    updateHud();
    if (GL && GL.aktiv && GL.zeichne) {
      GL.zeichne({ zeit: time, dt: raw, echt: echtesBild, x: cam.x, y: cam.y, z: cam.z, W: W, H: H, flug: !!fly,
        zx: zoomFocus[0], zy: zoomFocus[1], hover: hover, offen: openObj });
    }
  }

  /* ==================================================== ANDOCKSTELLE SPIEGEL
     Auf der Spiegelwand-Seite meldet sich hier die WebGL-Schicht an
     (js/multiversum-spiegel.js, vorher geladen). Sie bekommt, was sie zum
     Zeichnen braucht, und liefert zurück:

       aktiv          läuft WebGL? (sonst zeigt die Seite ruhig die Karte)
       tiefe          0 = Wand ist ganz … 1 = Schlucht
       sehen(o, …)    diese Welt ist im Bild → wie weit ist ihre Facette offen (0…1)?
       zu(o)          ist ihre Facette noch geschlossen?
       zoomFuer(o)    ab welchem Zoom sie zerspringt
       groesse(w, h)  Fenstergröße hat sich geändert
       zeichne(st)    ein Bild zeichnen                                       */
  var API = {
    canvas: canvas, cam: cam, KAT: KAT, core: core, reduced: reduced,
    toast: toast, fmt: fmt, hueRgb: hueRgb, clamp: clamp, lerp: lerp, sstep: sstep,
    passes: passes, rng: Art.rng, hash: Art.hash, drawers: drawers, districts: districts,
    filterAktiv: function () { return !filterIsDefault(); },
    zoomGrenzen: [MIN_Z, MAX_Z],
    // zum Ausprobieren in der Konsole: MUDE_MV.flieg("erde-838")
    flieg: function (id) { var o = objById[id] || countById[id]; if (o) { travelTo(o); } return !!o; },
    // zum Prüfen: die Zeit um so viele Sekunden vorspulen (rechnet die Bilder dazwischen wirklich)
    vor: function (sek) { var n = Math.round((sek || 1) * 60); for (var i = 0; i < n; i++) { tick(last + 1000 / 60); } return cam.z; },
    zoom: function (px, py, f) { zoomAt(px, py, f); },
    alle: function () { return countable; },
    filter: function (s) { filterAll(); filterFromString(s); applyFilter(); },
    sichtbar: function () { return visibleObjs; }
  };
  window.MUDE_MV = API;
  // Bis der neue Spiegel-Gang fertig ist (Block 6), zeigt die Spiegelwand-Seite die neue Karte.
  var SPIEGEL_GANG = true;
  if (SPIEGEL && SPIEGEL_GANG && typeof window.MUDE_SPIEGEL === "function") {
    try { GL = window.MUDE_SPIEGEL(API) || null; } catch (e) { GL = null; if (window.console) { console.warn("Spiegelwand:", e); } }
  }
  if (SPIEGEL && !(GL && GL.aktiv)) { document.body.classList.add("mv-ohne-gl"); }
  if (SPIEGEL && !SPIEGEL_GANG) {
    var ersatz = document.querySelector(".mv-ersatz");
    if (ersatz) { ersatz.textContent = "Der Spiegel-Gang wird gerade gebaut – bis dahin siehst du hier die neue Karte mit denselben Schubladen."; }
  }
  API.spiegel = GL;   // zum Nachsehen in der Konsole: MUDE_MV.spiegel.zustand()

  /* ==================================================================== Los */
  resize();
  window.addEventListener("resize", resize);
  updateCounters();

  // Am Handy steht die Suche unter dem Info-Kasten (links oben). Dessen Unterkante wird
  // gemessen und dem CSS als --mv-such-oben gereicht – so überdeckt die Suche nie den
  // Umschalter „zur Karte / zur Spiegelwand“, egal wie hoch der Kasten gerade ist.
  (function () {
    var kasten = document.querySelector(".mv-hud--top .mv-hud__box");
    if (!kasten) { return; }
    var zahlen = document.querySelector(".mv-hud--top .mv-hud__stats");
    function messen() {
      var r = kasten.getBoundingClientRect(), st = document.body.style;
      if (r.height <= 0) { return; }
      st.setProperty("--mv-such-oben", Math.round(r.bottom + 8) + "px");
      // Handy quer: Die Suche passt in die obere Reihe, zwischen Info-Kasten und Zähler
      st.setProperty("--mv-such-links", Math.round(r.right + 10) + "px");
      var z = zahlen && (zahlen.closest(".mv-hud__box") || zahlen).getBoundingClientRect();
      st.setProperty("--mv-such-rechts", Math.round(z && z.width ? window.innerWidth - z.left + 10 : 150) + "px");
    }
    messen();
    window.addEventListener("resize", messen);
    if ("ResizeObserver" in window) { new ResizeObserver(messen).observe(kasten); }
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(messen, function () {}); }
  })();

  // Die Spiegelwand beginnt immer frontal vor der ganzen Wand (nur der Ort wird gemerkt),
  // die Karte dort, wo man sie zuletzt verlassen hat.
  var CAM_KEY = GL && GL.aktiv ? "mvd-mv-cam-spiegel-3" : "mvd-mv-cam-2";
  var restored = false;
  try {
    var saved = JSON.parse(sessionStorage.getItem(CAM_KEY));
    if (saved && isFinite(saved.x) && isFinite(saved.y) && isFinite(saved.z)) {
      cam.x = saved.x; cam.y = saved.y; cam.z = clamp(saved.z, MIN_Z, MAX_Z);
      if (GL && GL.aktiv) { cam.z = Math.min(cam.z, homeZoom()); }
      restored = true;
    }
  } catch (e) { /* egal */ }
  if (!restored) { var f0 = fitVisible(); cam.x = f0.x; cam.y = f0.y; cam.z = f0.z; }

  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem(CAM_KEY, JSON.stringify({ x: cam.x, y: cam.y, z: cam.z })); } catch (e) { /* egal */ }
  });

  // Adresse: #erde=616 öffnet diese Schublade, #tag-2026-01-09 fliegt zu einem Eintrag der Geschichte
  var hash = window.location.hash.slice(1);
  var hashErde = /(?:^|&)erde=([^&]+)/.exec(hash);
  if (hashErde) {
    var DH = drawerByKey(decodeURIComponent(hashErde[1]));
    if (DH) {
      showAnyway(DH, DH.obj);
      cam.z = zOpen(DH) * 1.02; var dh = drawerCam(DH, cam.z); cam.x = dh[0]; cam.y = dh[1];
      if (GL && GL.gang && GL.aktiv) { GL.setzeSchublade(DH); updateFocus(); }
    }
  } else if (hash && hash.indexOf("=") < 0) {
    var target = storyNodes.filter(function (n) { return n.id === hash; })[0];
    if (target) {
      cam.x = DM.x; cam.y = DM.y; cam.z = zOpen(DM);
      window.setTimeout(function () { goStory(target.index); }, GL && GL.aktiv ? 900 : 300);
    }
  }

  window.requestAnimationFrame(frame);
})();
