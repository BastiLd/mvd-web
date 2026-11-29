#!/usr/bin/env node
// Baut alle Szenen-Shader des Screensavers zu EINER Datei: js/screensaver-szenen.js
//
//   node tools/build-screensaver-szenen.mjs
//
// Die Quellen liegen in tools/shader/screensaver/ (je Szene eine .glsl-Datei). Zusammengesetzt
// werden sie mit dem Skill „weltraum-shader“ (scripts/bauen.mjs): der holt die #include-Bausteine,
// streicht Kommentare und prüft auf typische Fehler. Der Skill muss dafür installiert sein
// (Vorgabe: ~/.claude/skills/weltraum-shader, anderer Ort: Umgebungsvariable WELTRAUM_SHADER).
//
// ss-loch, ss-wurmloch und ss-himmel sind die Skill-Szenen rotierendes-loch, wurmloch-kugel und
// sternenhimmel (unverändert kopiert); ss-planet, ss-stern, ss-galaxie und ss-nebel sind für
// diese Seite ausgebaut bzw. neu geschrieben. Die Kristallwand kommt aus js/kristall.shader.js.
//
// Zusätzlich entsteht js/mude-welt.shader.js: nur der Planet (ss-planet), für die echte MUDE-Welt
// oben auf der Community-Seite (js/community-welt.js) – so lädt die Seite nicht alle sieben Szenen.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const SKILL = process.env.WELTRAUM_SHADER || path.join(os.homedir(), ".claude", "skills", "weltraum-shader");
const BAUEN = path.join(SKILL, "scripts", "bauen.mjs");
const QUELLEN = path.join(HIER, "shader", "screensaver");
const ZIEL = path.join(HIER, "..", "js", "screensaver-szenen.js");
const ZIEL_WELT = path.join(HIER, "..", "js", "mude-welt.shader.js");
const SZENEN = ["ss-planet", "ss-stern", "ss-galaxie", "ss-nebel", "ss-himmel", "ss-loch", "ss-wurmloch"];

if (!fs.existsSync(BAUEN)) {
  console.error("Der Skill weltraum-shader wurde nicht gefunden: " + BAUEN);
  process.exit(1);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mude-ss-"));
let aus = "/* Erzeugt von tools/build-screensaver-szenen.mjs (Skill weltraum-shader) – nicht von Hand ändern, neu bauen.\n"
        + "   Quellen: tools/shader/screensaver/*.glsl */\n";
for (const name of SZENEN) {
  const datei = path.join(tmp, name + ".js");
  const meldung = execFileSync(process.execPath, [BAUEN, path.join(QUELLEN, name + ".glsl"), "--name", name, "--aus", datei], { encoding: "utf8" });
  if (meldung.trim()) { console.log(meldung.trim()); }
  const teil = fs.readFileSync(datei, "utf8").replace(/^\/\*[^\n]*\*\/\n/, "").trim() + "\n";
  aus += teil;
  if (name === "ss-planet") {
    fs.writeFileSync(ZIEL_WELT, "/* Erzeugt von tools/build-screensaver-szenen.mjs (Skill weltraum-shader) – nicht von Hand ändern, neu bauen.\n"
      + "   Quelle: tools/shader/screensaver/ss-planet.glsl – der Planet für die MUDE-Welt auf der Community-Seite */\n" + teil);
    console.log("geschrieben: " + path.relative(process.cwd(), ZIEL_WELT));
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(ZIEL, aus);
console.log("geschrieben: " + path.relative(process.cwd(), ZIEL) + " (" + Math.round(aus.length / 1024) + " KB, " + SZENEN.length + " Szenen)");
