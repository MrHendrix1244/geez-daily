#!/usr/bin/env python3
# Usage: python3 -I scripts/train-rater.py <geez-ai-training-*.json> [data/ai/rater.json]
# Step 2 of the zema AI: learns to rate a sung line the way priests do, from the takes students gave and the priests'
# blind ratings (Teach the AI → Training data → Download). Model: ridge regression on the app's own measurements
# (pitch error, rhythm, coverage, ornaments, key, drift, …) predicting the priests' mean rating (1-10).
# Honest check: grouped cross-validation by student (a student's takes are never in both training and test), and the
# new rater is written only if its rank agreement with the priests (Spearman) beats the app's current score on those
# held-out takes. Prints both numbers either way. Needs numpy.
import json, sys, math, random
import numpy as np
SRC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/ai/rater.json'
D = json.load(open(SRC)); takes = {t['id']: t for t in D['takes']}
by = {}
for r in D['ratings']: by.setdefault(r['take_id'], []).append(r['overall'])
rows = [(takes[k], sum(v) / len(v), len(v)) for k, v in by.items() if k in takes and takes[k].get('feats')]
FEATS = ['overall', 'mAbs', 'rhythm', 'cover', 'orn', 'ornRatio', 'key', 'drift', 'tempo', 'off', 'sd', 'span', 'fold']
def vec(t):
    f = t['feats']; return [float(f[k]) if isinstance(f.get(k), (int, float)) else math.nan for k in FEATS]
X = np.array([vec(t) for t, _, _ in rows], dtype=float); y = np.array([s for _, s, _ in rows]); app = np.array([t.get('app_score') if t.get('app_score') is not None else np.nan for t, _, _ in rows], dtype=float)
groups = [t['student'] for t, _, _ in rows]
print(f'{len(rows)} rated takes from {len(set(groups))} students; {sum(n > 1 for _, _, n in rows)} rated by 2+ priests')
if len(rows) < 30: print('Too few rated takes to train or test anything meaningful (need 30+, better 300+). Nothing written.'); sys.exit(0)
keep = [j for j in range(X.shape[1]) if np.mean(np.isnan(X[:, j])) < 0.3 and np.nanstd(X[:, j]) > 0]
X = X[:, keep]; names = [FEATS[j] for j in keep]
med = np.nanmedian(X, axis=0); X = np.where(np.isnan(X), med, X)
def rank(a): o = np.argsort(a, kind='mergesort'); r = np.empty(len(a)); r[o] = np.arange(len(a)); return r  # ties: order (fine for a check)
def spear(a, b):
    m = ~(np.isnan(a) | np.isnan(b)); a, b = a[m], b[m]
    if len(a) < 5: return float('nan')
    ra, rb = rank(a), rank(b); return float(np.corrcoef(ra, rb)[0, 1])
def fit(Xt, yt, lam):
    mu, sd = Xt.mean(0), Xt.std(0) + 1e-9; Z = (Xt - mu) / sd
    w = np.linalg.solve(Z.T @ Z + lam * np.eye(Z.shape[1]), Z.T @ (yt - yt.mean())); return mu, sd, w, yt.mean()
def pred(m, Xs): mu, sd, w, b = m; return ((Xs - mu) / sd) @ w + b
G = sorted(set(groups)); random.Random(1).shuffle(G); K = min(5, len(G)); fold = {g: i % K for i, g in enumerate(G)}
best = None
for lam in (0.3, 1, 3, 10, 30):
    P = np.zeros(len(y))
    for k in range(K):
        te = np.array([fold[g] == k for g in groups]); tr = ~te
        if tr.sum() < 10 or te.sum() == 0: continue
        P[te] = pred(fit(X[tr], y[tr], lam), X[te])
    rho = spear(P, y)
    if best is None or rho > best[1]: best = (lam, rho, P)
lam, rho, P = best; base = spear(app, y)
mae = float(np.mean(np.abs(np.clip(P, 1, 10) - y)))
print(f'held-out agreement with priests (Spearman): new rater {rho:.3f}  vs  current app score {base:.3f}   (new rater mean error {mae:.2f} points of 10)')
if not (rho > base + 0.05):
    print('The new rater is not clearly better on held-out takes. Nothing written; the app keeps its current score.'); sys.exit(0)
mu, sd, w, b = fit(X, y, lam)
json.dump({'v': 1, 'feats': names, 'fill': med.round(4).tolist(), 'mu': mu.round(5).tolist(), 'sd': sd.round(5).tolist(), 'w': w.round(5).tolist(), 'b': round(float(b), 4),
           'n': len(rows), 'students': len(G), 'cv_rho': round(rho, 3), 'base_rho': round(base, 3), 'mae': round(mae, 2), 'lam': lam}, open(OUT, 'w'))
print('written', OUT, '— the app uses it for the score from the next release on.')
