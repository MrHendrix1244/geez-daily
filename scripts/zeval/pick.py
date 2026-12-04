# Picks the 50 recordings used by the scoring evaluation (fixed seed) and writes sample.json.
import sys, json, random, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zz import items, ROOT
random.seed(4); out = []
for cat, n in [('misbak', 24), ('kidan', 6), ('seatat', 6), ('himamat', 6), ('aquaquam', 8)]:
    C = json.load(open(ROOT + cat + '.json')); I = items(cat)
    for it in random.sample(I, n):
        u = it['url'] if it['url'].startswith('http') else C['base'] + it['url']; out.append([cat, it['title'], u])
json.dump(out, open('sample.json', 'w'), ensure_ascii=False); print(len(out), 'recordings')
