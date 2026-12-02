"""Baut die leicht korrigierten Schriften der Seite (assets/fonts/*.woff2).

Warum: In Barlow, Anton und Comic Neue sitzt der Punkt auf dem i (und j) so
knapp über dem Strich, dass er bei kleiner Schrift mit ihm verschmilzt – das
i sieht dann aus wie ein l oder ein großes I. Und das große Y von Comic Neue
(Lese-Schrift der Geschichte) hat keinen geraden Strich nach unten, sondern
läuft schräg nach links aus wie ein kleines y.

Was das Skript macht:
  1. i und j: Der Punkt wandert ein Stück nach oben (Lücke zum Strich etwa
     0,11 em statt 0,05–0,09 em). In den fetten Schnitten wird er dabei ein
     wenig kleiner, damit er nicht zu weit über die anderen Buchstaben ragt.
  2. Comic Neue Y: neu aufgebaut aus drei runden Strichen in der Strichstärke
     der Schrift – zwei Arme oben wie bisher, darunter ein gerader Stamm mit
     rundem Ende (bei der kursiven Schrift schräg wie alle Buchstaben).
  3. Hinting der geänderten Zeichen wird entfernt (es passt nicht mehr zu
     den neuen Umrissen), Name der Schrift bekommt den Zusatz „MUDE“,
     Ausgabe als WOFF2 mit lateinischen Zeichen.

Alle Schriften stehen unter der SIL Open Font License 1.1 (ohne reservierte
Namen) – ändern und mitliefern ist erlaubt; die Lizenz liegt in
assets/fonts/OFL-*.txt.

Aufruf:
    python tools/build-schriften.py <Ordner mit den Original-TTFs>

Die Originale kommen aus https://github.com/google/fonts (ofl/barlow,
ofl/anton, ofl/comicneue) und heißen dort z. B. Barlow-Regular.ttf.
Benötigt: pip install fonttools brotli skia-pathops
"""
import math
import os
import sys

import pathops
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "..", "assets", "fonts")

# Datei, Ausgabe-Name, Lücke i-Punkt (in em), Größe des Punkts (1 = wie bisher),
# nur in der Höhe stauchen (Anton: breiter Punkt bleibt breit), Y neu bauen
SCHRIFTEN = [
    ("Barlow-Regular.ttf", "barlow-400", 0.112, 0.95, False, False),
    ("Barlow-Medium.ttf", "barlow-500", 0.112, 0.90, False, False),
    ("Barlow-SemiBold.ttf", "barlow-600", 0.112, 0.88, False, False),
    ("Barlow-Bold.ttf", "barlow-700", 0.112, 0.90, False, False),
    ("Anton-Regular.ttf", "anton-400", 0.070, 0.88, True, False),
    ("ComicNeue-Regular.ttf", "comicneue-400", 0.105, 1.00, False, True),
    ("ComicNeue-Bold.ttf", "comicneue-700", 0.095, 0.92, False, True),
    ("ComicNeue-Italic.ttf", "comicneue-400i", 0.100, 1.00, False, True),
]

# Latein, Latein erweitert, Satzzeichen, Währungen, Pfeile (→ steht im Text)
UNICODES = ("U+0000-024F,U+0259,U+02B0-02FF,U+0300-036F,U+1E00-1EFF,U+2000-206F,"
            "U+2070-209F,U+20A0-20CF,U+2100-214F,U+2190-21FF,U+2212,U+2215,U+FEFF,U+FFFD")


# ---------------------------------------------------------------- Hilfen
def umrisse(glyphset, name):
    """Liste der Konturen eines Zeichens als Aufnahme (Bauteile aufgelöst)."""
    rp = DecomposingRecordingPen(glyphset)
    glyphset[name].draw(rp)
    konturen, aktuell = [], []
    for op, args in rp.value:
        aktuell.append((op, args))
        if op in ("closePath", "endPath"):
            konturen.append(aktuell)
            aktuell = []
    return konturen


def box(kontur):
    pts = [p for _, args in kontur for p in args]
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def zeichne(konturen, pen, transform=None):
    for kontur in konturen:
        for op, args in kontur:
            if transform:
                args = tuple(transform(p) for p in args)
            getattr(pen, op)(*args)


def speichere_glyphe(font, name, konturen_oder_pfad):
    """Schreibt neue Umrisse (quadratisch, wie TrueType es will) ins Zeichen."""
    glyf = font["glyf"]
    tt = TTGlyphPen(None)
    pen = Cu2QuPen(tt, max_err=1.0, reverse_direction=False)
    if isinstance(konturen_oder_pfad, pathops.Path):
        konturen_oder_pfad.draw(pen)
    else:
        zeichne(konturen_oder_pfad, pen)
    neu = tt.glyph()
    neu.recalcBounds(glyf)
    glyf[name] = neu
    breite, _ = font["hmtx"][name]
    font["hmtx"][name] = (breite, neu.xMin if neu.numberOfContours else 0)


