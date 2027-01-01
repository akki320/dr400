import UIKit

struct Hindernis { let lat, lon: Double, ort: Welt, msl, agl: Int, art: Character, licht: Bool, name: String }

/// Amtliche Hindernisse der DFS. Nahe Hindernisse werden je Stufe zu einem Zeichen mit der größten Höhe zusammengefasst.
final class Hindernisse: @unchecked Sendable {
    final class Gruppe { let ort: Welt; var o: [Hindernis]; var licht, hoch: Bool; init(_ h: Hindernis) { ort = h.ort; o = [h]; licht = h.licht; hoch = h.agl >= 1000 } }
    let alle: [Hindernis]
    let leitungen: [(Welt, Welt)]
    private var gemerkt: [Int: [Gruppe]] = [:] // nur im Hauptthread benutzt

    private static let arten: [Character: String] = ["w": "Windrad", "h": "Hochspannungsmast", "s": "Schornstein", "a": "Mast oder Antenne", "t": "Turm", "g": "Bauwerk", "c": "Kran", "b": "Seilbahn", "k": "Kabel über Tal", "x": "Sonstiges Hindernis"]

    /// Aufbau der Zeilen: siehe karte/hindernisdaten.js
    init(_ d: String, stand: Int) {
        var O: [Hindernis] = [], K: [(Welt, Welt)] = []
        for z in d.split(separator: "\n") {
            let q = z.split(separator: "|"); guard let name = q.first.map(String.init) else { continue }
            var vor: Hindernis?
            for e in q.dropFirst() {
                let p = e.split(separator: ","); guard p.count == 5, let a = Double(p[0]), let b = Double(p[1]), let m = Int(p[2]), let g = Int(p[3]), let maske = p[4].last?.wholeNumberValue, maske >> stand & 1 == 1, let art = p[4].first else { continue }
                let la = 46 + a / 1e5, lo = 5 + b / 1e5, h = Hindernis(lat: la, lon: lo, ort: Geo.welt(la, lo), msl: m, agl: g, art: art, licht: p[4].dropFirst().first == "l", name: name)
                O.append(h)
                if "hkb".contains(art) {
                    if let v = vor, hypot((la - v.lat) * 111.2, (lo - v.lon) * 71) <= (name.hasPrefix("SEIL") ? 3.5 : 1) { K.append((v.ort, h.ort)) }
                    vor = h
                }
            }
        }
        alle = O.enumerated().sorted { ($1.element.msl, $0.offset) < ($0.element.msl, $1.offset) }.map(\.element); leitungen = K
    }

    /// Je Stufe einmal für ganz Deutschland, damit sich beim Verschieben nichts ändert
    func gruppen(_ z: Int) -> [Gruppe] {
        if let g = gemerkt[z] { return g }
        let R: Double = z >= 12 ? 16 : 26, f = pow(2, Double(z)); var netz: [Int: [Gruppe]] = [:], aus: [Gruppe] = []
        for h in alle {
            let px = h.ort.x * f, py = h.ort.y * f, x = Int(px / R), y = Int(py / R); var g: Gruppe?
            suche: for i in -1...1 { for j in -1...1 { for e in netz[(x + i) << 28 | (y + j)] ?? [] where hypot(e.ort.x * f - px, e.ort.y * f - py) < R { g = e; break suche } } }
            if let g { g.o.append(h); g.licht = g.licht || h.licht; g.hoch = g.hoch || h.agl >= 1000 } else { let n = Gruppe(h); aus.append(n); netz[x << 28 | y, default: []].append(n) }
        }
        gemerkt[z] = aus; return aus
    }

