#!/usr/bin/env python3
"""Führt die Daten des Multiversums zu js/multiversum-daten.js zusammen.

Aufruf (im Ordner "MVD Web"):

    python tools/build-multiversum-daten.py             # bauen
    python tools/build-multiversum-daten.py --bericht   # zusätzlich zeigen, was mit jedem Eintrag passiert ist
    python tools/build-multiversum-daten.py --welten <welten.json>
                                                        # nach Änderungen in der Weltenbearbeitung: deren Angaben übernehmen

Quellen (alle im Ordner content/):

  multiversum-lexikon.md           Bastis Lexikon – die HAUPTQUELLE. Welche Welten es
                                   gibt, wie sie heißen und wohin sie gehören, steht hier.
  multiversum-weltenbearbeitung.json
                                   Angaben der Weltenbearbeitung zu genau diesen Welten,
                                   aber nur, wo sie vom Lexikon abweichen (Offiziell-Grad,
                                   Status, Beschreibung, Helden, Ereignisse, Orte,
                                   Erstauftritt, Datum, Schöpfer, Typ, Extra). Sie haben
                                   VORRANG: Weltenbearbeitung und Webseite zeigen immer
                                   dasselbe (Nutzer, 21.12.2026). Nicht von Hand ändern –
                                   „--welten“ schreibt die Datei neu. <welten.json> ist
                                   dieselbe Datei wie bei tools/export-welten-fuer-tabelle.py.
  multiversum-mittelkap.json       MittelKaps Datenbank (DEFAULT_UNIVERSES) – die
                                   ERGÄNZUNG. Seine Beschreibungen kommen als
                                   zusätzlicher Text dazu, nichts wird ersetzt.
  multiversum-marvel-database.json Nachschlage-Ergebnis aus der Marvel Database
                                   (Titel und Status je Nummer).
  multiversum-datenabgleich.md     Die Korrekturliste. Sie ist unten als Tabellen
                                   eingetragen (KORREKTUREN) – wer dort etwas
                                   ändert, ändert es bitte auch hier.

Mit „--aus-daten-ordner“ werden die drei Dateien vorher aus dem Ordner "Daten" neben
dem Repo nach content/ geholt (so wie bei Basti). Früher ging das von selbst. Seit
content/ neuer ist als dieser Ordner (Orte und Planeten vom Dezember 2026), würde das
neue Einträge löschen – darum nur noch auf Wunsch (23.12.2026).

Was herauskommt (js/multiversum-daten.js, window.MUDE_MULTIVERSUM):

  universen   alle Realitäten, zusammengeführt über die Erde-Nummer. Jede trägt
              dazu: erde („Erde-616“) und untertitel (deutscher Kurzname) für die
              Beschriftung, unlogisch (Grund, falls „Unlogisches ausblenden“ sie
              versteckt), groesse (0…1, wie viel es dort gibt – so groß ist ihre
              Galaxie), sonder (welche der fünf Sonderorte dort belegt sind) und
              jahr (Erscheinungsjahr als Zahl)
  planeten    Planeten, Monde und Welten – jeder hängt an seinem Universum (heim)
  reiche      die zehn Reiche, Dimensionen und Orte auf der Erde – ebenso
  wesen       kosmische Wesen und Wächter
  zeitleiste, wusstest   Zeitleiste 1939–2027 und die „Wusstest du?“-Sätze

Die Lage auf der Karte und die Entfernung zu MUDE stehen NICHT hier: die
rechnet js/multiversum.js aus (fest über Seeds), damit Bild und Zahl immer
zusammenpassen.
"""

import json
import pathlib
import re
import shutil
import sys

from offiziell_grad import nummer_quelle, offiziell_grad

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
LEXIKON = CONTENT / "multiversum-lexikon.md"
MITTELKAP = CONTENT / "multiversum-mittelkap.json"
DATENBANK = CONTENT / "multiversum-marvel-database.json"
WELTENBEARBEITUNG = CONTENT / "multiversum-weltenbearbeitung.json"
ZIEL = ROOT / "js" / "multiversum-daten.js"
AUSSEN = ROOT.parent / "Daten"

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except AttributeError:
    pass

BERICHT = "--bericht" in sys.argv
WELTEN_DUMP = pathlib.Path(sys.argv[sys.argv.index("--welten") + 1]) if "--welten" in sys.argv else None
NR = r"(?:TRN)?\d+[A-Z]?"


# ============================================================================
# KORREKTUREN – aus content/multiversum-datenabgleich.md (Stand 28.11.2026)
# ============================================================================

# --- Abschnitt 3: MittelKaps Nummer ist falsch -> richtige Nummer -------------
MK_NUMMER = {
    "Erde-41633": "43166",      # Kahhori & der Tesserakt
    "Erde-56337": "TRN1092",    # Hela findet die Zehn Ringe
    "Erde-91918": "TRN1093",    # Avengers im Jahr 1602 (MCU)
    "Erde-94241": "625",        # Nebula im Nova Corps
    "Erde-82432": "TRN1089",    # Peter Quill greift die Erde an
    "Erde-665": "TRN1492",      # Agatha in Hollywood
    "Erde-688": "688B",         # Sony's Spider-Man Universe
    "Erde-TRN871": "1226",      # Hit-Monkey (zusammen mit M.O.D.O.K.)
    "Erde-TRN892": "21642",     # Spidey und seine Super-Freunde
    "Erde-TRN1013": "32102",    # Moon Girl and Devil Dinosaur
    "Erde-TRN646": "17741",     # Marvel Future Avengers
    "Erde-96099": "652975",     # Pryde of the X-Men
    "Erde-700089": "17372",     # The Gifted
    "Erde-917": "135263",       # Fantastic Four: World's Greatest Heroes
    "Erde-199673": "2772",      # Doctor Strange: The Sorcerer Supreme
    "Erde-2772": "10022",       # Planet Hulk
    "Erde-10022": "11080",      # Marvel Universe vs. The Punisher (Nummer laut Wikipedia)
    "Erde-1031": "41001",       # X-Men: The End (Nummer laut Wikipedia)
    "Erde-16101": "15866",      # Fan4stic (Konzept) – doppelt, Fant4stic ist 15866
    "Erde-791218": "600043",    # Captain America (1979)
    "Erde-600043": "634962",    # Silver Surfer (90er)
    "Erde-5106": "96173",       # Doctor Strange (1978)
    "Erde-96173": "700029",     # Generation X (1996)
    "Erde-8306": "5724",        # Nick Fury (1998)
    "Erde-61608": "58460",      # Man-Thing (2005)
    "Erde-12091": "71166",      # Fantastic Four: The End
    "Erde-1081": "8101",        # Marvel Apes
    "Erde-1983": "999",         # Spider-Cat
    "Erde-TRN1200": "TRN1446",  # Marvel Rivals
    "Erde-TRN565": "517",       # Contest of Champions
    "Erde-TRN688": "78149",     # Marvel Strike Force
    "Erde-TRN852": "22145",     # Midnight Suns
    "Erde-TRN814": "38264",     # Marvel's Avengers (Spiel)
    "Erde-TRN912": "21178",     # Marvel's Guardians of the Galaxy (Spiel)
    "Erde-TRN011": "6109",      # Ultimate Alliance 1 & 2 (Teil 1)
    # Schreibweisen mit Zusatz
    "Erde-199999 (im Film auch 616)": "199999",
    "Erde-20051 / 20052": "20051",
}

# --- Abschnitt 3: „keine Nummer gefunden“ -> Eintrag bleibt, aber ohne Nummer --
MK_OHNE_NUMMER = {
    "Erde-625",          # Mysterio gewinnt
    "Erde-TRN1068",      # Iron Man und seine fantastischen Freunde
    "Erde-135263",       # Iron Man: Rise of Technovore
    "Erde-10102",        # Thor: Tales of Asgard
    "Erde-7192",         # Fantastic Four: 1234
    "Erde-3290",         # Skrull Kill Krew
    "Erde-5555 (Conan)", # Hyborisches Zeitalter – gehört zur Vergangenheit von 616
    "Erde-TRN732",       # Loki-Zweig
    "Erde-13863",        # Avengers Confidential
    "Erde-50232",        # Mutant X (TV)
    "Erde-80920",        # Hulk Vs.
}

