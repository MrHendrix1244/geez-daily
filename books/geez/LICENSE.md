# Ge'ez Bible data

Ge'ez text from the Beta maṣāḥǝft project (Universität Hamburg), as packaged in the
`cpradmin/ethiopian-bible` dataset. Licence: Creative Commons Attribution-NonCommercial-ShareAlike 4.0
(https://creativecommons.org/licenses/by-nc-sa/4.0/). These files are shared under the same licence.

Changes made for Ge'ez Daily:
- one file per book, verses stored as `[number, Ge'ez, English]`; per-word transliteration dropped
  (the app transliterates on the fly);
- spacing around ፡ and ። normalised; the Tigrinya word ናብ in some book titles replaced with Ge'ez ኀበ;
- English: from the dataset where present (LXX, KJV, Charles); otherwise King James Version (public domain)
  inserted only for chapters whose verse count matches the Ge'ez chapter. Psalms use Septuagint numbering
  (Ge'ez Ps 22 = Hebrew/KJV Ps 23).
