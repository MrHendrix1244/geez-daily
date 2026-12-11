#!/usr/bin/env python3
"""Search index for the Zema tab: every Known-zema and Mezmur recording's title, group and (where found) its words.
Usage: python3 scripts/zsearch.py [repo root]   →  data/zema/search.json
Also data/zema/search-words.json: the full words of chants whose words are longer than 90 characters.
Format: {"cats": [[cat, name], ...], "groups": [[catIndex, name], ...], "items": [[groupIndex, itemIndex, title, words], ...]}
words is the first lines of the chant's words when known (from <cat>-words.json), else "".
"""
import json, os, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
D = os.path.join(ROOT, "data/zema")
idx = json.load(open(os.path.join(D, "index.json")))
cats, groups, items, full = [], [], [], []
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
            if len(" ".join(lines)) > 90: full.append([len(items) - 1, " ".join(lines)])
json.dump({"cats": cats, "groups": groups, "items": items}, open(os.path.join(D, "search.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(items), "items", len(groups), "groups", os.path.getsize(os.path.join(D, "search.json")), "bytes")
# All the words of chants whose words run past the 90 characters kept above, loaded only when someone searches: [[item index, words], ...]
json.dump(full, open(os.path.join(D, "search-words.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(full), "with longer words", os.path.getsize(os.path.join(D, "search-words.json")), "bytes")

# Church-year index for the Zema tab's "Today" card: groups whose name gives an Ethiopian month and day
# (e.g. "Ame 28 le hidar", "Diguaame17 meskerem"). → data/zema/calendar.json {"<month 1-13>-<day>": [[cat, group index, name, n], ...]}
import re
MONRX = [r"m[ae]s?ke?r?e+m|mekerem|መስከረም", r"ti?e?k[ie]?me?t|ጥቅምት", r"hidar|ኅዳር|ህዳር", r"tah?e?sa?s|ታኅሣሥ|ታህሳስ", r"\bt[ie]r\b|ጥር", r"yekatit|የካቲት",
         r"megabit|መጋቢት", r"mi?y?azi?y?a|ሚያዝያ", r"g[ie]nbot|ግንቦት", r"\bsene\b|ሰኔ", r"hamle|ሐምሌ", r"nehas+e|ነሐሴ", r"pagume|ጳጉሜ"]
cal = {}
for ci, c in enumerate(idx["cats"]):
    if c["cat"] in ("misbak", "mezmur"): continue  # Misbak has its own Today; mezmur albums aren't by date
    meta = json.load(open(os.path.join(D, c["cat"] + ".json")))
    for gi, (g, its) in enumerate(meta["groups"]):
        for part in reversed(g.split(" · ")):  # the most specific part of the name first
            mo = next((k + 1 for k, r in enumerate(MONRX) if re.search(r, part, re.I)), None)
            if not mo: continue
            d = re.search(r"(?<![0-9])([1-9]|[12][0-9]|30)(?![0-9])", part)
            if d: cal.setdefault(f"{mo}-{int(d.group(1))}", []).append([c["cat"], gi, g, len(its)])
            break
json.dump(cal, open(os.path.join(D, "calendar.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(cal), "dates,", sum(len(v) for v in cal.values()), "groups,", os.path.getsize(os.path.join(D, "calendar.json")), "bytes")
