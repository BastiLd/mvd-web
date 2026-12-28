/* ==========================================================================
   Bildnachweise (bildnachweise.html)

   Zeigt ALLE Bilder, Bildfolgen und Videos der Webseite, nach Bereichen
   geordnet. Jeder Bereich ist zugeklappt; sein Inhalt wird erst beim
   Aufklappen gebaut, die Vorschaubilder laden erst, wenn sie ins Bild kommen.

   Woher die Liste kommt:
   - Weltbilder, Fotos und KI-Bilder: js/welten-bilder.js (MUDE_WELTBILDER)
     und js/welten-bilder-mehr.js (MUDE_WELTBILDER_MEHR). Neue Bilder dort
     erscheinen hier von selbst. Ob ein Foto/KI-Bild gerade zu sehen ist,
     entscheidet dieselbe Regel wie auf der Webseite (W.alle).
   - Namen der Welten: js/multiversum-daten.js (MUDE_MULTIVERSUM).
   - Kanalbilder und Video-Vorschaubilder der Creator: js/creators.js.
   - Comic-Panels: js/comic-art.js (MVDComicArt.bilder).
   - Alles andere steht unten in FEST. Kommt ein neues Bild auf die Webseite
     (neue Datei in assets/ oder img/), hier eintragen.
   Für unbekannte Herkunft steht nichts da – nie etwas erfinden.
   ========================================================================== */

