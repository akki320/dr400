#!/usr/bin/env python3
"""Baut aus index.html eine einzelne HTML-Datei ohne Nebendateien (z. B. für den Drive-Ordner).
Aufruf: python3 tools/build-standalone.py ZIEL.html"""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')
def inline(m):
    js = (root / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script')
    return '<script>\n' + js + '\n</script>'
html = re.sub(r'<script src="((?:vendor|assets|firebase)/[^"]+|(?:rechenweg|hoehenwind|pdf-export|rueckflug|platzdaten|abschnitte|ablauf|abgleich|konto)\.js)"></script>', inline, html)
pathlib.Path(sys.argv[1]).write_text(html, encoding='utf-8')
