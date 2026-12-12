// Mahlete Tsige Aquaquam (ማኅሌተ ጽጌ · አቋቋም ዘወርኃ ጽጌ): browse, listen, test yourself, sing back.
// Structure, headings and titles come from the church's own page, kept exactly as written
// (data/zema/tsige-guide.json, scripts/build-tsige-guide.py). Audio streams from ethiopianorthodox.org and is not
// copied into the app. Nothing here is generated: no synthetic chant, no guessed words, modes or translations.
// The quizzes only use labels the source itself writes in each title (ቁም, ጸናጽል, መረግድ and the opening words after "=").
var ZTSIGE = (function(){
  const A = () => ZEMA._api, esc = s => A().esc(s);
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const xp = n => { try { if (typeof window.award === "function") window.award(n); } catch(e) {} };
  const T = {d:null, load:false, err:"", y:get("geez-tsige-y", 0), q:"", open:-1, quiz:null};
  const redraw = () => { if (A().z.sub === "tsige") A().draw(); };

  function load() {
    if (T.d || T.load) return; T.load = true;
    fetch("data/zema/tsige-guide.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
      d.all = [];
      d.years.forEach((y, yi) => y.weeks.forEach((w, wi) => w.items.forEach(it => {
        const x = {y:yi, w:wi, n:it[0], t:it[1], u:d.base + (w.dir ? w.dir + "/" : "") + it[2], miss:!!(it[3] & 1), cat:it[3] & 2 ? "aquaquam" : it[3] & 4 ? "tsige" : ""};
        const p = parse(x.t); x.stage = p.stage; x.inc = p.inc; x.key = p.key; x.k = d.all.length; d.all.push(x); w.list = w.list || []; w.list.push(x);
      })));
      T.d = d; T.load = false; redraw();
    }).catch(e => { T.load = false; T.err = "Couldn't load the Mahlete Tsige list (" + e.message + "). Check your connection."; redraw(); });
  }
  // what a source title says, and nothing more: "12 - ጸናጽል = ናሁ አስተርአየ" -> stage ጸናጽል, opening words ናሁ አስተርአየ
  const STAGES = [["ቁም", "Qum"], ["ጸናጽል", "Tsenatsil"], ["መረግድ", "Meregd"]];
  function parse(t) {
    const i = t.indexOf("="), left = i >= 0 ? t.slice(0, i) : t, inc = i >= 0 ? t.slice(i + 1).trim() : "";
    const hits = STAGES.filter(([g]) => left.includes(g)), stage = hits.length === 1 ? hits[0][0] : /ወረብ/.test(left) ? "ወረብ" : "";
    const w = (inc.split(/\s+/)[0] || "").replace(/[^ሀ-፿]/g, "");
    return {stage, inc, key:w.slice(0, 3)};
  }
  // consecutive recordings of one text (ቁም, then ጸናጽል, then መረግድ of the same opening words) shown together
  function chants(list) {
    const out = []; let cur = null;
    list.forEach(x => { if (cur && x.key && x.key === cur.key && (x.stage === "ጸናጽል" || x.stage === "መረግድ")) cur.items.push(x); else { cur = {key:x.key, items:[x]}; out.push(cur); } });
    return out;
  }

  // ---------- one player for this page: play, pause, replay, seek ----------
  let au = null, curK = -1, stopAt = 0;
  function audio() {
    if (au) return au; au = new Audio(); au.preload = "auto";
    au.addEventListener("timeupdate", () => { if (stopAt && au.currentTime >= stopAt) { au.pause(); stopAt = 0; } bar(); });
    ["play", "pause", "ended", "loadedmetadata", "error"].forEach(ev => au.addEventListener(ev, () => { if (ev === "error") T.perr = curK; redraw(); }));
    return au;
  }
  function play(x, secs) {
    const a = audio(); A().stopPlay();
    if (curK !== x.k) { a.src = x.u; curK = x.k; T.perr = -1; }
    stopAt = secs || 0; if (secs) a.currentTime = 0;
    const p = a.play(); if (p && p.catch) p.catch(() => {});   // called inside the tap, as iPhone requires
  }
  const isPlaying = k => au && curK === k && !au.paused;
  function stop() { if (au) au.pause(); }
  const mmss = s => !isFinite(s) ? "–:––" : Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function bar() {
    const r = document.getElementById("tsBar"), tt = document.getElementById("tsTime"); if (!au || !r) return;
    r.max = isFinite(au.duration) ? au.duration : 0; r.value = au.currentTime; if (tt) tt.textContent = mmss(au.currentTime) + " / " + mmss(au.duration);
  }
  function player() {
    const x = T.d && (curK <= -100 ? (T.d.intros || {})[curK] : T.d.all[curK]); if (!x) return "";
    const err = T.perr === curK;
    return `<div class="card" style="position:sticky;top:6px;z-index:2;border:2px solid var(--gold);padding:10px 12px">
      <div class="gz" style="font-weight:700;font-size:16px">${esc(x.t)}</div>
      ${err ? `<p class="note" style="color:var(--red);margin:6px 0 0">This recording would not play here. <a href="${esc(x.u)}" target="_blank" rel="noopener">Open it on ethiopianorthodox.org</a>.</p>` : `
      <input id="tsBar" type="range" min="0" step="0.1" value="0" aria-label="Position in the recording" style="width:100%;margin:8px 0 2px" data-tsx="seek">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" data-tsx="toggle" style="min-width:110px">${isPlaying(curK) ? "⏸ Pause" : "▶ Play"}</button><button class="btn ghost" data-tsx="replay">↺ Replay</button><span id="tsTime" class="note" style="font-variant-numeric:tabular-nums">${mmss(au ? au.currentTime : 0)} / ${mmss(au ? au.duration : NaN)}</span></div>`}
      <p class="note" style="margin:6px 0 0">Recording: ethiopianorthodox.org · <a href="${esc(x.u)}" target="_blank" rel="noopener">source file</a></p></div>`;
  }

  // ---------- browse ----------
  function row(x) {
    const st = x.stage ? `<span class="gz" style="font-size:12px;padding:1px 8px;border-radius:99px;background:var(--bg);border:1px solid var(--line);margin-left:6px">${esc(x.stage)}</span>` : "";
    if (x.miss) return `<div style="display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:8px 0;opacity:.7"><span aria-hidden="true">⊘</span><span style="flex:1;min-width:0"><span class="gz">${esc(x.t)}</span>${st}<br><span class="note">Missing on the source site (it returns "not found"). <a href="${esc(T.d.page)}" target="_blank" rel="noopener">Source page</a></span></span></div>`;
    return `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:6px 0">
      <button data-tsx="play" data-k="${x.k}" aria-label="${isPlaying(x.k) ? "Pause" : "Play"} ${esc(x.t)}" style="width:44px;height:44px;flex:none;border-radius:50%;border:0;background:${curK === x.k ? "var(--gold)" : "var(--bg)"};color:var(--ink);font-size:18px;cursor:pointer">${isPlaying(x.k) ? "⏸" : "▶"}</button>
      <span style="flex:1;min-width:0"><span class="gz" style="font-size:16px">${esc(x.t)}</span>${st}</span>
      ${x.cat ? `<button data-zsaved="${x.cat}" data-u="${esc(x.u)}" class="chip" style="min-height:40px" aria-label="Sing back ${esc(x.t)}">🎤 Sing</button>` : ""}</div>`;
  }
  function chantBlock(c) {
    const h = c.items[0], sec = h.t.replace(/^\s*\d+\s*-\s*/, "").split("=")[0].trim();
    return `<div style="margin-top:10px"><div class="gz" style="font-weight:700;font-size:17px">${esc(h.inc || sec)}</div>${h.inc && sec ? `<div class="note gz">${esc(sec)}</div>` : ""}${c.items.map(row).join("")}</div>`;
  }
  function found() {
    const api = A(), K = api.zToks(T.q); if (!K.length) return null;
    return T.d.all.filter(x => { const n = x.n2 || (x.n2 = api.zNorm(x.t + " " + T.d.years[x.y].weeks[x.w].h)), sk = x.sk || (x.sk = api.zSkPad(n)); return K.every(k => api.zTokHit(k, n, sk)); });
  }
  function view() {
    load();
    const intro = `<p class="mute" style="margin:0 0 10px">The Aquaquam of the season of flowers (<span class="gz">ዘወርኃ ጽጌ</span>), as the church's Zema school recorded it: ${T.d ? `${T.d.years.length} years of study, ${T.d.years.reduce((a, y) => a + y.weeks.length, 0)} weeks, ${T.d.all.length.toLocaleString()} recordings` : "seven years of study, week by week"}. Each text is usually recorded several times: <span class="gz">ቁም</span> (standing), then with the <span class="gz">ጸናጽል</span> (sistrum), then <span class="gz">መረግድ</span>. Headings and titles are shown exactly as the source writes them.</p>`;
    const src = `<div class="card" style="padding:10px 12px"><b>Source</b><p class="note" style="margin:2px 0 0">Recordings, titles and headings: Ethiopian Orthodox Tewahedo Church, <a href="${esc(T.d ? T.d.page : "https://www.ethiopianorthodox.org/churchmusic/zema%20timehert%20bet/aquaquam.html")}" target="_blank" rel="noopener">ethiopianorthodox.org · Zema timhert bet · Aquaquam</a>. Played from the church's website, not copied into this app. English words are the app's, not the source's.</p></div>`;
    if (T.err) return intro + `<div class="card" style="background:var(--bad)">${esc(T.err)}</div>` + src;
    if (!T.d) return intro + `<p class="note">Loading…</p>` + src;
    if (T.quiz) return vQuiz() + src;  // no player bar here: its title would give the answer away
    const tests = `<div class="card"><h3 style="margin:0 0 4px">Test yourself</h3><p class="note" style="margin:0 0 8px">Listen to 20 seconds of a real recording and answer. Answers come from the source's own titles.</p>
      <div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><button class="btn" data-tsx="qstart" data-v="stage">Which way is it sung?<br><span style="font-size:12px;font-weight:400">ቁም · ጸናጽል · መረግድ${get("geez-tsige-best-stage", 0) ? ` · best ${get("geez-tsige-best-stage", 0)}/8` : ""}</span></button><button class="btn" data-tsx="qstart" data-v="chant">Which chant is this?<br><span style="font-size:12px;font-weight:400">Pick its opening words${get("geez-tsige-best-chant", 0) ? ` · best ${get("geez-tsige-best-chant", 0)}/8` : ""}</span></button></div></div>`;
    const search = `<div class="card" style="padding:10px 12px"><label for="tsQ" class="note">Search titles and weeks (Ge'ez or English letters)</label><input id="tsQ" value="${esc(T.q)}" placeholder="e.g. ጽጌ, tsige, ማርያም" style="width:100%;font-size:16px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></div>`;
    const hits = found();
    let body;
    if (hits) body = `<div class="card"><h3 style="margin:0">${hits.length} recording${hits.length === 1 ? "" : "s"}</h3>${hits.slice(0, 60).map(x => `<div class="note gz" style="margin-top:8px">${esc(T.d.years[x.y].h)} · ${esc(T.d.years[x.y].weeks[x.w].h)}</div>` + row(x)).join("")}${hits.length > 60 ? `<p class="note">Showing the first 60. Type more words to narrow it.</p>` : ""}</div>`;
    else {
      const Y = T.d.years[T.y] || T.d.years[0], yi = T.d.years.indexOf(Y);
      body = `<div class="seg" role="group" aria-label="Year" style="flex-wrap:wrap;margin-bottom:10px">${T.d.years.map((y, i) => `<button data-tsx="year" data-v="${i}" aria-pressed="${i === yi}">Year ${i + 1}</button>`).join("")}</div>
        <h3 class="gz" style="margin:4px 0 6px">${esc(Y.h)}</h3>
        ${Y.intro ? (() => { const x = {k:-100 - yi, t:Y.intro[0] + " · " + Y.h, u:T.d.base + Y.intro[1], miss:!!Y.intro[2]}; T.d.intros = T.d.intros || {}; T.d.intros[x.k] = x; return `<div class="card" style="padding:8px 12px"><div class="note">The source's explanation for this year (<span class="gz">${esc(Y.intro[0])}</span>, spoken or sung by the teacher):</div>${row(x)}</div>`; })() : ""}
        ${Y.weeks.map((w, wi) => `<details class="card" style="padding:10px 12px" ${T.open === yi * 100 + wi ? "open" : ""} data-tsw="${yi * 100 + wi}"><summary style="cursor:pointer;list-style:none;display:flex;gap:8px;align-items:center;min-height:44px"><span class="gz" style="flex:1;font-weight:700">${esc(w.h)}</span><span class="note">${w.list.length}</span><span aria-hidden="true">▾</span></summary>${T.open === yi * 100 + wi ? chants(w.list).map(chantBlock).join("") : ""}</details>`).join("")}`;
    }
    return intro + player() + search + tests + body + src;
  }

  // ---------- quizzes (the app's usual pattern: question, options, right/wrong, next, best score) ----------
  function newQuiz(kind) {
    const pool = T.d.all.filter(x => !x.miss && (kind === "stage" ? ["ቁም", "ጸናጽል", "መረግድ"].includes(x.stage) : x.stage === "ቁም" && x.inc && x.key));
    const qs = [];
    for (const x of shuffle(pool)) {
      if (qs.length >= 8) break;
      if (kind === "stage") { if (!qs.some(q => q.x.inc === x.inc)) qs.push({x, ok:x.stage, opts:["ቁም", "ጸናጽል", "መረግድ"]}); continue; }
      const others = shuffle(pool.filter(o => o.y === x.y && o.key !== x.key)), seen = new Set([x.key]), opts = [x.inc];
      for (const o of others) { if (opts.length >= 4) break; if (!seen.has(o.key)) { seen.add(o.key); opts.push(o.inc); } }
      if (opts.length === 4) qs.push({x, ok:x.inc, opts:shuffle(opts)});
    }
    T.quiz = {kind, qs, i:0, right:0};
  }
  function vQuiz() {
    const Q = T.quiz, best = "geez-tsige-best-" + Q.kind;
    if (Q.i >= Q.qs.length) return `<div class="card"><h3 style="margin-top:0">${Q.right} of ${Q.qs.length} correct</h3><p class="note">${Q.kind === "stage" ? "Qum is sung standing without the sistrum; listen for the sistrum and the pace in the others." : "Each chant usually begins with its opening words, so listen to the first line."} Check with your mergeta how your school sings them.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-tsx="qstart" data-v="${Q.kind}">Try again</button><button class="btn ghost" data-tsx="qend">Back to the list</button></div></div>`;
    const c = Q.qs[Q.i];
    return `<div class="card"><div class="note">Question ${Q.i + 1} of ${Q.qs.length} · ${Q.right} correct${get(best, 0) ? ` · best ${get(best, 0)}` : ""}</div>
      <h3>${Q.kind === "stage" ? "Listen. Which way is this sung?" : "Listen. Which chant is this?"}</h3>
      <button class="btn" data-tsx="qplay" style="min-height:52px">${isPlaying(c.x.k) ? "⏸ Pause" : "▶ Play 20 seconds"}</button>
      <div style="display:grid;gap:8px;margin-top:12px">${c.opts.map((o, k) => { const st = c.ans == null ? "" : o === c.ok ? "background:var(--green);color:#fff;border-color:var(--green)" : k === c.ans ? "background:var(--red);color:#fff;border-color:var(--red)" : "opacity:.6"; return `<button data-tsx="qans" data-v="${k}" ${c.ans != null ? "disabled" : ""} class="gz" style="text-align:left;padding:12px;border-radius:12px;border:2px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;font-size:17px;${st}">${esc(o)}${Q.kind === "stage" ? ` <span class="note">${esc((STAGES.find(s => s[0] === o) || [])[1] || "")}</span>` : ""}</button>`; }).join("")}</div>
      ${c.ans != null ? `<p class="note gz" style="margin:10px 0 0">Source title: ${esc(c.x.t)}</p><button class="btn" data-tsx="qnext" style="margin-top:10px">${Q.i + 1 < Q.qs.length ? "Next ›" : "See result"}</button>` : ""}
      <button class="btn ghost" data-tsx="qend" style="margin-top:10px;min-height:40px">Stop the test</button></div>`;
  }

  function click(t) {
    const d = t.dataset; if (d.tsx == null) return false;
    const a = d.tsx, X = k => k <= -100 ? T.d.intros[k] : T.d.all[k];
    if (a === "play") { const x = X(+d.k); if (isPlaying(x.k)) au.pause(); else play(x); redraw(); return true; }
    if (a === "toggle") { if (!au) return true; if (au.paused) { const p = au.play(); if (p && p.catch) p.catch(() => {}); } else au.pause(); return true; }
    if (a === "replay") { if (!au) return true; stopAt = 0; au.currentTime = 0; const p = au.play(); if (p && p.catch) p.catch(() => {}); return true; }
    if (a === "year") { T.y = +d.v; T.open = -1; put("geez-tsige-y", T.y); redraw(); return true; }
    if (a === "qstart") { stop(); newQuiz(d.v); redraw(); return true; }
    if (a === "qend") { stop(); T.quiz = null; redraw(); return true; }
    if (a === "qplay") { const x = T.quiz.qs[T.quiz.i].x; if (isPlaying(x.k)) au.pause(); else play(x, 20); redraw(); return true; }
    if (a === "qans") { const Q = T.quiz, c = Q.qs[Q.i]; if (c.ans != null) return true; c.ans = +d.v; if (c.opts[c.ans] === c.ok) Q.right++; redraw(); return true; }
    if (a === "qnext") { stop(); const Q = T.quiz; Q.i++; if (Q.i >= Q.qs.length) { const k = "geez-tsige-best-" + Q.kind; if (Q.right > get(k, 0)) put(k, Q.right); xp(Q.right * 2); } redraw(); return true; }
    return false;
  }
  document.addEventListener("input", e => {
    if (e.target.id === "tsQ") { T.q = e.target.value; const pos = e.target.selectionStart; redraw(); const i = document.getElementById("tsQ"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch(err) {} } }
    else if (e.target.id === "tsBar" && au) { au.currentTime = +e.target.value; }
  });
  document.addEventListener("toggle", e => { const el = e.target; if (!el.dataset || el.dataset.tsw == null) return; const v = +el.dataset.tsw; if (el.open && T.open !== v) { T.open = v; redraw(); } else if (!el.open && T.open === v) { T.open = -1; } }, true);
  return {view, click, stop, _parse:parse, _chants:chants};
})();