(function () {
  "use strict";

  var W = window.MUDE_WELTBILDER;
  var M = window.MUDE_WELTBILDER_MEHR || [];
  var D = window.MUDE_MULTIVERSUM;
  var C = window.MUDE_CREATORS;
  var ART = window.MVDComicArt;
  var ziel = document.getElementById("bn-gruppen");
  var inhalt = document.getElementById("bn-inhalt");
  var summe = document.getElementById("bn-summe");
  if (!ziel) { return; }

  /* ------------------------------------------------------------ Hilfen */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c];
    });
  }
  function link(text, url) {
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + "</a>";
  }
  function zahl(n) { return Number(n).toLocaleString("de-DE"); }
  function mehrzahl(n, eins, viele) { return zahl(n) + " " + (n === 1 ? eins : viele); }

  var CC_BY_4 = "https://creativecommons.org/licenses/by/4.0/deed.de";
  var CC_BY_SA_4 = "https://creativecommons.org/licenses/by-sa/4.0/deed.de";
  var HIMMEL = "Himmelsfoto: ESO/S. Brunier, " + link("CC BY 4.0", CC_BY_4);
  var KI_HIGGS = "KI-Bild (Higgsfield)";
  var DOOM = "Eigene Fan-Animation (Blender), nicht von Marvel. Figur: 3D-Modell " +
    link("„Victor von Doom“ von Little Cammie", "https://sketchfab.com/3d-models/victor-von-doom-ad36ba22e3744acdaf4d724b58408a6a") +
    " (Sketchfab, " + link("CC BY 4.0", CC_BY_4) + "), Einzelheiten unten unter „Weitere“";

  // Zeitstempel der Weltbilder (wie in js/welten-bilder.js), damit dieselben Dateien aus dem Speicher kommen
  function weltDatei(b) { return W.datei ? W.datei(b) : "assets/welten/" + b.datei + ".webp"; }
  function weltKlein(b) { return W.klein ? W.klein(b) : weltDatei(b); }

  /* ------------------------------------------------------ Namen der Welten */
  var uni = {};
  if (D) { (D.universen || []).forEach(function (u) { uni[u.id] = u; }); }
  var EIGEN = {
    "universum-31081939": "Erde-31081939 – MUDE Ursprungs-Universum",
    "delta-38-e": "Delta-38 e – MittelKaps MUDE-Planet",
    "welt-weitere-spiele-ohne-bekannte-nummer": "Weitere Spiele ohne bekannte Nummer"
  };
  function uniName(u) {
    var e = u.erde || u.titel || "", n = u.name || "";
    if (/^Erde-/.test(e)) { return n && n !== e ? e + " – " + n : e; }
    return n || e;
  }
  function weltName(id, k, alt) {
    if (EIGEN[id]) { return EIGEN[id]; }
    if (uni[id]) { return uniName(uni[id]); }
    if (k && uni[k]) { return uniName(uni[k]); }
    var m = /^erde-(.+)$/.exec(k || id);
    if (m) { return "Erde-" + m[1] + (alt ? " – " + alt : ""); }
    return alt || String(id).replace(/^welt-/, "").replace(/-/g, " ");
  }
  function sortiert(a, b) { return a.name.localeCompare(b.name, "de", { numeric: true, sensitivity: "base" }); }

  // Quelle aus der Weltenbearbeitung: Text oder Link. Hochgeladene Discord-Anhänge sind keine Quelle.
  function quelleHtml(q) {
    var s = String(q || "").trim();
    if (!s) { return ""; }
    if (/^https?:\/\//i.test(s)) {
      if (/discord(app)?\.(com|net)\//i.test(s)) { return ""; }
      var host = s;
      try { host = new URL(s).hostname.replace(/^www\./, ""); } catch (e) { /* bleibt der Link */ }
      return link(host, s);
    }
    return esc(s);
  }

  /* ------------------------------------------------------------ Bausteine */
  // Ein Eintrag: Vorschaubild (Klick = groß), Name, wo zu sehen, Herkunft, Dateien
  function eintragHtml(e) {
    var bild = e.bild
      ? '<a class="bn-eintrag__bild" href="' + esc(e.gross || e.bild) + '" target="_blank" rel="noopener"' + (e.fremd ? ' referrerpolicy="no-referrer"' : "") + ">" +
        '<img src="' + esc(e.bild) + '" alt="' + esc(e.alt || e.titel) + '" width="96" height="96" loading="lazy" decoding="async"' +
        (e.fremd ? ' referrerpolicy="no-referrer"' : "") + "></a>"
      : '<span class="bn-platzhalter" aria-hidden="true">' + esc(e.platzhalter || "") + "</span>";
    var h = bild + '<div class="bn-eintrag__text"><p class="bn-eintrag__welt">' + esc(e.titel) + "</p>";
    if (e.wo) { h += '<p class="bn-eintrag__wo"><b>Zu sehen:</b> ' + esc(e.wo) + "</p>"; }
    if (e.herkunft) { h += '<p class="bn-eintrag__foto">' + e.herkunft + "</p>"; }
    if (e.zusatz) { h += '<p class="bn-eintrag__titel">' + e.zusatz + "</p>"; }
    if (e.dateien) {
      var d = typeof e.dateien === "string" ? esc(e.dateien) : e.dateien.map(function (p) { return "<code>" + esc(p) + "</code>"; }).join(", ");
      h += '<p class="bn-eintrag__datei">' + d + "</p>";
    }
    return '<li class="bn-eintrag">' + h + "</div></li>";
  }
  function listeHtml(eintraege, extraKlasse) {
    return '<ul class="bn-liste' + (extraKlasse ? " " + extraKlasse : "") + '">' + eintraege.map(eintragHtml).join("") + "</ul>";
  }
  function unter(text) { return '<h4 class="bn-unter">' + esc(text) + "</h4>"; }
  function anzahlDateien(eintraege) {
    return eintraege.reduce(function (s, e) { return s + (e.anzahl || (Array.isArray(e.dateien) ? e.dateien.length : 1)); }, 0);
  }

  /* =========================================== 1.–3. Bilder der Welten (Daten) */
  var WELT_WO = "Zu sehen im Multiversum (Schublade und Info-Fenster der Welt, Spiegelwand), in der Multiversum-Tabelle und in den Glassplittern der Startseite, der Geschichte-Seite und des Bildschirmschoners.";

  // Bilder aus der Weltenbearbeitung, eine Karte pro Welt
  var weltGruppen = [];
  (function () {
    var nach = {};
    M.forEach(function (e) {
      var g = nach[e.id];
      if (!g) { g = nach[e.id] = { id: e.id, name: weltName(e.id, e.k, e.alt), bilder: [] }; weltGruppen.push(g); }
      g.bilder.push(e);
    });
    weltGruppen.forEach(function (g) {
      g.bilder = g.bilder.filter(function (e) { return e.haupt; }).concat(g.bilder.filter(function (e) { return !e.haupt; }));
    });
    weltGruppen.sort(sortiert);
  })();

  function weltKarte(g) {
    var bilder = g.bilder.map(function (e, i) {
      var alt = g.name + (g.bilder.length > 1 ? ", Bild " + (i + 1) : "");
      return '<a href="' + esc(weltDatei(e)) + '" target="_blank" rel="noopener" title="' + esc(alt) + '">' +
        '<img src="' + esc(weltKlein(e)) + '" alt="' + esc(alt) + '" width="72" height="72" loading="lazy" decoding="async"></a>';
    }).join("");
    var quellen = [];
    g.bilder.forEach(function (e, i) {
      var q = quelleHtml(e.quelle);
      if (q) { quellen.push((g.bilder.length > 1 ? "Bild " + (i + 1) + ": " : "") + q); }
    });
    return '<li class="bn-welt"><p class="bn-welt__name">' + esc(g.name) + " <span>(" + mehrzahl(g.bilder.length, "Bild", "Bilder") + ")</span></p>" +
      '<div class="bn-welt__bilder">' + bilder + "</div>" +
      (quellen.length ? '<p class="bn-welt__quelle">Quelle: ' + quellen.join(" · ") + "</p>" : "") + "</li>";
  }

  // Fotos und KI-Bilder aus js/welten-bilder.js – zu sehen oder (durch ein besseres Bild ersetzt) nicht
  var fotos = { an: [], aus: [] }, ki = { an: [], aus: [] };
  if (W && W.liste) {
    W.liste.forEach(function (b) {
      var an = W.alle ? W.alle(b.id).indexOf(b) >= 0 : true;
      var ziel2 = b.foto ? fotos : ki;
      if (!b.foto && W.istKI && !W.istKI(b)) { return; }   // Bild aus der Weltenbearbeitung steht schon oben
      ziel2[an ? "an" : "aus"].push(b);
    });
  }
  function weltEintrag(b) {
    var e = { bild: weltKlein(b), gross: weltDatei(b), alt: b.alt, titel: weltName(b.id, null, "") };
    if (b.foto) {
      var f = b.foto;
      e.herkunft = "Foto: " + esc(f.autor) + " · " + (f.lizenzUrl ? link(f.lizenz, f.lizenzUrl) : esc(f.lizenz)) +
        (f.seite ? " · " + link("Quelle", f.seite) : "");
      if (f.titel) { e.zusatz = "„" + esc(f.titel) + "“"; }
    } else {
      e.herkunft = "KI-Bild (Higgsfield, GPT Image 2.6)";
    }
    return e;
  }
  function weltEintraegeSortiert(l) {
    return l.map(weltEintrag).sort(function (a, b) { return a.titel.localeCompare(b.titel, "de", { numeric: true, sensitivity: "base" }); });
  }

  // MFU-AUS (28.12.2026): Die MFU-App-Seite ist vorübergehend ausgeblendet, ihre Bilder stehen solange nicht in der Liste. Wieder zeigen: false
  var MFU_AUS = true;

  /* ============================================== Creator und YouTube (Daten) */
  var CR_WO = "Info-Seite (Team), Startseite (Team-Übersicht und Glassplitter), Multiversum, Glassplitter der Geschichte-Seite, Bildschirmschoner";
  function youtube() {
    var e = [], gesehen = {};
    ((C && C.liste) || []).forEach(function (cr) {
      if (!cr.avatar) { return; }
      e.push({ bild: cr.avatar, fremd: true, titel: "Kanalbild von " + cr.name, wo: CR_WO,
        herkunft: "Kanalbild des YouTube-Kanals " + (cr.kanal ? link(cr.kanal.replace(/^https?:\/\/(www\.)?youtube\.com\//, ""), cr.kanal) : esc(cr.alias || cr.name)) });
    });
    e.push({ bild: "assets/images/montrigor-avatar.jpg", titel: "Kanalbild von Montrigor", wo: "Multiversum (Creator Montrigor), Geschichte in Design V1 und V2",
      herkunft: "Kanalbild des YouTube-Kanals " + link("@Montrigor", "https://www.youtube.com/@Montrigor"), dateien: ["assets/images/montrigor-avatar.jpg"] });

    function video(id, wo, von) {
      if (gesehen[id]) { gesehen[id].wo.push(wo); return; }
      var v = gesehen[id] = { id: id, wo: [wo], von: von };
      e.push(v);
    }
    // Glassplitter der Startseite und Bildschirmschoner: alle Marvel-Videos der Creator und je eines von Basti (js/creators.js)
    if (C && C.liste) {
      var aus = {}, leer = {};
      (C.ohneMarvel || []).forEach(function (id) { aus[id] = 1; });
      (C.leer || []).forEach(function (id) { leer[id] = 1; });
      C.liste.forEach(function (cr) {
        (cr.videos || []).forEach(function (id) {
          if (leer[id] || (aus[id] && cr.name !== C.ausnahme)) { return; }
          video(id, "Glassplitter der Startseite, Bildschirmschoner", cr.name);
        });
      });
    }
    // Glassplitter der Geschichte-Seite (Liste in js/geschichte-intro.js)
    ["Q3KSUp04o0M", "n6lZZ-EuUpo", "o2QgUnjF-yM", "0WGw6VRx0Es", "qP2ctSUA__0", "0i26aiSp6Vw", "ZY09KGJIERg", "cpXOkN6T2OU", "x12fS1WcH_g"]
      .forEach(function (id) { video(id, "Glassplitter der Geschichte-Seite, Geschichte in Design V1 und V2"); });
    // Videos auf der MFU-App-Seite (mfu-app.html), solange sie zu sehen ist
    (MFU_AUS ? [] : ["V2Di0XLXpDc", "iCBIXbFRVdM", "fgqkEN469o4"]).forEach(function (id) { video(id, "MFU-App-Seite (Videos im Handy)"); });

    return e.map(function (x) {
      if (!x.id) { return x; }
      return { bild: "https://i.ytimg.com/vi/" + x.id + "/mqdefault.jpg", gross: "https://www.youtube.com/watch?v=" + x.id, fremd: true,
        titel: "Video-Vorschaubild" + (x.von ? " (Kanal von " + x.von + ")" : ""), wo: x.wo.join("; "),
        herkunft: "Vorschaubild von YouTube · " + link("Video ansehen", "https://www.youtube.com/watch?v=" + x.id) };
    });
  }

  /* ============================================== Comic-Panels (Daten) */
  var COMIC_NAMEN = {
    kabumm: "„Kabumm!“ – Explosion in der Stadt", portal: "Leuchtendes Portal über der Stadt", auge: "Kosmisches Auge",
    held: "Held auf einem Dach bei Vollmond", zapp: "„Zapp!“ – Blitz über den Dächern", planet: "Rakete über einem Planeten",
    klirr: "„Klirr!“ – zerbrechender Spiegel", welten: "„Ein Spiegel – viele Welten.“", reaktor: "Leuchtender Reaktor",
    kosmos: "Kosmische Gestalt", wusch: "„Wusch!“ – Rakete zwischen Asteroiden", rumms: "„Rumms!“ – Riesenroboter"
  };
  function comics() {
    var l = (ART && ART.bilder && ART.bilder.length) ? ART.bilder : Object.keys(COMIC_NAMEN).map(function (n) { return "assets/comic/comic-" + n + ".webp"; });
    return l.map(function (p) {
      var n = (/comic-([a-z0-9-]+)\.webp/.exec(p) || [])[1] || p;
      return { bild: p, titel: COMIC_NAMEN[n] || ("Comic-Panel „" + n + "“"), wo: "Glassplitter der Startseite und der Geschichte-Seite",
        herkunft: "KI-Bild (Higgsfield, GPT Image 2.6)", dateien: [p] };
    });
  }

  /* ============================================== Alle übrigen Bilder (fest) */
  function folge(ordner, endung, n) { return ordner + "f000." + endung + " bis f" + ("00" + (n - 1)).slice(-3) + "." + endung + " (" + n + " Bilder)"; }
  var LOGO = function (n, titel, datei, lizenz, lizenzUrl) {
    return { bild: "assets/splitter/logo-" + n + ".webp", titel: titel, wo: "Glassplitter der Startseite und der Geschichte-Seite",
      herkunft: "Wikimedia Commons: " + link(datei, "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(datei.replace(/ /g, "_")).replace(/%2C/g, ",")) +
        " (" + (lizenzUrl ? link(lizenz, lizenzUrl) : esc(lizenz)) + "). Die Marke gehört Marvel/Disney.",
      dateien: ["assets/splitter/logo-" + n + ".webp"] };
  };
  var PLANET = function (key, titel) {
    return { bild: "assets/koerper/" + key + ".webp", titel: titel, wo: "Multiversum (Info-Fenster, in jedem Universum gleich)",
      herkunft: "Selbst gerechnet. Sternenhimmel im Hintergrund: " + HIMMEL, dateien: ["assets/koerper/" + key + ".webp"] };
  };
  var SATELLIT = function (key, titel) {
    return { bild: "assets/koerper/" + key + ".webp", titel: titel, wo: "Multiversum (Info-Fenster des Satelliten)",
      herkunft: "Eigene Illustration", dateien: ["assets/koerper/" + key + ".webp"] };
  };

  var FEST = {
    start: [
      { bild: "assets/images/hero-video-poster.jpg", titel: "Titelbild: „Marvel Universe“ im Weltall",
        wo: "Startseite (Titel und Team-Übersicht), Kachel „Die Geschichte“ auf Startseite und Community-Seite, Geschichte-Seite (Kopf und Glassplitter), Vorschaubild beim Teilen aller Seiten",
        herkunft: KI_HIGGS, dateien: ["assets/images/hero-video-poster.jpg"] },
      { bild: "assets/hero/720/f020.avif", titel: "Titel-Zoom in den Nebel (Einzelbilder)", wo: "Startseite, Titel beim Scrollen",
        herkunft: "KI-Video (Higgsfield), in Einzelbilder zerlegt", anzahl: 82,
        dateien: folge("assets/hero/1080/", "avif", 41) + " und " + folge("assets/hero/720/", "avif", 41) },
      { bild: "assets/images/hero-video-poster.jpg", titel: "Titel-Zoom in den Nebel (Video)", wo: "Startseite, nur wenn die Einzelbilder nicht gehen",
        herkunft: "KI-Video (Higgsfield)", dateien: ["assets/videos/hero.mp4"] },
      { bild: "assets/images/karte-kanal.jpg", titel: "Karte „Dein Kanal bleibt deiner“", wo: "Startseite (Karten)", herkunft: KI_HIGGS, dateien: ["assets/images/karte-kanal.jpg"] },
      { bild: "assets/images/karte-community.jpg", titel: "Karte „Die Community-Seite folgt“", wo: "Startseite (Karten)", herkunft: KI_HIGGS, dateien: ["assets/images/karte-community.jpg"] },
      { bild: "assets/images/karte-zusammenarbeit.jpg", titel: "Karte „So läuft die Zusammenarbeit“", wo: "Startseite (Karten)", herkunft: KI_HIGGS, dateien: ["assets/images/karte-zusammenarbeit.jpg"] },
      { bild: "assets/images/karte-vorteile.jpg", titel: "Karte zu den Vorteilen für Creator", wo: "Startseite (Karten)", herkunft: KI_HIGGS, dateien: ["assets/images/karte-vorteile.jpg"] },
      { bild: "assets/images/kachel-multiversum.jpg", titel: "Kachel „Eine Karte ohne Ende“: Galaxien, Sterne und ein Lichtfaden", wo: "Startseite, Community-Seite",
        herkunft: "Selbst erstellt (mit einem Skript gerechnet)", dateien: ["assets/images/kachel-multiversum.jpg"] },
      { bild: "assets/images/karte-community-kachel.jpg", titel: "Kachel „Community“", wo: "Startseite", dateien: ["assets/images/karte-community-kachel.jpg"] }
    ],
    community: [
      { bild: "assets/anflug/f026.webp", gross: "assets/anflug/f052.webp", titel: "Anflug auf die MUDE-Welt (Einzelbilder)", wo: "Community-Seite, beim Scrollen",
        herkunft: "KI-Clip (Higgsfield, Kling 3.0) aus einem Standbild des MUDE-Planeten, in Einzelbilder zerlegt", anzahl: 53,
        dateien: folge("assets/anflug/", "webp", 53) },
      { bild: "assets/images/HAUPT.jpg", titel: "Schild „MUDE Creator Network“ mit den Zeichen der Kanäle", wo: "Community-Seite (Kachel „Für Creator“), Glassplitter der Geschichte-Seite",
        dateien: ["assets/images/HAUPT.jpg"] }
    ],
    geschichte: [
      { bild: "assets/film/doom-poster.avif", titel: "Filmsequenz: Standbild (Doctor Doom vor dem Wurmloch)", wo: "Geschichte-Seite (Filmsequenz)",
        herkunft: DOOM, dateien: ["assets/film/doom-poster.avif", "assets/film/doom-poster-handy.avif"] },
      { bild: "assets/film/doom-poster-handy.avif", titel: "Filmsequenz: Video in vier Größen", wo: "Geschichte-Seite (Filmsequenz)",
        herkunft: DOOM, dateien: ["assets/film/doom-1080.mp4", "assets/film/doom-1440.mp4", "assets/film/doom-2160.mp4", "assets/film/doom-handy.mp4"] },
      { bild: "assets/splitter/strand-1.webp", titel: "Schatten am Strand", wo: "Glassplitter der Startseite und der Geschichte-Seite",
        herkunft: "Ausschnitte aus dem Titelbild der eigenen Startseite in Design V1", dateien: ["assets/splitter/strand-1.webp", "assets/splitter/strand-3.webp"] },
      { bild: "assets/splitter/wueste-1.webp", titel: "Wüste mit Tornado", wo: "Glassplitter der Startseite und der Geschichte-Seite",
        herkunft: "Ausschnitte aus der eigenen Startseite in Design V1", dateien: ["assets/splitter/wueste-1.webp", "assets/splitter/wueste-2.webp"] }
    ],
    multiversum: [
      { bild: "assets/yggdrasil/yggdrasil-1080.webp", titel: "Weltenbaum Yggdrasil (Standbild)", wo: "Multiversum, Einstieg (Yggdrasil-Flug)",
        herkunft: KI_HIGGS, dateien: ["assets/yggdrasil/yggdrasil-1080.webp", "assets/yggdrasil/yggdrasil-4k.webp"] },
      { bild: "assets/yggdrasil/720/f056.webp", titel: "Yggdrasil-Flug (Einzelbilder)", wo: "Multiversum, Einstieg (Handy und schwächere Geräte)",
        herkunft: "KI (Higgsfield), in Einzelbilder zerlegt", anzahl: 113, dateien: folge("assets/yggdrasil/720/", "webp", 113) },
      { bild: "assets/yggdrasil/720/f000.webp", titel: "Yggdrasil-Flug (Video)", wo: "Multiversum, Einstieg",
        herkunft: "KI (Higgsfield)", dateien: ["assets/yggdrasil/flug-1080.mp4", "assets/yggdrasil/flug-4k.mp4"] }
    ],
    koerper: [
      PLANET("sonne", "Sonne"), PLANET("merkur", "Merkur"), PLANET("venus", "Venus"), PLANET("erde", "Erde"), PLANET("mond", "Mond"),
      PLANET("mars", "Mars"), PLANET("jupiter", "Jupiter"), PLANET("saturn", "Saturn"), PLANET("uranus", "Uranus"), PLANET("neptun", "Neptun"),
      SATELLIT("trophaee", "Platin-Trophäe (Satellit von MittelKap7)"), SATELLIT("jarvis", "Jarvis (Satellit von Basti)"), SATELLIT("ultron", "Ultron (Satellit von Basti)")
    ],
    mfu: [
      { bild: "img/mfu-logo.webp", titel: "Logo der MFU-App (Marvel Fan Universe)", wo: "MFU-App-Seite",
        herkunft: "Aus einer Vorlage des Inhabers der MFU-App zugeschnitten", dateien: ["img/mfu-logo.webp", "img/mfu-logo.png"] },
      { bild: "img/mfu-app-screen.webp", titel: "Bildschirm der MFU-App im Handy", wo: "MFU-App-Seite",
        herkunft: "Aus einer Vorlage des Inhabers der MFU-App zugeschnitten", dateien: ["img/mfu-app-screen.webp", "img/mfu-app-screen.jpg"] },
      { bild: "assets/images/mfu-projekt-app-normal.webp", titel: "Bild „Zusammen sind sie stärker“ (normale Version, blau)", wo: "MFU-App-Seite",
        herkunft: "Selbst zusammengestellt aus dem Titelbild der Startseite und dem Logo der MFU-App",
        dateien: ["assets/images/mfu-projekt-app-normal.webp", "assets/images/mfu-projekt-app-normal.jpg"] },
      { bild: "assets/images/mfu-projekt-app.webp", titel: "Bild „Zusammen sind sie stärker“ (Doomsday-Version, grün)", wo: "MFU-App-Seite im Doomsday-Design",
        herkunft: "Selbst zusammengestellt aus dem Titelbild der Startseite und dem Logo der MFU-App",
        dateien: ["assets/images/mfu-projekt-app.webp", "assets/images/mfu-projekt-app.jpg"] }
    ],
    logos: [
      LOGO(1, "Captain Marvel (Logo)", "Captain Marvel Logo Black.svg", "Public domain"),
      LOGO(2, "Marvel Cinematic Universe (Logo)", "Marvel Cinematic Universe logo.png", "Public domain"),
      LOGO(3, "Marvel Games (Logo)", "Marvel Games logo.png", "Public domain"),
      LOGO(4, "Marvel (Logo, rot)", "Marvel Logo.svg", "Public domain"),
      LOGO(5, "Marvel Television (Logo)", "Marvel Television 2024 logo.svg", "Public domain"),
      LOGO(6, "Marvel (Logo, blau)", "Marvel logo (2000–2012).svg", "Public domain"),
      LOGO(7, "Marvel Studios (Logo)", "Marvel logo 2019.png", "CC BY-SA 4.0", CC_BY_SA_4),
      LOGO(8, "Ms. Marvel (Logo)", "Ms Marvel Logo.svg", "CC BY-SA 4.0", CC_BY_SA_4)
    ],
    himmel: [
      { bild: "assets/himmel/milchstrasse-512-pz.jpg", titel: "Milchstraße als Himmel rundherum, kleine Fassung (6 Seiten, je 512 px)",
        wo: "Geschichte-Seite (Schwarzes Loch), Bildschirmschoner", herkunft: HIMMEL,
        dateien: ["px", "nx", "py", "ny", "pz", "nz"].map(function (s) { return "assets/himmel/milchstrasse-512-" + s + ".jpg"; }) },
      { bild: "assets/himmel/milchstrasse-1024-pz.jpg", titel: "Milchstraße als Himmel rundherum, große Fassung (6 Seiten, je 1024 px)",
        wo: "Geschichte-Seite (Schwarzes Loch), Bildschirmschoner", herkunft: HIMMEL,
        dateien: ["px", "nx", "py", "ny", "pz", "nz"].map(function (s) { return "assets/himmel/milchstrasse-1024-" + s + ".jpg"; }) }
    ],
    icons: [
      { bild: "assets/favicon.svg", titel: "MUDE-Zeichen im Browser-Tab", wo: "alle Seiten", dateien: ["assets/favicon.svg"] },
      { bild: "assets/icons/icon-180-apple.png", titel: "App-Zeichen für iPhone und iPad", wo: "beim Ablegen der Seite auf dem Startbildschirm", dateien: ["assets/icons/icon-180-apple.png"] },
      { bild: "assets/icons/icon-192.png", titel: "App-Zeichen, klein", wo: "beim Installieren der Seite als App", dateien: ["assets/icons/icon-192.png"] },
      { bild: "assets/icons/icon-512.png", titel: "App-Zeichen, groß", wo: "beim Installieren der Seite als App", dateien: ["assets/icons/icon-512.png"] },
      { bild: "assets/icons/icon-maskable-512.png", titel: "App-Zeichen mit Rand (für runde Symbole)", wo: "beim Installieren der Seite als App", dateien: ["assets/icons/icon-maskable-512.png"] }
    ],
    alt: [
      { bild: "assets/images/header-beach.jpg", titel: "Strand mit fünf Schatten", wo: "Startseite in Design V1",
        herkunft: "KI-Bild (ChatGPT)", dateien: ["assets/images/header-beach.jpg"] },
      { bild: "assets/images/middle-night.jpg", titel: "Sternenhimmel hinter dem Text", wo: "Design V1", dateien: ["assets/images/middle-night.jpg"] },
      { titel: "Sammelbild aller Weltbilder (Atlas) in drei Größen", platzhalter: "Sammelbild der Weltbilder",
        wo: "Spiegel-Gang (ältere Ansicht des Multiversums)", herkunft: "Zusammengesetzt aus den Weltbildern oben",
        dateien: ["assets/welten/atlas.webp", "assets/welten/atlas-mittel.webp", "assets/welten/atlas-klein.webp"] }
    ]
  };

  /* ================================================================ Bereiche */
  var YT = youtube(), COMICS = comics();
  var GRUPPEN = [
    { id: "weltbilder", titel: "Weltbilder aus der Weltenbearbeitung",
      zahl: function () { return { n: M.length, text: mehrzahl(M.length, "Bild", "Bilder") + " · " + mehrzahl(weltGruppen.length, "Welt", "Welten") }; },
      bauen: function () {
        return '<p class="bn-gruppe__text">Bilder der Welten aus der MUDE-Weltenbearbeitung, vom Team zusammengestellt. ' + WELT_WO +
          " Die Rechte an Figuren, Plakaten, Covern und Szenenbildern liegen bei Marvel/Disney und den jeweiligen Studios. Steht eine Quelle fest, ist sie genannt. " +
          "Klickt man ein Bild im Multiversum oder in der Tabelle groß an, erscheint bei den meisten eine Fassung im Querformat: Dafür wurde das Bild mit KI (Higgsfield) vergrößert, und die Ränder wurden mit KI weitergemalt.</p>" +
          '<ul class="bn-welten">' + weltGruppen.map(weltKarte).join("") + "</ul>";
      } },
    { id: "fotos", titel: "Fotos mit freier Lizenz",
      zahl: function () { var n = fotos.an.length + fotos.aus.length; return { n: n, text: mehrzahl(n, "Foto", "Fotos") + " · " + zahl(fotos.an.length) + " zu sehen" }; },
      bauen: function () {
        return '<p class="bn-gruppe__text">Echte Fotos (Cosplays, Figuren, Orte) von Wikimedia Commons und Flickr, gefunden über Openverse, unter freien Lizenzen: gemeinfrei, CC0, CC BY oder CC BY-SA. ' +
          "Zu jedem Foto stehen der Fotograf, die Lizenz und ein Link zur Quelle. Die Bilder wurden quadratisch zugeschnitten und verkleinert. " +
          "Hat eine Welt ein Bild aus der Weltenbearbeitung, wird dort nur dieses gezeigt.</p>" +
          unter("Auf der Webseite zu sehen (" + zahl(fotos.an.length) + ")") + listeHtml(weltEintraegeSortiert(fotos.an)) +
          (fotos.aus.length ? unter("Zurzeit nicht zu sehen, durch ein Bild aus der Weltenbearbeitung ersetzt (" + zahl(fotos.aus.length) + ")") + listeHtml(weltEintraegeSortiert(fotos.aus)) : "");
      } },
    { id: "ki", titel: "KI-Bilder der Welten",
      zahl: function () { var n = ki.an.length + ki.aus.length; return { n: n, text: mehrzahl(n, "Bild", "Bilder") + " · " + zahl(ki.an.length) + " zu sehen" }; },
      bauen: function () {
        return '<p class="bn-gruppe__text">Mit KI gemacht (Higgsfield, Modell GPT Image 2.6). Sie zeigen, wie es in einer Welt aussehen könnte, bewusst ohne echte Figuren. ' +
          "Im Multiversum steht unter jedem dieser Bilder „KI-Bild“. Gezeigt werden sie nur bei Welten, die kein anderes Bild haben.</p>" +
          unter("Auf der Webseite zu sehen (" + zahl(ki.an.length) + ")") + listeHtml(weltEintraegeSortiert(ki.an), "bn-liste--ki") +
          (ki.aus.length ? unter("Zurzeit nicht zu sehen, durch ein anderes Bild ersetzt (" + zahl(ki.aus.length) + ")") + listeHtml(weltEintraegeSortiert(ki.aus), "bn-liste--ki") : "");
      } },
    { id: "start", titel: "Startseite", fest: FEST.start, text: "Titelbild, Titel-Zoom, die Karten und die Kacheln, die zu anderen Seiten führen." },
    { id: "community", titel: "Community-Seite", fest: FEST.community, text: "Der Anflug auf die MUDE-Welt und die Kachel zur Creator-Seite. Die Kacheln „Die Geschichte“ und „Eine Karte ohne Ende“ stehen unter „Startseite“." },
    { id: "geschichte", titel: "Geschichte-Seite", fest: FEST.geschichte, text: "Die Filmsequenz und die Bilder aus Design V1 in den Glassplittern. Titelbild, Kanalbilder, Logos, Comic-Panels und Weltbilder der Glassplitter stehen in ihren eigenen Bereichen." },
    { id: "multiversum", titel: "Multiversum: Yggdrasil-Flug", fest: FEST.multiversum, text: "Der Flug zum Weltenbaum beim Einstieg ins Multiversum." },
    { id: "koerper", titel: "Sonne, Planeten und Mond im Multiversum", fest: FEST.koerper, text: "Standardbilder, die in jedem Universum gleich aussehen, dazu die Satelliten der Creator." },
    { id: "mfu", titel: "MFU-App-Seite", fest: FEST.mfu, text: "Die Video-Vorschaubilder der Seite stehen unter „Kanalbilder und Video-Vorschaubilder“." },
    { id: "logos", titel: "Marvel-Logos in den Glassplittern", fest: FEST.logos, text: "Freie Marvel-Logos von Wikimedia Commons. Die Marken gehören Marvel/Disney." },
    { id: "comic", titel: "Comic-Panels in den Glassplittern", fest: COMICS, text: "Mit KI gemachte Comic-Bilder (Higgsfield, GPT Image 2.6)." },
    { id: "himmel", titel: "Himmelsfoto (Milchstraße)", fest: FEST.himmel, text: "Echtes Foto der Milchstraße, auch im Hintergrund der Standardbilder von Sonne, Planeten und Mond und im Wurmloch der Filmsequenz: ESO/S. Brunier, " + link("CC BY 4.0", CC_BY_4) + "." },
    { id: "youtube", titel: "Kanalbilder und Video-Vorschaubilder (YouTube)", fest: YT, text: "Kanalbilder und Vorschaubilder aus den YouTube-Kanälen der Beteiligten. Sie kommen direkt von YouTube und werden erst beim Aufklappen geladen." },
    { id: "icons", titel: "Zeichen der Webseite (Icons)", fest: FEST.icons, text: "Das MUDE-Zeichen in verschiedenen Größen." },
    { id: "alt", titel: "Ältere Designs (V1 und V2) und Spiegel-Gang", fest: FEST.alt, text: "Bilder der älteren Fassungen der Webseite, die unten im Fuß unter „Design V1“ und „Design V2“ verlinkt sind. Design V2 nutzt sonst dieselben Bilder wie die Startseite." }
  ];

  if (MFU_AUS) { GRUPPEN = GRUPPEN.filter(function (g) { return g.id !== "mfu"; }); }

  GRUPPEN.forEach(function (g) {
    if (!g.fest) { return; }
    var l = g.fest;
    g.zahl = function () {
      var dateien = anzahlDateien(l);
      return { n: l.length, text: mehrzahl(l.length, "Eintrag", "Einträge") + (dateien !== l.length ? " · " + mehrzahl(dateien, "Datei", "Dateien") : "") };
    };
    g.bauen = function () { return (g.text ? '<p class="bn-gruppe__text">' + g.text + "</p>" : "") + listeHtml(l); };
  });

  /* ------------------------------------------------------------- Aufbau */
  var gesamtEintraege = 0, gesamtDateien = 0;
  var navHtml = "";
  GRUPPEN.forEach(function (g) {
    var z = g.zahl();
    g.n = z.n;
    gesamtEintraege += z.n;
    gesamtDateien += g.fest ? anzahlDateien(g.fest) : z.n;
    var det = document.createElement("details");
    det.className = "bn-gruppe";
    det.id = "bn-" + g.id;
    det.innerHTML = '<summary><h3 class="bn-gruppe__titel">' + esc(g.titel) + '</h3><span class="bn-gruppe__zahl">' + esc(z.text) +
      '</span><span class="bn-gruppe__pfeil" aria-hidden="true"></span></summary><div class="bn-gruppe__inhalt"></div>';
    det.addEventListener("toggle", function () {
      if (det.open && !det.dataset.gebaut) {
        det.dataset.gebaut = "1";
        det.querySelector(".bn-gruppe__inhalt").innerHTML = g.bauen();
      }
    });
    ziel.appendChild(det);
    navHtml += '<a href="#bn-' + g.id + '"><span>' + esc(g.titel) + "</span><span>" + zahl(z.n) + "</span></a>";
  });
  if (inhalt) { inhalt.innerHTML = navHtml; }
  if (summe) { summe.textContent = zahl(gesamtDateien) + " Bilder und Videos in " + GRUPPEN.length + " Bereichen"; }

  // Sprung aus der Übersicht oder über die Adresse (#bn-…): Bereich aufklappen
  function oeffneAusAdresse() {
    var id = decodeURIComponent((location.hash || "").slice(1));
    var el = id && document.getElementById(id);
    if (el && el.classList.contains("bn-gruppe")) {
      el.open = true;
      el.scrollIntoView({ block: "start" });
    }
  }
  if (inhalt) {
    inhalt.addEventListener("click", function (ev) {
      var a = ev.target.closest ? ev.target.closest("a") : null;
      if (!a) { return; }
      var el = document.getElementById(a.getAttribute("href").slice(1));
      if (el) { el.open = true; }
    });
  }
  window.addEventListener("hashchange", oeffneAusAdresse);
  oeffneAusAdresse();

  function alle(auf) {
    Array.prototype.forEach.call(ziel.querySelectorAll(".bn-gruppe"), function (d) { d.open = auf; });
  }
  var auf = document.getElementById("bn-alle-auf"), zu = document.getElementById("bn-alle-zu");
  if (auf) { auf.addEventListener("click", function () { alle(true); }); }
  if (zu) { zu.addEventListener("click", function () { alle(false); }); }
})();
