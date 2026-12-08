#!/usr/bin/env python3
"""Mezmurs with their words from Sunday-school websites, for the Mezmur tab (data/mezmur-web.json).
Usage: python3 -I scripts/build-web-mezmur.py <src dir> [repo root]
  <src>/gs/posts*.json  eotc-gssu.org/a/wp-json/wp/v2/posts?per_page=100&page=N&_fields=id,link,title,content
  <src>/sm/pages*.json  www.stmaryeotc.org/wp-json/wp/v2/pages?per_page=100&_fields=id,link,title,content
  <src>/utpdf/*.txt     pdftotext -layout of the mezmur PDFs on www.stmaryutah-eotc.org/Mezmur
  <src>/aw/index.json   data/mezmur-ss.json (build-ss-mezmur.py: id, category, opening words, audio number)
  <src>/aw/<id>.html    www.awdemehret.org/apps/mezmur/viewMezmur.php?mid=<id> for each of those
The words are copied as the sites publish them (no edits, no additions). Audio is NOT copied: the app streams it from
the site's own mp3 link. Only mezmurs with audio are kept, so every one can be sung back and scored. Every item keeps a link back to its page.
Left out: wereb, sections without words (St Mary's Nov 2020 pages are videos only), and PDFs whose text layer is not
Unicode (Melbourne "Mezmur Tiraz"; St Mary's Mezmur-1.pdf and Tekle Sawiros book use the old Power Ge'ez font encoding).
"""
import glob, html, json, os, re, sys
SRC, ROOT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else ".")
ETH = re.compile(r"[ሀ-ፚ]")
def text(h):
    h = re.sub(r"<br\s*/?>", "\n", h)
    return html.unescape(re.sub(r"<[^>]+>", "", h)).replace("\xa0", " ")
def clean(lines):
    out = []
    for l in lines:
        l = re.sub(r"\s+", " ", l).strip()
        if not l:
            if out and out[-1]: out.append("")
            continue
        out.append(l)
    while out and not out[-1]: out.pop()
    return out
SOURCES = [
    {"name": "EOTC Patriarchate Sunday School Department", "short": "eotc-gssu.org", "url": "https://eotc-gssu.org/a/"},
    {"name": "St Mary EOTC (Debre Tsion) Sunday School", "short": "stmaryeotc.org", "url": "https://www.stmaryeotc.org/sunday-school/"},
    {"name": "St Mary EOTC Utah Sunday School", "short": "stmaryutah-eotc.org", "url": "https://www.stmaryutah-eotc.org/Mezmur"},
    {"name": "Awde Mehret Sunday-school mezmur book", "short": "awdemehret.org", "url": "https://www.awdemehret.org/apps/mezmur/"},
]
items, seen = [], set()
def add(it):
    key = it["a"] or (it["t"] + "|" + (it["l"][0] if it["l"] else ""))
    if not it["a"]: return  # only mezmurs with audio: each one can be heard line by line and sung back for a score (v103)
    if key in seen or not any(ETH.search(l) for l in it["l"]) or re.search(r"ወረብ", it["t"]): return
    seen.add(key); items.append(it)

# 1. eotc-gssu.org: posts with toggle sections (title, audio, <p> lines)
def load(pat):
    out = []
    for f in sorted(glob.glob(os.path.join(SRC, pat))):
        d = json.load(open(f, encoding="utf-8"))
        if isinstance(d, list): out += d  # past the last page WordPress answers with an error object
    return out
posts = load("gs/posts*.json") + load("gs/pages*.json")
for p in sorted(posts, key=lambda p: p["id"]):
    pt = text(p["title"]["rendered"]).strip()
    if "መዝሙ" not in pt: continue
    group = re.sub(r"^የ|\s*መዝሙ(ር|ሮች|ራት)\s*", " ", pt).strip()
    group = re.sub(r"\s+", " ", group)
    for sec in re.split(r"<section class='av_toggle_section", p["content"]["rendered"])[1:]:
        m = re.search(r'data-title="([^"]*)"', sec)
        t = html.unescape(m.group(1)) if m else ""
        for _ in range(2): t = re.sub(r"^[-–\s]*(መዝሙር\s*)?\d*\s*[-–.:]\s*", "", t).strip() or t  # "መዝሙር 17 - ", "-መዝሙር 291 - ", "መዝሙር - 293 - "
        a = re.search(r'<source[^>]+src="([^"?]+\.mp3)', sec)
        body = re.sub(r"<audio.*?</audio>", "", sec.split("toggle_content", 1)[-1], flags=re.S)
        lines = clean(sum((text(x).split("\n") + [""] for x in re.findall(r"<p[^>]*>(.*?)</p>", body, re.S)), []))
        if not t and lines: t = lines[0]
        add({"t": t, "s": 0, "g": group, "a": a.group(1) if a else "", "y": "", "u": p["link"], "l": lines})

# 2. stmaryeotc.org: dated Sunday pages; heading <p id=...>, then audio or YouTube, then words (Ge'ez and Latin lines)
pages = load("sm/pages*.json")
for p in sorted(pages, key=lambda p: p["id"]):
    if not re.search(r"/(children-youth|adult)-mezmures/.+/", p["link"]): continue
    kind = "Children & youth" if "children" in p["link"] else "Adults"
    date = re.sub(r"\s*(የሚዘመሩ|የህጻናት|የአዋቂ).*$", "", text(p["title"]["rendered"])).strip()
    body = p["content"]["rendered"].split("ተጨማሪ መዝገበ")[0]  # after this: links to other pages, not words
    for sec in re.split(r'<p[^>]*\sid="[^"]+"[^>]*>', body)[1:]:
        t = text(sec.split("</p>", 1)[0]).strip()
        a = re.search(r'<source[^>]+src="([^"?]+\.mp3)', sec)
        y = re.search(r"youtube\.com/embed/([\w-]{11})", sec)
        rest = re.sub(r"<figure.*?</figure>", "", sec.split("</p>", 1)[-1], flags=re.S)
        lines = clean(sum((text(x).split("\n") + [""] for x in re.findall(r"<p[^>]*>(.*?)</p>", rest, re.S)), []))
        add({"t": t, "s": 1, "g": "St Mary EOTC Sunday school (" + kind.lower() + ")", "a": (a.group(1).replace("http://", "https://") if a else ""),
             "y": y.group(1) if y else "", "u": p["link"], "l": lines})

