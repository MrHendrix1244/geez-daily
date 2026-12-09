#!/usr/bin/env python3
# Usage: <python with torch, torchaudio, uroman> -I scripts/align-words.py <out.json> [part/parts, e.g. 0/2]
# Zema AI step 3a: finds where each Ge'ez word of the "Sing it back" lines is sung in its recording, with Meta's MMS
# forced aligner (Pratap et al. 2023, torchaudio MMS_FA, CC-BY-NC weights, used offline only; nothing of the model ships
# in the app). Words are romanised with uroman. Streams each recording once; audio is not kept.
# Output per clip key "<cat>-<chunk>:<index>": {score, lines:[[start, end] seconds from the start of the file],
# words:[[line, start, end, score]]}. Resumable. Pilot (60 clips): line boundaries fell on a breath pause 59% of the
# time when score >= 0.45, vs 20% for spreading words by length; low-score clips are no better than chance.
import json, sys, os, subprocess, numpy as np, torch, torchaudio, uroman as ur
OUT = sys.argv[1]; part, parts = (map(int, sys.argv[2].split('/')) if len(sys.argv) > 2 else (0, 1))
torch.set_num_threads(max(1, os.cpu_count() // parts))
B = torchaudio.pipelines.MMS_FA; model = B.get_model(); tok = B.get_tokenizer(); aligner = B.get_aligner(); U = ur.Uroman(); DICT = B.get_dict()
def norm(w): return ''.join(ch for ch in U.romanize_string(w).lower() if ch in DICT)
sing = json.load(open('data/zema/sing.json')); clips = []
for cat, name, base, groups in sing['cats']:
    W = json.load(open(f'data/zema/sing-{cat}.json')); d = json.load(open(f'data/zema/{cat}.json')); k = 0
    for g, mon, items in groups:
        for t, gg, i, f in items:
            it = d['groups'][gg][1][i]; clips.append((f"{cat}-{it[5][0]}:{it[5][1]}", d['base'] + it[1], W[k][1])); k += 1
clips = clips[part::parts]
done = {}
if os.path.exists(OUT): done = json.load(open(OUT))
n = 0
for key, url, lines in clips:
    if key in done: continue
    try:
        raw = subprocess.run(['bash', '-c', 'curl -sfL -m 180 "$1" | ffmpeg -v error -i pipe:0 -t 300 -ac 1 -ar 16000 -f f32le pipe:1', '_', url], capture_output=True, timeout=400).stdout
        wav = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).copy())[None]
        if wav.shape[1] < 16000: done[key] = {'skip': 'audio'}; continue
        words, lineof = [], []
        for li, l in enumerate(lines):
            for w in l.replace('፡', ' ').replace('።', ' ').replace('፤', ' ').replace('፣', ' ').replace('፥', ' ').replace('፦', ' ').split():
                x = norm(w)
                if x: words.append(x); lineof.append(li)
        if not words: done[key] = {'skip': 'no words'}; continue
        with torch.inference_mode(): em, _ = model(wav)
        spans = aligner(em[0], tok(words)); fps = wav.shape[1] / 16000 / em.shape[1]
        W2, st, en = [], [None] * len(lines), [None] * len(lines)
        for sp, li in zip(spans, lineof):
            a, b, s = sp[0].start * fps, sp[-1].end * fps, float(np.mean([q.score for q in sp]))
            W2.append([li, round(a, 2), round(b, 2), round(s, 3)])
            st[li] = a if st[li] is None else st[li]; en[li] = b
        done[key] = {'score': round(float(np.mean([w[3] for w in W2])), 3), 'lines': [[round(a, 2) if a is not None else None, round(b, 2) if b is not None else None] for a, b in zip(st, en)], 'words': W2}
    except Exception as e:
        done[key] = {'skip': 'error: ' + str(e)[:100]}
    n += 1
    if n % 5 == 0:
        json.dump(done, open(OUT + '.tmp', 'w')); os.replace(OUT + '.tmp', OUT); print(n, flush=True)
json.dump(done, open(OUT + '.tmp', 'w')); os.replace(OUT + '.tmp', OUT); print('done', len(done), flush=True)
