#!/usr/bin/env python3
# Usage: python3 -I scripts/zrepitch-apply.py <data/zema dir> <zrepitch out.json> [more out.json ...]
# Writes the melody lines re-read by zrepitch.mjs into the Known-zema chunk files (data/zema/<cat>-<n>.json), in place.
# Keys look like "<cat>-<chunk>:<index>". Only lines with the same length as the stored one are replaced, so the
# clock, phrase and word timings stay as they were. Skipped clips (fetch or decode failed) keep their old line.
import json, sys, os
ALPH = [chr(c) for c in range(36, 127) if chr(c) != '\\'][:90]
AI = {c: i for i, c in enumerate(ALPH)}
def enc(c):
    s, prev = [], None
    for v in c:
        if v < 0: s.append('!'); continue
        d = None if prev is None else v - prev
        if d is not None and -43 <= d <= 43: s.append(ALPH[d + 43])
        else: s.append('#' + ALPH[v // 90] + ALPH[v % 90])
        prev = v
    return ''.join(s)
def dec(s):
    out, prev, i = [], 0, 0
    while i < len(s):
        ch = s[i]
        if ch == '!': out.append(-1); i += 1; continue
        if ch == '#': prev = AI[s[i+1]] * 90 + AI[s[i+2]]; i += 3
        else: prev += AI[ch] - 43; i += 1
        out.append(prev)
    return out
D = sys.argv[1]; new = {}
for f in sys.argv[2:]: new.update({k: v for k, v in json.load(open(f)).items() if isinstance(v, list)})
by = {}
for k, v in new.items(): ck, i = k.split(':'); by.setdefault(ck, []).append((int(i), v))
done = kept = 0
for ck, L in sorted(by.items()):
    p = os.path.join(D, ck + '.json'); ch = json.load(open(p))
    for i, v in L:
        if len(dec(ch[i])) != len(v): kept += 1; continue
        assert dec(enc(v)) == v
        ch[i] = enc(v); done += 1
    with open(p, 'w') as fh: json.dump(ch, fh, ensure_ascii=False, separators=(',', ':'))
print('replaced', done, 'kept (length differs)', kept)
