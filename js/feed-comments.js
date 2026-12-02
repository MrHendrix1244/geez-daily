// Comments on feed items (videos and faith cards). Stored in Supabase table public.comments (update-8):
// members with a profile can post; blocked people never see each other; own comments can be deleted, admins delete any.
var COMMENTS = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const sb = () => window.GEEZ_SB || null;
  const acct = () => (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {});
  const me = () => (window.SOCIAL && SOCIAL.me && SOCIAL.me()) || null;
  const ago = t => { const s = (Date.now() - new Date(t).getTime()) / 1000; return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 604800 ? Math.floor(s / 86400) + "d" : new Date(t).toLocaleDateString([], {day:"numeric", month:"short"}); };
  const counts = {}, prof = {};
  let C = null; // open sheet state

  function css() { if (document.getElementById("cmCss")) return; const s = document.createElement("style"); s.id = "cmCss";
    s.textContent = `.cm-ov{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.55);display:flex;flex-direction:column;justify-content:flex-end}
.cm-box{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;height:72vh;display:flex;flex-direction:column}
.cm-head{display:flex;align-items:center;gap:8px;padding:14px 16px 8px;border-bottom:1px solid var(--line)}.cm-head b{flex:1;text-align:center}
.cm-head button{border:0;background:none;color:var(--ink);font-size:22px;width:36px;height:36px;cursor:pointer}
.cm-list{flex:1;overflow-y:auto;padding:6px 16px 10px;-webkit-overflow-scrolling:touch}
.cm-c{display:flex;gap:10px;padding:10px 0}.cm-c.rep{margin-left:42px;padding-top:4px}
.cm-av{flex:none;width:34px;height:34px;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center;font-weight:700;overflow:hidden}.cm-av img{width:100%;height:100%;object-fit:cover}
.cm-c .rep .cm-av,.cm-c.rep .cm-av{width:26px;height:26px;font-size:12px}
.cm-n{font-size:13px;color:var(--mute)}.cm-n b{color:var(--ink)}.cm-t{white-space:pre-wrap;overflow-wrap:anywhere;margin:2px 0 4px;line-height:1.4}
.cm-a{display:flex;gap:14px;font-size:13px}.cm-a button{border:0;background:none;color:var(--mute);font:inherit;font-weight:600;padding:2px 0;cursor:pointer}
.cm-in{display:flex;gap:8px;align-items:flex-end;padding:8px 12px calc(env(safe-area-inset-bottom) + 10px);border-top:1px solid var(--line)}
.cm-in textarea{flex:1;resize:none;font:inherit;font-size:16px;padding:10px 12px;border-radius:18px;border:1px solid var(--line);background:var(--card);color:var(--ink);max-height:120px}
.cm-in button{min-height:42px;border-radius:21px;padding:0 16px}`;
    document.head.appendChild(s); }

  async function count(key) {
    const s = sb(); if (!s || !acct().signedIn) return null;
    try { const {count:n, error} = await s.from("comments").select("id", {count:"exact", head:true}).eq("item", key); if (error) return null; counts[key] = n || 0; return counts[key]; } catch(e) { return null; }
  }
  async function load() {
    if (!C) return; const s = sb(), key = C.key;
    try {
      const {data, error} = await s.from("comments").select("id,item,user_id,parent_id,body,created_at").eq("item", key).order("created_at", {ascending:true}).limit(400);
      if (error) throw error; if (!C || C.key !== key) return;
      C.list = data || []; counts[key] = C.list.length;
      const need = [...new Set(C.list.map(c => c.user_id))].filter(id => !prof[id]);
      if (need.length) { const p = await s.from("profiles").select("id,username,display_name,verified,avatar_url").in("id", need); (p.data || []).forEach(x => prof[x.id] = x); }
      C.err = ""; C.loading = false;
    } catch(e) { if (C) { C.loading = false; C.err = /relation|does not exist|42P01/.test((e && (e.message || e.code)) || "") ? "Comments aren't switched on yet: the app owner needs to run update-8 in Supabase." : "Couldn't load comments. Check your connection."; } }
    draw(); if (C && C.onCount) C.onCount(counts[key] || 0);
  }
  function who(id) { const p = prof[id] || {}; return {name:p.display_name || "Member", user:p.username || "", v:p.verified, av:p.avatar_url}; }
  function one(c, rep) {
    const w = who(c.user_id), mine = c.user_id === acct().uid, admin = acct().admin;
    return `<div class="cm-c ${rep ? "rep" : ""}" data-cid="${esc(c.id)}"><span class="cm-av">${w.av ? `<img src="${esc(w.av)}" alt="">` : esc((w.name[0] || "?").toUpperCase())}</span><div style="flex:1;min-width:0">
      <div class="cm-n"><b>${esc(w.name)}</b>${w.v ? " ✓" : ""}${w.user ? " @" + esc(w.user) : ""} · ${ago(c.created_at)}</div><div class="cm-t">${esc(c.body)}</div>
      <div class="cm-a">${acct().signedIn ? `<button data-cmrep="${esc(rep ? c.parent_id : c.id)}" data-cmto="${esc(w.user)}">Reply</button>` : ""}${mine || admin ? `<button data-cmdel="${esc(c.id)}">${C.del === c.id ? "Tap again to delete" : "Delete"}</button>` : ""}${!mine && acct().signedIn ? `<button data-cmrpt="${esc(c.id)}">Report</button><button data-cmblk="${esc(c.user_id)}">${C.blk === c.user_id ? "Tap again to block" : "Block"}</button>` : ""}</div></div></div>`;
  }
  function body() {
    if (!sb()) return `<p class="mute" style="text-align:center;margin-top:30px">Comments need the app's online features.</p>`;
    if (!acct().signedIn) return `<div style="text-align:center;margin-top:30px"><p class="mute">Sign in to read and write comments.</p><button class="btn" data-account="1">Sign in</button></div>`;
    if (C.loading) return `<p class="mute" style="text-align:center;margin-top:30px">Loading…</p>`;
    if (C.err) return `<div class="card" style="background:var(--bad);margin-top:12px">${esc(C.err)}</div>`;
    if (!C.list.length) return `<p class="mute" style="text-align:center;margin-top:30px">No comments yet. Start the conversation.</p>`;
    const tops = C.list.filter(c => !c.parent_id).reverse(), kids = id => C.list.filter(c => c.parent_id === id);
    return tops.map(c => one(c) + kids(c.id).map(k => one(k, true)).join("")).join("");
  }
  function input() {
    if (!acct().signedIn || C.err) return "";
    if (!me()) return `<div class="cm-in" style="justify-content:center"><span class="note" style="flex:1">Create your profile (name and @username) in Messages to comment.</span><button class="btn" data-cmprof="1">Set up</button></div>`;
    return `<div class="cm-in">${C.reply ? `<button class="btn ghost" data-cmnorep="1" style="min-height:42px;padding:0 10px" aria-label="Cancel reply">✕</button>` : ""}<textarea id="cmText" rows="1" maxlength="500" placeholder="${C.reply ? "Reply to @" + esc(C.replyTo || "") : "Add a comment…"}">${esc(C.text)}</textarea><button class="btn" data-cmsend="1" ${C.busy ? "disabled" : ""}>Send</button></div>`;
  }
  function draw() {
    const ov = document.getElementById("cmOv"); if (!ov || !C) return;
    const n = C.list.length, keep = ov.querySelector(".cm-list"), y = keep ? keep.scrollTop : 0, ta = ov.querySelector("#cmText"), focused = ta && document.activeElement === ta;
    if (focused) { ov.querySelector(".cm-list").innerHTML = body(); ov.querySelector(".cm-head b").textContent = n ? n + " comment" + (n === 1 ? "" : "s") : "Comments"; return; }
    ov.innerHTML = `<div class="cm-box"><div class="cm-head"><span style="width:36px"></span><b>${n ? n + " comment" + (n === 1 ? "" : "s") : "Comments"}</b><button data-cmclose="1" aria-label="Close">✕</button></div>
      ${C.title ? `<div class="note" style="padding:6px 16px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(C.title)}</div>` : ""}
      <div class="cm-list">${body()}</div>${input()}</div>`;
    const l = ov.querySelector(".cm-list"); if (l) l.scrollTop = y;
    const t = ov.querySelector("#cmText"); if (t) t.oninput = () => { C.text = t.value; t.style.height = "auto"; t.style.height = Math.min(120, t.scrollHeight) + "px"; };
  }
  async function send() {
    const t = (C.text || "").trim(); if (!t || C.busy) return;
    C.busy = true; draw();
    try {
      const row = {item:C.key, body:t.slice(0, 500)}; if (C.reply) row.parent_id = C.reply;
      const {error} = await sb().from("comments").insert(row); if (error) throw error;
      C.text = ""; C.reply = null; C.replyTo = ""; const ta = document.getElementById("cmText"); if (ta) { ta.value = ""; ta.blur(); }
      await load(); const l = document.querySelector("#cmOv .cm-list"); if (l) l.scrollTop = 0;
    } catch(e) { const m = (e && e.message) || ""; flash(/too many/.test(m) ? "Slow down: wait a minute before commenting again." : /row-level|profile/.test(m) ? "Set up your profile in Messages first." : /cannot reply/.test(m) ? "You can't reply to this person." : "Couldn't post. Check your connection."); }
    if (C) { C.busy = false; draw(); }
  }
  function flash(m) { C.err = ""; const ov = document.getElementById("cmOv"); if (!ov) return; let d = ov.querySelector(".cm-flash"); if (!d) { d = document.createElement("div"); d.className = "cm-flash card"; d.style.cssText = "position:absolute;left:16px;right:16px;bottom:96px;background:var(--ink);color:var(--bg);z-index:2;text-align:center"; ov.appendChild(d); } d.textContent = m; clearTimeout(flash.t); flash.t = setTimeout(() => d.remove(), 2600); }
  async function click(e) {
    const t = e.target; if (t.id === "cmOv") return close();
    const b = t.closest("[data-cmclose],[data-cmsend],[data-cmrep],[data-cmnorep],[data-cmdel],[data-cmrpt],[data-cmblk],[data-cmprof]"); if (!b) return; const d = b.dataset;
    if (d.cmclose) return close();
    if (d.cmsend) return send();
    if (d.cmrep) { C.reply = d.cmrep; C.replyTo = d.cmto; draw(); const ta = document.getElementById("cmText"); if (ta) ta.focus(); return; }
    if (d.cmnorep) { C.reply = null; C.replyTo = ""; return draw(); }
    if (d.cmprof) { close(); if (window.__geezGo) window.__geezGo("msg"); return; }
    if (d.cmdel) { if (C.del !== d.cmdel) { C.del = d.cmdel; return draw(); } C.del = null; const {error} = await sb().from("comments").delete().eq("id", d.cmdel); if (error) flash("Couldn't delete."); return load(); }
    if (d.cmrpt) { const {error} = await sb().from("comment_reports").insert({comment_id:d.cmrpt, reason:"reported from feed"}); flash(error && !/duplicate/.test(error.message || "") ? "Couldn't report." : "Reported. The app admin will review it. You can also block this person."); return; }
    if (d.cmblk) { if (C.blk !== d.cmblk) { C.blk = d.cmblk; return draw(); } C.blk = null; const {error} = await sb().from("blocks").insert({blocker:acct().uid, blocked:d.cmblk}); if (error && !/duplicate/.test(error.message || "")) flash("Couldn't block."); else flash("Blocked. You won't see each other's comments or messages."); return load(); }
  }
  let chan = null;
  function open(key, title, onClose, onCount) {
    css(); close(true);
    C = {key, title, list:[], loading:true, err:"", text:"", reply:null, replyTo:"", busy:false, onClose, onCount, del:null, blk:null};
    const ov = document.createElement("div"); ov.className = "cm-ov"; ov.id = "cmOv"; ov.onclick = click; document.body.appendChild(ov);
    draw();
    if (sb() && acct().signedIn) { load(); try { chan = sb().channel("cm-" + key.replace(/[^a-z0-9_]/gi, "_")).on("postgres_changes", {event:"INSERT", schema:"public", table:"comments", filter:"item=eq." + key}, () => { clearTimeout(open.t); open.t = setTimeout(load, 300); }).subscribe(); } catch(e) {} }
    else { C.loading = false; draw(); }
  }
  function close(silent) {
    const ov = document.getElementById("cmOv"); if (ov) ov.remove();
    if (chan && sb()) { try { sb().removeChannel(chan); } catch(e) {} chan = null; }
    const cb = C && C.onClose; C = null; if (!silent && cb) cb();
  }
  return {open, close, count, cached:k => counts[k]};
})();
