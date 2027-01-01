import CoreLocation
import SwiftUI

/// Stand der Daten, scharfe Luftbilder und Hinweise
struct Blatt: View {
    @ObservedObject var z: Zustand
    @ObservedObject var luft: Luftbildspeicher
    @State private var art = Art.platz
    @State private var text = ""
    @State private var platz: Suchplatz?
    @State private var umkreis = 5.0
    @State private var breite = 2.0
    @State private var weg: Gebiet?
    enum Art: String, CaseIterable { case platz = "Flugplatz", strecke = "Strecke", zeichnen = "Zeichnen", bild = "Ausschnitt" }

    private func datum(_ d: Date) -> String { var f = Date.FormatStyle(date: .numeric, time: .omitted, locale: Locale(identifier: "de_DE")); f.timeZone = .gmt; return d.formatted(f) }
    private func mb(_ n: Double) -> String { n >= 1000 ? (n / 1000).eineStelle + " GB" : "\(max(1, Int(n.rounded()))) MB" }

    var body: some View {
        NavigationStack {
            Form { daten; luftbilder; hinweise }
                .navigationTitle("Karte und Daten").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Fertig") { z.blattOffen = false } } }
                .onAppear { if z.umriss.count > 3 { art = .zeichnen } }
                .onDisappear { if !luft.laeuft { luft.verwerfen() } }
                .confirmationDialog("Luftbilder „\(weg?.name ?? "")“ löschen?", isPresented: Binding(get: { weg != nil }, set: { if !$0 { weg = nil } }), titleVisibility: .visible) { Button("Löschen", role: .destructive) { if let g = weg { Task { await luft.loeschen(g) } } } }
        }
    }

    @ViewBuilder private var daten: some View {
        if let b = z.bestand {
            Section {
                zeile("Karte, Gelände, Satellitenbild", "auf dem Gerät", .green)
                zeile("Amtliche Daten der DFS", "AIRAC \(b.airac), \(b.abgelaufen ? "abgelaufen am" : "gültig bis") \(datum(b.bis))", b.abgelaufen ? .red : .secondary)
                zeile("Ergänzt aus open flightmaps", "\(b.abgelaufenOFM ? "abgelaufen am" : "gültig bis") \(datum(b.bisOFM))", b.abgelaufenOFM ? .red : .secondary)
                Button { Task { await z.aktualisieren() } } label: { HStack { Text("Daten aktualisieren"); Spacer(); if z.aktualisiert { ProgressView() } } }.disabled(z.aktualisiert)
                if let h = z.hinweis { Text(h).font(.footnote) }
            } header: { Text("Auf dem Gerät") } footer: {
                Text("\(b.luft.filter { $0.land == nil }.count.zahl) Lufträume, \(b.hindernisse.alle.count.zahl) Hindernisse, \(b.plaetze.filter { !$0.ausland }.count.zahl) Flugplätze, \(b.strecken.filter(\.runde).count.zahl) Platzrunden. Lufträume und Hindernisse wechseln alle 28 Tage, dafür ist kurz Internet nötig.")
            }
        }
    }
    private func zeile(_ a: String, _ b: String, _ c: Color) -> some View { LabeledContent(a) { Text(b).foregroundStyle(c).multilineTextAlignment(.trailing) } }

