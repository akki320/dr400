import MapKit
import UIKit

private let blau = UIColor(0x1f4b82), rot = UIColor(0xc3141b)

/// Luftraum, Funkfeuer, Meldepunkt oder Hubschrauberlandeplatz
final class Luftraum: @unchecked Sendable {
    enum Art: String {
        case e, fis, gld, rmz, tmz, atz, dk, c, ctr, d, r // Flächen in Zeichenreihenfolge
        case pja, acr, uav, x, nav, vrp, hel // Punkte
        static let flaechen: [Art] = [.e, .fis, .gld, .rmz, .tmz, .atz, .dk, .c, .ctr, .d, .r]
        var ordnung: Int { Self.flaechen.firstIndex(of: self) ?? 99 }
        var name: String {
            switch self {
            case .ctr: "Kontrollzone"; case .c: "Luftraum C"; case .dk: "Luftraum D"; case .e: "Luftraum E"; case .tmz: "TMZ (Transponderpflicht)"; case .rmz: "RMZ (Funkpflicht)"; case .atz: "ATZ"
            case .r: "Flugbeschränkungsgebiet"; case .d: "Gefahrengebiet"; case .gld: "Segelflugsektor"; case .pja: "Fallschirmsprunggebiet"; case .acr: "Kunstflugraum"; case .uav: "Modellflug"
            case .x: "Laser oder Gasabblasen"; case .fis: "Fluginformation"; case .nav: "Funkfeuer"; case .vrp: "Meldepunkt"; case .hel: "Hubschrauberlandeplatz"
            }
        }
    }
    /// ab: Stufe, f: Fläche, l: Linie, w: Breite, s: Strichelung, b: Band innen
    struct Stil { var ab: Int; var f: UIColor?; var l: UIColor = .clear; var w: CGFloat = 0; var s: [CGFloat] = []; var b: UIColor? }
    static let stile: [Art: Stil] = [
        .e: Stil(ab: 9), .fis: Stil(ab: 8, l: UIColor(0x222222), w: 1.1, s: [1.5, 3.5]), .gld: Stil(ab: 10, l: UIColor(0x4a4a4a), w: 1.1, s: [7, 4]),
        .rmz: Stil(ab: 8, f: UIColor(0x005fd7, 0.07), l: UIColor(0x0a62c9), w: 1.8, s: [9, 5]), .tmz: Stil(ab: 8, l: UIColor(0x26262b), w: 1.7, s: [13, 4, 2, 4]),
        .atz: Stil(ab: 9, f: UIColor(0x005fd7, 0.05), l: UIColor(0x0a62c9), w: 1.6, s: [4, 4]), .dk: Stil(ab: 7, l: blau, w: 2.4, b: UIColor(0x1f4b82, 0.2)), .c: Stil(ab: 7, l: blau, w: 2.6, b: UIColor(0x1f4b82, 0.3)),
        .ctr: Stil(ab: 7, f: UIColor(0xff2d2d, 0.17), l: blau, w: 2.8, s: [12, 7]), .d: Stil(ab: 7, f: UIColor(0xc3141b, 0.05), l: rot, w: 1.8, s: [8, 5], b: UIColor(0xc3141b, 0.2)),
        .r: Stil(ab: 7, f: UIColor(0xc3141b, 0.07), l: rot, w: 2, b: UIColor(0xc3141b, 0.3))]

    let art: Art, kennung, name, oben_, unten_: String, klasse, zeit, hinweis, unterart, land, funkart, kanal, frequenz, pflicht: String?
    let notam: Bool, funk: [[String]]
    let umriss: [Welt], rahmen: CGRect, ort: Welt, unten: Double

