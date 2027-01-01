import CoreLocation
import CoreText
import MapKit
import UIKit

/// Weltkoordinaten wie in der Web-App: Mercator, Stufe 0 hat 256 × 256 Punkte.
typealias Welt = CGPoint

enum Geo {
    /// Kartenpunkte von MapKit je Punkt der Stufe 0
    static let mk = MKMapSize.world.width / 256

    static func welt(_ lat: Double, _ lon: Double) -> Welt {
        let s = sin(lat * .pi / 180)
        return Welt(x: (lon + 180) / 360 * 256, y: (0.5 - log((1 + s) / (1 - s)) / (4 * .pi)) * 256)
    }
    static func koordinate(_ w: Welt) -> CLLocationCoordinate2D {
        MKMapPoint(x: w.x * mk, y: w.y * mk).coordinate
    }
    /// Entfernung in NM und Kurs wie mit dem Kursdreieck am mittleren Meridian
    static func bein(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> (nm: Double, kurs: Double) {
        let r = Double.pi / 180, p1 = a.latitude * r, p2 = b.latitude * r, dl = (b.longitude - a.longitude) * r
        let h = pow(sin((p2 - p1) / 2), 2) + cos(p1) * cos(p2) * pow(sin(dl / 2), 2)
        let k = atan2(dl, asinh(tan(p2)) - asinh(tan(p1))) / r
        return (2 * asin(sqrt(h)) * 6371.0088 / 1.852, (k + 360).truncatingRemainder(dividingBy: 360))
    }
    static func ziel(_ a: CLLocationCoordinate2D, kurs: Double, nm: Double) -> CLLocationCoordinate2D {
        let r = Double.pi / 180, d = nm / 60 * r, la = a.latitude * r, t = kurs * r
        let b = asin(sin(la) * cos(d) + cos(la) * sin(d) * cos(t))
        let l = a.longitude + atan2(sin(t) * sin(d) * cos(la), cos(d) - sin(la) * sin(b)) / r
        return .init(latitude: b / r, longitude: l)
    }
}

extension Double {
    /// Ganze Zahl mit deutschem Tausenderpunkt
    var zahl: String { Int(self.rounded()).zahl }
    /// Kurs dreistellig, Nord als 360
    var kurs: String { let k = Int(rounded()) % 360; return String(format: "%03d", k == 0 ? 360 : k) }
    var eineStelle: String { String(format: "%.1f", self).replacingOccurrences(of: ".", with: ",") }
}
extension Int {
    private static let format: NumberFormatter = {
        let f = NumberFormatter(); f.numberStyle = .decimal; f.locale = Locale(identifier: "de_DE"); return f
    }()
    var zahl: String { Int.format.string(from: self as NSNumber) ?? String(self) }
}

extension UIColor {
    convenience init(_ hex: UInt32, _ a: CGFloat = 1) {
        self.init(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: a)
    }
}

extension CGRect {
    /// Überschneidung ohne Berührung
    func trifft(_ b: CGRect) -> Bool { minX < b.maxX && b.minX < maxX && minY < b.maxY && b.minY < maxY }
}

/// Sichtbarer Ausschnitt beim Zeichnen: Stufe für die Regeln, genauer Faktor für die Lage
struct Ausschnitt {
    let z: Int
    let f: Double
    let o: CGPoint
    let s: CGSize
    func p(_ w: Welt) -> CGPoint { CGPoint(x: w.x * f - o.x, y: w.y * f - o.y) }
}

// MARK: - Text

/// Schrift mit Zwischenspeicher. Wird auch von den Zeichen-Threads der Karte benutzt.
enum Schrift {
    final class Zeile { let line: CTLine; let breite: CGFloat; init(_ l: CTLine, _ b: CGFloat) { line = l; breite = b } }
    private static let zeilen: NSCache<NSString, Zeile> = { let c = NSCache<NSString, Zeile>(); c.countLimit = 20000; return c }()

    static func font(_ g: CGFloat, _ w: UIFont.Weight, kursiv: Bool = false) -> UIFont {
        kursiv ? .italicSystemFont(ofSize: g) : .systemFont(ofSize: g, weight: w)
    }
    static func zeile(_ t: String, _ f: UIFont) -> Zeile {
        let k = "\(f.fontName)|\(f.pointSize)|\(t)" as NSString
        if let z = zeilen.object(forKey: k) { return z }
        let a: [NSAttributedString.Key: Any] = [.font: f, NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true]
        let l = CTLineCreateWithAttributedString(NSAttributedString(string: t, attributes: a))
        let z = Zeile(l, CGFloat(CTLineGetTypographicBounds(l, nil, nil, nil)))
        zeilen.setObject(z, forKey: k)
        return z
    }
    static func breite(_ t: String, _ f: UIFont) -> CGFloat { zeile(t, f).breite }
}

extension CGContext {
    enum Lage { case links, mitte }
    /// Text mit Rand, senkrecht auf y zentriert
    func text(_ t: String, _ x: CGFloat, _ y: CGFloat, _ f: UIFont, _ farbe: UIColor, rand: UIColor? = nil, dicke: CGFloat = 3, lage: Lage = .mitte) {
        let z = Schrift.zeile(t, f), p = CGPoint(x: lage == .mitte ? x - z.breite / 2 : x, y: y + f.capHeight / 2)
        saveGState()
        textMatrix = CGAffineTransform(scaleX: 1, y: -1)
        setLineJoin(.round); setLineDash(phase: 0, lengths: [])
        if let rand {
            setTextDrawingMode(.stroke); setLineWidth(dicke); setStrokeColor(rand.cgColor)
            textPosition = p; CTLineDraw(z.line, self)
        }
        setTextDrawingMode(.fill); setFillColor(farbe.cgColor)
        textPosition = p; CTLineDraw(z.line, self)
        restoreGState()
    }
    func linie(_ p: CGPath, _ c: UIColor, _ w: CGFloat, _ d: [CGFloat] = []) {
        setStrokeColor(c.cgColor); setLineWidth(w); setLineDash(phase: 0, lengths: d); addPath(p); strokePath()
    }
    func flaeche(_ p: CGPath, _ c: UIColor) { setFillColor(c.cgColor); addPath(p); fillPath() }
}

// MARK: - Angaben beim Antippen

struct Angabe: Identifiable {
    let id = UUID()
    var titel: String
    var zeilen: [String] = []
    var tabelle: [[String]] = []
    var klein: String?
}

#if DEBUG
func protokoll(_ t: String) { print(t); fflush(stdout) }
#endif
