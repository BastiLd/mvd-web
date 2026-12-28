#!/usr/bin/env python3
"""Große Querformat-Fassungen der Weltbilder für die Großansicht (Klick auf ein Bild im Multiversum und in der Tabelle).

Die Originale in assets/welten/b/ bleiben unverändert und werden überall sonst gezeigt. Für die Großansicht gibt es zu
jedem Bild eine zweite Fassung in 16:10 (3840 x 2400, einige 2560 x 1600): dasselbe Bild in der Mitte, die Ränder mit KI (Higgsfield)
weitergemalt, damit es den ganzen Bildschirm füllt (Nutzer, 28.12.2026).

Aufruf (im Ordner „MVD Web“):

    python tools/baue-weltbilder-gross.py <ordner>     neue Fassungen übernehmen (Dateinamen wie in assets/welten/b/)
    python tools/baue-weltbilder-gross.py --pruefen    nur aufräumen: Fassungen, deren Original inzwischen ein anderes
                                                       Bild ist oder fehlt, fallen aus der Liste (dann zeigt die
                                                       Großansicht wieder das Original). Läuft am Ende von
                                                       baue-weltbilder-mehr.py und build-welten-atlas.py von selbst.

Schreibt:
  assets/welten/gross/b/<welt>-<n>.webp    höchstens 3840 x 2400, Qualität 80
  js/welten-bilder-gross.js                window.MUDE_WELTBILDER_GROSS = { "b/<welt>-<n>": [Prüfwert der großen Fassung (für ?v=),
                                           links, oben, rechts, unten] } – die vier Zahlen sagen in Tausendsteln, wo das Original in
                                           der großen Fassung liegt (gemessen; die KI verschiebt es manchmal). So schneidet die
                                           Großansicht nur gemalten Rand weg.
  tools/weltbilder-gross-originale.json    je Bild ein winziges Graubild (16 x 16) des Originals. Daran erkennt --pruefen, ob das
                                           Original inzwischen ein anderes Bild ist (neu gespeichert, aber gleich = in Ordnung).
"""
import base64
import hashlib
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGINALE = os.path.join(WEB, "assets", "welten", "b")
GROSS = os.path.join(WEB, "assets", "welten", "gross", "b")
JS = os.path.join(WEB, "js", "welten-bilder-gross.js")
MERKER = os.path.join(WEB, "tools", "weltbilder-gross-originale.json")
GROESSE = (3840, 2400)


def pruefwert(pfad):
    with open(pfad, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]


def graubild(pfad):
    with Image.open(pfad) as im:
        return im.convert("L").resize((16, 16), Image.BOX).tobytes()


def gleiches_bild(pfad, merker):
    a, b = graubild(pfad), base64.b64decode(merker)
    return sum(abs(x - y) for x, y in zip(a, b)) / 256 < 2.5


def lage(original, gross):
    """Sucht das Original in der großen Fassung. Rückgabe: ([links, oben, rechts, unten] in Tausendsteln, Übereinstimmung 0 bis 1)."""
    import numpy as np
    B, H, R = 400, 250, 40                       # Suchbild 400 x 250, ringsum 40 Punkte Rand
    o = original.convert("L")
    a = np.asarray(o, dtype=np.float32)
    # schwarze oder weiße Balken am Original zählen nicht zum Bild
    x0, y0, x1, y1 = 0, 0, a.shape[1], a.shape[0]
    leer = lambda z: z.std() < 4 and (z.mean() < 14 or z.mean() > 250)
    while y1 - y0 > a.shape[0] * 0.6 and leer(a[y0]):
        y0 += 1
    while y1 - y0 > a.shape[0] * 0.6 and leer(a[y1 - 1]):
        y1 -= 1
    if (y1 - y0) < a.shape[0] * 0.97:
        y0, y1 = min(y0 + 2, y1), max(y1 - 2, y0)
    r = o.width / o.height
    b0, h0 = (B, B / r) if r > 1.6 else (H * r, H)   # so groß läge das Original, wenn die KI nichts verschoben hätte
    h0 *= (y1 - y0) / o.height
    o = o.crop((x0, y0, x1, y1))
    g = np.asarray(gross.convert("L").resize((B, H), Image.LANCZOS), dtype=np.float32)
    g = np.pad(g, R, mode="edge")
    F = (g.shape[0], g.shape[1])
    fg, fg2 = np.fft.rfft2(g), np.fft.rfft2(g * g)

    def suche(kx, ky):
        tb, th = max(8, round(b0 * kx)), max(8, round(h0 * ky))
        if tb > F[1] or th > F[0]:
            return (-1, 0, 0, tb, th)
        t = np.asarray(o.resize((tb, th), Image.LANCZOS), dtype=np.float32)
        t = t - t.mean()
        k = np.conj(np.fft.rfft2(t, F))
        e = np.conj(np.fft.rfft2(np.ones_like(t), F))
        n = tb * th
        zaehler = np.fft.irfft2(fg * k, F)
        s1, s2 = np.fft.irfft2(fg * e, F), np.fft.irfft2(fg2 * e, F)
        nenner = np.sqrt(np.maximum(s2 - s1 * s1 / n, 1) * max(float((t * t).sum()), 1))
        m = (zaehler / nenner)[: F[0] - th + 1, : F[1] - tb + 1]
        i = int(m.argmax())
        y, x = divmod(i, m.shape[1])
        return (float(m[y, x]), x, y, tb, th)

    best, k = (-1, 0, 0, 1, 1), (1, 1)
    for s in [0.62 + 0.03 * i for i in range(17)]:
        c = suche(s, s)
        if c[0] > best[0]:
            best, k = c, (s, s)
    for schritt in (0.015, 0.0075):              # feiner, Breite und Höhe getrennt (manche sind leicht gestreckt)
        for _ in range(3):
            alt = k
            for dx, dy in ((1, 1), (-1, -1), (1, 0), (-1, 0), (0, 1), (0, -1)):
                c = suche(alt[0] + dx * schritt, alt[1] + dy * schritt)
                if c[0] > best[0]:
                    best, k = c, (alt[0] + dx * schritt, alt[1] + dy * schritt)
            if k == alt:
                break
    w, x, y, tb, th = best
    werte = [(x - R) / B, (y - R) / H, (x - R + tb) / B, (y - R + th) / H]
    return [round(min(1, max(0, v)) * 1000) for v in werte], w


