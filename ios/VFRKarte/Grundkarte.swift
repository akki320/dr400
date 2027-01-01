import MapKit
import UIKit

/// Fläche über der ganzen Welt. Ersetzt die Karte von Apple, damit nichts aus dem Internet nötig ist.
final class Ebene: NSObject, MKOverlay {
    enum Art { case grund, satellit, namen, luftraum }
    let art: Art
    let coordinate = CLLocationCoordinate2D(latitude: 51, longitude: 10)
    let boundingMapRect = MKMapRect.world
    var canReplaceMapContent: Bool { art == .grund || art == .satellit }
    init(_ a: Art) { art = a }
}

/// Gemeinsame Grundlage: rechnet die Anforderung von MapKit in Kacheln mit 256 Punkten um
class KachelZeichner: MKOverlayRenderer {
    var kleinste: Int { 7 }
    func kachel(_ c: CGContext, _ z: Int, _ x: Int, _ y: Int) {}

    override func draw(_ r: MKMapRect, zoomScale: MKZoomScale, in c: CGContext) {
        let z = max(kleinste, min(20, 20 + Int(log2(zoomScale).rounded()))), k = pow(2, Double(20 - z)), g = 256 * k, n = 1 << z
        let o = point(for: MKMapPoint(x: 0, y: 0))
        let x0 = max(0, Int(floor(r.minX / g))), x1 = min(n - 1, Int(ceil(r.maxX / g)) - 1), y0 = max(0, Int(floor(r.minY / g))), y1 = min(n - 1, Int(ceil(r.maxY / g)) - 1)
        guard x0 <= x1, y0 <= y1 else { return }
        for x in x0...x1 { for y in y0...y1 {
            c.saveGState()
            c.translateBy(x: o.x + Double(x) * g, y: o.y + Double(y) * g); c.scaleBy(x: k, y: k)
            c.setShouldAntialias(false); c.clip(to: CGRect(x: 0, y: 0, width: 256, height: 256)); c.setShouldAntialias(true)
            UIGraphicsPushContext(c); kachel(c, z, x, y); UIGraphicsPopContext()
            c.restoreGState()
        } }
    }
}

/// Zeichnet eine Kachel oder den passenden Teil einer gröberen
func bildTeil(_ c: CGContext, _ b: CGImage, teile n: Int, _ x: Int, _ y: Int) {
    let g = 256 * CGFloat(n)
    c.interpolationQuality = .high
    UIImage(cgImage: b).draw(in: CGRect(x: -CGFloat(x % n) * 256, y: -CGFloat(y % n) * 256, width: g, height: g))
}

// MARK: - OpenStreetMap

final class OSMKachel {
    var pfade: [UInt8: CGPath] = [:] // Raster 2048
    var texte: [(UInt8, CGFloat, CGFloat, String)] = []

    init?(_ d: Data) {
        guard let roh = d.entpackt else { return nil }
        let a = [UInt8](roh); var i = 0, heil = true
        func vi() -> Int { var n = 0, s = 0; while i < a.count { let b = Int(a[i]); i += 1; n |= (b & 127) << s; s += 7; if b < 128 { return n } }; heil = false; return 0 }
        func zz() -> Int { let n = vi(); return n >> 1 ^ -(n & 1) }
        while i < a.count, heil {
            let k = a[i]; i += 1
            if k >= 30 {
                let x = vi(), y = vi(), l = vi(); guard i + l <= a.count else { return nil }
                texte.append((k, CGFloat(x), CGFloat(y), String(decoding: a[i..<i + l], as: UTF8.self))); i += l; continue
            }
            let p = CGMutablePath()
            for _ in 0..<vi() where heil {
                var x = 0, y = 0
                for j in 0..<vi() where heil { x += zz(); y += zz(); let q = CGPoint(x: x, y: y); if j == 0 { p.move(to: q) } else { p.addLine(to: q) } }
                if k < 8, !p.isEmpty { p.closeSubpath() }
            }
            pfade[k] = p
        }
        if !heil { return nil }
    }

    private static let ablage = Ablage<OSMKachel>(80)
    static func hol(_ z: Int, _ x: Int, _ y: Int) -> OSMKachel? {
        ablage.hol("\(z)/\(x)/\(y)") { Kartenpakete.osm.lies(z, x, y).flatMap(OSMKachel.init) }
    }
}

