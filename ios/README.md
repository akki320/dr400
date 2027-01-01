# VFR-Karte für iPhone und iPad (Swift)

Native Fassung der Karten-App aus `karte/`. Die Web-App bleibt unverändert. Beide nutzen dieselben Datendateien.
Karte, Gelände, Satellitenbild, Lufträume, Flugplätze, Platzrunden und Hindernisse stecken in der App und sind sofort offline da.

## Auf dem eigenen Gerät installieren
1. Xcode aus dem Mac App Store laden (Version 16 oder neuer) und einmal öffnen.
2. `ios/VFRKarte.xcodeproj` öffnen.
3. Links „VFRKarte“ anklicken, dann „Signing & Capabilities“, und unter „Team“ die eigene Apple-ID wählen („Add an Account…“). Meldet Xcode, dass die Kennung vergeben ist, „Bundle Identifier“ etwas ändern.
4. iPhone oder iPad mit Kabel anschließen, entsperren, „Vertrauen“ tippen. Oben in Xcode das Gerät auswählen.
5. Auf dem Gerät unter Einstellungen > Datenschutz & Sicherheit > Entwicklermodus einschalten und neu starten.
6. In Xcode auf ▶ klicken. Beim ersten Mal auf dem Gerät unter Einstellungen > Allgemein > VPN & Geräteverwaltung der eigenen Apple-ID vertrauen.

Ohne bezahltes Entwicklerkonto läuft die App 7 Tage, danach Schritt 6 wiederholen. Gespeicherte Luftbilder bleiben dabei erhalten.

## Daten
Die App liest `karte/*daten.js`, `karte/osm`, `karte/gelaende` und `karte/satellit` aus dem Repository. „Daten aktualisieren“ in der App holt die vier Dateien, die alle 28 Tage wechseln, von der Web-App. Es genügt also, sie dort wie bisher mit den Skripten in `tools/` neu zu bauen.

## Aufbau
- `Daten.swift` liest die Datendateien, `Pakete.swift` die Kachelpakete.
- `Grundkarte.swift` zeichnet OSM, Gelände und Satellitenbild, `Luftraum.swift`, `Strecken.swift`, `Flugplatz.swift` und `Hindernisse.swift` die Luftfahrt.
- `Kartenansicht.swift` enthält Karte, Beschriftung, Position und Gesten, `Luftbild.swift` die scharfen Luftbilder.
- `Oberflaeche.swift` und `Blatt.swift` sind die Bedienung, `Zustand.swift` verbindet alles.

`VFRKarteTests` vergleicht die Zahl der Lufträume, Hindernisse und Plätze mit der Web-App (`soll.json`). Nach einem Neubau der Daten müssen diese Werte angepasst werden.
Bei jedem Push auf `ios-app` baut GitHub die App, testet sie und macht Bildschirmfotos (`.github/workflows/ios.yml`).

Nicht enthalten: die Rasterkarte von open flightmaps.
