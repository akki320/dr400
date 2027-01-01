#!/bin/bash
# Bildschirmfotos im Simulator: fotos.sh KENNUNG GERÄT
mkdir -p /tmp/fotos; D=$1; APP=/tmp/dd/Build/Products/Debug-iphonesimulator/VFRKarte.app; ID=io.github.akki320.vfrkarte
# Kein Befehl darf hängen bleiben
t() { s=$1; shift; perl -e 'alarm shift; exec @ARGV' $s "$@" || echo "nicht fertig: $*" | cut -c1-120; }
date +%T; t 120 xcrun simctl bootstatus $D > /dev/null; date +%T
t 90 xcrun simctl install $D "$APP"; date +%T
t 15 xcrun simctl privacy $D grant location $ID
t 15 xcrun simctl location $D start --speed=55 51.0114,7.0092 51.3,7.3
foto() { n=$1; w=$2; shift 2; t 10 xcrun simctl terminate $D $ID >/dev/null 2>&1; t 30 xcrun simctl launch --stdout=/tmp/fotos/$n.txt --stderr=/tmp/fotos/$n.err $D $ID "$@" >/dev/null; sleep $w; t 20 xcrun simctl io $D screenshot --type=jpeg "/tmp/fotos/$n.jpg" >/dev/null 2>&1; echo "$n $(date +%T)"; }
if [[ $2 == iPhone* ]]; then
  foto 1-uebersicht 20 -ansicht 51.2,10.3,6
  foto 2-koeln 8 -ansicht 51.0,7.0,9
  foto 4-tipp 8 -ansicht 51.0114,7.0092,12 -vorfuehren tipp
  foto 6-gps 12 -ansicht 51.0,7.0,10 -vorfuehren gps
  foto 8-blatt 8 -vorfuehren blatt
  foto 10-luftbild 25 -ansicht 51.0114,7.0092,16 -grund sat -vorfuehren luftbild
  foto 11-daten 15 -ansicht 51.0,7.0,8 -vorfuehren daten
else
  foto 3-koeln 15 -ansicht 50.95,7.1,10
  foto 5-messen 9 -ansicht 51.15,7.0,10 -vorfuehren messen
  foto 7-sat 12 -ansicht 51.0114,7.0092,15 -grund sat
  foto 12-alpen 9 -ansicht 47.4,11.2,8
  foto 9-ebenen 9 -ansicht 47.6,10.9,9 -vorfuehren ebenen
fi
cat /tmp/fotos/*.txt | grep -E 'ZEIT|LUFTBILD|DATEN' | sort | uniq | head -40
cat /tmp/fotos/*.err | cut -c1-200 | sort | uniq -c | sort -rn | head -12
# Verkleinert auch ins Protokoll, damit die Bilder ohne Artefakt-Download lesbar sind
for f in /tmp/fotos/*.jpg; do sips -Z 1400 -s format jpeg -s formatOptions 55 "$f" --out /tmp/k.jpg >/dev/null 2>&1; echo "BILD $(basename "$f" .jpg) $(base64 -i /tmp/k.jpg | tr -d '\n' | fold -w 60000 | tr '\n' '~')" | tr '~' '\n' | sed 's/^/B64 /'; done
t 30 xcrun simctl shutdown all
