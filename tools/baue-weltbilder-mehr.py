#!/usr/bin/env python3
"""Macht aus den Bildern der "MUDE Weltenbearbeitung" die zusätzlichen Weltbilder der Webseite.

Aufruf:

    python3 tools/baue-weltbilder-mehr.py <welten.json> <bilder-ordner> <thumbs-ordner>

  <welten.json>    alle Welten der Bearbeitungs-Seite (Liste von {"id", "data"})
  <bilder-ordner>  Ordner mit den Bild-Dateien der Bearbeitungs-Seite (Dateiname = Asset-Kennung, z. B. 127a46….jpg)
  <thumbs-ordner>  Ordner mit thumbs0.json … thumbs3.json (kleine Fassungen der älteren Bilder, nur nach Dateiname)

Nur einzelne Welten ergänzen (alle anderen Einträge und Bilder bleiben, wie sie sind – dann reichen die Bild-Dateien dieser Welten):

    python3 tools/baue-weltbilder-mehr.py <welten.json> <bilder-ordner> <thumbs-ordner> --nur erde-1161,welt-film-spider-2211

Schreibt:
  assets/welten/b/<welt>-<n>.webp          Bild, längste Seite höchstens 1600 px (nie vergrößert), Qualität 90
  assets/welten/klein/b/<welt>-<n>.webp    kleine Fassung 384 x 384, ganzes Bild mit dunklem Rand
  js/welten-bilder-mehr.js                 window.MUDE_WELTBILDER_MEHR (Liste; js/welten-bilder.js hängt sie an W.alle(id))

Regeln: nur genau gleiche Bilder (gleiche Prüfsumme) und Bilder, die einem schon vorhandenen Webseitenbild der Welt
zum Verwechseln gleichen, werden nicht doppelt aufgenommen; alles andere kommt auf die Webseite. Das Hauptbild der Bearbeitungs-Seite (Feld haupt) steht zuerst.
Die Reihenfolge der Weltbilder in js/welten-bilder.js (Spiegel-Gang, Atlas) bleibt unberührt.
"""
import base64
import glob
import hashlib
import io
import json
import os
import re
import subprocess
import sys

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WELTEN, BILDER, THUMBS = sys.argv[1], sys.argv[2], sys.argv[3]
NUR = set(sys.argv[5].split(",")) if len(sys.argv) > 5 and sys.argv[4] == "--nur" else None
ZIEL = os.path.join(ROOT, "assets", "welten")
os.makedirs(os.path.join(ZIEL, "b"), exist_ok=True)
os.makedirs(os.path.join(ZIEL, "klein", "b"), exist_ok=True)

rows = json.load(open(WELTEN, encoding="utf-8"))
if NUR:
    rows = [r for r in rows if r["id"] in NUR]
    if len(rows) != len(NUR):
        sys.exit("Nicht gefunden: " + ", ".join(sorted(NUR - {r["id"] for r in rows})))
thumbs = {}
for f in glob.glob(os.path.join(THUMBS, "thumbs*.json")):
    thumbs.update(json.load(open(f, encoding="utf-8")))


def laden_asset(kennung):
    fs = glob.glob(os.path.join(BILDER, kennung + ".*"))
    return Image.open(fs[0]) if fs else None


def laden_thumb(datei):
    key = re.sub(r"\.[^.]+$", "", str(datei or ""))
    v = thumbs.get(key)
    if not v:
        return None
    return Image.open(io.BytesIO(base64.b64decode(v.split(",", 1)[1])))


def klein_zeichen(im):
    g = im.convert("L").resize((16, 16), Image.BILINEAR)
    return list(g.tobytes())


def aehnlich(a, b):
    x, y = klein_zeichen(a), klein_zeichen(b)
    return sum(abs(p - q) for p, q in zip(x, y)) / 256.0 < 14


def skaliert(im, lang):
    im = im.convert("RGB")
    s = lang / max(im.size)
    if s < 1:
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    return im


def webseitenbild(welt_id):
    out = []
    for f in glob.glob(os.path.join(ZIEL, welt_id + ".webp")) + glob.glob(os.path.join(ZIEL, welt_id + "-foto.webp")):
        out.append(Image.open(f))
    return out


