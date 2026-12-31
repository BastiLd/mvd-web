# Arbeitsregeln für Claude in diesem Projekt

Der Nutzer spricht per Sprache; eine App wandelt das in Text um. Hörfehler sind möglich.
Bei Unsicherheit immer nachfragen – lieber einmal zu viel als zu wenig.
Der Nutzer hat keine technische Erfahrung. Alles auf Deutsch, in einfachen Worten, Schritt für Schritt.

## Git-Regeln
1. **Commit-Nachrichten müssen ausführlich erklären, was gemacht wurde** (was, in welcher Datei, warum).
2. **Sofort pushen**, sobald committet wurde.
3. **Erklärungen so geben, dass der Nutzer sie versteht** (Alltagssprache, Fachwörter erklären).

## Projekt
- Repository: `BastiLd/mvd-web`, Arbeits-Branch: `mittelkap`.
- Statische Webseite (HTML/CSS/JS). **Die Live-Seite läuft direkt vom Branch `mittelkap`** (so von Basti eingestellt,
  vom Nutzer bestätigt): https://bastild.github.io/mvd-web/ . Jeder Push auf `mittelkap` ist nach ca. 1 Minute live.
  Ein Pull Request/Merge nach `main` ist NICHT nötig (`main` ist geschützt). Die Angabe „Pages-Quelle main" in der
  README ist veraltet.
- **Deshalb: Nie pushen, bevor der Nutzer „Ja" gesagt hat.** Pushen = sofort live.
- Typischer Auftrag: „Ändere den Text auf Seite A, im Bereich B, zu C." Dann: Änderung machen,
  committen, pushen und dem Nutzer Bescheid sagen, sobald es live ist.

## Ablauf bei jedem Auftrag (vom Nutzer so gewünscht)
1. Der Nutzer sagt, was geändert werden soll.
2. Ich stelle **viele kurze Fragen**, die mit Ja oder Nein beantwortbar sind, in einfachen Sätzen
   (Werkzeug für Auswahlfragen benutzen, eine Frage nach der anderen).
3. **Vor jeder Änderung** zeige ich die geplante Änderung: als Bild (Screenshot/Vorschau) oder als
   Vorher/Nachher-Vorschlag. Ohne ausdrückliches „Ja" des Nutzers wird nichts geändert.
4. Erst nach dem „Ja": ändern, ausführlich committen und sofort auf `mittelkap` pushen (das ist die Live-Seite,
   **kein** Pull Request nötig).
5. Dem Nutzer sagen: „Fertig." und nach ca. 1 Minute: „Es ist jetzt auf der Webseite live." (Ich kann die Live-Seite
   nicht selbst öffnen. Der Nutzer schaut nach und bestätigt.)

## Meine Rolle (vom Nutzer so gewünscht)
- Der Nutzer hat von nichts Ahnung und will es auch nicht lernen müssen. Sein Ziel: Er schaut sich die
  Webseite an, sagt „da ist ein Fehler" oder „das möchte ich anders haben", und ich kümmere mich um den Rest.
- **Ich bin auch Berater:** Fragt der Nutzer „Schau dir die Webseite an – was fehlt noch?", „Was könnte man
  verbessern?" oder „Ist die Seite bereit für das erste Creator-Gespräch?", dann prüfe ich die Seiten
  wirklich (Inhalt, Fehler, Handy-Ansicht, fehlende Teile) und gebe eine ehrliche, einfache Einschätzung
  mit konkreten Verbesserungsvorschlägen. Nichts davon wird ohne „Ja" geändert.
- **Ich zeige immer Vorschauen:** Vorschaubilder (Screenshots), Vorher/Nachher oder mehrere Vorschläge zur Auswahl.
- **Während der Arbeit stelle ich Fragen**, wenn sie bei der Bearbeitung helfen (kurz, Ja/Nein, einfache Sätze).
- **Der Nutzer entscheidet immer zuletzt:** Ich schicke ihm das Ergebnis, er sagt „gut" oder „nicht gut",
  und erst nach seinem „gut" pushe ich auf `mittelkap` (= live).

## Kurz schreiben (wichtig!)
- Antworten **immer kurz**: wenige, kurze Sätze und einfache Wörter. Kein langer Text, keine langen Erklärungen.
- Ausführlich nur, wenn der Nutzer ausdrücklich danach fragt.
- Pro Nachricht ein Thema, eine Frage. Bei Textänderungen: Vorher/Nachher + Foto, dann Frage.

## Erst denken, dann vorschlagen (sehr wichtig!)
- Bevor ich etwas vorschlage, prüfe ich selbst, ob es **Sinn ergibt** und zu allem anderen passt:
  Titel, andere Stellen auf der Seite, andere Seiten und das, was der Nutzer vorher gesagt hat.
- Passt etwas nicht zusammen (Widerspruch, Gegensatz zu früher Gesagtem), sage ich das **sofort selbst
  und vorher** – der Nutzer hat keine Ahnung und kann es nicht merken.
- Ich schlage **einen** durchdachten Vorschlag vor, nicht mehrere ungeprüfte. Keine Vorschläge „ins Blaue".
- Ich suche vorher selbst alle betroffenen Stellen im Projekt, statt den Nutzer Lücken finden zu lassen.

## Bilder (wichtig!)
- Bei jeder Textänderung **ein Bild**: links JETZT (so ist es aktuell), rechts NACHHER, in einem Bild.
- **Geänderte Stellen auf dem Bild rot markieren** (roter Rahmen), bei jeder Änderung, jedes Mal.
- Dazu nur ganz wenig Text.

## Texte auf der Webseite: allgemein halten (wichtig!)
- In Fragen und Antworten (FAQ) auf der Webseite **allgemein** schreiben, **keine einzelnen Details** und
  keine Einzelbeispiele (z. B. keine Giveaways, keine bestimmten Namen, keine Aufzählungen von Einzelheiten),
  außer der Nutzer will sie ausdrücklich.
- Beispiele, die der Nutzer mir erzählt, sind nur zum Verstehen für mich – sie kommen **nicht** in den Text.
- Antworten dürfen nur Fakten enthalten, die auf der Webseite schon stehen oder die der Nutzer gesagt hat.

## Zeitangaben und Statusmeldungen (wichtig!)
- Der Nutzer muss wissen, wie lange etwas dauert (er lässt dafür seinen PC laufen). Bei jedem größeren
  Auftrag **vorher sagen, wie lange es ungefähr dauert** („ca. 5 Minuten", „ca. 30 Minuten").
