# Build data/zema/*.json from catalog + extracted melody lines. Audio itself is NOT copied: only titles, the source URL
# and derived pitch contours. Contour encoding (string, one char per 0.05 s):
#   '!' unvoiced; '#' + 2 chars = absolute value (base 90); other char = delta -43..43 from the previous voiced value.
import json, re, sys, os, urllib.parse
SP, OUT = sys.argv[1], sys.argv[2]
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
MON = {'mesk':'Meskerem','meskerem':'Meskerem','tikimet':'Tikimt','tikemet':'Tikimt','tkemet':'Tikimt','tikemt':'Tikimt','hidar':'Hidar','tahesas':'Tahsas','tir':'Tir','yekatit':'Yekatit','yeka':'Yekatit','megabit':'Megabit','miazia':'Miyazya','ginbot':'Ginbot','sene':'Sene','hamle':'Hamle','nehase':'Nehase'}
MON_G = {'Meskerem':'መስከረም','Tikimt':'ጥቅምት','Hidar':'ኅዳር','Tahsas':'ታኅሣሥ','Tir':'ጥር','Yekatit':'የካቲት','Megabit':'መጋቢት','Miyazya':'ሚያዝያ','Ginbot':'ግንቦት','Sene':'ሰኔ','Hamle':'ሐምሌ','Nehase':'ነሐሴ'}
def month_of(s):
    for w in re.findall(r'[a-z]+', s.lower()):
        for w2 in (w, re.sub(r'^ze', '', w), re.sub(r'^le', '', w)):
            if w2 in MON: return MON[w2]
    return None
def fname(u): return urllib.parse.unquote(u.rsplit('/', 1)[-1]).rsplit('.', 1)[0]
def tidy(p): # folder name → readable label, numbers kept, month names spelled out
    p = re.sub(r'^\s*\d+\s*[-.]?\s*', '', p).replace('_', ' ')
    p = re.sub(r'\b(ze)?(' + '|'.join(MON) + r')\b', lambda m: MON[m.group(2)], p, flags=re.I)
    return re.sub(r'\s+', ' ', p).strip().capitalize() or '—'
def aq_label(p):
    l = p.lower(); m = month_of(l) or ''
    n = [int(x) for x in re.findall(r'\d+', l)[1:]]
    kind = 'Wereb' if 'wereb' in l else 'Mezmur' if re.match(r'\s*\d+\s*mez', l) else 'Aquaquam'
    if 'lideta' in l: kind += ' · Lideta'
    if 'aba nahu' in l: kind += ' · Aba Nahu'
    d = (f'{n[0]}–{n[1]}' if len(n) > 1 and n[1] > n[0] else str(n[0])) if n else ''
    return (kind + (' · ' + d + ' ' + m if m and d else '')).strip()
CATS = [
 ('seatat', "Se'atat (hours)", 'Prayers of the hours, sung by students'),
 ('kidan', 'Kidan (covenant prayer)', 'Kidan prayers in Ge\'ez, Ezil and Araray modes'),
 ('himamat', 'Holy Week (Himamat)', 'Holy Week chants, two teachers'),
 ('misbak', 'Misbak (psalm verses)', 'Misbak for every day of the year: morning (ዘነግህ) and liturgy (ዘቅዳሴ)'),
 ('aquaquam', 'Aquaquam (Tsige season, year 1)', 'Aquaquam of the season of flowers, first year'),
]
cat = json.load(open(os.path.join(SP, 'zema/catalog.json')))
res = {}
for k in 'ABCD':
    try: res.update(json.load(open(os.path.join(SP, f'zema/out_{k}.json'))))
    except FileNotFoundError: pass
BASE = 'https://www.ethiopianorthodox.org/'
os.makedirs(OUT, exist_ok=True)
index, total, nbytes = [], 0, 0
for cid, name, desc in CATS:
    groups, chunks, cur = {}, [], []
    page = None
    for c in cat:
        if c['cat'] != cid: continue
        r = res.get(c['url'])
        if not r or 'c' not in r or not r.get('ph'): continue
        page = page or c['page']
        path = c['path']; f = fname(c['url']); title = c['title'].strip()
        if cid == 'misbak':
            m = month_of(' '.join(path[-2:]) + ' ' + f) or '?'
            if path[-1] == 'daily':
                g = f'{m} {MON_G.get(m, "")} · daily'; title = f'{m} {title}'
            elif len(path) == 2 and path[0] == 'Misbak' and path[1] != 'keamet eske amet':
                g = f'{m} {MON_G.get(m, "")} · daily'; title = f'{m}: {title}'
            else:
                g = f'{m} {MON_G.get(m, "")} · yearly'
                d = re.findall(r'(\d+)[\s.\-]{0,5}(?=zen|zek)', f.lower())
                if d: title = f'{m} {int(d[-1])} · {title}'
        elif cid == 'aquaquam':
            g = aq_label(path[2]) if len(path) > 2 else 'Other'
            if len(path) > 3: title = title + ' · ' + tidy(path[3])
        elif cid == 'himamat':
            sub = [p for p in path[1:] if 'www.' not in p and p not in ('churchmusic',)]
            g = ' · '.join(tidy(p) for p in sub[:2]) if sub else 'Good Friday'
            if title == 'ዜማ': title = 'ዜማ ' + re.sub(r'\D', '', f).lstrip('0')
        elif cid == 'kidan':
            if len(path) > 2 and path[1] == 'wezeyenegese': g = 'Wezeyenegese (litany)'; title += ' · ' + tidy(path[2])
            else: g = tidy(path[2]) if len(path) > 2 else 'Other'
        else: g = name
        cc = r['c']; assert dec(enc(cc)) == cc
        if len(cur) >= 40: chunks.append(cur); cur = []
        k = [len(chunks), len(cur)]; cur.append(enc(cc))
        u = c['url']; u = u[len(BASE):] if u.startswith(BASE) else u
        groups.setdefault(g, []).append([title, u, r['dur'], r['o'], r['ph'], k])
        total += 1
    if cur: chunks.append(cur)
    if not groups: continue
    for i, ch in enumerate(chunks):
        p = os.path.join(OUT, f'{cid}-{i}.json'); open(p, 'w').write(json.dumps(ch, separators=(',', ':'))); nbytes += os.path.getsize(p)
    meta = {'cat': cid, 'name': name, 'desc': desc, 'page': page, 'base': BASE, 'groups': [[g, v] for g, v in groups.items()]}
    p = os.path.join(OUT, cid + '.json'); open(p, 'w').write(json.dumps(meta, ensure_ascii=False, separators=(',', ':'))); nbytes += os.path.getsize(p)
    index.append({'cat': cid, 'name': name, 'desc': desc, 'n': sum(len(v) for v in groups.values()), 'groups': len(groups), 'chunks': len(chunks)})
json.dump({'src': 'https://www.ethiopianorthodox.org/', 'cats': index}, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('items', total, 'bytes', nbytes, [(i['cat'], i['n'], i['groups']) for i in index])
