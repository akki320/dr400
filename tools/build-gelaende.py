#!/usr/bin/env python3
"""Erzeugt karte/gelaende/<Stand>/*.bin und karte/gelaendedaten.js aus dem Höhenmodell Copernicus DEM (GLO-90 für Relief und Höhen, GLO-30 für die größte Höhe je Feld).
Aufruf: python3 tools/build-gelaende.py ORDNER   (ORDNER: Zwischenspeicher, etwa 400 MB; braucht numpy, rasterio, Pillow; lädt für die Feldhöhen zusätzlich etwa 3 GB, ohne sie abzulegen)
Nur nötig, wenn sich das Höhenmodell oder das Gebiet ändert. Danach Version in karte/sw.js, karte/karte.js und karte/index.html erhöhen.
Kachel (Stufen 7 bis 10): u32 Länge, Relief als WebP (Grau, 128 = eben), danach auf Stufe 10 die Höhen: 128 × 128 Werte zu 5 m, aufgerundet, je Zeile als Differenzen (i16), mit deflate-raw gepackt.
Paket: Kacheln hintereinander, je z u8, x u16, y u16, Länge u32, Inhalt (little endian), wie bei osm/."""
import io, json, os, re, struct, subprocess, sys, time, zlib, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.io import MemoryFile
from rasterio.merge import merge
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from PIL import Image
ROOT, ORD, STAND = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), sys.argv[1], 'cop1'
R = 20037508.342789244
LA, LO = range(46, 56), range(4, 17)
def holen(art, r, a, o):
    n = f'Copernicus_DSM_COG_{r}_N{a:02d}_00_E{o:03d}_00_DEM'; u = f'https://copernicus-dem-{art}m.s3.amazonaws.com/{n}/{n}.tif'
    for _ in range(4):
        p = subprocess.run(['curl', '-sS', '-m', '200', '-w', '%{http_code}', '-o', '-', u], capture_output=True).stdout
        if p[-3:] == b'200': return p[:-3]
        if p[-3:] == b'404': return None  # nur Meer
        time.sleep(3)
    raise SystemExit('Nicht geladen: ' + u)
def neunzig(k):
    f = f'{ORD}/{k[0]}_{k[1]}.tif'
    if not os.path.exists(f):
        b = holen(90, 30, *k)
        if b: open(f, 'wb').write(b)
