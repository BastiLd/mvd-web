# -*- coding: utf-8 -*-
"""Trägt den „Standard für alle Besucher“ aus der Leistungs-Zentrale in js/leistung.js ein.

Das Dashboard (leistung-zentrale-….html, Reiter „Einstellungen“ → „Standard für alle Besucher“)
erzeugt einen Text wie

  { "global": { "dpr": 2 }, "gruppen": { "handy": { "dichte": 0.4 } }, "seiten": {} }

Dieses Werkzeug prüft ihn (nur bekannte Einstellungen und Gruppen, passende Werte) und ersetzt damit
den Block zwischen  /* SITE-EINSTELLUNGEN:START */  und  /* SITE-EINSTELLUNGEN:ENDE */  in js/leistung.js.
Danach stehen die Werte für ALLE Besucher fest (nach höchstens zehn Minuten Zwischenspeicher).

Aufruf (im Ordner „MVD Web“):
  python tools/leistung-uebernehmen.py entwurf.json
  python tools/leistung-uebernehmen.py -          (liest von der Standardeingabe)
  python tools/leistung-uebernehmen.py --leer     (setzt alles zurück: nur die eingebauten Werte)
"""
import json
import os
import re
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(os.path.dirname(HIER), "js", "leistung.js")
GRUPPEN = {"handy", "tablet", "schwach", "pc", "stark"}


def felder(text):
    """Liest die erlaubten Einstellungen samt Art und Wertebereich aus dem FELDER-Block von leistung.js."""
    block = text[text.index("var FELDER = ["):text.index("var BASIS")]
    erg = {}
    for m in re.finditer(r'\{\s*k:\s*"(\w+)",[^}]*?typ:\s*"(zahl|wahl|schalter)"([^}]*)\}', block, re.S):
        k, typ, rest = m.group(1), m.group(2), m.group(3)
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
        if k not in ("global", "gruppen", "seiten"):
            raise SystemExit("Unbekannter Schlüssel auf oberster Ebene: " + k)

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


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    with open(JS, encoding="utf-8", newline="") as f:
        text = f.read()
    if sys.argv[1] == "--leer":
        daten = {"global": {}, "gruppen": {}, "seiten": {}}
    elif sys.argv[1] == "-":
        daten = json.load(sys.stdin)
    else:
        with open(sys.argv[1], encoding="utf-8-sig") as f:
            daten = json.load(f)
    pruefen(daten, felder(text))
    sauber = {"global": daten.get("global") or {}, "gruppen": daten.get("gruppen") or {}, "seiten": daten.get("seiten") or {}}
    zeile = json.dumps(sauber, ensure_ascii=False, indent=2).replace("\n", "\n  ")
    neu = "/* SITE-EINSTELLUNGEN:START */\n  var SITE = " + zeile + ";\n  /* SITE-EINSTELLUNGEN:ENDE */"
    ende = "\r\n" if "\r\n" in text else "\n"
    neu = neu.replace("\n", ende)
    ergebnis, n = re.subn(r"/\* SITE-EINSTELLUNGEN:START \*/.*?/\* SITE-EINSTELLUNGEN:ENDE \*/", lambda m: neu, text, count=1, flags=re.S)
    if n != 1:
        raise SystemExit("Die Markierungen SITE-EINSTELLUNGEN:START/ENDE fehlen in js/leistung.js")
    with open(JS, "w", encoding="utf-8", newline="") as f:
        f.write(ergebnis)
    print("js/leistung.js aktualisiert:", json.dumps(sauber, ensure_ascii=False))


if __name__ == "__main__":
    main()
