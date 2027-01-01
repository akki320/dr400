import MapKit
import SwiftUI
import UIKit

/// Karte von MapKit mit eigenen Ebenen. Darüber liegen die Beschriftung und die eigene Position.
final class Kartenansicht: UIView, MKMapViewDelegate, UIGestureRecognizerDelegate {
    let karte = MKMapView()
    private let beschriftung = Beschriftung(), zeiger = Zeigerebene()
    private unowned let zustand: Zustand
    private var namen: Ortsnamen?, aufgebaut = "", grenzen = CGSize.zero, erste = true
    private let ziehen = UIPanGestureRecognizer(), zug = UIPanGestureRecognizer(), zeichnen = UIPanGestureRecognizer()
    private var gegriffen: Int?

    init(_ z: Zustand) {
        zustand = z
        super.init(frame: .zero)
        karte.delegate = self
        karte.isPitchEnabled = false; karte.isRotateEnabled = false; karte.showsCompass = false; karte.pointOfInterestFilter = .excludingAll
        karte.showsScale = true; karte.overrideUserInterfaceStyle = .light
        karte.setCameraBoundary(.init(mapRect: Self.rechteck(44.5, 1, 58, 20)), animated: false)
        addSubview(karte); addSubview(beschriftung); addSubview(zeiger)
        beschriftung.isUserInteractionEnabled = false; zeiger.isUserInteractionEnabled = false; clipsToBounds = true
        beschriftung.zustand = z; zeiger.zustand = z
        isAccessibilityElement = false; karte.accessibilityLabel = "Karte"

        let tipp = UITapGestureRecognizer(target: self, action: #selector(getippt)); tipp.delegate = self; tipp.name = "tipp"
        for (g, a) in [(ziehen, #selector(zieht)), (zug, #selector(bewegt)), (zeichnen, #selector(zeichnet))] { g.addTarget(self, action: a); g.delegate = self; g.maximumNumberOfTouches = g === zug ? 5 : 1 }
        for g in [tipp, ziehen, zug, zeichnen] { karte.addGestureRecognizer(g) }
    }
    required init?(coder: NSCoder) { fatalError() }

    private static func rechteck(_ s: Double, _ w: Double, _ n: Double, _ o: Double) -> MKMapRect {
        let a = MKMapPoint(.init(latitude: n, longitude: w)), b = MKMapPoint(.init(latitude: s, longitude: o))
        return MKMapRect(x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y)
    }

    // MARK: Lage

    /// Zoomstufe wie in der Web-App: Die Welt ist 256 · 2^zoom Punkte breit
    var zoom: Double { bounds.width > 0 ? 20 + log2(bounds.width / karte.visibleMapRect.width) : 7 }
    var faktor: Double { pow(2, zoom) }
    /// Linke obere Ecke in Weltkoordinaten
    var ecke: Welt { Welt(x: karte.visibleMapRect.minX / Geo.mk, y: karte.visibleMapRect.minY / Geo.mk) }
    func punkt(_ k: CLLocationCoordinate2D) -> CGPoint { let p = Geo.welt(k.latitude, k.longitude), e = ecke, f = faktor; return CGPoint(x: (p.x - e.x) * f, y: (p.y - e.y) * f) }
    func koordinate(_ p: CGPoint) -> CLLocationCoordinate2D { let e = ecke, f = faktor; return Geo.koordinate(Welt(x: e.x + p.x / f, y: e.y + p.y / f)) }
    var sichtbar: [CLLocationCoordinate2D] { [CGPoint.zero, CGPoint(x: bounds.maxX, y: 0), CGPoint(x: bounds.maxX, y: bounds.maxY), CGPoint(x: 0, y: bounds.maxY)].map(koordinate) }

    func zeige(_ k: CLLocationCoordinate2D, zoom z: Double, animiert: Bool = true) {
        let g = pow(2, 20 - z), m = MKMapPoint(k), b = bounds.width * g, h = bounds.height * g
        karte.setVisibleMapRect(MKMapRect(x: m.x - b / 2, y: m.y - h / 2, width: b, height: h), animated: animiert)
    }
    func zoomen(_ d: Double) { zeige(karte.centerCoordinate, zoom: max(5.5, min(hoechste, zoom + d))) }
    func zentrieren(_ k: CLLocationCoordinate2D) { karte.setCenter(k, animated: true) }
    private var hoechste: Double { zustand.sat ? 18 : 15 }

    private func grenzenSetzen() {
        func hoehe(_ z: Double) -> Double { bounds.height * pow(2, 20 - z) * MKMetersPerMapPointAtLatitude(51) / 2 / tan(.pi / 12) }
        karte.setCameraZoomRange(.init(minCenterCoordinateDistance: hoehe(hoechste + 0.3), maxCenterCoordinateDistance: hoehe(5.3)), animated: false)
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        karte.frame = bounds; zeiger.frame = bounds
        guard bounds.width > 0, grenzen != bounds.size else { return }
        grenzen = bounds.size; grenzenSetzen()
        if erste { erste = false; let a = zustand.ansicht; zeige(.init(latitude: a.0, longitude: a.1), zoom: a.2, animiert: false) }
        beschriftung.neu()
    }

    // MARK: Ebenen

    /// Nach jeder Änderung an Daten oder Ebenen
    func neu() {
        guard let b = zustand.bestand else { return }
        if namen == nil { namen = Ortsnamen(b.orte) }
        let s = "\(zustand.sat)|\(zustand.relief)|\(zustand.dfs)|\(ObjectIdentifier(b))"
        if s != aufgebaut {
            aufgebaut = s; karte.removeOverlays(karte.overlays)
            var e: [MKOverlay] = [Ebene(zustand.sat ? .satellit : .grund)]
            if zustand.sat { e += [Luftbildebene(), Ebene(.namen)] }
            if zustand.dfs { e.append(Ebene(.luftraum)) }
            karte.addOverlays(e, level: .aboveLabels); grenzenSetzen()
        }
        beschriftung.neu(); zeiger.setNeedsDisplay()
    }
    func zeigerNeu() { zeiger.setNeedsDisplay() }
    func luftbilderNeu() { for o in karte.overlays where o is Luftbildebene { (karte.renderer(for: o) as? MKTileOverlayRenderer)?.reloadData() } }

    func mapView(_ m: MKMapView, rendererFor o: MKOverlay) -> MKOverlayRenderer {
        if let t = o as? MKTileOverlay { return MKTileOverlayRenderer(tileOverlay: t) }
        guard let e = o as? Ebene, let b = zustand.bestand, let n = namen else { return MKOverlayRenderer(overlay: o) }
        switch e.art {
        case .grund: return OSMZeichner(e, namen: n, relief: zustand.relief)
        case .satellit: return SatellitZeichner(overlay: e)
        case .namen: return OSMZeichner(e, namen: n, relief: false, nurNamen: true)
        case .luftraum: return LuftraumZeichner(e, b.luft, sat: zustand.sat)
        }
    }
    func mapViewDidChangeVisibleRegion(_ m: MKMapView) { beschriftung.mitziehen(); zeiger.setNeedsDisplay() }
    func mapView(_ m: MKMapView, regionDidChangeAnimated a: Bool) {
        guard !erste else { return }
        beschriftung.neuWennNoetig(); let c = m.centerCoordinate; zustand.ansicht = (c.latitude, c.longitude, zoom)
    }

    // MARK: Gesten

    override func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        if zustand.zeichnet { return g === zeichnen }
        if g === zeichnen { return false }
        if g === ziehen { gegriffen = zustand.misst ? zustand.messpunkte.indices.min { abstand($0, g) < abstand($1, g) }.flatMap { abstand($0, g) < 26 ? $0 : nil } : nil; return gegriffen != nil }
        return true
    }
    private func abstand(_ i: Int, _ g: UIGestureRecognizer) -> Double {
        var p = g.location(in: self); if let w = g as? UIPanGestureRecognizer { let t = w.translation(in: self); p.x -= t.x; p.y -= t.y }
        let q = punkt(zustand.messpunkte[i]); return hypot(p.x - q.x, p.y - q.y)
    }
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith o: UIGestureRecognizer) -> Bool { g === zug }
    /// Doppeltipp zum Zoomen geht vor
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRequireFailureOf o: UIGestureRecognizer) -> Bool { g.name == "tipp" && (o as? UITapGestureRecognizer)?.numberOfTapsRequired == 2 }
    /// Messpunkt ziehen und Gebiet zeichnen gehen vor dem Verschieben der Karte
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy o: UIGestureRecognizer) -> Bool { (g === ziehen || g === zeichnen) && o is UIPanGestureRecognizer && o !== zug && o !== ziehen && o !== zeichnen }

    @objc private func bewegt(_ g: UIPanGestureRecognizer) { if g.state == .began, gegriffen == nil { zustand.folgt = false } }
    @objc private func zieht(_ g: UIPanGestureRecognizer) {
        if let i = gegriffen, zustand.messpunkte.indices.contains(i) { zustand.messpunkte[i] = koordinate(g.location(in: self)) }
        if g.state == .ended || g.state == .cancelled { gegriffen = nil }
    }
    @objc private func zeichnet(_ g: UIPanGestureRecognizer) {
        let k = koordinate(g.location(in: self))
        switch g.state {
        case .began: zustand.umriss = [k]
        case .changed: if let l = zustand.umriss.last { let a = punkt(l), b = g.location(in: self); if hypot(a.x - b.x, a.y - b.y) > 4 { zustand.umriss.append(k) } }
        default: if zustand.umriss.count < 4 { zustand.umriss = [] }
        }
        zeiger.setNeedsDisplay()
    }
    @objc private func getippt(_ g: UITapGestureRecognizer) { tipp(g.location(in: self)) }
    func tipp(_ p: CGPoint) {
        endEditing(true); window?.endEditing(true)
        if zustand.zeichnet { return }
        zustand.sucheOffen = false
        if zustand.misst { zustand.messpunkte.append(koordinate(p)); return }
        if zustand.ebenenOffen { zustand.ebenenOffen = false; return }
        zustand.angaben = beschriftung.angaben(convert(p, to: beschriftung), welt: { let k = koordinate(p); return Geo.welt(k.latitude, k.longitude) }())
        zustand.marke = zustand.angaben.isEmpty ? nil : koordinate(p); zeiger.setNeedsDisplay()
    }
}

