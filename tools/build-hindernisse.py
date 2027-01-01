#!/usr/bin/env python3
"""Erzeugt karte/hindernisdaten.js aus den amtlichen Hindernisdaten der DFS (ED Obstacles Area 1, AIXM 5.1.1, CC BY 4.0).
Aufruf: python3 tools/build-hindernisse.py   (lädt den heutigen und den nächsten Stand, siehe dfs.py)
Danach Version in karte/sw.js, karte/karte.js und karte/index.html erhöhen."""
import os, json, math, collections, xml.etree.ElementTree as ET
from dfs import staende
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A, G = '{http://www.aixm.aero/schema/5.1.1}', '{http://www.opengis.net/gml/3.2}'
ART = {'WINDMILL': 'w', 'WINDTURBINE': 'w', 'TRANSMISSION_LINE': 'h', 'STACK': 's', 'ANTENNA': 'a', 'POLE': 'a', 'TOWER': 't', 'BUILDING': 'g', 'SPIRE': 'g', 'BRIDGE': 'g', 'TANK': 'g', 'INDUSTRIAL_SYSTEM': 'g',
       'NUCLEAR_REACTOR': 'g', 'CRANE': 'c', 'CABLE_CAR': 'b', 'OTHER:CABLE_ABOVE_VALLEY_BOTTOM': 'k'}  # alles andere: x

def fuss(e):
    if e is None or not (e.text or '').strip(): return None
    v = float(e.text); u = e.get('uom')
    if u not in ('FT', 'M'): raise SystemExit(f'Unbekannte Einheit {u}')
    return v / .3048 if u == 'M' else v

def lesen(b):
    root, out, weg = ET.fromstring(b), [], collections.Counter()
    for vs in root.iter(A + 'VerticalStructure'):
        for ts in vs.iter(A + 'VerticalStructureTimeSlice'):
            name = ts.findtext(A + 'name') or ''
            for p in ts.findall(f'{A}part/{A}VerticalStructurePart'):
                t = p.findtext(A + 'type') or ts.findtext(A + 'type') or ''
                hoch, pt = fuss(p.find(A + 'verticalExtent')), p.find(f'{A}horizontalProjection_location/{A}ElevatedPoint')
                if pt is None: weg['kein Punkt ' + ','.join(c.tag.split('}')[1] for c in p if 'horizontal' in c.tag)] += 1; continue
                la, lo = map(float, pt.findtext(G + 'pos').split()); msl = fuss(pt.find(A + 'elevation'))
                if msl is None: weg['keine Höhe'] += 1; continue
                if not (46.5 < la < 56 and 5 < lo < 16): raise SystemExit(f'Lage unplausibel: {name} {la} {lo}')
                licht = any(x in (n.text or '') for n in p.iter(A + 'note') for x in ('NATIONAL REGULATION', 'ICAO CONFORM'))
                out.append((name, int(p.findtext(A + 'designator') or 0), round((la - 46) * 1e5), round((lo - 5) * 1e5), math.ceil(msl - .05), math.ceil(hoch - .05) if hoch is not None else 0, ART.get(t, 'x') + ('l' if licht else '')))
    return out, weg
if __name__ == '__main__':
    stand, alle = [], {}
    for tag, (b,) in staende('Obstacles_Area_1'):
        o, weg = lesen(b)
        if weg or len(o) < 20000: raise SystemExit(f'Datei bitte prüfen: ausgelassen {dict(weg)}, {len(o)} Hindernisse')
        print(tag, len(o), 'Hindernisse, Arten', dict(collections.Counter(x[6][0] for x in o)))
        for x in o: alle[x] = alle.get(x, 0) | 1 << len(stand)
        stand.append(tag)
    gruppen = collections.defaultdict(list)
    for x in sorted(alle): gruppen[x[0]].append(','.join(map(str, x[2:6])) + ',' + x[6] + str(alle[x]))
    with open(os.path.join(ROOT, 'karte/hindernisdaten.js'), 'w', encoding='utf8') as f:
        f.write(f'''// Hindernisse in Deutschland (ab etwa 100 m über Grund), Stände {', '.join(stand)}. Erzeugt mit tools/build-hindernisse.py, nicht von Hand ändern.
// Rechteinhaberin: DFS Deutsche Flugsicherung GmbH, Datensatz „ED Obstacles Area 1“, https://aip.dfs.de/datasets/. Lizenz: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
// Geändert: aus AIXM 5.1.1 gekürzt, Höhen auf ganze Fuß aufgerundet. Je Zeile: Name|Breite−46°,Länge−5° (1e-5°),Höhe MSL,Höhe über Grund (0 = unbekannt),Art[l = beleuchtet]Stände (Bitmaske)|…
window.HINDERNISSE={{stand:{json.dumps(stand)},d:`''' + '\n'.join(n + '|' + '|'.join(v) for n, v in gruppen.items()) + '`};\n')
