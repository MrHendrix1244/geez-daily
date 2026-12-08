#!/usr/bin/env python3
"""Pitch sets of the three chant modes (Ge'ez, Ezil, Araray) from the app's own melody lines, after the method of
Muluneh, Peng & Su 2024 (arXiv:2412.18788): pitch histograms, no melodic order. Writes data/zema/modes.json.
Usage: python3 scripts/mode-scales.py [repo root]   (needs numpy)

Labels come only from each recording's own title as published (ግዕዝ / ዕዝል / ዓራራይ, or Latin spellings), never guessed.
Titles naming more than one mode are skipped. Per recording: steady notes (>= 0.15 s within ±0.5 semitone, as in the
app), a duration-weighted pitch-class histogram in 10-cent bins, rotated so its strongest bin is 0 (a stand-in for the
tonic: recordings are in different keys). Per mode: the mean histogram and its peaks (the mode's pitch set, in cents
above that reference pitch). Check: leave-one-recording-out nearest-mean classification (correlation, best rotation
not re-searched), balanced accuracy against chance (33%).
"""
import json, os, re, sys
import numpy as np
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
Z = os.path.join(ROOT, "data/zema")
ALPH = [chr(c) for c in range(36, 127) if chr(c) != '\\'][:90]; AI = {ch: i for i, ch in enumerate(ALPH)}
def dec(s):
    out, prev, i = [], 0, 0
    while i < len(s):
        ch = s[i]
        if ch == '!': out.append(-1); i += 1; continue
        if ch == '#': prev = AI[s[i+1]] * 90 + AI[s[i+2]]; i += 3
        else: prev += AI[ch] - 43; i += 1
        out.append(prev)
    return out
MODES = [("geez", r"ግዕዝ|\bge'?eze?\b"), ("ezil", r"[ዕእ]ዝል|\bezi?l\b|\bezel\b"), ("araray", r"[ዓአ]ራራይ|\bararaye?\b")]
def label(t):
    hits = [m for m, rx in MODES if re.search(rx, t, re.I)]
    return hits[0] if len(hits) == 1 else None
def notes(v):  # v: semitones or None, 20 fps
    out, i, n = [], 0, len(v)
    while i < n:
        if v[i] is None: i += 1; continue
        w, j, gap = [v[i]], i, 0
        while j + 1 < n:
            x = v[j + 1]
            if x is None:
                if gap: break
                gap = 1; j += 1; continue
            if abs(x - sorted(w)[len(w) // 2]) > 0.5: break
            gap = 0; w.append(x); j += 1
        if len(w) >= 3: out.append((sorted(w)[len(w) // 2], len(w)))
        i = j + 1
    return out
def hist(v):
    h = np.zeros(120)
    for p, d in notes(v): h[int(round((p % 12) * 10)) % 120] += d
    if h.sum() == 0: return None
    k = np.array([1, 2, 3, 4, 3, 2, 1], float); hs = sum(np.roll(h, s - 3) * k[s] for s in range(7))
    hs = np.roll(hs, -int(np.argmax(hs))); return hs / hs.sum()
ix = json.load(open(os.path.join(Z, "index.json")))
H = {m: [] for m, _ in MODES}; chunks = {}
for C in ix["cats"]:
    cat = C["cat"]
    if cat in ("mezmur",): continue
    d = json.load(open(os.path.join(Z, cat + ".json")))
    for g in d["groups"]:
        for it in g[1]:
            m = label(it[0].split("·")[0])
            if not m or len(it) < 6: continue
            key = f"{cat}-{it[5][0]}"
            if key not in chunks:
                try: chunks[key] = json.load(open(os.path.join(Z, key + ".json")))
                except FileNotFoundError: chunks[key] = []
            ch = chunks[key]
            if it[5][1] >= len(ch): continue
            v = [None if x < 0 else x / 10 for x in dec(ch[it[5][1]])]
            h = hist(v)
            if h is not None and sum(1 for x in v if x is not None) > 100: H[m].append((cat, h))
out = {"method": __doc__.strip().split("\n")[0], "modes": {}}
means = {m: np.mean([h for _, h in L], axis=0) for m, L in H.items() if L}
for m, mh in means.items():
    pk = [i for i in range(120) if mh[i] >= mh[(i - 1) % 120] and mh[i] > mh[(i + 1) % 120] and mh[i] >= mh.max() * 0.15]
    out["modes"][m] = {"n": len(H[m]), "cats": sorted({c for c, _ in H[m]}), "pitches_cents": [p * 10 for p in pk],
                       "weights": [round(float(mh[p] / mh.max()), 2) for p in pk]}
# leave-one-out nearest mean, balanced over modes (cap each mode's test set so big categories don't dominate)
rng = np.random.default_rng(0); acc = {}; conf = {a: {b: 0 for b in means} for a in means}
for m, L in H.items():
    idx = rng.permutation(len(L))[:300]; ok = 0
    for i in idx:
        h = L[i][1]; best, bm = -2, None
        for m2 in means:
            mu = means[m2] if m2 != m else (means[m2] * len(L) - h) / max(1, len(L) - 1)
            c = float(np.corrcoef(h, mu)[0, 1])
            if c > best: best, bm = c, m2
        conf[m][bm] += 1; ok += bm == m
    acc[m] = ok / max(1, len(idx))
out["check"] = {"per_mode_accuracy": {m: round(a, 3) for m, a in acc.items()}, "balanced_accuracy": round(float(np.mean(list(acc.values()))), 3),
                "chance": round(1 / len(acc), 3), "confusion": conf}
json.dump(out, open(os.path.join(Z, "modes.json"), "w"), indent=1)
print(json.dumps({m: {k: v for k, v in x.items() if k != "cats"} for m, x in out["modes"].items()}, indent=1)); print(json.dumps(out["check"], indent=1))
