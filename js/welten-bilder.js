/* ==========================================================================
   Bilder der Welten – an EINER Stelle

   Zwei Arten von Bildern:
   - KI-Bilder (ohne „foto“): mit Higgsfield erzeugt (GPT Image 2.6), zeigen,
     wie es in einer Welt aussehen könnte – bewusst ohne echte Figuren. Die
     Prompts stehen in mude/Higgsfield-Bilder/prompts.json.
   - Echte Fotos (mit „foto“): Cosplays, Figuren, Orte – von Wikimedia Commons
     und Flickr (über Openverse), nur freie Lizenzen (gemeinfrei, CC0, CC BY,
     CC BY-SA). „foto“ nennt Fotograf, Lizenz und Quelle; das steht im
     Info-Fenster unter dem Bild und auf bildnachweise.html.
   „extra: true“ = zusätzliches Foto zu einer Welt, die schon ein Bild hat.

   Wo sie auftauchen:
   - Spiegel-Gang (js/multiversum-spiegel.js): Der Spiegel der Welt zeigt ihr
     Bild statt der gemalten Galaxie. Dafür liegen alle Bilder in EINEM großen
     Bild (Atlas), damit alle Spiegel zusammen gezeichnet werden.
   - Info-Fenster beider Multiversum-Seiten (js/multiversum.js): oben das Bild.
   - Glassplitter: Geschichte-Intro, Startseite, Bildschirmschoner (kleine
     Fassungen aus assets/welten/klein/, bei jedem Besuch andere).

   Neues Bild? Datei nach assets/welten/<datei>.webp legen, hier eintragen und
   den Atlas neu bauen: python tools/build-welten-atlas.py (macht auch die
   kleinen Fassungen und trägt die Spaltenzahl ein).
   Die Reihenfolge in „liste“ ist der Platz im Atlas (0 = oben links).
   ========================================================================== */

