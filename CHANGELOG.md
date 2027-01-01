# Changelog – Flugplanungs-Dashboard D-EFMD (DR 400/180)

## Datenstand
- Leermasse 635,85 kg, Hebelarm 0,316 m, Moment 201,053 mkg – Rüstbericht Porta Air Service vom 20.10.2021 (Auftrag 41961), eingetragen im FHB S. 4.1 am 10.09.2026
- Basis-Wägung: Wägebericht vom 24.04.2020 (638,9 kg)
- Flughandbuch DR 400/180, Ausgaben Nr. 1 (10.05.1972) bis Nr. 8 (28.06.1977); Seite 5.3 (Steigleistung) fehlt im Scan

## Karten-App 1.8.0 – 2027-01-01
- Scharfe Luftbilder (etwa 40 cm je Bildpunkt) für gewählte Gebiete auf das Gerät laden und offline nutzen: Umkreis um einen Flugplatz (2 bis 20 km), gemessene Strecke (1 bis 5 km je Seite), mit dem Finger auf der Karte gezeichnetes Gebiet oder sichtbarer Kartenausschnitt. Die Größe steht vor dem Laden fest, Fortsetzen nach Unterbrechung, einzeln löschbar
- Die Gebiete kommen in Teilabrufen direkt aus der Datei auf download.versatiles.org, wie es die Nutzungsregeln von VersaTiles für größere Mengen vorsehen

## Karten-App 1.7.0 – 2027-01-01
- Satellitenbild: Mit Internet lädt die App beim Hineinzoomen scharfe Luftbilder der Landesvermessungen nach (alle 16 Bundesländer, etwa 40 cm je Bildpunkt, bereitgestellt von VersaTiles). Ohne Internet bleibt das gespeicherte 10-m-Bild, ist es nicht geladen, die OSM-Karte
- Beim Satellitenbild geht der Zoom jetzt bis Stufe 18, und es lässt sich mit Internet auch ohne Herunterladen nutzen

## Karten-App 1.6.0 – 2027-01-01
- Neue Grundkarte „Satellitenbild“ für ganz Deutschland mit Ortsnamen, Autobahnnummern und Staatsgrenzen darüber, offline nutzbar (etwa 220 MB, getrennt zu laden). Wolkenfreies Sentinel-2-Bild der ESA WorldCover aus dem Jahr 2021, rund 10 m Auflösung, CC BY 4.0. Erzeugt mit `tools/build-satellit.py`
- Standard sind jetzt alle Ebenen: OpenStreetMap, Gelände und Höhen, Lufträume der DFS, Platzrunden und VFR-Strecken, Flugplatzangaben und Hindernisse. Eine eigene Auswahl bleibt erhalten
- Kartenverwaltung neu geordnet: zuerst OpenStreetMap, dann Satellitenbild, zuletzt die nicht mehr nötige Karte von open flightmaps

## Karten-App 1.5.0 – 2027-01-01
- Gelände: Relief auf der OSM-Karte, Geländehöhe beim Antippen und je Feld von 30′ × 30′ die größte Höhe (Gelände plus 100 m oder höchstes gemeldetes Hindernis). Aus dem Copernicus DEM, etwa 12 MB, offline
- Platzrunden und VFR-An-, Ab- und Durchflugstrecken, Lufträume und Flugplätze der Nachbarländer und Militärplätze mit Funk und Bahnen aus den Rohdaten von open flightmaps (nicht amtlich), eingebaut für AIRAC 2613. Neuer Stand mit `tools/build-ofm.py`
- Neue Taste „Ebenen“ ersetzt die einzelnen Tasten für OSM, DFS, Flugplätze und Hindernisse