    private var luftbilder: some View {
        Section {
            ForEach(luft.liste) { g in
                HStack {
                    VStack(alignment: .leading) { Text(g.name); Text(g.fertig ? "auf dem Gerät, \(mb(g.mb))" : luft.jetzt == g.id ? "wird geladen" : "unvollständig").font(.footnote).foregroundStyle(g.fertig ? .green : .orange) }
                    Spacer()
                    if !luft.laeuft { if !g.fertig { Button("Weiter laden") { luft.starten(g) } }; Button(role: .destructive) { weg = g } label: { Image(systemName: "trash") }.accessibilityLabel("\(g.name) löschen") }
                }.buttonStyle(.borderless)
            }
            if luft.laeuft {
                if luft.stand.1 > 0 { ProgressView(value: min(luft.stand.0, luft.stand.1), total: luft.stand.1) { Text("\(mb(luft.stand.0)) von \(mb(luft.stand.1)) geladen. Bitte die App offen lassen.").font(.footnote) } } else { ProgressView("Laden wird vorbereitet …") }
                Button("Anhalten") { luft.anhalten() }
            } else { auswahl }
            if let f = luft.fehler { Text(f).foregroundStyle(.red).font(.footnote) }
        } header: { Text("Scharfe Luftbilder für den Flug") } footer: { Text("Mit Internet zeigt „Satellit“ beim Hineinzoomen scharfe Luftbilder. Gebiete, die du hier lädst, siehst du auch ohne Internet.") }
    }
    @ViewBuilder private var auswahl: some View {
        Picker("Gebiet", selection: $art) { ForEach(Art.allCases, id: \.self) { Text($0.rawValue) } }.pickerStyle(.segmented).onChange(of: art) { _ in luft.verwerfen() }
        switch art {
        case .platz:
            TextField("Flugplatz suchen", text: $text).autocorrectionDisabled().onChange(of: text) { t in if t != platz?.titel { platz = nil; luft.verwerfen() } }
            if platz == nil { ForEach(z.treffer(text, 5)) { p in Button(p.titel) { platz = p; text = p.titel } } }
            Picker("Umkreis", selection: $umkreis) { ForEach([2.0, 5, 10, 20], id: \.self) { Text("\(Int($0)) km") } }.onChange(of: umkreis) { _ in luft.verwerfen() }
        case .strecke: Picker("Breite je Seite", selection: $breite) { ForEach([1.0, 2, 5], id: \.self) { Text("± \(Int($0)) km") } }.onChange(of: breite) { _ in luft.verwerfen() }
        case .zeichnen: Button(z.umriss.count > 3 ? "Neu zeichnen" : "Auf der Karte zeichnen") { luft.verwerfen(); z.umriss = []; z.misst = false; z.angabenZu(); z.folgt = false; z.blattOffen = false; z.zeichnet = true }
        case .bild: EmptyView()
        }
        let g = gebiet
        if case .failure(let e) = g { Text(e.text).font(.footnote).foregroundStyle(.secondary) }
        if case .success(let g) = g {
            if let p = luft.probe {
                if let n = p.mb { if n < 0.05 { Text("Dieses Gebiet ist schon auf dem Gerät.") } else { Text("\(p.gebiet.name): noch \(mb(n)) zu laden, am besten im WLAN.").font(.footnote); Button("Laden (\(mb(n)))") { luft.starten(p.gebiet) }.fontWeight(.semibold) } } else { ProgressView("Die Größe wird berechnet …") }
            } else { Button("Größe prüfen") { Task { await luft.pruefen(g) } } }
        }
    }

    private struct Fehlt: Error { let text: String }
    private func beiPlatz(_ k: CLLocationCoordinate2D) -> String {
        let w = Geo.welt(k.latitude, k.longitude); let p = z.bestand?.suche.min { hypot($0.ort.x - w.x, $0.ort.y - w.y) < hypot($1.ort.x - w.x, $1.ort.y - w.y) }
        return p.map { $0.icao.isEmpty ? $0.name : $0.icao } ?? ""
    }
    private func paar(_ k: CLLocationCoordinate2D) -> [Double] { [k.latitude, k.longitude] }
    private var gebiet: Result<Gebiet, Fehlt> {
        switch art {
        case .platz:
            guard let p = platz else { return .failure(.init(text: "Wähle einen Flugplatz.")) }
            return .success(Gebiet(name: "\(p.titel), \(Int(umkreis)) km Umkreis", punkte: [paar(Geo.koordinate(p.ort))], radius: umkreis))
        case .strecke:
            let m = z.messpunkte; guard m.count > 1 else { return .failure(.init(text: "Miss zuerst deine Strecke: Tippe auf der Karte auf das Lineal und dann die Punkte der Strecke an.")) }
            return .success(Gebiet(name: "\(beiPlatz(m[0])) – \(beiPlatz(m[m.count - 1])), \(Int(breite)) km je Seite", punkte: m.map(paar), radius: breite))
        case .zeichnen:
            guard z.umriss.count > 3 else { return .failure(.init(text: "Umfahre das gewünschte Gebiet mit dem Finger auf der Karte.")) }
            return .success(flaeche(z.umriss.map(paar), "Gezeichnet"))
        case .bild:
            let e = (z.karte?.sichtbar ?? []).map(paar), f = Luftbildspeicher.km2(e); guard f > 0, f <= Luftbildspeicher.grenzeKm2 else { return .failure(.init(text: "Der sichtbare Ausschnitt ist mit \(f.zahl) km² zu groß. Zoome auf der Karte weiter hinein.")) }
            return .success(flaeche(e, "Ausschnitt"))
        }
    }
    private func flaeche(_ F: [[Double]], _ t: String) -> Gebiet {
        let n = Double(F.count), m = CLLocationCoordinate2D(latitude: F.reduce(0) { $0 + $1[0] } / n, longitude: F.reduce(0) { $0 + $1[1] } / n)
        return Gebiet(name: "\(t) bei \(beiPlatz(m)), \(max(1, Luftbildspeicher.km2(F)).zahl) km²", flaeche: F)
    }

