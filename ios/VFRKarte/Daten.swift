import Foundation
import JavaScriptCore

/// Liest die Datendateien der Web-App (karte/*daten.js). Beide Apps nutzen dieselben Dateien,
/// deshalb genügt es, sie alle 28 Tage einmal neu zu bauen.
enum Datenquelle {
    static let wechselnd = ["hindernisdaten.js", "luftraumdaten.js", "ofmdaten.js", "platzdaten.js"]
    static let fest = ["plaetze.js", "orte.js", "gelaendedaten.js"]
    static let web = URL(string: "https://akki320.github.io/dr400/karte/")!
    static let ordner = URL.applicationSupportDirectory.appending(path: "daten", directoryHint: .isDirectory)

    struct Fehler: LocalizedError { let text: String; var errorDescription: String? { text } }

    static func buendel(_ n: String) -> URL { Bundle.main.bundleURL.appending(path: n) }

    /// Heruntergeladene Daten gelten nur, wenn sie lesbar und neuer als die eingebauten sind
    static func laden() throws -> Bestand {
        let fest = try Bestand(wechselnd.map(buendel) + self.fest.map(buendel))
        let geladen = wechselnd.map { ordner.appending(path: $0) }
        guard geladen.allSatisfy({ FileManager.default.fileExists(atPath: $0.path) }),
              let neu = try? Bestand(geladen + self.fest.map(buendel)), neu.istNeuer(als: fest) else { return fest }
        return neu
    }

    /// Holt den Stand von der Web-App. Erst wenn alle Dateien lesbar sind, ersetzen sie die alten.
    static func aktualisieren() async throws -> Bestand {
        let fm = FileManager.default, neu = URL.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try fm.createDirectory(at: neu, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: neu) }
        let s = URLSession(configuration: .ephemeral)
        for n in wechselnd {
            let d: Data, r: URLResponse
            do { (d, r) = try await s.data(from: web.appending(path: n)) } catch { throw Fehler(text: "Keine Verbindung. Die vorhandenen Daten bleiben in Gebrauch.") }
            guard (r as? HTTPURLResponse)?.statusCode == 200 else { throw Fehler(text: "Die Daten sind gerade nicht erreichbar.") }
            try d.write(to: neu.appending(path: n))
        }
        let b: Bestand
        do { b = try Bestand(wechselnd.map { neu.appending(path: $0) } + fest.map(buendel)) } catch { throw Fehler(text: "Die geladenen Daten sind nicht lesbar. Die vorhandenen bleiben in Gebrauch.") }
        try? fm.removeItem(at: ordner)
        try fm.createDirectory(at: ordner.deletingLastPathComponent(), withIntermediateDirectories: true)
        try fm.moveItem(at: neu, to: ordner)
        return b
    }
}

// MARK: - Rohdaten

struct RohLuft: Decodable {
    var k: String, m: Int
    var i, n, o, u, c, t, h, y, q, a, ty, ch, nt, g: String?
    var p: [Double]?
    var f: [[String]]?
}
struct RohStrecke: Decodable { var r: String, m: Int, g: String; var a, n, o, u: String? }
struct RohPlatz: Decodable {
    struct Funk: Decodable { var r: Double; var v: String; var c: String? }
    struct Richtung: Decodable { var d: String; var tora, lda: Double? }
    struct Bahn: Decodable { var d: String; var l, w: Double?; var s: String?; var r: [Richtung] }
    var i, n: String, p: [Double], h: Double?, a, q: String?, mil, ppr: Bool, f: [Funk], b: [Bahn], m: Int
}
private struct RohAlles: Decodable {
    var standH, standL, standO, standP: [String]
    var hind: String, luft, nachbar: [RohLuft], strecken: [RohStrecke], platz, ofmPlatz: [RohPlatz]
    var plaetze, orte: String, feld: [String: Double]
}

