#!/usr/bin/env python3
"""Macht aus den Welten der "MUDE Weltenbearbeitung" die Datei js/multiversum-erden-mehr.js.

Die Datei ergänzt die Erden-Tabelle (multiversum-tabelle.html) um alle Welten, die nicht schon
im Lexikon stehen. Die 3D-Karte (multiversum.html) und js/multiversum-daten.js bleiben unberührt.

Aufruf:

    python3 tools/export-welten-fuer-tabelle.py <welten.json> [ziel.js]

<welten.json> ist eine Liste von {"id": ..., "data": {...}} (so wie die Abfrage der Sammlung
"welten" in der Bearbeitungs-Seite sie liefert, alle Seiten zusammengefügt).

Regeln:
- Welten mit einer Erdennummer im Titel ("Erde-12345" oder "Erde 12345", auch "Erde-1610B" oder "Erde-TRN1089").
- Welten ohne Nummer (Sammel-Einträge, einzelne Spider-Verse-Welten ...) kommen mit ihrem Titel in die Spalte "Erde",
  wenn sie nicht schon unter demselben Namen in js/multiversum-daten.js stehen (wie die schon vorhandenen Sammel-Einträge).
- Welten, deren Nummer schon in js/multiversum-daten.js steht, werden nicht doppelt aufgenommen.
- Welten der Reiter "Wusstest du?" (art=wusstest) und "Zeitabweichungen" (art=zeitabw) bleiben draußen,
  solange die Tabelle diese Reiter nicht hat. "Echte Spiele" (art=echt) sind dabei.
- Nichts, was nach interner Notiz klingt, kommt auf die Webseite (Nummer laut Fandom-Liste, Prüfhinweise).
  Dafür gibt es die Markierung im Feld beleg (fandom = "inoffiziell · Fandom").
"""
import json
import pathlib
import re
import sys

from offiziell_grad import offiziell_grad

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARGS = list(sys.argv)
UEBER = set()   # Nummern von Welten der Hauptliste, deren Angaben aus der Weltenbearbeitung kommen sollen (--ueber 1127,1610)
if "--ueber" in ARGS:
    i = ARGS.index("--ueber")
    UEBER = set(ARGS[i + 1].split(","))   # "alle" = jede Welt der Hauptliste
    del ARGS[i:i + 2]
QUELLE = pathlib.Path(ARGS[1])
ZIEL = pathlib.Path(ARGS[2]) if len(ARGS) > 2 else ROOT / "js" / "multiversum-erden-mehr.js"
AUSSEN = ("wusstest", "zeitabw")
NICHTS = {"", "nicht bekannt", "keiner bekannt", "unbekannt"}
GRUPPEN = {
    "Comic-Realitäten": ["Comics", ""], "Hauptuniversen": ["Comics", "Hauptwelt"], "MCU & What If…?": ["MCU", ""],
    "Spider-Verse": ["Spider-Verse", ""], "Serien & Animation": ["Serien", ""], "Filme (außerhalb MCU)": ["Filme", "außerhalb des MCU"],
    "Videospiele": ["Videospiele", ""], "Weitere Medien": ["Weitere Medien", ""], "MUDE & Creator": ["MUDE", "eigenes Projekt"],
}
INTERN = re.compile(r"Fandom-Liste|Nummer laut|ins Deutsche|übersetzt|Marvel Database|Marvel-Welten-Liste|nicht geprüft|noch zu prüfen", re.I)
KARTE = {"3131M"}  # eigene MUDE-Welten, die auf der 3D-Karte einen Punkt haben
STANDARD = re.compile(r"^Comic-Welt\. Erster Auftritt: .*\.$")


def sauber(t):
    t = re.sub(r"\s*Die Nummer (#\d+ )?(steht in|stammt aus) der Marvel-Welten-Liste\.", "", str(t or ""))
    t = t.replace("laut Marvel-Welten-Liste ", "").strip()
    return "" if t.lower() in NICHTS else t


