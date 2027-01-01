import Compression
import MapKit
import UIKit

/// Scharfe Luftbilder (Stufen 11 bis 17). Gespeicherte Gebiete gehen vor, sonst mit Internet von tiles.versatiles.org.
/// Regeln: https://versatiles.org/terms/ – nichts auf Vorrat laden, bei Status 429 warten.
final class Luftbildebene: MKTileOverlay {
    private static let web = "https://tiles.versatiles.org/tiles/satellite-raster/"
    private static let netz: URLSession = { let c = URLSessionConfiguration.default; c.timeoutIntervalForRequest = 12; c.waitsForConnectivity = false; c.httpMaximumConnectionsPerHost = 6; return URLSession(configuration: c) }()
    private static let sperre = NSLock()
    private static var ruheBis = Date.distantPast
    private static var ruht: Bool { sperre.withLock { Date.now < ruheBis } }

    init() { super.init(urlTemplate: nil); minimumZ = 11; maximumZ = 19; canReplaceMapContent = false; tileSize = CGSize(width: 256, height: 256) }

    override func loadTile(at p: MKTileOverlayPath) async throws -> Data {
        var online = true
        for d in 0..<8 where p.z - d >= 11 {
            if p.z - d > 17 { continue }
            let n = 1 << d, z = p.z - d, x = p.x / n, y = p.y / n
            if let b = Luftbildspeicher.lies(z, x, y) { return try Self.teil(b, n, p) }
            guard online, d < 5, !Self.ruht, let u = URL(string: "\(Self.web)\(z)/\(x)/\(y)") else { continue }
            guard let (b, r) = try? await Self.netz.data(from: u), let h = r as? HTTPURLResponse else { try Task.checkCancellation(); online = false; continue }
            if h.statusCode == 200 { return try Self.teil(b, n, p) }
            if h.statusCode == 429 || h.statusCode == 503 { let s = min(300, max(5, Double(h.value(forHTTPHeaderField: "Retry-After") ?? "") ?? 30)); Self.sperre.withLock { Self.ruheBis = .now + s } }
        }
        throw URLError(.fileDoesNotExist)
    }
    /// Ausschnitt einer gröberen Kachel, vergrößert
    private static func teil(_ d: Data, _ n: Int, _ p: MKTileOverlayPath) throws -> Data {
        guard n > 1 else { return d }
        guard let b = d.bild else { throw URLError(.cannotDecodeContentData) }
        let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true
        return UIGraphicsImageRenderer(size: CGSize(width: 512, height: 512), format: f).jpegData(withCompressionQuality: 0.85) { c in
            c.cgContext.interpolationQuality = .high
            UIImage(cgImage: b).draw(in: CGRect(x: -(p.x % n) * 512, y: -(p.y % n) * 512, width: 512 * n, height: 512 * n))
        }
    }
}

struct Gebiet: Codable, Identifiable, Equatable {
    var id = UUID()
    var name: String
    /// Punkt oder Strecke mit Umkreis in km …
    var punkte: [[Double]] = []
    var radius = 0.0
    /// … oder ein Umriss
    var flaeche: [[Double]] = []
    var mb = 0.0, fertig = false
}

/// Kachel als eine Zahl
struct KachelNr: Hashable { let z, x, y: Int }

/// Speichert gewählte Gebiete in höchster Auflösung. Gelesen werden nur die nötigen Teile der Containerdatei auf download.versatiles.org,
/// wie es die Nutzungsregeln für größere Mengen vorsehen. Aufbau: https://github.com/versatiles-org/versatiles-spec (v02)
@MainActor
final class Luftbildspeicher: ObservableObject {
    struct Probe { var gebiet: Gebiet; var mb: Double? }
    @Published private(set) var liste: [Gebiet] = []
    @Published var probe: Probe?
    @Published private(set) var jetzt: UUID?
    @Published private(set) var stand: (Double, Double) = (0, 0)
    @Published private(set) var fehler: String?
    private var auftrag: Task<Void, Never>?
    var laeuft: Bool { jetzt != nil }
    var geaendert: () -> Void = {}, wach: () -> Void = {}

