#!/usr/bin/env python3
"""Erzeugt karte/luftraumdaten.js aus den Datensätzen ED Airspace (StrokedBorders), Navaids, Waypoints, Service (CC BY 4.0) und AirportHeliport (CC BY-NC 4.0, nur Hubschrauberlandeplätze) der DFS.
Aufruf: python3 tools/build-luftraum.py   (lädt den heutigen und den nächsten Stand, siehe dfs.py)
Danach Version in karte/sw.js, karte/karte.js und karte/index.html erhöhen."""
import os, re, sys, json, math, collections, xml.etree.ElementTree as ET
from dfs import staende
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A, G, X = '{http://www.aixm.aero/schema/5.1.1}', '{http://www.opengis.net/gml/3.2}', '{http://www.w3.org/1999/xlink}'
ref = lambda e: (e.get(X + 'href') or '').split(':')[-1]
# Art je Typ. Nicht gezeigt: Sektoren der Flugsicherung, Flugplanungszonen, Tieffluggebiete, Freigabebereiche im Ausland
ART = {'CTR': 'ctr', 'CTR_P': 'ctr', 'RAS/TMZ': 'tmz', 'RAS/RMZ': 'rmz', 'RAS/ATZ': 'atz', 'R': 'r', 'OTHER:R_AMC': 'r', 'OTHER:D_AMC': 'd', 'D_OTHER': 'x', 'A/GLD': 'gld', 'A/PJA': 'pja', 'A/ACR': 'acr', 'A/UAV': 'uav', 'RAS/FLIGHT INFORMATION SECTOR': 'fis'}
TAG = dict(MON='Mo', TUE='Di', WED='Mi', THU='Do', FRI='Fr', SAT='Sa', SUN='So', HOL='Feiertag', ANY='täglich'); WOCHE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

def scheiben(root, art):
    for f in root.iter(A + art):
        for t in f.iter(f'{A}{art}TimeSlice'): yield f.findtext(G + 'identifier'), t
def ring(e):
    """Umriss als Liste (Breite, Länge). Bögen: Winkel rechtweisend, Richtung aus der Reihenfolge der Winkel"""
    P, L = [], [q for g in e.iter(G + 'segments') for q in g]
    def ecke(s, i):  # erster oder letzter Punkt einer geraden Linie
        if s.tag in (G + 'ArcByCenterPoint', G + 'CircleByCenterPoint'): return None
        z = [float(v) for q in s if q.tag in (G + 'pos', G + 'posList') for v in q.text.split()]; return tuple(z[:2] if i == 0 else z[-2:])
    def winkel(m, q, r, alt):  # Die Winkel im Datensatz sind gerundet: Bogen genau an die Nachbarpunkte anschließen
        if q is None: return alt
        dy, dx = q[0] - m[0], (q[1] - m[1]) * math.cos(math.radians((m[0] + q[0]) / 2)); n = alt + (math.degrees(math.atan2(dx, dy)) - alt + 180) % 360 - 180
        return n if abs(n - alt) < 6 and abs(math.hypot(dx, dy) * 60 - r) < .15 else alt
    def bogen(m, r, a, b):
        n = max(2, math.ceil(abs(b - a) / (3 if r > 2 else 6)))
        for i in range(n + 1):
            w = math.radians(a + (b - a) * i / n); la = m[0] + r / 60 * math.cos(w); P.append((la, m[1] + r / 60 * math.sin(w) / math.cos(math.radians((m[0] + la) / 2))))
    for j, s in enumerate(L):
        k, pos = s.tag.replace(G, ''), [tuple(map(float, p.text.split())) for p in s.findall(G + 'pos')]
        if k in ('ArcByCenterPoint', 'CircleByCenterPoint'):
            r = s.find(G + 'radius'); f = {'[nmi_i]': 1, 'NM': 1, 'KM': 1 / 1.852, 'M': 1 / 1852}[r.get('uom')] * float(r.text)
            if not pos: z = list(map(float, s.findtext(G + 'posList').split())); pos = [(z[0], z[1])]
            if k[0] == 'C': bogen(pos[0], f, 0, 360)
            else: bogen(pos[0], f, winkel(pos[0], ecke(L[j - 1], 1), f, float(s.findtext(G + 'startAngle'))), winkel(pos[0], ecke(L[(j + 1) % len(L)], 0), f, float(s.findtext(G + 'endAngle'))))
        elif k in ('GeodesicString', 'LineStringSegment', 'Geodesic'):
            for q in s:
                if q.tag == G + 'pos': P.append(tuple(map(float, q.text.split())))
                elif q.tag == G + 'posList': z = list(map(float, q.text.split())); P += list(zip(z[::2], z[1::2]))
        else: raise SystemExit('Unbekannte Linie ' + k)
    return P
