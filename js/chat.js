// Messages (everyone + direct) and recording reviews (student -> teacher -> back with comments).
// Storage: one document per person per kind, written only by that person ({self} rules):
//   people/<uid> {name, role}   msgs/<uid> {items:[{id,to,text,t}]}   subs/<uid> {items:[...]}   revs/<uid> {items:[...]}
//   audio chunks: subs/<uid>/audio/<id>, revs/<uid>/audio/<id>  {pid, i, n, d}
var CHAT = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const C = {ready:false, failed:"", uid:"", user:null, db:null, assets:null, people:{}, msgs:{}, subs:{}, revs:{}, prof:{}, loaded:0,
    view:"inbox", conv:null, search:"", vrMsg:false, open:null, busy:"", note:"", form:{title:"", note:"", to:"any"}, rform:{text:"", stars:0}, setup:{name:"", role:"student"}, pending:null};
  let root = null, onBadge = () => {}, lastTotal = -1;
  const seen = (() => { try { return JSON.parse(localStorage.getItem("geez-seen") || "{}"); } catch(e) { return {}; } })();
  seen.dm = seen.dm || {};
  const saveSeen = () => { try { localStorage.setItem("geez-seen", JSON.stringify(seen)); } catch(e) {} };
  const now = () => Date.now(), rid = () => now().toString(36) + Math.random().toString(36).slice(2, 7);
  const items = (map, id) => ((map[id] || {}).items || []);
  const me = () => C.people[C.uid] || null;
  const nameOf = id => id === C.uid ? "You" : ((C.people[id] && C.people[id].name) || (C.prof[id] && C.prof[id].name) || "Someone");
  const isTeacher = id => (C.people[id] || {}).role === "teacher";
  const when = t => { const d = new Date(t), td = new Date(); return d.toDateString() === td.toDateString() ? d.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : d.toLocaleDateString([], {day:"numeric", month:"short"}) + " " + d.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}); };

  // ---------- writes: one at a time per document ----------
  const queue = {};
  function append(kind, entry, cap) {
    const key = kind + "/" + C.uid;
    queue[key] = (queue[key] || Promise.resolve()).then(async () => {
      const list = items(C[kind], C.uid).concat([entry]).slice(-cap);
      await C.db.doc(key).set({items:list, updated:now()});
      C[kind][C.uid] = {items:list};
    });
    return queue[key];
  }
  function removeItem(kind, id) {
    const key = kind + "/" + C.uid;
    queue[key] = (queue[key] || Promise.resolve()).then(async () => { const list = items(C[kind], C.uid).filter(x => x.id !== id); await C.db.doc(key).set({items:list, updated:now()}); C[kind][C.uid] = {items:list}; });
    return queue[key];
  }

  // ---------- audio stored as base64 chunks ----------
  const CH = 170000;
  function b64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = () => rej(r.error); r.readAsDataURL(file); }); }
  async function putAudio(kind, pid, file) {
    if (C.assets && C.assets.any) { const up = await C.assets.upload(file, {type:file.type || "audio/mp4"}); return {url:up.url}; }
    if (file.size > 1.8e6) throw new Error("the recording is too large (over about 1 minute). Record a shorter part");
    const d = await b64(file), n = Math.ceil(d.length / CH);
    for (let i = 0; i < n; i++) await C.db.collection(kind + "/" + C.uid + "/audio").add({pid, i, n, d:d.slice(i * CH, (i + 1) * CH)});
    return {chunks:n};
  }
  const urls = {};
  async function getAudio(kind, owner, pid, mime) {
    const k = kind + owner + pid; if (urls[k]) return urls[k];
    const item = items(C[kind], owner).find(x => x.id === pid);
    if (item && item.url) return window.__mediaUrl ? await window.__mediaUrl(item.url) : item.url;
    const s = await C.db.collection(kind + "/" + owner + "/audio").where("pid", "==", pid).limit(20).get();
    const parts = s.docs.map(x => x.data()).sort((a, b) => a.i - b.i); if (!parts.length) throw new Error("audio not found");
    const bin = atob(parts.map(p => p.d).join("")), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return urls[k] = URL.createObjectURL(new Blob([u], {type:mime || "audio/mp4"}));
  }
  let player = null;
  const ready = {};
  function warm(kind, owner, pid, mime) { const k = kind + owner + pid; if (ready[k] || urls[k]) return; ready[k] = 1; getAudio(kind, owner, pid, mime).then(() => {}).catch(() => { ready[k] = 0; }); }
  function play(kind, owner, pid, mime, btn0) {
    const k = kind + owner + pid;
    // voice-message bubbles keep their waveform: only the small play icon changes
    const vb = btn0 && btn0.classList && btn0.classList.contains("ig-voice") ? btn0 : null;
    const btn = vb ? {dataset:{label:"▶"}, set textContent(v) { const p = vb.querySelector(".ig-play"); if (p) p.textContent = /^■/.test(v) ? "■" : /^▶/.test(v) ? "▶" : /Loading/.test(v) ? "…" : "!"; if (!/^[■▶]|Loading/.test(v)) vb.title = v; }, get textContent() { return ""; }} : btn0;
    if (player && player.__k === k && !player.paused) { player.pause(); if (btn) btn.textContent = btn.dataset.label || "▶ Play"; return; }
    if (btn && !btn.dataset.label) btn.dataset.label = btn.textContent;
    const go = u => { if (player) player.pause(); player = new Audio(u); player.__k = k; player.setAttribute("playsinline", ""); try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e) {}
      player.onended = () => { if (btn) btn.textContent = btn.dataset.label; };
      return player.play().then(() => { if (btn) btn.textContent = "■ Stop"; }).catch(e => { if (btn) btn.textContent = "Could not play (" + (e.name || e.message || "error") + ")"; }); };
    if (urls[k]) return go(urls[k]); // already loaded: play inside the tap
    if (btn) btn.textContent = "Loading…";
    getAudio(kind, owner, pid, mime).then(u => go(u).then(() => {}, () => { if (btn) btn.textContent = "▶ Tap again to play"; })).catch(e => { if (btn) btn.textContent = "Could not load (" + (e.message || "error") + ")"; });
  }
  // ---------- voice recorder for feedback ----------
  const VR = {on:false, stream:null, rec:null, chunks:[], t0:0, timer:null};
  async function vrStart(onTick) {
    try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch(e) {}
    const st = await navigator.mediaDevices.getUserMedia({audio:true});
    VR.stream = st; VR.chunks = []; VR.rec = new MediaRecorder(st); VR.rec.ondataavailable = e => { if (e.data && e.data.size) VR.chunks.push(e.data); };
    VR.rec.start(); VR.on = true; VR.t0 = Date.now(); VR.timer = setInterval(() => onTick && onTick((Date.now() - VR.t0) / 1000), 250);
  }
  function vrStop() {
    return new Promise(res => {
      if (!VR.rec) return res(null);
      VR.rec.onstop = () => {
        const type = (VR.chunks[0] && VR.chunks[0].type) || "audio/mp4", b = new Blob(VR.chunks, {type});
        VR.stream.getTracks().forEach(t => t.stop()); clearInterval(VR.timer); VR.on = false; VR.rec = null;
        try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e) {}
        const f = new File([b], "feedback." + (/webm/.test(type) ? "webm" : /ogg/.test(type) ? "ogg" : "m4a"), {type}); f.dur = (Date.now() - VR.t0) / 1000; res(f);
      };
      VR.rec.stop();
    });
  }
  const mmss = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const listeners = [];

  // ---------- counts for notifications ----------
  function counts() {
    if (!C.ready || !me()) return {chat:0, dm:0, inbox:0, reviews:0, total:0};
    let chat = 0, dm = 0;
    Object.keys(C.msgs).forEach(from => { if (from === C.uid) return; items(C.msgs, from).forEach(m => { if (m.kind === "react") return; if (m.to === "all" && m.t > (seen.chat || 0)) chat++; if (m.to === C.uid && m.t > (seen.dm[from] || 0)) dm++; }); });
    const reviewed = new Set(); Object.keys(C.revs).forEach(r => items(C.revs, r).forEach(v => reviewed.add(v.subId)));
    let inbox = 0; if (isTeacher(C.uid)) Object.keys(C.subs).forEach(st => { if (st === C.uid) return; items(C.subs, st).forEach(s => { if ((s.to === C.uid || s.to === "any") && !reviewed.has(s.id)) inbox++; }); });
    const mySubs = new Set(items(C.subs, C.uid).map(s => s.id)); let reviews = 0;
    Object.keys(C.revs).forEach(r => items(C.revs, r).forEach(v => { if (mySubs.has(v.subId) && v.t > (seen.rev || 0)) reviews++; }));
    return {chat, dm, inbox, reviews, total:chat + dm + inbox + reviews};
  }
  function toast(text) {
    const el = document.createElement("div"); el.textContent = text;
    el.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 60px);z-index:60;background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:14px;font-weight:700;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25);max-width:90vw";
    document.body.appendChild(el); setTimeout(() => el.remove(), 3500);
  }
  function changed() {
    const c = counts(); onBadge(c); listeners.forEach(f => { try { f(); } catch(e) {} });
    try { document.title = (c.total ? "(" + c.total + ") " : "") + "Ge'ez Daily"; } catch(e) {}
    if (lastTotal >= 0 && c.total > lastTotal && C.loaded >= 4) toast(c.inbox > 0 && isTeacher(C.uid) ? "New recording to review" : c.reviews ? "Your priest sent a review" : c.dm ? "New direct message" : "New message");
    lastTotal = c.total;
    redraw();
  }

  // ---------- init ----------
  async function init() {
    if (C.ready || C.failed || C.starting) return; C.starting = true;
    try {
      const use = window.claude && window.claude.use;
      if (!use) { C.failed = "Messages are not available in this version of the app."; return redraw(); }
      const [db, user, assets] = await Promise.all([use("db"), use("user"), use("assets").catch(() => null)]);
      if (!db || !user) { const st = window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {}; C.failed = !st.signedIn ? "You're not signed in in this app. On iPhone, an app on the Home Screen keeps its own sign-in, separate from Safari: sign in here once." : !st.member ? "Signed in as " + (st.name || "you") + ". Enter your parish join code to use messages." : "Messages could not load. Check your connection and try again."; return redraw(); }
      C.db = db; C.user = user; C.assets = assets; C.uid = await user.id();
      try { C.setup.name = (await user.name()) || ""; } catch(e) {}
      const timer = setTimeout(() => { if (C.loaded < 4) { C.note = "Messages are taking long to load. Check your connection."; redraw(); } }, 10000);
      ["people", "msgs", "subs", "revs"].forEach(k => db.collection(k).limit(200).onSnapshot(s => {
        const m = {}; s.docs.forEach(d => m[d.id] = d.data() || {}); C[k] = m; if (!C["got_" + k]) { C["got_" + k] = 1; C.loaded++; } if (C.loaded >= 4) clearTimeout(timer);
        resolveNames(); changed();
      }, e => { C.note = "Could not load " + k + " (" + (e.code || "error") + ")."; redraw(); }));
      C.ready = true; redraw();
    } catch(e) { C.failed = "Messages could not start (" + ((e && e.message) || "error") + ")."; redraw(); }
  }
  let resolving = false;
  async function resolveNames() {
    if (resolving || !C.user) return; resolving = true;
    try { const ids = Object.keys(C.people).concat(Object.keys(C.msgs)); const ps = await C.user.profiles(ids); let diff = false; ids.forEach(id => { if (ps[id] && ps[id].name && (!C.prof[id] || C.prof[id].name !== ps[id].name)) { C.prof[id] = ps[id]; diff = true; } }); if (diff) redraw(); } catch(e) {}
    resolving = false;
  }

  // ---------- views ----------
  function vSetup() {
    return `<div class="card"><h3>Join the conversation</h3><p class="mute">Choose the name others will see, and whether you are learning or teaching.</p>
      <div style="display:grid;gap:10px"><label>Your name<input id="c_name" value="${esc(C.setup.name)}" placeholder="e.g. Dawit" style="${IN}"></label>
      <div class="seg" style="margin:0"><button data-crole="student" aria-pressed="${C.setup.role==="student"}">I'm learning</button><button data-crole="teacher" aria-pressed="${C.setup.role==="teacher"}">I'm a priest / teacher</button></div>
      <button class="btn" data-c="join">Save and continue</button></div></div>`;
  }
  const IN = "width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px";
  // ---------- Instagram-style inbox and conversations ----------
  const COLORS = ["#b8102a","#0b5e40","#1f5fa8","#6d2c91","#c98a06","#0e7c86","#a23e7a","#5b6b12"];
  const hue = id => COLORS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
  function avatar(id, size, ring) {
    size = size || 44; const group = id === "all", label = group ? "✣" : (nameOf(id)[0] || "?").toUpperCase();
    const inner = `<span style="width:${size}px;height:${size}px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:${Math.round(size * .42)}px;background:${group ? "linear-gradient(135deg,#0b5e40,#c98a06)" : hue(id)}">${esc(label)}</span>`;
    return ring ? `<span style="padding:2.5px;border-radius:50%;background:linear-gradient(45deg,#f2b632,#b8102a,#6d2c91);display:inline-grid;flex:none"><span style="padding:2px;border-radius:50%;background:var(--bg);display:grid">${inner}</span></span>` : `<span style="flex:none;display:inline-grid">${inner}</span>`;
  }
  const isMsg = m => m.kind !== "react";
  const conv = (m, from) => m.to === "all" ? "all" : from === C.uid ? m.to : m.to === C.uid ? from : null;
  function thread(cv) { const out = []; Object.keys(C.msgs).forEach(from => items(C.msgs, from).forEach(m => { if (isMsg(m) && conv(m, from) === cv) out.push(Object.assign({from}, m)); })); return out.sort((a, b) => a.t - b.t).slice(-300); }
  function reactionsFor(cv) { const r = {}; Object.keys(C.msgs).forEach(from => items(C.msgs, from).forEach(m => { if (m.kind === "react" && conv(m, from) === cv) (r[m.ref] = r[m.ref] || []).push({from, emoji:m.emoji, id:m.id}); })); return r; }
  const seenAt = (uid, cv) => (((C.people[uid] || {}).seen || {})[cv] || 0);
  const unreadIn = cv => cv === "all" ? thread("all").filter(m => m.from !== C.uid && m.t > (seen.chat || 0)).length : items(C.msgs, cv).filter(m => isMsg(m) && m.to === C.uid && m.t > (seen.dm[cv] || 0)).length;
  const preview = m => !m ? "" : m.kind === "voice" ? "Voice message" : m.kind === "photo" ? "Photo" : m.text;
  const ago = t => { const s = (now() - t) / 1000; return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 604800 ? Math.floor(s / 86400) + "d" : new Date(t).toLocaleDateString([], {day:"numeric", month:"short"}); };
  function vInboxList() {
    const q = (C.search || "").toLowerCase(), c = counts();
    const ids = Object.keys(C.people).filter(id => id !== C.uid && (!q || nameOf(id).toLowerCase().includes(q)));
    const rows = [{id:"all"}].concat(ids.map(id => ({id}))).map(r => { const t = thread(r.id), last = t[t.length - 1]; return Object.assign(r, {last, un:unreadIn(r.id), at:last ? last.t : 0}); });
    const group = rows.shift(); rows.sort((a, b) => b.at - a.at || nameOf(a.id).localeCompare(nameOf(b.id)));
    const row = r => { const title = r.id === "all" ? "Parish group" : nameOf(r.id), who = r.last ? (r.last.from === C.uid ? "You: " : r.id === "all" ? nameOf(r.last.from) + ": " : "") : "";
      return `<button class="ig-row" data-conv="${esc(r.id)}">${avatar(r.id, 54, r.un > 0)}<span style="flex:1;min-width:0;text-align:left"><span style="display:block;font-weight:${r.un ? 800 : 600}">${esc(title)}${r.id !== "all" && isTeacher(r.id) ? ` <span class="ev" style="font-size:11px">Teacher</span>` : ""}</span><span class="note" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${r.un ? "color:var(--ink);font-weight:700" : ""}">${r.last ? esc(who + preview(r.last)) + " · " + ago(r.last.t) : r.id === "all" ? "Everyone in your parish group" : "Tap to start a conversation"}</span></span>${r.un ? `<span style="width:10px;height:10px;border-radius:50%;background:#3b82f6;flex:none"></span>` : ""}</button>`; };
    return `<div class="ig-head"><h1 style="margin:0;flex:1">Messages</h1></div>
      <input id="c_search" value="${esc(C.search || "")}" placeholder="Search" aria-label="Search people" style="width:100%;font-size:16px;padding:11px 14px;border-radius:12px;border:0;background:var(--card);color:var(--ink);margin:8px 0 6px">
      <button class="ig-row" data-cv="reviews"><span style="width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:var(--card);flex:none;font-size:22px">♪</span><span style="flex:1;text-align:left"><span style="display:block;font-weight:${c.inbox + c.reviews ? 800 : 600}">Recording reviews</span><span class="note">${c.inbox ? c.inbox + " waiting for your feedback" : c.reviews ? c.reviews + " new from your priest" : "Attempts sent to priests and their feedback"}</span></span>${c.inbox + c.reviews ? `<span class="ig-badge">${c.inbox + c.reviews}</span>` : ""}</button>
      ${q ? "" : row(group)}${rows.map(row).join("")}
      ${ids.length || q ? "" : `<p class="note" style="text-align:center;margin:18px 0">No one else has joined yet. Send your priest and classmates the app link and your join code.</p>`}
      <p class="note" style="text-align:center;margin-top:18px">Signed in as <b>${esc(me().name)}</b>${isTeacher(C.uid) ? " · teacher" : ""}</p>`;
  }
  const dayLabel = t => { const d = new Date(t), td = new Date(), y = new Date(Date.now() - 864e5); return d.toDateString() === td.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString([], {weekday:"short", day:"numeric", month:"short"}); };
  const bars = id => { let h = 7, o = ""; for (let i = 0; i < 26; i++) { h = (h * 9301 + 49297 + id.charCodeAt(i % id.length)) % 233280; o += `<i style="height:${6 + h % 18}px"></i>`; } return o; };
  function bubbleHTML(m, cv, reacts, first, last) {
    const mine = m.from === C.uid, r = reacts[m.id] || [];
    let body;
    if (m.kind === "voice") body = `<button class="ig-voice" data-cplay="msgs|${esc(m.from)}|${esc(m.id)}|${esc(m.mime || "")}" aria-label="Play voice message"><span class="ig-play">▶</span><span class="ig-bars">${bars(m.id)}</span><span style="font-size:13px;opacity:.85">${mmss(m.dur || 0)}</span></button>`;
    else if (m.kind === "photo") { const u = window.__mediaUrlNow ? window.__mediaUrlNow(m.url) : ""; body = `<img class="ig-photo" data-msrc="${esc(m.url)}" ${u ? `src="${esc(u)}"` : ""} alt="Photo" style="aspect-ratio:${m.w && m.h ? m.w + "/" + m.h : "4/3"}" data-view="${esc(m.url)}">`; }
    else body = esc(m.text);
    const rx = r.length ? `<div class="ig-rx ${mine ? "mine" : ""}">${[...new Set(r.map(x => x.emoji))].join("")}${r.length > 1 ? `<span>${r.length}</span>` : ""}</div>` : "";
    const name = cv === "all" && !mine && first ? `<div class="note" style="margin:0 0 2px 50px">${esc(nameOf(m.from))}${isTeacher(m.from) ? " · teacher" : ""}</div>` : "";
    const media = m.kind === "photo" || m.kind === "voice";
    return `${name}<div class="ig-line ${mine ? "mine" : ""}">${!mine ? (last ? avatar(m.from, 30) : `<span style="width:30px;flex:none"></span>`) : ""}<div class="ig-b ${mine ? "mine" : ""} ${media ? "media" : ""} ${first ? "first" : ""} ${last ? "last" : ""}" data-msg="${esc(m.id)}" data-from="${esc(m.from)}">${body}</div></div>${rx}`;
  }
  function vThreadBody() {
    const cv = C.conv, t = thread(cv), reacts = reactionsFor(cv);
    if (!t.length) return `<div style="text-align:center;padding:40px 0">${avatar(cv, 88)}<h3 style="margin:12px 0 4px">${esc(cv === "all" ? "Parish group" : nameOf(cv))}</h3><p class="mute">${cv === "all" ? "Say ሰላም to everyone in your parish group." : "Start your conversation."}</p></div>`;
    let h = "", lastDay = "";
    t.forEach((m, i) => {
      const prev = t[i - 1], next = t[i + 1], day = dayLabel(m.t);
      if (day !== lastDay || (prev && m.t - prev.t > 3600e3)) { h += `<div class="ig-day">${day} ${new Date(m.t).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}</div>`; lastDay = day; }
      const first = !prev || prev.from !== m.from || m.t - prev.t > 300e3 || dayLabel(prev.t) !== day, last = !next || next.from !== m.from || next.t - m.t > 300e3;
      h += bubbleHTML(m, cv, reacts, first, last);
    });
    const mineLast = [...t].reverse().find(m => m.from === C.uid);
    if (mineLast && t[t.length - 1] === mineLast) {
      if (cv === "all") { const who = Object.keys(C.people).filter(id => id !== C.uid && seenAt(id, "all") >= mineLast.t).map(nameOf); if (who.length) h += `<div class="ig-seen">Seen by ${esc(who.slice(0, 3).join(", "))}${who.length > 3 ? " +" + (who.length - 3) : ""}</div>`; }
      else if (seenAt(cv, C.uid) >= mineLast.t) h += `<div class="ig-seen">Seen</div>`;
    }
    return h;
  }
  function composerHTML() {
    if (C.vrMsg) return `<div class="ig-comp"><button class="ig-ic" data-c="vcancel" aria-label="Cancel recording" style="color:var(--red)">✕</button><div style="flex:1;display:flex;align-items:center;gap:10px;background:var(--card);border-radius:22px;padding:10px 14px"><span class="ig-dot"></span><b id="vmtime" style="font-variant-numeric:tabular-nums">0:00</b><span class="note">Recording…</span></div><button class="ig-send" data-c="vsend" aria-label="Send voice message">➤</button></div>`;
    return `<div class="ig-comp"><label class="ig-ic" aria-label="Send a photo" style="cursor:pointer"><svg width="24" height="24" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12.5" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 5l1.5-2h4l1.5 2" fill="none" stroke="currentColor" stroke-width="2"/></svg><input type="file" accept="image/*" class="vh" data-cphoto="1"></label>
      <textarea id="c_text" rows="1" placeholder="Message…" aria-label="Message"></textarea>
      <button class="ig-ic" data-c="vstart" aria-label="Record a voice message" id="c_mic"><svg width="22" height="22" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
      <button class="ig-send" data-c="send" id="c_send" hidden aria-label="Send">➤</button></div>`;
  }
  function vThread() {
    const cv = C.conv, title = cv === "all" ? "Parish group" : nameOf(cv), sub = cv === "all" ? (Object.keys(C.people).length + " members") : isTeacher(cv) ? "Priest / teacher" : "Student";
    return `<div class="ig-top"><button class="ig-ic" data-cv="inbox" aria-label="Back">‹</button>${avatar(cv, 36)}<span style="flex:1;min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(title)}</b><span class="note">${esc(sub)}</span></span></div>
      ${C.note ? `<div class="card" style="background:var(--bad);margin:8px 0">${esc(C.note)}</div>` : ""}
      <div id="c_list" class="ig-list">${vThreadBody()}</div>${C.busy ? `<p class="note" style="text-align:right">${esc(C.busy)}</p>` : ""}${composerHTML()}
      ${cv !== "all" ? `<p class="note" style="text-align:center;margin:6px 0 0">Private messages are hidden from others in the app, but not encrypted.</p>` : ""}`;
  }
  function loadImages() {
    if (!root) return;
    root.querySelectorAll("img[data-msrc]:not([src])").forEach(img => { if (window.__mediaUrl) window.__mediaUrl(img.dataset.msrc).then(u => { img.src = u; }).catch(() => { img.alt = "Photo unavailable"; }); });
    if (C.view === "thread") thread(C.conv).filter(m => m.kind === "voice").slice(-8).forEach(m => warm("msgs", m.from, m.id, m.mime));
  }
  async function shrink(file) { // photos: max 1600 px, JPEG ~0.82, so they upload fast
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
      cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
      const b = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.82)); return {blob:b ? new File([b], "photo.jpg", {type:"image/jpeg"}) : file, w:cv.width, h:cv.height};
    } catch(e) { return {blob:file, w:0, h:0}; }
  }
  function menu(msgId, from) {
    const mine = from === C.uid, emo = ["❤️","🙏","👍","😂","😮","😢"];
    const el = document.createElement("div"); el.className = "ig-menu";
    el.innerHTML = `<div class="ig-menu-box"><div style="display:flex;gap:6px;justify-content:space-between">${emo.map(e => `<button data-react="${e}" aria-label="React ${e}">${e}</button>`).join("")}</div>${mine ? `<button data-unsend="1" class="ig-menu-row" style="color:var(--red)">Unsend</button>` : ""}<button data-close="1" class="ig-menu-row">Cancel</button></div>`;
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (e.target === el || (b && b.dataset.close)) return el.remove(); if (!b) return; if (b.dataset.react) react(msgId, b.dataset.react); if (b.dataset.unsend) removeItem("msgs", msgId).then(() => { items(C.msgs, C.uid).filter(x => x.kind === "react" && x.ref === msgId).forEach(x => removeItem("msgs", x.id)); redraw(); }); el.remove(); });
    document.body.appendChild(el);
  }
  function react(msgId, emoji) {
    const existing = items(C.msgs, C.uid).find(x => x.kind === "react" && x.ref === msgId);
    if (existing) { removeItem("msgs", existing.id).then(() => { if (existing.emoji !== emoji) addReact(msgId, emoji); else redraw(); }); }
    else addReact(msgId, emoji);
  }
  function addReact(msgId, emoji) { append("msgs", {id:rid(), kind:"react", ref:msgId, emoji, to:C.conv === "all" ? "all" : C.conv, t:now()}, 150).then(redraw).catch(() => {}); }
  let seenTimer = null;
  function publishSeen() { // tell others what you've read (for "Seen")
    clearTimeout(seenTimer); seenTimer = setTimeout(() => {
      if (!me()) return; const cv = C.conv; if (!cv) return; const last = thread(cv).filter(m => m.from !== C.uid).pop(); if (!last) return;
      const cur = Object.assign({}, me().seen || {}); const key = cv === "all" ? "all" : cv; if ((cur[key] || 0) >= last.t) return;
      cur[key] = last.t; C.db.doc("people/" + C.uid).update({seen:cur}).then(() => { C.people[C.uid] = Object.assign({}, me(), {seen:cur}); }).catch(() => {});
    }, 1200);
  }
  function voiceBox() {
    const f = C.rform.file;
    if (VR.on) return `<button class="btn red" data-cvr="1" style="min-height:56px">■ Stop recording · <span id="vrtime">0:00</span></button>`;
    if (f) return `<div class="card" style="background:var(--ok);margin:0;padding:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="flex:1">✓ Voice feedback ready${f.dur ? " · " + mmss(f.dur) : ""}</b><button class="btn ghost" data-cvplay="1" style="min-height:40px">▶ Check it</button><button class="btn ghost" data-cvdel="1" style="min-height:40px">Remove</button></div>`;
    return `<button class="btn red" data-cvr="1" style="min-height:56px">● Record voice feedback</button><label class="note" style="cursor:pointer;text-decoration:underline">or upload a recording<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-crfile="1"></label>`;
  }
  function reviewsFor(subId) { const out = []; Object.keys(C.revs).forEach(r => items(C.revs, r).forEach(v => { if (v.subId === subId) out.push(Object.assign({by:r}, v)); })); return out.sort((a, b) => a.t - b.t); }
  const stars = n => n ? `<span style="color:var(--gold);letter-spacing:2px">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>` : "";
  function reviewCard(v) { return `<div style="border-left:3px solid var(--red);padding:6px 0 6px 12px;margin:10px 0"><div class="note"><b style="color:var(--ink)">${esc(nameOf(v.by))}</b> · ${when(v.t)} ${stars(v.stars)}</div><div style="white-space:pre-wrap;margin-top:4px">${esc(v.text)}</div>${(v.chunks || v.url) ? `<button class="btn ghost" data-cplay="revs|${esc(v.by)}|${esc(v.id)}|${esc(v.mime || "")}" style="min-height:40px;margin-top:6px">▶ Sung correction</button>` : ""}</div>`; }
  function autoLine(a) { return a ? `<div class="note" style="margin-top:4px">App score: ${a.overall} (melody ${a.melody}, rhythm ${a.rhythm}, ornaments ${a.orn}, pitch ${a.key}${a.words ? ", words: " + esc(a.words) : ""})</div>` : ""; }
  function vReviews() {
    setTimeout(() => { Object.keys(C.subs).forEach(o => items(C.subs, o).slice(-10).forEach(s => warm("subs", o, s.id, s.mime))); Object.keys(C.revs).forEach(o => items(C.revs, o).slice(-10).forEach(v => { if (v.url || v.chunks) warm("revs", o, v.id, v.mime); })); }, 0);
    const teacher = isTeacher(C.uid), f = C.form, teachers = Object.keys(C.people).filter(id => id !== C.uid && isTeacher(id));
    let h = "";
    if (teacher) {
      const inbox = []; Object.keys(C.subs).forEach(st => { if (st === C.uid) return; items(C.subs, st).forEach(s => { if (s.to === C.uid || s.to === "any") inbox.push(Object.assign({from:st}, s)); }); });
      inbox.sort((a, b) => b.t - a.t);
      h += `<h3>Recordings sent to you (${inbox.filter(s => !reviewsFor(s.id).length).length} waiting)</h3>` + (inbox.map(s => { const rv = reviewsFor(s.id), open = C.open === s.id;
        return `<div class="card" style="${rv.length ? "" : "border:2px solid var(--gold)"}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(s.title)}</b><div class="note">${esc(nameOf(s.from))} · ${when(s.t)} · ${rv.length ? "reviewed ✓" : "waiting for review"}</div></div><button class="btn ghost" data-cplay="subs|${esc(s.from)}|${esc(s.id)}|${esc(s.mime || "")}" style="min-height:40px">▶ Listen</button></div>
          ${s.note ? `<p style="margin:8px 0 0;white-space:pre-wrap">${esc(s.note)}</p>` : ""}${autoLine(s.auto)}${rv.map(reviewCard).join("")}
          ${open ? `<div style="display:grid;gap:8px;margin-top:10px"><label>Your comments<textarea id="r_text" rows="4" placeholder="What to fix, where, and how" style="${IN};font-family:Inter,'Abyssinica SIL',sans-serif">${esc(C.rform.text)}</textarea></label>
            <div><span class="note">How close to correct?</span><div style="display:flex;gap:4px;margin-top:4px">${[1,2,3,4,5].map(n => `<button data-cstar="${n}" aria-label="${n} stars" style="font-size:28px;background:none;border:0;color:var(--gold);cursor:pointer;padding:0 2px">${n <= C.rform.stars ? "★" : "☆"}</button>`).join("")}</div></div>
            ${voiceBox()}
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn red" data-csendrev="${esc(s.id)}" data-cto="${esc(s.from)}">Send review back</button><button class="btn ghost" data-copen="">Cancel</button></div></div>` : `<button class="btn" data-copen="${esc(s.id)}" style="margin-top:10px">${rv.length ? "Add another review" : "Write a review"}</button>`}</div>`; }).join("") || `<p class="mute">Nothing sent to you yet.</p>`);
    }
    const mine = items(C.subs, C.uid).slice().sort((a, b) => b.t - a.t);
    h += `<details class="card" ${teacher ? "" : "open"} style="margin-top:14px"><summary style="font-weight:700;cursor:pointer">Send a recording for review</summary><div style="display:grid;gap:10px;margin-top:12px">
      <p class="note" style="margin:0">Record yourself (in Voice Memos or any recorder), then send the file. Your priest sees it next time he opens the app, listens, and sends back comments.</p>
      ${C.pending ? `<div class="card" style="background:var(--ok);margin:0;padding:10px">Attached: your attempt at <b>${esc(C.pending.title)}</b>${autoLine(C.pending.auto)}</div>` : ""}
      <label>What is it?<input id="s_title" value="${esc(f.title)}" placeholder="e.g. Genna wereb, line 1" style="${IN}"></label>
      <label>Note to your teacher (optional)<textarea id="s_note" rows="2" placeholder="e.g. I'm not sure about the end" style="${IN}">${esc(f.note)}</textarea></label>
      <label>Send to<select id="s_to" style="${IN}"><option value="any" ${f.to === "any" ? "selected" : ""}>Any teacher</option>${teachers.map(id => `<option value="${esc(id)}" ${f.to === id ? "selected" : ""}>${esc(nameOf(id))}</option>`).join("")}</select></label>
      ${C.pending ? `<button class="btn red" data-c="sendpending">Send for review</button>` : `<label class="btn red" style="cursor:pointer">⇪ Choose recording and send<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-csfile="1"></label>`}
      ${teachers.length ? "" : `<p class="note" style="margin:0">No teacher has joined yet. Send your priest the app link and join code, and ask him to choose "I'm a priest / teacher".</p>`}</div></details>
      <h3>Your recordings</h3>` + (mine.map(s => { const rv = reviewsFor(s.id); return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(s.title)}</b><div class="note">To ${s.to === "any" ? "any teacher" : esc(nameOf(s.to))} · ${when(s.t)} · ${rv.length ? `<b style="color:var(--green)">reviewed ✓</b>` : "waiting for review"}</div></div><div style="display:flex;gap:6px"><button class="btn ghost" data-cplay="subs|${esc(C.uid)}|${esc(s.id)}|${esc(s.mime || "")}" style="min-height:40px">▶</button>${rv.length ? "" : `<button class="btn ghost" data-cdel="${esc(s.id)}" style="min-height:40px;color:var(--red)">${C.del === s.id ? "Confirm" : "Withdraw"}</button>`}</div></div>${autoLine(s.auto)}${rv.map(reviewCard).join("")}</div>`; }).join("") || `<p class="mute">You haven't sent anything yet.</p>`);
    return h;
  }
  function view() {
    if (C.failed) return `<div class="card"><h3>Sign in to use messages</h3><p class="mute" style="margin:0">${esc(C.failed)}</p><div style="margin-top:12px"><button class="btn" data-account="1">${/join code/.test(C.failed) ? "Enter join code" : "Sign in"}</button></div></div>`;
    if (!C.ready || C.loaded < 4) { init(); return `<p class="mute">Loading messages…</p>${C.note ? `<div class="card" style="background:var(--bad)">${esc(C.note)}</div>` : ""}`; }
    if (!me()) return vSetup();
    if (C.view === "thread" && C.conv) return vThread();
    if (C.view === "reviews") return `<div class="ig-top"><button class="ig-ic" data-cv="inbox" aria-label="Back">‹</button><b style="flex:1">Recording reviews</b></div>` + (C.busy ? `<p class="note">${esc(C.busy)}</p>` : "") + (C.note ? `<div class="card" style="background:var(--bad)">${esc(C.note)}</div>` : "") + vReviews();
    return vInboxList();
  }
  function markSeen() {
    if (!C.ready || !me()) return;
    let ch = false;
    if (C.view === "thread" && C.conv === "all") { const t = Math.max(0, ...thread("all").map(m => m.t)); if (t > (seen.chat || 0)) { seen.chat = t; ch = true; } publishSeen(); }
    if (C.view === "thread" && C.conv && C.conv !== "all") { const t = Math.max(0, ...items(C.msgs, C.conv).filter(m => isMsg(m) && m.to === C.uid).map(m => m.t)); if (t > (seen.dm[C.conv] || 0)) { seen.dm[C.conv] = t; ch = true; } publishSeen(); }
    if (C.view === "reviews") { const my = new Set(items(C.subs, C.uid).map(s => s.id)); let t = 0; Object.keys(C.revs).forEach(r => items(C.revs, r).forEach(v => { if (my.has(v.subId)) t = Math.max(t, v.t); })); if (t > (seen.rev || 0)) { seen.rev = t; ch = true; } }
    if (ch) { saveSeen(); const c = counts(); onBadge(c); lastTotal = c.total; try { document.title = (c.total ? "(" + c.total + ") " : "") + "Ge'ez Daily"; } catch(e) {} }
  }
  function scrollEnd() { const l = document.getElementById("c_list"), m = document.getElementById("main"); if (l && m) m.scrollTop = m.scrollHeight; }
  function draw() { if (!root || !root.isConnected) return; root.innerHTML = view(); markSeen(); loadImages(); if (C.view === "thread") scrollEnd(); }
  function redraw() {
    if (!root || !root.isConnected) return;
    const a = document.activeElement, typing = a && root.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== "file";
    if (C.view === "thread") { const l = document.getElementById("c_list"); if (l && !C.vrMsg) { const atEnd = (() => { const m = document.getElementById("main"); return !m || m.scrollHeight - m.scrollTop - m.clientHeight < 160; })(); l.innerHTML = vThreadBody(); markSeen(); loadImages(); if (atEnd) scrollEnd(); return; } }
    if (typing) { clearTimeout(redraw.t); redraw.t = setTimeout(redraw, 800); return; }
    draw();
  }

  // ---------- actions ----------
  async function send() {
    const ta = document.getElementById("c_text"), text = (ta && ta.value || "").trim(); if (!text) return;
    ta.value = ""; ta.style.height = "auto"; toggleSend(); ta.focus();
    try { await append("msgs", {id:rid(), kind:"text", to:C.conv, text:text.slice(0, 1000), t:now()}, 150); redraw(); scrollEnd(); }
    catch(e) { ta.value = text; toggleSend(); C.note = "Message not sent (" + (e.code || e.message || "error") + ")."; draw(); }
  }
  function toggleSend() { const ta = document.getElementById("c_text"), has = !!(ta && ta.value.trim()); const s1 = document.getElementById("c_send"), m1 = document.getElementById("c_mic"); if (s1) s1.hidden = !has; if (m1) m1.hidden = has; }
  async function sendVoice() {
    const f = await vrStop(); C.vrMsg = false; draw(); if (!f || (f.dur || 0) < 0.6) return;
    C.busy = "Sending voice message…"; draw();
    try { const id = rid(), stored = await putAudio("msgs", id, f); await append("msgs", Object.assign({id, kind:"voice", to:C.conv, t:now(), mime:f.type || "audio/mp4", dur:Math.round(f.dur || 0)}, stored), 150); C.busy = ""; }
    catch(e) { C.busy = ""; C.note = "Voice message not sent (" + ((e && (e.message || e.code)) || "error") + ")."; }
    draw();
  }
  async function sendPhoto(file) {
    if (!C.assets || !C.assets.uploadMedia) { C.note = "Photos need the latest database update. Ask the app admin to run update-2."; return draw(); }
    C.busy = "Sending photo…"; draw();
    try { const sm = await shrink(file), up = await C.assets.uploadMedia(sm.blob); await append("msgs", {id:rid(), kind:"photo", to:C.conv, t:now(), url:up.url, w:sm.w, h:sm.h}, 150); C.busy = ""; }
    catch(e) { C.busy = ""; C.note = "Photo not sent (" + ((e && (e.message || e.code)) || "error") + "). " + (/bucket|not found/i.test((e && e.message) || "") ? "Ask the app admin to run update-2 in Supabase." : ""); }
    draw();
  }
  async function submit(p) { // {title, note, to, file, auto, chantId}
    const id = rid(), stored = await putAudio("subs", id, p.file);
    await append("subs", Object.assign({id, title:String(p.title || "Practice").slice(0, 120), note:String(p.note || "").slice(0, 600), to:p.to || "any", t:now(), mime:p.file.type || "audio/mp4", auto:p.auto || null, chantId:p.chantId || ""}, stored), 50);
    return id;
  }
  async function review(subId, student, r) { // {text, stars, file}
    const id = rid(); let stored = {}; if (r.file) stored = await putAudio("revs", id, r.file);
    await append("revs", Object.assign({id, subId, student, text:String(r.text || "").trim().slice(0, 1500), stars:r.stars || 0, t:now(), mime:r.file ? (r.file.type || "audio/mp4") : "", dur:r.file && r.file.dur ? Math.round(r.file.dur) : 0}, stored), 40);
    return id;
  }
  async function sendSub(file, auto) {
    const f = C.form; if (!f.title.trim()) { C.note = "Say what the recording is first."; return draw(); }
    C.note = ""; C.busy = "Sending your recording…"; draw();
    try { await submit({title:f.title.trim(), note:f.note.trim(), to:f.to, file, auto, chantId:(C.pending && C.pending.chantId) || ""});
      C.form = {title:"", note:"", to:f.to}; C.pending = null; C.busy = ""; toast("Sent for review");
    } catch(e) { C.busy = ""; C.note = "Could not send: " + ((e && (e.message || e.code)) || "error") + "."; }
    draw();
  }
  async function sendReview(subId, student) {
    const r = C.rform; if (!r.text.trim() && !r.file) { C.note = "Record voice feedback or write a comment first."; return draw(); }
    C.note = ""; C.busy = "Sending your review…"; draw();
    try { await review(subId, student, r);
      C.rform = {text:"", stars:0}; C.open = null; C.busy = ""; toast("Review sent");
    } catch(e) { C.busy = ""; C.note = "Could not send the review: " + ((e && (e.message || e.code)) || "error") + "."; }
    draw();
  }
  function onClick(e) {
    const t = e.target.closest("[data-c],[data-cv],[data-conv],[data-crole],[data-cplay],[data-copen],[data-cstar],[data-csendrev],[data-cdel],[data-cvr],[data-cvplay],[data-cvdel],[data-view]"); if (!t) return;
    const d = t.dataset;
    if (d.conv) { C.conv = d.conv; C.view = "thread"; C.note = ""; return draw(); }
    if (d.view) { const u = window.__mediaUrlNow ? window.__mediaUrlNow(d.view) : ""; if (u) { const v = document.createElement("div"); v.className = "ig-menu"; v.innerHTML = `<img src="${esc(u)}" alt="Photo" style="max-width:100%;max-height:100%;object-fit:contain">`; v.onclick = () => v.remove(); document.body.appendChild(v); } return; }
    if (d.c === "vstart") { vrStart(s => { const el = document.getElementById("vmtime"); if (el) el.textContent = mmss(s); }).then(() => { C.vrMsg = true; draw(); }).catch(err => { C.note = "The microphone didn't start (" + ((err && (err.name || err.message)) || "error") + "). On iPhone allow it in Settings → Apps → Safari → Microphone."; draw(); }); return; }
    if (d.c === "vcancel") { vrStop().then(() => { C.vrMsg = false; draw(); }); return; }
    if (d.c === "vsend") return sendVoice();
    if (d.cvr) { if (VR.on) vrStop().then(f => { C.rform.file = f; draw(); }); else vrStart(t => { const el = document.getElementById("vrtime"); if (el) el.textContent = mmss(t); }).then(draw).catch(err => { C.note = "The microphone didn't start (" + ((err && (err.name || err.message)) || "error") + "). On iPhone allow it in Settings → Apps → Safari → Microphone, or upload a recording."; draw(); }); return; }
    if (d.cvplay && C.rform.file) { const a = new Audio(URL.createObjectURL(C.rform.file)); a.play().catch(() => {}); return; }
    if (d.cvdel) { C.rform.file = null; return draw(); }
    if (d.crole) { C.setup.role = d.crole; return draw(); }
    if (d.cv) { if (C.vrMsg) { vrStop(); C.vrMsg = false; } C.view = d.cv; C.note = ""; return draw(); }
    if (d.cplay) { const [k, o, p, m] = d.cplay.split("|"); return play(k, o, p, m, t); }
    if (d.copen !== undefined) { C.open = d.copen || null; C.rform = {text:"", stars:0}; return draw(); }
    if (d.cstar) { C.rform.stars = +d.cstar; return draw(); }
    if (d.csendrev) return sendReview(d.csendrev, d.cto);
    if (d.cdel) { if (C.del !== d.cdel) { C.del = d.cdel; return draw(); } C.del = null; return removeItem("subs", d.cdel).then(draw); }
    if (d.c === "send") return send();
    if (d.c === "sendpending" && C.pending) return sendSub(C.pending.file, C.pending.auto);
    if (d.c === "join") { const name = C.setup.name.trim(); if (!name) { C.note = "Enter your name."; return draw(); } C.db.doc("people/" + C.uid).set({name:name.slice(0, 60), role:C.setup.role, joined:now()}).then(() => { C.people[C.uid] = {name, role:C.setup.role}; C.view = "inbox"; draw(); changed(); }).catch(e => { C.note = "Could not join (" + (e.code || "error") + "). Ask the owner to share the app with you with permission to edit."; draw(); }); }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === "c_name") C.setup.name = t.value; if (t.id === "s_title") C.form.title = t.value; if (t.id === "s_note") C.form.note = t.value; if (t.id === "s_to") C.form.to = t.value; if (t.id === "r_text") C.rform.text = t.value;
    if (t.id === "c_text") { t.style.height = "auto"; t.style.height = Math.min(120, t.scrollHeight) + "px"; toggleSend(); }
    if (t.id === "c_search") { C.search = t.value; const pos = t.selectionStart; draw(); const n = document.getElementById("c_search"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch(err) {} } }
    if (e.type === "change" && t.dataset.cphoto && t.files[0]) sendPhoto(t.files[0]);
    if (e.type === "change" && t.dataset.csfile && t.files[0]) sendSub(t.files[0], null);
    if (e.type === "change" && t.dataset.crfile && t.files[0]) { C.rform.file = t.files[0]; draw(); }
  }
  function onKey(e) { if (e.target.id === "c_text" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } }

  return {
    init, counts,
    onBadge(fn) { onBadge = fn; },
    mount(el, opts) { root = el; if (opts && opts.view) C.view = opts.view; root.addEventListener("click", onClick);
      let lastTap = 0, lastId = "", pressT = null;
      root.addEventListener("click", e => { const b = e.target.closest("[data-msg]"); if (!b || e.target.closest("[data-cplay],[data-view]")) return; const n = Date.now(); if (lastId === b.dataset.msg && n - lastTap < 350) { react(b.dataset.msg, "❤️"); lastTap = 0; } else { lastTap = n; lastId = b.dataset.msg; } });
      root.addEventListener("contextmenu", e => { const b = e.target.closest("[data-msg]"); if (b) { e.preventDefault(); menu(b.dataset.msg, b.dataset.from); } });
      root.addEventListener("touchstart", e => { const b = e.target.closest("[data-msg]"); if (!b) return; pressT = setTimeout(() => { pressT = null; menu(b.dataset.msg, b.dataset.from); }, 480); }, {passive:true});
      ["touchend","touchmove","touchcancel"].forEach(ev => root.addEventListener(ev, () => { if (pressT) { clearTimeout(pressT); pressT = null; } }, {passive:true})); root.addEventListener("input", onInput); root.addEventListener("change", onInput); root.addEventListener("keydown", onKey); draw(); },
    attach(p) { C.pending = p; C.form.title = p.title || ""; C.view = "reviews"; },
    api:{
      ready:() => C.ready && C.loaded >= 4 && !!me(), joined:() => !!me(), uid:() => C.uid, nameOf, isTeacher:() => isTeacher(C.uid),
      inbox:() => { const out = []; Object.keys(C.subs).forEach(st => { if (st === C.uid) return; items(C.subs, st).forEach(s => { if (s.to === C.uid || s.to === "any") out.push(Object.assign({from:st, reviews:reviewsFor(s.id)}, s)); }); }); return out.sort((a, b) => b.t - a.t); },
      mine:() => items(C.subs, C.uid).map(s => Object.assign({from:C.uid, reviews:reviewsFor(s.id)}, s)).sort((a, b) => b.t - a.t),
      submit, review, play, warm, when, recorder:{start:vrStart, stop:vrStop, on:() => VR.on}, mmss,
      seeReviews() { const my = new Set(items(C.subs, C.uid).map(s => s.id)); let t = 0; Object.keys(C.revs).forEach(r => items(C.revs, r).forEach(v => { if (my.has(v.subId)) t = Math.max(t, v.t); })); if (t > (seen.rev || 0)) { seen.rev = t; saveSeen(); const c = counts(); onBadge(c); lastTotal = c.total; } },
      onChange(fn) { listeners.push(fn); }
    }
  };
})();