# ------------------------------------------------------- 1. i- und j-Punkt
def punkt_hoeher(font, zeichen, luecke_em, groesse, nur_hoehe, schraeg):
    cmap = font.getBestCmap()
    name = cmap[ord(zeichen)]
    gs = font.getGlyphSet()
    konturen = umrisse(gs, name)
    if len(konturen) != 2:
        print("  !", zeichen, "hat", len(konturen), "Konturen – übersprungen")
        return None
    boxen = [box(k) for k in konturen]
    punkt_i = max(range(2), key=lambda k: boxen[k][1])  # der höhere Teil ist der Punkt
    stamm = boxen[1 - punkt_i]
    px0, py0, px1, py1 = boxen[punkt_i]
    upm = font["head"].unitsPerEm

    cx, cy = (px0 + px1) / 2, (py0 + py1) / 2
    sx = 1.0 if nur_hoehe else groesse
    sy = groesse
    neue_unterkante = stamm[3] + luecke_em * upm
    neue_cy = neue_unterkante + (py1 - py0) * sy / 2
    dy = neue_cy - cy
    dx = dy * schraeg  # kursiv: beim Hochrücken mit der Schräge mitwandern

    def trafo(p):
        return (cx + dx + (p[0] - cx) * sx, neue_cy + (p[1] - cy) * sy)

    neue = list(konturen)
    neue[punkt_i] = [(op, tuple(trafo(p) for p in args)) for op, args in konturen[punkt_i]]
    speichere_glyphe(font, name, neue)
    return name, round(py0), round(neue_unterkante), round(stamm[3])


# ------------------------------------------------- 2. Comic Neue: neues Y
def kreis(pfad_pen, mx, my, r):
    k = 0.5522847498 * r
    pfad_pen.moveTo((mx + r, my))
    pfad_pen.curveTo((mx + r, my + k), (mx + k, my + r), (mx, my + r))
    pfad_pen.curveTo((mx - k, my + r), (mx - r, my + k), (mx - r, my))
    pfad_pen.curveTo((mx - r, my - k), (mx - k, my - r), (mx, my - r))
    pfad_pen.curveTo((mx + k, my - r), (mx + r, my - k), (mx + r, my))
    pfad_pen.closePath()


def kapsel(a, b, r):
    """Runder Strich von a nach b mit halber Strichstärke r.

    Rechteck und die zwei Kreise sind eigene Pfade und werden vereinigt –
    in einem Pfad könnten sich gegenläufige Konturen gegenseitig auslöschen.
    """
    vx, vy = b[0] - a[0], b[1] - a[1]
    laenge = math.hypot(vx, vy)
    nx, ny = -vy / laenge * r, vx / laenge * r
    rechteck = pathops.Path()
    pen = rechteck.getPen()
    pen.moveTo((a[0] + nx, a[1] + ny))
    pen.lineTo((b[0] + nx, b[1] + ny))
    pen.lineTo((b[0] - nx, b[1] - ny))
    pen.lineTo((a[0] - nx, a[1] - ny))
    pen.closePath()
    ganz = rechteck
    for m in (a, b):
        rund = pathops.Path()
        kreis(rund.getPen(), m[0], m[1], r)
        ganz = pathops.op(ganz, rund, pathops.PathOp.UNION)
    return ganz


