#!/usr/bin/env python3
"""Erzeugt karte/platzdaten.js aus den Datensätzen ED AirportHeliport, Runway und Service der DFS (AIXM 5.1.1).
Aufruf: python3 tools/build-flugplaetze.py   (lädt den heutigen und den nächsten Stand, siehe dfs.py)
Danach Version in karte/sw.js, karte/karte.js und karte/index.html erhöhen."""
import os, re, json, collections, xml.etree.ElementTree as ET
from dfs import staende
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A, G, X = '{http://www.aixm.aero/schema/5.1.1}', '{http://www.opengis.net/gml/3.2}', '{http://www.w3.org/1999/xlink}'

ref = lambda e: e.get(X + 'href').split(':')[-1] if e is not None and e.get(X + 'href') else None
def scheiben(root, art):
    for f in root.iter(A + art):
        for t in f.iter(f'{A}{art}TimeSlice'): yield f.findtext(G + 'identifier'), t
def zahl(e, meter):
    if e is None or not (e.text or '').strip(): return None
    v, u = float(e.text), e.get('uom')
    if u not in ('FT', 'M'): raise SystemExit(f'Unbekannte Einheit {u}')
    return v * (.3048 if u == 'FT' else 1) if meter else v / (.3048 if u == 'M' else 1)
def lesen(teile):
    flug, bahn, funk = map(ET.fromstring, teile); P = {}
    for i, t in scheiben(flug, 'AirportHeliport'):
        if t.findtext(A + 'type') not in ('AD', 'LS', 'AH') or t.findtext(A + 'abandoned') == 'YES': continue
        pos, h = t.find(f'{A}ARP/{A}ElevatedPoint/{G}pos'), zahl(t.find(A + 'fieldElevation'), False)
        if pos is None: print('ohne Lage:', t.findtext(A + 'name')); continue
        la, lo = map(float, pos.text.split()); n = ' '.join((e.text or '') for e in t.findall(f'{A}annotation//{A}note'))
        art = 's' if re.search(r'glid|Segelflug', n, re.I) and not t.findtext(A + 'locationIndicatorICAO') else 'u' if 'Ultralight' in n else ''
        z = [' '.join(e.text.split()) for e in t.findall(f'{A}availability//{A}note') if (e.text or '').strip()]
        P[i] = dict(i=t.findtext(A + 'locationIndicatorICAO') or '', n=t.findtext(A + 'name'), p=[round(la, 5), round(lo, 5)], h=None if h is None else round(h), a=art, f=[], b=[], ppr=int(any(re.search(r'\bPPR\b', q) for q in z)))
    R, D = {}, {}
    for i, t in scheiben(bahn, 'Runway'):
        q = ref(t.find(A + 'associatedAirportHeliport'))
        if q in P and t.findtext(A + 'type') != 'FATO':
            l, b = zahl(t.find(A + 'nominalLength'), True), zahl(t.find(A + 'nominalWidth'), True)
            R[i] = [t.findtext(A + 'designator'), l and round(l), b and round(b), t.findtext(f'.//{A}composition') or '', {}]; P[q]['b'].append(R[i])
    for i, t in scheiben(bahn, 'RunwayDirection'):
        q = ref(t.find(A + 'usedRunway'))
        if q in R: D[i] = R[q][4].setdefault(t.findtext(A + 'designator'), [None, None])
    for i, t in scheiben(bahn, 'RunwayCentrelinePoint'):
        d = D.get(ref(t.find(A + 'onRunway')))
        if d is None or t.findtext(A + 'role') == 'START_RUN': continue  # Start ab Einmündung
        for q in t.iter(A + 'RunwayDeclaredDistance'):
            k, v = {'TORA': 0, 'LDA': 1}.get(q.findtext(A + 'type')), zahl(q.find(f'.//{A}distance'), True)
            if k is not None and v: d[k] = round(v) if d[k] is None else min(d[k], round(v))  # bei mehreren Angaben die kürzere
    # Funk: Turm vor Info/Radio vor Startstelle. Radar und Anflug gehören nicht ans Platzzeichen
    for art in ('AirTrafficControlService', 'InformationService', 'GroundTrafficControlService'):
        for _, t in scheiben(funk, art):
            ty = t.findtext(A + 'type') or ''; fr = [float(e.get(X + 'title').split()[0]) for e in t.findall(A + 'radioCommunication') if re.match(r'[\d.]+ MHZ$', e.get(X + 'title') or '')]
            fr = [f'{v:.3f}' for v in fr if 118 <= v < 137]; cs = next((c.text for c in t.iter(A + 'callSign') if c.text), '')
            rang = {'TWR': 0, 'AFIS': 1, 'FIS': 1, 'ATIS': 5, 'SMGCS': 6}.get(ty, 3 if re.match(r'OTHER:(STA|SE[ACDG])', ty) else None)
            if rang is None or not fr: continue
            if rang == 1 and re.search(r'START|SEGELFLUG', cs): rang = 3
            for c in t.findall(A + 'clientAirport'):
                if ref(c) in P:
                    for v in fr: P[ref(c)]['f'].append((rang, v, cs))
    out = {}
    for i, p in P.items():
        f = {}
        for r, v, c in sorted(p['f']): f.setdefault((v, c), [r, v, c])
        p['f'] = sorted(f.values()); p['b'] = [[*b[:4], [[k, *v] for k, v in sorted(b[4].items())]] for b in sorted(p['b'], key=lambda b: -(b[1] or 0))]
        out[i] = p
    return out

