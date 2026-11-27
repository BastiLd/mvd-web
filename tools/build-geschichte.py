#!/usr/bin/env python3
"""Baut die Geschichte aus content/geschichte.txt in die Website ein.

Aufruf (im Ordner "MVD Web"):

    python tools/build-geschichte.py

Was dabei passiert:

  1. content/geschichte.txt wird gelesen. Format je Eintrag:
         09.01.2026                     <- Datumszeile
         # 9. Januar 2026 – Titel       <- Überschrift
         ## Zwischenüberschrift         <- optional
         Absatz ...                     <- jeder Absatz eine Zeile
         **Fetter Schlusssatz**         <- optional, wird hervorgehoben
     Im Text sind **fett** und *kursiv* erlaubt.

  2. In geschichte-v2.html werden die Bereiche zwischen diesen Markierungen
     neu geschrieben (alles dazwischen wird ersetzt):
         <!-- GESCHICHTE:META:START --> ... <!-- GESCHICHTE:META:END -->
         <!-- GESCHICHTE:TOC:START -->  ... <!-- GESCHICHTE:TOC:END -->
         <!-- GESCHICHTE:TEXT:START --> ... <!-- GESCHICHTE:TEXT:END -->

  3. js/story-data.js wird neu geschrieben. Die Multiversum-Karte liest daraus.

Der Text selbst wird nicht verändert, nur in HTML übersetzt.
"""

import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "geschichte.txt"
PAGE = ROOT / "geschichte-v2.html"
DATA = ROOT / "js" / "story-data.js"

MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
          "August", "September", "Oktober", "November", "Dezember"]
SHORT = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"]

DATE_LINE = re.compile(r"^(\d{2})\.(\d{2})\.(\d{4})$")
HEAD_SPLIT = re.compile(r"\s+([–-])\s+")

try:
    sys.stdout.reconfigure(errors="replace")
    sys.stderr.reconfigure(errors="replace")
except AttributeError:
    pass


def inline(text):
    """Escapen und **fett** / *kursiv* in HTML übersetzen."""
    out = html.escape(text, quote=False)
    out = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", out)
    out = re.sub(r"(?<![*\w])\*(?=\S)(.+?)(?<=\S)\*(?![*\w])", r"<em>\1</em>", out)
    return out


def plain(text):
    return re.sub(r"\*+", "", text).strip()


def parse(raw):
    entries = []
    cur = None
    for line_no, line in enumerate(raw.splitlines(), 1):
        line = line.strip()
        if not line:
            continue
        m = DATE_LINE.match(line)
        if m:
            day, month, year = (int(g) for g in m.groups())
            cur = {"day": day, "month": month, "year": year, "heading": None, "blocks": []}
            entries.append(cur)
            continue
        if cur is None:
            sys.exit(f"Zeile {line_no}: Text steht vor der ersten Datumszeile: {line[:50]}")
        if line.startswith("# "):
            cur["heading"] = line[2:].strip()
        elif line.startswith("## "):
            cur["blocks"].append(("sub", line[3:].strip()))
        elif line.startswith("**") and line.endswith("**") and line.count("**") == 2:
            cur["blocks"].append(("sum", line[2:-2].strip()))
        else:
            cur["blocks"].append(("p", line))

    seen = {}
    for e in entries:
        stamp = f"{e['day']:02d}.{e['month']:02d}.{e['year']}"
        if not e["heading"]:
            sys.exit(f"Eintrag {stamp} hat keine Überschrift (Zeile mit '# ').")
        parts = HEAD_SPLIT.split(e["heading"], maxsplit=1)
        if len(parts) == 3:
            e["date_text"], e["sep"], e["title"] = parts
        else:
            e["date_text"], e["sep"], e["title"] = "", "", e["heading"]
        expect = f"{e['day']}. {MONTHS[e['month'] - 1]} {e['year']}"
        if e["date_text"] and e["date_text"] != expect:
            print(f"Hinweis: Datumszeile {stamp} passt nicht zur Überschrift "
                  f"'{e['date_text']}'.", file=sys.stderr)
        e["iso"] = f"{e['year']:04d}-{e['month']:02d}-{e['day']:02d}"
        base = "tag-" + e["iso"]
        n = seen.get(base, 0)
        seen[base] = n + 1
        e["id"] = base if n == 0 else f"{base}-{n + 1}"
    return entries


def body_html(e, indent):
    out = []
    for kind, text in e["blocks"]:
        if kind == "sub":
            out.append(f"{indent}<h4>{inline(text)}</h4>")
        elif kind == "sum":
            out.append(f'{indent}<p class="g-entry__sum"><strong>{inline(text)}</strong></p>')
        else:
            out.append(f"{indent}<p>{inline(text)}</p>")
    return out


