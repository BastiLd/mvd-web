#!/usr/bin/env python3
"""Schreibt Kopf (Topbar + Menü) und Fußzeile in alle Seiten von Design V3.

Aufruf (im Ordner "MVD Web"):

    python tools/v3-chrome.py

Navigation und Footer stehen damit nur an EINER Stelle (hier). In den Seiten
wird alles zwischen diesen Markierungen ersetzt:

    <!-- V3:KOPF:START --> ... <!-- V3:KOPF:END -->
    <!-- V3:FUSS:START --> ... <!-- V3:FUSS:END -->

Neue V3-Seite? Unten in SEITEN eintragen und das Skript starten.
"""

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Menüpunkte: (Name, Ziel, Schlüssel). "#..." zeigt auf Bereiche der Startseite.
# "Die Idee" ist die Startseite selbst und beginnt ganz oben beim Logo.
# Eine Gruppe ist ("Gruppe", Name, [Unterpunkte]) und wird im Kopf zum Aufklapp-Punkt.
# Screensaver und Design V1/V2 stehen nur noch im Footer (08.12.2026).
NAV = [
    ("Die Idee", "#top", "start"),
    ("Für Creator", "creator-v3.html", "creator"),
    ("Community", "community-v3.html", "community"),
    # Geschichte 2 (geschichte2-v3.html) und der Spiegel-Gang (multiversum-spiegel.html)
    # sind seit 09.12.2026 nirgends mehr verlinkt, bleiben aber unter ihrer Adresse erreichbar.
    ("Geschichte", "geschichte-v3.html", "geschichte"),
    # "Multiversum" ist die Comicwand (multiversum.html)
    ("Gruppe", "Multiversum", [
        ("Multiversum", "multiversum.html", "multiversum"),
        ("Multiversum-Tabelle", "multiversum-tabelle.html", "multiversum-tabelle"),
    ]),
    ("MFU-App", "mfu-app.html", "app"),
    ("Info", "info-v3.html", "info"),
]

# Ausgeblendete Seiten: stehen weder im Menü noch in der Fußzeile, die Datei bleibt aber liegen.
# Wieder zeigen: Eintrag hier löschen und das Skript starten.
# MFU-AUS (28.12.2026): Die MFU-App-Seite ist auf Wunsch vorübergehend ausgeblendet. Alle Stellen: CLAUDE.md, „MFU-App-Seite ausgeblendet“.
AUSGEBLENDET = {"mfu-app.html"}

# Seite -> (aktiver Menüpunkt, Gegenstück in V1, Gegenstück in V2)
SEITEN = {
    "index.html": ("start", "v1.html", "v2.html"),
    "creator-v3.html": ("creator", "creator.html", "creator-v2.html"),
    "community-v3.html": ("community", "v1.html", "v2.html"),
    "info-v3.html": ("info", "info.html", "info-v2.html"),
    "geschichte-v3.html": ("geschichte", "geschichte.html", "geschichte-v2.html"),
    "geschichte2-v3.html": ("geschichte2", "geschichte.html", "geschichte-v2.html"),
    "multiversum-spiegel.html": ("multiversum-spiegel", "v1.html", "v2.html"),
    "multiversum.html": ("multiversum", "v1.html", "v2.html"),
    "multiversum-tabelle.html": ("multiversum-tabelle", "v1.html", "v2.html"),
    "mfu-app.html": ("app", "v1.html", "v2.html"),
    "screensaver.html": ("screensaver", "v1.html", "v2.html"),
    "bildnachweise.html": ("bildnachweise", "v1.html", "v2.html"),
    "impressum.html": ("impressum", "v1.html", "v2.html"),
    "datenschutz.html": ("datenschutz", "v1.html", "v2.html"),
}

