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
- Statische Webseite (HTML/CSS/JS). Live über GitHub Pages aus dem Branch `main`:
  https://bastild.github.io/mvd-web/ (Details siehe README.md, Abschnitt „Deployment").
- Typischer Auftrag: „Ändere den Text auf Seite A, im Bereich B, zu C." Dann: Änderung machen,
  committen, pushen und dem Nutzer Bescheid sagen, sobald es live ist.

## Ablauf bei jedem Auftrag (vom Nutzer so gewünscht)
1. Der Nutzer sagt, was geändert werden soll.
2. Ich stelle **viele kurze Fragen**, die mit Ja oder Nein beantwortbar sind, in einfachen Sätzen
   (Werkzeug für Auswahlfragen benutzen, eine Frage nach der anderen).
3. **Vor jeder Änderung** zeige ich die geplante Änderung: als Bild (Screenshot/Vorschau) oder als
   Vorher/Nachher-Vorschlag. Ohne ausdrückliches „Ja" des Nutzers wird nichts geändert.
4. Erst nach dem „Ja": ändern, ausführlich committen, sofort auf `mittelkap` pushen und einen
   **Pull Request nach `main`** vorbereiten. Der Nutzer entscheidet per Klick auf „Merge", ob es live geht.
5. Dem Nutzer sagen, wo der Knopf ist, und Bescheid geben, sobald es live ist (ca. 1 Minute nach Merge).
