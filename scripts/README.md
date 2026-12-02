# Build scripts

These rebuild the data files the app ships. None of them copy audio into the repo.

| Script | Builds | Input |
|---|---|---|
| `zcat.py <dir>` | Catalogue of zema clips: titles and source URLs from ethiopianorthodox.org pages | Saved copies of the five pages listed at the top of the script |
| `zcontour.js <js/zema.js> <catalog.json> <out.json> <cats> [limit]` | Melody lines (pitch contours) | Streams each clip once, decodes it with `ffmpeg` in memory and runs the app's own pitch detector, so the stored line matches what the app measures on a student's voice. Needs `ffmpeg` |
| `zbuild.py <work dir> <data/zema>` | `data/zema/index.json`, `<cat>.json`, `<cat>-<n>.json` | Output of the two scripts above |
| `pack_en.py <raw> <out> <manifest>` | English library books in `books/` | Public-domain texts |
| `pack_geez.py <src> <out>` | Ge'ez Bible books with KJV parallel text | Ge'ez Bible (CC BY-NC-SA) and KJV |
| `collect-videos.mjs` | Video feed rows in Supabase | Runs in GitHub Actions every 6 hours |

## Zema data rules

- Audio stays on ethiopianorthodox.org. The app streams it from there and stores only titles, the source address and derived melody lines.
- Their site's terms forbid copying. Until they reply to the permission request (`docs/permission-email.md`), do not add their audio files to this repo or any other host.
- Contour format: one character per 0.05 s. `!` = no pitch; `#` + 2 characters = an absolute value (base 90, MIDI × 10); any other character = a change of −43…43 from the previous value. `dec()` in `js/zema-known.js` reads it.
