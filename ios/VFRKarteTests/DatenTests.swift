import XCTest
@testable import VFRKarte

/// Prüft die eingebauten Daten gegen feste, aus der Web-App bekannte Werte
final class DatenTests: XCTestCase {
    static let b = try! Bestand(Datenquelle.wechselnd.map(Datenquelle.buendel) + Datenquelle.fest.map(Datenquelle.buendel), jetzt: ISO8601DateFormatter().date(from: "2027-01-01T12:00:00Z")!)

    func testAnzahl() {
        let b = Self.b
        print("ANZAHL luft \(b.luft.count) dfs \(b.luft.filter { $0.land == nil }.count) punkte \(b.punkte.count) hindernisse \(b.hindernisse.alle.count) leitungen \(b.hindernisse.leitungen.count) plaetze \(b.plaetze.count) dfs \(b.plaetze.filter { !$0.ausland }.count) strecken \(b.strecken.count) orte \(b.orte.count) gruppen10 \(b.hindernisse.gruppen(10).count)")
        let soll = try! JSONSerialization.jsonObject(with: Data(contentsOf: Bundle(for: Self.self).url(forResource: "soll", withExtension: "json")!)) as! [String: Int]
        XCTAssertEqual(["luft": b.luft.count, "punkte": b.punkte.count, "hindernisse": b.hindernisse.alle.count, "leitungen": b.hindernisse.leitungen.count, "plaetze": b.plaetze.count, "strecken": b.strecken.count, "gruppen10": b.hindernisse.gruppen(10).count, "felder": b.felder.count, "feldSumme": b.felder.reduce(0) { $0 + $1.hundert }, "ganz": b.felder.filter(\.ganz).count], soll)
    }
    func testPakete() {
        XCTAssertEqual(Kartenpakete.osm.anzahl, 16599); XCTAssertEqual(Kartenpakete.satellit.anzahl, 13435)
        XCTAssertNotNil(OSMKachel.hol(12, 2127, 1372)); XCTAssertNotNil(Kartenpakete.satellit.lies(12, 2127, 1372)?.bild)
        let h = Gelaende.hoehe(Geo.welt(51.0114, 7.0092)) ?? -1; XCTAssertTrue((35...75).contains(h), "Leverkusen \(h) m")
        XCTAssertGreaterThan(Gelaende.hoehe(Geo.welt(47.4211, 10.9853)) ?? 0, 2800)
    }
    func testLeverkusen() {
        let p = Self.b.plaetze.first { $0.icao == "EDKL" }!
        XCTAssertEqual(p.name, "LEVERKUSEN"); XCTAssertFalse(p.funk.isEmpty); XCTAssertGreaterThan(p.lda, 500)
        XCTAssertFalse(Self.b.luft.filter { $0.enthaelt(p.ort) }.isEmpty)
    }
    func testKurs() {
        let b = Geo.bein(.init(latitude: 51, longitude: 7), .init(latitude: 52, longitude: 7)); XCTAssertEqual(b.nm, 60, accuracy: 0.1); XCTAssertEqual(b.kurs, 0, accuracy: 0.01)
    }
    func testGebiet() throws {
        let k = try Luftbildspeicher.kacheln(Gebiet(name: "", punkte: [[51.0114, 7.0092]], radius: 2)), f = try Luftbildspeicher.kacheln(Gebiet(name: "", flaeche: [[51, 7], [51, 7.05], [51.03, 7.05], [51.03, 7]]))
        let soll = try JSONSerialization.jsonObject(with: Data(contentsOf: Bundle(for: Self.self).url(forResource: "gebiet", withExtension: "json")!)) as! [String: Int]
        XCTAssertEqual(["umkreis": k.count, "flaeche": f.count], soll)
    }
}