    init?(_ r: RohLuft) {
        guard let a = Art(rawValue: r.k) else { return nil }
        art = a; kennung = r.i ?? ""; name = r.n ?? ""; oben_ = r.o ?? ""; unten_ = r.u ?? ""; klasse = r.c; zeit = r.t; hinweis = r.h; unterart = r.y; land = r.g == nil ? nil : r.q
        funkart = r.ty; kanal = r.ch; frequenz = r.g == nil ? r.q : nil; pflicht = r.a; notam = r.nt.map { $0 != "0" && $0 != "false" } ?? false; funk = r.f ?? []
        if let g = r.g {
            umriss = differenzen(g).map { Geo.welt($0.0, $0.1) }; guard umriss.count > 2 else { return nil }
            let x = umriss.map(\.x), y = umriss.map(\.y)
            rahmen = CGRect(x: x.min()!, y: y.min()!, width: x.max()! - x.min()!, height: y.max()! - y.min()!)
            ort = Welt(x: rahmen.midX, y: rahmen.midY)
        } else if let p = r.p, p.count == 2 { umriss = []; ort = Geo.welt(p[0], p[1]); rahmen = CGRect(origin: ort, size: .zero) } else { return nil }
        unten = unten_ == "GND" ? 0 : unten_.hasPrefix("FL") ? (Double(unten_.dropFirst(2)) ?? 0) * 100 : Double(unten_.prefix { $0.isNumber }) ?? 0
    }

    var istPunkt: Bool { art.ordnung == 99 }
    private var cd: Bool { art == .c || art == .dk }
    /// Nur per NOTAM aktive und hohe Gebiete: dünne Linie ohne Fläche
    private var zart: Bool { unten >= (land != nil ? 5500 : 6500) && cd || (art == .r || art == .d) && (notam || unten >= 5000 || unterart != nil && unterart != "P") }
    func sichtbar(_ z: Int) -> Bool { z >= Self.stile[art]!.ab && !(zart && z < 9) }

