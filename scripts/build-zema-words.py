#!/usr/bin/env python3
"""Find the words of Kidan, Aquaquam (Mahlete Tsige) and Se'atat recordings in published Ge'ez texts.

Usage: python3 scripts/build-zema-words.py <dir with mt2.txt, kidan.txt, stt.txt> [repo root]
Sources (downloaded once by hand; only the matched lines are kept in the app):
  mt2.txt   Mahlete Tsige, years 1-5 by week (awdemehret.org/apps/book/viewBook.php?bid=mt2)
  kidan.txt Tselote Kidan (abbaselama.org/prayers/kidan.php)
  stt.txt   Se'atat with Amharic translation (awdemehret.org/apps/book/viewBook.php?bid=stt); Amharic lines are dropped
Like build-misbak-words.py: a recording's title gives its opening words (after "="); they are looked up with spelling
differences tolerated, and the words are taken from there to the end of that stanza (or zik). Only confident,
unambiguous matches are written. The app labels them as found automatically and a priest can correct them.
Output: data/zema/<cat>-words.json  {recording path: [source label, [lines], score]}
"""
import json, re, difflib, sys, os
SRC, ROOT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else ".")
FAM = {'ሠ':'ሰ','ኀ':'ሀ','ሐ':'ሀ','ኸ':'ሀ','ዐ':'አ','ፀ':'ጸ','ኍ':'ሀ','ኵ':'ከ','ዉ':'ው'}
def base(c): o = ord(c); return chr(o - (o - 0x1200) % 8) if 0x1200 <= o < 0x1380 else c
def skel(w): return ''.join(FAM.get(base(c), base(c)) for c in w if 0x1200 <= ord(c) < 0x1360)
WORD = re.compile(r"[ሀ-ፚ]+")
def words(s): return [w for w in WORD.findall(s) if skel(w)]
def tidy(s): return re.sub(r"\s+", " ", re.sub(r"\s*[፡:]\s*", "፡ ", s.replace("፡፡", "።")).replace("፡ ።", "።")).strip().strip("፡ ").strip()

# ---------- sources → blocks: {sec, lines} ----------
ETH = {c: i + 1 for i, c in enumerate("፩፪፫፬፭፮፯፰፱")}
def mahlete():
    blocks, sec, cur = [], None, None
    raw = [l.strip() for l in open(os.path.join(SRC, "mt2.txt"), encoding="utf-8")]
    for i, l in enumerate(raw):
        if not WORD.search(l): continue
        m = re.search(r"([፩-፱])ኛ\s*ዓመት\s*([፩-፱])ኛ\s*ሳምንት", l)
        if m or "ሳምንት" in l and "ማኅሌት" in l:
            sec = (ETH[m.group(1)], ETH[m.group(2)]) if m else (sec[0], sec[1] + 1) if sec else None; cur = None; continue
        if sec is None: continue
        w = words(l); nxt = raw[i + 1] if i + 1 < len(raw) else ""
        head = (len(w) <= 4 and not re.search(r"[፤።፣]|፡፡\s*$", l)) or l == "ዚቅ"
        if head:  # a heading: the stanza's name (repeated as its first words) or ዚቅ
            cur = {"sec": sec, "lines": [], "kind": "zik" if l.startswith("ዚቅ") else "stanza"}; blocks.append(cur)
            continue
        if cur is None: cur = {"sec": sec, "lines": [], "kind": "stanza"}; blocks.append(cur)
        cur["lines"].append(tidy(l))
    return blocks
def split_long(text):  # long prose lines → sung-size lines at ፤ ። ፥ ፣
    out = []
    for part in re.split(r"(?<=[፤።፥፣])\s*", text):
        part = part.strip()
        if not WORD.search(part): continue
        if out and len(words(out[-1])) < 4: out[-1] += " " + part
        else: out.append(part)
    return [tidy(x) for x in out]
