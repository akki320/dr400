#!/usr/bin/env python3
"""Baut kurz.html, die Kurzversion für erfahrene Flieger, als einzelne Datei aus index.html und den Nebendateien.
Aufruf nach jeder Änderung am Dashboard: python3 tools/build-kurz.py [ZIEL.html]"""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
read = lambda p: (root / p).read_text(encoding='utf-8')
KEEP = ['flugzeuge.js', 'rechenweg.js', 'strecken.js', 'hoehenwind.js', 'taf.js', 'vendor/pdf-lib.min.js', 'assets/lba-formular.js',
        'pdf-export.js', 'assets/flugplaetze.js', 'rueckflug.js', 'abschnitte.js', 'ablauf.js']  # statt ablauf.js kommt kurz.js
html, seen = read('index.html'), []
def script(m):
    name = m.group(1)
    if name not in KEEP: return ''
    seen.append(name)
    return '<script>\n' + read('kurz.js' if name == 'ablauf.js' else name).replace('</script', '<\\/script') + '\n</script>'
html = re.sub(r'<script src="([^"?]+)(?:\?v=[^"]*)?"></script>\n?', script, html)
if sorted(seen) != sorted(KEEP): sys.exit(f'Skripte fehlen in index.html: {set(KEEP) - set(seen)}')
html, n = re.subn(r'<link rel="stylesheet" href="vendor/leaflet.css">', lambda m: '<style>\n' + read('kurz.css') + '</style>', html)
if n != 1: sys.exit('Stelle für kurz.css in index.html nicht gefunden')
html = re.sub(r'<link rel="manifest"[^>]*>\n', '', html)  # sonst öffnet das Symbol auf dem Home-Bildschirm die Vollversion
html = html.replace('efmd_', 'kurz_')  # eigener Speicher im Browser, damit sich beide Fassungen nicht überschreiben
pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root / 'kurz.html').write_text(html, encoding='utf-8')