    func zeichnen(_ c: CGContext, _ a: Ausschnitt, _ sicht: [(g: Gruppe, m: CGPoint)], sperr: [CGRect]) {
        c.setLineJoin(.round); c.setLineCap(.round)
        if a.z >= 10 {
            let p = CGMutablePath()
            for (u, v) in leitungen { let s = a.p(u), e = a.p(v); if max(s.x, e.x) < 0 || min(s.x, e.x) > a.s.width || max(s.y, e.y) < 0 || min(s.y, e.y) > a.s.height { continue }; p.move(to: s); p.addLine(to: e) }
            c.linie(p, .white, 5); c.linie(p, UIColor(0x111111), 2, [10, 5])
        }
        for s in sicht { Self.zeichen(c, s.m, s.g, a.z >= 10 ? 1 : 0.72) }
        guard a.z >= 10 else { return }
        let f = Schrift.font(11, .semibold); var belegt = sicht.map { CGRect(x: $0.m.x - 7, y: $0.m.y - 17, width: 14, height: 19) } + sperr
        for s in sicht { // oben MSL, darunter in Klammern über Grund
            let o = s.g.o[0], t = [String(o.msl)] + (o.agl > 0 ? ["(\(o.agl))"] : []), w = t.map { Schrift.breite($0, f) }.max()!, h = CGFloat(t.count) * 12
            guard let b = [CGPoint(x: s.m.x + 9, y: s.m.y - 15), CGPoint(x: s.m.x - 9 - w, y: s.m.y - 15), CGPoint(x: s.m.x - w / 2, y: s.m.y + 4)].map({ CGRect(x: $0.x, y: $0.y, width: w, height: h) }).first(where: { b in !belegt.contains { b.trifft($0) } }) else { continue }
            belegt.append(b)
            for (i, q) in t.enumerated() { c.text(q, b.minX, b.minY + 6 + CGFloat(i) * 12, f, UIColor(0x111111), rand: .white, dicke: 3.5, lage: .links) }
        }
    }

    /// Zeichen wie auf der ICAO-Karte: Λ mit Punkt am Fuß, doppelt für Gruppen, Strahlen für Befeuerung. Windräder mit Rotor
    private static func zeichen(_ c: CGContext, _ m: CGPoint, _ g: Gruppe, _ f: CGFloat) {
        let p = CGMutablePath(), wind = g.o[0].art == "w", h = 15 * f, b = 4.5 * f, farbe = UIColor(g.hoch ? 0xc00000 : 0x111111)
        func l(_ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) { p.move(to: CGPoint(x: x0, y: y0)); p.addLine(to: CGPoint(x: x1, y: y1)) }
        for d in g.o.count > 1 ? [-3.5 * f, 3.5 * f] : [0] {
            let x = m.x + d
            if wind { let t = m.y - h * 0.8; l(x, m.y, x, t); for w in [-90.0, 30, 150] { l(x, t, x + 6 * f * cos(w * .pi / 180), t + 6 * f * sin(w * .pi / 180)) } } else { l(x - b, m.y, x, m.y - h); p.addLine(to: CGPoint(x: x + b, y: m.y)) }
        }
        if g.licht, f == 1 { let t = m.y - h - (wind ? 3 : 1); for w in [-150.0, -90, -30] { let u = cos(w * .pi / 180), v = sin(w * .pi / 180); l(m.x + u * 5, t + v * 5, m.x + u * 8, t + v * 8) } }
        c.linie(p, .white, 4.5 * f); c.linie(p, farbe, 1.7 * f); c.flaeche(CGPath(ellipseIn: CGRect(x: m.x - 1.8 * f, y: m.y - 1.8 * f, width: 3.6 * f, height: 3.6 * f), transform: nil), farbe)
    }

    static func angabe(_ g: Gruppe) -> Angabe {
        let a = g.o[0]
        if g.o.count == 1 { return Angabe(titel: arten[a.art] ?? "Hindernis", zeilen: ["Spitze \(a.msl.zahl) ft MSL", a.agl > 0 ? "\(a.agl.zahl) ft über Grund" : "Höhe über Grund unbekannt", a.licht ? "befeuert" : "keine Befeuerung angegeben"], klein: a.name) }
        let gr = g.o.map(\.agl).max()!, n = Dictionary(grouping: g.o, by: \.art).map { ((arten[$0.key] ?? "Hindernis"), $0.value.count) }.sorted { $0.1 > $1.1 }
        return Angabe(titel: "\(g.o.count) Hindernisse", zeilen: ["Höchste Spitze \(a.msl.zahl) ft MSL"] + (gr > 0 ? ["Größte Höhe über Grund \(gr.zahl) ft"] : []) + n.map { "\($0.0): \($0.1)" })
    }
}
