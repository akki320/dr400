import CoreLocation
import SwiftUI

/// Alles, was die Oberfläche und die Karte gemeinsam wissen
@MainActor
final class Zustand: ObservableObject {
    @Published var bestand: Bestand?
    @Published var ladefehler: String?
    @Published var hinweis: String?
    @Published var aktualisiert = false
    @Published var angaben: [Angabe] = []
    @Published var ebenenOffen = false
    @Published var blattOffen = false
    @Published var sucheOffen = false
    @Published var suchtext = ""

    // Ebenen, bleiben gespeichert
    @Published var sat = UserDefaults.standard.string(forKey: "grund") == "sat" { didSet { UserDefaults.standard.set(sat ? "sat" : "osm", forKey: "grund"); karte?.neu() } }
    @Published var relief = gemerkt("relief") { didSet { merke("relief", relief) } }
    @Published var dfs = gemerkt("dfs") { didSet { merke("dfs", dfs) } }
    @Published var vfr = gemerkt("vfr") { didSet { merke("vfr", vfr) } }
    @Published var platz = gemerkt("plaetze") { didSet { merke("plaetze", platz) } }
    @Published var hind = gemerkt("hindernisse") { didSet { merke("hindernisse", hind) } }
    private static func gemerkt(_ k: String) -> Bool { UserDefaults.standard.object(forKey: k) == nil || UserDefaults.standard.bool(forKey: k) }
    private func merke(_ k: String, _ w: Bool) { UserDefaults.standard.set(w, forKey: k); karte?.neu() }

    // GPS
    let standort = Standort()
    @Published var gpsAn = false { didSet { UIApplication.shared.isIdleTimerDisabled = gpsAn || luftbilder.laeuft } }
    @Published var folgt = false
    private var ersteLage = false

    // Messen und Zeichnen
    @Published var misst = false
    @Published var messpunkte: [CLLocationCoordinate2D] = [] { didSet { UserDefaults.standard.set(messpunkte.map { [$0.latitude, $0.longitude] }, forKey: "mess"); karte?.zeigerNeu() } }
    @Published var zeichnet = false { didSet { karte?.zeigerNeu() } }
    @Published var umriss: [CLLocationCoordinate2D] = []

    var marke: CLLocationCoordinate2D?, markeGross = false
    let luftbilder = Luftbildspeicher()
    weak var karte: Kartenansicht?

    var ansicht: (Double, Double, Double) {
        get { let q = (UserDefaults.standard.string(forKey: "ansicht") ?? "").split(separator: ",").compactMap { Double($0) }; return q.count == 3 ? (q[0], q[1], q[2]) : (51.2, 10.3, 6) }
        set { UserDefaults.standard.set("\(newValue.0),\(newValue.1),\(newValue.2)", forKey: "ansicht") }
    }

    init() {
        messpunkte = (UserDefaults.standard.array(forKey: "mess") as? [[Double]] ?? []).filter { $0.count == 2 }.map { .init(latitude: $0[0], longitude: $0[1]) }
        standort.neu = { [weak self] in self?.lage($0) }
        standort.verboten = { [weak self] in self?.gpsAn = false; self?.folgt = false; self?.melde("Der Zugriff auf den Standort ist nicht erlaubt. Bitte in den Einstellungen freigeben.") }
        luftbilder.geaendert = { [weak self] in self?.karte?.luftbilderNeu() }
        luftbilder.wach = { [weak self] in guard let self else { return }; UIApplication.shared.isIdleTimerDisabled = self.gpsAn || self.luftbilder.laeuft }
    }

    func laden() async {
        guard bestand == nil else { return }
        #if DEBUG
        let beginn = Date.now
        #endif
        do {
            let b = try await Task.detached(priority: .userInitiated) {
                async let o = Kartenpakete.osm.anzahl, g = Kartenpakete.gelaende.anzahl, s = Kartenpakete.satellit.anzahl
                let b = try Datenquelle.laden(); _ = b.felder; _ = await (o, g, s); return b
            }.value
            bestand = b; karte?.neu()
        } catch { ladefehler = error.localizedDescription }
        #if DEBUG
        protokoll("ZEIT Laden: \(Int(Date.now.timeIntervalSince(beginn) * 1000)) ms")
        await vorfuehren()
        #endif
    }
    func aktualisieren() async {
        aktualisiert = true; defer { aktualisiert = false }
        do {
            let b = try await Task.detached { let b = try await Datenquelle.aktualisieren(); _ = b.felder; return b }.value
            guard let alt = bestand else { return }
            if b.istNeuer(als: alt) { bestand = b; karte?.neu(); melde("Die Daten sind jetzt auf dem Stand AIRAC \(b.airac).") } else { melde("Die Daten sind schon auf dem neuesten Stand.") }
        } catch { melde(error.localizedDescription) }
    }

    private var hinweisNr = 0
    func melde(_ t: String) { hinweis = t; hinweisNr += 1; let n = hinweisNr; Task { try? await Task.sleep(for: .seconds(5)); if n == hinweisNr { hinweis = nil } } }

    // MARK: GPS