struct Karte: UIViewRepresentable {
    let zustand: Zustand
    func makeUIView(context: Context) -> Kartenansicht { let k = Kartenansicht(zustand); zustand.karte = k; k.neu(); return k }
    func updateUIView(_ v: Kartenansicht, context: Context) {}
}

// MARK: - Beschriftung

/// Zeichen und Texte. Werden beim Verschieben mitgezogen und danach neu gesetzt, damit sie immer gerade und scharf im Bild stehen.
final class Beschriftung: UIView {
    weak var zustand: Zustand?
    private var karte: Kartenansicht? { superview as? Kartenansicht }
    private var ausschnitt: Ausschnitt?
    private var bloecke: [Flugplatz.Block] = [], zeichen: [(Flugplatz, CGPoint)] = [], punkte: [(Luftraum, CGPoint)] = [], hind: [(g: Hindernisse.Gruppe, m: CGPoint)] = [], strecken: [Strecke] = []
    private static let rand = 0.2

    override init(frame: CGRect) { super.init(frame: frame); isOpaque = false; backgroundColor = .clear; layer.anchorPoint = .zero; contentMode = .redraw }
    required init?(coder: NSCoder) { fatalError() }

    func neu() {
        guard let k = karte, k.bounds.width > 0 else { return }
        let b = k.bounds.size, f = k.faktor, e = k.ecke, dx = (b.width * Self.rand).rounded(), dy = (b.height * Self.rand).rounded()
        ausschnitt = Ausschnitt(z: max(6, Int(k.zoom.rounded())), f: f, o: CGPoint(x: e.x * f - dx, y: e.y * f - dy), s: CGSize(width: b.width + 2 * dx, height: b.height + 2 * dy))
        transform = .identity; bounds = CGRect(origin: .zero, size: ausschnitt!.s); center = CGPoint(x: -dx, y: -dy)
        setNeedsDisplay()
    }
    /// Kleine Verschiebungen, etwa beim Folgen im Flug, brauchen kein neues Bild
    func neuWennNoetig() {
        guard let a = ausschnitt, let k = karte else { return neu() }
        let e = k.ecke, b = k.bounds.size, x = e.x * a.f - a.o.x - (a.s.width - b.width) / 2, y = e.y * a.f - a.o.y - (a.s.height - b.height) / 2
        if abs(k.faktor / a.f - 1) > 0.001 || abs(x) > b.width * 0.08 || abs(y) > b.height * 0.08 { neu() }
    }
    func mitziehen() {
        guard let a = ausschnitt, let k = karte else { return }
        let f = k.faktor, s = f / a.f, e = k.ecke, x = a.o.x * s - e.x * f, y = a.o.y * s - e.y * f
        if s < 0.7 || s > 1.45 || x > 2 || y > 2 || x + a.s.width * s < k.bounds.width - 2 || y + a.s.height * s < k.bounds.height - 2 { return neu() }
        center = CGPoint(x: x, y: y); transform = CGAffineTransform(scaleX: s, y: s)
    }

