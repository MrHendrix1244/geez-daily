// Mezmurs added by members (Mezmur tab): someone records or uploads a mezmur with its words, the app times the lines,
// and everyone in the parish group can hear it line by line and sing it back for a score, like the website mezmurs.
// Stored in the shared database (collection "mezmurs", update-21) and the private "audio" bucket (members only).
// The melody line is read on the uploader's phone with the app's own pitch code (pYIN) and stored as numbers.
window.MEZADD = (() => {
  const A = () => window.ZEMA && ZEMA._api, esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);
  const acct = () => (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {configured:false});
  const M = {list:null, loading:false, err:"", open:"", n:8, stopLive:null, groups:null};
  let F = null; // the add form while it is open
  const MAXB = 24 * 1024 * 1024, MAXS = 600;

  // ---------- list in the Mezmur tab ----------
  async function load() {
    if (M.loading) return; M.loading = true; M.err = "";
    try { const db = await window.claude.use("db"); if (!db) { M.list = null; M.err = "signin"; }
      else { const s = await db.collection("mezmurs").limit(300).get(); M.list = s.docs.map(d => Object.assign({id:d.id}, d.data())).filter(x => x && x.title && x.audio && x.c).sort((a, b) => (b.at || 0) - (a.at || 0)); } }
    catch(e) { M.err = (e && e.message) || "error"; }
    M.loading = false; redraw();
  }
  const redraw = () => { const b = document.getElementById("mzaList"); if (b) b.innerHTML = rows(); };
  function rows() {
    const st = acct();
    if (!st.configured) return `<p class="note" style="margin:6px 0 0">Sharing is not switched on in this copy of the app.</p>`;
    if (M.err === "signin" || !st.signedIn || !st.member) return `<p class="note" style="margin:6px 0 0"><button data-account="1" style="background:none;border:0;padding:0;color:var(--red);font-weight:700;cursor:pointer;text-decoration:underline">Sign in</button> to hear the mezmurs your parish added and to add your own.</p>`;
    if (M.err) return `<p class="note" style="margin:6px 0 0">Couldn't load them (${esc(M.err)}).</p>`;
    if (!M.list) { if (!M.loading) setTimeout(load, 0); return `<p class="note" style="margin:6px 0 0">Loading…</p>`; }
    const L = M.mine ? M.list.filter(x => x.by && x.by.uid === st.uid) : M.list;
    if (!L.length) return `<p class="note" style="margin:6px 0 0">${M.mine ? "You haven't added any yet." : "None yet. Be the first: tap ＋ Add a mezmur."}</p>`;
    return L.slice(0, M.n).map(x => {
      const open = M.open === x.id, mine = x.by && x.by.uid === st.uid;
      return `<div style="border-top:1px solid var(--line)"><button data-mza="toggle" data-id="${esc(x.id)}" aria-expanded="${open}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">🎵</span><span style="flex:1;min-width:0"><b class="gz">${esc(x.title)}</b><br><span class="note">${esc(x.group || "Any time")} · added by ${esc((x.by && x.by.name) || "a member")}</span></span><span aria-hidden="true">${open ? "▾" : "›"}</span></button>
        ${open ? `<div style="padding:0 0 12px"><button class="btn" data-mza="sing" data-id="${esc(x.id)}" style="width:100%;min-height:52px;margin-bottom:8px">🎤 Hear a line, sing it back: score out of 100</button>
          <div style="padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);max-height:60vh;overflow:auto"><div class="gz" style="font-size:20px;font-weight:700;margin-bottom:8px">${esc(x.title)}</div>${(x.text || "").split("\n").map(l => l.trim() ? `<div class="gz" style="font-size:19px;line-height:1.6">${esc(l)}</div>` : `<div style="height:10px"></div>`).join("")}</div>
          <div style="display:flex;gap:8px;margin-top:8px">${mine || st.admin ? `<button class="btn ghost" data-mza="del" data-id="${esc(x.id)}" style="min-height:40px;color:var(--red)">Delete</button>` : ""}${mine ? "" : `<button class="btn ghost" data-mza="report" data-id="${esc(x.id)}" style="min-height:40px">Report</button>`}</div></div>` : ""}</div>`;
    }).join("") + (L.length > M.n ? `<button class="btn ghost" data-mza="more" style="width:100%;margin-top:8px;min-height:44px">Show more (${L.length - M.n} left)</button>` : "");
  }
  function card() {
    return `<div class="card" style="margin-bottom:14px;border:2px solid var(--gold)"><h2 style="margin:4px 0 2px">Mezmurs from your parish${M.list ? ` (${M.list.length})` : ""}</h2>
      <p class="note" style="margin:0 0 10px">Added by members: sing a mezmur you know (or upload a recording) with its words, and others can learn it line by line with a score.</p>
      <button class="btn" data-zmadd="1" style="width:100%;min-height:56px;font-size:18px">＋ Add a mezmur</button>
      ${M.mine ? `<p class="note" style="margin:10px 0 0">Showing only the ones you added. <button data-zmadd="all" style="background:none;border:0;padding:0;color:var(--red);font-weight:700;cursor:pointer;text-decoration:underline">Show all</button></p>` : ""}
      <div id="mzaList">${rows()}</div></div>`;
  }

  // ---------- singing a member's mezmur ----------
  async function sing(x) {
    const Z = A(); if (!Z || !window.SING) return;
    let src; try { src = await window.__mediaUrl(x.audio); } catch(e) { alert("Couldn't load the recording. Check your connection."); return; }
    const grid = Z.decC(x.c), lines = x.lines.filter(l => l.b > l.a);
    const refAt = (a, b) => { const d = grid.filter(q => q[0] >= a - 0.001 && q[0] <= b + 0.001), out = Z.trim(d); out.lead = ((d.find(q => q[1] != null) || [a])[0]) - a; return out; };
    SING.open({srcRef:x.audio, title:x.title, who:(x.by && x.by.name) || "the recording", src, offset:0, lines:lines.map(l => ({a:l.a, b:l.b, g:l.g})), approx:!!x.auto,
      source:"Added by " + ((x.by && x.by.name) || "a member") + (x.auto ? " (lines timed automatically)" : ""), key:"cm:" + x.id,
      score:async (i, take) => {
        const l = lines[i]; if (!take.contour) return null;
        const ref = refAt(l.a, l.b), res = Z.detailed(ref, take.contour); if (res.err) return {err:res.err};
        const f = v => (v + (ref.lead || 0)).toFixed(2);
        return {overall:res.overall, tip:Z.tip(res), html:Z.observe(res, {who:"the recording", noScore:true, seg:(a, b) => `data-sing="seg" data-a="${f(a)}" data-b="${f(b)}"`})};
      },
      ref:async i => refAt(lines[i].a, lines[i].b)});
  }

  // ---------- the add form: four short steps on one screen ----------
  const wordLines = t => String(t || "").split("\n").map(s => s.trim()).filter(Boolean);
  function openForm() {
    const st = acct();
    if (!st.signedIn || !st.member) { if (window.GEEZ_ACCOUNT) GEEZ_ACCOUNT.open(); return; }
    F = {title:"", group:"", text:"", blob:null, url:"", secs:0, rec:false, t:0, lines:null, auto:false, busy:"", msg:""};
    if (!M.groups) fetch("data/mezmur-web.json").then(r => r.json()).then(d => { M.groups = [...new Set(d.items.map(x => x[2]))].filter(g => !/Sunday school|awdemehret|stmary/i.test(g)); fdraw(); }).catch(() => {});
    let el = document.getElementById("mzaOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "mzaOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Add a mezmur");
    el.style.cssText = "position:fixed;inset:0;z-index:87;background:var(--bg);color:var(--ink);overflow:auto";
    document.body.appendChild(el);
    el.addEventListener("click", fclick); el.addEventListener("input", finput); el.addEventListener("change", fchange);
    fdraw();
  }
  function closeForm() { if (F && F.rec && A()) A().stopLive(); if (F && F.url) URL.revokeObjectURL(F.url); F = null; const el = document.getElementById("mzaOv"); if (el) el.remove(); }
  const IN = "width:100%;font-size:17px;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin-top:6px";
  const step = (n, t, done, body) => `<div class="card" style="margin:0 0 12px"><h3 style="margin:0 0 8px;display:flex;gap:10px;align-items:center"><span style="width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:15px;background:${done ? "var(--green)" : "var(--line)"};color:${done ? "#fff" : "var(--ink)"}">${done ? "✓" : n}</span>${t}</h3>${body}</div>`;
  // redraws wait for the current event to finish: a redraw inside a blur/change handler can clash with the browser's own DOM work
  function fdraw() { clearTimeout(fdraw.t); fdraw.t = setTimeout(fdrawNow, 0); }
  function fdrawNow() {
    const el = document.getElementById("mzaOv"); if (!el || !F) return;
    const ae = document.activeElement, keep = ae && el.contains(ae) && ae.id ? [ae.id, ae.selectionStart, ae.selectionEnd] : null;
    const W = wordLines(F.text), ready = F.title.trim() && W.length && F.blob && F.lines;
    el.innerHTML = `<div class="wrap" style="padding:12px 16px calc(env(safe-area-inset-bottom,0px) + 30px)">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><button class="btn ghost" data-f="close" style="min-height:40px">‹ Back</button><h2 style="margin:0;flex:1">Add a mezmur</h2></div>
      ${step(1, "Name and feast", F.title.trim(), `<label class="note">Name of the mezmur<input id="mzaT" class="gz" value="${esc(F.title)}" placeholder="e.g. ሰላም ለኪ" style="${IN}"></label>
        <label class="note" style="display:block;margin-top:10px">Feast or season (optional)<select id="mzaG" style="${IN}"><option value="">Any time</option>${(M.groups || []).map(g => `<option ${g === F.group ? "selected" : ""}>${esc(g)}</option>`).join("")}</select></label>`)}
      ${step(2, "The words", W.length, `<p class="note" style="margin:0">One line per line, as it is sung. Leave an empty line between verses. Write the chorus each time it is sung.</p>
        <textarea id="mzaW" class="gz" rows="8" placeholder="ሰላም ለኪ ማርያም&#10;..." style="${IN};font-size:18px;line-height:1.6">${esc(F.text)}</textarea><p class="note" style="margin:4px 0 0">${W.length} line${W.length === 1 ? "" : "s"}</p>`)}
      ${step(3, "The sound", F.blob, F.rec ? `<p style="margin:0 0 10px;font-size:20px;font-weight:700;color:var(--red)">● Recording… ${Math.floor(F.t / 60)}:${String(Math.floor(F.t % 60)).padStart(2, "0")}</p><button class="btn red wide" data-f="stop" style="min-height:56px">■ Stop</button>`
        : `${F.blob ? `<audio controls src="${F.url}" style="width:100%;margin-bottom:8px"></audio><p class="note" style="margin:0 0 8px">${Math.round(F.secs)} s. Happy with it? Go on to step 4. Or replace it:</p>` : `<p class="note" style="margin:0 0 10px">Sing it clearly in a quiet room, phone about 30 cm away, one voice. Or choose a recording you already have (up to 10 minutes).</p>`}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-f="rec" style="min-height:56px">🎤 Record</button><label class="btn ghost" style="min-height:56px;display:grid;place-items:center;cursor:pointer">📁 Choose a file<input id="mzaF" type="file" accept="audio/*" style="display:none"></label></div>`)}
      ${step(4, "Line timing", F.lines, !F.blob || !W.length ? `<p class="note" style="margin:0">After steps 2 and 3. The app needs to know when each line starts so people can practise one line at a time.</p>`
        : `${F.lines ? `<p style="margin:0 0 8px">✓ ${F.lines.length} lines timed${F.auto ? " automatically" : " by you"}.</p>` : ""}
          <div style="display:grid;gap:8px"><button class="btn${F.lines ? " ghost" : ""}" data-f="tap" style="min-height:52px">👆 Tap along (most accurate, takes one listen)</button><button class="btn ghost" data-f="auto" style="min-height:48px">⚡ Time it for me (from the pauses)</button>
          ${F.lines ? `<button class="btn ghost" data-f="try" style="min-height:48px">🎧 Try it yourself first</button>` : ""}</div>`)}
      ${F.msg ? `<p role="alert" style="color:var(--red);margin:0 0 10px">${esc(F.msg)}</p>` : ""}
      ${F.busy ? `<div class="card" style="display:flex;gap:10px;align-items:center"><span class="qspin"></span>${esc(F.busy)}</div>` : `<button class="btn wide" data-f="pub" style="min-height:60px;font-size:18px" ${ready ? "" : "disabled"}>Publish for my parish</button>`}
      <p class="note" style="margin:10px 0 0">Who can hear it: members of your parish group in this app. You can delete it any time. Please only add mezmurs of the Ethiopian Orthodox Tewahedo Church, sung by you or with the singer's permission.</p></div>`;
    if (keep) { const k = document.getElementById(keep[0]); if (k) { k.focus(); try { if (keep[1] != null) k.setSelectionRange(keep[1], keep[2]); } catch(e) {} } }
  }
  function finput(e) { if (!F) return; const id = e.target.id;
    if (id === "mzaT") F.title = e.target.value.slice(0, 120);
    if (id === "mzaW") { F.text = e.target.value.slice(0, 8000); if (F.lines) { F.lines = null; } const n = e.target.parentNode.querySelector(".note:last-child"); const k = wordLines(F.text).length; if (n) n.textContent = k + " line" + (k === 1 ? "" : "s"); } }
  async function fchange(e) { if (!F) return; const id = e.target.id;
    if (id === "mzaG") F.group = e.target.value;
    if (id === "mzaF" && e.target.files[0]) { const f = e.target.files[0]; if (f.size > MAXB) { F.msg = "That file is larger than 24 MB. Choose a shorter recording."; return fdraw(); } await setSound(f); }
    if (id === "mzaW") fdraw(); }
  async function setSound(blob) {
    F.msg = ""; F.busy = "Reading the recording…"; fdraw();
    try { const b = await A().decodeFile(blob); if (b.duration > MAXS + 5) throw new Error("It is longer than 10 minutes. Choose a shorter one.");
      F.busy = "Listening for the melody…"; fdraw();
      const raw = await A().contourFromBuffer(b, true); if (raw.filter(p => p[1] != null).length < 20) throw new Error("No clear singing was heard in it. Record again closer to the phone.");
      if (F.url) URL.revokeObjectURL(F.url);
      F.blob = blob; F.url = URL.createObjectURL(blob); F.secs = b.duration; F.c = A().encC(raw); F.lines = null; }
    catch(e) { F.msg = (e && e.message) || "Couldn't read that recording."; }
    F.busy = ""; fdraw();
  }
  // Lines from the pauses: aim for equal parts, then move each cut to the nearest pause (an unvoiced run of 0.15 s or more).
  function autoLines(c, words) {
    const N = words.length, v = c.map(x => x >= 0), s0 = v.indexOf(true), s1 = v.lastIndexOf(true); if (s0 < 0) return null;
    const gaps = []; for (let i = s0; i <= s1; i++) if (!v[i]) { let j = i; while (j <= s1 && !v[j]) j++; if (j - i >= 3) gaps.push([(i + j) / 2, j - i]); i = j; }
    const seg = (s1 - s0) / N, cuts = []; let prev = s0;
    for (let k = 1; k < N; k++) { const t = s0 + k * seg; let best = null, bc = Infinity;
      for (const [g, len] of gaps) { if (g <= prev + 4 || g >= s1 - (N - k) * 4) continue; const cost = Math.abs(g - t) / seg - Math.min(len, 20) / 40; if (cost < bc) { bc = cost; best = g; } }
      const cut = best != null && bc < 0.5 ? best : Math.max(prev + 4, t); cuts.push(cut); prev = cut; }
    const B = [s0].concat(cuts, [s1 + 1]);
    return words.map((g, i) => ({g, a:+(B[i] * 0.05).toFixed(2), b:+(B[i + 1] * 0.05).toFixed(2)}));
  }
  async function fclick(e) {
    const t = e.target.closest("[data-f]"); if (!t || !F) return; const a = t.dataset.f;
    if (a === "close") { if (F.blob && !confirm("Leave without publishing? What you added here will be lost.")) return; return closeForm(); }
    if (a === "rec") { F.msg = ""; F.rec = true; F.t = 0; fdraw();
      try { const out = await A().recordLive(MAXS, tt => { if (!F) return; const s = Math.floor(tt); if (s !== F.t) { F.t = s; const p = document.querySelector("#mzaOv [data-f=stop]"); if (p && p.previousElementSibling) p.previousElementSibling.textContent = `● Recording… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; } });
        if (!F) return; F.rec = false; if (out && out.blob) await setSound(out.blob); else { F.msg = "Nothing was recorded."; fdraw(); } }
      catch(err) { if (!F) return; F.rec = false; F.msg = "The microphone didn't start. Allow the microphone for this app, then try again."; fdraw(); }
      return; }
    if (a === "stop") { A().stopLive(); return; }
    if (a === "auto") { const L = autoLines(F.c, wordLines(F.text)); if (!L) { F.msg = "No singing found to time."; return fdraw(); } F.lines = L; F.auto = true; F.msg = ""; return fdraw(); }
    if (a === "tap") { if (!window.SING) return; SING.timeWords({title:F.title || "New mezmur", src:F.blob, text:wordLines(F.text).join("\n"), saveLabel:"Use these timings",
      blurb:"Tap at the start of each line while it plays. Only these timings are saved; the words stay as you typed them.",
      onSave:async lines => { if (!F) return; if (lines.every(l => l.a != null)) { F.lines = lines.map(l => ({g:l.g, a:+l.a.toFixed(2), b:+l.b.toFixed(2)})); F.auto = false; } fdraw(); }}); return; }
    if (a === "try") { return sing({id:"draft", title:F.title || "New mezmur", audio:F.url, c:F.c, lines:F.lines, auto:F.auto, by:{name:"you"}, text:F.text}); }
    if (a === "pub") return publish();
  }
  async function publish() {
    const st = acct(); F.msg = ""; F.busy = "Uploading the recording…"; fdraw();
    try {
      const db = await window.claude.use("db"), assets = await window.claude.use("assets"); if (!db || !assets) throw new Error("Sign in first.");
      const up = await assets.upload(F.blob, {type:F.blob.type});
      F.busy = "Publishing…"; fdraw();
      const doc = {v:1, title:F.title.trim(), group:F.group, text:F.text.trim(), lines:F.lines, auto:F.auto, audio:up.url, c:F.c, dur:Math.round(F.secs), by:{uid:st.uid, name:st.name || "a member"}, at:Date.now()};
      try { await db.collection("mezmurs").add(doc); }
      catch(err) { try { await assets.delete(up.id); } catch(e2) {} throw /row-level|policy|permission|denied/i.test((err && err.message) || "") ? new Error("The app's database needs one update first (update-21). Ask the app owner.") : err; }
      closeForm(); M.list = null; M.open = ""; load(); if (window.ZEMA && ZEMA._api.draw) ZEMA._api.draw();
      setTimeout(() => alert("Published. Your parish can now hear it and sing it back."), 100);
    } catch(e) { if (!F) return; F.busy = ""; F.msg = (e && e.message) || "Couldn't publish. Check your connection."; fdraw(); }
  }

  // ---------- clicks in the Mezmur tab ----------
  document.addEventListener("click", async e => {
    const add = e.target.closest && e.target.closest("[data-zmadd]");
    if (add) { const v = add.dataset.zmadd; if (v === "mine") { M.mine = true; redraw(); const c = document.getElementById("mzaList"); if (c) c.scrollIntoView({behavior:"smooth", block:"center"}); } else if (v === "all") { M.mine = false; if (window.ZEMA) ZEMA._api.draw(); } else openForm(); return; }
    const t = e.target.closest && e.target.closest("[data-mza]"); if (!t) return;
    const a = t.dataset.mza, x = M.list && M.list.find(y => y.id === t.dataset.id);
    if (a === "more") { M.n += 16; return redraw(); }
    if (!x) return;
    if (a === "toggle") { M.open = M.open === x.id ? "" : x.id; return redraw(); }
    if (a === "sing") { if (window.DOCK) try { DOCK.stop(); } catch(err) {} return sing(x); }
    if (a === "del") { if (!confirm(`Delete “${x.title}” for everyone? This can't be undone.`)) return;
      try { const db = await window.claude.use("db"), assets = await window.claude.use("assets"); await db.doc("mezmurs/" + x.id).delete(); try { await assets.delete(x.audio); } catch(err) {} M.list = M.list.filter(y => y.id !== x.id); redraw(); }
      catch(err) { alert("Couldn't delete it: " + ((err && err.message) || "error")); } return; }
    if (a === "report") { const why = prompt("Report this mezmur to the app admin. What's wrong? (optional)", ""); if (why === null) return;
      try { const {error} = await GEEZ_SB.rpc("report_video", {vid:"mezmur:" + x.id, yt:"", title:x.title.slice(0, 300), why:why.slice(0, 500)}); if (error) throw error; alert("Thank you. The admin will look at it."); }
      catch(err) { alert("Couldn't send the report."); } }
  });
  return {card, open:openForm, _autoLines:autoLines, _state:() => ({M, F})};
})();
