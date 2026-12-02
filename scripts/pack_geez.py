import json, glob, os, re, sys
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
books = json.load(open(f"{SRC}/gzbible/books.json"))
kjv = {b['name']: b['chapters'] for b in json.load(open(f"{SRC}/kjv/en_kjv.json", encoding='utf-8-sig'))}
NAME = {"Song":"Song of Solomon","Kings":None}
def clean_en(s): return re.sub(r"\s+", " ", re.sub(r"[{}]", "", s)).strip()
def norm(g): g = re.sub(r"\s*፡\s*", "፡ ", g); g = re.sub(r"\s*።\s*", "። ", g); return re.sub(r"\s+", " ", g).strip()
def ps_map(n):
    if 1 <= n <= 8: return n
    if 10 <= n <= 112: return n + 1
    if 117 <= n <= 145: return n + 1
    return None
idx, stats = [], {}
for b in books:
    a = b['abbrev']; files = sorted(glob.glob(f"{SRC}/gzbible/chapters/{a}/*.json"), key=lambda f: int(os.path.basename(f)[:-5]))
    if not files: continue
    chs, filled, total = [], 0, 0
    kname = NAME.get(a, b['name'])
    for f in files:
        d = json.load(open(f)); cn = d['chapter']; vs = []
        kc = None
        if kname in kjv and a not in ("Ps",): kc = kjv[kname][cn-1] if cn <= len(kjv[kname]) else None
        if a == "Ps": m = ps_map(cn); kc = kjv["Psalms"][m-1] if m else None
        use_kjv = kc is not None and len(kc) == len(d['verses'])
        for v in d['verses']:
            tr = v.get('translations') or {}
            en = v.get('translation') or tr.get('charles') or tr.get('lxx') or tr.get('kjv') or ""
            src = "own" if en else ""
            if not en and use_kjv and 1 <= v['num'] <= len(kc): en = kc[v['num']-1]; src = "kjv"
            en = clean_en(en); total += 1; filled += bool(en)
            vs.append([v['num'], norm(v.get('geez','')), en])
        chs.append([cn, vs])
    gname = norm(b.get('geez_name','')).replace("ናብ", "ኀበ").rstrip("፡ ").strip()
    rec = {"a":a, "n":b['name'], "g":gname, "sec":b.get('section',''), "ch":chs}
    json.dump(rec, open(f"{OUT}/{a}.json","w"), ensure_ascii=False, separators=(",",":"))
    idx.append({"a":a, "n":b['name'], "g":gname, "sec":b.get('section',''), "c":len(chs), "en":round(100*filled/max(total,1))})
    stats[a] = (filled, total)
json.dump(idx, open(f"{OUT}/index.json","w"), ensure_ascii=False, separators=(",",":"))
print(" ".join(f"{a}:{f}/{t}" for a,(f,t) in stats.items()))