/// Ortsnamen: je Stufe einmal für die ganze Karte verteilt, große zuerst. So reißt kein Name an einer Kachelgrenze ab.
final class Ortsnamen: @unchecked Sendable {
    struct Name { let text: String, x, y: CGFloat, font: UIFont, rahmen: CGRect }
    private var plan: [Int: [Int: [Name]]] = [:]
    private let sperre = NSLock()
    private let orte: [Ort]
    init(_ o: [Ort]) { orte = o }

    func kachel(_ z: Int, _ x: Int, _ y: Int) -> [Name] {
        sperre.lock(); defer { sperre.unlock() }
        if plan[z] == nil { plan[z] = verteilen(z) }
        return plan[z]![x << 20 | y] ?? []
    }
    private func verteilen(_ z: Int) -> [Int: [Name]] {
        let f = pow(2, Double(z)), hoechstens = z < 8 ? 0 : z < 11 ? 1 : 2, rand: CGFloat = z < 12 ? 14 : 10; var n = 0
        let schrift = [Schrift.font(z < 9 ? 12 : z < 11 ? 14 : 16, .semibold), Schrift.font(z < 11 ? 11 : 13, .medium), Schrift.font(z < 13 ? 11 : 13, .regular)]
        var netz: [Int: [CGRect]] = [:], aus: [Int: [Name]] = [:]
        for o in orte where o.rang <= hoechstens {
            if z == 8, o.rang == 1 { n += 1; if n > 500 { continue } }
            let s = schrift[min(2, o.rang)], g = s.pointSize, b = Schrift.breite(o.name, s) / 2 + 2, x = o.ort.x * f, y = o.ort.y * f
            let k = CGRect(x: x - b, y: y - g * 0.7, width: 2 * b, height: g * 1.4), w = k.insetBy(dx: -rand, dy: -rand)
            var c: [Int] = []
            for u in Int(floor(w.minX / 64))...Int(floor(w.maxX / 64)) { for v in Int(floor(w.minY / 64))...Int(floor(w.maxY / 64)) { c.append(u << 28 | v) } }
            if c.contains(where: { netz[$0]?.contains { w.trifft($0) } ?? false }) { continue }
            for q in c { netz[q, default: []].append(k) }
            let e = Name(text: o.name, x: x, y: y, font: s, rahmen: k)
            for u in Int(floor((k.minX - 3) / 256))...Int(floor((k.maxX + 3) / 256)) { for v in Int(floor((k.minY - 3) / 256))...Int(floor((k.maxY + 3) / 256)) { aus[u << 20 | v, default: []].append(e) } }
        }
        return aus
    }
}

/// OSM-Grundkarte mit Relief. Farben und Breiten nach openstreetmap-carto-de (CC0)
final class OSMZeichner: KachelZeichner {
    let namen: Ortsnamen, nurNamen: Bool
    var relief: Bool
    init(_ e: Ebene, namen: Ortsnamen, relief: Bool, nurNamen: Bool = false) { self.namen = namen; self.relief = relief; self.nurNamen = nurNamen; super.init(overlay: e) }

    private static let flaechen: [(UInt8, UIColor)] = [(1, UIColor(0xe0dfdf)), (2, UIColor(0xebdbe8)), (4, UIColor(0xcdebb0)), (3, UIColor(0xadd19e)), (5, UIColor(0xff5555, 0.13)), (7, UIColor(0xaad3df))]
    private static let breiten: [UInt8: [CGFloat]] = [15: [1, 2.2, 3.5, 4.5, 4.5, 6, 7.5, 9], 14: [1, 2.2, 3.5, 4.5, 4.5, 6, 7.5, 9], 13: [0, 0.9, 1.4, 2.2, 2.5, 3.4, 5, 6.5], 12: [0, 0, 1, 1.1, 1.3, 2.5, 5, 5.5], 11: [0, 0, 0, 0, 0.8, 2.3, 4, 5], 19: [0, 0, 0, 0, 1.6, 2.5, 4, 5]]
    private static let strassen: [(UInt8, UIColor, UIColor)] = [(11, UIColor(0xf7fabf), UIColor(0x707d05)), (12, UIColor(0xfcd6a4), UIColor(0xa06b00)), (19, UIColor(0xeb9a7c), UIColor(0xb95331)), (13, UIColor(0xe892a2), UIColor(0xdc2a67)), (14, UIColor(0xe892a2), UIColor(0xdc2a67)), (15, UIColor(0xeb7d54), UIColor(0xb95331))]
    private static let leise: [UInt8: UIColor] = [11: UIColor(0xd3d58f), 12: UIColor(0xe3b676), 13: UIColor(0xe58ba0)]