    nonisolated static let ordner = URL.applicationSupportDirectory.appending(path: "luftbild", directoryHint: .isDirectory)
    nonisolated private static var verzeichnis: URL { ordner.appending(path: "gebiete.json") }
    nonisolated private static func datei(_ k: KachelNr) -> URL { ordner.appending(path: "\(k.z)/\(k.x)/\(k.y)") }
    nonisolated static func lies(_ z: Int, _ x: Int, _ y: Int) -> Data? { try? Data(contentsOf: datei(.init(z: z, x: x, y: y))) }

    init() { if let d = try? Data(contentsOf: Self.verzeichnis) { liste = (try? JSONDecoder().decode([Gebiet].self, from: d)) ?? [] } }
    private func merken() {
        try? FileManager.default.createDirectory(at: Self.ordner, withIntermediateDirectories: true)
        var u = Self.ordner, w = URLResourceValues(); w.isExcludedFromBackup = true; try? u.setResourceValues(w)
        try? JSONEncoder().encode(liste).write(to: Self.verzeichnis, options: .atomic)
    }

    func verwerfen() { probe = nil; fehler = nil }

    func pruefen(_ g: Gebiet) async {
        probe = Probe(gebiet: g); fehler = nil
        do {
            let (mb, leer) = try await Task.detached {
                let M = try Self.kacheln(g), L = try await Self.orte(M)
                return (L.filter { !FileManager.default.fileExists(atPath: Self.datei($0.k).path) }.reduce(0) { $0 + Double($1.l) } / 1e6, L.isEmpty)
            }.value
            guard probe?.gebiet.id == g.id else { return }
            if leer { throw Datenquelle.Fehler(text: "Für dieses Gebiet gibt es keine scharfen Luftbilder.") }
            probe?.mb = mb
            if let frei = try? URL.homeDirectory.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage, Double(frei) < mb * 1.2e6 { fehler = "Dafür ist auf dem Gerät zu wenig Platz frei." }
        } catch { if probe?.gebiet.id == g.id { probe = nil; fehler = error.localizedDescription } }
    }
    func starten(_ g: Gebiet) { guard !laeuft else { return }; auftrag = Task { await laden(g) } }
    func anhalten() { auftrag?.cancel() }

    func laden(_ g: Gebiet) async {
        guard !laeuft else { return }
        jetzt = g.id; fehler = nil; probe = nil; stand = (0, 0); wach()
        if !liste.contains(where: { $0.id == g.id }) { liste.append(g); merken() }
        do {
            let L = try await Task.detached { try await Self.orte(Self.kacheln(g)) }.value, ganz = L.reduce(0) { $0 + Double($1.l) } / 1e6
            if let i = liste.firstIndex(where: { $0.id == g.id }) { liste[i].mb = ganz; merken() }
            let rest = L.filter { !FileManager.default.fileExists(atPath: Self.datei($0.k).path) }
            var mb = ganz - rest.reduce(0) { $0 + Double($1.l) } / 1e6; stand = (mb, ganz)
            let P = Self.abrufe(rest), etag = try await Container.gemeinsam.etag()
            try await withThrowingTaskGroup(of: Double.self) { gr in
                var i = 0
                func naechster() { if i < P.count { let p = P[i]; i += 1; gr.addTask { try await Self.hole(p, etag) } } }
                for _ in 0..<4 { naechster() }
                for try await n in gr { mb += n; stand = (mb, ganz); naechster() }
            }
            try Task.checkCancellation()
            if let i = liste.firstIndex(where: { $0.id == g.id }) { liste[i].fertig = true; merken() }
            geaendert()
        } catch { if !Task.isCancelled { fehler = error.localizedDescription + " Geladenes bleibt erhalten." } }
        jetzt = nil; wach()
    }
    func loeschen(_ g: Gebiet) async {
        guard !laeuft else { return }
        liste.removeAll { $0.id == g.id }; merken(); let rest = liste
        await Task.detached {
            var M = (try? Self.kacheln(g)) ?? []; for h in rest { M.subtract((try? Self.kacheln(h)) ?? []) }
            for k in M { try? FileManager.default.removeItem(at: Self.datei(k)) }
        }.value
        geaendert()
    }

