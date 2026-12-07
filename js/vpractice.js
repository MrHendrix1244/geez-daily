// Learn & Practise for a feed video: the bridge from watching to practising.
// Works with any YouTube chant video through YouTube's own embedded player (nothing is downloaded or rehosted):
// slow it down (YouTube keeps the pitch), loop a part (A–B), save parts as phrases, take notes, and record
// yourself singing along (with headphones) or alone after hearing the part. Takes go to My takes, from where you can
// send one to your priest.
// Automatic pitch feedback is not possible on a YouTube video (the app cannot read its sound). When a priest or the
// admin has linked the video to a lesson recording in Known zemas, a button opens that lesson, which has it.
var VPRACTICE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KEY = "geez-vp";
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch(e) { return {}; } };
  const keep = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
  const fmt = t => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1); };
  let V = null; // {v, el, player, ready, a, b, loop, rate, rec, take, link, msg, timer}

  function rec() { const o = all(); return o[V.v.yt] || {title:V.v.title || "", cat:V.v.cat || "", ch:window.HOME ? HOME.creatorOf(V.v) : "", phrases:[], notes:"", n:0}; }
  function put(f) { const o = all(), r = o[V.v.yt] || rec(); f(r); r.at = Date.now(); o[V.v.yt] = r; const ks = Object.keys(o); if (ks.length > 300) ks.sort((a, b) => (o[a].at || 0) - (o[b].at || 0)).slice(0, ks.length - 300).forEach(k => delete o[k]); keep(o); }
  const isEditor = () => { const a = window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {}; return a.admin || (window.SOCIAL && SOCIAL.isPriest && SOCIAL.isPriest()); };

  function loadYT() {
    if (window.YT && YT.Player) return Promise.resolve(true);
    return new Promise(res => { const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch(e) {} res(true); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) { const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; sc.onerror = () => res(false); document.head.appendChild(sc); }
      setTimeout(() => res(!!(window.YT && YT.Player)), 12000); });
  }
  const now = () => { try { return V.player.getCurrentTime() || 0; } catch(e) { return 0; } };
  const dur = () => { try { return V.player.getDuration() || 0; } catch(e) { return 0; } };

  function open(v) {
    if (!v || !v.yt) return;
    close(); if (window.HOME) HOME.pause();
    V = {v, a:null, b:null, loop:false, rate:1, ready:false, msg:"", link:undefined};
    const el = V.el = document.createElement("div"); el.id = "vpOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Learn and practise");
    el.style.cssText = "position:fixed;inset:0;z-index:85;background:var(--bg);color:var(--ink);overflow:auto;-webkit-overflow-scrolling:touch";
    el.innerHTML = `<div style="position:sticky;top:0;z-index:2;background:var(--bg);display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;border-bottom:1px solid var(--line)"><button data-vp="close" aria-label="Back" style="border:0;background:none;color:var(--ink);font-size:28px;min-width:44px;min-height:44px;cursor:pointer">‹</button><b style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Learn &amp; Practise</b></div>
      <div style="max-width:720px;margin:0 auto;padding:12px 14px calc(40px + env(safe-area-inset-bottom))">
        <div style="position:relative;width:100%;${v.vertical ? "aspect-ratio:9/16;max-height:62vh" : "aspect-ratio:16/9"};background:#000;border-radius:14px;overflow:hidden;margin:0 auto"><div id="vpPlayer" style="width:100%;height:100%"></div></div>
        <div id="vpBody"></div></div>`;
    document.body.appendChild(el);
    el.addEventListener("click", click); el.addEventListener("input", input);
    put(r => { r.n = (r.n || 0) + 1; });
    draw();
    loadYT().then(ok => {
      if (!V || V.v !== v) return;
      if (!ok) { V.msg = "Couldn't load YouTube's player. Check your connection."; return draw(); }
      V.player = new YT.Player("vpPlayer", {host:"https://www.youtube-nocookie.com", videoId:v.yt, width:"100%", height:"100%",
        playerVars:{playsinline:1, controls:1, rel:0, modestbranding:1, iv_load_policy:3},
        events:{onReady:() => { V.ready = true; draw(); }, onError:() => { V.msg = "This video can't be played here (the owner may not allow embedding)."; draw(); }}});
      V.timer = setInterval(tick, 100);
    });
    lookupLink(); lookupWords();
  }
  function close() { if (!V) return; clearInterval(V.timer); stopRec(true); try { V.player && V.player.destroy(); } catch(e) {} V.el.remove(); V = null; if (window.HOME) HOME.resume(); }

  function tick() { // A–B loop and the clock
    if (!V || !V.ready) return;
    const t = now();
    if (V.loop && V.a != null && V.b != null && V.b > V.a && t >= V.b) { try { V.player.seekTo(V.a, true); } catch(e) {} if (V.after) { const f = V.after; V.after = null; f(); } }
    const c = V.el.querySelector("#vpClock"); if (c) c.textContent = fmt(t) + (dur() ? " / " + fmt(dur()) : "");
    const SW = V.wed ? null : shown(); if (SW) { const i = curLine(SW.lines, t); if (i !== V.wline) { V.wline = i; const box = V.el.querySelector("#vpWords"); if (box) [...box.children].forEach((b, k) => { b.style.background = k === i ? "color-mix(in srgb,var(--gold) 22%,transparent)" : "transparent"; if (k === i && b.scrollIntoView) b.scrollIntoView({block:"nearest"}); }); } }
  }

  // ---------- the words, line by line, timed to the video (zema_texts with item_key "yt:<id>", update-12) ----------
  // Priests type the words and tap as each line starts; only a verified priest or the admin can publish.
  // The app never fills in words itself.
  const canPublish = () => { const a = window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {}, me = window.SOCIAL && SOCIAL.me && SOCIAL.me(); return !!(a.admin || (me && me.role === "priest" && me.verified)); };
  async function lookupWords() {
    if (!window.GEEZ_SB) { V.words = null; return; }
    try { const k = "yt:" + V.v.yt, {data, error} = await GEEZ_SB.from("zema_texts").select("*").eq("item_key", k).maybeSingle(); if (error) throw error;
      let who = ""; if (data && data.status === "published") { const r = await GEEZ_SB.rpc("zema_text_reviewer", {k}); who = r.data || ""; }
      if (V) { V.words = data || null; V.wordsWho = who; draw(); } }
    catch(e) { if (V) { V.words = null; draw(); } }
  }
  // Words a person added for themselves (any signed-in or not): saved on this phone and synced with their account, shown only to them.
  const MW = "geez-mez-words";
  const myWords = () => { try { return (JSON.parse(localStorage.getItem(MW) || "{}"))["yt:" + V.v.yt] || null; } catch(e) { return null; } };
  function saveMine(lines, source) { let o = {}; try { o = JSON.parse(localStorage.getItem(MW) || "{}"); } catch(e) {} o["yt:" + V.v.yt] = {lines, source, title:(V.v.title || "").slice(0, 200), at:Date.now()}; try { localStorage.setItem(MW, JSON.stringify(o)); } catch(e) {} if (window.SYNC) SYNC.soon(); }
  // what to show: reviewed words for everyone, else this person's own words, else (for editors) the draft
  function shown() {
    const W = V.words, M = myWords();
    if (W && W.lines && W.lines.length && W.status === "published") return W;
    if (M && M.lines && M.lines.length) return {lines:M.lines, source:M.source || "", mine:true};
    if (W && W.lines && W.lines.length && isEditor()) return W;
    return null;
  }
  const curLine = (L, t) => L.some(l => l.t0 == null) ? -1 : L.findIndex((l, i) => t >= l.t0 - 0.05 && t < (l.t1 || (L[i + 1] ? L[i + 1].t0 : 1e9)));
  function wordsCard() {
    const W = shown(), E = V.wed;
    if (E) return wordsEditor();
    const ed = isEditor() && window.GEEZ_SB;
    if (!W) return `<div class="card"><b>Words</b><p class="note" style="margin:4px 0 8px">No words for this video yet.${V.v.lyr ? " This video shows them on screen while it sings." : ""} You can type or paste them here, line by line, then tap along as each line starts so the line being sung lights up. Your words are saved on this phone and your account, and shown only to you.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-vp="wmine" style="min-height:44px">✎ Add the words for me</button>${ed ? `<button class="btn ghost" data-vp="wedit" style="min-height:44px">✎ Add for everyone</button>` : ""}</div>${ed ? `<p class="note" style="margin:8px 0 0">For everyone: only with the writer's or channel's permission. Say who gave it in the source.</p>` : ""}</div>`;
    const timed = !W.lines.some(l => l.t0 == null);
    return `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><b style="flex:1">Words</b><span class="note">${W.mine ? "Your words · only you see them" : W.status === "published" ? "✓ Reviewed by " + esc(V.wordsWho || "a priest") : "Draft, not yet reviewed"}</span></div>
      <p class="note" style="margin:2px 0 6px">${timed ? "The line being sung is highlighted. Tap a line to loop it." : "Not timed yet: tap Edit, then tap along while it plays, so the line being sung lights up."}</p>
      <div id="vpWords" style="display:grid;gap:2px">${W.lines.map((l, i) => `<button data-vpline="${i}" style="text-align:left;border:0;border-radius:10px;padding:6px 8px;cursor:pointer;color:var(--ink);background:transparent;font:inherit"><span class="gz" style="font-size:19px">${esc(l.g)}</span>${l.en ? `<br><span class="note">${esc(l.en)}</span>` : ""}</button>`).join("")}</div>
      ${W.source ? `<p class="note" style="margin:6px 0 0">Source: ${esc(W.source)}</p>` : ""}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${W.mine ? `<button class="btn ghost" data-vp="wmine" style="min-height:40px">✎ Edit my words</button>` : `<button class="btn ghost" data-vp="wmine" style="min-height:40px">✎ My own copy</button>`}${!W.mine && isEditor() && (W.status !== "published" || canPublish()) ? `<button class="btn ghost" data-vp="wedit" style="min-height:40px">✎ Edit for everyone</button>` : ""}${W.mine && ed ? `<button class="btn ghost" data-vp="wedit" style="min-height:40px">Share for everyone…</button>` : ""}</div></div>`;
  }
  function wordsEditor() {
    const E = V.wed, ta = "width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:6px";
    if (E.step === 1) return `<div class="card"><b>Words: 1. Type them</b><p class="note" style="margin:4px 0 0">One sung line per row, exactly as sung. Add an English line after a | if you like: <span class="gz">ሃሌ ሉያ</span> | Hallelujah.</p>
      <textarea data-vpwtext rows="8" class="gz" style="${ta};font-size:18px" placeholder="One line per row">${esc(E.text)}</textarea>
      <input data-vpwsrc maxlength="500" value="${esc(E.source)}" placeholder="${E.mine ? "Where the words come from (optional)" : "Where the words come from, and who gave permission"}" style="${ta}">
      ${E.msg ? `<p class="note" style="color:var(--red)">${esc(E.msg)}</p>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-vp="wnext" style="min-height:44px">Next: time the lines</button>${E.mine ? `<button class="btn ghost" data-vp="wsavemine" style="min-height:44px">Save without timing</button>` : ""}<button class="btn ghost" data-vp="wcancel" style="min-height:44px">Cancel</button></div></div>`;
    const L = E.lines, k = L.findIndex(l => l.t0 == null), allT = k < 0, lastEnd = L.length && L[L.length - 1].t1 != null;
    return `<div class="card"><b>Words: 2. Time the lines</b><p class="note" style="margin:4px 0 8px">Play the video. Tap the big button the moment each line starts${allT ? ", then when the last line ends" : ""}. Use − and + to fix a time; tap a time to hear from there.</p>
      ${!allT ? `<button class="btn wide" data-vp="wmark" style="min-height:56px">Line ${k + 1} starts now<br><span class="gz" style="font-weight:400">${esc(L[k].g.slice(0, 60))}</span></button>` : !lastEnd ? `<button class="btn wide" data-vp="wend" style="min-height:56px">The last line ends now</button>` : `<p class="note" style="margin:0">✓ All lines timed.</p>`}
      <div style="display:grid;gap:4px;margin-top:10px">${L.map((l, i) => `<div style="display:flex;gap:6px;align-items:center;border-top:1px solid var(--line);padding:6px 0"><span class="gz" style="flex:1;min-width:0;font-size:16px">${esc(l.g)}</span>${l.t0 != null ? `<button class="chip" data-vpwn="${i}:-0.25" aria-label="Earlier">−</button><button class="chip" data-vpwseek="${i}" style="font-variant-numeric:tabular-nums">${fmt(l.t0)}</button><button class="chip" data-vpwn="${i}:0.25" aria-label="Later">+</button>` : `<span class="note">—</span>`}</div>`).join("")}</div>
      ${E.msg ? `<p class="note" style="color:var(--red)">${esc(E.msg)}</p>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${L.some(l => l.t0 != null) ? `<button class="btn ghost" data-vp="wundo" style="min-height:44px">Undo last tap</button>` : ""}<button class="btn ghost" data-vp="wback" style="min-height:44px">‹ Edit words</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${E.mine ? `<button class="btn" data-vp="wsavemine" style="min-height:44px">Save my words</button>` : `<button class="btn ghost" data-vp="wsave" data-v="draft" style="min-height:44px">Save draft</button>${canPublish() ? `<button class="btn" data-vp="wsave" data-v="published" style="min-height:44px">Publish</button>` : ""}`}<button class="btn ghost" data-vp="wcancel" style="min-height:44px">Cancel</button></div>
      ${canPublish() ? "" : `<p class="note" style="margin:6px 0 0">A verified priest or the admin reviews and publishes drafts.</p>`}</div>`;
  }
  async function saveWords(status) {
    const E = V.wed, L = E.lines;
    if (status === "published" && (L.some(l => l.t0 == null) || L[L.length - 1].t1 == null)) { E.msg = "Time every line, and the end of the last line, before publishing."; return draw(); }
    for (let i = 1; i < L.length; i++) if (L[i].t0 != null && L[i - 1].t0 != null && L[i].t0 <= L[i - 1].t0) { E.msg = "Line " + (i + 1) + " starts before line " + i + ". Fix the times."; return draw(); }
    const lines = L.map((l, i) => ({t0:l.t0 == null ? 0 : +l.t0.toFixed(2), t1:+((L[i + 1] && L[i + 1].t0 != null ? L[i + 1].t0 : l.t1 != null ? l.t1 : l.t0 || 0)).toFixed(2), g:l.g.slice(0, 400), en:(l.en || "").slice(0, 400)}));
    const row = {item_key:"yt:" + V.v.yt, cat:V.v.cat || "", title:(V.v.title || "").slice(0, 300), lines, source:(E.source || "").slice(0, 500), status};
    try { const {data, error} = await GEEZ_SB.from("zema_texts").upsert(row, {onConflict:"item_key"}).select().maybeSingle(); if (error) throw error;
      V.wed = null; V.msg = data && data.status === "published" ? "Published." : "Saved as a draft. A verified priest or the admin can review and publish it."; lookupWords(); }
    catch(e) { E.msg = /zema_texts|relation/i.test((e && e.message) || "") ? "This needs database update 12." : "Couldn't save: " + ((e && e.message) || e); }
    draw();
  }
  function wordsClick(d) {
    const P = V.player, ok = V.ready && P, E = V.wed;
    const SW = shown();
    if (d.vpline != null && SW) { const l = SW.lines[+d.vpline]; if (l.t0 == null) return true; V.a = l.t0; V.b = l.t1 > l.t0 ? l.t1 : l.t0 + 4; V.loop = true; if (ok) try { P.seekTo(V.a, true); P.playVideo(); } catch(err) {} draw(); return true; }
    if (d.vp === "wmine") { const W = myWords() || SW; V.wed = {mine:true, step:1, text:W ? W.lines.map(l => l.g + (l.en ? " | " + l.en : "")).join("\n") : "", source:W ? W.source || "" : "", old:W ? W.lines : []}; draw(); return true; }
    if (d.vp === "wedit") { const W = V.words || myWords(); V.wed = {step:1, text:W ? W.lines.map(l => l.g + (l.en ? " | " + l.en : "")).join("\n") : "", source:W ? W.source || "" : "", old:W ? W.lines : []}; draw(); return true; }
    if (!E) return false;
    if (d.vp === "wcancel") { V.wed = null; draw(); return true; }
    if (d.vp === "wnext") { const ta = V.el.querySelector("[data-vpwtext]"), src = V.el.querySelector("[data-vpwsrc]"); E.text = ta ? ta.value : E.text; E.source = src ? src.value.trim() : E.source;
      const rows = E.text.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 200); if (!rows.length) { E.msg = "Type at least one line."; draw(); return true; } if (!E.source && !E.mine) { E.msg = "Say where the words come from (book, page), so others can check them."; draw(); return true; }
      E.lines = rows.map((r, i) => { const [g, en] = r.split("|").map(x => x.trim()); const o = E.old[i]; return {g, en:en || "", t0:o && o.g === g ? o.t0 : null, t1:null}; }); E.msg = ""; E.step = 2;
      const L = E.lines; if (L.length && E.old.length === L.length && E.old[L.length - 1].t1) L[L.length - 1].t1 = E.old[L.length - 1].t1; draw(); return true; }
    if (d.vp === "wback") { E.step = 1; E.text = E.lines.map(l => l.g + (l.en ? " | " + l.en : "")).join("\n"); draw(); return true; }
    if (d.vp === "wmark") { const k = E.lines.findIndex(l => l.t0 == null); if (k >= 0) E.lines[k].t0 = Math.max(0, now() - 0.15); E.msg = ""; draw(); return true; }
    if (d.vp === "wend") { E.lines[E.lines.length - 1].t1 = now(); draw(); return true; }
    if (d.vp === "wundo") { const L = E.lines; if (L.length && L[L.length - 1].t1 != null) L[L.length - 1].t1 = null; else { const k = L.map(l => l.t0 != null).lastIndexOf(true); if (k >= 0) L[k].t0 = null; } draw(); return true; }
    if (d.vpwn) { const [i, x] = d.vpwn.split(":"); const l = E.lines[+i]; l.t0 = Math.max(0, l.t0 + +x); if (ok) try { P.seekTo(l.t0, true); P.playVideo(); } catch(err) {} draw(); return true; }
    if (d.vpwseek != null) { const l = E.lines[+d.vpwseek]; if (ok) try { P.seekTo(l.t0, true); P.playVideo(); } catch(err) {} return true; }
    if (d.vp === "wsave") { saveWords(d.v); return true; }
    if (d.vp === "wsavemine") {
      if (E.step === 1) { const ta = V.el.querySelector("[data-vpwtext]"), src = V.el.querySelector("[data-vpwsrc]"); E.text = ta ? ta.value : E.text; E.source = src ? src.value.trim() : E.source;
        const rows = E.text.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 200); if (!rows.length) { E.msg = "Type at least one line."; draw(); return true; }
        E.lines = rows.map(r => { const [g, en] = r.split("|").map(x => x.trim()); return {g, en:en || "", t0:null, t1:null}; }); }
      const L = E.lines; for (let i = 1; i < L.length; i++) if (L[i].t0 != null && L[i - 1].t0 != null && L[i].t0 <= L[i - 1].t0) { E.msg = "Line " + (i + 1) + " starts before line " + i + ". Fix the times."; draw(); return true; }
      const done = L.every(l => l.t0 != null);
      saveMine(L.map((l, i) => ({t0:done ? +l.t0.toFixed(2) : null, t1:done ? +((L[i + 1] ? L[i + 1].t0 : l.t1 != null ? l.t1 : l.t0 + 6)).toFixed(2) : null, g:l.g.slice(0, 400), en:(l.en || "").slice(0, 400)})), (E.source || "").slice(0, 500));
      V.wed = null; V.msg = done ? "Saved. Only you see these words." : "Saved without timing. Only you see these words."; draw(); return true; }
    return false;
  }

  async function lookupLink() {
    if (!window.GEEZ_SB) { V.link = null; return draw(); }
    try { const {data, error} = await GEEZ_SB.from("video_lessons").select("yt,loc,note,status").eq("yt", V.v.yt).maybeSingle(); if (error) throw error; if (V) { V.link = data || null; draw(); } }
    catch(e) { if (V) { V.link = null; V.noDb = /relation|does not exist|schema/i.test((e && e.message) || ""); draw(); } }
  }

  // ---------- recording ----------
  async function startRec(mode) { // mode "along": the part plays while you sing (use headphones); "alone": hear it, then sing
    if (V.rec) return;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) { V.msg = "This browser can't record audio. Try Safari or Chrome."; return draw(); }
    const len = V.a != null && V.b != null && V.b > V.a ? V.b - V.a : 0;
    let stream; try { try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch(e) {}
      stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:mode === "along", noiseSuppression:false, autoGainControl:false}}); }
    catch(e) { V.msg = e && e.name === "NotAllowedError" ? "Microphone access is blocked. Allow it in your browser's settings for this site, then try again." : "Couldn't start the microphone."; return draw(); }
    const begin = () => {
      const chunks = [], mr = new MediaRecorder(stream);
      V.rec = {mr, stream, t0:Date.now(), mode}; mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e) {}
        if (V && !V.cancel) { const blob = new Blob(chunks, {type:mr.mimeType || "audio/webm"}); V.take = {blob, url:URL.createObjectURL(blob), secs:(Date.now() - V.rec.t0) / 1000}; } if (V) { V.rec = null; V.cancel = false; draw(); } };
      mr.start(); meter(stream); draw();
      if (mode === "along" && len) { try { V.player.seekTo(V.a, true); V.player.playVideo(); } catch(e) {} V.loop = false; V.stopAt = V.a + len + 0.3; }
      else if (len) setTimeout(() => { if (V && V.rec && V.rec.mr === mr) stopRec(); }, (len / V.rate + 1.5) * 1000);
    };
    if (mode === "alone" && len) { // hear the part once, then a 3-second countdown, then record
      V.msg = "Listen…"; draw(); try { V.player.seekTo(V.a, true); V.player.playVideo(); } catch(e) {}
      setTimeout(() => { if (!V) return; try { V.player.pauseVideo(); } catch(e) {} countdown(3, begin); }, (len / V.rate) * 1000 + 150);
    } else countdown(3, begin);
  }
  function countdown(n, then) { if (!V) return; V.msg = n ? "Get ready… " + n : ""; draw(); if (!n) return then(); setTimeout(() => countdown(n - 1, then), 800); }
  function stopRec(cancel) { if (!V || !V.rec) return; V.cancel = !!cancel; try { V.rec.mr.stop(); } catch(e) {} if (V.rec.mode === "along") try { V.player.pauseVideo(); } catch(e) {} V.stopAt = null; }
  function meter(stream) { // microphone level bar while recording
    try { const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser(); ac.createMediaStreamSource(stream).connect(an); an.fftSize = 1024; const buf = new Float32Array(an.fftSize);
      const loop = () => { if (!V || !V.rec) { ac.close().catch(() => {}); return; } an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; const r = Math.sqrt(s / buf.length), b = V.el.querySelector("#vpLvl");
        if (b) { b.style.width = Math.min(100, Math.round(r * 400)) + "%"; b.style.background = r > 0.5 ? "var(--red)" : r > 0.02 ? "var(--green)" : "var(--line)"; }
        if (V.stopAt && now() >= V.stopAt) { V.stopAt = null; stopRec(); }
        requestAnimationFrame(loop); }; loop(); } catch(e) {}
  }

  // ---------- view ----------
  function draw() {
    if (!V) return; const b = V.el.querySelector("#vpBody"); if (!b) return;
    const r = rec(), v = V.v, hasAB = V.a != null && V.b != null && V.b > V.a, L = V.link;
    const btn = (attr, t, cls, extra) => `<button class="btn ${cls || "ghost"}" ${attr} style="min-height:44px;${extra || ""}">${t}</button>`;
    let h = `<h2 style="margin:12px 0 2px;font-size:19px" class="gz">${esc(v.title)}</h2><p class="note" style="margin:0 0 10px">${esc(v.channel || v.by || "")} · played with YouTube's player</p>`;
    if (V.msg) h += `<div class="card" role="status" style="margin:8px 0;text-align:center;font-weight:700">${esc(V.msg)}</div>`;
    h += wordsCard();
    // lesson link
    if (L && L.status === "published" && L.loc) h += `<div class="card" style="border-left:4px solid var(--green)"><b>A lesson is linked to this video</b><p class="note" style="margin:4px 0 8px">${esc(L.note || "A recording in Known zemas, linked by a priest.")} It splits the chant into lines and gives melody feedback on your singing.</p>${btn('data-vp="lesson"', "Open the lesson ›", "")}</div>`;
    else if (L === null) h += `<div class="card"><b>No checked lesson for this video yet</b><p class="note" style="margin:4px 0 8px">You can still loop and slow down parts and record yourself below. Automatic melody feedback needs a lesson recording, which a priest links.${V.noDb ? " (The database update for lesson links isn't installed yet.)" : ""}</p>${r.req ? `<p class="note" style="margin:0">✓ You asked for a lesson.</p>` : btn('data-vp="request"', "Ask for a lesson for this video")}</div>`;
    // transport
    h += `<div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b id="vpClock" style="font-variant-numeric:tabular-nums;min-width:96px">0:00.0</b>${btn('data-vp="back3"', "⟲ 3 s", "", "min-width:64px")}${btn('data-vp="play"', "▶ / ❚❚", "", "min-width:72px")}</div>
      <div style="margin-top:10px"><span class="note">Speed (pitch stays the same)</span><div class="seg" style="margin-top:4px">${[0.5, 0.75, 1].map(x => `<button data-vprate="${x}" aria-pressed="${V.rate === x}">${x === 1 ? "Normal" : x + "×"}</button>`).join("")}</div></div>
      <div style="margin-top:12px"><span class="note">Loop a part: play, then tap Start and End at the right moments</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${btn('data-vp="a"', "Start " + (V.a != null ? fmt(V.a) : "—"))}${btn('data-vp="b"', "End " + (V.b != null ? fmt(V.b) : "—"))}${hasAB ? btn('data-vp="loop"', V.loop ? "■ Stop loop" : "↻ Loop this part", V.loop ? "" : "ghost") : ""}${V.a != null || V.b != null ? btn('data-vp="clear"', "Clear") : ""}</div>
        ${hasAB ? `<div style="display:flex;gap:6px;margin-top:8px;align-items:center"><span class="note">Nudge:</span>${btn('data-vpn="a:-0.25"', "Start −")}${btn('data-vpn="a:0.25"', "Start +")}${btn('data-vpn="b:-0.25"', "End −")}${btn('data-vpn="b:0.25"', "End +")}</div>
          <div style="display:flex;gap:8px;margin-top:8px">${btn('data-vp="savephrase"', "＋ Save as a phrase")}</div>` : ""}</div></div>`;
    // phrases
    if (r.phrases.length) h += `<div class="card"><b>Your phrases</b>${r.phrases.map((p, i) => `<div style="display:flex;gap:8px;align-items:center;margin-top:8px"><button class="btn ghost" data-vpph="${i}" style="flex:1;min-height:44px;text-align:left"><b>${esc(p.name)}</b> <span class="note">${fmt(p.a)}–${fmt(p.b)}</span></button><button class="btn ghost" data-vpdel="${i}" aria-label="Delete phrase ${esc(p.name)}" style="min-height:44px;min-width:44px">✕</button></div>`).join("")}</div>`;
    // record
    h += `<div class="card"><b>Record yourself</b>
      ${V.rec ? `<p class="note" style="margin:6px 0">Recording… sing now.</p><div style="height:10px;border-radius:99px;background:var(--line);overflow:hidden" aria-hidden="true"><i id="vpLvl" style="display:block;height:100%;width:0;background:var(--green);transition:width .08s"></i></div><div style="margin-top:10px">${btn('data-vp="stop"', "■ Stop", "red")}</div>`
      : `<p class="note" style="margin:6px 0 8px">${hasAB ? "Uses the part between Start and End." : "Tip: set Start and End to practise one part. Without them you record until you tap Stop."}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${btn('data-vp="recalone"', hasAB ? "🎙 Hear it, then sing it" : "🎙 Record", "")}${hasAB ? btn('data-vp="recalong"', "🎧 Sing along") : ""}</div>
        ${hasAB ? `<p class="note" style="margin:8px 0 0">Sing along plays the video while you record: wear headphones, or the microphone picks up the video too.</p>` : ""}`}
      ${V.take && !V.rec ? `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><b>Your take</b> <span class="note">${V.take.secs.toFixed(1)} s</span><audio controls playsinline src="${V.take.url}" style="width:100%;margin-top:6px"></audio>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${hasAB ? btn('data-vp="hearpart"', "▶ Hear the video's part") : ""}${btn('data-vp="keep"', "💾 Keep this take", "")}</div>
        <p class="note" style="margin:6px 0 0">Compare by ear: play the part, then your take. Kept takes stay on this phone; from My takes you can send one to your priest.</p></div>` : ""}</div>`;
    // notes
    h += `<div class="card"><label><b>My notes</b><textarea data-vpnotes rows="3" placeholder="What to remember about this chant" style="width:100%;margin-top:6px;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${esc(r.notes || "")}</textarea></label><p class="note" style="margin:4px 0 0">Practised ${r.n || 1} time${(r.n || 1) === 1 ? "" : "s"}.</p></div>`;
    // editor: link a lesson
    if (isEditor()) {
      let sel = null; try { sel = JSON.parse(localStorage.getItem("geez-known-sel") || "null"); } catch(e) {}
      h += `<details class="card"><summary style="cursor:pointer"><b>For priests: link a lesson</b></summary><p class="note">Open Known zemas and choose the chant this video sings. Then come back to this video (Me → Watch history) and tap Link. ${sel ? "" : "(No chant chosen in Known zemas yet.)"} Link only when you are sure it is the same chant.</p>
        <label class="note">Note for students (optional)<input data-vplnote maxlength="200" placeholder="e.g. Same chant, sung slower in the lesson" style="width:100%;font:inherit;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${sel ? btn('data-vp="link"', "Link to the chant open in Known zemas", "") : ""}${btn('data-vp="openknown"', "Open Known zemas")}${L ? btn('data-vp="unlink"', "Remove link", "", "color:var(--red)") : ""}</div></details>`;
    }
    b.innerHTML = h;
  }

  async function click(e) {
    const t = e.target.closest("[data-vp],[data-vprate],[data-vpn],[data-vpph],[data-vpdel],[data-vpline],[data-vpwn],[data-vpwseek]"); if (!t || !V) return;
    const d = t.dataset, P = V.player, ok = V.ready && P;
    if (wordsClick(d)) return;
    if (d.vp === "close") return close();
    if (d.vprate) { V.rate = +d.vprate; if (ok) try { P.setPlaybackRate(V.rate); } catch(err) {} return draw(); }
    if (d.vpph != null) { const p = rec().phrases[+d.vpph]; if (p) { V.a = p.a; V.b = p.b; V.loop = true; if (ok) try { P.seekTo(p.a, true); P.playVideo(); } catch(err) {} } return draw(); }
    if (d.vpdel != null) { put(r => r.phrases.splice(+d.vpdel, 1)); return draw(); }
    if (d.vpn) { const [k, x] = d.vpn.split(":"); V[k] = Math.max(0, (V[k] || 0) + +x); if (ok && k === "a") try { P.seekTo(V.a, true); } catch(err) {} return draw(); }
    const a = d.vp;
    if (a === "play" && ok) { try { P.getPlayerState() === 1 ? P.pauseVideo() : P.playVideo(); } catch(err) {} return; }
    if (a === "back3" && ok) { try { P.seekTo(Math.max(0, now() - 3), true); } catch(err) {} return; }
    if (a === "a") { V.a = now(); if (V.b != null && V.b <= V.a) V.b = null; return draw(); }
    if (a === "b") { V.b = now(); if (V.a == null) V.a = 0; if (V.b > V.a) { V.loop = true; if (ok) try { P.seekTo(V.a, true); P.playVideo(); } catch(err) {} } return draw(); }
    if (a === "loop") { V.loop = !V.loop; if (V.loop && ok) try { P.seekTo(V.a, true); P.playVideo(); } catch(err) {} return draw(); }
    if (a === "clear") { V.a = V.b = null; V.loop = false; return draw(); }
    if (a === "savephrase") { const n = prompt("Name this phrase", "Phrase " + (rec().phrases.length + 1)); if (!n) return; put(r => { r.phrases.push({name:n.slice(0, 60), a:+V.a.toFixed(2), b:+V.b.toFixed(2)}); r.phrases.sort((x, y) => x.a - y.a); }); return draw(); }
    if (a === "recalone" || a === "recalong") { V.loop = false; V.take = null; return startRec(a === "recalong" ? "along" : "alone"); }
    if (a === "stop") return stopRec();
    if (a === "hearpart" && ok && V.a != null) { V.loop = false; try { P.seekTo(V.a, true); P.playVideo(); } catch(err) {} V.stopAt = V.b; const w = () => { if (!V || V.stopAt == null) return; if (now() >= V.stopAt) { V.stopAt = null; try { P.pauseVideo(); } catch(err) {} } else setTimeout(w, 80); }; w(); return; }
    if (a === "keep" && V.take) { if (!window.STUDIO) return; try { await STUDIO.save({blob:V.take.blob, key:"yt:" + V.v.yt, title:V.v.title, line:0, cat:V.v.cat}); V.msg = "Kept in My takes (Zema → My takes, or Create → My takes)."; } catch(err) { V.msg = "Couldn't save the take on this phone."; } return draw(); }
    if (a === "lesson" && V.link && V.link.loc) { const l = V.link.loc; close(); if (window.ZKNOWN) ZKNOWN.select(l.cat, l.g, l.i, 0); if (window.ZEMA) ZEMA.open("known"); return window.__geezGo && __geezGo("zema"); }
    if (a === "request") { put(r => { r.req = Date.now(); }); try { if (window.GEEZ_SB) { const {error} = await GEEZ_SB.rpc("request_lesson", {yt:V.v.yt, title:(V.v.title || "").slice(0, 300)}); if (error) throw error; } V.msg = "Thanks. Priests can see which videos students ask for."; } catch(err) { V.msg = "Saved on this phone; the request couldn't reach the server" + (/function|request_lesson/.test((err && err.message) || "") ? " (database update not installed yet)." : "."); } return draw(); }
    if (a === "openknown") { const v = V.v; close(); if (window.ZEMA) ZEMA.open("known"); window.__geezGo && __geezGo("zema"); return; }
    if (a === "link" || a === "unlink") {
      let sel = null; try { sel = JSON.parse(localStorage.getItem("geez-known-sel") || "null"); } catch(err) {}
      const note = (V.el.querySelector("[data-vplnote]") || {}).value || "";
      try { if (!window.GEEZ_SB) throw new Error("offline");
        const q = a === "link" ? GEEZ_SB.rpc("link_video_lesson", {p_yt:V.v.yt, p_loc:{cat:sel.cat, g:sel.g, i:sel.i}, p_note:note.slice(0, 200)}) : GEEZ_SB.rpc("unlink_video_lesson", {p_yt:V.v.yt});
        const {error} = await q; if (error) throw error; V.msg = a === "link" ? "Linked. Students now see “Open the lesson”." : "Link removed."; lookupLink(); }
      catch(err) { V.msg = "Couldn't save the link: " + ((err && err.message) || err); } return draw();
    }
  }
  function input(e) { if (e.target.matches && e.target.matches("[data-vpnotes]")) { const v = e.target.value.slice(0, 2000); clearTimeout(input.t); input.t = setTimeout(() => put(r => { r.notes = v; }), 400); } }
  document.addEventListener("keydown", e => { if (V && e.key === "Escape") close(); });
  return {open, close, list:all};
})();
