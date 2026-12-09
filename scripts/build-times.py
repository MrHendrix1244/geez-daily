#!/usr/bin/env python3
# Usage: python3 scripts/build-times.py <aligned.json>...   (outputs of scripts/align-words.py)
# Writes data/zema/times.json: {cat: {recording path: [words in each recording phrase, in order]}} for clips where the
# words don't map one line per phrase and the aligner was confident (mean score >= 0.45). Each word goes to the phrase
# (breath group found from the pitch) that holds the middle of where the aligner heard it. The Sing screen uses these
# counts instead of spreading the words over the phrases by syllable count. Phrase times stay as they are.
import json, sys, re
MIN = 0.45
GEEZ = re.compile(r'[ሀ-፟ᎀ-᎟ⶀ-⷟A-Za-z]')
PUN = re.compile(r'[፡።፤፣፥፦]')
A = {}
for f in sys.argv[1:]: A.update(json.load(open(f)))
sing = json.load(open('data/zema/sing.json')); out = {}; n = kept = same = 0
for cat, name, base, groups in sing['cats']:
    d = json.load(open(f'data/zema/{cat}.json')); F = json.load(open(f'data/zema/{cat}-words.json'))
    for g, mon, items in groups:
        for t, gg, i, f in items:
            it = d['groups'][gg][1][i]; r = A.get(f"{cat}-{it[5][0]}:{it[5][1]}"); n += 1
            if not r or r.get('skip') or r['score'] < MIN: continue
            m = F[it[1]]; lines = m[2] if cat == 'misbak' else m[1]; ph, o = it[4], it[3]
            if len(lines) == len(ph) or not ph: continue          # already one line per phrase
            toks = [w for l in lines for w in re.split(r'[\s፡]+', l) if w]
            subs = [sum(1 for s in PUN.sub(' ', w).split() if GEEZ.search(s)) for w in toks]
            if sum(subs) != len(r['words']): continue
            k, cnt = 0, [0] * len(ph); last = 0
            for w, s in zip(toks, subs):
                if s:
                    W = r['words'][k:k + s]; k += s; mid = (W[0][1] + W[-1][2]) / 2 - o
                    j = min(range(len(ph)), key=lambda q: 0 if ph[q][0] <= mid <= ph[q][1] else min(abs(mid - ph[q][0]), abs(mid - ph[q][1])))
                    last = max(last, j)                                # keep reading order
                cnt[last] += 1
            out.setdefault(cat, {})[it[1]] = cnt; kept += 1
json.dump(out, open('data/zema/times.json', 'w'), separators=(',', ':'))
print(f'{kept} of {n} clips have words placed by the aligner ({len(A)} aligned so far)')
