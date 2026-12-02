// Ethiopic spelling variants: letters that sound the same in modern reading are often spelled either way
// (ሀ/ሐ/ኀ/ኸ, ሰ/ሠ, አ/ዐ, ጸ/ፀ). For searching, fold each to one form, keeping the vowel order, and drop
// the word separator ፡ and sentence marks so "ሰላም፡" finds "ሠላም".
window.GEEZFOLD = (function(){
  const MAP = {0x1210:0x1200, 0x1280:0x1200, 0x12B8:0x1200, 0x1220:0x1230, 0x12D0:0x12A0, 0x1340:0x1338};
  // labialised forms (ኈ ኊ ኋ ኌ ኍ) behave like ኀ + vowel
  const EXTRA = {0x1288:0x1200, 0x128A:0x1201, 0x128B:0x1203, 0x128C:0x1204, 0x128D:0x1205};
  return function fold(s) {
    let out = "";
    for (const ch of String(s || "")) {
      const c = ch.codePointAt(0);
      if (c === 0x1361 || c === 0x1362 || c === 0x1363 || c === 0x1364) { out += " "; continue; }
      if (EXTRA[c]) { out += String.fromCodePoint(EXTRA[c]); continue; }
      const base = c - ((c - 0x1200) & 7), off = c - base;
      out += MAP[base] != null && off < 8 ? String.fromCodePoint(MAP[base] + off) : ch;
    }
    return out;
  };
})();
