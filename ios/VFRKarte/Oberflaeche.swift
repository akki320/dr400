import SwiftUI

struct Oberflaeche: View {
    @ObservedObject var z: Zustand
    @ObservedObject var standort: Standort
    @Environment(\.horizontalSizeClass) private var breite
    @FocusState private var sucht: Bool

    var body: some View {
        ZStack {
            Karte(zustand: z).ignoresSafeArea()
            VStack { Color.clear.frame(height: 0).background(.regularMaterial, ignoresSafeAreaEdges: .top); Spacer() } // hält die Uhrzeit lesbar
            VStack(spacing: 8) {
                HStack(alignment: .top, spacing: 10) { suche; Spacer(minLength: 0); stand }
                HStack(alignment: .top, spacing: 10) { Spacer(); if z.ebenenOffen { ebenen }; tasten }
                Spacer(minLength: 0)
            }.padding(.horizontal, 12).padding(.top, 6)
            VStack(spacing: 8) { Spacer(); if let h = z.hinweis { hinweis(h) }; unten }.padding(.horizontal, 12).padding(.bottom, 22)
            if z.bestand == nil { start }
        }
        .animation(.easeOut(duration: 0.2), value: z.angaben.isEmpty)
        .animation(.easeOut(duration: 0.2), value: z.ebenenOffen)
        .onChange(of: sucht) { if $0 { z.sucheOffen = true; z.ebenenOffen = false } }
        .onChange(of: z.sucheOffen) { if !$0 { sucht = false } }
        .sheet(isPresented: $z.blattOffen) { Blatt(z: z, luft: z.luftbilder) }
    }

    private var start: some View {
        VStack(spacing: 12) {
            if let f = z.ladefehler { Image(systemName: "exclamationmark.triangle").font(.largeTitle); Text("Die Kartendaten lassen sich nicht öffnen."); Text(f).font(.footnote).foregroundStyle(.secondary) } else { ProgressView(); Text("Karte wird geöffnet …") }
        }.multilineTextAlignment(.center).padding(24).modifier(Tafel())
    }

    // MARK: Oben

