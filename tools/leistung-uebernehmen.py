# -*- coding: utf-8 -*-
"""Schreibt den „Standard für alle Besucher“ der Leistungs-Zentrale fest ins Projekt.

Normalerweise veröffentlicht das Dashboard (leistung-zentrale-….html, Reiter „Einstellungen“) selbst:
Es schreibt config/leistung-standard.json auf GitHub, jede Seite holt die Datei und übernimmt Änderungen sofort.
Dieses Werkzeug ist der Weg von der Kommandozeile und hält den fest eingebauten Rückfall (Block SITE in
js/leistung.js, gilt nur, solange die Datei nicht erreichbar ist) im Gleichschritt mit der Datei.

Der Text hat die Form

  { "stand": 1796747219027, "global": { "dpr": 2 }, "gruppen": { "handy": { "dichte": 0.4 } }, "seiten": {} }

„stand“ ist der Zeitpunkt der letzten Änderung in Millisekunden; der NEUERE Stand gewinnt (fehlt er, gilt „jetzt“).
Das Werkzeug prüft ihn (nur bekannte Einstellungen und Gruppen, passende Werte), schreibt config/leistung-standard.json
und ersetzt den Block zwischen  /* SITE-EINSTELLUNGEN:START */  und  /* SITE-EINSTELLUNGEN:ENDE */  in js/leistung.js.

Aufruf (im Ordner „MVD Web“):
  python tools/leistung-uebernehmen.py entwurf.json   (Entwurf prüfen und eintragen: Datei UND Block)
  python tools/leistung-uebernehmen.py -              (liest von der Standardeingabe)
  python tools/leistung-uebernehmen.py --leer         (setzt alles zurück: nur die Werkseinstellungen)
  python tools/leistung-uebernehmen.py --abgleichen   (übernimmt die vom Dashboard veröffentlichte Datei in den Block;
                                                       nach „git pull“, wenn das Dashboard veröffentlicht hat)
"""
import json
import os
import re
import sys
import time

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
JS = os.path.join(WURZEL, "js", "leistung.js")
DATEI = os.path.join(WURZEL, "config", "leistung-standard.json")
GRUPPEN = {"handy", "tablet", "schwach", "pc", "stark"}


def felder(text):
    """Liest die erlaubten Einstellungen samt Art und Wertebereich aus dem FELDER-Block von leistung.js."""
    block = text[text.index("var FELDER = ["):text.index("var BASIS")]
    erg = {}
    for m in re.finditer(r'\{\s*k:\s*"(\w+)",[^}]*?typ:\s*"(zahl|wahl|schalter)"([^}]*)\}', block, re.S):
        k, typ = m.group(1), m.group(2)
        info = {"typ": typ}
        if typ == "zahl":
            lo = re.search(r"min:\s*([\d.]+)", m.group(0))
            hi = re.search(r"max:\s*([\d.]+)", m.group(0))
            info["min"] = float(lo.group(1)) if lo else None
            info["max"] = float(hi.group(1)) if hi else None
        if typ == "wahl":
            opt = re.search(r"optionen:\s*\[([^\]]*)\]", m.group(0))
            info["optionen"] = re.findall(r'"([^"]+)"', opt.group(1)) if opt else []
        erg[k] = info
    return erg


