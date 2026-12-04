// Offline lessons: a student saves a priest's lesson (recording, words, phrases) on this phone, then listens,
// loops phrases and sings them with no internet. Takes are kept in My takes and can be sent when back online.
// Stored only on this phone (IndexedDB "geez-offline"). Nothing is shared; deleting removes it from the phone only.
var OFFL = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const mmss = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") + "." + Math.floor(t * 10) % 10;
  let list = null, cur = null, busy = "", msg = "", res = null, recOn = false;
  function db() { return new Promise((ok, no) => { try { const r = indexedDB.open("geez-offline", 1); r.onupgradeneeded = () => r.result.createObjectStore("lessons", {keyPath:"id"}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch(e) { no(e); } }); }
  async function tx(mode, f) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("lessons", mode), out = f(t.objectStore("lessons")); t.oncomplete = () => ok(out && out.result !== undefined ? out.result : out); t.onerror = () => no(t.error); }); }
  const all = () => tx("readonly", s => s.getAll()).then(r => (r || []).sort((a, b) => b.saved - a.saved)).catch(() => []);
  const refresh = async () => { list = await all(); redraw(); return list; };
  const has = id => !!(list && list.some(x => x.id === id));
  // called from the lesson screen while online
  async function save(l, priestName) {
    const url = await window.__mediaUrl(l.audio_url), blob = await (await fetch(url)).blob();
    if (!blob || blob.size < 1000) throw new Error("the recording didn't download");
    await tx("readwrite", s => s.put({id:l.id, title:l.title, body:l.body || "", priest:priestName || "", phrases:Array.isArray(l.phrases) ? l.phrases : [], exam:l.exam || null, blob, type:blob.type, size:blob.size, saved:Date.now()}));
    await refresh(); return blob.size;
  }
  async function remove(id) { await tx("readwrite", s => s.delete(id)); if (cur && cur.id === id) close(); await refresh(); }
  async function blobFor(id) { if (!list) await refresh(); const x = list.find(y => y.id === id); return x ? x.blob : null; }
  const redraw = () => { if (document.getElementById("offOv")) draw(); if (window.ZEMA && ZEMA._api && ZEMA._api.z && ZEMA._api.z.sub === "practice") ZEMA._api.draw(); };
  // ---- card in the Zema practice hub ----
  function card() {
    if (list == null) { refresh(); return ""; }
    if (!list.length) return "";
    const mb = list.reduce((a, x) => a + (x.size || 0), 0) / 1048576;
    return `<div class="card" style="border:1px solid var(--line)"><div style="display:flex;align-items:baseline;gap:8px"><h3 style="margin:0;flex:1">Saved lessons</h3><span class="note">${list.length} · ${mb.toFixed(1)} MB · work offline</span></div>
      ${list.map(x => `<button data-offopen="${esc(x.id)}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">⬇</span><span style="flex:1;min-width:0"><b>${esc(x.title)}</b><br><span class="note">${esc(x.priest || "Your priest")}${x.phrases.length ? " · " + x.phrases.length + " phrase" + (x.phrases.length > 1 ? "s" : "") : ""}</span></span><span aria-hidden="true">›</span></button>`).join("")}</div>`;
  }
  // ---- the offline lesson screen ----
  async function open(id) {
    if (!list) await refresh(); cur = list.find(x => x.id === id); if (!cur) return;
    res = null; msg = ""; busy = "";
    let el = document.getElementById("offOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "offOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Saved lesson");
    el.style.cssText = "position:fixed;inset:0;z-index:85;background:var(--bg);color:var(--ink);overflow:auto";
    document.body.appendChild(el); el.addEventListener("click", click); draw();
  }
  function close() { if (window.WAVE) WAVE.stopAll(); const el = document.getElementById("offOv"); if (el) el.remove(); cur = null; }
  const wid = () => "off" + cur.id;
  function draw() {
    const el = document.getElementById("offOv"); if (!el || !cur) return; const x = cur, X = x.exam && x.exam.mode === "independent";
    const E = window.ZEMA && ZEMA.engine;
    let h = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><button class="btn ghost" data-off="close" style="min-height:40px">‹ Back</button><span style="flex:1"></span><span class="note">${navigator.onLine === false ? "Offline" : "Saved on this phone"}</span></div>
      <h2 style="margin:0 0 2px">${esc(x.title)}</h2><p class="note" style="margin:0 0 10px">${esc(x.priest || "Your priest")} · saved ${new Date(x.saved).toLocaleDateString([], {day:"numeric", month:"short"})}</p>`;
    if (msg) h += `<div class="card" role="status">${esc(msg)}</div>`;
    if (x.body) h += `<div class="card gz" style="font-size:22px;line-height:1.5;white-space:pre-line">${esc(x.body)}</div>`;
    if (X) h += `<div class="card"><b>📝 Independent test</b><p class="note" style="margin:4px 0 0">This lesson is a test sung from memory, so the recording isn't played here. Open it online to send your try.</p></div>`;
    else {
      h += `<div class="card"><b>The priest's recording</b>${window.WAVE ? WAVE.html(wid()) : ""}</div>`;
      if (x.phrases.length) h += `<div class="card"><b>Phrases</b>${x.phrases.map((p, i) => `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:8px 0;margin-top:${i ? 0 : 6}px"><button class="btn ghost" data-offloop="${i}" style="min-height:40px;padding:0 10px" aria-label="Loop phrase ${i + 1}">🔁</button><span style="flex:1;min-width:0"><b>${i + 1}.</b> <span class="note">${mmss(p.a)}–${mmss(p.b)}</span>${p.note ? `<br>${esc(p.note)}` : ""}</span>${E ? `<button class="btn ghost" data-offsing="${i}" style="min-height:40px;padding:0 10px">${recOn === i ? "■ Stop" : "🎙 Sing"}</button>` : ""}</div>${res && res.i === i ? `<div style="padding:0 0 8px">${res.r ? E.resultHTML(res.r) : ""}${res.err ? `<p class="note" style="color:var(--red)">${esc(res.err)}</p>` : ""}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-off="me" style="min-height:40px">▶ You</button>${window.STUDIO ? `<button class="btn ghost" data-off="keep" style="min-height:40px">💾 Keep to send later</button>` : ""}</div></div>` : ""}`).join("")}</div>`;
      if (E && window.SING && window.SOCIAL && SOCIAL.singSaved && x.phrases.some(p => p.b > p.a)) h += `<div class="card"><b>🎤 Sing line by line</b><p class="note" style="margin:4px 0 8px">Hear a line, sing it back, get a score. Works without internet.${navigator.onLine === false ? " Scores stay on this phone." : ""}</p><button class="btn" data-off="lines" style="min-height:44px">▶ Start</button></div>`;
      if (E) h += `<div class="card"><b>Sing the whole lesson</b><p class="note" style="margin:4px 0 8px">Practice only. To send a try to your priest, open the lesson when you're online.</p><button class="btn" data-offsing="all" style="min-height:44px">${recOn === "all" ? "■ Stop" : "🎙 Record and compare"}</button>${res && res.i === "all" ? `<div style="margin-top:8px">${res.r ? E.resultHTML(res.r) : ""}${res.err ? `<p class="note" style="color:var(--red)">${esc(res.err)}</p>` : ""}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-off="me" style="min-height:40px">▶ You</button>${window.STUDIO ? `<button class="btn ghost" data-off="keep" style="min-height:40px">💾 Keep to send later</button>` : ""}</div></div>` : ""}</div>`;
    }
    if (busy) h += `<p class="note" role="status">${esc(busy)}</p>`;
    h += `<button class="btn ghost wide" data-off="del" style="color:var(--red);margin-top:6px">${cur.confirm ? "Tap again to remove it from this phone" : "Remove from this phone"}</button>`;
    el.innerHTML = `<div style="max-width:600px;margin:0 auto;padding:16px 16px 40px">${h}</div>`;
    if (!X && window.WAVE) WAVE.attach(wid(), x.blob);
  }
  async function sing(which) {
    const E = ZEMA.engine, x = cur; if (recOn !== false) { E.stopRecording(); return; }
    const p = which === "all" ? null : x.phrases[+which], ref = p && window.WAVE && WAVE.ready(wid()) ? WAVE._wavOf(WAVE._state[wid()].buf, p.a, p.b) : x.blob;
    const secs = p ? Math.min(60, (p.b - p.a) * 1.6 + 3) : 600;
    if (window.WAVE) WAVE.stopAll(); recOn = which === "all" ? "all" : +which; res = null; draw();
    try { const f = await E.recordFile(secs); recOn = false; busy = "Comparing with the priest…"; res = {i:which === "all" ? "all" : +which, file:f}; draw();
      try { res.r = await E.compareFiles(ref, f, p ? "" : x.body); } catch(err) { res.err = (err && err.message) || "Couldn't compare this take."; }
    } catch(err) { recOn = false; msg = "The microphone didn't start (" + ((err && (err.name || err.message)) || "error") + ")."; }
    busy = ""; draw();
  }
  // the Sing screen (js/singalong.js) on the copy saved on this phone; returns true if it opened
  async function singLines(id, line) {
    if (!list) await refresh(); const x = list.find(y => y.id === id); if (!x || !window.SOCIAL || !SOCIAL.singSaved) return false;
    if (window.WAVE) WAVE.stopAll();
    const say = (m, bad) => { if (cur && cur.id === id) { if (bad) msg = m; else busy = m; draw(); } };
    return SOCIAL.singSaved({id:x.id, title:x.title, body:x.body, phrases:x.phrases, priest_id:null}, line, {blob:x.blob, who:x.priest || "Your priest", say});
  }
  async function click(e) {
    const t = e.target.closest("[data-off],[data-offloop],[data-offsing]"); if (!t || !cur) return; const d = t.dataset;
    if (d.off !== "del") cur.confirm = false;
    if (d.off === "close") return close();
    if (d.offloop != null) { const p = cur.phrases[+d.offloop]; if (window.WAVE && WAVE.ready(wid())) WAVE.playPart(wid(), p.a, p.b, true); return; }
    if (d.offsing != null) return sing(d.offsing);
    if (d.off === "lines") return singLines(cur.id);
    if (d.off === "me" && res && res.file) return new Audio(URL.createObjectURL(res.file)).play().catch(() => {});
    if (d.off === "keep" && res && res.file && window.STUDIO) { try { await STUDIO.save({blob:res.file, key:"les:" + cur.id, title:cur.title, line:typeof res.i === "number" ? res.i + 1 : 0, cat:"lesson", est:res.r && res.r.overall != null ? {overall:Math.round(res.r.overall), v:1} : null}); msg = "Kept in My takes (Zema → My takes). Send it to your priest from there when you're online."; } catch(err) { msg = "Couldn't keep it: " + ((err && err.message) || err); } return draw(); }
    if (d.off === "del") { if (!cur.confirm) { cur.confirm = true; return draw(); } return remove(cur.id); }
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-offopen]"); if (t) open(t.dataset.offopen); });
  window.addEventListener("online", () => { if (document.getElementById("offOv")) draw(); });
  window.addEventListener("offline", () => { if (document.getElementById("offOv")) draw(); });
  return {save, remove, has, card, open, blobFor, refresh, singLines, list:() => list || []};
})();