## Karten-App 1.4.0 – 2027-01-01
- Taste „DFS“: Lufträume C, D und E, Kontrollzonen, TMZ, RMZ, ATZ, Flugbeschränkungs- und Gefahrengebiete, Segelflugsektoren, Fallschirmsprung-, Kunstflug- und Modellfluggebiete, FIS-Bereiche, Funkfeuer, Meldepunkte und Hubschrauberlandeplätze aus den amtlichen Daten der DFS auf der OSM-Karte. Antippen zeigt Grenzen, Zeiten und Frequenzen. Open flightmaps muss dafür nicht geladen sein
- Nicht in den Daten: Platzrunden, An- und Abflugstrecken, Geländehöhen, Lufträume der Nachbarländer, Angaben zu Militärplätzen
- Enthalten sind die Stände ab 24.12.2026 und ab 21.01.2027, gültig bis 17.02.2027. Neuer Stand mit `tools/build-luftraum.py`

## Karten-App 1.3.0 – 2027-01-01
- Zweite Grundkarte aus OpenStreetMap-Daten in den Farben der deutschen OSM-Karte, darüber Lufträume, Flugplätze und Hindernisse. Umschalten mit der Taste „OSM“, wird getrennt geladen (etwa 210 MB) und funktioniert offline. Datenstand 31.12.2026, kein Ablauf mit dem AIRAC-Zyklus
- Die Karte wird auf dem Gerät gezeichnet und bleibt auch in den Zoomstufen 13 und 14 scharf

## Karten-App 1.2.0 – 2027-01-01
- Flugplatzangaben der DFS wie auf der ICAO-Karte: ICAO-Kennung und Platzhöhe, Name, Frequenz, Landestrecke. Antippen zeigt alle Frequenzen und Bahnen mit TORA und LDA. 1.123 Plätze einschließlich Segelflug- und UL-Gelände, abschaltbar und auch in der Suche
- Hindernisse jetzt aus dem Snapshot der DFS statt aus der Ausgabe NOW: 150 Einträge neu oder geändert, 84 entfallen

## Karten-App 1.1.0 – 2027-01-01
- Hindernisse aus dem amtlichen Datensatz der DFS (ED Obstacles Area 1, CC BY 4.0), rund 26.300 in Deutschland, offline verfügbar und abschaltbar: Höhe MSL und über Grund, Befeuerung, Gruppen, Leitungen und Seilbahnen. Antippen zeigt Einzelheiten
- Enthalten sind die Stände ab 24.12.2026 und ab 21.01.2027, der Wechsel geschieht von selbst; danach warnt die App. Neuer Stand mit `tools/build-hindernisse.py`

## Karten-App 1.0.0 – 2027-01-01
Eigene App im Ordner `karte/`, unabhängig vom Dashboard (dessen Version bleibt 3.2.0).
- Karte von open flightmaps für ganz Deutschland mit 25 km Rand, Zoomstufen 7 bis 12, auf das Gerät laden (16.599 Kartenteile, etwa 1 GB), Fortsetzen nach Unterbrechung
- Prüfung auf Vollständigkeit bei jedem Start, Warnung bei abgelaufenem AIRAC-Zyklus; der alte Stand bleibt, bis der neue ganz geladen ist
- GPS-Position mit Track, GS und Strecke der nächsten 5 Minuten, Kurs und Entfernung messen, Flugplatzsuche

## [3.2.0] – 2027-01-01
### Neu
- Offline nutzen: Das ganze Dashboard wird beim ersten Öffnen vollständig auf dem Gerät gespeichert und danach immer von dort geladen, auch bei schwachem Netz. Auf dem iPhone als App auf den Home-Bildschirm legbar (`app.webmanifest`, Symbole in `assets/`). Seite „Offline nutzen“ mit Bereitschaft und Anleitung (`offline.js`)
- Route: VFR-Karte entlang der Strecke auf das Gerät laden („Offline speichern“, Zoomstufen 7 bis 12). Ist der gespeicherte AIRAC-Zyklus abgelaufen, steht das dabei
- PLOG-Import ohne Internet: pdf.js 3.11.174 liegt jetzt in `vendor/`
### Geändert
- `sw.js` lädt zuerst vom Gerät statt aus dem Netz. Neue Versionen werden im Hintergrund geladen, mit Meldung im Dashboard. Deshalb bei jeder Änderung die Version erhöhen
- In der App auf dem Home-Bildschirm öffnet „PDF erstellen“ das Teilen-Menü
- Meldungen am unteren Rand nutzen auf schmalen Bildschirmen die volle Breite

