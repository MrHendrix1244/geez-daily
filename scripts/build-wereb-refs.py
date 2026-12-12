#!/usr/bin/env python3
"""Index of the Mahlete Tsige wereb recordings for the Wereb reference library -> data/zema/wereb-refs.json

Reads only files already in the app (no network):
  data/zema/tsige-guide.json      the church's aquaquam.html: years, weeks, titles, recordings, 404 flags
  data/zema/aquaquam.json,
  data/zema/tsige.json            automatic phrase breaks (pauses) per recording
  data/zema/aquaquam-words.json,
  data/zema/tsige-words.json      candidate words: the awdemehret.org Mahlete Tsige stanza whose opening words match
                                  the title (scripts/build-zema-words.py)

Nothing here is verified. Every field is either copied from a source (with that source named) or marked automatic.
A chanter verifies an entry in the app; the verified text, timings, milikit, pronunciation, mode and occasion live
in Supabase (zema_texts, update-24), not in this file.

Usage: python3 scripts/build-wereb-refs.py > data/zema/wereb-refs.json
"""
import json, re, sys

D = "data/zema/"
g = json.load(open(D + "tsige-guide.json"))
phr, words = {}, {}
for c in ("aquaquam", "tsige"):
    for grp in json.load(open(D + c + ".json"))["groups"]:
        for it in grp[1]:
            if len(it) > 4 and it[4]:
                phr[it[1]] = it[4]
    words.update(json.load(open(D + c + "-words.json")))

rel0 = g["base"].replace("https://www.ethiopianorthodox.org/", "")
out, cand = [], 0
for yi, y in enumerate(g["years"]):
    for wi, w in enumerate(y["weeks"]):
        for n, title, f, flags in w["items"]:
            left = title.split("=")[0]
            if "ወረብ" not in left:
                continue
            rel = rel0 + (w["dir"] + "/" if w.get("dir") else "") + f
            # labels written after ወረብ in the title (ዘበዓታ, ዘግ, ዘዚቅ…), kept as written: not expanded, translated or interpreted
            lab = re.findall(r"ዘ(?:በዓታ|በዓ|ግምጃ\s*ቤት|ግ\s*\.?\s*ቤት|ግ|ዚቅ)\b\.?", title)
            e = {"t": title, "f": rel, "y": yi, "w": wi}
            if flags & 1:
                e["miss"] = 1
            if flags & 6:
                e["c"] = "aquaquam" if flags & 2 else "tsige"   # the Known zemas list it is in (for the milikit editor)
            if lab:
                e["lab"] = " ".join(s.strip() for s in lab)
            if rel in phr:
                e["ph"] = phr[rel]
            if rel in words and not (flags & 1):
                src, lines, conf = words[rel]
                e["cand"] = {"src": src, "lines": lines, "conf": conf}
                cand += 1
            out.append(e)

json.dump({"page": g["page"], "base": "https://www.ethiopianorthodox.org/",
           "years": [y["h"] for y in g["years"]],
           "weeks": [[w["h"] for w in y["weeks"]] for y in g["years"]],
           "cand_src": "https://www.awdemehret.org/apps/book/viewBook.php?bid=mt2",
           "items": out}, sys.stdout, ensure_ascii=False, separators=(",", ":"))
print(f"{len(out)} wereb recordings, {sum('miss' in e for e in out)} missing on the source, {cand} with candidate words", file=sys.stderr)
