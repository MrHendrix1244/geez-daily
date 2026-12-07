#!/usr/bin/env python3
"""More Known-zema categories from the rest of ethiopianorthodox.org (Zema timhert bet, Mahlet Yared, Qolo school).
Usage: python3 scripts/zbuild2.py <catalog.json> <results.json>[,<results.json>...] <data/zema>
catalog: [{title, url, page, path, top}] (crawl of the site's pages, audio links only); results: zcontour.js output.
Same item format as zbuild.py: [title, path on the site, dur, start, lines, [chunk, pos]]. Audio is not copied.
Categories already in index.json with the same id are replaced; the five original ones are left alone.
"""
import json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
CAT, RES, OUT = sys.argv[1], sys.argv[2].split(","), sys.argv[3]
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
def dec(s):
    out, prev, i = [], None, 0
    while i < len(s):
        ch = s[i]
        if ch == '!': out.append(-1); i += 1; continue
        if ch == '#': prev = ALPH.index(s[i+1]) * 90 + ALPH.index(s[i+2]); i += 3
        else: prev = prev + ALPH.index(ch) - 43; i += 1
        out.append(prev)
    return out
MON = {'meskerem':'Meskerem','mesk':'Meskerem','tikemet':'Tikimt','tikimt':'Tikimt','tikemt':'Tikimt','hidar':'Hidar','tahesas':'Tahsas','tahesase':'Tahsas',
       'tir':'Tir','yekatit':'Yekatit','megabit':'Megabit','miazia':'Miyazya','miyazia':'Miyazya','genbot':'Ginbot','ginbot':'Ginbot','sene':'Sene',
       'hamle':'Hamle','nehase':'Nehase','nehasse':'Nehase','pagume':'Pagume'}
def tidy(p):
    p = re.sub(r'^\s*\d+\s*[-.]?\s*', '', urllib.parse.unquote(p)).replace('_', ' ')
    p = re.sub(r'\b(ze|le)?(' + '|'.join(sorted(MON, key=len, reverse=True)) + r')\b', lambda m: MON[m.group(2).lower()], p, flags=re.I)
    return re.sub(r'\s+', ' ', p).strip().capitalize() or '—'