def duenn(p, t=.00025):
    """Douglas-Peucker, etwa 28 m"""
    keep, st, c = {0, len(p) - 1}, [(0, len(p) - 1)], math.cos(math.radians(p[0][0]))
    while st:
        a, b = st.pop(); (y0, x0), (y1, x1) = p[a], p[b]; dx, dy = (x1 - x0) * c, y1 - y0; l = math.hypot(dx, dy); m, j = 0, 0
        for i in range(a + 1, b):
            u, v = (p[i][1] - x0) * c, p[i][0] - y0; d = abs(dx * v - dy * u) / l if l > 1e-9 else math.hypot(u, v)
            if d > m: m, j = d, i
        if m > t: keep.add(j); st += [(a, j), (j, b)]
    return [p[i] for i in sorted(keep)]
def packen(p):
    out, u, v = [], 0, 0
    for la, lo in p:
        a, b = round(la * 1e5), round(lo * 1e5); out += [a - u, b - v]; u, v = a, b
    return ','.join(map(str, out))
def zeiten(t):
    G_, hx = collections.OrderedDict(), False
    for s in t.iter(A + 'Timesheet'):
        g = lambda k: (s.findtext(A + k) or '').strip()
        def zeit(w):
            e, r, z = g(w + 'Event'), g(w + 'TimeRelativeEvent'), g(w + 'Time')
            if e: n = float(r or 0); return e + (f'{n:+.0f}' if n else '')
            return z.replace(':', '')
        a, b = zeit('start'), zeit('end'); d = TAG.get(g('day'), g('day')); d2 = TAG.get(g('dayTil'), g('dayTil'))
        if 'OTHER' in a + b: out_ = 'Zeiten siehe AIP'; G_.setdefault(('', '', out_, '', False), []); continue
        if g('excluded') == 'YES': d = 'außer ' + d
        k = (g('startDate'), g('endDate'), a, b, g('daylightSavingAdjust') == 'YES' and bool(re.search(r'\d{4}', re.sub(r'S[RS][+-]\d+', '', a + ' ' + b)))); G_.setdefault(k, []).append(d if d2 in ('', d) else d + '–' + d2)
    out = []
    for (v, b, s, e, so), T in sorted(G_.items(), key=lambda q: min([WOCHE.index(x[:2]) for x in q[1] if x[:2] in WOCHE] or [9])):
        if not T: out.append(s); continue
        T = list(dict.fromkeys(T)); w = [x for x in WOCHE if x in T]; i = [WOCHE.index(x) for x in w]
        if len(w) > 2 and i == list(range(i[0], i[-1] + 1)): T = [f'{w[0]}–{w[-1]}'] + [x for x in T if x not in w]
        else: T = w + [x for x in T if x not in w]
        if s == '0000' and e in ('0000', '2400'): u = 'H24'
        else: u = f'{s}–{e}' + (' UTC' if re.search(r'\d{4}', s + e) else '') + (', im Sommer 1 h früher' if so else '')
        q = ' '.join(filter(None, ['' if (v, b) in (('01-01', '31-12'), ('', '')) else f'{v.replace("-", ".")}. bis {b.replace("-", ".")}.', '' if T == ['täglich'] and u == 'H24' else ', '.join(T), u])); out.append(q)
    return '; '.join(dict.fromkeys(out))
def notizen(t):
    N, ak = [], ''
    for e in t.iter(A + 'note'):
        s = ' '.join((e.text or '').split())
        if s in ('HX', 'H24', 'TIMSH'): ak = s if s == 'HX' or not ak else ak; continue
        if not s or s == 'NOTAM': continue
        m = re.split(r'(?<=[.):])\s?/\s?(?=[A-Z])|/(?=not )|(?<=\.) (?=If required)', s, maxsplit=1); N.append(m[0])
    return ak, ' '.join(dict.fromkeys(N))
