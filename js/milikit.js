// Milikit (ምልክት) above the words, laid out like a zema book: each sign sits over the letter it belongs to, in two
// tiers: the small Ge'ez letter milikit just above the letter, the marks (U+1390-1399) above those.
// Positions: lines[].m = {"k": over word k (legacy: shown over its first letter), "k.c": over letter c of word k}.
// Words are split on spaces and ፡ (as the Sing screen does).
// Two layers:
//   - a priest's milikit, reviewed and published with the words (zema_texts), shown to everyone;
//   - your own copy from your book, saved only on this phone and labelled as such. The app never writes milikit itself.
var MLK = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const MARKS = [["᎐", "ይዘት"], ["᎑", "ደረት"], ["᎒", "ርክርክ"], ["᎓", "short ርክርክ"], ["᎔", "ድፋት"], ["᎕", "ቅናት"], ["᎖", "ጭረት"], ["᎗", "ሂደት"], ["᎘", "ደረት-ሂደት"], ["᎙", "ቁርጥ"]];
  const isMark = c => c >= "᎐" && c <= "᎙", LOK = /[ሀ-፿]/u;
  const mSplit = v => { const a = [...String(v || "")]; return {lt:a.filter(c => !isMark(c) && c !== " ").join(""), mk:a.filter(isMark).join("")}; };
  const words = g => String(g || "").split(/[\s፡]+/).filter(Boolean);
  const has = m => !!m && Object.keys(m).some(k => m[k]);
  // what sits over letter c of word k
  const at = (m, k, c) => ((c === 0 && m[k]) || "") + (m[k + "." + c] || "");
  function css() {
    if (document.getElementById("mlk-css")) return;
    const s = document.createElement("style"); s.id = "mlk-css";
    s.textContent = `.mlk{display:inline-flex;flex-direction:column;align-items:center;vertical-align:bottom;line-height:1.05}.mlk-a,.mlk-l{color:var(--red);font-size:.6em;font-weight:400;white-space:nowrap}.mlk-a{font-size:.7em}.mlk-b{line-height:1.25}
.mlk-pick{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;min-width:34px;min-height:44px;padding:0 3px;margin:1px;font:inherit;cursor:pointer;vertical-align:bottom}.mlk-pick[aria-pressed=true]{border-color:var(--red);box-shadow:0 0 0 2px var(--red)}`;
    document.head.appendChild(s);
  }
  function stack(ch, v) { const {lt, mk} = mSplit(v); return `<span class="mlk">${mk ? `<span class="mlk-a">${esc(mk)}</span>` : ""}${lt ? `<span class="mlk-l">${esc(lt)}</span>` : ""}<span class="mlk-b">${esc(ch)}</span></span>`; }
  // a line of words with its milikit above, read-only
  function line(g, m) {
    if (typeof document !== "undefined") css();
    m = m || {};
    return words(g).map((w, k) => { const ch = [...w]; return ch.some((_, c) => at(m, k, c)) ? `<span style="white-space:nowrap">${ch.map((x, c) => { const v = at(m, k, c); return v ? stack(x, v) : `<span class="mlk-b">${esc(x)}</span>`; }).join("")}</span>` : esc(w); }).join(" ");
  }
  // one word (the Sing screen draws word by word): the milikit of word k only
  function word(w, k, m) { const s = {}; Object.entries(m || {}).forEach(([p, v]) => { const r = /^(\d+)(\.\d+)?$/.exec(p); if (r && +r[1] === k) s["0" + (r[2] || "")] = v; }); return line(w, s); }
  // a line where every letter is a button (editors); attr(k, c) returns the button's data attributes
  function pickLine(g, m, sel, attr) {
    css(); m = m || {};
    return words(g).map((w, k) => `<span style="white-space:nowrap;display:inline-block;margin-right:10px">${[...w].map((x, c) => `<button class="mlk-pick gz" ${attr(k, c)} aria-pressed="${sel === k + "." + c}" aria-label="Letter ${esc(x)}">${at(m, k, c) ? stack(x, at(m, k, c)) : esc(x)}</button>`).join("")}</span>`).join("");
  }
  // the panel under the chosen letter: letter milikit (typed) and marks (buttons); attrs come from the caller
  function panel(g, m, pos, A) {
    const [k, c] = pos.split(".").map(Number), ch = [...(words(g)[k] || "")][c] || "", v = mSplit((m || {})[pos]);
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;padding:8px;border-radius:12px;background:var(--card);border:1px solid var(--line)">
      <label class="note" style="flex-basis:100%">Letter milikit over «<span class="gz" lang="gez">${esc(ch)}</span>», copied from your book (up to 4 Ge'ez letters)<input class="gz" lang="gez" dir="ltr" ${A.input} value="${esc(v.lt)}" maxlength="8" style="display:block;width:100%;font-size:20px;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label>
      <span class="note" style="flex-basis:100%;margin-top:4px">Marks above it (up to 2):</span>
      ${MARKS.map(([s, n]) => `<button ${A.mark(s)} title="${n}" aria-pressed="${v.mk.includes(s)}" style="min-width:52px;min-height:48px;border-radius:10px;border:1px solid ${v.mk.includes(s) ? "var(--red)" : "var(--line)"};background:var(--bg);color:var(--ink);cursor:pointer;line-height:1.1"><span class="gz" style="display:block;font-size:24px">${s}</span><span class="gz" style="font-size:11px">${n}</span></button>`).join("")}
      <button ${A.mark("")} style="min-height:48px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer">Clear</button></div>`;
  }
  // change one position: toggle a mark ("" clears all), or set the letters
  function setMark(m, pos, s) { const {lt, mk} = mSplit(m[pos]); if (!s) delete m[pos]; else { const nm = mk.includes(s) ? mk.replace(s, "") : (mk + s).slice(-2); m[pos] = lt + nm; if (!m[pos]) delete m[pos]; } return m; }
  function setLetters(m, pos, val) { const lt = [...String(val || "")].filter(c => LOK.test(c) && !isMark(c)).slice(0, 4).join(""), v = lt + mSplit(m[pos]).mk; if (v) m[pos] = v; else delete m[pos]; return m; }
  // keep only valid positions for these words
  function clean(g, m) {
    const W = words(g), out = {};
    Object.entries(m || {}).forEach(([p, v]) => { const r = /^(\d+)(?:\.(\d+))?$/.exec(p); if (!r || !v) return; const k = +r[1], w = W[k]; if (!w || (r[2] != null && +r[2] >= [...w].length)) return;
      if (![...v].every(c => isMark(c) || LOK.test(c))) return; const {lt, mk} = mSplit(v), o = [...lt].slice(0, 4).join("") + [...mk].slice(0, 2).join(""); if (o) out[p] = o; });
    return out;
  }

  // ---------- your own copy, on this phone: {chantKey: {lineText: m}} ----------
  const KEY = "geez-ml-mine";
  const norm = g => words(g).join(" ");
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch(e) { return {}; } };
  const mine = (key, g) => { const r = all()[key]; return (r && r[norm(g)]) || null; };
  function putMine(key, g, m) { const A = all(), r = A[key] || {}; m = clean(g, m); if (has(m)) r[norm(g)] = m; else delete r[norm(g)]; if (Object.keys(r).length) A[key] = r; else delete A[key]; try { localStorage.setItem(KEY, JSON.stringify(A)); } catch(e) {} }
  const anyMine = (key, lines) => lines.some(g => has(mine(key, g)));

  // a card of lines with your milikit, and the editor for it
  const E = {key:"", sel:null};
  let redraw = () => {};
  function card(key, lines, opts) {
    opts = opts || {}; const editing = E.key === key, L = lines.map(g => String(g || ""));
    const body = L.map((g, i) => !g.trim() ? `<div style="height:10px"></div>` : editing
      ? `<div style="padding:6px 0;border-top:1px solid var(--line)"><div class="gz" lang="gez" dir="ltr" style="font-size:20px">${pickLine(g, mine(key, g), E.sel && E.sel.i === i ? E.sel.p : "", (k, c) => `data-mlk="pick" data-i="${i}" data-p="${k}.${c}"`)}</div>${E.sel && E.sel.i === i ? panel(g, mine(key, g), E.sel.p, {input:`data-mlk-in="${i}"`, mark:s => `data-mlk="mark" data-i="${i}" data-v="${s}"`}) : ""}</div>`
      : `<div class="gz" lang="gez" dir="ltr" style="font-size:${opts.size || 19}px;line-height:${has(mine(key, g)) ? 1.3 : 1.6};margin:${has(mine(key, g)) ? "6px 0" : "0"}">${line(g, mine(key, g))}</div>`).join("");
    return body + foot(key, L);
  }
  function foot(key, L) {
    const editing = E.key === key, n = L.filter(g => has(mine(key, g))).length;
    return editing ? `<p class="note" style="margin:8px 0 0">Tap a letter, then type its letter milikit and/or pick its marks, exactly as your book has them. Saved on this phone only, as you go.</p><button class="btn" data-mlk="done" style="margin-top:8px;min-height:44px">Done</button>`
      : `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px">${n ? `<span class="note" style="flex:1">Milikit: your copy from your book, on this phone, not checked by a priest.</span>` : ""}<button class="btn ghost" data-mlk="edit" data-k="${esc(key)}" style="min-height:40px">✎ ${n ? "Edit my milikit" : "Add milikit from my book"}</button></div>`;
  }
  // the inside of one letter's button
  function cell(g, m, pos) { const [k, c] = pos.split(".").map(Number), ch = [...(words(g)[k] || "")][c] || "", v = at(m || {}, k, c); return v ? stack(ch, v) : esc(ch); }
  if (typeof document !== "undefined") {
    document.addEventListener("click", e => {
      const t = e.target.closest && e.target.closest("[data-mlk]"); if (!t) return; const d = t.dataset;
      if (d.mlk === "edit") { E.key = d.k; E.sel = null; }
      else if (d.mlk === "done") { E.key = ""; E.sel = null; }
      else if (d.mlk === "pick") { const s = {i:+d.i, p:d.p}; E.sel = E.sel && E.sel.i === s.i && E.sel.p === s.p ? null : s; }
      else if (d.mlk === "mark" && E.sel) { const g = E.lines[E.sel.i]; putMine(E.key, g, setMark(Object.assign({}, mine(E.key, g)), E.sel.p, d.v)); }
      else return;
      e.stopPropagation(); redraw();
    }, true);
    document.addEventListener("input", e => { const t = e.target; if (t.dataset.mlkIn == null || !E.sel) return; const g = E.lines[+t.dataset.mlkIn];
      putMine(E.key, g, setLetters(Object.assign({}, mine(E.key, g)), E.sel.p, t.value));
      const b = document.querySelector(`[data-mlk="pick"][data-i="${t.dataset.mlkIn}"][data-p="${E.sel.p}"]`); if (b) b.innerHTML = cell(g, mine(E.key, g), E.sel.p); });
  }
  // the caller tells which lines are on screen (for the editor) and how to redraw
  function use(key, lines, draw) { if (E.key === key) E.lines = lines.map(g => String(g || "")); redraw = draw; return card(key, lines); }
  // just the button / editor footer, for screens that draw the lines themselves
  function button(key, lines, draw) { redraw = draw; return foot(key, lines.map(g => String(g || ""))); }
  return {MARKS, isMark, mSplit, words, has, line, word, cell, button, pickLine, panel, setMark, setLetters, clean, mine, putMine, anyMine, use, _E:E};
})();