## [3.1.0] – 2026-12-29
### Neu
- Kurzversion für erfahrene Flieger (`kurz.html`): Import aus SkyDemon, Höhenwind (von Hand, PLOG, DWD-Bericht), Navigationsplan mit Bearbeitung, PDF nur mit Seite 1. Die sichere Flugzeit wird von Hand eingetragen oder bleibt leer. Eigener Browserspeicher, die Planung der Vollversion bleibt unberührt
- Technik: `kurz.js` und `kurz.css`, gebaut mit `tools/build-kurz.py` aus `index.html`; `pdf-export.js` erzeugt mit `window.KURZ` nur Seite 1. Die Vollversion rechnet unverändert

## [3.0.0] – 2026-12-29
### Neu
- Flugzeugauswahl oben links: Neben der D-EFMD gibt es D-EVSC, D-EEVJ, D-EQCB, D-MBZR, D-MNKP, D-KGTF und D-MODL, jeweils mit eigenen Massen, Schwerpunktgrenzen, Tanks, Strecken, Reiseleistung, Limits, Handbuch-Tabellen und Quellen. Das PDF verwendet die Daten des gewählten Flugzeugs.
- Beim Wechsel bleiben Route und Wetter erhalten. Tanks und Beladung trägst du neu ein, und Kraftstoff, Beladung sowie Start & Landung sind neu zu prüfen. Jeder Plan merkt sich Flugzeug und Datenstand; bisherige Pläne gehören zur D-EFMD.
- Fehlt ein Wert in den Unterlagen eines Flugzeugs, steht dort „keine Daten“. Unstimmigkeiten in den Unterlagen stehen unter „Quellen & Annahmen“.
- Neue Flugzeuge rechnen Start und Landung mit der nächsthöheren Tabellenzeile und den Korrekturen aus ihrem Handbuch. Die Berechnung der D-EFMD ist unverändert.
- Technik: Profile in `flugzeuge.js`, Strecken und Tabellen der neuen Flugzeuge in `strecken.js`. Pläne anderer Flugzeuge haben den Typ „Flugplanung“, Format 2; ältere Versionen öffnen sie nicht.

## [2.12.0] – 2026-12-29
### Neu
- Route: VFR-Karte von open flightmaps mit der geplanten Strecke (`vfrkarte.js`, Leaflet 1.9.4 in `vendor/`). Kacheln kommen online von nwy-tiles-api.prod.newaydata.com, dem Server, den auch openflightmaps.org nutzt. Angezeigt wird der heute gültige AIRAC-Zyklus, mit Hinweis, wenn am Flugtag ein anderer gilt
- Höchste vom Kartenserver angebotene Auflösung (Zoomstufe 12, 512 Pixel je Kachel); weiter lässt sich nicht hineinzoomen, damit die Karte scharf bleibt
- Ohne Internet und im Ausdruck bleibt die bisherige Skizze; „Skizze“ schaltet auch von Hand um

## [2.11.0] – 2026-12-29
### Geändert
- Temperaturkorrektur mit Prozentwerten statt Metern je °C: je °C wärmer als die Tabellentemperatur Start +0,7 % Rollstrecke und +0,6 % über 15 m, Landung +0,4 % und +0,3 %, auf die Strecke nach der Höhenkorrektur. Bei Kälte kein Abzug. Die Werte sind überschlägig aus allen Spalten der Tabellen 5.2 und 5.5 abgeleitet; bis ISA +20 °C sind sie bis 4000 ft höchstens 1 %, bis 8000 ft höchstens 3 % zu kurz

## [2.10.1] – 2026-12-28
### Geändert
- Druckhöhe wird mit der Überschlagsformel gerechnet: Platzhöhe + (1013 − QNH) × 27 ft, auch für Dichtehöhe und PDF. Abweichung zur genauen Formel höchstens etwa 30 ft zwischen 980 und 1040 hPa