def hoehe(v, u):
    w, r = v.findtext(A + u + 'Limit'), v.findtext(A + u + 'LimitReference')
    if w is None: return None
    n, e = float(w), v.find(A + u + 'Limit').get('uom')
    if e == 'FL': return f'FL{n:.0f}', n * 100
    if e == 'M': n = round(n / .3048)
    if r == 'SFC': return ('GND' if n == 0 else f'{n:.0f} GND'), n
    if r != 'MSL': raise SystemExit(f'Höhenbezug {r}')
    return f'{n:.0f} MSL', n

def lesen(teile):
    luft, nav, wpt, funk, flug = map(ET.fromstring, teile); out = []
    F = list(scheiben(luft, 'Airspace')); eltern, name = collections.defaultdict(list), {}
    for i, t in F:
        name[i] = t
        for d in t.iter(A + 'theAirspace'): eltern[ref(d)].append(i)
    freq = collections.defaultdict(list)
    for art in ('AirTrafficControlService', 'InformationService'):
        for _, t in scheiben(funk, art):
            if t.findtext(A + 'type') not in ('TWR', 'FIS'): continue
            cs = next((c.text for c in t.iter(A + 'callSign') if c.text and 'TOWER' in c.text or c.text and 'INFORMATION' in c.text), '')
            for e in t.findall(A + 'radioCommunication'):
                m = re.match(r'([\d.]+) MHZ$', e.get(X + 'title') or '')
                if m and 118 <= float(m[1]) < 137:
                    for c in t.findall(A + 'clientAirspace'): freq[ref(c)].append((f'{float(m[1]):.3f}', cs))
    ohne = collections.Counter()
    for i, t in F:
        typ = '/'.join(filter(None, [t.findtext(A + 'type'), t.findtext(A + 'localType')])); kl = next((c.text for c in t.iter(A + 'classification') if c.text), '')
        k = {'C': 'c', 'D': 'dk', 'E': 'e'}.get(kl) if typ == 'CLASS' else ART.get(typ)
        if not k: continue
        for v in t.iter(A + 'AirspaceVolume'):
            s = v.find(A + 'horizontalProjection')
            if s is None or next(s.iter(G + 'segments'), None) is None: continue
            o, u = hoehe(v, 'upper'), hoehe(v, 'lower')
            if o is None or u is None: ohne[typ] += 1; continue
            if u[1] >= 10000 or k == 'e' and u[1] >= 2500: continue
            p = duenn(ring(s)); ak, no = notizen(t); z = zeiten(t)
            for e in eltern[i]:  # Angaben, die nur beim übergeordneten Luftraum stehen (Transpondercode, Zeiten)
                a2, n2 = notizen(name[e]); ak = ak or a2; z = z or zeiten(name[e]); no = no or n2
            fr = list(dict.fromkeys(freq[i] + [f for e in eltern[i] for f in freq[e]]))
            d = dict(k=k, i=t.findtext(A + 'designator') or '', n=t.findtext(A + 'name') or '', o=o[0], u=u[0], g=packen(p))
            if kl and k == 'ctr': d['c'] = kl
            zt = 'HX' if ak == 'HX' else z or ak
            if ak == 'HX' and z and z != 'H24': zt = 'HX, ' + z
            if zt: d['t'] = 'Zeiten siehe AIP' if zt == 'TIMSH' else zt
            if re.search(r'Aktivierung erfolgt (nur )?(per|durch) NOTAM', no): d['nt'] = 1
            if no: d['h'] = no[:420]
            if fr: d['f'] = [list(q) for q in fr[:3]]
            out.append(d)
    if ohne: print('ohne Höhen:', dict(ohne))
    pos = lambda t: [round(float(q), 5) for q in t.find(f'.//{G}pos').text.split()]
    geraet = {}
    for art in ('VOR', 'NDB', 'DME', 'TACAN'):
        for i, t in scheiben(nav, art): geraet[i] = (art, t)
    for i, t in scheiben(nav, 'Navaid'):
        ty = t.findtext(A + 'type')
        if ty not in ('VOR', 'VOR_DME', 'VORTAC', 'NDB', 'TACAN', 'DME', 'NDB_DME'): continue
        fq, ch = '', ''
        for e in t.iter(A + 'theNavaidEquipment'):
            if ref(e) not in geraet: continue
            art, q = geraet[ref(e)]
            if art in ('VOR', 'NDB'): w = q.find(A + 'frequency'); fq = f'{float(w.text):.2f}' if w.get('uom') == 'MHZ' else f'{float(w.text):g}'
            else: ch = ch or q.findtext(A + 'channel') or ''; fq = fq or (q.findtext(A + 'ghostFrequency') or '').strip()
        nm = t.findtext(A + 'name') or ''
        if ty == 'DME' and not fq and not ch: continue
        out.append(dict(k='nav', ty=ty, i=t.findtext(A + 'designator') or '', n=nm, p=pos(t), q=fq, ch=ch))
    # VOR und DME am selben Ort stehen einzeln und gemeinsam im Datensatz, DME am Gleitweg gehört zum ILS
    N = [d for d in out if d['k'] == 'nav']; dop = {d['i'] for d in N if d['ty'] in ('VOR_DME', 'VORTAC')}
    ils = {t.findtext(A + 'designator') for _, t in scheiben(nav, 'Navaid') if (t.findtext(A + 'type') or '').startswith(('ILS', 'LOC'))}
    out = [d for d in out if d['k'] != 'nav' or not (d['ty'] in ('VOR', 'DME', 'TACAN') and d['i'] in dop or d['ty'] == 'DME' and d['i'] in ils)]
    NATO = dict(ALFA='A', ALPHA='A', BRAVO='B', CHARLIE='C', DELTA='D', ECHO='E', FOXTROT='F', GOLF='G', HOTEL='H', INDIA='I', JULIETT='J', KILO='K', LIMA='L', MIKE='M', NOVEMBER='N', OSCAR='O', PAPA='P', QUEBEC='Q', ROMEO='R', SIERRA='S', TANGO='T', UNIFORM='U', VICTOR='V', WHISKEY='W', XRAY='X', YANKEE='Y', ZULU='Z')
    for i, t in scheiben(wpt, 'DesignatedPoint'):
        if not any(re.search(r'\bVRP\b', e.text or '') for e in t.iter(A + 'note')): continue
        ap = next((e.get(X + 'title') or '' for e in t.iter(A + 'airportHeliport')), ''); nm = (t.findtext(A + 'name') or '').replace(ap + ' ', '') if ap else t.findtext(A + 'name') or ''
        m = re.match(r'([A-Z]+)(?: (\d))?$', nm); out.append(dict(k='vrp', i=NATO[m[1]] + (m[2] or '') if m and m[1] in NATO else nm.title(), n=nm, a=ap, p=pos(t)))
    for i, t in scheiben(flug, 'AirportHeliport'):
        if t.findtext(A + 'type') == 'HP' and t.findtext(A + 'abandoned') != 'YES' and t.find(f'{A}ARP//{G}pos') is not None:
            out.append(dict(k='hel', i=t.findtext(A + 'locationIndicatorICAO') or '', n=t.findtext(A + 'name') or '', p=[round(float(q), 5) for q in t.find(f'{A}ARP//{G}pos').text.split()]))
    print({k: n for k, n in collections.Counter(d['k'] for d in out).items()}); return out

