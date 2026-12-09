#!/usr/bin/env python3
"""Index of the Known-zema lines that have words, for the Zema tab's main "Sing it back" list (data/zema/sing.json).
Usage: python3 -I scripts/build-zema-sing.py [repo root]
Reads data/zema/index.json, <cat>.json and <cat>-words.json (built by build-misbak-words.py / build-zema-words.py).
Keeps only items whose recording has words, so every row can be read, heard line by line and sung back for a score.
Each group gets the Ethiopian month its name mentions (1-13, 0 = none), the same patterns as js/zema-known.js MONRX,
so the app can offer "this month" first. Output per collection: [cat, name, base, [[group, month, [[title, g, i, first words]]]]],
and data/zema/sing-<cat>.json: [[source label, lines]] in the same order as that collection's rows (loaded when one is opened).
No new words: the first line shown for search is copied from the words file.
"""
import json, os, re, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
Z = os.path.join(ROOT, "data/zema")
MONRX = [r"m[ae]s?ke?r?e+m|mekerem|መስከረም", r"ti?e?k[ie]?me?t|ጥቅምት", r"hidar|ኅዳር|ህዳር", r"tah?e?sa?s|ታኅሣሥ|ታህሳስ", r"\bt[ie]r\b|ጥር",
         r"yekatit|የካቲት", r"megabit|መጋቢት", r"mi?y?azi?y?a|ሚያዝያ", r"g[ie]nbot|ግንቦት", r"\bsene\b|ሰኔ", r"hamle|ሐምሌ", r"nehas+e|ነሐሴ", r"pagume|ጳጉሜ"]
def month(name):
    for k, rx in enumerate(MONRX):
        if re.search(rx, name, re.I): return k + 1
    return 0
idx = json.load(open(os.path.join(Z, "index.json"), encoding="utf-8"))
out, total = [], 0
for c in idx["cats"]:
    cat = c["cat"]; wf = os.path.join(Z, cat + "-words.json")
    if cat in ("mezmur", "webmez") or not os.path.exists(wf): continue
    C, W = json.load(open(os.path.join(Z, cat + ".json"), encoding="utf-8")), json.load(open(wf, encoding="utf-8"))
    groups, words = [], []
    for g, (gname, items) in enumerate(C["groups"]):
        rows = []
        for i, it in enumerate(items):
            m = W.get(it[1])
            if not m: continue
            lines = m[2] if cat == "misbak" else m[1]
            first = next((l for l in lines if l.strip()), "")
            rows.append([it[0], g, i, first[:60]])
            words.append(["Psalm %s:%s, Ge'ez Psalter" % (m[0], m[1]) if cat == "misbak" else m[0], lines])
        if rows: groups.append([gname, month(gname), rows]); total += len(rows)
    if groups:
        out.append([cat, c["name"], C.get("base", ""), groups])
        json.dump(words, open(os.path.join(Z, "sing-" + cat + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
dst = os.path.join(Z, "sing.json")
json.dump({"note": "Known-zema lines with words (see scripts/build-zema-sing.py)", "cats": out}, open(dst, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
for c in out: print(c[0], sum(len(g[2]) for g in c[3]), "lines in", len(c[3]), "groups")
print(total, "lines,", os.path.getsize(dst), "bytes")
