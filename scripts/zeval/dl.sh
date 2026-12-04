#!/bin/bash
mkdir -p wav
python3 -I -c "import json;[print(i, u) for i,(c,t,u) in enumerate(json.load(open('sample.json')))]" | while read i u; do
  [ -f wav/$i.f32 ] && continue
  curl -sfL -m 90 "$u" | ffmpeg -v error -i pipe:0 -t 60 -ac 1 -ar 16000 -f f32le wav/$i.f32 || echo "fail $i"
done; echo DONE
