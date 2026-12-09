// Teaching the zema AI (step 1 of 3): training data that judges like a priest.
// Students switch on "Help teach the AI" (off by default). Then each sung line that gets a score is also kept for
// training: the recording (private bucket 'ai'), what the app measured, and which reference line it was.
// Priests rate those takes blind (1-10, without seeing the app's score). The admin downloads takes + ratings for
// scripts/train-rater.py. Needs supabase/update-22-ai-training.sql. Nothing is uploaded with the switch off.
var AITRAIN = (function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KEY = "geez-ai-consent", DAYKEY = "geez-ai-day", MAXDAY = 80;
  const sb = () => window.GEEZ_SB || null, acct = () => (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {});
  const on = () => { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
  const setOn = v => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {} };
  let O = null, roleP = null;
  function role() { if (roleP) return roleP; const a = acct(); if (!sb() || !a.uid) return Promise.resolve("");
    roleP = sb().from("profiles").select("role").eq("id", a.uid).maybeSingle().then(r => (r.data && r.data.role) || "", () => ""); return roleP; }
  function dayCount(add) { const d = new Date().toISOString().slice(0, 10); let o = {}; try { o = JSON.parse(localStorage.getItem(DAYKEY) || "{}"); } catch (e) {}
    if (o.d !== d) o = {d, n:0}; if (add) { o.n++; try { localStorage.setItem(DAYKEY, JSON.stringify(o)); } catch (e) {} } return o.n; }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "x" + Date.now().toString(36) + Math.random().toString(36).slice(2));

  // ---------- collecting (called by the Sing screen after a line is scored) ----------
  // c: {key, line, src, a, b, title, words, take (File with .contour), refC, score}
  async function collect(c) {
    try {
      const a = acct(); if (!on() || !sb() || !a.signedIn || !a.member || !c || !c.take || !c.take.contour) return;
      if (dayCount() >= MAXDAY) return;
      const Z = window.ZEMA && ZEMA._api; if (!Z) return;
      const takeC = c.take.contour, refC = c.refC || null;
      const feats = {v:1, take:Z.encC(takeC), ref:refC ? Z.encC(refC) : null, dur:c.take.dur || 0, quality:c.take.quality && c.take.quality.issues ? c.take.quality.issues.map(i => i[0]) : []};
      if (refC) { try { const r = Z.detailed(refC, takeC); if (!r.err) Object.keys(r).forEach(k => { if (typeof r[k] === "number" && isFinite(r[k])) feats[k] = Math.round(r[k] * 1000) / 1000; }); } catch (e) {} }
      const blob = c.take, ext = /webm/.test(blob.type) ? "webm" : /ogg/.test(blob.type) ? "ogg" : /wav/.test(blob.type) ? "wav" : "m4a";
      if (blob.size > 5 * 1024 * 1024) return;
      const path = a.uid + "/" + uuid() + "." + ext;
      const up = await sb().storage.from("ai").upload(path, blob, {contentType:blob.type || "audio/mp4", upsert:false});
      if (up.error) { warn(up.error); return; }
      const row = {item_key:String(c.key || c.title || "").slice(0, 400) || "unknown", line:Math.max(0, Math.min(999, c.line | 0)),
        ref:{src:String(c.src || "").slice(0, 600), a:+(+c.a || 0).toFixed(2), b:+(+c.b || 0).toFixed(2), title:String(c.title || "").slice(0, 200), words:String(c.words || "").slice(0, 300)},
        feats, app_score:c.score == null ? null : Math.max(0, Math.min(100, Math.round(c.score))), audio:path, consent_v:1};
      const ins = await sb().from("ai_takes").insert(row);
      if (ins.error) { await sb().storage.from("ai").remove([path]).catch(() => {}); warn(ins.error); return; }
      dayCount(true);
    } catch (e) { warn(e); }
  }
  let warned = false;
  function warn(e) { if (warned) return; warned = true; const m = (e && e.message) || String(e); if (/ai_takes|relation|bucket/i.test(m)) console.warn("Teach the AI needs supabase/update-22-ai-training.sql"); else console.warn("Teach the AI:", m); }

  // ---------- the screen ----------
  function open(tab) {
    O = {tab:tab || "me", msg:"", busy:"", queue:null, i:0, r:null, parts:[], note:"", mine:null, stats:null, role:""};
    let el = document.getElementById("aiOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "aiOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Teach the AI");
    el.style.cssText = "position:fixed;inset:0;z-index:86;background:var(--bg);color:var(--ink);overflow:auto";
    document.body.appendChild(el); el.addEventListener("click", click); el.addEventListener("input", e => { if (e.target.id === "aiNote" && O) O.note = e.target.value; });
    draw(); role().then(r => { if (!O) return; O.role = r; draw(); if (O.tab === "rate") loadQueue(); });
    loadMine();
  }
  function close() { const el = document.getElementById("aiOv"); if (el) el.remove(); stopAudio(); O = null; }
  let AU = null; function stopAudio() { if (AU) { try { AU.pause(); } catch (e) {} AU = null; } }
  async function loadMine() { const a = acct(); if (!sb() || !a.uid) return; const r = await sb().from("ai_takes").select("id", {count:"exact", head:true}).eq("student", a.uid);
    if (!O) return; O.mine = r.error ? null : r.count || 0; if (r.error) O.err = r.error.message; draw(); }
  async function loadQueue() {
    const a = acct(); if (!sb() || !O) return; O.busy = "Loading takes…"; draw();
    const [t, mine] = await Promise.all([sb().from("ai_takes").select("id,student,item_key,line,ref,audio,created_at").neq("student", a.uid).order("created_at", {ascending:false}).limit(60),
      sb().from("ai_ratings").select("take_id").eq("rater", a.uid).limit(5000)]);
    if (!O) return; O.busy = "";
    if (t.error) { O.msg = /ai_takes|relation/i.test(t.error.message) ? "This needs the database update (update-22)." : t.error.message; return draw(); }
    const done = new Set((mine.data || []).map(x => x.take_id)); O.queue = (t.data || []).filter(x => !done.has(x.id)); O.i = 0; O.r = null; O.parts = []; O.note = ""; draw();
  }
  async function loadStats() {
    if (!sb() || !O) return; O.busy = "Counting…"; draw();
    const [t, r] = await Promise.all([sb().from("ai_takes").select("id", {count:"exact", head:true}), sb().from("ai_ratings").select("take_id,rater")]);
    if (!O) return; O.busy = ""; const R = r.data || [], takes = new Set(R.map(x => x.take_id));
    O.stats = {takes:t.count || 0, ratings:R.length, rated:takes.size, raters:new Set(R.map(x => x.rater)).size}; draw();
  }
  async function exportAll() {
    if (!sb() || !O) return; O.busy = "Preparing the download…"; draw();
    const all = [], rat = []; let from = 0;
    while (true) { const r = await sb().from("ai_takes").select("*").order("created_at").range(from, from + 499); if (r.error) { O.busy = ""; O.msg = r.error.message; return draw(); } all.push(...r.data); if (r.data.length < 500) break; from += 500; }
    from = 0; while (true) { const r = await sb().from("ai_ratings").select("*").range(from, from + 999); if (r.error) break; rat.push(...r.data); if (r.data.length < 1000) break; from += 1000; }
    // student ids are replaced by short random labels so the file can be shared with whoever trains the model
    const lab = {}; let k = 0; const L = id => lab[id] || (lab[id] = "s" + (++k));
    const takes = all.map(t => Object.assign({}, t, {student:L(t.student)})), ratings = rat.map(r => Object.assign({}, r, {rater:L(r.rater)}));
    const blob = new Blob([JSON.stringify({v:1, exported:new Date().toISOString(), takes, ratings})], {type:"application/json"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "geez-ai-training-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
    O.busy = ""; O.msg = `Downloaded ${takes.length} takes and ${ratings.length} ratings (audio stays in the private store; the file names its paths).`; draw();
  }
  async function deleteMine() {
    const a = acct(); if (!sb() || !a.uid) return; O.busy = "Deleting…"; draw();
    let paths = [], from = 0; while (true) { const r = await sb().from("ai_takes").select("audio").eq("student", a.uid).range(from, from + 999); if (r.error) break; paths.push(...r.data.map(x => x.audio).filter(Boolean)); if (r.data.length < 1000) break; from += 1000; }
    for (let i = 0; i < paths.length; i += 100) await sb().storage.from("ai").remove(paths.slice(i, i + 100)).catch(() => {});
    const d = await sb().from("ai_takes").delete().eq("student", a.uid);
    if (!O) return; O.busy = ""; O.confirmDel = false; O.msg = d.error ? "Not deleted: " + d.error.message : "All the takes you gave were deleted."; loadMine(); draw();
  }
  async function play(kind) {
    stopAudio(); const t = O.queue && O.queue[O.i]; if (!t) return;
    try {
      if (kind === "take") { const s = await sb().storage.from("ai").createSignedUrl(t.audio, 600); if (s.error) throw s.error; AU = new Audio(s.data.signedUrl); AU.play(); }
      else { let src = t.ref.src; if (/^sb:/.test(src) && window.__mediaUrl) src = await window.__mediaUrl(src); AU = new Audio(src); AU.currentTime = t.ref.a || 0; const end = t.ref.b || 0;
        AU.addEventListener("timeupdate", () => { if (AU && end && AU.currentTime >= end) AU.pause(); }); AU.play(); }
    } catch (e) { O.msg = "Couldn't play: " + ((e && e.message) || e); draw(); }
  }
  async function submit() {
    const t = O.queue && O.queue[O.i]; if (!t || !O.r) return; O.busy = "Saving…"; draw();
    const r = await sb().from("ai_ratings").insert({take_id:t.id, overall:O.r, parts:O.parts.slice().sort(), note:(O.note || "").slice(0, 300)});
    if (!O) return; O.busy = "";
    if (r.error) { O.msg = "Not saved: " + r.error.message; return draw(); }
    stopAudio(); O.queue.splice(O.i, 1); O.r = null; O.parts = []; O.note = ""; O.msg = "Saved. Thank you."; draw();
  }
  function click(e) {
    const t = e.target.closest("[data-ai]"); if (!t || !O) return; const a = t.dataset.ai, v = t.dataset.v;
    if (a === "close") return close();
    if (a === "tab") { O.tab = v; O.msg = ""; draw(); if (v === "rate" && !O.queue) loadQueue(); if (v === "admin" && !O.stats) loadStats(); return; }
    if (a === "on") { setOn(v === "1"); O.msg = v === "1" ? "Thank you. From now on, each line you sing and get a score for is also kept for training." : "Switched off. Nothing more is uploaded."; return draw(); }
    if (a === "del") { if (!O.confirmDel) { O.confirmDel = true; return draw(); } return deleteMine(); }
    if (a === "nodel") { O.confirmDel = false; return draw(); }
    if (a === "play") return play(v);
    if (a === "r") { O.r = +v; return draw(); }
    if (a === "part") { const q = +v; O.parts = O.parts.includes(q) ? O.parts.filter(x => x !== q) : O.parts.concat(q); return draw(); }
    if (a === "skip") { stopAudio(); if (O.queue && O.queue.length) { O.queue.push(O.queue.splice(O.i, 1)[0]); } O.r = null; O.parts = []; O.note = ""; return draw(); }
    if (a === "save") return submit();
    if (a === "reload") return loadQueue();
    if (a === "export") return exportAll();
  }
  function draw() {
    const el = document.getElementById("aiOv"); if (!el || !O) return; const A = acct(), priest = O.role === "priest" || A.admin;
    const tabs = [["me", "Help teach"]].concat(priest ? [["rate", "Rate takes"]] : []).concat(A.admin ? [["admin", "Training data"]] : []);
    let h = `<div style="max-width:640px;margin:0 auto;padding:12px 16px 40px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><button class="btn ghost" data-ai="close" style="min-height:44px">‹ Back</button><h2 style="margin:0;font-size:20px">🤖 Teach the AI</h2></div>
      ${tabs.length > 1 ? `<div class="seg" role="tablist" style="margin-bottom:12px">${tabs.map(([k, l]) => `<button data-ai="tab" data-v="${k}" aria-pressed="${O.tab === k}">${l}</button>`).join("")}</div>` : ""}
      ${O.msg ? `<p class="note" role="status" style="margin:0 0 10px">${esc(O.msg)}</p>` : ""}${O.busy ? `<p class="note"><span class="qspin"></span> ${esc(O.busy)}</p>` : ""}`;
    if (!A.signedIn || !A.member) h += `<div class="card"><p style="margin:0">Sign in (Me → Profile) to help teach the AI or to rate takes.</p></div>`;
    else if (O.tab === "me") {
      const isOn = on();
      h += `<div class="card"><b>The goal</b><p class="note" style="margin:4px 0 0">An AI that hears your zema and rates it the way a priest would. It learns from real takes that priests have rated. The more takes and ratings, the better it judges.</p></div>
        <div class="card" style="margin-top:12px"><b>Help teach the AI</b>
        <p class="note" style="margin:4px 0 10px">When this is on, each line you sing and get a score for is also kept for training: your recording of that line, the app's measurements and which line it was. Only you, priests and the app admin can hear it. Priests rate it without seeing your score. It is used only to train the zema rater for this app, never shared publicly. You can switch off and delete everything at any time.</p>
        <div class="seg"><button data-ai="on" data-v="0" aria-pressed="${!isOn}">Off</button><button data-ai="on" data-v="1" aria-pressed="${isOn}">On, use my takes</button></div>
        <p class="note" style="margin:10px 0 0">${O.mine == null ? "" : `Takes you have given: <b>${O.mine}</b>`}</p>
        ${O.mine ? (O.confirmDel ? `<p style="margin:8px 0 0">Delete all ${O.mine} takes you gave, and their ratings? <button class="btn" data-ai="del" style="min-height:40px">Yes, delete</button> <button class="btn ghost" data-ai="nodel" style="min-height:40px">No</button></p>` : `<button class="btn ghost" data-ai="del" style="margin-top:8px;min-height:40px">Delete all my given takes</button>`) : ""}</div>`;
    } else if (O.tab === "rate") {
      const t = O.queue && O.queue[O.i];
      if (!O.queue) h += "";
      else if (!t) h += `<div class="card"><p style="margin:0">No takes waiting for your rating. <button class="btn ghost" data-ai="reload" style="min-height:40px">Check again</button></p></div>`;
      else h += `<div class="card"><p class="note" style="margin:0 0 4px">${O.queue.length} take${O.queue.length === 1 ? "" : "s"} waiting · rate as you would in class. The app's score is hidden.</p>
        <b>${esc(t.ref.title || t.item_key)}</b> · line ${t.line + 1}${t.ref.words ? `<p class="gz" style="margin:6px 0 0;font-size:18px">${esc(t.ref.words)}</p>` : ""}
        <div style="display:flex;gap:8px;margin:12px 0;flex-wrap:wrap"><button class="btn ghost" data-ai="play" data-v="ref" style="flex:1;min-height:48px">🎧 The teacher</button><button class="btn" data-ai="play" data-v="take" style="flex:1;min-height:48px">▶ The student</button></div>
        <p style="margin:6px 0"><b>How close to the teacher?</b> 1 = not the melody, 10 = as a teacher would sing it</p>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${[1,2,3,4,5,6,7,8,9,10].map(n => `<button data-ai="r" data-v="${n}" aria-pressed="${O.r === n}" style="min-height:48px;border-radius:12px;border:1px solid var(--line);font:inherit;font-weight:800;cursor:pointer;background:${O.r === n ? "var(--red)" : "var(--card)"};color:${O.r === n ? "light-dark(#fff,#2a0006)" : "var(--ink)"}">${n}</button>`).join("")}</div>
        <p style="margin:12px 0 6px">Where was it wrong? <span class="note">(optional, tap the parts of the line)</span></p>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${["Start", "2nd quarter", "3rd quarter", "End"].map((l, q) => `<button data-ai="part" data-v="${q}" aria-pressed="${O.parts.includes(q)}" style="min-height:44px;border-radius:10px;border:1px solid var(--line);font:inherit;cursor:pointer;background:${O.parts.includes(q) ? "var(--ink)" : "var(--card)"};color:${O.parts.includes(q) ? "var(--bg)" : "var(--ink)"}">${l}</button>`).join("")}</div>
        <label class="note" style="display:block;margin-top:10px">Note (optional)<input id="aiNote" maxlength="300" value="${esc(O.note)}" placeholder="e.g. rushed the end, wrong mode" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"></label>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-ai="save" style="flex:2;min-height:52px" ${O.r ? "" : "disabled"}>Save rating</button><button class="btn ghost" data-ai="skip" style="flex:1;min-height:52px">Skip</button></div></div>`;
    } else if (O.tab === "admin") {
      const s = O.stats;
      h += `<div class="card"><b>Training data</b>${s ? `<p style="margin:6px 0">${s.takes} takes given · ${s.rated} rated (${s.ratings} ratings from ${s.raters} priest${s.raters === 1 ? "" : "s"})</p>
        <p class="note" style="margin:0 0 8px">Training starts to mean something at about 300 rated takes; 50 are enough for a first check. Rated by two priests is best: it shows how much priests agree with each other.</p>` : ""}
        <button class="btn" data-ai="export" style="min-height:48px">⬇ Download takes + ratings (JSON)</button>
        <p class="note" style="margin:8px 0 0">Then run <code>python3 scripts/train-rater.py &lt;file&gt;</code>. The new rater replaces the current score only if it agrees with priests better on takes it has not seen.</p></div>`;
    }
    el.innerHTML = h + `</div>`;
  }
  // ---------- step 2: the trained rater (data/ai/rater.json, written by scripts/train-rater.py only when it beats the
  // current score on held-out takes). Until that file exists, nothing changes. Same measurements as collect() uses.
  let RT = null, rtP = null;
  function loadRater() { if (rtP) return rtP; rtP = fetch("data/ai/rater.json", {cache:"no-cache"}).then(r => r.ok ? r.json() : null).then(j => { RT = j && j.v === 1 && Array.isArray(j.w) ? j : null; return RT; }, () => null); return rtP; }
  function rate(refC, takeC) {
    if (!RT || !refC || !takeC) return null; const Z = window.ZEMA && ZEMA._api; if (!Z) return null;
    let r; try { r = Z.detailed(refC, takeC); } catch (e) { return null; } if (!r || r.err) return null;
    let y = RT.b; RT.feats.forEach((k, j) => { let v = typeof r[k] === "number" && isFinite(r[k]) ? r[k] : RT.fill[j]; y += (v - RT.mu[j]) / RT.sd[j] * RT.w[j]; });
    return Math.max(0, Math.min(100, Math.round((Math.max(1, Math.min(10, y)) - 1) / 9 * 100)));
  }
  loadRater();
  return {collect, open, close, on, _setOn:setOn, rate, rater:() => RT, _setRater:j => { RT = j; }};
})();
