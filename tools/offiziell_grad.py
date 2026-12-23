"""Woher stammt eine Erdennummer? – eine Regel für alle Werkzeuge (23.12.2026).

Die Weltenbearbeitung kennt nur die Markierung (Feld beleg: belegt, inoffiziell, fandom) und die Quelle.
Die Quelle beginnt mit „Nummer: <Werk>“ – daraus wird der Offiziell-Grad für Tabelle und Karte:

  OFF-Story   die Nummer steht direkt im Comic, Film, in der Serie oder im Spiel
  OFF-HB      die Nummer steht in einem offiziellen Handbuch oder Nachschlagewerk von Marvel
  OFF-Extern  von Marvel, Regie oder Studio genannt (z. B. marvel.com), nicht im Werk selbst
  DB          nicht offiziell: die Nummer stammt aus einem Fan-Verzeichnis oder ihre Herkunft ist offen

Benutzt von build-multiversum-daten.py, export-welten-fuer-tabelle.py und build-karte-mehr.py.
"""
import re

# Handbücher und andere offizielle Nachschlagewerke. Der „Appendix to the Handbook of the Marvel Universe“
# gehört NICHT dazu: Das ist eine Fan-Seite (marvunapp.com).
HANDBUCH = re.compile(
    r"handbook|handbuch|encyclopedia|official guide|official index|illustrated guide|fact files|marvel atlas|"
    r"fifty fantastic years|all-new, all-different marvel universe|book of angels|book of marvel magic|strange heroes|"
    r"asgard's avenger|earth's mutant heroes|map by map|roll call|ultimate secrets|art of the movie|role-playing game|"
    r"the marvel undead|blockbusters of the marvel universe|mutant files|gamma files", re.I)
EXTERN = re.compile(r"marvel\.com|comicbook\.com|minimap\.net|^Nummer: „", re.I)


def nummer_quelle(quelle):
    """Nur der Teil, der sagt, woher die NUMMER kommt (ohne „Marvel Database: …“ und „Weitere Angaben: …“)."""
    return re.split(r"Marvel Database:|Weitere Angaben:|Siehe auch:", str(quelle or ""))[0].strip()


def offiziell_grad(beleg, quelle):
    if beleg != "belegt":
        return "DB"
    n = nummer_quelle(quelle)
    if not n.startswith("Nummer:"):
        return "OFF-Extern"
    if EXTERN.search(n):
        return "OFF-Extern"
    return "OFF-HB" if HANDBUCH.search(re.sub(r"\(https?://[^)]*\)", "", n)) else "OFF-Story"
