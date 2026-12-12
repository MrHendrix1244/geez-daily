#!/usr/bin/env python3
"""Mahlete Tsige Aquaquam guide: the structure of the church's own page, kept as written.

Usage: build-tsige-guide.py <aquaquam.html> [status.txt] > data/zema/tsige-guide.json

<aquaquam.html>  https://www.ethiopianorthodox.org/churchmusic/zema%20timehert%20bet/aquaquam.html, saved by hand
<status.txt>     optional "<http status> <url>" lines (e.g. from curl -I) to mark recordings missing on the source

Output: years (Ge'ez <h2> headings as written, with the year's explanation recording "ማብራሪያ" if linked),
weeks (<h3> headings as written) and their recordings: [number, title as written, file, flags].
flags: 1 = the source returned 404 for this file; 2 = the recording is in the app's "Aquaquam (Tsige season, year 1)"
list, 4 = in "years 2-5" (so it can be sung back there). Titles are not translated or corrected.
Audio is not downloaded or stored: the app streams from ethiopianorthodox.org.
"""
import html, json, re, sys, urllib.parse, glob, os

BASE = "https://www.ethiopianorthodox.org/churchmusic/zema%20timehert%20bet/"
PAGE = BASE + "aquaquam.html"
src = open(sys.argv[1], "rb").read().decode("utf-8", "replace")
bad = set()
if len(sys.argv) > 2:
    for line in open(sys.argv[2]):
        code, _, url = line.strip().partition(" ")
        if code == "404": bad.add(url)

clean = lambda x: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()
enc = lambda h: BASE + urllib.parse.quote(urllib.parse.unquote(h))

# the app's existing Tsige lists, to link each recording to its sing-back entry
here = os.path.join(os.path.dirname(__file__), "..", "data", "zema")
inapp = {}
for cat, flag in (("aquaquam", 2), ("tsige", 4)):
    meta = json.load(open(os.path.join(here, cat + ".json")))
    for g in meta["groups"]:
        for it in g[1]: inapp[meta["base"] + it[1]] = flag

tokens = []  # (pos, kind, data)
for m in re.finditer(r"<h([23])[^>]*>(.*?)</h\1>", src, re.S | re.I): tokens.append((m.start(), "h" + m.group(1), clean(m.group(2))))
for m in re.finditer(r"<td[^>]*>(.*?)</td>", src, re.S | re.I):
    cell = m.group(1)
    for a in re.finditer(r'href="([^"]+\.mp3)"', cell, re.I):
        if re.search(r"<h2", cell, re.I): continue  # the year row: handled with its heading below
        tokens.append((m.start() + a.start(), "a", (a.group(1), clean(cell))))
# a year's heading row also links its explanation recording
years = []
for m in re.finditer(r"<tr>(.*?)</tr>", src, re.S | re.I):
    row = m.group(1); h = re.search(r"<h2[^>]*>(.*?)</h2>", row, re.S | re.I)
    if not h: continue
    a = re.search(r'href="([^"]+\.mp3)"[^>]*>(.*?)</a>', row, re.S | re.I)
    years.append((m.start(), clean(h.group(1)), (enc(a.group(1)), clean(a.group(2))) if a else None))
tokens.sort()

out = {"page": PAGE, "base": BASE, "source": "Ethiopian Orthodox Tewahedo Church, ethiopianorthodox.org: Zema timhert bet, Aquaquam (ዘወርኃ ጽጌ)",
       "note": "Headings and titles exactly as written on the source page. Audio streams from the source.", "years": []}
yi = 0; cur_y = None; cur_w = None; seen = set()
for pos, kind, data in tokens:
    while yi < len(years) and years[yi][0] <= pos:
        _, h, intro = years[yi]; yi += 1
        cur_y = {"h": h, "intro": None, "weeks": []}
        if intro: cur_y["intro"] = [intro[1], intro[0][len(BASE):], 1 if intro[0] in bad else 0]
        out["years"].append(cur_y); cur_w = None
    if kind == "h2": continue
    if kind == "h3":
        if cur_y is None: continue
        cur_w = {"h": data, "items": []}; cur_y["weeks"].append(cur_w); continue
    href, title = data; url = enc(href)
    if cur_w is None or url in seen: continue
    seen.add(url)
    n = re.match(r"\s*(\d+)", title)
    flags = (1 if url in bad else 0) | inapp.get(url, 0)
    cur_w["items"].append([int(n.group(1)) if n else None, title, url[len(BASE):], flags])

for y in out["years"]:
    for w in y["weeks"]:
        w["items"].sort(key=lambda it: (it[0] is None, it[0] if it[0] is not None else 0))
        # the week's folder, written once
        dirs = {it[2].rsplit("/", 1)[0] for it in w["items"]}
        if len(dirs) == 1:
            w["dir"] = dirs.pop();
            for it in w["items"]: it[2] = it[2].rsplit("/", 1)[1]
    y["weeks"] = [w for w in y["weeks"] if w["items"]]
n = sum(len(w["items"]) for y in out["years"] for w in y["weeks"])
sys.stderr.write(f"{len(out['years'])} years, {sum(len(y['weeks']) for y in out['years'])} weeks, {n} recordings, "
                 f"{sum(1 for y in out['years'] for w in y['weeks'] for it in w['items'] if it[3] & 1)} missing, "
                 f"{sum(1 for y in out['years'] for w in y['weeks'] for it in w['items'] if it[3] & 6)} in the app's lists\n")
json.dump(out, sys.stdout, ensure_ascii=False, separators=(",", ":"))