## [2.10.0] – 2026-12-28
### Geändert
- Start & Landung: eine Rechnung mit wählbarer Tabellenspalte, getrennt für Start (900, 1000, 1100 kg) und Landung (845, 945, 1045 kg). Die mittlere Spalte ist der Mittelwert der beiden Handbuchspalten, aufgerundet auf ganze Meter. Vorgewählt ist die nächstgelegene Spalte; eine eigene Wahl wird im Plan gespeichert
- Höhe und Temperatur: linear zwischen den Tabellenzeilen interpoliert (Differenz der Tabellenwerte mal Anteil der Druckhöhe, dann Meter je °C), Gegenwind: nächstniedrigere Handbuchstufe. Gerechnet wird direkt in der Spalte für Beton oder Gras, ein eigener Graszuschlag entfällt. Das Ergebnis ist ein Näherungswert. Der auch nach Masse und Wind interpolierte Wert steht zur Kontrolle darunter; Warnung, wenn die Näherung mehr als 10 % zu kurz ist oder die Bahn nur nach der Näherung reicht
- „Rechnung“ zeigt nummerierte Schritte (Druckhöhe, Höhe, Temperatur, Wind). Gerechnet wird mit den angezeigten, gerundeten Zwischenwerten, damit jede Zeile mit dem Taschenrechner aufgeht
- Handbuch-Tabellen zeigen die mittlere Spalte farbig als berechnet
### Entfernt
- Prüfungsmodus

## [2.9.0] – 2026-12-28
### Neu
- Wetter & NOTAM: Das Eingabefeld erkennt TAF, einzeln oder zusammen mit dem METAR (`taf.js`). Angezeigt wird der Zustand zur Abflug- bzw. Ankunftszeit: Grundvorhersage samt abgeschlossener BECMG und FM, dazu laufende Übergänge, TEMPO und PROB
- „Wind aus TAF einsetzen“ übernimmt den vorherrschenden Wind für Start & Landung, rechtweisend gerechnet. Ohne den Knopf bleibt der Wind unverändert
- Start & Landung: Warnung, wenn der TAF zur Flugzeit mehr als 15 kt Seitenwind oder Rückenwind erwarten lässt und das ungünstiger ist als der gerechnete Wind
- Hinweise bei Gewitter/CB/TCU, gefrierendem Niederschlag, Sicht unter 5 km oder Hauptwolkenuntergrenze unter 1500 ft (Kontrollzone, SERA.5005) und bei einer Flugzeit außerhalb der Gültigkeit

## [2.8.1] – 2026-12-28
### Behoben
- Nach einem Update konnte der Browser bis zu etwa 10 Minuten alte Skripte mit der neuen Seite mischen; dadurch fehlte das Eingabefeld für den DWD-Höhenwind. Skripte tragen jetzt die Version in der Adresse (`?v=`), und `sw.js` prüft eigene Dateien immer beim Server. `tools/build-standalone.py` bricht ab, wenn die Versionen nicht zusammenpassen

## [2.8.0] – 2026-12-28
### Neu
- Route: Höhenwind „aus DWD-Bericht“. Eingefügt wird der Windabschnitt der Flugwetterübersicht oder der Segelflugvorhersage (km/h wird umgerechnet), auch mehrere GAFOR-Gebiete nacheinander (`hoehenwind.js`)
- Je Teilstrecke gilt der Wind in der geplanten Höhe (zwischen zwei Stufen als Vektor interpoliert) zur nächstliegenden Uhrzeit. Das Gebiet je Teilstrecke wird gewählt, weil keine GAFOR-Grenzen mit freier Lizenz gefunden wurden
- Hinweise, wenn im Text Datum, Uhrzeit oder Einheit fehlen, die Uhrzeit mehr als 3 Stunden neben dem Flug liegt oder die Höhe außerhalb der Tabelle

## [2.7.2] – 2026-12-28
### Behoben
- PLOG-Import: Die Spalten werden aus der Kopfzeile der Tabelle gelesen statt fest erwartet. Zusätzliche (missweisender Kurs, FuelR, FuelM), fehlende und umgestellte Spalten stören nicht mehr; „Dist“ und „Time“ müssen vorhanden sein. Was fehlt, rechnet das Dashboard
- Missweisung kommt direkt aus dem PLOG, wenn er Kurs °t und °m enthält
### Geändert
- Nicht erkannter PLOG: Die Meldung nennt den Grund und den Weg ohne PLOG
- Route ohne PLOG: Hinweis, dass Höhenwind, Mindesthöhen und Frequenzen fehlen; bisher wurde stillschweigend mit Windstille gerechnet