    private var hinweise: some View {
        Section("Hinweise") {
            Group {
                Text("Diese App ersetzt keine amtliche Karte. Maßgeblich sind AIP, NOTAM und die amtliche ICAO-Karte. Ob ein Gebiet aktiv ist, zeigt die Karte nicht.")
                Text("Lufträume, Funkfeuer, Meldepunkte, Flugplätze und Hindernisse stammen aus den amtlichen Daten der DFS, mit Untergrenzen bis FL 100. Bei Hindernissen sind in der Regel nur solche ab etwa 100 m über Grund enthalten. An den Zeichen steht die Höhe MSL, in Klammern die Höhe über Grund in Fuß. Ab 1.000 ft über Grund sind sie rot.")
                Text("Platzrunden, VFR-Strecken, Militärplätze sowie Lufträume und Flugplätze der Nachbarländer stammen von open flightmaps. Sie sind nicht amtlich und nicht vollständig. Blau ist Motorflug, türkis UL, violett gestrichelt Segelflug, rot gepunktet sind VFR-Strecken. Im Ausland fehlen Luftraum E und G und Hindernisse.")
                Text("Die großen Zahlen gelten je Feld von 30′ × 30′ in hundert Fuß MSL: das höchste Gelände plus 100 m oder die höchste gemeldete Hindernisspitze, aufgerundet. Das ist eine eigene Berechnung und keine Mindestflughöhe. Graue Zahlen mit Stern liegen teilweise im Ausland, dort fehlen Hindernisse.")
                Text("Kurse sind rechtweisend. Die GPS-Höhe ist nicht die Höhe nach Höhenmesser. Ein iPad ohne Mobilfunk hat keinen GPS-Empfänger.")
                Text("Scharfe Luftbilder lädt die App von versatiles.org. Dabei erfährt der Server die IP-Adresse und den Kartenausschnitt.")
                Text(Self.quellen)
            }.font(.footnote).foregroundStyle(.secondary).tint(.blue)
            Text("Version \(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")").font(.footnote).foregroundStyle(.secondary)
        }
    }
    private static let quellen: LocalizedStringKey = """
    Contains information from the open flightmaps database, see [www.openflightmaps.org](https://www.openflightmaps.org). Grundkarte: Daten © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, aufbereitet aus Protomaps, Farben nach OpenStreetMap Carto DE. Lufträume, Funkfeuer, Meldepunkte, Hindernisse und Funkfrequenzen: [© DFS Deutsche Flugsicherung GmbH](https://aip.dfs.de/datasets/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de), gekürzt und vereinfacht, Hindernishöhen aufgerundet. Flugplätze, Bahnen und Hubschrauberlandeplätze: © DFS und Flugplatzbetreiber, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.de), gekürzt. Gelände: produced using Copernicus WorldDEM-30 und WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Satellitenbild: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0, Helligkeit angepasst und verkleinert. Scharfe Luftbilder: [Landesvermessungen, bereitgestellt von VersaTiles](https://versatiles.org/sources/), bearbeitet. Weitere Plätze in der Suche: OurAirports.
    """
}