def kidan():
    t = open(os.path.join(SRC, "kidan.txt"), encoding="utf-8").read()
    i = t.find("ጸሎተ ኪዳን"); t = t[i:] if i >= 0 else t
    blocks = []
    for para in t.split("\n"):
        if len(words(para)) < 2: continue
        para = re.sub(r"(?:^|\s)በ[፩-፱]\s", " ", para)  # mode marks such as "በ፩" are directions, not words
        blocks.append({"sec": None, "lines": split_long(para), "kind": "para"})
    return blocks
AMH = re.compile(r"[ሸ-ሿቸ-ቿኘ-ኟዠ-ዧጀ-ጇጨ-ጯ]|(?:ለሁ|ነው|ናቸው|ይሁን|ብለው|ለት|ቸው|ኛል|ናል|ዋል|ታል|ችን|ህን|ውን|ዘንድ|ኑት|ነውና|ሩት|ሆይ)(?:[፡።፤\s/]|$)"
                 r"|(?:^|[\s፡])(?:የሚ|የም|እሱ|ሁሉ|ጋራ|ጋር|ብቻ|ስለ|በል|አስገባ|ይላል|ይበሉ|ጊዜ)")
RUBRIC = re.compile(r"\*|[0-9]|[፩-፼]\s*ጊዜ")
def seatat():
    raw = [l.strip() for l in open(os.path.join(SRC, "stt.txt"), encoding="utf-8")]
    blocks, cur = [], None
    for l in raw:
        if len(words(l)) < 1: continue
        if AMH.search(l) or "/" in l or RUBRIC.search(l): continue  # Amharic translation lines, glosses and rubrics
        if cur is None or len(cur["lines"]) >= 40: cur = {"sec": None, "lines": [], "kind": "para"}; blocks.append(cur)
        cur["lines"].append(tidy(l))
    return blocks

# ---------- matching ----------
def index(blocks):
    toks = []  # (block, line, word) positions with skeletons
    for b, B in enumerate(blocks):
        for li, line in enumerate(B["lines"]):
            for wi, w in enumerate(words(line)): toks.append((b, li, wi, skel(w)))
    return toks
def find(q, blocks, toks, prefer, minr=0.85):
    n = len(q); qs = "".join(q); hits = []
    for k in range(len(toks) - n + 1):
        if toks[k][3][:2] != q[0][:2] or toks[k][2] != 0: continue  # only at the start of a line
        r = difflib.SequenceMatcher(None, qs, "".join(t[3] for t in toks[k:k + n])).ratio()
        if r >= minr: hits.append((r, toks[k]))
    if not hits: return None
    if prefer:
        pref = [h for h in hits if prefer(blocks[h[1][0]]["sec"])]
        if pref: hits = pref
        elif len({blocks[h[1][0]]["sec"] for h in hits}) > 1: return None
    hits.sort(key=lambda h: -h[0]); top = hits[0]
    rivals = [h for h in hits[1:] if h[0] > top[0] - 0.05 and h[1][0] != top[1][0]
              and blocks[h[1][0]]["lines"] != blocks[top[1][0]]["lines"]]
    if rivals: return None
    return top
def excerpt(blocks, pos, maxl, across=False):
    b, li, wi, _ = pos; B = blocks[b]; line = B["lines"][li]
    if across:  # "first words - last words": the chant runs on into the next paragraphs
        rest = B["lines"][li + 1:] + [l for X in blocks[b + 1:b + 4] for l in X["lines"]]
        return ([line] + rest)[:maxl]
    if wi:  # start mid-line: drop the words before
        ws = list(re.finditer(r"[ሀ-ፚ]+", line)); good = [m for m in ws if skel(m.group())]; line = line[good[wi].start():]
    out = [line] + B["lines"][li + 1:]
    return out[:maxl]