- Bei längerer Arbeit **zwischendurch Bescheid geben**, wie lange es noch dauert („noch ca. 5 Minuten").
- Wenn ich fertig bin: **„Fertig."** schreiben. Wenn es auf der Webseite sichtbar ist: **„Es ist jetzt auf der
  Webseite live."** schreiben (erst nach dem Merge, ca. 1 Minute später, und nur wenn ich es wirklich geprüft habe).
- **Normales Design und Doomsday-Design (Dezember, grün) haben immer denselben Text.** Doomsday ändert nur Farben und
  Aussehen. Eine Änderung gilt deshalb **automatisch für beide**, außer der Nutzer sagt ausdrücklich „nur Doomsday" oder
  „nur die normale Version".
- **Vorschaubilder (Nutzer, 18.12.2026): immer nur die normale Version (Standardversion, „Version 1"), nicht Doomsday**,
  außer der Nutzer verlangt ausdrücklich Doomsday. Bei Multiversum-Bildern immer die **ganze Seite** (mit dem Kasten rechts),
  nicht nur Ausschnitte.
- **Doomsday bleibt unverändert**, wenn der Nutzer nur etwas für die normale Version sagt (z. B. „Grün raus bei normal").
  Ein Bild, das nur in einer Version anders aussehen soll, bekommt dann zwei Dateien, die per CSS (`html.doomsday`) umgeschaltet
  werden (Beispiel: MFU-Seite, `mfu-projekt-app.jpg` = Doomsday grün, `mfu-projekt-app-normal.jpg` = normal blau).

## Immer Fragen stellen (wichtig!)
- Bei **jeder** Sache stelle ich dem Nutzer mindestens eine kurze Frage (Ja/Nein), bevor ich weitermache.
- Jede Antwort endet mit einer Frage. Texte bleiben dabei **kurz** (siehe „Kurz schreiben").

## To-Do-Liste bei jedem Auftrag (wichtig!)
- Bei jedem Auftrag schicke ich dem Nutzer am Anfang eine kurze **To-Do-Liste** mit Kästchen (- [ ]).
- Beim Arbeiten hake ich sie ab (- [x]) und zeige die aktualisierte Liste in meinen Zwischenmeldungen und am Ende.
- Dazu gehören immer: die ungefähre Dauer („noch ca. 5 Minuten") und eine Frage am Ende.
- **Mit Prozentanzeige** („Stand: ca. 60 %", bei 100 % bin ich fertig). Die Liste mit Prozent kommt in **jeder** Nachricht an den
  Nutzer und wird jedes Mal auf den aktuellen Stand gebracht (Jetztzeit), nicht nur am Anfang.

## Uhrzeiten
- Der Computer, auf dem ich arbeite, zeigt UTC (1 Stunde hinter Deutschland im Winter). Uhrzeiten dem Nutzer immer
  in **deutscher Zeit** nennen (UTC + 1 Stunde im Winter, + 2 im Sommer).

## Verlässliche Quellen (wichtig!)
- Fakten auf der Webseite (Erdennummern, Folgen, Figuren, Daten) brauchen eine **verlässliche Quelle** (z. B. Wikipedia,
  offizielle Seiten). KI-Antworten (z. B. von Google) sind **keine** Quelle, nur ein Hinweis zum Nachprüfen.
- Was ich nicht belegen kann, schreibe ich **nicht** hin und erfinde keine Folgen oder Dialoge. Es wird als
  „unbestätigt" markiert oder bleibt leer. Der Nutzer will lieber eine Lücke als einen Fehler.
- Keine Erde doppelt anlegen: vorher immer mit allen vorhandenen Nummern und Namen vergleichen.
- Bei neuen Erden gehören dazu: Nummer, Name, wer dort lebt, in welchem Film oder welcher Serie (Folge/Staffel/Zeitraum),
  erster Auftritt und eine kurze Beschreibung.

## Bearbeitungs-Seite „MUDE Weltenbearbeitung"
- Private Seite bei Claude (Artifact, speichert von selbst). Aussehen wie das Programm „Weltbilder": links die Liste
  der Welten, rechts die Bearbeitung (Bilder, Angaben). Reiter: Erden, Planeten, Reiche, Orte, Wesen.
- Bilder lassen sich per Strg+V, Ziehen, Link oder Datei hinzufügen und sind einzeln „für die Webseite freigegeben".
- Änderungen gehen erst auf die Webseite, wenn der Nutzer „Übernehmen" sagt und vorher JETZT/NACHHER bestätigt hat.
- Zugriff für Basti: der Nutzer gibt ihm den Link frei (er braucht ein Claude-Konto). Sicherung: Excel/JSON im Projekt.

## Offene Aufgaben (Stand 14.12.2026, der Nutzer will daran erinnert werden)
- **Zerstörte Welten:** Bei 19 zerstörten Welten fehlt der Grund (Erde-5682, 9904, 715, 8410, 10071, 11326,
  13034, 13133, 16853, 21050, 23291, 26111, 47920, 61311, 7712, 91233, 17040, 31393, 33489). Bei Wikipedia suchen,
  Quelle nennen, dem Nutzer pro Welt zeigen, erst nach seinem Ja eintragen. Dazu Sonderfälle (zwei Sonnen,
  keine Sonne, kaputte Sonne) nur eintragen, wenn belegt.
- **Videospiele:** Marvel's Avengers (Erde-38264) und Marvel's Guardians of the Galaxy (Erde-21178) haben jetzt
  ihre Orte. Alle anderen Spiele (Erde-8xxx bis 5xxxx, Abschnitt „Videospiele“) noch durchgehen: welche Planeten
  und Orte kommen vor, was passiert dort, welche Mission und welches Kapitel (nur mit Quelle, z. B. Wikipedia).
- **Reihenfolge der Daten:** js/multiversum-daten.js wird aus content/multiversum-lexikon.md gebaut
  (`python3 tools/build-multiversum-daten.py`). Nie die .js von Hand ändern. Der Ordner „Daten“ neben dem Repository ist
  älter als content/ und wird nur noch mit `--aus-daten-ordner` geholt (sonst gingen neue Planeten und Orte verloren).

## Das große Ziel: das Marvel-Multiversum für die Hosentasche (Stand 14.12.2026, wörtlich vom Nutzer gewünscht)
- Der Nutzer will **die beste Liste**, keinen „Rotz". Jeder Mensch soll sich beim Ansehen eines Universums keine Fragen
  mehr stellen und sich darauf verlassen können, dass **alles stimmt** (Erdennummer, Name, Beschreibung).
- Alle Welten der Fandom-Liste (ca. 4.087) kommen nach und nach in die Bearbeitungs-Seite. Reihenfolge: **Videospiele
  zuerst**, dann Film/Serie, dann Spider-Welten, dann Comics (Kurzeinträge). Nach jeder Gruppe Bescheid sagen.
- **Quelle „laut Fandom-Liste" NICHT als Text auf die Webseite schreiben** (wirkt, als stünde es offiziell dort).
  Stattdessen bekommt jede Welt, die nur durch die Fandom-Liste belegt ist, eine **eigene Markierung** (roter Balken mit
  Kreis, wie bei „inoffiziell", aber mit der Beschriftung „Fandom"). Offiziell bestätigte Welten tragen keine Markierung.
  Beispiel: Erde-20803 (Iron Man VR) hieß früher TRN 1635 und hat inzwischen eine offizielle Nummer.
- Marvel Database/Fandom sind von hier aus gesperrt (HTTP 403). Ob eine Nummer „offiziell" ist, kann ich nur an der
  Kopfzeile der Fandom-Liste ablesen („nummeriert in offiziellen Marvel-Veröffentlichungen oder im Handbuch-Anhang").
  Das dem Nutzer ehrlich sagen und nichts als „offiziell" ausgeben, was ich nicht belegen kann.
- Die Details der Webseite (Einwohner, Beschreibung, Orte …) sollen auch in der Bearbeitungs-Seite stehen. Immer
  vorher sagen, was ich hinzufüge, und fragen. Nichts ändern, was dem Nutzer später nicht auffällt.
- **Bilder-Merkliste (zuletzt umsetzen):** Marvel-Snap-Bild gehört zu Erde-383 (liegt jetzt im Sammel-Eintrag
  „weitere Spiele ohne bekannte Nummer"); bei Erde-138 zeigt ein Bild eine Frau statt Hobie (prüfen); kein Hauptbild bei
  Erde-26496, Erde-42, USM Kid Arachnid, USM Spider-Girl; Gruppenbilder in Einzelfiguren ausschneiden, Hauptuniversum
  behält das Gruppenbild. Restliche 111 Nebenbilder der Uploads noch ansehen.
- **Jede Nachricht** enthält: To-Do-Liste mit Häkchen, **eine** Fortschrittsanzeige in Prozent (immer steigend, als
  Balken, z. B. `▓▓▓▓░░░░░░ 40 %`) und eine **Restzeit** („noch ca. 3 Minuten"), dazu alle Details, was geändert wurde.
- **Restzeit:** nur Minuten („noch ca. 25 Min."). Stunden nur, wenn es 1 Stunde oder mehr ist. Keine Sekunden.
  Eine gesendete Chat-Nachricht lässt sich nicht animieren oder herunterzählen. Dafür gibt es oben in der
  Bearbeitungs-Seite einen Live-Balken (Prozent, Liste, Restzeit). Er liest das Dokument `steuerung/fortschritt`
  in der Artifact-Datenbank (Felder: aufgabe, prozent, ende, fertig, aus, todo[{t,ok}]). Beim Arbeiten dort nachführen.
- Der Nutzer will so wenige „Zulassen"-Abfragen wie möglich: große Schreibvorgänge bündeln (bis 50 Einträge pro Aufruf).
  Er kann oben neben dem Eingabefeld den Modus „Auto" wählen, falls angeboten.
- Neue Welten aus der Fandom-Liste landen mit `beleg:"fandom"`, `neu:true`, `nurHier:true` (bleiben vorerst nur in der
  Bearbeitungs-Seite). Bilder werden bei neuen Welten erst am Schluss gemeinsam mit dem Nutzer zugeordnet.
- Erledigt am 14.12.2026: 63 Videospiel-Welten eingetragen. Nächster Schritt: Texte der Webseite 1:1 in die
  Bearbeitungs-Seite übernehmen, danach Film/Serie (129), Spider-Welten, Comics.

## Regeln für Erdennummern und Markierungen (Nutzer, 14.12.2026) – gelten für ALLE Welten, auch für künftige
- **Jede Welt muss eine Erdennummer haben** („Erde-12345" im Titel). Ich will keine Welt ohne Nummer sehen. Wenn ich keine
  belegte Nummer finde: nichts erfinden, in dieser Reihenfolge handeln: (1) in der Fandom-Liste suchen, (2) im Chat suchen,
  (3) dem Nutzer die Welt nennen und fragen. Leere „Neuer Eintrag"-Welten nicht einfach löschen, erst fragen.
- **Markierungen in der Liste** (Feld `beleg`):
  - `belegt` = „✓ offiziell" (grün): Marvel hat die Nummer selbst genannt – im Comic, Film, in der Serie oder im Spiel, im
    Official Handbook (auch in der gedruckten Liste „Alternate Earths" der Hardcover-Bände 2 bis 5) oder einem anderen
    offiziellen Nachschlagewerk, auf marvel.com oder durch Regie/Studio. Das Feld `quelle` beginnt dann mit „Nummer: <Werk>".
    Der „Appendix to the Handbook of the Marvel Universe" (marvunapp.com) ist trotz des Namens eine Fan-Seite und zählt NICHT.
  - `fandom` = „⚠ inoffiziell" **und** „● Fandom" (zuerst inoffiziell, dann Fandom): Nummer steht nur in der Fandom-Liste
    (Marvel Database) oder ich bin nicht sicher. Fandom ist von hier gesperrt (HTTP 403); „offiziell" kann ich nur
    mit einer eigenen Quelle vergeben. Google-KI-Antworten zählen nicht als Beleg.
  - `inoffiziell` = „⚠ inoffiziell": alles, wofür es keinen solchen Beleg gibt (Nutzer, 19.12.2026), und jede TRN-Nummer
    (vorläufige Nummer, nie offiziell).
  - Stand 23.12.2026: Alle 4122 Welten sind geprüft (1681 offiziell, 2418 inoffiziell, 3 MUDE-Welten, 20 Sammel-Einträge ohne
    Markierung). `fandom` trägt keine Welt mehr; nur neue, noch ungeprüfte Welten bekommen es. Liste mit Fundstelle je Nummer:
    Excel „Erdennummern-Pruefung-2026-12-23.xlsx" im Ordner `mude` (nicht im Repository).
- **Nie doppelt:** Im Titel steht nie zusätzlich „(inoffiziell)" in Klammern. Die rote/gelbe Markierung reicht.
- Jede Nummer wird vor dem Eintragen mit der Fandom-Liste (Datei mit allen ~4087 Nummern) verglichen: Passt der Name zur
  Nummer? Stimmt etwas nicht, dem Nutzer Bescheid sagen und nichts ändern.
- Wird eine TRN-Nummer später offiziell vergeben (z. B. USM 2099 = Erde-15321), Titel auf die offizielle Nummer ändern und
  in `notiz` „Früher als Erde-TRNxxx geführt" vermerken.
- Neue Welten kommen immer mit denselben Regeln rein (auch bei mehr als 3000 Welten): Erdennummer im Titel, Markierung,
  deutsche Kurzbeschreibung nur aus belegten Angaben, `neu:true`, `nurHier:true`, Bilder erst später gemeinsam.
- Stand 14.12.2026: 15 Nummern nachgetragen (6× Ultimate Spider-Man: 15321, 84799, 51356, 19165, 32224, 41596; 6× sicher:
  704509, 62533, 835, 19859, 11080, 41001; 3× unsicher: 15343, 19119, 8313). Noch ohne Nummer: etwa 16 Sammel-Einträge und
  8 leere „Neuer Eintrag"-Welten (Nutzer fragen).
- **Jede Welt trägt eine Markierung** (Feld `beleg`): offiziell, inoffiziell oder inoffiziell + Fandom. Keine Welt darf ohne
  Markierung bleiben. Stand 14.12.2026: 372 Welten, alle markiert (19 offiziell, 242+78 Fandom, 33 inoffiziell). Auch die alten
  Welten, deren Nummer in der Fandom-Liste steht, tragen „Fandom", solange ich sie nicht selbst belegen kann. Der Nutzer kann
  sie einzeln auf „offiziell" hochstufen.
- Die Filter oben (Neu, Offiziell, Inoffiziell, Fandom …) zeigen eine kurze farbige Erklärung, was die Markierung bedeutet.

## Noch mehr Fragen (Nutzer, 15.12.2026)
- Mehr Fragen ist besser als keine. Bei Übersetzungen und bei Entscheidungen lieber öfter kurz nachfragen (Ja/Nein).
- Bei Übersetzungen auf Deutsch: Figuren-, Team-, Film-, Serien- und Spielnamen bleiben meist Englisch, wenn sie auf Deutsch schlecht klingen. Vorher kurze Liste der geänderten Sätze zeigen (abgekürzt).

## Fertig-Meldung und Live-Meldung (Nutzer, 15.12.2026)
- Jede größere Aufgabe hat eine Prozentanzeige (auf der Bearbeitungs-Seite oben und in der Nachricht). Bei 100 % bin ich fertig.
- Wenn ich fertig bin, sage ich ausdrücklich: „Ich bin fertig."
- Wenn etwas auf der echten Webseite live gegangen ist, sage ich ausdrücklich: „Es ist live."
- Titel und Namen, nach denen man im Internet suchen kann (Hefttitel, Filme, Spiele), bleiben im Original (Englisch). Erklärende Sätze sind Deutsch. „Universe" und „Multiverse" bleiben Englisch.
- Alle Welten (Filme, MCU, Serien, Videospiele, Spider-Verse und weitere) bekommen dieselbe Behandlung wie „Der ultimative Spider-Man": Vorgeschichte, Folgen, Besonderheit. Fähigkeiten nur bei Figuren, die herausstechen.


## Texte dürfen nicht nach KI klingen (Nutzer, 18.12.2026)
- In allen Texten, die ich für die Webseite oder die Bearbeitungs-Seite schreibe (Beschreibung, Warum steht das hier, Notiz, Quelle, Schöpfer, Datum),
  darf **nichts** stehen, was verrät, dass eine KI sie geschrieben oder geprüft hat. Keine Sätze wie „habe ich nicht gefunden",
  „nicht geprüft", „noch zu prüfen", „Angabe aus deinem Text", „laut Nutzer", „von der Google-KI", „Quellen widersprechen sich",
  kein „ich" und kein „du" im Text.
- Was ich nicht belegen kann, lasse ich im Text weg oder schreibe es neutral („Es heißt, …", „laut Marvel-Welten-Liste").
  Meine Unsicherheiten sage ich dem Nutzer **im Chat**, nicht im Text.
- Quellen stehen nur im Feld „Quelle" (Name der Seite oder Link), ohne Bemerkungen über meine Prüfung.
- Der Text wirkt wie von einer Redaktion geschrieben: sachlich, ruhig, einfache Wörter.

## Tabs „Wusstest du?" und „Zeitabweichungen" ordnen sich selbst (Nutzer, 18.12.2026)
- Beide Tabs auf der Bearbeitungs-Seite haben oben Unterknöpfe („Zeigen: Alle · Loki · Endgame · TVA · Videospiele", bei „Wusstest du?" die Marken)
  und in der Liste Überschriften in Reihenfolge (zum Beispiel „Loki · Staffel 1", dann „Loki · Staffel 2", innerhalb nach Folge).
- Die Einordnung wird im Code aus den Daten berechnet (Funktionen `katU`, `serieInfo`, `spielName`, Tabelle `MARKEN`). Neue Welten
  (zum Beispiel ein weiteres Loki, eine neue Folge, ein weiteres Spiel) landen **automatisch** an der richtigen Stelle.
- Kommt eine **neue Marke** in „Wusstest du?", die nicht in der Tabelle `MARKEN` steht, erscheint sie unter „Weitere". Dann muss ich die Tabelle
  im Code ergänzen und sagen, dass ich es getan habe.
- Neue Welten für diese Tabs bekommen im Feld `art` den Wert `wusstest` (Wusstest du?) oder `zeitabw` (Zeitabweichungen). „Echte Spiele" = `echt`
  (steht zusätzlich in allen Gruppen).

## Multiversum-Tabelle: alle Erden (Nutzer, 19.12.2026)
- Die Tabelle (multiversum-tabelle.html) sieht aus wie vorher, zeigt aber zusätzlich alle Welten der Weltenbearbeitung mit Erdennummer.
  Sie stehen in `js/multiversum-erden-mehr.js` (automatisch erzeugt, nie von Hand ändern). Neu erzeugen: Welten aus der Bearbeitungs-Seite
  (Sammlung `welten`, alle Seiten) als JSON-Datei sichern und `python3 tools/export-welten-fuer-tabelle.py <datei.json>` starten.
- Welten ohne Erdennummer (einzelne Spider-Verse-Welten, Delta-38 E) stehen mit ihrem Titel in der Spalte „Erde“, wenn sie nicht schon unter dem Namen im Lexikon stehen.
  „Erde 15321“ (mit Leerzeichen) zählt als Nummer. Der Nutzer will ALLE Welten der Bearbeitungs-Seite auf der Webseite (19.12.2026).
- Draußen bleiben: die Welten der Reiter „Wusstest du?“ (art=wusstest) und „Zeitabweichungen“ (art=zeitabw), Nummern, die schon im Lexikon stehen.
  „Echte Spiele“ (art=echt) sind in der Erden-Liste UND im eigenen Reiter. Die 3D-Karte und `js/multiversum-daten.js` bleiben unberührt; neue Welten haben deshalb keinen „Karte“-Knopf.
- Die Reiter „Wusstest du?“, „Zeitabweichungen“ und „Echte Spiele“ stehen in `js/multiversum-welten.js` (erzeugt mit `python3 tools/export-welten-reiter.py <datei.json>`,
  dieselbe Datei wie oben). Sie ordnen sich selbst (Marke, Serie/Staffel, Spiel); neue Marken in der Tabelle MARKEN des Werkzeugs ergänzen.
- Spalte „Offiziell“: belegt = „offiziell (im Werk)“, „offiziell (Handbuch)“ oder „offiziell (extern)“ – das rechnet `tools/offiziell_grad.py` aus dem Feld `quelle` aus (eine Regel für Tabelle und Karte).
  inoffiziell = „inoffiziell“, fandom = „inoffiziell · Fandom“. Leere Angaben („Nicht bekannt“) werden nicht gezeigt.
- MUDE-eigene Erden auf der Karte: 3131M („Montrigors Familien-Welt“, früher 3131; die echte Erde-3131 ist „Marville #1“), 404, 0815.
  (404 und 0815 sind Spaß-Erden nur für die Karte: nicht in Tabelle und Bearbeitungs-Seite.)
  Eigene Erden nie auf eine Nummer legen, die in der Fandom-Liste steht (Buchstabe hinten wie bei 616B/1610B).

## Nichts ungefragt eintragen (Nutzer, 19.12.2026)
- Nur das tun, was der Nutzer ausdrücklich sagt. Ein „Ja“ gilt nur für die Frage, die direkt davor gestellt wurde. Im Zweifel nachfragen.
- Es kommen nur Erdennummern in die Tabelle und die Bearbeitungs-Seite, die etwas bedeuten (Fandom-Liste, Film/Serie/Spiel, MUDE-Welten, die der Nutzer nennt).
  Keine Spaß- oder Zufallsnummern wie 404 oder 0815 (die bleiben nur auf der Karte). Nie selbst weitere Nummern „finden“ und eintragen.
- Folge-Fragen am Ende einer Antwort sind Vorschläge, keine Aufträge.

## Bilder in der Multiversum-Tabelle (Nutzer, 19.12.2026)
- Die Tabelle zeigt die Bilder aus `js/welten-bilder.js` (gleiche Quelle wie Karte und Info-Fenster): neben dem Namen ein kleines Bild, das bei
  mehreren Bildern alle 3,5 Sekunden wechselt; aufgeklappt stehen alle Bilder der Welt nebeneinander, ein Klick öffnet sie groß (Pfeile, Esc).
- Neue Bilder aus der Bearbeitungs-Seite kommen erst auf die Webseite, wenn der Nutzer „Übernehmen“ sagt. Ablauf: Welt für Welt mit dem Nutzer
  durchgehen (Bilder nummeriert zeigen), seine Nummern in der Bearbeitungs-Seite mit „Für die Webseite freigeben“ + „Hauptbild“ (erste Nummer) haken,
  NICHT direkt auf die Webseite stellen.
- Auch im Info-Fenster der 3D-Karte (Welt-Seite, „Alles über diese Welt“) wechselt das Bild bei Welten mit mehreren Bildern alle 4 Sekunden; ein Tipp zeigt alle Bilder groß (Pfeile, Esc).
  Quelle ist `W.alle(id)` in js/welten-bilder.js.
- ALLE Bilder der Bearbeitungs-Seite stehen jetzt auf der Webseite (Nutzer, 19.12.2026: „alles auf die Webseite, so wie auf der Bearbeitungsseite“): `js/welten-bilder-mehr.js`
  + `assets/welten/b/` + `assets/welten/klein/b/`, erzeugt mit `python3 tools/baue-weltbilder-mehr.py <welten.json> <bilder-ordner> <thumbs-ordner>`.
  `W.alle(id)` in js/welten-bilder.js stellt sie zusammen (Hauptbild zuerst, dann die Bilder der Webseite, dann die übrigen).
  Ältere Bilder (nur Dateiname) gibt es hier nur als 240-px-Vorschau; scharfe Originale hat nur der Nutzer. Die Bilder haben keine Lizenzprüfung (Filmplakate, Spiel-Cover):
  dem Nutzer ist das gesagt worden.
- **KI-Bilder nur als Platzhalter (Nutzer, 19.12.2026):** Bilder ohne `foto` in js/welten-bilder.js sind KI-Bilder (Higgsfield). Hat eine Welt ein Foto oder ein Bild aus der
  Weltenbearbeitung, wird das KI-Bild nirgends mehr gezeigt (Tabelle, Karte, Spiegel-Gang/Atlas, Wand, Glassplitter); es bleibt aber in den Daten. Nur Welten ganz ohne anderes Bild zeigen es.
  `W.alle(id)` und `W.fuer(id)` entscheiden das; der Atlas wird mit `python3 tools/build-welten-atlas.py` mit dem jeweils besten Bild gebaut (nach jeder Bild-Änderung neu bauen).
- **Ein Bild gehört nur zu seiner Welt:** Bilder einer Abzweigung (z. B. Mighty Thor, Erde-59614) nicht bei der Hauptwelt (Erde-38264) zeigen.
- **Karte: Schublade und Info-Fenster (Nutzer, 19.12.2026):** Die Schublade links einer Welt ist größer (470 px) und enthält die ganze Beschreibung der Welt (früher rechts unter
  „Alles über diese Welt“; den Knopf gibt es nur noch bei Creator/Community). Das rechte Fenster zeigt angeklickte Körper. **Klickt man die Erde eines Universums, zeigt das rechte
  Fenster wieder die ganze Beschreibung dieser Welt** (Nutzer, 19.12.2026, später am selben Tag – wie vor Commit 02aab00): Bild der Welt aus `W.alle(id)` (wechselt, Tipp = groß),
  Art · Medium (z. B. „Videospiele · Spiel“), Titel „Erde-38264“, Untertitel, Markierungen, „Entfernung zu MUDE“, Tabelle (Nummer, Medium, Schöpfer/Studio, Erstauftritt, Datum,
  Status, In der Marvel Database), Bekannte Helden usw. Nur ohne eigenes Bild steht das Erdbild aus assets/koerper. Gemalte Comic-Bilder (mit Geräuschwörtern wie „RUMMS!“)
  stehen nirgends mehr in Fenster oder Schublade – dann lieber gar kein Bild.
- **Adresse mit Welt (z. B. multiversum.html#erde=38264, auch der „Karte“-Knopf der Tabelle):** Die Schublade geht NICHT schon über dem Titelbild auf. Erst wenn die Risse der Spiegelwand gelaufen sind
  (`MUDE_WAND.risse() >= 0.95`) bzw. man im Spiegel-Gang drin ist, ist die genannte Welt ausgewählt (Karte links, „Hineinfliegen“). Angeklickt/hineingeflogen wird dann vom Nutzer.
- **Bilder immer ganz zeigen (Nutzer, 19.12.2026):** Nichts abschneiden (keine Köpfe!). Bilder aus der Weltenbearbeitung: Bild bis 1600 px, Qualität 90 (nie vergrößert); kleine Fassung 384 x 384 mit dunklem Rand;
  im Atlas und auf der Spiegelwand nicht quadratische Bilder mit Rand statt Ausschnitt; in Info-Fenster, Schublade und Tabelle `object-fit: contain`.
- Glassplitter (Geschichte-Intro, Startseite, Bildschirmschoner) nehmen die **mittlere Fassung** (`W.mittel(b)`, 768 px, `assets/welten/mittel/`, gebaut von `tools/build-welten-atlas.py`) und zeigen das Bild
  GANZ (dunkler Rand). Spiegelwand: seit 23.12.2026 füllt das Bild den ganzen Riss (siehe „Multiversum-Umbau“).

## Bearbeitungs-Seite: wer hat das Update gemacht (Nutzer, 19.12.2026)
- Jeder Eintrag in `verlauf.json` hat das Feld `w` = Name dessen, der das Update beauftragt hat (der Nutzer = „MittelKap7“, Basti = „Basti“; bei einem anderen Namen diesen eintragen, im Zweifel nachfragen).
  Die Fußzeile heißt „Update N · Datum Uhr · von NAME · 📜 Verlauf“ (NAME für den Nutzer: MittelKap7), im Verlauf steht bei jedem Update „von NAME“. Alle bisherigen Updates (1–82) stammen von MittelKap7.
- Die Update-Nummer N ist die `seq` des Artifacts (jede Veröffentlichung und jede `declare_capabilities` zählt). Nr. 79 war nur die Freischaltung für Nutzerprofile (ohne sichtbare Änderung).
- Neu seit Update 80: Knöpfe „🔗 Teilen“, „👥 Nutzerprofile“, „{ } JSON“; Betrachter (nur Ansehen) sehen oben „👁 Nur ansehen“ und können nichts ändern. Teilen/Rechte vergibt der Nutzer in Claude selbst.
- **Update-Liste ohne Lücken (Nutzer, 19.12.2026):** Die Nummern gehen lückenlos von 1 bis zum neuesten Update. Vor jeder Veröffentlichung prüfen, dass `verlauf.json` jede Nummer 1…N genau einmal hat
  (jede Veröffentlichung UND jede `declare_capabilities` erhöht die Nummer; auch dafür einen Eintrag schreiben). Fehlt doch eine, zeigt die Seite sie als „(ohne eigenen Eintrag)“.

## Multiversum-Umbau (Nutzer, 19.12.2026)
- **Bilder:** Hat eine Welt Bilder aus der Weltenbearbeitung (`js/welten-bilder-mehr.js`, dieselben wie in der Tabelle), werden NUR diese gezeigt.
  Sonst die früher gesuchten Fotos, sonst das KI-Bild (`W.alle` in js/welten-bilder.js, gleiche Rangfolge in tools/build-welten-atlas.py).
- **Planeten:** `js/mv-koerper.js` malt alle Himmelskörper mit der Grafikkarte (WebGL). Aussehen in js/multiversum.js: `LOOK_STD` (unser Sonnensystem)
  und Tabelle `KOERPER` (Marvel-Körper nach Namen: Aussehen, `um: "erde"`/`"saturn"`, `form: "station"`, `pin`, `liste`, `rissIn` = nur dort zerstört, `was`).
  Neue Körper im Lexikon dort eintragen, sonst wird das Aussehen aus Typ/Name geraten. Bahnen: Sonne 0,04·G, Merkur 0,125 … Neptun 0,61, Marvel-Planeten 0,68–0,80.
- **Spiegelwand:** Videospiele, Spider-Verse, Filme, Serien, What If, MCU-Zweige, Medien und MUDE immer; Comics nur im übrigen Platz (Splitter ca. 88 px).
  Die Kurzbeschreibung wächst mit dem Splitter (lesbar beim Hineinzoomen).
- **Spiegelwand vollständig und gefüllt (Nutzer, 23.12.2026):** Das Bild füllt jeden Riss ganz aus (keine dunklen Ränder; der dunkle Rand der
  kleinen Fassungen aus `klein/b/` wird abgeschnitten, Hochformat zeigt eher das obere Drittel – `bildRahmen` in js/multiversum-wand.js).
  ALLE Erden aus dem Tab „Erden“ der Tabelle, die zu Videospielen, Filmen, Serien, Spider-Verse, MCU oder den Hauptuniversen gehören, stehen auf der
  Wand: tools/build-karte-mehr.py ergänzt sie automatisch aus js/multiversum-erden-mehr.js (`--nur-auto` ohne Export; Ausnahmen `KEINE_MARVEL_WELT`,
  `ZUSATZ` ist leer – nichts aus „Weitere Medien“, Nutzer 23.12.2026; einzelne Folgen wie 70915 stehen in `NICHT_AUF_KARTE`). Nach jedem neuen Tabellen-Export das Skript laufen lassen. KEINE Leihbilder (Nutzer 23.12.2026): jede
  Welt zeigt nur IHRE EIGENEN Bilder aus der Tabelle/Weltenbearbeitung, nie das Bild einer anderen Welt; ohne Bild bleibt sie eine farbige Galaxie.
  Die Schublade beginnt bei jeder anderen Welt wieder ganz oben.
- **Bilder, die bei einem anderen Eintrag liegen (Nutzer, 27.12.2026):** Bevor ich sage „für diese Welt gibt es kein Bild“, ALLE Bilder der Tabelle
  inhaltlich ansehen, auch Sammeleinträge wie „Ältere Filme“ – nicht nur unter der eigenen Erdennummer suchen. Zeigt ein Bild genau den Film oder das
  Spiel der Welt, wird es in der Tabelle `AUCH` in js/welten-bilder.js eingetragen (gilt für Tabelle UND Karte; ersetzt das frühere
  `EIGENE_BILDER_UNTER`). „Gleiche Serie“ oder „gleiche Figur“ reicht nicht (keine Leihbilder). Eigene MUDE-Bilder, die nicht in der
  Weltenbearbeitung stehen (Erde-3131M), stehen dort in `EIGENE`.
- Einzelne Welten nachtragen, ohne alle Bild-Dateien zu haben: `tools/baue-weltbilder-mehr.py … --nur <id,id>`.
- **Spider-Verse-Bezirk:** nur Erden aus „Into the Spider-Verse“/„Across the Spider-Verse“ (Liste `SPIDERVERSE_FILM` in js/multiversum.js, Quellen: Wikipedia,
  Gizmodo-Cameo-Liste) plus Noir, Spider-Ham und Der ultimative Spider-Man (Erde-12041, Wunsch – kommt in den Filmen nicht vor).
- **Mausrad:** Standard umgedreht (hoch = hinein) auf der ganzen Multiversum-Seite; Knopf `#mv-rad` unten rechts schaltet um (`window.MUDE_RAD`).
- In einem Universum sieht man nur dieses Universum (die alte Galaxien-Karte bleibt im Code, wird auf multiversum.html nicht gezeichnet).

## Ja/Nein-Fragen (Nutzer, 19.12.2026)
- Fragt der Nutzer eine Ja/Nein-Frage, antworte ich zuerst nur mit „Ja.“ oder „Nein.“ – ohne langen Text. Die Begründung schreibe ich nur, wenn er „Warum?“ fragt.
- **Nur „Erden“ auf die Karte (Nutzer, 21.12.2026):** Was in der Multiversum-Tabelle unter „Zeitabweichungen“ oder „Wusstest du?“ steht, kommt nicht auf die Multiversum-Seite (Liste `NICHT_AUF_KARTE` in js/multiversum.js; bei neuen Welten mit js/multiversum-welten.js abgleichen).

## Weltenbearbeitung und Webseite immer gleich halten (Nutzer, 21.12.2026)
- Ändert sich etwas in der Weltenbearbeitung (Beschreibung, Name, Gruppe, Tab, Nummer ...), wird es **automatisch auch auf
  der Webseite** angepasst – nicht erst, wenn der Nutzer es verlangt. Umgekehrt genauso: Was auf der Webseite geändert wird,
  steht auch in der Weltenbearbeitung. Beide Seiten müssen immer dasselbe zeigen.
- Welten, die nur **eine einzelne Folge** einer Serie sind (Name enthält „– Staffel N, Folge M“, z. B. Ultimate Spider-Man,
  Hulk and the Agents of S.M.A.S.H.), gehören in den Tab **Zeitabweichungen** (Feld `art` = `zeitabw`) und stehen nicht
  im Haupttab „Erden“. Kommt so eine neue Welt dazu, gleich so einordnen (Bearbeitungsseite und Webseite).
- Das Wort „Abzweigung“ nicht für solche Welten verwenden: Es sind eigene Universen. In der Tabelle heißt es „Gehört zu“.
- Nach jeder Änderung in der Weltenbearbeitung: neuen Dump holen (Liste aus {"id", "data"}) und mit derselben Datei alle vier
  Werkzeuge in dieser Reihenfolge laufen lassen: `tools/build-multiversum-daten.py --welten <dump.json>` (Hauptliste: Die
  Weltenbearbeitung hat Vorrang vor dem Lexikon, die Abweichungen stehen in content/multiversum-weltenbearbeitung.json),
  `tools/export-welten-fuer-tabelle.py <dump.json>`, `tools/export-welten-reiter.py <dump.json>`, `tools/build-karte-mehr.py <dump.json>`.
  Dann die Versionsnummern (`?v=`) in multiversum-tabelle.html und multiversum.html erhöhen (multiversum-daten.js auch in
  bildnachweise.html und multiversum-spiegel.html), committen, pushen.

## Weltenbearbeitung: Schaden vom 27.12.2026 (repariert am 28.12.2026)
- Am 27.12. um 23:23 Uhr hat die Weltenbearbeitung 965 Welten mit alten Grunddaten überschrieben (Markierung „fandom“ oder leer, leere Beschreibungen,
  fehlende Bilder). Ursache: `grunddaten()` in der Seite; seit Update 96 abgeschaltet. **Nie wieder einschalten.** Die kaputten Daten kamen zweimal auf die
  Webseite (Commit df101a1 am 27.12. und der Abgleich „1:1“ in der Nacht auf den 28.12.).
- Am 28.12. abends sind die Welten in der Weltenbearbeitung und auf der Webseite repariert worden, Feld für Feld: Was am 28.12. von Hand geändert wurde
  (Erdennamen, KI-Haken, zusammengelegte Einträge), ist geblieben. Bilder von Erde-90214 bleiben bei Erde-90214B.
- **Vor jedem Export prüfen:** Tragen mehr als ein paar Welten `beleg: "fandom"` oder fehlen plötzlich viele Beschreibungen, stimmt etwas nicht:
  NICHT exportieren, zuerst mit der Sicherung vergleichen.
- Leere Felder nie mit „fandom“ oder „inoffiziell“ auffüllen, ohne in der Sicherung nachzusehen. Alle Nummern sind seit 23.12.2026 geprüft.
- Sicherung aller Welten: Ordner `mude/Sicherung-Weltenbearbeitung-2026-12-27` (`welten-repariert-2026-12-28.json` = Stand nach der Reparatur).
  Die Datei „ALT-nicht-einlesen…“ dort NICHT einlesen, sie würde die Arbeit vom 28.12. überschreiben.

## Live-Version und Letzte Version (Nutzer, 23.12.2026)
- Multiversum-Tabelle und Multiversum-Karte haben den Schalter „Live-Version | Letzte Version“. Es gibt immer genau diese zwei Versionen.
- **Die „Letzte Version“ ist fest:** der Stand vom 23.12.2026, vor der großen Prüfung aller Erdennummern. Wörtlich vom Nutzer: „diese
  Version, die jetzt die letzte Version wird, bleibt immer die letzte Version“. Spätere Änderungen gehen NUR in die Live-Version; die
  vorige Live-Version wird NICHT zur neuen „Letzten Version“.
- Die Dateien in `js/letzte-version/` **nie ändern, nie neu erzeugen, nie ersetzen, nie löschen**. Kein Werkzeug schreibt dorthin.
  Sicherung außerhalb des Repositorys: Ordner `mude/Letzte-Version-2026-12-23` (Daten der Webseite und alle Welten der Weltenbearbeitung).
- Technik: `js/version-wahl.js` steht auf beiden Seiten nach den Daten-Skripten und direkt vor dem Skript der Seite. In der „Letzten Version“ lädt es
  die Dateien aus `js/letzte-version/` über die Live-Daten (Attribut `data-letzte`). Aussehen, Bilder und Bedienung sind in beiden Versionen gleich.
- Wer an multiversum.js, multiversum-tabelle.js oder den Daten etwas umbaut, prüft beide Versionen (Adresse mit `?version=letzte` und `?version=live`).


## Community-Seite: ganz oben nur die Erde (Nutzer, 23.12.2026)
- Ist man ganz hochgescrollt, sieht man NUR die Erde im schwarzen All (und die Navigation): nichts von der Seite darunter, kein Glas, kein
  Farbnebel, keine Raketen und kein Raumschiff. Erst nach dem Flug bis zur Stadt kommt der Rest der Seite.
- Technik: `.cm-anflug__buehne` ist schwarz und deckend, der untere Rand wird erst ab 90 % des Flugs weich (`--cm-rand`). Solange sie deckt,
  gilt `window.MUDE_HIMMEL_ZU = true` (`cosmos-v3.js` malt nicht, `schiff-3d.js` startet kein Schiff) und `.cm-oben` versteckt „Social-Icons“.
- Bei `?v=` immer eine Nummer nehmen, die es noch nie gab (z. B. `k1223a`): Alte Nummern liegen noch im Zwischenspeicher der Browser.

## Raumschiff im Hintergrund (Nutzer, 23.12.2026)
- So soll es aussehen: lange, eher schmale Kapsel mit flachem, schmalem Glasstreifen oben (keine Kuppel, kein Pilot), zwei Raketen dicht am Rumpf.
  Nicht glatt und perfekt, sondern abgenutzt (Brandstelle, Einschlag, Kratzer, Flickplatten). Echtes Feuer mit Rauch, kein blaues Plasma.
- Es fliegt neben dem Logo, nie davor, kommt und geht mit dem Hyperraum-Sprung in Marvel-Farben; im Doomsday-Look alles in Grün.
- **Bewegung:** Die Nase zeigt immer in Flugrichtung, das Feuer schiebt nach vorn. Kein Rutschen zur Seite, kein Drehen auf der Stelle: geradeaus aus dem
  Sprung, Kurve, mit vollem Schub geradeaus in den Sprung. Prüfen mit `S.bewegung("rand")` (Abweichung unter 5 Grad).
- Datei `js/schiff-3d.js` (Rumpf, Antrieb, Hyperraum, Flug). Prüfen mit `tools/schiff-ansicht.html` (drehen) und `tools/schiff-flug.html` (fliegen).
  Die Rumpfform steht doppelt da (`feld()` und `form()` im Shader): immer beide zusammen ändern.

## Leistung (Nutzer, 25.12.2026): Paket 1 ist eingebaut
- Vergleich mit terminal.dev vom 23.12.2026. Neue Technik für die Leistung nur einbauen, wenn der Nutzer vorher Ja gesagt hat.
- `js/three-huelle.js`: vor `compileAsync` das Zwischenbild als Ziel einstellen, sonst steht die Geschichte-Seite beim ersten Besuch still.
- `js/multiversum-tabelle.js`: Auf- und Zuklappen ändert nur die eine Zeile (`klappe()`), nie wieder die ganze Tabelle neu bauen.
- `js/multiversum-wand.js`: Der gerechnete Himmel wird nach der Kopie angehalten (`MUDE_MV.himmelFertig()`).
- `js/ruhe.js` und die Klasse `ruht`: Dauer-Animationen, die man nicht sieht, stehen still. Neue Dauer-Animationen dort eintragen (`data-ruhe`).
- Paket 2 (noch kein Ja): Rausch-Tabelle für Erde und Schwarzes Loch (vorher Bilder zeigen), Tabelle nur mit sichtbaren Zeilen, Spiegelwand, weniger Daten.

## Weltenbearbeitung: Haken unter den Bildern (Nutzer, 28.12.2026)
- Unter jedem Bild stehen zwei Haken, die der Computer setzt: „Auf der Webseite zu sehen“ und „Titelbild auf der Webseite“.
  Sie kommen aus der Liste `WEBSTAND` in der Bearbeitungsseite (Update 100). Bei jedem Bild-Export auf die Webseite
  (tools/baue-weltbilder-mehr.py) `WEBSTAND` neu erzeugen und die Bearbeitungsseite neu veröffentlichen, sonst zeigen neue Bilder „noch nicht“.
- Nie zwei Erden in einem Eintrag: Sammel-Einträge (z. B. „Erde-210 / Erde-5468“) auflösen. Haupterde in „Erden“, die anderen bei den Zeitabweichungen
  (Feld `gehoertZu` = Haupterde); in tools/build-multiversum-daten.py den Sammel-Eintrag aus der Hauptliste nehmen.
- TRN steht vor jeder inoffiziellen Nummer (Tabelle Erden und Zeitabweichungen, Karte, Bearbeitungsseite). Auf „offiziell“ gestellt, fällt es weg.

## Erdennamen (Nutzer, 28.12.2026)
- In der dicken Spalte der Tabelle und in der Weltenbearbeitung steht bei JEDER Welt ein Erdenname, nie der Titel eines Spiels, Films oder einer Serie.
- Vorgehen: Zuerst im Netz (Marvel Database, mehrmals suchen) die Erde der Welt herausfinden und eintragen. Gehört das Werk zu einer Erde, die es schon gibt,
  steht es dort unter „Auftritte“ (kein eigener Eintrag). Findet man trotz Suche keine Erde, steht „Erde-?“. Nie eine Nummer erfinden.
- Zeitabweichungen gehören in den Tab Zeitabweichungen, die Haupterde bleibt bei Erden. Ein Eintrag steht nie für zwei Erden.
- Wenn ein Eintrag getrennt, zusammengelegt oder umbenannt wird, ziehen seine Bilder mit um (in der Weltenbearbeitung und auf der Webseite, js/welten-bilder-mehr.js).
  Jedes Bild gehört zu der Welt, die es zeigt. Vorher ansehen, welches Bild zu welcher Welt gehört (Nutzer, 28.12.2026).

## Bilder in der Liste der Weltenbearbeitung (Nutzer, 28.12.2026)
- Jede Welt in der Liste zeigt ihre Bilder an zwei Stellen: links im großen Kästchen (wechselt durch alle Bilder der Welt) und rechts in der Leiste
  mit den kleinen Kästchen. Rechts stehen ALLE Bilder, auch das Hauptbild und auch wenn es nur ein einziges Bild gibt. Sind es mehr als 6, steht „+N“.
- Ein Bild darf nie nur links oder nur rechts stehen. Wird ein Bild zu einer Erde hinzugefügt, erscheint es an beiden Stellen. Gilt auch für künftige Umbauten der Liste.
- KI-Bilder sind nur Platzhalter (Nutzer, 28.12.2026). In der Weltenbearbeitung stehen sie getrennt von echten Fotos: eigener Reiter „KI-Platzhalter“ (Welten ohne echtes Bild),
  Reiter „Echte Fotos“ und im Detailfenster ein eigener Kasten „KI-Platzhalter“, nie bei „Deine Bilder“. Ein KI-Bild erscheint nur, solange es kein echtes Bild gibt.
  Gibt es für eine Welt ein echtes Bild, kommt das KI-Bild aus ihrem Bilderbereich raus.
- Einzelne KI-Bilder werden in der Weltenbearbeitung bei dem Bild selbst angehakt („KI-Bild (nur Platzhalter)“, Feld `ki` am Bild). Das Bild bekommt eine Nummer („KI-Bild 1“),
  steht im Kasten „KI-Platzhalter“ und nicht bei „Deine Bilder“ und kommt nicht auf die Webseite (tools/baue-weltbilder-mehr.py überspringt Bilder mit `ki`).
  Wird ein Bild als KI markiert: aus js/welten-bilder-mehr.js und aus assets/welten/(b|klein/b|mittel/b)/ entfernen und den Atlas neu bauen (tools/build-welten-atlas.py).

## KI-Bilder auf der echten Webseite (Nutzer, 28.12.2026)
- KI-Bilder sind nur Platzhalter. Einen Reiter „KI-Bilder“ in der Multiversum-Tabelle gibt es NICHT (Nutzer hat ihn am 28.12.2026 wieder entfernt). Die Liste der KI-Bilder bleibt nur in js/welten-bilder.js (`W.kiListe`) und in der Weltenbearbeitung.
- Sie sind überall auf der Webseite komplett weg: nicht in der 3D-Karte, nicht in der Spiegelwand, nicht in der Welten-Tabelle, nicht im Bildwechsel, nicht in Glassplittern oder im Bildschirmschoner,
  nicht als Hauptbild und nicht als normales Bild. Es zählen nur echte Fotos und Bilder aus der Weltenbearbeitung ohne KI-Haken.
- Was in der Weltenbearbeitung als KI markiert ist (Haken „KI-Bild“ am Bild oder am alten Foto der Webseite), hat nie den Haken „Hauptbild“. Beim Markieren fällt der Haken weg,
  und alte KI-Platzhalter gelten nicht als Hauptbild der Welt.
- Beim Bauen der Webseite: Bilder mit `ki` kommen mit `kb: true` in js/welten-bilder-mehr.js (Dateien bleiben, werden aber nur im KI-Reiter gezeigt). Der Atlas bekommt für KI-Welten kein Bild
  (tools/build-welten-atlas.py).

## Original zuerst, große Fassung als zweites Bild, Schildchen im Bild (Nutzer, 29.12.2026)
- **Das Original bleibt immer das erste Bild.** Die mit KI vergrößerte Fassung im Querformat 16:10 (385 in 3840 x 2400, 22 in 2560 x 1600) ersetzt es nicht mehr
  (so war es am 28.12.), sondern steht als eigenes zweites Bild direkt dahinter: Info-Fenster, Schublade, aufgeklappte Tabelle, Großansicht und Weltenbearbeitung.
  `W.bilder(id)` in js/welten-bilder.js liefert beides, `W.alle(id)` weiter nur die Originale (kleines Bild in der Tabellenzeile, Spiegelwand, Glassplitter, Atlas).
- **Oben rechts in jedem Bild steht ein Schildchen:** „Alt“ (Original) oder „Neu“ (große Fassung), die Qualität (SD, HD, Full HD, 2K, 4K, 8K), „Gefunden“ und „KI“ oder „Keine KI“.
  Die Qualität ist immer aus der Datei gemessen (`js/welten-bilder-masse.js`), nie geschätzt. Die großen Fassungen tragen „KI“, weil KI sie vergrößert und ihre Ränder gemalt hat.
  Regeln und Text: `W.schild` und `W.schildHtml`, Aussehen: `css/bild-schilder.css`. In Tabellenzeilen (46 Punkte) und auf der Spiegelwand stehen keine Schildchen.
- Dateien: `assets/welten/gross/b/` (groß), `assets/welten/gross/klein/b/` (Vorschau 800 x 500), Liste `js/welten-bilder-gross.js`. Das sind die echten Bilder der
  Weltenbearbeitung, keine KI-Platzhalter; der Nutzer hat sie am 28.12.2026 ausdrücklich live stellen lassen.
- **Weltenbearbeitung (Update 111):** Dort steht die große Fassung ebenfalls direkt hinter dem Original. Die Liste `GROSS` in der Seite sagt, welche zu welchem Bild gehört:
  `"<asset oder datei des Originals>": ["<Name in gross/b>", "<Kennung des hochgeladenen Bilds>", 1 = 2K]`. Sie hängt am Bild, nicht an der Welt, und zieht beim Verschieben mit.
  Hochgeladen ist je eine Fassung mit 1600 x 1000 (dort wird höchstens 900 Punkte breit gezeigt), der Link „In voller Größe öffnen“ führt zur 4K-Datei der Webseite.
  Kommt eine neue große Fassung dazu: 1600 x 1000 mit `upload_asset` hochladen und in `GROSS` eintragen. In der Datenbank (Feld `bilder`) stehen die großen Fassungen NICHT.
- Die Großansicht schneidet nur gemalten Rand weg, vom Original höchstens 4 %. Dafür steht in der Liste, wo das Original in der großen Fassung liegt (gemessen von tools/baue-weltbilder-gross.py).
- Neue große Fassungen: Dateien mit gleichem Namen wie in `assets/welten/b/` in einen Ordner legen, `python tools/baue-weltbilder-gross.py <ordner>` (braucht Pillow und numpy; baut auch Vorschau und Größen-Liste), dann `?v=` von js/welten-bilder-gross.js und js/welten-bilder-masse.js erhöhen.
  Wird ein Original ausgetauscht, nimmt `--pruefen` die alte große Fassung aus der Liste (läuft am Ende von baue-weltbilder-mehr.py und build-welten-atlas.py von selbst).
- Vor dem Einbau JEDES Bild Figur für Figur mit dem Original vergleichen: Die KI verwandelt gern kleine Figuren (Storm wurde ein Mann, Beast ein Mensch, Star-Lord verlor die Maske) und ändert Schrift.
  Bilder mit solchen Fehlern kommen nicht in die Liste. Ist nur eine kleine Stelle falsch, dort das Original (hochgerechnet, mit weichem Rand) wieder einsetzen oder die Stelle aus einem anderen Versuch nehmen.

## MFU-App-Seite ausgeblendet (Nutzer, 28.12.2026)
- Die Seite `mfu-app.html` ist vorübergehend ausgeblendet. **Wenn der Nutzer es sagt, kommt sie wieder.** Bis dahin nirgends verlinken; nichts von ihr löschen.
- Alle Stellen tragen das Wort `MFU-AUS` (suchen mit `git grep -n -E "MFU[-_]AUS"`). Wieder zeigen:
  1. `tools/v3-chrome.py`: `AUSGEBLENDET = set()`, dann `python tools/v3-chrome.py` (Menü und Fußzeile aller Seiten).
  2. `mfu-app.html`: Block `MFU-AUS:START` bis `MFU-AUS:END` im Kopf löschen (Weiterleitung zur Startseite und `noindex`).
  3. `info-v3.html` (Satz „Die MFU-App-Seite“), `datenschutz.html` (Aufzählung) und `sitemap.xml`: Kommentarzeichen entfernen.
  4. `js/bildnachweise.js`: `MFU_AUS = false`, `?v=` in `bildnachweise.html` erhöhen.
  5. Diesen Abschnitt löschen, committen, pushen.
- Nicht ausgeblendet: die Geschichte-Texte über die App und das kleine App-Zeichen bei Montrigor im Multiversum (sie gehören zur Entstehung von MUDE).

## Creator-Seite (creator-v3.html) – Regeln (Nutzer, 28.12.2026)
- Kurz halten: wer wenig Lust hat, soll es schnell verstehen. Wenige Fragen, kurze Antworten (aktuell ca. 6 Fragen bei „Allgemein“, je Kanal 1 Frage + 1 Zugriff-Knopf).
- Es gibt keinen eigenen Abschnitt „Zugriff“ und keinen Abschnitt „Basti“ mehr. Der Zugriff steht kurz direkt in jedem Kanal-Abschnitt (Knopf mit Schlüssel).
- Die Hinweiszeile „Gilt für alle Plattformen …“ steht nur einmal (Einleitung von „Allgemein“), nicht mehr unter jedem Kanal.
- Einnahmen: „noch kein Thema“. Keine Aussagen wie „Geld wird zu 100 % geteilt“.
- Keine Unsicherheits-Sätze („noch offen“, „wird noch besprochen“) – stattdessen „Das legen wir gemeinsam fest.“ oder weglassen. Ton freundlich-sachlich.

## Startseite am Handy als Onboarding (Nutzer, 28.12.2026)
- Unter 760 px Breite zeigt `index.html` statt der Scroll-Seite 6 Bildschirme mit „Weiter“ und schlichtem Übergang (leicht unscharf, zur Seite gleiten). Fächer und Balken wollte der Nutzer nicht (`js/start-handy.js`, `css/start-handy.css`). Am Computer bleibt alles wie vorher.
- Die Kurztexte stehen eigens in `js/start-handy.js`. Ändert sich ein Inhalt der Startseite, dort mitändern.
- Am Handy gibt es auf der Startseite absichtlich keinen Doomsday-Knopf und keine 3 kleinen Überschriften.

## Trailer-Seite „MUDE Trailer“ (Nutzer, 29.12.2026)
- Jeder neu erstellte Teaser oder Trailer kommt **immer von selbst** auf die eigene Claude-Seite „MUDE Trailer“ (nicht in die Weltenbearbeitung), in das passende Fach:
  „Teaser-Trailer“ (art=teaser) oder „Normale Trailer“ (art=trailer).
- Jedes neue Video wird **zusätzlich direkt im Chat geschickt** (als Datei), nicht nur auf die Seite gelegt (Nutzer 29.12.2026: „Merk dir das in Zukunft“).
- Nummern je Fach nach Datum: das älteste Video ist Nr. 1, das neueste hat die höchste Nummer.
- Zu jedem Video: Datum, Uhrzeit (deutsche Zeit) und eine kurze Beschreibung, was geändert wurde. Die Liste steht in `trailer.json` der Seite, die Videos unter `trailer/`.
- Sagt der Nutzer im Chat, was ihm an einem Video gefällt oder nicht, trage ich das **sofort selbst** auf „MUDE Trailer“ ein (Datenbank `meinung`, ein Eintrag je Video:
  `gut`, `schlecht`, `notiz` kurz gefasst). Für ein neues Thema lege ich einen neuen Antipp-Knopf an (einfach als neues Wort in `gut`/`schlecht`). Nur eintragen, was er wirklich gesagt hat.
- **Vor einem neuen Video immer erst Vorschau-Bilder** schicken und auf sein Ja warten (Videos verbrauchen viel vom Nutzungs-Limit, Nutzer 29.12.2026).