# --- Abschnitt 3: „streichen“ ---------------------------------------------------
MK_STREICHEN = {"Erde-19919", "Erde-000", "Erde-2600"}

# --- „Nummer richtig, Beschreibung falsch“: Steckbrief ja, Text nein -----------
MK_TEXT_FALSCH = {"Erde-818"}

# --- Im Abgleich nicht erwähnt, Beschreibung passt aber nicht zum Lexikon.
#     Der Text kommt mit, wird aber als ungeprüft gekennzeichnet. ---------------
MK_ZWEIFEL = {"Erde-6606", "Erde-2109"}

# --- MittelKaps Eintrag gehört zu einem Lexikon-Eintrag ohne Nummer ------------
MK_ZU_LEXIKON = {"Erde-8810": "x:aeltere-filme"}   # Fantastic Four (1994)

# --- MUDE-eigene Einträge (bleiben drin, sind keine Marvel-Welten) --------------
MK_EIGEN = {"Erde-31081939": "mude", "Delta-38 E": "delta38"}

# --- Abschnitt 1: Korrekturen an Bastis Lexikon ---------------------------------
WHAT_IF = [   # Nummern der What-If…?-Folgen (im Lexikon fehlten sie)
    ("82111", "Captain Carter"),
    ("21818", "T'Challa als Star-Lord"),
    ("51825", "Die Avengers werden ermordet"),
    ("91233", "Strange Supreme"),
    ("89521", "MCU-Zombies"),
    ("32938", "Killmonger rettet Tony Stark"),
    ("72124", "Party-Thor"),
    ("29929", "Infinity Ultron"),
    ("TRN1089", "Peter Quill greift die Avengers an"),
    ("625", "Nebula im Nova Corps"),
    ("43166", "Kahhori"),
    ("TRN1092", "Hela mit den Zehn Ringen"),
    ("TRN1093", "Avengers 1602"),
    ("TRN1492", "Agatha in Hollywood"),
]


# ============================================================================
# Zuordnung zu den Kategorien des Filters
# ============================================================================
KATEGORIEN = [
    ("haupt", "Hauptuniversen"),
    ("comic", "Comic-Realitäten"),
    ("spider", "Spider-Verse"),
    ("mcu", "MCU & What If…?"),
    ("film", "Filme (außerhalb MCU)"),
    ("serie", "Serien & Animation"),
    ("spiel", "Videospiele"),
    ("medien", "Weitere Medien"),
    ("planet", "Planeten & Monde"),
    ("reich", "Reiche & Dimensionen"),
    ("wesen", "Kosmische Wesen"),
    ("mude", "MUDE & Creator"),
    ("zufall", "Zufallswelten"),
]
ABSCHNITT_KAT = {"A1": "haupt", "A2": "comic", "A3": "comic", "A4": "spider", "A5": "mcu",
                 "A6": "film", "A7": "serie", "A8": "spiel", "A9": "medien", "A10": "comic"}
# Die Hauptuniversen liegen ganz nah an MUDE (so führt sie auch MittelKap).
HAUPT = ["616", "199999", "1610", "6160", "838", "828"]
# Zweite Kategorie: Die Welt erscheint auch, wenn nur diese Kategorie gewählt ist.
AUCH = {
    "616": ["comic", "spider"], "199999": ["mcu"], "1610": ["comic", "spider"], "6160": ["comic"],
    "838": ["mcu"], "828": ["mcu"], "10005": ["film"],
    # „Siehe auch“ aus dem Lexikon-Abschnitt Spider-Verse
    "928": ["spider"], "90214": ["spider"], "8311": ["spider"], "001": ["spider"], "833": ["spider"],
    "1048": ["spider"], "51778": ["spider"], "6799": ["spider"], "688B": ["spider"],
    "96283": ["spider"], "120703": ["spider"], "15513": ["spiel"], "89521": ["serie"],
}
MK_KAT = {
    "Hauptuniversen (Comics & MCU)": "haupt",
    "MCU What If...? & Abzweigende Zeitlinien": "mcu",
    "Disney+ & TV-Animationsserien": "serie",
    "Weitere Kinofilme & Realserien": "film",
    "Spider-Verse-Universen (Animationsfilme & Erweiterungen)": "spider",
    "Berühmte Comic-Events & Alternative Realitäten": "comic",
    "Videospiele & Besondere Meta-Universen": "spiel",
}

# Kosmische Wesen, die in der Nähe einer bestimmten Welt erscheinen (sonst: im Ring um MUDE)
WESEN_BEI = {
    "Galactus": "616", "Silver Surfer": "828", "Doctor Doom": "616", "Thanos": "199999",
    "Kang / He Who Remains": "6311", "Time Variance Authority (TVA)": "199999",
    "Captain Britain Corps": "6", "Saturnyne": "9", "Council of Reeds": "616", "Exiles": "12",
    "Knull": "616", "Annihilus": "616", "Dormammu": "616", "Mephisto": "616",
    "Molecule Man": "15513", "Beyonder": "15513",
}
# ============================================================================
# Multiversum 2.0: Beschriftung, „unlogisch“, Größe, Sonderorte, Tabelle
# ============================================================================

# Zweite Zeile unter „Erde-…“ auf der Karte: fest vorgegeben, wo der Name aus dem
# Lexikon zu lang oder missverständlich wäre.
UNTERTITEL = {
    "616": "Marvel-Hauptuniversum",
    "199999": "MCU · im Film auch 616",
}

# „Unlogisches ausblenden“ versteckt diese Welten (Vorschlag – der Inhaber bestätigt
# die Liste noch). Zufallswelten der Karte zählen immer dazu, MUDE-Welten nie.
WITZ_META = {
    "8311": "Witz-/Meta-Welt (Tier-Parodie)",
    "665": "Witz-/Meta-Welt (Parodie)",
    "9602": "Witz-/Meta-Welt (DC-Marvel-Mischwelt)",
    "7642": "Witz-/Meta-Welt (Crossover-Sammelwelt)",
    "1218": "Witz-/Meta-Welt (unsere echte Welt)",
}

# Feinfilter (Gruppen und Untergruppen im Filterfeld). Jede Welt bekommt eine
# Untergruppe „unter“; Kinderwelten zusätzlich „kids“ – die blendet „Unlogisches
# ausblenden“ mit aus (Wunsch des Inhabers: Gag-, Kids- und abgedrehte Welten).
KIDS = {"91119", "21642", "17154", "32102", "17741", "14042", "18878", "11429", "13122"}
KIDS_NAME = r"^Iron Man und seine fantastischen Freunde"
REALSERIE = {"17040", "17372", "400005", "51778", "TRN836", "730911"}
REALSERIE_NAME = r"^(Spider-Noir|Mutant X)"
RETRO_ZWEIG = {"13393", "31393", "33489"}     # Zweige in X-Men: TAS und Spider-Man: TAS


def untergruppe(e):
    n, nr, kat = e["name"], e["nr"], e["kat"]
    if "What If" in n and kat in ("mcu", "comic"):
        return "whatif-serie" if kat == "mcu" else "whatif-comic"
    if kat == "haupt":
        return "comic-haupt" if nr in ("616", "1610", "6160") else "mcu-haupt"
    if kat == "comic":
        return "comic-corps" if e["abschnitt"] == "A3" else "comic-alt"
    if kat == "mcu":
        return "mcu-zweige"
    if kat == "serie":
        if nr in KIDS or re.match(KIDS_NAME, n):
            return "anim-kids"
        if nr in REALSERIE or re.match(REALSERIE_NAME, n) or re.match(REALSERIE_NAME, e["titel"]):
            return "realserien"
        if nr in RETRO_ZWEIG or (e.get("jahr") and e["jahr"] < 2000):
            return "anim-retro"
        return "anim-modern"
    return {"film": "filme", "spider": "spider", "spiel": "spiele", "medien": "medien"}[kat]