    override func draw(_ r: CGRect) {
        guard let c = UIGraphicsGetCurrentContext(), let a = ausschnitt, let z = zustand, let b = z.bestand, let k = karte else { return }
        #if DEBUG
        let beginn = CACurrentMediaTime(); defer { protokoll("ZEIT Beschriftung Stufe \(a.z): \(Int((CACurrentMediaTime() - beginn) * 1000)) ms") }
        #endif
        bloecke = z.platz ? Flugplatz.setzen(b.plaetze, a) : []
        if z.relief { Hoehenfeld.zeichnen(c, a, b.felder, sat: z.sat) }
        strecken = z.vfr ? b.strecken.filter { $0.imBild(a) } : []; Strecke.zeichnen(c, a, strecken)
        hind = z.hind && a.z >= 9 ? b.hindernisse.gruppen(a.z).compactMap { g in let m = a.p(g.ort); return m.x > -30 && m.y > -30 && m.x < a.s.width + 30 && m.y < a.s.height + 30 ? (g, m) : nil } : []
        zeichen = z.platz ? b.plaetze.compactMap { p in p.imBild(a).map { (p, $0) } } : []
        punkte = z.dfs ? b.punkte.compactMap { p in p.imBild(a).map { (p, $0) } } : []
        var sperr = bloecke.compactMap(\.k) + zeichen.map { CGRect(x: $0.1.x - 9, y: $0.1.y - 9, width: 18, height: 18) } + punkte.map { CGRect(x: $0.1.x - 8, y: $0.1.y - 8, width: 16, height: 16) }
        var schilder: [Luftraum.Schild] = []
        if z.dfs { // nur der sichtbare Teil zählt, sonst stünden Beschriftungen außerhalb des Bildes oder unter den Tasten
            let s = k.bounds.size, d = CGPoint(x: (a.s.width - s.width) / 2, y: (a.s.height - s.height) / 2), i = k.safeAreaInsets
            let frei = [CGRect(x: 0, y: 0, width: s.width, height: i.top + 62), CGRect(x: s.width - i.right - 66, y: 0, width: 66 + i.right, height: i.top + 320), CGRect(x: 0, y: s.height - i.bottom - 24, width: s.width, height: 60)]
            schilder = Luftraum.setzen(b.luft, Ausschnitt(z: a.z, f: a.f, o: CGPoint(x: a.o.x + d.x, y: a.o.y + d.y), s: s), sperr: sperr.map { $0.offsetBy(dx: -d.x, dy: -d.y) } + frei, hindernisse: hind.map { CGPoint(x: $0.m.x - d.x, y: $0.m.y - d.y) })
            for j in schilder.indices { schilder[j].k = schilder[j].k.offsetBy(dx: d.x, dy: d.y) }
            sperr += schilder.map(\.k)
        }
        for (p, m) in punkte { p.zeichen(c, m, z: a.z, belegt: &sperr) }
        for (p, m) in zeichen { p.zeichen(c, m, z: a.z) }
        if z.hind { b.hindernisse.zeichnen(c, a, hind, sperr: sperr) }
        Strecke.texte(c, a, strecken, sperr: &sperr)
        for s in schilder { Luftraum.zeichnen(c, s) }
        for p in bloecke { Flugplatz.zeichnen(c, p) }
    }

