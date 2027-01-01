#!/usr/bin/env python3
"""Erzeugt karte/satellit/<Stand>/*.bin und karte/satellitdaten.js aus dem wolkenfreien Sentinel-2-Jahresbild der ESA WorldCover (RGBNIR-Median, 10 m, CC BY 4.0).
Aufruf: python3 tools/build-satellit.py ORDNER [JAHR]   (ORDNER: Zwischenspeicher, etwa 20 GB; lädt etwa 40 GB; braucht numpy, rasterio, Pillow, curl)
Nur nötig, wenn es ein neueres Bild gibt oder sich das Gebiet ändert: Jeder neue Stand vergrößert das Repo um die ganze Größe. Danach Version in karte/sw.js, karte/karte.js und karte/index.html erhöhen.
Kachel: WebP mit 512 × 512 Bildpunkten auf den Stufen 7 bis 10 und 12 (Stufe 12: rund 12 m je Bildpunkt). Stufe 11 setzt die App aus Stufe 12 zusammen.
Paket: Kacheln hintereinander, je z u8, x u16, y u16, Länge u32, Inhalt (little endian), wie bei osm/."""
import glob, io, json, math, os, re, struct, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, rasterio
from rasterio.merge import merge
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling
from PIL import Image
ROOT, ORD, JAHR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else '2021'
R, STAND, V = 20037508.342789244, 's2-' + JAHR, {'2021': 'v200', '2020': 'v100'}[JAHR]
GEB = json.loads(re.search(r'=\s*(\{.*\})', open(f'{ROOT}/karte/gebiet.js').read().replace("'", '"'), re.S)[1])
T12 = sorted((x, int(y)) for y, v in GEB.items() for i in range(0, len(v), 2) for x in range(v[i], v[i + 1] + 1))
lon = lambda x: x / 4096 * 360 - 180
lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 4096))))
def grad(x, y):  # Gradfelder, die eine Kachel der Stufe 12 samt Rand berührt
    return {(math.floor(a), math.floor(o)) for a in (lat(y) + .002, lat(y + 1) - .002) for o in (lon(x) - .002, lon(x + 1) + .002)}
def holen(k):
    f = f'{ORD}/{k[0]}_{k[1]}.tif'
    if os.path.exists(f) or os.path.exists(f + '.leer'): return
    u = f'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/{JAHR}/N{k[0]:02d}/ESA_WorldCover_10m_{JAHR}_{V}_N{k[0]:02d}E{k[1]:03d}_S2RGBNIR.tif'; roh = f + '.roh'
    for n in range(5):
        c = subprocess.run(['curl', '-sS', '-m', '900', '-w', '%{http_code}', '-o', roh, u], capture_output=True, text=True); s = c.stdout[-3:]
        if s == '404': os.remove(roh); open(f + '.leer', 'w').close(); return
        if s == '200' and c.returncode == 0: break
        time.sleep(3 * 2 ** n)
    else: raise RuntimeError('Nicht geladen: ' + u)
    with rasterio.open(roh) as d:
        p = d.profile; p.update(count=3, dtype='uint8', nodata=0, compress='deflate', zlevel=1, predictor=2, blockxsize=512, blockysize=512)
        with rasterio.open(f + '.neu', 'w', **p) as z:
            for i, (lo, hi) in enumerate(((60, 1900), (110, 1900), (60, 1650)), 1):  # Helligkeit wie ein Foto, je Farbe gleich für das ganze Gebiet
                a = d.read(i); lut = np.clip(1 + 254 * np.clip((np.arange(65536) - lo) / (hi - lo), 0, 1) ** .58, 1, 255).astype('u1'); lut[0] = 0; z.write(lut[a], i)
    os.rename(f + '.neu', f); os.remove(roh); print('geladen', k, flush=True)
MEER, RAND = np.array([38, 66, 84], 'u1'), np.array([223, 229, 232], 'u1')  # Meer ohne Bild, Fläche außerhalb des Gebiets (wie der Hintergrund der App)
def rohbild(x, y):  # Kachel der Stufe 12 mit 512 Bildpunkten
    s = 2 * R / 4096; B = (-R + x * s, R - (y + 1) * s, -R + (x + 1) * s, R - y * s); Q = [rasterio.open(f) for f in (f'{ORD}/{a}_{o}.tif' for a, o in grad(x, y)) if os.path.exists(f)]; o = np.zeros((3, 512, 512), 'u1')
    if Q:
        m, tf = merge(Q, bounds=(lon(x) - .0015, lat(y + 1) - .0015, lon(x + 1) + .0015, lat(y) + .0015), nodata=0); reproject(m, o, src_transform=tf, src_crs='EPSG:4326', dst_transform=from_bounds(*B, 512, 512), dst_crs='EPSG:3857', src_nodata=0, dst_nodata=0, resampling=Resampling.cubic)
        for q in Q: q.close()
    o = o.transpose(1, 2, 0); leer = ~o.any(-1); o[leer] = MEER; return o, leer.mean()
