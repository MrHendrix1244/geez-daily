#!/usr/bin/env python3
"""Sing-back scoring for the Sunday-school website mezmurs (Mezmur tab, "Listen and read the words").
Usage: python3 -I scripts/build-webmez.py <zmelody out.json> [repo root]
  1. python3 -I scripts/build-web-mezmur.py <src> .      -> data/mezmur-web.json
  2. node scripts/zmelody.js <catalog.json> <mel.json>    catalog: [{"url": <percent-encoded mp3 url>}] of items with audio
  3. this script (drops items without a melody line)     -> data/zema/webmez.json, webmez-<n>.json, webmez-words.json,
                                                             and each item's [group, index] in data/mezmur-web.json
Same format as the other Known-zema categories (zbuild.py, mezbuild.py), so the Sing screen scores it the same way:
the melody line comes from the recording (predominant melody, choirs folded to one octave), no audio is copied.
Not added to index.json: these are reached from the Mezmur tab only.
"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
MEL, ROOT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else ".")
ALPH = [chr(c) for c in range(36, 127) if chr(c) != '\\'][:90]
def enc(c):  # same delta encoding as mezbuild.py
    s, prev = [], None
    for v in c:
        if v < 0: s.append('!'); continue
        d = None if prev is None else v - prev
        if d is not None and -43 <= d <= 43: s.append(ALPH[d + 43])
        else: s.append('#' + ALPH[v // 90] + ALPH[v % 90])
        prev = v
    return ''.join(s)
WP = os.path.join(ROOT, "data/mezmur-web.json")
web, mel = json.load(open(WP, encoding="utf-8")), json.load(open(MEL, encoding="utf-8"))
groups, words, chunks, cur = {}, {}, [], []
items = [x[:7] for x in web["items"]]
for x in items:
    if not x[3]: continue
    u = urllib.parse.quote(x[3], safe=":/")
    r = mel.get(u)
    if not r or "c" not in r or not r.get("ph"): continue
    if len(cur) >= 12: chunks.append(cur); cur = []
    k = [len(chunks), len(cur)]; cur.append(enc(r["c"]))
    g = groups.setdefault(x[2], [])
    x.append([list(groups).index(x[2]), len(g)])
    g.append([x[0], u, r["dur"], r["o"], r["ph"], k])
    src = web["sources"][x[1]]
    words[u] = [src["short"], [l for l in x[6] if not l or any("ሀ" <= ch <= "፿" for ch in l)]]  # "" = stanza break (the app takes the chorus from the first stanza)
if cur: chunks.append(cur)
D = os.path.join(ROOT, "data/zema")
for f in os.listdir(D):
    if f.startswith("webmez-") and f[7:-5].isdigit(): os.remove(os.path.join(D, f))
for i, ch in enumerate(chunks): json.dump(ch, open(os.path.join(D, f"webmez-{i}.json"), "w"), separators=(",", ":"))
meta = {"cat": "webmez", "name": "Sunday-school mezmurs", "desc": "Mezmurs with words from Sunday-school websites", "base": "", "groups": [[g, v] for g, v in groups.items()]}
json.dump(meta, open(os.path.join(D, "webmez.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
json.dump(words, open(os.path.join(D, "webmez-words.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
skipped = [x for x in items if len(x) < 8]
web["items"] = [x for x in items if len(x) == 8]  # the Mezmur tab lists only mezmurs that can be sung back and scored
json.dump(web, open(WP, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
n = sum(len(v) for v in groups.values())
print("scored", n, "of", len(items), ";", len(chunks), "chunks; left out:", [(x[0], (mel.get(urllib.parse.quote(x[3], safe=':/')) or {}).get("skip", "not run")) for x in skipped])