SOCIAL = [
    ("discord", "Discord", "https://discord.gg/M64PfNtug2",
     '<path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4a13.5 13.5 0 0 0-6.4 0L8.6 3a19.8 19.8 0 0 0-5 1.4C.5 9 0 13.3.3 17.6a19.9 19.9 0 0 0 6 3l1.2-1.7c-.7-.3-1.3-.6-1.9-1l.5-.3a14.2 14.2 0 0 0 12 0l.5.3c-.6.4-1.2.7-1.9 1l1.2 1.7a19.9 19.9 0 0 0 6-3c.4-5-.5-9.2-3.6-13.2zM8.1 15c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4S9.3 15 8.1 15zm7.8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/>'),
    ("youtube", "YouTube", "https://www.youtube.com/@MarvelUniverseDE",
     '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.5 15.6V8.4l6.3 3.6z"/>'),
    ("twitch", "Twitch", "https://www.twitch.tv/marveluniversede",
     '<path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/>'),
    ("instagram", "Instagram", "https://www.instagram.com/marvel.universede/",
     '<path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16zM12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.3-1.46.72-2.13 1.38A5.88 5.88 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.88 5.88 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.88 5.88 0 0 0 2.13-1.38 5.88 5.88 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.88 5.88 0 0 0-1.38-2.13A5.88 5.88 0 0 0 19.86.63c-.76-.3-1.64-.5-2.91-.56C15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88z"/>'),
    ("tiktok", "TikTok", "https://www.tiktok.com/@marveluniversede",
     '<path class="tt tt--cyan" d="M16.6 5.8a4.8 4.8 0 0 1-1.1-3.1h-3.3v13.3a2.9 2.9 0 1 1-2-2.8V9.7a6.2 6.2 0 1 0 5.3 6.1V9.2a8 8 0 0 0 4.7 1.5V7.4a4.8 4.8 0 0 1-3.6-1.6z"/>'
     '<path class="tt tt--magenta" d="M16.6 5.8a4.8 4.8 0 0 1-1.1-3.1h-3.3v13.3a2.9 2.9 0 1 1-2-2.8V9.7a6.2 6.2 0 1 0 5.3 6.1V9.2a8 8 0 0 0 4.7 1.5V7.4a4.8 4.8 0 0 1-3.6-1.6z"/>'
     '<path class="tt tt--main" d="M16.6 5.8a4.8 4.8 0 0 1-1.1-3.1h-3.3v13.3a2.9 2.9 0 1 1-2-2.8V9.7a6.2 6.2 0 1 0 5.3 6.1V9.2a8 8 0 0 0 4.7 1.5V7.4a4.8 4.8 0 0 1-3.6-1.6z"/>'),
    ("x", "X", "https://x.com/MarvelUniversDE",
     '<path d="M18.2 2.3h3.4l-7.4 8.5L23 21.7h-6.8l-5.3-7-6.1 7H1.4l7.9-9.1L1 2.3h7l4.8 6.4zm-1.2 17.4h1.9L7.1 4.2H5z"/>'),
]


def exists(target):
    """Menüpunkte zu Seiten, die es (noch) nicht gibt oder die ausgeblendet sind, werden ausgelassen."""
    if target.split("#")[0] in AUSGEBLENDET:
        return False
    return target.startswith("#") or (ROOT / target.split("#")[0]).exists()


def href(target, page):
    """Bereiche der Startseite: auf der Startseite selbst nur "#..."."""
    if target.startswith("#") and page != "index.html":
        return "index.html" + target
    return target


