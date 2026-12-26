# Changelog – Flugplanungs-Dashboard D-EFMD (DR 400/180)

## Datenstand
- Leermasse 635,85 kg, Hebelarm 0,316 m, Moment 201,053 mkg – Rüstbericht Porta Air Service vom 20.10.2021 (Auftrag 41961), eingetragen im FHB S. 4.1 am 10.09.2026
- Basis-Wägung: Wägebericht vom 24.04.2020 (638,9 kg)
- Flughandbuch DR 400/180, Ausgaben Nr. 1 (10.05.1972) bis Nr. 8 (28.06.1977); Seite 5.3 (Steigleistung) fehlt im Scan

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
