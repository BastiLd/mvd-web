/* ==========================================================================
   Leistungs-Zentrale – feste Daten für den Bereich „Bericht“
   (Messungen vom 06. und 07.12.2026, Desktop-PC: Ryzen 7 5800X, RTX 3050, 1920 × 1080 mit 60 Hz –
    NICHT der Gaming-Laptop; gemessen mit einem eigenen unsichtbaren Chrome und den Windows-
    Leistungsindikatoren für die Grafikkarte)
   ========================================================================== */
window.LZ_DATEN = {
  messgeraet: "Desktop-PC: Ryzen 7 5800X, RTX 3050, 1920 × 1080, 60 Hz",
  laptop: "Gaming-Laptop des Inhabers: RTX 4060, 165 Hz, Chrome – ruckelt vor allem bei Geschichte, Multiversum und Screensaver",

  // Vorher: Grafikkarten-Last bei 60 Hz (RTX 3050), Videospeicher, auffällige Hänger
  vorher: [
    { seite: "Start", ruhig: 4.8, scroll: 6.8, vram: "272–574", haenger: "Erstbesuch: 3,4–4,0 s beim Scrollen (Hero-Video)" },
    { seite: "Creator", ruhig: 3.6, scroll: 3.4, vram: "458–719", haenger: "" },
    { seite: "Community", ruhig: 5.4, scroll: 3.2, vram: "244–441", haenger: "" },
    { seite: "Geschichte", ruhig: 2.9, scroll: 35.2, vram: "320–578", haenger: "Erstbesuch: 3,1–3,6 s am Stück (Schwarzes Loch übersetzen)" },
    { seite: "Geschichte 2", ruhig: 4.6, scroll: 6.1, vram: "313–410", haenger: "" },
    { seite: "Multiversum (Spiegel)", ruhig: 15.0, scroll: null, vram: "401", haenger: "ca. 1 s beim Öffnen" },
    { seite: "Multiversum Karte", ruhig: 14.3, scroll: null, vram: "165", haenger: "ca. 1 s beim Öffnen" },
    { seite: "Screensaver", ruhig: 13.7, scroll: null, vram: "154", haenger: "" },
    { seite: "MFU-App", ruhig: 8.5, scroll: 7.2, vram: "292–422", haenger: "" },
    { seite: "Info", ruhig: 4.6, scroll: 5.8, vram: "283–361", haenger: "" },
    { seite: "Multiversum-Tabelle", ruhig: 0, scroll: 0, vram: "181", haenger: "" }
  ],

  // Nachher: nach den Änderungen vom 07.12.2026 (gleiches Verfahren, gleicher PC, leerer Browser)
  nachher: [
    { seite: "Start", ruhig: 1.6, scroll: 1.7, vram: "280–377", haenger: "kein Video mehr; im ganz neuen Browser bleiben ~1,5–2 s Chrome-Start (Grafikprogramme des Browsers)" },
    { seite: "Creator", ruhig: 3.4, scroll: 3.0, vram: "357–622", haenger: "" },
    { seite: "Community", ruhig: 2.6, scroll: 1.3, vram: "236–341", haenger: "" },
    { seite: "Geschichte", ruhig: 2.7, scroll: 12.5, vram: "288–486", haenger: "Schwarzes Loch wird vorab übersetzt, mit warmem Browser kein Hänger" },
    { seite: "Geschichte 2", ruhig: 2.7, scroll: 3.2, vram: "297–391", haenger: "" },
    { seite: "Multiversum (Spiegel)", ruhig: 12.2, scroll: null, vram: "415", haenger: "Platzierung der Welten schneller" },
    { seite: "Multiversum Karte", ruhig: 9.7, scroll: null, vram: "164", haenger: "Platzierung der Welten schneller" },
    { seite: "Screensaver", ruhig: 8.9, scroll: null, vram: "146", haenger: "" },
    { seite: "MFU-App", ruhig: 3.1, scroll: 3.8, vram: "301–335", haenger: "" },
    { seite: "Info", ruhig: 2.1, scroll: 3.1, vram: "251–286", haenger: "" },
    { seite: "Multiversum-Tabelle", ruhig: 0, scroll: 0, vram: "170", haenger: "" }
  ],

  // Ohne Bildraten-Bremse (wie ein sehr schneller Bildschirm) belegten diese Seiten die RTX 3050 so stark (alte Fassung, GPU-Last in %)
  ohneBremse: { "Start": 29, "Geschichte": 60, "Multiversum (Spiegel)": 79, "Multiversum Karte": 67, "Screensaver": 63 },

  // Download-Menge je Seite auf der öffentlichen Seite (MB, leerer Zwischenspeicher)
  gewichtVorher: { "Start": 10.94, "Creator": 0.47, "Community": 3.89, "Geschichte": 8.72, "Geschichte 2": 4.4, "Multiversum (Spiegel)": 18.17, "Multiversum Karte": 9.36, "Multiversum-Tabelle": 0.59, "MFU-App": 0.53, "Info": 0.42, "Screensaver": 2.56 },
  // (gemessen auf dem lokalen Testserver; beim Spiegel bleibt es bei der Video-Stufe 1080 und damit etwa gleich)
  gewichtNachher: { "Start": 5.52, "Creator": 0.52, "Community": 3.93, "Geschichte": 8.81, "Geschichte 2": 4.62, "Multiversum (Spiegel)": 18.2, "Multiversum Karte": 9.41, "Multiversum-Tabelle": 0.63, "MFU-App": 0.57, "Info": 0.47, "Screensaver": 2.69 },

  befunde: [
    { nr: 1, status: "erledigt", titel: "Alle Animationen liefen ohne Bildraten-Bremse",
      text: "Auf einem 165-Hz-Bildschirm wurde 165-mal pro Sekunde gezeichnet (2,7-mal so viel Arbeit wie bei 60 Hz).",
      tat: "Die Leistungs-Zentrale (js/leistung.js) übernimmt requestAnimationFrame und lässt jede Animation nur noch in einem glatten Teiler der Bildschirm-Frequenz laufen: 165 Hz → jedes 3. Bild (55 fps), 144 Hz → 72 fps, 240 Hz → 60 fps. Die Frequenz misst ein Hintergrund-Arbeiter, der auch dann stimmt, wenn die Seite gerade schwer rechnet. Der Sterne-Hintergrund läuft zusätzlich nur mit 30 fps, die Multiversum-Karte bei Ruhe mit 30 fps." },
    { nr: 2, status: "erledigt", titel: "Die Qualitätsregelung der 3D-Szenen erkannte keine GPU-Überlast",
      text: "Der Spiegel maß nur die CPU-Zeit (nie über 22 ms), das Geschichte-Intro senkte erst unter 34 fps und nur bis Pixeldichte 1. Beide starteten mit Pixeldichte 2 und Kantenglättung.",
      tat: "Ein Regler misst die ECHTE Bildzeit (Mittelwert der Takt-Abstände) und senkt bei Überlast in fünf Stufen Pixeldichte, Teilchenmenge, Shader-Auflösung, Leuchtschein und zuletzt die Bildrate; bei ruhigem Lauf steigt er langsam wieder. Kantenglättung gibt es nur noch bei geringer Pixeldichte auf PCs. Die Stufe der Szenen richtet sich nach Gerätegruppe und Grafikkarte, nicht nur nach CPU-Kernen." },
    { nr: 3, status: "erledigt", titel: "Gerätegruppen statt einer Einheitsstufe",
      text: "Jeder Gaming-Laptop galt als „stark“, egal ob der Browser auf der Intel-Grafik lief; Handys bekamen fast dieselbe Last.",
      tat: "Fünf Gruppen: Handy, Tablet, Schwacher PC, Standard-PC/Laptop, Starker PC/Laptop. Erkannt an Bedienung, Fenstergröße, Kernen, Arbeitsspeicher und der Grafikkarte, die der Browser wirklich nutzt (wird von den WebGL-Seiten gemeldet). Pro Gruppe stellt dieses Dashboard alles einzeln ein." },
    { nr: 4, status: "erledigt", titel: "Sternen-Hintergrund war teuer (läuft auf 5 Seiten ununterbrochen)",
      text: "Hunderte Farb-Texte und bis zu 260 neue Farbverläufe für Rauch in jedem Bild.",
      tat: "Sterne nach Farbe sortiert (Farbe nur beim Wechsel, Helligkeit über globalAlpha), Rauch aus einem fertigen Sprite, Pixeldichte und Menge je Gerätegruppe, 30 fps." },
    { nr: 5, status: "erledigt", titel: "Multiversum öffnete mit rund 1 Sekunde Stillstand",
      text: "Die Platzierung der Welten (Prüfung mit Math.hypot gegen alle Nachbarn) brauchte 0,4–0,66 s, Textbreiten wurden in jedem Bild neu gemessen.",
      tat: "Gleiches Ergebnis, schneller: quadrierte Abstände und der zuletzt blockierende Nachbar zuerst; Textbreiten werden gemerkt; die 2D-Karte zeichnet bei Ruhe nur mit 30 fps." },
    { nr: 6, status: "erledigt", titel: "Yggdrasil-4K-Stufe ruckelte beim Spulen",
      text: "Nur etwa 14 Bildwechsel je Sekunde (1080-Stufe: etwa 49), 35 MB Video.",
      tat: "Die 4K-Stufe gibt es nur noch auf ausdrücklichen Wunsch (Einstellung „Yggdrasil-Flug“ = 4k oder ?ygg=4k). Auf Handy, Tablet und bei Notbetrieb kommen die Einzelbilder." },
    { nr: 7, status: "erledigt", titel: "Startseite lud 8 MB Video und hing beim ersten Scrollen",
      text: "hero.mp4 wurde bei jedem Besuch geladen und beim Scrollen mit currentTime gespult; auf neuen Geräten bis zu 1,5 s Stillstand.",
      tat: "41 AVIF-Einzelbilder (2,8 MB für PCs, 2,0 MB für Handy und Tablet) auf einer Zeichenfläche, grob → fein geladen, vorab entpackt. Fällt AVIF aus, kommt automatisch das alte Video (Einstellung „Startseite: Titel-Zoom“)." },
    { nr: 8, status: "erledigt", titel: "Welten-Atlas: 4032 × 4032 Pixel für jeden Computer",
      text: "62 MB Grafikspeicher und ein Hänger beim Hochladen.",
      tat: "Drei Größen: gross (4032, PCs), mittel (3024, schwache PCs) und klein (2016, Handy/Tablet); die Gruppe wählt, im Dashboard einstellbar." },
    { nr: 9, status: "erledigt", titel: "Shader wurden erst beim ersten Zeichnen übersetzt (Hänger mitten im Scrollen)",
      text: "Geschichte: 3,7–4,3 s am Stück, sobald das Schwarze Loch zum ersten Mal sichtbar wurde (leerer Zwischenspeicher).",
      tat: "Jeder Shader wird einmal winzig (1 × 1 bzw. 4 × 4 Pixel) vorgezeichnet, solange noch nichts zu sehen ist. Der Hänger wandert damit in die ersten Sekunden nach dem Laden; auf Geräten mit gefülltem Shader-Zwischenspeicher gibt es ihn gar nicht." },
    { nr: 10, status: "erledigt", titel: "Fremde Server auf jeder Seite",
      text: "Three.js (640 KB) von unpkg, die Schrift Bangers von Google (blockiert das Rendern).",
      tat: "Beides liegt jetzt im Projekt (js/vendor/three.min.js, geprüft gegen die npm-Prüfsumme; assets/fonts/bangers-*.woff2)." },
    { nr: 11, status: "erledigt", titel: "Service Worker legte jede Antwort doppelt ab",
      text: "Auch Bilder, Atlanten und Videos wurden in den Service-Worker-Speicher geschrieben, ohne je daraus zu laden.",
      tat: "Gemerkt wird nur noch die kleine Hülle (Seiten, Skripte, Stile, Schriften). Alles andere läuft direkt durchs Netz." },
    { nr: 12, status: "erledigt", titel: "Textprüfung war für alle Besucher an",
      text: "Das Prüfwerkzeug der Inhaber legte rund 94 Elemente auf der Startseite an und belegte etwa 80 MB Grafikspeicher.",
      tat: "Es startet nur noch mit ?pruefen (merkt sich der Browser), auf Geräten mit schon gemachten Markierungen oder wenn die Einstellung „Textprüfung für alle Besucher“ an ist." },
    { nr: 13, status: "erledigt", titel: "Keine Möglichkeit, echte Zahlen vom Laptop zu bekommen",
      text: "Der Browser-Bereich der App liefert keine brauchbaren Bildraten.",
      tat: "?perf blendet FPS, Bildzeit, Gruppe, Grafikkarte, Pixeldichte und Hänger ein (Klick = Bericht kopieren); diese Leistungs-Zentrale hat Tests, Geräte-Vorschau und Statistik." },
    { nr: 14, status: "offen", titel: "Multiversum Karte lädt rund 270 Einzelbilder (8 MB) sofort",
      text: "Die Spiegelwand zeigt jede Welt mit einem 384-Pixel-Bild.",
      tat: "Noch nicht geändert: erst der Atlas, beim Heranzoomen das große Bild nachladen." },
    { nr: 15, status: "offen", titel: "Text kam über HTTP/2 unkomprimiert an (GitHub Pages)",
      text: "In einem Chrome-Test über HTTP/2 kamen JS und CSS ohne Kompression (286 KB statt etwa 72 KB), über HTTP/1.1 komprimiert.",
      tat: "Ursache unklar; im Network-Tab des Laptops die Spalte „Content-Encoding“ prüfen." },
    { nr: 16, status: "offen", titel: "Creator-Seite belegt viel Grafikspeicher",
      text: "Zehn Deko-Zeichenflächen, 80 laufende CSS-Animationen, riesiges Strahlenrad: 0,7–1,1 GB Videospeicher.",
      tat: "Ursache nicht vollständig geklärt; Deko-Zeichenflächen nur zeichnen, solange sichtbar, wäre der nächste Schritt." },
    { nr: 17, status: "offen", titel: "Shader-Übersetzung dauert beim ersten Besuch Sekunden",
      text: "Das Schwarze Loch braucht auf einem Gerät mit leerem Shader-Zwischenspeicher 3,6–4 s zum Übersetzen.",
      tat: "Das Vorwärmen verschiebt den Hänger nur; weniger Schleifenschritte im Shader würden ihn verkürzen." }
  ]
};
