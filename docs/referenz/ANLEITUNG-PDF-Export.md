# Auftrag: Dashboard D-EFMD um PDF-Export des LBA-Flugdurchführungsplans erweitern

Repository: `akki320/dr400` (GitHub Pages, https://akki320.github.io/dr400/, aktuell v1.2.0)

## Ziel

Das Dashboard wird die einzige Quelle der Flugplanung. Daraus soll per Knopfdruck der
ausgefüllte **LBA-Flugdurchführungsplan VFR** als PDF entstehen. Am Flugtag sollen sich
Änderungen (Wetter, Wind, Beladung, Kraftstoff) schnell einpflegen lassen, und das PDF wird
neu erzeugt. Gegenüber dem Flugprüfer soll das Dashboard den Rechenweg nachvollziehbar zeigen.

Alles läuft im Browser, ohne Server.

## Arbeitsweise

1. Neuen Branch anlegen (z. B. `feature/pdf-export`). Nichts direkt auf `main` pushen.
2. Zuerst den bestehenden Code lesen: Aufbau, Reiter, Berechnungen, Speicherung in
   `localStorage`, Import von GPX/PLOG unter „Route“.
3. Schrittweise umsetzen (Reihenfolge unten). Nach jedem Schritt lokal testen
   (`python3 -m http.server` im Repo-Ordner, dann http://localhost:8000).
4. Version erhöhen (v1.3.0) und den Reiter „Versionen“ ergänzen.
5. Vor dem Merge: Testplan unten vollständig abarbeiten und die Ergebnisse mir zeigen.

## Referenzdateien (Ordner `referenz/`)

Diese Dateien bitte ins Repo kopieren: das Formular nach `assets/`, den Rest nach `docs/referenz/`.

| Datei | Zweck |
|---|---|
| `LBA-Flugdurchfuehrungsplan-leer.pdf` | Leeres Formular (A4 quer, 2 Seiten, **keine** Formularfelder). Wird als Vorlage geladen. |
| `gen.py` | Bisheriger Python-Generator. **Maßgebliche Vorlage** für Feldpositionen, Layout-Regeln und Berechnungen. 1:1 nach JavaScript portieren. |
| `flights.py` | Beispieldaten der vier Flüge vom 23.12.2026 (Struktur der Eingaben). |
| `Referenz Hin Ameise 2026-12-23.pdf` | Ergebnis des Generators. Das neue PDF soll dem so nah wie möglich kommen. |
| `Ladediagramm-FHB.png` | Ladediagramm aus dem Flughandbuch (Hintergrund der Schwerpunktseite). |

## Schritt 1: PDF-Export (Kernfunktion)

**Bibliothek:** `pdf-lib` (https://pdf-lib.js.org). Lokal ins Repo legen (`vendor/pdf-lib.min.js`),
damit es auch offline auf dem iPad funktioniert. Optional `@pdf-lib/fontkit` nur, wenn
Sonderzeichen außerhalb von WinAnsi nötig werden. Standard ist Helvetica, `–` und `→` vorher ersetzen.

**Knopf** „Flugdurchführungsplan (PDF)“ im Kopfbereich oder in einem neuen Reiter „Export“.
Dateiname: `Flugdurchfuehrungsplan <Abflug>-<Ziel> <JJJJ-MM-TT>.pdf`.

### Koordinaten

Alle Positionen in `gen.py` sind in **Pixeln eines 110-dpi-Renderings** angegeben, mit dem Ursprung
oben links. Umrechnung für pdf-lib (Punkte, Ursprung unten links, Seitenhöhe 595,2756 pt):

```
S = 72/110
x_pt  = x_px * S
y_pt  = 595.2756 - y_unten_px * S      // Unterkante des Feldes
w_pt  = (x1_px - x0_px) * S
h_pt  = (y_unten_px - y_oben_px) * S
```

Die Funktionen `add(x0,x1,ytop,ybot,text,bold,q)` und `C(...)` (zentriert, mit 1 px Rand)
aus `gen.py` direkt nachbauen. Alle Feldpositionen aus `build()` übernehmen.

### Felder

- Jeder Eintrag wird ein **bearbeitbares Textfeld** (`form.createTextField`), ohne Rahmen und
  mit transparentem Hintergrund, Textfarbe dunkelblau (RGB 0,05 / 0,15 / 0,55).
- Ausrichtung pro Feld: links, zentriert oder rechts (`q` in `gen.py`).
- **Schriftgröße automatisch:** `min(Feldhöhe × 0,68, (Feldbreite × 0,92 − 5) / Textbreite_bei_1pt)`,
  auf 0,5 pt gerundet, mindestens 4,5 pt. Leere Felder bekommen `Feldhöhe × 0,68`.
- Nach dem Füllen `form.updateFieldAppearances()` aufrufen, damit Preview, Acrobat und iPad
  die Werte sofort anzeigen.
- Seite 3: Ladediagramm (siehe Schritt 4).

### Inhaltsregeln (aus den bisherigen Absprachen, nicht ändern ohne Rückfrage)

**Seite 1**
- Kopf: Datum, von, nach, LFZ-Muster „Robin DR400/180“, Kennzeichen „D-EFMD“ (fett).
- Freigaben/Wetter/Info, 4 Zeilen: Frequenzen, Hinweise, Platzrunden.
- Frequenzen Start- und Zielflugplatz (INFO), Ground und TWR mit „–“.
- ATIS-Zeilen leer, aber als Felder vorhanden.
- ETD, ETA und Sonnenuntergang (SS) befüllt, ATD/ATA leer. ETA = ETD + Gesamtzeit.
- Sichere Flugzeit = maximale Flugzeit (Reichweite) minus 30 min.
- **Navlog:**
  - Kontrollpunkte in die Zeilen P1, P2, … Abflugplatz und Zielflugplatz fett.
  - **Platzrunden-Regel:** Die SkyDemon-Wegpunkte der Platzrunde in EDKL (Koordinatenpunkte)
    werden zu einem Abschnitt zusammengefasst, bis zum ersten benannten Punkt (AK Leverkusen).
    Bei der Ankunft genauso („Platzrunde EDLD“ entfällt). Distanz und Zeit sind die Summe der
    Teilabschnitte. Kurse, Wind und GS stammen vom Abschnitt, der aus der Platzrunde herausführt
    bzw. in sie hineinführt. Die Zeiten müssen mit dem PLOG übereinstimmen.
  - **Spalte P4:** oben die MSA, darunter die geplante Höhe; liegt sie unter der MSA, in Klammern,
    z. B. `2.000` / `(1.300)`. Spalte P5 bleibt leer.
  - VE/TAS, Wind (`ddd/ss`), rwK, mwSK (fett), mwK.
  - mwK = rwK − Missweisung (3,4° E, gerundet). WCA = mwSK − mwK (oberes Dreieck),
    VAR = rwK − mwK mit „E“ (unteres Dreieck).
  - Entfernung: Abschnitt; Gesamt/Rest zweizeilig (`acc` / `R rest`).
  - Zeit: Abschnitt; in der Spalte Gesamt/Rest **nur die Restzeit**, groß und fett.
  - Kästchen P14/P18 im Kopf: Gesamtdistanz und Gesamtzeit.
  - **ETO und ATO leer** (Felder vorhanden).
  - Bemerkungen pro Abschnitt (Frequenzen, NOTAM-Hinweise).
  - Ausweichzeile: ICAO und Kurzname in der VOR-Spalte, Abschnittswerte, ETO leer.

**Seite 2**
- Flugsicherungs-Beratung: 6 Zeilen NOTAM-Text. Gibt es nichts Relevantes, nur eine Zeile:
  „VFR eBulletin <PIB-Nr.> geprüft – keine relevanten NOTAMs für den Flug vorhanden.“
- Wetter-Beratung: GAFOR-Kästchen (X), „gültig bis“ in Stunden und Minuten, Kopfzeile mit Quelle,
  6 Zeilen Text. Alles leer, wenn nichts eingetragen ist.
- Flugplatzdaten für Start, Ziel und Ausweichflugplatz: Bahnrichtung (magnetisch), Länge,
  TORA/LDA, Höhe, Temperatur, Wind, Belag, Grasbahn-X, Beschränkungen.
- Kraftstoff: Reiseflug, Rollen, Steigflug, An-/Abflug, Ausweich, Reserve, Mindestbedarf,
  Extra-Kraftstoff, Vorrat, sichere Flugzeit, Fußnote „Daten über Verbrauch“.
- Masse und Schwerpunkt: Zeilen wie im Formular, Startmasse fett. Fußnote mit Schwerpunkt
  bei Start und Landung.
- Start- und Landestrecken: Verfügbar (TORA/LDA), Grundstrecke, Höhenzuschlag, Temperaturzuschlag,
  Wind, Neigung, Gras, Oberfläche, benötigte Strecke (fett). Drei Fußnoten zu Annahmen.

Die Werte kommen aus den **bestehenden Dashboard-Berechnungen**, nicht aus `gen.py`.
`gen.py` liefert nur Layout und Regeln. Für die Zeilen der Start-/Landestrecken-Tabelle
(Grundstrecke, Zuschläge) muss die Dashboard-Rechnung die Einzelschritte ausgeben.
Siehe „Offene Entscheidungen“.

## Schritt 2: Neue Eingaben

Neuer Reiter oder Abschnitt „Briefing“ mit:
- Datum, ETD (UTC), Sonnenuntergang
- Frequenzen Start und Ziel, 4 Zeilen „Freigaben/Wetter/Info“
- NOTAM: PIB-Nummer und Zeitstempel, Schalter „keine relevanten NOTAMs“, sonst bis zu 6 Textzeilen
- Wetter: GAFOR gültig bis, Quelle/Kopfzeile, 6 Textzeilen
- Flugplatzdaten (Start, Ziel, Ausweich): Bahnrichtung, Länge, TORA/LDA, Höhe, Belag, Beschränkungen
- Bemerkungen pro Navlog-Abschnitt
- Ausweichflugplatz: Strecke, Kurs, Wind, GS, Zeit (aus PLOG übernehmen, wenn vorhanden)

Bestehende Werte aus „Route“, „Masse & Schwerpunkt“, „Start & Landung“ und
„Reise & Kraftstoff“ werden übernommen und nicht doppelt abgefragt.

## Schritt 3: Planung speichern und laden

- „Planung speichern“: alle Eingaben als JSON herunterladen,
  z. B. `Planung EDKL-EDLD 2026-12-23 0905Z.json`, mit Zeitstempel und Dashboard-Version.
- „Planung laden“: JSON einlesen, alle Felder setzen, Version prüfen.
- `localStorage` bleibt als Arbeitsstand erhalten.

## Schritt 4: Ladediagramm als Seite 3

- Neue A4-Querseite mit Titel „Schwerpunktberechnung D-EFMD – <Flug>, <Datum>“.
- Entweder `Ladediagramm-FHB.png` als Hintergrund mit eingezeichneten Punkten (Abbildung siehe
  `gen.py`, Abschnitt „diagram page“), oder das bestehende Dashboard-Diagramm als Bild
  (Canvas/SVG → PNG) einbetten. Das zweite ist vermutlich einfacher und sieht einheitlicher aus.
- Punkte: Start, Landung, ohne Kraftstoff, Verbindungslinie; Beschriftung mit Masse und Schwerpunkt.

## Schritt 5 (optional): Rechenweg-Seite

Seite 4 „Nachweis“ mit den Rechenschritten für die Startstrecke, die Landestrecke und den Kraftstoff,
jeweils mit FHB-Fundstelle. Hilfreich für die Prüfung.

## Offene Entscheidungen (vor der Umsetzung mit mir klären)

1. **Kraftstoffmodell:** Das Dashboard rechnet mit 39 l/h (FHB 5.4, 75 %), das SkyDemon-Pack mit
   36–38 l/h. Welche Quelle gilt im PDF? Vorschlag: Dashboard (FHB), PLOG-Zeit übernehmen.
2. **Rollen/Anlassen:** Dashboard 3 l, SkyDemon 10 l. Recherchierte Vergleichswerte liegen bei 4–5 l.
3. **An- und Abflug:** Das Formular verlangt mindestens 10 min. Das Dashboard hat dafür keine Zeile.
   Neue Eingabe (Vorschlag: 10 min × Verbrauch)?
4. **Dichte AVGAS:** Dashboard 0,72 kg/l, SkyDemon 0,75 kg/l.
5. **Start-/Landestrecken-Tabelle im PDF:** Das Dashboard interpoliert über Druckhöhe und Temperatur.
   Die Formularzeilen brauchen Einzelzuschläge. Vorschlag: Grundstrecke (0 ft/15 °C) und
   Gesamtergebnis aus dem Dashboard; Höhen- und Temperaturzuschlag so aufteilen, dass die
   Summe exakt dem Dashboard-Ergebnis entspricht (Methode wie in `gen.py`).
6. **Rollkraftstoff in der Startmasse:** Startmasse mit oder ohne Rollkraftstoff?

## Testplan

### A. Referenzfall „Hin Ameise 23.12.2026“

Eingaben: Pilot 65 kg, Passagier vorne 85 kg, Gepäck 10 kg, Haupttank 110 l, Dichte 0,75,
Verbrauch bis Landung 30,2 l; EDKL 157 ft, 5 °C, Gras, TORA 895 m; EDLD 213 ft, 5 °C,
mäßig gebremst, LDA 1000 m; Wind 0.

| Wert | Erwartet |
|---|---|
| Startmasse / Schwerpunkt | 878,35 kg / 0,426 m |
| Landemasse / Schwerpunkt | 855,7 kg / 0,407 m |
| Masse ohne Kraftstoff | 795,9 kg / 0,354 m |
| Startstrecke 15 m / Rollstrecke | 437 / 245 m (Dashboard), Referenz-PDF 439 / 246 m |
| Landestrecke 15 m / Rollstrecke | 445 / 199 m (Dashboard), Referenz-PDF 444 / 200 m |
| Navlog | 6 Abschnitte, 45 NM, 0:22, Restzeiten 19 / 15 / 12 / 6 / 2 / 0 |

### B. PDF-Prüfung

- [ ] PDF öffnet in macOS Vorschau, Adobe Acrobat Reader und auf dem iPad (Dateien-App).
- [ ] Alle Werte sichtbar, ohne erst ins Feld klicken zu müssen.
- [ ] Felder bearbeitbar; neuer Text wird in der gleichen Schriftgröße angezeigt.
- [ ] Kein Text überlappt Formularlinien oder ist abgeschnitten (Bemerkungen, lange NOTAM-Zeilen).
- [ ] Neben das Referenz-PDF legen: Positionen stimmen überein.
- [ ] ETO/ATO, ATD/ATA und ATIS sind leer.
- [ ] P4 zeigt MSA und (Höhe); P5 ist leer.
- [ ] Bei leerer Wetterberatung ist der Abschnitt komplett leer.

### C. Funktion

- [ ] Planung speichern → Seite neu laden → Planung laden: alle Werte identisch.
- [ ] Wert ändern (z. B. OAT 5 → 15 °C) → PDF neu erzeugen: Startstrecke und Zuschläge ändern sich.
- [ ] Offline (Flugmodus nach erstem Laden): PDF-Export funktioniert.
- [ ] Grenzfälle: Startmasse über 1100 kg, Schwerpunkt außerhalb, Gepäck über 60 kg →
      deutliche Warnung im Dashboard und im PDF (z. B. rote Fußnote).
- [ ] Bestehende Funktionen (GPX/PLOG-Import, Diagramm, Drucken) unverändert.

## Nicht machen

- Keine Werte erfinden, die weder im Dashboard noch in den Eingaben stehen.
  Fehlt etwas, bleibt das Feld leer.
- SkyDemon nicht im PDF erwähnen.
- Keine externen Dienste oder Server, keine Tracking-Skripte.
- Nicht auf `main` pushen, bevor ich den Testplan abgenommen habe.