# Nur auf der Webseite: "in der Serie" im Namen weglassen (Nutzer, 21.12.2026). In der Weltenbearbeitung bleibt der Name, wie er ist.
NAME_KURZ = re.compile(r"\s+in der Serie\b")
# Marker wie "(inoffiziell)" am Ende eines Titels gehören nicht zum Titel (die Weltenbearbeitung zeigt sie schon als Knopf)
MARKER = re.compile(r"\s*\((?:inoffiziell|offiziell|fandom)\)\s*$", re.I)
AUTO_AUFTRITT = re.compile(r"^(Comic|Film/Serie|Spiel|Sonstiges|Manga|Roman|Serie|Film)\s*:")


def auftritte(w):
    """Eigener Auftritts-Text (z. B. Staffel, Arc, Folgen). Die automatischen Zeilen "Comic: ..." wiederholen nur den Erstauftritt."""
    a = sauber(w.get("auftritte"))
    if not a or AUTO_AUFTRITT.match(a) or a == sauber(w.get("erst")):
        return ""
    return a


def jahr(text):
    m = re.search(r"\b(19[3-9]\d|20[0-3]\d)\b", text or "")
    return int(m.group(1)) if m else None


text = (ROOT / "js" / "multiversum-daten.js").read_text(encoding="utf-8")
daten = json.loads(text[text.index("=") + 1:].rstrip().rstrip(";"))
vorhanden = {"31081939"}
lexmedium = {}   # Medium der Welten aus der Hauptliste (js/multiversum-daten.js)
ueber = {}       # Nummer -> Angaben aus der Weltenbearbeitung für Welten der Hauptliste (nur auf Wunsch, --ueber)
medien = {}      # Nummer -> Medium aus der Weltenbearbeitung, wenn es von der Hauptliste abweicht (z. B. "Comic · Videospiel")
namen = set()


def norm(t):
    return re.sub(r"[^a-z0-9]", "", str(t or "").lower())


for u in daten["universen"]:
    vorhanden.add(str(u.get("nr")))
    if u.get("nr"):
        lexmedium[str(u.get("nr"))] = str(u.get("medium") or "").strip()
    vorhanden.update(str(n) for n in (u.get("nrs") or []))
    for k in ("erde", "untertitel", "name", "titel"):
        namen.add(norm(u.get(k)))
alle = {z["id"]: z["data"] for z in json.loads(QUELLE.read_text(encoding="utf-8"))}

zeilen = json.loads(QUELLE.read_text(encoding="utf-8"))
# Nummern, die vorläufig ("inoffiziell" oder "Fandom") sind: Tabelle und Karte zeigen "TRN" davor (js/multiversum-trn.js).
# Steht eine Welt in der Weltenbearbeitung auf "offiziell", fällt das TRN weg. Echte TRN-Nummern behalten ihr TRN ohnehin.
trn = {}
for z in zeilen:
    w = z["data"]
    if w.get("beleg") in ("inoffiziell", "fandom") and w.get("art") not in AUSSEN:
        mm = re.match(r"^Erde[- ]([0-9]+[A-Za-z]?)$", MARKER.sub("", str(w.get("titel") or "")))
        if mm:
            trn[mm.group(1)] = 1
(ROOT / "js" / "multiversum-trn.js").write_text(
    "/* Automatisch erzeugt von tools/export-welten-fuer-tabelle.py: Erdennummern, vor denen \"TRN\" angezeigt wird (inoffiziell). Nicht von Hand ändern. */\n"
    "window.MUDE_TRN=" + json.dumps(trn, separators=(",", ":")) + ";\n", encoding="utf-8")
