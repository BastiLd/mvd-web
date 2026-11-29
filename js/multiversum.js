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

    layoutReal();
    realObjs.forEach(function (o) { o.x = Math.round(o.x); o.y = Math.round(o.y); });
  }

  /* Wohin mit ihnen? */
  function layoutReal() {
    var placed = [];
    function put(o, x, y, r) { o.x = x; o.y = y; placed.push({ x: x, y: y, r: r === undefined ? o.r : r }); }

    // Was schon da ist und frei bleiben muss
    placed.push({ x: 0, y: 0, r: 620 });
    fixed.forEach(function (o) {
      if (o.real || o === core) { return; }
      if (o.type === "world" || o.type === "monument" || o.type === "future") { placed.push({ x: o.x, y: o.y, r: o.r * 1.6 + 60 }); }
    });
    // MittelKaps „Delta-38 e“ ist ein Planet der alten Karte (Abschnitt -3 / 0) – der bleibt, wo er ist
    sector(-3, 0).objs.forEach(function (s) {
      if (s.type === "sun" && s.name === "Delta-38") {
        s.children.forEach(function (c) { if (/ e$/.test(c.name)) { mudeDelta = c; } });
      }
    });

    function clearance(x, y, r) {
      var best = Infinity;
      for (var i = 0; i < placed.length; i++) {
        var p = placed[i], d = Math.hypot(p.x - x, p.y - y) - p.r - r;
        if (d < best) { best = d; }
      }
      return best;
    }
    // Der Lichtfaden der Geschichte und die Creator bleiben frei
    function corridor(x, y, r) { return x > -1500 - r && x < future.x + 1400 + r && Math.abs(y) < 780 + r; }
    // Liegt hier schon eine der zufälligen Welten (oder die Bahn eines ihrer Planeten)?
    function nearRandom(x, y, r) {
      var m = r + 620;
      var sx0 = Math.floor((x - m) / SECTOR), sx1 = Math.floor((x + m) / SECTOR);
      var sy0 = Math.floor((y - m) / SECTOR), sy1 = Math.floor((y + m) / SECTOR);
      for (var sx = sx0; sx <= sx1; sx++) {
        for (var sy = sy0; sy <= sy1; sy++) {
          var objs = sector(sx, sy).objs;
          for (var i = 0; i < objs.length; i++) {
            var o = objs[i];
            var reach = o.type === "sun" && o.children.length ? o.children[o.children.length - 1].orbit + 26 : (o.type === "nebula" ? o.r * 0.45 : o.r);
            if (Math.hypot(o.x - x, o.y - y) < reach + r + 34) { return true; }
          }
        }
      }
      return false;
    }
    // Der beste freie Platz in einem Ring um (cx, cy). Nicht der allerfreieste –
    // das gäbe ein gleichmäßiges Muster –, sondern einer der guten, mit Zufall.
    function spot(rr, cx, cy, r0, r1, r, gap, noCorridor) {
      for (var round = 0; round < 9; round++) {
        var best = null, bestS = -Infinity;
        for (var i = 0; i < 34; i++) {
          var a = rr() * TAU, d = Math.sqrt(lerp(r0 * r0, r1 * r1, rr()));
          var x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
          if (!noCorridor && corridor(x, y, r)) { continue; }
          var c = clearance(x, y, r);
          if (c < gap) { continue; }
          var s = Math.min(c, gap * 1.5) + rr() * gap * 3.2;
          if (s <= bestS) { continue; }
          if (nearRandom(x, y, r)) { continue; }
          bestS = s; best = [x, y];
        }
        if (best) { return best; }
        r1 *= 1.22;               // nichts frei: weiter draußen suchen
      }
      return [cx + r1, cy];
    }

    var unis = realObjs.filter(function (o) { return o.type === "world" && o.kids; });

    // 1. Die Hauptuniversen: ganz nah an MUDE
    var NEAR = { "616": [-360, -2060], "199999": [620, 2080], "1610": [-2280, -1180], "6160": [-2440, 820], "838": [2020, -1640], "828": [2300, 1520] };
    function kidsOf(o) {
      var rr = Art.rng(Art.hash(o.seed, 9));
      var main = !!NEAR[o.real.nr];
      var R = o.r;
      o.kids.forEach(function (k) {
        if (k.parent !== o) { return; }
        var band = !main ? [1.9, 3.1, 40] : (k.type === "place" ? [1.42, 2.15, 22] :
          (k.art === "yggdrasil" ? [2.3, 3.2, 44] : (k.type === "realm" ? [3.15, 4.5, 52] : [4.35, 6.5, 70])));
        var p = spot(rr, o.x, o.y, R * band[0], R * band[1], k.r, band[2], false);
        put(k, p[0], p[1]);
      });
    }
    unis.forEach(function (o) {
      var slot = NEAR[o.real.nr];
      if (!slot) { return; }
      var p = spot(Art.rng(o.seed), slot[0], slot[1], 0, 260, o.r, 120, false);
      put(o, p[0], p[1]);
    });
    unis.forEach(function (o) { if (NEAR[o.real.nr]) { kidsOf(o); } });

    // 2. Alle anderen: in Haufen je Kategorie, jeder Haufen in seiner Himmelsrichtung
    //    (Winkel im Uhrzeigersinn, 0° = rechts, dort läuft der Lichtfaden)
    var HEAPS = {
      "mcu": [44, 3500], "mcu:whatif": [64, 5200],
      "film": [98, 3900], "film:mk": [114, 6400],
      "serie": [146, 4000], "serie:mk": [162, 7000],
      "comic": [206, 3900], "comic:kompakt": [184, 7600], "comic:corps": [230, 7600],
      "comic:exiles": [214, 10000], "comic:whatif": [196, 10600], "comic:mk": [246, 9400],
      "spiel": [270, 3900], "medien": [294, 7000],
      "spider": [318, 3500], "spider:mk": [304, 6200]
    };
    function heapOf(o) {
      var u = o.real, k = u.kat, n = u.name;
      if (k === "comic") {
        if (u.abschnitt === "A3") { return /^(Captain-Britain|Spider-UK)/.test(n) ? "comic:corps" : (/^What If/.test(n) ? "comic:whatif" : "comic:exiles"); }
        return u.abschnitt === "A10" ? "comic:kompakt" : (u.abschnitt === "MK" ? "comic:mk" : "comic");
      }
      if (k === "mcu") { return /^What If|Zombie-Welt des MCU|^Mysterio/.test(n) ? "mcu:whatif" : "mcu"; }
      if (u.abschnitt === "MK" && HEAPS[k + ":mk"]) { return k + ":mk"; }
      return HEAPS[k] ? k : "comic";
    }
    var heaps = {};
    unis.forEach(function (o) {
      if (NEAR[o.real.nr]) { return; }
      var h = heapOf(o);
      (heaps[h] = heaps[h] || []).push(o);
    });
    var discs = [];
    Object.keys(HEAPS).forEach(function (key) {
      var list = heaps[key];
      if (!list) { return; }
      var rr = Art.rng(Art.hash(key.length, key.charCodeAt(0), key.charCodeAt(key.length - 1), 31));
      var rho = 880 * Math.sqrt(list.length) * 0.56 + 260;
      var ang = (HEAPS[key][0] + (rr() - 0.5) * 9) * Math.PI / 180;
      var dist = Math.max(HEAPS[key][1], 2850 + rho);
      var cx, cy, ok;
      for (var guard = 0; guard < 80; guard++) {
        cx = Math.cos(ang) * dist; cy = Math.sin(ang) * dist;
        ok = !(cx > -1500 - rho * 0.7 && cx < future.x + 1400 + rho * 0.7 && Math.abs(cy) < 780 + rho * 0.55);
        for (var i = 0; ok && i < discs.length; i++) {
          if (Math.hypot(discs[i].x - cx, discs[i].y - cy) < discs[i].r + rho + 520) { ok = false; }
        }
        if (ok) { break; }
        dist += 260;
      }
      discs.push({ x: cx, y: cy, r: rho });
      // die „reichen“ Einträge zuerst – sie bekommen die besten Plätze
      list.sort(function (a, b) { return (b.rich - a.rich) || (a.seed - b.seed); });
      list.forEach(function (o) {
        var p = spot(rr, cx, cy, 0, rho, o.r, 250, false);
        put(o, p[0], p[1]);
      });
    });
    unis.forEach(function (o) { if (!NEAR[o.real.nr] && o.kids.length) { kidsOf(o); } });

    // 3. Kosmische Wesen: bei „ihrer“ Welt – oder im Ring um MUDE
    realObjs.forEach(function (o) {
      if (o.type !== "being") { return; }
      var rr = Art.rng(o.seed), p;
      if (o.near) {
        var main = !!NEAR[o.near.real.nr], R = o.near.r;
        p = spot(rr, o.near.x, o.near.y, R * (main ? 6.9 : 2.6), R * (main ? 8.2 : 3.8), o.r, 60, false);
      } else {
        p = spot(rr, 0, 0, 2950, 3700, o.r, 90, false);
      }
      put(o, p[0], p[1]);
    });
  }

  buildReal();
  countable = realObjs.concat(anchors.filter(function (a) { return !a.real && a.type !== "edge" && a.type !== "ship"; }));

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
    ["unlogisch", "Unlogisches ausblenden", "Zufallswelten, Witz-/Meta-Welten und ungeprüfte Einträge verstecken"]
  ];
  var SWITCH_DEFAULT = { haupt: true, alle: false, mude: true, unlogisch: true };
  var filter = { kat: {}, status: {}, grad: {}, q: "", sort: "nah", haupt: true, alle: false, mude: true, unlogisch: true };
  var filterVersion = 1;

  function filterAll() {
    KATS.forEach(function (k) { filter.kat[k.id] = true; });
    STATUS.forEach(function (s) { filter.status[s[0]] = true; });
    GRADE.forEach(function (g) { filter.grad[g[0]] = true; });
    SWITCHES.forEach(function (s) { filter[s[0]] = SWITCH_DEFAULT[s[0]]; });
    filter.q = "";
  }
  filterAll();

  function allOn(map, list) { return list.every(function (e) { return map[e.id || e[0]]; }); }
  function switchesDefault() { return SWITCHES.every(function (s) { return filter[s[0]] === SWITCH_DEFAULT[s[0]]; }); }
  function filterIsDefault() { return switchesDefault() && allOn(filter.kat, KATS) && allOn(filter.status, STATUS) && allOn(filter.grad, GRADE) && !filter.q; }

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
    if (o.kat === "mude") { return "mude"; }
    if (o.kat === "zufall" || o.type === "galaxy" || o.raum) { return "zufall"; }
    if (o.real && o.kids) { return "erde"; }
    if (o.real) { return "koerper"; }
    return "mude";
  }

  // Ist diese echte Erde nach den Schaltern und Chips zu sehen?
  function erdePasses(d) {
    var ok = d.kat === "haupt" ? (filter.haupt || filter.alle) : filter.alle;
    if (ok && filter.unlogisch && d.unlogisch) { ok = false; }
    if (ok && d.kat !== "haupt" && filter.kat[d.kat] === false) {
      // manche Welten gehören zu zwei Kategorien (Earth-928 ist Comic und Spider-Verse)
      ok = !!(d.auch && d.auch.some(function (k) { return filter.kat[k]; }));
    }
    if (ok && d.zustand && !filter.status[d.zustand]) { ok = false; }
    if (ok && d.grad && !filter.grad[d.grad]) { ok = false; }
    return ok;
  }

  // Passt dieses Ding zur Auswahl?
  function passes(o) {
    if (o._fv === filterVersion) { return o._pass; }
    var g = groupOf(o), ok;
    if (g === "mude") { ok = filter.mude; }
    else if (g === "zufall") { ok = !filter.unlogisch; }
    else if (g === "erde") { ok = erdePasses(o.real); }
    else {
      // Planeten, Reiche, Wesen: ihr Chip muss an sein, und ihre Welt muss zu sehen sein
      ok = filter.kat[o.kat] !== false;
      var home = o.parent || o.near || null;
      if (ok && home && home.real) { ok = erdePasses(home.real); }
      else if (ok && !home) { ok = filter.haupt || filter.alle; }
    }
    // Die Suche im Filter gilt für die Welten selbst – was in einer Welt liegt, bleibt dort sichtbar
    if (ok && filter.q && g !== "koerper") {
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
    try {
      var s = filterIsDefault() ? "" : "#" + filterToString();
      if (window.history && window.history.replaceState) {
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
    if (GL && GL.aktiv) { z = Math.max(z, GL.zoomFuer(o)); }
    return clamp(z, MIN_Z, MAX_Z);
  }

  // Hinfliegen – bei weiten Strecken erst hinaus, hinüber und wieder hinein.
  // Unterwegs zeigt die Anzeige oben links „noch 4.218 Lj bis Earth-838“.
  function travelTo(o, z, quiet) {
    hideHelp();
    var zz = Math.max(z || 0, viewZoom(o));
    var done = quiet ? null : function () { openPanel(o); };
    var d = Math.hypot(o.x - cam.x, o.y - cam.y);
    if (reduced || d > 900000) { warpTo(o.x, o.y, zz); if (done) { done(); } return; }
    closePanel();
    // neben das Fenster rücken, das gleich aufgeht (auf dem Handy: darüber)
    var ox = quiet ? 0 : (W > 700 ? 190 / zz : 0), oy = quiet ? 0 : (W > 700 ? 0 : 110 / zz);
    flyTo(o.x + ox, o.y + oy, zz, clamp(0.85 + Math.log(1 + d / 1400) * 0.62, 1.1, 3.6), done, o);
    var zLow = Math.min(cam.z, zz);
    if (d * zLow > Math.max(W, H) * 1.1) { fly.arc = clamp(Math.max(W, H) / (d * 1.45), MIN_Z * 3, zLow); }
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
      var S = 360, c = document.createElement("canvas");
      c.width = c.height = S;
      var x = c.getContext("2d"), cx = S / 2, cy = S / 2;
      var r = Art.rng(g.seed);
      var halo = x.createRadialGradient(cx, cy, 0, cx, cy, S * 0.5);
      halo.addColorStop(0, hsl(g.hue, 80, 65, 0.35));
      halo.addColorStop(1, hsl(g.hue, 80, 50, 0));
      x.fillStyle = halo;
      x.fillRect(0, 0, S, S);
      x.globalCompositeOperation = "lighter";
      var n = g.kind === "spiral" ? 3400 : 2400;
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

  function panelHtml(o) {
    if (o.real) { return realPanelHtml(o); }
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
        h += title(o.name) + para(o.bio);
        h += '<p class="mv-panel__note">Tipp: Zoom nah heran – um ' + esc(o.name) + ' kreist etwas.</p>';
        h += '<p class="mv-panel__actions"><a class="btn btn--red" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.handle) + " auf YouTube</a>" +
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
        h += kicker("Freier Platz") + title("Dein Universum?");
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

  // Die nächste echte Welt, die zur Auswahl passt und noch nicht besucht wurde (sonst einfach die nächste)
  function neighbour(from) {
    var best = null, bestD = Infinity, bestNew = null, bestNewD = Infinity;
    realObjs.forEach(function (o) {
      if (o === from || o.type !== "world" || !o.kids || !passes(o)) { return; }
      var d = Math.hypot(o.x - from.x, o.y - from.y);
      if (d < bestD) { bestD = d; best = o; }
      if (!found.has(o.id) && d < bestNewD) { bestNewD = d; bestNew = o; }
    });
    return bestNew && bestNewD < bestD * 4 ? bestNew : best;
  }

  /* ================================================================ REISEN */
  function homeZoom() {
    // Spiegelwand: Start weiter draußen, frontal vor der ganzen Wand
    if (GL && GL.aktiv) { return clamp(Math.min(W / 5600, H / 3300), 0.14, 0.32); }
    return clamp(Math.min(W / 2200, H / 1250), 0.42, 0.9);
  }

  function goHome() {
    closePanel();
    if (Math.hypot(cam.x, cam.y) > 40000) { warpTo(-200, 0, homeZoom()); return; }
    flyTo(-200, 0, homeZoom(), 1.4);
  }

  function goStory(i) {
    if (!storyNodes.length) { return; }
    i = clamp(i, 0, storyNodes.length - 1);
    var n = storyNodes[i];
    var far = Math.hypot(n.x - cam.x, n.y - cam.y) > 40000;
    var z = Math.max(cam.z, 0.9, GL && GL.aktiv ? GL.zoomFuer(n) : 0);
    if (far) { warpTo(n.x, n.y, z); openPanel(n); return; }
    flyTo(n.x + (W > 700 ? 160 / z : 0), n.y + (W > 700 ? 0 : 120 / z), z, 1.1, function () { openPanel(n); });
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
    warpTo(Math.cos(a) * d, Math.sin(a) * d, 0.5 + Math.random() * 0.5);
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
  function label(txt, x, y, size, color, family, weight) {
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
    if (o.type === "sun") { return o.r * 1.1; }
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

  function draw(dt) {
    frameNo++;
    // Spiegelwand: Darunter zeichnet WebGL die Wand – dieses Canvas bleibt durchsichtig
    // und zeigt nur Beschriftungen und das, was hinter einer zerbrochenen Facette liegt.
    var gl = GL && GL.aktiv ? GL : null;
    var deep = gl ? gl.tiefe : 1;             // 0 = Wand ist ganz, 1 = Schlucht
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

    var z = cam.z;
    var galA = 1 - sstep(0.07, 0.14, z);     // Galaxien: weit draußen
    var objA = sstep(0.055, 0.11, z);         // Welten: näher dran
    var realA = realObjs.length ? sstep(0.011, 0.024, z) : 0;   // die echten Universen bleiben viel länger zu sehen
    var dotMode = z < 0.28;                   // dazwischen nur als Lichtpunkte

    if (galA > 0.01 && !filter.unlogisch) { drawGalaxies(galA * (realA > 0 ? 1 - realA * 0.45 : 1)); } else { visibleGals.length = 0; }

    visibleObjs.length = 0;
    if (objA > 0.01 || realA > 0.01) {
      var hw = W / 2 / z, hh = H / 2 / z;
      var x0 = Math.floor((cam.x - hw) / SECTOR) - 1, x1 = Math.floor((cam.x + hw) / SECTOR) + 1;
      var y0 = Math.floor((cam.y - hh) / SECTOR) - 1, y1 = Math.floor((cam.y + hh) / SECTOR) + 1;
      var secs = [];
      if (objA > 0.01) {
        for (var sx = x0; sx <= x1; sx++) {
          for (var sy = y0; sy <= y1; sy++) { secs.push(sector(sx, sy)); }
        }
      }

      var fillOn = !filter.unlogisch;      // Zufallswelten sind „unlogisch“
      if (!dotMode && fillOn && deep > 0.02) {
        ctx.globalAlpha = objA * deep;
        secs.forEach(function (s) { if (s.neb) { drawNebulaBg(s.neb); } });
        secs.forEach(function (s) { if (s.belt) { drawBelt(s.belt); } });
        ctx.globalAlpha = 1;
      }
      drawStrand(objA * (filter.mude ? 1 : 0.15));

      if (dotMode) {
        ctx.globalCompositeOperation = "lighter";
        secs.forEach(function (s) {
          s.objs.forEach(function (o) {
            var col = dotColor(o);
            if (!col || !passes(o)) { return; }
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

      var drawObj = function (o) {
        if (o.minZ && z < o.minZ) { return; }
        // echte Universen und kosmische Wesen sieht man schon von ganz weit draußen
        var oa = o.real && (o.kids || o.type === "being") ? Math.max(objA, realA) : objA;
        if (oa <= 0.01) { return; }
        var p = toScreen(o.x, o.y);
        var R = o.r * z;
        var reach;
        if (o.type === "sun") { reach = (o.children.length ? o.children[o.children.length - 1].orbit * z + 40 : R * 6) + 60; }
        else if (o.type === "edge") { reach = Infinity; }
        else { reach = R * (o.type === "nebula" ? 1.4 : 3) + 60; }
        if (p[0] < -reach || p[0] > W + reach || p[1] < -reach || p[1] > H + reach) { return; }
        var vis = visOf(o, dt);
        if (vis <= 0.01) { return; }
        if (vis > 0.4) { visibleObjs.push(o); }
        var isHover = hover === o || openObj === o;
        var isNew = !found.has(o.id);
        // Spiegelwand: Wie weit ist die Facette vor dieser Welt schon zersprungen? (0 = ganz, 1 = offen)
        var open = 1;
        if (gl && o.type !== "nebula" && o.type !== "edge") {
          open = gl.sehen(o, R, vis, isHover, isNew, oa);
          if (open < 0.98) { ctx.globalAlpha = oa * vis; facetLabel(o, p[0], p[1], R, 1 - open, isHover); }
        } else if (gl && o.type === "nebula") {
          open = deep;
        }
        if (open > 0.02) {
          ctx.globalAlpha = oa * vis * open;
          // In der Spiegelwelt gibt es keine Figuren: Der Watcher zeigt sich dort nur als Licht.
          DRAW[gl && o.type === "watcher" ? "being" : o.type](o, p[0], p[1], R, isHover, isNew);
        }
        if (isNew && o.type !== "nebula" && o.type !== "edge" && R > 6) {
          ctx.globalAlpha = oa * vis;
          sparkle(p[0] + R * 0.95, p[1] - R * 0.95, Math.max(4, Math.min(9, R * 0.16)), o.x * 0.01);
        }
        ctx.globalAlpha = 1;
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
            drawObj(c);
          });
        }
      };

      if (!dotMode) {
        secs.forEach(function (s) { s.objs.forEach(function (o) { if (o.type === "nebula") { drawObj(o); } }); });
        secs.forEach(function (s) { s.objs.forEach(function (o) { if (o.type !== "nebula") { drawObj(o); } }); });
      }
      var sa2 = time * 0.12;
      ship.x = Math.cos(sa2) * 420;
      ship.y = Math.sin(sa2) * 300;
      ship.dir = sa2 + Math.PI / 2;
      fixed.forEach(drawObj);
      storyNodes.forEach(drawObj);
      if (deep > 0.5 && fillOn) { drawComets(dt); }
      drawBursts(dt);
    }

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

    drawOriginArrow();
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
    add(core, "Der Ursprung", "Marvel Universe DE · MUDE · Universum " + core.special, "start mitte home erde " + core.special, 0.9);
    CREATORS.forEach(function (c) {
      add(c, c.name, c.role, (c.handle || "") + " creator", 1);
      c.children.forEach(function (s) { add(s, s.name, "kreist um " + c.name, "", 1.6); });
    });
    storyNodes.forEach(function (s, i) {
      add(s, s.data.title, s.data.dateLabel, s.data.date + " eintrag geschichte " + (i + 1), 1);
    });
    fixed.forEach(function (o) {
      if (o.real) {
        // echte Welten: Nummer, Name, Helden, MittelKaps Name … – dazu die Entfernung
        var what = o.kids ? o.sub : (o.type === "being" ? "Kosmisches Wesen" : (o.parent ? KAT[o.kat].name + " · " + o.parent.name : KAT[o.kat].name));
        add(o, o.name, what + " · " + distText(o), searchKey(o));
      } else if (o.type === "world" && o.special) {
        add(o, o.name, o.own ? "nur bei MUDE" : "Marvel-Multiversum", (o.words || "") + " erde " + o.special, 0.9);
      } else if (o.type === "monument" || o.type === "edge" || o.type === "future" || o.type === "ship") {
        add(o, o.name, "", (o.label || "") + " " + (o.text || ""), 1);
      }
    });
    if (mudeDelta) { add(mudeDelta, mudeDelta.name, "MUDE-Sternenkarte · Planet im System Delta-38", "delta 38 e mude sternenkarte"); }
    return list;
  }

  function earthFor(num) {
    if (num === core.special) { return core; }
    if (uniByNr[num]) { return uniByNr[num]; }
    if (earthByNo[num]) { return earthByNo[num]; }
    if (virtualEarths[num]) { return virtualEarths[num]; }
    var seed = Art.hash(parseInt(num.slice(-9), 10) | 0, num.length, 4711);
    var rr = Art.rng(seed);
    var ang = rr() * TAU, dist = 9000 + rr() * 150000;
    var o = { id: "erde-n" + num, seed: seed, x: Math.round(Math.cos(ang) * dist), y: Math.round(Math.sin(ang) * dist), searched: true };
    worldBody(o, rr, 1);
    o.name = "Erde-" + num;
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
    h += '<details class="mv-filter__more"' + (allOn(filter.kat, KATS) && allOn(filter.status, STATUS) && allOn(filter.grad, GRADE) ? "" : " open") + '>' +
      '<summary>Mehr Filter <small>Kategorien, Status, Offiziell-Grad</small></summary>';
    h += '<fieldset class="mv-filter__set"><legend>Kategorien <small>wenn „Alle Erden“ an ist</small></legend><div class="mv-chips">' +
      CHIP_KATS.map(function (k) { return chipHtml("kat", k.id, k.name, filter.kat[k.id], "", k.hue); }).join("") + "</div></fieldset>";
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
      Array.prototype.forEach.call(filterBox.querySelectorAll(".mv-chip"), function (c) {
        c.setAttribute("aria-pressed", filter[c.getAttribute("data-g")][c.getAttribute("data-id")] ? "true" : "false");
      });
    }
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

  /* ============================================================== EINGABE */
  var pointers = new Map();
  var drag = null;
  var pinch = null;
  var lastTap = { t: 0, x: 0, y: 0 };

  function pickAt(px, py) {
    var best = null, bestD = Infinity;
    for (var i = 0; i < visibleObjs.length; i++) {
      var o = visibleObjs[i];
      var p = toScreen(o.x, o.y);
      var d = Math.hypot(p[0] - px, p[1] - py);
      var r = Math.max(hitRadius(o) * cam.z, cam.z < 0.28 ? 9 : 0) + 10;
      var score = d / r + (o.type === "nebula" ? 0.6 : 0) + (o.type === "sun" ? 0.3 : 0);
      if (d < r && score < bestD) { bestD = score; best = o; }
    }
    for (var c = 0; c < comets.length; c++) {
      var cp = toScreen(comets[c].x, comets[c].y);
      if (Math.hypot(cp[0] - px, cp[1] - py) < 26) { return comets[c]; }
    }
    if (!best && visibleGals.length && cam.z < 0.14) {
      visibleGals.forEach(function (g) {
        var gp = toScreen(g.x, g.y), d = Math.hypot(gp[0] - px, gp[1] - py), r = Math.max(14, g.R * cam.z * 0.75);
        if (d < r && d / r < bestD) { bestD = d / r; best = g; }
      });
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
    // Spiegelwand: Eine geschlossene Facette wird angeflogen – dabei zerspringt sie und gibt die Welt frei
    if (GL && GL.aktiv && o.type !== "galaxy" && GL.zu(o)) { travelTo(o); return; }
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
    var now = performance.now();
    var quick = now - drag.t < 450;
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
      return;
    }
    if (filterBox && filterBox.contains(t)) { return; }   // im Filterfeld scrollen die Pfeiltasten die Liste
    if (inPanel) { return; } // im Fenster scrollen die Pfeiltasten den Text
    if (e.key.length === 1 || e.key.indexOf("Arrow") === 0) { secretKeys(e.key); }
    if (MOVE_KEYS[e.key]) { keys[e.key.toLowerCase()] = MOVE_KEYS[e.key]; fly = null; hideHelp(); e.preventDefault(); }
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
    if (fly && fly.ziel) {
      // unterwegs: die Entfernung zum Ziel läuft live herunter
      var rest = Math.hypot(fly.tx - cam.x, fly.ty - cam.y) / 10;
      txt = rest < 1 ? "Angekommen: " + typeLabel(fly.ziel) : "noch " + fmt(rest) + " Lj bis " + typeLabel(fly.ziel);
    } else if (storyNodes.length && cam.x > 450 && cam.x < future.x + 600 && Math.abs(cam.y) < 900 && z > 0.2) {
      var i = currentStoryIndex();
      txt = i >= 0 ? "Zeitfaden · " + storyNodes[i].data.dateLabel : "Zeitfaden";
    } else if (Math.abs(cam.x) < 1600 && Math.abs(cam.y) < 1200 && z > 0.2) {
      txt = "Ursprung · Universum " + core.special;
    } else if (z < 0.14) {
      txt = galaxy(Math.round(cam.x / GAL), Math.round(cam.y / GAL)).name;
    } else {
      txt = "Sektor " + Math.floor(cam.x / SECTOR) + " / " + Math.floor(cam.y / SECTOR);
    }
    if (posEl && txt !== lastPosText) { posEl.textContent = txt; lastPosText = txt; }

    var lvl = z < 0.07 ? "Galaxien" : (z < 0.28 ? "Sterne" : (z < 2 ? "Welten" : "Details"));
    var ly = 120 / z / 10;
    var sc = lvl + " · 120 px ≈ " + (ly >= 1000 ? fmt(ly / 1000) + " Tsd." : fmt(ly)) + " Lj";
    if (scaleEl && sc !== lastScale) { scaleEl.textContent = sc; lastScale = sc; }
    if (levelEl) { levelEl.style.width = Math.round(clamp((Math.log(z) - Math.log(MIN_Z)) / (Math.log(MAX_Z) - Math.log(MIN_Z)), 0, 1) * 100) + "%"; }

    if (z >= MAX_Z * 0.97) { once("micro", "Mikroskop-Modus: So nah war noch kaum jemand."); }
    if (z <= MIN_Z * 1.05) { once("tele", "Teleskop-Modus: Weiter raus geht es nicht – das Multiversum ist trotzdem unendlich."); }
    if (Math.abs(cam.x) > 900000) { once("rand", "Du bist sehr, sehr weit draußen …"); }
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

    draw(dt);
    updateHud();
    if (GL && GL.aktiv) {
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
    passes: passes, rng: Art.rng, hash: Art.hash,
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
  if (SPIEGEL && typeof window.MUDE_SPIEGEL === "function") {
    try { GL = window.MUDE_SPIEGEL(API) || null; } catch (e) { GL = null; if (window.console) { console.warn("Spiegelwand:", e); } }
  }
  if (SPIEGEL && !(GL && GL.aktiv)) { document.body.classList.add("mv-ohne-gl"); }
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
  var CAM_KEY = GL && GL.aktiv ? "mvd-mv-cam-spiegel" : "mvd-mv-cam";
  var restored = false;
  try {
    var saved = JSON.parse(sessionStorage.getItem(CAM_KEY));
    if (saved && isFinite(saved.x) && isFinite(saved.y) && isFinite(saved.z)) {
      cam.x = saved.x; cam.y = saved.y; cam.z = clamp(saved.z, MIN_Z, MAX_Z);
      if (GL && GL.aktiv) { cam.z = Math.min(cam.z, homeZoom()); }
      restored = true;
    }
  } catch (e) { /* egal */ }
  if (!restored) { cam.x = -200; cam.y = 0; cam.z = homeZoom(); }

  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem(CAM_KEY, JSON.stringify({ x: cam.x, y: cam.y, z: cam.z })); } catch (e) { /* egal */ }
  });

  var hash = window.location.hash.slice(1);
  if (hash && hash.indexOf("=") < 0) {
    var target = storyNodes.filter(function (n) { return n.id === hash; })[0];
    if (target) {
      cam.x = target.x - 600; cam.y = target.y; cam.z = GL && GL.aktiv ? homeZoom() : 0.9;
      window.setTimeout(function () { goStory(target.index); }, GL && GL.aktiv ? 900 : 300);
    }
  }

  window.requestAnimationFrame(frame);
})();
