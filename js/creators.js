/* ==========================================================================
   Die Creator von MUDE – an EINER Stelle

   Daraus entstehen die Creator-Splitter, die auf der Startseite hochfliegen,
   wenn das Logo umkippt (js/cosmos-v3.js), und das Kanalbild auf der Info-Seite.

   Neuer Creator? Einfach einen weiteren Eintrag anhängen:
     name    – Anzeigename
     alias   – Kanalname (optional)
     kanal   – Link zum Kanal
     avatar  – Adresse des Kanalbilds (bei YouTube: Rechtsklick aufs Kanalbild →
               „Bildadresse kopieren“)
     videos  – YouTube-Video-IDs (der Teil hinter „watch?v=“); daraus werden die
               Vorschaubilder geladen

   Sobald hier genug Creator stehen, kann „fuellung“ auf 0 gesetzt werden –
   dann fliegen nur noch Creator-Splitter hoch (statt zusätzlich Comic-Bilder).
   ========================================================================== */

window.MUDE_CREATORS = {
  // Anteil der Splitter ohne Creator (Comic-Bilder, Bilder der Seite): 0 = nur Creator
  fuellung: 0.4,
  liste: [
    {
      name: "MittelKap7",
      alias: "King-_-is_da",
      rolle: "CEO & Gründer",
      kanal: "https://www.youtube.com/@Kingisda",
      avatar: "assets/creators/mittelkap7.jpg",   // 23.12.2026: lokal – yt3.googleusercontent.com antwortet im Browser oft mit 429
      avatarQuelle: "https://yt3.googleusercontent.com/Smf-p2pu69k9js6fhknxjEwFIA8IxHAoutCatnxJABeTPTJ1t5cjUDY-pOwnxIZMrrdvuRgBAA=s240-c-k-c0x00ffffff-no-rj",
      videos: ["4u0s_hmszOw", "oKSeEYqu5d0", "WqqGcPSwAn0", "vcTGPjiMXaE", "s2JcFBAB0fo", "A9KUK1RZAA4", "Bo-7IAhxefw"]
    },
    {
      name: "Basti",
      alias: "LightningDart",
      rolle: "COO · Technik",
      kanal: "https://www.youtube.com/@LightningDart",
      avatar: "assets/creators/basti-lightningdart.jpg",   // lokal, siehe oben
      avatarQuelle: "https://yt3.googleusercontent.com/T2GiSzhbPc80UMSvljs_IEe2fE6wS23jhAXBuRzv0R_NPqcy6CxyfCwIGHPer48sc6u960RJ3yc=s240-c-k-c0x00ffffff-no-rj",
      videos: ["WVrBOyo1rrg", "-OrLuFuf2OE", "ZY09KGJIERg", "cpXOkN6T2OU", "ZWE2Kj5UBV4", "9VpVX9R96tU", "x12fS1WcH_g"]
    }
  ],

  /* Videos ohne Marvel-Bezug (Transformers, Fortnite, Bastis eigene Themen).
     Sie bleiben oben in den Listen, kommen aber nicht in die Glassplitter
     (Wunsch vom 02.12.2026: in den Splittern so gut wie nur Marvel).
     Ausnahme: Von Bastis eigenen Videos darf pro Besuch höchstens EINES
     dabei sein (siehe „ausnahme“). „leer“ = Vorschaubild ist nur schwarz. */
  ohneMarvel: ["4u0s_hmszOw", "s2JcFBAB0fo", "Bo-7IAhxefw",
    "-OrLuFuf2OE", "ZY09KGJIERg", "cpXOkN6T2OU", "ZWE2Kj5UBV4", "9VpVX9R96tU", "x12fS1WcH_g"],
  ausnahme: "Basti",
  leer: ["WVrBOyo1rrg"]
};

/* Videos für die Glassplitter: alle Marvel-Videos aller Creator und dazu
   höchstens ein zufälliges Video von „ausnahme“. Ergebnis: [{ id, creator }] */
window.MUDE_CREATORS.splitterVideos = function () {
  var D = window.MUDE_CREATORS, aus = {}, raus = {}, liste = [], extra = [];
  (D.ohneMarvel || []).forEach(function (id) { aus[id] = true; });
  (D.leer || []).forEach(function (id) { raus[id] = true; });
  D.liste.forEach(function (cr) {
    (cr.videos || []).forEach(function (id) {
      if (raus[id]) { return; }
      if (!aus[id]) { liste.push({ id: id, creator: cr }); }
      else if (cr.name === D.ausnahme) { extra.push({ id: id, creator: cr }); }
    });
  });
  if (extra.length) { liste.push(extra[Math.floor(Math.random() * extra.length)]); }
  return liste;
};