    /// Erster Tipp: an und folgen. Nach dem Verschieben: wieder zentrieren. Tipp beim Folgen: aus
    func gpsTaste() {
        if !gpsAn { gpsAn = true; folgt = true; ersteLage = true; standort.start() } else if folgt { gpsAn = false; folgt = false; standort.stopp() } else { folgt = true; if let o = standort.ort { karte?.zentrieren(o.coordinate) } }
        karte?.zeigerNeu()
    }
    private func lage(_ o: CLLocation) {
        if folgt { if ersteLage { karte?.zeige(o.coordinate, zoom: max(karte?.zoom ?? 10, 10)); ersteLage = false } else { karte?.zentrieren(o.coordinate) } }
        karte?.zeigerNeu()
    }

    // MARK: Suche

    func treffer(_ text: String, _ n: Int = 12) -> [Suchplatz] {
        let q = Suchplatz.glatt(text.trimmingCharacters(in: .whitespaces)); guard q.count > 1, let b = bestand else { return [] }
        return Array(b.suche.filter { $0.text.contains(q) }.sorted { ($0.text.hasPrefix(q) ? 0 : 1, $0.name) < ($1.text.hasPrefix(q) ? 0 : 1, $1.name) }.prefix(n))
    }
    func hin(_ p: Suchplatz) {
        suchtext = p.titel; sucheOffen = false; folgt = false; angaben = []
        let k = Geo.koordinate(p.ort); marke = k; markeGross = true; karte?.zeige(k, zoom: sat ? 14 : 12)
        Task { try? await Task.sleep(for: .seconds(8)); if markeGross { marke = nil; markeGross = false; karte?.zeigerNeu() } }
    }
    func angabenZu() { angaben = []; if !markeGross { marke = nil }; karte?.zeigerNeu() }

    #if DEBUG
    /// Für die Bildschirmfotos im Simulator: -vorfuehren tipp | gps | messen | blatt | ebenen | suche
    private func vorfuehren() async {
        guard let w = UserDefaults.standard.string(forKey: "vorfuehren") else { return }
        try? await Task.sleep(for: .seconds(3)); guard let k = karte else { return }
        switch w {
        case "tipp": k.tipp(CGPoint(x: k.bounds.midX, y: k.bounds.midY))
        case "gps": gpsTaste()
        case "messen": misst = true; messpunkte = [.init(latitude: 51.0114, longitude: 7.0092), .init(latitude: 51.2, longitude: 7.15), .init(latitude: 51.37, longitude: 6.83)]
        case "blatt": blattOffen = true
        case "ebenen": ebenenOffen = true
        case "suche": suchtext = "leverk"; sucheOffen = true
        case "luftbild": await luftbilder.pruefen(.init(name: "EDKL Test, 1 km Umkreis", punkte: [[51.0114, 7.0092]], radius: 1)); protokoll("LUFTBILD geprüft \(String(describing: luftbilder.probe?.mb)) \(luftbilder.fehler ?? "")"); if let g = luftbilder.probe?.gebiet { await luftbilder.laden(g) }; let g = luftbilder.liste.last, k = g.flatMap { try? Luftbildspeicher.kacheln($0) } ?? []; protokoll("LUFTBILD fertig \(g?.fertig ?? false) \(g?.mb ?? 0) MB, lesbar \(k.filter { Luftbildspeicher.lies($0.z, $0.x, $0.y)?.bild != nil }.count) von \(k.count) \(luftbilder.fehler ?? "")")
        case "daten": await aktualisieren(); protokoll("DATEN \(hinweis ?? "")")
        default: break
        }
    }
    #endif
}

@MainActor
final class Standort: NSObject, ObservableObject, CLLocationManagerDelegate {
    private let m = CLLocationManager()
    @Published private(set) var ort: CLLocation?
    @Published private(set) var veraltet = false
    var neu: (CLLocation) -> Void = { _ in }, verboten: () -> Void = {}
    private var uhr: Timer?

    override init() { super.init(); m.delegate = self; m.desiredAccuracy = kCLLocationAccuracyBestForNavigation; m.activityType = .airborne; m.pausesLocationUpdatesAutomatically = false }

    /// Kurs über Grund, nur in Bewegung
    var track: Double? { ort.flatMap { $0.speed > 1.5 && $0.course >= 0 ? $0.course : nil } }

    func start() {
        ort = nil; veraltet = false
        if m.authorizationStatus == .notDetermined { m.requestWhenInUseAuthorization() } else { m.startUpdatingLocation() }
        uhr = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in Task { @MainActor in guard let self, let o = self.ort else { return }; let v = Date.now.timeIntervalSince(o.timestamp) > 15; if v || v != self.veraltet { self.veraltet = v; self.neu(o) } } }
    }
    func stopp() { m.stopUpdatingLocation(); uhr?.invalidate(); uhr = nil; ort = nil }

    nonisolated func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        let s = m.authorizationStatus
        Task { @MainActor in
            guard self.uhr != nil else { return }
            if s == .denied || s == .restricted { self.stopp(); self.verboten() } else if s != .notDetermined { self.m.startUpdatingLocation() }
        }
    }
    nonisolated func locationManager(_ m: CLLocationManager, didUpdateLocations l: [CLLocation]) {
        guard let o = l.last, o.horizontalAccuracy >= 0 else { return }
        Task { @MainActor in guard self.uhr != nil else { return }; self.ort = o; self.veraltet = Date.now.timeIntervalSince(o.timestamp) > 15; self.neu(o) }
    }
    nonisolated func locationManager(_ m: CLLocationManager, didFailWithError e: Error) {}
}