mehr, gesehen, zaehler = [], {}, {"Asset": 0, "Vorschau": 0, "doppelt": 0, "gleich wie Webseite": 0, "ohne Datei": 0}
for z in sorted(rows, key=lambda r: r["id"]):
    w = z["data"]
    bl = w.get("bilder") or []
    if not bl:
        continue
    ok, web = [], None
    for b in bl:
        im = laden_asset(b["asset"]) if b.get("asset") else laden_thumb(b.get("datei"))
        if im is None:
            zaehler["ohne Datei"] += 1
            continue
        quelle = "Asset" if b.get("asset") else "Vorschau"
        h = hashlib.sha256(im.convert("RGB").tobytes()).hexdigest()
        if h in gesehen and gesehen[h] == z["id"]:
            zaehler["doppelt"] += 1
            print("weggelassen (genau dasselbe Bild):", z["id"], b.get("asset") or b.get("datei"))
            continue
        gesehen[h] = z["id"]
        if web is None:
            web = webseitenbild(z["id"])
        if any(aehnlich(im, x) for x in web):
            zaehler["gleich wie Webseite"] += 1
            continue
        ok.append((im, b, quelle))   # KI-markierte Bilder (Feld ki) werden mit "kb" gespeichert und nirgends gezeigt, nur im Reiter "KI-Bilder"
    for n, (im, b, quelle) in enumerate(ok, 1):
        name = "%s-%d" % (z["id"], n)
        skaliert(im, 1600).save(os.path.join(ZIEL, "b", name + ".webp"), "WEBP", quality=90, method=6)
        # kleine Fassung: quadratisch, das ganze Bild mit dunklem Rand (nichts wird abgeschnitten, z. B. keine Köpfe)
        ImageOps.pad(skaliert(im, 384), (384, 384), Image.LANCZOS, color=(5, 6, 12)).save(os.path.join(ZIEL, "klein", "b", name + ".webp"), "WEBP", quality=85, method=6)
        e = {"id": z["id"], "datei": "b/" + name, "alt": str(w.get("name") or w.get("titel") or z["id"])}
        m = re.match(r"^Erde[- ]([0-9A-Za-z]+)$", str(w.get("titel") or ""))
        if m and "erde-" + m.group(1) != z["id"]:
            e["k"] = "erde-" + m.group(1)  # Schlüssel der Tabelle, wenn er von der Kennung abweicht
        if b.get("ki"):
            e["kb"] = True   # KI-Bild: nur im Reiter "KI-Bilder" der Tabelle zu sehen
        elif b.get("haupt"):
            e["haupt"] = True
        if b.get("quelle"):
            e["quelle"] = str(b["quelle"])
        mehr.append(e)
        zaehler[quelle] += 1

if NUR:
    if zaehler["ohne Datei"]:
        sys.exit("Bild-Dateien fehlen – js/welten-bilder-mehr.js bleibt unverändert: %s" % zaehler)
    alt = open(os.path.join(ROOT, "js", "welten-bilder-mehr.js"), encoding="utf-8").read()
    mehr += [e for e in json.loads(alt[alt.index("=") + 1:].rstrip().rstrip(";")) if e["id"] not in NUR]
mehr.sort(key=lambda e: (e["id"], 0 if e.get("haupt") else 1, e["datei"]))
js = "/* Zusätzliche Weltbilder aus der Weltenbearbeitung. Automatisch erzeugt von tools/baue-weltbilder-mehr.py, nicht von Hand ändern. */\nwindow.MUDE_WELTBILDER_MEHR = " + json.dumps(mehr, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(ROOT, "js", "welten-bilder-mehr.js"), "w", encoding="utf-8").write(js)
print(len(mehr), "Bilder bei", len({e["id"] for e in mehr}), "Welten", zaehler)
tot = sum(os.path.getsize(f) for f in glob.glob(os.path.join(ZIEL, "b", "*.webp")) + glob.glob(os.path.join(ZIEL, "klein", "b", "*.webp")))
print(round(tot / 1024 / 1024, 1), "MB")
# Großansicht: Fassungen, deren Original ausgetauscht wurde, aus der Liste nehmen
subprocess.run([sys.executable, os.path.join(ROOT, "tools", "baue-weltbilder-gross.py"), "--pruefen"], check=False)
