#!/usr/bin/env python3
"""Baut js/multiversum-karte-mehr.js: weitere Erden für die Multiversum-KARTE.

Die Karte zeigt sonst nur die Welten aus content/multiversum-lexikon.md (js/multiversum-daten.js).
Dieses Skript holt dazu eine AUSGEWÄHLTE Liste weiterer Erden aus der Weltenbearbeitung
(Export als JSON) – die bekanntesten Spiele, Serien, Filme, MCU- und Spider-Verse-Welten,
dazu ein paar bekannte Romane/Hörspiele und wenige bekannte Comic-Realitäten.
Welche Nummern dazukommen, steht unten in AUSWAHL (von Hand gepflegt, keine Massen-Übernahme).

Aufruf:
  python tools/build-karte-mehr.py <export.json> [--aenderungen <Erdennummern-Aenderungen.json>]
  python tools/build-karte-mehr.py --nur-auto

  <export.json>      Export der Weltenbearbeitung (z. B. mude-weltenbearbeitung-export.json)
  --aenderungen      Prüfliste mit neueren Werten (Felder id, feld, neu); wird über den Export gelegt.
  --nur-auto         ohne Export: die AUSWAHL-Einträge der vorhandenen js/multiversum-karte-mehr.js bleiben,
                     nur die automatischen Einträge (siehe unten) werden neu gebaut.

Nur Angaben, die im Export bzw. in der Prüfliste stehen, kommen in die Datei. Fehlt eine Nummer
im Export oder liegt sie schon im Lexikon (js/multiversum-daten.js), wird sie übersprungen und gemeldet.
Die erzeugte .js nicht von Hand ändern – hier anpassen und das Skript neu starten.

VOLLSTÄNDIG (Nutzer, 23.12.2026): Zusätzlich zur AUSWAHL kommen AUTOMATISCH alle Erden aus dem Tab „Erden“
der Multiversum-Tabelle (js/multiversum-erden-mehr.js, dieselben Daten wie die Tabelle) auf die Karte und die
Spiegelwand, die zu Videospielen, Filmen, Serien, Spider-Verse, MCU oder den Hauptuniversen gehören und noch
nicht drauf sind (Feld "auto": true). Comics und „Weitere Medien“ nur über AUSWAHL bzw. ZUSATZ.
Was in NICHT_AUF_KARTE (js/multiversum.js, Tabs „Zeitabweichungen“/„Wusstest du?“) steht, bleibt draußen.
"""
import json
import os
import re
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(WURZEL, "js", "multiversum-karte-mehr.js")
LEXIKON_JS = os.path.join(WURZEL, "js", "multiversum-daten.js")
ERDEN_MEHR_JS = os.path.join(WURZEL, "js", "multiversum-erden-mehr.js")
KARTE_JS = os.path.join(WURZEL, "js", "multiversum.js")

# Gruppen der Tabelle (Feld g in js/multiversum-erden-mehr.js), deren Erden ALLE auf die Karte kommen: (kat, unter)
AUTO_GRUPPEN = {
    "Videospiele": ("spiel", "spiele"),
    "Filme (außerhalb MCU)": ("film", "filme"),
    "Serien & Animation": ("serie", "anim-modern"),
    "Spider-Verse": ("spider", "spider"),
    "MCU & What If…?": ("mcu", "mcu-zweige"),
    "Hauptuniversen": ("haupt", "comic-haupt"),
}
# In der Tabelle unter „Weitere Medien“, es sind aber Videospiele, Filme oder weitere Welten eines Werks, das schon
# auf der Karte ist: (kat, unter, Untertitel, Medium, Größe, Beschreibung)
ZUSATZ = {
    "91738": ("spiel", "spiele", "The Punisher: The Ultimate Payback (Spiel)", "Videospiel", 0.26,
              "Die Welt des Spiels „The Punisher: The Ultimate Payback“."),
    "831911": ("spiel", "spiele", "The Amazing Spider-Man vs. The Kingpin (Spiel)", "Videospiel", 0.24,
               "Eine weitere Welt aus dem Spiel „The Amazing Spider-Man vs. The Kingpin“."),
    "931811": ("spiel", "spiele", "The Amazing Spider-Man vs. The Kingpin (Spiel)", "Videospiel", 0.24,
               "Eine weitere Welt aus dem Spiel „The Amazing Spider-Man vs. The Kingpin“."),
    "16828": ("film", "filme", "Team Thor (Kurzfilme)", "Film", 0.26, "Die Welt aus „Team Thor“."),
    "657": ("medien", "medien", "What If…? – An Immersive Story", None, 0.26,
            "Eine weitere Welt aus „What If…? – An Immersive Story“."),
    "724": ("medien", "medien", "What If…? – An Immersive Story", None, 0.26,
            "Eine weitere Welt aus „What If…? – An Immersive Story“."),
    "926": ("medien", "medien", "What If…? – An Immersive Story", None, 0.26,
            "Eine weitere Welt aus „What If…? – An Immersive Story“."),
}
# Stehen in der Tabelle unter „Erden“, sind aber keine Marvel-Welten (Serien anderer Marken, nur von Marvel produziert
# oder erwähnt) – nicht auf die Karte. Gehören eher in den Tab „Wusstest du?“ (in der Weltenbearbeitung umstellen).
KEINE_MARVEL_WELT = {"83930", "91391"}

