// Wereb reference library (v137): one page per wereb recording of the church's Mahlete Tsige Aquaquam
// (data/zema/wereb-refs.json, scripts/build-wereb-refs.py), with every field a chanter verifies:
//   Ge'ez text · melekket (milikit over the words, and/or a photo of the book) · pronunciation with syllable breaks ·
//   mode · occasion · phrase timestamps in the source recording · source attribution · who verified what.
// Verified data lives in Supabase zema_texts (words/timings/milikit/pronunciation in lines[], the rest in meta:
// update-24). Only a verified priest or the admin can publish (database trigger). Students see published entries only.
// The app supplies nothing a source does not: titles and headings are the church's; the only text offered before a
// chanter checks it is the awdemehret.org stanza matched by opening words, shown as an unverified candidate.
// No AI or synthetic audio here. Ge'ez is written left to right; Ge'ez blocks carry lang="gez" dir="ltr".
var ZWEREB = (function(){
  const A = () => ZEMA._api, esc = s => A().esc(s);
  const W = {d:null, load:false, err:"", y:0, q:"", open:-1, rows:null, rowsLoad:false, rowsErr:"", noMeta:false, who:{}, ed:null, msg:""};
  const sb = () => window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().signedIn && GEEZ_ACCOUNT.sb;
  const me = () => (window.SOCIAL && SOCIAL.me && SOCIAL.me()) || {};
  const isAdmin = () => !!(window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().admin);
  const canEdit = () => isAdmin() || me().role === "priest", canPublish = () => isAdmin() || (me().role === "priest" && me().verified);
  const redraw = () => { const s = A().z.sub; if (s === "wref" || s === "wereb" || s === "lib") A().draw(); };
  const FEATURED = "1%20ame%2026%20le%20meskerem%20kedamay%20senebet/15.mp3";  // ጽጌ አስተርአየ, year 1 week 1: the starter entry
  const FIELDS = [["text", "Ge'ez text"], ["timing", "Phrase timestamps"], ["milikit", "Melekket"], ["pron", "Pronunciation and syllables"], ["mode", "Mode"], ["occasion", "Occasion"]];
  const MODES = [["", "Not checked"], ["ግዕዝ", "ግዕዝ Ge'ez"], ["ዕዝል", "ዕዝል Ezel"], ["አራራይ", "አራራይ Araray"]];
  const gz = (s, st) => `<span class="gz" lang="gez" dir="ltr"${st ? ` style="${st}"` : ""}>${esc(s)}</span>`;

  function load() {
    if (W.d || W.load) return; W.load = true;
    fetch("data/zema/wereb-refs.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
      d.items.forEach((x, i) => { x.i = i; x.u = d.base + x.f; const k = x.t.indexOf("="); x.inc = k >= 0 ? x.t.slice(k + 1).replace(/\(.*?\)|\[.*?\]/g, "").trim() : ""; });
      W.d = d; W.load = false; const f = d.items.find(x => x.f.endsWith(FEATURED)); W.feat = f ? f.i : -1; redraw();
    }).catch(e => { W.load = false; W.err = "Couldn't load the wereb list (" + e.message + "). Check your connection."; redraw(); });
  }
  // every row of zema_texts for these recordings that this person may read (students: published; priests: drafts too)
  async function loadRows(force) {
    if (!sb() || (W.rows && !force) || W.rowsLoad) return; W.rowsLoad = true;
    const pick = cols => sb().from("zema_texts").select(cols).like("item_key", "%aqauquam%").limit(3000);
    let r = await pick("item_key,cat,title,lines,source,status,reviewed_at,meta");
    if (r.error && /meta/.test(r.error.message || "")) { W.noMeta = true; r = await pick("item_key,cat,title,lines,source,status,reviewed_at"); }
    W.rowsLoad = false;
    if (r.error) { W.rowsErr = /zema_texts|relation|schema/i.test(r.error.message) ? "The words table is not set up in the database yet (supabase/update-12)." : "Couldn't load checked entries (" + r.error.message + ")."; W.rows = {}; return redraw(); }
    W.rows = {}; (r.data || []).forEach(x => { x.meta = x.meta || {}; W.rows[x.item_key] = x; }); W.rowsErr = ""; redraw();
  }
  function reviewer(u) {
    if (W.who[u] !== undefined || !sb()) return W.who[u] || ""; W.who[u] = "";
    sb().rpc("zema_text_reviewer", {k:u}).then(r => { if (r.data) { W.who[u] = r.data; redraw(); } }, () => {});
    return "";
  }
  const row = x => W.rows && W.rows[x.u];
  const pub = x => { const r = row(x); return r && r.status === "published" && r.lines.some(l => (l.g || "").trim()) ? r : null; };
  // per-field state: "ok" verified by a chanter, "draft" entered but not verified, "" nothing entered
  function fstate(x, f) {
    const r = row(x); if (!r) return "";
    const L = r.lines || [], m = r.meta || {}, ck = m.checked, has = {text:L.some(l => (l.g || "").trim()), timing:L.length > 0, milikit:L.some(l => l.m && Object.keys(l.m).length) || !!m.img, pron:L.some(l => (l.p || "").trim()), mode:!!m.mode, occasion:!!m.occasion}[f];
    if (!has) return "";
    if (r.status !== "published") return "draft";
    // a text published from Known zemas (before this library) was reviewed for its words, timings and milikit
    const ok = Array.isArray(ck) ? ck.includes(f) : ["text", "timing", "milikit"].includes(f);
    return ok ? "ok" : "draft";
  }
  const badge = x => { const p = pub(x), r = row(x);
    if (x.miss) return `<span class="note">Missing on the source site</span>`;
    if (p) return `<span class="note" style="color:var(--green);font-weight:700">✓ Checked by a chanter</span>`;
    if (r) return `<span class="note" style="color:var(--gold-ink)">Draft, awaiting a chanter</span>`;
    return x.cand ? `<span class="note">Candidate text only, not checked</span>` : `<span class="note">Not entered yet</span>`; };

  // ---------- player: play, pause, replay, seek, and one phrase at a time ----------
  let au = null, cur = -1, stopAt = 0;
  function audio() {
    if (au) return au; au = new Audio(); au.preload = "metadata";
    au.addEventListener("timeupdate", () => { if (stopAt && au.currentTime >= stopAt) { au.pause(); stopAt = 0; } bar(); });
    ["play", "pause", "ended", "error"].forEach(ev => au.addEventListener(ev, () => { if (ev === "error") W.perr = cur; redraw(); }));
    return au;
  }
  function play(x, a, b) {
    const el = audio(); A().stopPlay(); if (window.ZTSIGE) ZTSIGE.stop();
    if (cur !== x.i) { el.src = x.u; cur = x.i; W.perr = -1; }
    stopAt = b || 0;
    const go = () => { if (a != null) el.currentTime = a; const p = el.play(); if (p && p.catch) p.catch(() => {}); };
    if (a != null && el.readyState < 1) { el.addEventListener("loadedmetadata", () => { el.currentTime = a; }, {once:true}); const p = el.play(); if (p && p.catch) p.catch(() => {}); } else go();
  }
  const playing = i => au && cur === i && !au.paused;
  function stop() { if (au) au.pause(); }
  const mmss = s => !isFinite(s) ? "–:––" : Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  const t2 = s => (+s).toFixed(1);
  function bar() { const r = document.getElementById("wrBar"), tt = document.getElementById("wrTime"); if (!au || !r) return; r.max = isFinite(au.duration) ? au.duration : 0; r.value = au.currentTime; if (tt) tt.textContent = mmss(au.currentTime) + " / " + mmss(au.duration); }
  function player(x) {
    if (x.miss) return `<div class="card" style="background:var(--bad)">This recording is missing on the church's site (it returns "not found"), so it cannot be played. <a href="${esc(W.d.page)}" target="_blank" rel="noopener">Source page</a></div>`;
    if (W.perr === x.i) return `<div class="card" style="background:var(--bad)">The recording would not play here. <a href="${esc(x.u)}" target="_blank" rel="noopener">Open it on ethiopianorthodox.org</a>.</div>`;
    const on = cur === x.i;
    return `<div class="card" style="position:sticky;top:6px;z-index:2;border:2px solid var(--gold);padding:10px 12px">
      <input id="wrBar" type="range" min="0" step="0.1" value="${on && au ? au.currentTime : 0}" aria-label="Position in the recording" style="width:100%;margin:0 0 2px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" data-wrx="toggle" data-i="${x.i}" style="min-width:110px">${playing(x.i) ? "⏸ Pause" : "▶ Play"}</button><button class="btn ghost" data-wrx="replay" data-i="${x.i}">↺ Replay</button><span id="wrTime" class="note" style="font-variant-numeric:tabular-nums">${on && au ? mmss(au.currentTime) + " / " + mmss(au.duration) : "0:00"}</span></div>
      <p class="note" style="margin:6px 0 0">Recording: Ethiopian Orthodox Tewahedo Church, ethiopianorthodox.org · <a href="${esc(x.u)}" target="_blank" rel="noopener">source file</a></p></div>`;
  }

  // ---------- one entry ----------
  const marked = l => { const m = l.m || {}; return String(l.g || "").trim().split(/\s+/).map((w, k) => m[k] ? `<ruby>${esc(w)}<rt style="font-size:.8em;color:var(--red);font-weight:400">${esc(m[k])}</rt></ruby>` : esc(w)).join(" "); };
  const st = (x, f) => { const s = fstate(x, f); return s === "ok" ? `<span class="note" style="color:var(--green);font-weight:700">✓ verified</span>` : s === "draft" ? `<span class="note" style="color:var(--gold-ink)">entered, not verified</span>` : `<span class="note">not entered</span>`; };
  const field = (x, f, body) => `<div style="border-top:1px solid var(--line);padding:10px 0"><div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><b style="flex:1">${FIELDS.find(F => F[0] === f)[1]}</b>${st(x, f)}</div>${body}</div>`;
  function lineList(x, r, show) {
    return `<div style="display:grid;gap:2px;margin-top:6px">${r.lines.map((l, i) => `<button data-wrx="ph" data-i="${x.i}" data-a="${l.t0}" data-b="${l.t1}" style="text-align:left;border:0;border-radius:10px;padding:6px 8px;cursor:pointer;color:var(--ink);background:transparent"><span class="note" style="font-variant-numeric:tabular-nums">▶ ${mmss(l.t0)}–${mmss(l.t1)}</span> ${show(l, i)}</button>`).join("")}</div>`;
  }
  function vEntry(x) {
    const r = row(x), p = pub(x), mine = r && (r.status === "published" || canEdit()) ? r : null, m = (mine && mine.meta) || {}, Y = W.d.years[x.y], Wk = W.d.weeks[x.y][x.w];
    const who = p ? reviewer(x.u) : "";
    const head = `<button class="btn ghost" data-wrx="back" style="min-height:40px;margin-bottom:10px">‹ All werebs</button>
      <div class="card"><div style="font-size:20px;font-weight:700">${gz(x.t)}</div><div class="note" style="margin-top:4px">${gz(Y)} · ${gz(Wk)}</div>
      ${x.lab ? `<div class="note" style="margin-top:4px">Written after ${gz("ወረብ")} in the title: ${gz(x.lab)} (kept as the source writes it)</div>` : ""}
      <div style="margin-top:6px">${badge(x)}${p ? ` <span class="note">${who ? "by " + esc(who) : ""}${p.reviewed_at ? " · " + new Date(p.reviewed_at).toLocaleDateString() : ""}</span>` : ""}</div></div>`;
    if (W.ed && W.ed.i === x.i) return head + player(x) + vEdit(x);
    const auto = x.ph || [];
    let text, mel, pron, timing;
    if (mine && mine.lines.length) {
      const draft = mine.status !== "published";
      text = (draft ? `<p class="note" style="margin:4px 0 0;color:var(--gold-ink)">Draft: not yet checked by a verified chanter. Do not learn from it yet.</p>` : "") + lineList(x, mine, l => gz(l.g || "…", "font-size:19px;line-height:1.6"));
      const hasM = mine.lines.some(l => l.m && Object.keys(l.m).length);
      mel = (hasM ? lineList(x, mine, l => `<span class="gz" lang="gez" dir="ltr" style="font-size:19px;line-height:2.2">${marked(l)}</span>`) : "") + (m.img ? `<div data-wrimg="${esc(m.img)}" style="margin-top:8px"><p class="note">Loading the photo of the book…</p></div>` : "") + (!hasM && !m.img ? `<p class="note" style="margin:4px 0 0">No melekket entered. The app never generates melekket; a chanter enters it from their book.</p>` : "");
      pron = mine.lines.some(l => (l.p || "").trim()) ? lineList(x, mine, l => (l.p || "").trim() ? `<span style="font-size:16px">${esc(l.p)}</span>` : `<span class="note">—</span>`) : `<p class="note" style="margin:4px 0 0">Not entered. Pronunciation and syllable breaks are shown only as a chanter writes them; the app does not guess doubled consonants or silent vowels.</p>`;
      timing = `<p class="note" style="margin:4px 0 0">${mine.lines.length} phrase${mine.lines.length === 1 ? "" : "s"} timed by a chanter. Tap a line above to hear just that phrase.</p>`;
    } else {
      text = x.cand ? `<div style="border:2px dashed var(--line);border-radius:12px;padding:8px 10px;margin-top:6px"><p class="note" style="margin:0 0 4px"><b>Candidate, not verified.</b> The Mahlete Tsige stanza on awdemehret.org that begins with the same words (${esc(x.cand.src)}). A wereb may sing only part of a stanza and repeat words, so this may not be what is sung here.</p>${x.cand.lines.map(l => `<div>${gz(l, "font-size:18px;line-height:1.6")}</div>`).join("")}<p class="note" style="margin:4px 0 0"><a href="${esc(W.d.cand_src)}" target="_blank" rel="noopener">awdemehret.org, Mahlete Tsige</a></p></div>` : `<p class="note" style="margin:4px 0 0">No text yet. The church's page gives only the title above; the app does not fill in words.</p>`;
      mel = `<p class="note" style="margin:4px 0 0">No melekket entered. The app never generates melekket; a chanter enters it from their book.</p>`;
      pron = `<p class="note" style="margin:4px 0 0">Not entered. Shown only as a chanter writes it.</p>`;
      timing = auto.length ? `<p class="note" style="margin:4px 0 4px">Automatic, not checked: ${auto.length} pauses found in the recording. They may not match the phrases of the wereb.</p><div style="display:flex;flex-wrap:wrap;gap:6px">${auto.map(([a, b], k) => `<button class="chip" data-wrx="ph" data-i="${x.i}" data-a="${a}" data-b="${b}" style="min-height:40px">▶ ${k + 1} · ${mmss(a)}</button>`).join("")}</div>` : `<p class="note" style="margin:4px 0 0">No timestamps yet.</p>`;
    }
    const mode = m.mode && fstate(x, "mode") ? `<p style="margin:4px 0 0">${gz(m.mode, "font-size:18px")}</p>` : `<p class="note" style="margin:4px 0 0">Not stated by the source. Left empty until a chanter confirms it.</p>`;
    const occ = `<p class="note" style="margin:4px 0 0">Source heading (as written): ${gz(Wk)}</p>` + (m.occasion && fstate(x, "occasion") ? `<p style="margin:4px 0 0">${esc(m.occasion)}</p>` : `<p class="note" style="margin:2px 0 0">No occasion confirmed by a chanter yet.</p>`);
    const attr = `<div style="border-top:1px solid var(--line);padding:10px 0"><b>Sources</b><ul class="note" style="margin:4px 0 0;padding-left:18px">
      <li>Recording, title and week heading: Ethiopian Orthodox Tewahedo Church, <a href="${esc(W.d.page)}" target="_blank" rel="noopener">ethiopianorthodox.org · Zema timhert bet · Aquaquam</a>. Streamed from the church's site, not copied.</li>
      ${mine && mine.source ? `<li>Words checked against: ${esc(mine.source)}</li>` : ""}${m.note ? `<li>Chanter's note: ${esc(m.note)}</li>` : ""}
      <li>Checked by: ${p ? esc(who || "a verified chanter") + (p.reviewed_at ? ", " + new Date(p.reviewed_at).toLocaleDateString() : "") : "nobody yet"}</li>
      <li>English labels on this page are the app's, not the source's.</li></ul></div>`;
    const edit = canEdit() && sb() && !x.miss ? `<button class="btn" data-wrx="edit" data-i="${x.i}" style="margin-top:6px">✎ ${mine ? "Check and correct this entry" : "Start this entry"} (chanters)</button>` : !sb() ? `<p class="note">Sign in to see entries checked by chanters.</p>` : "";
    return head + player(x) + `<div class="card">${field(x, "text", text)}${field(x, "milikit", mel)}${field(x, "pron", pron)}${field(x, "timing", timing)}${field(x, "mode", mode)}${field(x, "occasion", occ)}${attr}${edit}</div>`;
  }

  // ---------- the chanter's editor ----------
  function openEdit(x) {
    const r = row(x), m = (r && r.meta) || {};
    const lines = r && r.lines.length ? r.lines.map(l => Object.assign({}, l, {m:Object.assign({}, l.m || {})}))
      : (x.ph && x.ph.length ? x.ph : [[0, 10]]).map(([a, b], k) => ({t0:a, t1:b, g:x.cand && x.cand.lines[k] ? x.cand.lines[k] : "", p:"", en:"", m:{}}));
    W.ed = {i:x.i, lines, mode:m.mode || "", occasion:m.occasion || "", note:m.note || "", img:m.img || "", source:(r && r.source) || (x.cand && !r ? "awdemehret.org " + x.cand.src + " (candidate, to be checked)" : ""), checked:new Set(Array.isArray(m.checked) ? m.checked : []), msg:"", busy:""};
  }
  const inp = (k, v, ph, i, wide) => `<input data-wre="${k}"${i != null ? ` data-i="${i}"` : ""} value="${esc(v)}" placeholder="${esc(ph)}" ${/^(g)$/.test(k) ? 'class="gz" lang="gez" dir="ltr"' : ""} style="width:${wide ? "100%" : "76px"};font-size:${k === "g" ? 19 : 15}px;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">`;
  function vEdit(x) {
    const E = W.ed;
    return `<div class="card"><h3 style="margin-top:0">Check this wereb</h3>
      <p class="note">For a chanter with the book in hand. Write exactly what is sung in this recording: one row per phrase, with its start and end in seconds (▶ plays just that phrase). Leave anything you are not sure of empty. ${canPublish() ? "Publishing shows it to everyone with your name as the checker." : "A verified priest or the admin must check and publish it before students see it."}</p>
      ${W.noMeta ? `<div class="card" style="background:var(--bad)">The database needs one update before mode, occasion, the melekket photo and the checklist can be saved: the admin runs <b>supabase/update-24-wereb-refs.sql</b>. Words, pronunciation and timings can be saved now.</div>` : ""}
      ${E.lines.map((l, i) => `<div style="border-top:1px solid var(--line);padding:8px 0;display:grid;gap:6px">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b>Phrase ${i + 1}</b>${inp("t0", t2(l.t0), "start", i)}–${inp("t1", t2(l.t1), "end", i)}<button class="chip" data-wrx="edph" data-v="${i}" style="min-height:40px">▶</button><button class="chip" data-wrx="eddel" data-v="${i}" style="min-height:40px" aria-label="Remove phrase ${i + 1}">✕</button></div>
        <label class="note">Ge'ez words as sung${inp("g", l.g || "", "exactly as in the book", i, 1)}</label>
        <label class="note">Pronunciation with syllable breaks (optional, as you teach it)${inp("p", l.p || "", "e.g. syllables separated by -", i, 1)}</label>
        ${l.m && Object.keys(l.m).length ? `<div class="note">Melekket: <span class="gz" lang="gez" dir="ltr" style="font-size:18px;line-height:2.2">${marked(l)}</span></div>` : ""}</div>`).join("")}
      <button class="btn ghost" data-wrx="edadd" style="min-height:40px">＋ Add a phrase</button>
      <div style="display:grid;gap:10px;margin-top:12px">
        <label class="note">Words checked against (book, edition, page)${inp("source", E.source, "e.g. the book you sing from", null, 1)}</label>
        <div class="grid2" style="gap:10px"><label class="note">Mode<select data-wre="mode" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${MODES.map(([v, t]) => `<option value="${v}" ${v === E.mode ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="note">Occasion (feast, Sunday, service)${inp("occasion", E.occasion, "as your book or school gives it", null, 1)}</label></div>
        <label class="note">Note for students (optional)${inp("note", E.note, "e.g. how your school differs", null, 1)}</label>
        <div><b>Melekket</b><p class="note" style="margin:2px 0 6px">Either write the milikit over each word (in Known zemas, which has the picker for the ten signs and the letters), or add a clear photo of the page of your book.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">${window.ZKNOWN && x.c ? `<button class="btn ghost" data-wrx="known" data-zsaved="${esc(x.c)}" data-u="${esc(x.u)}">✎ Write milikit over the words</button>` : ""}<label class="btn ghost" style="cursor:pointer">📷 ${E.img ? "Replace the photo" : "Add a photo of the book"}<input type="file" accept="image/*" class="vh" data-wre="img"></label></div>
          ${E.img ? `<div data-wrimg="${esc(E.img)}" style="margin-top:8px"></div>` : ""}</div>
        <fieldset style="border:1px solid var(--line);border-radius:12px;padding:8px 12px"><legend class="note">I have checked against the recording and my book:</legend>
          ${FIELDS.map(([f, t]) => `<label style="display:flex;gap:8px;align-items:center;min-height:40px"><input type="checkbox" data-wre="ck" data-v="${f}" ${E.checked.has(f) ? "checked" : ""}> ${t}</label>`).join("")}
          <p class="note" style="margin:4px 0 0">Fields left unticked are shown to students as "not verified", even after publishing.</p></fieldset>
        ${E.busy ? `<p class="note">${esc(E.busy)}</p>` : ""}${E.msg ? `<div class="card" style="background:var(--bad);margin:0">${esc(E.msg)}</div>` : ""}
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-wrx="save" data-v="draft">Save draft</button>${canPublish() ? `<button class="btn" data-wrx="save" data-v="published">Verify and publish</button>` : ""}<button class="btn ghost" data-wrx="edcancel">Cancel</button></div></div></div>`;
  }
  async function save(status) {
    const E = W.ed, x = W.d.items[E.i]; if (!sb()) { E.msg = "Sign in first."; return redraw(); }
    const lines = E.lines.map(l => { const o = {t0:Math.max(0, +(+l.t0).toFixed(2)), t1:+(+l.t1).toFixed(2), g:(l.g || "").trim().slice(0, 400), en:(l.en || "").trim().slice(0, 400)}; if (l.m && Object.keys(l.m).length) o.m = l.m; if ((l.p || "").trim()) o.p = l.p.trim().slice(0, 400); return o; });
    if (lines.some(l => !(l.t1 > l.t0))) { E.msg = "Each phrase needs an end after its start."; return redraw(); }
    if (status === "published") {
      if (lines.some(l => !l.g)) { E.msg = "Every phrase needs its words before publishing. Remove phrases that are not sung."; return redraw(); }
      if (!E.checked.has("text") || !E.checked.has("timing")) { E.msg = "Tick at least the Ge'ez text and the phrase timestamps to publish."; return redraw(); }
      if (!E.source.trim() || /candidate/.test(E.source)) { E.msg = "Name the book you checked the words against."; return redraw(); }
    }
    const meta = {mode:E.mode, occasion:E.occasion.trim().slice(0, 200), note:E.note.trim().slice(0, 400), img:E.img, checked:[...E.checked].filter(f => FIELDS.some(F => F[0] === f))};
    const rec = {item_key:x.u, cat:(row(x) && row(x).cat) || x.c || "wereb-ref", title:x.t.slice(0, 300), lines, source:E.source.trim().slice(0, 500), status};
    if (!W.noMeta) rec.meta = meta;
    E.busy = "Saving…"; E.msg = ""; redraw();
    const {data, error} = await sb().from("zema_texts").upsert(rec, {onConflict:"item_key"}).select().maybeSingle();
    E.busy = "";
    if (error) { E.msg = "Could not save (" + error.message + ")."; return redraw(); }
    W.rows[x.u] = Object.assign({meta:{}}, data); delete W.who[x.u];
    W.msg = data.status === "published" ? "" : status === "published" ? "Saved as a draft: only a verified priest or the admin can publish." : "Saved as a draft.";
    W.ed = null; redraw();
  }
  async function addPhoto(file) {
    const E = W.ed; if (!E) return;
    if (!/^image\//.test(file.type)) { E.msg = "Choose a photo."; return redraw(); }
    try { E.busy = "Uploading the photo…"; redraw(); const a = await window.claude.use("assets"); if (!a || !a.uploadMedia) throw new Error("Sign in and join your parish group first.");
      const up = await a.uploadMedia(file, {type:file.type}); E.img = up.url; E.busy = ""; } catch(e) { E.busy = ""; E.msg = "Could not upload the photo: " + ((e && e.message) || "error"); }
    redraw();
  }
  function fillImgs() { document.querySelectorAll("[data-wrimg]").forEach(el => { if (el.dataset.done) return; el.dataset.done = 1; Promise.resolve(window.__mediaUrl ? window.__mediaUrl(el.dataset.wrimg) : el.dataset.wrimg).then(u => { el.innerHTML = `<img src="${esc(u)}" alt="Melekket for this wereb, from the chanter's book" style="max-width:100%;border-radius:10px;border:1px solid var(--line)">`; }).catch(() => { el.innerHTML = `<p class="note">The photo could not be loaded (members of the parish group can see it).</p>`; }); }); }

  // ---------- matching a wereb someone types or adds ----------
  // strict: same letters in the same order, ignoring punctuation and the letters pronounced alike (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ)
  const HOMO = {"ሐ":"ሀ", "ኀ":"ሀ", "ሠ":"ሰ", "ዐ":"አ", "ፀ":"ጸ"};
  const sNorm = s => String(s || "").replace(/[ሀ-ፚ]/g, c => { const o = c.charCodeAt(0), base = String.fromCharCode(o - (o - 0x1200) % 8), h = HOMO[base]; return h ? String.fromCharCode(h.charCodeAt(0) + (o - 0x1200) % 8) : c; }).replace(/[^ሀ-ፚ\s]+/g, " ").replace(/\s+/g, " ").trim();
  const words = s => sNorm(s).split(" ").filter(Boolean);
  function matches(text) {
    const q = words(text).slice(0, 3); if (q.length < 2 || !W.d) return null;
    const pre = (a, b) => a.length >= 2 && a.every((w, k) => b[k] === w) || b.length >= 2 && b.every((w, k) => a[k] === w);
    const hit = x => { const r = pub(x), first = r ? words(r.lines.find(l => (l.g || "").trim()).g) : []; return pre(q, words(x.inc)) || (r && pre(q, first.slice(0, 3))); };
    const all = W.d.items.filter(hit);
    return {ver:all.filter(pub), src:all.filter(x => !pub(x) && !x.miss)};
  }
  function matchBody(text) {
    load(); if (!W.d) return `<p class="note">Looking for this wereb…</p>`;
    if (!sb()) return `<p class="note" style="margin:0">Sign in to see whether a chanter has confirmed a rendition of this wereb.</p>`;
    loadRows(); if (!W.rows) return `<p class="note">Looking for this wereb…</p>`;
    const M = matches(text);
    if (!M) return `<p class="note" style="margin:0">Type at least the first two Ge'ez words of the wereb to find a confirmed rendition.</p>`;
    const ver = M.ver.map(x => { const r = pub(x); return `<div style="border-top:1px solid var(--line);padding:8px 0"><div style="display:flex;gap:8px;align-items:center"><button class="btn" data-wrx="play" data-i="${x.i}" style="min-width:48px">${playing(x.i) ? "⏸" : "▶"}</button><span style="flex:1">${gz(x.t)}<br><span class="note" style="color:var(--green);font-weight:700">✓ Checked by a chanter</span></span></div>
      ${r.lines.filter(l => (l.g || "").trim()).map(l => `<div class="gz" lang="gez" dir="ltr" style="font-size:18px;line-height:${l.m && Object.keys(l.m).length ? 2.2 : 1.6}">${marked(l)}</div>`).join("")}${r.meta && r.meta.img ? `<div data-wrimg="${esc(r.meta.img)}" style="margin-top:6px"></div>` : ""}
      <button class="btn ghost" data-wrx="open" data-i="${x.i}" style="min-height:40px;margin-top:6px">Open the full entry ›</button></div>`; }).join("");
    const none = M.ver.length ? "" : `<p style="margin:0"><b>The app does not have a confirmed rendition of this wereb yet.</b></p><p class="note" style="margin:4px 0 0">No chanter has checked a recording with these opening words, so the app shows no words, melekket, mode or melody for it.</p>`;
    const src = M.src.length ? `<p class="note" style="margin:10px 0 4px">Not verified: ${M.src.length} recording${M.src.length === 1 ? "" : "s"} on the church's site whose title begins with these words.</p>${M.src.slice(0, 5).map(x => `<button class="chip" data-wrx="open" data-i="${x.i}" style="min-height:40px;margin:0 6px 6px 0">${gz(x.t)}</button>`).join("")}` : "";
    return ver + none + src;
  }
  // for a wereb added in the Werebs list (zema.js vLine): its words, or its title if no words were typed
  const matchCard = l => `<div class="card" style="border:2px solid var(--gold)"><h3 style="margin:0 0 6px">Checked rendition</h3>${matchBody((l.text || "").trim() || l.title)}</div>`;

  // ---------- list ----------
  function vRow(x) {
    return `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:6px 0">
      ${x.miss ? `<span aria-hidden="true" style="width:44px;text-align:center">⊘</span>` : `<button data-wrx="play" data-i="${x.i}" aria-label="${playing(x.i) ? "Pause" : "Play"} ${esc(x.t)}" style="width:44px;height:44px;flex:none;border-radius:50%;border:0;background:${cur === x.i ? "var(--gold)" : "var(--bg)"};color:var(--ink);font-size:18px;cursor:pointer">${playing(x.i) ? "⏸" : "▶"}</button>`}
      <button data-wrx="open" data-i="${x.i}" style="flex:1;min-width:0;text-align:left;border:0;background:transparent;color:var(--ink);cursor:pointer;padding:4px 0">${gz(x.t, "font-size:16px")}<br>${badge(x)}</button></div>`;
  }
  function view() {
    load(); loadRows();
    const intro = `<p class="mute" style="margin:0 0 10px">Each wereb (<span class="gz" lang="gez">ወረብ</span>) recorded by the church's Zema school for Mahlete Tsige, with a page for its Ge'ez text, melekket, pronunciation, mode, occasion and phrase timings. A field shows only once a chanter has entered it, and says whether a verified chanter has checked it.</p>`;
    const src = `<div class="card" style="padding:10px 12px"><b>Sources</b><p class="note" style="margin:2px 0 0">Recordings, titles and headings: Ethiopian Orthodox Tewahedo Church, <a href="https://www.ethiopianorthodox.org/churchmusic/zema%20timehert%20bet/aquaquam.html" target="_blank" rel="noopener">ethiopianorthodox.org</a>, streamed, not copied. Candidate texts: <a href="https://www.awdemehret.org/apps/book/viewBook.php?bid=mt2" target="_blank" rel="noopener">awdemehret.org</a>, unverified. This library has no AI-generated or synthetic chant.</p></div>`;
    if (W.err) return intro + `<div class="card" style="background:var(--bad)">${esc(W.err)}</div>` + src;
    if (!W.d) return intro + `<p class="note">Loading…</p>` + src;
    if (W.open >= 0) { setTimeout(fillImgs, 0); return (W.msg ? `<div class="card" style="background:var(--ok)">${esc(W.msg)}</div>` : "") + vEntry(W.d.items[W.open]); }
    const I = W.d.items, nv = I.filter(pub).length, nd = W.rows ? I.filter(x => row(x) && !pub(x)).length : 0;
    const stats = `<p class="note" style="margin:0 0 10px">${I.length} wereb recordings · ${sb() ? `${nv} checked by a chanter${canEdit() ? ` · ${nd} drafts` : ""}` : "sign in to see which are checked"} · ${I.filter(x => x.cand).length} with a candidate text · ${I.filter(x => x.miss).length} missing on the source site</p>`;
    const find = `<div class="card" style="padding:10px 12px"><label for="wrQ"><b>Find a wereb</b></label><p class="note" style="margin:2px 0 6px">Type its first Ge'ez words. You get the checked rendition, or are told there is none yet.</p><input id="wrQ" class="gz" lang="gez" dir="ltr" value="${esc(W.q)}" placeholder="e.g. ጽጌ አስተርአየ" style="width:100%;font-size:18px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"><div id="wrRes" style="margin-top:8px">${W.q.trim() ? matchBody(W.q) : ""}</div></div>`;
    const f = I[W.feat];
    const feat = f ? `<div class="card" style="border:2px solid var(--gold)"><div class="note">Starter entry, open for a chanter to check</div>${vRow(f)}</div>` : "";
    const Yi = Math.min(W.y, W.d.years.length - 1), list = I.filter(x => x.y === Yi);
    let lastW = -1;
    const body = `<div class="seg" role="group" aria-label="Year" style="flex-wrap:wrap;margin-bottom:10px">${W.d.years.map((y, i) => `<button data-wrx="year" data-v="${i}" aria-pressed="${i === Yi}">Year ${i + 1} · ${I.filter(x => x.y === i).length}</button>`).join("")}</div>
      <div class="card">${list.map(x => { const h = x.w !== lastW ? `<div class="note gz" lang="gez" style="margin-top:10px;font-weight:700">${esc(W.d.weeks[x.y][x.w])}</div>` : ""; lastW = x.w; return h + vRow(x); }).join("") || `<p class="note">No werebs listed for this year on the source page.</p>`}</div>`;
    setTimeout(fillImgs, 0);
    return intro + stats + (W.msg ? `<div class="card" style="background:var(--ok)">${esc(W.msg)}</div>` : "") + (W.rowsErr ? `<div class="card" style="background:var(--bad)">${esc(W.rowsErr)}</div>` : "") + find + feat + body + src;
  }

  function click(t) {
    const d = t.dataset; if (d.wrx == null) return false;
    const a = d.wrx, x = d.i != null && W.d ? W.d.items[+d.i] : null;
    if (!W.d && a !== "known") return true;
    if (a === "play") { if (playing(x.i)) au.pause(); else play(x); redraw(); return true; }
    if (a === "toggle") { if (au && cur === x.i && !au.paused) au.pause(); else if (au && cur === x.i) { const p = au.play(); if (p && p.catch) p.catch(() => {}); } else play(x); return true; }
    if (a === "replay") { stopAt = 0; play(x, 0); return true; }
    if (a === "ph") { play(x, +d.a, +d.b); return true; }
    if (a === "open") { W.open = x.i; W.msg = ""; if (A().z.sub !== "wref") { A().z.sub = "wref"; } A().draw(); window.scrollTo(0, 0); return true; }
    if (a === "back") { W.open = -1; W.ed = null; W.msg = ""; redraw(); return true; }
    if (a === "year") { W.y = +d.v; redraw(); return true; }
    if (a === "edit") { openEdit(x); redraw(); return true; }
    if (a === "edcancel") { W.ed = null; redraw(); return true; }
    if (a === "edadd") { const L = W.ed.lines, last = L[L.length - 1]; L.push({t0:last ? last.t1 : 0, t1:(last ? last.t1 : 0) + 5, g:"", p:"", en:"", m:{}}); redraw(); return true; }
    if (a === "eddel") { if (W.ed.lines.length > 1) W.ed.lines.splice(+d.v, 1); redraw(); return true; }
    if (a === "edph") { const l = W.ed.lines[+d.v]; play(W.d.items[W.ed.i], +l.t0, +l.t1); return true; }
    if (a === "save") { save(d.v); return true; }
    if (a === "known") { stop(); W.ed = null; W.rows = null; return true; }   // zema.js's [data-zsaved] handler opens Known zemas
    return false;
  }
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "wrQ") { W.q = t.value; const r = document.getElementById("wrRes"); if (r) { r.innerHTML = W.q.trim() ? matchBody(W.q) : ""; fillImgs(); } return; }
    if (t.id === "wrBar" && au) { au.currentTime = +t.value; return; }
    const k = t.dataset && t.dataset.wre; if (!k || !W.ed) return;
    if (k === "ck") { if (t.checked) W.ed.checked.add(t.dataset.v); else W.ed.checked.delete(t.dataset.v); return; }
    if (k === "img") return;
    if (t.dataset.i != null) { const l = W.ed.lines[+t.dataset.i]; l[k] = k === "t0" || k === "t1" ? (parseFloat(t.value) || 0) : t.value; } else W.ed[k] = t.value;
  });
  document.addEventListener("change", e => { const t = e.target; if (t.dataset && t.dataset.wre === "img" && t.files && t.files[0]) addPhoto(t.files[0]); else if (t.dataset && t.dataset.wre === "mode" && W.ed) W.ed.mode = t.value; });
  const home = () => { W.open = -1; W.ed = null; W.msg = ""; };
  return {view, click, stop, home, matchCard, _sNorm:sNorm, _matches:matches, _state:W, _fstate:fstate};
})();
