import SwiftUI

@main
struct VFRKarteApp: App {
    @StateObject private var zustand = Zustand()
    var body: some Scene { WindowGroup { Oberflaeche(z: zustand, standort: zustand.standort).task { await zustand.laden() } } }
}