# (Nummer, kat, unter, Untertitel auf der Karte, Medium oder None, Größe, Beschreibung oder None)
# kat/unter wie in js/multiversum.js (DISTRICT_DEF / BEZIRK_VON / FEIN).
# Untertitel: kurz, nur aus Fakten von Export/Prüfliste (Titel des Werks, Inhalt der Beschreibung).
# Beschreibung None = die aus dem Export/der Prüfliste.
AUSWAHL = [
    # ---------------- Videospiele ----------------
    ("45561", "spiel", "spiele", "Ultimate Spider-Man (Spiel, 2005)", None, 0.4, None),
    ("20803", "spiel", "spiele", "Marvel's Iron Man VR", None, 0.36, None),
    ("71581", "spiel", "spiele", "Guardians of the Galaxy: The Telltale Series", None, 0.36, None),
    ("64492", "spiel", "spiele", "Disney Infinity 2.0 und 3.0", None, 0.36, None),
    ("64460", "spiel", "spiele", "Marvel Cosmic Invasion", None, 0.34, None),
    ("383", "spiel", "spiele", "Marvel Snap – Zerbrochene Grenze", None, 0.34, None),
    ("31690", "spiel", "spiele", "Marvel Heroes (Online-Spiel)", None, 0.33, None),
    ("61284", "spiel", "spiele", "Marvel Avengers Academy", None, 0.32, None),
    ("12629", "spiel", "spiele", "The Amazing Spider-Man (Spiele ab 2012)", None, 0.34, None),
    ("21913", "spiel", "spiele", "Spiele zu den Raimi-Spider-Man-Filmen", None, 0.34, None),
    ("61463", "spiel", "spiele", "Spider-Man 2 (Spiel, PC-Fassung)", None, 0.28, None),
    ("16227", "spiel", "spiele", "Spider-Man: Web of Shadows", None, 0.34, None),
    ("41940", "spiel", "spiele", "Spider-Man Unlimited (Spiel)", None, 0.3, None),
    ("34242", "spiel", "spiele", "X2: Wolverine's Revenge", None, 0.32, None),
    ("41269", "spiel", "spiele", "Blade: Trinity (Spiel)", None, 0.28, None),
    ("35984", "spiel", "spiele", "The Incredible Hulk (Game Boy Advance, 2003)", None, 0.26, None),
    ("32429", "spiel", "spiele", "Daredevil (Game Boy Advance)", None, 0.26, None),
    ("97187", "spiel", "spiele", "Punisher: No Mercy", None, 0.27, None),
    ("90126", "spiel", "spiele", "The Punisher (Spiel, 1990)", None, 0.26, None),
    ("90613", "spiel", "spiele", "X-Men II: The Fall of the Mutants", None, 0.26, None),
    ("205117", "spiel", "spiele", "X-Men: Mutant Wars", None, 0.26, None),
    ("82171", "spiel", "spiele", "Spider-Man (Atari, 1982)", None, 0.27, None),
    ("58166", "spiel", "spiele", "Fantastic Four: Flame On", None, 0.26, None),
    ("60713", "spiel", "spiele", "Marvel Duel", None, 0.27, None),
    ("25639", "spiel", "spiele", "Marvel Mystic Mayhem", None, 0.28, None),
    ("61122", "spiel", "spiele", "LEGO Marvel's Avengers – Präsident Bears Welt", None, 0.27, None),
    # in der Weltenbearbeitung unter „Weitere Medien“, es sind aber Videospiele
    ("49376", "spiel", "spiele", "Dr. Doom's Revenge (Spiel)", "Videospiel", 0.27,
     "Die Welt des Spiels „The Amazing Spider-Man & Captain America in Dr. Doom's Revenge!“."),
    ("813191", "spiel", "spiele", "The Amazing Spider-Man vs. The Kingpin (Spiel)", "Videospiel", 0.27,
     "Die Welt des Spiels „The Amazing Spider-Man vs. The Kingpin“."),
    ("19293", "spiel", "spiele", "X-Men: Reign of Apocalypse (Spiel)", "Videospiel", 0.27,
     "Die Welt des Spiels „X-Men: Reign of Apocalypse“."),
    ("79228", "spiel", "spiele", "X-Men: The Ravages of Apocalypse (Spiel)", "Videospiel", 0.27,
     "Die Welt des Spiels „X-Men: The Ravages of Apocalypse“."),

    # ---------------- Serien & Animation ----------------
    ("600026", "serie", "anim-retro", "The Marvel Super Heroes (Zeichentrick, 1966)", None, 0.34, None),
    ("700089", "serie", "anim-retro", "Fantastic Four (Zeichentrick, 1967)", None, 0.34, None),
    ("78909", "serie", "anim-retro", "Fantastic Four (Zeichentrick, 1978)", None, 0.3, None),
    ("700459", "serie", "anim-retro", "Spider-Woman (Zeichentrick, 1979)", None, 0.3, None),
    ("700974", "serie", "anim-retro", "Fred & Barney Meet the Thing (1979)", None, 0.27, None),
    ("800801", "serie", "anim-retro", "Dracula: Sovereign of the Damned (Anime)", None, 0.28, None),
    ("95132", "serie", "anim-retro", "UltraForce (Zeichentrick, 1995)", None, 0.27, None),
    ("38119", "serie", "anim-retro", "Spider-Man: TAS – Welt ohne Superkräfte", None, 0.3, None),
    ("39811", "serie", "anim-retro", "Spider-Man: TAS – Spider-Man mit sechs Armen", None, 0.28, None),
    ("31198", "serie", "anim-retro", "Spider-Man: TAS – Peter Parker in der Spinnen-Rüstung", None, 0.28, None),
    ("95325", "serie", "anim-retro", "Spider-Man: TAS – der Symbiont gewinnt", None, 0.28, None),
    ("95099", "serie", "anim-retro", "X-Men: TAS – Zeitalter von Apocalypse", None, 0.3, None),
    ("121893", "serie", "anim-retro", "X-Men: TAS – Bishop und Cable ändern die Zeit", None, 0.27, None),
    ("89020", "serie", "anim-modern", "Wolverine and the X-Men – mögliche Zukunft", None, 0.3, None),
    ("21127", "serie", "anim-modern", "Black Panther (Motion Comic, 2010)", None, 0.28, None),

    # ---------------- Filme außerhalb des MCU ----------------
    ("41578", "film", "filme", "Ursprüngliche Zeitlinie der X-Men-Filme", None, 0.38, None),
    ("199673", "film", "filme", "The Invincible Iron Man (Animation, 2007)", None, 0.3, None),
    ("78362", "film", "filme", "LEGO Marvel Avengers: Time Twisted", None, 0.28, None),
    ("600001", "film", "filme", "Captain America (Filmserie, 1944)", None, 0.3, None),
    ("635972", "film", "filme", "Power Pack (TV-Film)", None, 0.26, None),

    # ---------------- MCU ----------------
    ("8911", "mcu", "mcu-zweige", "Quantumania – Kangs Multiversums-Krieg", None, 0.32, None),
    ("66345", "mcu", "mcu-zweige", "Deadpool & Wolverine – Heimat von Kidpool", None, 0.32, None),

    # ---------------- Spider-Verse (Filme) ----------------
    ("332", "spider", "spider", "Jessica Drew / Spider-Woman", None, 0.34, None),
    ("1161", "spider", "spider", "Das „Ditkoverse“", None, 0.3, None),
    ("23693", "spider", "spider", "Miguel O'Haras Tochter", None, 0.3, None),

    # ---------------- Weitere Medien ----------------
    ("351", "medien", "medien", "What If…? – An Immersive Story", None, 0.32, None),
    ("77013", "medien", "medien", "Spider-Man-Zeitungscomic (ab 1977)", None, 0.32,
     "Die Welt des Spider-Man-Zeitungscomics, der 1977 begann."),
    ("77606", "medien", "medien", "Howard-the-Duck-Zeitungscomic", None, 0.27,
     "Die Welt des Zeitungscomics mit Howard the Duck."),
    ("96115", "medien", "medien", "The Amazing Spider-Man (BBC-Hörspiel)", None, 0.28, None),
    ("56438", "medien", "medien", "Marvel Multiverse RPG: The Cataclysm of Kang", None, 0.27, None),

    # ---------------- Comics (nur wenige bekannte) ----------------
    ("3490", "comic", "comic-alt", "Natasha Stark und Steve Rogers heiraten", None, 0.3, None),
    ("4321", "comic", "comic-alt", "Marvel: The End", None, 0.3, None),
    ("15104", "comic", "comic-alt", "„Here Comes Tomorrow“ (New X-Men)", None, 0.3, None),
    ("11638", "comic", "comic-alt", "The Amazing Spider – die „perfekte Welt“", None, 0.28, None),
    ("21261", "comic", "comic-alt", "Ultron übernimmt die Welt", None, 0.28, None),
    ("51920", "comic", "comic-alt", "1872 – Valley of Doom", None, 0.27, None),
    ("57780", "comic", "comic-alt", "Spidey Super Stories (The Electric Company)", None, 0.28, None),
    ("9411", "comic", "comic-alt", "Spectacular Spider-Man (britische Reihe)", None, 0.27, None),
    ("8351", "comic", "comic-alt", "Spider-Man und Wolverine bleiben in Europa", None, 0.26, None),
    ("10995", "comic", "comic-alt", "Spider-Man: Heroes & Villains Collection", None, 0.26, None),
    ("3015", "comic", "comic-alt", "Trainingswelt der Web-Warriors", None, 0.26, None),
    ("802", "comic", "comic-alt", "Stützpunkt von Jennix (Inheritors)", None, 0.26, None),
    ("2122", "comic", "comic-corps", "Captain-Britain-Corps: Crusader X", None, 0.26, None),
]

