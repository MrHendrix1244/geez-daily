# Build a catalog of zema clips listed on ethiopianorthodox.org pages (titles + absolute URLs only).
import re, html, json, sys, os
from urllib.parse import urljoin, quote, unquote
D = sys.argv[1]
B = "https://www.ethiopianorthodox.org/"
PAGES = {
 "seatat":   ("seatat.html", B + "churchmusic/zema timehert bet/seatat.html"),
 "kidan":    ("kidan_zema.html", B + "churchmusic/zema timehert bet/kidan zema.html"),
 "himamat":  ("semune_himamat.html", B + "churchmusic/zema timehert bet/semune himamat.html"),
 "misbak":   ("annualmisbak.html", B + "amharic/yeqolotbet/annualmisbak.html"),
 "aquaquam": ("aquaquam.html", B + "churchmusic/zema timehert bet/aquaquam.html"),
}
clean = lambda t: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html.unescape(t))).strip()
out = []
for cat, (f, page) in PAGES.items():
    s = open(os.path.join(D, f), encoding="utf-8", errors="replace").read()
    seen = set()
    for h, t in re.findall(r'<a[^>]+href="([^"]+\.mp3)"[^>]*>(.*?)</a>', s, re.S | re.I):
        url = urljoin(page, unquote(html.unescape(h)))
        if url in seen: continue
        seen.add(url); title = clean(t)
        if not title or "ማብራሪያ" in title: continue  # skip spoken explanations
        rel = url.split("/churchmusic/zema timehert bet/")[-1] if "zema timehert bet/" in url else url
        parts = rel.split("/")[:-1]
        out.append({"cat": cat, "title": title, "url": quote(url, safe=":/"), "page": quote(page, safe=":/"), "path": parts})
json.dump(out, open(os.path.join(D, "catalog.json"), "w"), ensure_ascii=False)
from collections import Counter
print(Counter(x["cat"] for x in out))