def kopf(page, cur, v1, v2, ind):
    """Oben: Aufklapp-Punkt für Multiversum; V1/V2 und der
    Screensaver stehen nur noch im Footer."""
    nav = []
    menu = []
    for eintrag in NAV:
        if eintrag[0] == "Gruppe":
            _, gname, kinder = eintrag
            kinder = [k for k in kinder if exists(k[1])]
            if not kinder:
                continue
            aktiv = any(k[2] == cur for k in kinder)
            a_attr = ' data-aktiv="true"' if aktiv else ""
            offen = "true" if aktiv else "false"
            gid = "grp-" + gname.lower()
            nav.append(f'{ind}    <span class="navgrp" data-navgrp{a_attr}>')
            nav.append(f'{ind}      <button type="button" class="navgrp__btn" aria-expanded="false" aria-haspopup="true" aria-controls="{gid}">{gname}</button>')
            nav.append(f'{ind}      <span class="navgrp__list" id="{gid}">')
            for name, target, key in kinder:
                c = ' aria-current="page"' if key == cur else ""
                nav.append(f'{ind}        <a href="{href(target, page)}"{c}>{name}</a>')
            nav.append(f'{ind}      </span>')
            nav.append(f'{ind}    </span>')
            menu.append(f'{ind}    <li class="menu__gruppe" data-navgrp{a_attr}>')
            menu.append(f'{ind}      <button type="button" class="navgrp__btn" aria-expanded="{offen}" aria-controls="m{gid}">{gname}</button>')
            menu.append(f'{ind}      <ul class="navgrp__list" id="m{gid}">')
            for name, target, key in kinder:
                c = ' aria-current="page"' if key == cur else ""
                menu.append(f'{ind}        <li><a href="{href(target, page)}"{c}>{name}</a></li>')
            menu.append(f'{ind}      </ul>')
            menu.append(f'{ind}    </li>')
            continue
        name, target, key = eintrag
        if not exists(target):
            continue
        cur_attr = ' aria-current="page"' if key == cur else ""
        nav.append(f'{ind}    <a href="{href(target, page)}"{cur_attr}>{name}</a>')
        menu.append(f'{ind}    <li><a href="{href(target, page)}"{cur_attr}>{name}</a></li>')
    return "\n".join([
        f'{ind}<header class="topbar" id="topbar">',
        f'{ind}  <a class="topbar__brand" href="index.html" aria-label="MUDE – zur Startseite">',
        f'{ind}    <span class="hl">MUDE</span>',
        f'{ind}  </a>',
        f'{ind}',
        f'{ind}  <nav class="topbar__nav" aria-label="Hauptmenü">',
        *nav,
        f'{ind}  </nav>',
        f'{ind}',
        f'{ind}  <button id="menu-toggle" class="hamburger" aria-label="Menü öffnen" aria-expanded="false" aria-controls="menu">',
        f'{ind}    <span></span><span></span><span></span>',
        f'{ind}  </button>',
        f'{ind}</header>',
        f'{ind}',
        f'{ind}<nav id="menu" class="menu" hidden>',
        f'{ind}  <ul>',
        *menu,
        f'{ind}    <li><a href="{href("#kontakt", page)}">Kontakt</a></li>',
        f'{ind}  </ul>',
        f'{ind}</nav>',
        f'{ind}<script defer src="js/menue-gruppen.js"></script>',
        f'{ind}<script defer src="js/doomsday.js"></script>',
    ])


def fuss(page, cur, v1, v2, ind):
    icons = []
    for brand, title, url, paths in SOCIAL:
        svg = f'<svg viewBox="0 0 24 24" aria-hidden="true">{paths}</svg><span class="sr-only">{title}</span>'
        if url:
            icons.append(f'{ind}      <a class="social-icon" data-brand="{brand}" href="{url}" target="_blank" rel="noopener" title="{title}">{svg}</a>')
        else:
            icons.append(f'{ind}      <span class="social-icon social-icon--soon" data-brand="{brand}" title="{title}">{svg}</span>')
    # Reihenfolge wie im Menü: Screensaver ganz oben, die Startseite heißt „Die Idee“.
    # Im Footer stehen die Links in Spalten zu je vier nebeneinander (CSS: .v3 .footer__links),
    # die erste Spalte endet also bei „Community“, die zweite bei „MFU-App“.
    links = [("Screensaver", "screensaver.html"),
             ("Die Idee", "index.html"), ("Für Creator", "creator-v3.html"), ("Community", "community-v3.html"),
             ("Geschichte", "geschichte-v3.html"),
             ("Multiversum", "multiversum.html"),
             ("Multiversum-Tabelle", "multiversum-tabelle.html"),
             ("MFU-App", "mfu-app.html"), ("Info", "info-v3.html"),
             ("Bildnachweise", "bildnachweise.html"),
             ("Impressum", "impressum.html"), ("Datenschutz", "datenschutz.html"),
             ("Kontakt", href("#kontakt", page)), ("Design V1", v1), ("Design V2", v2)]
    return "\n".join([
        f'{ind}<footer class="footer">',
        f'{ind}  <div class="footer__inner">',
        f'{ind}    <div class="footer__col">',
        f'{ind}      <p class="footer__brand"><span class="hl">MUDE</span></p>',
        f'{ind}      <p class="footer__note">Marvel Universe Deutsch – ein Fan-Projekt im Aufbau.</p>',
        f'{ind}    </div>',
        f'{ind}',
        f'{ind}    <div class="footer__col">',
        f'{ind}      <h4>Social Media</h4>',
        f'{ind}      <div class="footer__social">',
        *icons,
        f'{ind}      </div>',
        f'{ind}      <p class="footer__note">Kontakt läuft über den <a href="https://discord.gg/M64PfNtug2" target="_blank" rel="noopener">Discord-Server</a>.</p>',
        f'{ind}    </div>',
        f'{ind}',
        f'{ind}    <div class="footer__col">',
        f'{ind}      <h4>Links</h4>',
        f'{ind}      <ul class="footer__links">',
        *[f'{ind}        <li><a href="{u}">{n}</a></li>' for n, u in links if exists(u)],
        f'{ind}      </ul>',
        f'{ind}    </div>',
        f'{ind}  </div>',
        f'{ind}',
        f'{ind}  <p class="footer__copyright">© 2026 MUDE. Fan-Projekt, keine Verbindung zu Marvel oder Disney.</p>',
        f'{ind}</footer>',
    ])