    // MARK: Antippen

    func angaben(_ q: CGPoint, welt w: Welt) -> [Angabe] {
        guard let a = ausschnitt, let z = zustand, let b = z.bestand else { return [] }
        func d(_ p: CGPoint) -> Double { hypot(p.x - q.x, p.y - q.y) }
        let h = hind.map { ($0.g, d(CGPoint(x: $0.m.x, y: $0.m.y - 8))) }.min { $0.1 < $1.1 }.flatMap { $0.1 < 24 ? $0 : nil }
        var aus: [Angabe] = []
        var platz = bloecke.first { $0.k?.contains(q) ?? false }?.platz
        if platz == nil, h == nil || h!.1 > 14 { platz = bloecke.first { d($0.m) < 22 }?.platz ?? zeichen.first { d($0.1) < 14 }?.0 }
        if let platz { aus = platz.angaben } else if let h, !z.dfs || h.1 <= 14 { aus = [Hindernisse.angabe(h.0)] } else {
            aus = strecken.filter { $0.abstand(q, a) < 9 }.prefix(6).map(\.angabe)
            if z.dfs {
                if let p = punkte.map({ ($0.0, d($0.1)) }).min(by: { $0.1 < $1.1 }), p.1 < 18 { aus = [p.0.angabe] } else {
                    let T = b.luft.filter { $0.enthaelt(w) }, e = min(2500, T.filter { $0.art == .e }.map(\.unten).min() ?? 2500), fis = T.filter { $0.art == .fis }
                    aus += (T.filter { $0.art != .e && $0.art != .fis } + b.punkte.filter { $0.enthaelt(w) }).sorted { $0.unten < $1.unten }.map(\.angabe)
                    if !fis.isEmpty { aus.append(Angabe(titel: "Luftraum E", zeilen: ["ab \(e.zahl) ft über Grund, soweit oben nichts anderes steht"])) }
                    aus += fis.map(\.angabe)
                }
            }
        }
        if z.relief, let m = Gelaende.hoehe(w) {
            var g = Angabe(titel: "Gelände", zeilen: ["hier etwa \((ceil(m / 0.3048 / 10) * 10).zahl) ft MSL"])
            let k = Geo.koordinate(w)
            if a.z < 12, let f = b.felder.first(where: { k.latitude >= $0.lat && k.latitude < $0.lat + 0.5 && k.longitude >= $0.lon && k.longitude < $0.lon + 0.5 }) { g.zeilen.append("Feld 30′ × 30′: \((f.hundert * 100).zahl) ft MSL" + (f.ganz ? "" : ", ohne Hindernisse im Ausland")) }
            aus.append(g)
        }
        return aus
    }
}

