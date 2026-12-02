// Home video feed: werebs, zema, aquaquam and feast videos that play inside the app.
// Videos are added by priests/teachers and admins: either uploaded (private "media" bucket) or a YouTube link (played embedded).
// Stored in the shared documents: videos/<id> {title, cat, yt?, url?, mime?, poster?, by, byId, created}
var HOME = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const CATS = [["all","All"],["wereb","Wereb ወረብ"],["zema","Zema ዜማ"],["aquaquam","Aquaquam ዐቋቋም"],["feast","Feasts በዓላት"],["teaching","Teaching ትምህርት"]];
  const H = {db:null, assets:null, ready:false, failed:"", list:[], cat:"all", playing:null, add:false, form:{title:"", cat:"wereb", link:""}, busy:"", msg:"", del:null, started:false};
  let root = null;
  try { H.cat = localStorage.getItem("geez-home-cat") || "all"; } catch(e) {}
  const acct = () => (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {});
  const canAdd = () => { const a = acct(); return a.admin || (window.CHAT && CHAT.api && CHAT.api.ready() && CHAT.api.isTeacher()); };
  function ytId(u) { const m = String(u || "").trim().match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/); return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(String(u || "").trim()) ? String(u).trim() : ""); }
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 3600 ? Math.max(1, Math.floor(s / 60)) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 604800 ? Math.floor(s / 86400) + "d" : new Date(t).toLocaleDateString([], {day:"numeric", month:"short"}); };

  async function start() {
    if (H.started) return; H.started = true;
    try {
      const use = window.claude && window.claude.use;
      const [db, assets] = use ? await Promise.all([use("db"), use("assets").catch(() => null)]) : [null, null];
      if (!db) { H.failed = "signin"; return draw(); }
      H.db = db; H.assets = assets;
      db.collection("videos").orderBy("created", "desc").limit(200).onSnapshot(s => { H.list = s.docs.map(d => Object.assign({id:d.id}, d.data())); H.ready = true; draw(); }, () => { H.failed = "error"; draw(); });
    } catch(e) { H.failed = "error"; draw(); }
  }
  const signed = {};
  function mediaUrl(u, cb) { if (!u) return; const now = window.__mediaUrlNow ? window.__mediaUrlNow(u) : ""; if (now) return cb(now); if (signed[u]) return; signed[u] = 1; window.__mediaUrl(u).then(x => { signed[u] = 0; cb(x); }).catch(() => { signed[u] = 0; }); }

  function card(v) {
    const cat = (CATS.find(c => c[0] === v.cat) || ["", ""])[1], mine = acct().uid && v.byId === acct().uid, del = mine || acct().admin;
    let media;
    if (v.yt) {
      const vertical = /shorts/.test(v.link || "");
      media = H.playing === v.id
        ? `<div class="vid-box" style="aspect-ratio:${vertical ? "9/16" : "16/9"}"><iframe src="https://www.youtube-nocookie.com/embed/${esc(v.yt)}?autoplay=1&playsinline=1&rel=0&modestbranding=1" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>`
        : `<button class="vid-box vid-poster" data-hplay="${esc(v.id)}" aria-label="Play ${esc(v.title)}" style="aspect-ratio:${vertical ? "9/16" : "16/9"};background-image:url('https://i.ytimg.com/vi/${esc(v.yt)}/hqdefault.jpg')"><span class="vid-btn">▶</span></button>`;
    } else {
      const src = window.__mediaUrlNow ? window.__mediaUrlNow(v.url) : "", poster = v.poster && window.__mediaUrlNow ? window.__mediaUrlNow(v.poster) : "";
      media = `<div class="vid-box" style="aspect-ratio:${v.w && v.h ? v.w + "/" + v.h : "9/16"};max-height:72vh"><video data-vurl="${esc(v.url)}" ${v.poster ? `data-vposter="${esc(v.poster)}"` : ""} ${src ? `src="${esc(src)}"` : ""} ${poster ? `poster="${esc(poster)}"` : ""} controls playsinline preload="metadata" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000"></video></div>`;
    }
    return `<article class="vid-card">${media}<div class="vid-meta"><div style="flex:1;min-width:0"><b class="vid-title">${esc(v.title)}</b><span class="note">${esc(cat)}${v.by ? " · " + esc(v.by) : ""} · ${ago(v.created || Date.now())}</span></div>${del ? `<button class="vid-more" data-hdel="${esc(v.id)}" aria-label="Remove video">${H.del === v.id ? "Remove?" : "⋯"}</button>` : ""}</div></article>`;
  }
  function addForm() {
    const f = H.form;
    return `<div class="card" style="border:2px solid var(--gold)"><h3>Add a video</h3><div style="display:grid;gap:10px">
      <label>Title<input id="h_title" value="${esc(f.title)}" placeholder="e.g. Timket wereb, Gondar" style="${IN}"></label>
      <label>Type<select id="h_cat" style="${IN}">${CATS.slice(1).map(c => `<option value="${c[0]}" ${f.cat === c[0] ? "selected" : ""}>${c[1]}</option>`).join("")}</select></label>
      <label>YouTube link<input id="h_link" value="${esc(f.link)}" placeholder="https://youtube.com/watch?v=…" inputmode="url" style="${IN}"></label>
      <button class="btn" data-h="addlink" ${H.busy ? "disabled" : ""}>Add YouTube video</button>
      <div class="note" style="text-align:center">or</div>
      <label class="btn red" style="cursor:pointer;${H.busy ? "opacity:.5;pointer-events:none" : ""}">⇪ Upload a video from this phone<input type="file" accept="video/*" class="vh" data-hfile="1"></label>
      <p class="note" style="margin:0">Uploads: up to 50 MB (about 1 minute of phone video). Only add videos you recorded or have permission to share. YouTube videos play inside the app.</p>
      <button class="btn ghost" data-h="cancel">Cancel</button></div></div>`;
  }
  const IN = "width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px";
  function view() {
    const chips = `<div class="chips">${CATS.map(c => `<button data-hcat="${c[0]}" aria-pressed="${H.cat === c[0]}">${c[1]}</button>`).join("")}</div>`;
    const head = `<div style="display:flex;align-items:baseline;gap:10px;margin:22px 0 4px"><h2 style="margin:0;flex:1">Watch <span class="gz" style="color:var(--red);font-weight:400">ተመልከት</span></h2>${canAdd() && !H.add ? `<button class="btn ghost" data-h="add" style="min-height:38px;padding:0 14px">＋ Add video</button>` : ""}</div>`;
    if (H.failed === "signin") return head + `<div class="card vid-empty"><b>Videos of werebs, zema and aquaquam</b><p class="mute">Your parish's videos appear here once you sign in and join your group.</p><button class="btn" data-account="1">Sign in or join</button></div>`;
    if (H.failed) return head + `<div class="card" style="background:var(--bad)">Videos could not load. ${H.failed === "error" ? "If you are the admin, run update-2 in Supabase." : ""}</div>`;
    if (!H.ready) { start(); return head + `<div class="card"><p class="mute" style="margin:0">Loading videos…</p></div>`; }
    const list = H.list.filter(v => H.cat === "all" || v.cat === H.cat);
    return head + chips + (H.msg ? `<div class="card" style="background:${/^✓/.test(H.msg) ? "var(--ok)" : "var(--bad)"}">${esc(H.msg)}</div>` : "") + (H.busy ? `<div class="card" style="display:flex;gap:10px;align-items:center"><span class="qspin"></span>${esc(H.busy)}</div>` : "") + (H.add ? addForm() : "") +
      (list.length ? `<div class="vid-feed">${list.map(card).join("")}</div>` : `<div class="card vid-empty"><b>${H.list.length ? "No videos in this category yet" : "No videos yet"}</b><p class="mute" style="margin:6px 0 0">${canAdd() ? "Add the first one: upload a video you recorded, or paste a YouTube link." : "Your priests and the app admin can add videos of werebs, zema and aquaquam here."}</p></div>`);
  }
  function draw() {
    if (!root || !root.isConnected) return;
    const a = document.activeElement; if (a && root.contains(a) && /INPUT|SELECT/.test(a.tagName) && a.type !== "file") { clearTimeout(draw.t); draw.t = setTimeout(draw, 800); return; }
    const playingVid = [...root.querySelectorAll("video")].find(v => !v.paused); if (playingVid) { clearTimeout(draw.t); draw.t = setTimeout(draw, 2000); return; } // never interrupt a playing video
    root.innerHTML = view();
    root.querySelectorAll("video[data-vurl]").forEach(v => { if (!v.getAttribute("src")) mediaUrl(v.dataset.vurl, u => { v.src = u; }); if (v.dataset.vposter && !v.getAttribute("poster")) mediaUrl(v.dataset.vposter, u => { v.poster = u; }); });
  }
  async function posterOf(file) { // first frame as a small JPEG, so the feed shows a picture before playing
    return new Promise(res => {
      try {
        const v = document.createElement("video"), url = URL.createObjectURL(file); let done = false; const fin = x => { if (done) return; done = true; URL.revokeObjectURL(url); res(x); };
        v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
        v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); } catch(e) { fin(null); } };
        v.onseeked = () => { try { const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas"); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => fin(b ? {blob:new File([b], "poster.jpg", {type:"image/jpeg"}), w:v.videoWidth, h:v.videoHeight} : null), "image/jpeg", 0.8); } catch(e) { fin(null); } };
        v.onerror = () => fin(null); setTimeout(() => fin(null), 8000);
      } catch(e) { res(null); }
    });
  }
  async function save(extra) {
    const f = H.form, a = acct();
    await H.db.collection("videos").add(Object.assign({title:f.title.trim().slice(0, 120), cat:f.cat, by:a.name || "", byId:a.uid || "", created:Date.now()}, extra));
    H.form = {title:"", cat:f.cat, link:""}; H.add = false; H.msg = "✓ Video added."; H.busy = ""; draw(); setTimeout(() => { if (/^✓/.test(H.msg)) { H.msg = ""; draw(); } }, 3000);
  }
  async function onClick(e) {
    const t = e.target.closest("[data-hcat],[data-hplay],[data-h],[data-hdel]"); if (!t) return;
    const d = t.dataset;
    if (d.hcat) { H.cat = d.hcat; try { localStorage.setItem("geez-home-cat", H.cat); } catch(err) {} return draw(); }
    if (d.hplay) { H.playing = d.hplay; return draw(); }
    if (d.h === "add") { H.add = true; H.msg = ""; return draw(); }
    if (d.h === "cancel") { H.add = false; return draw(); }
    if (d.h === "addlink") {
      const id = ytId(H.form.link); if (!H.form.title.trim()) { H.msg = "Give the video a title."; return draw(); } if (!id) { H.msg = "That doesn't look like a YouTube link. Copy it from YouTube's Share button."; return draw(); }
      H.busy = "Adding…"; H.msg = ""; draw(); try { await save({yt:id, link:H.form.link.trim().slice(0, 300)}); } catch(err) { H.busy = ""; H.msg = "Could not add the video (" + ((err && (err.message || err.code)) || "error") + ")."; draw(); }
    }
    if (d.hdel) {
      if (H.del !== d.hdel) { H.del = d.hdel; return draw(); }
      const v = H.list.find(x => x.id === d.hdel); H.del = null;
      try { await H.db.doc("videos/" + d.hdel).delete(); if (v && v.url && H.assets && H.assets.removeMedia) { H.assets.removeMedia(v.url); if (v.poster) H.assets.removeMedia(v.poster); } } catch(err) { H.msg = "Could not remove (" + ((err && (err.message || err.code)) || "error") + ")."; } draw();
    }
  }
  async function onChange(e) {
    const t = e.target;
    if (t.id === "h_title") H.form.title = t.value; if (t.id === "h_cat") H.form.cat = t.value; if (t.id === "h_link") H.form.link = t.value;
    if (e.type === "change" && t.dataset.hfile && t.files[0]) {
      const file = t.files[0];
      if (!H.form.title.trim()) { H.msg = "Give the video a title first, then choose the file."; return draw(); }
      if (file.size > 50 * 1024 * 1024) { H.msg = "That video is " + Math.round(file.size / 1048576) + " MB; the limit is 50 MB. Trim it in Photos (Edit) or record a shorter clip."; return draw(); }
      if (!H.assets || !H.assets.uploadMedia) { H.msg = "Video upload isn't available. Ask the app admin to run update-2 in Supabase."; return draw(); }
      H.busy = "Uploading video… this can take a minute on mobile data."; H.msg = ""; draw();
      try {
        const p = await posterOf(file), up = await H.assets.uploadMedia(file);
        let poster = ""; if (p) { try { poster = (await H.assets.uploadMedia(p.blob)).url; } catch(err) {} }
        await save({url:up.url, mime:file.type || "video/mp4", poster, w:p ? p.w : 0, h:p ? p.h : 0});
      } catch(err) { H.busy = ""; H.msg = "Upload failed: " + ((err && (err.message || err.code)) || "error") + "."; draw(); }
    }
  }
  return {
    mount(el) { root = el; root.addEventListener("click", onClick); root.addEventListener("input", onChange); root.addEventListener("change", onChange); draw(); },
    _ytId:ytId
  };
})();
