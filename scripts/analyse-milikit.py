#!/usr/bin/env python3
"""Pitch and timing analysis of milikit reference recordings (Phase 2), with librosa (ISC licence).

Measures what is in the recording; it does not judge it. Natural variation between performers is kept: every
recording is analysed on its own and nothing is averaged into a "correct" melody.

Output (stored in milikit_recordings.analysis):
  engine        "librosa <version> pyin"
  hop_s         seconds between frames
  f0_hz         fundamental frequency per frame, null where unvoiced (pYIN)
  voiced_prob   pYIN voicing probability per frame (0..1, 2 decimals)
  ref_hz        median voiced f0 (the performer's own reference pitch)
  contour_st    f0 in semitones relative to ref_hz, null where unvoiced (1 decimal)
  notes         [{t, d, st}]: stretches of steady pitch (start s, duration s, semitones vs ref_hz); a simple
                segmentation, not a transcription: glides and ornaments are split or left out, see "changes"
  changes       [{t, from, to}]: moments where the steady pitch moves by >= 0.75 semitone
  onsets_s      onset times (librosa onset detection)
  tempo         {bpm, note}: librosa's beat-tracking estimate. Chant is often free in rhythm, so this may not
                describe the performance; it is stored with that warning, never shown as a fact about the chant.
  span          [t0, t1] analysed (the milikit's place in the recording, or the whole file)
  duration_s, voiced_ratio

Usage:
  Local file (prints JSON):  python3 scripts/analyse-milikit.py --file sample.mp3 [--t0 3.2 --t1 7.9]
  Pending recordings in the database (run on your own computer, never in the browser):
      SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_KEY=<service role key> \
      python3 scripts/analyse-milikit.py --pending [--limit 20]
    The service role key bypasses row security: keep it in your own environment only. Never commit it, never put it
    in the app, never paste it into a chat.
Requires: pip install librosa soundfile (and ffmpeg for m4a/mp3 if your audio backend needs it).
"""
import argparse, json, os, sys, tempfile, urllib.parse, urllib.request

import numpy as np
import librosa

SR, HOP = 16000, 320            # 20 ms frames
FMIN, FMAX = 65.0, 800.0        # men's and women's chanting voices


def analyse(path, t0=None, t1=None):
    offset = float(t0 or 0)
    dur = (float(t1) - offset) if t1 else None
    y, sr = librosa.load(path, sr=SR, mono=True, offset=offset, duration=dur)
    if len(y) < SR * 0.3:
        raise ValueError("audio shorter than 0.3 s")
    f0, voiced, prob = librosa.pyin(y, fmin=FMIN, fmax=FMAX, sr=sr, frame_length=1024, hop_length=HOP)
    hop_s = HOP / sr
    v = ~np.isnan(f0)
    if v.sum() < 10:
        raise ValueError("no clear pitch found")
    ref = float(np.median(f0[v]))
    st = np.where(v, 12 * np.log2(np.where(v, f0, ref) / ref), np.nan)

    # steady-pitch stretches: median-smoothed semitones, split where the pitch moves >= 0.75 st or voicing stops
    notes, changes, cur = [], [], None
    sm = st.copy()
    for i in range(len(st)):
        w = st[max(0, i - 2):i + 3]
        w = w[~np.isnan(w)]
        sm[i] = np.median(w) if len(w) and not np.isnan(st[i]) else np.nan
    for i, x in enumerate(sm):
        if np.isnan(x):
            if cur: notes.append(cur); cur = None
            continue
        if cur and abs(x - cur["m"]) < 0.75:
            cur["n"] += 1; cur["s"] += x; cur["m"] = cur["s"] / cur["n"]
        else:
            if cur:
                notes.append(cur); changes.append({"t": round(offset + i * hop_s, 2), "from": round(cur["m"], 1), "to": round(float(x), 1)})
            cur = {"i": i, "n": 1, "s": float(x), "m": float(x)}
    if cur: notes.append(cur)
    notes = [{"t": round(offset + n["i"] * hop_s, 2), "d": round(n["n"] * hop_s, 2), "st": round(n["m"], 1)} for n in notes if n["n"] * hop_s >= 0.08]

    onsets = librosa.onset.onset_detect(y=y, sr=sr, hop_length=HOP, units="time")
    bpm = float(np.atleast_1d(librosa.beat.beat_track(y=y, sr=sr, hop_length=HOP)[0])[0]) if len(y) > sr * 3 else None
    r = lambda a, k: [None if np.isnan(x) else round(float(x), k) for x in a]
    return {
        "engine": f"librosa {librosa.__version__} pyin", "hop_s": hop_s, "span": [round(offset, 2), round(offset + len(y) / sr, 2)],
        "duration_s": round(len(y) / sr, 2), "voiced_ratio": round(float(v.mean()), 2), "ref_hz": round(ref, 1),
        "f0_hz": r(f0, 1), "voiced_prob": [round(float(p), 2) for p in prob], "contour_st": r(st, 1),
        "notes": notes, "changes": changes, "onsets_s": [round(offset + float(t), 2) for t in onsets],
        "tempo": {"bpm": round(bpm, 1) if bpm else None, "note": "beat-tracking estimate; chant is often free in rhythm, so this may not apply"},
    }


def api(base, key, path, method="GET", body=None):
    req = urllib.request.Request(base + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"apikey": key, "Authorization": "Bearer " + key, "Content-Type": "application/json", "Prefer": "return=minimal"})
    with urllib.request.urlopen(req, timeout=60) as r:
        t = r.read()
        return json.loads(t) if t else None


def audio_url(base, key, audio):
    if audio.startswith("sbm:"):
        p = urllib.parse.quote(audio[4:])
        s = api(base, key, f"/storage/v1/object/sign/media/{p}", "POST", {"expiresIn": 600})
        return base + "/storage/v1" + s["signedURL"]
    if audio.startswith("https://"):
        return audio
    raise ValueError("unsupported audio address")


def pending(limit):
    base, key = os.environ.get("SUPABASE_URL", "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY", "")
    if not base or not key:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_KEY in your own environment (see the top of this file).")
    rows = api(base, key, f"/rest/v1/milikit_recordings?select=id,audio,t0,t1&analysis_status=in.(pending,browser)&limit={int(limit)}")
    print(f"{len(rows)} recordings to analyse", file=sys.stderr)
    for row in rows:
        try:
            with tempfile.TemporaryDirectory() as d:
                f = os.path.join(d, "a")
                urllib.request.urlretrieve(audio_url(base, key, row["audio"]), f)
                a = analyse(f, row.get("t0"), row.get("t1"))
            api(base, key, f"/rest/v1/milikit_recordings?id=eq.{row['id']}", "PATCH", {"analysis": a, "analysis_status": "librosa"})
            print("ok", row["id"], f"{len(a['notes'])} steady stretches", file=sys.stderr)
        except Exception as e:   # one bad file must not stop the rest
            api(base, key, f"/rest/v1/milikit_recordings?id=eq.{row['id']}", "PATCH", {"analysis_status": "failed", "analysis": {"error": str(e)[:300]}})
            print("failed", row["id"], e, file=sys.stderr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--file"); ap.add_argument("--t0", type=float); ap.add_argument("--t1", type=float)
    ap.add_argument("--pending", action="store_true"); ap.add_argument("--limit", type=int, default=20)
    a = ap.parse_args()
    if a.file:
        json.dump(analyse(a.file, a.t0, a.t1), sys.stdout, ensure_ascii=False)
    elif a.pending:
        pending(a.limit)
    else:
        ap.print_help()
