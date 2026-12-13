# Digital Zema teacher: roadmap

Long-term goal: a student photographs a Ge'ez liturgical page with milikit; the app recognises the text and the
notation, links each sign to its syllable, plays an authentic chant for it and highlights the words as they are sung.

Ground rules for every phase:
- No guessed melodies, words, signs, modes or pronunciations. Empty stays empty and is shown as "not entered".
- Three kinds of audio are always kept apart and labelled: **reference recordings** (real performers, attributed,
  with permission), **synthetic approximations** (machine-made, unverified), **validated generated chants**
  (machine-made and checked by a qualified Zema teacher).
- A qualified Zema teacher (verified priest, or the admin) verifies; the database enforces it.
- Recordings need a named performer, attribution and permission. AI-training permission is separate, explicit and off
  by default.
- Free and open-source tools; no paid service without the owner's approval.

| Phase | What | Status |
|---|---|---|
| 1 | Milikit database | **Built (v139).** `supabase/update-25-milikit.sql`: table `milikit` (ID, sign, names, mode, source manuscript, source phrase, syllables, ornamentation, acceptable variations, reference, teacher verification). Zema → Understand → 🔣 Milikit library. Seeded with G269, G200, G186, G88, G11, G60, G86, G17, unverified. **v140:** `supabase/update-26-milikit-paper.sql` fills, from the paper's printed pp. 66–70, the sign as printed, the transliterated name, page/example and what the paper says about each; marked "checked against the reference". Mode, source phrase, syllables, ornament and variations stay empty: the paper does not give them for these signs. |
| 2 | Audio analysis | **Foundation built (v139).** Teachers upload several reference recordings per milikit (`milikit_recordings`: audio, span, performer, school, attribution, permission, AI-training flag, analysis, verification). On upload the app stores a quick in-app pitch line; `scripts/analyse-milikit.py` (librosa pYIN) then stores f0, pitch contour in semitones, steady-pitch stretches with durations, pitch changes, onsets and a pulse estimate (flagged as possibly meaningless for free-rhythm chant). Each recording is kept on its own; nothing is averaged into a "correct" melody. |
| 3 | Learning interface | Partly: browse and search, listen, slow down without changing pitch (0.5×, 0.75×), repeat the milikit span. Still to do: record yourself and compare with a **verified** reference (the app's existing sing-back scoring can be reused once verified recordings exist). |
| 4 | Manuscript recognition | Not started. Next: survey Ge'ez OCR (Transkribus public models, open-source Ethiopic OCR research) and test on a few pages the owner has the right to use. Interlinear milikit are small and dense; expect manual correction to be the main tool at first. Never fill in a symbol the recogniser is unsure of. |
| 5 | Chant generation | Not started, and not possible without data: needs many verified recordings per milikit, aligned to syllables, per school. Output would be labelled "synthetic approximation" until a teacher validates it. |

## Running the analysis

On your own computer (never in the browser; the service key bypasses row security):

```bash
pip install librosa soundfile
SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_KEY=<service role key> python3 scripts/analyse-milikit.py --pending
```

Try it on a local file first: `python3 scripts/analyse-milikit.py --file recording.m4a --t0 3.2 --t1 7.9`.