    override func kachel(_ c: CGContext, _ z: Int, _ x: Int, _ y: Int) {
        let zd = min(z, 12), n = 1 << (z - zd), q = OSMKachel.hol(zd, x / n, y / n)
        if !nurNamen { c.setFillColor(UIColor(0xf2efe9).cgColor); c.fill(CGRect(x: 0, y: 0, width: 256, height: 256)) }
        let sc = 256 * CGFloat(n) / 2048, dx = CGFloat(x % n) * 256, dy = CGFloat(y % n) * 256
        if let q {
            c.saveGState(); c.translateBy(x: -dx, y: -dy); c.scaleBy(x: sc, y: sc); c.setLineJoin(.round); c.setLineCap(.butt)
            func st(_ k: UInt8, _ f: UIColor, _ w: CGFloat, _ d: [CGFloat] = []) { if w > 0, let p = q.pfade[k] { c.linie(p, f, w / sc, d.map { $0 / sc }) } }
            if nurNamen { st(17, UIColor(white: 1, alpha: 0.8), z < 10 ? 1.5 : 2.2, [10, 5]) } else {
                for (k, f) in Self.flaechen { if let p = q.pfade[k] { c.flaeche(p, f) } }
                st(9, UIColor(0xaad3df), z < 10 ? 0.7 : z < 12 ? 1.3 : 2); st(8, UIColor(0xaad3df), z < 9 ? 0.9 : z < 11 ? 1.6 : z < 12 ? 2.2 : 3)
                let i = min(7, z - 7)
                for (k, _, f) in Self.strassen { let w = Self.breiten[k]![i]; if z >= 11, w > 1 { st(k, f, w + (z >= 12 ? 0 : 0.6)) } }
                if z >= 10 { st(10, UIColor(0x707070), z < 12 ? 1 : 2); if z >= 12 { st(10, .white, 0.9, [6, 6]) } }
                for (k, f, _) in Self.strassen { let w = Self.breiten[k]![i]; st(k, z < 12 ? Self.leise[k] ?? f : f, z >= 12 ? w - 1 : w) }
                if z >= 9 { st(16, UIColor(0xa9a9c0), z < 11 ? 2 : z < 12 ? 3 : z < 13 ? 5 : 9) }
                st(18, UIColor(0xac46ac), z < 10 ? 0.8 : 1.2, [6, 3, 1.5, 3]); st(17, UIColor(0x8d618b), z < 10 ? 1.5 : 2.4)
            }
            c.restoreGState()
        }
        if relief, !nurNamen { Gelaende.relief(c, z, x, y) }
        // Beschriftung
        let o = namen.kachel(z, x, y), X = CGFloat(x) * 256, Y = CGFloat(y) * 256
        var belegt = o.map { $0.rahmen.offsetBy(dx: -X, dy: -Y) }
        for (k, u, v, s) in q?.texte ?? [] {
            let schild = k != 32
            if nurNamen && k != 30 || k == 30 && z < 8 || k == 31 && z < 10 || k == 32 && z < 10 { continue }
            let f = schild ? Schrift.font(9, .bold) : Schrift.font(11, .regular, kursiv: true), w = Schrift.breite(s, f) + (schild ? 7 : 2), mx = u * sc - dx, my = v * sc - dy
            let b = CGRect(x: mx - w / 2, y: my - 6.5, width: w, height: 13)
            if b.minX < 2 || b.minY < 2 || b.maxX > 254 || b.maxY > 254 || belegt.contains(where: { b.insetBy(dx: -4, dy: -3).trifft($0) }) { continue }
            belegt.append(b)
            if schild {
                let p = CGPath(rect: b, transform: nil)
                c.flaeche(p, UIColor(k == 30 ? 0x2b5fb3 : 0xf7d23e)); c.linie(p, k == 30 ? .white : UIColor(0x333333), 0.8)
                c.text(s, mx, my, f, k == 30 ? .white : UIColor(0x111111))
            } else { c.text(s, mx, my, f, UIColor(0x4a7f96), rand: UIColor(white: 1, alpha: 0.75), dicke: 2.5) }
        }
        for e in o { c.text(e.text, e.x - X, e.y - Y, e.font, nurNamen ? .white : UIColor(0x222222), rand: nurNamen ? UIColor(white: 0, alpha: 0.75) : UIColor(white: 1, alpha: 0.8)) }
    }
}