    // MARK: Kacheln eines Gebiets

    nonisolated static let hoechstens = 120_000, grenzeKm2 = 3500.0

    nonisolated static func km2(_ F: [[Double]]) -> Double {
        guard let o = F.first, F.count > 2 else { return 0 }; var s = 0.0
        for i in F.indices { let p = F[i], q = F[(i + 1) % F.count]; s += (p[1] - o[1]) * (q[0] - o[0]) - (q[1] - o[1]) * (p[0] - o[0]) }
        return abs(s) / 2 * 111.2 * 111.2 * cos(o[0] * .pi / 180)
    }
    nonisolated static func kacheln(_ g: Gebiet) throws -> Set<KachelNr> {
        var M = Set<KachelNr>(); let zuGross = Datenquelle.Fehler(text: "Das Gebiet ist zu groß.")
        for z in 11...17 {
            let n = pow(2, Double(z)); func w(_ p: [Double]) -> CGPoint { let q = Geo.welt(p[0], p[1]); return CGPoint(x: q.x / 256 * n, y: q.y / 256 * n) }
            if !g.flaeche.isEmpty { // jede Kachel, die der Umriss berührt, und alles darin. Doppelt umfahrene Stellen zählen mit
                let F = g.flaeche.map(w); var Q: [Int: [(Double, Int)]] = [:]
                for (i, a) in F.enumerated() {
                    let b = F[(i + 1) % F.count], dx = b.x - a.x, dy = b.y - a.y; var T = [0.0, 1]
                    for (u, v, d) in [(a.x, b.x, dx), (a.y, b.y, dy)] where d != 0 { T += stride(from: ceil(min(u, v)), through: max(u, v), by: 1).map { ($0 - u) / d } }
                    T.sort(); for j in 1..<T.count { let t = (T[j] + T[j - 1]) / 2; M.insert(.init(z: z, x: Int(a.x + dx * t), y: Int(a.y + dy * t))) }
                    if dy != 0 { for y in stride(from: ceil(min(a.y, b.y) - 0.5), to: max(a.y, b.y) - 0.5, by: 1) { Q[Int(y), default: []].append((a.x + dx * (y + 0.5 - a.y) / dy, dy > 0 ? 1 : -1)) } }
                    if M.count > hoechstens * 3 / 2 { throw zuGross }
                }
                for (y, K) in Q {
                    let K = K.sorted { $0.0 < $1.0 }; var s = 0
                    for j in 0..<max(0, K.count - 1) { s += K[j].1; if s != 0 { for x in stride(from: ceil(K[j].0 - 0.5), to: K[j + 1].0 - 0.5, by: 1) { M.insert(.init(z: z, x: Int(x), y: y)) } } }
                    if M.count > hoechstens * 3 / 2 { throw zuGross }
                }
                continue
            }
            for i in 0..<max(1, g.punkte.count - 1) {
                let p = g.punkte[i], q = g.punkte.count > 1 ? g.punkte[i + 1] : p, r = g.radius * n / (40075.017 * cos(max(abs(p[0]), abs(q[0])) * .pi / 180)), A = w(p), B = w(q), dx = B.x - A.x, dy = B.y - A.y, l = dx * dx + dy * dy, R = pow(r + 0.71, 2)
                let teile = max(1, ceil(sqrt(l) / (2 * r + 8))) // lange Abschnitte in Stücken, sonst wird das umschließende Rechteck zu groß
                for t in 0..<Int(teile) {
                    let u = Double(t) / teile, v = Double(t + 1) / teile, x0 = min(A.x + dx * u, A.x + dx * v) - r, x1 = max(A.x + dx * u, A.x + dx * v) + r, y0 = min(A.y + dy * u, A.y + dy * v) - r, y1 = max(A.y + dy * u, A.y + dy * v) + r
                    if (x1 - x0) * (y1 - y0) > Double(hoechstens) * 40 { throw zuGross }
                    for x in Int(x0)...Int(x1) { for y in Int(y0)...Int(y1) {
                        let mx = Double(x) + 0.5 - A.x, my = Double(y) + 0.5 - A.y, s = l > 0 ? min(1, max(0, (mx * dx + my * dy) / l)) : 0
                        if pow(mx - dx * s, 2) + pow(my - dy * s, 2) <= R { M.insert(.init(z: z, x: x, y: y)) }
                    } }
                    if M.count > hoechstens * 3 / 2 { throw zuGross }
                }
            }
        }
        return M
    }

