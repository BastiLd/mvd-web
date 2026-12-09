# MVD Web

Website für MUDE – Marvel Universe Deutsch. Reines HTML/CSS/JS, kein Build-Schritt,
läuft direkt über GitHub Pages.

## Drei Designs

| Design | Startseite | Wer landet dort? |
| --- | --- | --- |
| **V3** (Standard) | `index.html` | alle, die die Seite aufrufen – dunkles All, Glassplitter, Comic-Schrift |
| V2 | `v2.html` | über „Design V2“ – heller Ausstellungs-Look (alter Stand) |
| V1 | `v1.html` | über „Design V1“ – Strand, Sternennacht, Dünen |

Jede V3-Seite hat oben die Umschalter **V1 · V2** auf ihr Gegenstück; V1 und V2
haben einen Link „Design V3“ zurück.

## Struktur

```
index.html           Startseite V3 (Standard, im Menü „Die Idee“): Scroll-Bühne
creator-v3.html      Creator-Seite V3
community-v3.html    Community-Seite V3 (Discord, Bots, Kanäle) mit Scroll-Flug
info-v3.html         Info-Seite V3
geschichte-v3.html   Geschichte V3: zerbrechender Spiegel + ganze Geschichte als Zeitleiste
geschichte2-v3.html  Geschichte 2: Spiegel, Flug zur MUDE-Erde, Einträge als Splitter zum Erkunden (seit 09.12.2026 nirgends mehr verlinkt, Adresse bleibt)
multiversum-spiegel.html  der frühere Spiegel-Gang: Kristallfacetten, die zerbrechen (seit 09.12.2026 nirgends mehr verlinkt, Adresse bleibt)
multiversum.html     Multiversum (V3, im Menü „Multiversum“): unendliche Karte mit Geschichte, Creatorn, Welten und Suche
mfu-app.html         MFU-App: Logo, 3D-Handy mit Trailer, weitere Videos (der Text ist noch Platzhalter)
screensaver.html     Screensaver: endlose Reise mit Vollbild
v1.html            Startseite V1
v2.html            Startseite V2
creator.html       Creator-Seite V1
creator-v2.html    Creator-Seite V2
info.html          Info-Seite V1 (Fragen und Antworten zum Projekt)
info-v2.html       Info-Seite V2
geschichte.html    Geschichte-Seite V1 (Yggdrasil als 2D-Zeichnung)
geschichte-v2.html Geschichte-Seite V2 (Yggdrasil in 3D, Three.js)
content/geschichte.txt     Die Geschichte als Text – die Quelle für Seite und Karte
content/multiversum-lexikon.md        Bastis Marvel-Multiversum-Lexikon – Hauptquelle der echten Welten
content/multiversum-mittelkap.json    MittelKaps Datenbank – Ergänzung (seine Texte kommen zusätzlich dazu)
content/multiversum-datenabgleich.md  die Korrekturliste zwischen beiden (falsche Nummern, Streichungen)
content/multiversum-marvel-database.json  Nachschlage-Ergebnis aus der Marvel Database
tools/build-geschichte.py  baut den Text in geschichte-v3.html und js/story-data.js ein
tools/build-multiversum-daten.py  führt Lexikon, MittelKaps Daten und Korrekturliste zu js/multiversum-daten.js zusammen
tools/shader/kristall.glsl  Quelle des Kristall-Shaders (Spiegelwand, Schlucht, Lichtsäule) – gebaut wird js/kristall.shader.js
tools/shader/screensaver/   Quellen der Screensaver-Bilder (je Bild-Art eine .glsl-Datei)
tools/build-screensaver-szenen.mjs  baut daraus js/screensaver-szenen.js (braucht den Skill weltraum-shader)
tools/v3-chrome.py         schreibt Menü und Footer in alle V3-Seiten (eine Stelle für alle)
tools/mfu-bilder.py        schneidet MFU-Logo und App-Bildschirm aus den Vorlagen (schreibt nach img/)
css/style.css              Design V1
css/style-creator.css      Ergänzung für creator.html
css/style-info.css         Ergänzung für info.html
css/style-geschichte.css   Ergänzung für geschichte.html
css/style-v2.css           Design V2
css/style-creator-v2.css   Ergänzung für creator-v2.html
css/style-info-v2.css      Ergänzung für info-v2.html
css/style-geschichte-v2.css  Ergänzung für geschichte-v2.html
css/style-v3.css           Design V3 – färbt die V2-Bausteine um (wird nach style-v2.css geladen)
css/style-start-v3.css     Ergänzung für index.html (V3), inkl. Scroll-Bühne
css/style-community-v3.css Ergänzung für community-v3.html
css/style-geschichte-v3.css  Ergänzung für geschichte-v3.html
css/style-geschichte2-v3.css Ergänzung für geschichte2-v3.html (Bedienleiste, Lese-Panel)
css/style-multiversum.css    Ergänzung für beide Multiversum-Seiten (Anzeigen, Suche, Filter, Fenster)
css/style-multiversum-spiegel.css  zusätzlich für die Spiegelwand (Farben, WebGL-Fläche, Lautsprecher)
css/style-mfu-app.css        Ergänzung für mfu-app.html (3D-Handy, Knöpfe, Video-Karten, Farben der App)
js/main.js         Hamburger-Menü + sanftes Einblenden der Textblöcke
js/main-v2.js      dasselbe für V2, zusätzlich die Topbar beim Scrollen
js/clouds.js       Wolken-Canvas in der Himmelzone von creator.html
js/qa.js           Aufklapp-Verhalten der Frage/Antwort-Blöcke (V1 + V2)
js/footer-scene.js Footer-Landschaft V1: Dünen, Bewuchs, Treibsand, Sandhosen
js/night.js        Sternschnuppen und Glühwürmchen (V1)
js/deco.js         schwebende Objekte je Bereich, gesteuert über data-deco
                   (fest eingefärbt: Play rot, Sprechblasen blau, usw.)
js/icon-colors.js  Schalter: Social-Icons in Markenfarben (Standard) oder schlicht
js/qa-tiles.js     Fragen als Kacheln mit Antwort-Fenster (V1)
js/section-nav.js  Fortschrittsbalken + Sprungmarken, gesteuert über data-nav
js/hero-video.js   lädt das Hero-Video der V2-Startseite erst bei Bedarf
js/geschichte-tree-v1.js  Yggdrasil V1: seitliches Wandern + Lichtsporen
js/geschichte-tree-v2.js  Yggdrasil V2: 3D-Szene, Geräte-Erkennung, Rückfallebenen
js/geschichte-intro.js    Geschichte V3: der Spiegel, der beim Scrollen zerbricht (Three.js)
js/geschichte-timeline.js Geschichte V3: Einträge links, Text rechts, Markieren + Mitlaufen
js/cosmos-v3.js           V3-Hintergrund: Sterne, Raketen, echte Glasstücke; Creator-Splitter (Startseite)
js/creators.js            die Creator an EINER Stelle (Name, Kanal, Kanalbild, Videos)
js/start-v3.js            Scroll-Bühne der Startseite (Video wächst, kippt um, Abschnitte fliegen)
js/scroll-fly.js          Scroll-Flug für beliebige Elemente (data-fly), z. B. Community-Seite
js/geschichte2.js         Geschichte 2: Erde, Splitter-Zeitleiste, Steuerung (dockt am Intro an)
js/screensaver.js         Screensaver: Szenen und Regisseur (reines WebGL, Übergänge, Messung)
js/screensaver-szenen.js  die Shader der Screensaver-Bilder (automatisch gebaut)
js/webgl-huelle.js        Hülle des Skills weltraum-shader (Leuchtschein, Himmelsfoto, Geräte-Stufe)
js/countdown.js           Countdowns: Doomsday (Startseite, bis zum Kinostart 16.12.2026) und MUDE-Geburtstag (Woche vor dem 31. August)
js/comic-art.js           malt Comic-Bilder aus einer Zahl (Splitter, Karte) – unendlich viele
js/story-data.js          die Geschichte als Daten für die Karte (automatisch erzeugt)
js/multiversum.js         das Multiversum: Inhalt, Kamera, Suche, Filter, Fenster – für Karte UND Spiegelwand
js/multiversum-daten.js   die echten Marvel-Welten als Daten (automatisch erzeugt)
js/multiversum-spiegel.js die WebGL-Schicht der Spiegelwand (Scherben, Bruch, Schlucht)
js/kristall.shader.js     der Kristall-Shader (automatisch gebaut aus tools/shader/kristall.glsl)
js/mude-klang.js          Ton aus dem Browser: Glas-Klirren und Weltraum-Brummen (standardmäßig aus)
js/mfu-app.js             MFU-App: Play, Drehen, Videos im Handy (YouTube erst beim Klick)
img/                      MFU-Logo und App-Bildschirm (WebP + PNG/JPG), erzeugt von tools/mfu-bilder.py
assets/videos/hero.mp4   Titelvideo der V2-Startseite (16 MB)
assets/images/
  header-beach.jpg   Strand mit den fünf Schatten   (ausgeliefert, 428 KB)
  middle-night.jpg   Sternenhimmel hinter dem Text  (ausgeliefert,  54 KB)
  montrigor-avatar.jpg  Kanalbild von Montrigor für die Geschichte-Seite (63 KB)
  dune-1..4.svg      die vier Dünenebenen im Footer (je ~1 KB)
  header-beach.png   Original von ChatGPT (7,4 MB, nicht im Repo)
  footer-sand.png    altes Footer-Bild, wird nicht mehr verwendet
```

