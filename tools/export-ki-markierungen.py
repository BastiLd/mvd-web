#!/usr/bin/env python3
"""Überträgt die KI-Markierungen aus der Weltenbearbeitung auf die Webseite (Nutzer, 28.12.2026).

Aufruf:  python3 tools/export-ki-markierungen.py <welten.json>      (Export der Weltenbearbeitung, wie bei export-welten-fuer-tabelle.py)

Was passiert:
  1. Alte Bilder und Fotos der Webseite, die in der Weltenbearbeitung den Haken "KI-Bild" haben (Feld altKI: 0 = altes Bild, 1 = altes Foto),
     werden in js/welten-bilder.js zwischen "KI_FOTOS-BEGIN" und "KI_FOTOS-ENDE" eingetragen. Sie zählen dann als KI-Platzhalter.
  2. Eigene Bilder mit dem Haken "KI-Bild" (Feld ki am Bild) bekommen in js/welten-bilder-mehr.js das Feld "kb": true und kein "haupt".
KI-Bilder stehen auf der Webseite nur im Reiter "KI-Bilder" der Multiversum-Tabelle, sonst nirgends.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
rows = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))

# 1) alte Bilder/Fotos
dateien = []
for z in rows:
    w = z["data"]
    for q in w.get("altKI") or []:
        dateien.append(z["id"] if q == 0 else z["id"] + "-foto")
dateien = sorted(set(dateien))
p = ROOT / "js" / "welten-bilder.js"
s = p.read_text(encoding="utf-8")
neu = "  // KI_FOTOS-BEGIN (automatisch von tools/export-ki-markierungen.py, nicht von Hand ändern)\n  var KI_FOTOS = " + json.dumps({d: 1 for d in dateien}, ensure_ascii=False, separators=(", ", ": ")) + ";\n  // KI_FOTOS-ENDE"
s2, n = re.subn(r"  // KI_FOTOS-BEGIN.*?// KI_FOTOS-ENDE", lambda m: neu, s, flags=re.S)
if n == 0:
    s2, n = re.subn(r'  var KI_FOTOS = \{[^}]*\};', lambda m: neu, s)
assert n == 1, "KI_FOTOS-Block nicht gefunden"
p.write_text(s2, encoding="utf-8")
print(len(dateien), "alte Bilder/Fotos als KI markiert")

# 2) eigene Bilder mit ki
pm = ROOT / "js" / "welten-bilder-mehr.js"
t = pm.read_text(encoding="utf-8")
kopf = t[:t.index("=") + 1]
mehr = json.loads(t[t.index("=") + 1:].rstrip().rstrip(";"))
for e in mehr:
    e.pop("kb", None)
gesetzt = 0
for z in rows:
    w = z["data"]
    bl = w.get("bilder") or []
    if not any(b.get("ki") for b in bl):
        continue
    eint = sorted([e for e in mehr if e["id"] == z["id"] or e.get("k") == z["id"]],
                  key=lambda e: int(re.search(r"-(\d+)$", e["datei"]).group(1)) if re.search(r"-(\d+)$", e["datei"]) else 0)
    if len(eint) != len(bl):
        print("Warnung: Bilderzahl passt nicht bei", z["id"], len(eint), len(bl))
        continue
    for b, e in zip(bl, eint):
        if b.get("ki"):
            e["kb"] = True
            e.pop("haupt", None)
            gesetzt += 1
mehr.sort(key=lambda e: (e["id"], 0 if e.get("haupt") else 1, e["datei"]))
pm.write_text(kopf + " " + json.dumps(mehr, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
print(gesetzt, "eigene Bilder als KI markiert (kb)")
