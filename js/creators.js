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
      avatar: "https://yt3.googleusercontent.com/Smf-p2pu69k9js6fhknxjEwFIA8IxHAoutCatnxJABeTPTJ1t5cjUDY-pOwnxIZMrrdvuRgBAA=s240-c-k-c0x00ffffff-no-rj",
      videos: ["4u0s_hmszOw", "oKSeEYqu5d0", "WqqGcPSwAn0", "vcTGPjiMXaE", "s2JcFBAB0fo", "A9KUK1RZAA4", "Bo-7IAhxefw"]
    },
    {
      name: "Basti",
      alias: "LightningDart",
      rolle: "COO · Technik",
      kanal: "https://www.youtube.com/@LightningDart",
      avatar: "https://yt3.googleusercontent.com/T2GiSzhbPc80UMSvljs_IEe2fE6wS23jhAXBuRzv0R_NPqcy6CxyfCwIGHPer48sc6u960RJ3yc=s240-c-k-c0x00ffffff-no-rj",
      videos: ["WVrBOyo1rrg", "-OrLuFuf2OE", "ZY09KGJIERg", "cpXOkN6T2OU", "ZWE2Kj5UBV4", "9VpVX9R96tU", "x12fS1WcH_g"]
    }
  ]
};
