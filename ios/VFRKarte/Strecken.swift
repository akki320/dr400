import UIKit

/// Platzrunden und VFR-Strecken von open flightmaps. Nicht amtlich.
final class Strecke: @unchecked Sendable {
    struct Stil { let name: String, farbe: UIColor, w: CGFloat, strich: [CGFloat] }
    private static let rot = UIColor(0xd0021b)
    static let stile: [String: Stil] = ["m": Stil(name: "Platzrunde Motorflug", farbe: UIColor(0x0c3c9c), w: 2.2, strich: []), "g": Stil(name: "Platzrunde Segelflug", farbe: UIColor(0x7b3fa0), w: 1.5, strich: [6, 4]),
        "u": Stil(name: "Platzrunde UL", farbe: UIColor(0x00787a), w: 1.7, strich: []), "an": Stil(name: "VFR-Anflugstrecke", farbe: rot, w: 2.2, strich: [1, 5]), "ab": Stil(name: "VFR-Abflugstrecke", farbe: rot, w: 2.2, strich: [1, 5]),
        "tr": Stil(name: "VFR-Strecke", farbe: rot, w: 2.2, strich: [1, 5]), "ho": Stil(name: "VFR-Warteraum", farbe: rot, w: 2, strich: [1, 5])]
    let art: String, platz, name: String, oben, unten: String?, punkte: [Welt], rahmen: CGRect, stil: Stil
    var runde: Bool { "mgu".contains(art) }

    init?(_ r: RohStrecke) {
        guard let s = Self.stile[r.r] else { return nil }
        stil = s; art = r.r; platz = r.a ?? ""; name = r.n ?? ""; oben = r.o; unten = r.u; punkte = differenzen(r.g).map { Geo.welt($0.0, $0.1) }
        guard punkte.count > 1 else { return nil }
        let x = punkte.map(\.x), y = punkte.map(\.y)
        rahmen = CGRect(x: x.min()!, y: y.min()!, width: x.max()! - x.min()!, height: y.max()! - y.min()!)
    }
    func imBild(_ a: Ausschnitt) -> Bool {
        a.z >= (runde ? 11 : 9) && rahmen.maxX * a.f > a.o.x && rahmen.minX * a.f < a.o.x + a.s.width && rahmen.maxY * a.f > a.o.y && rahmen.minY * a.f < a.o.y + a.s.height
    }
    private var laengste: (Welt, Welt, Double) {
        (1..<punkte.count).map { (punkte[$0 - 1], punkte[$0], hypot(punkte[$0].x - punkte[$0 - 1].x, punkte[$0].y - punkte[$0 - 1].y)) }.max { $0.2 < $1.2 }!
    }
    static func zeichnen(_ c: CGContext, _ a: Ausschnitt, _ S: [Strecke]) {
        let k: CGFloat = a.z < 10 ? 0.75 : a.z < 12 ? 1 : 1.25
        let P = S.map { s in let p = CGMutablePath(); p.addLines(between: s.punkte.map(a.p)); return (s, p) }
        c.setLineJoin(.round); c.setLineCap(.round)
        for (s, p) in P { c.linie(p, UIColor(white: 1, alpha: 0.75), (s.stil.w + 2.2) * k) }
        for (s, p) in P {
            c.linie(p, s.stil.farbe, s.stil.w * k, s.stil.strich.map { $0 * k })
            guard a.z >= 10, s.art == "an" || s.art == "ab" else { continue }
            let (u, v, l) = s.laengste; if l * a.f < 26 { continue }
            let m = a.p(Welt(x: u.x * 0.4 + v.x * 0.6, y: u.y * 0.4 + v.y * 0.6)), q = CGMutablePath(), t = CGAffineTransform(translationX: m.x, y: m.y).rotated(by: atan2(v.y - u.y, v.x - u.x))
            q.addLines(between: [CGPoint(x: 6 * k, y: 0), CGPoint(x: -5 * k, y: -4.5 * k), CGPoint(x: -5 * k, y: 4.5 * k)], transform: t); q.closeSubpath()
            c.linie(q, .white, 2); c.flaeche(q, s.stil.farbe)
        }
    }
    static func texte(_ c: CGContext, _ a: Ausschnitt, _ S: [Strecke], sperr: inout [CGRect]) {
        guard a.z >= 11 else { return }
        var da = Set<String>(); let f = Schrift.font(10, .bold)
        for s in S {
            let t = s.runde ? s.oben.map(Luftraum.kurz) ?? "" : [s.unten.flatMap { $0 != s.oben ? "ab " + Luftraum.kurz($0) : nil }, s.oben.map { "max " + Luftraum.kurz($0) }].compactMap { $0 }.joined(separator: " ")
            if t.isEmpty || da.contains(s.platz + t + s.art) { continue }
            let (u, v, l) = s.laengste; if l * a.f < 24 { continue }
            let m = a.p(Welt(x: (u.x + v.x) / 2, y: (u.y + v.y) / 2)), w = Schrift.breite(t, f) + 4, k = CGRect(x: m.x - w / 2, y: m.y - 6, width: w, height: 12)
            if sperr.contains(where: k.trifft) { continue }
            da.insert(s.platz + t + s.art); sperr.append(k); c.text(t, m.x, m.y, f, s.stil.farbe, rand: UIColor(white: 1, alpha: 0.95), dicke: 3.5)
        }
    }
    func abstand(_ p: CGPoint, _ a: Ausschnitt) -> Double {
        (1..<punkte.count).map { i in
            let u = a.p(punkte[i - 1]), v = a.p(punkte[i]), dx = v.x - u.x, dy = v.y - u.y, l = dx * dx + dy * dy, t = max(0, min(1, ((p.x - u.x) * dx + (p.y - u.y) * dy) / (l == 0 ? 1 : l)))
            return hypot(u.x + t * dx - p.x, u.y + t * dy - p.y)
        }.min()!
    }
    var angabe: Angabe {
        let h = runde ? oben.map(Luftraum.lang) : [unten.map { "mindestens " + Luftraum.lang($0) }, oben.map { "höchstens " + Luftraum.lang($0) }].compactMap { $0 }.joined(separator: ", ")
        return Angabe(titel: [platz, ["TFC", "GLIDER", "UL"].contains(name) ? "" : name].filter { !$0.isEmpty }.joined(separator: " "), zeilen: [stil.name, h.flatMap { $0.isEmpty ? nil : $0 } ?? "Höhe nicht angegeben"], klein: "open flightmaps, nicht amtlich")
    }
}