MEDIUM = {"spiel": "Videospiel", "serie": "TV", "film": "Film", "mcu": "Film", "spider": "Film", "medien": "Andere", "comic": "Comic"}
LEER = {"", "nicht bekannt", "keiner bekannt", "keine bekannt", "unbekannt"}


def sauber(t):
    t = re.sub(r"\s+", " ", str(t or "")).strip()
    return "" if t.lower() in LEER else t


def lexikon_nummern():
    """Alle Nummern, die schon im Lexikon (und damit auf der Karte) stehen."""
    if not os.path.exists(LEXIKON_JS):
        return set()
    text = open(LEXIKON_JS, encoding="utf-8").read()
    return set(re.findall(r'"nrs":\s*\[([^\]]*)\]', text) and
               [n for grp in re.findall(r'"nrs":\s*\[([^\]]*)\]', text) for n in re.findall(r'"([^"]+)"', grp)])


def beschreibung_von(w, erst):
    """Die Listen-Floskel „Sonstiges-Welt. Erster Auftritt: X.“ wird zu einem kurzen Satz."""
    t = sauber(w.get("beschreibung"))
    for art in ("Sonstiges", "Comic", "Spiel"):
        for rest in ("Erster Auftritt: " + erst + ".", "Erster Auftritt: " + erst, ""):
            vorne = art + "-Welt. " + rest
            if rest and t.startswith(vorne):
                t = t[len(vorne):].strip()
        if t == art + "-Welt.":
            t = ""
    if not t and erst:
        t = "Die Welt aus „" + erst + "“."
    return t