aus = []
zaehler = {"Reiter": 0, "ohne Nummer": 0, "schon da": 0, "schon da (ohne Nummer)": 0, "Hinweis im Text": 0}
for z in zeilen:
    w = z["data"]
    if w.get("art") in AUSSEN:
        zaehler["Reiter"] += 1
        continue
    m = re.match(r"^Erde[- ]([0-9A-Za-z]+)$", MARKER.sub("", str(w.get("titel") or "")))
    if not m:
        if str(w.get("titel")).strip() != "Erde-?" and (norm(w.get("titel")) in namen or norm(w.get("name")) in namen or str(w.get("titel")).startswith("Erde-")):
            zaehler["schon da (ohne Nummer)"] += 1
            continue
        zaehler["ohne Nummer"] += 1
    elif m.group(1) in vorhanden:
        zaehler["schon da"] += 1
        med = sauber(w.get("medium"))
        if med and m.group(1) in lexmedium and med != lexmedium[m.group(1)]:
            medien[m.group(1)] = med
        if m.group(1) in UEBER or "alle" in UEBER:
            ueber[m.group(1)] = {k: v for k, v in {
                "untertitel": sauber(w.get("name")), "name": sauber(w.get("name")), "medium": med, "typ": sauber(w.get("typ")),
                "beschreibung": sauber(w.get("beschreibung")), "erst": sauber(w.get("erst")), "schoepfer": sauber(w.get("schoepfer")),
                "datum": sauber(w.get("datum")), "status": sauber(w.get("status")), "helden": sauber(w.get("helden")),
                "ereignisse": sauber(w.get("ereignisse")), "orte": sauber(w.get("orte")), "extra": sauber(w.get("extra")),
                "alt": sauber(w.get("alt")), "auftritte": auftritte(w), "grad": w.get("beleg") if w.get("beleg") in ("inoffiziell", "fandom") else ""}.items() if v}
        continue
    e = {"n": m.group(1) if m else "", "ti": "" if m else str(w.get("titel") or ""), "na": NAME_KURZ.sub("", sauber(w.get("name"))), "g": w.get("gruppe") or "", "me": sauber(w.get("medium")),
         "b": w.get("beleg") or "", "e": sauber(w.get("erst")), "t": sauber(w.get("typ")), "s": sauber(w.get("schoepfer")),
         "d": sauber(w.get("datum")), "st": sauber(w.get("status")), "h": sauber(w.get("helden")), "ev": sauber(w.get("ereignisse")),
         "o": sauber(w.get("orte")), "a": sauber(w.get("alt")), "x": sauber(w.get("extra")), "bs": sauber(w.get("beschreibung")),
         "au": auftritte(w)}
    if not m:
        e["i"] = z["id"]  # Kennung der Welt (für ihr Bild)
    p = alle.get(w.get("gehoertZu") or "")
    if p:
        e["z"] = (str(p.get("titel") or "") + " · " + str(p.get("name") or "")).strip(" ·")
    if STANDARD.match(e["bs"]):
        e["bs"] = ""  # steht schon als "Erstauftritt" da
    if any(INTERN.search(v) for v in e.values()):
        zaehler["Hinweis im Text"] += 1
        print("Hinweis im Text:", w.get("titel"), file=sys.stderr)
        continue
    if e["b"] == "belegt" and m:
        e["q"] = offiziell_grad(e["b"], w.get("quelle"))  # woher die Nummer kommt: im Werk, Handbuch oder extern (z. B. marvel.com)
    if w.get("gruppe") == "MUDE & Creator":
        e["b"] = e["q"] = ""  # eigene Welt: weder "offiziell" noch "Fandom"
    if m and m.group(1) in KARTE:
        e["k"] = 1
    e["j"] = jahr(e["d"])
    aus.append({k: v for k, v in e.items() if v not in ("", None)})

aus.sort(key=lambda e: (0, int(e["n"])) if e.get("n", "").isdigit() else ((1, e["n"]) if e.get("n") else (2, e.get("ti", ""))))
ZIEL.write_text("/* Automatisch erzeugt von tools/export-welten-fuer-tabelle.py aus der Weltenbearbeitung. Nicht von Hand ändern. */\n"
                "window.MUDE_ERDEN_MEHR={gruppen:" + json.dumps(GRUPPEN, ensure_ascii=False, separators=(",", ":")) +
                ",erden:" + json.dumps(aus, ensure_ascii=False, separators=(",", ":")) +
                ",medien:" + json.dumps(medien, ensure_ascii=False, separators=(",", ":")) +
                ",ueber:" + json.dumps(ueber, ensure_ascii=False, separators=(",", ":")) + "};\n", encoding="utf-8")
print(len(aus), "Welten geschrieben,", zaehler, ZIEL.stat().st_size // 1024, "KB")
