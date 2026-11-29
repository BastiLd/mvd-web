/* ==========================================================================
   Community-Welten von MUDE – an EINER Stelle

   Daraus entsteht im Multiversum die Community-Schublade. Sie ist am Anfang
   leer und klein; jeder Eintrag hier wird dort eine eigene Welt, und die
   Schublade wächst mit (bis zu einer Höchstgröße).

   Neue Community-Welt? Einfach einen Eintrag in „liste“ anhängen:
     name   – Name der Welt (Pflicht), z. B. "Erde-4711"
     titel  – kurzer Untertitel unter dem Namen (optional)
     von    – wer sie sich ausgedacht hat (optional)
     text   – ein paar Sätze, was es dort gibt (optional)
     farbe  – Farbton 0–360 (optional, sonst zufällig, aber immer gleich)

   Beispiel:
     { name: "Erde-4711", titel: "Die Welt der Discord-Bots", von: "Community", text: "Hier regieren Jarvis und Ultron gemeinsam." }
   ========================================================================== */

window.MUDE_COMMUNITY = {
  liste: []
};
