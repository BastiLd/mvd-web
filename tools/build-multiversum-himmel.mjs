#!/usr/bin/env node
// Baut den Weltraum-Hintergrund des Multiversums (Karte und Schubladen): js/mv-kosmos.shader.js
//
//   node tools/build-multiversum-himmel.mjs
//
// Quelle: tools/shader/multiversum/mv-kosmos.glsl. Zusammengesetzt wird sie mit dem Skill
// „weltraum-shader“ (scripts/bauen.mjs): der holt die #include-Bausteine, streicht Kommentare
// und prüft auf typische Fehler. Der Skill muss dafür installiert sein (Vorgabe:
// ~/.claude/skills/weltraum-shader, anderer Ort: Umgebungsvariable WELTRAUM_SHADER).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const SKILL = process.env.WELTRAUM_SHADER || path.join(os.homedir(), ".claude", "skills", "weltraum-shader");
const BAUEN = path.join(SKILL, "scripts", "bauen.mjs");
const QUELLE = path.join(HIER, "shader", "multiversum", "mv-kosmos.glsl");
const ZIEL = path.join(HIER, "..", "js", "mv-kosmos.shader.js");

if (!fs.existsSync(BAUEN)) {
  console.error("Der Skill weltraum-shader wurde nicht gefunden: " + BAUEN);
  process.exit(1);
}
const meldung = execFileSync(process.execPath, [BAUEN, QUELLE, "--name", "mv-kosmos", "--aus", ZIEL], { encoding: "utf8" });
if (meldung.trim()) { console.log(meldung.trim()); }
const text = fs.readFileSync(ZIEL, "utf8").replace(/^\/\*[^\n]*\*\/\n/, "");
fs.writeFileSync(ZIEL, "/* Erzeugt von tools/build-multiversum-himmel.mjs (Skill weltraum-shader) – nicht von Hand ändern, neu bauen.\n"
  + "   Quelle: tools/shader/multiversum/mv-kosmos.glsl – der Weltraum hinter der Multiversum-Karte */\n" + text);
console.log("geschrieben: " + path.relative(process.cwd(), ZIEL));
