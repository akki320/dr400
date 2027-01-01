#!/usr/bin/env python3
"""Erzeugt karte/ofmdaten.js aus den Rohdaten (OFMX) von open flightmaps: was im Datensatz der DFS fehlt.
Platzrunden, VFR-An-, Ab- und Durchflugstrecken, Lufträume und Flugplätze der Nachbarländer, Militärplätze in Deutschland.
Aufruf: python3 tools/build-ofm.py [ORDNER]   (lädt den heutigen und, wenn schon veröffentlicht, den nächsten AIRAC-Stand, etwa 115 MB je Stand; ORDNER: Zwischenspeicher; braucht shapely)
Vorher tools/build-flugplaetze.py und tools/build-luftraum.py laufen lassen: Was dort steht, wird hier weggelassen.
Danach Version in karte/sw.js, karte/karte.js und karte/index.html erhöhen."""
import os, re, sys, json, math, time, collections, urllib.request, urllib.error, tempfile, xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from shapely.prepared import prep
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); ORD = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
URL = 'https://storage.googleapis.com/snapshots.openflightmaps.org/live/{}/ofmx/ed/latest/embedded/{}'
REF = datetime(2026, 1, 22, tzinfo=timezone.utc)
def airac(t): return f'{t:%y}{(t.timetuple().tm_yday - 1) // 28 + 1:02d}'
def laden(c, n):
    f = f'{ORD}/{c}-{n}'
    if not os.path.exists(f):
        try:
            with urllib.request.urlopen(URL.format(c, n), timeout=300) as r: b = r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            raise
        open(f, 'wb').write(b)
    return ET.parse(f).getroot()
def js(n):
    s = open(f'{ROOT}/karte/{n}').read(); return [json.loads(z.rstrip(',\n')) for z in s.split('\n') if z.startswith('[{')]
def entpacken(g):
    z, u, v, o = list(map(int, g.split(','))), 0, 0, []
    for a, b in zip(z[::2], z[1::2]): u += a; v += b; o.append((v / 1e5, u / 1e5))
    return o
def packen(p):  # Folge von (Länge, Breite) → Differenzen Breite, Länge in 1e-5 Grad
    o, u, v = [], 0, 0
    for lo, la in p: a, b = round(la * 1e5), round(lo * 1e5); o += [a - u, b - v]; u, v = a, b
    return ','.join(map(str, o))
def flach(q, t):  # Douglas-Peucker in einem Raster mit gleichem Maßstab in beiden Richtungen
    c = math.cos(math.radians(q[0][1])); return [(x / c, y) for x, y in LineString([(a * c, b) for a, b in q]).simplify(t, preserve_topology=False).coords]
DFSL = [d for d, _ in js('luftraumdaten.js')]; DFSP = [d for d, _ in js('platzdaten.js')]
DE = unary_union([Polygon(entpacken(d['g'])).buffer(0) for d in DFSL if d['k'] == 'fis']); NAH = prep(DE.buffer(.55)); INNEN = prep(DE)
VGL = [(d, Polygon(entpacken(d['g'])).buffer(0)) for d in DFSL if d['k'] in ('ctr', 'c', 'dk', 'r', 'd', 'tmz', 'rmz')]
ICAO = {d['i'] for d in DFSP if d['i']}; HIER = [d['p'] for d in DFSP]
def grad(s): v = float(re.sub('[NSEW]', '', s)); return -v if s[-1] in 'SW' else v
def hoehe(a, w):
    c, v, u = (a.findtext(k + w) for k in ('codeDistVer', 'valDistVer', 'uomDistVer'))
    if not v or not v.strip(): return None
    v = float(v)
    if u == 'FL' or c == 'STD': return f'FL{v:.0f}', v * 100
    if u == 'M': v /= .3048
    v = round(v)
    return ('GND' if v == 0 else f'{v} GND' if c == 'HEI' else f'{v} MSL'), v
LAND = {'LOVV': 'Österreich', 'LKAA': 'Tschechien', 'LSAS': 'Schweiz', 'EPWW': 'Polen', 'LF': 'Frankreich', 'EBBU': 'Belgien und Luxemburg', 'EHAA': 'Niederlande', 'EKDK': 'Dänemark'}
ART = {'CTR': 'ctr', 'TMZ': 'tmz', 'RMZ': 'rmz', 'ATZ': 'atz', 'R': 'r', 'P': 'r', 'D': 'd', 'TRA': 'r', 'TSA': 'r', 'CBA': 'r', 'GLDR': 'gld', 'PARA': 'pja'}
def sauber(s, n=300):
    s = ' '.join((s or '').split()); return s if len(s) <= n else s[:n].rsplit(' ', 1)[0] + ' …'
