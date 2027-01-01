# DR400 – Flugplanungs-Dashboard D-EFMD

Einseitiges HTML-Dashboard (`index.html`) für die Robin DR 400/180 D-EFMD: Flugvorbereitung in sechs Schritten (Route, Wetter & NOTAM, Kraftstoff, Beladung, Start & Landung, Abschluss), dazu Limits und Tabellen unter „Nachschlagen“. Alle Werte mit Quellenangabe aus Flughandbuch und Rüstbericht.

Startseite: zeigt beim Öffnen die Kernfunktionen und führt eine angefangene Planung beim ersten nicht geprüften Schritt weiter. Das Haus oben links führt dorthin zurück.

Flugzeuge: Auswahl oben links. Die Profile stehen in `flugzeuge.js`, die Rechenregeln für alle außer der D-EFMD in `strecken.js`. Ein neues Profil trägt `neu:1` und erscheint als „ungeprüft“; nach der Prüfung stattdessen `geprueft` mit Datum. Fehlende Werte sind `null` und erscheinen als „keine Daten“. Nach einer neuen Wägung Werte und `stand` ändern.

SkyDemon-Import: Unter „Route“ den SkyDemon-Flugplan (`.flightplan`) oder die GPX-Routendatei und den PLOG (PDF) hineinziehen. Der Flugplan bringt Strecke, Höhen, Ausweichplatz und auf Knopfdruck die Beladung mit; Wegpunktnamen und Platzhöhen stehen nur in GPX und PLOG. pdf.js für den PDF-Import liegt in `vendor/`; nur die Einzeldatei lädt es von cdnjs.

Rückflug: Im „Abschluss“ auf „Rückflug erzeugen“, dann unter „Route“ den Ausweichflugplatz eingeben, Verbrauch prüfen und die gemeldeten Werte aktualisieren (`rueckflug.js`).

Höhenwind: Unter „Route“ bei „Höhenwind“ den Windabschnitt aus der DWD-Flugwetterübersicht oder der Segelflugvorhersage je GAFOR-Gebiet einfügen (`hoehenwind.js`). Das Dashboard ruft beim DWD nichts ab; das Gebiet je Teilstrecke wird von Hand gewählt.

VFR-Karte: Unter „Route“ liegt die Strecke auf der Karte von open flightmaps (`vfrkarte.js`; Internet nötig, außer die Strecke wurde mit „Offline speichern“ geladen). © open flightmaps association, © OpenStreetMap contributors, NASA elevation data. Nur zur Ergänzung, nicht als primäre Navigationsquelle.

METAR und TAF: Unter „Wetter & NOTAM“ je Platz den Text einfügen, auch beides zusammen. Vom TAF steht dort, was zur geplanten Abflug- oder Ankunftszeit gilt; der Wind wird erst auf Knopfdruck für Start & Landung eingesetzt (`taf.js`).

Start- und Landestrecke: Näherung aus den Handbuch-Tabellen mit wählbarer Massenspalte; die mittlere Spalte ist der Mittelwert der beiden Handbuchspalten. Unter „Rechnung“ steht jeder Schritt mit den Tabellenwerten (`rechenweg.js`).

PDF-Export: Im „Abschluss“ auf „PDF erstellen“. Erzeugt den LBA-Flugdurchführungsplan (`assets/`) mit bearbeitbaren Feldern, im Browser und auch offline. Referenzdateien und eine Beispielplanung zum Laden liegen in `docs/referenz/`.

DFS-Platzdaten: In „Start & Landung“ die Bahn antippen (`platzdaten.js`). Der eingebaute Stand gilt 28 Tage; danach die neuen AIXM-Dateien „AirportHeliport“ und „Runway“ dort laden oder mit `tools/build-dfs.js` neu einbauen. Daten in `assets/dfs-platzdaten.js`: © DFS Deutsche Flugsicherung GmbH, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), umgewandelt und gekürzt, nur nicht kommerzielle Nutzung.

Pläne: Unter „Pläne“ die aktuelle Planung speichern und später wieder öffnen. Ohne Anmeldung liegt die Liste nur im jeweiligen Browser; zum Übertragen als Datei speichern und auf dem anderen Gerät laden.

Konto: Nach der Anmeldung (Firebase, E-Mail und Passwort) werden gespeicherte Pläne mit dem eigenen Konto abgeglichen. Einrichtung: Web-Konfiguration in `firebase/config.js`, Zugriffsregeln aus `firebase/firestore.rules` mit eigener Nutzer-UID in der Firebase-Konsole eintragen. Steht dort `null`, ist die Anmeldung ausgeblendet. `vendor/firebase.min.js` baut `sh tools/build-firebase.sh`.

