import Foundation
import ImageIO

/// Kachelpakete aus karte/osm, karte/gelaende und karte/satellit. Sie liegen in der App und werden direkt von dort gelesen.
/// Aufbau je Eintrag: Stufe (1 Byte), x und y (je 2), Länge (4), Inhalt. Alles little endian.
final class Pakete: @unchecked Sendable {
    private struct Stelle { let datei: Int32, ab: Int32, laenge: Int32 }
    private let dateien: [Data]
    private let verzeichnis: [UInt64: Stelle]
    let anzahl: Int

    private static func schluessel(_ z: Int, _ x: Int, _ y: Int) -> UInt64 { UInt64(z) << 48 | UInt64(x) << 24 | UInt64(y) }

    init(ordner: String) {
        var dateien: [Data] = [], verzeichnis: [UInt64: Stelle] = [:]
        let d = Bundle.main.bundleURL.appending(path: ordner)
        // Ein Unterordner je Stand, der neueste gilt
        let stand = ((try? FileManager.default.contentsOfDirectory(at: d, includingPropertiesForKeys: nil)) ?? []).filter(\.hasDirectoryPath).max { $0.path < $1.path }
        let liste = stand.flatMap { try? FileManager.default.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil) } ?? []
        for u in liste where u.pathExtension == "bin" {
            guard let a = try? Data(contentsOf: u, options: .alwaysMapped) else { continue }
            let nr = Int32(dateien.count); dateien.append(a)
            a.withUnsafeBytes { p in
                var o = 0
                while o + 9 <= p.count {
                    let l = Int(p.loadUnaligned(fromByteOffset: o + 5, as: UInt32.self).littleEndian)
                    guard o + 9 + l <= p.count else { break }
                    let x = Int(p.loadUnaligned(fromByteOffset: o + 1, as: UInt16.self).littleEndian), y = Int(p.loadUnaligned(fromByteOffset: o + 3, as: UInt16.self).littleEndian)
                    verzeichnis[Self.schluessel(Int(p[o]), x, y)] = Stelle(datei: nr, ab: Int32(o + 9), laenge: Int32(l))
                    o += 9 + l
                }
            }
        }
        self.dateien = dateien; self.verzeichnis = verzeichnis; anzahl = verzeichnis.count
    }

    func hat(_ z: Int, _ x: Int, _ y: Int) -> Bool { verzeichnis[Self.schluessel(z, x, y)] != nil }
    func lies(_ z: Int, _ x: Int, _ y: Int) -> Data? {
        guard z >= 0, x >= 0, y >= 0, let s = verzeichnis[Self.schluessel(z, x, y)] else { return nil }
        return dateien[Int(s.datei)].subdata(in: Int(s.ab)..<Int(s.ab + s.laenge))
    }
}

extension Data {
    /// „deflate-raw“ der Web-App heißt bei Apple zlib
    var entpackt: Data? { try? (self as NSData).decompressed(using: .zlib) as Data }
    var bild: CGImage? {
        guard let q = CGImageSourceCreateWithData(self as CFData, nil) else { return nil }
        return CGImageSourceCreateImageAtIndex(q, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary)
    }
}

/// Zwischenspeicher für fertige Kacheln
final class Ablage<T> {
    private final class Box { let w: T?; init(_ w: T?) { self.w = w } }
    private let c = NSCache<NSString, Box>()
    init(_ n: Int) { c.countLimit = n }
    func hol(_ k: String, _ f: () -> T?) -> T? {
        if let b = c.object(forKey: k as NSString) { return b.w }
        let w = f(); c.setObject(Box(w), forKey: k as NSString); return w
    }
}

/// Die drei festen Kartenpakete. Das Verzeichnis entsteht beim ersten Zugriff.
enum Kartenpakete {
    static let osm = Pakete(ordner: "osm")
    static let gelaende = Pakete(ordner: "gelaende")
    static let satellit = Pakete(ordner: "satellit")
}
