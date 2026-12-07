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
import math
import os
import re
import sys

from PIL import Image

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


def bauen(dateien, spalten, feld, ziel):
    atlas = Image.new("RGB", (spalten * feld, spalten * feld), (5, 6, 12))
    for i, name in enumerate(dateien):
        bild = Image.open(os.path.join(ORDNER, name + ".webp")).convert("RGB")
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
    if len(sys.argv) > 1 and sys.argv[1] == "mittel":
        bauen(namen, spalten, feld * 3 // 4, "atlas-mittel.webp")
        sys.exit(0)
    bauen(namen, spalten, feld, "atlas.webp")
    bauen(namen, spalten, feld * 3 // 4, "atlas-mittel.webp")
    bauen(namen, spalten, feld // 2, "atlas-klein.webp")
    spalten_eintragen(spalten)
    klein(namen)