# Deutsche Namen für Planeten, Reiche, Orte und Wesen (Eigennamen bleiben, wie sie sind).
# Der Originalname steht weiter in „name“, der deutsche in „de“.
DEUTSCH = {
    "Counter-Earth": "Gegenerde", "Halfworld": "Halbwelt", "Battleworld (1984)": "Kampfwelt (1984)",
    "Battleworld (2015)": "Kampfwelt (2015)", "Arakko / Mars": "Arakko (Mars)", "Mond (Blue Area)": "Mond (Blaue Zone)",
    "The Garden": "Der Garten", "Wraithworld": "Wraith-Welt", "Tokyo 2099": "Tokio 2099", "Brood-Welten": "Brut-Welten",
    "Negative Zone": "Negativ-Zone", "Dark Dimension": "Dunkle Dimension", "Limbo (Otherplace)": "Limbo (Anderer Ort)",
    "Mirror Dimension (Spiegeldimension)": "Spiegeldimension", "Quantenreich / Microverse": "Quantenebene / Mikroversum",
    "Microverse (Micronauts)": "Mikroversum (Micronauts)", "Darkforce-Dimension": "Dunkelkraft-Dimension",
    "Otherworld (Avalon)": "Anderswelt (Avalon)", "Mojoverse": "Mojoversum", "Cancerverse": "Krebsversum",
    "Battlerealm": "Kampfreich", "Seelenwelt (Soulworld)": "Seelenwelt", "Omnipotence City und Schattenreich": "Allmachtsstadt und Schattenreich",
    "Hex (Westview)": "Hexenbann (Westview)", "The Void": "Die Leere", "Citadel at the End of Time": "Zitadelle am Ende der Zeit",
    "Gap Junction": "Lücken-Kreuzung", "Weirdworld": "Seltsamwelt", "Nexus of All Realities": "Nexus aller Realitäten",
    "Die „Void“ des Sentry": "Die Leere des Sentry", "Savage Land": "Wildes Land", "Celestial Island": "Insel der Celestials",
    "New Asgard": "Neu-Asgard",
    "One-Above-All": "Der Eine über allen", "Living Tribunal": "Lebendes Tribunal", "Eternity": "Ewigkeit",
    "Death (Mistress Death)": "Der Tod (Herrin Tod)", "Celestials": "Die Himmlischen (Celestials)",
    "Watcher (Uatu)": "Der Beobachter (Uatu)", "Silver Surfer": "Silberner Surfer", "Beyonder": "Der Jenseitige (Beyonder)",
    "Molecule Man": "Molekülmann", "Doctor Doom": "Doktor Doom", "Kang / He Who Remains": "Kang / Er, der bleibt",
    "Time Variance Authority (TVA)": "Zeitvarianz-Behörde (TVA)", "Captain Britain Corps": "Captain-Britain-Korps",
    "Council of Reeds": "Rat der Reeds", "Exiles": "Die Verbannten (Exiles)",
}

# Sonderorte, die nicht als Reich im Lexikon-Teil B3 stehen, aber in den Texten
# des Lexikons belegt sind (Schlüssel: Erde-Bezeichnung -> {Sonderort: Quelle}).
SONDER_TEXT = {
    "Erde-10005": {"tva": "Lexikon: „nach Logans Tod wollte die TVA die Welt löschen“ (Deadpool & Wolverine, 2024; auch Wikipedia)"},
    "Endgame-Zweige": {"tva": "Lexikon: Abzweigungen, „teils von der TVA zurückgesetzt“"},
    "Loki mit dem Tesserakt": {"tva": "MittelKaps Text: Loki „von der Time Variance Authority (TVA) verhaftet“"},
    "Erde-89521": {"quanten": "Lexikon: „Quanten-Virus aus der Quantenebene“"},
}


# Die fünf Sonderorte, die jede Schublade an denselben Stellen zeigt
# (Schlüssel, Anzeigename, Name im Lexikon Teil B3).
SONDERORTE = [
    ("dunkel", "Dunkle Dimension", "Dark Dimension"),
    ("tva", "TVA", "TVA-Hauptquartier"),
    ("quanten", "Quantenebene", "Quantenreich / Microverse"),
    ("anderswelt", "Anderswelt", "Otherworld (Avalon)"),
    ("nexus", "Omniversal Nexus", "Nexus of All Realities"),
]

# Dimensionen, die nicht an Earth-616 hängen
DIM_HEIM = {"Battlerealm": "517", "Cancerverse": "10011", "Mirror Dimension (Spiegeldimension)": "199999"}
# Dimensionen aus den Comics, die auch im MCU eine Rolle spielen (stehen dort mit in der Liste)
DIM_AUCH_MCU = {"Dark Dimension", "Astralebene", "Quantenreich / Microverse", "Seelenwelt (Soulworld)", "Ahnen-Ebene / Djalia",
                "TVA-Hauptquartier", "Olymp", "K'un-Lun", "Die „Void“ des Sentry"}


# ============================================================================
# Helfer
# ============================================================================
def leer(text):
    text = (text or "").strip()
    return "" if text in ("–", "-", "—") else text


def slug(text):
    t = text.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss"), ("ō", "o"), ("ā", "a"), ("'", ""), ("’", "")):
        t = t.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def zellen(zeile):
    return [z.strip() for z in zeile.strip().strip("|").split("|")]


def tabellen(text):
    """Jede Markdown-Tabelle als (Überschrift davor, Spaltennamen, Zeilen als dict)."""
    zeilen = text.splitlines()
    kopfzeile = ""
    i = 0
    while i < len(zeilen):
        z = zeilen[i]
        m = re.match(r"^(#{2,3})\s+(.*)$", z)
        if m:
            kopfzeile = m.group(2).strip()
        if z.startswith("|") and i + 1 < len(zeilen) and re.match(r"^\|\s*-{3}", zeilen[i + 1]):
            spalten = zellen(z)
            reihen = []
            i += 2
            while i < len(zeilen) and zeilen[i].startswith("|"):
                werte = zellen(zeilen[i])
                if len(werte) != len(spalten):
                    sys.exit(f"Lexikon, Zeile {i + 1}: {len(werte)} Zellen statt {len(spalten)}: {zeilen[i][:70]}")
                reihen.append({s: leer(w) for s, w in zip(spalten, werte)})
                i += 1
            yield kopfzeile, spalten, reihen
            continue
        i += 1


def nummern(zelle):
    """'Earth-41633 / 18315 / 66250' -> ['41633', '18315', '66250']; ohne Nummer -> []"""
    if not zelle.startswith("Earth-"):
        return []
    return re.findall(NR, zelle)


def zustand(status, db_status=""):
    """Aus dem Status-Text wird für den Filter 'aktiv', 'zerstoert' oder 'unbekannt'."""
    t = (status or "").lower()
    if re.search(r"zerstört|aufgelöst|gelöscht|ausgelöscht|verschlungen|vernichtet|untergegangen", t):
        return "zerstoert"
    if re.search(r"aktiv|existiert|intakt|wiederhergestellt|beschädigt|verwüstet|in gefahr|gefährdet|"
                 r"verschlossen|beendet|später zum|wechselnd|im wandel|aktuelle hauptwelt|inkursion", t):
        return "aktiv"
    if db_status == "Existing":
        return "aktiv"
    if db_status in ("Destroyed", "Merged"):
        return "zerstoert"
    return "unbekannt"


