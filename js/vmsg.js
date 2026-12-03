// Practice videos between a priest and their own student (Wereb, Aquaquam, posture, hand movements).
// The student records a short video in the app (or picks one under 50 MB) and sends it in their one-to-one chat.
// The priest watches it slowed down, frame by frame, mirrored or looped, and replies with a comment tied to a moment.
// Who may send is enforced by the database (update-19: one-to-one chats where one teaches the other).
// Files go in the private bucket; only the two people in the chat can read them. Nothing is analysed automatically.
var VMSG = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const mmss = t => { t = Math.max(0, t || 0); return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0"); };
  const mmssd = t => mmss(t) + "." + Math.floor((t || 0) * 10) % 10;
  const MAX = 90, LIMIT = 50 * 1048576, FPS = 30;
  const MIMES = ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  const extOf = type => /mp4/.test(type) ? "mp4" : /quicktime/.test(type) ? "mov" : "webm";
  const sizeMB = b => (b / 1048576).toFixed(1) + " MB";
  const ovl = (id, label) => { let el = document.getElementById(id); if (el) el.remove(); el = document.createElement("div"); el.id = id; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", label);
    el.style.cssText = "position:fixed;inset:0;z-index:90;background:#000;color:#fff;overflow:auto;display:flex;flex-direction:column"; document.body.appendChild(el); return el; };
  const BTN = "min-height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;font:inherit;font-weight:600;cursor:pointer";
  const BTNP = "min-height:44px;padding:0 18px;border-radius:22px;border:0;background:#e0243b;color:#fff;font:inherit;font-weight:700;cursor:pointer";

  // ---------------- recorder ----------------
  let R = null; // {el, stream, face, rec, chunks, t0, timer, blob, dur, err, onSend, busy}
  function record(onSend) {
    R = {el:ovl("vmRec", "Record a practice video"), face:"user", onSend, chunks:[], blob:null, err:"", busy:""};
    R.el.addEventListener("click", recClick); R.el.addEventListener("change", recFile);
    startCam();
  }
  async function startCam() {
    stopCam();
    try {
      R.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:R.face, width:{ideal:640}, height:{ideal:480}, frameRate:{ideal:FPS, max:FPS}}, audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}});
      R.err = "";
    } catch(e) { R.err = "The camera didn't start (" + ((e && (e.name || e.message)) || "error") + "). Allow the camera and microphone, or choose a video you already have."; }
    recDraw();
  }
  function stopCam() { if (R && R.stream) { R.stream.getTracks().forEach(t => t.stop()); R.stream = null; } }
  function recClose() { if (!R) return; clearInterval(R.timer); try { if (R.rec && R.rec.state !== "inactive") R.rec.stop(); } catch(e) {} stopCam(); if (R.url) URL.revokeObjectURL(R.url); R.el.remove(); R = null; }
  function recDraw() {
    if (!R) return; const on = R.rec && R.rec.state === "recording", have = !!R.blob;
    let h = `<div style="display:flex;align-items:center;gap:8px;padding:12px 16px"><button data-vm="close" style="${BTN}">Cancel</button><b style="flex:1;text-align:center">Practice video</b><span style="width:72px"></span></div>`;
    h += `<div style="flex:1;display:grid;place-items:center;min-height:0;padding:0 12px">`;
    if (have) h += `<video id="vm_prev" src="${R.url}" playsinline controls style="max-width:100%;max-height:62vh;border-radius:12px;background:#111"></video>`;
    else if (R.stream) h += `<video id="vm_cam" autoplay muted playsinline style="max-width:100%;max-height:62vh;border-radius:12px;background:#111;${R.face === "user" ? "transform:scaleX(-1)" : ""}"></video>`;
    else h += `<p style="max-width:420px;text-align:center;opacity:.85">${esc(R.err || "Starting the camera…")}</p>`;
    h += `</div><div style="padding:12px 16px calc(env(safe-area-inset-bottom,0px) + 16px);display:grid;gap:10px;max-width:560px;width:100%;margin:0 auto">`;
    if (R.busy) h += `<p role="status" style="margin:0;text-align:center">${esc(R.busy)}</p>`;
    if (R.msg) h += `<p role="alert" style="margin:0;text-align:center;color:#ffb3bd">${esc(R.msg)}</p>`;
    if (have) h += `<p style="margin:0;text-align:center;opacity:.85">${mmss(R.dur)} · ${sizeMB(R.blob.size)}</p><div style="display:flex;gap:10px;justify-content:center"><button data-vm="retake" style="${BTN}" ${R.busy ? "disabled" : ""}>Retake</button><button data-vm="send" style="${BTNP}" ${R.busy ? "disabled" : ""}>Send to your priest</button></div>`;
    else {
      if (on) h += `<p style="margin:0;text-align:center"><span class="ig-dot"></span> <b id="vm_t">0:00</b> <span style="opacity:.7">of ${mmss(MAX)}</span></p>`;
      h += `<div style="display:flex;gap:10px;justify-content:center;align-items:center">
        ${R.stream && !on ? `<button data-vm="flip" style="${BTN}" aria-label="Switch camera">⟲ Flip</button>` : ""}
        ${R.stream ? `<button data-vm="${on ? "stop" : "start"}" aria-label="${on ? "Stop recording" : "Start recording"}" style="width:72px;height:72px;border-radius:50%;border:4px solid #fff;background:${on ? "#fff" : "#e0243b"};cursor:pointer"><span style="display:block;margin:auto;width:${on ? 24 : 0}px;height:${on ? 24 : 0}px;background:#e0243b;border-radius:4px"></span></button>` : ""}
        ${!on ? `<label style="${BTN};display:inline-flex;align-items:center">Choose a video<input type="file" accept="video/*" class="vh" data-vmfile="1"></label>` : ""}</div>
        ${!on ? `<p style="margin:0;text-align:center;opacity:.7;font-size:14px">Up to ${MAX} seconds. Stand back so your whole body or the movement is in view. Only your priest can see it.</p>` : ""}`;
    }
    h += `</div>`;
    R.el.innerHTML = h;
    const cam = document.getElementById("vm_cam"); if (cam && R.stream) { cam.srcObject = R.stream; cam.play().catch(() => {}); }
  }
  function recStart() {
    const mime = MIMES.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || "";
    try { R.rec = new MediaRecorder(R.stream, Object.assign({videoBitsPerSecond:900000, audioBitsPerSecond:64000}, mime ? {mimeType:mime} : {})); }
    catch(e) { R.msg = "This browser can't record video (" + (e.message || e.name) + "). Choose a video instead."; return recDraw(); }
    R.chunks = []; R.msg = "";
    R.rec.ondataavailable = e => { if (e.data && e.data.size) R.chunks.push(e.data); };
    R.rec.onstop = () => { clearInterval(R.timer); const type = (R.rec.mimeType || mime || "video/webm").split(";")[0]; R.blob = new Blob(R.chunks, {type}); R.dur = (Date.now() - R.t0) / 1000; R.url = URL.createObjectURL(R.blob); stopCam(); recDraw(); };
    R.rec.start(1000); R.t0 = Date.now();
    R.timer = setInterval(() => { const s = (Date.now() - R.t0) / 1000, el = document.getElementById("vm_t"); if (el) el.textContent = mmss(s); if (s >= MAX) recStop(); }, 250);
    recDraw();
  }
  function recStop() { try { if (R.rec && R.rec.state !== "inactive") R.rec.stop(); } catch(e) {} }
  function recFile(e) {
    const t = e.target; if (!t.dataset || !t.dataset.vmfile || !t.files[0]) return; const f = t.files[0];
    if (!/^video\//.test(f.type)) { R.msg = "That file isn't a video."; return recDraw(); }
    if (f.size > LIMIT) { R.msg = `This video is ${sizeMB(f.size)}; the limit is 50 MB. Record it here instead (about 7 MB a minute), or trim it on your phone first.`; return recDraw(); }
    stopCam(); R.blob = f; R.url = URL.createObjectURL(f); R.dur = 0; R.msg = "";
    const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => { R.dur = isFinite(v.duration) ? v.duration : 0; recDraw(); }; v.src = R.url;
    recDraw();
  }
  async function recClick(e) {
    const b = e.target.closest("[data-vm]"); if (!b || !R) return; const a = b.dataset.vm;
    if (a === "close") return recClose();
    if (a === "flip") { R.face = R.face === "user" ? "environment" : "user"; return startCam(); }
    if (a === "start") return recStart();
    if (a === "stop") return recStop();
    if (a === "retake") { if (R.url) URL.revokeObjectURL(R.url); R.blob = null; R.url = ""; R.msg = ""; return startCam(); }
    if (a === "send" && R.blob) {
      if (R.blob.size > LIMIT) { R.msg = "This video is over 50 MB. Record a shorter one."; return recDraw(); }
      R.busy = `Sending ${sizeMB(R.blob.size)}… keep the app open.`; R.msg = ""; recDraw();
      const v = document.getElementById("vm_prev"), meta = {w:v ? v.videoWidth : 0, h:v ? v.videoHeight : 0, size:R.blob.size};
      try { await R.onSend(R.blob, Math.round(R.dur || (v && isFinite(v.duration) ? v.duration : 0)), meta, extOf(R.blob.type)); recClose(); }
      catch(err) { R.busy = ""; R.msg = "Not sent: " + ((err && err.message) || "error") + (/row-level|policy/i.test((err && err.message) || "") ? " Videos can be sent only between a priest and their own student, after update 19 is run." : ""); recDraw(); }
    }
  }

  // ---------------- viewer ----------------
  let V = null; // {el, video, a, b, rate, mirror, comment, onComment}
  async function view(o) {
    V = Object.assign({rate:1, mirror:!!o.mirror, a:null, b:null, note:""}, o);
    V.el = ovl("vmView", "Practice video");
    V.el.addEventListener("click", viewClick); V.el.addEventListener("input", viewInput);
    V.el.innerHTML = `<p style="margin:auto;opacity:.8">Loading the video…</p>`;
    let url; try { url = await window.__mediaUrl(o.src); } catch(e) { V.el.innerHTML = `<div style="margin:auto;text-align:center;padding:16px"><p>The video couldn't be loaded (${esc(e.message || "error")}).</p><button data-vv="close" style="${BTN}">Close</button></div>`; return; }
    if (!V) return;
    V.el.innerHTML = `<div style="display:flex;align-items:center;gap:8px;padding:12px 16px"><button data-vv="close" style="${BTN}">‹ Back</button><b style="flex:1;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.title || "Practice video")}</b><span style="width:72px"></span></div>
      <div style="flex:1;display:grid;place-items:center;min-height:0;padding:0 8px"><video id="vv_v" src="${esc(url)}" playsinline preload="auto" style="max-width:100%;max-height:52vh;border-radius:10px;background:#111"></video></div>
      <div id="vv_ctl" style="padding:10px 16px calc(env(safe-area-inset-bottom,0px) + 16px);max-width:600px;width:100%;margin:0 auto;display:grid;gap:10px"></div>`;
    V.video = document.getElementById("vv_v");
    V.video.addEventListener("loadedmetadata", () => { if (o.t) V.video.currentTime = Math.min(o.t, V.video.duration || o.t); ctl(); });
    V.video.addEventListener("timeupdate", tick); V.video.addEventListener("play", ctl); V.video.addEventListener("pause", ctl); V.video.addEventListener("ended", ctl);
    ctl();
  }
  function tick() {
    if (!V || !V.video) return; const v = V.video;
    if (V.a != null && V.b != null && v.currentTime >= V.b) v.currentTime = V.a;
    const s = document.getElementById("vv_seek"), tt = document.getElementById("vv_time");
    if (s && document.activeElement !== s) s.value = String(v.currentTime); if (tt) tt.textContent = mmssd(v.currentTime) + " / " + mmss(v.duration);
    const ca = document.getElementById("vv_cat"); if (ca) ca.textContent = mmssd(v.currentTime);
  }
  function ctl() {
    if (!V || !V.video) return; const v = V.video, d = isFinite(v.duration) ? v.duration : 0, el = document.getElementById("vv_ctl"); if (!el) return;
    v.playbackRate = V.rate; v.style.transform = V.mirror ? "scaleX(-1)" : "";
    const seg = (k, val, lab) => `<button data-vv="${k}" data-v="${val}" aria-pressed="${String(val) === String(k === "rate" ? V.rate : "")}" style="${BTN};min-height:38px;padding:0 10px;${(k === "rate" && V.rate === val) ? "background:#fff;color:#000" : ""}">${lab}</button>`;
    el.innerHTML = `<input id="vv_seek" type="range" min="0" max="${d || 0}" step="0.01" value="${v.currentTime}" aria-label="Position" style="width:100%">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center">
        <button data-vv="back" style="${BTN}" aria-label="Back 2 seconds">−2 s</button>
        <button data-vv="frame" data-v="-1" style="${BTN}" aria-label="Previous frame">◀︎|</button>
        <button data-vv="play" style="${BTNP};min-width:64px" aria-label="${v.paused ? "Play" : "Pause"}">${v.paused ? "▶" : "❚❚"}</button>
        <button data-vv="frame" data-v="1" style="${BTN}" aria-label="Next frame">|▶︎</button>
        <button data-vv="fwd" style="${BTN}" aria-label="Forward 2 seconds">+2 s</button></div>
      <p id="vv_time" style="margin:0;text-align:center;font-variant-numeric:tabular-nums;opacity:.85">${mmssd(v.currentTime)} / ${mmss(d)}</p>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap">${[0.25, 0.5, 0.75, 1].map(r => seg("rate", r, r + "×")).join("")}
        <button data-vv="mirror" aria-pressed="${V.mirror}" style="${BTN};min-height:38px;padding:0 10px;${V.mirror ? "background:#fff;color:#000" : ""}">⇋ Mirror</button></div>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;align-items:center">
        <button data-vv="seta" style="${BTN};min-height:38px">${V.a != null ? "A " + mmssd(V.a) : "Mark A"}</button>
        <button data-vv="setb" style="${BTN};min-height:38px" ${V.a == null ? "disabled" : ""}>${V.b != null ? "B " + mmssd(V.b) : "Mark B"}</button>
        ${V.a != null ? `<button data-vv="clear" style="${BTN};min-height:38px">Clear loop</button>` : ""}</div>
      ${V.a != null && V.b != null ? `<p style="margin:0;text-align:center;opacity:.75;font-size:14px">Repeating ${mmssd(V.a)}–${mmssd(V.b)}</p>` : ""}
      ${V.onComment ? `<div style="border-top:1px solid rgba(255,255,255,.2);padding-top:10px"><label style="display:block;font-weight:600;margin-bottom:6px">Comment at <span id="vv_cat">${mmssd(v.currentTime)}</span></label>
        <div style="display:flex;gap:8px"><textarea id="vv_note" rows="2" maxlength="1500" placeholder="e.g. Lift the mequamia higher here" style="flex:1;font:inherit;font-size:16px;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.35);background:#111;color:#fff">${esc(V.note)}</textarea><button data-vv="comment" style="${BTNP}">Send</button></div>
        ${V.sent ? `<p role="status" style="margin:6px 0 0;opacity:.85">${esc(V.sent)}</p>` : ""}</div>` : ""}`;
    tick();
  }
  function viewInput(e) { if (e.target.id === "vv_seek" && V && V.video) V.video.currentTime = +e.target.value; if (e.target.id === "vv_note" && V) V.note = e.target.value; }
  async function viewClick(e) {
    const b = e.target.closest("[data-vv]"); if (!b || !V) return; const a = b.dataset.vv, v = V.video;
    if (a === "close") { if (v) v.pause(); V.el.remove(); V = null; return; }
    if (!v) return;
    if (a === "play") { if (v.paused) { if (v.ended) v.currentTime = V.a || 0; v.play().catch(() => {}); } else v.pause(); return; }
    if (a === "back") v.currentTime = Math.max(0, v.currentTime - 2);
    if (a === "fwd") v.currentTime = Math.min(v.duration || 0, v.currentTime + 2);
    if (a === "frame") { v.pause(); v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + (+b.dataset.v) / FPS)); }
    if (a === "rate") V.rate = +b.dataset.v;
    if (a === "mirror") V.mirror = !V.mirror;
    if (a === "seta") { V.a = v.currentTime; if (V.b != null && V.b <= V.a) V.b = null; }
    if (a === "setb" && V.a != null) { if (v.currentTime > V.a + 0.2) { V.b = v.currentTime; v.currentTime = V.a; v.play().catch(() => {}); } }
    if (a === "clear") { V.a = V.b = null; }
    if (a === "comment" && V.onComment) {
      const text = ((document.getElementById("vv_note") || {}).value || "").trim(); if (!text) return;
      v.pause(); V.sent = "Sending…"; ctl();
      const at = Math.round(v.currentTime * 10) / 10;
      try { await V.onComment(at, text); V.note = ""; V.sent = "✓ Sent in the chat at " + mmssd(at) + "."; } catch(err) { V.sent = "Not sent: " + ((err && err.message) || "error"); }
    }
    ctl();
  }
  document.addEventListener("keydown", e => { if (!V || !V.video || /INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) return; const v = V.video;
    if (e.key === " ") { e.preventDefault(); v.paused ? v.play().catch(() => {}) : v.pause(); }
    else if (e.key === "ArrowLeft") { v.pause(); v.currentTime = Math.max(0, v.currentTime - 1 / FPS); }
    else if (e.key === "ArrowRight") { v.pause(); v.currentTime = v.currentTime + 1 / FPS; }
    else if (e.key === "Escape") { v.pause(); V.el.remove(); V = null; } });
  return {record, view, mmss, _rec:() => R, _view:() => V};
})();
