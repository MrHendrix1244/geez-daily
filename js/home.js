// Home: a full-screen vertical video feed (swipe up for the next video), EOTC videos only.
// Sources: videos the collector finds on YouTube (played in YouTube's embedded player) and videos priests/admins add.
// Stored in shared documents: videos/<id> {title, cat, yt?|url?, channel?, channelId?, by?, byId?, created, auto?}
var HOME = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const CATS = [["all","For you"],["wereb","Wereb"],["zema","Zema"],["aquaquam","Aquaquam"],["kidase","Kidase"],["mezmur","Mezmur"],["teaching","Teachings"],["feast","Feasts"]];
  const H = {db:null, assets:null, ready:false, why:"", list:[], cat:"all", active:null, playing:null, sound:false, add:false, form:{title:"", cat:"wereb", link:""}, busy:"", msg:"", menu:null, block:{ids:[], channels:[], approved:[]}, review:false, preview:null, started:false};
  const likes = (() => { try { return JSON.parse(localStorage.getItem("geez-likes") || "{}"); } catch(e) { return {}; } })();
  let root = null, io = null;
  try { H.cat = localStorage.getItem("geez-home-cat") || "all"; } catch(e) {}
  const acct = () => (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {});
  const canAdd = () => { const a = acct(); return a.admin || (window.SOCIAL && SOCIAL.isPriest()) || (window.CHAT && CHAT.api && CHAT.api.ready() && CHAT.api.isTeacher()); };
  function ytId(u) { const m = String(u || "").trim().match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/); return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(String(u || "").trim()) ? String(u).trim() : ""); }
  // Links from any platform that offers an official embed player. Returns null if the link isn't recognised.
  function parseLink(raw) {
    const u = String(raw || "").trim(); let m;
    if ((m = ytId(u))) return {platform:"youtube", pid:m, vertical:/shorts\//.test(u)};
    if ((m = u.match(/tiktok\.com\/(?:@[^/?#]+\/)?(?:video|photo)\/(\d{8,25})/))) return {platform:"tiktok", pid:m[1], vertical:true};
    if (/(?:vm|vt)\.tiktok\.com\/|tiktok\.com\/t\//.test(u)) return {platform:"tiktok", needsFull:true};
    if ((m = u.match(/instagram\.com\/(?:[^/?#]+\/)?(reels?|p|tv)\/([A-Za-z0-9_-]{5,})/))) return {platform:"instagram", pid:m[2], kind:m[1] === "p" ? "p" : "reel", vertical:m[1] !== "p"};
    if ((m = u.match(/^https?:\/\/(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch)\/\S+/))) return {platform:"facebook", pid:m[0].split("#")[0], vertical:/\/reel\//.test(u)};
    if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d{5,12})/))) return {platform:"vimeo", pid:m[1], vertical:false};
    if ((m = u.match(/t\.me\/(?:s\/)?([A-Za-z0-9_]{4,})\/(\d+)/))) return {platform:"telegram", pid:m[1] + "/" + m[2], vertical:false};
    return null;
  }
  const PLATFORM = {youtube:"YouTube", tiktok:"TikTok", instagram:"Instagram", facebook:"Facebook", vimeo:"Vimeo", telegram:"Telegram"};
  function embedUrl(v) {
    const p = v.platform || (v.yt ? "youtube" : ""), id = v.pid || v.yt;
    if (p === "youtube") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
    if (p === "tiktok") return `https://www.tiktok.com/player/v1/${encodeURIComponent(id)}?autoplay=1&rel=0&description=1&music_info=0`;
    if (p === "instagram") return `https://www.instagram.com/${v.kind === "p" ? "p" : "reel"}/${encodeURIComponent(id)}/embed/`;
    if (p === "facebook") return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(id)}&show_text=false&autoplay=true`;
    if (p === "vimeo") return `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&playsinline=1`;
    if (p === "telegram") return `https://t.me/${id.split("/").map(encodeURIComponent).join("/")}?embed=1&mode=tme`;
    return "";
  }
  const isNew = v => v.created && Date.now() - v.created < 2 * 864e5;
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 3600 ? Math.max(1, Math.floor(s / 60)) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 2592000 ? Math.floor(s / 86400) + "d" : new Date(t).toLocaleDateString([], {month:"short", year:"numeric"}); };

  async function start() {
    if (H.started) return; H.started = true;
    try {
      const st = await (window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.ready : Promise.resolve()).then(() => acct());
      const use = window.claude && window.claude.use, db = use ? await use("db") : null;
      if (!db) { H.why = !st.configured ? "noconfig" : !st.signedIn ? "signedout" : !st.member ? "nojoin" : "error"; return draw(); }
      H.db = db; H.assets = use ? await use("assets").catch(() => null) : null;
      db.collection("videos").orderBy("created", "desc").limit(1500).onSnapshot(s => { H.list = s.docs.map(d => Object.assign({id:d.id}, d.data())); H.ready = true; draw(); }, () => { H.why = "error"; draw(); });
      db.doc("config/video-block").onSnapshot(s => { if (s.exists) { H.block = Object.assign({ids:[], channels:[], approved:[]}, s.data()); draw(); } }, () => {});
    } catch(e) { H.why = "error"; draw(); }
  }
  const findV = id => H.list.find(x => x.id === id) || (window.STARTER_VIDEOS || []).find(x => x.id === id);
  function feedList() {
    const day = Math.floor(Date.now() / 864e5);
    const ok = new Set(H.block.approved || []);
    const have = new Set(H.list.map(v => v.yt).filter(Boolean));
    const seed = (window.STARTER_VIDEOS || []).filter(v => !have.has(v.yt)).map((v, i) => ({v, k:((day * 9301 + i * 49297 + 7) % 233280)})).sort((a, b) => a.k - b.k).map(x => x.v);
    let l = H.list.concat(seed).filter(v => v.status !== "pending" && !(v.secs > 180) && (H.cat === "all" || v.cat === H.cat) && !(H.block.ids || []).includes(v.id) && !(v.channelId && (H.block.channels || []).includes(v.channelId)));
    if (H.cat === "all") { // newest first, lightly mixed each day so it doesn't always open on the same video
      l = l.map((v, i) => ({v, k:i + ((((day * 9301 + i * 49297) % 233280) / 233280) * 6)})).sort((a, b) => a.k - b.k).map(x => x.v);
    }
    return l;
  }
  function slide(v) {
    const liked = !!likes[v.id], cat = (CATS.find(c => c[0] === v.cat) || ["", ""])[1], by = v.channel || v.by || "";
    let media;
    if (v.yt) {
      media = H.playing === v.id
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.yt)}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=0" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen class="tt-frame ${v.vertical || /shorts/.test(v.link || "") ? "tall" : ""}"></iframe>`
        : `<button class="tt-poster" data-hplay="${esc(v.id)}" aria-label="Play ${esc(v.title)}"><span class="tt-bg" style="background-image:url('https://i.ytimg.com/vi/${esc(v.yt)}/hqdefault.jpg')"></span><img src="https://i.ytimg.com/vi/${esc(v.yt)}/hqdefault.jpg" alt="" loading="lazy" class="tt-img"><span class="tt-playbtn">▶</span></button>`;
    } else if (v.platform) {
      media = H.playing === v.id
        ? `<iframe src="${esc(embedUrl(v))}" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen class="tt-frame ${v.vertical ? "tall" : ""} ${v.platform === "instagram" || v.platform === "telegram" ? "tall card" : ""}"></iframe>`
        : `<button class="tt-poster tt-plat ${esc(v.platform)}" data-hplay="${esc(v.id)}" aria-label="Play ${esc(v.title)}"><span class="tt-plat-name">${esc(PLATFORM[v.platform] || "")}</span><span class="tt-plat-title">${esc(v.title)}</span><span class="tt-playbtn">▶</span></button>`;
    } else {
      const src = window.__mediaUrlNow ? window.__mediaUrlNow(v.url) : "", poster = v.poster && window.__mediaUrlNow ? window.__mediaUrlNow(v.poster) : "";
      media = `<video data-vurl="${esc(v.url)}" ${v.poster ? `data-vposter="${esc(v.poster)}"` : ""} ${src ? `src="${esc(src)}"` : ""} ${poster ? `poster="${esc(poster)}"` : ""} playsinline loop muted preload="metadata" class="tt-video" data-tap="${esc(v.id)}"></video>`;
    }
    return `<section class="tt-slide" data-vid="${esc(v.id)}">${media}
      <div class="tt-info"><b class="tt-by">${esc(by)}</b><p class="tt-title">${esc(v.title)}</p>${isNew(v) ? `<span class="tt-chip" style="background:#ff3b5c">NEW</span>` : ""}<span class="tt-chip">${esc(cat)}</span>${v.platform && v.platform !== "youtube" ? `<span class="tt-chip">${esc(PLATFORM[v.platform])}</span>` : ""}${v.created ? `<span class="tt-when">${ago(v.created)}</span>` : ""}</div>
      <div class="tt-actions">
        <button data-hlike="${esc(v.id)}" aria-label="Like" aria-pressed="${liked}"><span style="color:${liked ? "#ff3b5c" : "#fff"}">${liked ? "♥" : "♡"}</span><small>Like</small></button>
        <button data-hshare="${esc(v.id)}" aria-label="Share"><span>↗</span><small>Share</small></button>
        ${!v.yt && !v.platform ? `<button data-hsound="1" aria-label="Sound"><span>${H.sound ? "🔊" : "🔇"}</span><small>${H.sound ? "Sound" : "Muted"}</small></button>` : ""}
        ${acct().admin || (v.byId && v.byId === acct().uid) ? `<button data-hmenu="${esc(v.id)}" aria-label="More"><span>⋯</span><small>More</small></button>` : ""}
      </div></section>`;
  }
  function pendingChannels() { // channels the collector suggested that the admin hasn't approved or blocked yet
    const ok = new Set(H.block.approved || []), no = new Set(H.block.channels || []), m = new Map();
    H.list.filter(v => v.auto && v.channelId && !ok.has(v.channelId) && !no.has(v.channelId) && !(v.secs > 180)).forEach(v => { if (!m.has(v.channelId)) m.set(v.channelId, {id:v.channelId, name:v.channel || "Channel", vids:[]}); m.get(v.channelId).vids.push(v); });
    return [...m.values()].sort((a, b) => b.vids.length - a.vids.length);
  }
  const suggestions = () => H.list.filter(v => v.status === "pending").sort((a, b) => b.created - a.created);
  function reviewSheet() {
    const list = acct().admin ? pendingChannels() : [], sug = suggestions(), A = window.CHAT && CHAT.api;
    const sugHTML = sug.length ? `<h4 style="margin:6px 0">Suggested by members (${sug.length})</h4>` + sug.map(v => `<div style="border-top:1px solid var(--line);padding:12px 0"><b>${esc(v.title)}</b> <span class="note">· ${esc(PLATFORM[v.platform] || "")} · from ${esc(v.by || "a member")}</span>
        ${H.preview === v.id ? `<iframe src="${esc(embedUrl(v))}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen style="width:100%;${v.vertical || v.platform === "instagram" || v.platform === "telegram" ? "height:60vh" : "aspect-ratio:16/9"};border:0;border-radius:10px;margin:8px 0;background:#000"></iframe>` : `<button class="btn ghost" data-hprev="${esc(v.id)}" style="min-height:40px;margin:8px 0">▶ Watch first</button>`}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-hok="${esc(v.id)}" style="min-height:42px">Approve</button><button class="btn ghost" data-hno="${esc(v.id)}" style="min-height:42px;color:var(--red)">Reject</button></div></div>`).join("") : "";
    return `<div class="tt-sheet"><div class="tt-sheet-box" style="max-height:92%"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><h3 style="margin:0;flex:1">Review</h3><button class="btn ghost" data-h="closereview" style="min-height:38px">Done</button></div>
      <p class="note" style="margin:0 0 12px">Approve only Ethiopian Orthodox Tewahedo content. Watch before approving if you're unsure.</p>
      ${sugHTML}${acct().admin ? `<h4 style="margin:14px 0 6px">New channels to check (${list.length})</h4><p class="note" style="margin:0 0 6px">Their videos are already showing. Block any channel that isn't Ethiopian Orthodox: its videos disappear and never come back. "Looks good" just clears it from this list.</p>${list.length > 1 ? `<button class="btn" data-h="approveall" style="width:100%;min-height:44px;margin:4px 0 8px">Mark all ${list.length} as checked</button>` : ""}` : ""}
      ${!acct().admin ? (sug.length ? "" : `<p class="mute">Nothing to review.</p>`) : list.length ? list.map(c => `<div style="border-top:1px solid var(--line);padding:12px 0"><b>${esc(c.name)}</b> <span class="note">· ${c.vids.length} video${c.vids.length > 1 ? "s" : ""} found</span>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0">${c.vids.slice(0, 3).map(v => H.preview === v.id ? `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.yt)}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen style="grid-column:1/-1;width:100%;aspect-ratio:16/9;border:0;border-radius:10px"></iframe>` : `<button data-hprev="${esc(v.id)}" title="${esc(v.title)}" style="border:0;padding:0;border-radius:10px;overflow:hidden;cursor:pointer;background:#000;aspect-ratio:16/10;position:relative"><img src="https://i.ytimg.com/vi/${esc(v.yt)}/mqdefault.jpg" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"><span style="position:absolute;inset:auto 0 0 0;background:rgba(0,0,0,.6);color:#fff;font-size:11px;padding:2px 4px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">▶ ${esc(v.title)}</span></button>`).join("")}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-happrove="${esc(c.id)}" style="min-height:42px">Looks good</button><button class="btn ghost" data-hblock="${esc(c.id)}" style="min-height:42px;color:var(--red)">Block</button></div></div>`).join("")
        : `<p class="mute">No new channels. The collector suggests new ones every few hours.</p>`}</div></div>`;
  }
  function overlayMsg(title, text, btn) { return `<section class="tt-slide tt-empty"><div><h2 style="color:#fff;margin:0 0 8px">${title}</h2><p style="color:#ddd;max-width:34ch;margin:0 auto 16px">${text}</p>${btn || ""}</div></section>`; }
  function view() {
    const tabs = () => `<div class="tt-tabs" style="padding-right:${(acct().admin || canAdd()) && H.ready ? 160 : H.ready ? 60 : 10}px">${CATS.map(c => `<button data-hcat="${c[0]}" aria-pressed="${H.cat === c[0]}">${c[1]}</button>`).join("")}</div>`;
    const reviewer = acct().admin || canAdd(), pend = reviewer && H.ready ? (acct().admin ? pendingChannels().length : 0) + suggestions().length : 0;
    const addBtn = (reviewer && H.ready ? `<button class="tt-review" data-h="review" aria-label="Review">Review${pend ? ` <b>${pend}</b>` : ""}</button>` : "") + (H.ready ? `<button class="tt-add" data-h="add" aria-label="Add or suggest a video">＋</button>` : "");
    let body;
    if (!H.ready && !H.why) start();
    const fl = feedList();
    if (fl.length) body = fl.map(slide).join("");
    else if (H.why === "noconfig") body = overlayMsg("Videos aren't switched on", "The app owner needs to finish setup.");
    else if (H.why === "signedout") body = overlayMsg("Sign in to watch", "Not signed in in this app. On iPhone, an app added to the Home Screen keeps its own sign-in, separate from Safari: sign in here once.", `<button class="btn" data-account="1">Sign in</button>`);
    else if (H.why === "nojoin") body = overlayMsg("Almost there", `Signed in as ${esc(acct().name || "you")}, but your account isn't set up for videos yet. Close the app completely and open it again. If this stays, ask the app admin.`, `<button class="btn" data-account="1">Account</button>`);
    else if (H.why) body = overlayMsg("Videos could not load", "Check your connection. If you're the admin, make sure update-3 was run in Supabase.", `<button class="btn" data-h="retry">Try again</button>`);
    else if (!H.ready) body = overlayMsg("Loading videos…", "");
    else { body = overlayMsg("No videos yet", H.cat !== "all" && H.list.length ? "Nothing in this category yet. Try “For you”." : acct().admin ? (pend ? "The collector found " + pend + " channel" + (pend > 1 ? "s" : "") + " for you to check. Approve the Ethiopian Orthodox ones and their videos appear here." : "Videos appear once the collector runs and you approve EOTC channels. You can also add one with ＋.") : "Seen a good EOTC video on TikTok, Instagram, Facebook or YouTube? Tap ＋ to suggest it.", acct().admin && pend ? `<button class="btn" data-h="review">Review channels</button>` : ""); }
    return `<div class="tt-feed" id="ttFeed">${body}</div>${tabs()}${addBtn}${H.msg ? `<div class="tt-toast">${esc(H.msg)}</div>` : ""}${H.add ? addSheet() : ""}${H.menu ? menuSheet() : ""}${H.review ? reviewSheet() : ""}`;
  }
  const IN = "width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px";
  function addSheet() {
    const f = H.form;
    return `<div class="tt-sheet"><div class="tt-sheet-box"><h3 style="margin:0 0 10px">${canAdd() ? "Add a video" : "Suggest a video"}</h3><div style="display:grid;gap:10px">
      <label>Title<input id="h_title" value="${esc(f.title)}" placeholder="e.g. Timket wereb, Gondar" style="${IN}"></label>
      <label>Type<select id="h_cat" style="${IN}">${CATS.slice(1).map(c => `<option value="${c[0]}" ${f.cat === c[0] ? "selected" : ""}>${c[1]}</option>`).join("")}</select></label>
      <label>Link<input id="h_link" value="${esc(f.link)}" placeholder="Paste a TikTok, Instagram, Facebook, YouTube, Vimeo or Telegram link" inputmode="url" style="${IN}"></label>
      <p class="note" style="margin:-4px 0 0">In the app, tap <b>Share → Copy link</b>, then paste it here. Please share only Ethiopian Orthodox content, 3 minutes or less.</p>
      <button class="btn" data-h="addlink" ${H.busy ? "disabled" : ""}>${canAdd() ? "Add to the feed" : "Suggest this video"}</button>
      ${canAdd() ? "" : `<p class="note" style="margin:0">Suggestions appear after the app admin or a priest approves them.</p>`}
      ${canAdd() ? `<label class="btn red" style="cursor:pointer;${H.busy ? "opacity:.5;pointer-events:none" : ""}">⇪ Upload a video from this phone<input type="file" accept="video/*" class="vh" data-hfile="1"></label>` : ""}
      ${H.busy ? `<p class="note" style="margin:0">${esc(H.busy)}</p>` : `<p class="note" style="margin:0">Videos must be 3 minutes or less (uploads up to 50 MB). Only add videos you recorded or may share.</p>`}
      <button class="btn ghost" data-h="cancel">Close</button></div></div></div>`;
  }
  function menuSheet() {
    const v = findV(H.menu); if (!v) return "";
    return `<div class="tt-sheet" data-h="closemenu"><div class="tt-sheet-box"><b style="display:block;margin-bottom:10px">${esc(v.title)}</b>
      <button class="btn ghost wide" data-hhide="${esc(v.id)}">Hide this video</button>
      ${v.channelId && acct().admin ? `<button class="btn ghost wide" data-hblock="${esc(v.channelId)}" style="margin-top:8px;color:var(--red)">Block channel “${esc(v.channel || "")}”</button>` : ""}
      <p class="note" style="margin:8px 0">Hidden videos and blocked channels never come back, also not from the automatic collector.</p>
      <button class="btn wide" data-h="closemenu" style="margin-top:4px">Cancel</button></div></div>`;
  }
  function draw() {
    if (!root || !root.isConnected) return;
    const a = document.activeElement; if (a && root.contains(a) && /INPUT|SELECT/.test(a.tagName) && a.type !== "file") { clearTimeout(draw.t); draw.t = setTimeout(draw, 800); return; }
    if (H.playing && !H.add && !H.menu && !H.review && root.querySelector("iframe")) { clearTimeout(draw.t); draw.t = setTimeout(draw, 3000); return; } // never interrupt a video that is playing
    const feed = document.getElementById("ttFeed"), top = feed ? feed.scrollTop : 0;
    root.innerHTML = view();
    const nf = document.getElementById("ttFeed"); if (nf) nf.scrollTop = top;
    root.querySelectorAll("video[data-vurl]").forEach(v => { if (!v.getAttribute("src")) window.__mediaUrl && window.__mediaUrl(v.dataset.vurl).then(u => { v.src = u; }).catch(() => {}); if (v.dataset.vposter && !v.getAttribute("poster")) window.__mediaUrl(v.dataset.vposter).then(u => { v.poster = u; }).catch(() => {}); v.muted = !H.sound; });
    watch();
  }
  function watch() { // play the uploaded video in view, stop everything that scrolls away
    if (io) io.disconnect();
    const feed = document.getElementById("ttFeed"); if (!feed || !("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(es => es.forEach(e => {
      const id = e.target.dataset.vid, vid = e.target.querySelector("video");
      if (e.isIntersecting && e.intersectionRatio > .6) { H.active = id; if (vid) { vid.muted = !H.sound; vid.play().catch(() => {}); } }
      else { if (vid) vid.pause(); if (H.playing === id) { H.playing = null; const f = e.target.querySelector("iframe"); if (f) { e.target.outerHTML = slide(findV(id) || {id}); watch(); } } }
    }), {root:feed, threshold:[0, .6, 1]});
    feed.querySelectorAll(".tt-slide[data-vid]").forEach(s => io.observe(s));
  }
  const flash = m => { H.msg = m; draw(); setTimeout(() => { if (H.msg === m) { H.msg = ""; draw(); } }, 2500); };
  async function saveBlock(fn) { const b = {ids:[...(H.block.ids || [])], channels:[...(H.block.channels || [])], approved:[...(H.block.approved || [])]}; fn(b); H.block = b; await H.db.doc("config/video-block").set(b); }
  async function save(extra) {
    const f = H.form, a = acct();
    await H.db.collection("videos").add(Object.assign({title:f.title.trim().slice(0, 120), cat:f.cat, by:a.name || "", byId:a.uid || "", created:Date.now()}, extra));
    H.form = {title:"", cat:f.cat, link:""}; H.add = false; H.busy = ""; flash("Video added");
  }
  async function posterOf(file) {
    return new Promise(res => { try { const v = document.createElement("video"), url = URL.createObjectURL(file); let done = false; const fin = x => { if (done) return; done = true; URL.revokeObjectURL(url); res(x); };
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
      v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); } catch(e) { fin(null); } };
      v.onseeked = () => { try { const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas"); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => fin({blob:b ? new File([b], "poster.jpg", {type:"image/jpeg"}) : null, w:v.videoWidth, h:v.videoHeight, secs:v.duration || 0}), "image/jpeg", 0.8); } catch(e) { fin(null); } };
      v.onerror = () => fin(null); setTimeout(() => fin(null), 8000); } catch(e) { res(null); } });
  }
  async function onClick(e) {
    const t = e.target.closest("[data-hcat],[data-hplay],[data-h],[data-hlike],[data-hshare],[data-hsound],[data-hmenu],[data-hhide],[data-hblock],[data-tap],[data-happrove],[data-hprev],[data-hok],[data-hno]"); if (!t) return;
    const d = t.dataset;
    if (d.h === "review") { H.review = true; H.menu = null; H.playing = null; return draw(); }
    if (d.h === "closereview") { H.review = false; H.preview = null; return draw(); }
    if (d.hprev) { H.preview = d.hprev; return draw(); }
    if (d.hok) { try { await H.db.doc("videos/" + d.hok).update({status:"ok", created:Date.now()}); flash("Approved"); } catch(err) { flash("Could not approve (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.hno) { try { await H.db.doc("videos/" + d.hno).delete(); flash("Rejected"); } catch(err) { flash("Could not reject (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.h === "approveall") { const ids = pendingChannels().map(c => c.id); if (!ids.length || !confirm("Mark all " + ids.length + " channels as checked? You can still hide a video or block a channel later.")) return; try { await saveBlock(b => ids.forEach(id => { if (!b.approved.includes(id)) b.approved.push(id); })); flash(ids.length + " channels marked as checked"); } catch(err) { flash("Could not approve (" + ((err && (err.message || err.code)) || "error") + ")"); } return draw(); }
    if (d.happrove) { try { await saveBlock(b => { if (!b.approved.includes(d.happrove)) b.approved.push(d.happrove); }); flash("Channel approved"); } catch(err) { flash("Could not approve (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.h === "closemenu" && e.target !== t && t.classList.contains("tt-sheet")) return; // taps inside the sheet
    if (d.hcat) { H.cat = d.hcat; H.playing = null; try { localStorage.setItem("geez-home-cat", H.cat); } catch(err) {} draw(); const f = document.getElementById("ttFeed"); if (f) f.scrollTop = 0; return; }
    if (d.hplay) { H.playing = d.hplay; const s = root.querySelector(`.tt-slide[data-vid="${CSS.escape(d.hplay)}"]`); if (s) { s.outerHTML = slide(findV(d.hplay)); watch(); } return; }
    if (d.tap) { const v = t; if (v.paused) v.play().catch(() => {}); else v.pause(); return; }
    if (d.hsound) { H.sound = !H.sound; root.querySelectorAll("video").forEach(v => { v.muted = !H.sound; }); const cur = root.querySelector(`.tt-slide[data-vid="${CSS.escape(H.active || "")}"] video`); if (cur && H.sound) cur.play().catch(() => {}); root.querySelectorAll("[data-hsound]").forEach(b => b.innerHTML = `<span>${H.sound ? "🔊" : "🔇"}</span><small>${H.sound ? "Sound" : "Muted"}</small>`); return; }
    if (d.hlike) { likes[d.hlike] = !likes[d.hlike]; if (!likes[d.hlike]) delete likes[d.hlike]; try { localStorage.setItem("geez-likes", JSON.stringify(likes)); } catch(err) {} const on = !!likes[d.hlike]; t.setAttribute("aria-pressed", on); t.querySelector("span").textContent = on ? "♥" : "♡"; t.querySelector("span").style.color = on ? "#ff3b5c" : "#fff"; return; }
    if (d.hshare) { const v = findV(d.hshare); if (!v) return; const url = v.link || (v.yt ? "https://youtu.be/" + v.yt : location.href.split("#")[0]); try { if (navigator.share) await navigator.share({title:v.title, url}); else { await navigator.clipboard.writeText(url); flash("Link copied"); } } catch(err) {} return; }
    if (d.hmenu) { H.menu = d.hmenu; return draw(); }
    if (d.h === "closemenu") { H.menu = null; return draw(); }
    if (d.hhide) { const v = findV(d.hhide); H.menu = null; try { if (v && (v.auto || v.yt && /^st_/.test(v.id))) await saveBlock(b => b.ids.push(v.id)); else if (v) { await H.db.doc("videos/" + v.id).delete(); if (v.url && H.assets && H.assets.removeMedia) { H.assets.removeMedia(v.url); if (v.poster) H.assets.removeMedia(v.poster); } } flash("Video hidden"); } catch(err) { flash("Could not hide (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.hblock) { H.menu = null; H.preview = null; try { await saveBlock(b => { b.channels.push(d.hblock); b.approved = b.approved.filter(c => c !== d.hblock); }); flash("Channel blocked"); } catch(err) { flash("Could not block (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.h === "retry") { H.why = ""; H.started = false; return draw(); }
    if (d.h === "add") { H.add = true; return draw(); }
    if (d.h === "cancel") { H.add = false; return draw(); }
    if (d.h === "addlink") {
      const id = ytId(H.form.link); if (!H.form.title.trim()) return flash("Give the video a title");
      const p = parseLink(H.form.link);
      if (p && p.needsFull) return flash("Short TikTok links can't be read. Open it, then copy the full link from the browser.");
      if (!p) return flash("That link isn't from TikTok, Instagram, Facebook, YouTube, Vimeo or Telegram.");
      const dup = H.list.find(v => (v.pid || v.yt) === p.pid); if (dup) return flash(dup.status === "pending" ? "Already suggested, waiting for approval" : "That video is already in the feed");
      H.busy = canAdd() ? "Adding…" : "Sending suggestion…"; draw();
      try { await save(Object.assign({platform:p.platform, pid:p.pid, link:H.form.link.trim().slice(0, 400), vertical:!!p.vertical, status:canAdd() ? "ok" : "pending"}, p.kind ? {kind:p.kind} : {}, p.platform === "youtube" ? {yt:p.pid} : {})); if (!canAdd()) flash("Thanks! Your suggestion was sent for approval"); } catch(err) { H.busy = ""; flash("Could not add (" + ((err && (err.message || err.code)) || "error") + ")"); }
    }
  }
  async function onChange(e) {
    const t = e.target;
    if (t.id === "h_title") H.form.title = t.value; if (t.id === "h_cat") H.form.cat = t.value; if (t.id === "h_link") H.form.link = t.value;
    if (e.type === "change" && t.dataset.hfile && t.files[0]) {
      const file = t.files[0];
      if (!H.form.title.trim()) return flash("Give the video a title first");
      if (file.size > 50 * 1024 * 1024) return flash("That video is " + Math.round(file.size / 1048576) + " MB; the limit is 50 MB");
      if (!H.assets || !H.assets.uploadMedia) return flash("Uploads need the database update (update-2)");
      H.busy = "Uploading… this can take a minute on mobile data."; draw();
      try { const p = await posterOf(file);
        if (p && p.secs > 180.5) { H.busy = ""; return flash("Videos must be 3 minutes or less (this one is " + Math.floor(p.secs / 60) + ":" + String(Math.round(p.secs % 60)).padStart(2, "0") + "). Trim it in Photos → Edit."); }
        const up = await H.assets.uploadMedia(file); let poster = ""; if (p && p.blob) { try { poster = (await H.assets.uploadMedia(p.blob)).url; } catch(err) {} }
        await save({url:up.url, mime:file.type || "video/mp4", poster, w:p ? p.w : 0, h:p ? p.h : 0, secs:p ? Math.round(p.secs) : 0, vertical:p ? p.h > p.w : false}); }
      catch(err) { H.busy = ""; flash("Upload failed: " + ((err && (err.message || err.code)) || "error")); }
    }
  }
  return {
    mount(el) { root = el; root.addEventListener("click", onClick); root.addEventListener("input", onChange); root.addEventListener("change", onChange); draw(); },
    stop() { if (io) io.disconnect(); root && root.querySelectorAll("video").forEach(v => v.pause()); },
    _ytId:ytId, _parse:parseLink, _embed:embedUrl
  };
})();