def sauber(wiki):
    """Wiki-Schreibweise aus einem Titel der Marvel Database entfernen."""
    t = (wiki or "").strip()
    if t.startswith("|"):
        m = re.search(r"Aliases\s*=\s*(.+)$", t)
        t = m.group(1).strip() if m else ""
    t = re.sub(r"\{\{(?:sl|ml)\|([^}|]+)(?:\|[^}]*)?\}\}", r"\1", t)
    t = re.sub(r"\{\{[^}]*\}\}", "", t)
    t = t.replace("''", "").strip(" *")
    return "" if re.match(r"^Earth-" + NR + "$", t) else t


def hol_aktuelle_quellen():
    """Nur mit --aus-daten-ordner: die Quellen aus dem Ordner "Daten" neben dem Repo holen."""
    if "--aus-daten-ordner" not in sys.argv or not AUSSEN.is_dir():
        return
    paare = [("Marvel-Multiversum-Lexikon.md", LEXIKON),
             ("marvel-database-abgleich.json", DATENBANK),
             ("Datenabgleich-Multiversum.md", CONTENT / "multiversum-datenabgleich.md")]
    for name, ziel in paare:
        quelle = AUSSEN / name
        if quelle.exists() and (not ziel.exists() or quelle.read_bytes() != ziel.read_bytes()):
            shutil.copyfile(quelle, ziel)
            print(f"aktualisiert: content/{ziel.name}")
    quelle = AUSSEN / "MITTELKAPDATENmarvel_multiversum_datenbank.html"
    if quelle.exists():
        daten = mittelkap_aus_html(quelle.read_text(encoding="utf-8"))
        neu = json.dumps(daten, ensure_ascii=False, indent=1)
        if not MITTELKAP.exists() or MITTELKAP.read_text(encoding="utf-8") != neu:
            MITTELKAP.write_text(neu, encoding="utf-8", newline="\n")
            print(f"aktualisiert: content/{MITTELKAP.name} ({len(daten)} Einträge)")


def mittelkap_aus_html(html):
    """DEFAULT_UNIVERSES aus MittelKaps HTML-Datei herauslesen."""
    start = html.index("const DEFAULT_UNIVERSES = [")
    block = html[start:html.index("\n    ];", start)]
    liste, cur = [], None
    for zeile in block.splitlines():
        s = zeile.strip()
        if s.startswith("{"):
            cur = {}
        elif s.startswith("}"):
            if cur is not None:
                liste.append(cur)
            cur = None
        elif cur is not None:
            m = re.match(r'^([a-z]+):\s*(".*")\s*,?$', s)
            if m:
                cur[m.group(1)] = json.loads(m.group(2))
    return liste


# ============================================================================
# 1. Lexikon lesen
# ============================================================================
def universum_aus_zeile(z, abschnitt):
    zelle = z.get("Nummer", "")
    nrs = nummern(zelle)
    e = {
        "nr": nrs[0] if nrs else "",
        "nrs": nrs,
        "titel": zelle,
        "name": z.get("Name", ""),
        "abschnitt": abschnitt,
        "medium": z.get("Medium", ""),
        "schoepfer": z.get("Schöpfer / Studio / Entwickler", ""),
        "typ": z.get("Typ", ""),
        "erst": z.get("Erstauftritt", ""),
        "datum": z.get("Release-Datum", ""),
        "status": z.get("Status", ""),
        "helden": z.get("Bekannte Helden", ""),
        "ereignisse": z.get("Wichtige Ereignisse", ""),
        "orte": z.get("Planeten / Orte", ""),
        "alt": z.get("Alte / andere Namen", ""),
        "grad": z.get("Quelle", ""),
        "extra": z.get("Extra-Info", ""),
        "mk": [],
    }
    if e["grad"] in ("unbenannt", "ohne Nummer", ""):
        e["grad"] = "ohne" if not nrs else (e["grad"] or "DB")
    return e


def lies_lexikon(text):
    uni, planeten, reiche, wesen = {}, [], [], []
    extras = {"zeitleiste": [], "mcu": [], "encore": [], "rivals": [], "namen": []}
    doppelt = []
    for kopf, spalten, reihen in tabellen(text):
        code = kopf.split(" ")[0]
        if re.match(r"^A\d+$", code):
            for z in reihen:
                e = universum_aus_zeile(z, code)
                key = e["nr"] or "x:" + slug(e["titel"])
                if code == "A5" and e["nrs"][:2] == ["616", "199999"]:
                    # Die MCU-Hauptwelt: im Handbuch 199999, im Film „616“ – nicht dieselbe Welt wie die Comic-616
                    key, e["nr"], e["nrs"] = "199999", "199999", ["199999"]
                if key in uni:
                    doppelt.append((key, e))
                    continue
                uni[key] = e
        elif code == "B1":
            for z in reihen:
                planeten.append({
                    "id": "planet-" + slug(z["Name"]), "name": z["Name"], "kat": "planet",
                    "bereich": z["Bereich"], "universum": z["Universum"], "ort": z["Ort / Galaxie"], "typ": z["Typ"],
                    "sonne": z["Sonne"], "monde": z["Monde"], "bewohner": z["Bewohner"], "herrscher": z["Herrscher"],
                    "schoepfer": z["Schöpfer"], "erst": z["Erstauftritt"], "datum": z["Release-Datum"],
                    "status": z["Status"], "ereignisse": z["Wichtige Ereignisse"], "medien": z["Film / TV / Spiele"],
                    "extra": z["Extra-Info"],
                })
        elif code == "B2":
            for z in reihen:
                reiche.append({
                    "id": "reich-" + slug(z["Reich"]), "name": z["Reich"], "kat": "reich", "art": "yggdrasil",
                    "typ": "Reich von Yggdrasil", "bewohner": z["Bewohner"], "herrscher": z["Herrscher"],
                    "ereignisse": z["Wichtig"], "medien": z["Im MCU"], "erst": z["Erstauftritt"],
                })
        elif code == "B3":
            for z in reihen:
                reiche.append({
                    "id": "dim-" + slug(z["Name"]), "name": z["Name"], "kat": "reich", "art": "dimension",
                    "typ": z["Typ"], "herrscher": z["Herrscher / Bewohner"], "erst": z["Erstauftritt"],
                    "medien": z["Film / TV / Spiele"], "extra": z["Extra-Info"],
                })
        elif code == "B4":
            for z in reihen:
                reiche.append({
                    "id": "ort-" + slug(z["Ort"]), "name": z["Ort"], "kat": "reich", "art": "ort",
                    "typ": "Ort auf der Erde", "ort": z["Lage"], "herrscher": z["Wer lebt / herrscht dort"],
                    "erst": z["Erstauftritt"], "medien": z["Im MCU / in Filmen"],
                })
        elif code == "B5":
            for z in reihen:
                wesen.append({
                    "id": "wesen-" + slug(z["Wesen / Gruppe"]), "name": z["Wesen / Gruppe"], "kat": "wesen",
                    "typ": z["Rolle"], "erst": z["Erstauftritt"], "schoepfer": z["Schöpfer"],
                    "medien": z["Im MCU / in Filmen"],
                })
        elif kopf.startswith("Teil D"):
            extras["zeitleiste"] = [[z["Jahr"], z["Was kam dazu?"], z["Medium"]] for z in reihen]
        elif kopf.startswith("MCU-Liste"):
            extras["mcu"] = [[z["Titel"], z["Art"], z["Start"], z["Welten / Notiz"]] for z in reihen]
        elif kopf.startswith("Avengers: Endgame"):
            extras["encore"] = reihen
        elif kopf.startswith("Marvel Rivals"):
            extras["rivals"] = [[z["Saison"], z["Start"], z["Inhalt"]] for z in reihen]
        elif kopf.startswith("Namensgeschichte"):
            extras["namen"] = reihen
    m = re.search(r"## Wusstest du\?\n\n((?:- .*\n?)+)", text)
    extras["wusstest"] = [z[2:].strip() for z in m.group(1).splitlines()] if m else []
    return uni, planeten, reiche, wesen, extras, doppelt


