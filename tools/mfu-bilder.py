"""Schneidet die zwei Bilder der MFU-App-Seite aus den Vorlagen des Inhabers.

    python tools/mfu-bilder.py [LOGO-VORLAGE] [APP-VORLAGE]

Ohne Angaben werden die zwei Screenshots im Ordner über dem Repo genommen
("Screenshot 2026-11-28 140357.png" = Logo, "Screenshot 2026-11-28 140559.png" = App).
Geschrieben werden:

    img/mfu-logo.webp / .png         das MFU-Logo: heller Rand weg, Ecken sauber rund,
                                     Hintergrund durchsichtig, 512 x 512
    img/mfu-app-screen.webp / .jpg   der Bildschirm des vorderen Handys, gerade gezogen
                                     (im Foto steht das Handy schräg), ohne die Aussparung
                                     oben und ohne die rote Linie unten

Die Zahlen unten sind an genau diesen zwei Vorlagen gemessen. Bei neuen Vorlagen müssen
sie neu bestimmt werden (Kanten des Logos, die vier Ecken des Bildschirms).
Braucht Pillow und numpy.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HIER = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HIER)
OBEN = os.path.dirname(REPO)
LOGO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(OBEN, "Screenshot 2026-11-28 140357.png")
APP = sys.argv[2] if len(sys.argv) > 2 else os.path.join(OBEN, "Screenshot 2026-11-28 140559.png")
ZIEL = os.path.join(REPO, "img")
os.makedirs(ZIEL, exist_ok=True)


def speichern(bild, name, zweite="png"):
    """WebP für alle heutigen Browser, dazu eine zweite Fassung für ältere (PNG oder JPG)."""
    alt = os.path.join(ZIEL, name + "." + zweite)
    webp = os.path.join(ZIEL, name + ".webp")
    if zweite == "jpg":
        bild.convert("RGB").save(alt, quality=88, optimize=True, progressive=True)
    else:
        bild.save(alt, optimize=True)
    bild.save(webp, quality=90, method=6)
    print("  %s: %d x %d, %s %d KB, WebP %d KB" % (name, bild.width, bild.height, zweite.upper(),
                                                   os.path.getsize(alt) // 1024, os.path.getsize(webp) // 1024))


# --------------------------------------------------------------------- Logo
# Im Screenshot (366 x 356) liegt das abgerundete Quadrat bei x 13-353, y 7-346, die
# Kante ist 2-3 Pixel breit verwaschen. 3 Pixel nach innen schneiden = kein heller Rand.
def logo():
    bild = Image.open(LOGO).convert("RGB")
    kachel = bild.crop((16, 10, 16 + 334, 10 + 334))
    gross = 512
    kachel = kachel.resize((gross, gross), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=45, threshold=2))
    # Runde Ecken: Maske in vierfacher Größe malen und verkleinern = glatte Kante
    f = 4
    radius = 37                                   # etwas mehr als im Original (33), damit an den Ecken kein heller Rest bleibt
    maske = Image.new("L", (gross * f, gross * f), 0)
    ImageDraw.Draw(maske).rounded_rectangle((0, 0, gross * f - 1, gross * f - 1), radius=radius * f, fill=255)
    maske = maske.resize((gross, gross), Image.LANCZOS)
    aus = kachel.convert("RGBA")
    aus.putalpha(maske)
    # Prüfung: bleibt am Rand etwas vom hellen Hintergrund (245, 250, 255) stehen?
    a = np.asarray(aus).astype(int)
    rand = np.zeros((gross, gross), bool)
    rand[:3, :] = rand[-3:, :] = rand[:, :3] = rand[:, -3:] = True
    sichtbar = rand & (a[:, :, 3] > 40)
    hell = sichtbar & (np.abs(a[:, :, :3] - np.array([245, 250, 255])).sum(axis=2) < 60)
    print("  Logo: helle Randpixel übrig: %d von %d" % (hell.sum(), sichtbar.sum()))
    speichern(aus, "mfu-logo")


# -------------------------------------------------------------- App-Bildschirm
# Die vier Innenecken des vorderen Bildschirms im Screenshot (599 x 701), gemessen an
# den Kanten des schwarzen Rahmens: links oben, rechts oben, rechts unten, links unten.
ECKEN = [(265.0, 74.4), (521.1, 91.6), (520.7, 662.6), (265.0, 677.8)]
BREITE, HOEHE = 256.0, 603.0          # Größe des Bildschirms an seiner linken (nahen) Kante
OBEN_WEG = 24.0                       # die Aussparung der Kamera
UNTEN_WEG = 16.0                      # dort läuft die rote Linie des Screenshots durch
VERGR = 2.1                           # das Foto ist klein: gut doppelt so groß ausgeben


def homographie(ziel, quelle):
    """Koeffizienten für Image.PERSPECTIVE: Zielpunkt (x, y) -> Quellpunkt."""
    A, b = [], []
    for (x, y), (u, v) in zip(ziel, quelle):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    return np.linalg.solve(np.array(A, float), np.array(b, float)).tolist()


def app():
    bild = Image.open(APP).convert("RGB")
    w, h = round(BREITE * VERGR), round(HOEHE * VERGR)
    koeff = homographie([(0, 0), (w, 0), (w, h), (0, h)], ECKEN)
    gerade = bild.transform((w, h), Image.PERSPECTIVE, koeff, resample=Image.BICUBIC)
    aus = gerade.crop((0, round(OBEN_WEG * VERGR), w, h - round(UNTEN_WEG * VERGR)))
    aus = aus.filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2))
    # Prüfung: ist von der roten Linie noch etwas im Bild?
    a = np.asarray(aus).astype(int)
    rot = (a[:, :, 0] > 170) & (a[:, :, 1] < 70) & (a[:, :, 2] < 110) & (a[:, :, 2] > 30)
    unten = rot[-12:, :].sum()
    print("  App: rote Pixel in den untersten 12 Zeilen: %d" % unten)
    speichern(aus, "mfu-app-screen", "jpg")      # kein durchsichtiger Rand nötig: JPG ist viel kleiner als PNG
    # die Grundfarbe der App (für den Streifen über dem Bild im Handy auf der Seite)
    oben = a[2:10, 8:60].reshape(-1, 3).mean(axis=0)
    print("  App: Farbe oben links: #%02x%02x%02x" % tuple(int(round(v)) for v in oben))


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    print("Vorlagen:", os.path.basename(LOGO), "|", os.path.basename(APP))
    logo()
    app()