    // MARK: Containerdatei

    struct Stelle: Sendable { let k: KachelNr, o, l: Int }
    struct Abruf: Sendable { var o, l: Int; var t: [Stelle] }

    nonisolated private static func orte(_ M: Set<KachelNr>) async throws -> [Stelle] { try await Container.gemeinsam.orte(M) }
    /// Benachbarte Kacheln in einem Abruf
    nonisolated private static func abrufe(_ R: [Stelle]) -> [Abruf] {
        var P: [Abruf] = []
        for e in R { if let p = P.last, e.o - (p.o + p.l) < 100_000, e.o + e.l - p.o < 4_000_000 { P[P.count - 1].l = max(p.l, e.o + e.l - p.o); P[P.count - 1].t.append(e) } else { P.append(Abruf(o: e.o, l: e.l, t: [e])) } }
        return P
    }
    nonisolated private static func hole(_ p: Abruf, _ etag: String?) async throws -> Double {
        let b = try await Container.lies(p.o, p.l, etag).0
        for e in p.t {
            let u = datei(e.k); try FileManager.default.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
            try b.subdata(in: e.o - p.o..<e.o - p.o + e.l).write(to: u, options: .atomic)
        }
        return p.t.reduce(0) { $0 + Double($1.l) } / 1e6
    }
}

