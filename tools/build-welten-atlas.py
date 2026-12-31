# -*- coding: utf-8 -*-
"""Baut den Atlas der Weltbilder für den Spiegel-Gang (js/multiversum-spiegel.js)
und die kleinen Fassungen für die Glassplitter.

Liest die Reihenfolge aus js/welten-bilder.js (Feld „datei“ in „liste“), nimmt die Bilder
aus assets/welten/<datei>.webp und legt sie in ein quadratisches Raster. Die Spaltenzahl
richtet sich nach der Anzahl der Bilder (bei 290 Bildern 18 × 18); das ganze Bild bleibt
höchstens 4096 Pixel breit, damit auch Handys es als Textur laden können:

  assets/welten/atlas.webp        Computer (Feld z. B. 224 px bei 18 Spalten, höchstens 512)
  assets/welten/atlas-mittel.webp schwächere Computer (dreiviertel Feldgröße, 3024 px statt 4032)
  assets/welten/atlas-klein.webp  Handy (halbe Feldgröße)
  assets/welten/klein/<datei>.webp  jedes Bild 384 × 384 für die Glassplitter
                                     (Geschichte-Intro, Startseite, Bildschirmschoner)

Die Spaltenzahl wird in js/welten-bilder.js („spalten: …“) gleich mit eingetragen.

Aufruf (im Ordner „MVD Web“):  python tools/build-welten-atlas.py
Nur die mittlere Fassung neu:  python tools/build-welten-atlas.py mittel
Braucht Pillow (pip install pillow).
"""
import json
import math
import os
import re
import subprocess
import sys

from PIL import Image, ImageOps

HIER = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HIER)
ORDNER = os.path.join(WEB, "assets", "welten")
JS = os.path.join(WEB, "js", "welten-bilder.js")
MAX_BREITE = 4032


def reihenfolge():
    with open(JS, encoding="utf-8") as f:
        text = f.read()
    liste = text[text.index("liste:"):]
    return re.findall(r'datei:\s*"([^"]+)"', liste)


def atlasbilder(namen):
    """Pro Platz im Atlas das beste Bild der Welt (wie W.alle/W.fuer in js/welten-bilder.js): nie ein KI-Bild, wenn es ein
    Foto oder ein Bild aus der Weltenbearbeitung (js/welten-bilder-mehr.js) gibt. Ohne anderes Bild bleibt das KI-Bild."""
    with open(JS, encoding="utf-8") as f:
        text = f.read()
    liste = text[text.index("liste:"):]
    eintraege = []
    for blk in re.split(r"\n    \{ id: ", liste)[1:]:
        m = re.match(r'"([^"]+)", datei: "([^"]+)"', blk)
        if m:
            eintraege.append({"id": m.group(1), "datei": m.group(2), "extra": "extra: true" in blk[:600], "foto": "foto: {" in blk[:1400]})
    if [e["datei"] for e in eintraege] != namen:
        print("Warnung: Liste nicht lesbar, Atlas bleibt wie er ist")
        return namen
    mehr = []
    pm = os.path.join(WEB, "js", "welten-bilder-mehr.js")
    if os.path.exists(pm):
        t = open(pm, encoding="utf-8").read()
        mehr = json.loads(t[t.index("=") + 1:].rstrip().rstrip(";"))
    aus, getauscht = [], 0
    for e in eintraege:
        if e["extra"]:
            aus.append(e["datei"])
            continue
        # Rangfolge wie W.alle (Nutzer, 19.12.2026): Bilder der Weltenbearbeitung, sonst Fotos, sonst KI-Bild
        l = sorted([x for x in eintraege if x["id"] == e["id"]], key=lambda x: 1 if x["extra"] else 0)
        m = [x for x in mehr if (x["id"] == e["id"] or x.get("k") == e["id"]) and not x.get("kb")]
        m = [x for x in m if x.get("haupt")] + [x for x in m if not x.get("haupt")]
        fotos = [x for x in l if x["foto"]]
        best = (m or fotos or [{"datei": "__leer__"}])[0]   # nur KI-Bild: kein Bild im Atlas (KI-Platzhalter kommen nicht auf die Webseite)
        if best["datei"] != e["datei"]:
            getauscht += 1
        aus.append(best["datei"])
    print(getauscht, "Plätze im Atlas zeigen jetzt ein Bild aus der Weltenbearbeitung (sonst Foto) statt des ersten Eintrags")
    return aus