## [2.7.1] – 2026-12-28
### Behoben
- Abgleich: Ein sichtbares Dashboard fragt alle 15 Sekunden nach Änderungen von anderen Geräten. Bisher kamen sie nur beim Laden, beim Zurückkehren zur Seite oder mit „Abgleichen“ an
- Abgleich: Nach einem Verbindungsfehler wird von selbst neu versucht, und ein angehaltener zweiter Tab blockiert ihn nicht mehr
### Geändert
- Pläne: Hinweis, wenn die aktuelle Planung noch nicht gespeichert ist und deshalb nur auf dem Gerät liegt

## [2.7.0] – 2026-12-28
### Neu
- Prüfungsmodus (Schalter in „Start & Landung“, gilt für das Gerät, nicht für den Plan): Strecken, Windfaktoren und Eigengeschwindigkeit nur aus Tabellenzeilen des Handbuchs, ohne Interpolation. Höhe und Temperatur: nächstgelegener Wert, Masse: nächsthöherer, Gegenwind: nächstniedrigere Stufe; außerhalb der Tabelle gibt es keinen Wert. Gewählte Zeile und interpolierter Vergleichswert (Warnung, wenn der Tabellenwert kürzer ist) stehen am Ergebnis und im PDF-Nachweis
- „Rechnung“ (bisher „Rechenweg“) zeigt für Start- und Landestrecke jeden Schritt mit Formel, eingesetzten Zahlen und Quelle (`rechenweg.js`)

## [2.6.0] – 2026-12-28
### Neu
- Route: Punkte der Platzrunde erscheinen weder im Navigationsplan noch im Flugdurchführungsplan. Strecke und Zeit zählen beim nächsten sichtbaren Punkt mit, am Ziel beim letzten Abschnitt; Kurs, Wind und GS gelten für das Teilstück außerhalb der Platzrunde
- Route: „Bearbeiten“ am Navigationsplan. Je Punkt „Platzrunde“ ein- und ausschalten sowie Punkte entfernen, ersetzen und einfügen (`abschnitte.js`). Folgewerte werden neu gerechnet; die MSA neuer Abschnitte bleibt leer, bis sie eingetragen ist
- Route: alle Werte im Navigationsplan sind unter „Bearbeiten“ von Hand änderbar. Abhängige Werte rechnen sich neu, geänderte Werte sind blau markiert und einzeln oder zusammen zurücksetzbar; Liter je Abschnitt gehen in den Kraftstoffbedarf ein
### Geändert
- Automatisch zur Platzrunde zählen auch Punkte bis 5 NM Flugweg vom Platz, deren Name mit der Platzkennung beginnt („EDKL PL“)

## [2.5.1] – 2026-12-28
### Behoben
- Route: PLOGs ohne Spalte „Level“ werden richtig gelesen. SkyDemon lässt die Spalte weg, wenn die Höhe auf allen Teilstrecken gleich ist, und schreibt sie einmal unter die Tabelle („Levels are 2.000 ft.“). Bisher fehlten dadurch Teilstrecken, und die MSA wurde als Reiseflughöhe übernommen. Betroffene PLOGs neu laden
- Route: Das SkyDemon-Symbol ∆ für eigene Wegpunkte steht nicht mehr im Namen

## [2.5.0] – 2026-12-27
### Neu
- Konto: Anmeldung mit E-Mail und Passwort (Firebase). Gespeicherte Pläne liegen dauerhaft im eigenen Konto und werden zwischen Geräten abgeglichen (`konto.js`, `abgleich.js`). Ohne Netz und ohne Anmeldung läuft das Dashboard wie bisher
- Denselben Plan auf zwei Geräten geändert: beide Fassungen bleiben erhalten, die ältere mit dem Zusatz „(andere Fassung)“