def grad_von(w):
    b = (w.get("beleg") or "").lower()
    if b == "belegt":
        q = (w.get("quelle") or "").lower()
        return "OFF-HB" if ("handbuch" in q or "handbook" in q or "appendix" in q) else "OFF-Story"
    return "DB"


def zustand_von(status):
    s = (status or "").lower()
    if "zerst" in s:
        return "zerstoert"
    if s.startswith("existiert") or s.startswith("intakt") or s.startswith("verschmolzen"):
        return "aktiv"
    return "unbekannt"


def jahr_von(*texte):
    for t in texte:
        m = re.search(r"\b(19[3-9]\d|20[0-4]\d)\b", t or "")
        if m:
            return int(m.group(1))
    return None


def nicht_auf_karte():
    """Nummern aus NICHT_AUF_KARTE in js/multiversum.js (Tabs „Zeitabweichungen“ und „Wusstest du?“)."""
    text = open(KARTE_JS, encoding="utf-8").read()
    m = re.search(r"var NICHT_AUF_KARTE = \{([^}]*)\}", text)
    return set(re.findall(r'"([^"]+)"\s*:', m.group(1))) if m else set()


def erden_mehr():
    """Die Erden der Multiversum-Tabelle aus js/multiversum-erden-mehr.js (Feld „erden“)."""
    text = open(ERDEN_MEHR_JS, encoding="utf-8").read()
    i = text.index("erden:[") + len("erden:")
    return json.JSONDecoder().raw_decode(text, i)[0]