def zeiten(a): 
    w = {t.text for t in a.iter('codeWorkHr')}; return 'H24' if w == {'H24'} else 'HX' if w == {'HX'} else 'Zeiten siehe AIP' if w else ''
def lesen(r, sh):
    out, zahl = [], collections.Counter()
    # Funk: Dienst → Frequenzen
    fq = collections.defaultdict(list); uni = {}
    for q in r.findall('Fqy'):
        v = float(q.findtext('FqyUid/valFreqTrans') or 0); s = q.find('FqyUid/SerUid')
        if q.findtext('uomFreq') == 'MHZ' and 118 <= v < 137: fq[s.get('mid')].append((f'{v:.3f}', sauber(q.findtext('Cdl/txtCallSign') or s.findtext('UniUid/txtName'), 40)))
    dienst = collections.defaultdict(list); rang = dict(TWR=0, COM=1, AFIS=1, FIS=1, INFO=1, OTHER=1, RAD=1, APP=2, ATIS=5, SMC=6)
    for s in r.findall('Ser'): u = s.find('SerUid'); dienst[u.find('UniUid').get('mid')] += [(rang.get(u.findtext('UniUid/codeType') if u.findtext('codeType') == 'OTHER' else u.findtext('codeType'), rang.get(u.findtext('UniUid/codeType'), 4)), *f) for f in fq[u.get('mid')]]
    platzfunk = collections.defaultdict(list)
    for u in r.findall('Uni'):
        a = u.find('AhpUid')
        if a is not None: platzfunk[a.get('mid')] += dienst[u.find('UniUid').get('mid')]
    luftfunk = collections.defaultdict(list)
    for s in r.findall('Sae'): luftfunk[s.find('SaeUid/AseUid').get('mid')] += fq[s.find('SaeUid/SerUid').get('mid')]
    gl = collections.defaultdict(list)  # Teilraum (CLASS) → benannter Luftraum mit gleicher Ausdehnung
    for a in r.findall('Adg'):
        q = a.find('AseUidSameExtent')
        if q is not None: gl[a.find('AdgUid/AseUid').get('mid')].append(q.get('mid'))
    form = {a.get('mid'): a.findtext('gmlPosList') for a in sh.findall('Ase')}; name = {a.find('AseUid').get('mid'): a for a in r.findall('Ase')}
    for m, a in name.items():
        u = a.find('AseUid'); reg, ty, kl = u.get('region'), u.findtext('codeType'), a.findtext('codeClass') or ''
        if reg not in LAND: continue
        if ty in ('TMA', 'CTA', 'CLASS'): k = 'dk' if kl == 'D' else 'c' if kl in ('A', 'B', 'C') else None
        else: k = ART.get(ty)
        o, n = hoehe(a, 'Upper'), hoehe(a, 'Lower')
        if not k or not o or not n or n[1] >= 10000 or not (fo := form.get(m) or next((form[e] for e in gl[m] if form.get(e)), None)): continue
        if k == 'ctr' and kl not in ('B', 'C', 'D'): kl = ''
        p = [tuple(map(float, q.split(',')[:2])) for q in fo.split()]
        if len(p) < 4: continue
        P = Polygon(p).buffer(0)
        if P.is_empty or not NAH.intersects(P): continue
        # Den deutschen Teil eines grenzüberschreitenden Luftraums liefert schon die DFS
        ft = lambda h: 0 if h == 'GND' else int(re.sub(r'\D', '', h)) * (100 if h[0] == 'F' else 1)
        for e, Q in VGL:
            if P.intersects(Q) and (e['k'] == k or k in ('c', 'dk') and e['k'] in ('c', 'dk')) and abs(ft(e['u']) - n[1]) <= 100: P = P.difference(Q.buffer(.0015))
        if P.area < Polygon(p).area * .999: zahl['gekürzt'] += 1
        teile = [q for q in getattr(P, 'geoms', [P]) if q.area > .0006]
        if not teile: zahl['doppelt'] += 1; continue
        fr = luftfunk[m] + [f for e in gl[m] for f in luftfunk[e]]; nm = a.findtext('txtName') or u.findtext('codeId')
        if ty == 'CLASS' and gl[m]: nm = name[gl[m][0]].findtext('txtName') or nm
        d = dict(k=k, i=u.findtext('codeId') if k in 'rd' else '', n=sauber(nm, 60), o=o[0], u=n[0], g='', q=reg)
        if k in ('c', 'dk'): d['c'] = kl or 'C'
        if k == 'ctr' and kl: d['c'] = kl
        ty = (re.search(r'TRA|TSA|CBA', nm.split()[0]) or [ty])[0] if k == 'r' else ty
        if ty in ('P', 'TRA', 'TSA', 'CBA'): d['y'] = ty
        z = zeiten(a); z and d.update(t=z); h = sauber(a.findtext('txtRmk')); h and d.update(h=h)
        if fr: d['f'] = [list(f) for f in dict.fromkeys(fr)][:2]
        for q in teile: out.append(('l', {**d, 'g': packen(flach(list(q.exterior.coords), .0003))})); zahl[reg, k] += 1
    # Platzrunden und VFR-Strecken: kubische Bézierkurven
    def kurve(t):
        q = [tuple(map(float, e.split(','))) for e in (t or '').split()]
        if len(q) < 4 or (len(q) - 1) % 3: return None
        o = [q[0]]
        for i in range(0, len(q) - 1, 3):
            a, b, c, d = q[i:i + 4]; o += [tuple(a[j] * (1 - s) ** 3 + 3 * b[j] * s * (1 - s) ** 2 + 3 * c[j] * s * s * (1 - s) + d[j] * s ** 3 for j in (0, 1)) for s in (.17, .33, .5, .67, .83, 1)]
        return o
    for p in r.findall('Prc'):
        ty, pl = p.findtext('codeType') or '', p.findtext('PrcUid/AhpUid/codeId') or ''
        if p.findtext('usageType') != 'FIXED_WING' or ty != 'TRAFFIC_CIRCUIT' and not ty.startswith('VFR_'): continue
        q = kurve(p.findtext('_beztrajectory/gmlPosList'))
        if not q: zahl['ohne Form', ty] += 1; continue
        if not NAH.intersects(LineString(q)): continue
        q = flach(q, .00006); nm = sauber(p.findtext('txtName'), 50); d = dict(a=pl, n=nm, g=packen(q))
        if ty == 'TRAFFIC_CIRCUIT':
            d['r'] = 'g' if re.search(r'GLID|SEGEL', nm) else 'u' if re.search(r'\bUL\b|TRIKE|MICRO', nm) else 'm'; h = hoehe(p, 'Tfc')
        else:
            d['r'] = dict(ARR='an', DEP='ab', TRANS='tr', HOLD='ho')[ty[4:]]; B = set()
            for l in p.findall('Leg'):
                for e in (l.find('entry'), l.find('exit')):
                    if e is not None: B.add(tuple((hoehe(e, w) or [''])[0] for w in ('Lower', 'Upper')))
            if ty == 'VFR_HOLD': B = {tuple((hoehe(p, w) or [''])[0] for w in ('Lower', 'Upper'))}
            b = B.pop() if len(B) == 1 else ('', ''); b[0] and d.update(u=b[0]); h = (b[1],) if b[1] else None
        if h: d['o'] = h[0]
        out.append(('s', d)); zahl[d['r'], 'mit Höhe' if h else 'ohne Höhe'] += 1
    # Flugplätze: Nachbarländer und die Plätze in Deutschland, die der DFS-Datensatz nicht führt
    bahn, lage = collections.defaultdict(dict), {}
    for b in r.findall('Rwy'):
        u = b.find('RwyUid'); f = .3048 if b.findtext('uomDimRwy') == 'FT' else 1; z = lambda k: round(float(b.findtext(k)) * f) if (b.findtext(k) or '').strip() and float(b.findtext(k)) else None
        bahn[u.find('AhpUid').get('mid')][u.get('mid')] = [u.findtext('txtDesig'), z('valLen'), z('valWid'), {'ASPH': 'ASPH', 'CONC': 'CONC', 'GRASS': 'GRASS', 'GRVL': 'GRAVEL', 'SAND': 'SAND', 'WATER': 'WATER'}.get(b.findtext('codeComposition'), b.findtext('codeComposition') or ''), {}]
    for e in r.findall('Rdd'):
        u = e.find('RddUid'); k = {'TORA': 0, 'LDA': 1}.get(u.findtext('codeType')); w = u.find('RdnUid/RwyUid'); B = bahn[w.find('AhpUid').get('mid')].get(w.get('mid'))
        if k is None or not B or not (e.findtext('valDist') or '').strip(): continue
        v = round(float(e.findtext('valDist')) * (.3048 if e.findtext('uomDist') == 'FT' else 1)); q = B[4].setdefault(u.findtext('RdnUid/txtDesig'), [None, None])
        if v: q[k] = v if q[k] is None else min(q[k], v)
    for a in r.findall('Ahp'):
        u = a.find('AhpUid'); reg, i, ty = u.get('region'), a.findtext('codeIcao') or '', a.findtext('codeType'); la, lo = grad(a.findtext('geoLat')), grad(a.findtext('geoLong')); mil = reg == 'ED' and i.startswith('ET'); m = u.get('mid')
        if ty not in ('AD', 'UL') and not mil or reg == 'ED' and not mil or i in ICAO or re.search(r'CLSD|CLOSED', a.findtext('txtName') or '') or not NAH.contains(Point(lo, la)): continue
        if any(abs(q[0] - la) < .004 and abs(q[1] - lo) < .006 for q in HIER): zahl['Platz schon da'] += 1; continue
        f = {}; [f.setdefault((v, c), [g, v, c]) for g, v, c in sorted((2 if 'RADAR' in c else g, v, c) for g, v, c in platzfunk[m])]
        h = a.findtext('valElev'); h = round(float(h) / (.3048 if a.findtext('uomDistVer') == 'M' else 1)) if h and h.strip() else None
        d = dict(i=i, n=sauber(a.findtext('txtName'), 50), p=[round(la, 5), round(lo, 5)], h=h, a='u' if ty == 'UL' else '', f=sorted(f.values())[:8],
                 b=[[*b[:4], [[k, *v] for k, v in sorted(b[4].items())]] for b in sorted(bahn[m].values(), key=lambda b: -(b[1] or 0))], ppr=0, q=reg)
        if mil: d['m'] = 1
        out.append(('p', d)); zahl['Platz', reg, 'mit Funk' if f else 'ohne Funk', 'mit Bahn' if d['b'] else 'ohne Bahn'] += 1
    print(*sorted(f'{k}: {v}' for k, v in zahl.items()), sep='\n'); return out