    private var suche: some View {
        VStack(spacing: 6) {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField("Flugplatz suchen", text: $z.suchtext).focused($sucht).autocorrectionDisabled().textInputAutocapitalization(.never).submitLabel(.search)
                    .onSubmit { if let p = z.treffer(z.suchtext).first { z.hin(p) } }
                if !z.suchtext.isEmpty { Button { z.suchtext = ""; sucht = true } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary) }.accessibilityLabel("Suche leeren") }
            }.padding(.horizontal, 12).frame(height: 44).modifier(Tafel(12))
            if z.sucheOffen, z.suchtext.count > 1 { Trefferliste(treffer: z.treffer(z.suchtext)) { z.hin($0) }.modifier(Tafel(12)) }
        }.frame(maxWidth: 360)
    }
    private var stand: some View {
        Button { z.blattOffen = true } label: {
            VStack(alignment: .leading, spacing: 1) {
                let s = z.kurzstand
                Text(s.0).font(.subheadline.weight(.semibold)).foregroundStyle(s.1); Text("AIRAC " + (z.bestand?.airac ?? "–")).font(.caption).foregroundStyle(.primary)
            }.padding(.horizontal, 14).frame(height: 44)
        }.buttonStyle(.plain).modifier(Tafel(12)).fixedSize().accessibilityHint("Karte und Daten verwalten")
    }
    private var tasten: some View {
        VStack(spacing: 10) {
            taste(z.folgt ? "location.fill" : "location", "Eigene Position", aktiv: z.folgt, farbig: z.gpsAn) { z.gpsTaste() }
            taste("ruler", "Kurs und Entfernung messen", aktiv: z.misst) { z.misst.toggle(); z.angabenZu() }
            taste("square.3.layers.3d", "Ebenen wählen", aktiv: z.ebenenOffen) { z.ebenenOffen.toggle() }
            VStack(spacing: 0) { zoom("plus", "Vergrößern", 1); Divider().frame(width: 30); zoom("minus", "Verkleinern", -1) }.modifier(Tafel(12))
        }
    }
    private func taste(_ bild: String, _ text: String, aktiv: Bool, farbig: Bool = false, _ f: @escaping () -> Void) -> some View {
        Button(action: f) { Image(systemName: bild).font(.system(size: 20, weight: .medium)).frame(width: 48, height: 48).foregroundStyle(aktiv ? Color.white : farbig ? .blue : .primary).background(aktiv ? Color.blue : .clear, in: RoundedRectangle(cornerRadius: 12)).contentShape(Rectangle()) }
            .buttonStyle(.plain).modifier(Tafel(12)).accessibilityLabel(text).accessibilityAddTraits(aktiv ? .isSelected : [])
    }
    private func zoom(_ bild: String, _ text: String, _ d: Double) -> some View {
        Button { z.karte?.zoomen(d) } label: { Image(systemName: bild).font(.system(size: 20, weight: .medium)).frame(width: 48, height: 46).contentShape(Rectangle()) }.buttonStyle(.plain).accessibilityLabel(text)
    }
    private var ebenen: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Grundkarte").font(.footnote).foregroundStyle(.secondary)
            Picker("Grundkarte", selection: $z.sat) { Text("Karte").tag(false); Text("Satellit").tag(true) }.pickerStyle(.segmented)
            Toggle("Gelände und Höhen", isOn: $z.relief)
            Divider()
            Text("Luftfahrt").font(.footnote).foregroundStyle(.secondary)
            Toggle("Lufträume", isOn: $z.dfs); Toggle("Platzrunden und VFR-Strecken", isOn: $z.vfr); Toggle("Flugplätze", isOn: $z.platz); Toggle("Hindernisse", isOn: $z.hind)
        }.font(.subheadline).padding(14).frame(maxWidth: 290).modifier(Tafel())
    }

    // MARK: Unten

    private func hinweis(_ t: String) -> some View { Text(t).font(.subheadline).foregroundStyle(.white).padding(.horizontal, 16).padding(.vertical, 12).background(Color(white: 0.12), in: RoundedRectangle(cornerRadius: 12)).frame(maxWidth: 480) }

    @ViewBuilder private var unten: some View {
        Group {
            if z.zeichnet { zeichnen } else if z.misst { messen } else if !z.angaben.isEmpty { Angabentafel(angaben: z.angaben) { z.angabenZu() }.modifier(Tafel()) }
            if z.gpsAn { gps.padding(.horizontal, 16).padding(.vertical, 10).modifier(Tafel()) }
        }.frame(maxWidth: 520)
    }
    private var gps: some View {
        HStack {
            if let o = standort.ort {
                if standort.veraltet { Text("**Kein aktuelles GPS-Signal.** Letzte Position vor \(Int(Date.now.timeIntervalSince(o.timestamp))) s.").foregroundStyle(.red).font(.subheadline); Spacer() } else {
                    wert("Track", standort.track.map { $0.kurs + "°" } ?? "–", ""); Spacer(); wert("GS", o.speed >= 0 ? (o.speed * 1.943844).zahl : "–", "kt"); Spacer()
                    wert("GPS-Höhe", o.verticalAccuracy > 0 ? ((o.altitude * 3.28084 / 10).rounded() * 10).zahl : "–", "ft"); Spacer(); wert("Genauigkeit", "±" + o.horizontalAccuracy.zahl, "m")
                }
            } else { ProgressView(); Text("GPS-Position wird gesucht …").font(.subheadline); Spacer() }
        }
    }
    private func wert(_ l: String, _ w: String, _ e: String) -> some View {
        VStack(alignment: .leading, spacing: 0) { Text(l).font(.caption).foregroundStyle(.secondary); HStack(alignment: .firstTextBaseline, spacing: 3) { Text(w).font(.title2.weight(.semibold)).monospacedDigit(); Text(e).font(.footnote).foregroundStyle(.secondary) } }.lineLimit(1).minimumScaleFactor(0.7).accessibilityElement(children: .combine)
    }
    private var messen: some View {
        VStack(alignment: .leading, spacing: 8) {
            let m = z.messpunkte, B = m.count > 1 ? (1..<m.count).map { Geo.bein(m[$0 - 1], m[$0]) } : []
            if B.isEmpty { Text(m.isEmpty ? "Startpunkt auf der Karte antippen." : "Nächsten Punkt antippen.") } else {
                ScrollView { Grid(alignment: .leading, verticalSpacing: 4) {
                    ForEach(B.indices, id: \.self) { i in GridRow { Text("Abschnitt \(i + 1)"); Text("rwK \(B[i].kurs.kurs)°").frame(maxWidth: .infinity); Text("\(B[i].nm.eineStelle) NM").gridColumnAlignment(.trailing) } }
                    if B.count > 1 { Divider(); GridRow { Text("Gesamt"); Color.clear.frame(height: 1); Text("\(B.reduce(0) { $0 + $1.nm }.eineStelle) NM") }.fontWeight(.semibold) }
                }.monospacedDigit() }.frame(maxHeight: min(160, CGFloat(B.count > 1 ? B.count + 1 : 1) * 25 + (B.count > 1 ? 10 : 0)))
            }
            HStack { Button("Letzten löschen") { z.messpunkte.removeLast() }.disabled(m.isEmpty); Button("Alle löschen") { z.messpunkte = [] }.disabled(m.isEmpty); Spacer(); Button("Fertig") { z.misst = false }.fontWeight(.semibold) }.frame(minHeight: 40)
        }.padding(14).modifier(Tafel())
    }
    private var zeichnen: some View {
        VStack(alignment: .leading, spacing: 10) {
            let f = Luftbildspeicher.km2(z.umriss.map { [$0.latitude, $0.longitude] }), zu = f > Luftbildspeicher.grenzeKm2
            Text(z.umriss.count < 4 ? "Umfahre das Gebiet mit einem Finger. Zwei Finger zoomen die Karte." : zu ? "\(f.zahl) km² sind zu groß. Möglich sind bis \(Luftbildspeicher.grenzeKm2.zahl) km²." : "\(max(1, f).zahl) km² ausgewählt. Zum Ändern neu zeichnen.").foregroundStyle(zu ? .red : .primary)
            HStack { Button("Abbrechen") { z.zeichnet = false; z.umriss = []; z.blattOffen = true }; Spacer(); Button("Weiter") { z.zeichnet = false; z.blattOffen = true }.fontWeight(.semibold).disabled(z.umriss.count < 4 || zu) }.frame(minHeight: 40)
        }.padding(14).modifier(Tafel())
    }
}