# Doomsday-Look (Dezember): Diese Zeilen stehen im <head> gleich nach js/leistung.js. Die kleine
# Inline-Zeile setzt <html class="doomsday"> sehr früh (1.–31. Dezember, Test: ?doomsday=an|aus,
# gilt bis der Tab zu ist; dauerhaft über den Schalter auf der Startseite: js/doom-schalter.js,
# localStorage „mude-doomsday-wahl“ = an|aus), damit der normale Look nicht kurz aufblitzt. Farben: css/doomsday.css,
# Risse/Blitze/Glitch: js/doomsday.js (wird im Kopf-Block geladen).
DOOM_START, DOOM_END = "<!-- V3:DOOM:START -->", "<!-- V3:DOOM:END -->"
DOOM = "\n".join([
    DOOM_START,
    '<script>(function(){var q=/[?&]doomsday=(an|aus)\\b/.exec(location.search),s=null;'
    'try{if(q){sessionStorage.setItem("mude-doomsday",q[1]);}s=sessionStorage.getItem("mude-doomsday")||localStorage.getItem("mude-doomsday-wahl");}catch(e){s=q&&q[1];}'
    'if(s?s==="an":new Date().getMonth()===11){document.documentElement.classList.add("doomsday");}})();</script>',
    '<link rel="stylesheet" href="css/doomsday.css">',
    DOOM_END,
])
LEISTUNG_TAG = '<script src="js/leistung.js"></script>'


def doom(text):
    """Setzt den Doomsday-Block in den <head> (ersetzt einen vorhandenen)."""
    pat = re.compile(re.escape(DOOM_START) + r".*?" + re.escape(DOOM_END), re.S)
    if pat.search(text):
        return pat.sub(lambda m: DOOM, text, count=1), True
    if LEISTUNG_TAG in text:
        return text.replace(LEISTUNG_TAG, LEISTUNG_TAG + "\n" + DOOM, 1), True
    return text, False


def fill(text, name, builder):
    start, end = f"<!-- V3:{name}:START -->", f"<!-- V3:{name}:END -->"
    pat = re.compile(r"(?P<ind>[ \t]*)" + re.escape(start) + r".*?" + re.escape(end), re.S)
    m = pat.search(text)
    if not m:
        return text, False
    ind = m.group("ind")
    block = f"{ind}{start}\n{builder(ind)}\n{ind}{end}"
    return text[:m.start()] + block + text[m.end():], True


def main():
    for page, (cur, v1, v2) in SEITEN.items():
        p = ROOT / page
        if not p.exists():
            print(f"(fehlt noch: {page})")
            continue
        raw = p.read_bytes().decode("utf-8")
        nl = "\r\n" if "\r\n" in raw else "\n"
        text = raw.replace("\r\n", "\n")
        text, a = fill(text, "KOPF", lambda ind: kopf(page, cur, v1, v2, ind))
        text, b = fill(text, "FUSS", lambda ind: fuss(page, cur, v1, v2, ind))
        text, c = doom(text)
        if not c:
            print(f"Kein js/leistung.js im <head> von {page} – Doomsday-Block fehlt", file=sys.stderr)
        if not (a or b):
            print(f"Keine V3-Markierungen in {page}", file=sys.stderr)
            continue
        p.write_bytes(text.replace("\n", nl).encode("utf-8"))
        print(f"{page}: Kopf {'ok' if a else '-'}, Fuß {'ok' if b else '-'}")


if __name__ == "__main__":
    main()
