# Builds the evaluation set: reference lines cut from real recordings + simulated student takes.
import sys, json, subprocess, random, os
sys.path.insert(0, '.')
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zz import *
from det import chant_start
random.seed(7)
S = json.load(open('sample.json')); idx = {}
for cat in set(c for c, _, _ in S):
    for it in items(cat): idx[(cat, it['title'])] = it
os.makedirs('set', exist_ok=True)
def ff(args):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args)
    return r.returncode == 0
RAW = lambda i: ['-f', 'f32le', '-ar', '16000', '-ac', '1', '-i', f'wav/{i}.f32']
lines = []
for i, (cat, t, u) in enumerate(S):
    it = idx[(cat, t)]; o = it['o']; st = chant_start(it['c'])[0] / 20
    ph = [(max(a, st), min(b, a + 14)) for a, b in it['ph'] if b > st + 3 and o + b < 59.5][:2]
    for a, b in ph:
        if b - a < 3: continue
        lines.append(dict(id=f'{i}_{len(lines)}', i=i, cat=cat, t0=o + a, t1=o + b))
print(len(lines), 'lines')
json.dump(lines, open('set/lines.json', 'w'))
def cut(L, out, extra=[]):
    ff(['-ss', str(L['t0']), '-to', str(L['t1'])] + RAW(L['i']) + extra + ['-ar', '22050', out])
PAD = 'adelay=800:all=1,apad=pad_dur=1'
PHONE = 'highpass=f=150,lowpass=f=4000'
for k, L in enumerate(lines):
    d = f"set/{L['id']}"; os.makedirs(d, exist_ok=True)
    cut(L, f'{d}/ref.wav')
    rb = lambda p, tm=1: f'rubberband=pitch={2 ** (p / 12):.5f}:tempo={tm}'
    V = {'P_trans+3': [rb(3)], 'P_trans-10': [rb(-10)], 'P_trans+7': [rb(7)], 'P_slow0.8': [rb(0, 0.8)], 'P_fast1.25': [rb(0, 1.25)],
         'P_mix': [rb(5, 1.15)]}
    for name, fl in V.items(): cut(L, f'{d}/{name}.wav', ['-af', ','.join(fl + [PAD])])
    # noisy phone version of +4 (noise added after)
    cut(L, f'{d}/_tmp.wav', ['-af', ','.join([rb(4), PAD, PHONE])])
    ff(['-i', f'{d}/_tmp.wav', '-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.02:r=22050', '-filter_complex', '[0][1]amix=inputs=2:duration=first:normalize=0', '-c:a', 'libopus', '-b:a', '16k', f'{d}/_n.ogg'])
    ff(['-i', f'{d}/_n.ogg', '-ar', '22050', f'{d}/P_noisy.wav'])
    for f in ('_tmp.wav', '_n.ogg'):
        if os.path.exists(f'{d}/{f}'): os.remove(f'{d}/{f}')
    # partly wrong: second half 2 semitones sharp (first half unchanged), both transposed +3
    h = (L['t1'] - L['t0']) / 2
    ff(RAW(L['i']) + ['-filter_complex', f"[0]atrim={L['t0']}:{L['t0'] + h},asetpts=N/SR/TB,{rb(3)}[a];[0]atrim={L['t0'] + h}:{L['t1']},asetpts=N/SR/TB,{rb(5)}[b];[a][b]concat=n=2:v=0:a=1,{PAD}", '-ar', '22050', f'{d}/W_half2st.wav'])
    # wrong: a different line from another recording, roughly same length
    other = random.choice([x for x in lines if x['i'] != L['i']] or lines)
    ff(['-ss', str(other['t0']), '-t', str(min(L['t1'] - L['t0'], other['t1'] - other['t0']))] + RAW(other['i']) + [ '-af', PAD, '-ar', '22050', f'{d}/N_other.wav'])
    # wrong: same audio reversed (same notes, wrong order)
    cut(L, f'{d}/N_reversed.wav', ['-af', 'areverse,' + PAD])
    # wrong: one held note (monotone) of the same length
    ff(['-f', 'lavfi', '-i', f"sine=frequency=196:duration={L['t1'] - L['t0']}:sample_rate=22050", '-af', 'volume=0.3,' + PAD, f'{d}/N_monotone.wav'])
    if k % 10 == 0: print(k, end=' ', flush=True)
print('done')
