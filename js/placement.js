// Ge'ez placement test: finds roughly which course unit to start at.
// Uses only the course's own vocabulary (D.units, from Lambdin 1978 and Leslau 1987); nothing is added.
// Method: a binary search over the 18 units. For each unit tried, 4 questions (a Ge'ez word or phrase → its meaning,
// 4 choices from the same unit). 3 of 4 right counts as a pass. About 5 rounds, 20 questions, 4–6 minutes.
// Limits (shown to the learner): it checks word meanings only, not grammar, reading aloud or writing, and it assumes
// that someone who knows a later unit knows the earlier ones, which is not always true.
var PLACE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const PER = 4, PASS = 3;
  let P = null; // {lo, hi, unit, qs, i, right, log:[{unit, right}], done, start}
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function questions(ui) {
    const items = D.units[ui].items.filter(x => x[0] && x[1]);
    return shuffle(items).slice(0, PER).map(it => {
      const others = shuffle(items.filter(x => x[1] !== it[1])).slice(0, 3).map(x => x[1]);
      return {g:it[0], ok:it[1], opts:shuffle(others.concat(it[1]))};
    });
  }
  // next unit to try: the middle of what is still unknown; null when the search has closed
  function nextUnit() { if (P.lo > P.hi) return null; return Math.floor((P.lo + P.hi) / 2); }
  function startRound() { const u = nextUnit(); if (u == null) { P.done = true; return; } P.unit = u; P.qs = questions(u); P.i = 0; P.right = 0; P.pick = null; }
  // highest unit passed so far (-1: none). lo/hi narrow as a classic binary search.
  const placed = () => P.best;
  function answer(k) {
    const q = P.qs[P.i]; if (P.pick != null) return; P.pick = k; if (k >= 0 && q.opts[k] === q.ok) P.right++;
  }
  function advance() {
    P.i++; P.pick = null;
    if (P.i < P.qs.length) return;
    const pass = P.right >= PASS; P.log.push({unit:P.unit, right:P.right, pass});
    if (pass) { P.best = Math.max(P.best, P.unit); P.lo = P.unit + 1; } else P.hi = P.unit - 1;
    startRound();
  }
  function open() {
    P = {lo:0, hi:D.units.length - 1, best:-1, log:[], done:false, start:Date.now()}; startRound();
    let el = document.getElementById("placeOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "placeOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Placement test");
    el.style.cssText = "position:fixed;inset:0;z-index:85;background:var(--bg);color:var(--ink);overflow:auto";
    document.body.appendChild(el); el.addEventListener("click", click); draw();
  }
  function close() { const el = document.getElementById("placeOv"); if (el) el.remove(); P = null; }
  function draw() {
    const el = document.getElementById("placeOv"); if (!el || !P) return;
    const head = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><h2 style="margin:0;flex:1">Placement test</h2><button class="btn ghost" data-pl="close" style="min-height:40px">Close</button></div>`;
    let h;
    if (P.done) {
      const b = placed(), start = Math.min(D.units.length - 1, b + 1), n = P.log.reduce((a, l) => a + PER, 0), r = P.log.reduce((a, l) => a + l.right, 0);
      h = `<div class="card"><p class="note" style="margin:0">${r} of ${n} right · ${Math.max(1, Math.round((Date.now() - P.start) / 60000))} min</p>
        <h3 style="margin:6px 0">${b < 0 ? "Start at Unit 1" : b >= D.units.length - 1 ? "You passed every unit tried" : "Suggested start: Unit " + (start + 1) + ", " + esc(D.units[start].name)}</h3>
        <p style="margin:0">${b < 0 ? "The first units are the right place to begin." : `You knew most words in Unit ${b + 1}${b ? ` and the units checked before it` : ""}.`}</p></div>
        <div class="card"><b>Units checked</b>${P.log.map(l => `<div style="display:flex;gap:8px;border-top:1px solid var(--line);padding:6px 0;margin-top:6px"><span style="flex:1">Unit ${l.unit + 1}: ${esc(D.units[l.unit].name)}</span><span>${l.right}/${PER}</span><b style="color:${l.pass ? "var(--green)" : "var(--red)"}">${l.pass ? "passed" : "not yet"}</b></div>`).join("")}</div>
        <p class="note">A rough guide from ${n} questions. It checks word meanings only, not grammar, reading aloud or writing, and assumes later units mean you know the earlier ones. Skipped units stay open: you can go back to any of them.</p>
        ${b >= 0 ? `<button class="btn wide" data-pl="apply" data-v="${b}">Start at Unit ${start + 1}${b >= D.units.length - 1 ? " (the last unit)" : ""}</button><p class="note" style="margin:6px 0 10px">Units 1–${b + 1} are marked complete so the next one opens. Their words are not added to your reviews.</p>` : ""}
        <button class="btn ghost wide" data-pl="close">${b >= 0 ? "Keep my current place" : "Done"}</button>
        <button class="btn ghost wide" data-pl="again" style="margin-top:8px">Take it again</button>`;
    } else {
      const q = P.qs[P.i], round = P.log.length + 1, picked = P.pick != null;
      h = `<p class="note" style="margin:0 0 6px">Round ${round} of about ${Math.ceil(Math.log2(D.units.length + 1))} · question ${P.i + 1} of ${PER} · from Unit ${P.unit + 1}</p>
        <div class="card" style="text-align:center"><p class="note" style="margin:0">What does this mean?</p><div class="gz" lang="gez" style="font-size:32px;margin:10px 0">${esc(q.g)}</div></div>
        <div style="display:grid;gap:8px">${q.opts.map((o, k) => { const ok = o === q.ok, st = picked ? (ok ? "background:var(--ok);border-color:var(--green)" : k === P.pick ? "background:var(--bad);border-color:var(--red)" : "opacity:.6") : "";
          return `<button class="btn ghost wide" data-pl="ans" data-v="${k}" ${picked ? "disabled" : ""} style="text-align:left;${st}">${esc(o)}${picked && ok ? " ✓" : ""}</button>`; }).join("")}
          ${picked ? `<button class="btn wide" data-pl="next">Next</button>` : `<button class="btn ghost wide" data-pl="ans" data-v="-1">I don't know</button>`}</div>
        <p class="note" style="margin-top:12px">Guessing makes the result less useful. "I don't know" is fine.</p>`;
    }
    el.innerHTML = `<div style="max-width:560px;margin:0 auto;padding:16px 16px 40px">${head}${h}</div>`;
  }
  function click(e) {
    const t = e.target.closest("[data-pl]"); if (!t) return; const a = t.dataset.pl;
    if (a === "close") return close();
    if (a === "again") return open();
    if (a === "ans") { answer(+t.dataset.v); return draw(); }
    if (a === "next") { advance(); return draw(); }
    if (a === "apply" && window.__geez && __geez.placeAt) { __geez.placeAt(+t.dataset.v); try { localStorage.setItem("geez-placed", JSON.stringify({unit:+t.dataset.v + 1, at:Date.now()})); } catch(err) {} close(); }
  }
  // a small card for the Learn page, shown until the learner has finished the first unit or taken the test
  function card(doneFirst) {
    let took = null; try { took = JSON.parse(localStorage.getItem("geez-placed") || "null"); } catch(e) {}
    if (doneFirst || took) return "";
    return `<button class="card continue" data-placeopen="1" style="text-align:left;width:100%;display:block;border:1px solid var(--line)"><b>Already know some Ge'ez?</b><br><span class="note">Take the placement test (about 5 minutes, up to 20 questions) to skip units you know.</span></button>`;
  }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-placeopen]")) open(); });
  return {open, card, _test:{questions, start:() => { P = {lo:0, hi:D.units.length - 1, best:-1, log:[], done:false, start:Date.now()}; startRound(); return P; }, answer, advance, state:() => P}};
})();