private actor Container {
    static let gemeinsam = Container()
    private static let quelle = URL(string: "https://download.versatiles.org/satellite-raster/satellite-raster.versatiles")!
    private static let netz: URLSession = { let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = 30; return URLSession(configuration: c) }()
    private struct Block { let c0, r0, c1, r1, o, l, i: Int }
    private struct Kopf { let etag: String?, bloecke: [KachelNr: Block], zeit: Date }
    private var kopf: Kopf?, verzeichnisse: [KachelNr: Data] = [:]

    static func lies(_ o: Int, _ l: Int, _ etag: String?) async throws -> (Data, String?) {
        var r = URLRequest(url: quelle); r.setValue("bytes=\(o)-\(o + l - 1)", forHTTPHeaderField: "Range"); r.cachePolicy = .reloadIgnoringLocalCacheData
        for t in 0..<5 {
            var warte = 0.8 * pow(2, Double(t)), antwort = false
            if let (d, a) = try? await netz.data(for: r), let h = a as? HTTPURLResponse {
                antwort = true
                if h.statusCode == 206, d.count == l {
                    let e = h.value(forHTTPHeaderField: "Etag"); if let etag, let e, e != etag { await gemeinsam.vergessen(); throw Datenquelle.Fehler(text: "Die Quelle wurde gerade erneuert. Bitte noch einmal laden.") }
                    return (d, e)
                }
                if h.statusCode == 429 { warte = max(warte, min(60, Double(h.value(forHTTPHeaderField: "Retry-After") ?? "") ?? 15)) }
            }
            try Task.checkCancellation()
            if t == 4 { throw Datenquelle.Fehler(text: antwort ? "Der Server für die Luftbilder antwortet nicht richtig." : "Die Verbindung ist unterbrochen.") }
            try await Task.sleep(for: .seconds(warte))
        }
        throw CancellationError()
    }
    private func vergessen() { kopf = nil; verzeichnisse = [:] }
    func etag() async throws -> String? { try await lesen().etag }

    private func lesen() async throws -> Kopf {
        if let k = kopf, Date.now.timeIntervalSince(k.zeit) < 3600 { return k }
        let (a, e) = try await Self.lies(0, 66, nil)
        guard a.prefix(14) == Data("versatiles_v02".utf8) else { throw Datenquelle.Fehler(text: "Die Quelle der Luftbilder hat ein neues Format.") }
        let d = try Self.brotli(try await Self.lies(a.zahl(50, 8), a.zahl(58, 8), e).0); var B: [KachelNr: Block] = [:]
        for i in stride(from: 0, through: d.count - 33, by: 33) {
            B[.init(z: d.zahl(i, 1), x: d.zahl(i + 1, 4), y: d.zahl(i + 5, 4))] = Block(c0: d.zahl(i + 9, 1), r0: d.zahl(i + 10, 1), c1: d.zahl(i + 11, 1), r1: d.zahl(i + 12, 1), o: d.zahl(i + 13, 8), l: d.zahl(i + 21, 8), i: d.zahl(i + 29, 4))
        }
        let k = Kopf(etag: e, bloecke: B, zeit: .now); kopf = k; verzeichnisse = [:]; return k
    }
    /// Lage und Länge der Kacheln in der Datei, geordnet
    func orte(_ M: Set<KachelNr>) async throws -> [Luftbildspeicher.Stelle] {
        let k = try await lesen(); var L: [Luftbildspeicher.Stelle] = []
        for (b, T) in Dictionary(grouping: M, by: { KachelNr(z: $0.z, x: $0.x >> 8, y: $0.y >> 8) }) {
            guard let q = k.bloecke[b] else { continue }
            let d: Data
            if let v = verzeichnisse[b] { d = v } else { d = try Self.brotli(try await Self.lies(q.o + q.l, q.i, k.etag).0); verzeichnisse[b] = d }
            for t in T {
                let x = t.x & 255, y = t.y & 255; if x < q.c0 || x > q.c1 || y < q.r0 || y > q.r1 { continue }
                let j = ((y - q.r0) * (q.c1 - q.c0 + 1) + x - q.c0) * 12; guard j + 12 <= d.count else { continue }
                let l = d.zahl(j + 8, 4); if l > 0 { L.append(.init(k: t, o: d.zahl(j, 8) + q.o, l: l)) }
            }
        }
        return L.sorted { $0.o < $1.o }
    }
    private static func brotli(_ d: Data) throws -> Data {
        var n = max(65536, d.count * 8)
        while n < 1 << 28 {
            var aus = Data(count: n)
            let l = aus.withUnsafeMutableBytes { a in d.withUnsafeBytes { e in compression_decode_buffer(a.bindMemory(to: UInt8.self).baseAddress!, n, e.bindMemory(to: UInt8.self).baseAddress!, d.count, nil, COMPRESSION_BROTLI) } }
            if l > 0, l < n { return aus.prefix(l) }
            if l == 0 { break }
            n *= 4
        }
        throw Datenquelle.Fehler(text: "Das Verzeichnis der Luftbilder ist nicht lesbar.")
    }
}

private extension Data {
    /// Ganze Zahl, big endian
    func zahl(_ o: Int, _ n: Int) -> Int { self[startIndex + o..<startIndex + o + n].reduce(0) { $0 << 8 | Int($1) } }
}
