// One review queue for everything you are memorising: words (lessons), Yared's signs, and chant lines.
// Scheduling: FSRS (js/fsrs.js). Words live in the main progress (S.srs); signs and chant lines in "geez-review".
// Also the Progress page: daily goal, what you know, mastered units, and the memorisation ladder for chant lines.
var REVIEW = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KEY = "geez-review", DAY = 864e5;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch(e) { return {}; } };
  const store = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
  // memorisation ladder for a chant line: each rung is harder; rating Good/Easy on a rung moves you up
  const LADDER = ["Listen and follow", "Echo straight after the recording", "Sing from memory, then check", "Sing the whole chant from memory"];

  function grade(id, g, meta) {
    const all = load(), old = all[id] || {}, c = FSRS.next(old.s ? old : null, g);
    c.at = c.last; c.m = Object.assign({}, old.m || {}, meta || {});
    if (id.startsWith("zema:")) { const st = c.m.st || 0; c.m.st = g >= 3 ? Math.min(LADDER.length - 1, st + (g === 4 ? 1 : st < 2 ? 1 : 0)) : Math.max(0, st - (g === 1 ? 1 : 0)); }
    all[id] = c; store(all); return c;
  }
  const has = id => !!load()[id];
  function due(now) {
    now = now || Date.now(); const all = load(), out = {signs:[], zema:[], words:window.__geez && __geez.dueWords ? __geez.dueWords() : 0};
    Object.keys(all).forEach(k => { if (all[k].due <= now) (k.startsWith("sign:") ? out.signs : k.startsWith("zema:") ? out.zema : []).push(Object.assign({id:k}, all[k])); });
    out.total = out.words + out.signs.length + out.zema.length; return out;
  }
  function counts() {
    const all = load(), now = Date.now(), z = Object.keys(all).filter(k => k.startsWith("zema:")), s = Object.keys(all).filter(k => k.startsWith("sign:"));
    const avg = ids => ids.length ? Math.round(ids.reduce((n, k) => n + FSRS.recall(all[k], now), 0) / ids.length * 100) : null;
    return {zema:z.length, signs:s.length, zemaRecall:avg(z), signsRecall:avg(s), ladder:LADDER.map((_, i) => z.filter(k => (all[k].m || {}).st === i).length)};
  }
  const ladderOf = id => { const c = load()[id]; return c ? (c.m || {}).st || 0 : null; };

  // ---------- screens (bottom sheet) ----------
  let view = "queue";
  function sheet(html) {
    let el = document.getElementById("rvSheet");
    if (!el) { el = document.createElement("div"); el.id = "rvSheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.style.cssText = "position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center"; el.innerHTML = `<div class="pane" style="background:var(--bg);color:var(--ink);width:100%;max-width:560px;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))"></div>`; document.body.appendChild(el); el.addEventListener("click", e => { if (e.target === el) close(); }); }
    el.querySelector(".pane").innerHTML = html;
  }
  const head = t => `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><h2 style="margin:0;flex:1">${t}</h2><button data-rv="close" aria-label="Close" style="border:0;background:var(--card);border-radius:50%;width:36px;height:36px;font-size:18px;cursor:pointer;color:var(--ink)">✕</button></div>`;
  function queueHTML() {
    const d = due(), T = (() => { try { return JSON.parse(localStorage.getItem("geez-known-titles") || "{}"); } catch(e) { return {}; } })();
    const row = (icon, t, s, btn) => `<div class="card" style="display:flex;gap:12px;align-items:center;margin:8px 0"><span style="font-size:24px;width:32px;text-align:center">${icon}</span><span style="flex:1"><b>${t}</b><br><span class="note">${s}</span></span>${btn}</div>`;
    let h = head("Review") + `<p class="mute" style="margin:0 0 8px">Everything due today, scheduled so you review just before you would forget.</p>`;
    if (!d.total) h += `<div class="card" style="text-align:center"><b>Nothing due ✓</b><p class="mute" style="margin:4px 0 0">Learn new words in a lesson, or add chant lines to your review from Known zemas.</p></div>`;
    if (d.words) h += row("ቃ", `${d.words} word${d.words === 1 ? "" : "s"}`, "Choose, match and type them in Ge'ez", `<button class="btn" data-rv="words" style="min-height:42px">Start</button>`);
    if (d.signs.length) h += row("〽", `${d.signs.length} sign${d.signs.length === 1 ? "" : "s"} of Yared`, "Names and what each asks of the voice", `<button class="btn" data-rv="signs" style="min-height:42px">Start</button>`);
    d.zema.slice(0, 12).forEach(z => { const k = z.id.slice(5), t = T[k] || z.m || {}; h += row("♫", `<span class="gz">${esc(t.t || "Chant line")}</span>`, `Line ${t.l || "?"} · ${LADDER[(z.m || {}).st || 0]}`, `<button class="btn ghost" data-rv="zema" data-k="${esc(k)}" style="min-height:42px">Sing</button>`); });
    if (d.zema.length > 12) h += `<p class="note">and ${d.zema.length - 12} more chant lines</p>`;
    return h + `<button class="btn ghost wide" data-rv="progress" style="margin-top:8px">📈 My progress</button>`;
  }
  function progressHTML() {
    const G = window.__geez, st = G.stats(), w = G.wordStats(), c = counts(), goal = st.goal;
    const bar = (v, max, col) => `<span style="display:block;height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:4px"><i style="display:block;height:100%;width:${Math.min(100, Math.round(v / Math.max(1, max) * 100))}%;background:${col}"></i></span>`;
    const days = st.days || {}, last14 = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * DAY); return days[G.isoDay(d)] || 0; }), mx = Math.max(goal, ...last14);
    return head("My progress") + `
      <div class="card"><b>Daily goal</b><div class="seg" style="margin-top:8px">${[20, 50, 100].map(g => `<button data-rvgoal="${g}" aria-pressed="${goal === g}">${g} XP</button>`).join("")}</div>
        <div style="display:flex;align-items:flex-end;gap:3px;height:60px;margin-top:12px" aria-label="XP over the last 14 days">${last14.map(v => `<span title="${v} XP" style="flex:1;border-radius:4px 4px 0 0;height:${Math.max(3, Math.round(v / mx * 56))}px;background:${v >= goal ? "var(--green)" : v ? "var(--gold)" : "var(--line)"}"></span>`).join("")}</div>
        <div class="note" style="display:flex;justify-content:space-between"><span>2 weeks ago</span><span>today</span></div></div>
      <div class="card"><b>Words</b>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;text-align:center"><div><b style="font-size:22px">${w.learning}</b><div class="note">learning</div></div><div><b style="font-size:22px">${w.known}</b><div class="note">known (3 wk+)</div></div><div><b style="font-size:22px;color:var(--green)">${w.mastered}</b><div class="note">mastered (3 mo+)</div></div></div>
        ${w.recall != null ? `<p class="note" style="margin:8px 0 0">Estimated chance you'd recall a word you've studied right now: <b>${w.recall}%</b>.</p>` : ""}</div>
      <div class="card"><b>Units mastered</b><p class="note" style="margin:2px 0 6px">A unit is mastered when all its words are remembered for 3 weeks or more.</p>${w.units.map(u => `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span>${u.done ? "🏅 " : ""}${esc(u.name)}</span><span class="note">${u.known}/${u.total}</span></div>${bar(u.known, u.total, u.done ? "var(--green)" : "var(--gold)")}</div>`).join("")}</div>
      <div class="card"><b>Chant lines you are memorising</b>${c.zema ? `<div style="margin-top:6px">${LADDER.map((t, i) => `<div style="display:flex;justify-content:space-between;margin:4px 0"><span>${i + 1}. ${t}</span><b>${c.ladder[i]}</b></div>`).join("")}</div>${c.zemaRecall != null ? `<p class="note" style="margin:6px 0 0">Estimated recall now: ${c.zemaRecall}%.</p>` : ""}` : `<p class="mute" style="margin:4px 0 0">None yet. In Known zemas, after singing a line, rate how well you know it to add it here.</p>`}</div>
      ${c.signs ? `<div class="card"><b>Signs of Yared</b><p class="mute" style="margin:4px 0 0">${c.signs} in review${c.signsRecall != null ? ` · estimated recall ${c.signsRecall}%` : ""}.</p></div>` : ""}
      <button class="btn ghost wide" data-rv="queue">‹ Back to review</button>`;
  }
  function draw() { sheet(view === "progress" ? progressHTML() : queueHTML()); }
  function open(v) { view = v || "queue"; draw(); }
  function close() { const el = document.getElementById("rvSheet"); if (el) el.remove(); }
  document.addEventListener("click", e => {
    const t = e.target.closest && e.target.closest("[data-rv],[data-rvgoal],[data-rvopen]"); if (!t) return;
    if (t.dataset.rvopen) return open(t.dataset.rvopen);
    if (t.dataset.rvgoal) { __geez.setGoal(+t.dataset.rvgoal); return draw(); }
    const a = t.dataset.rv;
    if (a === "close") return close();
    if (a === "progress" || a === "queue") { view = a; return draw(); }
    if (a === "words") { close(); return __geez.startReview(); }
    if (a === "signs") { close(); if (window.ZTRAIN) ZTRAIN.reviewSigns(due().signs.map(s => s.id.slice(5))); if (window.ZEMA) ZEMA.open("signs"); return window.__geezGo && __geezGo("zema"); }
    if (a === "zema") { const T = JSON.parse(localStorage.getItem("geez-known-titles") || "{}")[t.dataset.k]; close(); if (T && window.ZKNOWN) { ZKNOWN.select(T.c, T.g, T.i, T.l - 1); if (window.ZEMA) ZEMA.open("known"); window.__geezGo && __geezGo("zema"); } }
  });
  return {grade, due, counts, has, ladderOf, LADDER, open, close};
})();