def incipits(title):
    t = re.sub(r"\(.*?\)", "", title.split("·")[0])
    q = t.split("=", 1)[1] if "=" in t else re.sub(r"^\s*\d+\s*-\s*", "", t)
    return [words(p) for p in re.split(r"\s+-\s+|-", q) if words(p)]

WEEK = {"26 Meskerem": 1, "3 Tikimt": 2, "3–9 Tikimt": 2, "10 Tikimt": 3, "10–16 Tikimt": 3, "17 Tikimt": 4, "18–23 Tikimt": 4,
        "19 Tikimt": 4, "24 Tikimt": 5, "23–29 Tikimt": 5, "29 Tikimt": 5, "1 Hidar": 6, "30 Tikimt": 6, "3 Hidar": 6}
def week_of(group):
    for k, v in WEEK.items():
        if group.endswith(k) or ("· " + k) in group: return v
    return None
def run(cat, blocks, label, prefer_for=None, minw=2, minr=0.85):
    toks = index(blocks)
    d = json.load(open(f"{ROOT}/data/zema/{cat}.json")); out, total = {}, 0
    for g, items in d["groups"]:
        wk = prefer_for(g) if prefer_for else None
        if isinstance(wk, int): wk = (1, wk)
        prefer = (lambda s, wk=wk: s == wk) if wk else None
        for it in items:
            total += 1; inc = incipits(it[0])
            if not inc or len(inc[0]) < minw or sum(map(len, map(skel, inc[0]))) < 5: continue
            if minr >= 0.9 and len([w for w in inc[0][:6] if skel(w) not in ("ሀለ", "ለየ", "ሀለለየ") and len(skel(w)) > 1]) < minw: continue  # "በ፪ ሃሌ ሉያ ..." openings are formulas shared by many hymns
            q = [skel(w) for w in inc[0]][:6]
            hit = find(q, blocks, toks, prefer, minr)
            if not hit: continue
            lines = excerpt(blocks, hit[1], max(3, min(14, len(it[4]) + 2)), across=len(inc) > 1)
            if len(inc) > 1:  # "first words - last words": stop at the line holding the last words
                end = [skel(w) for w in inc[-1]][:4]; es = "".join(end)
                for k, l in enumerate(lines):
                    ls = "".join(skel(w) for w in words(l))
                    if es and difflib.SequenceMatcher(None, es, ls[:len(es) + 2]).ratio() > 0.75 or es in ls: lines = lines[:k + 1]; break
                else: continue  # the last words never come: where the chant ends is unknown
            if cat == "seatat":  # one stanza: up to the first full stop
                for k, l in enumerate(lines):
                    if l.endswith("።") and k >= 1: lines = lines[:k + 1]; break
            if len(lines) * 3 < len(it[4]): continue  # far fewer words than the recording sings: the rest is unknown
            src = label(blocks[hit[1][0]]) if callable(label) else label
            out[it[1]] = [src, lines, round(hit[0], 2)]
    json.dump(out, open(f"{ROOT}/data/zema/{cat}-words.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{cat}: {len(out)} of {total} recordings matched")
    return out

GZ = "፩፪፫፬፭፮"
mt = mahlete()
run("aquaquam", mt, lambda B: f"Mahlete Tsige, year {GZ[B['sec'][0]-1]} week {GZ[B['sec'][1]-1]} (awdemehret.org)", week_of)
run("kidan", kidan(), "Tselote Kidan (abbaselama.org)")
# Tsige years 2-5 (scripts/zbuild2.py): groups "Year N · day Month"; the week is the group's place among that year's groups
if os.path.exists(f"{ROOT}/data/zema/tsige.json"):
    TG = json.load(open(f"{ROOT}/data/zema/tsige.json"))["groups"]; seen = {}; YW = {}
    for g, _ in TG:
        m = re.match(r"Year (\d)", g)
        if m: y = int(m.group(1)); seen[y] = seen.get(y, 0) + 1; YW[g] = (y, seen[y])
    run("tsige", mt, lambda B: f"Mahlete Tsige, year {GZ[B['sec'][0]-1]} week {GZ[B['sec'][1]-1]} (awdemehret.org)", lambda g: YW.get(g))
# Deggwa, Aquaquam for feasts, Zimare, Mewaseat, Meeraf, Wereb and the Mezmur aquaquam (scripts/zbuild2.py): matched against
# the feast Mahlet and Melka books of awdemehret.org (feast/<bid>.txt, text of viewBook.php?bid=<bid>) plus Mahlete Tsige.
# Their hymns are largely taken from the Deggwa. No week is known for these, so only matches with no rival elsewhere count.
FEAST = {"mgb": "Mahlet", "aam": "Addis Amet Mahlet", "ats": "Kidist Arsema Mahlet", "hmm": "Hidar Mikael Mahlet", "tqg": "Tahsas Gabriel Mahlet",
         "ath": "Tahsas Tekle Haymanot Mahlet", "lma": "Lidet Mahlet", "tbm": "Timket Mahlet", "kzm": "Qana ze Gelila Mahlet", "hma": "Hosanna Mahlet",
         "h19": "Hamle 19 Gabriel Mahlet", "n16": "Nehase 16 Kidane Mihret Mahlet", "prm": "Pagume Rufael Mahlet", "st7": "Tir 7 Selassie Mahlet",
         "t21": "Tir 21 Mahlet", "tma": "Tinsae Mahlet", "smm": "Sene Mikael Mahlet", "hgm": "Hamle Gabriel Mahlet", "dtm": "Debre Tabor Mahlet",
         "mmg": "Melka Mariam", "meg": "Melka Iyesus", "mfg": "Melka Filseta", "mgm": "Melka Gebre Menfes Qidus", "mhl": "Melka Himamatihu",
         "mkm": "Melka Kidane Mihret", "mma": "Melka Medhane Alem", "msg": "Melka Sil", "mth": "Melka Tekle Haymanot", "mwg": "Melka Wudase",
         "mym": "Melka Yohannes Metmiq", "mab": "Meharene Ab"}
def feast():
    blocks = []
    for bid, name in FEAST.items():
        f = os.path.join(SRC, "feast", bid + ".txt")
        if not os.path.exists(f): continue
        raw = [l.strip() for l in open(f, encoding="utf-8")]
        if "Sign Out" in raw: raw = raw[raw.index("Sign Out") + 1:]
        cur = None
        for l in raw:
            if not WORD.search(l) or re.search(r"[A-Za-z]{3}", l): continue
            w = words(l)
            if (len(w) <= 3 and not re.search(r"[፤።፣]", l)) or l.startswith("ዚቅ"):
                cur = {"sec": name, "lines": [], "kind": "zik" if l.startswith("ዚቅ") else "stanza"}; blocks.append(cur); continue
            if cur is None: cur = {"sec": name, "lines": [], "kind": "stanza"}; blocks.append(cur)
            cur["lines"].extend(split_long(l) if len(w) > 14 else [tidy(l)])
    return blocks
if os.path.isdir(os.path.join(SRC, "feast")):
    FB = feast() + mt  # broad corpus, so: at least 3 opening words and a near-exact match
    lab = lambda B: (f"{B['sec']} (awdemehret.org)" if isinstance(B["sec"], str) else f"Mahlete Tsige, year {GZ[B['sec'][0]-1]} week {GZ[B['sec'][1]-1]} (awdemehret.org)")
    for c in ("digua", "aqfeast", "zimare", "mewaseat", "meeraf", "mezaq", "wereb"):
        if os.path.exists(f"{ROOT}/data/zema/{c}.json"): run(c, FB, lab, minw=3, minr=0.93)  # stricter: no week to narrow the search
# Se'atat: not written. The only typed text found (stt) has words broken across lines and Amharic mixed in, so the
# matches could not be trusted (checked by hand on 2026-12-06). seatat() is kept for a better source.