# 3. stmaryutah-eotc.org PDFs: songs are split where a centred title line is followed by a line that starts the same way
PDFS = {"KidaneMihretMezmur": "Kidane Mihret mezmurs", "BegeteSemani": "Passion week"}
for f in sorted(glob.glob(os.path.join(SRC, "utpdf", "*.txt"))):
    base = os.path.basename(f).split(".")[0]
    if base not in PDFS: continue
    raw = [l.rstrip() for l in open(f, encoding="utf-8").read().replace("\f", "\n").split("\n")]
    songs, cur = [], None
    for k, l in enumerate(raw):
        s = l.strip()
        nxt = next((x.strip() for x in raw[k + 1:] if x.strip()), "")
        sq, nq = s.replace(" ", ""), nxt.replace(" ", "")
        if s and not re.search(r"[()/\d]", s) and len(sq) >= 3 and nq.startswith(sq[:min(len(sq), 5)]) and len(nq) > len(sq):
            cur = {"t": s, "l": []}; songs.append(cur); continue
        if cur is None: cur = {"t": s, "l": []}; songs.append(cur)
        cur["l"].append(s)
    for sg in songs:
        add({"t": sg["t"], "s": 2, "g": PDFS[base], "a": "", "y": "", "u": SOURCES[2]["url"], "l": clean(sg["l"])})

# 4. awdemehret.org: the mezmurs from its book that have audio; words from each mezmur's page (<p id="mezmurText">).
AWFEAST = [("ዐውድ ዓመት", "ዐውደ ዓመት"), ("መስቅል", "መስቀል"), ("ጽጌ", "ዘመነ ጽጌ"), ("ሚካኤል", "ቅዱስ ሚካኤል"), ("ልደት", "ልደት"), ("ሆሣዕና", "ሆሣዕና")]
awi = os.path.join(SRC, "aw", "index.json")
if os.path.exists(awi):
    AW = json.load(open(awi, encoding="utf-8"))
    for mid, ci, inc, an in AW["items"]:
        f = os.path.join(SRC, "aw", f"{mid}.html")
        if not an or not os.path.exists(f): continue
        h = open(f, encoding="utf-8").read()
        m = re.search(r'<h1>(.*?)</h1>\s*<p id="mezmurText">(.*?)</p>', h, re.S)
        if not m: continue
        cat = AW["cats"][ci] if 0 <= ci < len(AW["cats"]) else ""
        g = next((fg for kw, fg in AWFEAST if kw in cat), "awdemehret.org · " + cat if cat else "awdemehret.org")
        add({"t": text(m.group(1)).strip(), "s": 3, "g": g, "a": f"https://awdemehret.org/apps/uploads/{an}.mp3", "y": "",
             "u": f"https://www.awdemehret.org/apps/mezmur/viewMezmur.php?mid={mid}", "l": clean(text(m.group(2)).split("\n"))})

# Feast groups in church-year order, with the English name and date (Ethiopian calendar). Movable feasts follow Easter.
FEASTS = [("ዐውደ ዓመት", "Enkutatash · New Year and St John (Meskerem 1)"), ("መስቀል", "Meskel · Finding of the Cross (Meskerem 17)"), ("ብዙኃን ማርያም", "Buzuhan Mariam (Meskerem 21)"),
          ("ዘመነ ጽጌ", "Zemene Tsige · Season of Flowers (Meskerem 26 – Hidar 6)"), ("አብርሃ ወአጽብሐ", "Abreha we Atsbeha (Tikimt 4)"),
          ("ቅዱስ ሚካኤል", "St Michael (Hidar 12)"),
          ("ልደት", "Lidet · Christmas (Tahsas 29)"), ("ዘመነ ጥምቀት", "Timket · Epiphany season (from Tir 11)"),
          ("ቃና ዘገሊላ", "Qana ze Gelila · Wedding at Cana (Tir 12)"), ("ወርኃ ጾም", "Abiy Tsom · Great Lent"),
          ("ሆሣዕና", "Hosanna · Palm Sunday"), ("ሰሙነ ሕማማት", "Semune Himamat · Holy Week")]
def feast(g):
    for k, (am, en) in enumerate(FEASTS):
        if g.startswith(am): return k, am + " · " + en.split(" · ", 1)[-1] if " · " in en else am + " · " + en
    return 99, g
for i in items: i["o"], i["g"] = feast(i["g"])
items.sort(key=lambda i: i["o"])  # stable: keeps each site's own order inside a feast
out = {"note": "Words as published by each Sunday school, with a link back. Audio and video play from the source.",
       "sources": SOURCES, "items": [[i["t"], i["s"], i["g"], i["a"], i["y"], i["u"], i["l"]] for i in items]}
dst = os.path.join(ROOT, "data/mezmur-web.json")
json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
for s in range(len(SOURCES)):
    L = [i for i in items if i["s"] == s]
    print(SOURCES[s]["short"], len(L), "mezmurs,", sum(1 for i in L if i["a"]), "audio,", sum(1 for i in L if i["y"]), "YouTube")
print(len(items), "total,", os.path.getsize(dst), "bytes")