## [2.4.1] – 2026-12-27
### Behoben
- Route: PLOGs ohne Spalte „TAS“ werden erkannt. SkyDemon lässt die Spalte weg, wenn die Eigengeschwindigkeit auf allen Teilstrecken gleich ist, und schreibt sie einmal unter die Tabelle („Speeds are 138 kt TAS.“)

## [2.4.0] – 2026-12-27
### Neu
- Startseite mit den Kernfunktionen (sechs Schritte, Pläne, Nachschlagen). Sie erscheint bei jedem neuen Besuch und führt eine angefangene Planung beim ersten nicht geprüften Schritt weiter; beim Neuladen bleibt die geöffnete Seite stehen
- Kopfzeile: Haus-Symbol führt zur Startseite

## [2.3.0] – 2026-12-27
### Geändert
- Route: Abflugdatum und Abflugzeit werden getrennt ausgewählt (Auswahl des Geräts statt Textfeld). Eingabe weiter in UTC, Ortszeit (MEZ/MESZ) steht darunter. Gespeicherte Pläne und Planungsdateien bleiben unverändert lesbar

## [2.2.1] – 2026-12-27
### Neu
- Start & Landung zeigt oben den AIRAC-Zyklus der DFS-Daten und bis wann er gilt

## [2.2.0] – 2026-12-27
### Neu
- Start & Landung: amtliche Platz- und Bahndaten der DFS eingebaut (`assets/dfs-platzdaten.js`, Stand 24.12.2026, CC BY-NC 4.0); neuere AIXM-Dateien „AirportHeliport“ und „Runway“ lassen sich im Browser laden (`platzdaten.js`)
- Bahn antippen trägt Richtung, TORA oder LDA und Belag ein; fehlt eine Strecke in den Daten, bleibt das Feld leer
- Je Flugplatz, auch für den Ausweichplatz: Bahnen, Telefonnummern, Beschränkungen und Hinweise zur Betriebszeit
- Fehlende Platzhöhen, Bahnmaße und Belag kommen aus den DFS-Daten; eigene Einträge in den Flugplatzdaten gehen vor
- Hinweise bei zu lang eingetragener Strecke, abweichender eigener Angabe, geschlossenem Platz und abgelaufenem Datenstand

## [2.1.0] – 2026-12-27
### Neu
- Route: Import von SkyDemon-Flugplänen (`.flightplan`) mit Strecke, Höhen und Ausweichplatz. Flugplätze werden über ihre Lage erkannt; Namen der übrigen Wegpunkte und Platzhöhen kommen aus GPX oder PLOG, auch nachträglich
- Beladung und Tankinhalte aus dem Flugplan per „Übernehmen“ (nur Profil DEFMD in Litern und Kilogramm)
### Geändert
- Fehlt die Platzhöhe, bleibt das Feld leer und eingebbar, und „Start & Landung“ gilt nicht als geprüft; bisher blieb die Höhe des vorigen Platzes stehen
- Wegpunkte ohne Namen sind im Navigationsplan nummeriert

## [2.0.1] – 2026-12-26
### Behoben
- Pläne: „Zurück zum Flug“ in der Fußzeile führt zum zuletzt geöffneten Schritt; bisher fehlte dort ein Weg zurück

## [2.0.0] – 2026-12-26
### Geändert
- Neuer Aufbau in sechs Schritten: Route, Wetter & NOTAM, Kraftstoff, Beladung, Start & Landung, Abschluss. Jeder Schritt braucht nur Werte aus den Schritten davor
- Ein Schritt gilt erst nach „Geprüft, weiter“ als erledigt und wird wieder offen, wenn sich seine Werte ändern; Warnungen erscheinen rot in der Schrittleiste (`ablauf.js`)
- METAR, GAFOR und NOTAM stehen zusammen in „Wetter & NOTAM“, die Tanks in „Kraftstoff“, die AIP-Daten in „Start & Landung“, PDF, Speichern und Rückflug im „Abschluss“
- Limits, Handbuch-Tabellen, Vorgaben, Quellen und Versionen unter „Nachschlagen“
- Navigationsplan mit weniger Spalten, „Alle Spalten“ blendet den Rest ein; Bestätigungen und Hinweise sind zusammengeklappt
### Neu
- „Neuer Flug“ leert die Planung, Flugzeugwerte und Zuschläge bleiben
- Bahnrichtung aus den gespeicherten Flugplatzdaten wählbar
### Behoben
- Karte: Platznamen werden am Rand nicht mehr abgeschnitten
- Druck- und Dichtehöhe: Beschriftungen und Werte des Abflugplatzes standen vertauscht ausgerichtet