## Aufbau der Seite

**Strand-Header → Sternennacht → Dünen-Footer.**

### Header
Das Strandbild mit den fünf Schatten. Unten läuft es über `.hero::after` ins
Seitendunkel aus – die Schatten lösen sich dabei in der Nacht auf. Der Verlauf
startet exakt auf `#67573E`, der am echten Bildrand gemessenen Farbe, deshalb ist
keine Bildkante zu sehen.

### Mitte
`middle-night.jpg` liegt als **fixierte** Ebene hinter dem Text (`.night-backdrop`),
nicht als Hintergrund von `main`. Grund: als Hintergrund von `main` würde das Bild
über die gesamte Seitenhöhe hochskaliert und die Sterne würden verwaschen. Fixiert
bleibt es scharf, und der Text scrollt sanft darüber hinweg. Darüber liegt ein
halbtransparenter dunkler Verlauf – oben und unten deckend, damit die Übergänge zu
Header und Footer sauber bleiben.

### Footer – Dünen
Vier Ebenen aus nahtlos kachelnden SVG-Dünen, die unterschiedlich schnell und teils
gegenläufig driften. Hintere Reihen stehen höher und sind langsamer, dadurch
entsteht Tiefe. Dahinter ein warmer Lichtschein wie eine Sonne knapp unter dem Kamm.

