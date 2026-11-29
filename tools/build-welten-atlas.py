# -*- coding: utf-8 -*-
"""Baut den Atlas der Weltbilder für den Spiegel-Gang (js/multiversum-spiegel.js).

Liest die Reihenfolge aus js/welten-bilder.js (Feld „datei“ in „liste“), nimmt die Bilder
aus assets/welten/<datei>.webp und legt sie in ein Raster mit 6 Spalten:

  assets/welten/atlas.webp        6 × 6 Felder à 512 px  (3072 × 3072, Computer)
  assets/welten/atlas-klein.webp  6 × 6 Felder à 256 px  (1536 × 1536, Handy)

Aufruf (im Ordner „MVD Web“):  python tools/build-welten-atlas.py
Braucht Pillow (pip install pillow).
"""
import os
import re
import sys

from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HIER)
SPALTEN = 6


def reihenfolge():
    with open(os.path.join(WEB, "js", "welten-bilder.js"), encoding="utf-8") as f:
        text = f.read()
    liste = text[text.index("liste:"):]
    return re.findall(r'datei:\s*"([^"]+)"', liste)


def bauen(dateien, feld, ziel):
    zeilen = (len(dateien) + SPALTEN - 1) // SPALTEN
    if zeilen > SPALTEN:
        sys.exit("Zu viele Bilder für 6 × 6 Felder: " + str(len(dateien)))
    atlas = Image.new("RGB", (SPALTEN * feld, SPALTEN * feld), (5, 6, 12))
    for i, name in enumerate(dateien):
        bild = Image.open(os.path.join(WEB, "assets", "welten", name + ".webp")).convert("RGB")
        bild = bild.resize((feld, feld), Image.LANCZOS)
        atlas.paste(bild, ((i % SPALTEN) * feld, (i // SPALTEN) * feld))
    atlas.save(os.path.join(WEB, "assets", "welten", ziel), "WEBP", quality=80, method=6)
    print(ziel, atlas.size, round(os.path.getsize(os.path.join(WEB, "assets", "welten", ziel)) / 1024), "KB")


if __name__ == "__main__":
    namen = reihenfolge()
    print(len(namen), "Bilder")
    bauen(namen, 512, "atlas.webp")
    bauen(namen, 256, "atlas-klein.webp")