Die Berechnungen sind unverändert.

## [1.7.0] – 2026-12-26
### Geändert
- Pläne: aktuelle Planung als eine Zeile mit Status (Gespeichert, Geändert, Nicht gespeichert); Namensfeld und Einleitung entfallen
- Pläne: Umbenennen, Als Datei sichern und Löschen im Menü „•••“; langer Hinweis zum Sichern hinter „Mehr“
- Löschen ohne Rückfrage, dafür zehn Sekunden lang rückgängig zu machen
- Pläne mit gleichem Namen, Datum und gleicher Abflugzeit zeigen zusätzlich die Speicherzeit

## [1.6.0] – 2026-12-26
### Neu
- Route: „Rückflug erzeugen“ dreht den Flugplan um (Start/Ziel getauscht, Kurse, Steuerkurse, Geschwindigkeiten und Zeiten neu gerechnet)
- Ausweichflugplatz des Rückflugs über die ICAO-Kennung; Lage aus `assets/flugplaetze.js` (OurAirports, gemeinfrei, nicht amtlich), sonst Entfernung und Kurs von Hand
- Geplanter Verbrauch des Hinflugs wird vom Tankinhalt abgezogen; Verbrauch und nachgetankte Menge änderbar
- Angaben, die nur für den Hinflug galten (ETD, METAR, Platzwind, NOTAM, Wetter, Bemerkungen), werden geleert; übrige Werte gelten bis zur Prüfung als offen und stehen rot im PDF
- Sonnenuntergang am Ziel des Rückflugs wird aus Datum und Lage berechnet
- „Zurück zum Hinflug“ stellt die ursprüngliche Planung wieder her
### Geändert
- Fehlende TORA/LDA wird als fehlend gemeldet statt als 0 m

## [1.5.0] – 2026-12-26
### Neu
- Bereich „Pläne“: Planungen im Browser speichern, öffnen, umbenennen und löschen; Rückfrage bei ungespeicherten Änderungen
- Ein Flug mit anderer Strecke oder anderem Datum überschreibt den geöffneten Plan nicht
- Alle Pläne in einer Datei sichern und laden (Abgleich über die Kennung, der neuere Stand gilt); Einzeldateien wie bisher
### Geändert
- Speichern und Laden als Datei von „Briefing“ nach „Pläne“ verschoben
- Felder, die ein älterer Plan nicht enthält, werden beim Öffnen auf die Vorgabe gesetzt

## [1.4.0] – 2026-12-26
### Neu
- Start & Landung: METAR-Text je Flugplatz einfügen; Wind, Temperatur und QNH werden nach Bestätigung übernommen (kein Abruf aus dem Internet)
- Station und Uhrzeit bleiben sichtbar; Hinweise bei anderer Station, Abstand zur ETD, fehlenden Werten und späteren Änderungen von Hand
- METAR-Wind rechtweisend, Bahnrichtung missweisend gerechnet; Warnungen für Böen, wechselnde Richtung und umlaufenden Wind

## [1.3.1] – 2026-12-26
### Geändert
- Vorgaben: Rollen/Anlassen 3 l (bisher 5 l), Steigflug-Zuschlag 7 l (bisher 3 l); im Browser gespeicherte alte Vorgabewerte werden einmalig umgestellt