/// Alle Daten eines Standes, unveränderlich. Wird von mehreren Threads gelesen.
final class Bestand: @unchecked Sendable {
    let standH, standL, standO, standP: [Date]
    let strecken: [Strecke]
    let luft: [Luftraum]
    let punkte: [Luftraum]
    let hindernisse: Hindernisse
    let plaetze: [Flugplatz]
    let suche: [Suchplatz]
    let orte: [Ort]
    let feldGelaende: [String: Double]
    private(set) lazy var felder: [Hoehenfeld] = Hoehenfeld.berechnen(self)

    static let zyklus: TimeInterval = 28 * 86400
    private static let tag: DateFormatter = {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.timeZone = .gmt; f.locale = Locale(identifier: "en_US_POSIX"); return f
    }()
    static func datum(_ s: String) -> Date { tag.date(from: s) ?? .distantPast }
    /// Heute gültiger Stand, sonst der erste
    static func gueltig(_ s: [Date], _ jetzt: Date = .now) -> Int { s.lastIndex { $0 <= jetzt } ?? 0 }

    init(_ dateien: [URL], jetzt: Date = .now) throws {
        guard let js = JSContext() else { throw Datenquelle.Fehler(text: "Die Daten lassen sich nicht lesen.") }
        var fehler: String?
        js.exceptionHandler = { _, e in fehler = e?.toString() }
        js.evaluateScript("var window=this;")
        for d in dateien { js.evaluateScript(try String(contentsOf: d, encoding: .utf8), withSourceURL: d) }
        let s = js.evaluateScript("""
        (()=>{const T=(d,frei)=>{const o={}; for(const k in d) if(d[k]!=null) o[k]=frei.includes(k)?d[k]:String(d[k]); return o};
        const L=([d,m])=>({...T(d,['p','f']),f:d.f&&d.f.map(e=>e.map(x=>String(x??''))),m}), P=([d,m])=>({i:d.i||'',n:d.n||'',p:d.p,h:d.h,a:d.a||null,q:d.q==null?null:String(d.q),mil:!!d.m,ppr:!!d.ppr,m,
          f:(d.f||[]).map(([r,v,c])=>({r,v:String(v),c})),b:(d.b||[]).map(([n,l,w,s,r])=>({d:n,l,w,s,r:(r||[]).map(([n,t,a])=>({d:n,tora:t,lda:a}))}))});
        return JSON.stringify({standH:HINDERNISSE.stand,standL:LUFTRAUMDATEN.stand,standO:OFMDATEN.stand,standP:PLATZDATEN.stand,hind:HINDERNISSE.d,luft:LUFTRAUMDATEN.d.map(L),nachbar:OFMDATEN.l.map(L),
          strecken:OFMDATEN.s.map(([d,m])=>({...T(d,[]),m})),platz:PLATZDATEN.d.map(P),ofmPlatz:OFMDATEN.p.map(P),plaetze:PLAETZE,orte:ORTE,feld:GELAENDEDATEN.feld})})()
        """)?.toString()
        guard fehler == nil, let s else { throw Datenquelle.Fehler(text: fehler ?? "Die Daten lassen sich nicht lesen.") }
        let r = try JSONDecoder().decode(RohAlles.self, from: Data(s.utf8))

        standH = r.standH.map(Self.datum); standL = r.standL.map(Self.datum); standO = r.standO.map(Self.datum); standP = r.standP.map(Self.datum)
        guard !standH.isEmpty, !standL.isEmpty, !standO.isEmpty, !standP.isEmpty else { throw Datenquelle.Fehler(text: "Den Daten fehlt der Stand.") }
        let h = Self.gueltig(standH, jetzt), l = Self.gueltig(standL, jetzt), o = Self.gueltig(standO, jetzt), p = Self.gueltig(standP, jetzt)
        hindernisse = Hindernisse(r.hind, stand: h)
        let alle = (r.luft.filter { $0.m >> l & 1 == 1 } + r.nachbar.filter { $0.m >> o & 1 == 1 }).compactMap(Luftraum.init)
        luft = alle.filter { !$0.istPunkt }.enumerated().sorted { a, b in
            let x = a.element, y = b.element
            return (x.art.ordnung, -x.unten, a.offset) < (y.art.ordnung, -y.unten, b.offset)
        }.map(\.element)
        punkte = alle.filter(\.istPunkt)
        strecken = r.strecken.filter { $0.m >> o & 1 == 1 }.compactMap(Strecke.init)
        let pl = (r.platz.filter { $0.m >> p & 1 == 1 } + r.ofmPlatz.filter { $0.m >> o & 1 == 1 }).map(Flugplatz.init)
        plaetze = pl.enumerated().sorted { a, b in
            let x = a.element, y = b.element
            return (x.icao.isEmpty ? 1 : 0, -x.lda, a.offset) < (y.icao.isEmpty ? 1 : 0, -y.lda, b.offset)
        }.map(\.element)
        let da = Set(plaetze.map(\.icao))
        suche = plaetze.map { Suchplatz(icao: $0.icao, name: $0.name, ort: $0.ort) } + r.plaetze.split(separator: "\n").compactMap { z in
            let q = z.split(separator: ";", maxSplits: 3, omittingEmptySubsequences: false).map(String.init)
            guard q.count == 4, let a = Double(q[1]), let b = Double(q[2]), !da.contains(q[0]) else { return nil }
            return Suchplatz(icao: q[0], name: q[3], ort: Geo.welt(a, b))
        }
        orte = r.orte.split(separator: "\n").compactMap(Ort.init)
        feldGelaende = r.feld
        guard luft.count > 300, hindernisse.alle.count > 1000, plaetze.count > 300 else { throw Datenquelle.Fehler(text: "Die Daten sind unvollständig.") }
    }

