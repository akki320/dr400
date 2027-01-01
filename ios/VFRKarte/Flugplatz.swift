import UIKit

/// Flugplatzangaben der DFS wie auf der ICAO-Karte: ICAO und Platzhöhe, Name, Frequenz und Landestrecke
final class Flugplatz: @unchecked Sendable {
    let roh: RohPlatz, ort: Welt, lda: Double, funk: String
    var icao: String { roh.i }; var name: String { roh.n }; var ausland: Bool { roh.q != nil }

    init(_ r: RohPlatz) {
        roh = r; ort = Geo.welt(r.p[0], r.p[1])
        // je Bahn die kürzere Landestrecke, davon die längste Bahn
        lda = r.b.map { b in b.r.compactMap(\.lda).filter { $0 > 0 }.min() ?? 0 }.max() ?? 0
        let k = r.f.map(\.r).min() ?? 9; var f: [String] = []
        for e in r.f where e.r == k && !f.contains(e.v) { f.append(e.v) }
        funk = k < 5 ? f.prefix(2).joined(separator: " ") : ""
    }

    struct Block { let platz: Flugplatz, m: CGPoint, t: [String], k: CGRect?, g: CGFloat }

    /// Legt die Textblöcke fest, größere Plätze zuerst
    static func setzen(_ P: [Flugplatz], _ a: Ausschnitt) -> [Block] {
        guard a.z >= 10 else { return [] }
        var aus: [Block] = []; let g: CGFloat = a.z >= 12 ? 13 : 11, h = g + 3, s = Schrift.font(g, .semibold), d: CGFloat = a.z >= 12 ? 22 : 13
        let px = P.compactMap { p -> (Flugplatz, CGPoint)? in
            if p.icao.isEmpty && (a.z < 11 || p.roh.h == nil && p.funk.isEmpty && p.lda == 0) { return nil }
            let m = a.p(p.ort); return m.x > -80 && m.y > -60 && m.x < a.s.width + 80 && m.y < a.s.height + 60 ? (p, m) : nil
        }
        for (p, m) in px {
            let hoe = p.roh.h.map { "\(Int($0)) AMSL" } ?? "", u = [p.funk, p.lda > 0 ? "\(Int(p.lda))m" : ""].filter { !$0.isEmpty }.joined(separator: "  ")
            let t = (p.icao.isEmpty ? [p.name, [hoe, u].filter { !$0.isEmpty }.joined(separator: "  ")] : [p.icao + "  " + hoe] + (a.z >= 11 ? [p.name] : []) + [u]).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
            let w = t.map { Schrift.breite($0, s) }.max()! + 8, H = CGFloat(t.count) * h + 4
            let k = [CGPoint(x: m.x - w / 2, y: m.y + d), CGPoint(x: m.x + d, y: m.y + 2), CGPoint(x: m.x - d - w, y: m.y + 2), CGPoint(x: m.x - w / 2, y: m.y - d - H - 26)].map { CGRect(x: $0.x, y: $0.y, width: w, height: H) }
                .first { q in !aus.contains { $0.k?.trifft(q) ?? false } && !px.contains { $0.0 !== p && CGRect(x: $0.1.x - 8, y: $0.1.y - 8, width: 16, height: 16).trifft(q) } }
            aus.append(Block(platz: p, m: m, t: t, k: k, g: g))
        }
        return aus
    }
    static func zeichnen(_ c: CGContext, _ b: Block) {
        guard let k = b.k else { return }
        c.flaeche(CGPath(roundedRect: k, cornerWidth: 4, cornerHeight: 4, transform: nil), UIColor(white: 1, alpha: 0.82))
        for (i, t) in b.t.enumerated() { c.text(t, k.minX + 4, k.minY + 2 + (b.g + 3) * (CGFloat(i) + 0.5), Schrift.font(b.g, .semibold), UIColor(0x1b2fa8), lage: .links) }
    }

    func imBild(_ a: Ausschnitt) -> CGPoint? {
        guard a.z >= 8, !(icao.isEmpty && a.z < 10) else { return nil }
        let m = a.p(ort); return m.x > -12 && m.y > -12 && m.x < a.s.width + 12 && m.y < a.s.height + 12 ? m : nil
    }
    /// Platzzeichen mit Bahnrichtung
    func zeichen(_ c: CGContext, _ m: CGPoint, z: Int) {
        let r: CGFloat = z < 10 ? 5 : z < 12 ? 7 : 9, hart = roh.b.contains { b in ["ASPH", "CONC"].contains { (b.s ?? "").contains($0) } }
        let f = UIColor(roh.a != nil || icao.isEmpty ? 0x6b5a9a : roh.mil ? 0x4d5a2c : 0x0b6fa4), k = CGPath(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: 2 * r, height: 2 * r), transform: nil)
        c.linie(k, .white, 4.5); c.flaeche(k, hart ? f : .white); c.linie(k, f, 2)
        if let n = roh.b.first.flatMap({ Int($0.d.prefix { $0.isNumber }) }) {
            let w = Double(n) * 10 * .pi / 180, u = sin(w) * r * 0.75, v = -cos(w) * r * 0.75, p = CGMutablePath()
            p.move(to: CGPoint(x: m.x - u, y: m.y - v)); p.addLine(to: CGPoint(x: m.x + u, y: m.y + v)); c.linie(p, hart ? .white : f, 2.4)
        }
    }

    private static let belag = ["ASPH": "Asphalt", "CONC": "Beton", "GRASS": "Gras", "GRAVEL": "Kies", "SAND": "Sand", "WATER": "Wasser"]
    var angaben: [Angabe] {
        var a = Angabe(titel: [icao, name].filter { !$0.isEmpty }.joined(separator: " ")); a.zeilen = [roh.h.map { "Platzhöhe \($0.zahl) ft MSL" } ?? "Platzhöhe nicht angegeben"]
        if roh.mil { a.zeilen.append("Militärplatz, zivile Nutzung siehe AIP") }
        if roh.a == "s" { a.zeilen.append("Segelfluggelände") } else if roh.a == "u" { a.zeilen.append("UL-Gelände") }
        if roh.ppr { a.zeilen.append("PPR, Einzelheiten siehe AIP") }
        if roh.f.isEmpty { a.zeilen.append("Keine Frequenz angegeben") }
        a.tabelle = roh.f.map { [($0.c ?? "").isEmpty ? "Funk" : $0.c!, $0.v] }
        var aus = [a]
        func m(_ v: Double?) -> String { v.flatMap { $0 > 0 ? $0.zahl + " m" : nil } ?? "–" }
        for b in roh.b {
            var e = Angabe(titel: "Bahn " + b.d); let gr = b.l.map { $0.zahl + (b.w.map { " × " + $0.zahl } ?? "") + " m" }
            e.zeilen = [[Self.belag[b.s ?? ""], gr].compactMap { $0 }.joined(separator: ", ")].filter { !$0.isEmpty }
            let r = b.r.filter { ($0.tora ?? 0) > 0 || ($0.lda ?? 0) > 0 }
            if !r.isEmpty { e.tabelle = [["Richtung", "TORA", "LDA"]] + r.map { [$0.d, m($0.tora), m($0.lda)] } }
            aus.append(e)
        }
        if ausland { aus[aus.count - 1].klein = "open flightmaps, nicht amtlich" }
        return aus
    }
}
