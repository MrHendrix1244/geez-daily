#!/usr/bin/env bash
# Separate the singing from the accompaniment (Demucs htdemucs, MIT licence, runs on CPU, free) so melody lines for
# mezmur references come from the voices only. Offline only: the app never runs this, and no audio is published.
# Usage: scripts/sep-vocals.sh <catalog.json> <work dir> <python with demucs>
#   catalog.json: [{"url": ...}] as for zmelody.js. Writes <work dir>/v/<n>.wav (22.05 kHz mono vocals) and
#   <work dir>/vcat.json: [{"url": "file://...wav", "src": <original url>}] to run zmelody.js on.
# Resumable: finished files are skipped. Needs ffmpeg and the model weights from dl.fbaipublicfiles.com (first run).
set -u
CAT=$1; W=$2; PY=$3
mkdir -p "$W/v" "$W/tmp"
n=0
"$PY" -I -c 'import json,sys; [print(x["url"]) for x in json.load(open(sys.argv[1]))]' "$CAT" | while read -r u; do
  n=$((n+1)); out="$W/v/$n.wav"
  if [ ! -s "$out" ]; then
    rm -rf "$W/tmp"/*; curl -sfL -m 180 "$u" -o "$W/tmp/in.mp3" </dev/null || { echo "fetch failed $n"; continue; }
    "$PY" -m demucs --two-stems=vocals -n htdemucs -o "$W/tmp/out" "$W/tmp/in.mp3" </dev/null >/dev/null 2>&1 || { echo "demucs failed $n"; continue; }
    ffmpeg -nostdin -v error -y -i "$W/tmp/out/htdemucs/in/vocals.wav" -ac 1 -ar 22050 "$out" || continue
  fi
  echo "$n $u"
done > "$W/sep.log"
"$PY" -I -c '
import json,sys,os
cat=json.load(open(sys.argv[1])); W=sys.argv[2]
json.dump([{"url":"file://"+os.path.abspath(os.path.join(W,"v",f"{i+1}.wav")),"src":c["url"]} for i,c in enumerate(cat) if os.path.exists(os.path.join(W,"v",f"{i+1}.wav"))], open(os.path.join(W,"vcat.json"),"w"))' "$CAT" "$W"
echo done