def render_toc(entries, ind):
    lines = []
    current = None
    for e in entries:
        key = (e["year"], e["month"])
        if key != current:
            if current is not None:
                lines.append(f"{ind}    </ol>")
                lines.append(f"{ind}  </li>")
            current = key
            lines.append(f'{ind}  <li class="gt-toc__month">')
            lines.append(f'{ind}    <p class="gt-toc__month-name">{MONTHS[e["month"] - 1]} {e["year"]}</p>')
            lines.append(f'{ind}    <ol class="gt-toc__items">')
        label = f'{e["day"]:02d}. {SHORT[e["month"] - 1]}'
        lines.append(
            f'{ind}      <li><a class="gt-toc__link" href="#{e["id"]}" data-target="{e["id"]}">'
            f'<time class="gt-toc__date" datetime="{e["iso"]}">{label}</time>'
            f'<span class="gt-toc__name">{inline(e["title"])}</span></a></li>')
    if current is not None:
        lines.append(f"{ind}    </ol>")
        lines.append(f"{ind}  </li>")
    return "\n".join(lines)


def render_text(entries, ind):
    lines = []
    total = len(entries)
    for i, e in enumerate(entries):
        date_span = ""
        if e["date_text"]:
            date_span = (f'<span class="g-entry__date">{inline(e["date_text"])}</span> '
                         f'<span class="g-entry__sep">{html.escape(e["sep"])}</span> ')
        lines += [
            f'{ind}<article class="g-entry" id="{e["id"]}" data-index="{i}">',
            f'{ind}  <header class="g-entry__head">',
            f'{ind}    <p class="g-entry__stamp"><time datetime="{e["iso"]}">'
            f'{e["day"]:02d}.{e["month"]:02d}.{e["year"]}</time>'
            f'<span class="g-entry__count">{i + 1:02d} / {total:02d}</span></p>',
            f'{ind}    <h3 class="g-entry__title"><span class="g-entry__mark">{date_span}'
            f'<span class="g-entry__name">{inline(e["title"])}</span></span></h3>',
            f'{ind}  </header>',
            f'{ind}  <div class="g-entry__body">',
        ]
        lines += body_html(e, ind + "    ")
        lines += [f"{ind}  </div>", f"{ind}</article>"]
    return "\n".join(lines)


def render_meta(entries, ind):
    first, last = entries[0], entries[-1]
    if first["year"] == last["year"]:
        span = f'{MONTHS[first["month"] - 1]} bis {MONTHS[last["month"] - 1]} {last["year"]}'
    else:
        span = f'{MONTHS[first["month"] - 1]} {first["year"]} bis {MONTHS[last["month"] - 1]} {last["year"]}'
    return f'{ind}<p class="gt__kicker">{len(entries)} Einträge · {span}</p>'


def inject(page, name, builder):
    start = f"<!-- GESCHICHTE:{name}:START -->"
    end = f"<!-- GESCHICHTE:{name}:END -->"
    pattern = re.compile(r"(?P<ind>[ \t]*)" + re.escape(start) + r".*?" + re.escape(end), re.S)
    match = pattern.search(page)
    if not match:
        sys.exit(f"Markierung {start} fehlt in {PAGE.name}.")
    ind = match.group("ind")
    replacement = f"{ind}{start}\n{builder(ind)}\n{ind}{end}"
    return page[:match.start()] + replacement + page[match.end():]


def story_data(entries):
    data = []
    for e in entries:
        paragraphs = [plain(t) for k, t in e["blocks"] if k == "p"]
        summary = next((plain(t) for k, t in e["blocks"] if k == "sum"), "")
        data.append({
            "id": e["id"],
            "date": e["iso"],
            "dateLabel": f'{e["day"]}. {MONTHS[e["month"] - 1]} {e["year"]}',
            "title": plain(e["title"]),
            "teaser": paragraphs[0] if paragraphs else "",
            "summary": summary,
            "html": "".join(body_html(e, "")),
        })
    return data


def main():
    raw = SRC.read_text(encoding="utf-8")
    entries = parse(raw)
    if not entries:
        sys.exit("Keine Einträge gefunden.")

    page = PAGE.read_text(encoding="utf-8")
    page = inject(page, "META", lambda ind: render_meta(entries, ind))
    page = inject(page, "TOC", lambda ind: render_toc(entries, ind))
    page = inject(page, "TEXT", lambda ind: render_text(entries, ind))
    with open(PAGE, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(page)

    js = ("/* Automatisch erzeugt von tools/build-geschichte.py aus content/geschichte.txt.\n"
          "   Nicht von Hand ändern – Text in der .txt anpassen und das Skript neu starten. */\n"
          "window.MVD_STORY = " + json.dumps(story_data(entries), ensure_ascii=False, indent=1) + ";\n")
    with open(DATA, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js)

    print(f"{len(entries)} Einträge eingebaut: {PAGE.name}, js/{DATA.name}")


if __name__ == "__main__":
    main()