def bauen(dateien, spalten, feld, ziel):
    atlas = Image.new("RGB", (spalten * feld, spalten * feld), (5, 6, 12))
    for i, name in enumerate(dateien):
        if name == "__leer__":
            continue
        bild = Image.open(os.path.join(ORDNER, name + ".webp")).convert("RGB")
        if bild.width != bild.height:
            bild = ImageOps.pad(bild, (feld, feld), Image.LANCZOS, color=(5, 6, 12))   # Plakate usw.: ganz zeigen, dunkler Rand
        else:
            bild = bild.resize((feld, feld), Image.LANCZOS)
        atlas.paste(bild, ((i % spalten) * feld, (i // spalten) * feld))
    atlas.save(os.path.join(ORDNER, ziel), "WEBP", quality=80, method=6)
    print(ziel, atlas.size, round(os.path.getsize(os.path.join(ORDNER, ziel)) / 1024), "KB")


def klein(dateien):
    os.makedirs(os.path.join(ORDNER, "klein"), exist_ok=True)
    for name in dateien:
        ziel = os.path.join(ORDNER, "klein", name + ".webp")
        quelle = os.path.join(ORDNER, name + ".webp")
        if os.path.exists(ziel) and os.path.getmtime(ziel) >= os.path.getmtime(quelle):
            continue
        bild = Image.open(quelle).convert("RGB").resize((384, 384), Image.LANCZOS)
        bild.save(ziel, "WEBP", quality=78, method=6)
    print(len(dateien), "kleine Fassungen in assets/welten/klein/")


def mittel(dateien):
    """Mittlere Fassung (längste Seite 768 px, Seitenverhältnis bleibt) der besten Weltbilder – für die Glassplitter,
    den Bildschirmschoner usw. (assets/welten/mittel/<datei>.webp). Das ganze Bild, nichts abgeschnitten."""
    n = 0
    for name in sorted(set(dateien)):
        if name == "__leer__":
            continue
        quelle = os.path.join(ORDNER, name + ".webp")
        ziel = os.path.join(ORDNER, "mittel", name + ".webp")
        if not os.path.exists(quelle):
            continue
        if os.path.exists(ziel) and os.path.getmtime(ziel) >= os.path.getmtime(quelle):
            continue
        os.makedirs(os.path.dirname(ziel), exist_ok=True)
        bild = Image.open(quelle).convert("RGB")
        s = 768 / max(bild.size)
        if s < 1:
            bild = bild.resize((max(1, round(bild.width * s)), max(1, round(bild.height * s))), Image.LANCZOS)
        bild.save(ziel, "WEBP", quality=84, method=6)
        n += 1
    print(n, "mittlere Fassungen in assets/welten/mittel/")


def spalten_eintragen(spalten):
    with open(JS, encoding="utf-8") as f:
        text = f.read()
    neu = re.sub(r"spalten:\s*\d+", "spalten: " + str(spalten), text, count=1)
    if neu != text:
        with open(JS, "w", encoding="utf-8", newline="") as f:
            f.write(neu)
        print("js/welten-bilder.js: spalten =", spalten)


if __name__ == "__main__":
    namen = reihenfolge()
    spalten = max(6, math.ceil(math.sqrt(len(namen))))
    feld = min(512, MAX_BREITE // spalten)
    print(len(namen), "Bilder,", spalten, "Spalten, Feld", feld, "px")
    fuer_atlas = atlasbilder(namen)
    if len(sys.argv) > 1 and sys.argv[1] == "mittel":
        bauen(fuer_atlas, spalten, feld * 3 // 4, "atlas-mittel.webp")
        sys.exit(0)
    bauen(fuer_atlas, spalten, feld, "atlas.webp")
    bauen(fuer_atlas, spalten, feld * 3 // 4, "atlas-mittel.webp")
    bauen(fuer_atlas, spalten, feld // 2, "atlas-klein.webp")
    spalten_eintragen(spalten)
    klein(namen)
    mittel(fuer_atlas)
    # Großansicht: Fassungen, deren Original ausgetauscht wurde, aus der Liste nehmen
    subprocess.run([sys.executable, os.path.join(HIER, "baue-weltbilder-gross.py"), "--pruefen"], check=False)
