#!/usr/bin/env python3
"""Index of the Sunday-school mezmur book on awdemehret.org (apps/mezmur) for the Mezmur tab.
Usage: python3 scripts/build-ss-mezmur.py <dir with cats.tsv and cat/<id>.json> [repo root]
  cats.tsv: "<id>\t<n - name>" from the category list; cat/<id>.json: searchMezmur.php?text=&cid=<id> (downloaded by hand).
Only an index is kept: each mezmur's id, its themed category, its opening words (at most 6) and whether the site has audio.
The words themselves are NOT copied: the app links to the mezmur's page on awdemehret.org, where the words (and audio,
when there is some) are shown. Copying the full texts needs the site's permission (docs/mezmur-permission.md).
Wereb (category 30) is left out: the Mezmur section has no wereb.
"""
import json, os, re, sys, html
SRC, ROOT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else ".")
cats = [l.rstrip("\n").split("\t") for l in open(os.path.join(SRC, "cats.tsv"), encoding="utf-8") if "\t" in l]
themed = [(int(i), re.sub(r"^\d+\s*-\s*", "", n).strip()) for i, n in cats if 0 < int(i) <= 31 and int(i) != 30]
def rows(cid):
    try: d = json.load(open(os.path.join(SRC, "cat", f"{cid}.json")))
    except FileNotFoundError: return []
    return (d.get("data") if isinstance(d, dict) else d) or []
wereb = {r["mid"] for r in rows(30)}
first = {}
for k, (cid, _) in enumerate(themed):
    for r in rows(cid): first.setdefault(r["mid"], k)
def incipit(r):
    t = re.sub(r"<[^>]+>", "", html.unescape(r.get("title") or "")).strip()
    if not re.search(r"[ሀ-ፚ]{2}", t):
        line = next((l for l in html.unescape(r.get("text") or "").splitlines() if re.search(r"[ሀ-ፚ]{2}", l)), "")
        t = line
    t = re.sub(r"[/(]\s*\d+\s*[/)]|\.\.\.$", " ", t)
    w = re.findall(r"[ሀ-፿A-Za-z']+", t)
    return " ".join(w[:6])
items = []
for r in rows(0):
    mid = r["mid"]
    if mid in wereb and mid not in first: continue
    inc = incipit(r)
    if not inc: continue
    a = re.search(r"uploads/(\d+)\.mp3", r.get("audio") or "")
    if not a: continue  # only mezmurs the site has audio for: everything in the Mezmur tab plays in the app (v101)
    items.append([int(mid), first.get(mid, -1), inc, int(a.group(1)) if a else 0])
items.sort(key=lambda x: (x[1] if x[1] >= 0 else 99, x[2]))
out = {"src": "https://www.awdemehret.org/apps/mezmur/", "note": "Index only (opening words). Words and audio stay on awdemehret.org.",
       "cats": [n for _, n in themed], "items": items}
json.dump(out, open(os.path.join(ROOT, "data/mezmur-ss.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(items), "mezmurs,", sum(1 for x in items if x[3]), "with audio,", sum(1 for x in items if x[1] < 0), "uncategorised,", os.path.getsize(os.path.join(ROOT, "data/mezmur-ss.json")), "bytes")