# ============================================================================
# 2. Korrekturen am Lexikon (Abgleich, Abschnitt 1)
# ============================================================================
def korrigiere_lexikon(uni, log):
    def umnummern(alt, neu, grad=None, zusatz="", name=None):
        e = uni.pop(alt)
        e["nr"] = neu
        e["nrs"] = [neu] + [n for n in e["nrs"] if n not in (neu, alt)]
        e["titel"] = "Earth-" + neu
        if name:
            e["name"] = name
        if grad:
            e["grad"] = grad
        if zusatz:
            e["alt"] = (e["alt"] + "; " if e["alt"] else "") + zusatz
        uni[neu] = e
        log.append(f"Lexikon: {alt} -> Earth-{neu}")
        return e

    # Earth-688 ist eine Comic-Welt; Sonys Filmwelt ist Earth-688B
    umnummern("688", "688B", zusatz="im Lexikon zuerst als Earth-688 geführt – 688 ist die Comic-Welt „Arachnamorphosis“ (What If…? #88)")

    # Earth-617: läuft in der Marvel Database als Earth-TRN953
    e = uni["617"]
    e["nrs"].append("TRN953")
    e["alt"] = (e["alt"] + "; " if e["alt"] else "") + "in der Marvel Database Earth-TRN953 – 617 steht dort nur als zweiter Name"

    # Earth-312500 ist die Comic-Welt „Spider-Man: Last Stand“
    e = uni["312500"]
    e["alt"] = "im Lexikon zuerst als „Peter-Parker-Variante“ aus Spider-Man: Across the Spider-Verse (2023) geführt"
    e["name"] = "Spider-Man: Last Stand"
    e["medium"] = "Comic"
    e["erst"] = "Amazing Spider-Man Bd. 2 #500"
    e["datum"] = ""
    log.append("Lexikon: Earth-312500 als Comic-Welt „Spider-Man: Last Stand“ geführt")

    # Earth-23291: in der Marvel Database „Secret Wars 2099“
    e = uni["23291"]
    e["alt"] = (e["alt"] + "; " if e["alt"] else "") + "in der Marvel Database „Secret Wars 2099“"

    # Earth-7355 / 8558: inzwischen bestätigt
    e = uni["7355"]
    e["extra"] = "Inzwischen bestätigt: Beide Welten haben eigene Seiten in der Marvel Database (Erstauftritt Avengers: Endgame – Encore)."

    # Your Friendly Neighborhood Spider-Man: Nummer aus MittelKaps Liste, vom Abgleich bestätigt
    umnummern("x:your-friendly-neighborhood-spider-man", "86445", grad="DB",
              name="Your Friendly Neighborhood Spider-Man – eigene Realität der Animationsserie",
              zusatz="im Lexikon ohne Nummer geführt; Earth-86445 laut Marvel Database")

    # ---- What If…?: die Sammelzeile wird durch die einzelnen Welten ersetzt ----
    sammel = uni.pop("x:what-if-welten")
    zombies = umnummern("x:zombie-welt-what-if-marvel-zombies", "89521", grad="DB")
    zombies["name"] = "Zombie-Welt des MCU (What If…? / Marvel Zombies)"
    for nr, name in WHAT_IF:
        if nr in uni:
            continue
        uni[nr] = {
            "nr": nr, "nrs": [nr], "titel": "Earth-" + nr, "name": "What If…?: " + name, "abschnitt": "A5",
            "medium": "TV", "schoepfer": sammel["schoepfer"], "typ": "Parallelwelt aus der Serie What If…?",
            "erst": "What If…? (Serie)", "datum": "", "status": "", "helden": "", "ereignisse": "", "orte": "",
            "alt": "", "grad": "DB",
            "extra": "Eine der Welten aus What If…? (" + sammel["datum"] + "). Erzähler ist der Watcher (Uatu).",
            "mk": [],
        }
        log.append(f"Lexikon: What-If-Welt Earth-{nr} ergänzt ({name})")
    uni["82111"]["schoepfer"] = uni["82111"]["schoepfer"] or sammel["schoepfer"]

    # ---- Spiele: Nummern ergänzt ----
    e = umnummern("x:battlerealm-splitterwelten", "517", name="Marvel Contest of Champions – Battlerealm-Splitterwelten",
                  zusatz="im Lexikon ohne Nummer geführt; der Battlerealm selbst ist Earth-15513")
    e = umnummern("x:marvel-rivals-chronoverse", "TRN1446", grad="DB",
                  zusatz="in der Marvel Database Earth-TRN1446 („Collapsed Timeline“), dazu Earth-TRN1700 (Zombies) und Earth-TRN1931 („Path to Doomsday“)")
    e["nrs"] += ["TRN1700", "TRN1931"]

    rest = uni.pop("x:weitere-spiele-ohne-bekannte-nummer")
    einzeln = [
        ("22145", "Marvel's Midnight Suns", "Firaxis / 2K", "Marvel's Midnight Suns", "02.12.2022", "DB"),
        ("78149", "Marvel Strike Force", "FoxNext / Scopely", "Marvel Strike Force", "2018", "DB"),
        ("TRN765", "Marvel Ultimate Alliance 3: The Black Order", "Team Ninja / Nintendo", "Marvel Ultimate Alliance 3", "19.07.2019", "DB"),
    ]
    for nr, name, wer, erst, datum, grad in einzeln:
        uni[nr] = dict(rest, nr=nr, nrs=[nr], titel="Earth-" + nr, name=name, schoepfer=wer, erst=erst, datum=datum,
                       grad=grad, alt="im Lexikon ohne Nummer geführt", mk=[])
        log.append(f"Lexikon: Spiel Earth-{nr} ergänzt ({name})")
    # Die Sammel-Zeile "weitere Spiele ohne bekannte Nummer" (Marvel Snap, Marvel 1943) bleibt auf Wunsch des Nutzers (19.12.2026)
    # draußen: nicht mehr in Tabelle und Karte.

    # ---- sprechende Schlüssel für Einträge, an die MittelKaps Text angehängt wird ----
    uni["x:aeltere-filme"] = uni.pop("x:ohne-nummer-aeltere-filme")
    uni["x:aeltere-filme"]["titel"] = "Ältere Filme"


# ============================================================================
# 3. MittelKaps Datenbank dazunehmen
# ============================================================================
def mk_block(m, zweifel=False, ohne_text=False):
    b = {
        "nr": m["num"], "name": m["name"], "wer": m["creator"], "start": m["release"],
        "welt": m["type"], "monde": m["moon"], "sonne": m["sun"], "bewohner": m["pop"],
    }
    if not ohne_text:
        b["text"] = m["desc"]
    if zweifel:
        b["zweifel"] = 1
    return b


def medium_aus_mk(m, kat):
    """Medium und Kategorie für Einträge, die nur MittelKap hat (aus seinem Feld „release“)."""
    s = m["release"].lower()
    fest = kat in ("spider", "mcu")          # diese beiden Gruppen bleiben, wie MittelKap sie einsortiert hat
    if s.startswith(("serie", "pilotfolge", "tv-serie", "realserie")):
        return "TV", kat if fest else "serie"
    if s.startswith(("kinofilm", "animationsfilm", "anime-film", "tv-film", "film")):
        return "Film", kat if fest else "film"
    if s.startswith("videospiel"):
        return "Spiel", "spiel"
    if s.startswith(("comic", "literatur")):
        return "Comic", kat if fest else "comic"
    return {"serie": "TV", "film": "Film", "spiel": "Spiel"}.get(kat, "Comic"), kat


