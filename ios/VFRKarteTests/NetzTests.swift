import MapKit
import XCTest
@testable import VFRKarte

/// Prüft die zwei Stellen, die Internet brauchen: Luftbilder laden und Daten aktualisieren
@MainActor
final class NetzTests: XCTestCase {
    func testLuftbild() async throws {
        let s = Luftbildspeicher(), g = Gebiet(name: "Test", punkte: [[51.0114, 7.0092]], radius: 1)
        await s.pruefen(g); XCTAssertNil(s.fehler); XCTAssertGreaterThan(s.probe?.mb ?? 0, 0.5)
        await s.laden(g); XCTAssertNil(s.fehler)
        let k = try Luftbildspeicher.kacheln(g), da = k.filter { Luftbildspeicher.lies($0.z, $0.x, $0.y)?.bild != nil }
        print("ANZAHL Luftbild \(s.liste.last?.mb ?? 0) MB, lesbar \(da.count) von \(k.count)")
        XCTAssertEqual(s.liste.last?.fertig, true); XCTAssertEqual(da.count, k.count)
        // Die Karte nimmt die gespeicherte Kachel und vergrößert sie auf der nächsten Stufe
        let m = try XCTUnwrap(k.first { $0.z == 17 }), t = try await Luftbildebene().loadTile(at: MKTileOverlayPath(x: m.x, y: m.y, z: 17, contentScaleFactor: 2))
        XCTAssertEqual(t, Luftbildspeicher.lies(17, m.x, m.y))
        let gross = try await Luftbildebene().loadTile(at: MKTileOverlayPath(x: m.x * 2, y: m.y * 2, z: 18, contentScaleFactor: 2)); XCTAssertEqual(gross.bild?.width, 512)
        await s.loeschen(s.liste.last!); XCTAssertNil(Luftbildspeicher.lies(17, m.x, m.y)); XCTAssertFalse(s.liste.contains { $0.id == g.id })
    }
    func testAktualisieren() async throws {
        let b = try await Datenquelle.aktualisieren(); XCTAssertGreaterThan(b.luft.count, 300)
        let t = Date.now; _ = try Datenquelle.laden(); print("ANZAHL Ladezeit beider Stände \(Int(Date.now.timeIntervalSince(t) * 1000)) ms")
        try FileManager.default.removeItem(at: Datenquelle.ordner)
    }
}
