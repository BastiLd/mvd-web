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
  atlas: { gross: "assets/welten/atlas.webp?v=u6", mittel: "assets/welten/atlas-mittel.webp?v=u6", klein: "assets/welten/atlas-klein.webp?v=u6", spalten: 18 },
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
      foto: { autor: "Carter McKendry", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/wiki/File:NYCC_2018_-_Lego_Spider-Man_Cosplayer.jpg", titel: "NYCC 2018 - Lego Spider-Man Cosplayer.jpg" } },
    { id: "erde-6160", datei: "erde-6160-foto", alt: "Cosplay: Spider-Man im schwarz-roten Anzug", extra: true,
      foto: { autor: "RyC - Behind The Lens from San Francisco, United States of America", lizenz: "CC BY 2.0", lizenzUrl: "https://creativecommons.org/licenses/by/2.0", seite: "https://commons.wikimedia.org/w/index.php?curid=41782111", titel: "File:Comikaze 2014 - Ultimate Spider-Man (15733472092).jpg" } },
    // KI-Bilder für Welten ohne freies Foto (02.12.2026, Higgsfield, GPT Image 2.6, Prompts in
    // mude/Higgsfield-Bilder/prompts-welten-2026-12-02.json)
    { id: "delta-38-e", datei: "delta-38-e", alt: "Ein glühender Lavaplanet mit hellen Ringen um einen roten Stern", ki: true },
    { id: "erde-001", datei: "erde-001", alt: "Ein riesiges altes Spinnennetz im All mit einer dunklen Festung aus Knochen in der Mitte", ki: true },
    { id: "erde-10011", datei: "erde-10011", alt: "Ein Planet voller leuchtender rosa und violetter Ranken um einen verfallenen Tempel", ki: true },
    { id: "erde-10071", datei: "erde-10071", alt: "Eine gelöschte Welt, die zu grauem Rauschen und Pixeln zerfällt", ki: true },
    { id: "erde-101001", datei: "erde-101001", alt: "Vier japanische Schauplätze in einem Bild: Neon-Tokio, Schneetempel, Technikturm, Herrenhaus", ki: true },
    { id: "erde-105", datei: "erde-105", alt: "Ein Fantasy-Reich mit Feudalhäusern, Kampfarena und mystischem Thron", ki: true },
    { id: "erde-1081", datei: "erde-1081", alt: "Eine bonbonbunte Gummistadt, deren Häuser sich wie Knete verbiegen", ki: true },
    { id: "erde-11", datei: "erde-11", alt: "Eine ruhige Vorstadtstraße mit Baumhaus und leuchtenden Spinnennetzen am Zaun", ki: true },
    { id: "erde-1100", datei: "erde-1100", alt: "Tafelberge im Südwesten der USA im Sonnenuntergang mit einer Donnervogel-Wolke", ki: true },
    { id: "erde-11052", datei: "erde-11052", alt: "Eine Highschool neben einem Herrenhaus mit versteckten Hangars im Zeichentrickstil", ki: true },
    { id: "erde-1127", datei: "erde-1127", alt: "Zwei Erden prallen in einem Lichtblitz zusammen", ki: true },
    { id: "erde-11326", datei: "erde-11326", alt: "Eine Mutanten-Festungsstadt unter einer riesigen leuchtenden Schutzkuppel", ki: true },
    { id: "erde-1136", datei: "erde-1136", alt: "Eine Stadt der 1940er mit Zeppelinen und einem grün leuchtenden Kometen", ki: true },
    { id: "erde-11429", datei: "erde-11429", alt: "Eine bunte Spielestadt mit lustigen runden Häusern", ki: true },
    { id: "erde-11580", datei: "erde-11580", alt: "Ein verlassenes Labor mit unzähligen leuchtenden kleinen Spinnen", ki: true },
    { id: "erde-11714", datei: "erde-11714", alt: "Eine Theaterbühne mit riesigem Netz-Bühnenbild und Scheinwerfern", ki: true },
    { id: "erde-1189", datei: "erde-1189", alt: "Ein verzauberter Wald an einem See mit Feenlichtern", ki: true },
    { id: "erde-12", datei: "erde-12", alt: "Eine leere graue Stadt mit flackernden Laternen und einer Pfütze, die eine andere Welt spiegelt", ki: true },
    { id: "erde-12041", datei: "erde-12041", alt: "Ein fliegender Stützpunkt über New York und eine Highschool im bunten Zeichentrickstil", ki: true },
    { id: "erde-12101", datei: "erde-12101", alt: "Eine Theaterbühne mit rotem Vorhang, Spotlight und verstreuten Masken", ki: true },
    { id: "erde-12131", datei: "erde-12131", alt: "Eine bunte Kommandozentrale mit Missionsbildschirmen", ki: true },
    { id: "erde-1282", datei: "erde-1282", alt: "Walisische Berge mit Burgruine und einer Wolke in Drachenform", ki: true },
    { id: "erde-1287", datei: "erde-1287", alt: "Fliegende Untertassen über einer brennenden Stadt der Zukunft", ki: true },
    { id: "erde-13", datei: "erde-13", alt: "Ein weiß-blau leuchtender kosmischer Stern über New York", ki: true },
    { id: "erde-13034", datei: "erde-13034", alt: "Eine goldene Stadt, über der eine zweite Erde riesig am Himmel auftaucht", ki: true },
    { id: "erde-13133", datei: "erde-13133", alt: "Ein Weltraumriese in roter Rüstung über einer zerstörten Erde mit zwei Pyramiden", ki: true },
    { id: "erde-13178", datei: "erde-13178", alt: "Ein Spielbrett aus leuchtenden Edelsteinen vor einer Comic-Stadt", ki: true },
    { id: "erde-13393", datei: "erde-13393", alt: "Ein dunkles Zukunfts-Ödland mit Festung und Zeitportalen im Zeichentrickstil der 90er", ki: true },
    { id: "erde-135263", datei: "erde-135263", alt: "Ein Hochhaus mit Rakete auf dem Dach in New York im Zeichentrickstil von 2006", ki: true },
    { id: "erde-13618", datei: "erde-13618", alt: "Ein Herrenhaus in den Südstaaten bei Sonnenuntergang mit Magnolien", ki: true },
    { id: "erde-13625", datei: "erde-13625", alt: "Ein chaotischer, lustiger Kanal-Level mit Pizzakartons und Explosionen", ki: true },
    { id: "erde-14042", datei: "erde-14042", alt: "Leuchtende Scheiben in einer futuristischen Arena in Tokio im Anime-Stil", ki: true },
    { id: "erde-14512", datei: "erde-14512", alt: "Ein Zukunfts-New-York mit japanischen Neonschildern und einem kleinen vierbeinigen Roboter", ki: true },
    { id: "erde-148611", datei: "erde-148611", alt: "Eine amerikanische Kleinstadt bei Nacht mit einem leuchtenden Stern-Mal in den Wolken", ki: true },
    { id: "erde-15866", datei: "erde-15866", alt: "Ein dunkles Teleporter-Labor mit einem Portal zu einer grünen Felsdimension", ki: true },
    { id: "erde-16827", datei: "erde-16827", alt: "Ein dschungelartig überwuchertes New York mit einem heulenden Wolf auf einem Dach", ki: true },
    { id: "erde-16853", datei: "erde-16853", alt: "Ein kosmischer Zerstörer steigt durch die Wolken auf eine Stadt herab", ki: true },
    { id: "erde-17040", datei: "erde-17040", alt: "Eine weiße surreale Klinik und eine bunte Traumwelt mit schwebenden Tafeln", ki: true },
    { id: "erde-17154", datei: "erde-17154", alt: "Eine winzige bunte Stadt mit runden Häusern im niedlichen Stil", ki: true },
    { id: "erde-172", datei: "erde-172", alt: "Verschneite kanadische Wildnis mit Holzhütte und drei Krallenspuren an einem Baum", ki: true },
    { id: "erde-17226", datei: "erde-17226", alt: "Ein Uni-Campus voller Eichhörnchen und Eicheln", ki: true },
    { id: "erde-17372", datei: "erde-17372", alt: "Ein Mutanten-Versteck im Untergrund eines verlassenen Gebäudes", ki: true },
    { id: "erde-17628", datei: "erde-17628", alt: "Ein Raumschiff vor einem bunten Nebel, darunter New York", ki: true },
    { id: "erde-17741", datei: "erde-17741", alt: "Ein futuristischer Trainingsstützpunkt mit drei Hoverboards vor der Skyline von Tokio", ki: true },
    { id: "erde-1812", datei: "erde-1812", alt: "Segelschiffe im Hafen von London im Jahr 1812 bei goldenem Sonnenuntergang", ki: true },
    { id: "erde-19454", datei: "erde-19454", alt: "Ein fremder Dschungelplanet mit dem Lager eines Kriegers", ki: true },
    { id: "erde-19529", datei: "erde-19529", alt: "New York von 1962 bis heute in einem Bild, die Skyline verändert sich von links nach rechts", ki: true },
    { id: "erde-200111", datei: "erde-200111", alt: "Ein dunkles Detektivbüro bei Nacht mit Regen am Fenster und Neonlicht einer Bar", ki: true },
    { id: "erde-20051", datei: "erde-20051", alt: "Ein fröhliches, buntes New York im kindgerechten Comic-Stil", ki: true },
    { id: "erde-2081", datei: "erde-2081", alt: "Eine leere Erde nach einem Atomkrieg mit grün glühenden Kratern", ki: true },
    { id: "erde-20824", datei: "erde-20824", alt: "New Yorker Dächer bei Nacht in kantiger PlayStation-1-Grafik", ki: true },
    { id: "erde-210", datei: "erde-210", alt: "Eine leuchtende Zukunftsstadt mit schwebenden Plattformen und Neon", ki: true },
    { id: "erde-21050", datei: "erde-21050", alt: "Eine Dschungelstadt mit Affen-Soldaten auf den Dächern gegenüber einer Zombie-Horde", ki: true },
    { id: "erde-2109", datei: "erde-2109", alt: "Riesige violette Roboter patrouillieren durch eine zerstörte Stadt bei rotem Sonnenuntergang", ki: true },
    { id: "erde-21205", datei: "erde-21205", alt: "Ein unheimlicher Jahrmarkt in Grün und Violett mit Kobold-Masken", ki: true },
    { id: "erde-21642", datei: "erde-21642", alt: "Eine fröhliche bunte Stadt mit Baumhaus-Hauptquartier für Vorschulkinder", ki: true },
    { id: "erde-21818", datei: "erde-21818", alt: "Ein Retro-Raumschiff mit violett-silbernen Mustern vor einem bunten Nebel", ki: true },
    { id: "erde-2189", datei: "erde-2189", alt: "Das versunkene Königreich Atlantis mit Korallenpalästen und Quallen", ki: true },
    { id: "erde-22145", datei: "erde-22145", alt: "Eine mystische Abtei bei Nacht mit leuchtenden Runenkreisen", ki: true },
    { id: "erde-22191", datei: "erde-22191", alt: "Eine virtuelle Stadt aus leuchtenden Datenströmen in Pink und Türkis", ki: true },
    { id: "erde-2319", datei: "erde-2319", alt: "Ein geheimer Ratssaal mit sechs leeren Stühlen und einer Karte zerfallender Welten", ki: true },
    { id: "erde-23291", datei: "erde-23291", alt: "Eine Neon-Megastadt im Jahr 2100 auf den Ruinen von 2099", ki: true },
    { id: "erde-238", datei: "erde-238", alt: "Ein verdrehtes London mit gewellten Straßen, schiefem Big Ben und zersprungenem Himmel", ki: true },
    { id: "erde-24106", datei: "erde-24106", alt: "Schwebende Spiel-Arenen, verbunden durch leuchtende Pfade", ki: true },
    { id: "erde-26111", datei: "erde-26111", alt: "New York als mittelalterliches Königreich einer Zauberin mit grüner Magie", ki: true },
    { id: "erde-26496", datei: "erde-26496", alt: "Eine Highschool und die Skyline von New York im klaren Zeichentrickstil", ki: true },
    { id: "erde-267", datei: "erde-267", alt: "Eine zerstörte Halle mit umgestürzten Heldenstatuen und einem Zeitschiff darüber", ki: true },
    { id: "erde-27", datei: "erde-27", alt: "Schwebende Autos und Metallteile über einer Stadt unter grünem Polarlicht", ki: true },
    { id: "erde-2772", datei: "erde-2772", alt: "Ein Tempel im Himalaya-Schnee mit leuchtenden orangen Zauberkreisen", ki: true },
    { id: "erde-305", datei: "erde-305", alt: "Paris in der Abenddämmerung mit dem Eiffelturm und einem Ritterbanner auf einem Dach", ki: true },
    { id: "erde-3123", datei: "erde-3123", alt: "Eine Küche in Queens bei Nacht mit Strickstuhl und einer leuchtenden Spinne am Fenster", ki: true },
    { id: "erde-312500", datei: "erde-312500", alt: "Ein New York unter Kriegsrecht mit Drohnen und einer zerrissenen rot-blauen Maske", ki: true },
    { id: "erde-31310", datei: "erde-31310", alt: "Ein Highschool-Flur mit Spinden im sanften Licht", ki: true },
    { id: "erde-31393", datei: "erde-31393", alt: "Eine Zukunftsstadt mit patrouillierenden Riesenrobotern und Suchscheinwerfern", ki: true },
    { id: "erde-3145", datei: "erde-3145", alt: "Ein verstrahltes New York unter gelbem Himmel mit zerstörter Brücke", ki: true },
    { id: "erde-31913", datei: "erde-31913", alt: "Eine Westernstadt im Wilden Westen mit Spinnennetz-Muster im Wüstensonnenuntergang", ki: true },
    { id: "erde-31916", datei: "erde-31916", alt: "Ein Maisfeld in der Abenddämmerung mit einer leuchtenden abgestürzten Kapsel und Militärscheinwerfern", ki: true },
    { id: "erde-32102", datei: "erde-32102", alt: "Die Lower East Side in New York mit Rollschuhbahn und riesigem roten Dinosaurier-Fußabdruck", ki: true },
    { id: "erde-32938", datei: "erde-32938", alt: "Eine afrikanische Hightech-Stadt mit goldenen Türmen bei Sonnenuntergang", ki: true },
    { id: "erde-33734", datei: "erde-33734", alt: "Eine dunkle Stadtstraße mit Neonschildern als 16-Bit-Pixelgrafik", ki: true },
    { id: "erde-33900", datei: "erde-33900", alt: "Ein Feldlager mit Zelten und einem Paket voller Comics bei Sonnenuntergang", ki: true },
    { id: "erde-3488", datei: "erde-3488", alt: "Ein fliegender Flugzeugträger über den Wolken und eine Schild-Form im Eisberg", ki: true },
    { id: "erde-358", datei: "erde-358", alt: "Eine Kampfarena im Anime-Stil bei Nacht mit Neon-Scheinwerfern", ki: true },
    { id: "erde-3588", datei: "erde-3588", alt: "Eine mythische Halle unter Blitzen mit einem Tablett Tacos als lustigem Detail", ki: true },
    { id: "erde-3931", datei: "erde-3931", alt: "Ein New York in ewiger Nacht mit Fledermäusen und roten Neonlichtern", ki: true },
    { id: "erde-4011", datei: "erde-4011", alt: "Ein einsamer See in Kanada mit alter Hütte und einem Grabstein unter einer Kiefer", ki: true },
    { id: "erde-4100", datei: "erde-4100", alt: "Römische Lager mit Adler-Standarten am Hadrianswall", ki: true },
    { id: "erde-415", datei: "erde-415", alt: "Ein Agentur-Stützpunkt der Zukunft mit Energieschilden und Hologrammen", ki: true },
    { id: "erde-42", datei: "erde-42", alt: "Brooklyn bei Nacht in Violett und Grün mit Graffiti und einem einsamen Wasserturm", ki: true },
    { id: "erde-4280", datei: "erde-4280", alt: "Gepanzerte Weltraumriesen schreiten durch die Wolken einer brennenden Erde", ki: true },
    { id: "erde-43166", datei: "erde-43166", alt: "Ein heiliger See im Wald bei Morgengrauen, in den ein blau leuchtender Würfel sinkt", ki: true },
    { id: "erde-44145", datei: "erde-44145", alt: "Ein Konzernturm mit grünen Blitzen und Kobold-Wasserspeiern in stürmischer Nacht", ki: true },
    { id: "erde-45828", datei: "erde-45828", alt: "Eine verzerrte Stadt mit einer Geisterhand aus grünem Rauch am Himmel", ki: true },
    { id: "erde-47281", datei: "erde-47281", alt: "Ein Neon-New-York bei Nacht in Grün und Rot", ki: true },
    { id: "erde-50116", datei: "erde-50116", alt: "Ein dunkles Lagerhaus mit Kisten, rotem Licht und einem Totenkopf an der Wand", ki: true },
    { id: "erde-50701", datei: "erde-50701", alt: "Eine düstere Sci-Fi-Arena voller Trümmer im Spiele-Look von 2005", ki: true },
    { id: "erde-51412", datei: "erde-51412", alt: "Ein verfallener Schulflur mit Kokons und Netzen in flackerndem Licht", ki: true },
    { id: "erde-517", datei: "erde-517", alt: "Eine Arena aus schwebenden Bruchstücken vieler Welten mit leuchtenden Kristallsplittern", ki: true },
    { id: "erde-522", datei: "erde-522", alt: "Weiße Klippen an einer stürmischen englischen Küste mit einer Burg und Löwenbanner", ki: true },
    { id: "erde-523", datei: "erde-523", alt: "Ein Steinkreis im Nebel mit einem silbernen Schwert im Fels", ki: true },
    { id: "erde-5311", datei: "erde-5311", alt: "Ein Märchenkönigreich mit bunten Schlosstürmen und schlafendem Drachen", ki: true },
    { id: "erde-534834", datei: "erde-534834", alt: "Eine sonnige Zeichentrickstadt mit Hightech-Turm in kräftigen Farben", ki: true },
    { id: "erde-555", datei: "erde-555", alt: "Eine Kleinstadt bei Nacht mit einem leuchtend weißen Zeichen am Himmel", ki: true },
    { id: "erde-555326", datei: "erde-555326", alt: "Ein verstecktes Stützpunkt-Versteck in der Arktis, dahinter eine Stadt in Trümmern", ki: true },
    { id: "erde-5555", datei: "erde-5555", alt: "Eine dunkle Megastadt im Jahr 8162 mit Raumschiffen und riesiger Uhr am Himmel", ki: true },
    { id: "erde-5556", datei: "erde-5556", alt: "Ein blau leuchtender Zeittunnel mit alten Londoner Straßen", ki: true },
    { id: "erde-5682", datei: "erde-5682", alt: "Eine mittelalterliche englische Burg im Morgenlicht mit Turnierplatz", ki: true },
    { id: "erde-58460", datei: "erde-58460", alt: "Ein nebliger Sumpf in Louisiana mit Spanischem Moos und einer Hütte auf Stelzen", ki: true },
    { id: "erde-58627", datei: "erde-58627", alt: "Ein verregneter Hafen bei Nacht mit Kanaltunneln und roten Lichtern", ki: true },
    { id: "erde-597", datei: "erde-597", alt: "Ein graues Industrie-Britannien mit Zeppelinen über London im Regen", ki: true },
    { id: "erde-600043", datei: "erde-600043", alt: "Eine Wüstenstraße bei Sonnenuntergang mit Motorrad und Van im Look der 1970er", ki: true },
    { id: "erde-6109", datei: "erde-6109", alt: "Ein fliegender Stützpunkt über einem stürmischen Ozean im Videospiel-Look", ki: true },
    { id: "erde-61311", datei: "erde-61311", alt: "Washington unter einem grün-schwarzen Regime mit Oktopus-Denkmälern im Sturm", ki: true },
    { id: "erde-652975", datei: "erde-652975", alt: "Ein Herrenhaus mit Hangar unter einem Sternenhimmel mit Kometen", ki: true },
    { id: "erde-6606", datei: "erde-6606", alt: "Ein Ritterkönigreich mit Drachen über den Burgtürmen in Gold und Violett", ki: true },
    { id: "erde-665", datei: "erde-665", alt: "Eine schief-lustige Comic-Stadt mit einem selbstgebauten Heldenversteck auf dem Dachboden", ki: true },
    { id: "erde-666", datei: "erde-666", alt: "Eine verfluchte Stadt unter blutrotem Mond mit gotischen Kirchen und Runen", ki: true },
    { id: "erde-691", datei: "erde-691", alt: "Ein ramponiertes Raumschiff über einer zerstörten Erde im 31. Jahrhundert", ki: true },
    { id: "erde-69901", datei: "erde-69901", alt: "Dutzende leuchtende Zeitlinien, die wie Lichtäste von einem Punkt im All ausgehen", ki: true },
    { id: "erde-700029", datei: "erde-700029", alt: "Eine Schule für begabte Jugendliche in einem großen alten Herrenhaus im 90er-Licht", ki: true },
    { id: "erde-70105", datei: "erde-70105", alt: "Ein zerstörtes Gamma-Labor auf einer Militärbasis mit einer leuchtenden Spinne im Glas", ki: true },
    { id: "erde-70237", datei: "erde-70237", alt: "Ein kaltes, kontrolliertes New York im Schnee mit riesigen Bildschirmen", ki: true },
    { id: "erde-71002", datei: "erde-71002", alt: "Eine schwebende Insel mit Portalen und Meteorkristallen im bunten Spielestil", ki: true },
    { id: "erde-71166", datei: "erde-71166", alt: "Ein friedliches Sonnensystem der Zukunft mit einer glänzenden Stadt auf dem Mars", ki: true },
    { id: "erde-712", datei: "erde-712", alt: "Eine strahlende Utopia-Stadt aus weißem Marmor mit goldenen Kuppeln, darüber eine schwebende Festung", ki: true },
    { id: "erde-715", datei: "erde-715", alt: "Eine Zukunftsstadt aus Bronzetürmen und runden Arenen unter roter Sonne", ki: true },
    { id: "erde-721", datei: "erde-721", alt: "Ein vertauschtes Labor der 1960er mit Steinstrukturen und gummiartigen Formen", ki: true },
    { id: "erde-730784", datei: "erde-730784", alt: "Ein Heldenquartier an einem See mit glänzenden Jets im Stil von 1999", ki: true },
    { id: "erde-730911", datei: "erde-730911", alt: "Eine New Yorker Straße der 1970er mit Oldtimern und einem Zeitungsgebäude", ki: true },
    { id: "erde-7355", datei: "erde-7355", alt: "Eine riesige Behördenhalle der 1970er mit Uhren und Monitoren, die zwei Welten zeigen", ki: true },
    { id: "erde-741", datei: "erde-741", alt: "Ein viktorianisches London mit Messing-Luftschiffen und Dampftürmen", ki: true },
    { id: "erde-744", datei: "erde-744", alt: "Ein graues London aus Beton mit riesigen Bildschirmen, die ein einzelnes Auge zeigen", ki: true },
    { id: "erde-751263", datei: "erde-751263", alt: "Eine Gegen-Erde mit Tiermenschen-Städten und Nanotech-Türmen", ki: true },
    { id: "erde-760207", datei: "erde-760207", alt: "Ein nächtliches New York in glatter 3D-Animation von 2003", ki: true },
    { id: "erde-7642", datei: "erde-7642", alt: "Eine kosmische Arena aus schwebenden Stücken vieler verschiedener Comic-Welten", ki: true },
    { id: "erde-7712", datei: "erde-7712", alt: "Eine Rakete kehrt aus dem All zurück, hinter ihr ein kosmischer Sturm mit vier Lichtstrahlen", ki: true },
    { id: "erde-774", datei: "erde-774", alt: "Eine ruhige Wüsten-Forschungsstation mit grün leuchtendem Gamma-Reaktor", ki: true },
    { id: "erde-776", datei: "erde-776", alt: "Ein graues New York mit riesigen Monster-Fußspuren und zerbrochenen Statuen", ki: true },
    { id: "erde-78149", datei: "erde-78149", alt: "Ein Kommandotisch mit holografischer Weltkarte", ki: true },
    { id: "erde-7831", datei: "erde-7831", alt: "Eine Gegen-Erde mit überwucherten Hochhäusern und Tiermenschen-Städten", ki: true },
    { id: "erde-78411", datei: "erde-78411", alt: "Ein Urzeit-Dschungel mit Vulkanen und dem Schatten eines roten Tyrannosaurus", ki: true },
    { id: "erde-788", datei: "erde-788", alt: "Ein Blitz in Hammerform schlägt in eine Klippe in Norwegen, darüber Polarlicht", ki: true },
    { id: "erde-7964", datei: "erde-7964", alt: "Ein Trainingsraum in einem Herrenhaus mit Hologramm-Projektoren im Spiele-Look", ki: true },
    { id: "erde-8009", datei: "erde-8009", alt: "Arenen aus Bronze im 23. Jahrhundert mit grün-goldenen Bannern bei Sonnenuntergang", ki: true },
    { id: "erde-803", datei: "erde-803", alt: "Das New York der 1890er mit Messing-Luftschiffen und einer Spinnenbein-Kutsche", ki: true },
    { id: "erde-8096", datei: "erde-8096", alt: "Ein Herrenhaus mit großem Hangar und ein Turm in New York im Zeichentrickstil", ki: true },
    { id: "erde-8101", datei: "erde-8101", alt: "Eine Dschungelstadt mit Lianen an den Hochhäusern und einer großen Gorilla-Statue", ki: true },
    { id: "erde-818", datei: "erde-818", alt: "Ein goldener Palast in den Wolken, von dem eine Regenbogenbrücke in eine moderne Stadt führt", ki: true },
    { id: "erde-833", datei: "erde-833", alt: "Ein nebliges London bei Nacht mit rotem Doppeldeckerbus und leuchtenden Spinnennetzen", ki: true },
    { id: "erde-8408", datei: "erde-8408", alt: "Ein gemütliches Haus in Queens am Abend mit Kuchen auf dem Küchentisch", ki: true },
    { id: "erde-8545", datei: "erde-8545", alt: "Eine Stadt unter Quarantäne mit Zelten und leuchtenden DNA-Mustern am Himmel", ki: true },
    { id: "erde-8591", datei: "erde-8591", alt: "Eine Stadt, verzaubert in ein Barbarenreich, mit Steinmauern um die Hochhäuser", ki: true },
    { id: "erde-86445", datei: "erde-86445", alt: "Eine sonnige Straße in Queens mit Highschool und Technikturm im Animationsstil", ki: true },
    { id: "erde-88194", datei: "erde-88194", alt: "Eine dunkle Stadt im Zwielicht mit einem schwarzen Obelisken auf einem Platz", ki: true },
    { id: "erde-889", datei: "erde-889", alt: "Eine Schule für begabte Jugendliche in Schwarz-Weiß mit Rasterpunkten wie ein alter Druck", ki: true },
    { id: "erde-89521", datei: "erde-89521", alt: "Ein zugewachsenes New York unter grünem Himmel mit fernem Lagerfeuer", ki: true },
    { id: "erde-9", datei: "erde-9", alt: "Eine seltsame Dimension aus schwebenden Glasscherben und einer Sanduhr am Himmel", ki: true },
    { id: "erde-9047", datei: "erde-9047", alt: "Eine Cartoon-Stadt, in der die Häuser lustige Gesichter haben", ki: true },
    { id: "erde-904913", datei: "erde-904913", alt: "Eine Hightech-Akademie und eine Garagenwerkstatt mit leuchtenden Bauplänen", ki: true },
    { id: "erde-9105", datei: "erde-9105", alt: "New York als altägyptisches Reich mit Pyramiden zwischen Hochhäusern und einer Sphinx im Park", ki: true },
    { id: "erde-91274", datei: "erde-91274", alt: "Eine Militärbasis bei Nacht mit Panzern, Jets und Suchscheinwerfern", ki: true },
    { id: "erde-920", datei: "erde-920", alt: "Rote australische Wüste und eine moderne Stadt im Sonnenaufgang", ki: true },
    { id: "erde-93060", datei: "erde-93060", alt: "Eine verregnete Neon-Großstadt im glänzenden Comic-Stil der 1990er", ki: true },
    { id: "erde-9591", datei: "erde-9591", alt: "Eine verfallende Stadt mit rissigen Denkmälern unter grauem Himmel", ki: true },
    { id: "erde-9602", datei: "erde-9602", alt: "Zwei verschmolzene Städte: gotische Türme wachsen in Art-déco-Hochhäuser, zwei Monde", ki: true },
    { id: "erde-96173", datei: "erde-96173", alt: "Ein mystisches Heiligtum mit Kerzen, Kristallkugeln und Nebelportal im Look der 1970er", ki: true },
    { id: "erde-9904", datei: "erde-9904", alt: "Eine amerikanische Vorstadt der 1950er mit Diner, Raketenautos und fliegender Untertasse", ki: true },
    { id: "erde-9939", datei: "erde-9939", alt: "Eine verwüstete Erde mit schwarzen Stacheln, roten Spalten und dunkler Zitadelle", ki: true },
    { id: "erde-999", datei: "erde-999", alt: "Eine Stadt der Katzen mit Wassertürmen in Katzenform und Wollknäueln aus Spinnennetz", ki: true },
    { id: "erde-9997", datei: "erde-9997", alt: "Ein seltsames New York mit leuchtenden Kristallen auf den Dächern und rosa Nebel", ki: true },
    { id: "erde-TRN1093", datei: "erde-TRN1093", alt: "Eine Londoner Taverne im Jahr 1602, über der eine blaue Zeitanomalie den Himmel aufreißt", ki: true },
    { id: "erde-TRN1446", datei: "erde-TRN1446", alt: "Tokio im Jahr 2099 mit schwebenden Arenen und Zeitrissen", ki: true },
    { id: "erde-TRN1492", datei: "erde-TRN1492", alt: "Ein Filmstudio im Hollywood der 1940er bei Nacht mit violettem Zauberschein", ki: true },
    { id: "erde-TRN765", datei: "erde-TRN765", alt: "Eine schwarze kosmische Armada vor einer bunten Welt mit leuchtenden Steinen am Himmel", ki: true },
    { id: "erde-TRN836", datei: "erde-TRN836", alt: "Eine düstere Stadt bei Nacht mit Kirche und okkulten Zeichen im Nebel", ki: true },
    { id: "welt-aeltere-filme", datei: "welt-aeltere-filme", alt: "Eine Stadt bei Nacht mit einfachen Leuchteffekten wie in einem Billigfilm der 1990er", ki: true },
    { id: "welt-chronicom-zeitlinie-agents-of-s-h-i-e-l-d", datei: "welt-chronicom-zeitlinie-agents-of-s-h-i-e-l-d", alt: "Ein Geheimdienst-Stützpunkt der 1950er mit blinkenden Computern und einer Zeitmaschine", ki: true },
    { id: "welt-fantastic-four-1234", datei: "welt-fantastic-four-1234", alt: "Ein dunkles Hochhauslabor mit vier getrennt leuchtenden Räumen", ki: true },
    { id: "welt-hulk-vs", datei: "welt-hulk-vs", alt: "Ein verschneiter kanadischer Wald und ein brennendes Asgard in zwei Bildhälften", ki: true },
    { id: "welt-hyborisches-zeitalter-conan-der-barbar", datei: "welt-hyborisches-zeitalter-conan-der-barbar", alt: "Eine Barbarenfestung auf einer Klippe mit Zauberturm und Riesenschlange im Sumpf", ki: true },
    { id: "welt-iron-man-rise-of-technovore", datei: "welt-iron-man-rise-of-technovore", alt: "Eine Zukunftsstadt im Anime-Stil, angegriffen von einem schwarzen Techno-Schwarm", ki: true },
    { id: "welt-iron-man-und-seine-fantastischen-freunde", datei: "welt-iron-man-und-seine-fantastischen-freunde", alt: "Eine freundliche Technikwerkstatt in einer bunten Stadt mit runden Häusern", ki: true },
    { id: "welt-marvel-universe-vs-the-punisher", datei: "welt-marvel-universe-vs-the-punisher", alt: "Ein leeres, zugewachsenes New York nach einer Seuche mit verbarrikadiertem Dach", ki: true },
    { id: "welt-mutant-x-tv-serie-2001-2004", datei: "welt-mutant-x-tv-serie-2001-2004", alt: "Ein verstecktes Hightech-Refugium mit Glasgängen und blauem Licht", ki: true },
    { id: "welt-podcasts", datei: "welt-podcasts", alt: "Ein altes Mikrofon im dunklen Studio mit Schallwellen, die eine Skyline bilden", ki: true },
    { id: "welt-spider-man-shattered-dimensions-edge-of-time", datei: "welt-spider-man-shattered-dimensions-edge-of-time", alt: "Ein Bild in vier Stilen: Noir, Neon-Zukunft, Comic und realistisch", ki: true },
    { id: "welt-spider-noir-serie", datei: "welt-spider-noir-serie", alt: "Eine verregnete Straße im New York der 1930er in Schwarz-Weiß mit Oldtimern", ki: true },
    { id: "welt-thor-tales-of-asgard", datei: "welt-thor-tales-of-asgard", alt: "Das junge Asgard: eine goldene Stadt auf einem schwebenden Felsen mit Wikingerschiffen", ki: true },
    { id: "welt-weitere-spiele-ohne-bekannte-nummer", datei: "welt-weitere-spiele-ohne-bekannte-nummer", alt: "Ein digitaler Kartentisch mit leuchtenden Sammelkarten vor einem Schlachtfeld", ki: true },
    { id: "welt-wolverine-variante-gelber-anzug", datei: "welt-wolverine-variante-gelber-anzug", alt: "Eine einsame Bar an einem verschneiten Highway in Kanada mit gelb-blauem Neonschild", ki: true },
    { id: "welt-x-men-the-end", datei: "welt-x-men-the-end", alt: "Ein brennendes Herrenhaus bei Sonnenuntergang unter einer fremden Sternenflotte", ki: true }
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
  // KI-Bilder (ohne Foto-Angabe) sind nur Platzhalter: Hat eine Welt ein anderes Bild (Foto oder Bild aus der
  // Weltenbearbeitung), wird das KI-Bild nicht mehr gezeigt. Es bleibt aber in den Daten.
  // Alte Fotos, die der Nutzer als KI-Bild markiert hat (Weltenbearbeitung, Haken „KI-Bild“): zählen als KI-Platzhalter.
  // KI_FOTOS-BEGIN (automatisch von tools/export-ki-markierungen.py, nicht von Hand ändern)
  var KI_FOTOS = {"erde-10005-foto": 1, "erde-10022": 1, "erde-1048-foto": 1, "erde-121347": 1, "erde-121698": 1, "erde-13122-foto": 1, "erde-1610-foto": 1, "erde-17315": 1, "erde-18878": 1, "erde-199999-foto": 1, "erde-21178": 1, "erde-26320-foto": 1, "erde-29929": 1, "erde-30847": 1, "erde-33489": 1, "erde-38264": 1, "erde-400005": 1, "erde-400083": 1, "erde-4935": 1, "erde-5021": 1, "erde-51778": 1, "erde-51825": 1, "erde-5724": 1, "erde-58470": 1, "erde-58732": 1, "erde-616-foto": 1, "erde-6160-foto": 1, "erde-616B": 1, "erde-617": 1, "erde-625": 1, "erde-6311": 1, "erde-634962": 1, "erde-701306": 1, "erde-7085": 1, "erde-72124-foto": 1, "erde-7484": 1, "erde-7736": 1, "erde-8107": 1, "erde-828-foto": 1, "erde-8311-foto": 1, "erde-8410": 1, "erde-91119": 1, "erde-92131-foto": 1, "erde-928-foto": 1, "erde-928B": 1, "erde-96283-foto": 1, "erde-TRN1089": 1, "erde-TRN1092": 1, "welt-freizeitparks": 1, "welt-mysterio-gewinnt": 1, "welt-x-men-welt-aus-the-marvels": 1};
  // KI_FOTOS-ENDE
  W.istKI = function (b) { return !!b.kb || !!KI_FOTOS[b.datei] || (!b.foto && String(b.datei).indexOf("b/") !== 0); };
  var alleCache = {}, fuerCache = {};
  // Bilder, die in der Weltenbearbeitung bei einem ANDEREN Eintrag liegen, aber genau diese Welt zeigen (Nutzer, 27.12.2026:
  // jede Welt soll ihr Bild haben, das es in der Tabelle schon gibt). Das sind keine Leihbilder: Es ist immer der Film oder das
  // Spiel dieser Welt selbst, nie nur „gleiche Serie“ oder „gleiche Figur“. Gilt für Tabelle UND Karte. Schlüssel = Welt,
  // Wert = Dateien. Bekommt eine Welt in der Weltenbearbeitung ein eigenes Bild, gilt automatisch das eigene.
  var AUCH = {
    "erde-697064": ["b/welt-aeltere-filme-1"],                              // Captain America (1990) – Sammeleintrag „Ältere Filme“
    "erde-94000": ["b/welt-aeltere-filme-2"],                               // The Fantastic Four (1994) – ebenso
    "erde-45561": ["b/erde-1610-1", "b/erde-1610-2"],                       // Ultimate Spider-Man (Spiel, 2005) – liegt bei Erde-1610
    "erde-61122": ["b/erde-13122-3"],                                       // LEGO Marvel's Avengers – liegt bei Erde-13122 (LEGO Marvel)
    "erde-41578": ["b/erde-31393-1"],                                       // alte X-Men-Zeitlinie: Filmplakat „Zukunft ist Vergangenheit“
    // früher ohne Nummer geführt, deshalb liegen die Bilder noch unter dem alten Namen:
    "erde-19119": ["b/welt-film-spider-cop-1", "b/welt-film-spider-cop-2"],
    "erde-66": ["b/welt-film-spider-rex-1", "b/welt-film-spider-rex-2", "b/welt-film-spider-rex-3", "b/welt-film-spider-rex-4"],
    "erde-20023": ["b/welt-film-sun-spider-1", "b/welt-film-sun-spider-2", "b/welt-film-sun-spider-3"],
    "erde-TRN1943": ["b/welt-marvel-1943-rise-of-hydra-1"],
    "erde-41001": ["welt-x-men-the-end"],
    "erde-11080": ["welt-marvel-universe-vs-the-punisher"]
  };
  // Eigene Bilder von MUDE, die es in der Weltenbearbeitung nicht gibt (dort würde sie das Werkzeug beim nächsten Lauf löschen).
  // Die Feldnamen stehen in Anführungszeichen, damit tools/build-welten-atlas.py sie nicht für Plätze im Atlas hält.
  var EIGENE = [
    { "id": "erde-3131M", "datei": "b/eigen-erde-3131M", "ki": true, "quelle": "Eigenes Bild von MUDE, mit KI erstellt (Higgsfield)",
      "alt": "Montrigors Familien-Welt" }
  ];
  window.MUDE_WELTBILDER_MEHR = (window.MUDE_WELTBILDER_MEHR || []).concat(EIGENE);
  // Alle KI-Bilder (Platzhalter und in der Weltenbearbeitung als KI markierte Bilder): nur für den Reiter „KI-Bilder“ in der Multiversum-Tabelle.
  // Sie stehen sonst nirgends auf der Webseite (nicht in 3D-Karte, Spiegelwand, Bildwechsel, Tabelle) – Nutzer, 28.12.2026.
  W.kiListe = function () {
    var a = W.liste.filter(function (b) { return W.istKI(b); });
    (window.MUDE_WELTBILDER_MEHR || []).forEach(function (e) { if (e.kb) { a.push(e); } });
    return a;
  };
  // Alle Bilder einer Welt, in dieser Rangfolge (Nutzer, 19.12.2026):
  //   1. Bilder aus der Weltenbearbeitung (js/welten-bilder-mehr.js, dieselben wie in der Multiversum-Tabelle), Hauptbild zuerst.
  //      Gibt es sie, werden NUR sie gezeigt.
  //   2. Sonst die früher im Internet gesuchten Fotos (mit „foto“, Cosplays usw.).
  //   3. Sonst das KI-Bild (Platzhalter).
  // Die Fotos und KI-Bilder bleiben in den Daten (Bildnachweise), werden aber nicht mehr gezeigt, wenn es etwas Besseres gibt.
  var KI_ERLAUBT = { "universum-31081939": 1, "delta-38-e": 1 };   // eigene MUDE-Welten: ihr Bild ist MUDEs eigene Kunst, kein Platzhalter
  W.alle = function (id) {
    if (alleCache[id]) { return alleCache[id]; }
    var M = window.MUDE_WELTBILDER_MEHR || [];
    var m = M.filter(function (e) { return (e.id === id || e.k === id) && !e.kb; });   // „kb“ = in der Weltenbearbeitung als KI-Bild markiert: nie zeigen
    if (m.length) {
      alleCache[id] = m.filter(function (e) { return e.haupt; }).concat(m.filter(function (e) { return !e.haupt; }));
      return alleCache[id];
    }
    if (AUCH[id]) {
      var auch = AUCH[id].map(function (d) {
        return M.concat(W.liste).filter(function (e) { return e.datei === d; })[0];
      }).filter(Boolean);
      if (auch.length) { alleCache[id] = auch; return auch; }
    }
    var l = W.liste.filter(function (b) { return b.id === id; });
    l.sort(function (a, b) { return (a.extra ? 1 : 0) - (b.extra ? 1 : 0); });
    var fotos = l.filter(function (b) { return !W.istKI(b); });
    // KI-Bilder sind nur Platzhalter und kommen nicht auf die Webseite (Nutzer, 28.12.2026): ohne Foto und ohne Bild aus der Weltenbearbeitung gibt es kein Bild.
    alleCache[id] = fotos.length ? fotos : (KI_ERLAUBT[id] ? l : []);   // Ausnahme: die eigenen MUDE-Welten behalten ihr Bild
    return alleCache[id];
  };
  // Das Bild zu einer Welt (Universum-ID wie „erde-616“) oder null – das beste: nie ein KI-Bild, wenn es ein anderes gibt.
  // „platz“ bleibt der Platz des Hauptbilds im Atlas (der Atlas wird mit dem besten Bild gebaut, tools/build-welten-atlas.py).
  W.fuer = function (id) {
    if (!id) { return null; }
    if (!nachId[id]) {        // Welt ohne Platz im Atlas: nur, wenn ihr Bild oben eingetragen ist
      return AUCH[id] || EIGENE.some(function (e) { return e.id === id; }) ? W.alle(id)[0] || null : null;
    }
    if (fuerCache[id]) { return fuerCache[id]; }
    var haupt = nachId[id], best = W.alle(id)[0];
    if (best && best !== haupt) { best = Object.assign({}, best); best.platz = haupt.platz; }
    fuerCache[id] = best || (KI_ERLAUBT[id] ? haupt : null);   // nie ein KI-Platzhalter
    return fuerCache[id];
  };
  W.datei = function (b) { return W.ordner + b.datei + ".webp" + (String(b.datei).indexOf("b/") === 0 ? "?v=ganz2" : ""); };
  // Kleine Fassung (384 px) für die Glassplitter – lädt viel schneller
  W.klein = function (b) { return W.ordner + "klein/" + b.datei + ".webp" + (String(b.datei).indexOf("b/") === 0 ? "?v=ganz2" : ""); };
  // Mittlere Fassung (768 px, ganzes Bild) für Glassplitter und Bildschirmschoner
  W.mittel = function (b) { return W.ordner + "mittel/" + b.datei + ".webp?v=ganz2"; };
  // Große Querformat-Fassung (16:10, meist 3840 px, mit KI vergrößert, Ränder weitergemalt). Seit 29.12.2026 ersetzt sie das
  // Original nicht mehr, sondern steht als EIGENES Bild gleich hinter ihm (Nutzer: „nur die Originalbilder drinnen lassen, die
  // großen als zweites Bild dazu“). Liste: js/welten-bilder-gross.js (tools/baue-weltbilder-gross.py). null = es gibt keine.
  // „wo“ = links, oben, rechts, unten: wo das Original in der großen Fassung liegt (0 bis 1); „form“ = seine Breite / Höhe.
  W.gross = function (b) {
    var g = (window.MUDE_WELTBILDER_GROSS || {})[b.datei];
    return g ? { src: W.ordner + "gross/" + b.datei + ".webp?v=" + g[0], wo: [g[1] / 1000, g[2] / 1000, g[3] / 1000, g[4] / 1000],
      form: 1.6 * (g[3] - g[1]) / (g[4] - g[2]) } : null;
  };
  // Alle Bilder einer Welt zum Ansehen (Info-Fenster, Schublade, Tabelle aufgeklappt, Großansicht): Original, dahinter seine
  // große Fassung (dieselben Angaben, dazu „neu: true“), dann das nächste Original … W.alle nennt weiter nur die Originale.
  var bilderCache = {};
  W.bilder = function (id) {
    if (!bilderCache[id]) {
      var a = [];
      W.alle(id).forEach(function (b) {
        a.push(b);
        if (W.gross(b)) { a.push(Object.assign({}, b, { neu: true })); }
      });
      bilderCache[id] = a;
    }
    return bilderCache[id];
  };
  // Vorschau der großen Fassung (800 x 500) und das passende Bild fürs Info-Fenster bzw. die kleine Galerie
  W.grossKlein = function (b) { return W.ordner + "gross/klein/" + b.datei + ".webp?v=" + (window.MUDE_WELTBILDER_GROSS || {})[b.datei][0]; };
  W.fenster = function (b) { return b.neu ? W.grossKlein(b) : W.datei(b); };
  W.galerie = function (b) { return b.neu ? W.grossKlein(b) : W.klein(b); };
  // Schildchen oben rechts im Bild (Nutzer, 29.12.2026): alt oder neu, Qualität, KI oder nicht, gefunden.
  // Die Qualität kommt aus der gemessenen Größe der Datei (js/welten-bilder-masse.js), sie ist nie geschätzt.
  W.masse = function (b) {
    var m = (window.MUDE_WELTBILDER_MASSE || {})[b.datei];
    return !m ? null : (b.neu ? (m[2] ? [m[2], m[3]] : null) : [m[0], m[1]]);
  };
  W.stufe = function (m) {
    var g = Math.max(m[0], m[1]);
    return g >= 7680 ? "8K" : g >= 3840 ? "4K" : g >= 2560 ? "2K" : g >= 1920 ? "Full HD" : g >= 1280 ? "HD" : "SD";
  };
  W.schild = function (b) {
    var m = W.masse(b), ki = b.neu || b.ki || W.istKI(b), s = m ? W.stufe(m) : "";
    return { alter: b.neu ? "Neu" : "Alt", stufe: s, pixel: m ? m[0] + " × " + m[1] : "", ki: !!ki, gefunden: !b.neu && !ki,
      satz: b.neu ? "Mit KI vergrößert" : (ki ? "Mit KI gemacht" : "Gefunden, keine KI") };
  };
  // Als HTML; „kurz“ = nur alt/neu, Qualität und KI (für die kleinen Bilder der Galerie, dort steht der Satz darunter)
  W.schildHtml = function (b, kurz) {
    var s = W.schild(b), t = [[s.alter, b.neu ? "neu" : "alt"]];
    if (s.stufe) { t.push([s.stufe, /^[248]K$/.test(s.stufe) ? "scharf" : "stufe"]); }
    if (s.gefunden && !kurz) { t.push(["Gefunden", "gefunden"]); }
    if (s.ki) { t.push(["KI", "ki"]); } else if (!kurz) { t.push(["Keine KI", "echt"]); }
    return '<span class="bild-schild" title="' + s.satz + (s.pixel ? " · " + s.pixel + " Bildpunkte" : "") + '">' + t.map(function (x) {
      return '<span class="bild-schild__teil bild-schild__teil--' + x[1] + '">' + x[0] + "</span>";
    }).join("") + "</span>";
  };
  // Zeile unter dem Bild in der Großansicht: Größe, Herkunft und bei Fotos der Fotograf
  W.zeile = function (b) {
    var s = W.schild(b);
    return [s.pixel, b.neu ? "mit KI vergrößert, Ränder weitergemalt" : (s.ki ? "mit KI gemacht" : "gefunden, keine KI")]
      .concat(b.foto ? ["Foto: " + b.foto.autor + " · " + b.foto.lizenz] : []).filter(Boolean).join(" · ");
  };
  // Lädt das Bild für die Großansicht und ruft zeige(src, gross) auf. Beim Original kommt es sofort (gross = null). Die große
  // Fassung ist schwer: Dauert sie länger als 0,5 s, steht solange ihre Vorschau da; lädt sie gar nicht, bleibt die Vorschau.
  // Rückgabe: Funktion zum Abbrechen (nächstes Bild, zu).
  W.ladeGross = function (b, zeige) {
    var g = b.neu ? W.gross(b) : null, aus = false, warten = 0, pre;
    if (!g) { zeige(W.datei(b), null); return function () {}; }
    pre = new Image();
    warten = window.setTimeout(function () { if (!aus) { zeige(W.grossKlein(b), g); } }, 500);
    pre.onload = function () { window.clearTimeout(warten); if (!aus) { zeige(g.src, g); } };
    pre.onerror = function () { window.clearTimeout(warten); if (!aus) { zeige(W.grossKlein(b), g); } };
    pre.src = g.src;
    return function () { aus = true; window.clearTimeout(warten); pre.onload = pre.onerror = null; pre.src = ""; };
  };
  // n zufällige Weltbilder, bei jedem Besuch andere – für die Glassplitter
  W.zufall = function (n) {
    var gesehen = {}, a = [];
    W.liste.forEach(function (b) { if (!gesehen[b.id]) { gesehen[b.id] = 1; var f = W.fuer(b.id); if (f) { a.push(f); } } });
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