def auto_eintraege(schon):
    """Alle Erden der Tabelle aus AUTO_GRUPPEN (und ZUSATZ), die noch nicht auf der Karte sind."""
    raus, nak = [], nicht_auf_karte()
    for e in erden_mehr():
        nr = str(e.get("n") or "")
        zusatz = ZUSATZ.get(nr) if nr else None
        if not zusatz and e.get("g") not in AUTO_GRUPPEN:
            continue
        if nr in KEINE_MARVEL_WELT:
            continue
        if e.get("k"):                       # MUDE-eigene Welt mit eigenem Punkt auf der Karte
            continue
        schluessel = nr or e.get("i") or ""
        if not schluessel or schluessel in schon or (nr and nr in nak):
            continue
        schon.add(schluessel)
        if zusatz:
            kat, unter, unt, medium, groesse, beschr = zusatz
        else:
            kat, unter = AUTO_GRUPPEN[e["g"]]
            # Name wie in der Tabelle angezeigt: ohne „(Spider-Verse)“ und ohne die Welt-Klammer („(Noir-Welt)“, „(Tierwelt)“)
            unt = re.sub(r"\s*\((Spider-Verse|[^()]*[Ww]elt[^()]*)\)\s*$", "", sauber(e.get("na"))) or sauber(e.get("ti"))
            medium, beschr = None, None
            groesse = 0.26 if kat == "spider" else 0.28
        erst = sauber(e.get("e")) or sauber(e.get("au"))
        datum = sauber(e.get("d"))
        status = sauber(e.get("st"))
        w = {"beschreibung": e.get("bs"), "beleg": e.get("b"), "quelle": ""}
        eintrag = {
            "name": unt,
            "untertitel": unt,
            "kat": kat,
            "unter": unter,
            "medium": medium or sauber(e.get("me")) or MEDIUM[kat],
            "erst": erst,
            "datum": datum,
            "schoepfer": sauber(e.get("s")),
            "helden": sauber(e.get("h")),
            "ereignisse": sauber(e.get("ev")),
            "orte": sauber(e.get("o")),
            "typ": sauber(e.get("t")),
            "status": status,
            "zustand": zustand_von(status),
            "beschreibung": beschr or beschreibung_von(w, erst),
            "beleg": e.get("b") or "",
            "grad": grad_von(w),
            "jahr": e.get("j") or jahr_von(datum, erst),
            "groesse": groesse,
            "auto": True,
        }
        if nr:
            eintrag = dict({"nr": nr}, **eintrag)
        else:                                # Welt ohne Nummer: wie die Sammel-Einträge des Lexikons (id + Titel)
            eintrag = dict({"id": e.get("i"), "titel": sauber(e.get("ti"))}, **eintrag)
        raus.append(eintrag)
    return raus


