#!/bin/bash
# Bildschirmfotos im Simulator: Name | Gerät | Argumente
set -e
mkdir -p /tmp/fotos; APP=$(ls -d /tmp/dd/Build/Products/Debug-iphonesimulator/VFRKarte.app); ID=io.github.akki320.vfrkarte
IPAD=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if 'iPad Air 11' in x['name']][-1])")
xcrun simctl boot $IPAD || true; xcrun simctl bootstatus $IPAD >/dev/null
for d in $IPHONE $IPAD; do xcrun simctl install $d "$APP"; xcrun simctl privacy $d grant location $ID; xcrun simctl status_bar $d override --time 10:00 --batteryLevel 100 || true; xcrun simctl location $d start --speed=55 51.0114,7.0092 51.3,7.3; done
foto() { n=$1; d=$2; w=$3; shift 3; xcrun simctl terminate $d $ID 2>/dev/null || true; xcrun simctl launch --stdout=/tmp/fotos/$n.txt --stderr=/tmp/fotos/$n.err $d $ID "$@" >/dev/null; sleep $w; xcrun simctl io $d screenshot --type=jpeg /tmp/fotos/$n.jpg >/dev/null 2>&1; echo "$n ok"; }
foto 1-uebersicht $IPHONE 14 -ansicht 51.2,10.3,6
foto 2-koeln $IPHONE 10 -ansicht 51.0,7.0,9 &
foto 3-koeln-ipad $IPAD 14 -ansicht 50.95,7.1,10 ; wait
foto 4-tipp $IPHONE 10 -ansicht 51.0114,7.0092,12 -vorfuehren tipp &
foto 5-messen-ipad $IPAD 10 -ansicht 51.15,7.0,10 -vorfuehren messen ; wait
foto 6-gps $IPHONE 14 -vorfuehren gps &
foto 7-sat-ipad $IPAD 16 -ansicht 51.0114,7.0092,15 -grund sat ; wait
foto 8-blatt $IPHONE 9 -vorfuehren blatt &
foto 9-ebenen-ipad $IPAD 9 -ansicht 47.6,10.9,9 -vorfuehren ebenen ; wait
foto 10-luftbild $IPHONE 30 -ansicht 51.0114,7.0092,16 -grund sat -vorfuehren luftbild
cat /tmp/fotos/10-luftbild.txt | head; cat /tmp/fotos/*.err | sort | uniq -c | sort -rn | head -20
