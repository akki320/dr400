"""Lädt Datensätze der DFS über deren REST-API (https://aip.dfs.de/datasets/documentation/rest_api_documentation.pdf).
Für heute gilt der Snapshot (9999), nicht die Ausgabe NOW (0): Nur er enthält auch Berichtigungen seit dem letzten AIRAC-Termin. Dazu kommt der nächste Stand (1)."""
import re, json, hashlib, urllib.request
API = 'https://aip.dfs.de/datasets/rest/'
def holen(u):
    with urllib.request.urlopen(u, timeout=300) as r: return r.read()
def staende(*namen):
    """Liefert je Stand (Beginn des AIRAC-Zyklus JJJJ-MM-TT, [Datei je Name])"""
    amdt = {a['Amdt']: a for a in json.loads(holen(API))['Amdts']}
    for nr, tag in ((9999, amdt[0]['AmdtNumeric']), (1, amdt[1]['AmdtNumeric'])):
        todo, hab = list(amdt[nr]['Metadata']['datasets']), {}
        while todo:
            d = todo.pop()
            if d['type'] == 'group': todo += d['items']; continue
            for r in d['releases']:
                m = re.match(r'ED_(\w+?)_\d{4}-\d\d-\d\d_.*\.xml$', r['filename'])
                if not m or m[1] not in namen: continue
                b = holen(f"{API}{nr}/{r['filename']}")
                if hashlib.sha512(b).hexdigest() != r['checksum']['value']: raise SystemExit('Prüfsumme falsch: ' + r['filename'])
                print('geladen:', r['filename']); hab[m[1]] = b
        yield re.sub(r'(\d{4})(\d\d)(\d\d)', r'\1-\2-\3', str(tag)), [hab[n] for n in namen]
