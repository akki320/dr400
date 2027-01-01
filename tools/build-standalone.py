#!/usr/bin/env python3
"""Baut aus index.html eine einzelne HTML-Datei ohne Nebendateien (z. B. für den Drive-Ordner).
Aufruf: python3 tools/build-standalone.py ZIEL.html"""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')
version = re.search(r"\{v:'([\d.]+)'", html).group(1)
stale = re.findall(r'<script src="[^"?]+\?v=([^"]*)"', html) + re.findall(r"const V='([\d.]+)'", (root / 'sw.js').read_text(encoding='utf-8'))
if any(v != version for v in stale) or re.search(r'<script src="[^"?]+"', html):
    sys.exit(f'Version {version}: ?v= der Skripte in index.html oder CACHE in sw.js passt nicht')
def inline(m):
    js = (root / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script')
    return '<script>\n' + js + '\n</script>'
html = re.sub(r'<script src="((?:vendor|assets|firebase)/[^"?]+|(?:vfrkarte|offline|flugzeuge|rechenweg|strecken|hoehenwind|taf|pdf-export|rueckflug|platzdaten|abschnitte|ablauf|abgleich|konto)\.js)(?:\?v=[^"]*)?"></script>', inline, html)
html = re.sub(r'<link rel="stylesheet" href="(vendor/[^"]+)">', lambda m: '<style>\n' + (root / m.group(1)).read_text(encoding='utf-8') + '\n</style>', html)
html = re.sub(r'<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>\n', '', html)  # Nebendateien gibt es hier nicht
pathlib.Path(sys.argv[1]).write_text(html, encoding='utf-8')