def fname(u): return urllib.parse.unquote(u.rsplit('/', 1)[-1]).rsplit('.', 1)[0]
# id, name, description, test on the site path (folder names after "churchmusic/zema timehert bet/" or "amharic/")
CATS = [
 ('tsige', 'Aquaquam (Tsige season, years 2–5)', 'Aquaquam of the season of flowers, later years', lambda t: t.startswith('tsige/')),
 ('wereb', 'Wereb', 'Wereb for the whole year, from three teachers', lambda t: 'wereb' in t and not t.startswith('tsige/')),
 ('mezaq', 'Mezmur, Araray, Ezil and Selam (Aquaquam)', 'Aquaquam of the mezmurs for the year', lambda t: '5 -yemezmur' in t),
 ('kidase', 'Kidase (Debre Abay)', 'The anaphoras of the liturgy, in Ge\'ez, Ezil and Araray', lambda t: '1 kidse' in t),
 ('zimame', 'Zimame (Debre Libanos)', 'Zimame of Tekle, by the teachers of Debre Libanos', lambda t: '16 -yetekle' in t),
 ('qolo', 'Qolo school (Qal timhert)', 'Psalms, Wudase Mariam, Kidase and Gitsawe as taught in the Qolo school', lambda t: t.startswith('amharic/')),
 ('digua', 'Deggwa (Mahlet Yared)', 'Deggwa of Bethlehem, Tsome Deggwa and the Easter mezmurs', lambda t: 'mahlet yared' in t and re.search(r'/(17 digua|1 kifel|1 -፩ዱ|2 mezmur ze tinsae)', t)),
 ('mewaseat', 'Mewaseat (Mahlet Yared)', 'Mewaseat for the year', lambda t: 'mahlet yared/10 mewaseat' in t),
 ('aqfeast', 'Aquaquam for feasts (Mahlet Yared)', 'Aquaquam of the monthly feasts, Gondar, Tekle and Qinewat schools', lambda t: re.search(r'mahlet yared/(11[ -]|3 aquaquam|5 aququam|6 aququam|13-aquaquam)', t)),
 ('meeraf', 'Meeraf, Mistere Libuna and Mehatew', 'Meeraf for the year and other books of the Mahlet', lambda t: 'mahlet yared' in t and re.search(r'/(7\. meeraf|12  -mistere|20 mehatew)', t)),
 ('zimare', 'Zimare (Zur Amba)', 'Zimare of Zur Amba', lambda t: 'mahlet yared/8 zimare' in t),
]
cat = json.load(open(CAT)); res = {}
for f in RES: res.update(json.load(open(f)))
BASE = 'https://www.ethiopianorthodox.org/'
idx = json.load(open(os.path.join(OUT, 'index.json'))); have = [c for c in idx['cats'] if c['cat'] not in {c[0] for c in CATS}]
total = 0
taken = set()  # each recording in one category only: the first in CATS whose test matches
for cid, name, desc, test in CATS:
    groups, chunks, cur, page = {}, [], [], None
    for c in cat:
        t = c['top'] + '/' + '/'.join(c['path'])
        if not test(t): continue
        if c['url'] in taken: continue
        r = res.get(c['url'])
        if not r or 'c' not in r or not r.get('ph'): continue
        page = page or c['page']
        path = [p for p in c['path'] if p not in ('mahlet yared', 'yeqolotbet')]
        title = re.sub(r'\s+', ' ', c['title']).strip()
        f = fname(c['url'])
        if not re.search(r'[ሀ-፼A-Za-z]{2}', title): title = tidy(f)
        if title in ('—', '') or not re.search(r'[ሀ-፼A-Za-z0-9]', title): title = (f.strip() or 'Recording') + (' · ' + tidy(path[-1]) if path else '')
        if cid == 'tsige':
            yr = path[1].lower() if len(path) > 1 else ''
            y = 2 if 'dagem' in yr else 3 if 'salis' in yr else 4 if 'rabe' in yr else 5 if 'hames' in yr else None
            dd = path[2].lower() if len(path) > 2 else ''
            day = re.search(r'ame\s*\.?\s*(\d+)', dd) or re.search(r'(\d+)\s*(?:le|ze)?\s*(?:mes|tik|tek|hid|tah)', dd)
            PRE = [('mes', 'Meskerem'), ('tik', 'Tikimt'), ('tek', 'Tikimt'), ('hid', 'Hidar'), ('tah', 'Tahsas')]
            mon = next((M for w in re.findall(r'[a-z]+', dd) for w in [re.sub(r'^(le|ze)', '', w)] for pre, M in PRE if w.startswith(pre)), '')
            day = day and day.group(1)
            g = (f'Year {y}' if y else tidy(path[1]) if len(path) > 1 else 'Other') + (f' · {day} {mon}' if day and mon else '')
        elif cid in ('kidase', 'qolo'):
            g = ' · '.join(tidy(p) for p in path[1:3]) or tidy(path[0]) if path else 'Other'
            if len(title) <= 6: title = title + ' · ' + (tidy(f) if tidy(f) != '—' else f.strip())
        else:
            g = ' · '.join(tidy(p) for p in path[:3] if not p.startswith(('3 aquaquam', '17 digua'))) or name
            g = g[:90]
        if len(cur) >= 40: chunks.append(cur); cur = []
        cc = r['c'] if isinstance(r['c'], list) else dec(r['c'])
        k = [len(chunks), len(cur)]; cur.append(r['c'] if isinstance(r['c'], str) else enc(cc))
        u = c['url']; u = u[len(BASE):] if u.startswith(BASE) else u
        groups.setdefault(g, []).append([title, u, r['dur'], r['o'], r['ph'], k]); taken.add(c['url'])
    if cur: chunks.append(cur)
    if not groups: continue
    num = lambda x: int(m.group()) if (m := re.match(r'\s*(\d+)', x[0])) else 10**6
    for g in groups: groups[g].sort(key=num)  # in the order the teachers numbered them
    for i, ch in enumerate(chunks): open(os.path.join(OUT, f'{cid}-{i}.json'), 'w').write(json.dumps(ch, separators=(',', ':')))
    meta = {'cat': cid, 'name': name, 'desc': desc, 'page': page, 'base': BASE, 'groups': [[g, v] for g, v in groups.items()]}
    open(os.path.join(OUT, cid + '.json'), 'w').write(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
    n = sum(len(v) for v in groups.values()); total += n
    have.append({'cat': cid, 'name': name, 'desc': desc, 'n': n, 'groups': len(groups), 'chunks': len(chunks)})
    print(cid, n, 'recordings', len(groups), 'groups', len(chunks), 'chunks')
idx['cats'] = have
json.dump(idx, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('added', total)
