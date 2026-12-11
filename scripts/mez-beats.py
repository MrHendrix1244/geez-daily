#!/usr/bin/env python3
# Usage: <python with numpy, scipy> -I scripts/mez-beats.py <out.json>
# Beat grids for "Kebero along" on the Mezmur side: for every mezmur with a recording in data/mezmur-web.json, streams
# 5-65 s of it (nothing is kept) and finds the beat the same way as scripts/aq-beats.py: spectral-flux onsets, pulse by
# autocorrelation (prior near 90 BPM), beats by dynamic programming (Ellis 2007, J. New Music Research 36:51-60).
# Kept only where the pulse is clear (autocorrelation >= 0.14) and the beats land on onsets (on/off >= 1.4).
# Output: {"note", "grids": {audio url: {"bpm", "beats": [seconds]}}}
import json, sys, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import stft
OUT = sys.argv[1]; SR, HOP, A, B = 22050, 256, 5, 65; fps = SR / HOP
urls = sorted({x[3] for x in json.load(open('data/mezmur-web.json'))['items'] if x[3]})
def grid(url):
    try: raw = subprocess.run(['bash', '-c', f'curl -sfL -m 120 "$1" | ffmpeg -v error -ss {A} -i pipe:0 -t {B - A} -ac 1 -ar {SR} -f f32le pipe:1', '_', url], capture_output=True, timeout=200).stdout
    except Exception as e: return url, None, 'error ' + str(e)
    x = np.frombuffer(raw, dtype=np.float32)
    if len(x) < SR * 20: return url, None, 'too short'
    _, _, Z = stft(x, SR, nperseg=1024, noverlap=1024 - HOP); M = np.log1p(100 * np.abs(Z))
    o = np.maximum(0, np.diff(M, axis=1)).sum(0); o -= np.convolve(o, np.ones(40) / 40, 'same'); o = np.maximum(o, 0); o /= o.std() + 1e-9
    ac = np.correlate(o, o, 'full')[len(o) - 1:]; ac /= ac[0]; lag = np.arange(len(ac)); bpm = 60 * fps / np.maximum(lag, 1)
    okr = (bpm >= 40) & (bpm <= 200); P = int(np.argmax(np.where(okr, ac * np.exp(-0.5 * (np.log2(bpm / 90)) ** 2), -1))); pulse = float(ac[P])
    C = o.copy(); prev = -np.ones(len(o), int)
    for t in range(len(o)):
        lo, hi = t - 2 * P, t - P // 2
        if hi <= 0: continue
        taus = np.arange(max(0, lo), hi); sc = C[taus] - 100 * (np.log((t - taus) / P)) ** 2; j = int(np.argmax(sc)); C[t] = o[t] + sc[j]; prev[t] = taus[j]
    t = int(np.argmax(C[-P:])) + len(o) - P; beats = []
    while t >= 0: beats.append(t); t = prev[t]
    beats = np.array(beats[::-1]); mids = (beats[:-1] + beats[1:]) // 2
    ratio = float(np.mean([o[max(0, b - 2):b + 3].max() for b in beats])) / (float(np.mean([o[max(0, m - 2):m + 3].max() for m in mids])) + 1e-9)
    info = 'bpm %.1f pulse %.3f on/off %.2f' % (60 * fps / P, pulse, ratio)
    if pulse < 0.14 or ratio < 1.4: return url, None, info
    return url, {'bpm': round(60 * fps / P, 1), 'beats': [round(A + b / fps, 3) for b in beats]}, info
out = {}
with ThreadPoolExecutor(6) as ex:
    for url, g, info in ex.map(grid, urls):
        print(('KEEP ' if g else 'drop ') + info + ' ' + url.rsplit('/', 1)[-1][:40], flush=True)
        if g: out[url] = g
json.dump({'note': 'Beat grids made by scripts/mez-beats.py from the mezmur recordings (streamed, not stored). Automatic; not checked by ear.', 'grids': out}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('kept', len(out), 'of', len(urls))
