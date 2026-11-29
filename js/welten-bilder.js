/* ==========================================================================
   Bilder der Welten – an EINER Stelle

   Für die wichtigsten Erden gibt es ein Bild (mit Higgsfield erzeugt,
   GPT Image 2.6, 1024 × 1024, am 29.11.2026; die Prompts stehen in
   MVD Projekt/Higgsfield-Bilder/prompts.json). Jede Welt hat ihren eigenen
   Stil: Comic, Film, Zeichentrick, Aquarell, Bausteine …

   Wo sie auftauchen:
   - Spiegel-Gang (js/multiversum-spiegel.js): Der Spiegel der Welt zeigt ihr
     Bild statt der gemalten Galaxie. Dafür liegen alle Bilder in EINEM großen
     Bild (Atlas, 6 × 6 Felder), damit alle Spiegel zusammen gezeichnet werden.
   - Info-Fenster beider Multiversum-Seiten (js/multiversum.js): oben das Bild.

   Neues Bild? Datei nach assets/welten/<id>.webp legen, hier eintragen und
   den Atlas neu bauen: python tools/build-welten-atlas.py
   Die Reihenfolge in „liste“ ist der Platz im Atlas (0 = oben links).
   ========================================================================== */

window.MUDE_WELTBILDER = {
  ordner: "assets/welten/",
  atlas: { gross: "assets/welten/atlas.webp", klein: "assets/welten/atlas-klein.webp", spalten: 6 },
  liste: [
    { id: "universum-31081939", datei: "mude", alt: "Ein strahlender Stern in der Mitte, von dem rote Lichtfäden zu vielen kleinen Welten und Spiegelsplittern laufen" },
    { id: "erde-616", datei: "erde-616", alt: "New York bei Sonnenuntergang im klassischen Comic-Stil mit Rasterpunkten" },
    { id: "erde-1610", datei: "erde-1610", alt: "New York in der Dämmerung, über den Wolken eine fremde Flotte, im Hafen eine riesige Festung mit drei Flügeln" },
    { id: "erde-6160", datei: "erde-6160", alt: "Eine makellose Stadt unter einer riesigen Kuppel, draußen eine dunkle, graue Welt" },
    { id: "erde-199999", datei: "erde-199999", alt: "Die Skyline von Manhattan bei Sonnenuntergang, darüber ein funkelnder goldener Ring wie ein Portal" },
    { id: "erde-838", datei: "erde-838", alt: "Ein strahlendes Hauptquartier aus weißem Marmor und Gold in einer sauberen, stillen Stadt" },
    { id: "erde-828", datei: "erde-828", alt: "Retro-futuristisches New York der 1960er in Pastellfarben, darüber ein riesiges Weltraumschiff" },
    { id: "erde-928", datei: "erde-928", alt: "Neon-Großstadt im Jahr 2099 mit Türmen bis in die Wolken und fliegenden Autos" },
    { id: "erde-295", datei: "erde-295", alt: "Zerstörte Stadt unter blutrotem Himmel mit einer dunklen Pyramidenfestung" },
    { id: "erde-811", datei: "erde-811", alt: "Ein düsteres New York der Zukunft mit riesigen Wachrobotern zwischen den Ruinen" },
    { id: "erde-807128", datei: "erde-807128", alt: "Ödland mit rissiger Wüstenstraße, einer einsamen Farm und dem Skelett eines Riesen im Sand" },
    { id: "erde-2149", datei: "erde-2149", alt: "Verlassene Stadt in grünem Nebel unter einem riesigen roten Mond" },
    { id: "erde-90214", datei: "erde-90214", alt: "New York der 1930er in Schwarz-Weiß: Regen, Scheinwerfer und ein Mann mit Hut" },
    { id: "erde-311", datei: "erde-311", alt: "London im Jahr 1602 wie ein altes Ölgemälde, über der Stadt ein leuchtender blauer Wirbel" },
    { id: "erde-15513", datei: "erde-15513", alt: "Ein Flickenteppich-Planet aus vielen Welten, getrennt von einer riesigen leuchtenden Mauer" },
    { id: "erde-2301", datei: "erde-2301", alt: "Manga-Großstadt bei Nacht mit einem riesigen Roboter und Kirschblüten" },
    { id: "erde-1218", datei: "erde-1218", alt: "Ein kleiner Comicladen in einer deutschen Altstadtgasse im Regen" },
    { id: "erde-8311", datei: "erde-8311", alt: "Eine lustige Zeichentrickstadt im Stil alter Cartoons" },
    { id: "erde-82111", datei: "erde-82111", alt: "London in den 1940ern mit Sperrballons und Propellerflugzeugen, gemalt wie eine Animationsserie" },
    { id: "erde-91233", datei: "erde-91233", alt: "Ein einsamer Zauberturm in einer zerbrochenen, dunklen Leere mit orangen Runen" },
    { id: "erde-72124", datei: "erde-72124", alt: "Eine glitzernde Partystadt mit Feuerwerk und einem fliegenden Wikingerschiff" },
    { id: "erde-10005", datei: "erde-10005", alt: "Eine alte Villa im Herbst, unter dem Rasen öffnet sich ein geheimer Hangar" },
    { id: "erde-65", datei: "erde-65", alt: "New York als Aquarell in Rosa, Türkis und Flieder, auf einem Dach ein Schlagzeug" },
    { id: "erde-50101", datei: "erde-50101", alt: "Mumbattan – eine bunte Mischung aus Mumbai und Manhattan" },
    { id: "erde-138", datei: "erde-138", alt: "London als zerrissene Punk-Collage in Neonpink und Gelb" },
    { id: "erde-1610B", datei: "erde-1610B", alt: "Brooklyn bei Nacht im Comic-Film-Look mit Rasterpunkten und Graffiti" },
    { id: "erde-92131", datei: "erde-92131", alt: "Eine Zukunftsstadt bei Sonnenuntergang im Zeichentrickstil der 1990er" },
    { id: "erde-6799", datei: "erde-6799", alt: "Eine Stadt bei Nacht im Zeichentrickstil der 1960er mit bunten Wirbeln am Himmel" },
    { id: "erde-96283", datei: "erde-96283", alt: "New York der frühen 2000er im warmen Licht der goldenen Stunde" },
    { id: "erde-14123", datei: "erde-14123", alt: "San Fransokyo – eine Mischung aus San Francisco und Tokio im Abendlicht" },
    { id: "erde-26320", datei: "erde-26320", alt: "Ein düsteres Industrieviertel bei Nacht, rotes Licht aus einem versteckten Club" },
    { id: "erde-1048", datei: "erde-1048", alt: "Manhattan in der Dämmerung, von einem Dach aus gesehen wie in einem modernen Videospiel" },
    { id: "erde-13122", datei: "erde-13122", alt: "Eine bunte Stadt ganz aus Spielzeug-Bausteinen" }
  ]
};

(function () {
  "use strict";
  var W = window.MUDE_WELTBILDER, nachId = {};
  W.liste.forEach(function (b, i) { b.platz = i; nachId[b.id] = b; });
  // Bild zu einer Welt (Universum-ID wie „erde-616“) oder null
  W.fuer = function (id) { return (id && nachId[id]) || null; };
  W.datei = function (b) { return W.ordner + b.datei + ".webp"; };
})();
