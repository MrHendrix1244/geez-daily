// Social layer on the protected tables (update-5): profiles, private messages, priests & students, classes, lessons, feedback.
// The database enforces who can see what; this file only shows what the database returns.
var SOCIAL = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const S = {sb:null, uid:"", ready:false, failed:"", loading:false, me:null, people:{}, convs:[], members:[], msgs:[], reacts:[], blocks:[], teach:[], classes:[], cmembers:[], lessons:[], targets:[], attempts:[], feedback:[],
    m:{view:"inbox", conv:null, person:null, search:"", edit:false, vr:false, note:"", busy:""}, t:{tab:null, lesson:null, student:null, cls:null, att:null, newLesson:null, rec:"", res:null, file:null, note:"", busy:"", text:"", stars:0, fb:null}};
  let mRoot = null, tRoot = null, timer = null, chan = null, badgeFn = () => {};
  const seenFb = (() => { try { return JSON.parse(localStorage.getItem("geez-seen-fb") || "{}"); } catch(e) { return {}; } })();
  const saveSeenFb = () => { try { localStorage.setItem("geez-seen-fb", JSON.stringify(seenFb)); } catch(e) {} };
  const E = () => window.ZEMA && ZEMA.engine;
  const P = id => S.people[id] || {display_name:"Someone", username:"", role:"student"};
  const isPriest = () => !!(S.me && S.me.role === "priest");
  const admin = () => !!(window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().admin);
  const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 604800 ? Math.floor(s / 86400) + "d" : new Date(t).toLocaleDateString([], {day:"numeric", month:"short"}); };
  const mmss = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const COLORS = ["#b8102a","#0b5e40","#1f5fa8","#6d2c91","#c98a06","#0e7c86","#a23e7a","#5b6b12"];
  const hue = id => COLORS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
  function avatar(id, size, ring, cls) {
    size = size || 44; const p = cls ? null : P(id), img = p && p.avatar_url && window.__mediaUrlNow ? window.__mediaUrlNow(p.avatar_url) : "";
    const label = cls ? "✣" : (p.display_name[0] || "?").toUpperCase();
    const inner = img ? `<img src="${esc(img)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;display:block">` : `<span data-avatar="${p && p.avatar_url ? esc(p.avatar_url) : ""}" style="width:${size}px;height:${size}px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:${Math.round(size * .42)}px;background:${cls ? "linear-gradient(135deg,#0b5e40,#c98a06)" : hue(id)}">${esc(label)}</span>`;
    return ring ? `<span style="padding:2.5px;border-radius:50%;background:linear-gradient(45deg,#f2b632,#b8102a,#6d2c91);display:inline-grid;flex:none"><span style="padding:2px;border-radius:50%;background:var(--bg);display:grid">${inner}</span></span>` : `<span style="flex:none;display:inline-grid">${inner}</span>`;
  }
  const badge = p => p.role === "priest" ? `<span class="ev" style="font-size:11px;${p.verified ? "background:var(--green);color:#fff" : ""}">${p.verified ? "✓ Priest" : "Priest"}</span>` : "";
  const nameLine = id => { const p = P(id); return `<b>${esc(p.display_name)}</b> ${badge(p)}<br><span class="note">@${esc(p.username)}</span>`; };

  // ---------- loading ----------
  async function q(table, build) { let x = S.sb.from(table).select("*"); if (build) x = build(x); const {data, error} = await x; if (error) throw error; return data || []; }
  async function load() {
    if (S.loading) return; S.loading = true;
    try {
      const [people, convs, members, msgs, reacts, blocks, teach, classes, cmembers, lessons, targets, attempts, feedback] = await Promise.all([
        q("profiles", x => x.limit(1000)), q("conversations"), q("conversation_members"), q("messages", x => x.order("created_at", {ascending:false}).limit(800)),
        q("reactions", x => x.limit(2000)), q("blocks"), q("teach"), q("classes"), q("class_members"), q("lessons", x => x.order("created_at", {ascending:false})),
        q("lesson_targets"), q("attempts", x => x.order("created_at", {ascending:false}).limit(400)), q("feedback", x => x.order("created_at", {ascending:false}).limit(400))]);
      S.people = {}; people.forEach(p => S.people[p.id] = p); S.me = S.people[S.uid] || null;
      Object.assign(S, {convs, members, msgs:msgs.reverse(), reacts, blocks, teach, classes, cmembers, lessons, targets, attempts, feedback, ready:true, failed:""});
      const [ages, creqs] = await Promise.all([S.sb.from("user_age").select("birth_year").eq("user_id", S.uid), S.sb.from("contact_requests").select("*")]);
      { const ss = await S.sb.from("sing_scores").select("*").order("updated_at", {ascending:false}).limit(5000); S.sing = ss.error ? [] : ss.data || []; S.singMissing = !!(ss.error && /sing_scores|relation|schema cache|does not exist/i.test(ss.error.message)); }
      S.safety = !ages.error; S.age = !ages.error && ages.data && ages.data[0] ? ages.data[0].birth_year : null; S.creq = creqs.error ? [] : creqs.data || [];
      people.filter(p => p.avatar_url).forEach(p => window.__mediaUrl && window.__mediaUrl(p.avatar_url).catch(() => {}));
    } catch(e) { S.failed = /relation|does not exist|schema cache/i.test((e && e.message) || "") ? "setup" : "error"; S.failedMsg = (e && e.message) || ""; }
    S.loading = false; counts(); redraw();
    if (S.ready && !S.failed && S.me && window.CALLS) CALLS.init();
    if (S.ready && !S.failed && S.me && window.PUSH) PUSH.sync();
  }
  async function start() {
    if (S.started) return; S.started = true;
    await (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.ready : Promise.resolve());
    const st = window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {};
    if (!window.GEEZ_SB || !st.signedIn) { S.failed = "signin"; S.ready = true; return redraw(); }
    if (!st.member) { S.failed = "member"; S.ready = true; return redraw(); }
    S.sb = window.GEEZ_SB; S.uid = st.uid; await load();
    try { chan = S.sb.channel("social-" + S.uid); ["messages","conversation_members","reactions","teach","contact_requests","class_members","lesson_targets","attempts","feedback","profiles"].forEach(t => chan.on("postgres_changes", {event:"*", schema:"public", table:t}, () => { clearTimeout(load.t); load.t = setTimeout(load, 250); })); chan.subscribe(); } catch(e) {}
    presence();
    timer = setInterval(load, 20000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(); });
  }
  // who is online now (Supabase Realtime presence; nothing is stored). Only adults show themselves, and only if they
  // keep "Show when I'm online" on. Children are never listed.
  S.online = new Set();
  const showOnline = () => { try { return localStorage.getItem("geez-online") !== "0"; } catch(e) { return true; } };
  let pch = null;
  function presence() {
    if (pch || !S.sb) return;
    try {
      pch = S.sb.channel("online", {config:{presence:{key:S.uid}}});
      pch.on("presence", {event:"sync"}, () => { S.online = new Set(Object.keys(pch.presenceState())); if (S.m.view === "inbox" && document.querySelector("#main [data-speople]")) drawM(); });
      pch.subscribe(st => { if (st === "SUBSCRIBED") presenceTrack(); });
    } catch(e) { pch = null; }
  }
  function presenceTrack() { if (!pch) return; if (S.ready && !isMinorMe() && showOnline()) pch.track({on:1}).catch(() => {}); else pch.untrack().catch(() => {}); }
  const isOn = id => S.online.has(id);
  const dot = id => isOn(id) ? `<span style="color:var(--green);font-size:13px;font-weight:700">● online now</span>` : "";
  // everyone you can reach: online first, then priests, then by name
  function peopleCard() {
    if (!S.safety || isMinorMe()) return "";
    const L = Object.values(S.people).filter(p => p.id !== S.uid && !S.blocks.some(b => (b.blocker === S.uid && b.blocked === p.id) || (b.blocked === S.uid && b.blocker === p.id)))
      .sort((a, b) => (isOn(b.id) - isOn(a.id)) || ((b.role === "priest") - (a.role === "priest")) || a.display_name.localeCompare(b.display_name));
    const n = S.m.allPeople ? L.length : 20, on = L.filter(p => isOn(p.id)).length;
    return `<div class="card" data-speople="1" style="padding:12px 12px 6px"><div style="display:flex;align-items:center;gap:8px"><b style="flex:1">People (${L.length})${on ? ` · <span style="color:var(--green)">${on} online</span>` : ""}</b><button data-s="onlinetoggle" style="border:0;background:none;color:var(--mute);font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:6px 0">${showOnline() ? "Showing you online" : "Hidden: you look offline"}</button></div>
      ${L.length ? L.slice(0, n).map(p => `<div style="display:flex;align-items:center;gap:8px;margin-top:8px"><button class="ig-row" data-sperson="${esc(p.id)}" style="flex:1;padding:0;min-width:0">${avatar(p.id, 46)}<span style="flex:1;min-width:0;text-align:left">${nameLine(p.id)}<br>${dot(p.id)}</span></button><button class="btn" data-sdm="${esc(p.id)}" style="min-height:40px;padding:0 12px">Message</button>${window.CALLS ? `<button class="btn ghost" data-spcall="${esc(p.id)}" aria-label="Call ${esc(p.display_name)}" style="min-height:40px;padding:0 10px">📞</button>` : ""}</div>`).join("")
        + (L.length > n ? `<button class="btn ghost wide" data-s="allpeople" style="margin:10px 0 6px">Show all ${L.length}</button>` : "")
        : `<p class="mute" style="margin:6px 0">No one else yet. Tap ＋ Invite to send the app to someone. They show up here once they sign in and save their name and birth year in Messages.</p>`}
      <p class="note" style="margin:8px 0 4px">Can't find someone? They need to open Messages once and save their name and birth year (18+).</p></div>`;
  }
  function counts() {
    if (!S.ready || S.failed || !S.me) return badgeFn(0);
    const mine = new Map(S.members.filter(m => m.user_id === S.uid).map(m => [m.conversation_id, new Date(m.last_read_at).getTime()]));
    const unreadConvs = new Set(S.msgs.filter(m => m.sender_id !== S.uid && mine.has(m.conversation_id) && new Date(m.created_at).getTime() > mine.get(m.conversation_id)).map(m => m.conversation_id)).size;
    S.unread = unreadConvs; S.tcount = teachCount(); badgeFn(unreadConvs + S.tcount);
  }
  function teachCount() {
    if (isPriest()) return S.teach.filter(t => t.priest_id === S.uid && t.status === "pending").length + inboxAttempts().filter(a => !a.fb.length).length;
    const newFb = S.feedback.filter(f => !seenFb[f.id]).length, myLessons = visibleLessons().filter(l => !S.attempts.some(a => a.lesson_id === l.id && a.student_id === S.uid) && !seenFb["l" + l.id]).length;
    return newFb + myLessons + S.teach.filter(t => t.student_id === S.uid && t.status === "accepted" && !seenFb["t" + t.priest_id]).length;
  }
  function redraw() { drawM(); drawT(); }

  // ---------- shared screens ----------
  function gate(where) {
    if (!S.ready) { start(); return `<p class="mute">Loading…</p>`; }
    if (S.failed === "signin") return `<div class="card"><h3>Sign in</h3><p class="mute">${window.INVITE && INVITE.invitedBy() ? "@" + esc(INVITE.invitedBy()) + " invited you. " : ""}Create an account or sign in to ${where}.</p><button class="btn" data-account="1">Sign in</button></div>`;
    if (S.failed === "member") return `<div class="card"><h3>Almost there</h3><p class="mute">Your account isn't fully set up. Close the app and open it again; if this stays, ask the app admin.</p><button class="btn" data-account="1">Account</button></div>`;
    if (S.failed === "setup") return `<div class="card" style="background:var(--bad)"><h3>Database update needed</h3><p style="margin:0">The app admin needs to run <b>update-5</b> in Supabase.</p></div>`;
    if (S.failed) return `<div class="card" style="background:var(--bad)">Could not load (${esc(S.failedMsg || "connection problem")}). <button class="btn ghost" data-s="reload" style="min-height:36px">Try again</button></div>`;
    if (!S.me || S.m.edit) return vProfileForm();
    return "";
  }
  const IN = "width:100%;font-size:16px;padding:11px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px";
  function vProfileForm() {
    const me = S.me || {}, f = S.form || (S.form = {display_name:me.display_name || (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state().name : "") || "", username:me.username || "", role:me.role || "student", bio:me.bio || ""});
    return `<div class="card"><h2 style="margin-top:0">${S.me ? "Edit profile" : "Create your profile"}</h2><p class="mute">This is how others find and recognise you.</p>
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px">${S.me ? avatar(S.uid, 72) : `<span style="width:72px;height:72px;border-radius:50%;background:var(--card);display:grid;place-items:center;font-size:28px">👤</span>`}<label class="btn ghost" style="cursor:pointer;min-height:40px">${me.avatar_url ? "Change photo" : "Add photo"}<input type="file" accept="image/*" class="vh" data-savatar="1"></label></div>
      <div style="display:grid;gap:10px"><label>Name<input id="s_name" value="${esc(f.display_name)}" placeholder="e.g. Dawit Alemu" style="${IN}"></label>
      <label>Username<input id="s_user" value="${esc(f.username)}" placeholder="e.g. dawit.a" autocapitalize="none" autocorrect="off" style="${IN}"><span class="note">3–20 letters, numbers, dots or underscores. Others can find you by it.</span></label>
      <div><span class="note">I am</span><div class="seg" style="margin-top:6px"><button data-srole="student" aria-pressed="${f.role === "student"}">a student</button><button data-srole="priest" aria-pressed="${f.role === "priest"}">a priest / teacher</button></div>${f.role === "priest" ? `<p class="note" style="margin:6px 0 0">Students will see you as a priest. The app admin can add a ✓ verified badge after checking.</p>` : ""}</div>
      ${ageField()}
      <label>About you (optional)<textarea id="s_bio" rows="3" maxlength="300" placeholder="${f.role === "priest" ? "e.g. Mergeta at Debre Selam; I teach Deggwa and aquaquam" : "e.g. Learning zema and wereb"}" style="${IN}">${esc(f.bio)}</textarea></label>
      ${S.m.note ? `<div class="card" style="background:var(--bad);margin:0">${esc(S.m.note)}</div>` : ""}
      <button class="btn" data-s="saveprofile" ${S.m.busy ? "disabled" : ""}>${S.m.busy || "Save"}</button>${S.me ? `<button class="btn ghost" data-s="canceledit">Cancel</button>` : ""}</div></div>`;
  }
  // ---------- safety (update-11): birth year, who you may contact, requests, reports ----------
  const isMinorMe = () => S.age == null || new Date().getFullYear() - S.age < 19;
  function yearSelect(idAttr) { const y = new Date().getFullYear(); let o = `<option value="">Choose year</option>`; for (let i = y - 5; i >= y - 100; i--) o += `<option value="${i}">${i}</option>`; return `<select ${idAttr} style="${IN}">${o}</select>`; }
  function ageField() {
    if (!S.safety) return "";
    if (S.age != null) return `<p class="note" style="margin:0">Birth year saved. ${isMinorMe() ? "Under 18: only your classmates and priests can message you." : ""} To change it, ask the app admin.</p>`;
    return `<label>Birth year<span class="note" style="display:block">Needed to keep children safe. Only you and the app admin can see it, and you can set it once.</span>${yearSelect('id="s_byear"')}</label>`;
  }
  function ageCard() {
    if (!S.safety || S.age != null) return "";
    return `<div class="card"><b>Add your birth year to message people</b><p class="mute" style="margin:4px 0 8px">Adults (18+) can message and call each other. Under 18s can talk only with their classmates and priests. Without a birth year, others can't find you. Only you and the app admin see your birth year.</p><div style="display:flex;gap:8px;align-items:center">${yearSelect('id="s_byear2"')}<button class="btn" data-s="saveage" style="min-height:44px">Save</button></div></div>`;
  }
  async function saveAge(y) {
    if (!y) { S.m.note = "Choose your birth year."; return drawM(); }
    const {error} = await S.sb.rpc("set_birth_year", {y:+y}); if (error) { S.m.note = error.message; return drawM(); }
    S.age = +y; S.cstate = {}; S.m.note = ""; await load(); presenceTrack();
  }
  S.cstate = {};
  function contactState(id) {
    if (!S.safety) return "ok";
    if (S.cstate[id]) return S.cstate[id];
    S.cstate[id] = "…"; S.sb.rpc("contact_state", {other:id}).then(({data, error}) => { S.cstate[id] = error ? "ok" : data; drawM(); });
    return "…";
  }
  function contactButtons(id) {
    const st = contactState(id), out = S.creq.find(r => r.from_id === S.uid && r.to_id === id), inc = S.creq.find(r => r.from_id === id && r.to_id === S.uid);
    if (st === "ok") return `<div style="display:grid;grid-template-columns:${window.CALLS ? "1fr 1fr" : "1fr"};gap:8px"><button class="btn" data-sdm="${esc(id)}">Message</button>${window.CALLS ? `<button class="btn ghost" data-spcall="${esc(id)}">📞 Call</button>` : ""}</div>`;
    if (st === "…" || st === "blocked") return "";
    if (st === "closed") return `<p class="note" style="text-align:center;margin:0">${S.age == null ? "Add your birth year (Edit profile) before messaging people." : "Under 18, you can message only your classmates and priests."}</p>`;
    if (inc && inc.status === "pending") return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-screq="${esc(id)}" data-a="accepted">Accept message request</button><button class="btn ghost" data-screq="${esc(id)}" data-a="declined">Decline</button></div>`;
    if (out && out.status === "pending") return `<button class="btn ghost" data-scunreq="${esc(id)}">Message request sent · Cancel</button>`;
    if (out && out.status === "declined") return `<p class="note" style="text-align:center;margin:0">They declined your message request.</p>`;
    return `<button class="btn" data-scask="${esc(id)}">Ask to message</button><p class="note" style="text-align:center;margin:0">They can accept or ignore it. You can chat once they accept.</p>`;
  }
  function requestsCard() {
    const inc = S.creq.filter(r => r.to_id === S.uid && r.status === "pending"); if (!inc.length) return "";
    return `<div class="card"><b>Message requests</b>${inc.map(r => `<div style="display:flex;align-items:center;gap:10px;margin-top:10px"><button class="ig-row" data-sperson="${esc(r.from_id)}" style="flex:1;padding:0">${avatar(r.from_id, 40)}<span style="text-align:left">${nameLine(r.from_id)}</span></button><button class="btn" data-screq="${esc(r.from_id)}" data-a="accepted" style="min-height:38px">Accept</button><button class="btn ghost" data-screq="${esc(r.from_id)}" data-a="declined" style="min-height:38px">Decline</button></div>`).join("")}</div>`;
  }
  // A priest rates a student's singing 1–5 without seeing the app's estimate. Kept for checking the app (update-13/14).
  function rateMsg(id) {
    const m = S.msgs.find(x => x.id === id); if (!m) return;
    const P = new Set(); let noneOff = false;
    const R = {melody:0, rhythm:0, completion:0, overall:0}, L = {melody:"Melody (the right notes and turns)", rhythm:"Rhythm and timing", completion:"Sang the whole line", overall:"Overall"};
    const el = document.createElement("div"); el.className = "ig-menu"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Rate this singing");
    const draw = msg => { el.innerHTML = `<div class="ig-menu-box" style="max-height:88vh;overflow:auto"><b style="font-size:17px">Rate this singing</b><p class="note" style="margin:4px 0 8px">Your own judgement, 1 (far off) to 5 (as taught). You won't see the app's estimate: comparing many blind ratings with it shows whether the app can be trusted. The student sees nothing of this.</p>
      ${Object.keys(R).map(k => `<div style="margin:10px 0"><div class="note" style="color:var(--ink)">${L[k]}</div><div class="seg" style="margin-top:4px">${[1, 2, 3, 4, 5].map(v => `<button data-rk="${k}" data-rv="${v}" aria-pressed="${R[k] === v}">${v}</button>`).join("")}</div></div>`).join("")}
      <div style="margin:10px 0"><div class="note" style="color:var(--ink)">Where were wrong notes? Tick every part of the line that had one.</div><div class="seg" style="margin-top:4px;flex-wrap:wrap">${["Start", "2nd quarter", "3rd quarter", "End"].map((l, q) => `<button data-rp="${q}" aria-pressed="${P.has(q)}">${l}</button>`).join("")}<button data-rp="none" aria-pressed="${noneOff}">None</button></div></div>
      <label class="note" style="color:var(--ink)">Note (optional, for the app's makers)<input data-rnote maxlength="300" style="width:100%;font:inherit;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label>
      ${msg ? `<p class="note" style="color:var(--red)">${esc(msg)}</p>` : ""}<button class="ig-menu-row" data-rsave="1" style="font-weight:800">Save rating</button><button class="ig-menu-row" data-close="1">Cancel</button></div>`; };
    draw("");
    el.onclick = async e => { const b = e.target.closest("button"); if (e.target === el || (b && b.dataset.close)) return el.remove(); if (!b) return;
      if (b.dataset.rk) { const note = (el.querySelector("[data-rnote]") || {}).value || ""; R[b.dataset.rk] = +b.dataset.rv; draw(""); el.querySelector("[data-rnote]").value = note; return; }
      if (b.dataset.rp) { const note = (el.querySelector("[data-rnote]") || {}).value || ""; if (b.dataset.rp === "none") { noneOff = !noneOff; P.clear(); } else { noneOff = false; const q = +b.dataset.rp; P.has(q) ? P.delete(q) : P.add(q); } draw(""); el.querySelector("[data-rnote]").value = note; return; }
      if (b.dataset.rsave) { if (!R.overall) return draw("Choose at least an overall rating.");
        const ratings = Object.fromEntries(Object.entries(R).filter(([, v]) => v)); if (P.size || noneOff) ratings.parts = [...P].sort(); ratings.note = ((el.querySelector("[data-rnote]") || {}).value || "").slice(0, 300);
        const {error} = await S.sb.from("zema_ratings").insert({take_ref:String(id), student:m.sender_id, ratings});
        if (error) return draw(/duplicate|unique/.test(error.message) ? "You already rated this one." : /zema_ratings|relation/.test(error.message) ? "Rating needs the database update (update-13)." : error.message);
        el.remove(); S.m.note = "Rating saved. Thank you."; drawM(); } };
    document.body.appendChild(el);
  }
  async function reportMsg(id) {
    const why = window.prompt("Report this message to the app admin. What's wrong? (optional)", ""); if (why === null) return;
    const {error} = await S.sb.rpc("report_message", {m:id, why:why.slice(0, 300)});
    const m = S.msgs.find(x => x.id === id), other = m && m.sender_id;
    if (error) { S.m.note = /report_message|function/i.test(error.message) ? "Reporting needs the database update (update-11)." : error.message; return drawM(); }
    if (other && window.confirm("Reported. Do you also want to block this person? They won't be able to message or call you.")) { await S.sb.from("blocks").insert({blocker:S.uid, blocked:other}); S.cstate = {}; await load(); }
    S.m.note = "Thank you. The app admin will look at it."; drawM();
  }
  async function vReports() {
    const {data, error} = await S.sb.rpc("admin_reports");
    S.m.reports = error ? {err:error.message} : data || []; drawM();
  }
  function vReportsView() {
    const r = S.m.reports;
    const body = !r ? (vReports(), `<p class="mute">Loading…</p>`) : r.err ? `<p class="mute">${esc(r.err)}</p>` : !r.length ? `<p class="mute">No reports.</p>`
      : r.map(x => `<div class="card" style="${x.status === "closed" ? "opacity:.6" : ""}"><div class="note">${esc(x.src)} · ${ago(x.created_at)} · ${esc(x.status)}${x.reported_minor ? " · <b>reported person is under 18 or age unknown</b>" : ""}</div><p style="margin:6px 0"><b>${esc(x.reported_name || "Someone")}</b>: ${x.kind === "text" ? esc(x.body) : "[" + esc(x.kind) + "] " + esc(x.body || "")}</p><div class="note">Reported by ${esc(x.reporter_name || "someone")}${x.reason ? ": “" + esc(x.reason) + "”" : ""}</div>${x.src === "message" && x.status === "open" ? `<button class="btn ghost" data-sclosereport="${esc(x.id)}" style="min-height:36px;margin-top:8px">Mark handled</button>` : ""}${x.reported ? ` <button class="btn ghost" data-sperson="${esc(x.reported)}" style="min-height:36px;margin-top:8px">Profile</button>` : ""}</div>`).join("");
    return `<div class="ig-top"><button class="ig-ic" data-sback="1" aria-label="Back">‹</button><b style="flex:1">Reports</b></div>${body}`;
  }
  function vProfile(id) {
    const p = P(id), me = id === S.uid, link = S.teach.find(t => (t.student_id === S.uid && t.priest_id === id) || (t.priest_id === S.uid && t.student_id === id)), blocked = S.blocks.some(b => b.blocker === S.uid && b.blocked === id);
    let learn = "";
    if (!me && p.role === "priest" && !isPriest()) learn = !link ? `<button class="btn red" data-sreq="${esc(id)}">Ask to learn with ${esc(p.display_name.split(" ")[0])}</button>` : link.status === "pending" ? `<button class="btn ghost" data-sunreq="${esc(id)}">Request sent · Cancel</button>` : link.status === "accepted" ? `<span class="ev" style="background:var(--green);color:#fff;padding:8px 12px">Your priest ✓</span>` : `<span class="note">Request declined</span>`;
    if (!me && isPriest() && link && link.status === "accepted" && link.priest_id === S.uid) learn = `<span class="ev" style="background:var(--green);color:#fff;padding:8px 12px">Your student ✓</span>`;
    return `<div class="ig-top"><button class="ig-ic" data-sback="1" aria-label="Back">‹</button><b style="flex:1">@${esc(p.username)}</b></div>
      <div style="text-align:center;padding:10px 0 4px">${avatar(id, 96)}<h2 style="margin:10px 0 2px">${esc(p.display_name)}</h2><div class="note">@${esc(p.username)} ${badge(p)}</div>${p.bio ? `<p style="max-width:40ch;margin:10px auto 0">${esc(p.bio)}</p>` : ""}</div>
      <div style="display:grid;gap:8px;margin:16px 0">${me ? `<button class="btn ghost" data-s="editprofile">Edit profile</button>${window.INVITE ? `<button class="btn ghost" data-sinvite="1">＋ Invite friends</button>` : ""}` : `${blocked ? "" : contactButtons(id)}${learn}`}
      ${me && admin() ? `<button class="btn ghost" data-s="reports">🚩 Reports</button>` : ""}
      ${admin() && p.role === "priest" ? `<button class="btn ghost" data-sverify="${esc(id)}" data-v="${p.verified ? 0 : 1}">${p.verified ? "Remove verified badge" : "Verify this priest (admin)"}</button>` : ""}
      ${!me ? `<button class="btn ghost" data-sblock="${esc(id)}" style="color:var(--red)">${blocked ? "Unblock" : "Block"}</button>` : ""}</div>`;
  }

  // ---------- messages ----------
  const convMembers = c => S.members.filter(m => m.conversation_id === c).map(m => m.user_id);
  const convTitle = c => { const v = S.convs.find(x => x.id === c); if (!v) return "Chat"; if (v.kind === "class") { const k = S.classes.find(x => x.id === v.class_id); return k ? k.name : "Class"; } const o = convMembers(c).find(u => u !== S.uid); return P(o).display_name; };
  const convOther = c => convMembers(c).find(u => u !== S.uid);
  // practice videos only in a one-to-one chat between a priest and their own student (the database checks this too: update-19)
  const teachPair = (p, st) => S.teach.some(t => t.priest_id === p && t.student_id === st && t.status === "accepted") || S.classes.some(k => k.priest_id === p && S.cmembers.some(m => m.class_id === k.id && m.student_id === st));
  const canVideo = c => { const v = S.convs.find(x => x.id === c); if (!v || v.kind !== "dm" || !window.VMSG) return false; const o = convOther(c); return !!o && (teachPair(S.uid, o) || teachPair(o, S.uid)); };
  const preview = m => !m ? "" : m.kind === "voice" ? "Voice message" : m.kind === "photo" ? "Photo" : m.kind === "video" ? "🎬 Practice video" : m.kind === "lesson" ? "📖 " + m.body : m.kind === "call" ? ((m.meta || {}).kind === "video" ? "🎥 " : "📞 ") + m.body : m.body;
  function vInbox() {
    const qs = S.m.search.trim().toLowerCase();
    if (qs) {
      const hits = Object.values(S.people).filter(p => p.id !== S.uid && (p.username.includes(qs.replace(/^@/, "")) || p.display_name.toLowerCase().includes(qs))).slice(0, 30);
      return head() + `<div>${hits.map(p => `<button class="ig-row" data-sperson="${esc(p.id)}">${avatar(p.id, 50)}<span style="flex:1;text-align:left">${nameLine(p.id)}${isOn(p.id) ? "<br>" + dot(p.id) : ""}</span></button>`).join("") || `<p class="mute">No one found. They need to open Messages once and save their name and birth year.</p>`}</div>`;
    }
    const mine = new Map(S.members.filter(m => m.user_id === S.uid).map(m => [m.conversation_id, new Date(m.last_read_at).getTime()]));
    const rows = S.convs.map(v => { const ms = S.msgs.filter(m => m.conversation_id === v.id), last = ms[ms.length - 1]; return {v, last, un:ms.some(m => m.sender_id !== S.uid && new Date(m.created_at).getTime() > (mine.get(v.id) || 0)), at:last ? new Date(last.created_at).getTime() : new Date(v.created_at).getTime()}; })
      .filter(r => r.last || r.v.kind === "class").sort((a, b) => b.at - a.at);
    const hasDM = id => S.convs.some(v => v.kind === "dm" && S.members.some(m => m.conversation_id === v.id && m.user_id === id) && S.msgs.some(m => m.conversation_id === v.id));
    const inv = window.INVITE ? INVITE.card(S.people, S.uid, hasDM) : "";
    const invRow = window.INVITE ? `<button class="ig-row" data-sinvite="1"><span style="width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:var(--card);font-size:24px;flex:none">＋</span><span style="flex:1;text-align:left"><b>Invite friends</b><br><span class="note">Share a link or a QR code</span></span></button>` : "";
    return head() + (S.m.note ? `<div class="card" style="background:var(--bad)">${esc(S.m.note)}</div>` : "") + ageCard() + requestsCard() + inv + (window.PUSH ? PUSH.card({onlyIfOff:true}) : "") + (rows.length ? rows.map(r => { const cls = r.v.kind === "class", other = convOther(r.v.id);
      return `<button class="ig-row" data-sconv="${esc(r.v.id)}">${cls ? avatar(r.v.id, 54, r.un, true) : avatar(other, 54, r.un)}<span style="flex:1;min-width:0;text-align:left"><span style="display:block;font-weight:${r.un ? 800 : 600}">${esc(convTitle(r.v.id))} ${cls ? `<span class="ev" style="font-size:11px">Class</span>` : badge(P(other))}</span><span class="note" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${r.un ? "color:var(--ink);font-weight:700" : ""}">${r.last ? esc((r.last.sender_id === S.uid ? "You: " : cls ? P(r.last.sender_id).display_name.split(" ")[0] + ": " : "") + preview(r.last)) + " · " + ago(r.last.created_at) : "Class chat"}</span></span>${r.un ? `<span style="width:10px;height:10px;border-radius:50%;background:#3b82f6;flex:none"></span>` : ""}</button>`; }).join("")
      : `<div class="card" style="text-align:center"><b>No messages yet</b><p class="mute" style="margin:6px 0 0">Tap Message next to anyone below, or search by name or @username.</p></div>`) + peopleCard() + invRow;
  }
  function head() {
    return `<div class="ig-head"><h1 style="margin:0;flex:1">Messages</h1>${window.INVITE ? `<button class="btn ghost" data-sinvite="1" style="min-height:38px;padding:0 12px;margin-right:8px">＋ Invite</button>` : ""}<button data-sperson="${esc(S.uid)}" aria-label="My profile" style="border:0;background:none;padding:0;cursor:pointer">${avatar(S.uid, 38)}</button></div>
      <input id="s_search" value="${esc(S.m.search)}" placeholder="Search people by name or @username" aria-label="Search people" style="width:100%;font-size:16px;padding:11px 14px;border-radius:12px;border:0;background:var(--card);color:var(--ink);margin:8px 0 6px">`;
  }
  const VMSG_T = t => { t = +t || 0; return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") + "." + Math.floor(t * 10) % 10; };
  const dayLabel = t => { const d = new Date(t), td = new Date(), y = new Date(Date.now() - 864e5); return d.toDateString() === td.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString([], {weekday:"short", day:"numeric", month:"short"}); };
  const bars = id => { let h = 7, o = ""; for (let i = 0; i < 26; i++) { h = (h * 9301 + 49297 + id.charCodeAt(i % id.length)) % 233280; o += `<i style="height:${6 + h % 18}px"></i>`; } return o; };
  function vThreadBody() {
    const c = S.m.conv, cls = (S.convs.find(v => v.id === c) || {}).kind === "class", t = S.msgs.filter(m => m.conversation_id === c);
    if (!t.length) return `<p class="mute" style="text-align:center;margin:40px 0">${cls ? "Say ሰላም to your class." : "Start your conversation."}</p>`;
    let h = "", lastDay = "";
    t.forEach((m, i) => {
      const prev = t[i - 1], next = t[i + 1], mine = m.sender_id === S.uid, day = dayLabel(m.created_at), ms = new Date(m.created_at).getTime();
      if (day !== lastDay || (prev && ms - new Date(prev.created_at).getTime() > 3600e3)) { h += `<div class="ig-day">${day} ${new Date(m.created_at).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}</div>`; lastDay = day; }
      const first = !prev || prev.sender_id !== m.sender_id || ms - new Date(prev.created_at).getTime() > 300e3, last = !next || next.sender_id !== m.sender_id || new Date(next.created_at).getTime() - ms > 300e3;
      let body = esc(m.body), media = false;
      if (m.kind === "voice") { media = true; body = `<button class="ig-voice" data-splay="${esc(m.media_url)}"><span class="ig-play">▶</span><span class="ig-bars">${bars(m.id)}</span><span style="font-size:13px;opacity:.85">${mmss(m.dur || 0)}</span></button>`; }
      if (m.kind === "photo") { media = true; const u = window.__mediaUrlNow ? window.__mediaUrlNow(m.media_url) : ""; body = `<img class="ig-photo" data-msrc="${esc(m.media_url)}" ${u ? `src="${esc(u)}"` : ""} alt="Photo" data-sview="${esc(m.media_url)}">`; }
      if (m.kind === "call") { const mt = m.meta || {}, missed = mt.status !== "ended"; body = `<span style="display:flex;align-items:center;gap:10px"><span style="width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;background:${missed ? "rgba(224,36,59,.15)" : "rgba(255,255,255,.18)"}">${mt.kind === "video" ? "🎥" : "📞"}</span><span><b>${esc(m.body)}</b>${window.CALLS ? `<br><span style="text-decoration:underline;cursor:pointer" data-scall="${mt.kind === "video" ? "video" : "audio"}">Call back</span>` : ""}</span></span>`; }
      if (m.kind === "video") { const mt = m.meta || {}; body = `<button class="ig-vid" data-svid="${esc(m.id)}" aria-label="Watch practice video" style="display:flex;align-items:center;gap:10px;background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0;text-align:left"><span style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none;background:rgba(255,255,255,.18);font-size:20px">🎬</span><span><b>Practice video</b><br><span style="font-size:13px;opacity:.85">${m.dur ? mmss(m.dur) + " · " : ""}${mt.size ? (mt.size / 1048576).toFixed(1) + " MB · " : ""}tap to watch</span></span></button>`; }
      if (m.kind === "text" && m.meta && m.meta.vref) body = `<button data-svid="${esc(m.meta.vref)}" data-t="${+m.meta.t || 0}" style="display:inline-flex;align-items:center;gap:4px;border:0;border-radius:12px;padding:2px 8px;margin:0 0 4px;background:rgba(127,127,127,.25);color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer">🎬 ${VMSG_T(m.meta.t)}</button><br>` + body;
      if (m.kind === "lesson") body = `📖 <b>New lesson:</b> ${esc(m.body)}<br><span style="text-decoration:underline;cursor:pointer" data-sopenlesson="${esc((m.meta || {}).lesson || "")}">Open in Zema</span>`;
      const r = S.reacts.filter(x => x.message_id === m.id);
      h += `${cls && !mine && first ? `<div class="note" style="margin:0 0 2px 50px">${esc(P(m.sender_id).display_name)}</div>` : ""}<div class="ig-line ${mine ? "mine" : ""}">${!mine ? (last ? `<span data-sperson="${esc(m.sender_id)}" style="cursor:pointer">${avatar(m.sender_id, 30)}</span>` : `<span style="width:30px;flex:none"></span>`) : ""}<div class="ig-b ${mine ? "mine" : ""} ${media ? "media" : ""} ${first ? "first" : ""} ${last ? "last" : ""}" data-msg="${esc(m.id)}" data-mine="${mine ? 1 : ""}">${body}</div></div>${r.length ? `<div class="ig-rx ${mine ? "mine" : ""}">${[...new Set(r.map(x => x.emoji))].join("")}${r.length > 1 ? `<span>${r.length}</span>` : ""}</div>` : ""}`;
    });
    const lastMine = [...t].reverse().find(m => m.sender_id === S.uid);
    if (lastMine && t[t.length - 1] === lastMine) {
      const others = S.members.filter(m => m.conversation_id === c && m.user_id !== S.uid && new Date(m.last_read_at) >= new Date(lastMine.created_at)).map(m => P(m.user_id).display_name.split(" ")[0]);
      if (others.length) h += `<div class="ig-seen">${cls ? "Seen by " + esc(others.slice(0, 3).join(", ")) + (others.length > 3 ? " +" + (others.length - 3) : "") : "Seen"}</div>`;
    }
    return h;
  }
  function vThread() {
    const c = S.m.conv, v = S.convs.find(x => x.id === c) || {}, cls = v.kind === "class", other = convOther(c), blocked = !cls && S.blocks.some(b => b.blocker === S.uid && b.blocked === other);
    return `<div class="ig-top"><button class="ig-ic" data-sback="1" aria-label="Back">‹</button>${cls ? avatar(c, 36, false, true) : `<span data-sperson="${esc(other)}" style="cursor:pointer">${avatar(other, 36)}</span>`}<span style="flex:1;min-width:0" ${cls ? "" : `data-sperson="${esc(other)}"`}><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(convTitle(c))}</b><span class="note">${cls ? convMembers(c).length + " members" : "@" + esc(P(other).username)}</span></span>
      ${window.CALLS ? `<button class="ig-ic" data-scall="audio" aria-label="Voice call" style="font-size:20px">📞</button><button class="ig-ic" data-scall="video" aria-label="Video call" style="font-size:20px">🎥</button>` : ""}</div>
      ${S.m.note ? `<div class="card" style="background:var(--bad);margin:8px 0">${esc(S.m.note)}</div>` : ""}
      <div id="s_callbar">${window.CALLS && !blocked ? CALLS.banner(c) : ""}</div>
      <div id="s_list" class="ig-list">${vThreadBody()}</div>${S.m.busy ? `<p class="note" style="text-align:right">${esc(S.m.busy)}</p>` : ""}
      ${blocked ? `<p class="note" style="text-align:center">You blocked this person. Unblock them from their profile to message again.</p>` : !cls && other && S.safety && !["ok", "…"].includes(contactState(other)) ? `<p class="note" style="text-align:center;padding:0 12px">This chat is closed under the safety rules. ${contactState(other) === "request" ? `Open their profile to send a message request.` : S.age == null ? "Add your birth year in your profile." : "Under 18s can message only classmates and priests."}</p>` : S.m.vr ? `<div class="ig-comp"><button class="ig-ic" data-s="vcancel" style="color:var(--red)">✕</button><div style="flex:1;display:flex;align-items:center;gap:10px;background:var(--card);border-radius:22px;padding:10px 14px"><span class="ig-dot"></span><b id="s_vtime">0:00</b><span class="note">Recording…</span></div><button class="ig-send" data-s="vsend">➤</button></div>`
      : `<div class="ig-comp"><label class="ig-ic" style="cursor:pointer" aria-label="Send a photo"><svg width="24" height="24" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12.5" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/></svg><input type="file" accept="image/*" class="vh" data-sphoto="1"></label>${canVideo(c) ? `<button class="ig-ic" data-s="video" aria-label="Send a practice video" style="font-size:20px">🎬</button>` : ""}<textarea id="s_text" rows="1" placeholder="Message…" aria-label="Message"></textarea><button class="ig-ic" data-s="vstart" id="s_mic" aria-label="Voice message"><svg width="22" height="22" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><button class="ig-send" data-s="send" id="s_send" hidden aria-label="Send">➤</button></div>`}
      <p class="note" style="text-align:center;margin:6px 0 0">🔒 Only ${cls ? "this class" : "the two of you"} can read these messages.</p>`;
  }
  function vMessages() {
    const g = gate("send private messages"); if (g) return g;
    if (S.m.view === "reports") return vReportsView();
    if (S.m.view === "person" && S.m.person) return vProfile(S.m.person);
    if (S.m.view === "thread" && S.m.conv) return vThread();
    return vInbox();
  }
  function drawM() {
    if (!mRoot || !mRoot.isConnected) return;
    const a = document.activeElement;
    if (S.m.view === "thread" && document.getElementById("s_list") && !S.m.vr) { const l = document.getElementById("s_list"), mm = document.getElementById("main"), atEnd = !mm || mm.scrollHeight - mm.scrollTop - mm.clientHeight < 160; l.innerHTML = vThreadBody(); const cb = document.getElementById("s_callbar"); if (cb && window.CALLS) cb.innerHTML = CALLS.banner(S.m.conv); markRead(); imgs(mRoot); if (atEnd) endScroll(); return; }
    if (a && mRoot.contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "file" && a.id !== "s_search") { clearTimeout(drawM.t); drawM.t = setTimeout(drawM, 800); return; }
    const pos = a && a.id === "s_search" ? a.selectionStart : null;
    mRoot.innerHTML = vMessages(); imgs(mRoot);
    if (pos != null) { const n = document.getElementById("s_search"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch(e) {} } }
    if (S.m.view === "thread") { markRead(); endScroll(); }
  }
  const endScroll = () => { const mm = document.getElementById("main"); if (mm) mm.scrollTop = mm.scrollHeight; };
  function imgs(root) { root.querySelectorAll("img[data-msrc]:not([src])").forEach(i => window.__mediaUrl(i.dataset.msrc).then(u => i.src = u).catch(() => {})); root.querySelectorAll("[data-avatar]").forEach(s => { if (s.dataset.avatar && window.__mediaUrl) window.__mediaUrl(s.dataset.avatar).then(u => { const im = document.createElement("img"); im.src = u; im.alt = ""; im.style.cssText = s.style.cssText + ";object-fit:cover"; s.replaceWith(im); }).catch(() => {}); }); }
  async function markRead() {
    const c = S.m.conv, me = S.members.find(m => m.conversation_id === c && m.user_id === S.uid), last = S.msgs.filter(m => m.conversation_id === c).pop();
    if (!me || !last || new Date(me.last_read_at) >= new Date(last.created_at)) return;
    me.last_read_at = new Date().toISOString(); counts();
    S.sb.from("conversation_members").update({last_read_at:me.last_read_at}).eq("conversation_id", c).eq("user_id", S.uid).then(() => {});
  }
  async function send(fields) {
    const {data, error} = await S.sb.from("messages").insert(Object.assign({conversation_id:S.m.conv}, fields)).select().single();
    if (error) throw error; S.msgs.push(data); drawM(); endScroll(); if (window.PUSH) try { Promise.resolve(PUSH.notify("msg", data.id)).catch(() => {}); } catch(e) {}
  }
  let player = null, playKey = "";
  function playUrl(u, btn) {
    if (player && playKey === u && !player.paused) { player.pause(); return; }
    const go = url => { if (player) player.pause(); player = new Audio(url); playKey = u; player.setAttribute("playsinline", ""); try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e) {} return player.play(); };
    const now = window.__mediaUrlNow ? window.__mediaUrlNow(u) : ""; if (now) return go(now).catch(() => {});
    if (btn) btn.style.opacity = .6; window.__mediaUrl(u).then(url => { if (btn) btn.style.opacity = 1; go(url).catch(() => { if (btn) btn.title = "Tap again to play"; }); }).catch(() => {});
  }
  async function openDM(id) {
    try { const {data, error} = await S.sb.rpc("start_dm", {other:id}); if (error) throw error; if (!S.convs.find(v => v.id === data)) await load(); S.m.conv = data; S.m.view = "thread"; S.m.note = ""; if (window.__geezGo) window.__geezGo("msg"); else drawM(); return true; }
    catch(e) { if (/not_allowed/.test(e.message || "")) { S.m.view = "person"; S.m.person = id; S.m.note = ""; drawM(); return false; } S.m.note = /blocked/.test(e.message || "") ? "You can't message this person." : "Could not open the chat (" + (e.message || "error") + ")"; drawM(); return false; }
  }
  function menu(id, mine) {
    const el = document.createElement("div"); el.className = "ig-menu";
    el.innerHTML = `<div class="ig-menu-box"><div style="display:flex;gap:6px;justify-content:space-between">${["❤️","🙏","👍","😂","😮","😢"].map(e => `<button data-react="${e}">${e}</button>`).join("")}</div>${!mine && isPriest() && (S.msgs.find(x => x.id === id) || {}).kind === "voice" ? `<button data-rate="1" class="ig-menu-row">⭐ Rate this singing</button>` : ""}${mine ? `<button data-unsend="1" class="ig-menu-row" style="color:var(--red)">Unsend</button>` : `<button data-report="1" class="ig-menu-row" style="color:var(--red)">Report</button>`}<button data-close="1" class="ig-menu-row">Cancel</button></div>`;
    el.onclick = async e => { const b = e.target.closest("button"); if (e.target === el || (b && b.dataset.close)) return el.remove(); if (!b) return; el.remove();
      if (b.dataset.react) react(id, b.dataset.react);
      if (b.dataset.report) reportMsg(id);
      if (b.dataset.rate) rateMsg(id);
      if (b.dataset.unsend) { const m = S.msgs.find(x => x.id === id), {error} = await S.sb.from("messages").delete().eq("id", id); if (!error) { if (m && m.media_url) removeOwnFile(m.media_url); S.msgs = S.msgs.filter(x => x.id !== id); } drawM(); } };
    document.body.appendChild(el);
  }
  async function react(id, emoji) {
    const ex = S.reacts.find(r => r.message_id === id && r.user_id === S.uid);
    if (ex && ex.emoji === emoji) { await S.sb.from("reactions").delete().eq("message_id", id).eq("user_id", S.uid); S.reacts = S.reacts.filter(r => r !== ex); }
    else { const {error} = await S.sb.from("reactions").upsert({message_id:id, user_id:S.uid, emoji}, {onConflict:"message_id,user_id"}); if (!error) { S.reacts = S.reacts.filter(r => r !== ex); S.reacts.push({message_id:id, user_id:S.uid, emoji}); } }
    drawM();
  }

  // ---------- teaching ----------
  const myStudents = () => S.teach.filter(t => t.priest_id === S.uid && t.status === "accepted");
  const myPriests = () => S.teach.filter(t => t.student_id === S.uid);
  const visibleLessons = () => isPriest() ? S.lessons.filter(l => l.priest_id === S.uid) : S.lessons;
  const lessonAttempts = l => S.attempts.filter(a => a.lesson_id === l);
  const fbFor = a => S.feedback.filter(f => f.attempt_id === a);
  const inboxAttempts = () => S.attempts.filter(a => { const l = S.lessons.find(x => x.id === a.lesson_id); return l && l.priest_id === S.uid; }).map(a => Object.assign({fb:fbFor(a.id)}, a));
  const targetsOf = l => S.targets.filter(t => t.lesson_id === l).map(t => t.class_id ? (S.classes.find(c => c.id === t.class_id) || {}).name + " (class)" : P(t.student_id).display_name).join(", ");
  function tabs(list) { const cur = S.t.tab || list[0][0]; return `<div class="seg">${list.map(([k, label, n]) => `<button data-stab="${k}" aria-pressed="${cur === k}">${label}${n ? ` <span style="background:var(--red);color:#fff;border-radius:99px;padding:0 6px;font-size:12px">${n}</span>` : ""}</button>`).join("")}</div>`; }
  function vTeach() {
    const g = gate("learn with a priest"); if (g) return g;
    if (S.t.lesson) return vLesson(S.t.lesson);
    if (S.t.att) return vAttempt(S.t.att);
    if (S.t.newLesson) return vNewLesson();
    if (S.t.student) return vStudent(S.t.student);
    if (S.t.cls) return vClass(S.t.cls);
    const top = `<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><button class="btn ghost" data-sgoz="1" style="min-height:40px">‹ Zema</button><span style="flex:1"></span><button data-sme="1" style="border:0;background:none;cursor:pointer;display:flex;align-items:center;gap:8px;color:var(--ink)">${avatar(S.uid, 36)}<span class="note">@${esc(S.me.username)}</span></button></div>`;
    if (isPriest()) {
      const req = S.teach.filter(t => t.priest_id === S.uid && t.status === "pending"), inbox = inboxAttempts(), waiting = inbox.filter(a => !a.fb.length);
      const cur = S.t.tab || "inbox";
      let body = "";
      if (cur === "inbox") body = (waiting.length ? waiting : inbox.slice(0, 20)).map(a => { const l = S.lessons.find(x => x.id === a.lesson_id) || {}; return `<button class="ig-row" data-satt="${esc(a.id)}">${avatar(a.student_id, 46)}<span style="flex:1;min-width:0;text-align:left"><b>${esc(P(a.student_id).display_name)}</b> · ${esc(l.title || "")}<br><span class="note">${ago(a.created_at)} · ${a.fb.length ? "feedback sent ✓" : "<b style='color:var(--red)'>waiting for you</b>"}</span></span><span style="color:var(--mute)">›</span></button>`; }).join("") || `<p class="mute">No attempts yet. Record a lesson and assign it to your students.</p>`;
      if (cur === "students") body = (req.length ? `<h3>Requests (${req.length})</h3>` + req.map(t => `<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span data-sperson="${esc(t.student_id)}" style="cursor:pointer">${avatar(t.student_id, 46)}</span><span style="flex:1;min-width:140px">${nameLine(t.student_id)}${t.note ? `<br><span class="mute">“${esc(t.note)}”</span>` : ""}</span><button class="btn" data-saccept="${esc(t.student_id)}" style="min-height:40px">Accept</button><button class="btn ghost" data-sdecline="${esc(t.student_id)}" style="min-height:40px">Decline</button></div>`).join("") : "")
        + `<h3>My students (${myStudents().length})</h3>` + (myStudents().map(t => { const att = S.attempts.filter(a => a.student_id === t.student_id), w = inbox.filter(a => a.student_id === t.student_id && !a.fb.length).length; return `<button class="ig-row" data-sstudent="${esc(t.student_id)}">${avatar(t.student_id, 46)}<span style="flex:1;text-align:left">${nameLine(t.student_id)}</span><span class="note" style="text-align:right">${att.length} attempt${att.length === 1 ? "" : "s"}${w ? `<br><b style="color:var(--red)">${w} waiting</b>` : ""}</span></button>`; }).join("") || `<p class="mute">No students yet. Students find you by searching your name or @${esc(S.me.username)} in Messages, then tap “Ask to learn”.</p>`);
      if (cur === "classes") body = `<div class="card"><div style="display:flex;gap:8px"><input id="s_cname" placeholder="New class, e.g. Saturday wereb" style="${IN};margin:0;flex:1"><button class="btn" data-s="newclass" style="min-height:44px">Create</button></div></div>` + (S.classes.filter(c => c.priest_id === S.uid).map(c => `<button class="ig-row" data-sclass="${esc(c.id)}">${avatar(c.id, 46, false, true)}<span style="flex:1;text-align:left"><b>${esc(c.name)}</b><br><span class="note">${S.cmembers.filter(m => m.class_id === c.id).length} students</span></span><span style="color:var(--mute)">›</span></button>`).join("") || `<p class="mute">Create a class to teach several students together, with its own group chat.</p>`);
      if (cur === "progress") body = vProgress();
      if (cur === "lessons") body = `<button class="btn red wide" data-s="newlesson">● Record a new lesson</button>` + (visibleLessons().map(l => `<button class="ig-row" data-slesson="${esc(l.id)}"><span style="width:46px;height:46px;border-radius:12px;background:var(--card);display:grid;place-items:center;font-size:20px;flex:none">♪</span><span style="flex:1;min-width:0;text-align:left"><b>${esc(l.title)}</b>${examOf(l) ? ` <span class="chip" style="min-height:0;padding:1px 8px;font-size:12px">📝 Test</span>` : ""}<br><span class="note">To ${esc(targetsOf(l.id) || "nobody yet")} · ${lessonAttempts(l.id).length} attempts</span></span><span style="color:var(--mute)">›</span></button>`).join("") || `<p class="mute">No lessons yet.</p>`);
      return top + `<h1 style="margin:4px 0 10px">Priest dashboard</h1>` + tabs([["inbox","Inbox",waiting.length],["students","Students",req.length],["progress","Progress"],["classes","Classes"],["lessons","Lessons"]]) + (S.t.note ? `<div class="card" style="background:var(--bad)">${esc(S.t.note)}</div>` : "") + body;
    }
    // student
    const mine = myPriests(), cur = S.t.tab || "lessons", lessons = visibleLessons();
    let body = "";
    if (cur === "lessons") body = lessons.slice().sort((a, b) => { const da = !tried(a.id, S.uid) && dueOf(a.id, S.uid), db = !tried(b.id, S.uid) && dueOf(b.id, S.uid); return da && db ? da.localeCompare(db) : da ? -1 : db ? 1 : 0; }).map(l => { const at = S.attempts.filter(a => a.lesson_id === l.id && a.student_id === S.uid), fb = at.flatMap(a => fbFor(a.id)), newFb = fb.some(f => !seenFb[f.id]);
      return `<button class="ig-row" data-slesson="${esc(l.id)}">${avatar(l.priest_id, 46)}<span style="flex:1;min-width:0;text-align:left"><b>${esc(l.title)}</b>${examOf(l) ? ` <span class="chip" style="min-height:0;padding:1px 8px;font-size:12px">📝 Test</span>` : ""}<br><span class="note">${esc(P(l.priest_id).display_name)} · ${at.length ? at.length + " tr" + (at.length === 1 ? "y" : "ies") + "" : "<b style='color:var(--red)'>new</b>"}${dueLabel(dueOf(l.id, S.uid), at.length > 0)}${newFb ? " · <b style='color:var(--green)'>new feedback</b>" : ""}</span></span><span style="color:var(--mute)">›</span></button>`; }).join("") || `<p class="mute">${mine.some(t => t.status === "accepted") ? "No lessons yet. Your priest will assign them here." : "Find a priest first, then their lessons appear here."}</p>`;
    if (cur === "priests") body = (mine.map(t => `<button class="ig-row" data-sperson="${esc(t.priest_id)}">${avatar(t.priest_id, 46)}<span style="flex:1;text-align:left">${nameLine(t.priest_id)}</span><span class="note">${t.status === "accepted" ? "✓ your priest" : t.status === "pending" ? "request sent" : "declined"}</span></button>`).join("") || "")
      + `<div class="card" style="margin-top:12px"><b>Join a class</b><p class="note" style="margin:2px 0 8px">Your priest can give you a 6-letter class code.</p><div style="display:flex;gap:8px"><input id="s_ccode" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="e.g. 4RDNUD" style="${IN};margin:0;flex:1;letter-spacing:.15em;text-transform:uppercase"><button class="btn" data-s="joinclass" style="min-height:44px">Join</button></div></div>`
      + `<h3>Find a priest</h3><input id="s_psearch" value="${esc(S.t.text)}" placeholder="Search priests by name or @username" style="${IN}">` + Object.values(S.people).filter(p => p.role === "priest" && p.id !== S.uid && (!S.t.text || (p.display_name + " " + p.username).toLowerCase().includes(S.t.text.toLowerCase().replace(/^@/, "")))).sort((a, b) => (b.verified - a.verified)).slice(0, 30).map(p => `<button class="ig-row" data-sperson="${esc(p.id)}">${avatar(p.id, 46)}<span style="flex:1;text-align:left">${nameLine(p.id)}${p.bio ? `<br><span class="note">${esc(p.bio.slice(0, 80))}</span>` : ""}</span><span style="color:var(--mute)">›</span></button>`).join("");
    return top + `<h1 style="margin:4px 0 10px">Learn with a priest</h1>` + tabs([["lessons","My lessons",teachCount()],["priests","My priests"]]) + (S.t.note ? `<div class="card" style="background:var(--bad)">${esc(S.t.note)}</div>` : "") + (S.t.busy ? `<p class="note">${esc(S.t.busy)}</p>` : "") + body;
  }
  function vNewLesson() {
    const n = S.t.newLesson, st = myStudents(), cl = S.classes.filter(c => c.priest_id === S.uid), on = S.t.rec === "lesson";
    return `<button class="btn ghost" data-sclose="1" style="min-height:40px">‹ Back</button><h2>New lesson</h2><div style="display:grid;gap:10px">
      <label>Title<input id="s_ltitle" value="${esc(n.title || "")}" placeholder="e.g. Timket wereb, line 1" style="${IN}"></label>
      <label>Words in Ge'ez (optional, helps the word check)<textarea id="s_lbody" rows="2" style="${IN};font-family:'Abyssinica SIL',Inter,serif">${esc(n.body || "")}</textarea></label>
      ${n.file ? `<div class="card" style="background:var(--ok);margin:0;display:flex;gap:8px;align-items:center"><b style="flex:1">✓ Recorded · ${mmss(n.file.dur || 0)}</b><button class="btn ghost" data-s="checkrec" style="min-height:40px">▶ Check</button><button class="btn ghost" data-s="lessonrec" style="min-height:40px">Record again</button></div>`
        : `<button class="qbig ${on ? "rec" : ""}" style="--qc:#b8102a;min-height:120px" data-s="lessonrec">${on ? "■ Stop" : "● Record the chant"}<span class="note" style="color:#fff" id="s_rtime"></span></button><label class="note" style="text-align:center;cursor:pointer;text-decoration:underline">or upload a recording<input type="file" accept="audio/*,.m4a,.mp3,.wav" class="vh" data-slfile="1"></label>`}
      <div><b>Send to</b><div style="display:grid;gap:6px;margin-top:6px">${cl.map(c => `<label class="ig-row" style="cursor:pointer"><input type="checkbox" data-stc="${esc(c.id)}" ${n.classes && n.classes.includes(c.id) ? "checked" : ""} style="width:22px;height:22px">${avatar(c.id, 34, false, true)}<b>${esc(c.name)}</b> <span class="note">class</span></label>`).join("")}${st.map(t => `<label class="ig-row" style="cursor:pointer"><input type="checkbox" data-sts="${esc(t.student_id)}" ${n.students && n.students.includes(t.student_id) ? "checked" : ""} style="width:22px;height:22px">${avatar(t.student_id, 34)}<span>${esc(P(t.student_id).display_name)}</span></label>`).join("") || (cl.length ? "" : `<p class="mute">Accept a student first.</p>`)}</div></div>
      <label>Due date (optional)<input type="date" id="s_ldue" value="${esc(n.due || "")}" min="${new Date().toISOString().slice(0, 10)}" style="${IN}"></label>
      ${examForm(n)}
      ${S.t.note ? `<div class="card" style="background:var(--bad);margin:0">${esc(S.t.note)}</div>` : ""}
      <button class="btn wide" data-s="publishlesson" ${S.t.busy ? "disabled" : ""}>${S.t.busy || "Send lesson"}</button></div>`;
  }
  // ---------- tests (update-15) ----------
  const RUBRIC = ["Melody", "Rhythm and timing", "Words", "Whole chant, no stops"];
  function examForm(n) {
    const x = n.exam;
    return `<div class="card" style="margin:0"><label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" data-sexam="on" ${x ? "checked" : ""} style="width:22px;height:22px"><b>Make this a test</b></label>
      ${x ? `<div style="display:grid;gap:10px;margin-top:10px">
        <div><span class="note">Kind</span><div class="seg" style="margin-top:4px"><button data-sexmode="practice" aria-pressed="${x.mode === "practice"}">Practice test</button><button data-sexmode="independent" aria-pressed="${x.mode === "independent"}">Independent</button></div>
          <p class="note" style="margin:4px 0 0">${x.mode === "independent" ? "Your recording is hidden until the student has used their tries (the app can't stop them hearing it elsewhere). The app's estimate is shown only after sending." : "Students can listen as often as they like before singing."}</p></div>
        <div><span class="note">Tries allowed</span><div class="seg" style="margin-top:4px">${[1, 2, 3, 0].map(a => `<button data-sexatt="${a}" aria-pressed="${x.attempts === a}">${a || "No limit"}</button>`).join("")}</div></div>
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-sexstrict="1" ${x.strict ? "checked" : ""} style="width:22px;height:22px"> No tries after the due date</label>
        <div><span class="note">You will mark (1–5 each)</span><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${RUBRIC.map(r => `<label class="chip" style="min-height:40px;gap:6px"><input type="checkbox" data-sexrub="${esc(r)}" ${x.rubric.includes(r) ? "checked" : ""}> ${esc(r)}</label>`).join("")}</div></div></div>` : ""}</div>`;
  }
  const examOf = l => l && l.exam && typeof l.exam === "object" ? l.exam : null;
  const triesUsed = id => S.attempts.filter(a => a.lesson_id === id && a.student_id === S.uid).length;
  function examBanner(l, mine) {
    const x = examOf(l); if (!x) return "";
    const used = triesUsed(l.id), left = x.attempts ? Math.max(0, x.attempts - used) : null, due = mine ? "" : dueOf(l.id, S.uid);
    return `<div class="card" style="border-left:4px solid var(--gold)"><b>📝 ${x.mode === "independent" ? "Independent test" : "Practice test"}</b><p class="note" style="margin:4px 0 0">${x.mode === "independent" ? "Sing from memory: the recording is hidden until you've used your tries. " : ""}${x.attempts ? (mine ? x.attempts + " tries each" : left + " of " + x.attempts + " tries left") : "No limit on tries"}${x.strict ? " · closes on the due date" : ""}${due ? " · due " + esc(dueLabel(due)) : ""}${x.rubric && x.rubric.length ? " · marked on: " + x.rubric.map(esc).join(", ") : ""}.</p><p class="note" style="margin:4px 0 0">The app's number is an estimate. ${mine ? "Your marks and decision are what count." : "Your priest's marks and decision are what count."}</p></div>`;
  }
  // ---------- phrases on the lesson recording (update-17) ----------
  // The priest drags across the waveform to mark a phrase and adds a note; students loop each phrase.
  function phraseCard(l, mine) {
    const ph = Array.isArray(l.phrases) ? l.phrases : [], wid = "les" + l.id, open = S.t.phr === l.id;
    if (!ph.length && !mine) return "";
    if (open && window.WAVE) setTimeout(() => { if (WAVE.ready(wid)) return WAVE.paint(wid); window.__mediaUrl(l.audio_url).then(u => fetch(u)).then(r => r.blob()).then(b => WAVE.attach(wid, b)).catch(() => { S.t.note = "Couldn't load the recording for the waveform."; drawT(); }); }, 0);
    return `<div class="card"><div style="display:flex;align-items:center;gap:8px"><b style="flex:1">Phrases${ph.length ? " (" + ph.length + ")" : ""}</b>${window.WAVE ? `<button class="chip" data-sphr="${esc(l.id)}" aria-pressed="${open}">〰 ${open ? "Hide waveform" : mine ? "Mark phrases" : "Waveform"}</button>` : ""}</div>
      ${ph.length ? ph.map((p, i) => `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:8px 0;margin-top:${i ? 0 : 6}px"><button class="btn ghost" data-sphplay="${i}" data-l="${esc(l.id)}" style="min-height:40px;min-width:44px;padding:0 10px" aria-label="Loop phrase ${i + 1}">🔁</button><span style="flex:1;min-width:0"><b>${i + 1}.</b> <span class="note">${mmss(p.a)}.${Math.floor(p.a * 10) % 10}–${mmss(p.b)}.${Math.floor(p.b * 10) % 10}${(() => { const x = !mine && ((lphr()[l.id] || {}).ph || {})[i]; return x && x.a === p.a ? ` · your best ${x.best} (${x.n} tr${x.n === 1 ? "y" : "ies"})` : ""; })()}</span>${p.note ? `<br>${esc(p.note)}` : ""}</span>${mine ? `<button class="chip" data-sphdel="${i}" data-l="${esc(l.id)}" aria-label="Delete phrase ${i + 1}">✕</button>` : window.WAVE && E() ? `<button class="btn ghost" data-sphsing="${i}" data-l="${esc(l.id)}" style="min-height:40px;padding:0 10px" aria-label="Sing phrase ${i + 1}">🎙 Sing</button>` : ""}</div>${S.t.phres && S.t.phres.key === l.id + ":" + i ? `<div style="padding:0 0 8px">${S.t.phres.res ? E().resultHTML(S.t.phres.res) : ""}${S.t.phres.err ? `<p class="note" style="color:var(--red)">${esc(S.t.phres.err)}</p>` : ""}<button class="btn ghost" data-sphme="1" style="min-height:40px">▶ You</button> <span class="note">Practice only: not sent to your priest.</span></div>` : ""}`).join("")
        : `<p class="note" style="margin:6px 0 0">Mark the hard parts so students can loop each one: open the waveform, drag across a phrase, add a note, save.</p>`}
      ${open ? WAVE.html(wid) + (mine ? `<div style="display:flex;gap:8px;margin-top:8px"><input id="s_phnote" maxlength="300" placeholder="Note for this phrase, e.g. the voice rises here" style="${IN};margin:0;flex:1"><button class="btn" data-sphadd="${esc(l.id)}" style="min-height:44px">＋ Save phrase</button></div>` : "") : ""}
      ${!open && ph.length ? `<p class="note" style="margin:4px 0 0">Tap 🔁 to repeat a phrase${window.WAVE ? " (opens the waveform)" : ""}.</p>` : ""}</div>`;
  }
  // a student's own best estimate per lesson phrase (geez-lphr, synced): {lessonId: {title, ph: {i: {best, n, t, a, b}}}}
  const lphr = () => { try { return JSON.parse(localStorage.getItem("geez-lphr") || "{}"); } catch(e) { return {}; } };
  function lphrSave(l, i, s) { const o = lphr(), L = o[l.id] = o[l.id] || {title:l.title, ph:{}}, p = l.phrases[i], x = L.ph[i] || {best:0, n:0};
    L.title = l.title; L.at = Date.now(); L.ph[i] = {best:Math.max(x.best, Math.round(s)), n:x.n + 1, t:Date.now(), a:p.a, b:p.b}; try { localStorage.setItem("geez-lphr", JSON.stringify(o)); } catch(e) {} if (window.SYNC) SYNC.soon(); }
  // lines for the Sing screen: the priest's timed words, or the lesson text spread over the marked phrases
  function lessonSing(l, st) { // st: where the chant starts (spoken words before it are skipped)
    let ph = Array.isArray(l.phrases) ? l.phrases.filter(p => p.b > p.a) : [];
    if (!ph.length || !window.SING) return null;
    const exact = ph.every(p => (p.g || "").trim());
    if (st > 0) { if (!exact) { const k = ph.filter(p => p.b > st + 1); if (k.length) ph = k; } if (ph[0].a < st && ph[0].b > st + 1) ph = [Object.assign({}, ph[0], {a:st})].concat(ph.slice(1)); }
    if (exact) return {lines:ph.map(p => ({a:p.a, b:p.b, g:p.g, en:p.note || ""})), approx:false};
    const text = String(l.body || "").split(/\n+/).map(x => x.trim()).filter(Boolean); if (!text.length) return null;
    return {lines:SING.distribute(text, ph.map(p => [p.a, p.b])), approx:text.length !== ph.length};
  }
  let lesBuf = {}, lesStart = {};
  // ---- Sing scores shared with the lesson's priest (update-20). Numbers only; the student can switch it off. ----
  const SHARE = "geez-share-sing", sharing = () => { try { return localStorage.getItem(SHARE) !== "0"; } catch(e) { return true; } };
  function recordSing(l, i, score, words) {
    if (!S.sb || !S.uid || !l.priest_id || l.priest_id === S.uid || S.singMissing || !sharing() || score == null) return;
    S.sb.rpc("record_sing", {p_lesson:l.id, p_line:i, p_score:Math.round(score), p_words:String(words || "").slice(0, 80)}).then(({error}) => { if (error && /record_sing|function|schema cache/i.test(error.message)) S.singMissing = true; }, () => {});
  }
  const singOf = (sid, lid) => (S.sing || []).filter(x => x.student_id === sid && (!lid || x.lesson_id === lid));
  function singSum(rows) { if (!rows.length) return null; const avg = Math.round(rows.reduce((a, x) => a + x.best, 0) / rows.length); return {avg, lines:rows.length, tries:rows.reduce((a, x) => a + x.tries, 0), last:rows.map(x => x.updated_at).sort().pop()}; }
  const tone = v => v >= 75 ? "var(--green)" : v >= 50 ? "var(--gold-ink)" : "var(--red)";
  function singCardPriest(l) { // on the priest's own lesson: each student's best score per line
    if (S.singMissing) return `<div class="card"><b>Students' singing</b><p class="note" style="margin:4px 0 0">Needs database update 20 (ask the admin to run it). Then students' line scores from the Sing screen appear here.</p></div>`;
    const sids = [...new Set((S.sing || []).filter(x => x.lesson_id === l.id).map(x => x.student_id))];
    if (!sids.length) return `<div class="card"><b>Students' singing</b><p class="note" style="margin:4px 0 0">No student has sung this lesson on the Sing screen yet. Their best score per line will appear here (numbers only, no recordings).</p></div>`;
    const rows = sids.map(sid => { const r = singOf(sid, l.id).sort((a, b) => a.line - b.line); return {sid, r, sum:singSum(r)}; }).sort((a, b) => a.sum.avg - b.sum.avg);
    return `<div class="card"><b>Students' singing</b><p class="note" style="margin:2px 0 8px">Best score per line from the app's estimate (rough, see About). Weakest students first.</p>
      ${rows.map(({sid, r, sum}) => `<div style="display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:8px 0">${avatar(sid, 34)}<span style="flex:1;min-width:0"><b>${esc(P(sid).display_name)}</b> <span style="font-weight:800;color:${tone(sum.avg)}">${sum.avg}%</span><br><span class="note">${sum.tries} tr${sum.tries === 1 ? "y" : "ies"} · ${ago(sum.last)}</span>
        <span style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">${r.map(x => `<span title="${esc(x.words)}" style="min-width:34px;text-align:center;padding:2px 6px;border-radius:8px;border:1px solid var(--line);font-weight:700;font-size:14px;color:${tone(x.best)}">${x.line + 1}: ${x.best}</span>`).join("")}</span></span></div>`).join("")}</div>`;
  }
  // o (optional): {blob, who, say(msg|"", isError)} — used by saved lessons (js/offline.js) so they work without internet
  async function openLessonSing(l, line, o) {
    o = o || {}; const say = o.say || ((m, bad) => { if (bad) S.t.note = m; else S.t.busy = m; drawT(); });
    const D0 = lessonSing(l); if (!D0) return false;
    // a copy saved on this phone is used first: no download, works offline
    let blob = o.blob || null; if (!blob && window.OFFL && OFFL.has(l.id)) { try { blob = await OFFL.blobFor(l.id); } catch(e) {} }
    let src = blob; if (!src) { try { src = await window.__mediaUrl(l.audio_url); } catch(e) { say("Couldn't load the recording.", true); return false; } }
    const who = o.who || P(l.priest_id).display_name;
    let bufP = null; // decode the lesson once, shared by scoring and the melody lane
    const getBuf = () => lesBuf[l.id] ? Promise.resolve(lesBuf[l.id]) : bufP || (bufP = (async () => { const b = blob ? await blob.arrayBuffer() : await (await fetch(src)).arrayBuffer(), ctx = new (window.AudioContext || window.webkitAudioContext)(); try { lesBuf[l.id] = await ctx.decodeAudioData(b); } finally { try { ctx.close(); } catch(e) {} bufP = null; } return lesBuf[l.id]; })());
    // skip spoken words before the chant (the priest introducing the lesson): find where the singing starts
    if (!lesStart[l.id]) { say("Getting the lesson ready…"); try { const buf = await getBuf(); lesStart[l.id] = {st:ZEMA._api.chantStart(await ZEMA._api.contourFromBuffer(buf, true))}; } catch(e) { lesStart[l.id] = {st:0}; } say(""); }
    const D = lessonSing(l, lesStart[l.id].st) || D0;
    const st = lesStart[l.id].st, D0a = D0.lines[0] ? D0.lines[0].a : 0;
    const canShare = S.sb && S.uid && l.priest_id && l.priest_id !== S.uid && !S.singMissing;
    SING.open({title:l.title, who, src, startLine:line, share:canShare ? {who, key:SHARE} : null, reopen:{k:"l", id:l.id}, lines:D.lines, approx:D.approx, intro:st > 0 && D.lines[0] && D.lines[0].a > D0a ? {skip:D.lines[0].a, from:D0a} : null,
      score:async (i, take) => {
        const ln = D.lines[i];
        await getBuf();
        const r = await E().compareFiles(WAVE._wavOf(lesBuf[l.id], ln.a, ln.b), take, "");
        const pi = (l.phrases || []).findIndex(p => Math.abs(p.b - ln.b) < 0.05); if (pi >= 0 && r && r.overall != null) lphrSave(l, pi, r.overall);
        recordSing(l, i, r.overall, ln.g);
        return {overall:r.overall, tip:ZEMA._api.tip(r), html:E().resultHTML(r, {noScore:true})};
      },
      ref:async i => { const ln = D.lines[i], Z = ZEMA._api;
        await getBuf();
        return Z.contourFromBuffer(await Z.decodeFile(WAVE._wavOf(lesBuf[l.id], ln.a, ln.b))); },
      key:"l:" + l.id});
    return true;
  }
  async function openTimer(l) {
    let src; try { src = await window.__mediaUrl(l.audio_url); } catch(e) { S.t.note = "Couldn't load the recording."; return drawT(); }
    const ph = Array.isArray(l.phrases) ? l.phrases : [], text = ph.length && ph.every(p => (p.g || "").trim()) ? ph.map(p => p.g).join("\n") : (l.body || "");
    SING.timeWords({title:l.title, src, text, onSave:async lines => { const {error} = await S.sb.from("lessons").update({phrases:lines.map(x => ({a:x.a, b:x.b, g:x.g, note:""}))}).eq("id", l.id); if (error) throw new Error(/phrases/.test(error.message) ? "Needs database update 17." : error.message); l.phrases = lines.map(x => ({a:x.a, b:x.b, g:x.g, note:""})); drawT(); }});
  }
  async function savePhrases(l, ph) {
    const {error} = await S.sb.from("lessons").update({phrases:ph}).eq("id", l.id);
    if (error) { S.t.note = /phrases/.test(error.message) ? "Phrases need database update 17. Ask the admin to run it." : error.message; return drawT(); }
    l.phrases = ph; drawT();
  }
  function vLesson(id) {
    const l = S.lessons.find(x => x.id === id); if (!l) return `<button class="btn ghost" data-sclose="1">‹ Back</button><p class="mute">This lesson is no longer available.</p>`;
    const mine = l.priest_id === S.uid, at = S.attempts.filter(a => a.lesson_id === id && (mine || a.student_id === S.uid)), on = S.t.rec === "attempt";
    if (!mine) at.forEach(a => fbFor(a.id).forEach(f => { if (!seenFb[f.id]) { seenFb[f.id] = 1; saveSeenFb(); counts(); } }));
    if (!mine && !seenFb["l" + id]) { seenFb["l" + id] = 1; saveSeenFb(); }
    const X = examOf(l), left = X && X.attempts ? X.attempts - triesUsed(id) : null, hideRef = X && X.mode === "independent" && !mine && (left == null || left > 0), closed = !mine && X && left === 0;
    return `<button class="btn ghost" data-sclose="1" style="min-height:40px">‹ Back</button>
      <div class="card"><div style="display:flex;gap:10px;align-items:center">${avatar(l.priest_id, 40)}<span style="flex:1"><b style="font-size:18px">${esc(l.title)}</b><br><span class="note">${esc(P(l.priest_id).display_name)} · ${ago(l.created_at)}${mine ? " · to " + esc(targetsOf(l.id)) : ""}</span></span></div>
      ${l.body ? `<div class="gz" style="font-size:22px;line-height:1.5;margin-top:10px;white-space:pre-line">${esc(l.body)}</div>` : ""}${hideRef ? `<p class="note" style="margin:12px 0 0">🔒 The priest's recording is hidden during this test.</p>` : `<button class="btn" data-splay="${esc(l.audio_url)}" style="margin-top:12px">▶ Listen to the priest</button>`}</div>
      ${hideRef ? "" : (() => { const D = lessonSing(l);
        if (mine) return window.SING ? `<div class="card"><b>Words that move with your recording</b><p class="note" style="margin:4px 0 10px">${D && !D.approx ? "✓ Timed. Students see each line light up as you sing it, then sing it back." : "Type the words one line per row, then tap as each line starts while your recording plays. Takes about as long as the recording. This replaces the phrases marked below."}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-stime="${esc(l.id)}">⏱ ${D && !D.approx ? "Time again" : "Time the words"}</button>${D ? `<button class="btn ghost" data-ssing="${esc(l.id)}">🎤 Preview</button>` : ""}</div></div>` : "";
        return D ? `<button class="btn wide" data-ssing="${esc(l.id)}" style="min-height:60px;font-size:19px;margin-bottom:12px">🎤 Sing line by line<span class="note" style="display:block;color:inherit;opacity:.85;font-size:13px">Hear ${esc(P(l.priest_id).display_name)}, then sing each line back as the words move</span></button>` : "";
      })()}
      ${mine ? singCardPriest(l) : ""}
      ${hideRef ? "" : phraseCard(l, mine)}
      ${!mine && window.OFFL ? `<div class="card" style="display:flex;gap:10px;align-items:center"><span style="flex:1"><b>${OFFL.has(l.id) ? "✓ Saved on this phone" : "Practise without internet"}</b><br><span class="note">${OFFL.has(l.id) ? "Find it in Zema → Saved lessons. Save again to get the priest's latest phrases." : "Saves the recording, words and phrases on this phone."}</span></span><button class="btn ghost" data-soffsave="${esc(l.id)}" style="min-height:44px">${OFFL.has(l.id) ? "Update" : "⬇ Save"}</button></div>` : ""}
      ${examBanner(l, mine)}
      ${mine || closed ? (closed ? `<div class="card"><b>All tries used</b><p class="mute" style="margin:4px 0 0">Wait for your priest's marks below.</p></div>` : "") : `<div class="card"><b>${X ? "Sing for the test" : "Sing it back"}</b><p class="mute" style="margin:4px 0 12px">Same distance from the phone. You may sing in your own key.</p>
        ${S.t.res ? `${X && X.mode === "independent" ? `<p style="margin:0"><b>✓ Recorded.</b> Listen to yourself, then send. The app's estimate appears after sending.</p>` : E().resultHTML(S.t.res)}<label style="display:block;margin-top:10px">Note to your priest (optional)<input id="s_anote" value="${esc(S.t.note2 || "")}" style="${IN}"></label><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn ghost" data-s="playmine">▶ You</button><button class="btn red" data-s="sendattempt" ${S.t.busy ? "disabled" : ""}>${S.t.busy || "Send to priest"}</button></div><button class="btn ghost wide" data-s="attemptrec" style="margin-top:8px">Record again</button>`
          : `<button class="qbig ${on ? "rec" : ""}" style="--qc:#0b5e40;min-height:120px" data-s="attemptrec">${on ? "■ Stop" : "● Sing now"}<span class="note" style="color:#fff" id="s_rtime"></span></button>${S.t.busy ? `<p class="note">${esc(S.t.busy)}</p>` : ""}`}
        ${S.t.note ? `<div class="card" style="background:var(--bad);margin:8px 0 0">${esc(S.t.note)}</div>` : ""}</div>`}
      <h3>${mine ? "Attempts" : "Your attempts and feedback"} (${at.length})</h3>${at.map(a => attemptCard(a, mine)).join("") || `<p class="mute">None yet.</p>`}`;
  }
  function attemptCard(a, priestView) {
    const fb = fbFor(a.id);
    return `<div class="card"><div style="display:flex;gap:10px;align-items:center">${priestView ? avatar(a.student_id, 36) : ""}<span style="flex:1"><b>${priestView ? esc(P(a.student_id).display_name) : "Your try"}</b> <span class="note">· ${ago(a.created_at)}${a.score ? " · app " + a.score.match + "%" : ""}</span></span><button class="btn ghost" data-splay="${esc(a.audio_url)}" style="min-height:38px">▶</button>${priestView ? `<button class="btn" data-satt="${esc(a.id)}" style="min-height:38px">${fb.length ? "Open" : "Give feedback"}</button>` : ""}</div>
      ${a.note ? `<p class="mute" style="margin:6px 0 0">“${esc(a.note)}”</p>` : ""}${fb.map(f => `<div style="border-left:3px solid var(--red);padding:6px 0 6px 12px;margin:10px 0 0"><div class="note"><b style="color:var(--ink)">${esc(P(f.priest_id).display_name)}</b> · ${ago(f.created_at)} ${f.stars ? `<span style="color:var(--gold)">${"★".repeat(f.stars)}${"☆".repeat(5 - f.stars)}</span>` : ""}${f.decision ? ` <b style="color:${f.decision === "passed" ? "var(--green)" : "var(--gold-ink)"}">${f.decision === "passed" ? "✓ Passed" : "Practise more"}</b>` : ""}</div>${f.rubric ? `<div class="note" style="margin-top:4px">${Object.entries(f.rubric).map(([k, v]) => esc(k) + " " + v + "/5").join(" · ")}</div>` : ""}${f.audio_url ? `<button class="btn" data-splay="${esc(f.audio_url)}" style="min-height:40px;margin-top:6px">▶ Voice feedback${f.dur ? " · " + mmss(f.dur) : ""}</button>` : ""}${f.body ? `<div style="white-space:pre-wrap;margin-top:6px">${esc(f.body)}</div>` : ""}</div>`).join("")}</div>`;
  }
  function vAttempt(id) {
    const a = S.attempts.find(x => x.id === id); if (!a) return `<button class="btn ghost" data-sclose="1">‹ Back</button>`;
    const l = S.lessons.find(x => x.id === a.lesson_id) || {}, f = S.t.fb || (S.t.fb = {}), on = S.t.rec === "feedback";
    return `<button class="btn ghost" data-sclose="1" style="min-height:40px">‹ Back</button><h2>${esc(P(a.student_id).display_name)} · ${esc(l.title || "")}</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-splay="${esc(a.audio_url)}">▶ Student</button><button class="btn ghost" data-splay="${esc(l.audio_url || "")}">▶ Your recording</button></div>
      ${a.score && a.score.phrases ? `<p class="note" style="margin:4px 0 0">Phrase practice before sending: ${Object.entries(a.score.phrases).map(([k, v]) => "phrase " + (+k + 1) + " best " + v.best + " (" + v.n + "×)").join(" · ")}</p>` : ""}
      ${a.score ? `<p class="note">App: match ${a.score.match}% · tone ${a.score.melody} · rhythm ${a.score.rhythm} · ornaments ${a.score.orn} · pitch ${a.score.key}${a.score.words ? " · words: " + esc(a.score.words) : ""}</p>` : ""}${a.note ? `<p class="mute">“${esc(a.note)}”</p>` : ""}
      ${attemptCard(a, false).replace('<b>Your try</b>', '<b>Earlier feedback</b>')}
      <div class="card"><h3 style="margin-top:0">Your feedback</h3>
        ${f.file ? `<div class="card" style="background:var(--ok);margin:0 0 10px;display:flex;gap:8px;align-items:center"><b style="flex:1">✓ Voice feedback · ${mmss(f.file.dur || 0)}</b><button class="btn ghost" data-s="checkfb" style="min-height:40px">▶</button><button class="btn ghost" data-s="fbrec" style="min-height:40px">Again</button></div>`
          : `<button class="qbig ${on ? "rec" : ""}" style="--qc:#b8102a;min-height:100px;margin-bottom:10px" data-s="fbrec">${on ? "■ Stop" : "● Record voice feedback"}<span class="note" style="color:#fff" id="s_rtime"></span></button>`}
        <label>Written note (optional)<textarea id="s_fbtext" rows="2" style="${IN}">${esc(f.text || "")}</textarea></label>
        ${(x => x ? `<div style="margin:10px 0">${(x.rubric || []).map(r => `<div style="margin:8px 0"><div class="note" style="color:var(--ink)">${esc(r)}</div><div class="seg" style="margin-top:4px">${[1, 2, 3, 4, 5].map(v => `<button data-srub="${esc(r)}" data-v="${v}" aria-pressed="${(f.rubric || {})[r] === v}">${v}</button>`).join("")}</div></div>`).join("")}
          <div class="note" style="color:var(--ink);margin-top:10px">Decision</div><div class="seg" style="margin-top:4px"><button data-sdec="passed" aria-pressed="${f.decision === "passed"}">✓ Passed</button><button data-sdec="again" aria-pressed="${f.decision === "again"}">Practise more</button></div></div>` : "")(examOf(l))}
        <div style="margin:8px 0">${[1,2,3,4,5].map(n => `<button data-sstar="${n}" style="font-size:28px;background:none;border:0;color:var(--gold);cursor:pointer">${n <= (f.stars || 0) ? "★" : "☆"}</button>`).join("")}</div>
        ${S.t.note ? `<div class="card" style="background:var(--bad);margin:0 0 8px">${esc(S.t.note)}</div>` : ""}<button class="btn wide" data-s="sendfb" ${S.t.busy ? "disabled" : ""}>${S.t.busy || "Send feedback"}</button></div>`;
  }
  function vStudent(id) {
    const at = S.attempts.filter(a => a.student_id === id), ls = S.lessons.filter(l => l.priest_id === S.uid && S.targets.some(t => t.lesson_id === l.id && (t.student_id === id || S.cmembers.some(m => m.class_id === t.class_id && m.student_id === id))));
    return `<button class="btn ghost" data-sclose="1" style="min-height:40px">‹ Back</button><div style="display:flex;gap:12px;align-items:center;margin:12px 0">${avatar(id, 64)}<span style="flex:1">${nameLine(id)}</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-sdm="${esc(id)}">Message</button><button class="btn ghost" data-s="newlesson" data-for="${esc(id)}">New lesson for them</button></div>
      <h3>Lessons (${ls.length})</h3>${ls.map(l => `<button class="ig-row" data-slesson="${esc(l.id)}"><span style="flex:1;text-align:left"><b>${esc(l.title)}</b>${examOf(l) ? ` <span class="chip" style="min-height:0;padding:1px 8px;font-size:12px">📝 Test</span>` : ""}<br><span class="note">${at.filter(a => a.lesson_id === l.id).length} attempts</span></span>›</button>`).join("") || `<p class="mute">None yet.</p>`}
      <h3>Attempts (${at.length})</h3>${at.map(a => attemptCard(a, true)).join("") || `<p class="mute">None yet.</p>`}
      <button class="btn ghost wide" data-sremove="${esc(id)}" style="color:var(--red);margin-top:10px">${S.t.confirm === id ? "Tap again to stop teaching this student" : "Stop teaching this student"}</button>`;
  }
  function vClass(id) {
    const c = S.classes.find(x => x.id === id); if (!c) return `<button class="btn ghost" data-sclose="1">‹ Back</button>`;
    const inC = S.cmembers.filter(m => m.class_id === id).map(m => m.student_id), conv = S.convs.find(v => v.class_id === id);
    return `<button class="btn ghost" data-sclose="1" style="min-height:40px">‹ Back</button><h2>${esc(c.name)}</h2>
      ${c.join_code ? `<div class="card" style="display:flex;gap:10px;align-items:center"><div style="flex:1"><div class="note">Class code: students enter it under Learn with a priest → My priests</div><b style="font-size:26px;letter-spacing:.15em;font-variant-numeric:tabular-nums">${esc(c.join_code)}</b></div><button class="btn ghost" data-scopy="${esc(c.join_code)}" style="min-height:40px">Copy</button><button class="btn ghost" data-scode="${esc(id)}" style="min-height:40px" title="Make a new code; the old one stops working">New</button></div><p class="note" style="margin:-4px 0 10px">Under-18s can join only if you are a verified priest. Joining makes them your student.</p>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${conv ? `<button class="btn" data-sconv="${esc(conv.id)}">Open class chat</button>` : ""}<button class="btn ghost" data-s="newlesson" data-forclass="${esc(id)}">New lesson for class</button></div>
      <h3>Students (${inC.length})</h3>${myStudents().map(t => `<label class="ig-row" style="cursor:pointer"><input type="checkbox" data-scm="${esc(t.student_id)}" ${inC.includes(t.student_id) ? "checked" : ""} style="width:22px;height:22px">${avatar(t.student_id, 38)}<span>${esc(P(t.student_id).display_name)}</span></label>`).join("") || `<p class="mute">Accept students first, then add them here.</p>`}
      <button class="btn ghost wide" data-sdelclass="${esc(id)}" style="color:var(--red);margin-top:14px">${S.t.confirm === id ? "Tap again to delete this class" : "Delete class"}</button>`;
  }
  function drawT() {
    if (!tRoot || !tRoot.isConnected) return;
    if (S.t.rec) return; // never redraw while recording
    const a = document.activeElement; if (a && tRoot.contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "file" && a.type !== "checkbox" && a.id !== "s_psearch") { clearTimeout(drawT.t); drawT.t = setTimeout(drawT, 800); return; }
    const pos = a && a.id === "s_psearch" ? a.selectionStart : null, y = document.getElementById("main").scrollTop;
    tRoot.innerHTML = vTeach(); imgs(tRoot); document.getElementById("main").scrollTop = y;
    if (pos != null) { const n = document.getElementById("s_psearch"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch(e) {} } }
  }
  async function record(kind, done) {
    if (S.t.rec) { E().stopRecording(); return; }
    S.t.rec = kind; S.t.note = ""; const b = tRoot.querySelector(`[data-s="${kind === "lesson" ? "lessonrec" : kind === "attempt" ? "attemptrec" : "fbrec"}"]`); if (b) { b.classList.add("rec"); b.firstChild.textContent = "■ Stop "; }
    try { const f = await E().recordFile(600, t => { const el = document.getElementById("s_rtime"); if (el) el.textContent = mmss(t); }); S.t.rec = ""; done(f); }
    catch(e) { S.t.rec = ""; S.t.note = "The microphone didn't start (" + ((e && (e.name || e.message)) || "error") + "). On iPhone allow it in Settings → Apps → Safari → Microphone."; drawT(); }
  }
  // remove a file from storage when it is in the user's own folder (unsent messages, failed sends)
  const removeOwnFile = u => { u = String(u || ""); if (u.indexOf("sbp:" + S.uid + "/") !== 0) return; try { S.sb.storage.from("private").remove([u.slice(4)]).then(() => {}, () => {}); } catch(e) {} };
  const up = async f => (await window.GEEZ_ASSETS.uploadPrivate(f)).url;
  async function guard(fn, busyText) { S.t.busy = busyText; S.t.note = ""; drawT(); try { await fn(); } catch(e) { const m = (e && (e.message || e.code)) || "Something went wrong"; S.t.note = /'(exam|rubric|decision)' column|column .*(exam|rubric|decision)/i.test(m) ? "Tests need database update 15. Ask the admin to run it." : m; } S.t.busy = ""; drawT(); }

  // ---------- due dates and progress (update-12) ----------
  const classesOf = sid => S.cmembers.filter(m => m.student_id === sid).map(m => m.class_id);
  function dueOf(lessonId, sid) { const cs = classesOf(sid); const ts = S.targets.filter(t => t.lesson_id === lessonId && t.due_at && (t.student_id === sid || cs.includes(t.class_id))); return ts.length ? ts.map(t => t.due_at).sort()[0] : null; }
  const tried = (lessonId, sid) => S.attempts.some(a => a.lesson_id === lessonId && a.student_id === sid);
  function dueLabel(d, done) { if (!d) return ""; const days = Math.ceil((new Date(d) - Date.now()) / 864e5), dt = new Date(d).toLocaleDateString([], {day:"numeric", month:"short"});
    return done ? ` · due ${dt}` : days < 0 ? ` · <b style="color:var(--red)">overdue (${dt})</b>` : days <= 2 ? ` · <b style="color:var(--gold-ink)">due ${days <= 0 ? "today" : dt}</b>` : ` · due ${dt}`; }
  function assignedTo(sid) { const cs = classesOf(sid); return [...new Set(S.targets.filter(t => t.student_id === sid || cs.includes(t.class_id)).map(t => t.lesson_id))].filter(l => (S.lessons.find(x => x.id === l) || {}).priest_id === S.uid); }
  function vProgress() {
    const st = myStudents(); if (!st.length) return `<p class="mute">No students yet.</p>`;
    const rows = st.map(t => { const sid = t.student_id, ls = assignedTo(sid), done = ls.filter(l => tried(l, sid)).length, over = ls.filter(l => !tried(l, sid) && dueOf(l, sid) && new Date(dueOf(l, sid)) < Date.now()).length;
      const at = S.attempts.filter(a => a.student_id === sid && ls.includes(a.lesson_id)), last = at.length ? at.map(a => a.created_at).sort().pop() : null, wait = inboxAttempts().filter(a => a.student_id === sid && !a.fb.length).length;
      return {sid, n:ls.length, done, over, last, wait, tries:at.length, sing:singSum(singOf(sid).filter(x => ls.includes(x.lesson_id)))}; }).sort((a, b) => b.over - a.over || b.wait - a.wait || (a.last || "").localeCompare(b.last || ""));
    return `<p class="note">Lessons tried, overdue lessons and when each student last sent a try. Students who need attention come first.</p><button class="btn ghost" data-s="csv" style="min-height:40px;margin:0 0 8px">⬇ Download all as a spreadsheet (CSV)</button>` + rows.map(r => `<button class="ig-row" data-sstudent="${esc(r.sid)}">${avatar(r.sid, 42)}<span style="flex:1;min-width:0;text-align:left"><b>${esc(P(r.sid).display_name)}</b><br><span class="note">${r.done}/${r.n} lessons tried · ${r.tries} tr${r.tries === 1 ? "y" : "ies"} · ${r.last ? "last " + ago(r.last) : "no tries yet"}${r.sing ? `<br>🎤 Sing: <b style="color:${tone(r.sing.avg)}">${r.sing.avg}%</b> over ${r.sing.lines} line${r.sing.lines === 1 ? "" : "s"} · ${ago(r.sing.last)}` : ""}</span></span><span class="note" style="text-align:right">${r.over ? `<b style="color:var(--red)">${r.over} overdue</b><br>` : ""}${r.wait ? `<b>${r.wait} to review</b>` : ""}</span></button>`).join("");
  }

  // one row per student × assigned lesson; opens in Excel, Numbers or Google Sheets. Made on the phone; nothing is uploaded.
  function progressCSV() {
    const q = v => { let x = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(x) && isNaN(+x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; }, day = d => d ? String(d).slice(0, 10) : "";
    const rows = [["student", "username", "lesson", "test", "due", "tries", "first try", "last try", "app match (last try)", "decision", "marks", "stars", "phrase practice (last try)", "waiting for feedback", "sing: average best per line", "sing: lines", "sing: last"]];
    myStudents().forEach(t => { const sid = t.student_id, p = P(sid);
      assignedTo(sid).forEach(lid => { const l = S.lessons.find(x => x.id === lid) || {}, at = S.attempts.filter(a => a.student_id === sid && a.lesson_id === lid).sort((a, b) => a.created_at.localeCompare(b.created_at)), last = at[at.length - 1];
        const fb = at.flatMap(a => fbFor(a.id)).sort((a, b) => (a.created_at || "").localeCompare(b.created_at || "")), lf = fb.filter(f => f.decision || f.rubric).pop() || fb[fb.length - 1] || {};
        const ph = last && last.score && last.score.phrases ? Object.entries(last.score.phrases).map(([k, v]) => (+k + 1) + ":" + v.best + "/" + v.n + "x").join(" ") : "";
        rows.push([p.display_name, p.username, l.title || "", examOf(l) ? examOf(l).mode : "", day(dueOf(lid, sid)), at.length, day(at[0] && at[0].created_at), day(last && last.created_at), last && last.score ? last.score.match : "", lf.decision || "", lf.rubric ? Object.entries(lf.rubric).map(([k, v]) => k + " " + v).join("; ") : "", lf.stars || "", ph, at.filter(a => !fbFor(a.id).length).length].concat((sg => sg ? [sg.avg, sg.lines, day(sg.last)] : ["", "", ""])(singSum(singOf(sid, lid))))); }); });
    return "\ufeff" + rows.map(r => r.map(q).join(",")).join("\r\n");
  }

  // ---------- events ----------
  async function onClick(e) {
    const t = e.target.closest("[data-s],[data-sperson],[data-sconv],[data-sback],[data-sdm],[data-spcall],[data-sreq],[data-sunreq],[data-sverify],[data-sblock],[data-splay],[data-sview],[data-stab],[data-saccept],[data-sdecline],[data-sstudent],[data-sclass],[data-slesson],[data-satt],[data-sclose],[data-sremove],[data-sdelclass],[data-sstar],[data-sphr],[data-soffsave],[data-sphsing],[data-sphme],[data-sphplay],[data-sphadd],[data-sphdel],[data-srub],[data-sdec],[data-sexmode],[data-sexatt],[data-srole],[data-sme],[data-sgoz],[data-sopenlesson],[data-scall],[data-sinvite],[data-sinvdm],[data-scask],[data-scunreq],[data-screq],[data-sclosereport],[data-scode],[data-scopy],[data-svid],[data-ssing],[data-stime]"); if (!t) return;
    const d = t.dataset;
    if (d.srole) { saveForm(); S.form.role = d.srole; return redraw(); }
    if (d.s === "saveprofile") return saveProfile();
    if (d.s === "onlinetoggle") { try { localStorage.setItem("geez-online", showOnline() ? "0" : "1"); } catch(e) {} presenceTrack(); return drawM(); }
    if (d.s === "allpeople") { S.m.allPeople = true; return drawM(); }
    if (d.s === "editprofile" || d.sme) { S.form = null; S.m.edit = true; if (d.sme && window.__geezGo) { S.m.view = "person"; S.m.person = S.uid; window.__geezGo("msg"); } return redraw(); }
    if (d.s === "canceledit") { S.m.edit = false; S.form = null; return redraw(); }
    if (d.s === "reload") { S.started = false; S.ready = false; return redraw(); }
    if (d.sgoz) { if (window.__geezGo) window.__geezGo("zema"); return; }
    if (d.sperson) { S.m.view = "person"; S.m.person = d.sperson; if (tRoot && tRoot.contains(t) && window.__geezGo) window.__geezGo("msg"); return drawM(); }
    if (d.sconv) { S.m.conv = d.sconv; S.m.view = "thread"; S.m.note = ""; if (tRoot && tRoot.contains(t) && window.__geezGo) window.__geezGo("msg"); return drawM(); }
    if (d.sback && S.m.view === "reports") { S.m.view = "person"; S.m.person = S.uid; return drawM(); }
    if (d.sback) { if (S.m.vr) { await E().stopRecording(); S.m.vr = false; } S.m.view = "inbox"; S.m.search = ""; return drawM(); }
    if (d.sdm) return openDM(d.sdm);
    if (d.spcall) { if (await openDM(d.spcall) && window.CALLS) CALLS.start(S.m.conv, "audio"); return; }
    if (d.s === "saveage") return saveAge((document.getElementById("s_byear2") || {}).value);
    if (d.s === "reports") { S.m.view = "reports"; S.m.reports = null; return drawM(); }
    if (d.sclosereport) { await S.sb.from("message_reports").update({status:"closed"}).eq("id", d.sclosereport); S.m.reports = null; return drawM(); }
    if (d.scask) { const {error} = await S.sb.from("contact_requests").insert({from_id:S.uid, to_id:d.scask}); S.m.note = error ? (/too many/.test(error.message) ? "You've sent a lot of requests today. Try tomorrow." : /duplicate/.test(error.message) ? "" : "Could not send the request.") : ""; await load(); return; }
    if (d.scunreq) { await S.sb.from("contact_requests").delete().eq("from_id", S.uid).eq("to_id", d.scunreq); await load(); return; }
    if (d.screq) { await S.sb.from("contact_requests").update({status:d.a, updated_at:new Date().toISOString()}).eq("from_id", d.screq).eq("to_id", S.uid); S.cstate = {}; await load(); if (d.a === "accepted") return openDM(d.screq); return; }
    if (d.sinvite && window.INVITE) return INVITE.open();
    if (d.sinvdm) { if (window.INVITE) INVITE.done(); return openDM(d.sinvdm); }
    if (d.scall && window.CALLS) return CALLS.start(S.m.conv, d.scall);
    if (d.ssing) { const l = S.lessons.find(x => x.id === d.ssing); if (l) openLessonSing(l); return; }
    if (d.stime) { const l = S.lessons.find(x => x.id === d.stime); if (l) openTimer(l); return; }
    if (d.s === "video" && window.VMSG) { const c = S.m.conv; return VMSG.record(async (blob, dur, meta, ext) => {
      const url = (await window.GEEZ_ASSETS.uploadPrivate(blob, {ext})).url;
      try { await send({conversation_id:c, kind:"video", media_url:url, dur:dur || null, meta}); }
      catch(err) { removeOwnFile(url); throw err; }
    }); }
    if (d.svid && window.VMSG) { const v = S.msgs.find(m => m.id === d.svid); if (!v || v.kind !== "video") { S.m.note = "That video was unsent."; return drawM(); }
      const c = v.conversation_id; return VMSG.view({src:v.media_url, t:+d.t || 0, title:(v.sender_id === S.uid ? "Your video" : P(v.sender_id).display_name + "'s video") + " · " + new Date(v.created_at).toLocaleDateString([], {day:"numeric", month:"short"}),
        onComment:async (time, text) => { const {data, error} = await S.sb.from("messages").insert({conversation_id:c, kind:"text", body:text.slice(0, 2000), meta:{vref:v.id, t:time}}).select().single(); if (error) throw error; S.msgs.push(data); drawM(); if (window.PUSH) try { Promise.resolve(PUSH.notify("msg", data.id)).catch(() => {}); } catch(e) {} }}); }
    if (d.splay) return playUrl(d.splay, t);
    if (d.sview) { const u = window.__mediaUrlNow && window.__mediaUrlNow(d.sview); if (u) { const v = document.createElement("div"); v.className = "ig-menu"; v.innerHTML = `<img src="${esc(u)}" style="max-width:100%;max-height:100%;object-fit:contain">`; v.onclick = () => v.remove(); document.body.appendChild(v); } return; }
    if (d.sreq) { const note = prompt ? "" : ""; const {error} = await S.sb.from("teach").insert({student_id:S.uid, priest_id:d.sreq, note}); if (error) S.m.note = error.message; await load(); return; }
    if (d.sunreq) { await S.sb.from("teach").delete().eq("student_id", S.uid).eq("priest_id", d.sunreq); await load(); return; }
    if (d.sverify) { const {error} = await S.sb.rpc("set_verified", {person:d.sverify, value:d.v === "1"}); if (error) S.m.note = error.message; await load(); return; }
    if (d.sblock) { const ex = S.blocks.some(b => b.blocker === S.uid && b.blocked === d.sblock); if (ex) await S.sb.from("blocks").delete().eq("blocker", S.uid).eq("blocked", d.sblock); else await S.sb.from("blocks").insert({blocker:S.uid, blocked:d.sblock}); S.cstate = {}; await load(); return; }
    if (d.s === "send") { const ta = document.getElementById("s_text"), txt = (ta.value || "").trim(); if (!txt) return; ta.value = ""; toggleSend(); try { await send({kind:"text", body:txt.slice(0, 2000)}); } catch(err) { ta.value = txt; S.m.note = "Not sent: " + (err.message || "error"); drawM(); } return; }
    if (d.s === "vstart") { try { if (window.CHAT && CHAT.api) { await CHAT.api.recorder.start(s => { const el = document.getElementById("s_vtime"); if (el) el.textContent = mmss(s); }); S.m.vr = true; drawM(); } } catch(err) { S.m.note = "The microphone didn't start (" + (err.name || err.message) + ")."; drawM(); } return; }
    if (d.s === "vcancel") { await CHAT.api.recorder.stop(); S.m.vr = false; return drawM(); }
    if (d.s === "vsend") { const f = await CHAT.api.recorder.stop(); S.m.vr = false; drawM(); if (!f || (f.dur || 0) < 0.6) return; S.m.busy = "Sending…"; drawM(); try { await send({kind:"voice", media_url:await up(f), dur:Math.round(f.dur)}); } catch(err) { S.m.note = "Not sent: " + (err.message || "error"); } S.m.busy = ""; return drawM(); }
    // teaching
    if (d.stab) { S.t.tab = d.stab; return drawT(); }
    if (d.saccept || d.sdecline) { await S.sb.from("teach").update({status:d.saccept ? "accepted" : "declined", updated_at:new Date().toISOString()}).eq("priest_id", S.uid).eq("student_id", d.saccept || d.sdecline); await load(); return; }
    if (d.sstudent) { S.t.student = d.sstudent; return drawT(); }
    if (d.sclass) { S.t.cls = d.sclass; return drawT(); }
    if (d.slesson || d.sopenlesson) { S.t.lesson = d.slesson || d.sopenlesson; S.t.res = null; S.t.file = null; S.t.note = ""; if (d.sopenlesson && window.__geezGo) window.__geezGo("teach"); return drawT(); }
    if (d.satt) { S.t.att = d.satt; S.t.fb = {}; S.t.note = ""; return drawT(); }
    if (d.sclose) { if (S.t.lesson || S.t.att || S.t.newLesson) { S.t.lesson = null; S.t.att = null; S.t.newLesson = null; } else { S.t.student = null; S.t.cls = null; } S.t.note = ""; S.t.confirm = null; return drawT(); }
    if (d.sremove) { if (S.t.confirm !== d.sremove) { S.t.confirm = d.sremove; return drawT(); } await S.sb.from("teach").delete().eq("priest_id", S.uid).eq("student_id", d.sremove); S.t.student = null; S.t.confirm = null; await load(); return; }
    if (d.sdelclass) { if (S.t.confirm !== d.sdelclass) { S.t.confirm = d.sdelclass; return drawT(); } await S.sb.from("classes").delete().eq("id", d.sdelclass); S.t.cls = null; S.t.confirm = null; await load(); return; }
    if (d.s === "joinclass") { const v = (document.getElementById("s_ccode") || {}).value || ""; if (!v.trim()) return; return guard(async () => { const {error} = await S.sb.rpc("join_class", {code:v}); if (error) throw new Error(/join_class|function/i.test(error.message) ? "Class codes need the database update (update-12)." : error.message); S.t.tab = "lessons"; S.cstate = {}; await load(); }, "Joining…"); }
    if (d.scode) { return guard(async () => { const {error} = await S.sb.rpc("reset_class_code", {c:d.scode}); if (error) throw error; await load(); }, "Making a new code…"); }
    if (d.scopy) { try { await navigator.clipboard.writeText(d.scopy); t.textContent = "Copied ✓"; } catch(err) { window.prompt("Class code", d.scopy); } return; }
    if (d.s === "newclass") { const n = (document.getElementById("s_cname").value || "").trim(); if (!n) return; await guard(async () => { const {error} = await S.sb.from("classes").insert({name:n.slice(0, 60)}); if (error) throw error; await load(); }, "Creating…"); return; }
    if (d.s === "newlesson") { S.t.newLesson = {students:d.for ? [d.for] : [], classes:d.forclass ? [d.forclass] : []}; S.t.note = ""; return drawT(); }
    if (d.s === "lessonrec") return record("lesson", f => { S.t.newLesson.file = f; drawT(); });
    if (d.s === "checkrec" && S.t.newLesson.file) return new Audio(URL.createObjectURL(S.t.newLesson.file)).play().catch(() => {});
    if (d.s === "publishlesson") { const n = S.t.newLesson; saveLessonForm();
      if (!n.title) { S.t.note = "Give the lesson a title."; return drawT(); } if (!n.file) { S.t.note = "Record or upload the chant first."; return drawT(); } if (!n.students.length && !n.classes.length) { S.t.note = "Choose at least one student or class."; return drawT(); }
      return guard(async () => {
        const audio = await up(n.file), {data:l, error} = await S.sb.from("lessons").insert({title:n.title.slice(0, 120), body:(n.body || "").slice(0, 2000), audio_url:audio, dur:Math.round(n.file.dur || 0), ...(n.exam ? {exam:{mode:n.exam.mode, attempts:n.exam.attempts, strict:!!n.exam.strict, rubric:n.exam.rubric.slice(0, 8)}} : {})}).select().single(); if (error) throw error;
        const due = n.due ? new Date(n.due + "T23:59:00").toISOString() : null, rows = n.classes.map(c => ({lesson_id:l.id, class_id:c})).concat(n.students.map(s => ({lesson_id:l.id, student_id:s}))).map(r => due ? Object.assign(r, {due_at:due}) : r); const r2 = await S.sb.from("lesson_targets").insert(rows); if (r2.error) throw r2.error;
        for (const c of n.classes) { const v = S.convs.find(x => x.class_id === c); if (v) await S.sb.from("messages").insert({conversation_id:v.id, kind:"lesson", body:n.title, meta:{lesson:l.id}}); }
        for (const s of n.students) { const {data:cv} = await S.sb.rpc("start_dm", {other:s}); if (cv) await S.sb.from("messages").insert({conversation_id:cv, kind:"lesson", body:n.title, meta:{lesson:l.id}}); }
        S.t.newLesson = null; S.t.tab = "lessons"; await load();
      }, "Sending lesson…"); }
    if (d.s === "attemptrec") { S.t.res = null; return record("attempt", async f => { S.t.file = f; const l = S.lessons.find(x => x.id === S.t.lesson); await guard(async () => { const url = await window.__mediaUrl(l.audio_url); S.t.res = await E().compareFiles(url, f, l.body); }, "Comparing with the priest…"); }); }
    if (d.s === "playmine" && S.t.file) return new Audio(URL.createObjectURL(S.t.file)).play().catch(() => {});
    if (d.s === "sendattempt") { const inp = document.getElementById("s_anote"), note = inp ? inp.value.trim() : ""; return guard(async () => { const {error} = await S.sb.from("attempts").insert({lesson_id:S.t.lesson, audio_url:await up(S.t.file), score:Object.assign(E().summary(S.t.res), (() => { const x = (lphr()[S.t.lesson] || {}).ph; return x && Object.keys(x).length ? {phrases:Object.fromEntries(Object.entries(x).slice(0, 60).map(([k, v]) => [k, {best:v.best, n:v.n}]))} : {}; })()), note:note.slice(0, 500)}); if (error) throw error; S.t.res = null; S.t.file = null; await load(); }, "Sending…"); }
    if (d.s === "fbrec") return record("feedback", f => { S.t.fb.file = f; drawT(); });
    if (d.s === "checkfb" && S.t.fb.file) return new Audio(URL.createObjectURL(S.t.fb.file)).play().catch(() => {});
    if (d.sstar) { S.t.fb.stars = +d.sstar; return drawT(); }
    if (d.s === "csv") { const b = new Blob([progressCSV()], {type:"text/csv;charset=utf-8"}), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "students-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
    if (d.soffsave) { const l = S.lessons.find(x => x.id === d.soffsave); if (!l || !window.OFFL) return; return guard(async () => { const n = await OFFL.save(l, P(l.priest_id).display_name); S.t.note = "Saved on this phone (" + (n / 1048576).toFixed(1) + " MB). Open it from Zema → Saved lessons, even offline."; }, "Saving…"); }
    if (d.sphr) { if (S.t.phr === d.sphr) { S.t.phr = null; if (window.WAVE) WAVE.stopAll(); } else S.t.phr = d.sphr; return drawT(); }
    if (d.sphplay != null) { const l = S.lessons.find(x => x.id === d.l), p = l && l.phrases[+d.sphplay]; if (!p || !window.WAVE) return;
      const wid = "les" + l.id; if (WAVE.ready(wid)) return WAVE.playPart(wid, p.a, p.b, true); S.t.phr = l.id; S.t.phrWant = {wid, p}; drawT();
      const w = () => { if (!S.t.phrWant) return; if (WAVE.ready(wid)) { const q = S.t.phrWant.p; S.t.phrWant = null; WAVE.playPart(wid, q.a, q.b, true); } else setTimeout(w, 300); }; setTimeout(w, 300); return; }
    if (d.sphme && S.t.phres && S.t.phres.file) return new Audio(URL.createObjectURL(S.t.phres.file)).play().catch(() => {});
    if (d.sphsing != null) { if (S.t.rec === "phrase") return E().stopRecording(); if (S.t.rec) return;
      const l = S.lessons.find(x => x.id === d.l), i = +d.sphsing, p = l && l.phrases[i], wid = "les" + d.l; if (!p) return;
      if (!WAVE.ready(wid)) { S.t.phr = l.id; drawT(); S.t.note = "Loading the recording… tap 🎙 Sing again in a moment."; return drawT(); }
      WAVE.stopAll(); S.t.rec = "phrase"; S.t.phres = null; t.textContent = "■ Stop"; t.classList.add("rec");
      try { const f = await E().recordFile(Math.min(60, (p.b - p.a) * 1.6 + 3)); S.t.rec = ""; S.t.busy = "Comparing with the priest…"; S.t.phres = {key:l.id + ":" + i, file:f}; drawT();
        try { S.t.phres.res = await E().compareFiles(WAVE._wavOf(WAVE._state[wid].buf, p.a, p.b), f, ""); const r = S.t.phres.res; if (r && !r.err && r.overall != null) lphrSave(l, i, r.overall); } catch(err) { S.t.phres.err = (err && err.message) || "Couldn't compare this take."; }
      } catch(err) { S.t.rec = ""; S.t.note = "The microphone didn't start (" + ((err && (err.name || err.message)) || "error") + ")."; }
      S.t.busy = ""; return drawT(); }
    if (d.sphadd) { const l = S.lessons.find(x => x.id === d.sphadd), m = window.WAVE && WAVE.sel("les" + d.sphadd); if (!l) return; if (!m) { S.t.note = "Drag across the waveform to mark a phrase first."; return drawT(); }
      const inp = document.getElementById("s_phnote"), ph = (Array.isArray(l.phrases) ? l.phrases : []).concat({a:+m.a.toFixed(2), b:+m.b.toFixed(2), note:(inp ? inp.value.trim() : "").slice(0, 300)}).sort((x, y) => x.a - y.a).slice(0, 60);
      S.t.note = ""; return savePhrases(l, ph); }
    if (d.sphdel != null) { const l = S.lessons.find(x => x.id === d.l); if (!l) return; if (S.t.phdel !== d.l + ":" + d.sphdel) { S.t.phdel = d.l + ":" + d.sphdel; S.t.note = "Tap ✕ again to delete phrase " + (+d.sphdel + 1) + "."; return drawT(); }
      S.t.phdel = null; S.t.note = ""; return savePhrases(l, l.phrases.filter((_, i) => i !== +d.sphdel)); }
    if (d.srub) { const ta = document.getElementById("s_fbtext"); if (ta) S.t.fb.text = ta.value; S.t.fb.rubric = Object.assign({}, S.t.fb.rubric, {[d.srub]:+d.v}); return drawT(); }
    if (d.sdec) { const ta = document.getElementById("s_fbtext"); if (ta) S.t.fb.text = ta.value; S.t.fb.decision = d.sdec; return drawT(); }
    if (d.sexmode || d.sexatt != null) { saveLessonForm(); const x = S.t.newLesson.exam; if (x) { if (d.sexmode) x.mode = d.sexmode; if (d.sexatt != null) x.attempts = +d.sexatt; } return drawT(); }
    if (d.s === "sendfb") { const f = S.t.fb, ta = document.getElementById("s_fbtext"); f.text = ta ? ta.value.trim() : ""; const fl = S.attempts.find(x => x.id === S.t.att), fx = examOf(S.lessons.find(x => fl && x.id === fl.lesson_id));
      if (fx && !f.decision) { S.t.note = "Choose a decision: Passed or Practise more."; return drawT(); }
      if (!f.file && !f.text && !(fx && f.decision)) { S.t.note = "Record voice feedback or write a note."; return drawT(); }
      return guard(async () => { const {error} = await S.sb.from("feedback").insert({attempt_id:S.t.att, body:(f.text || "").slice(0, 2000), audio_url:f.file ? await up(f.file) : null, dur:f.file ? Math.round(f.file.dur || 0) : null, stars:f.stars || 0, ...(f.rubric ? {rubric:f.rubric} : {}), ...(f.decision ? {decision:f.decision} : {})}); if (error) throw error; S.t.fb = {}; S.t.att = null; await load(); }, "Sending feedback…"); }
  }
  function saveForm() { if (!S.form) return; const g = id => (document.getElementById(id) || {}).value; if (g("s_name") != null) S.form.display_name = g("s_name"); if (g("s_user") != null) S.form.username = g("s_user"); if (g("s_bio") != null) S.form.bio = g("s_bio"); }
  function saveLessonForm() { const n = S.t.newLesson; if (!n) return; const g = id => (document.getElementById(id) || {}).value; if (g("s_ltitle") != null) n.title = g("s_ltitle").trim(); if (g("s_lbody") != null) n.body = g("s_lbody"); if (g("s_ldue") != null) n.due = g("s_ldue"); }
  async function saveProfile() {
    saveForm(); const f = S.form, u = (f.username || "").trim().toLowerCase().replace(/^@/, "");
    if (!f.display_name.trim()) { S.m.note = "Enter your name."; return redraw(); }
    if (!/^[a-z0-9_.]{3,20}$/.test(u)) { S.m.note = "Usernames are 3–20 lowercase letters, numbers, dots or underscores."; return redraw(); }
    const by0 = document.getElementById("s_byear"); if (S.safety && S.age == null && by0 && !by0.value) { S.m.note = "Choose your birth year. Without it others can't find or message you (it counts as under 18)."; return redraw(); }
    S.m.busy = "Saving…"; S.m.note = ""; redraw();
    const row = {id:S.uid, username:u, display_name:f.display_name.trim().slice(0, 60), role:f.role, bio:(f.bio || "").slice(0, 300)};
    if (f.avatar_url) row.avatar_url = f.avatar_url;
    const {error} = await S.sb.from("profiles").upsert(row, {onConflict:"id"});
    S.m.busy = ""; if (error) { S.m.note = /duplicate|unique/i.test(error.message) ? "That username is taken. Try another." : error.message; return redraw(); }
    const by = document.getElementById("s_byear"); if (by && by.value) { const r = await S.sb.rpc("set_birth_year", {y:+by.value}); if (r.error) { S.m.note = r.error.message; return redraw(); } S.age = +by.value; S.cstate = {}; presenceTrack(); }
    S.m.edit = false; S.form = null; await load();
  }
  function toggleSend() { const ta = document.getElementById("s_text"), has = !!(ta && ta.value.trim()); const a = document.getElementById("s_send"), b = document.getElementById("s_mic"); if (a) a.hidden = !has; if (b) b.hidden = has; }
  async function onInput(e) {
    const t = e.target;
    if (t.id === "s_search") { S.m.search = t.value; drawM(); }
    if (t.id === "s_psearch") { S.t.text = t.value; drawT(); }
    if (t.id === "s_text") { t.style.height = "auto"; t.style.height = Math.min(120, t.scrollHeight) + "px"; toggleSend(); }
    if (/^s_(name|user|bio)$/.test(t.id)) saveForm();
    if (/^s_l(title|body)$/.test(t.id)) saveLessonForm();
    if (t.id === "s_fbtext" && S.t.fb) S.t.fb.text = t.value;
    if (e.type !== "change") return;
    if (t.dataset.stc || t.dataset.sts) { const n = S.t.newLesson, key = t.dataset.stc ? "classes" : "students", v = t.dataset.stc || t.dataset.sts; n[key] = t.checked ? [...new Set(n[key].concat(v))] : n[key].filter(x => x !== v); }
    if (t.dataset.scm) { const c = S.t.cls, s = t.dataset.scm; const r = t.checked ? await S.sb.from("class_members").insert({class_id:c, student_id:s}) : await S.sb.from("class_members").delete().eq("class_id", c).eq("student_id", s); if (r.error) S.t.note = r.error.message; await load(); }
    if (t.dataset.sexam) { saveLessonForm(); S.t.newLesson.exam = t.checked ? {mode:"practice", attempts:2, strict:false, rubric:["Melody", "Rhythm and timing"]} : null; return drawT(); }
    if (t.dataset.sexstrict && S.t.newLesson.exam) { S.t.newLesson.exam.strict = t.checked; return; }
    if (t.dataset.sexrub && S.t.newLesson.exam) { const x = S.t.newLesson.exam, r = t.dataset.sexrub; x.rubric = t.checked ? [...new Set(x.rubric.concat(r))] : x.rubric.filter(y => y !== r); return; }
    if (t.dataset.slfile && t.files[0]) { const f = t.files[0]; f.dur = 0; S.t.newLesson.file = f; drawT(); }
    if (t.dataset.sphoto && t.files[0]) { S.m.busy = "Sending photo…"; drawM(); try { const f = t.files[0], bmp = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas"); cv.width = bmp.width * k; cv.height = bmp.height * k; cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); const b = await new Promise(r => cv.toBlob(r, "image/jpeg", .82)); await send({kind:"photo", media_url:await up(new File([b], "p.jpg", {type:"image/jpeg"})), meta:{w:cv.width, h:cv.height}}); } catch(err) { S.m.note = "Photo not sent: " + (err.message || "error"); } S.m.busy = ""; drawM(); }
    if (t.dataset.savatar && t.files[0]) { saveForm(); S.m.busy = "Uploading photo…"; redraw(); try { const f = t.files[0], bmp = await createImageBitmap(f), s = Math.min(bmp.width, bmp.height), cv = document.createElement("canvas"); cv.width = cv.height = 400; cv.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 400, 400); const b = await new Promise(r => cv.toBlob(r, "image/jpeg", .85)); const url = await up(new File([b], "a.jpg", {type:"image/jpeg"})); S.form = S.form || {}; S.form.avatar_url = url; if (S.me) { await S.sb.from("profiles").update({avatar_url:url}).eq("id", S.uid); await load(); } } catch(err) { S.m.note = "Photo failed: " + (err.message || "error"); } S.m.busy = ""; redraw(); }
  }
  function onKey(e) { if (e.target.id === "s_text" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); const b = mRoot.querySelector('[data-s="send"]'); if (b) b.click(); } }
  function bind(el) {
    el.addEventListener("click", onClick); el.addEventListener("input", onInput); el.addEventListener("change", onInput); el.addEventListener("keydown", onKey);
    let lastTap = 0, lastId = "", pressT = null;
    el.addEventListener("click", e => { const b = e.target.closest("[data-msg]"); if (!b || e.target.closest("[data-splay],[data-sview],[data-sopenlesson],[data-svid]")) return; const n = Date.now(); if (lastId === b.dataset.msg && n - lastTap < 350) { react(b.dataset.msg, "❤️"); lastTap = 0; } else { lastTap = n; lastId = b.dataset.msg; } });
    el.addEventListener("contextmenu", e => { const b = e.target.closest("[data-msg]"); if (b) { e.preventDefault(); menu(b.dataset.msg, !!b.dataset.mine); } });
    el.addEventListener("touchstart", e => { const b = e.target.closest("[data-msg]"); if (!b) return; pressT = setTimeout(() => { pressT = null; menu(b.dataset.msg, !!b.dataset.mine); }, 480); }, {passive:true});
    ["touchend","touchmove","touchcancel"].forEach(ev => el.addEventListener(ev, () => { if (pressT) { clearTimeout(pressT); pressT = null; } }, {passive:true}));
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zsing]"); if (t) { const l = S.lessons.find(x => x.id === t.dataset.zsing); if (l) openLessonSing(l); } });
  return {
    start, counts, redraw:() => redraw(), onBadge(fn) { badgeFn = fn; },
    mountMessages(el) { mRoot = el; bind(el); drawM(); },
    mountTeach(el) { tRoot = el; bind(el); drawT(); },
    async sendVoiceTo(other, file, text) { // Practice Studio → a voice message to one's priest
      const {data:conv, error} = await S.sb.rpc("start_dm", {other}); if (error) throw error;
      const r = await S.sb.from("messages").insert({conversation_id:conv, kind:"voice", body:(text || "").slice(0, 200), media_url:await up(file), dur:Math.round(file.dur || 0)}).select().single();
      if (r.error) throw r.error; if (window.PUSH) PUSH.notify("msg", r.data.id); load(); return r.data.id; },
    weakPhrases() { // for the coach: lesson phrases still visible to me, weakest best first (never sung = 0)
      if (!S.ready || S.failed || !S.me || isPriest()) return [];
      const o = lphr(), out = []; visibleLessons().filter(l => !(examOf(l) && examOf(l).mode === "independent")).forEach(l => (Array.isArray(l.phrases) ? l.phrases : []).forEach((p, i) => { const x = ((o[l.id] || {}).ph || {})[i]; const v = x && x.a === p.a ? x : null; out.push({lesson:l.id, title:l.title, i, best:v ? v.best : 0, n:v ? v.n : 0, t:v ? v.t : 0}); }));
      return out.filter(x => x.best < 75).sort((a, b) => a.best - b.best || a.t - b.t); },
    openLessons() { // for the Today plan: lessons from my priest I haven't tried yet, soonest due first
      if (!S.ready || S.failed || !S.me || isPriest()) return [];
      return visibleLessons().filter(l => !tried(l.id, S.uid)).map(l => ({id:l.id, title:l.title, due:dueOf(l.id, S.uid)})).sort((a, b) => (a.due || "9").localeCompare(b.due || "9")); },
    singLessons() { // for the Zema tab: my priest's lessons that can be sung line by line, newest first
      if (!S.ready || S.failed || !S.me || isPriest()) return [];
      return visibleLessons().filter(l => !(examOf(l) && examOf(l).mode === "independent") && lessonSing(l)).slice(0, 5).map(l => ({id:l.id, title:l.title, who:P(l.priest_id).display_name, timed:!lessonSing(l).approx})); },
    async singLesson(id, line) { const l = (S.lessons || []).find(x => x.id === id); if (l) return openLessonSing(l, line);
      return !!(window.OFFL && OFFL.has(id) && await OFFL.singLines(id, line)); },
    singSaved: (l, line, o) => openLessonSing(l, line, o),
    isPriest, ready:() => S.ready && !S.failed && !!S.me, me:() => S.me, uid:() => S.uid, person:P, teachCount:() => S.tcount || 0, _S:S
  };
})();