def neues_y(font, schraeg):
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    name_y, name_t = cmap[ord("Y")], cmap[ord("T")]

    def gerade(p):   # kursiv -> aufrecht
        return (p[0] - p[1] * schraeg, p[1])

    def kursiv(p):   # aufrecht -> kursiv
        return (p[0] + p[1] * schraeg, p[1])

    # Strichstärke aus dem Stamm des T: aufrecht gestellt und in 300 Höhe
    # mit einem dünnen waagrechten Streifen geschnitten
    t_pfad = pathops.Path()
    gs[name_t].draw(TransformPen(t_pfad.getPen(), (1, 0, -schraeg, 1, 0, 0)))
    streifen = pathops.Path()
    sp = streifen.getPen()
    sp.moveTo((-2000, 295))
    sp.lineTo((4000, 295))
    sp.lineTo((4000, 305))
    sp.lineTo((-2000, 305))
    sp.closePath()
    schnitt = pathops.op(t_pfad, streifen, pathops.PathOp.INTERSECTION)
    sx0, _, sx1, _ = schnitt.bounds
    staerke = sx1 - sx0
    r = staerke / 2

    y_pts = [gerade(p) for k in umrisse(gs, name_y) for _, args in k for p in args]
    oben = max(p[1] for p in y_pts)
    unten = min(p[1] for p in y_pts)
    xmin = min(p[0] for p in y_pts)
    xmax = max(p[0] for p in y_pts)
    mitte_x = (xmin + xmax) / 2
    # Mittelpunkt der runden Enden oben: höchster Punkt links/rechts, r tiefer
    links = max((p for p in y_pts if p[0] < mitte_x), key=lambda p: p[1])
    rechts = max((p for p in y_pts if p[0] > mitte_x), key=lambda p: p[1])
    a_links = (links[0], links[1] - r)
    a_rechts = (rechts[0], rechts[1] - r)
    stamm_x = (a_links[0] + a_rechts[0]) / 2
    fuss = (stamm_x, unten + r)

    # Treffpunkt der Arme: Innenwinkel wie beim alten Y etwa bei 42 % der Höhe
    kerbe = 0.42 * oben
    treff_y = kerbe - 2 * r
    for _ in range(4):
        theta = math.atan2(stamm_x - a_links[0], a_links[1] - treff_y)
        treff_y = kerbe - r / math.sin(theta)
    treff = (stamm_x, treff_y)

    teile = [kapsel(a_links, treff, r), kapsel(a_rechts, treff, r), kapsel(treff, fuss, r)]
    ganz = teile[0]
    for t in teile[1:]:
        ganz = pathops.op(ganz, t, pathops.PathOp.UNION)

    # Drehrichtung wie beim alten Y (TrueType: Außenkontur im Uhrzeigersinn)
    alt = pathops.Path()
    gs[name_y].draw(alt.getPen())
    im_uhrzeigersinn = alt.clockwise

    if schraeg:
        schief = pathops.Path()
        ganz.draw(TransformPen(schief.getPen(), (1, 0, schraeg, 1, 0, 0)))
        ganz = schief
    ganz = pathops.simplify(ganz, clockwise=im_uhrzeigersinn)

    speichere_glyphe(font, name_y, ganz)
    return name_y, round(staerke), round(treff_y), round(kerbe)


# ---------------------------------------------------------- 3. Drumherum
def hinting_weg(font, namen):
    for n in namen:
        g = font["glyf"][n]
        if hasattr(g, "program"):
            from fontTools.ttLib.tables import ttProgram
            g.program = ttProgram.Program()
            g.program.fromBytecode(b"")


def umbenennen(font):
    """Familienname bekommt den Zusatz „MUDE“ (zeigt: geänderte Fassung)."""
    name = font["name"]
    familie = (name.getDebugName(16) or name.getDebugName(1) or "").strip()
    if not familie:
        return
    for rec in name.names:
        alt = rec.toUnicode()
        if rec.nameID in (1, 4, 16, 18) and familie in alt:
            rec.string = alt.replace(familie, familie + " MUDE", 1)
        elif rec.nameID == 6:
            kurz = familie.replace(" ", "")
            rec.string = alt.replace(kurz, kurz + "MUDE", 1)
        elif rec.nameID == 3:
            rec.string = alt + ";MUDE"


def baue(quelle_ordner):
    os.makedirs(ZIEL, exist_ok=True)
    for datei, ausgabe, luecke, groesse, nur_hoehe, y_neu in SCHRIFTEN:
        pfad = None
        for kandidat in os.listdir(quelle_ordner):
            if kandidat.endswith(datei):
                pfad = os.path.join(quelle_ordner, kandidat)
        if not pfad:
            print("fehlt:", datei)
            continue
        font = TTFont(pfad)
        schraeg = math.tan(math.radians(-font["post"].italicAngle))
        geaendert = []
        for z in "ij":
            erg = punkt_hoeher(font, z, luecke, groesse, nur_hoehe, schraeg)
            if erg:
                geaendert.append(erg[0])
                print(f"  {datei:24s} {z}: Punkt unten {erg[1]} -> {erg[2]} (Strich endet bei {erg[3]})")
        if y_neu:
            erg = neues_y(font, schraeg)
            geaendert.append(erg[0])
            print(f"  {datei:24s} Y neu: Strich {erg[1]}, Treffpunkt {erg[2]}, Kerbe {erg[3]}")
        hinting_weg(font, geaendert)
        umbenennen(font)

        opt = Options()
        opt.flavor = "woff2"
        opt.layout_features = ["*"]
        opt.name_IDs = ["*"]
        opt.name_languages = ["*"]
        opt.notdef_outline = True
        opt.glyph_names = False
        opt.hinting = True
        sub = Subsetter(opt)
        from fontTools.subset import parse_unicodes
        sub.populate(unicodes=parse_unicodes(UNICODES))
        sub.subset(font)
        font.flavor = "woff2"
        ziel = os.path.join(ZIEL, ausgabe + "-mude.woff2")
        font.save(ziel)
        print(f"-> {os.path.relpath(ziel, os.path.join(HIER, '..'))} ({os.path.getsize(ziel) // 1024} KB)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    baue(sys.argv[1])
