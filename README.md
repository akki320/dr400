# DR400 – Flugplanungs-Dashboard D-EFMD

Einseitiges HTML-Dashboard (`index.html`) für die Robin DR 400/180 D-EFMD: Flugvorbereitung in sechs Schritten (Route, Wetter & NOTAM, Kraftstoff, Beladung, Start & Landung, Abschluss), dazu Limits und Tabellen unter „Nachschlagen“. Alle Werte mit Quellenangabe aus Flughandbuch und Rüstbericht.

SkyDemon-Import: Unter „Route“ den SkyDemon-Flugplan (`.flightplan`) oder die GPX-Routendatei und den PLOG (PDF) hineinziehen. Der Flugplan bringt Strecke, Höhen, Ausweichplatz und auf Knopfdruck die Beladung mit; Wegpunktnamen und Platzhöhen stehen nur in GPX und PLOG. Der PDF-Import lädt pdf.js von cdnjs (Internet nötig).

Rückflug: Im „Abschluss“ auf „Rückflug erzeugen“, dann unter „Route“ den Ausweichflugplatz eingeben, Verbrauch prüfen und die gemeldeten Werte aktualisieren (`rueckflug.js`).

PDF-Export: Im „Abschluss“ auf „PDF erstellen“. Erzeugt den LBA-Flugdurchführungsplan (`assets/`) mit bearbeitbaren Feldern, im Browser und auch offline. Referenzdateien und eine Beispielplanung zum Laden liegen in `docs/referenz/`.

Pläne: Unter „Pläne“ die aktuelle Planung speichern und später wieder öffnen. Die Liste liegt nur im jeweiligen Browser; zum Übertragen und Sichern als Datei speichern und auf dem anderen Gerät laden.

Öffnen: `index.html` im Browser. Die Nebendateien (`pdf-export.js`, `rueckflug.js`, `ablauf.js`, `vendor/`, `assets/`) müssen daneben liegen; eine einzelne Datei baut `python3 tools/build-standalone.py ZIEL.html`. Eingaben werden lokal im Browser gespeichert.

**Planungshilfe – maßgeblich sind das gültige Flughandbuch und der aktuelle Wägebericht.**

Änderungen: siehe [CHANGELOG.md](CHANGELOG.md).
