# Tipp-Kompass – Anleitung für die automatischen Aufgaben

Die Website besteht aus statischen Dateien auf GitHub Pages (Repo `christian-schneider133/tipp-kompass`).
Die Inhalte kommen aus zwei Dateien:

- `data/tipps.json`: die aktuelle Runde, die die Startseite zeigt
- `data/wetten.json`: das Wettbuch. Es wird **nur ergänzt, nie gelöscht oder geschönt**.

Grundregeln: jede Wette Fr. 20.–, Startkapital Fr. 1000.–, Start am 12.12.2026.
Nie Resultate oder Quoten erfinden. Wenn etwas unklar ist, bleibt die Wette `offen`.

## A) Auswertung (täglich abends)

1. Repo klonen, `data/wetten.json` lesen.
2. Für jede Wette mit `status: "offen"` jedes Spiel (`legs`) mit `status: "offen"` prüfen, dessen
   `anstoss` mehr als 2,5 Stunden zurückliegt.
3. Endresultat nach 90 Minuten plus Nachspielzeit recherchieren (ohne Verlängerung und Elfmeterschiessen).
   Mindestens eine verlässliche Quelle (z. B. kicker.de, sportschau.de, srf.ch/sport, uefa.com, sfl.ch).
   Bei Zweifel eine zweite Quelle nehmen.
4. Leg auswerten und `resultat` als "2:1" (Heim:Gast) eintragen:
   - `p1` Heimsieg · `p2` Auswärtssieg · `x1` Heim oder Remis · `x2` Gast oder Remis
   - `o25` über 2,5 Tore (≥3) · `u25` unter 2,5 (≤2) · `o15`, `u35`, `o35` entsprechend
   - `btts` beide Teams treffen · `hO15`/`aO15` Heim/Gast schiesst ≥2 Tore
   - Kombi-Tipps aus dem Text lesen (z. B. «Real gewinnt + Unter 4,5 Tore» = beide Bedingungen)
   - Spiel abgesagt oder verschoben (mehr als 48 h) → Leg `ungueltig`, Quote 1.00
5. Wettstatus:
   - ein Leg `verloren` → Wette `verloren`, `gewinn: -20`
   - alle Legs `gewonnen` (oder `ungueltig`) → Wette `gewonnen`, `gewinn = 20 × (Produkt der Quoten der gewonnenen Legs − 1)`, auf 2 Stellen gerundet
   - alle Legs `ungueltig` → Wette `ungueltig`, `gewinn: 0`
   - sonst `offen` lassen
   - bei jeder fertigen Wette `ausgewertet_am` (UTC, ISO) setzen
6. Oberste Ebene `aktualisiert` auf jetzt setzen (UTC, ISO). Datei mit `ensure_ascii=False, indent=1` speichern.
7. Geschätzte Quoten: Hat ein offenes Leg `quote_art: "modell"` und beginnt das Spiel in weniger als 48 Stunden,
   einen verlässlichen Durchschnitt der Marktquote suchen. Wenn gefunden: Quote ersetzen, `quote_art: "markt"`,
   Kombi-Quote neu rechnen (Produkt, 2 Stellen). Nie nach dem Anpfiff ändern.
8. Committen ("Auswertung TT.MM.JJJJ") und pushen. Kurze Zusammenfassung: welche Wetten gewonnen/verloren,
   neues Kapital.

## B) Neue Runde (freitags, nach dem Update der Fussball-Zentrale)

1. Die aktuelle `daten.json` der Fussball-Zentrale holen (Artifact «Fussball-Zentrale von Christian»,
   `read_file` mit `paths: ["daten.json"]`). Ist `stand` nicht von heute, zuerst die Fussball-Zentrale
   gemäss ihrer eigenen Anleitung aktualisieren lassen bzw. abbrechen und melden.
2. `python3 werkzeug/neue_runde.py --daten /pfad/daten.json`
   (ohne `--veroeffentlicht` = jetzt; nur Spiele nach diesem Zeitpunkt zählen).
3. Prüfen: letzte Zeile beginnt mit `FERTIG:`. Committen ("Runde N") und pushen.