if __name__ == '__main__':
    stand, alle = [], collections.OrderedDict()
    for tag, t in staende('AirportHeliport', 'Runway', 'Service'):
        P = lesen(t); print(tag, len(P), 'Plätze; mit ICAO', sum(bool(p['i']) for p in P.values()), '| ohne Höhe', sum(p['h'] is None for p in P.values()), '| ohne Sprechfunk', sum(not any(f[0] < 5 for f in p['f']) for p in P.values()),
            '(mit ICAO:', [p['i'] for p in P.values() if p['i'] and not any(f[0] < 5 for f in p['f'])], ') | ohne Bahn', sum(not p['b'] for p in P.values()), '| mit LDA', sum(any(d[2] for b in p['b'] for d in b[4]) for p in P.values()), '| Arten', collections.Counter(p['a'] for p in P.values()))
        if len(P) < 900: raise SystemExit('Datei bitte prüfen')
        for p in P.values(): s = json.dumps(p, ensure_ascii=False, separators=(',', ':')); alle[s] = alle.get(s, 0) | 1 << len(stand)
        stand.append(tag)
    with open(os.path.join(ROOT, 'karte/platzdaten.js'), 'w', encoding='utf8') as f:
        f.write(f'''// Flugplätze in Deutschland, Stände {', '.join(stand)}. Erzeugt mit tools/build-flugplaetze.py, nicht von Hand ändern.
// Quelle: DFS Deutsche Flugsicherung GmbH, https://aip.dfs.de/datasets/. Funk (Service): CC BY 4.0. Plätze und Bahnen (AirportHeliport, Runway; Angaben der Flugplatzbetreiber): CC BY-NC 4.0, nur nicht kommerzielle Nutzung
// Geändert: aus AIXM 5.1.1 gekürzt und umgewandelt. i ICAO, n Name, p Lage, h Höhe ft MSL, a Art (s Segelflug, u UL), f Funk [Rang, MHz, Rufzeichen], b Bahnen [Name, Länge m, Breite m, Belag, [[Richtung, TORA m, LDA m]]], zweiter Wert: Stände (Bitmaske)
window.PLATZDATEN={{stand:{json.dumps(stand)},d:[\n''' + ',\n'.join(f'[{s},{m}]' for s, m in alle.items()) + '\n]};\n')