    func enthaelt(_ p: Welt) -> Bool {
        guard umriss.count > 2, p.x >= rahmen.minX, p.x <= rahmen.maxX, p.y >= rahmen.minY, p.y <= rahmen.maxY else { return false }
        var c = false, j = umriss.count - 1
        for i in umriss.indices {
            let a = umriss[i], b = umriss[j]
            if (a.y > p.y) != (b.y > p.y), p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x { c.toggle() }
            j = i
        }
        return c
    }
    private func abstandZumRand(_ p: Welt) -> Double {
        var m = Double.infinity
        for i in 1..<umriss.count {
            let a = umriss[i - 1], dx = umriss[i].x - a.x, dy = umriss[i].y - a.y, l = dx * dx + dy * dy, t = max(0, min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (l == 0 ? 1 : l)))
            m = min(m, pow(a.x + t * dx - p.x, 2) + pow(a.y + t * dy - p.y, 2))
        }
        return sqrt(m)
    }

    // MARK: Fläche und Linie

    /// Zeichnet nur die Stücke in der Nähe der Kachel. Das Strichmuster läuft über die ganze Länge durch.
    private func linie(_ c: CGContext, _ q: [CGPoint], _ farbe: UIColor, _ w: CGFloat, _ d: [CGFloat] = []) {
        c.setStrokeColor(farbe.cgColor); c.setLineWidth(w); var weg = 0.0; let lo = -30.0, hi = 286.0
        for i in q.indices {
            let a = q[i], b = q[(i + 1) % q.count], dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy); var s = 0.0, e = 1.0
            for (p, r) in [(a.x, dx), (a.y, dy)] {
                if abs(r) < 1e-9 { if p < lo || p > hi { e = -1 }; continue }
                let u = (lo - p) / r, v = (hi - p) / r; s = max(s, min(u, v)); e = min(e, max(u, v))
            }
            if s < e {
                c.setLineDash(phase: weg + s * l, lengths: d)
                c.move(to: CGPoint(x: a.x + dx * s, y: a.y + dy * s)); c.addLine(to: CGPoint(x: a.x + dx * e, y: a.y + dy * e)); c.strokePath()
            }
            weg += l
        }
        c.setLineDash(phase: 0, lengths: [])
    }
    func zeichnen(_ c: CGContext, z: Int, x: Int, y: Int, sat: Bool) {
        let f = pow(2, Double(z)), X = Double(x) * 256, Y = Double(y) * 256
        guard sichtbar(z), rahmen.maxX * f > X - 9, rahmen.minX * f < X + 265, rahmen.maxY * f > Y - 9, rahmen.minY * f < Y + 265 else { return }
        let q = umriss.map { CGPoint(x: $0.x * f - X, y: $0.y * f - Y) }, s = Self.stile[art]!, h = zart, k: CGFloat = z < 8 ? 0.55 : z < 9 ? 0.7 : z < 10 ? 0.85 : 1
        let p = CGMutablePath(); p.addLines(between: q); p.closeSubpath()
        let strich: (UIColor, CGFloat, [CGFloat]) -> Void = { farbe, w, d in if z > 12 { self.linie(c, q, farbe, w, d) } else { c.linie(p, farbe, w, d) } }
        c.setLineJoin(.round); c.setLineCap(.butt)
        if let a = s.f, !h { c.flaeche(p, a) }
        if art == .e || s.b != nil && !h {
            c.saveGState(); c.addPath(p); c.clip()
            if art == .e { for w in [5, 10, 15] as [CGFloat] { strich(unten <= 1000 ? UIColor(0xc43296, 0.14) : UIColor(0x4678be, 0.12), w * k, []) } } else {
                if sat { strich(UIColor(white: 1, alpha: 0.3), 18 * k, []) }
                strich(s.b!, 18 * k, [])
            }
            c.restoreGState()
        }
        guard s.w > 0 else { return }
        let w = h ? 1.3 : s.w
        if sat { strich(UIColor(white: 1, alpha: h ? 0.45 : 0.75), (w + 2.2) * k, []) } // auf dem dunklen Bild hell unterlegt
        strich(h ? s.l.withAlphaComponent(0.65) : s.l, w * k, (h && !cd ? [10, 5] : s.s).map { $0 * k })
    }

    // MARK: Beschriftung

    struct Schild { enum Inhalt { case kasten(String, [String]), zeilen([String], UIColor, duenn: Bool) }; var k: CGRect; let inhalt: Inhalt; let g: CGFloat }
    private static let schildAb: [Art: Int] = [.ctr: 9, .r: 9, .d: 9, .c: 9, .dk: 9, .tmz: 10, .rmz: 10, .atz: 10, .gld: 11, .fis: 9]
    private static let rang: [Art] = [.ctr, .r, .d, .c, .dk, .rmz, .tmz, .atz, .gld, .fis]

    static func kurz(_ h: String) -> String {
        h.replacingOccurrences(of: "FL999", with: "UNL").replacingOccurrences(of: " MSL", with: "")
    }
    private var deutsch: String { kennung.replacingOccurrences(of: "^ED([RD])", with: "ED-$1 ", options: .regularExpression) }
    private var kurzname: String {
        guard land != nil else { return deutsch }
        if let r = name.range(of: #"^([A-Z]{2} [RDP] ?\d+\w*|[A-Z-]+ \d+\w*)"#, options: .regularExpression) { return String(name[r]) }
        return String(name.split(separator: " ").first ?? "")
    }
    private var ortsname: String { name.replacingOccurrences(of: #"/[A-ZÄÖÜ -]+$"#, with: "", options: .regularExpression) }

    private var schildInhalt: Schild.Inhalt? {
        let h = [Self.kurz(oben_), Self.kurz(unten_)], hoehen = h.joined(separator: " / ")
        switch art {
        case .c, .dk: return .kasten(klasse ?? (art == .c ? "C" : "D"), h)
        case .ctr: return .zeilen(["CTR " + name.replacingOccurrences(of: " SECTOR ", with: " "), [h[0] + " / GND", funk.first?.first, zeit == "HX" ? "HX" : nil].compactMap { $0 }.joined(separator: "  ")], blau, duenn: false)
        case .r, .d: return .zeilen([kurzname, hoehen + (notam ? " NOTAM" : "")], rot, duenn: false)
        case .tmz, .rmz, .atz: return .zeilen([art.rawValue.uppercased() + (zeit == "HX" ? " HX" : ""), hoehen], art == .tmz ? UIColor(0x26262b) : UIColor(0x0a4fa5), duenn: false)
        case .gld: return .zeilen([ortsname + " GLDR", hoehen], UIColor(0x4a4a4a), duenn: true)
        case .fis: guard let f = funk.first, f.count > 1 else { return nil }; return .zeilen([(f[1].split(separator: " ").first.map(String.init) ?? "LANGEN") + " INFORMATION", f[0]], UIColor(0x222222), duenn: true)
        default: return nil
        }
    }

    /// Je Luftraum eine Beschriftung im Bild: ein fester Rasterpunkt innerhalb der Fläche, möglichst weit vom Rand und frei von Hindernissen
    static func setzen(_ alle: [Luftraum], _ a: Ausschnitt, sperr: [CGRect], hindernisse: [CGPoint]) -> [Schild] {
        var aus: [Schild] = [], belegt = sperr; let g: CGFloat = a.z >= 11 ? 11 : 10, f = a.f, fett = Schrift.font(g, .bold), halb = Schrift.font(g, .semibold)
        let sicht = alle.filter { l in (schildAb[l.art].map { a.z >= $0 } ?? false) && l.sichtbar(a.z) && l.rahmen.maxX * f > a.o.x && l.rahmen.minX * f < a.o.x + a.s.width && l.rahmen.maxY * f > a.o.y && l.rahmen.minY * f < a.o.y + a.s.height }
            .sorted { (rang.firstIndex(of: $0.art)!, $0.unten) < (rang.firstIndex(of: $1.art)!, $1.unten) }
        for l in sicht {
            let x0 = max(l.rahmen.minX * f, a.o.x), x1 = min(l.rahmen.maxX * f, a.o.x + a.s.width), y0 = max(l.rahmen.minY * f, a.o.y), y1 = min(l.rahmen.maxY * f, a.o.y + a.s.height)
            if x1 - x0 < 12 || y1 - y0 < 12 || max(l.rahmen.width, l.rahmen.height) * f < (l.art == .r || l.art == .ctr ? 22 : 44) { continue }
            guard let t = l.schildInhalt else { continue }
            let w, h: CGFloat
            switch t {
            case .kasten(_, let q): w = q.map { Schrift.breite($0, halb) }.max()! + 28; h = 2 * g + 9
            case .zeilen(let q, _, _): w = q.map { Schrift.breite($0, fett) }.max()! + 8; h = CGFloat(q.count) * (g + 2) + 4
            }
            let S = max(20, min(56, sqrt((x1 - x0) * (y1 - y0) / 160))); var K: [CGPoint] = []
            for u in stride(from: ceil(x0 / S) * S, through: x1, by: S) { for v in stride(from: ceil(y0 / S) * S, through: y1, by: S) { K.append(CGPoint(x: u, y: v)) } }
            if l.rahmen.width * f < 150 { K.append(CGPoint(x: l.rahmen.midX * f, y: l.rahmen.midY * f)) }
            var best: (q: Double, k: CGRect)?
            for p in K {
                let k = CGRect(x: p.x - w / 2 - a.o.x, y: p.y - h / 2 - a.o.y, width: w, height: h), wp = Welt(x: p.x / f, y: p.y / f)
                if k.minX < 4 || k.minY < 4 || k.maxX > a.s.width - 4 || k.maxY > a.s.height - 4 || belegt.contains(where: k.trifft) || !l.enthaelt(wp) { continue }
                let n = hindernisse.filter { $0.x > k.minX - 8 && $0.x < k.maxX + 8 && $0.y > k.minY && $0.y < k.maxY + 18 }.count, q = min(l.abstandZumRand(wp) * f, 60) - 14 * Double(n)
                if best == nil || q > best!.q { best = (q, k) }
            }
            guard let best, best.q >= -40 else { continue }
            belegt.append(best.k); aus.append(Schild(k: best.k, inhalt: t, g: g))
        }
        return aus
    }
    static func zeichnen(_ c: CGContext, _ s: Schild) {
        let k = s.k, g = s.g
        switch s.inhalt {
        case let .kasten(b, h):
            let p = CGPath(rect: k, transform: nil); c.flaeche(p, UIColor(white: 1, alpha: 0.88)); c.linie(p, blau, 1)
            c.flaeche(CGPath(rect: CGRect(x: k.minX, y: k.minY, width: 16, height: k.height), transform: nil), blau)
            c.text(b, k.minX + 8, k.midY, Schrift.font(g + 1, .bold), .white)
            let m = k.minX + 16 + (k.width - 16) / 2, f = Schrift.font(g, .semibold), q = CGMutablePath()
            c.text(h[0], m, k.minY + g / 2 + 2.5, f, UIColor(0x111111)); c.text(h[1], m, k.maxY - g / 2 - 2, f, UIColor(0x111111))
            q.move(to: CGPoint(x: k.minX + 20, y: k.midY)); q.addLine(to: CGPoint(x: k.maxX - 4, y: k.midY)); c.linie(q, blau, 1)
        case let .zeilen(t, farbe, duenn):
            for (i, q) in t.enumerated() { c.text(q, k.midX, k.minY + 2 + (g + 2) * (CGFloat(i) + 0.5), Schrift.font(g, i > 0 || duenn ? .semibold : .bold), farbe, rand: UIColor(white: 1, alpha: 0.92), dicke: 3.5) }
        }
    }

    // MARK: Zeichen

    private static let punktAb: [Art: Int] = [.nav: 9, .vrp: 10, .hel: 11, .pja: 10, .acr: 11, .uav: 12, .x: 11]
    func imBild(_ a: Ausschnitt) -> CGPoint? {
        guard let ab = Self.punktAb[art], a.z >= ab, !(funkart == "DME" && a.z < 11) else { return nil }
        var p = a.p(ort); if art == .pja { p.x -= 17 }
        return p.x > -20 && p.y > -20 && p.x < a.s.width + 20 && p.y < a.s.height + 20 ? p : nil
    }
    func zeichen(_ c: CGContext, _ m: CGPoint, z: Int, belegt: inout [CGRect]) {
        let q = CGMutablePath(), a = m.x, b = m.y, w: CGFloat = 1.6; var f = UIColor(0x111111), fuell = UIColor(white: 1, alpha: 0.85)
        func kreis(_ r: CGFloat, _ y: CGFloat = 0) { q.addEllipse(in: CGRect(x: a - r, y: b + y - r, width: 2 * r, height: 2 * r)) }
        let ty = funkart ?? ""
        switch art {
        case .vrp: f = UIColor(0x16168f); fuell = f; q.addLines(between: [CGPoint(x: a, y: b - 7), CGPoint(x: a + 7, y: b + 5), CGPoint(x: a - 7, y: b + 5)]); q.closeSubpath()
        case .hel: f = UIColor(0x0b7fa8); fuell = .white; kreis(6.5)
        case .nav:
            if ty.hasPrefix("NDB") { f = UIColor(0x7a2a7a); kreis(5.5) } else if ty == "DME" || ty == "TACAN" { q.addRect(CGRect(x: a - 5, y: b - 5, width: 10, height: 10)) } else {
                q.addLines(between: (0..<6).map { CGPoint(x: a + 7.5 * cos(Double($0) * .pi / 3), y: b + 7.5 * sin(Double($0) * .pi / 3)) }); q.closeSubpath()
                if ty != "VOR" { q.addRect(CGRect(x: a - 7.5, y: b - 6.5, width: 15, height: 13)) }
            }
        case .pja:
            f = UIColor(0x8a1f8a); q.addArc(center: CGPoint(x: a, y: b - 2), radius: 7, startAngle: .pi, endAngle: 0, clockwise: false); q.closeSubpath()
            q.move(to: CGPoint(x: a - 7, y: b - 2)); q.addLine(to: CGPoint(x: a, y: b + 8)); q.addLine(to: CGPoint(x: a + 7, y: b - 2))
        default: f = UIColor(0x5c5c66); kreis(6.5)
        }
        c.linie(q, .white, w + 2.4); c.flaeche(q, fuell); c.linie(q, f, w)
        if let s = [Art.hel: "H", .acr: "K", .uav: "M", .x: "!"][art] { c.text(s, a, b, Schrift.font(9, .bold), f) }
        if art == .nav { c.flaeche(CGPath(ellipseIn: CGRect(x: a - 1.6, y: b - 1.6, width: 3.2, height: 3.2), transform: nil), f) }
        let t: [String]
        if art == .vrp { t = [kennung] } else if art == .nav, ty != "DME" { t = z >= 10 ? [kennung, frequenz ?? "CH " + (kanal ?? "")] : [kennung] } else { return }
        let g: CGFloat = art == .vrp ? 12 : 10, s = Schrift.font(g, .bold), W = t.map { Schrift.breite($0, s) }.max()! + 4, H = CGFloat(t.count) * (g + 1) + 2
        let orte = [CGPoint(x: a + 9, y: b - H / 2), CGPoint(x: a - 9 - W, y: b - H / 2), CGPoint(x: a - W / 2, y: b - 10 - H), CGPoint(x: a - W / 2, y: b + 9)].map { CGRect(origin: $0, size: CGSize(width: W, height: H)) }
        guard let k = orte.first(where: { k in !belegt.contains { k.trifft($0) } }) else { return }
        belegt.append(k)
        for (i, e) in t.enumerated() { c.text(e, k.midX, k.minY + 1 + (g + 1) * (CGFloat(i) + 0.5), s, f, rand: UIColor(white: 1, alpha: 0.92), dicke: 3.5) }
    }

    // MARK: Angaben

    static func lang(_ h: String) -> String {
        if h == "GND" { return "Boden" }; if h == "FL999" { return "unbegrenzt" }; if h.hasPrefix("FL") { return h }
        let n = h.prefix { $0.isNumber }; guard let i = Int(n) else { return h }
        return (i.zahl + " ft" + h.dropFirst(n.count)).replacingOccurrences(of: "GND", with: "über Grund")
    }
    private static let laender = ["LOVV": "Österreich", "LKAA": "Tschechien", "LSAS": "Schweiz", "EPWW": "Polen", "LF": "Frankreich", "EBBU": "Belgien oder Luxemburg", "EHAA": "Niederlande", "EKDK": "Dänemark"]
    private static let unterarten = ["P": "Luftsperrgebiet", "TRA": "Zeitweilig reserviertes Gebiet (TRA)", "TSA": "Zeitweilig abgesondertes Gebiet (TSA)", "CBA": "Grenzüberschreitendes Gebiet (CBA)"]
    private var betrieb: String? {
        guard let t = zeit, !t.isEmpty, art != .fis else { return nil }; if t == "H24" { return "Tag und Nacht" }
        return t.replacingOccurrences(of: "^HX", with: "zeitweise aktiv (HX), Zustand über Funk erfragen", options: .regularExpression)
            .replacingOccurrences(of: #"\bSR\b"#, with: "Sonnenaufgang", options: .regularExpression).replacingOccurrences(of: #"\bSS\b"#, with: "Sonnenuntergang", options: .regularExpression)
    }
    var angabe: Angabe {
        switch art {
        case .vrp: return Angabe(titel: pflicht != nil ? name : kennung, zeilen: ["Meldepunkt" + (pflicht.map { " " + $0 } ?? "")])
        case .hel: return Angabe(titel: [kennung, name].filter { !$0.isEmpty }.joined(separator: " "), zeilen: [art.name])
        case .nav:
            let ty = funkart ?? ""
            return Angabe(titel: kennung + " " + name, zeilen: [ty.replacingOccurrences(of: "_", with: "/") + (frequenz.map { " " + $0 + (ty.hasPrefix("NDB") ? " kHz" : " MHz") } ?? "") + (kanal.map { ", Kanal " + $0 } ?? "")])
        default: break
        }
        var t = name
        if land == nil, art == .r || art == .d { t = deutsch + " " + name } else if art == .fis { t = funk.first.flatMap { $0.count > 1 ? $0[1] : nil } ?? "Fluginformation" } else if art == .x { t = "Laser oder Gas: " + ortsname } else if [.pja, .acr, .uav, .gld].contains(art) { t = ortsname }
        var z = [unterart.flatMap { Self.unterarten[$0] } ?? (cd ? "Luftraum " + (klasse ?? (art == .c ? "C" : "D")) : art.name + (klasse.map { ", Klasse " + $0 } ?? ""))]
        if art != .fis { z.append(Self.lang(unten_) + " bis " + Self.lang(oben_)) }
        if notam { z.append("nur nach Ankündigung per NOTAM aktiv") }
        if let b = betrieb { z.append(b) }
        z += funk.map { $0.joined(separator: " ") }
        let k = [art == .fis ? nil : hinweis, land.map { (Self.laender[$0] ?? $0) + ". open flightmaps, nicht amtlich" }].compactMap { $0 }.filter { !$0.isEmpty }
        return Angabe(titel: t, zeilen: z, klein: k.isEmpty ? nil : k.joined(separator: "\n"))
    }
}

final class LuftraumZeichner: KachelZeichner {
    let luft: [Luftraum], sat: Bool
    init(_ e: Ebene, _ l: [Luftraum], sat: Bool) { luft = l; self.sat = sat; super.init(overlay: e) }
    override func kachel(_ c: CGContext, _ z: Int, _ x: Int, _ y: Int) { for l in luft { l.zeichnen(c, z: z, x: x, y: y, sat: sat) } }
}
