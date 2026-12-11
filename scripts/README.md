# Build scripts

These rebuild the data files the app ships. None of them copy audio into the repo.

| Script | Builds | Input |
|---|---|---|
| `zcat.py <dir>` | Catalogue of zema clips: titles and source URLs from ethiopianorthodox.org pages | Saved copies of the five pages listed at the top of the script |
| `zcontour.js <js/zema.js> <catalog.json> <out.json> <cats> [limit]` | Melody lines (pitch contours) | Streams each clip once, decodes it with `ffmpeg` in memory and runs the app's own pitch detector, so the stored line matches what the app measures on a student's voice. Needs `ffmpeg` |
| `zrepitch.mjs <in.json> <out.json>` + `zrepitch-apply.py <data/zema> <out.json>...` | Re-reads Known-zema reference lines with the app's current pitch tracker (pYIN) so references are measured like a student's take; keeps each item's clock and length, so phrase and word timings stay. Resumable. Streams each clip once; audio is not kept. |
| `align-words.py <out.json> [part/parts]` | Forced alignment (MMS_FA + uroman) of Known-zema words to the recording: line and word start/end times with a confidence score per clip. Resumable. Streams each clip once; audio is not kept. Research only, not used by the app: on 105 chants with known line-per-phrase answers it put 70.9% of words on the right line vs 77.9% for the app's syllable spread; line starts were off by a median 0 s but an IQR of -2.6..+6.4 s (sung chant is not speech). |
| `aq-beats.py <out.json>` | Beat grids for the aquaquam tap-along (data/zema/aq-beats.json). Streams 30–75 s of labelled aquaquam clips, finds onsets (spectral flux), the tempo (autocorrelation, prior near 90 BPM) and beats (dynamic-programming beat tracking, Ellis 2007). Keeps clips with a clear pulse, 3 per stage. Audio is not kept. Grids are automatic and unchecked by ear. |
| `train-rater.py <geez-ai-training.json> [data/ai/rater.json]` | Zema AI step 2: learns priests' blind ratings (Teach the AI → Training data → Download) from the app's measurements. Cross-validated by student; writes the rater only if it beats the current score on held-out takes. Needs numpy. |
| `zmelody.js <catalog.json> <out.json>` | Melody lines for recordings with accompaniment (Mezmur): predominant-melody tracking (sub-harmonic summation), lines every 6–12 s | Streams each recording once through `ffmpeg`, keeps only the line |
| `mezbuild.py <catalog.json> <zmelody out> <data/zema>` | `data/zema/mezmur*.json` and the Mezmur entry in `index.json` | Catalogue of the Mezmure Tewahedo page (titles as printed there; where title and file name differ, both) |
| `zbuild.py <work dir> <data/zema>` | `data/zema/index.json`, `<cat>.json`, `<cat>-<n>.json` | Output of the two scripts above |
| `pack_en.py <raw> <out> <manifest>` | English library books in `books/` | Public-domain texts |
| `pack_geez.py <src> <out>` | Ge'ez Bible books with KJV parallel text | Ge'ez Bible (CC BY-NC-SA) and KJV |
| `collect-videos.mjs` | Video feed rows in Supabase | Runs in GitHub Actions every 6 hours |
| `build-zema-words.py` | Words for Aquaquam (Mahlete Tsige, awdemehret.org) and Kidan (Tselote Kidan, abbaselama.org) recordings, found from each title's opening words → `data/zema/aquaquam-words.json`, `kidan-words.json`. Source pages are downloaded by hand to a folder; only matched lines are kept. Also Tsige years 2–5, and Deggwa, Aquaquam for feasts, Zimare, Mewaseat, Meeraf, Mezmur aquaquam and Wereb against the feast Mahlet and Melka books of awdemehret.org (folder `feast/<bid>.txt`), with stricter rules (3+ opening words, near-exact). Se'atat is not written (source text too broken). |
| `zbuild2.py` | More Known-zema categories from the rest of ethiopianorthodox.org (Tsige years 2–5, Wereb, Kidase, Deggwa, Aquaquam for feasts, Meeraf, Zimare, …) from a crawl catalog and zcontour results. Each recording goes into one category only. Audio is not copied. |
| `zsearch.py` | Search index for the Zema tab (`data/zema/search.json`): every recording's title, group and first words; `search-words.json`: full words of chants whose words are longer than 90 characters (loaded on first search); `calendar.json`: groups named for a church-year date. |
| `build-ss-mezmur.py <dir>` | `data/mezmur-ss.json`: index (opening words, category, audio id) of the awdemehret.org Sunday-school mezmur book. Words are not copied; the app loads them from the site. Wereb left out. |
| `build-web-mezmur.py <dir>` | `data/mezmur-web.json`: mezmurs with their words from eotc-gssu.org (posts API), stmaryeotc.org (pages API) two stmaryutah-eotc.org PDFs (`pdftotext -layout`) and awdemehret.org (the book's mezmurs with audio; words from each mezmur page). Only mezmurs with audio are kept. Words stored with a link back; audio and video stream from the sites. Skips wereb, items without words, items that don't play in the app, and PDFs in the old Power Ge'ez font encoding. |
| `build-webmez.py <zmelody out>` | Sing-back scoring for those mezmurs: `data/zema/webmez.json`, `webmez-<n>.json` (melody lines from `zmelody.js` on each mp3), `webmez-words.json`, and each item's place in `data/mezmur-web.json`. Run after `build-web-mezmur.py`. Drops items without a melody line, so every listed mezmur can be scored. Not in `index.json` (reached from the Mezmur tab only). |
| `build-zema-sing.py` | `data/zema/sing.json` + `sing-<cat>.json`: the Known-zema lines that have words (1,976), grouped by collection and feast month, for the Zema tab's main "Sing it back" list. Run after the words builders. |
| `pitch-bench.mjs <vocadito dir> [noise dB] [tracks]` | Accuracy of the app's pitch code (YIN and pYIN, read from `js/zema.js`) on Vocadito (zenodo.org/records/5578807, CC BY 4.0): voicing recall/false alarm, pitch within 50 cents, chroma, overall. |
| `sep-vocals.sh <catalog> <work dir> <python>` | Separates the voices from the accompaniment (Demucs, free, CPU, ~1 min per song) so `zmelody.js` can take mezmur melody lines from the voices only. Offline; nothing is published but the derived lines. |
| `mode-scales.py` | Pitch sets of the Ge'ez, Ezil and Araray modes from recordings labelled by their own titles, and a check of how well pitch content alone separates them → `data/zema/modes.json`. |

## Zema data rules

- Audio stays on ethiopianorthodox.org. The app streams it from there and stores only titles, the source address and derived melody lines.
- Their site's terms forbid copying. Until they reply to the permission request (`docs/permission-email.md`), do not add their audio files to this repo or any other host.
- Contour format: one character per 0.05 s. `!` = no pitch; `#` + 2 characters = an absolute value (base 90, MIDI × 10); any other character = a change of −43…43 from the previous value. `dec()` in `js/zema-known.js` reads it.