## [1.3.0] – 2026-12-26
### Neu
- Export des LBA-Flugdurchführungsplans VFR als PDF (pdf-lib, lokal in `vendor/`): Seiten 1 und 2 mit bearbeitbaren Feldern, Seite 3 Schwerpunktdiagramm im Dashboard-Layout, Seite 4 Nachweis des Rechenwegs
- Bereich „Briefing“: Zeiten, Frequenzen, Freigaben/Info, NOTAM, Wetter, Flugplatzdaten (je Platz gemerkt), Bemerkungen je Abschnitt
- Navlog für das Formular: Platzrundenpunkte ohne Namen (bis 5 NM vom Platz) werden mit dem nächsten benannten Punkt zusammengefasst
- Planung als JSON-Datei speichern und laden
- Rechenweg der Start- und Landestrecke mit Einzelzuschlägen, deren Summe genau dem Ergebnis entspricht
- Warnungen (Masse, Schwerpunkt, Gepäck, Strecken, Kraftstoff, Sonnenuntergang) erscheinen rot im PDF
- Offline-Betrieb über Service Worker (`sw.js`), Einzeldatei über `tools/build-standalone.py`
### Geändert
- Kraftstoff: Posten An- und Abflug (7 l), Flugzeit aus dem Navlog, Einzelposten auf 0,1 l gerundet
- Vorgaben: Rollen/Anlassen 5 l (bisher 3 l), Dichte AVGAS 0,75 kg/l (bisher 0,72), Missweisung 3,4° E
- Bei Wind und TAS aus dem PLOG gelten dessen Kurse, Geschwindigkeiten und Zeiten unverändert

## [1.2.0] – 2026-12-26
### Behoben
- SkyDemon-PLOG im neuen Querformat-Layout wurde nicht erkannt („keine PLOG-Tabelle erkannt“)
- Ausweichplatz am Routenende wurde als Ziel behandelt (Strecke, Zeit, Kraftstoff, Platzhöhe, Sonnenuntergang)
- Höhen mit Tausenderpunkt („1.100“) wurden falsch gelesen
### Neu
- Ausweichstrecke getrennt im Navigationsplan, in der Karte (gestrichelt) und als Ausweichkraftstoff in der Kraftstoffplanung
- Windquelle wählbar: eigener Wind oder PLOG-Wind je Teilstrecke; Höhe je Teilstrecke für die TAS
- Frequenzspalten automatisch erkannt, NDB-Frequenzen

## [1.1.0] – 2026-12-10
### Neu
- Bereich „Route“: Import von SkyDemon-Exporten – GPX-Route (Wegpunkte, ICAO, Höhe aus skd:level) und PLOG-PDF (Abflug/Ankunft, Mindestkraftstoff, Kraftstoffvorrat, Reichweite, TAS, Kurs, Wind, Steuerkurs, Platzhöhen, Sonnenauf-/-untergang, Frequenzen, Funkfeuer)
- Navigationsplan mit eigenem Wind (Winddreieck): Großkreis-Anfangskurs, Luvwinkel, mw. Steuerkurs, GS, Zeiten, ETA, Kraftstoff je Teilstrecke
- Hinweis, wenn im PLOG kein Wind gesetzt ist (000/00); Missweisung aus dem PLOG abgeleitet
- Abgleich PLOG ↔ Dashboard, Tag-VFR-Prüfung der Ankunftszeit gegen Sonnenuntergang (FHB 2.3)
- Kopplung: Route setzt Entfernung, Reiseflughöhe, Windkomponente, Verbrauch/Landemasse und Platzhöhen
- Fallback: PLOG-Text einfügen, falls pdf.js (cdnjs) offline nicht geladen werden kann
### Geändert
- Start & Landung: getrennte Eingaben für Abflug- und Zielflugplatz (TORA/LDA)

## [1.0.0] – 2026-12-05
### Neu
- Masse & Schwerpunkt mit Ladediagramm (Kategorie N und U), Start-, Lande- und Nullkraftstoffpunkt
- Start- und Landestrecken (FHB 5.2/5.5) mit Interpolation über Druckhöhe, Temperatur und Masse, Gegenwindfaktoren, Seitenwindkomponente
- Reiseleistung (FHB 5.4) und Kraftstoffplanung mit Reserve
- Geschwindigkeiten, Massen- und Triebwerksgrenzen
- Quellen- und Unsicherheitsseite, Versionshistorie