tage, alle = [], collections.OrderedDict()
for nr, (tag, teile) in enumerate(staende('Airspace_StrokedBorders', 'Navaids', 'Waypoints', 'Service', 'AirportHeliport')):
    tage.append(tag)
    for d in lesen(teile): s = json.dumps(d, ensure_ascii=False, separators=(',', ':')); alle[s] = alle.get(s, 0) | 1 << nr
with open(os.path.join(ROOT, 'karte/luftraumdaten.js'), 'w') as f:
    f.write('// Quelle: DFS Deutsche Flugsicherung GmbH, https://aip.dfs.de/datasets/. Lufträume, Funkfeuer, Meldepunkte, Frequenzen: CC BY 4.0. Hubschrauberlandeplätze: CC BY-NC 4.0\n'
            '// Auszug, Umrisse vereinfacht (etwa 30 m). Erzeugt mit tools/build-luftraum.py. Je Eintrag [Daten, Bitmaske der Stände]; g: Umriss als Differenzen in 1e-5 Grad\n'
            f'window.LUFTRAUMDATEN={{stand:{json.dumps(tage)},d:[\n' + ',\n'.join(f'[{s},{m}]' for s, m in alle.items()) + '\n]};\n')
print(tage, len(alle), 'davon nur ein Stand:', sum(m != 3 for m in alle.values()), os.path.getsize(os.path.join(ROOT, 'karte/luftraumdaten.js')))
