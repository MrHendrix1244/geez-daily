#!/usr/bin/env python3
"""Find the words of each Misbak recording in the app's Ge'ez Psalter (books/geez/Ps.json).

A Misbak is sung from a psalm; each recording's title on ethiopianorthodox.org gives its opening words.
This script finds those opening words in the Psalter and takes the text from there to the end of the third line
(lines end at ፤ or ።). Spelling differences are tolerated (ሠ/ሰ, ኀ/ሐ/ሀ, ዐ/አ, ፀ/ጸ, vowel marks, word endings).
Only confident, unambiguous matches are written; the app labels them as matched automatically and lets a priest
correct or replace them. Nothing is written for titles without opening words.
Output: data/zema/misbak-words.json  {recording path: [psalm, verse, [line1, line2, line3], score]}
"""
import json, re, difflib, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
ps = json.load(open(f"{ROOT}/books/geez/Ps.json"))
FAM = {'ሠ':'ሰ','ኀ':'ሀ','ሐ':'ሀ','ኸ':'ሀ','ዐ':'አ','ፀ':'ጸ'}
def skel(w): return ''.join(FAM.get(chr(ord(c) - (ord(c) - 0x1200) % 8), chr(ord(c) - (ord(c) - 0x1200) % 8)) for c in w if 0x1200 <= ord(c) < 0x1360)
def tokens(text):
    """[(word, separator after it)] keeping ፤ and ። as line ends"""
    out = []
    for m in re.finditer(r"([ሀ-፟]+)([^ሀ-፟]*)", text):
        sep = "።" if "።" in m.group(2) else "፤" if "፤" in m.group(2) else ""
        out.append((m.group(1), sep))
    return out
CH = []
for c, vs in ps["ch"]:
    toks = []
    for v in vs:
        for w, s in tokens(v[1]): toks.append({"w": w, "s": s, "k": skel(w), "v": v[0]})
    CH.append({"c": c, "t": toks, "set": {t["k"] for t in toks}})
def clean(title):
    parts = re.split(r"\s*-\s*", title.split("·", 1)[-1], maxsplit=1)
    inc = parts[1] if len(parts) > 1 else ""
    inc = re.sub(r"\(.*?\)", "", inc)
    return [skel(w) for w in re.findall(r"[ሀ-፟]+\.?", inc) if skel(w)]
def match(title):
    q = clean(title)
    if sum(map(len, q)) < 4: return None
    qs, n, need = "".join(q), len(q), max(1, len(q) // 2)
    scored = []
    for ch in CH:
        if sum(1 for w in q if w in ch["set"]) < need: continue
        ks = [t["k"] for t in ch["t"]]
        for i in range(len(ks)):
            if ks[i][:2] != q[0][:2]: continue
            r = difflib.SequenceMatcher(None, qs, "".join(ks[i:i + n])).ratio()
            if r >= 0.8: scored.append((r, ch, i))
    if not scored: return None
    scored.sort(key=lambda x: -x[0])
    top = scored[0]
    rivals = [s for s in scored[1:] if s[0] > top[0] - 0.05 and not (s[1] is top[1] and abs(s[2] - top[2]) < n)]
    if rivals: return None  # the same opening words occur in more than one place: leave it to a priest
    r, ch, i = top; lines, cur = [], []
    for t in ch["t"][i:]:
        cur.append(t["w"])
        if t["s"]:
            lines.append("፡ ".join(cur) + t["s"]); cur = []
            if len(lines) == 3: break
    if cur and len(lines) < 3: lines.append("፡ ".join(cur))
    return [ch["c"], ch["t"][i]["v"], lines, round(r, 2)]
d = json.load(open(f"{ROOT}/data/zema/misbak.json"))
out, total = {}, 0
for g, items in d["groups"]:
    for it in items:
        total += 1; m = match(it[0])
        if m: out[it[1]] = m
json.dump(out, open(f"{ROOT}/data/zema/misbak-words.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(out)} of {total} Misbak recordings matched")