// MARK: - Satellitenbild

final class SatellitZeichner: KachelZeichner {
    private static let ablage = Ablage<CGImage>(24)
    private func bild(_ z: Int, _ x: Int, _ y: Int) -> CGImage? { Self.ablage.hol("\(z)/\(x)/\(y)") { Kartenpakete.satellit.lies(z, x, y)?.bild } }

    override func kachel(_ c: CGContext, _ z: Int, _ x: Int, _ y: Int) {
        c.setFillColor(UIColor(0x264254).cgColor); c.fill(CGRect(x: 0, y: 0, width: 256, height: 256)); c.setShouldAntialias(false)
        if z == 11 { // nicht gespeichert, entsteht aus vier Kacheln der Stufe 12
            for a in 0...1 { for b in 0...1 { if let i = bild(12, x * 2 + a, y * 2 + b) { c.interpolationQuality = .high; UIImage(cgImage: i).draw(in: CGRect(x: a * 128, y: b * 128, width: 128, height: 128)) } } }
            return
        }
        let zd = min(z, 12), n = 1 << (z - zd)
        if let i = bild(zd, x / n, y / n) { bildTeil(c, i, teile: n, x, y) }
    }
}

// MARK: - Gelände

enum Gelaende {
    private static let bilder = Ablage<CGImage>(24)
    private static let hoehen = Ablage<[Int16]>(12)

    /// Grau der Kachel wird zu Schatten (schwarz) und Licht (weiß) mit passender Deckung
    static func relief(_ c: CGContext, _ z: Int, _ x: Int, _ y: Int) {
        guard z <= 14 else { return }
        let zd = min(z, 10), n = 1 << (z - zd)
        guard let b = bilder.hol("\(zd)/\(x / n)/\(y / n)", { schatten(zd, x / n, y / n) }) else { return }
        c.saveGState(); c.setShouldAntialias(false); bildTeil(c, b, teile: n, x, y); c.restoreGState()
    }
    private static func schatten(_ z: Int, _ x: Int, _ y: Int) -> CGImage? {
        guard let d = Kartenpakete.gelaende.lies(z, x, y), d.count > 4 else { return nil }
        let l = d.withUnsafeBytes { Int($0.loadUnaligned(as: UInt32.self).littleEndian) }
        guard 4 + l <= d.count, let b = d.subdata(in: 4..<4 + l).bild else { return nil }
        let w = b.width, h = b.height, rgb = CGColorSpaceCreateDeviceRGB(), art = CGImageAlphaInfo.premultipliedLast.rawValue
        guard let g = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: b.colorSpace?.model == .rgb ? b.colorSpace! : rgb, bitmapInfo: art) else { return nil }
        g.draw(b, in: CGRect(x: 0, y: 0, width: w, height: h))
        guard let p = g.data?.bindMemory(to: UInt8.self, capacity: w * h * 4) else { return nil }
        for q in stride(from: 0, to: w * h * 4, by: 4) {
            let v = Double(p[q]) - 128, t = abs(v) < 4 ? 0 : v, a = t > 0 ? min(110, t * 1.4) : min(120, -t * 1.3), f = UInt8((t > 0 ? 255 : 20) * a / 255)
            p[q] = f; p[q + 1] = f; p[q + 2] = f; p[q + 3] = UInt8(a)
        }
        return g.makeImage()
    }

    /// Geländehöhe in m: größter Wert in einem Feld von rund 200 m. Werte zu 5 m, aufgerundet
    static func hoehe(_ w: Welt) -> Double? {
        let x = w.x * 4, y = w.y * 4, kx = Int(x), ky = Int(y)
        guard let h = hoehen.hol("\(kx)/\(ky)", {
            guard let d = Kartenpakete.gelaende.lies(10, kx, ky), d.count > 4 else { return nil }
            let l = d.withUnsafeBytes { Int($0.loadUnaligned(as: UInt32.self).littleEndian) }
            guard 4 + l <= d.count, let b = d.subdata(in: 4 + l..<d.count).entpackt, b.count >= 32768 else { return nil }
            var h = b.withUnsafeBytes { p in (0..<16384).map { p.loadUnaligned(fromByteOffset: $0 * 2, as: Int16.self).littleEndian } }
            for r in 0..<128 { for i in 1..<128 { h[r * 128 + i] &+= h[r * 128 + i - 1] } }
            return h
        }) else { return nil }
        return Double(h[Int((y - Double(ky)) * 128) * 128 + Int((x - Double(kx)) * 128)]) * 5
    }
}