// MARK: - Position, Messen, Zeichnen

final class Zeigerebene: UIView {
    weak var zustand: Zustand?
    override init(frame: CGRect) { super.init(frame: frame); isOpaque = false; backgroundColor = .clear; contentMode = .redraw }
    required init?(coder: NSCoder) { fatalError() }

    private static let magenta = UIColor(0xd1007f), blau = UIColor(0x007aff)

    override func draw(_ r: CGRect) {
        guard let c = UIGraphicsGetCurrentContext(), let z = zustand, let k = superview as? Kartenansicht else { return }
        c.setLineJoin(.round); c.setLineCap(.round)
        func weg(_ p: [CLLocationCoordinate2D], zu: Bool = false) -> CGPath { let q = CGMutablePath(); if p.count > 1 { q.addLines(between: p.map(k.punkt)); if zu { q.closeSubpath() } }; return q }
        func kreis(_ m: CGPoint, _ r: CGFloat) -> CGPath { CGPath(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: 2 * r, height: 2 * r), transform: nil) }
        if z.zeichnet, z.umriss.count > 1 {
            let p = weg(z.umriss, zu: true); c.flaeche(p, Self.blau.withAlphaComponent(0.25)); c.linie(p, .white, 7); c.linie(p, Self.blau, 4)
        }
        let m = z.messpunkte
        if !m.isEmpty {
            let p = weg(m); c.linie(p, UIColor(white: 1, alpha: 0.9), 8); c.linie(p, Self.magenta, 4)
            for i in 1..<max(1, m.count) {
                let a = k.punkt(m[i - 1]), e = k.punkt(m[i]); if hypot(a.x - e.x, a.y - e.y) < 90 { continue }
                let b = Geo.bein(m[i - 1], m[i]), t = "\(b.kurs.kurs)° \(b.nm.eineStelle) NM", f = Schrift.font(13, .semibold), w = Schrift.breite(t, f) + 14, x = (a.x + e.x) / 2, y = (a.y + e.y) / 2
                c.flaeche(CGPath(roundedRect: CGRect(x: x - w / 2, y: y - 12, width: w, height: 24), cornerWidth: 6, cornerHeight: 6, transform: nil), .white); c.text(t, x, y, f, UIColor(0x111111))
            }
            for q in m { let g = kreis(k.punkt(q), 7); c.flaeche(g, Self.magenta); c.linie(g, .white, 3) }
        }
        if let q = z.marke { let g = kreis(k.punkt(q), z.markeGross ? 26 : 6); c.linie(g, .white, z.markeGross ? 7 : 5); c.linie(g, UIColor(0xff3b30), z.markeGross ? 4 : 2.5) }
        guard z.gpsAn, let o = z.standort.ort else { return }
        let alt = z.standort.veraltet, farbe = alt ? UIColor(0x8e8e93) : Self.blau, s = k.punkt(o.coordinate)
        let rad = o.horizontalAccuracy / MKMetersPerMapPointAtLatitude(o.coordinate.latitude) / Geo.mk * k.faktor
        if rad > 10, rad < 3000 { c.flaeche(kreis(s, rad), Self.blau.withAlphaComponent(0.1)); c.linie(kreis(s, rad), Self.blau, 1) }
        guard let t = z.standort.track else { c.flaeche(kreis(s, 10), farbe); c.linie(kreis(s, 10), .white, 4); return }
        if !alt, o.speed * 1.943844 > 25 { // Strecke der nächsten 5 Minuten
            let p = weg([o.coordinate, Geo.ziel(o.coordinate, kurs: t, nm: o.speed * 1.943844 / 12)]); c.linie(p, .white, 6); c.linie(p, Self.blau, 3)
        }
        let d = CGAffineTransform(translationX: s.x, y: s.y).rotated(by: t * .pi / 180), p = CGMutablePath()
        p.addLines(between: [CGPoint(x: 0, y: -17), CGPoint(x: 13, y: 15), CGPoint(x: 0, y: 8), CGPoint(x: -13, y: 15)], transform: d); p.closeSubpath()
        c.linie(p, .white, 6); c.flaeche(p, farbe)
    }
}
