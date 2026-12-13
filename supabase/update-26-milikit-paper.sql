-- Ge'ez Daily update 26: the eight starter milikit checked against the paper they were taken from.
-- Run after update-25. Safe to run more than once.
--
-- Source: Shelemay, Jeffery & Monson (1993), "Oral and written transmission in Ethiopian Christian chant",
-- Early Music History 12: 55–117, doi:10.1017/S0261127900000139. Read from the printed pages 66–70.
--
-- Only what the paper prints is filled in: the sign as printed beside each example (symbol), the paper's
-- transliterated name (names), where it appears (ref) and what the paper says about it (notes).
-- * Nothing a teacher has already typed is overwritten: each field is filled only while it is still empty, and the
--   reference only while it is still the "page not yet checked" placeholder.
-- * Every entry stays UNVERIFIED. The paper is a research source, not a teacher's check. The recordings it describes
--   (Berhanu Makonnen, 2–4 June 1975) are not in the app.
-- * Left empty on purpose: mode (the paper does not say what the "G" in the numbers means), source manuscript,
--   source phrase (not given for these eight), syllables, ornamentation, variations.
-- * The notes say the IDs come from the Bethlehem-school dictionary of 558 signs that the authors numbered (pp. 64–65);
--   another school's list may number them differently.

with paper(id, symbol, name, ref, notes) as (values
  ('G269', 'ጌሠት', 'gesεt', 'p. 68, Example 3; discussed pp. 68–69',
   'Paper: the sign Berhanu Makonnen actually sang in portion 1 (Däggwa, St John''s day, 1 Mäskäräm), although most manuscripts and the modern Däggwa (20D) write G200 there. Sign read from the printed scan.'),
  ('G200', 'ጌሠ', 'gesε', 'p. 68, Example 3; discussed pp. 68–69',
   'Paper: written in most manuscripts and the modern Däggwa (20D) for portion 1, but Berhanu Makonnen sang G269 in its place; the authors give similar source words as the reason the two are confused. Sign read from the printed scan.'),
  ('G186', 'ኀሀ', 'kah', 'p. 69, Example 4; discussed p. 69',
   'Paper: the first sign in portion 1; constant across its notational history except that MS 16A has G88 instead. Sign read from the printed scan; check the first letter (ኀ) against a teacher''s copy.'),
  ('G88', 'ፁ', 'z''u', 'p. 69, Example 4; discussed p. 69',
   'Paper: found in place of G186 in MS 16A only; its dictionary melody may match the modern performance as closely as G186''s. Sign read from the printed scan.'),
  ('G11', 'ለዝ', 'lεz', 'p. 70, Example 5; discussed p. 69',
   'Paper: used on the word zεhεllεwεkkε in portion 1 in every manuscript the authors studied; one modern service book has the melodically similar G60 instead. Sign read from the printed scan.'),
  ('G60', 'ቍ', 'qu', 'p. 70, Example 5; discussed p. 69',
   'Paper: substituted for G11 on zεhεllεwεkkε in one modern service book; the two melodies are similar. Sign read from the printed scan.'),
  ('G86', 'ቡር', 'bur', 'p. 70, Example 6; discussed p. 69',
   'Paper: on the word tεzkarəkε in portion 1, together with G17; the two have similar melodies, possibly intentional redundancy or two options for the singer. Sign read from the printed scan.'),
  ('G17', 'ለገ', 'lεgε', 'p. 70, Example 6; discussed p. 69',
   'Paper: on the word tεzkarəkε in portion 1, together with G86; the two have similar melodies. Sign read from the printed scan.')
)
update public.milikit m set
  symbol = case when m.symbol = '' then p.symbol else m.symbol end,
  names = case when m.names = '{}' then array[p.name] else m.names end,
  ref = case when m.ref like '%page not yet checked.' then
    'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ' || p.ref || '. Numbering: Bethlehem-school dictionary of 558 signs (pp. 64–65, 99). Melodies in the examples: Berhanu Makonnen, 3 June 1975.'
    else m.ref end,
  ref_checked = case when m.ref like '%page not yet checked.' then true else m.ref_checked end,
  notes = case when m.notes = '' then p.notes else m.notes end
from paper p
where m.id = p.id and m.status = 'unverified';   -- a teacher-verified entry is left as the teacher has it