window.MUDE_WELTBILDER = {
  ordner: "assets/welten/",
  atlas: { gross: "assets/welten/atlas.webp", klein: "assets/welten/atlas-klein.webp", spalten: 11 },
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
    { id: "erde-13122", datei: "erde-13122", alt: "Eine bunte Stadt ganz aus Spielzeug-Bausteinen" },
    // Echte Fotos mit freier Lizenz (02.12.2026, Wikimedia Commons / Flickr über Openverse)
    { id: "erde-21923", datei: "erde-21923", alt: "Cosplay: Wolverine im gelben Anzug mit Krallen",
      foto: { autor: "RyC - Behind The Lens", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/12665318@N07/14236134614", titel: "wolverine cosplay" } },
    { id: "erde-58163", datei: "erde-58163", alt: "Cosplay: Scarlet Witch im klassischen roten Kostüm",
      foto: { autor: "sabrebiade", lizenz: "Public Domain Mark 1.0", lizenzUrl: "https://creativecommons.org/publicdomain/mark/1.0/", seite: "https://www.flickr.com/photos/45646111@N00/30758880874", titel: "Scarlet Witch - Alicia Bellamy" } },
    { id: "erde-982", datei: "erde-982", alt: "Cosplay: Spider-Girl in Rot und Schwarz",
      foto: { autor: "Docking Bay 93", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/40967650@N07/15324928247", titel: "Spider-girl" } },
    { id: "erde-6311", datei: "erde-6311", alt: "Cosplay: Kang der Eroberer mit blauer Maske",
      foto: { autor: "Pat Loika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Dragon_Con_2013_-_Kang_the_Conqueror_(9697495970).jpg", titel: "Dragon Con 2013 - Kang the Conqueror (9697495970).jpg" } },
    { id: "erde-1298", datei: "erde-1298", alt: "Cosplay-Gruppe mit Polaris und Havok",
      foto: { autor: "Clinton Steeds", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/74174844@N00/4701693096", titel: "Havok and Polaris(es)" } },
    { id: "erde-4935", datei: "erde-4935", alt: "Cosplay: Cable mit Metallarm",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/9345227961", titel: "SDCC13 - Cable and Hope" } },
    { id: "erde-1191", datei: "erde-1191", alt: "Cosplay: Bishop mit Waffe",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/47451005192", titel: "WonderCon 2019 - Bishop (X-Men)" } },
    { id: "erde-61112", datei: "erde-61112", alt: "Cosplay: Ultron in silberner Rüstung",
      foto: { autor: "greyloch", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/7168480@N02/9732292293", titel: "Ultron and friend" } },
    { id: "erde-9200", datei: "erde-9200", alt: "Hulk-Actionfigur vor orangem Hintergrund",
      foto: { autor: "JD Hancock", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/83346641@N00/4083295771", titel: "Incredible Future" } },
    { id: "erde-6", datei: "erde-6", alt: "Cosplay: Captain Britain",
      foto: { autor: "PatLoika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/25569106@N00/7934119068", titel: "Captain Britain" } },
    { id: "erde-5021", datei: "erde-5021", alt: "Cosplay: Deadpool auf einer Convention",
      foto: { autor: "MediaGamut", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/114199504@N04/37350952550", titel: "Deadpool Cosplay at NYCC" } },
    { id: "erde-772", datei: "erde-772", alt: "Cosplay: Spider-Man, The Thing und die Unsichtbare",
      foto: { autor: "Carter McKendry from New York, NY, United States", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:NYCC_2016_-_Spider-Man_and_the_Fantastic_Four_(30189534106).jpg", titel: "NYCC 2016 - Spider-Man and the Fantastic Four (30189534106).jpg" } },
    { id: "erde-1228", datei: "erde-1228", alt: "Porträtfoto von Stan Lee",
      foto: { autor: "US Embassy Tokyo", lizenz: "Public domain", lizenzUrl: "", seite: "https://commons.wikimedia.org/wiki/File:Stan_Lee_December_2016.jpg", titel: "Stan Lee December 2016.jpg" } },
    { id: "erde-7736", datei: "erde-7736", alt: "Cosplay: Gwen Stacy und Mary Jane",
      foto: { autor: "William Tung from USA", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:WonderCon_2015_-_Spider-Man,_Gwen_Stecy,_and_Mary_Jane_(17048763441).jpg", titel: "WonderCon 2015 - Spider-Man, Gwen Stecy, and Mary Jane (17048763441).jpg" } },
    { id: "erde-944", datei: "erde-944", alt: "Cosplay: Galactus mit großem Helm",
      foto: { autor: "Pat Loika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Galactus_(9363557704).jpg", titel: "Galactus (9363557704).jpg" } },
    { id: "erde-1120", datei: "erde-1120", alt: "Cosplay: Thanos in goldener Rüstung",
      foto: { autor: "Super Festivals from Ft. Lauderdale, USA", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Cosplay_of_Thanos_at_GalaxyCon_Richmond_2020_(49665974753).jpg", titel: "Cosplay of Thanos at GalaxyCon Richmond 2020 (49665974753).jpg" } },
    { id: "erde-7085", datei: "erde-7085", alt: "Alte Schwarz-Weiß-Zeichnung eines Werwolfs",
      foto: { autor: "Mont Sudbury", lizenz: "Public domain", lizenzUrl: "", seite: "https://commons.wikimedia.org/wiki/File:WeirdTalesv36n2pg038_The_Werewolf_Howls.png", titel: "WeirdTalesv36n2pg038 The Werewolf Howls.png" } },
    { id: "erde-7484", datei: "erde-7484", alt: "Cosplay: Deathlok",
      foto: { autor: "Docking Bay 93", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/40967650@N07/15314524468", titel: "Deathlok [?]" } },
    { id: "erde-8410", datei: "erde-8410", alt: "Cosplay: Hulkbuster-Rüstung",
      foto: { autor: "LostplanetKD73", lizenz: "CC0", lizenzUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", seite: "https://commons.wikimedia.org/wiki/File:2015_Vermont_Comic_Con_Cosplay_of_Iron_Man_Hulkbuster_Armor.jpg", titel: "2015 Vermont Comic Con Cosplay of Iron Man Hulkbuster Armor.jpg" } },
    { id: "erde-14412", datei: "erde-14412", alt: "Cosplay: Thor mit Flügelhelm",
      foto: { autor: "Simon King", lizenz: "CC BY-SA 4.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/4.0", seite: "https://commons.wikimedia.org/wiki/File:Thor_Cosplayer_MCM_Comic_Con_October_2016.jpg", titel: "Thor Cosplayer MCM Comic Con October 2016.jpg" } },
    { id: "erde-22249", datei: "erde-22249", alt: "Venom-Maske mit großen Zähnen",
      foto: { autor: "Chemapool", lizenz: "CC BY-SA 4.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/4.0", seite: "https://commons.wikimedia.org/wiki/File:Venom_cosplay_madrid.jpg", titel: "Venom cosplay madrid.jpg" } },
    { id: "erde-47920", datei: "erde-47920", alt: "Bausteinfigur von Howard the Duck",
      foto: { autor: "AntMan3001", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/92461652@N07/13521723644", titel: "Custom Lego Howard the Duck" } },
    { id: "erde-161", datei: "erde-161", alt: "Cosplay-Gruppe der X-Men in Blau und Gelb",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/9348050080", titel: "SDCC13 - The original X-Men" } },
    { id: "erde-18119", datei: "erde-18119", alt: "Cosplay: Spider-Man mit Mary Jane und Gwen Stacy",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/17049602815", titel: "WonderCon 2015 - Spider-Man, Gwen Stecy, and Mary Jane [Close-Up]" } },
    { id: "erde-95126", datei: "erde-95126", alt: "Cosplay: Punisher mit Totenkopf-Shirt",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/33627089408", titel: "WonderCon 2019 - The Punisher Cosplay" } },
    { id: "welt-skrull-kill-krew-skrull-invasion", datei: "welt-skrull-kill-krew-skrull-invasion", alt: "Cosplay: zwei Skrulls",
      foto: { autor: "greyloch", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/7168480@N02/9719428811", titel: "The Multi-Powers" } },
    { id: "erde-616B", datei: "erde-616B", alt: "Cosplay: Spider-Man hockt auf einem Poller",
      foto: { autor: "Ofrashay", lizenz: "CC BY-SA 4.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/4.0", seite: "https://commons.wikimedia.org/wiki/File:Olamot_2019_b.jpg", titel: "Olamot 2019 b.jpg" } },
    { id: "erde-928B", datei: "erde-928B", alt: "Cosplay: Spider-Woman",
      foto: { autor: "William Tung from USA", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:SDCC_15_-_Spider-Woman_(19058110283).jpg", titel: "SDCC 15 - Spider-Woman (19058110283).jpg" } },
    { id: "erde-94", datei: "erde-94", alt: "Cosplay: Scarlet Spider",
      foto: { autor: "greyloch", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/7168480@N02/8541014190", titel: "Scarlet Spider" } },
    { id: "erde-617", datei: "erde-617", alt: "Cosplay: Doctor Strange und Captain Marvel",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/13954956465", titel: "WonderCon 2014 - Captain Marvel and Doctor Strange Cosplay" } },
    { id: "erde-51825", datei: "erde-51825", alt: "Cosplay: Yellowjacket",
      foto: { autor: "Dapper Geek News", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Yellowjacket_Cosplayer_at_Comikaze_2015_-_02.jpg", titel: "Yellowjacket Cosplayer at Comikaze 2015 - 02.jpg" } },
    { id: "erde-29929", datei: "erde-29929", alt: "Cosplay: Ultron mit rotem Umhang",
      foto: { autor: "Pat Loika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Dragon_Con_2013_-_Ultron_(9694672339).jpg", titel: "Dragon Con 2013 - Ultron (9694672339).jpg" } },
    { id: "erde-TRN1089", datei: "erde-TRN1089", alt: "Cosplay: Star-Lord mit Baby Groot",
      foto: { autor: "Rich.S.", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/94565827@N05/15314294808", titel: "New York Comic Con 2014 - Star Lord" } },
    { id: "erde-625", datei: "erde-625", alt: "Cosplay: Gamora und Nebula",
      foto: { autor: "greyloch", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/7168480@N02/15650128632", titel: "Gamora and Nebula" } },
    { id: "erde-TRN1092", datei: "erde-TRN1092", alt: "Cosplay: Hela in Grün",
      foto: { autor: "greyloch", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/7168480@N02/3953996709", titel: "Hela" } },
    { id: "welt-endgame-zweige", datei: "welt-endgame-zweige", alt: "Nachbau des Infinity-Handschuhs",
      foto: { autor: "GabboT", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:C2E2_2016_Contest_-_Thanos_(34039464101).jpg", titel: "C2E2 2016 Contest - Thanos (34039464101).jpg" } },
    { id: "welt-x-men-welt-aus-the-marvels", datei: "welt-x-men-welt-aus-the-marvels", alt: "Cosplay: Beast mit blauem Fell",
      foto: { autor: "istolethetv", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/44124401641@N01/14909477413", titel: "sparkle beast" } },
    { id: "welt-mysterio-gewinnt", datei: "welt-mysterio-gewinnt", alt: "Cosplay: Mysterio mit Glaskugelhelm",
      foto: { autor: "William Tung", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:Mysterio_Cosplay_at_San_Diego_Comic_Con_2019.jpg", titel: "Mysterio Cosplay at San Diego Comic Con 2019.jpg" } },
    { id: "welt-loki-mit-dem-tesserakt", datei: "welt-loki-mit-dem-tesserakt", alt: "Cosplay: Loki mit Hörnerhelm und Zepter",
      foto: { autor: "William Tung from USA", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:WonderCon_2015_-_Loki_cosplay_-_without_background.jpg", titel: "WonderCon 2015 - Loki cosplay - without background.jpg" } },
    { id: "erde-120703", datei: "erde-120703", alt: "Schwarz-Weiß-Foto eines Spider-Man-Kostüms",
      foto: { autor: "Henri Bollinger-public relations", lizenz: "Public domain", lizenzUrl: "", seite: "https://commons.wikimedia.org/wiki/File:Nicholas_Hammond_Amazing_Spider-Man_1977.JPG", titel: "Nicholas Hammond Amazing Spider-Man 1977.JPG" } },
    { id: "erde-17315", datei: "erde-17315", alt: "Cosplay: Logan mit Krallen",
      foto: { autor: "Eras Photography", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/10961357@N05/19510192704", titel: "Anime Expo 2015: The Wolverine" } },
    { id: "erde-41633", datei: "erde-41633", alt: "Cosplay: Cable und Deadpool",
      foto: { autor: "PatLoika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/25569106@N00/6928932090", titel: "Cable and Deadpool" } },
    { id: "erde-121698", datei: "erde-121698", alt: "Cosplay: Human Torch im Flammen-Anzug",
      foto: { autor: "The Conmunity - Pop Culture Geek from Los Angeles, CA, USA", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Wizard_World_Anaheim_2011_-_Human_Torch_(5674466803).jpg", titel: "Wizard World Anaheim 2011 - Human Torch (5674466803).jpg" } },
    { id: "erde-701306", datei: "erde-701306", alt: "Cosplay: Daredevil im roten Anzug",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/32954684543", titel: "WonderCon 2017 - Daredevil Cosplay (2)" } },
    { id: "erde-400083", datei: "erde-400083", alt: "Hulk-Statue",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/25808036510", titel: "Wondercon 2016 - Hulk Statue" } },
    { id: "erde-121347", datei: "erde-121347", alt: "Cosplay: Ghost Rider mit Totenkopf und Ketten",
      foto: { autor: "Miguel Discart", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:Cosplay_of_Ghost_Rider_at_Comiccon_Brussels_2023.jpg", titel: "Cosplay of Ghost Rider at Comiccon Brussels 2023.jpg" } },
    { id: "erde-58732", datei: "erde-58732", alt: "Cosplay: Punisher",
      foto: { autor: "forzaq8", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:The_Punisher_cosplayer.jpg", titel: "The Punisher cosplayer.jpg" } },
    { id: "erde-58470", datei: "erde-58470", alt: "Howard the Duck auf einem Comic-Druck",
      foto: { autor: "geochen", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/8232626@N05/3368506474", titel: "howard" } },
    { id: "erde-5724", datei: "erde-5724", alt: "Cosplay: Nick Fury mit Augenklappe",
      foto: { autor: "istolethetv from NYC, USA", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Nick_fury_(15333520819).jpg", titel: "Nick fury (15333520819).jpg" } },
    { id: "erde-10022", datei: "erde-10022", alt: "Cosplay: Gladiator-Hulk",
      foto: { autor: "LostplanetKD73", lizenz: "CC BY-SA 4.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/4.0", seite: "https://commons.wikimedia.org/wiki/File:Sdcc_2018_Cosplay_of_Gladiator_Hulk.jpg", titel: "Sdcc 2018 Cosplay of Gladiator Hulk.jpg" } },
    { id: "erde-688B", datei: "erde-688B", alt: "Cosplay: Carnage",
      foto: { autor: "istolethetv", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/44124401641@N01/36907669943", titel: "Symbiotic" } },
    { id: "welt-avengers-confidential-black-widow-punisher", datei: "welt-avengers-confidential-black-widow-punisher", alt: "Cosplay: Black Widow",
      foto: { autor: "Paul Carmona", lizenz: "CC0", lizenzUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", seite: "https://commons.wikimedia.org/wiki/File:Supanova_Day_-_Black_Widow_cosplay.jpg", titel: "Supanova Day - Black Widow cosplay.jpg" } },
    { id: "erde-400005", datei: "erde-400005", alt: "Foto von Lou Ferrigno, dem Hulk der TV-Serie",
      foto: { autor: "Paula R. Lively from Zanesville", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Lou_Ferrigno_(16432300998).jpg", titel: "Lou Ferrigno (16432300998).jpg" } },
    { id: "erde-51778", datei: "erde-51778", alt: "Spielzeugroboter Leopardon mit kleiner Spider-Man-Figur",
      foto: { autor: "Joe Crawford (artlung)", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/37996599088@N01/50471019017", titel: "New Bot Day! Leopardon (レオパルドン) is a giant robot driven by 1978's Japanese Spider-Man. Why?! Because comics are weird, a" } },
    { id: "erde-1226", datei: "erde-1226", alt: "M.O.D.O.K.-Figur in Gelb",
      foto: { autor: "Ewen Roberts from San Diego, CA, United States", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:SDCC_2014_-_MODOK_(14587165940).jpg", titel: "SDCC 2014 - MODOK (14587165940).jpg" } },
    { id: "erde-8107", datei: "erde-8107", alt: "Cosplay: Iceman, Firestar und Spider-Man",
      foto: { autor: "istolethetv", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/44124401641@N01/48852678093", titel: "amazing" } },
    { id: "erde-634962", datei: "erde-634962", alt: "Statue des Silver Surfer",
      foto: { autor: "Clinton Steeds", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/74174844@N00/4694446400", titel: "The Silver Surfer" } },
    { id: "erde-18878", datei: "erde-18878", alt: "Cosplay: Squirrel Girl",
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/26080884665", titel: "Wondercon 2016 - Unbeatable Squirrel Girl Cosplay" } },
    { id: "erde-33489", datei: "erde-33489", alt: "Cosplay: Carnage in Angriffspose",
      foto: { autor: "MediaGamut", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/114199504@N04/36899075784", titel: "Carnage Cosplay at NYCC" } },
    { id: "erde-91119", datei: "erde-91119", alt: "Super-Hero-Squad-Figur von Iron Man",
      foto: { autor: "jen_rab", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/15365785@N00/4370970886", titel: "Super Hero Squad" } },
    { id: "erde-30847", datei: "erde-30847", alt: "Cosplay: Deadpool und Iron Man",
      foto: { autor: "BrokenSphere", lizenz: "CC BY-SA 3.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/3.0", seite: "https://commons.wikimedia.org/wiki/File:Marvel_vs._Capcom_2_skit_at_WonderCon_2010_Masquerade_4.JPG", titel: "Marvel vs. Capcom 2 skit at WonderCon 2010 Masquerade 4.JPG" } },
    { id: "erde-21178", datei: "erde-21178", alt: "Cosplay-Gruppe der Guardians of the Galaxy",
      foto: { autor: "Pat Loika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Cosplays_Guardians_of_the_Galaxy_Dragon_Con_2013.jpg", titel: "Cosplays Guardians of the Galaxy Dragon Con 2013.jpg" } },
    { id: "erde-38264", datei: "erde-38264", alt: "Cosplay: Ms. Marvel",
      foto: { autor: "tr.robinson", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/12269257@N03/21904768165", titel: "Ms. Marvel" } },
    { id: "welt-freizeitparks", datei: "welt-freizeitparks", alt: "Guardians-of-the-Galaxy-Turm im Freizeitpark",
      foto: { autor: "Jeremy Thompson from Los Angeles, California", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Disney_California_Adventure_(51242016469).jpg", titel: "Disney California Adventure (51242016469).jpg" } },
    { id: "erde-616", datei: "erde-616-foto", alt: "Cosplay: klassischer Spider-Man", extra: true,
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/26080884225", titel: "Wondercon 2016 - The Superior Spider-Man Cosplay" } },
    { id: "erde-1610", datei: "erde-1610-foto", alt: "Cosplay: Miles Morales mit Kapuze", extra: true,
      foto: { autor: "Artistosteles", lizenz: "CC BY-SA 4.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/4.0", seite: "https://commons.wikimedia.org/wiki/File:Cosplay_de_Miles_Morales_en_Madrid_Comic_Pop_2021.jpg", titel: "Cosplay de Miles Morales en Madrid Comic Pop 2021.jpg" } },
    { id: "erde-199999", datei: "erde-199999-foto", alt: "Große Avengers-Cosplay-Gruppe", extra: true,
      foto: { autor: "Pat Loika", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Avengers_cosplays_Dragon_Con_2012.jpg", titel: "Avengers cosplays Dragon Con 2012.jpg" } },
    { id: "erde-828", datei: "erde-828-foto", alt: "Cosplay: die Fantastic Four mit The Thing", extra: true,
      foto: { autor: "Greyloch", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://commons.wikimedia.org/w/index.php?curid=17084204", titel: "Fantastic Four Cosplays" } },
    { id: "erde-928", datei: "erde-928-foto", alt: "Cosplay: Spider-Man 2099", extra: true,
      foto: { autor: "Rich.S.", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/94565827@N05/14427877661", titel: "Special Edition NYC 2014 - Spider-Man 2099" } },
    { id: "erde-295", datei: "erde-295-foto", alt: "Cosplay: Apocalypse", extra: true,
      foto: { autor: "Gage Skidmore", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/22007612@N05/30492587156", titel: "Apocalypse cosplayer" } },
    { id: "erde-811", datei: "erde-811-foto", alt: "Cosplay: X-Men-Heldin im gelben Anzug", extra: true,
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/9348039788", titel: "SDCC13 - Kitty Pryde Cosplay" } },
    { id: "erde-2149", datei: "erde-2149-foto", alt: "Zombie-Spider-Man-Maske", extra: true,
      foto: { autor: "istolethetv", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0/", seite: "https://www.flickr.com/photos/44124401641@N01/3261756025", titel: "undead spidey" } },
    { id: "erde-90214", datei: "erde-90214-foto", alt: "Cosplay: Spider-Man Noir im Mantel", extra: true,
      foto: { autor: "lostplanetcomics1", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/199977856@N07/53576136643", titel: "2023 NYCC Cosplay of Spider-Man Noir" } },
    { id: "erde-15513", datei: "erde-15513-foto", alt: "Cosplay: Doctor Doom", extra: true,
      foto: { autor: "Super Festivals from Ft. Lauderdale, USA", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Cosplay_of_Doctor_Doom_at_Florida_Supercon_2013_(9359723545).jpg", titel: "Cosplay of Doctor Doom at Florida Supercon 2013 (9359723545).jpg" } },
    { id: "erde-8311", datei: "erde-8311-foto", alt: "Cosplay: Spider-Ham", extra: true,
      foto: { autor: "Bob B. Brown", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:NYCC_2019_Spider-Ham_Cosplayer_(cropped).jpg", titel: "NYCC 2019 Spider-Ham Cosplayer (cropped).jpg" } },
    { id: "erde-1218", datei: "erde-1218-foto", alt: "Comicladen mit Spider-Man im Schaufenster", extra: true,
      foto: { autor: "natematias", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/30875792@N00/238463006", titel: "Comic Book Store, Elizabethtown" } },
    { id: "erde-1610B", datei: "erde-1610B-foto", alt: "Spider-Verse-Cosplays springen gemeinsam", extra: true,
      foto: { autor: "Richie S from Brooklyn, NY, United States", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:New_York_Comic_Con_2016_-_Spider-Verse_(29600257594).jpg", titel: "New York Comic Con 2016 - Spider-Verse (29600257594).jpg" } },
    { id: "erde-65", datei: "erde-65-foto", alt: "Cosplay: Spider-Gwen", extra: true,
      foto: { autor: "Dapper Geek News", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/134712202@N07/19964497141", titel: "Spider Gwen Cosplay" } },
    { id: "erde-10005", datei: "erde-10005-foto", alt: "Cosplay: Deadpool und Wolverine", extra: true,
      foto: { autor: "Igordebraga", lizenz: "CC0", lizenzUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", seite: "https://commons.wikimedia.org/wiki/File:Deadpool_Wolverine_cosplay.jpg", titel: "Deadpool Wolverine cosplay.jpg" } },
    { id: "erde-72124", datei: "erde-72124-foto", alt: "Cosplay: Thor mit Hammer auf der Bühne", extra: true,
      foto: { autor: "Miguel Discart", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:Cosplay_of_Thor_at_Brussels_Comic_Con_2019_(32535143797).jpg", titel: "Cosplay of Thor at Brussels Comic Con 2019 (32535143797).jpg" } },
    { id: "erde-96283", datei: "erde-96283-foto", alt: "Cosplay: Spider-Man auf einer Mauer", extra: true,
      foto: { autor: "Cristian Bortes / bortescristian", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:Madame_Tussauds_London_-_Spider-Man_statue.jpg", titel: "Madame Tussauds London - Spider-Man statue.jpg" } },
    { id: "erde-26320", datei: "erde-26320-foto", alt: "Cosplay: Blade im langen Mantel", extra: true,
      foto: { autor: "GabboT", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:WW_Chicago_2012_-_Blade_(7792012908).jpg", titel: "WW Chicago 2012 - Blade (7792012908).jpg" } },
    { id: "erde-14123", datei: "erde-14123-foto", alt: "Baymax-Figur", extra: true,
      foto: { autor: "Artistosteles", lizenz: "CC BY-SA 4.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/4.0", seite: "https://commons.wikimedia.org/wiki/File:Madrid_Comic_Pop_2021_Baymax_(Disney).jpg", titel: "Madrid Comic Pop 2021 Baymax (Disney).jpg" } },
    { id: "erde-92131", datei: "erde-92131-foto", alt: "Cosplay: Gambit und Jubilee", extra: true,
      foto: { autor: "GabboT", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0", seite: "https://commons.wikimedia.org/wiki/File:C2E2_2015_-_Gambit_%26_Jubilee_cosplays_(16697788243).jpg", titel: "C2E2 2015 - Gambit & Jubilee cosplays (16697788243).jpg" } },
    { id: "erde-1048", datei: "erde-1048-foto", alt: "Cosplay: Spider-Man im Anzug aus dem Spiel", extra: true,
      foto: { autor: "W10002", lizenz: "CC BY-SA 2.0", lizenzUrl: "https://creativecommons.org/licenses/by-sa/2.0/", seite: "https://www.flickr.com/photos/28277470@N05/47503800871", titel: "WonderCon 2019 - PS4 Spider-Man Cosplay" } },
    { id: "erde-13122", datei: "erde-13122-foto", alt: "Riesige Bausteinfigur von Spider-Man", extra: true,
      foto: { autor: "Carter McKendry", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:NYCC_2018_-_Lego_Spider-Man_Cosplayer.jpg", titel: "NYCC 2018 - Lego Spider-Man Cosplayer.jpg" } }
  ]
};

(function () {
  "use strict";
  var W = window.MUDE_WELTBILDER, nachId = {};
  // Hat eine Welt mehrere Bilder („extra: true“ = zusätzliches Foto), bleibt
  // das erste ihr Hauptbild – im Spiegel-Gang und im Info-Fenster.
  W.liste.forEach(function (b, i) {
    b.platz = i;
    if (!nachId[b.id] && !b.extra) { nachId[b.id] = b; }
  });
  // Bild zu einer Welt (Universum-ID wie „erde-616“) oder null
  W.fuer = function (id) { return (id && nachId[id]) || null; };
  W.datei = function (b) { return W.ordner + b.datei + ".webp"; };
  // Kleine Fassung (384 px) für die Glassplitter – lädt viel schneller
  W.klein = function (b) { return W.ordner + "klein/" + b.datei + ".webp"; };
  // n zufällige Weltbilder, bei jedem Besuch andere – für die Glassplitter
  W.zufall = function (n) {
    var a = W.liste.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a.slice(0, n);
  };
  // Kurzer Name für ein Bild: „Erde-65“ aus der ID oder der eingetragene Titel
  W.titel = function (b) {
    if (b.titel) { return b.titel; }
    if (b.id === "universum-31081939") { return "MUDE"; }
    var m = /^erde-(.+)$/.exec(b.id);
    return m ? "Erde-" + m[1] : b.id.replace(/^welt-/, "").replace(/-/g, " ");
  };
})();
