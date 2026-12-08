# Singing assessment: what the app does now, and the path to note-level feedback

## Status (v101, 8 December 2026)

| # | Step | Status | Result |
|---|---|---|---|
| 1 | Notes of the reference + note-by-note comparison | **Done** (rule-based, `notesOf`/`noteCompare` in js/zema.js) | Unit tests: finds the 12 notes of a test melody; a note sung 70 cents flat is the top issue, named by number; the same tune in another key has every note within 50 cents. Feedback: "Note 3 (at 2.2 s): 50 cents flat … ▶ Hear note 3". Basic Pitch was not used: it is not trained on chant, needs a ~20 MB model in the app, and the rule-based method runs on the same pitch line the app already measures. |
| 2 | Scale (pitch set) | **Done, per recording** (`scaleOf`): wrong note vs out of tune | Mode study on 5,611 recordings labelled by their own titles (`scripts/mode-scales.py`, `data/zema/modes.json`): all three modes come out as similar five-pitch sets (≈ 0, 200, 450, 700, 930 cents above the most-used pitch). Pitch content alone separates them on 58% of recordings (chance 33%): Ezil 82%, Ge'ez 54%, Araray 37%. Too weak to judge "off the mode's scale" per mode, so each recording's own scale is used instead. This is weaker separation than Muluneh et al. report; their tonic estimate, data and classifier differ, so the two are not directly comparable. |
| 3 | Vocal separation for mezmur references | **Running** (Demucs htdemucs, `scripts/sep-vocals.sh`) | See PROGRESS for the comparison once all 145 are done. |
| 5 | Better pitch reading of the student | **Done** (v103, pYIN) | See the Student's pitch row below; end-to-end in the browser: a synthetic voice on the right melody scores 93–98, monotone 12–28, another line's melody 16–48 (higher when the lines share a tune). |
| 4 | Teacher validation | **Tools ready; needs teachers** | Sing screen → 💾 Keep → Studio → send to a priest (consent tick) → the priest rates 1–5 blind and now also marks which quarters of the line had wrong notes → Admin → "Checking the app's feedback" shows score agreement and note-location agreement (vs a 50% coin flip). |

Goal: the student listens to a recording, sings it back, and the app says which notes were wrong and how to fix them, reliably enough for EOTC zema and mezmur.

## What runs today (js/zema.js `melodyMatch`, `detailed`, `observe`, `tip`)

| Step | Method | Limit |
|---|---|---|
| Student's pitch | pYIN (probabilistic YIN + Viterbi path, Mauch & Dixon 2014) on the finished recording, 20 frames/s; plain YIN only for the live meter. Vocadito test (held-out tracks 21–40): frames within 50 cents 86.4% → 91.8% clean, 81.5% → 89.9% with room noise 10 dB below the voice (`scripts/pitch-bench.mjs`) | One voice only; voicing false alarms rose 11% → 15% (breaths and room sound read as voice) |
| Recording's pitch | Pre-computed offline: YIN for solo chant (`zcontour.js`), predominant-melody tracking for choirs with drums or organ (`zmelody.js`, sub-harmonic summation) | Choirs: octave often unclear, folded to one octave |
| Alignment | Dynamic time warping (DTW) after removing the key difference | Finds the best match, so a wrong but similar shape can still score |
| Score /100 | Melody (pitch error along the path) weighted with rhythm (local durations after removing overall tempo); reduced if under 60% of the line was sung | **Not yet checked against teachers' marks** |
| Feedback | Which quarter of the line was high or low and by how many semitones, with "hear this part"; key; rhythm; ornaments; tempo | Quarters, not notes |

## What "which note was wrong" needs

