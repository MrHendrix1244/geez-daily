# Usage: python3 scripts/mezbuild.py <catalog.json> <zmelody out.json> <data/zema>
# Adds the "mezmur" category to data/zema (index.json, mezmur.json, mezmur-<n>.json). Same format as zbuild.py.
# Catalog: Mezmure Tewahedo series page on ethiopianorthodox.org (albums 1-4 and "Bichayen Aytewegnim").
# Titles are the Latin-letter titles printed on that page (the Amharic titles there are images); where a title and the
# file name disagree, both are kept. Album names are the page's own headings. No audio is copied.
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
CAT, RES, OUT = sys.argv[1:4]
ALPH = [chr(c) for c in range(36, 127) if chr(c) != '\\'][:90]
def enc(c):
    s, prev = [], None
    for v in c:
        if v < 0: s.append('!'); continue
        d = None if prev is None else v - prev
        if d is not None and -43 <= d <= 43: s.append(ALPH[d + 43])
        else: s.append('#' + ALPH[v // 90] + ALPH[v % 90])
        prev = v
    return ''.join(s)
ALBUMS = {
 '1': 'መዝሙረ ተዋሕዶ ቁ፩ · Lent and Eastertide (መዝሙራት ከዐቢይ ጾም እሰከ ዘመነ ፋሲካ)',
 '2': 'መዝሙረ ተዋሕዶ ቁ፪ · New Year to St Michael in Hidar (መዝሙራት ከአዲስ ዓመት እሰከ ኅዳር የቅዱስ ሚካኤል)',
 '3': 'መዝሙረ ተዋሕዶ ቁ፫ · Christmas (የገና መዝሙራት)',
 '4': 'መዝሙረ ተዋሕዶ ቁ፬ · Epiphany (የጥምቀት መዝሙራት)',
 '5': 'ብቻዬን አይተወኝም · Bichayen Aytewegnim',
}
BASE = 'https://www.ethiopianorthodox.org/'
cat, res = json.load(open(CAT)), json.load(open(RES))
groups, chunks, cur, page = {}, [], [], None
for c in cat:
    r = res.get(c['url'])
    if not r or 'c' not in r or not r.get('ph'): continue
    page = page or c['page']
    if len(cur) >= 12: chunks.append(cur); cur = []
    k = [len(chunks), len(cur)]; cur.append(enc(r['c']))
    u = c['url']; u = u[len(BASE):] if u.startswith(BASE) else u
    groups.setdefault(ALBUMS[c['path'][0]], []).append([c['title'], u, r['dur'], r['o'], r['ph'], k])
if cur: chunks.append(cur)
for i, ch in enumerate(chunks): open(os.path.join(OUT, f'mezmur-{i}.json'), 'w').write(json.dumps(ch, separators=(',', ':')))
name, desc = 'Mezmur (hymns)', 'Mezmure Tewahedo choir albums for the church seasons, and Bichayen Aytewegnim'
order = [ALBUMS[k] for k in sorted(ALBUMS) if ALBUMS[k] in groups]
meta = {'cat': 'mezmur', 'name': name, 'desc': desc, 'page': page, 'base': BASE, 'groups': [[g, groups[g]] for g in order]}
open(os.path.join(OUT, 'mezmur.json'), 'w').write(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
ip = os.path.join(OUT, 'index.json'); idx = json.load(open(ip))
idx['cats'] = [x for x in idx['cats'] if x['cat'] != 'mezmur'] + [{'cat': 'mezmur', 'name': name, 'desc': desc, 'n': sum(len(v) for v in groups.values()), 'groups': len(groups), 'chunks': len(chunks)}]
json.dump(idx, open(ip, 'w'), ensure_ascii=False, separators=(',', ':'))
print('songs', sum(len(v) for v in groups.values()), 'albums', len(groups), 'chunks', len(chunks), 'bytes', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.startswith('mezmur')))