def webp(a, q): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def block(k):  # alle Kacheln der Stufe 12 in einer Kachel der Stufe 9, dazu je ein verkleinertes Bild für die kleineren Stufen
    out, leer = [], 0
    for x, y in k[1]:
        a, l = rohbild(x, y); leer += l; out.append((12, x, y, webp(a, 36))); t = np.asarray(Image.fromarray(a).resize((128, 128), Image.BOX)); np.save(f'{ORD}/k/{x}_{y}.npy', t)
    return out, leer
def zehn(k):
    a = np.full((512, 512, 3), RAND, 'u1')
    for i in range(4):
        for j in range(4):
            f = f'{ORD}/k/{k[0] * 4 + i}_{k[1] * 4 + j}.npy'
            if os.path.exists(f): a[j * 128:j * 128 + 128, i * 128:i * 128 + 128] = np.load(f)
    return k, a
def probe(x, y): return webp(rohbild(x, y)[0], 36)
if __name__ == '__main__':
    os.makedirs(ORD + '/k', exist_ok=True); G = sorted(set().union(*(grad(x, y) for x, y in T12))); print(len(T12), 'Kacheln,', len(G), 'Gradfelder', flush=True)
    with ProcessPoolExecutor(5) as e: list(e.map(holen, G))
    if 'nur-laden' in sys.argv: sys.exit()
    for f in glob.glob(ORD + '/k/*.npy'): os.remove(f)
    N = {}; [N.setdefault((x >> 3, y >> 3), []).append((x, y)) for x, y in T12]
    ziel = f'{ROOT}/karte/satellit/{STAND}'; os.makedirs(ziel, exist_ok=True); [os.remove(f) for f in glob.glob(ziel + '/*.bin')]
    P, n, akt, tot, leer = [], 0, bytearray(), {}, 0
    def weg():
        global akt
        if akt: q = f'{len(P):03d}'; open(f'{ziel}/{q}.bin', 'wb').write(akt); P.append([q, len(akt)]); akt = bytearray()
    def dazu(z, x, y, d):
        global n
        akt.extend(struct.pack('<BHHI', z, x, y, len(d)) + d); n += 1; tot[z] = tot.get(z, 0) + len(d)
        if len(akt) > 3e6: weg()
    with ProcessPoolExecutor(4) as e:
        E12 = []
        for out, l in e.map(block, sorted(N.items())): E12.append(out); leer += l; print(len(E12), '/', len(N), flush=True)
        def halb(Q):
            r = {}
            for (x, y) in Q: r.setdefault((x >> 1, y >> 1), np.full((1024, 1024, 3), RAND, 'u1'))[(y & 1) * 512:(y & 1) * 512 + 512, (x & 1) * 512:(x & 1) * 512 + 512] = Q[x, y]
            return {k: np.asarray(Image.fromarray(a).resize((512, 512), Image.BOX)) for k, a in r.items()}
        K10 = dict(e.map(zehn, sorted({(x >> 2, y >> 2) for x, y in T12}))); K9 = halb(K10); K8 = halb(K9); K7 = halb(K8)
        for z, Q in ((7, K7), (8, K8), (9, K9), (10, K10)):
            for (x, y), a in sorted(Q.items()): dazu(z, x, y, webp(a, 45 if z == 10 else 50))
        for out in E12: [dazu(*t) for t in out]
    weg()
    with open(f'{ROOT}/karte/satellitdaten.js', 'w') as f:
        f.write(f'// Satellitenbild: ESA WorldCover Sentinel-2-Median {JAHR}, CC BY 4.0 (siehe Hinweise in index.html). Erzeugt mit tools/build-satellit.py\nwindow.SATELLITDATEN={json.dumps(dict(stand=STAND, jahr=JAHR, n=n, pakete=P), separators=(",", ":"))};\n')
    print(n, 'Kacheln', {k: round(v / 1e6, 1) for k, v in tot.items()}, 'MB,', len(P), 'Pakete, ohne Bild (Meer):', round(leer, 1), 'Kacheln')