def nimm_mittelkap(uni, mk, log):
    eigen = {}
    for m in mk:
        num = m["num"]
        if num in MK_STREICHEN:
            log.append(f"MittelKap: {num} „{m['name']}“ gestrichen")
            continue
        if num in MK_EIGEN:
            eigen[MK_EIGEN[num]] = mk_block(m)
            log.append(f"MittelKap: {num} „{m['name']}“ ist ein MUDE-eigener Eintrag")
            continue
        kat = MK_KAT.get(m["cat"], "comic")
        if num in MK_ZU_LEXIKON:
            uni[MK_ZU_LEXIKON[num]]["mk"].append(mk_block(m))
            log.append(f"MittelKap: {num} „{m['name']}“ -> zu Lexikon-Eintrag ohne Nummer")
            continue
        if num in MK_OHNE_NUMMER:
            medium, kat2 = medium_aus_mk(m, kat)
            key = "x:" + slug(m["name"])
            uni[key] = {
                "nr": "", "nrs": [], "titel": m["name"], "name": m["name"], "abschnitt": "MK", "kat": kat2,
                "medium": medium, "schoepfer": m["creator"], "typ": "", "erst": m["release"], "datum": "",
                "status": "", "helden": "", "ereignisse": "", "orte": "",
                "alt": "bei MittelKap als " + num.replace(" (Conan)", "") + " geführt – unter dieser Nummer steht in der Marvel Database eine andere Welt",
                "grad": "ohne", "extra": "", "mk": [mk_block(m)], "nurmk": 1,
            }
            if num == "Erde-5555 (Conan)":
                uni[key]["extra"] = "Keine eigene Nummer: Conans Zeit gehört zur Vergangenheit von Earth-616."
            log.append(f"MittelKap: {num} „{m['name']}“ -> ohne Nummer")
            continue
        nr = MK_NUMMER.get(num)
        korrigiert = nr is not None and not num.startswith("Erde-" + nr)
        if nr is None:
            mm = re.match(r"^Erde-(" + NR + r")$", num)
            if not mm:
                sys.exit(f"MittelKap: Nummer nicht lesbar: {num}")
            nr = mm.group(1)
        if nr in uni:
            uni[nr]["mk"].append(mk_block(m, zweifel=num in MK_ZWEIFEL, ohne_text=num in MK_TEXT_FALSCH))
            log.append(f"MittelKap: {num} „{m['name']}“ -> zu Earth-{nr}" + (" (Nummer korrigiert)" if korrigiert else ""))
            continue
        medium, kat2 = medium_aus_mk(m, kat)
        uni[nr] = {
            "nr": nr, "nrs": [nr], "titel": "Earth-" + nr, "name": m["name"], "abschnitt": "MK", "kat": kat2,
            "medium": medium, "schoepfer": m["creator"], "typ": "", "erst": m["release"], "datum": "",
            "status": "", "helden": "", "ereignisse": "", "orte": "",
            "alt": ("bei MittelKap als " + num + " geführt") if korrigiert else "",
            "grad": "DB", "extra": "", "mk": [mk_block(m)], "nurmk": 1,
        }
        log.append(f"MittelKap: {num} „{m['name']}“ -> NEU als Earth-{nr}" + (" (Nummer korrigiert)" if korrigiert else ""))
    return eigen


# ============================================================================
# 4. Angaben der Weltenbearbeitung (haben Vorrang vor dem Lexikon)
# ============================================================================
WB_FELDER = ("status", "beschreibung", "helden", "ereignisse", "orte", "erst", "datum", "schoepfer", "typ", "extra")
WB_LEER = {"", "nicht bekannt", "keiner bekannt", "keine bekannt", "unbekannt"}
# Interne Notizen kommen nie auf die Webseite (gleiche Liste wie in tools/export-welten-fuer-tabelle.py)
WB_INTERN = re.compile(r"Fandom-Liste|Nummer laut|ins Deutsche|übersetzt|Marvel-Welten-Liste|nicht geprüft|noch zu prüfen", re.I)
WB_FLOSKEL = re.compile(r"^(Comic|Spiel|Sonstiges)-Welt\. Erster Auftritt: [^.]*\.$")


def wb_wert(w, feld):
    t = str(w.get(feld) or "").strip()
    if t.lower() in WB_LEER or (feld == "beschreibung" and WB_FLOSKEL.match(t)):
        return ""
    return t


def wb_grad(w, grad):
    """Offiziell-Grad nach der Weltenbearbeitung (Markierung und Quelle, siehe tools/offiziell_grad.py)."""
    beleg = w.get("beleg") or ""
    if beleg == "belegt" and grad.startswith("OFF") and not nummer_quelle(w.get("quelle")).startswith("Nummer:"):
        return grad          # offiziell, aber ohne genaue Fundstelle: es gilt die Angabe des Lexikons
    return offiziell_grad(beleg, w.get("quelle")) if beleg in ("belegt", "inoffiziell", "fandom") and grad != "ohne" else grad