Ein paar Details, die dahinterstecken:

- **Nahtlos:** In jedem SVG ist die Düne, die auf der Kachelnaht liegt, doppelt
  gezeichnet (einmal links außerhalb, einmal rechts). Deshalb passt die Kachel an
  ihre eigene Wiederholung an.
- **Kein Sprung:** Bewegt wird per `transform` um **exakt eine Kachelbreite**. Weil
  sich der Hintergrund genau in diesem Takt wiederholt, ist der Rücksprung
  unsichtbar. `transform` statt `background-position`, weil das auf der GPU läuft
  und auf dem Handy keine dauernden Repaints kostet.
- **Textlesbarkeit:** `.site-footer::after` verlängert den Sockel der vordersten
  Dünenreihe nach oben – gleiche Farbe wie `dune-4`, also keine sichtbare Kante.
  Sorgt nur dafür, dass die Links nie auf einem hellen Dünenkamm landen.
- Bei `prefers-reduced-motion` steht die Animation still.

**Farben ändern?** Einfach den `fill`-Wert im jeweiligen `dune-*.svg` anpassen
(hinten hell `#efe3c6` → vorne dunkel `#5d4023`). Geschwindigkeit und Höhe der
Ebenen stehen in `css/style.css` bei `.dune--1` bis `.dune--4`.

## Bilder

Die Originale von ChatGPT sind sehr groß (Header 7,4 MB, Nachtbild 1,9 MB). Das
hätte die Seite auf dem Handy sehr langsam gemacht, deshalb werden verkleinerte
JPGs ausgeliefert (zusammen **482 KB**, optisch kein Unterschied). Die PNG-Originale
bleiben lokal im Ordner, sind aber über `.gitignore` vom Repo ausgenommen.

**Bild ausgetauscht? Sag mir Bescheid** – es muss neu verkleinert werden, sonst
wirkt die Änderung nicht, weil die Seite die optimierte Datei lädt.

## Hinweis zu den Marvel-Figuren