stand, alle, t0 = [], collections.OrderedDict(), REF + timedelta(days=(datetime.now(timezone.utc) - REF).days // 28 * 28)
for t in (t0, t0 + timedelta(days=28)):
    c = airac(t); r = laden(c, 'ofmx_ed.xml')
    if r is None:
        if not stand: raise SystemExit('Kein Stand für heute')
        print('AIRAC', c, 'noch nicht veröffentlicht'); continue
    for x in lesen(r, laden(c, 'ofmx_ed_ofmShapeExtension.xml')): s = (x[0], json.dumps(x[1], ensure_ascii=False, separators=(',', ':'))); alle[s] = alle.get(s, 0) | 1 << len(stand)
    stand.append(f'{t:%Y-%m-%d}')
with open(f'{ROOT}/karte/ofmdaten.js', 'w') as f:
    f.write('// Enthält Angaben aus der Datenbank von open flightmaps (OFMA General Users License), siehe www.openflightmaps.org. Nicht amtlich.\n// Auszug, Linien vereinfacht, Inhalt unverändert. Erzeugt mit tools/build-ofm.py. l: Lufträume der Nachbarländer, s: Platzrunden und VFR-Strecken, p: Flugplätze (Aufbau wie platzdaten.js). Je Eintrag [Daten, Bitmaske der Stände]\n'
            f'window.OFMDATEN={{stand:{json.dumps(stand)}' + ''.join(f',\n{k}:[\n' + ',\n'.join(f'[{s},{m}]' for (a, s), m in alle.items() if a == k) + '\n]' for k in 'lsp') + '};\n')
print(stand, len(alle), os.path.getsize(f'{ROOT}/karte/ofmdaten.js'))