def merker_lesen():
    return json.load(open(MERKER, encoding="utf-8")) if os.path.exists(MERKER) else {}


def merker_schreiben(m):
    with open(MERKER, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n" + ",\n".join(json.dumps(k, ensure_ascii=False) + ":" + json.dumps(m[k]) for k in sorted(m)) + "\n}\n")


def lesen():
    if not os.path.exists(JS):
        return {}
    text = open(JS, encoding="utf-8").read()
    return json.loads(text[text.index("= {") + 2:].rstrip().rstrip(";"))


def schreiben(liste):
    zeilen = ",\n".join(json.dumps(k, ensure_ascii=False) + ":" + json.dumps(liste[k], separators=(",", ":")) for k in sorted(liste))
    with open(JS, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Große Querformat-Fassungen der Weltbilder für die Großansicht. Automatisch erzeugt von tools/baue-weltbilder-gross.py,\n"
                "   nicht von Hand ändern. Je Bild: Prüfwert der großen Fassung (für ?v=) und wo das Original darin liegt (links, oben, rechts, unten in Tausendsteln). */\n"
                "window.MUDE_WELTBILDER_GROSS = {\n" + zeilen + "\n};\n")


def pruefen():
    """Nimmt Fassungen aus der Liste, die nicht mehr zum Original passen. Die Dateien löscht es nicht, es nennt sie nur."""
    alt, merker = lesen(), merker_lesen()
    gut, weg = {}, []
    for k, v in alt.items():
        o = os.path.join(ORIGINALE, k[2:] + ".webp")
        if k in merker and os.path.exists(o) and gleiches_bild(o, merker[k]) and os.path.exists(os.path.join(GROSS, k[2:] + ".webp")):
            gut[k] = v
        else:
            weg.append(k)
    if weg:
        schreiben(gut)
        merker_schreiben({k: merker[k] for k in gut})
        print("Großansicht:", len(weg), "Fassungen passen nicht mehr zum Original und sind aus js/welten-bilder-gross.js raus:", ", ".join(weg))
        print("  Bitte ?v= von js/welten-bilder-gross.js in den HTML-Seiten erhöhen und die Dateien in assets/welten/gross/b/ löschen.")
    else:
        print("Großansicht:", len(gut), "Fassungen passen zu ihren Originalen")
    return weg


def uebernehmen(ordner):
    liste, merker = lesen(), merker_lesen()
    os.makedirs(GROSS, exist_ok=True)

    def eins(datei):
        name = datei[:-5]
        o = os.path.join(ORIGINALE, datei)
        if not os.path.exists(o):
            return name, None
        im = Image.open(os.path.join(ordner, datei)).convert("RGB")
        if im.width > GROESSE[0] or abs(im.width / im.height - 1.6) > 0.005:
            im = im.resize(GROESSE, Image.LANCZOS)   # kleinere 16:10-Bilder (z. B. 2560 x 1600) bleiben, wie sie sind
        ziel = os.path.join(GROSS, datei)
        im.save(ziel, "WEBP", quality=80, method=5)
        with Image.open(o) as orig:
            wo, sicher = lage(orig, im)
        if sicher < 0.6:
            print("Lage unsicher (%.2f), bitte ansehen: %s %s" % (sicher, name, wo))
        return name, [[pruefwert(ziel)] + wo, base64.b64encode(graubild(o)).decode("ascii")]

    dateien = sorted(f for f in os.listdir(ordner) if f.endswith(".webp"))
    with ThreadPoolExecutor(6) as x:
        for name, wert in x.map(eins, dateien):
            if wert is None:
                print("kein Original, weggelassen:", name)
            else:
                liste["b/" + name] = wert[0]
                merker["b/" + name] = wert[1]
    schreiben(liste)
    merker_schreiben(merker)
    mb = sum(os.path.getsize(os.path.join(GROSS, f)) for f in os.listdir(GROSS)) / 1e6
    print(len(dateien), "übernommen,", len(liste), "in der Liste,", round(mb), "MB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    if sys.argv[1] == "--pruefen":
        pruefen()
    else:
        uebernehmen(sys.argv[1])