/// Höhe je Feld von 30' × 30' wie auf der ICAO-Karte: höchstes Gelände plus 100 m oder die höchste gemeldete Hindernisspitze,
/// aufgerundet auf 100 ft. Felder, die nicht ganz in Deutschland liegen, sind grau mit Stern: Dort fehlen Hindernisse.
struct Hoehenfeld {
    let lat, lon: Double, ganz: Bool, hundert: Int

    static func berechnen(_ b: Bestand) -> [Hoehenfeld] {
        var h: [String: Double] = [:]
        func k(_ a: Double, _ b: Double) -> String { String(format: "%.1f,%.1f", floor(a * 2) / 2, floor(b * 2) / 2) }
        for o in b.hindernisse.alle { let s = k(o.lat, o.lon); h[s] = max(h[s] ?? 0, Double(o.msl)) }
        return b.feldGelaende.compactMap { s, m in
            let q = s.split(separator: ",").compactMap { Double($0) }; guard q.count == 2 else { return nil }
            var n = 0
            for i in 0..<5 { for j in 0..<5 where b.inDeutschland(Geo.welt(q[0] + 0.01 + Double(i) * 0.12, q[1] + 0.01 + Double(j) * 0.12)) { n += 1 } }
            return n == 0 ? nil : Hoehenfeld(lat: q[0], lon: q[1], ganz: n == 25, hundert: Int(ceil(max(m / 0.3048 + 328, h[k(q[0], q[1])] ?? 0) / 100)))
        }
    }
    static func zeichnen(_ c: CGContext, _ a: Ausschnitt, _ felder: [Hoehenfeld], sat: Bool) {
        guard (7...11).contains(a.z) else { return }
        for f in felder {
            let p = a.p(Geo.welt(f.lat + 0.5, f.lon)), q = a.p(Geo.welt(f.lat, f.lon + 0.5))
            if q.x < 0 || p.x > a.s.width || q.y < 0 || p.y > a.s.height { continue }
            if a.z >= 8 { c.linie(CGPath(rect: CGRect(x: p.x, y: p.y, width: q.x - p.x, height: q.y - p.y), transform: nil), sat ? UIColor(white: 1, alpha: 0.4) : UIColor(0x28283c, 0.35), 0.8) }
            let g: CGFloat = a.z < 8 ? 15 : a.z < 9 ? 22 : 30, gross = Schrift.font(g, .bold), klein = Schrift.font((g * 0.66).rounded(), .bold)
            let t = String(f.hundert / 10), e = String(f.hundert % 10) + (f.ganz ? "" : "*"), w = Schrift.breite(t, gross), x = (p.x + q.x - w - Schrift.breite(e, klein)) / 2, y = (p.y + q.y) / 2
            let farbe = f.ganz ? UIColor(0x193278, 0.8) : UIColor(0x5f5f69, 0.8), rand = UIColor(white: 1, alpha: sat ? 0.95 : 0.75), d: CGFloat = sat ? 4 : 3
            c.text(t, x, y, gross, farbe, rand: rand, dicke: d, lage: .links); c.text(e, x + w, y - g * 0.15, klein, farbe, rand: rand, dicke: d, lage: .links)
        }
    }
}
