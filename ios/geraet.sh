#!/bin/bash
# Kennung des neuesten Simulators, dessen Name mit $1 beginnt
xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith(sys.argv[1]) and not x['name'].startswith(sys.argv[1]+' Pro')][-1])" "$1"