def pruefen(daten, erlaubt):
    if not isinstance(daten, dict):
        raise SystemExit("Der Entwurf muss ein Objekt mit global, gruppen und seiten sein.")
    for k in daten:
        if k not in ("stand", "global", "gruppen", "seiten"):
            raise SystemExit("Unbekannter Schlüssel auf oberster Ebene: " + k)
    if "stand" in daten and (isinstance(daten["stand"], bool) or not isinstance(daten["stand"], (int, float)) or daten["stand"] < 0):
        raise SystemExit("stand muss eine Zahl (Millisekunden) sein")

    def werte(o, wo):
        if not isinstance(o, dict):
            raise SystemExit(wo + ": muss ein Objekt sein")
        for k, v in o.items():
            if k not in erlaubt:
                raise SystemExit(wo + ": unbekannte Einstellung „" + k + "“ (erlaubt: " + ", ".join(sorted(erlaubt)) + ")")
            f = erlaubt[k]
            if f["typ"] == "zahl":
                if isinstance(v, bool) or not isinstance(v, (int, float)):
                    raise SystemExit(wo + ": " + k + " muss eine Zahl sein")
                if f["min"] is not None and v < f["min"] and v != 0:
                    raise SystemExit(wo + ": " + k + " = " + str(v) + " ist kleiner als " + str(f["min"]))
                if f["max"] is not None and v > f["max"]:
                    raise SystemExit(wo + ": " + k + " = " + str(v) + " ist größer als " + str(f["max"]))
            elif f["typ"] == "schalter":
                if not isinstance(v, bool):
                    raise SystemExit(wo + ": " + k + " muss true oder false sein")
            elif f["typ"] == "wahl":
                if v not in f["optionen"]:
                    raise SystemExit(wo + ": " + k + " muss eines von " + ", ".join(f["optionen"]) + " sein")

    werte(daten.get("global", {}), "global")
    for g, o in (daten.get("gruppen") or {}).items():
        if g not in GRUPPEN:
            raise SystemExit("gruppen: unbekannte Gruppe „" + g + "“ (erlaubt: " + ", ".join(sorted(GRUPPEN)) + ")")
        werte(o, "gruppen." + g)
    for s, o in (daten.get("seiten") or {}).items():
        werte(o, "seiten." + s)


def lesen(pfad):
    with open(pfad, encoding="utf-8-sig") as f:
        return json.load(f)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    with open(JS, encoding="utf-8", newline="") as f:
        text = f.read()
    arg = sys.argv[1]
    if arg == "--leer":
        daten = {"global": {}, "gruppen": {}, "seiten": {}}
    elif arg == "--abgleichen":
        if not os.path.exists(DATEI):
            raise SystemExit("config/leistung-standard.json gibt es noch nicht – nichts abzugleichen.")
        daten = lesen(DATEI)
    elif arg == "-":
        daten = json.load(sys.stdin)
    else:
        daten = lesen(arg)
    pruefen(daten, felder(text))
    stand = int(daten["stand"]) if daten.get("stand") else int(time.time() * 1000)
    sauber = {"stand": stand, "global": daten.get("global") or {}, "gruppen": daten.get("gruppen") or {}, "seiten": daten.get("seiten") or {}}

    # 1. der fest eingebaute Rückfall in js/leistung.js
    zeile = json.dumps(sauber, ensure_ascii=False, indent=2).replace("\n", "\n  ")
    neu = "/* SITE-EINSTELLUNGEN:START */\n  var SITE = " + zeile + ";\n  /* SITE-EINSTELLUNGEN:ENDE */"
    ende = "\r\n" if "\r\n" in text else "\n"
    neu = neu.replace("\n", ende)
    ergebnis, n = re.subn(r"/\* SITE-EINSTELLUNGEN:START \*/.*?/\* SITE-EINSTELLUNGEN:ENDE \*/", lambda m: neu, text, count=1, flags=re.S)
    if n != 1:
        raise SystemExit("Die Markierungen SITE-EINSTELLUNGEN:START/ENDE fehlen in js/leistung.js")
    with open(JS, "w", encoding="utf-8", newline="") as f:
        f.write(ergebnis)

    # 2. die Konfigurationsdatei, die jede Seite holt (außer beim Abgleichen: dann ist sie die Quelle)
    if arg != "--abgleichen":
        os.makedirs(os.path.dirname(DATEI), exist_ok=True)
        with open(DATEI, "w", encoding="utf-8", newline="") as f:
            f.write(json.dumps(sauber, ensure_ascii=False, indent=2) + "\n")
    print("js/leistung.js (Block SITE)" + ("" if arg == "--abgleichen" else " und config/leistung-standard.json") + " aktualisiert, Stand " + str(stand) + ":")
    print(json.dumps(sauber, ensure_ascii=False))


if __name__ == "__main__":
    main()