1. **The notes of the reference.** Today the reference is a continuous pitch line. Zema is melismatic (one syllable over many notes) and ornamented, so notes have to be segmented from the line: stable regions vs glides. Options: rule-based segmentation (steady pitch ≥ 120 ms within ±0.5 semitone), or a transcription model such as Basic Pitch [5]. Either must be checked by hand on a sample of zema, because none was trained on it.
2. **The scale (pitch set) of each mode.** Muluneh, Peng and Su [6] estimated pitch sets for Ge'ez, Ezil and Araray from recordings (GMM fitting on pitch histograms) and found the modes separable from pitch distributions alone. With those sets, a sung note can be judged as "on a pitch of the mode" or "between pitches", which is closer to how a teacher hears it than distance from one recording.
3. **Note-by-note comparison.** After DTW, compare each reference note with the student's notes aligned to it: pitch error in cents, missing notes, extra notes, held too short or too long. Then feedback reads like: "Note 4 (on 'ሃሌ') was 70 cents flat; you skipped the turn after it."
4. **Cleaner references for mezmur.** Accompaniment confuses pitch tracking. Separating the vocal stem first (Demucs [7]) before tracking would improve references. This runs offline in the build scripts, not on the phone, and needs no paid service.
5. **Better pitch tracking for the student.** CREPE [4] is more accurate than YIN in noise (over 90% raw pitch accuracy at a 10-cent threshold on its test sets). A small CREPE model can run in the browser, but it is several MB, so it would be optional.

## The step that decides whether it is trustworthy: validation

Published singing-assessment systems are judged by how well they agree with human experts [1][2][3]. Reference-free methods built on pitch-interval accuracy reached about 83.5% agreement in a good/poor classification [2]. For EOTC chant there is no such study. Before calling the score accurate:

- Collect about 30–50 takes per category, sung by students of different levels, **with explicit consent for this use** (see CONTENT_GUIDELINES: student recordings are not used for training or research without it).
- Have 2–3 merigetas or trained teachers rate each take (0–100 and "which notes were wrong").
- Measure agreement: correlation between app score and the teachers' average, and how often the app flags the same notes. Tune the weights only on part of the data; report results on the rest.
- Publish the result in the app (e.g. "matches teachers within 10 points on 8 of 10 takes"). Until then the score stays labelled as an estimate, as it is now.

## Order of work (no paid services needed)

| # | Step | Size | Depends on |
|---|---|---|---|
| 1 | Note segmentation of references + note-level comparison and feedback ("note 4 flat, 70 cents") | Medium | — |
| 2 | Mode pitch sets from the app's own recordings (method of [6]); "off the mode's scale" feedback | Medium | 1 |
| 3 | Vocal separation (Demucs) for mezmur references, offline | Medium; needs a machine with enough RAM, free | — |
| 4 | Teacher-rating study with consent; calibrate and publish agreement | Large; needs teachers | 1 |
| 5 | Optional CREPE tracker in the browser | Medium | 4 to show it helps |

## References

1. Nakano T., Goto M., Hiraga Y. (2006). An automatic singing skill evaluation method for unknown melodies using pitch interval accuracy and vibrato features. Interspeech 2006. https://www.isca-archive.org/interspeech_2006/nakano06_interspeech.html
2. Gupta C., Li H., Wang Y. (2018). Automatic evaluation of singing quality without a reference. APSIPA ASC 2018. https://smcnus.comp.nus.edu.sg/archive/pdf/2017-2018/2018_APSIPA2018_automatic-evaluation-singing.pdf
3. Gupta C. et al. (2019). Automatic leaderboard: evaluation of singing quality without a standard reference. IEEE/ACM TASLP. https://smcnus.comp.nus.edu.sg/archive/pdf/2019-2021/2019_Chitra_TASLP_08871113.pdf
4. Kim J. W., Salamon J., Li P., Bello J. P. (2018). CREPE: A convolutional representation for pitch estimation. ICASSP 2018. https://doi.org/10.1109/ICASSP.2018.8461329
5. Bittner R. M. et al. (2022). A lightweight instrument-agnostic model for polyphonic note transcription and multipitch estimation. ICASSP 2022. https://arxiv.org/abs/2203.09893
6. Muluneh M. A., Peng Y.-T., Su L. (2024). Computational analysis of Yaredawi YeZema Silt in Ethiopian Orthodox Tewahedo Church chants. arXiv:2412.18788. https://arxiv.org/abs/2412.18788 (and the Zema dataset paper, arXiv:2412.18784, https://arxiv.org/abs/2412.18784)
7. Défossez A. et al. Demucs (Hybrid Transformer Demucs, v4), music source separation. https://github.com/adefossez/demucs
