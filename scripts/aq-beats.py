#!/usr/bin/env python3
# Usage: <python with numpy, scipy> -I scripts/aq-beats.py <per-stage count> <out.json>
# Beat grid for "Tap along" in the Aquaquam rhythm tool. For aquaquam recordings on ethiopianorthodox.org labelled
# ጸናጽል / መረግድ / ጽፋት / አመላለስ / ወረብ (the labels are the church site's own), it streams 30-75 s of the clip (nothing is
# kept), builds an onset envelope (spectral flux), finds the pulse period by autocorrelation and places beats with dynamic
# programming (Ellis 2007, J. New Music Research 36:51-60). A clip is kept only if its pulse is clear (autocorrelation
# >= 0.14) and the beats land on onsets: mean onset strength at the beats >= 1.4x the mean at the half-way points.
import json, sys, subprocess, numpy as np, random
from scipy.signal import stft
d = json.load(open('data/zema/aquaquam.json')); base = d['base']
LAB = {'ጸናጽል':'tsenatsil', 'መረግድ':'meregd', 'ጽፋት':'tsifat', 'አመላለስ':'amelales', 'ወረብ':'wereb'}
by = {}
for g in d['groups']:
    for it in g[1]:
        lab = [v for k, v in LAB.items() if k in it[0].split('=')[0]]
        if len(lab) == 1 and it[2] >= 80: by.setdefault(lab[0], []).append(it)
N, OUT = int(sys.argv[1]), sys.argv[2]; SR, HOP, A, B = 22050, 256, 30, 75; fps = SR / HOP; out = []
random.seed(11)
for lab, L in by.items():
    random.shuffle(L); kept = 0
    for it in L:
        if kept >= N: break
        url = base + it[1]
        raw = subprocess.run(['bash', '-c', f'curl -sfL -m 120 "$1" | ffmpeg -v error -ss {A} -i pipe:0 -t {B - A} -ac 1 -ar {SR} -f f32le pipe:1', '_', url], capture_output=True, timeout=200).stdout
        x = np.frombuffer(raw, dtype=np.float32)
        if len(x) < SR * 30: continue
        _, _, Z = stft(x, SR, nperseg=1024, noverlap=1024 - HOP); M = np.log1p(100 * np.abs(Z))
        o = np.maximum(0, np.diff(M, axis=1)).sum(0); o -= np.convolve(o, np.ones(40) / 40, 'same'); o = np.maximum(o, 0); o /= o.std() + 1e-9
        ac = np.correlate(o, o, 'full')[len(o) - 1:]; ac /= ac[0]; lag = np.arange(len(ac)); bpm = 60 * fps / np.maximum(lag, 1)
        okr = (bpm >= 40) & (bpm <= 200); k = int(np.argmax(np.where(okr, ac * np.exp(-0.5 * (np.log2(bpm / 90)) ** 2), -1))); P = k; pulse = float(ac[k])
        C = o.copy(); prev = -np.ones(len(o), int)
        for t in range(len(o)):
            lo, hi = t - 2 * P, t - P // 2
            if hi <= 0: continue
            taus = np.arange(max(0, lo), hi); sc = C[taus] - 100 * (np.log((t - taus) / P)) ** 2; j = int(np.argmax(sc)); C[t] = o[t] + sc[j]; prev[t] = taus[j]
        t = int(np.argmax(C[-P:])) + len(o) - P; beats = []
        while t >= 0: beats.append(t); t = prev[t]
        beats = np.array(beats[::-1]); mids = ((beats[:-1] + beats[1:]) // 2)
        on = float(np.mean([o[max(0, b - 2):b + 3].max() for b in beats])); off = float(np.mean([o[max(0, m - 2):m + 3].max() for m in mids]))
        ratio = on / (off + 1e-9)
        print(lab, it[0][:40], 'bpm %.1f pulse %.3f on/off %.2f' % (60 * fps / P, pulse, ratio), flush=True)
        if pulse < 0.14 or ratio < 1.4: continue
        out.append({'lab': lab, 'title': it[0], 'path': it[1], 'bpm': round(60 * fps / P, 1), 'beats': [round(A + b / fps, 3) for b in beats]}); kept += 1
json.dump({'note': 'Beat grids made by scripts/aq-beats.py from ethiopianorthodox.org recordings (streamed, not stored).', 'clips': out}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('kept', len(out), {l: sum(1 for c in out if c['lab'] == l) for l in LAB.values()})