    func istNeuer(als b: Bestand) -> Bool {
        (standH.last!, standO.last!) != (b.standH.last!, b.standO.last!) && standH.last! >= b.standH.last! && standO.last! >= b.standO.last!
    }

    // Gültigkeit
    private func ende(_ s: [Date]) -> Date { s[Self.gueltig(s)] + Self.zyklus }
    /// Letzter Gültigkeitstag der amtlichen Daten
    var bis: Date { [standH, standL, standP].map(ende).min()! - 86400 }
    var bisOFM: Date { ende(standO) - 86400 }
    var abgelaufen: Bool { Date.now >= bis + 86400 }
    var abgelaufenOFM: Bool { Date.now >= bisOFM + 86400 }
    var airac: String {
        let von = standL[Self.gueltig(standL)]; var k = Calendar(identifier: .gregorian); k.timeZone = .gmt
        let j = k.component(.year, from: von), a = k.date(from: DateComponents(year: j, month: 1, day: 1))!
        return String(format: "%02d%02d", j % 100, Int(von.timeIntervalSince(a) / Self.zyklus) + 1)
    }
    func inDeutschland(_ w: Welt) -> Bool { luft.contains { $0.art == .fis && $0.enthaelt(w) } }
}

struct Suchplatz: Identifiable {
    let id = UUID()
    let icao, name: String, ort: Welt, text: String
    init(icao: String, name: String, ort: Welt) { self.icao = icao; self.name = name; self.ort = ort; text = Self.glatt(icao + " " + name) }
    var titel: String { [icao, name].filter { !$0.isEmpty }.joined(separator: " ") }
    static func glatt(_ s: String) -> String {
        var t = s.lowercased()
        for (a, b) in [("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")] { t = t.replacingOccurrences(of: a, with: b) }
        return t.folding(options: .diacriticInsensitive, locale: nil)
    }
}

struct Ort {
    let name: String, ort: Welt, rang: Int
    init?(_ z: Substring) {
        let q = z.split(separator: ";"); guard q.count == 4, let a = Double(q[1]), let b = Double(q[2]), let r = Int(q[3]) else { return nil }
        name = String(q[0]); ort = Geo.welt(a, b); rang = r
    }
}

/// Liest „a,b,c…“ mit Differenzen in 1e-5 Grad
func differenzen(_ g: String) -> [(Double, Double)] {
    var u = 0.0, v = 0.0; let z = g.split(separator: ",").compactMap { Double($0) }
    return stride(from: 0, to: z.count - 1, by: 2).map { u += z[$0]; v += z[$0 + 1]; return (u / 1e5, v / 1e5) }
}