def lies_weltenbearbeitung(uni):
    """Kennung der Welt -> abweichende Angaben. Mit --welten frisch aus dem Dump, sonst aus content/."""
    if not WELTEN_DUMP:
        return json.loads(WELTENBEARBEITUNG.read_text(encoding="utf-8")) if WELTENBEARBEITUNG.exists() else {}
    welten = {z["id"]: z["data"] for z in json.loads(WELTEN_DUMP.read_text(encoding="utf-8"))}
    nach_nr = {}
    for kennung, w in welten.items():
        if w.get("nr"):
            nach_nr.setdefault(str(w["nr"]), w)

    def gleich(a, b):
        return re.sub(r"\s+", " ", a.replace("Earth-", "Erde-")).strip() == re.sub(r"\s+", " ", b.replace("Earth-", "Erde-")).strip()

    neu = {}
    for e in uni.values():
        w = nach_nr.get(e["nr"]) if e["nr"] else welten.get(e["id"])
        if not w:
            continue
        anders = {}
        grad = wb_grad(w, e["grad"])
        if grad != e["grad"]:
            anders["grad"] = grad
        for feld in WB_FELDER:
            t = wb_wert(w, feld)
            if t and not gleich(t, e.get(feld) or ""):
                if WB_INTERN.search(t):
                    print(f"interner Hinweis im Text, nicht übernommen: {e['id']} · {feld}")
                    continue
                anders[feld] = t
        if anders:
            neu[e["id"]] = anders
    WELTENBEARBEITUNG.write_text(json.dumps(neu, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"Weltenbearbeitung: {len(neu)} Welten der Hauptliste mit abweichenden Angaben -> content/{WELTENBEARBEITUNG.name}")
    return neu


# ============================================================================
# 5. Alles fertig machen
# ============================================================================
def heimat(text):
    keys = []
    for teil in re.split(r"\s*/\s*", text):
        t = teil.strip()
        m = re.search(r"Earth-(" + NR + ")", t)
        if m:
            keys.append(m.group(1))
        elif t.startswith("MCU"):
            keys.append("199999")
        elif "Rivals" in t:
            keys.append("TRN1446")
    return keys


def untertitel(e):
    """Kurzer deutscher Name für die zweite Zeile unter „Erde-…“ (höchstens ~44 Zeichen)."""
    if e["nr"] in UNTERTITEL:
        return UNTERTITEL[e["nr"]]
    t = e["name"]
    # englische Zweitnamen in Klammern weglassen: „Marvel-Hauptuniversum („Prime Marvel Universe“)“
    t = re.sub(r"\s*\(\s*„[^)]*\)", "", t).strip()
    if len(t) > 44 and " – " in t:
        t = t.split(" – ")[0].strip()
    if len(t) > 44:
        t = t[:43].rsplit(" ", 1)[0].rstrip(",;:–-") + " …"
    return t


def jahr(e):
    """Erscheinungsjahr als Zahl – aus Release-Datum, Erstauftritt oder MittelKaps Angabe."""
    for text in [e["datum"], e["erst"]] + [m["start"] for m in e["mk"]]:
        m = re.search(r"\b(19[3-9]\d|20[0-3]\d)\b", text or "")
        if m:
            return int(m.group(1))
    return None


def anzahl(text):
    """Wie viele Einträge stehen in einer Liste wie „Spider-Man, Iron Man, die X-Men“?"""
    return len([t for t in re.split(r"[,;]", text or "") if t.strip()])


def kurz(e):
    """Leere Felder weglassen – die Datei soll klein bleiben."""
    return {k: v for k, v in e.items() if v not in ("", [], None)}


def main():
    hol_aktuelle_quellen()
    text = LEXIKON.read_text(encoding="utf-8")
    mk = json.loads(MITTELKAP.read_text(encoding="utf-8"))
    db = json.loads(DATENBANK.read_text(encoding="utf-8"))
    log = []

    uni, planeten, reiche, wesen, extras, doppelt = lies_lexikon(text)
    for key, e in doppelt:
        log.append(f"Lexikon: Earth-{key} steht zweimal – zweite Zeile („{e['name']}“) nicht übernommen")
    korrigiere_lexikon(uni, log)
    eigen = nimm_mittelkap(uni, mk, log)

    # ---- Kategorie, Status, Marvel Database, Extras ----
    uni["x:hyborisches-zeitalter-conan-der-barbar"]["kat"] = "comic"
    uni["x:hyborisches-zeitalter-conan-der-barbar"]["medium"] = "Comic"
    textpunkte, db_stand = {}, {}
    for key, e in uni.items():
        e["id"] = ("erde-" + e["nr"]) if e["nr"] else ("welt-" + re.sub(r"^welt-(der-)?", "", key[2:]))
        e["kat"] = "haupt" if key in HAUPT else (e.get("kat") or ABSCHNITT_KAT[e["abschnitt"]])
        if key in AUCH:
            e["auch"] = [k for k in AUCH[key] if k != e["kat"]]
        d = db.get("Earth-" + e["nr"]) if e["nr"] else None
        db_status = ""
        # Die Galaxien bleiben so groß, wie sie nach dem Lexikon sind (sonst sähe die Karte nach jeder Textänderung anders aus)
        textpunkte[key] = anzahl(e["helden"]) + anzahl(e["ereignisse"])
        if d and not d.get("redirect"):
            db_status = d.get("Status", "") if d.get("Status") in ("Existing", "Destroyed", "Merged") else ""
            titel = sauber(d.get("Title", ""))
            if titel:
                e["db"] = titel
        db_stand[key] = db_status
        e["zustand"] = zustand(e["status"], db_status)
        if not e["status"] and db_status:
            e["dbstatus"] = {"Existing": "existiert", "Destroyed": "zerstört", "Merged": "verschmolzen"}[db_status]

    # ---- Angaben der Weltenbearbeitung ----
    wb = lies_weltenbearbeitung(uni)
    for key, e in uni.items():
        anders = wb.get(e["id"])
        if not anders:
            continue
        e.update(anders)
        if anders.get("status"):
            e["zustand"] = zustand(e["status"], db_stand[key])
            e.pop("dbstatus", None)
        log.append(f"Weltenbearbeitung: {e['id']} – {', '.join(anders)}")

    for z in extras["namen"]:
        heute = z["Heute"]
        keys = nummern("Earth-" + heute) if heute.startswith("Spider-Verse") else re.findall(r"Earth-(" + NR + ")", heute)
        if heute.startswith("MCU"):
            keys = ["199999"]
        if heute.startswith("Spider-Verse"):
            keys = ["1610B", "616B", "928B"]
        for k in keys:
            if k in uni:
                uni[k].setdefault("namen", []).append([z["Früher / andere Bezeichnung"], z["Was ist passiert?"], z["Status"]])
    for z in extras["encore"]:
        for k in nummern(z["Nummer"]):
            if k in uni:
                uni[k]["encore"] = z["Was passiert"]
    uni["7355"]["encore"] = "Inkursions-Paar auf dem TVA-Monitor – inzwischen in der Marvel Database bestätigt"
    uni["199999"]["liste"] = {"titel": "MCU-Liste: alle Filme und Serien", "kopf": ["Titel", "Art", "Start", "Welten / Notiz"], "zeilen": extras["mcu"]}
    uni["TRN1446"]["liste"] = {"titel": "Marvel Rivals: alle Saisons", "kopf": ["Saison", "Start", "Inhalt"], "zeilen": extras["rivals"]}

    # ---- Planeten, Reiche, Wesen an ihr Universum hängen ----
    for p in planeten:
        keys = heimat(p["universum"]) or ["616"]
        p["heim"], p["auchin"] = keys[0], keys[1:]
        p["zustand"] = zustand(p["status"])
    for r in reiche:
        if r["art"] == "yggdrasil":
            r["heim"] = "616"
            r["auchin"] = ["199999"] if r["medien"] and r["medien"] != "nur erwähnt" else []
        elif r["art"] == "dimension":
            r["heim"] = DIM_HEIM.get(r["name"], "199999" if r["erst"].startswith("MCU") else "616")
            r["auchin"] = ["199999"] if r["name"] in DIM_AUCH_MCU else []
        else:
            r["heim"] = "199999" if r["erst"].startswith("MCU") else "616"
            r["auchin"] = ["199999"] if r["heim"] == "616" and r["medien"] and not r["medien"].startswith(("–", "statt", "Fox", "Inhumans")) else []
        r["zustand"] = "aktiv"
    for w in wesen:
        w["bei"] = WESEN_BEI.get(w["name"], "")
        w["zustand"] = "aktiv"
    for ding in planeten + reiche:
        for k in [ding["heim"]] + ding.get("auchin", []):
            if k not in uni:
                sys.exit(f"{ding['name']}: Universum {k} fehlt")
    for w in wesen:
        if w["bei"] and w["bei"] not in uni:
            sys.exit(f"{w['name']}: Universum {w['bei']} fehlt")

    # ---- Multiversum 2.0: Beschriftung, „unlogisch“, Größe, Sonderorte, Jahr ----
    kinder = {}
    for ding in planeten + reiche:
        for k in [ding["heim"]] + ding.get("auchin", []):
            kinder.setdefault(k, []).append(ding)
    sonder_name = {name: key for key, _, name in SONDERORTE}
    for r in reiche:
        if r["name"] not in sonder_name:
            continue
        for k in [r["heim"]] + r.get("auchin", []):
            uni[k].setdefault("sonder", []).append(sonder_name[r["name"]])
            uni[k].setdefault("sonderQ", {})[sonder_name[r["name"]]] = "Lexikon, Teil B3 (Reiche und Dimensionen)"
    for ding in planeten + reiche + wesen:
        if ding["name"] in DEUTSCH:
            ding["de"] = DEUTSCH[ding["name"]]
    for name in DEUTSCH:
        if not any(d["name"] == name for d in planeten + reiche + wesen):
            sys.exit(f"DEUTSCH: {name} gibt es nicht")
    for name in sonder_name:
        if not any(r["name"] == name for r in reiche):
            sys.exit(f"Sonderort fehlt im Lexikon: {name}")
    for key, e in uni.items():
        if e["nr"]:
            e["erde"], e["untertitel"] = "Erde-" + e["nr"], untertitel(e)
        else:
            # ohne Nummer: oben der (gekürzte) Titel, darunter, was es ist
            t = e["titel"] if len(e["titel"]) <= 30 else e["titel"][:29].rsplit(" ", 1)[0].rstrip(",;:–-&") + " …"
            e["erde"] = t
            e["untertitel"] = untertitel(e) if e["name"] != e["titel"] else "ohne Nummer" + (" · " + e["medium"] if e["medium"] else "")
        grund = WITZ_META.get(e["nr"], "")
        if not grund and any(m.get("zweifel") for m in e["mk"]):
            grund = "ungeprüft (Beschreibung widerspricht dem Lexikon)"
        if grund:
            e["unlogisch"] = grund
        n_kinder = len(kinder.get(key, []))
        punkte = 2 * n_kinder + textpunkte[key] + (2 if e["mk"] else 0) + (4 if e.get("liste") else 0)
        e["groesse"] = round(min(1.0, (punkte / 40) ** 0.5), 2)
        j = jahr(e)
        if j:
            e["jahr"] = j
    for erde, orte in SONDER_TEXT.items():
        treffer = [e for e in uni.values() if e["erde"] == erde]
        if len(treffer) != 1:
            sys.exit(f"SONDER_TEXT: {erde} nicht eindeutig gefunden")
        e = treffer[0]
        for k, q in orte.items():
            if k not in e.get("sonder", []):
                e.setdefault("sonder", []).append(k)
            e.setdefault("sonderQ", {})[k] = q
    for key, e in uni.items():
        e["unter"] = untergruppe(e)
        if e["nr"] in KIDS or e["unter"] == "anim-kids":
            e["kids"] = 1
    for nr in WITZ_META:
        if nr not in uni:
            sys.exit(f"WITZ_META: Earth-{nr} gibt es nicht")

    # ---- prüfen ----
    ids = {}
    for e in list(uni.values()) + planeten + reiche + wesen:
        if e["id"] in ids:
            sys.exit(f"Kennung doppelt: {e['id']}")
        ids[e["id"]] = 1

    # ---- Sammel-Einträge mit zwei Erden raus (Nutzer, 28.12.2026) ----
    # Erde-210 / 5468, Erde-7355 / 8558 und Erde-24106 / 26410 / 40261 / 41026 / 60241 standen als ein Eintrag in der Hauptliste. Jede Erde steht jetzt einzeln:
    # Erde-210, Erde-5468, Erde-7355 und Erde-8558 bei den Zeitabweichungen, die Haupterde von Marvel Future Revolution
    # (Erde-TRN883) im Tab „Erden“ (aus der Weltenbearbeitung, js/multiversum-erden-mehr.js / js/multiversum-welten.js).
    for nr in ("210", "7355", "24106", "41633"):
        uni.pop(nr, None)
    # Spider-Man: Shattered Dimensions / Edge of Time: kein Sammel-Eintrag ohne Nummer mehr. Die Haupterde der beiden Spiele ist
    # Erde-10955 (Tab Erden, aus der Weltenbearbeitung), die anderen Dimensionen stehen bei den Zeitabweichungen.
    # Mutant X (TV-Serie): hat jetzt eine eigene Nummer (Erde-704509, Tab Erden aus der Weltenbearbeitung), kein Eintrag ohne Nummer mehr.
    # Weitere Einträge ohne Nummer, die jetzt eine Nummer haben oder bei ihrer Erde stehen (Nutzer, 28.12.2026).
    ERLEDIGT = ("welt-spider-man-shattered-dimensions-edge-of-time", "welt-mutant-x-tv-serie-2001-2004",
                "welt-fantastic-four-1234", "welt-skrull-kill-krew-skrull-invasion", "welt-hyborisches-zeitalter-conan-der-barbar",
                "welt-wolverine-variante-gelber-anzug", "welt-chronicom-zeitlinie-agents-of-s-h-i-e-l-d", "welt-x-men-welt-aus-the-marvels",
                "welt-loki-mit-dem-tesserakt", "welt-hulk-vs", "welt-thor-tales-of-asgard", "welt-iron-man-rise-of-technovore",
                "welt-avengers-confidential-black-widow-punisher", "welt-spider-noir-serie", "welt-iron-man-und-seine-fantastischen-freunde",
                "welt-mysterio-gewinnt", "welt-freizeitparks", "welt-endgame-zweige", "welt-aeltere-filme", "welt-podcasts")
    for k in [k for k, e in uni.items() if e.get("id") in ERLEDIGT]:
        uni.pop(k, None)

    # Erde-3488 / 60808: Die Haupterde bleibt in der Hauptliste, aber nur mit ihrer eigenen Nummer. Erde-41633 ist eine Zeitabweichung von Erde-10005.
    # Die anderen Erden stehen einzeln bei den Zeitabweichungen (Nutzer, 28.12.2026).
    for nr in ("3488",):
        e = uni[nr]
        e["nrs"] = [nr]
        e["titel"] = "Earth-" + nr

    # ---- schreiben ----
    reihenfolge = {k: i for i, (k, _) in enumerate(KATEGORIEN)}
    liste = sorted(uni.values(), key=lambda e: (reihenfolge[e["kat"]], 0 if e["nr"] else 1))

    def block(name, eintraege):
        return f' "{name}": [\n' + ",\n".join("  " + json.dumps(kurz(e), ensure_ascii=False, separators=(",", ":")) for e in eintraege) + "\n ]"

    zahlen = {
        "universen": len(liste), "mitNummer": sum(1 for e in liste if e["nr"]), "planeten": len(planeten),
        "reiche": len(reiche), "wesen": len(wesen),
        "ausLexikon": sum(1 for e in liste if not e.get("nurmk")), "nurMittelKap": sum(1 for e in liste if e.get("nurmk")),
        "mitMittelKap": sum(1 for e in liste if e["mk"]),
    }
    teile = [
        ' "stand": ' + json.dumps(re.search(r"Stand: ([^*]+)\*\*", text).group(1).strip(), ensure_ascii=False),
        ' "zahlen": ' + json.dumps(zahlen),
        ' "kategorien": ' + json.dumps([{"id": k, "name": n} for k, n in KATEGORIEN], ensure_ascii=False),
        ' "mude": ' + json.dumps(eigen, ensure_ascii=False, separators=(",", ":")),
        block("universen", liste), block("planeten", planeten), block("reiche", reiche), block("wesen", wesen),
        ' "zeitleiste": ' + json.dumps(extras["zeitleiste"], ensure_ascii=False, separators=(",", ":")),
        ' "wusstest": ' + json.dumps(extras["wusstest"], ensure_ascii=False, separators=(",", ":")),
    ]
    js = ("/* Automatisch erzeugt von tools/build-multiversum-daten.py aus content/multiversum-lexikon.md\n"
          "   (Hauptquelle), content/multiversum-mittelkap.json (Ergänzung) und der Korrekturliste\n"
          "   content/multiversum-datenabgleich.md. Nicht von Hand ändern – Quellen anpassen und\n"
          "   das Skript neu starten. */\n"
          "window.MUDE_MULTIVERSUM = {\n" + ",\n".join(teile) + "\n};\n")
    with open(ZIEL, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js)

    if BERICHT:
        print("\n".join(log))
        print()
        je = {}
        for e in liste:
            je[e["kat"]] = je.get(e["kat"], 0) + 1
        print("je Kategorie:", je)
        print("Zustand:", {z: sum(1 for e in liste if e["zustand"] == z) for z in ("aktiv", "zerstoert", "unbekannt")})
        print("Offiziell-Grad:", {g: sum(1 for e in liste if e["grad"] == g) for g in sorted({e["grad"] for e in liste})})
        print("Unlogisch:", ", ".join(e["erde"] + " (" + e["unlogisch"] + ")" for e in liste if e.get("unlogisch")))
        print("Größe:", {s: sum(1 for e in liste if s <= e["groesse"] < s + 0.25) for s in (0, 0.25, 0.5, 0.75)},
              "· voll:", sum(1 for e in liste if e["groesse"] >= 1))
        print("Ohne Jahr:", sum(1 for e in liste if "jahr" not in e))
        je_unter = {}
        for e in liste:
            je_unter[e["unter"]] = je_unter.get(e["unter"], 0) + 1
        print("Untergruppen:", je_unter)
        print("Kids:", ", ".join(e["erde"] for e in liste if e.get("kids")))
    print(f"{zahlen['universen']} Universen ({zahlen['mitNummer']} mit Nummer, {zahlen['nurMittelKap']} nur von MittelKap, "
          f"{zahlen['mitMittelKap']} mit MittelKaps Text), {len(planeten)} Planeten, {len(reiche)} Reiche/Dimensionen/Orte, "
          f"{len(wesen)} Wesen -> js/{ZIEL.name} ({ZIEL.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