def auswahl_aus_export(export, aenderungen, lex):
    daten = json.load(open(export, encoding="utf-8"))
    welten = {w["id"]: dict(w) for w in daten["welten"]}
    if aenderungen:
        for a in json.load(open(aenderungen, encoding="utf-8")):
            w = welten.get(a.get("id"))
            if w is not None and a.get("feld"):
                w[a["feld"]] = a.get("neu")
    nach_nr = {}
    for w in welten.values():
        if w.get("nr"):
            nach_nr.setdefault(str(w["nr"]), w)

    raus, fehlt, doppelt, gesehen = [], [], [], set()
    for nr, kat, unter, unt, medium, groesse, beschr in AUSWAHL:
        if nr in gesehen:
            doppelt.append(nr)
            continue
        gesehen.add(nr)
        if nr in lex:
            doppelt.append(nr)
            continue
        w = nach_nr.get(nr)
        if not w:
            fehlt.append(nr)
            continue
        status = sauber(w.get("status"))
        datum = sauber(w.get("datum"))
        erst = sauber(w.get("erst"))
        raus.append({
            "nr": nr,
            "name": unt,
            "untertitel": unt,
            "kat": kat,
            "unter": unter,
            "medium": medium or MEDIUM[kat],
            "erst": erst,
            "datum": datum,
            "schoepfer": sauber(w.get("schoepfer")),
            "helden": sauber(w.get("helden")),
            "ereignisse": sauber(w.get("ereignisse")),
            "orte": sauber(w.get("orte")),
            "typ": sauber(w.get("typ")),
            "status": status,
            "zustand": zustand_von(status),
            "beschreibung": beschr or beschreibung_von(w, erst),
            "beleg": w.get("beleg") or "",
            "grad": grad_von(w),
            "jahr": jahr_von(datum, erst),
            "groesse": groesse,
        })
    return raus, fehlt, doppelt


def main(argv):
    lex = lexikon_nummern()
    fehlt, doppelt = [], []
    if "--nur-auto" in argv:
        # ohne Export: die AUSWAHL-Einträge der vorhandenen Datei behalten
        text = open(ZIEL, encoding="utf-8").read()
        i = text.index("window.MUDE_KARTE_MEHR = ") + len("window.MUDE_KARTE_MEHR = ")
        raus = [e for e in json.JSONDecoder().raw_decode(text, i)[0] if not e.get("auto")]
    elif len(argv) >= 2:
        aenderungen = argv[argv.index("--aenderungen") + 1] if "--aenderungen" in argv else None
        raus, fehlt, doppelt = auswahl_aus_export(argv[1], aenderungen, lex)
    else:
        print(__doc__)
        return 2
    schon = set(lex) | {e.get("nr") or e.get("id") for e in raus}
    auto = auto_eintraege(schon)
    raus += auto

    kopf = ("/* Automatisch erzeugt von tools/build-karte-mehr.py aus der Weltenbearbeitung (Export + Prüfliste).\n"
            "   Weitere Erden für die Multiversum-Karte (ausgewählt, siehe AUSWAHL im Skript; \"auto\" = automatisch aus\n"
            "   js/multiversum-erden-mehr.js, alle Film-, Serien-, Spiel- und Spider-Verse-Erden). Nicht von Hand ändern. */\n")
    with open(ZIEL, "w", encoding="utf-8", newline="\n") as f:
        f.write(kopf + "window.MUDE_KARTE_MEHR = " + json.dumps(raus, ensure_ascii=False, indent=0) + ";\n")
    zahl = {}
    for e in raus:
        zahl[e["kat"]] = zahl.get(e["kat"], 0) + 1
    print("geschrieben:", ZIEL, "–", len(raus), "Erden", zahl)
    print("automatisch ergänzt:", len(auto))
    for e in auto:
        print("  +", e.get("nr") or e.get("id"), "·", e["kat"], "·", e["untertitel"])
    if fehlt:
        print("nicht im Export (übersprungen):", ", ".join(fehlt))
    if doppelt:
        print("schon im Lexikon oder doppelt (übersprungen):", ", ".join(doppelt))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