def dreissig(k):
    f = f'{ORD}/m{k[0]}_{k[1]}.json'
    if not os.path.exists(f):
        b, M = holen(30, 10, *k), {}
        if b:
            with MemoryFile(b) as m, m.open() as d: A = d.read(1); h, w = A.shape
            for i in range(2):
                for j in range(2): M[f'{k[0] + .5 - i * .5},{k[1] + j * .5}'] = float(A[i * h // 2:(i + 1) * h // 2, j * w // 2:(j + 1) * w // 2].max())
        json.dump(M, open(f, 'w'))
    return json.load(open(f))
os.makedirs(ORD, exist_ok=True)
with ThreadPoolExecutor(6) as e: list(e.map(neunzig, [(a, o) for a in LA for o in LO]))
FELD = {}
with ThreadPoolExecutor(4) as e:
    for m in e.map(dreissig, [(a, o) for a in LA if a >= 47 for o in LO if 5 <= o <= 15]): FELD.update(m)
GEB = json.loads(re.search(r'=\s*(\{.*\})', open(f'{ROOT}/karte/gebiet.js').read().replace("'", '"'), re.S)[1])  # Stufe 12: Zeile → [von, bis, …]
T12 = {(x, int(y)) for y, v in GEB.items() for i in range(0, len(v), 2) for x in range(v[i], v[i + 1] + 1)}
src = [rasterio.open(f) for f in glob.glob(f'{ORD}/*.tif')]
M, tf = merge(src, res=(1 / 1200, 1 / 1200), nodata=0); M = M[0]; print('Mosaik', M.shape, M.max())
def stufe(z):
    T = sorted({(x >> 12 - z, y >> 12 - z) for x, y in T12}); x0, x1, y0, y1 = min(t[0] for t in T), max(t[0] for t in T) + 1, min(t[1] for t in T), max(t[1] for t in T) + 1
    s = 2 * R / 2 ** z; B = (-R + x0 * s, R - y1 * s, -R + x1 * s, R - y0 * s); W, H = (x1 - x0) * 256, (y1 - y0) * 256
    def raster(w, h, art): D = np.zeros((h, w), 'f4'); reproject(M, D, src_transform=tf, src_crs='EPSG:4326', dst_transform=from_bounds(*B, w, h), dst_crs='EPSG:3857', resampling=art); return D
    D = raster(W, H, Resampling.bilinear if z == 10 else Resampling.average); m = s / 256 * np.cos(np.radians(51))  # Meter je Bildpunkt
    gy, gx = np.gradient(D, m); f = {7: 7, 8: 5.5, 9: 4.2, 10: 3.2}[z]; gx *= f; gy *= f; n = np.sqrt(1 + gx * gx + gy * gy); h = np.radians(45)
    L = sum(w * (np.sin(h) + np.cos(h) * (-gx * np.sin(np.radians(a)) + gy * np.cos(np.radians(a)))) / n for a, w in ((315, .6), (270, .2), (360, .2)))  # Licht vor allem aus Nordwest
    G = np.clip(128 + (L - np.sin(h)) * 170, 0, 255).astype('u1')
    E = np.ceil(raster(W // 2, H // 2, Resampling.max) / 5).clip(0, 2000).astype('i2') if z == 10 else None
    for x, y in T:
        a, b = (x - x0) * 256, (y - y0) * 256; o = io.BytesIO(); Image.fromarray(G[b:b + 256, a:a + 256]).convert('RGB').save(o, 'WEBP', quality=45, method=6); w = o.getvalue(); d = struct.pack('<I', len(w)) + w
        if z == 10:
            q = E[b // 2:b // 2 + 128, a // 2:a // 2 + 128]; c = zlib.compressobj(9, 8, -15); d += c.compress(np.diff(q, axis=1, prepend=0).astype('<i2').tobytes()) + c.flush()
        yield z, x, y, d
P, n, akt, tot = [], 0, bytearray(), {}
ziel = f'{ROOT}/karte/gelaende/{STAND}'; os.makedirs(ziel, exist_ok=True)
for f in glob.glob(ziel + '/*.bin'): os.remove(f)
def weg():
    global akt
    if akt: q = f'{len(P):02d}'; open(f'{ziel}/{q}.bin', 'wb').write(akt); P.append([q, len(akt)]); akt = bytearray()
for z in (7, 8, 9, 10):
    for z_, x, y, d in stufe(z):
        akt += struct.pack('<BHHI', z_, x, y, len(d)) + d; n += 1; tot[z] = tot.get(z, 0) + len(d)
        if len(akt) > 1.5e6: weg()
weg()
with open(f'{ROOT}/karte/gelaendedaten.js', 'w') as f:
    f.write('// Gelände: Copernicus DEM GLO-90 und GLO-30, Nutzung frei mit Quellenangabe (siehe Hinweise in index.html). Erzeugt mit tools/build-gelaende.py\n// feld: größte Geländehöhe in m je Feld von 30\' × 30\', Schlüssel: Südwestecke\n'
            f'window.GELAENDEDATEN={json.dumps(dict(stand=STAND, n=n, pakete=P, feld={k: int(-(-v // 1)) for k, v in sorted(FELD.items()) if v > 0}), separators=(",", ":"))};\n')
print(n, 'Kacheln', {k: round(v / 1e6, 1) for k, v in tot.items()}, 'MB,', len(P), 'Pakete', 'Zugspitze', FELD.get('47.0,10.5'))