Offline: `sw.js` speichert alle Dateien einer Version auf dem Gerät und liefert sie immer von dort. Bei jeder Änderung Version in `VERSIONS`, `?v=` in `index.html` und `V` in `sw.js` gemeinsam erhöhen, neue Dateien in `CORE` eintragen. Anleitung für das iPhone im Dashboard unter „Offline nutzen“ (`offline.js`).

Kurzversion: `kurz.html` ist eine einzelne Datei nur mit SkyDemon-Import, Wind und Seite 1 des Flugdurchführungsplans. Nicht von Hand ändern, sondern nach jeder Änderung am Dashboard mit `python3 tools/build-kurz.py` neu bauen (Quellen: `index.html`, `kurz.js`, `kurz.css`).

Öffnen: `index.html` im Browser. Die Nebendateien (`vfrkarte.js`, `offline.js`, `flugzeuge.js`, `rechenweg.js`, `strecken.js`, `hoehenwind.js`, `taf.js`, `pdf-export.js`, `rueckflug.js`, `platzdaten.js`, `ablauf.js`, `abgleich.js`, `konto.js`, `firebase/`, `vendor/`, `assets/`) müssen daneben liegen; eine einzelne Datei baut `python3 tools/build-standalone.py ZIEL.html`. Eingaben werden lokal im Browser gespeichert.

**Planungshilfe – maßgeblich sind das gültige Flughandbuch und der aktuelle Wägebericht.**

Änderungen: siehe [CHANGELOG.md](CHANGELOG.md).

## Karten-App (`karte/`)
Eigenständige Web-App „VFR-Karte Deutschland“: https://akki320.github.io/dr400/karte/. `speicher.js` lädt die Kacheln in IndexedDB, `karte.js` ist die Oberfläche, `sw.js` speichert die App-Dateien.
Nach jeder Änderung die Version in `sw.js`, `karte.js` und `index.html` (`?v=`) erhöhen. `gebiet.js` und `plaetze.js` erzeugt `tools/build-karte.js`.
`hindernisdaten.js` erzeugt `tools/build-hindernisse.py`, `platzdaten.js` erzeugt `tools/build-flugplaetze.py`, `luftraumdaten.js` (Lufträume, Funkfeuer, Meldepunkte, gezeichnet in `luftraum.js`) erzeugt `tools/build-luftraum.py` (alle drei laden den heutigen und den nächsten Stand der DFS). Platz- und Bahndaten stehen unter CC BY-NC 4.0: nicht kommerziell. Alle 28 Tage, spätestens zum Ablauf des zweiten Standes, neu bauen.
`ofmdaten.js` (Platzrunden, VFR-Strecken, Nachbarländer, Militärplätze; gezeichnet in `strecken.js`, `luftraum.js`, `flugplaetze.js`) erzeugt danach `tools/build-ofm.py` aus den Rohdaten von open flightmaps (OFMA General Users License, Quellenangabe nötig). Der nächste AIRAC-Stand erscheint dort erst kurz vor dem Termin, deshalb bei jedem Zyklus neu bauen.

`gelaende/` und `gelaendedaten.js` erzeugt `tools/build-gelaende.py` aus dem Copernicus DEM, nur nötig, wenn sich Gebiet oder Höhenmodell ändern.

`osm/` und `orte.js` (OSM-Grundkarte, Daten © OpenStreetMap contributors, ODbL) erzeugt `tools/build-osm.mjs` aus einem Protomaps-Auszug, gezeichnet wird in `osm.js`. Jeder neue Stand vergrößert das Repository um etwa 210 MB, deshalb nur selten erneuern.

`satellit/` und `satellitdaten.js` (Satellitenbild der ESA WorldCover, CC BY 4.0, gezeichnet in `satellit.js`) erzeugt `tools/build-satellit.py`. Auch hier wächst das Repository mit jedem neuen Stand um die ganze Größe. GitHub Pages erlaubt zusammen höchstens 1 GB.

Scharfe Luftbilder (nur mit Internet) kommen in `satellit.js` von `tiles.versatiles.org`. Regeln: https://versatiles.org/terms/ (kein Laden auf Vorrat, bei Status 429 warten, keine Zusage zur Verfügbarkeit). Für viel Verkehr oder eine App im Store einen eigenen Server oder eine Spende einplanen.

`luftbild.js` speichert gewählte Gebiete in höchster Auflösung (Stufen 11 bis 17). Es liest die nötigen Kacheln per HTTP Range aus `satellite-raster.versatiles` auf download.versatiles.org (Format v02). `vendor/brotli.min.js` entpackt das Verzeichnis, weil viele Browser Brotli in `DecompressionStream` nicht können.