Die Silhouetten sind an geschützte Marvel-Figuren angelehnt. Als
nicht-kommerzielles Fan-Projekt ist das Risiko gering; im Footer steht deshalb ein
kurzer Disclaimer („Fan-Projekt, keine Verbindung zu Marvel oder Disney").

## Lokal ansehen

`index.html` im Browser öffnen – keine Installation nötig.

## Deployment

Repository `BastiLd/mvd-web`, Pages-Quelle `main` / `/ (root)`.
Nach jedem Push aktualisiert sich <https://bastild.github.io/mvd-web/> automatisch
(ca. 1 Minute).

## Bereiche hinzufügen

Fortschrittsbalken und Sprungmarken rechts rechnen sich selbst aus. Ein neuer
Bereich braucht nur:

```html
<section id="mein-bereich" data-nav="Anzeigename" data-deco="play">
```

* `id` ist das Sprungziel
* `data-nav` ist der Name an der Sprungmarke
* `data-deco` ist optional und bestimmt die schwebende Deko
  (`play`, `bubble`, `key`, `shield`, `gear`, `spark`, mehrere per Komma)

Die Anzahl der Bereiche steht nirgends fest eingetragen. Deko in einem
Bereich wieder loswerden: `data-deco` aus dem HTML löschen.

## Der Baum auf der Geschichte-Seite (V1 und V2)

`geschichte.html` zeigt weiterhin den Weltenbaum: Ein hoher Bereich (`.yg-track`)
enthält eine Bühne, die beim Scrollen am oberen Rand kleben bleibt, und der Streifen
mit den drei Reichen wandert seitlich. Unter 820 px Breite, bei
`prefers-reduced-motion` und ohne JavaScript stehen die Reiche einfach untereinander.
Die V2-Fassung zeichnet ihn in 3D (Three.js, `js/geschichte-tree-v2.js`).

## Geschichte-Seite V3: der zerbrechende Spiegel

**Intro** (`js/geschichte-intro.js`, Three.js 0.160.0 von `unpkg.com`): Ein Spiegel
mit „Die Geschichte“ füllt den Bildschirm. Beim Scrollen laufen Risse von einer
zufälligen Stelle aus über das Glas (oder von der Stelle, auf die man tippt), die
Splitter drehen sich um und zeigen auf der Rückseite Bilder, dann fliegt alles
auseinander und die Kamera stürzt durch Glasstaub und Nebel – Lichtstreifen, dann
taucht ein blaues Schwarzes Loch auf, man fällt hinein, und im Schwarz beginnt die
Zeitleiste (in „Geschichte 2“ fliegt man stattdessen zur Erde). Wie im Vorspann von *What If…?* laufen dabei Abspannzeilen mit
Momenten aus der Geschichte.

* **Nie zweimal gleich:** Aufprallpunkt, Rissmuster (Voronoi-Zellen mit langen
  Strahlen-Rissen), Bilder auf den Rückseiten, Einblendungen, „Realität Erde-…“ und
  Flugbahnen werden bei jedem Bruch neu ausgewürfelt. Scrollt man ganz nach oben,
  liegt ein neuer Spiegel bereit.
* **Rückwärts scrollen** setzt den Spiegel wieder zusammen – alles hängt nur an der
  Scrollposition. Das Scrollen selbst wird nicht abgefangen.
* **Bilder auf den Splittern:** die Bilder aus `assets/images/`, Vorschaubilder der
  Videos von MittelKap7, Basti und Montrigor (von `i.ytimg.com`) und frisch gemalte
  Comic-Panels aus `js/comic-art.js`. Eigene Bilder ergänzen: in der Liste
  `SOURCES` in `js/geschichte-intro.js` eintragen.
* **Leistung:** Stufe wird aus Kernen, Speicher und Bildschirm geschätzt und an der
  echten Bildrate nachgeschärft (unter 34 Bildern je Sekunde sinkt die Auflösung).
* **Rückfallebene:** ohne WebGL, wenn Three.js nicht lädt oder bei
  `prefers-reduced-motion` gibt es eine ruhige Titelfläche mit zufälligem
  Riss-Muster (SVG) – ohne lange Scrollstrecke.

Ein Hintergrundvideo hinter dem Sturzflug ist für später vorgesehen.

**Zeitleiste** (`js/geschichte-timeline.js`): links alle Einträge mit Datum
(nach Monaten), rechts der ganze Text in Comic-Schrift (Bangers für Überschriften,
Comic Neue zum Lesen). Zeigen auf einen Eintrag markiert rechts die Überschrift,
ein Klick springt hin und lässt ihn aufleuchten. Beim Lesen läuft die Markierung
links mit. Unter 900 px Breite wird das Verzeichnis zur aufklappbaren Leiste oben.

**Das Schwarze Loch** (`js/schwarzes-loch.js`): ein Shader, der für jeden Bildpunkt
einen Lichtstrahl rückwärts verfolgt und von der Schwerkraft biegen lässt
(Schwarzschild-Lösung, Längen in Schwarzschild-Radien). Schatten, Lichtring, die
über das Loch gebogene Rückseite der Scheibe, die helle Seite (Doppler-Effekt) und
verzerrte Sterne und Planeten ergeben sich daraus von selbst – nichts davon ist
gemalt. Gebraucht wird er zweimal:

* **Im Intro** hängt er sich über `window.MVDIntroHook` an `js/geschichte-intro.js`
  und wird in ein kleineres Zwischenbild gerechnet, das hinter Splittern und
  Lichtstreifen liegt.
* **Hinter der Zeitleiste** (`<canvas id="gt-hole">`, reines WebGL ohne Three.js)
  steht ein großes Schwarzes Loch. Ganz oben leuchtet es rot, ganz unten so blau wie
  das aus dem Intro; dabei steigt die Kamera von flach über der Scheibe nach oben.
  Drei Planeten kreisen darum (Wasser-, Eis- und Wüstenwelt).

Stellschrauben oben in der Datei: `FARBEN` (Licht je nach Scrollposition),
`PLANETEN` (Bahn, Größe, Farbe) und `Q` (Schritte je Lichtstrahl und Auflösung je
Leistungsstufe). Alle paar Sekunden wird ein Bild gestoppt; dauert es zu lange,
sinkt die Auflösung. Ohne WebGL bleibt der Sternenhintergrund aus CSS stehen, bei
`prefers-reduced-motion` steht das Bild still und ändert sich nur beim Scrollen.

## Geschichte ändern

Der Text steht **nur** in `content/geschichte.txt`. Danach im Ordner `MVD Web`:

```
python tools/build-geschichte.py
```

Das Skript schreibt die Einträge in `geschichte-v3.html` (zwischen den
`GESCHICHTE:…`-Markierungen – dort nicht von Hand ändern) und erzeugt
`js/story-data.js` für die Karte. Format je Eintrag:

```
09.01.2026
# 9. Januar 2026 – Titel des Eintrags
## Zwischenüberschrift (optional)
Ein Absatz pro Zeile. **fett** und *kursiv* gehen.
**Ein fetter Schlusssatz wird rot hervorgehoben.**
```

Passt die Datumszeile nicht zur Überschrift, meldet das Skript das.

Die **Vorgeschichte** (6. März 2022, der erste Absatz des Abschnitts
„Der Anfang“ aus V2) steht direkt in `geschichte-v3.html` vor den Markierungen – im
Verzeichnis und im Text. Das Skript lässt sie stehen; ändern also dort.

## Startseite V3: die Scroll-Bühne

`js/start-v3.js` macht aus der Startseite eine festgehaltene Bühne: Die Scroll-Position
wird in „Bildschirme“ umgerechnet (0 … 8), und jedes Element kennt seine Zeiten.

| Bildschirm | Was passiert |
| --- | --- |
| 0 – 1 | das Video wächst, bis es die ganze Höhe füllt |
| 1 – 1,8 | es kippt nach hinten um; beim Aufprall fliegen die **Creator-Splitter** herauf |
| 2 – 3,2 | die drei Punkte kommen von oben, links und rechts, dann Bild und Vision |
| 3,9 – 4,5 | alles fliegt wieder hinaus |
| 4,4 – 6,6 | „Was dich erwartet“ (auf dem Handy kommen die drei Karten einzeln) |
| ab 6,5 | Mitmachen + Kacheln |

Die Zeiten stehen in `buildTimeline()`. Ohne JavaScript, mit „Bewegung reduzieren“ oder
auf sehr flachen Bildschirmen bleibt alles eine normale Seite.

### Neuen Creator eintragen

Nur `js/creators.js` anfassen: Name, Kanal-Link, Adresse des Kanalbilds und die IDs
einiger Videos. Daraus entstehen die Glaskarten, die beim Umkippen des Logos hochfliegen.
Solange es wenige Creator gibt, füllen Comic-Bilder auf (`fuellung`); bei `0` fliegen
nur noch Creator.

## Geschichte 2

`geschichte2-v3.html` nutzt das Spiegel-Intro von `js/geschichte-intro.js` und hängt sich
über `window.MVDIntroHook` daran (deshalb wird `js/geschichte2.js` **vor** dem Intro
geladen). Nach dem Sturzflug taucht die Erde mit dem MUDE-Logo auf; die Einträge liegen als
Splitter auf zwei Umläufen um sie herum. Scrollen fliegt von Splitter zu Splitter, Ziehen
schiebt die Kamera, ein Klick öffnet den Eintrag. Die Texte kommen aus `js/story-data.js`,
die Vorgeschichte aus dem `<template id="g2-vorgeschichte">` in der Seite.

## Scroll-Flug für andere Seiten

`js/scroll-fly.js` einbinden und Elementen `data-fly="left|right|up|down|zoom|flip"` geben
(optional `data-fly-delay="1"`). Mehr braucht es nicht.

## Countdowns

`js/countdown.js` enthält zwei Countdowns in einer Datei (gleiche Bauweise, zwei Einstellungen oben in der Datei):

- **Doomsday** (nur Startseite, groß unter dem Logo, grün): vom 1. Dezember 2026 bis zum Kinostart am 16.12.2026,
  danach bis 31.12. „Jetzt im Kino“. Den Termin ändert man bei `DOOMSDAY.ziel`.
- **MUDE-Geburtstag** (31. August, rot/gold): erscheint eine Woche vorher (ab 24. August). Auf der Startseite groß
  unter dem Logo, auf allen anderen Seiten als schmale Leiste oben, die man schließen kann.

Zum Ausprobieren an die Adresse hängen: `?countdown-vorschau` (Geburtstag „in 2 Tagen“),
`?countdown-vorschau=kino` („Jetzt im Kino“) oder `?geburtstag=2027-08-27T18:30` (die Seite tut so, als wäre es
dieser Zeitpunkt).

## Bilder mit eingebranntem Namen

In `HAUPT.jpg`, `1-Teil-DEINS-IST-DEINS.jpg` und `Alles-Zusammen.jpg` stand „MVD“ im Bild.
Das wurde per Skript durch „MUDE“ ersetzt (alte Fassungen: `git show 4f120a5:assets/images/…`).

Die drei alten Kartenbilder (`1-Teil-DEINS-IST-DEINS.jpg`, `2-TEIL-ZUSAMMEN.jpg`,
`3-TEIL-COMMUNITY-KOOMT.jpg`) gibt es nicht mehr: An ihrer Stelle stehen überall
`karte-kanal.jpg`, `karte-zusammenarbeit.jpg` und `karte-community.jpg` (1024 × 1024).
Zurückholen: `git show 76fd85b:assets/images/<Dateiname> > <Dateiname>`.

## Multiversum

Das Multiversum gibt es zweimal – mit demselben Inhalt, derselben Suche, demselben Filter
und denselben gespeicherten Entdeckungen:

| Seite | im Menü | was man sieht |
| --- | --- | --- |
| `multiversum-spiegel.html` | – (nicht mehr verlinkt) | die Spiegelwand (WebGL): Kristallfacetten, die beim Hineinzoomen zerbrechen |
| `multiversum.html` | **Multiversum** | die Karte (Canvas, keine Bibliothek) |

Beide Seiten laden `js/multiversum.js`. Auf der Spiegelwand liegt darunter die
WebGL-Schicht `js/multiversum-spiegel.js`; ohne WebGL zeigt die Seite ruhig die Karte
(ausprobieren: `multiversum-spiegel.html?ohne-gl`).

### Was auf der Karte liegt

In der Mitte **MUDE** (Universum 31081939) – von dort wird jede „Entfernung zu MUDE“
gemessen. Links die Creator, nach rechts ein Lichtfaden mit allen Einträgen der
Geschichte und am Ende „Fortsetzung folgt“.

Die **echten Marvel-Welten** sind die Hauptsache: 286 Universen, 46 Planeten, 58 Reiche,
Dimensionen und Orte und 22 kosmische Wesen (die nur als Licht erscheinen, nie als Figur).
Earth-616, das MCU und die Ultimate-Universen liegen ganz nah an MUDE, alle anderen in
Haufen je Kategorie. Dazwischen liegen als kleinere Füllung die zufälligen Welten mit
„Was wäre, wenn …?“, Portale, Splitter mit Sätzen aus der Geschichte, Funksprüche,
Fundstücke, Nebel und freie Plätze für neue Creator.

* Was in einem Abschnitt der Karte liegt, wird aus seinen Koordinaten berechnet.
  Die Karte ist dadurch unendlich groß und sieht beim Zurückkommen gleich aus.
* Geöffnetes zählt als entdeckt (im Browser gespeichert, Schlüssel `mvd-multiversum-v1`);
  oben stehen die Zähler, für Meilensteine gibt es Meldungen.
* Bedienung: ziehen/wischen, Mausrad oder zwei Finger, Pfeiltasten/WASD, Enter
  öffnet, was in der Mitte liegt. Knöpfe: früher/später entlang der Geschichte,
  Ursprung, Zufallssprung, Zoom.
* **Suche** nach Zahlen und Namen: Nummern („616“, „earth 838“, „trn1446“), Namen von
  Welten, Helden, Planeten, Creatorn, Einträgen. Jede Zahl führt zu einer Erde – gibt es
  sie noch nicht, entsteht sie an einer festen Stelle.
* **Filter** (Knopf links in der Suche): Kategorien als Chips, Status, Offiziell-Grad,
  Suche, sortierbare Liste. Die Auswahl wird gemerkt und steht in der Adresse, z. B.
  `multiversum.html#filter=videospiele` – so lässt sie sich teilen.
* **Entfernung zu MUDE:** steht im Fenster jeder Welt, im Schild am Mauszeiger und läuft
  während eines Flugs oben links herunter („noch 4.218 Lj bis Earth-838“). Sie wird aus
  der Lage auf der Karte berechnet (10 Karteneinheiten = 1 Lichtjahr) und ist immer als
  MUDE-Wert gekennzeichnet – Marvel selbst nennt keine Entfernungen zwischen Universen.
* Einen Creator ergänzen: in `CREATORS` in `js/multiversum.js` eintragen
  (Position, Farbe, Kanal, Text, optional Bild).
* Direktlink auf einen Eintrag: `multiversum.html#tag-2026-01-09`.

### Die echten Welten ändern

Die Daten stehen nicht im Code, sondern in `content/`:

1. `content/multiversum-lexikon.md` – Bastis Lexikon, die **Hauptquelle**. Seine Angaben
   haben immer Vorrang.
2. `content/multiversum-mittelkap.json` – MittelKaps Datenbank, die **Ergänzung**. Seine
   Beschreibungen kommen als zusätzlicher Text dazu, seine Monde/Sonne/Bewohner als
   „MUDE-Steckbrief“ (gekennzeichnet als Fanwert). Nichts wird ersetzt.
3. Die Korrekturen aus `content/multiversum-datenabgleich.md` (falsche Nummern, „ohne
   Nummer“, „streichen“) stehen als Tabellen oben in `tools/build-multiversum-daten.py`.

Nach einer Änderung: `python tools/build-multiversum-daten.py` (mit `--bericht` zeigt es,
was mit jedem Eintrag passiert ist). Liegt neben dem Repo der Ordner `Daten`, holt das
Skript die Quellen vorher von dort. Wo eine Welt liegt, steht nicht in den Daten: Das
rechnet `js/multiversum.js` aus festen Seeds aus (`layoutReal`), und daraus ergibt sich
die Entfernung.

### Die Spiegelwand

* **Wand:** ganz vorn die Facetten der Welten mit eingravierter Nummer, dahinter eine
  lückenlose Kristallfläche aus echten Dreiecken (Instancing, scharf bei jedem Zoom).
* **Bruch:** Ab Zoom 0,58 bricht die Wand vom Zoompunkt aus sternförmig auf. Die Flugbahn
  jeder Scherbe steht als Formel im Shader – deshalb setzt sich beim Hinauszoomen
  (unter 0,40) genau derselbe Bruch rückwärts wieder zusammen.
* **Schlucht:** dahinter der Kristall-Shader `js/kristall.shader.js` mit zwei Wänden und
  der Lichtsäule (sie zeigt immer Richtung MUDE). Zoomt man auf eine Facette zu,
  zerspringt nur diese und gibt die Welt frei.
* **Zufall:** Farbton, seltene Farben, Licht und das Muster der Wand werden bei jedem
  Besuch neu gewürfelt.
* **Leistung:** Alle paar Sekunden wird die echte Rechenzeit eines Bildes gestoppt; ist
  es zu langsam, geht es eine Stufe herunter (Pixeldichte, Zahl der Scherben, Leuchtschein).
  Bei „Bewegung reduzieren“ fliegt nichts – die Wand ist einfach offen oder zu.
* **Ton:** Lautsprecher-Knopf rechts unten, standardmäßig aus (`js/mude-klang.js`).
* Den Shader ändern: `tools/shader/kristall.glsl`, danach neu bauen (der Befehl steht
  oben in der Datei; gebraucht wird der Skill „weltraum-shader“).

## Screensaver

`screensaver.html` – „Das wäre ein toller Hintergrund!“. Eine Reise, die sich selbst
steuert: 13 Bilder, bei jedem Besuch in anderer Reihenfolge und mit neu gewürfelten
Farben, Blickwinkeln und Formen. Jedes Bild ist wie ein Hintergrundbild aufgebaut
(Motiv im Drittel, Planet angeschnitten, eine klare Lichtquelle, langsame Kamera).

| Taste | Bild | Shader |
|---|---|---|
| 1 | Am Ereignishorizont – rotierendes Schwarzes Loch, flach | `ss-loch` |
| 2 | Der Lichtstrudel – dasselbe Loch von schräg oben | `ss-loch` |
| 3 | Das Wurmloch | `ss-wurmloch` |
| 4 | Die MUDE-Erde – mit dem Schriftzug auf der Oberfläche | `ss-planet` |
| 5 | Sonnenaufgang über dem Planetenhorizont | `ss-planet` |
| 6 | Der Ringplanet – Ringe mit Schatten, zwei Monde | `ss-planet` |
| 7 | Nachtseite – Stadtlichter, die Sonne fast verdeckt | `ss-planet` |
| 8 | Stern (Roter Zwerg … Blauer Riese) mit Protuberanzen | `ss-stern` |
| 9 | Die Spiralgalaxie mit Galaxienhaufen in der Ferne | `ss-galaxie` |
| 0 | Sternenwiege – Flug durch einen Nebel | `ss-nebel` |
| – | Die Milchstraße | `ss-himmel` |
| – | Die Kristallschlucht – Creator-Videos als Scherben | `kristall` |
| – | Die Spiegelwand – mit dem MUDE-Schriftzug | `kristall` |

Zwischen zwei Bildern liegt ein Übergang, nie zweimal derselbe hintereinander:
**der Spiegel zerspringt**, **ein Wurmloch öffnet sich** (darin sieht man schon das
nächste Bild), **Lichtsprung**, **Überblendung durch Nebel**.

Bedienung: Vollbild (Knopf, Doppelklick, Taste F), nächste Szene (Knopf, Pfeil
rechts, am Handy nach links wischen), Pause (Leertaste), Ton (Lautsprecher-Knopf,
**standardmäßig aus**: Glas-Klirren beim Spiegel, leises Weltraum-Brummen). Nach ein
paar Sekunden ohne Bewegung verschwindet alles außer dem Bild.

Technik in Kürze (`js/screensaver.js`):

- **Reines WebGL**, Three.js wird auf dieser Seite nicht mehr geladen. Jedes Bild ist
  ein Fragment-Shader; Bild A und Bild B werden in Zwischenbilder gezeichnet, im
  Übergang gemischt, darüber liegt der Leuchtschein.
- **Kein Ruckeln beim Wechsel:** Der Shader des nächsten Bildes wird schon übersetzt,
  während das aktuelle läuft, und einmal klein vorgezeichnet. Der Wechsel beginnt
  erst, wenn er bereit ist. Das erste Bild ist immer eines, das schnell übersetzt.
- **Leistung:** Alle paar Sekunden wird die echte Rechenzeit eines Bildes gemessen
  (nicht die Bildrate). Ist sie zu hoch, sinkt die Auflösung dieses Shaders, ist sie
  niedrig, steigt sie wieder; letzte Stufe: Leuchtschein aus. Schwächere Geräte
  bekommen von Anfang an weniger Schritte und Lagen (`WeltraumShader.stufe()`).
  Gemessen (RTX 3050, 1320 × 800): 1–2,5 ms je Bild, Schwarzes Loch 4–5 ms,
  Kristallschlucht 9 ms – das Ziel für 60 Bilder/s sind 16 ms.
- **„Bewegung reduzieren“:** Standbilder, die alle 20 Sekunden ruhig überblenden
  (testen: `screensaver.html?ruhig`). Ohne WebGL bleibt der Glas-Hintergrund der
  Seite stehen (testen: `screensaver.html?ohne-gl`). Ein bestimmtes Bild zum
  Ansehen: `screensaver.html?szene=aufgang` (Namen stehen in `SZENEN`).
- **Himmelsfoto:** Hinter Planeten, Stern, Loch und Wurmloch liegt das echte Foto der
  Milchstraße (ESO/S. Brunier, CC BY 4.0). Die Nennung „Himmelsfoto: ESO/S. Brunier“
  steht unten rechts bei der Bedienung und blendet mit jedem dieser Bilder kurz ein –
  sie darf nicht entfernt werden.

### Ein Bild ändern oder ein neues bauen

1. Shader in `tools/shader/screensaver/` ändern (oder eine neue `.glsl`-Datei anlegen
   und in `tools/build-screensaver-szenen.mjs` eintragen). Zum Abstimmen dient die
   Vorschau des Skills *weltraum-shader* (Regler, Zeitmessung).
2. `node tools/build-screensaver-szenen.mjs` schreibt `js/screensaver-szenen.js`.
3. In `js/screensaver.js` steht jede Komposition in der Liste `SZENEN`:
   `start(s)` würfelt die Werte eines Besuchs, `bild(s, t, seite)` stellt Kamera und
   bewegte Werte für jedes Bild. Ein neuer Eintrag dort genügt, damit das Bild in die
   Reihenfolge kommt.

## MFU-App

`mfu-app.html` – oben das MFU-Logo, darunter ein Handy als echtes 3D-Objekt (CSS-3D,
schräg gestellt), in dessen Display der Startbildschirm der App zu sehen ist.

- **Play** (der runde rote Knopf): Das Handy dreht sich gerade in die Bildmitte, im
  Display läuft der Trailer. Rechts unten erscheinen **✕** (Video schließen, auch Esc)
  und **Drehen**.
- **Drehen:** Querformat – das Video füllt das Display. Noch einmal: zurück ins
  Hochformat, das Video läuft dann mittig mit Rand oben und unten.
- **Weitere Videos:** Die drei Karten darunter spielen im selben Handy.
- **YouTube lädt erst beim Klick** (`youtube-nocookie.com`, startet dann von selbst).
  Vorher stehen nur Vorschaubilder von `i.ytimg.com` auf der Seite. Ohne JavaScript
  sind Play-Knopf und Karten normale Links zu YouTube.
- **Farben:** aus Logo und App – Navy/Royalblau, kräftiges Rot, Weiß und das
  Metallic-Blau der Buchstaben (`--mfu-*` in `css/style-mfu-app.css`).
- **Der Text im Kopf ist ein Platzhalter** („Eigener Bereich“, „Inhalt folgt“ …) und
  wird noch mit dem Inhaber besprochen.

Videos ändern: In `mfu-app.html` stehen ID und Titel an jedem Knopf bzw. jeder Karte
(`data-video`, `data-titel`, dazu `href` und das Vorschaubild mit derselben ID).

Bilder neu schneiden: `python tools/mfu-bilder.py [Logo-Vorlage] [App-Vorlage]`
(braucht Pillow und numpy). Das Skript schneidet das Logo ohne den hellen Rand aus,
rundet die Ecken und macht den Hintergrund durchsichtig; den Bildschirm des vorderen
Handys zieht es gerade (im Foto steht das Handy schräg) und lässt Kamera-Aussparung und
die rote Linie der Vorlage weg. Die Messwerte im Skript gelten für genau diese zwei
Vorlagen.

## Handy

Alle V3-Seiten sind bei 375 × 812, 390 × 844 und 430 × 932 (Hochformat) sowie im
Querformat geprüft. Die Regeln, die dabei gelten – bitte bei neuen Bausteinen einhalten:

- **Kein seitliches Scrollen.** Nichts darf breiter sein als das Fenster.
- **Alles zum Antippen ist mindestens 44 px groß.** Wo die sichtbare Form kleiner
  bleiben soll (Sprungmarken am Rand), wächst nur die Fläche drumherum. Die Regeln
  dafür stehen am Ende von `css/style-v3.css` und `css/style-multiversum.css`; sie
  greifen bei Touch-Geräten, schmalen Fenstern **und** niedrigen Fenstern (Handy quer).
- **Klappmenü:** nie höher als das Fenster, rollt in sich; ab 700 px zwei Spalten.
- **Multiversum:** Die Suche steht am Handy unter dem Info-Kasten, quer in der oberen
  Reihe. Die Stelle misst `js/multiversum.js` (`--mv-such-oben`, `--mv-such-links`,
  `--mv-such-rechts`), weil der Kasten je nach Inhalt verschieden hoch ist.
  Gesten: ein Finger wischt, zwei Finger zoomen, Doppeltipp zoomt hinein.
- **Screensaver:** Tippen holt die Bedienung, nach links wischen = nächste Szene.
- **Leistung:** Spiegelwand und Screensaver messen die Rechenzeit und senken am Handy
  selbst Auflösung, Schrittzahl und Leuchtschein (siehe die Abschnitte oben).

## Icon-Farben-Schalter entfernen

Der Schalter unten links steckt vollständig in `js/icon-colors.js`. Zum
Entfernen genügt es, das `<script src="js/icon-colors.js">` aus allen
Seiten zu löschen und die Datei wegzuwerfen. Danach wird die Klasse
`brand-icons` nie gesetzt, die zugehörigen CSS-Regeln greifen nicht mehr und
die Icons bleiben dauerhaft schlicht.

## Menü und Footer von V3 ändern

Nicht in den Seiten selbst, sondern in `tools/v3-chrome.py` (Liste `NAV`, Footer-Links,
Social-Media-Adressen). Danach `python tools/v3-chrome.py` – das Skript schreibt alles
zwischen `<!-- V3:KOPF:… -->` und `<!-- V3:FUSS:… -->` in jede V3-Seite neu. Menüpunkte
zu Seiten, die es noch nicht gibt, lässt es automatisch weg.

## Web-App

Die Seite lässt sich auf dem Handy „zum Startbildschirm hinzufügen“ (`manifest.webmanifest`,
`sw.js`, Icons in `assets/icons/`). Läuft sie als App, blendet `js/app.js` unten eine Leiste
ein (`css/app.css`): Community, Geschichte, in der Mitte die Startseite als rotes Auge,
Multiversum und „Mehr“ (öffnet das Menü). Beim Antippen blinzelt das Auge.

Im normalen Browser ausprobieren: `?app=1` an die Adresse hängen (`?app=0` schaltet es
wieder aus). Der Service Worker fragt immer zuerst das Netz und nimmt nur ohne Verbindung
die zuletzt gesehene Fassung – veraltete Seiten gibt es dadurch nicht.
