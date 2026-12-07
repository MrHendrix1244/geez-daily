#!/usr/bin/env python3
"""Search index for the Zema tab: every Known-zema and Mezmur recording's title, group and (where found) its words.
Usage: python3 scripts/zsearch.py [repo root]   →  data/zema/search.json
Format: {"cats": [[cat, name], ...], "groups": [[catIndex, name], ...], "items": [[groupIndex, itemIndex, title, words], ...]}
words is the first lines of the chant's words when known (from <cat>-words.json), else "".
"""
import json, os, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
D = os.path.join(ROOT, "data/zema")
idx = json.load(open(os.path.join(D, "index.json")))
cats, groups, items = [], [], []
for ci, c in enumerate(idx["cats"]):
    cats.append([c["cat"], c["name"]])
    meta = json.load(open(os.path.join(D, c["cat"] + ".json")))
    try: W = json.load(open(os.path.join(D, c["cat"] + "-words.json")))
    except FileNotFoundError: W = {}
    for g, its in meta["groups"]:
        gi = len(groups); groups.append([ci, g])
        for ii, it in enumerate(its):
            w = W.get(it[1]); lines = (w[2] if c["cat"] == "misbak" else w[1]) if w else []
            items.append([gi, ii, it[0], " ".join(lines)[:90]])
json.dump({"cats": cats, "groups": groups, "items": items}, open(os.path.join(D, "search.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(items), "items", len(groups), "groups", os.path.getsize(os.path.join(D, "search.json")), "bytes")
