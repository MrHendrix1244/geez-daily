# Singing-score evaluation bench

Checks the app's singing score (`detailed()` / `melodyMatch()` in `js/zema.js`) on real chant lines. It runs locally only.
Audio is streamed from ethiopianorthodox.org into a scratch folder for the test and is **never committed or published**.
Delete the working folder afterwards.

Run it in an empty working folder outside the repository (it creates `wav/`, `set/` and caches there):

```
python3 -I <repo>/scripts/zeval/pick.py          # 50 recordings across the five chant collections (fixed seed)
bash <repo>/scripts/zeval/dl.sh                   # first 60 s of each, decoded with ffmpeg (needs network)
python3 -I <repo>/scripts/zeval/gen.py            # ~100 reference lines + 12 simulated takes each (needs ffmpeg with rubberband)
node <repo>/scripts/zeval/evalz.js <repo>/js/zema.js
```

Simulated takes per line: transposed +3, +7 and −10 semitones; 20 % slower; 25 % faster; +5 semitones and 15 % slower;
+4 semitones through a phone-like band-pass with pink noise and 16 kbit/s Opus; second half 2 semitones sharp (W);
a different line from another recording, the line reversed, and one held note (N). Takes have 0.8 s of silence before
and 1 s after, like a real recording. The reference is built the way the app builds it (20 ms frames, 0.05 s grid,
octave fix); takes use 1/60 s frames like the live microphone.

Results (December 2026, 98 lines):

| | old scorer (v68) | melody match (v69) |
|---|---|---|
| correct takes, mean | 62–72 | 82–88 |
| second half 2 st off, mean | 55 | 61 |
| wrong melody / reversed / monotone, mean | 27–34 | 34–37 |
| AUC correct vs wrong | 0.985 | 0.997 |
| correct ≥ 60 / wrong < 60 | 73 % / 99 % | 99 % / 100 % |

Limits: the takes are transformed recordings of the same singer, not students. Real students differ in voice,
pronunciation and mistakes, so these numbers show the scorer is consistent, not that it agrees with a priest.
That needs the priest-rating study (`js/validate.js`).