/// Helle Fläche über der Karte
struct Tafel: ViewModifier {
    var r: CGFloat = 16
    init(_ r: CGFloat = 16) { self.r = r }
    func body(content: Content) -> some View { content.background(.thickMaterial, in: RoundedRectangle(cornerRadius: r)).clipShape(RoundedRectangle(cornerRadius: r)).shadow(color: .black.opacity(0.2), radius: 6, y: 2) }
}

struct Trefferliste: View {
    let treffer: [Suchplatz], wahl: (Suchplatz) -> Void
    var body: some View {
        ScrollView { VStack(alignment: .leading, spacing: 0) {
            if treffer.isEmpty { Text("Kein Flugplatz gefunden").foregroundStyle(.secondary).padding(12) }
            ForEach(treffer) { p in
                Button { wahl(p) } label: { HStack(spacing: 10) { if !p.icao.isEmpty { Text(p.icao).fontWeight(.semibold) }; Text(p.name).lineLimit(1); Spacer() }.padding(.horizontal, 14).frame(minHeight: 44).contentShape(Rectangle()) }.buttonStyle(.plain)
                if p.id != treffer.last?.id { Divider().padding(.leading, 14) }
            }
        } }.frame(maxHeight: min(300, CGFloat(max(1, treffer.count)) * 45))
    }
}

struct Angabentafel: View {
    let angaben: [Angabe], zu: () -> Void
    @State private var hoehe: CGFloat = 100
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                ForEach(angaben) { a in
                    if a.id != angaben.first?.id { Divider() }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(a.titel).font(.headline).padding(.trailing, a.id == angaben.first?.id ? 36 : 0)
                        ForEach(a.zeilen.indices, id: \.self) { Text(a.zeilen[$0]) }
                        if !a.tabelle.isEmpty { Grid(alignment: .leading, horizontalSpacing: 20, verticalSpacing: 2) { ForEach(a.tabelle.indices, id: \.self) { i in GridRow { ForEach(a.tabelle[i].indices, id: \.self) { j in Text(a.tabelle[i][j]).fontWeight(j == 1 && a.tabelle[i].count == 2 ? .semibold : .regular) } } } }.monospacedDigit().padding(.top, 2) }
                        if let k = a.klein { Text(k).font(.footnote).foregroundStyle(.secondary) }
                    }
                }
            }.font(.subheadline).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading).padding(14)
                .background(GeometryReader { g in Color.clear.preference(key: Hoehe.self, value: g.size.height) })
        }
        .onPreferenceChange(Hoehe.self) { h in Task { @MainActor in hoehe = h } }
        .frame(height: min(hoehe, 300))
        .overlay(alignment: .topTrailing) { Button(action: zu) { Image(systemName: "xmark.circle.fill").font(.title2).symbolRenderingMode(.hierarchical).foregroundStyle(.secondary).frame(width: 44, height: 44) }.accessibilityLabel("Schließen") }
    }
    private struct Hoehe: PreferenceKey { static let defaultValue: CGFloat = 0; static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) } }
}

extension Zustand {
    var kurzstand: (String, Color) {
        guard let b = bestand else { return ("Lädt …", .secondary) }
        return b.abgelaufen ? ("Daten abgelaufen", .red) : b.abgelaufenOFM ? ("Teils abgelaufen", .orange) : ("Offline bereit", .green)
    }
}
