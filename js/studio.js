// Practice Studio: takes you chose to keep, stored only on this phone (IndexedDB). Play, rename, delete,
// or send one to your priest as a voice message. Nothing is uploaded unless you send it, and recordings are
// never used for anything else (no AI training, no sharing beyond the person you send it to).
var STUDIO = (function(){
  const A = () => ZEMA._api, esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const T = {list:null, send:null, msg:"", busy:""};
  function db() { return new Promise((res, rej) => { try { const r = indexedDB.open("geez-studio", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes", {keyPath:"id"}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch(e) { rej(e); } }); }
  async function tx(mode, f) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction("takes", mode), st = t.objectStore("takes"), out = f(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); }
  const all = () => tx("readonly", st => st.getAll()).then(r => (r || []).sort((a, b) => b.at - a.at)).catch(() => []);
  async function save(o) { // o: {blob, key, title, line, cat}
    const id = String(Date.now()), name = (o.title || "Take") + (o.line ? " · line " + o.line : "");
    await tx("readwrite", st => st.put({id, at:Date.now(), name, key:o.key || "", title:o.title || "", line:o.line || 0, cat:o.cat || "", est:o.est || null, blob:o.blob, type:o.blob.type || "audio/webm"}));
    T.list = null; return id;
  }
  const redraw = () => { if (A().z.sub === "studio") A().draw(); };
  const priests = () => { const S = window.SOCIAL && SOCIAL._S; if (!S || !S.uid) return []; return S.teach.filter(t => t.student_id === S.uid && t.status === "accepted").map(t => ({id:t.priest_id, name:SOCIAL.person(t.priest_id).display_name})); };
  const when = t => new Date(t).toLocaleString([], {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"});
  function view() {
    if (!T.list) { all().then(l => { T.list = l; redraw(); }); return `<p class="mute">Loading…</p>`; }
    let h = `<p class="mute">Takes you kept from Known zemas. They stay on this phone until you delete them or send one to your priest.</p>`;
    if (T.msg) h += `<div class="card" style="background:var(--ok)">${esc(T.msg)}</div>`;
    if (!T.list.length) return h + `<div class="card" style="text-align:center"><b>No takes yet</b><p class="mute" style="margin:4px 0 0">After singing a line in Known zemas, tap <b>💾 Keep this take</b>.</p></div>`;
    return h + T.list.map(x => {
      const sending = T.send && T.send.id === x.id, ps = priests();
      return `<div class="card"><div style="display:flex;gap:10px;align-items:center"><button class="btn ghost" data-st="play" data-id="${x.id}" aria-label="Play" style="min-width:48px;padding:0">${A().playing("st" + x.id) ? "■" : "▶"}</button><div style="flex:1;min-width:0"><b class="gz" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)}</b><span class="note">${when(x.at)}</span></div></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${window.WAVE ? `<button class="chip" data-st="wave" data-id="${x.id}" aria-pressed="${T.wave === x.id}">〰 Waveform</button>` : ""}<button class="chip" data-st="rename" data-id="${x.id}">Rename</button>${x.key ? `<button class="chip" data-st="open" data-id="${x.id}">${x.key.startsWith("yt:") ? "Open the video" : x.key.startsWith("les:") ? "Open the lesson" : "Open the line"}</button>` : ""}<button class="chip" data-st="send" data-id="${x.id}">Send to my priest</button><button class="chip" data-st="del" data-id="${x.id}" style="color:var(--red)">${T.confirm === x.id ? "Tap again to delete" : "Delete"}</button></div>
        ${T.wave === x.id && window.WAVE ? WAVE.html(x.id) : ""}
        ${sending ? (ps.length ? `<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px"><label class="note">To <select data-stto style="font-size:15px;padding:6px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${ps.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select></label>
          <label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="checkbox" data-stok style="width:20px;height:20px;flex:none"><span class="note" style="color:var(--ink)">I agree to send this recording of my voice to this priest. It is used only for their feedback to me, not shared further or used to train any software.</span></label>
          ${x.est ? `<label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 8px"><input type="checkbox" data-stres style="width:20px;height:20px;flex:none"><span class="note" style="color:var(--ink)">Optional: let the app's makers compare the app's estimate for this take (a number, no audio) with your priest's rating, to check whether the app's feedback is accurate.</span></label>` : ""}
          <button class="btn" data-st="dosend" data-id="${x.id}" ${T.busy ? "disabled" : ""}>${T.busy || "Send"}</button> <button class="btn ghost" data-st="cancel">Cancel</button></div>`
          : `<p class="note" style="margin:8px 0 0">You don't have a priest in the app yet. In Messages → Teaching, ask a priest to teach you, or join their class with its code.</p>`) : ""}</div>`;
    }).join("") + (T.wave ? (setTimeout(() => { const x = (T.list || []).find(y => y.id === T.wave); if (x && window.WAVE) WAVE.attach(x.id, x.blob); }, 0), "") : "");
  }
  async function click(t) {
    const d = t.dataset; if (d.st == null) return false;
    const list = T.list || [], x = list.find(y => y.id === d.id); T.msg = "";
    if (d.st !== "del") T.confirm = null;
    if (d.st === "wave" && x) { T.wave = T.wave === x.id ? null : x.id; if (window.WAVE) WAVE.stopAll(); redraw(); }
    else if (d.st === "play" && x) { if (A().playing("st" + x.id)) A().stopPlay(); else A().playSrc(URL.createObjectURL(x.blob), "st" + x.id).catch(() => {}); }
    else if (d.st === "rename" && x) { const n = window.prompt("Name this take", x.name); if (n && n.trim()) { x.name = n.trim().slice(0, 120); await tx("readwrite", st => st.put(x)); } redraw(); }
    else if (d.st === "del" && x) { if (T.confirm !== x.id) { T.confirm = x.id; return redraw(), true; } await tx("readwrite", st => st.delete(x.id)); T.confirm = null; T.list = null; redraw(); }
    else if (d.st === "open" && x && x.key.startsWith("yt:")) { const yt = x.key.slice(3), v = window.HOME && HOME.items().find(y => y.yt === yt); if (v && window.VPRACTICE) VPRACTICE.open(v); else alert("That video is no longer in the feed."); }
    else if (d.st === "open" && x && x.key.startsWith("les:")) { const id = x.key.slice(4); if (window.OFFL && OFFL.has(id)) OFFL.open(id); else if (window.SOCIAL) { const S = SOCIAL._S; S.t.lesson = id; S.t.res = null; window.__geezGo && __geezGo("teach"); } }
    else if (d.st === "open" && x) { const TT = JSON.parse(localStorage.getItem("geez-known-titles") || "{}")[x.key]; if (TT && window.ZKNOWN) { ZKNOWN.select(TT.c, TT.g, TT.i, TT.l - 1); A().z.sub = "known"; A().draw(); } }
    else if (d.st === "send" && x) { if (window.SOCIAL && !SOCIAL.ready()) SOCIAL.start(); T.send = {id:x.id}; redraw(); }
    else if (d.st === "cancel") { T.send = null; redraw(); }
    else if (d.st === "dosend" && x) {
      const ok = document.querySelector("[data-stok]"), to = document.querySelector("[data-stto]");
      if (!ok || !ok.checked) { T.msg = ""; alert("Tick the box to confirm you want to send it."); return true; }
      T.busy = "Sending…"; redraw();
      try { const f = new File([x.blob], "take." + (/mp4|m4a|aac/.test(x.type) ? "m4a" : /ogg/.test(x.type) ? "ogg" : "webm"), {type:x.type}); const mid = await SOCIAL.sendVoiceTo(to.value, f, "🎙 " + x.name); T.msg = "Sent. Their reply will appear in Messages."; T.send = null;
        const res = document.querySelector("[data-stres]");
        if (mid && x.est && res && res.checked && window.GEEZ_SB) { const {error} = await GEEZ_SB.from("take_estimates").insert({msg_id:String(mid), item_key:x.key || "", est:x.est}); if (error) T.msg += " (The estimate couldn't be shared: " + (/relation|take_estimates/.test(error.message) ? "database update 14 isn't installed" : error.message) + ".)"; } }
      catch(e) { T.msg = ""; alert("Could not send: " + ((e && e.message) || e)); }
      T.busy = ""; redraw();
    }
    return true;
  }
  if (window.WAVE) WAVE.onKeep(async (id, blob, a, b) => { const x = (T.list || []).find(y => y.id === id); if (!x) return;
    const nid = await save({blob, key:x.key, title:x.title || x.name, line:x.line, cat:x.cat}); const l = await all(), n = l.find(y => y.id === nid);
    if (n) { n.name = x.name + " · " + a.toFixed(1) + "–" + b.toFixed(1) + " s"; await tx("readwrite", st => st.put(n)); }
    T.list = null; T.wave = null; T.msg = "Kept the marked part as a new take."; redraw(); });
  return {save, view, click, all};
})();
