// Voice and video calls inside a conversation (1-to-1 or small groups, up to 6).
// Sound and picture go device to device (WebRTC, always encrypted). Supabase only carries the "ringing"
// and the connection set-up messages, on a private channel that only the conversation's members can join.
var CALLS = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const MAX = 6, RING_MS = 45000;
  const FALLBACK_ICE = [{urls:"stun:stun.cloudflare.com:3478"}, {urls:"stun:stun.l.google.com:19302"}];
  const SO = () => window.SOCIAL && SOCIAL._S, sb = () => SO() && SO().sb, me = () => SO() && SO().uid;
  const person = id => (window.SOCIAL ? SOCIAL.person(id) : {display_name:"Someone"});
  const setSession = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch(e) {} };
  const mmss = s => (s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0") : Math.floor(s / 60)) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  let C = null, ring = null, rows = [], chan = null, started = false, iceCache = null, ui = null, tick = null, tone = null;

  // ---------- list of recent calls (for ringing and "join call" bars) ----------
  async function loadCalls() {
    if (!sb()) return;
    const since = new Date(Date.now() - 3 * 3600e3).toISOString();
    const {data} = await sb().from("calls").select("*").filter("created_at", "gte", since).order("created_at", {ascending:false}).limit(40);
    rows = data || []; checkRing();
    if (C && C.id && C.state === "out" && !C.everLive && !groupConv(C.conv)) { const r = rows.find(x => x.id === C.id); if (r && r.status === "declined") finish("declined"); } if (window.SOCIAL && SOCIAL.redraw) SOCIAL.redraw();
  }
  function live(r) { const age = Date.now() - new Date(r.created_at).getTime(); return (r.status === "ringing" && age < RING_MS + 5000) || (r.status === "active" && age < 3 * 3600e3); }
  function ongoing(conv) { return rows.find(r => r.conversation_id === conv && live(r)); }
  function checkRing() {
    if (ring) { const r = rows.find(x => x.id === ring.id); if (!r || !live(r) || (r.status !== "ringing" && !groupConv(r.conversation_id))) stopRinging(); return; }
    if (C) return;
    const r = rows.find(x => x.status === "ringing" && x.caller_id !== me() && live(x) && !dismissed[x.id]);
    if (r) showRinging(r);
  }
  const dismissed = {};
  const groupConv = c => ((SO().convs || []).find(v => v.id === c) || {}).kind === "class";
  const convTitle = c => { const v = (SO().convs || []).find(x => x.id === c) || {}; if (v.kind === "class") return ((SO().classes || []).find(k => k.id === v.class_id) || {}).name || "Class"; const o = (SO().members || []).find(m => m.conversation_id === c && m.user_id !== me()); return o ? person(o.user_id).display_name : "Call"; };

  function init() {
    if (started || !sb() || !me()) return; started = true;
    try { chan = sb().channel("calls-" + me()); chan.on("postgres_changes", {event:"*", schema:"public", table:"calls"}, () => { clearTimeout(init.t); init.t = setTimeout(loadCalls, 150); }); chan.subscribe(); } catch(e) {}
    loadCalls(); setInterval(() => { if (document.visibilityState === "visible") loadCalls(); }, 15000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") loadCalls(); });
  }

  // ---------- network helpers ----------
  async function iceServers() {
    if (iceCache && iceCache.t > Date.now() - 3 * 3600e3) return iceCache.v;
    let v = FALLBACK_ICE;
    try { const {data, error} = await sb().functions.invoke("turn", {body:{}}); if (!error && data && data.iceServers && data.iceServers.length) v = data.iceServers.concat(FALLBACK_ICE.slice(1)); } catch(e) {}
    iceCache = {t:Date.now(), v}; return v;
  }
  async function getMedia(kind, facing) {
    setSession("play-and-record");
    return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true, autoGainControl:true},
      video:kind === "video" ? {facingMode:facing || "user", width:{ideal:640}, height:{ideal:480}, frameRate:{ideal:24, max:30}} : false});
  }
  function send(m) { if (C && C.ch) { m.from = me(); C.ch.send({type:"broadcast", event:"sig", payload:m}).catch(() => {}); } }

  // ---------- starting, answering, joining ----------
  async function start(conv, kind) {
    if (C) return show();
    const on = ongoing(conv); if (on) return join(on);
    kind = kind === "video" ? "video" : "audio";
    C = newCall({conv, kind, caller:me(), state:"out"}); buildUI(); setStatus("Starting…");
    try { C.local = await getMedia(kind, C.facing); } catch(e) { return fail(micText(e)); }
    showSelf();
    const {data, error} = await sb().from("calls").insert({conversation_id:conv, kind}).select().single();
    if (error || !data) return fail(/calls|relation|schema/i.test((error && error.message) || "") ? "Calls need the database update (update-6). Ask the app admin." : /row-level security/i.test((error && error.message) || "") ? "You can call this person only after you can message each other (classmates, priest and student, or an accepted message request)." : "Could not call: " + ((error && error.message) || "error"));
    C.id = data.id; C.row = data; rows.unshift(data); if (window.PUSH) PUSH.notify("call", data.id);
    setStatus(groupConv(conv) ? "Calling the class…" : "Ringing…");
    await openChannel();
    C.ringTimer = setTimeout(() => { if (C && C.id === data.id && !C.everLive) finish("missed"); }, RING_MS);
  }
  async function join(row) {
    if (C) return show();
    stopRinging();
    C = newCall({conv:row.conversation_id, kind:row.kind, caller:row.caller_id, state:"in", id:row.id, row}); buildUI(); setStatus("Connecting…");
    try { C.local = await getMedia(row.kind, C.facing); } catch(e) { return fail(micText(e)); }
    showSelf();
    const {data} = await sb().from("calls").select("*").eq("id", row.id).maybeSingle();
    if (!data || !["ringing","active"].includes(data.status)) return fail("This call has ended.");
    await openChannel();
    C.joinTimer = setTimeout(() => { if (C && C.id === row.id && !C.peers.size) fail("Couldn't connect. The others may have left, or the network is blocking calls."); }, 25000);
  }
  function newCall(o) { return Object.assign({peers:new Map(), mic:true, cam:true, facing:"user", t0:0, everLive:false}, o); }
  async function openChannel() {
    try { if (sb().realtime && sb().realtime.setAuth) await sb().realtime.setAuth(); } catch(e) {}
    C.ice = await iceServers();
    const ch = sb().channel("call:" + C.id, {config:{private:true, broadcast:{self:false}}});
    C.ch = ch; const id = C.id;
    ch.on("broadcast", {event:"sig"}, msg => { if (C && C.id === id) onSig(msg.payload || msg); });
    ch.subscribe(st => { if (!C || C.id !== id) return;
      if (st === "SUBSCRIBED") send({t:"hello", cam:C.cam, mic:C.mic});
      else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") { if (!C.peers.size) fail("Couldn't reach the call service. Check your connection" + (C.everLive ? "." : ", or ask the app admin to run update-6.")); } });
  }

  // ---------- peer connections (one per other person) ----------
  function peer(id) {
    let p = C.peers.get(id); if (p) return p;
    if (C.peers.size >= MAX - 1) return null;
    const pc = new RTCPeerConnection({iceServers:C.ice || FALLBACK_ICE});
    p = {id, pc, ice:[], stream:null, cam:true, mic:true, lostAt:0}; C.peers.set(id, p);
    C.local.getTracks().forEach(t => pc.addTrack(t, C.local));
    pc.onicecandidate = e => { if (e.candidate) send({t:"ice", to:id, c:e.candidate.toJSON()}); };
    pc.ontrack = e => { p.stream = e.streams[0] || p.stream || new MediaStream(); if (!e.streams[0]) p.stream.addTrack(e.track); tile(p); };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === "connected") { p.lostAt = 0; becameLive(); }
      if (s === "disconnected") { p.lostAt = p.lostAt || Date.now(); }
      if (s === "failed") { p.lostAt = p.lostAt || Date.now(); if (me() < id) offer(p, true); }
      if (s === "closed") drop(id);
      setStatus();
    };
    tile(p); return p;
  }
  async function offer(p, restart) {
    try { const o = await p.pc.createOffer(restart ? {iceRestart:true} : {}); await p.pc.setLocalDescription(o); send({t:"offer", to:p.id, sdp:p.pc.localDescription}); } catch(e) {}
  }
  async function flushIce(p) { const l = p.ice.splice(0); for (const c of l) { try { await p.pc.addIceCandidate(c); } catch(e) {} } }
  async function onSig(m) {
    if (!C || !m || m.from === me() || (m.to && m.to !== me())) return;
    if (m.t === "hello") {
      if (!m.to && C.peers.has(m.from)) { closePeer(m.from); }      // they rejoined: start fresh
      const p = peer(m.from); if (!p) return send({t:"full", to:m.from});
      p.cam = m.cam !== false; p.mic = m.mic !== false;
      if (!m.to) send({t:"hello", to:m.from, cam:C.cam, mic:C.mic});
      if (me() < m.from && p.pc.signalingState === "stable" && !p.pc.remoteDescription) offer(p);
      return tile(p);
    }
    if (m.t === "offer") {
      const p = peer(m.from); if (!p) return;
      try { await p.pc.setRemoteDescription(m.sdp); await flushIce(p); const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); send({t:"answer", to:m.from, sdp:p.pc.localDescription}); } catch(e) {}
      return;
    }
    if (m.t === "answer") { const p = C.peers.get(m.from); if (p && p.pc.signalingState === "have-local-offer") { try { await p.pc.setRemoteDescription(m.sdp); await flushIce(p); } catch(e) {} } return; }
    if (m.t === "ice") { const p = C.peers.get(m.from); if (!p) return; if (p.pc.remoteDescription) { try { await p.pc.addIceCandidate(m.c); } catch(e) {} } else p.ice.push(m.c); return; }
    if (m.t === "media") { const p = C.peers.get(m.from); if (p) { p.cam = m.cam !== false; p.mic = m.mic !== false; tile(p); } return; }
    if (m.t === "full") return fail("This group call is full (" + MAX + " people).");
    if (m.t === "bye") { drop(m.from); if (!C) return; if (!C.peers.size && C.everLive) finish("ended"); }
  }
  function closePeer(id) { const p = C && C.peers.get(id); if (!p) return; try { p.pc.onconnectionstatechange = null; p.pc.close(); } catch(e) {} C.peers.delete(id); const el = ui && ui.querySelector(`[data-tile="${CSS.escape(id)}"]`); if (el) el.remove(); layout(); }
  function drop(id) { closePeer(id); setStatus(); }
  function becameLive() {
    if (!C) return;
    clearTimeout(C.ringTimer); clearTimeout(C.joinTimer);
    if (!C.everLive) { C.everLive = true; C.t0 = Date.now(); if (C.row && C.row.status === "ringing") { sb().from("calls").update({status:"active", answered_at:new Date().toISOString()}).eq("id", C.id).then(() => {}); C.row.status = "active"; } }
  }

  // ---------- ending ----------
  async function hangup() {
    if (!C) return;
    const alone = !C.peers.size;
    send({t:"bye"});
    if (alone && C.id && C.state === "out" && !C.everLive) return finish("missed");
    if (alone && C.id && C.everLive) return finish("ended");
    cleanup();
  }
  async function finish(status) {
    const c = C; if (!c) return; cleanup();
    if (!c.id) return;
    const dur = c.t0 ? Math.round((Date.now() - c.t0) / 1000) : 0;
    try {
      await sb().from("calls").update({status, ended_at:new Date().toISOString()}).eq("id", c.id);
      const what = c.kind === "video" ? "video call" : "voice call";
      const body = status === "ended" ? (what[0].toUpperCase() + what.slice(1)) + " · " + mmss(dur) : status === "declined" ? "Call declined" : "Missed " + what;
      await sb().from("messages").insert({conversation_id:c.conv, kind:"call", body, dur, meta:{call:c.id, kind:c.kind, status}});
    } catch(e) {}
    loadCalls();
  }
  function cleanup() {
    const c = C; C = null; if (!c) return;
    clearTimeout(c.ringTimer); clearTimeout(c.joinTimer); clearInterval(tick); tick = null;
    c.peers.forEach(p => { try { p.pc.close(); } catch(e) {} });
    if (c.local) c.local.getTracks().forEach(t => t.stop());
    if (c.ch) { try { sb().removeChannel(c.ch); } catch(e) {} }
    setSession("playback");
    if (ui) { ui.remove(); ui = null; }
    if (window.SOCIAL && SOCIAL.redraw) SOCIAL.redraw();
  }
  function fail(text) {
    const id = C && C.id, out = C && C.state === "out" && !C.everLive;
    if (C) send({t:"bye"});
    cleanup();
    if (id && out) sb().from("calls").update({status:"missed", ended_at:new Date().toISOString()}).eq("id", id).then(() => loadCalls());
    note(text);
  }
  function note(text) { const d = document.createElement("div"); d.className = "ig-menu"; d.innerHTML = `<div class="ig-menu-box" style="padding:18px"><p style="margin:0 0 12px">${esc(text)}</p><button class="btn" style="width:100%">OK</button></div>`; d.onclick = e => { if (e.target === d || e.target.tagName === "BUTTON") d.remove(); }; document.body.appendChild(d); }
  function micText(e) {
    const n = (e && e.name) || "";
    if (n === "NotAllowedError" || n === "SecurityError") return "The app isn't allowed to use your microphone" + (C && C.kind === "video" ? " or camera" : "") + ". On iPhone: Settings → Safari (or the app) → Microphone/Camera → Allow, then try again.";
    if (n === "NotFoundError" || n === "OverconstrainedError") return "No microphone" + (C && C.kind === "video" ? " or camera" : "") + " was found on this device.";
    return "Couldn't start the microphone" + (C && C.kind === "video" ? " or camera" : "") + " (" + (n || "error") + ").";
  }

  // ---------- incoming call ----------
  function showRinging(r) {
    ring = r;
    const box = document.createElement("div"); box.id = "callRing"; box.className = "cl-ring";
    const who = person(r.caller_id), grp = groupConv(r.conversation_id);
    box.innerHTML = `<div class="cl-pulse">${avatarHTML(r.caller_id, 112)}</div><h2 style="margin:18px 0 4px;color:#fff">${esc(who.display_name)}</h2>
      <p style="margin:0;color:#ddd">${r.kind === "video" ? "🎥 Video call" : "📞 Voice call"}${grp ? " · " + esc(convTitle(r.conversation_id)) : ""}</p>
      <div class="cl-row" style="margin-top:56px;gap:64px"><span class="cl-col"><button class="cl-btn red" data-cring="no" aria-label="Decline">✕</button>Decline</span><span class="cl-col"><button class="cl-btn green" data-cring="yes" aria-label="Accept">${r.kind === "video" ? "🎥" : "📞"}</button>Accept</span></div>`;
    box.onclick = e => { const b = e.target.closest("[data-cring]"); if (!b) return;
      if (b.dataset.cring === "yes") return join(r);
      dismissed[r.id] = 1; stopRinging();
      if (!grp) sb().from("calls").update({status:"declined", ended_at:new Date().toISOString()}).eq("id", r.id).then(() => {}); };
    document.body.appendChild(box);
    startTone();
    setTimeout(() => { if (ring && ring.id === r.id) { dismissed[r.id] = 1; stopRinging(); } }, Math.max(1000, RING_MS - (Date.now() - new Date(r.created_at).getTime())));
  }
  function stopRinging() { ring = null; const b = document.getElementById("callRing"); if (b) b.remove(); stopTone(); }
  function startTone() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); const g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination);
      [440, 480].forEach(f => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); });
      let on = false; const iv = setInterval(() => { on = !on; g.gain.setTargetAtTime(on ? .06 : 0, ac.currentTime, .02); }, 1000);
      tone = {ac, iv}; if (navigator.vibrate) navigator.vibrate([400, 600, 400, 600, 400]);
    } catch(e) {}
  }
  function stopTone() { if (tone) { clearInterval(tone.iv); try { tone.ac.close(); } catch(e) {} tone = null; } if (navigator.vibrate) try { navigator.vibrate(0); } catch(e) {} }

  // ---------- call screen ----------
  function avatarHTML(id, size) {
    const p = person(id), img = p.avatar_url && window.__mediaUrlNow ? window.__mediaUrlNow(p.avatar_url) : "";
    return img ? `<img src="${esc(img)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover">`
      : `<span style="width:${size}px;height:${size}px;border-radius:50%;display:grid;place-items:center;background:#b8102a;color:#fff;font-weight:800;font-size:${Math.round(size * .42)}px">${esc((p.display_name || "?")[0].toUpperCase())}</span>`;
  }
  function buildUI() {
    if (ui) ui.remove();
    ui = document.createElement("div"); ui.className = "cl-wrap"; ui.id = "callUI";
    ui.innerHTML = `<div class="cl-top"><b id="cl_title">${esc(convTitle(C.conv))}</b><span id="cl_status"></span></div>
      <div class="cl-stage" id="cl_stage"></div>
      ${C.kind === "video" ? `<video id="cl_self" class="cl-self" autoplay playsinline muted></video>` : ""}
      <div class="cl-row cl-bar">
        <button class="cl-btn" data-cact="mic" aria-label="Mute">🎙️</button>
        ${C.kind === "video" ? `<button class="cl-btn" data-cact="cam" aria-label="Camera on or off">📷</button><button class="cl-btn" data-cact="flip" aria-label="Switch camera">🔄</button>` : ""}
        <button class="cl-btn red" data-cact="end" aria-label="End call">✕</button>
      </div>
      <p class="cl-lock">🔒 Encrypted between your devices</p>`;
    ui.onclick = e => { const b = e.target.closest("[data-cact],[data-cplay]"); if (!b) return;
      if (b.dataset.cplay) { ui.querySelectorAll("video,audio").forEach(v => v.play().catch(() => {})); b.remove(); return; }
      act(b.dataset.cact, b); };
    document.body.appendChild(ui);
    clearInterval(tick); tick = setInterval(() => { setStatus(); prune(); }, 1000);
    layout();
  }
  function show() { if (ui) ui.style.display = ""; }
  function showSelf() { const v = ui && ui.querySelector("#cl_self"); if (v && C.local) { v.srcObject = C.local; v.classList.toggle("mirror", C.facing === "user"); v.play().catch(() => {}); } }
  function setStatus(text) {
    const el = ui && ui.querySelector("#cl_status"); if (!el || !C) return;
    if (text) { C.statusText = text; }
    const lost = [...C.peers.values()].some(p => p.lostAt);
    el.textContent = C.everLive ? (lost ? "Reconnecting…" : mmss((Date.now() - C.t0) / 1000) + (C.peers.size > 1 ? " · " + (C.peers.size + 1) + " people" : "")) : (C.peers.size ? "Connecting…" : (C.statusText || ""));
  }
  function prune() { if (!C) return; C.peers.forEach(p => { if (p.lostAt && Date.now() - p.lostAt > 20000) drop(p.id); }); if (C && C.everLive && !C.peers.size) finish("ended"); }
  function tile(p) {
    if (!ui || !C) return;
    const stage = ui.querySelector("#cl_stage");
    let t = stage.querySelector(`[data-tile="${CSS.escape(p.id)}"]`);
    if (!t) {
      t = document.createElement("div"); t.className = "cl-tile"; t.dataset.tile = p.id;
      t.innerHTML = `<video autoplay playsinline></video><div class="cl-av">${avatarHTML(p.id, C.kind === "video" ? 84 : 120)}</div><span class="cl-name">${esc(person(p.id).display_name)}<i></i></span>`;
      stage.appendChild(t);
    }
    const v = t.querySelector("video");
    if (p.stream && v.srcObject !== p.stream) { v.srcObject = p.stream; v.play().catch(() => { if (!ui.querySelector("[data-cplay]")) ui.insertAdjacentHTML("beforeend", `<button class="btn cl-tap" data-cplay="1">🔊 Tap to hear</button>`); }); }
    const hasVideo = C.kind === "video" && p.cam && p.stream && p.stream.getVideoTracks().length;
    t.classList.toggle("novid", !hasVideo);
    t.querySelector("i").textContent = p.mic ? "" : " 🔇";
    layout();
  }
  function layout() {
    const st = ui && ui.querySelector("#cl_stage"); if (!st || !C) return;
    const n = st.querySelectorAll(".cl-tile").length, w = st.querySelector(".cl-wait");
    if (!n && !w) { const other = groupConv(C.conv) ? me() : (((SO().members || []).find(m => m.conversation_id === C.conv && m.user_id !== me()) || {}).user_id || me()); st.insertAdjacentHTML("afterbegin", `<div class="cl-wait">${avatarHTML(other, 120)}</div>`); }
    if (n && w) w.remove();
    st.dataset.n = String(Math.min(Math.max(n, 1), 4)); st.classList.toggle("many", n > 4);
  }
  async function act(a, b) {
    if (!C) return;
    if (a === "end") return hangup();
    if (a === "mic") { C.mic = !C.mic; C.local.getAudioTracks().forEach(t => t.enabled = C.mic); b.classList.toggle("off", !C.mic); b.textContent = C.mic ? "🎙️" : "🔇"; send({t:"media", cam:C.cam, mic:C.mic}); }
    if (a === "cam") { C.cam = !C.cam; C.local.getVideoTracks().forEach(t => t.enabled = C.cam); b.classList.toggle("off", !C.cam); send({t:"media", cam:C.cam, mic:C.mic}); const s = ui.querySelector("#cl_self"); if (s) s.style.visibility = C.cam ? "" : "hidden"; }
    if (a === "flip") {
      try {
        const facing = C.facing === "user" ? "environment" : "user";
        const s = await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:facing}, width:{ideal:640}, height:{ideal:480}}});
        const nt = s.getVideoTracks()[0], old = C.local.getVideoTracks()[0];
        C.peers.forEach(p => { const snd = p.pc.getSenders().find(x => x.track && x.track.kind === "video"); if (snd) snd.replaceTrack(nt); });
        if (old) { C.local.removeTrack(old); old.stop(); } nt.enabled = C.cam; C.local.addTrack(nt); C.facing = facing; showSelf();
      } catch(e) { b.disabled = true; b.style.opacity = .4; }
    }
  }

  // ---------- bits other screens use ----------
  function banner(conv) {
    const r = ongoing(conv); if (!r || (C && C.id === r.id)) return "";
    return `<button class="cl-banner" data-cjoin="${esc(r.id)}">${r.kind === "video" ? "🎥" : "📞"} ${r.status === "ringing" ? "Call starting" : "Call in progress"} · <b>Join</b></button>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-cjoin]"); if (!b) return; const r = rows.find(x => x.id === b.dataset.cjoin); if (r) join(r); });

  const css = document.createElement("style");
  css.textContent = `.cl-wrap{position:fixed;inset:0;z-index:95;background:#0d0c0b;color:#fff;display:flex;flex-direction:column;padding:max(14px,env(safe-area-inset-top)) 12px max(16px,env(safe-area-inset-bottom))}
.cl-top{text-align:center;display:grid;gap:2px;padding:6px 0 10px}.cl-top b{font-size:19px}.cl-top span{color:#cfc8bf;font-size:14px;min-height:18px}
.cl-stage{flex:1;display:grid;gap:8px;min-height:0;grid-template-columns:1fr;grid-auto-rows:1fr}
.cl-stage[data-n="2"]{grid-template-rows:1fr 1fr}.cl-stage[data-n="3"],.cl-stage[data-n="4"],.cl-stage.many{grid-template-columns:1fr 1fr}
.cl-tile{position:relative;border-radius:18px;overflow:hidden;background:#1f1c1a;min-height:0}
.cl-tile video{width:100%;height:100%;object-fit:cover;display:block}
.cl-tile.novid video{position:absolute;width:1px;height:1px;opacity:0}
.cl-av{display:none}.cl-tile.novid .cl-av{display:grid;place-items:center;position:absolute;inset:0}
.cl-name{position:absolute;left:10px;bottom:8px;background:rgba(0,0,0,.5);padding:3px 9px;border-radius:10px;font-size:13px;font-weight:700}
.cl-wait{display:grid;place-items:center;animation:clp 1.6s ease-in-out infinite}
.cl-self{position:absolute;right:16px;top:calc(max(14px,env(safe-area-inset-top)) + 64px);width:96px;height:132px;object-fit:cover;border-radius:14px;border:2px solid rgba(255,255,255,.7);background:#222;z-index:2}
.cl-self.mirror{transform:scaleX(-1)}
.cl-row{display:flex;justify-content:center;align-items:center;gap:22px}.cl-bar{padding-top:14px}
.cl-btn{width:62px;height:62px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:26px;display:grid;place-items:center;cursor:pointer}
.cl-btn.off{background:#fff;color:#000}.cl-btn.red{background:#e0243b}.cl-btn.green{background:#1fae5b}
.cl-col{display:grid;justify-items:center;gap:8px;color:#ddd;font-size:14px}
.cl-lock{text-align:center;color:#9d958c;font-size:12px;margin:10px 0 0}
.cl-tap{position:absolute;left:50%;top:45%;transform:translateX(-50%);z-index:3}
.cl-ring{position:fixed;inset:0;z-index:96;background:linear-gradient(160deg,#2b0a10,#0d0c0b 60%,#06281c);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px}
.cl-pulse{border-radius:50%;animation:clp 1.6s ease-in-out infinite}
@keyframes clp{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.25)}50%{box-shadow:0 0 0 22px rgba(255,255,255,0)}}
.cl-banner{display:block;width:100%;margin:8px 0;padding:11px 14px;border:0;border-radius:14px;background:var(--green);color:#fff;font:600 15px Inter,sans-serif;cursor:pointer;text-align:left}`;
  document.head.appendChild(css);

  return {init, start, join, banner, ongoing, hangup, active:() => !!C, _state:() => C, _rows:() => rows};
})();
