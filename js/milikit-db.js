// Milikit library (Phase 1) and reference recordings (Phase 2 foundation). Supabase: milikit, milikit_recordings
// (supabase/update-25-milikit.sql). Every field shows whether it is entered and whether a qualified Zema teacher
// (verified priest or admin) has verified it. The app fills in nothing itself; empty fields say "not entered".
// Recordings: uploaded by teachers with performer, attribution and permission; AI-training permission is separate and
// off by default. Pitch: a quick in-app measurement on upload ("browser"), replaced by the librosa pYIN analysis when
// the admin runs scripts/analyse-milikit.py. Measurements describe a recording; they are not a correct melody, and
// several recordings of one milikit are kept side by side so natural variation stays visible.
var ZMDB = (function(){
  const A = () => ZEMA._api, esc = s => A().esc(s);
  const sb = () => window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().signedIn && GEEZ_ACCOUNT.sb;
  const me = () => (window.SOCIAL && SOCIAL.me && SOCIAL.me()) || {};
  const isAdmin = () => !!(window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().admin);
  const teacher = () => isAdmin() || me().role === "priest", vteacher = () => isAdmin() || (me().role === "priest" && me().verified);
  const M = {list:null, recs:{}, err:"", load:false, q:"", mode:"", open:"", edit:null, up:null, msg:"", busy:"", who:{}, rate:1, loop:false};
  const redraw = () => { if (A().z.sub === "mdb") A().draw(); };
  const MODES = ["ግዕዝ", "ዕዝል", "አራራይ"];
  const PERM = {performer_consent:"The performer agreed to this use", own_recording:"My own recording", published_source_link:"Published source (linked, not copied)", licensed:"Licensed (licence named in the note)"};
  const FIELDS = [["symbol", "Ge'ez notation sign", "gz"], ["names", "Name and alternative spellings", "list"], ["mode", "Mode", "mode"], ["source_ms", "Source manuscript", ""], ["source_phrase", "Original Ge'ez source phrase", "gz"], ["syllables", "Associated syllables", "list"], ["ornament", "Vocal ornamentation", "long"], ["variations", "Acceptable melodic variations", "long"], ["ref", "Research reference", "long"], ["notes", "Notes", "long"]];
  const gz = s => `<span class="gz" lang="gez" dir="ltr">${esc(s)}</span>`;

  async function load(force) {
    if (!sb() || M.load || (M.list && !force)) return; M.load = true;
    const r = await sb().from("milikit").select("*").order("id").limit(2000);
    M.load = false;
    if (r.error) { M.err = /milikit|relation|schema/i.test(r.error.message) ? "The milikit tables are not in the database yet. The admin runs supabase/update-25-milikit.sql in Supabase (SQL Editor)." : "Couldn't load the milikit library (" + r.error.message + ")."; M.list = []; return redraw(); }
    M.err = ""; M.list = r.data || [];
    const c = await sb().from("milikit_recordings").select("id,milikit_id,status").limit(5000);
    M.count = {}; (c.data || []).forEach(x => { M.count[x.milikit_id] = (M.count[x.milikit_id] || 0) + 1; });
    redraw();
  }
  async function loadRecs(id) {
    const r = await sb().from("milikit_recordings").select("*").eq("milikit_id", id).order("created_at");
    M.recs[id] = r.error ? [] : r.data; redraw();
  }
  function who(u) { if (!u) return ""; if (M.who[u] === undefined) { M.who[u] = ""; sb().rpc("milikit_verifier", {u}).then(r => { if (r.data) { M.who[u] = r.data; redraw(); } }, () => {}); } return M.who[u]; }
  const badge = (st, by, at) => st === "verified" ? `<span class="note" style="color:var(--green);font-weight:700">✓ Verified${by && who(by) ? " by " + esc(who(by)) : ""}${at ? " · " + new Date(at).toLocaleDateString() : ""}</span>` : `<span class="note" style="color:var(--gold-ink);font-weight:700">Unverified</span>`;
  const empty = v => v == null || v === "" || (Array.isArray(v) && !v.length);
  const show = (f, v) => empty(v) ? `<span class="note">not entered</span>` : f[2] === "list" ? v.map(x => /[ሀ-፿]/.test(x) ? gz(x) : esc(x)).join(" · ") : f[2] === "gz" || f[2] === "mode" ? gz(v) : `<span style="white-space:pre-line">${esc(v)}</span>`;

  // ---------- list ----------
  function vList() {
    const L = (M.list || []).filter(x => (!M.mode || x.mode === M.mode) && (!M.q.trim() || [x.id, x.symbol, x.source_phrase, ...(x.names || []), ...(x.syllables || [])].join(" ").toLowerCase().includes(M.q.trim().toLowerCase())));
    const nv = (M.list || []).filter(x => x.status === "verified").length;
    return `<p class="note" style="margin:0 0 10px">${(M.list || []).length} milikit · ${nv} verified by a teacher · ${Object.values(M.count || {}).reduce((a, b) => a + b, 0)} reference recordings</p>
      <div class="card" style="padding:10px 12px"><label for="mdbQ" class="note">Search by ID, sign, name, syllable or source phrase</label><input id="mdbQ" value="${esc(M.q)}" placeholder="e.g. G269" style="width:100%;font-size:17px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px">
      <div class="seg" role="group" aria-label="Mode" style="flex-wrap:wrap;margin-top:8px">${[["", "All modes"], ...MODES.map(m => [m, m])].map(([v, t]) => `<button data-mdx="mode" data-v="${v}" aria-pressed="${M.mode === v}" class="${v ? "gz" : ""}">${t}</button>`).join("")}</div></div>
      <div class="card">${L.map(x => `<button data-mdx="open" data-v="${esc(x.id)}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);padding:10px 0;cursor:pointer;min-height:56px">
        <span style="min-width:64px;font-weight:800">${esc(x.id)}</span><span style="flex:1;min-width:0">${x.symbol ? gz(x.symbol) + " " : ""}${x.names && x.names[0] ? esc(x.names[0]) : `<span class="note">no name entered</span>`}${x.mode ? " · " + gz(x.mode) : ""}<br>${badge(x.status)} <span class="note">· ${M.count[x.id] || 0} recording${M.count[x.id] === 1 ? "" : "s"}${x.ref_checked ? "" : " · ID not yet checked against its reference"}</span></span><span aria-hidden="true">›</span></button>`).join("") || `<p class="note">Nothing found.</p>`}</div>
      ${teacher() ? `<div class="card"><label class="note" for="mdbNew">Add a milikit (teachers): its unique ID</label><div style="display:flex;gap:8px;margin-top:4px"><input id="mdbNew" placeholder="e.g. a research or book ID" style="flex:1;font-size:16px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"><button class="btn" data-mdx="add">Add</button></div></div>` : ""}`;
  }

  // ---------- one milikit ----------
  function vEntry(x) {
    const R = M.recs[x.id]; if (R === undefined) { M.recs[x.id] = null; loadRecs(x.id); }
    const head = `<button class="btn ghost" data-mdx="back" style="min-height:40px;margin-bottom:10px">‹ All milikit</button>
      <div class="card"><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><h3 style="margin:0;flex:1">${esc(x.id)} ${x.symbol ? gz(x.symbol) : ""}</h3>${badge(x.status, x.verified_by, x.verified_at)}</div>
      ${x.ref_checked ? "" : `<p class="note" style="margin:6px 0 0;color:var(--gold-ink)">This ID has not yet been checked against its research reference.</p>`}</div>`;
    if (M.edit && M.edit.id === x.id) return head + vEdit();
    const fields = FIELDS.map(f => `<div style="display:flex;gap:10px;border-top:1px solid var(--line);padding:8px 0;flex-wrap:wrap"><b style="min-width:200px;flex:0 0 200px">${f[1]}</b><span style="flex:1;min-width:160px">${show(f, x[f[0]])}</span></div>`).join("");
    const acts = teacher() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${x.status === "unverified" || vteacher() ? `<button class="btn ghost" data-mdx="edit">✎ Edit fields</button>` : ""}${vteacher() ? `<button class="btn ${x.status === "verified" ? "ghost" : ""}" data-mdx="verify" data-v="${x.status === "verified" ? "unverified" : "verified"}">${x.status === "verified" ? "Mark unverified" : "✓ Verify this entry"}</button>` : ""}</div>` : "";
    const recs = R == null ? `<p class="note">Loading recordings…</p>` : R.length ? R.map(vRec).join("") : `<p class="note">No reference recordings yet.${teacher() ? " Add one below." : " A teacher adds them."}</p>`;
    return head + `<div class="card">${fields}${acts}</div>
      <h3>Reference recordings</h3>
      <div class="card" style="padding:8px 12px"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="note">Speed (pitch stays the same):</span>${[0.5, 0.75, 1].map(r => `<button class="chip" data-mdx="rate" data-v="${r}" aria-pressed="${M.rate === r}" style="min-height:40px">${r}×</button>`).join("")}<label style="display:flex;gap:6px;align-items:center;min-height:40px"><input type="checkbox" data-mdx-loop ${M.loop ? "checked" : ""}> Repeat</label></div></div>
      ${recs}${teacher() ? vUpload(x) : ""}`;
  }
  function contourSvg(a) {
    const c = a && (a.contour_st || a.contour); if (!c || !c.length) return "";
    const v = c.filter(y => y != null); if (v.length < 3) return "";
    const lo = Math.min(...v) - 1, hi = Math.max(...v) + 1, n = c.length, X = i => (i / (n - 1) * 600).toFixed(1), Y = s => (110 - (s - lo) / (hi - lo) * 100 - 5).toFixed(1);
    let d = "", pen = false; c.forEach((y, i) => { if (y == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i) + " " + Y(y) + " "; pen = true; });
    let grid = ""; for (let k = Math.ceil(lo); k <= hi; k += 2) grid += `<line x1="0" x2="600" y1="${Y(k)}" y2="${Y(k)}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>`;
    return `<svg viewBox="0 0 600 110" preserveAspectRatio="none" role="img" aria-label="Pitch contour of this recording" style="width:100%;height:100px;background:var(--bg);border-radius:10px;margin-top:6px">${grid}<path d="${d}" fill="none" stroke="var(--red)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function vRec(r) {
    const a = r.analysis || {}, eng = r.analysis_status === "librosa" ? a.engine : r.analysis_status === "browser" ? "quick in-app measurement (librosa analysis pending)" : r.analysis_status === "failed" ? "analysis failed" + (a.error ? ": " + a.error : "") : "not analysed yet";
    const span = r.t0 != null ? `${(+r.t0).toFixed(2)}–${(+r.t1).toFixed(2)} s` : "whole recording";
    const facts = a.notes ? `${a.notes.length} steady-pitch stretches · ${(a.changes || []).length} pitch changes · range ${(() => { const v = (a.contour_st || []).filter(y => y != null); return v.length ? (Math.max(...v) - Math.min(...v)).toFixed(1) : "–"; })()} semitones${a.tempo && a.tempo.bpm ? ` · pulse estimate ${a.tempo.bpm} bpm (may not apply to free-rhythm chant)` : ""}` : "";
    const can = vteacher() || (isAdmin()), del = isAdmin() || r.uploaded_by === (GEEZ_ACCOUNT.state().uid);
    return `<div class="card"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" data-mdx="play" data-v="${r.id}" style="min-width:110px">${playing(r.id) ? "⏸ Pause" : "▶ Play"}</button><span style="flex:1;min-width:160px"><b>${esc(r.performer)}</b>${r.performer_role ? ` · ${esc(r.performer_role)}` : ""}${r.school ? ` · ${esc(r.school)}` : ""}<br><span class="note">${span}</span></span>${badge(r.status, r.verified_by, r.verified_at)}</div>
      ${contourSvg(a)}${facts ? `<p class="note" style="margin:4px 0 0">${facts}</p>` : ""}
      <p class="note" style="margin:4px 0 0">Pitch: ${esc(eng)}. Measured from this recording only; other performers may sing it differently and still correctly.</p>
      <p class="note" style="margin:4px 0 0">Source: ${esc(r.attribution)}${r.source_url ? ` · <a href="${esc(r.source_url)}" target="_blank" rel="noopener">link</a>` : ""} · Permission: ${esc(PERM[r.permission] || r.permission)}${r.permission_note ? " (" + esc(r.permission_note) + ")" : ""} · AI training: ${r.ai_training_ok ? "allowed" : "not allowed"}</p>
      ${can || del ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${can ? `<button class="btn ghost" data-mdx="rverify" data-v="${r.id}" data-s="${r.status === "verified" ? "unverified" : "verified"}" style="min-height:40px">${r.status === "verified" ? "Mark unverified" : "✓ Verify recording"}</button>` : ""}${del ? `<button class="btn ghost" data-mdx="rdel" data-v="${r.id}" style="min-height:40px">Delete</button>` : ""}</div>` : ""}</div>`;
  }

  // ---------- teacher: edit fields ----------
  function vEdit() {
    const E = M.edit, inp = (k, v, ph, cls) => `<input data-mde="${k}" value="${esc(v)}" placeholder="${esc(ph)}" ${cls ? 'class="gz" lang="gez" dir="ltr"' : ""} style="width:100%;font-size:16px;padding:9px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">`;
    const ta = (k, v, ph) => `<textarea data-mde="${k}" rows="3" placeholder="${esc(ph)}" style="width:100%;font-size:15px;padding:9px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${esc(v)}</textarea>`;
    return `<div class="card"><p class="note" style="margin-top:0">Enter only what your source or your teaching tradition states. Leave a field empty rather than guess. ${vteacher() ? "" : "A verified teacher must verify the entry before it counts as checked."}</p><div style="display:grid;gap:10px">
      <label class="note">Ge'ez notation sign${inp("symbol", E.symbol, "as written in the book", 1)}</label>
      <label class="note">Name and alternative spellings (separate with commas)${inp("names", E.names, "", 0)}</label>
      <label class="note">Mode<select data-mde="mode" style="width:100%;font-size:16px;padding:9px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"><option value="">Not entered</option>${MODES.map(m => `<option ${E.mode === m ? "selected" : ""}>${m}</option>`).join("")}</select></label>
      <label class="note">Source manuscript${inp("source_ms", E.source_ms, "shelfmark, folio", 0)}</label>
      <label class="note">Original Ge'ez source phrase${inp("source_phrase", E.source_phrase, "", 1)}</label>
      <label class="note">Associated syllables (separate with commas)${inp("syllables", E.syllables, "", 1)}</label>
      <label class="note">Vocal ornamentation${ta("ornament", E.ornament, "in your own words")}</label>
      <label class="note">Acceptable melodic variations${ta("variations", E.variations, "how schools or singers may differ and still be right")}</label>
      <label class="note">Research reference${ta("ref", E.ref, "citation and page")}</label>
      <label style="display:flex;gap:8px;align-items:center;min-height:40px"><input type="checkbox" data-mde="ref_checked" ${E.ref_checked ? "checked" : ""}> I have checked this ID and these fields against the reference</label>
      <label class="note">Notes${ta("notes", E.notes, "")}</label>
      ${M.msg ? `<div class="card" style="background:var(--bad);margin:0">${esc(M.msg)}</div>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-mdx="save">Save</button><button class="btn ghost" data-mdx="cancel">Cancel</button></div></div></div>`;
  }
  const list = s => String(s || "").split(/[,،፣]/).map(x => x.trim()).filter(Boolean).slice(0, 20);
  async function saveEdit() {
    const E = M.edit, row = {symbol:E.symbol.trim(), names:list(E.names), mode:E.mode, source_ms:E.source_ms.trim(), source_phrase:E.source_phrase.trim(), syllables:list(E.syllables), ornament:E.ornament.trim(), variations:E.variations.trim(), ref:E.ref.trim(), ref_checked:!!E.ref_checked, notes:E.notes.trim()};
    const r = await sb().from("milikit").update(row).eq("id", E.id).select().maybeSingle();
    if (r.error || !r.data) { M.msg = "Could not save (" + ((r.error && r.error.message) || "no permission") + ")."; return redraw(); }
    M.list = M.list.map(x => x.id === E.id ? r.data : x); M.edit = null; M.msg = ""; redraw();
  }

  // ---------- teacher: add a reference recording ----------
  function vUpload(x) {
    const U = M.up && M.up.id === x.id ? M.up : (M.up = {id:x.id, performer:"", role:"", school:"", attribution:"", source_url:"", permission:"performer_consent", note:"", consent:false, ai:false, t0:"", t1:"", url:""});
    const inp = (k, v, ph, t) => `<input data-mdu="${k}" ${t ? `type="${t}" step="0.01" inputmode="decimal"` : ""} value="${esc(v)}" placeholder="${esc(ph)}" style="width:100%;font-size:16px;padding:9px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">`;
    return `<details class="card" ${M.busy || M.msg ? "open" : ""}><summary style="font-weight:700;cursor:pointer;min-height:44px">＋ Add a reference recording (teachers)</summary><div style="display:grid;gap:10px;margin-top:10px">
      <p class="note" style="margin:0">An authentic performance of this milikit. Several recordings by different teachers are welcome: their differences are kept.</p>
      <label class="note">Audio file (m4a, mp3, wav)<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" data-mdu="file" style="display:block;margin-top:4px"></label>
      <label class="note">…or a link to a published recording (it is played from there, not copied)${inp("url", U.url, "https://…", "")}</label>
      <div class="grid2" style="gap:10px"><label class="note">Milikit starts at (s, optional)${inp("t0", U.t0, "e.g. 3.2", "number")}</label><label class="note">…and ends at (s)${inp("t1", U.t1, "e.g. 7.9", "number")}</label></div>
      <div class="grid2" style="gap:10px"><label class="note">Performer's name${inp("performer", U.performer, "required", "")}</label><label class="note">Role${inp("role", U.role, "e.g. mergeta, debtera", "")}</label></div>
      <label class="note">School or tradition (as the performer states it)${inp("school", U.school, "", "")}</label>
      <label class="note">Attribution to show with the recording${inp("attribution", U.attribution, "who recorded it, where, when", "")}</label>
      <label class="note">Source page (if published)${inp("source_url", U.source_url, "https://…", "")}</label>
      <label class="note">Permission<select data-mdu="permission" style="width:100%;font-size:16px;padding:9px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${Object.entries(PERM).map(([k, t]) => `<option value="${k}" ${U.permission === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="note">Permission note (licence, how consent was given)${inp("note", U.note, "", "")}</label>
      <label style="display:flex;gap:8px;align-items:flex-start;min-height:40px"><input type="checkbox" data-mdu="consent" ${U.consent ? "checked" : ""} style="margin-top:4px"> I have the right to share this recording with the app's students for teaching, and the performer agrees to be named.</label>
      <label style="display:flex;gap:8px;align-items:flex-start;min-height:40px"><input type="checkbox" data-mdu="ai" ${U.ai ? "checked" : ""} style="margin-top:4px"> The performer has also explicitly agreed that it may be used to train AI models (optional, off by default).</label>
      ${M.busy ? `<p class="note">${esc(M.busy)}</p>` : ""}${M.msg ? `<div class="card" style="background:var(--bad);margin:0">${esc(M.msg)}</div>` : ""}
      <button class="btn" data-mdx="upload">Add recording</button></div></details>`;
  }
  async function quick(source, t0, t1) {   // in-app pitch measurement; the librosa script replaces it later
    const api = A(), buf = source instanceof Blob ? await api.decodeFile(source) : null; if (!buf) return null;
    const c = (await api.contourFromBuffer(buf, true)).filter(p => (t0 == null || p[0] >= t0) && (t1 == null || p[0] <= t1));
    const v = c.map(p => p[1]).filter(m => m != null); if (v.length < 10) return null;
    const med = v.slice().sort((a, b) => a - b)[v.length >> 1];
    return {engine:"app pitch tracker (quick)", hop_s:c.length > 1 ? +(c[1][0] - c[0][0]).toFixed(3) : 0.05, contour_st:c.map(p => p[1] == null ? null : Math.round((p[1] - med) * 10) / 10), span:[c[0][0], c[c.length - 1][0]]};
  }
  async function upload() {
    const U = M.up, f = U.file; M.msg = "";
    const t0 = U.t0 === "" ? null : +U.t0, t1 = U.t1 === "" ? null : +U.t1;
    if (!f && !/^https:\/\//.test(U.url.trim())) M.msg = "Choose an audio file or give an https link.";
    else if (!U.performer.trim()) M.msg = "Enter the performer's name.";
    else if (U.attribution.trim().length < 3) M.msg = "Enter the attribution.";
    else if (!U.consent) M.msg = "Confirm that you have the right to share it.";
    else if (U.permission === "published_source_link" && !/^https:\/\//.test((U.source_url || U.url).trim())) M.msg = "A published source needs its link.";
    else if ((t0 != null && !(t0 >= 0)) || (t1 != null && !(t1 > (t0 || 0)))) M.msg = "The end must come after the start.";
    if (M.msg) return redraw();
    try {
      let audio = U.url.trim();
      if (f) { M.busy = "Uploading…"; redraw(); const a = await window.claude.use("assets"); if (!a || !a.uploadMedia) throw new Error("Sign in and join your parish group first."); audio = (await a.uploadMedia(f, {type:f.type || "audio/mp4"})).url; }
      M.busy = "Measuring the pitch…"; redraw();
      let an = null; try { an = f ? await quick(f, t0, t1) : null; } catch(e) { an = null; }
      const row = {milikit_id:U.id, audio, t0, t1, performer:U.performer.trim(), performer_role:U.role.trim(), school:U.school.trim(), attribution:U.attribution.trim(), source_url:(U.source_url || "").trim(), permission:U.permission, permission_note:U.note.trim(), ai_training_ok:!!U.ai, analysis:an, analysis_status:an ? "browser" : "pending"};
      const r = await sb().from("milikit_recordings").insert(row).select().maybeSingle();
      if (r.error) throw new Error(r.error.message);
      M.busy = ""; M.up = null; (M.recs[U.id] = M.recs[U.id] || []).push(r.data); M.count[U.id] = (M.count[U.id] || 0) + 1; redraw();
    } catch(e) { M.busy = ""; M.msg = "Could not add the recording: " + ((e && e.message) || "error"); redraw(); }
  }

  // ---------- playback: segment, speed without pitch change, repeat ----------
  let au = null, cur = "", seg = null;
  function audio() {
    if (au) return au; au = new Audio(); au.preload = "auto";
    au.addEventListener("timeupdate", () => { if (seg && seg.b != null && au.currentTime >= seg.b) { if (M.loop) au.currentTime = seg.a || 0; else au.pause(); } });
    au.addEventListener("ended", () => { if (M.loop && seg) { au.currentTime = seg.a || 0; au.play().catch(() => {}); } else redraw(); });
    ["play", "pause"].forEach(ev => au.addEventListener(ev, redraw));
    return au;
  }
  const playing = id => au && cur === id && !au.paused;
  function play(r) {
    const a = audio(); A().stopPlay();
    if (cur === r.id && !a.paused) { a.pause(); return; }
    const go = u => { if (cur !== r.id) { a.src = u; cur = r.id; } seg = {a:r.t0, b:r.t1}; a.playbackRate = M.rate; a.preservesPitch = true; a.webkitPreservesPitch = true;
      const start = () => { if (r.t0 != null && (a.currentTime < r.t0 || (r.t1 != null && a.currentTime >= r.t1))) a.currentTime = r.t0; };
      if (a.readyState >= 1) start(); else a.addEventListener("loadedmetadata", start, {once:true});
      const p = a.play(); if (p && p.catch) p.catch(() => { M.msg = "This recording would not play here."; redraw(); }); };
    if (/^sb[mp]?:/.test(r.audio) && window.__mediaUrlNow && window.__mediaUrlNow(r.audio)) go(window.__mediaUrlNow(r.audio));
    else if (/^sb[mp]?:/.test(r.audio)) window.__mediaUrl(r.audio).then(u => { go(u); }).catch(() => { M.msg = "Couldn't open the recording (parish group members only)."; redraw(); });
    else go(r.audio);
  }
  function stop() { if (au) au.pause(); }

  function view() {
    if (!sb()) return `<div class="card"><h3 style="margin-top:0">Sign in to open the milikit library</h3><p class="note">The library and its reference recordings are shared with members of your parish group.</p><button class="btn" data-account="1">Sign in or join</button></div>`;
    load();
    const intro = `<p class="mute" style="margin:0 0 10px">A shared reference of milikit (<span class="gz" lang="gez">ምልክት</span>): each sign with its mode, source and authentic recordings, entered and verified by qualified Zema teachers. The app does not fill in or generate anything here; empty fields are shown as "not entered".</p>`;
    if (M.err) return intro + `<div class="card" style="background:var(--bad)">${esc(M.err)}</div>`;
    if (!M.list) return intro + `<p class="note">Loading…</p>`;
    const x = M.open && M.list.find(y => y.id === M.open);
    return x ? vEntry(x) : intro + (M.msg ? `<div class="card" style="background:var(--bad)">${esc(M.msg)}</div>` : "") + vList();
  }
  function click(t) {
    const d = t.dataset; if (d.mdx == null) return false;
    const a = d.mdx, x = M.list && M.list.find(y => y.id === M.open);
    if (a === "mode") { M.mode = d.v; redraw(); }
    else if (a === "open") { M.open = d.v; M.edit = null; M.msg = ""; redraw(); window.scrollTo(0, 0); }
    else if (a === "back") { M.open = ""; M.edit = null; M.msg = ""; stop(); redraw(); }
    else if (a === "add") { const el = document.getElementById("mdbNew"), id = (el && el.value || "").trim(); if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(id)) { M.msg = "IDs use letters, digits, - _ . (up to 40)."; return redraw(), true; }
      sb().from("milikit").insert({id}).select().maybeSingle().then(r => { if (r.error) { M.msg = "Could not add (" + r.error.message + ")."; } else { M.list.push(r.data); M.list.sort((p, q) => p.id.localeCompare(q.id)); M.open = id; M.msg = ""; } redraw(); }); }
    else if (a === "edit" && x) { M.edit = {id:x.id, symbol:x.symbol || "", names:(x.names || []).join(", "), mode:x.mode || "", source_ms:x.source_ms || "", source_phrase:x.source_phrase || "", syllables:(x.syllables || []).join(", "), ornament:x.ornament || "", variations:x.variations || "", ref:x.ref || "", ref_checked:!!x.ref_checked, notes:x.notes || ""}; redraw(); }
    else if (a === "cancel") { M.edit = null; M.msg = ""; redraw(); }
    else if (a === "save") saveEdit();
    else if (a === "verify" && x) sb().from("milikit").update({status:d.v}).eq("id", x.id).select().maybeSingle().then(r => { if (r.data) M.list = M.list.map(y => y.id === x.id ? r.data : y); else M.msg = "Could not change it (" + ((r.error && r.error.message) || "no permission") + ")."; redraw(); });
    else if (a === "rverify" && x) sb().from("milikit_recordings").update({status:d.s}).eq("id", d.v).select().maybeSingle().then(r => { if (r.data) M.recs[x.id] = M.recs[x.id].map(y => y.id === d.v ? r.data : y); redraw(); });
    else if (a === "rdel" && x) { if (!confirm("Delete this recording from the library?")) return true; sb().from("milikit_recordings").delete().eq("id", d.v).then(r => { if (!r.error) { M.recs[x.id] = M.recs[x.id].filter(y => y.id !== d.v); M.count[x.id]--; } redraw(); }); }
    else if (a === "play" && x) { const r = (M.recs[x.id] || []).find(y => y.id === d.v); if (r) play(r); }
    else if (a === "rate") { M.rate = +d.v; if (au) { au.playbackRate = M.rate; au.preservesPitch = true; } redraw(); }
    else if (a === "upload") upload();
    else return false;
    return true;
  }
  document.addEventListener("input", e => { const t = e.target;
    if (t.id === "mdbQ") { M.q = t.value; const pos = t.selectionStart; redraw(); const i = document.getElementById("mdbQ"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch(err) {} } return; }
    if (t.dataset.mde && M.edit) M.edit[t.dataset.mde] = t.type === "checkbox" ? t.checked : t.value;
    if (t.dataset.mdu && M.up) { const k = t.dataset.mdu; if (k === "file") M.up.file = t.files && t.files[0]; else M.up[k] = t.type === "checkbox" ? t.checked : t.value; }
    if (t.hasAttribute && t.hasAttribute("data-mdx-loop")) M.loop = t.checked;
  });
  document.addEventListener("change", e => { const t = e.target; if (t.dataset && (t.dataset.mde || t.dataset.mdu) || (t.hasAttribute && t.hasAttribute("data-mdx-loop"))) t.dispatchEvent(new Event("input", {bubbles:true})); });
  return {view, click, stop, _M:M};
})();
