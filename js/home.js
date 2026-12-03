// Home: a full-screen vertical video feed (swipe up for the next video), EOTC videos only.
// Sources: videos the collector finds on YouTube (played in YouTube's embedded player) and videos priests/admins add.
// Stored in shared documents: videos/<id> {title, cat, yt?|url?, channel?, channelId?, by?, byId?, created, auto?}
var HOME = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const CATS = [["all","For you"],["faith","Faith"],["wereb","Wereb"],["zema","Zema"],["aquaquam","Aquaquam"],["kidase","Kidase"],["mezmur","Mezmur"],["teaching","Teachings"],["feast","Feasts"]];
  // top tabs stay short on a phone; the rest are under "More"
  const TOP = [["all","For you"],["following","Following"],["zema","Zema"],["wereb","Wereb"],["aquaquam","Aquaquam"],["teaching","Teachings"]];
  const CHANT = ["zema", "wereb", "aquaquam", "kidase"]; // categories with a "Learn & Practise" action
  // feed preferences, follows and "not interested" stay on this phone (and sync with your account)
  const PREF_KEY = "geez-feed-prefs", prefs = Object.assign({order:"mix", personal:true, lowdata:false, hide:[]}, (() => { try { return JSON.parse(localStorage.getItem("geez-feed-prefs") || "{}"); } catch(e) { return {}; } })());
  const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
  const H = {db:null, assets:null, ready:false, why:"", list:[], cat:"all", active:null, playing:null, sound:false, add:false, form:{title:"", cat:"wereb", link:""}, busy:"", msg:"", menu:null, block:{ids:[], channels:[], approved:[]}, review:false, preview:null, started:false};
  const likes = (() => { try { return JSON.parse(localStorage.getItem("geez-likes") || "{}"); } catch(e) { return {}; } })();
  const store = k => { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch(e) { return {}; } };
  const saved = store("geez-saved"), likedMeta = store("geez-liked-meta"), follows = store("geez-follows"), notint = store("geez-notint");
  // where you stopped in longer videos (over 1 minute), so they resume; kept for the 50 most recent
  const vpos = store("geez-vpos");
  const fmtT = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  function savePos(yt, t, d) { if (!yt || !(d > 60)) return; if (t < 10 || t > d - 15) { if (vpos[yt]) { delete vpos[yt]; put("geez-vpos", vpos); } return; }
    vpos[yt] = {t:Math.round(t), d:Math.round(d), at:Date.now()}; const ks = Object.keys(vpos).sort((a, b) => vpos[b].at - vpos[a].at); ks.slice(50).forEach(k => delete vpos[k]); put("geez-vpos", vpos); }
  const lists = store("geez-playlists"); // {id: {name, items:[snap + id], at}} or {del:true, at}; sync keeps the newer copy of each whole
  const liveLists = () => Object.entries(lists).filter(([, x]) => x && !x.del && x.name).sort((a, b) => b[1].at - a[1].at);
  const saveLists = () => put("geez-playlists", lists);
  const plOf = c => c && c.startsWith("pl:") && lists[c.slice(3)] && !lists[c.slice(3)].del ? lists[c.slice(3)] : c && c.startsWith("sp:") ? (H.shared || []).find(x => x.id === c.slice(3)) || null : null;
  // playlists a priest shared with me or my class (update-16); fetched when the Playlists panel opens
  async function loadShared() {
    if (!window.GEEZ_SB || H.sharedBusy) return; H.sharedBusy = true;
    try { if (window.SOCIAL && !SOCIAL.ready()) { SOCIAL.start(); for (let i = 0; i < 25 && !SOCIAL.ready(); i++) await new Promise(r => setTimeout(r, 200)); }
      const r = await GEEZ_SB.from("shared_playlists").select("*").order("updated_at", {ascending:false}).limit(100);
      H.sharedErr = r.error ? (/relation|shared_playlists|schema cache/i.test(r.error.message) ? "setup" : "error") : ""; H.shared = r.error ? [] : r.data || [];
      const t = await GEEZ_SB.from("playlist_targets").select("*"); H.ptargets = t.error ? [] : t.data || [];
    } catch(e) { H.sharedErr = "error"; }
    H.sharedBusy = false; if (H.panel === "lists" || H.panel === "pledit" || (H.cat || "").startsWith("sp:")) draw();
  }
  const SO = () => window.SOCIAL && SOCIAL.ready() ? SOCIAL._S : null;
  const amPriest = () => !!(window.SOCIAL && SOCIAL.ready() && SOCIAL.isPriest());
  const creator = v => v && (v.channelId ? "yt:" + v.channelId : v.byId ? "u:" + v.byId : "");
  const put = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
  function reloadStores() { [[likes, "geez-likes"], [saved, "geez-saved"], [likedMeta, "geez-liked-meta"], [follows, "geez-follows"], [notint, "geez-notint"], [lists, "geez-playlists"], [vpos, "geez-vpos"]].forEach(([o, k]) => { Object.keys(o).forEach(x => delete o[x]); Object.assign(o, store(k)); }); }
  function snap(v) { const c = v.card; return c ? {at:Date.now(), kind:c.kind, label:c.label, title:c.head || c.cite || c.label, g:c.geez || c.g || "", text:String(c.text || "").slice(0, 160)} : {at:Date.now(), kind:"video", title:v.title, yt:v.yt || "", by:v.channel || v.by || "", cat:v.cat || "", ch:creator(v)}; }
  function setLike(id, on) { const v = findV(id); if (on) { likes[id] = true; if (v) likedMeta[id] = snap(v); } else { delete likes[id]; delete likedMeta[id]; } put("geez-likes", likes); put("geez-liked-meta", likedMeta);
    root && root.querySelectorAll(`[data-hlike="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute("aria-pressed", on); const sp = b.querySelector("span"); sp.textContent = on ? "♥" : "♡"; sp.style.color = on ? "#ff3b5c" : "#fff"; if (on) { sp.classList.remove("tt-pop"); void sp.offsetWidth; sp.classList.add("tt-pop"); } }); }
  function burst(x, y, host) { const h = document.createElement("div"); h.className = "tt-burst"; h.textContent = "♥"; h.style.left = x + "px"; h.style.top = y + "px"; host.appendChild(h); setTimeout(() => h.remove(), 900); }
  const saveBtn = v => { const on = !!saved[v.id]; return `<button data-hsave="${esc(v.id)}" aria-label="Save" aria-pressed="${on}"><span style="color:${on ? "#f2b632" : "#fff"}">${on ? "★" : "☆"}</span><small>${on ? "Saved" : "Save"}</small></button>`; };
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
      db.collection("videos").orderBy("created", "desc").limit(1500).onSnapshot(s => { H.list = s.docs.map(d => Object.assign({id:d.id}, d.data())); const first = !H.ready; H.ready = true; if (first && !H.active) H.order = null; else mergeOrder(); draw(); }, () => { H.why = "error"; draw(); });
      db.doc("config/video-block").onSnapshot(s => { if (s.exists) { H.block = Object.assign({ids:[], channels:[], approved:[], featured:[]}, s.data()); draw(); } }, () => {});
    } catch(e) { H.why = "error"; draw(); }
  }
  const cards = () => (window.FEED_CARDS ? FEED_CARDS() : []);
  const findV = id => H.list.find(x => x.id === id) || (window.STARTER_VIDEOS || []).find(x => x.id === id) || (/^tc_/.test(id || "") ? cards().find(x => x.id === id) : null);
  const cKey = v => v.yt ? "yt:" + v.yt : v.pid ? (v.platform || "v") + ":" + String(v.pid).slice(0, 60) : v.id;
  // ---- order: a fresh shuffle every time the app opens or the feed is refreshed; videos you haven't seen come first ----
  const SEEN_KEY = "geez-seen-videos";
  const seen = (() => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}"); } catch(e) { return {}; } })();
  const broken = (() => { try { return JSON.parse(localStorage.getItem("geez-broken-videos") || "{}"); } catch(e) { return {}; } })();
  function markSeen(id) { if (!id || seen[id]) return; seen[id] = Date.now(); const k = Object.keys(seen); if (k.length > 6000) k.sort((a, b) => seen[a] - seen[b]).slice(0, k.length - 5000).forEach(x => delete seen[x]); try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch(e) {} }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  H.seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0; H.order = null; H.shown = 24;
  const visible = v => v && !notint[v.id] && !(prefs.hide || []).includes(v.cat) && v.status !== "pending" && !(v.secs > 180) && !broken[v.id] && !(H.block.ids || []).includes(v.id) && !(v.channelId && (H.block.channels || []).includes(v.channelId));
  function pool() { const have = new Set(H.list.map(v => v.yt).filter(Boolean)); return H.list.concat((window.STARTER_VIDEOS || []).filter(v => !have.has(v.yt))).filter(visible); }
  // ---- ranking: transparent and simple. why() explains each video in words. ----
  function interests() { // how many videos of each category and creator you liked, saved or practised
    const cat = {}, ch = {}, add = (c, k, n) => { if (c) cat[c] = (cat[c] || 0) + n; if (k) ch[k] = (ch[k] || 0) + n; };
    Object.values(saved).forEach(x => add(x.cat, x.ch, 2)); Object.keys(likes).forEach(id => { const m = likedMeta[id] || {}, v = m.cat ? m : findV(id); if (v) add(v.cat, v.ch || creator(v), 1); });
    Object.values(notint).forEach(x => { if (x && x.ch) ch[x.ch] = (ch[x.ch] || 0) - 3; });
    try { Object.values(JSON.parse(localStorage.getItem("geez-vp") || "{}")).forEach(x => add(x.cat, x.ch, 3)); } catch(e) {}
    return {cat, ch};
  }
  function seasonWords() { // today's feast name (Ge'ez), used to lift matching titles
    try { const f = window.__geez && __geez.plan && __geez.plan().feast; const w = f ? String(f.g || f.name || "").split(/[\s፡]+/).filter(x => x.length >= 3) : []; return w.slice(0, 3); } catch(e) { return []; }
  }
  function score(v, I, sw) { // returns [weight, reasons]
    const now = Date.now(), why = []; let w = 1;
    if (v.created && now - v.created < 14 * 864e5) { w += 1.5; why.push("new this fortnight"); }
    if (v.vertical) w += .8; if (v.byId) { w += 1; why.push("added by a member of the app"); }
    if (prefs.personal) {
      const c = I.cat[v.cat] || 0, k = I.ch[creator(v)] || 0;
      if (c > 0) { w *= 1 + Math.min(1.5, c * 0.12); why.push("you liked, saved or practised " + ((CATS.find(x => x[0] === v.cat) || [0, v.cat])[1]) + " videos"); }
      if (follows[creator(v)]) { w += 2.5; why.push("you follow " + (v.channel || v.by || "this creator")); }
      else if (k > 0) { w += Math.min(2, k * 0.3); why.push("you liked videos from this creator"); } else if (k < 0) { w *= 0.25; why.push("shown less: you marked a video from this creator Not interested"); }
    }
    if (sw.length && sw.some(x => (v.title || "").includes(x))) { w += 2; why.push("its title matches today's feast"); }
    return [w, why];
  }
  // featured by the admin (config/video-block.featured: [{id, until}]): shown first in For you until seen
  const featured = () => (H.block.featured || []).filter(f => f.until > Date.now() && !(f.from > Date.now())).map(f => f.id);
  const featLater = v => (H.block.featured || []).find(f => f.id === v.id && f.from > Date.now());
  const isFeat = v => v && featured().includes(v.id);
  function buildOrder() { // weighted shuffle: unseen before seen; personal and seasonal weights when switched on
    const r = rng(H.seed), snap = H.seenSnap || (H.seenSnap = Object.assign({}, seen)), I = interests(), sw = seasonWords();
    if (prefs.order === "new") { H.order = pool().slice().sort((a, b) => (b.created || 0) - (a.created || 0)).map(v => v.id); return; }
    H.order = pool().map(v => { const w = prefs.order === "shuffle" ? 1 : score(v, I, sw)[0]; return {id:v.id, k:(snap[v.id] ? 1e6 : 0) - Math.log(r() || 1e-9) / w}; }).sort((a, b) => a.k - b.k).map(x => x.id);
  }
  function mergeOrder() { // videos that arrive while you watch slot in right after the current one
    if (!H.order) return buildOrder();
    const have = new Set(H.order), fresh = pool().filter(v => !have.has(v.id)).map(v => v.id); if (!fresh.length) return;
    const at = Math.max(0, H.order.indexOf(H.active) + 1); H.order.splice(at, 0, ...fresh);
  }
  function cardOrder() { // faith cards: same fresh-shuffle rules as videos (unseen first)
    const r = rng(H.seed ^ 0x9e3779b9), snap = H.seenSnap || seen, cs = cards();
    if (!H.corder || H.corder.n !== cs.length) { H.corder = cs.map(c => ({id:c.id, k:(snap[c.id] ? 1e6 : 0) + r()})).sort((a, b) => a.k - b.k).map(x => x.id); H.corder.n = cs.length; }
    const byId = new Map(cs.map(c => [c.id, c])); return H.corder.map(id => byId.get(id)).filter(Boolean);
  }
  function feedList() { let l = feedList0();
    if (H.cat === "all") { const snap0 = H.seenSnap || seen, f = featured().filter(id => !snap0[id]).map(findV).filter(v => v && visible(v)); if (f.length) l = f.concat(l.filter(x => !f.includes(x))); }
    if (!H.pinned) return l; const p = findV(H.pinned); return p ? [p].concat(l.filter(x => x.id !== p.id)) : l; }
  function feedList0() {
    if (!H.order) buildOrder();
    if (H.cat === "faith") return cardOrder();
    if (H.cat.startsWith("sp:")) { const L = plOf(H.cat); if (!L && !H.shared) loadShared(); return L ? L.items.map(x => findV(x.id)).filter(v => v && !v.card) : []; }
    if (H.cat.startsWith("ch:")) { const k = H.cat.slice(3); return pool().filter(v => !v.card && creator(v) === k).sort((a, b) => (b.created || 0) - (a.created || 0)); }
    if (H.cat.startsWith("pl:")) { const L = plOf(H.cat); return L ? L.items.map(x => findV(x.id)).filter(v => v && !v.card) : []; }
    const byId = new Map(pool().map(v => [v.id, v])), vids = H.order.map(id => byId.get(id)).filter(v => v && (H.cat === "all" || (H.cat === "following" ? !!follows[creator(v)] : v.cat === H.cat)));
    if (H.cat !== "all") return vids;
    const cs = cardOrder(), out = []; let k = 0; // For you: a faith card after every 3 videos
    vids.forEach((v, i) => { out.push(v); if (i % 3 === 2 && k < cs.length) out.push(cs[k++]); });
    if (!vids.length) return cs; while (k < cs.length && out.length < 40) out.push(cs[k++]);
    return out;
  }
  // the starter video list is only needed once the feed opens, so it is not part of the first page load
  let starterP = null;
  function loadStarter() { if (window.STARTER_VIDEOS || starterP) return; starterP = new Promise(res => { const sc = document.createElement("script"); sc.src = "js/starter-videos.js"; sc.onload = () => { H.order = null; if (root && root.isConnected) draw(); res(); }; sc.onerror = () => { starterP = null; res(); }; document.head.appendChild(sc); }); }
  function onKey(e) { // desktop: ↑/↓ or j/k to move, m for sound
    if (!root || !root.isConnected || H.add || H.menu || H.panel || H.review || H.cmt) return;
    if (/input|textarea|select/i.test((e.target && e.target.tagName) || "")) return;
    const f = document.getElementById("ttFeed"); if (!f) return;
    if (e.key === "ArrowDown" || e.key === "j" || e.key === "PageDown") { e.preventDefault(); f.scrollBy({top:f.clientHeight, behavior:"smooth"}); }
    else if (e.key === "ArrowUp" || e.key === "k" || e.key === "PageUp") { e.preventDefault(); f.scrollBy({top:-f.clientHeight, behavior:"smooth"}); }
    else if (e.key === "m") { const b = root.querySelector("[data-hsound]"); if (b) b.click(); }
  }
  document.addEventListener("keydown", onKey);
  function refresh(note) {
    H.pinned = null; H.seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0; H.seenSnap = Object.assign({}, seen); H.order = null; H.corder = null; H.shown = 24; H.playing = null; H.active = null;
    pausePlayer(); draw(); const f = document.getElementById("ttFeed"); if (f) f.scrollTop = 0; if (note !== false) flash("New videos for you");
  }
  function cardSlide(v) {
    const c = v.card, liked = !!likes[v.id], n = COMMENTS_N(v);
    let inner = "";
    if (c.kind === "quote") inner = `<div class="fc-q">“${esc(c.text)}”</div><div class="fc-cite">— ${esc(c.cite)}${c.ev ? ` <span class="fc-ev">${esc(c.ev)}</span>` : ""}</div>`;
    else if (c.kind === "verse") inner = `<div class="fc-g gz">${esc(c.geez)}</div><div class="fc-tr">${esc(window.__geez ? __geez.translit(c.geez.replace(/[፡።፣፤]/g, " ").replace(/\s+/g, " ").trim()) : "")}</div><div class="fc-q" style="font-size:19px">${esc(c.text)}</div><div class="fc-cite">— ${esc(c.cite)}</div>`;
    else if (c.kind === "prayer") inner = `<div class="fc-h">${esc(c.head)}</div>${c.lines.map(l => `<div class="fc-g gz" style="font-size:24px;margin:8px 0 0">${esc(l[0])}</div><div class="fc-tr">${esc(window.__geez ? __geez.translit(l[0]) : "")} · ${esc(l[1])}</div>`).join("")}<div class="fc-cite">${esc(c.cite || "")}</div>`;
    else if (c.kind === "plan") inner = `<div class="fc-h">${esc(c.head)}</div><p class="fc-p">${esc(c.text)}</p><ol class="fc-ol">${c.list.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
    else inner = `${c.g ? `<div class="fc-g gz" style="font-size:24px">${esc(c.g)}</div>` : ""}<div class="fc-h">${esc(c.head || "")}</div>${c.sub ? `<div class="fc-cite" style="margin:0 0 8px">${esc(c.sub)}</div>` : ""}<p class="fc-p">${esc(c.text)}</p>${c.ev ? `<span class="fc-ev">${esc(c.ev)}</span>` : ""}`;
    return `<section class="tt-slide fc-slide fc-${esc(c.kind)}" data-vid="${esc(v.id)}"><div class="tt-stage fc-stage"><div class="fc-in"><div class="fc-label">${esc(c.label)}</div>${inner}
        ${c.more ? `<button class="fc-more" data-hmore="${esc(v.id)}">${esc(c.moreLabel || "Read more")} ›</button>` : ""}</div></div>
      <div class="tt-bar"><div class="tt-info"><b class="tt-by">Ge'ez Daily · Faith</b><p class="tt-title">${esc(c.head || c.cite || c.label)}</p></div>
      <div class="tt-actions">
        <button data-hlike="${esc(v.id)}" aria-label="Like" aria-pressed="${liked}"><span style="color:${liked ? "#ff3b5c" : "#fff"}">${liked ? "♥" : "♡"}</span><small>Like</small></button>
        <button data-hcmt="${esc(v.id)}" aria-label="Comments"><span>💬</span><small data-ccount="${esc(cKey(v))}">${n}</small></button>
        <button data-hshare="${esc(v.id)}" aria-label="Share"><span>↗</span><small>Share</small></button>
        ${saveBtn(v)}
      </div></div></section>`;
  }
  const COMMENTS_N = v => { const n = window.COMMENTS && COMMENTS.cached(cKey(v)); return n ? String(n) : "Comment"; };
  function slide(v) {
    if (v.card) return cardSlide(v);
    const liked = !!likes[v.id], cat = (CATS.find(c => c[0] === v.cat) || ["", ""])[1], by = v.channel || v.by || "";
    let media;
    if (v.yt) { // YouTube's own player is laid over this area when the video is on screen (nothing of ours covers it)
      media = H.playing === v.id && !YT_OK
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.yt)}?autoplay=1&playsinline=1&rel=0&modestbranding=1" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen class="tt-frame tall"></iframe>`
        : `<button class="tt-poster" data-hplay="${esc(v.id)}" aria-label="Play ${esc(v.title)}"><span class="tt-bg" style="background-image:url('https://i.ytimg.com/vi/${esc(v.yt)}/${prefs.lowdata ? "mqdefault" : "hqdefault"}.jpg')"></span><img src="https://i.ytimg.com/vi/${esc(v.yt)}/${prefs.lowdata ? "mqdefault" : "hqdefault"}.jpg" alt="" loading="lazy" class="tt-img"><span class="tt-playbtn">▶</span></button>`;
    } else if (v.platform) {
      media = H.playing === v.id
        ? `<iframe src="${esc(embedUrl(v))}" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen class="tt-frame tall ${v.platform === "instagram" || v.platform === "telegram" ? "card" : ""}"></iframe>`
        : `<button class="tt-poster tt-plat ${esc(v.platform)}" data-hplay="${esc(v.id)}" aria-label="Play ${esc(v.title)}"><span class="tt-plat-name">${esc(PLATFORM[v.platform] || "")}</span><span class="tt-plat-title">${esc(v.title)}</span><span class="tt-playbtn">▶</span></button>`;
    } else {
      const src = window.__mediaUrlNow ? window.__mediaUrlNow(v.url) : "", poster = v.poster && window.__mediaUrlNow ? window.__mediaUrlNow(v.poster) : "";
      media = `<video data-vurl="${esc(v.url)}" ${v.poster ? `data-vposter="${esc(v.poster)}"` : ""} ${src ? `src="${esc(src)}"` : ""} ${poster ? `poster="${esc(poster)}"` : ""} playsinline loop muted preload="metadata" class="tt-video" data-tap="${esc(v.id)}"></video>`;
    }
    const soundBtn = v.platform && !v.yt ? "" : `<button data-hsound="1" aria-label="Sound"><span>${H.sound ? "🔊" : "🔇"}</span><small>${H.sound ? "Sound on" : "Sound"}</small></button>`;
    return `<section class="tt-slide" data-vid="${esc(v.id)}"><div class="tt-stage">${media}</div>
      <div class="tt-bar"><div class="tt-info">${creator(v) ? `<button class="tt-by" data-hcreator="${esc(creator(v))}" style="background:none;border:0;padding:0;color:inherit;font:inherit;font-weight:700;cursor:pointer;text-align:left" aria-label="More from ${esc(by)}">${esc(by)}</button>` : `<b class="tt-by">${esc(by)}</b>`}<p class="tt-title">${esc(v.title)}</p><div>${isFeat(v) ? `<span class="tt-chip" style="background:#c98a06">⭐ Featured</span> ` : ""}${isNew(v) ? `<span class="tt-chip" style="background:#ff3b5c">NEW</span>` : ""}<span class="tt-chip">${esc(cat)}</span>${v.platform && v.platform !== "youtube" ? `<span class="tt-chip">${esc(PLATFORM[v.platform])}</span>` : ""}${v.created ? `<span class="tt-when">${ago(v.created)}</span>` : ""}</div></div>
${CHANT.includes(v.cat) && v.yt ? `<button class="tt-learn" data-hlearn="${esc(v.id)}">🎓 Learn &amp; Practise</button>` : ""}
      <div class="tt-actions">
        <button data-hlike="${esc(v.id)}" aria-label="Like" aria-pressed="${liked}"><span style="color:${liked ? "#ff3b5c" : "#fff"}">${liked ? "♥" : "♡"}</span><small>Like</small></button>
        <button data-hcmt="${esc(v.id)}" aria-label="Comments"><span>💬</span><small data-ccount="${esc(cKey(v))}">${COMMENTS_N(v)}</small></button>
        ${soundBtn}
        <button data-hshare="${esc(v.id)}" aria-label="Share"><span>↗</span><small>Share</small></button>
        ${saveBtn(v)}
        <button data-hmenu="${esc(v.id)}" aria-label="More options"><span>⋯</span><small>More</small></button>
      </div></div></section>`;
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
  function listRows(items, empty) {
    if (!items.length) return `<p class="mute">${empty}</p>`;
    return items.map(([id, x]) => `<button data-hpin="${esc(id)}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer">${x.yt ? `<img src="https://i.ytimg.com/vi/${esc(x.yt)}/default.jpg" alt="" width="64" height="48" loading="lazy" style="border-radius:8px;object-fit:cover;flex:none">` : `<span style="width:64px;text-align:center;font-size:22px">✦</span>`}<span style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.title || "")}</b><span class="note">${esc(x.by || "")}${x.at ? " · " + ago(x.at) : ""}</span></span></button>`).join("");
  }
  // ---------- playlists (on this phone; synced to your account when signed in) ----------
  const thumb = x => x.yt ? `<img src="https://i.ytimg.com/vi/${esc(x.yt)}/default.jpg" alt="" loading="lazy" style="width:64px;height:48px;object-fit:cover;border-radius:6px;flex:none">` : `<span style="width:64px;height:48px;border-radius:6px;background:var(--card);flex:none;display:grid;place-items:center">▶</span>`;
  const plNew = `<div style="display:flex;gap:8px;margin-top:12px"><input id="h_plname" maxlength="60" placeholder="New playlist name, e.g. Kidane Mihret week" aria-label="New playlist name" style="${"flex:1;min-width:0;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"}"><button class="btn" data-h="plnew" style="min-height:44px">Create</button></div>`;
  // ---------- creator page: every approved video from one channel or member ----------
  const creatorName = k => { const v = pool().find(x => creator(x) === k); return v ? v.channel || v.by || "Creator" : "Creator"; };
  function creatorPanel(k) {
    const vs = pool().filter(v => !v.card && creator(v) === k).sort((a, b) => (b.created || 0) - (a.created || 0)), fol = !!follows[k];
    const cats = [...new Set(vs.map(v => (CATS.find(c => c[0] === v.cat) || [0, v.cat])[1]))].filter(Boolean);
    const first = vs[0] || {};
    return `<p class="note" style="margin:0 0 8px">${vs.length} video${vs.length === 1 ? "" : "s"} in the app${cats.length ? " · " + cats.map(esc).join(", ") : ""}${first.channelId ? " · from YouTube" : first.byId ? " · shared by a member" : ""}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${vs.length ? `<button class="btn" data-hcat="ch:${esc(k)}" style="min-height:44px">▶ Play all</button>` : ""}<button class="btn ghost" data-hfollowk="${esc(k)}" aria-pressed="${fol}" style="min-height:44px">${fol ? "✓ Following" : "＋ Follow"}</button>${first.channelId ? `<a class="btn ghost" href="https://www.youtube.com/channel/${esc(first.channelId)}" target="_blank" rel="noopener" style="min-height:44px;display:inline-flex;align-items:center">Open on YouTube ↗</a>` : ""}</div>
      <p class="note" style="margin:0 0 6px">Only videos approved for this app are listed. Credentials are not checked for YouTube channels.</p>` + listRows(vs.map(v => [v.id, snap(v)]), "No videos.");
  }
  function listsPanel() {
    const L = liveLists();
    return (L.length ? L.map(([id, x]) => { const n = x.items.filter(i => findV(i.id)).length; return `<div style="display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:10px 0">${thumb(x.items[0] || {})}<span style="flex:1;min-width:0"><b>${esc(x.name)}</b><br><span class="note">${x.items.length} video${x.items.length === 1 ? "" : "s"}${n < x.items.length ? " · " + (x.items.length - n) + " no longer in the feed" : ""}</span></span><button class="btn" data-hcat="pl:${esc(id)}" ${n ? "" : "disabled"} style="min-height:40px">▶ Play</button><button class="btn ghost" data-hpl="${esc(id)}" style="min-height:40px" aria-label="Edit ${esc(x.name)}">Edit</button></div>`; }).join("")
      : `<p class="mute">No playlists yet. On any video, tap ⋯ More → Add to playlist, or make one here.</p>`) + sharedSection() + plNew + `<p class="note">Playing a playlist shows only its videos, in your order. Kept on this phone and in your account when you're signed in.</p>`;
  }
  function sharedSection() {
    if (H.shared == null) { loadShared(); return ""; }
    const me = SO() && SO().uid, mine = H.shared.filter(x => x.priest_id !== me);
    if (H.sharedErr === "setup") return amPriest() ? `<p class="note" style="margin-top:12px">Sharing playlists with students needs database update 16.</p>` : "";
    if (!mine.length) return "";
    return `<h4 style="margin:16px 0 4px">From your priest</h4>` + mine.map(x => { const n = x.items.filter(i => findV(i.id)).length, who = window.SOCIAL ? SOCIAL.person(x.priest_id).display_name : "";
      return `<div style="display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:10px 0">${thumb(x.items[0] || {})}<span style="flex:1;min-width:0"><b>${esc(x.name)}</b><br><span class="note">${esc(who || "Your priest")} · ${x.items.length} video${x.items.length === 1 ? "" : "s"}</span>${x.note ? `<br><span class="note" style="color:var(--ink)">${esc(x.note)}</span>` : ""}</span><button class="btn" data-hcat="sp:${esc(x.id)}" ${n ? "" : "disabled"} style="min-height:40px">▶ Play</button></div>`; }).join("");
  }
  function shareBox(x) {
    if (!amPriest()) return "";
    if (H.sharedErr === "setup") return `<p class="note" style="margin-top:12px">Sharing with students needs database update 16.</p>`;
    const S = SO(), uid = S.uid, cls = S.classes.filter(c => c.priest_id === uid), st = S.teach.filter(t => t.priest_id === uid && t.status === "accepted").map(t => t.student_id);
    const cur = x.sid ? (H.ptargets || []).filter(t => t.playlist_id === x.sid) : [], pick = H.plshare || (H.plshare = {c:cur.filter(t => t.class_id).map(t => t.class_id), s:cur.filter(t => t.student_id).map(t => t.student_id)});
    if (!cls.length && !st.length) return `<p class="note" style="margin-top:12px">To share this playlist, first have students in Messages → Teaching.</p>`;
    return `<div class="card" style="margin-top:14px"><b>Share with your students</b><p class="note" style="margin:2px 0 8px">They see it under Playlists → From your priest. Sharing again sends your latest order and names.</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px">${cls.map(c => `<label class="chip" style="min-height:40px;gap:6px"><input type="checkbox" data-hplc="${esc(c.id)}" ${pick.c.includes(c.id) ? "checked" : ""}> ✣ ${esc(c.name)}</label>`).join("")}${st.map(id => `<label class="chip" style="min-height:40px;gap:6px"><input type="checkbox" data-hpls="${esc(id)}" ${pick.s.includes(id) ? "checked" : ""}> ${esc(SOCIAL.person(id).display_name)}</label>`).join("")}</div>
      <label class="note" style="display:block;margin-top:8px">Note for students (optional)<input id="h_plnote" maxlength="500" value="${esc(x.note || "")}" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" data-h="plshare" ${H.plbusy ? "disabled" : ""}>${H.plbusy || (x.sid ? "Update shared copy" : "Share")}</button>${x.sid ? `<button class="btn ghost" data-h="plunshare" style="color:var(--red)">Stop sharing</button>` : ""}</div>
      ${x.sid ? `<p class="note" style="margin:6px 0 0">Shared with ${cur.length} ${cur.length === 1 ? "class or student" : "classes or students"}.</p>` : ""}</div>`;
  }
  async function doShare(x, stop) {
    const sb = window.GEEZ_SB; if (!sb) return flash("Not connected");
    const noteIn = document.getElementById("h_plnote"); if (noteIn) x.note = noteIn.value.trim().slice(0, 500);
    H.plbusy = stop ? "Stopping…" : "Sharing…"; draw();
    try {
      if (stop) { const {error} = await sb.from("shared_playlists").delete().eq("id", x.sid); if (error) throw error; delete x.sid; }
      else {
        const pick = H.plshare || {c:[], s:[]}; if (!pick.c.length && !pick.s.length) throw new Error("Choose at least one class or student");
        const row = {name:x.name, note:x.note || "", items:x.items.map(i => ({id:i.id, yt:i.yt || "", title:(i.title || "").slice(0, 200), cat:i.cat || ""})), updated_at:new Date().toISOString()};
        if (x.sid) { const {error} = await sb.from("shared_playlists").update(row).eq("id", x.sid); if (error) throw error; }
        else { const {data, error} = await sb.from("shared_playlists").insert(row).select().single(); if (error) throw error; x.sid = data.id; }
        const del = await sb.from("playlist_targets").delete().eq("playlist_id", x.sid); if (del.error) throw del.error;
        const rows = pick.c.map(c => ({playlist_id:x.sid, class_id:c})).concat(pick.s.map(s2 => ({playlist_id:x.sid, student_id:s2})));
        const ins = await sb.from("playlist_targets").insert(rows); if (ins.error) throw ins.error;
      }
      x.at = Date.now(); saveLists(); H.plbusy = ""; H.plshare = null; H.shared = null; await loadShared(); flash(stop ? "No longer shared" : "Shared with your students");
    } catch(e) { H.plbusy = ""; const m = (e && e.message) || "error"; flash(/relation|shared_playlists|playlist_targets|schema cache/i.test(m) ? "Needs database update 16" : "Could not share: " + m); }
  }
  function plAddPanel() {
    const v = findV(H.plv); if (!v) return `<p class="mute">That video is no longer in the feed.</p>`;
    return `<p class="note" style="margin:0 0 6px">${esc(v.title)}</p>` + liveLists().map(([id, x]) => { const on = x.items.some(i => i.id === v.id); return `<button class="btn ghost wide" data-hpltog="${esc(id)}" aria-pressed="${on}" style="margin-top:8px;text-align:left;display:flex;gap:10px;align-items:center"><span aria-hidden="true" style="width:22px">${on ? "✓" : "＋"}</span><span style="flex:1">${esc(x.name)}</span><span class="note">${x.items.length}</span></button>`; }).join("") + plNew;
  }
  function plEditPanel() {
    const x = lists[H.pledit]; if (!x || x.del) return `<p class="mute">Playlist not found.</p>`;
    return `<label class="note">Name<input id="h_plrename" maxlength="60" value="${esc(x.name)}" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label><button class="btn ghost" data-h="plrename" style="min-height:40px;margin-top:6px">Save name</button>`
      + (x.items.length ? x.items.map((i, k) => `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:8px 0;margin-top:${k ? 0 : 10}px">${thumb(i)}<span style="flex:1;min-width:0;font-size:14px"><span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(i.title || "Video")}</span>${findV(i.id) ? "" : `<br><span class="note">No longer in the feed</span>`}</span><button class="chip" data-hplmv="${k}" data-v="-1" ${k ? "" : "disabled"} aria-label="Move up">↑</button><button class="chip" data-hplmv="${k}" data-v="1" ${k < x.items.length - 1 ? "" : "disabled"} aria-label="Move down">↓</button><button class="chip" data-hplrm="${k}" aria-label="Remove from playlist">✕</button></div>`).join("") : `<p class="mute">Empty. Add videos with ⋯ More → Add to playlist.</p>`)
      + shareBox(x) + `<button class="btn ghost wide" data-h="pldel" style="margin-top:14px;color:var(--red)">${H.plconfirm ? "Tap again to delete “" + esc(x.name) + "”" + (x.sid ? " (students lose it too)" : "") : "Delete playlist"}</button><button class="btn ghost wide" data-hpanel="lists" style="margin-top:8px">‹ All playlists</button>`;
  }
  function plAct(d) {
    const nameIn = id => ((document.getElementById(id) || {}).value || "").trim().slice(0, 60);
    if (d.h === "plnew") { const n = nameIn("h_plname"); if (!n) { flash("Type a name first"); return true; } const id = Date.now().toString(36); lists[id] = {name:n, items:[], at:Date.now()};
      if (H.panel === "pladd") { const v = findV(H.plv); if (v) lists[id].items.push(Object.assign(snap(v), {id:v.id})); flash("Added to " + n); } saveLists(); draw(); return true; }
    if (d.hpltog) { const x = lists[d.hpltog], v = findV(H.plv); if (!x || !v) return true; const k = x.items.findIndex(i => i.id === v.id);
      if (k >= 0) x.items.splice(k, 1); else if (x.items.length >= 200) { flash("A playlist holds up to 200 videos"); return true; } else x.items.push(Object.assign(snap(v), {id:v.id}));
      x.at = Date.now(); saveLists(); flash(k >= 0 ? "Removed from " + x.name : "Added to " + x.name); draw(); return true; }
    if (d.hpl) { H.pledit = d.hpl; H.plconfirm = false; H.plshare = null; if (window.SOCIAL && !SOCIAL.ready()) SOCIAL.start(); if (H.shared == null) loadShared(); H.panel = "pledit"; draw(); return true; }
    const x = lists[H.pledit]; if (!x) return false;
    if (d.hplmv != null) { const k = +d.hplmv, j = k + +d.v; if (j < 0 || j >= x.items.length) return true; [x.items[k], x.items[j]] = [x.items[j], x.items[k]]; x.at = Date.now(); saveLists(); draw(); return true; }
    if (d.hplrm != null) { x.items.splice(+d.hplrm, 1); x.at = Date.now(); saveLists(); draw(); return true; }
    if (d.h === "plshare") { doShare(x); return true; }
    if (d.h === "plunshare") { doShare(x, true); return true; }
    if (d.h === "plrename") { const n = nameIn("h_plrename"); if (n) { x.name = n; x.at = Date.now(); saveLists(); flash("Renamed"); } draw(); return true; }
    if (d.h === "pldel") { if (!H.plconfirm) { H.plconfirm = true; draw(); return true; } if (x.sid && window.GEEZ_SB) GEEZ_SB.from("shared_playlists").delete().eq("id", x.sid).then(() => { H.shared = null; }, () => {}); lists[H.pledit] = {del:true, at:Date.now()}; saveLists(); if (H.cat === "pl:" + H.pledit) { H.cat = "all"; try { localStorage.setItem("geez-home-cat", "all"); } catch(e) {} } H.plconfirm = false; H.panel = "lists"; flash("Playlist deleted"); draw(); return true; }
    return false;
  }
  function panelSheet() {
    const head = t => `<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><h3 style="margin:0;flex:1">${t}</h3><button class="btn ghost" data-hpanel="" style="min-height:38px">Done</button></div>`;
    let h = "";
    if (H.panel === "more") h = head("Browse") + `<div style="display:flex;flex-wrap:wrap;gap:8px">${CATS.filter(c => !TOP.some(t => t[0] === c[0])).map(c => `<button class="chip" data-hcat="${c[0]}" style="min-height:40px">${c[1]}</button>`).join("")}</div>
      <div style="display:grid;gap:8px;margin-top:14px"><button class="btn ghost wide" data-explore="1">⌕ Search videos</button><button class="btn ghost wide" data-hpanel="saved">🔖 Saved</button><button class="btn ghost wide" data-hpanel="lists">▶ Playlists</button>${Object.keys(vpos).length ? `<button class="btn ghost wide" data-hpanel="cont">⏯ Continue watching</button>` : ""}<button class="btn ghost wide" data-hpanel="history">🕘 Watch history</button><button class="btn ghost wide" data-hpanel="feedset">⚙ Feed settings</button>${acct().admin || canAdd() ? `<button class="btn ghost wide" data-hpanel="add">＋ Add a video</button>` : `<button class="btn ghost wide" data-hpanel="add">＋ Suggest a video</button>`}</div>`;
    else if (H.panel === "saved") h = head("Saved") + listRows(Object.entries(saved).filter(([, x]) => x.kind === "video").sort((a, b) => b[1].at - a[1].at), "Nothing saved yet. Tap ☆ Save on a video.");
    else if (H.panel === "history") { const ids = Object.keys(seen).sort((a, b) => seen[b] - seen[a]).slice(0, 80), rows = ids.map(id => { const v = findV(id); return v && !v.card ? [id, Object.assign(snap(v), {at:seen[id]})] : null; }).filter(Boolean);
      h = head("Watch history") + `<p class="note" style="margin:0 0 6px">Kept only on this phone.</p>` + listRows(rows, "No history yet.") + (rows.length ? `<button class="btn ghost wide" data-h="clearhist" style="margin-top:10px">Clear watch history</button>` : ""); }
    else if (H.panel === "feedset") h = head("Feed settings") + `
      <b>Order</b><div class="seg" style="margin:6px 0 4px">${[["mix","For you"],["shuffle","Shuffle"],["new","Newest first"]].map(o => `<button data-hord="${o[0]}" aria-pressed="${prefs.order === o[0]}">${o[1]}</button>`).join("")}</div>
      <p class="note" style="margin:0 0 12px">${prefs.order === "mix" ? "Unseen videos first, lifted by what you like, save, follow and practise, and by today's feast. Tap ⋯ → Why am I seeing this? on any video." : prefs.order === "shuffle" ? "A fresh shuffle of approved videos; nothing personal is used." : "Most recently added first."}</p>
      <label style="display:flex;gap:10px;align-items:center;margin:8px 0"><input type="checkbox" data-hpref="personal" ${prefs.personal ? "checked" : ""} style="width:22px;height:22px"> Use my likes, saves, follows and practice to order For you</label>
      <label style="display:flex;gap:10px;align-items:center;margin:8px 0"><input type="checkbox" data-hpref="lowdata" ${prefs.lowdata ? "checked" : ""} style="width:22px;height:22px"> Low-data mode: smaller pictures, videos start only when you tap</label>
      <b style="display:block;margin-top:12px">Show these categories</b><div style="display:flex;flex-wrap:wrap;gap:8px;margin:6px 0">${CATS.slice(2).map(c => `<label class="chip" style="min-height:40px;gap:6px"><input type="checkbox" data-hshow="${c[0]}" ${(prefs.hide || []).includes(c[0]) ? "" : "checked"}> ${c[1]}</label>`).join("")}</div>
      <button class="btn ghost wide" data-h="resetrec" style="margin-top:12px">Reset recommendations</button><p class="note">Clears likes-based ordering, follows, Not interested and watch history on this phone. Saved videos stay.</p>`;
    else if (H.panel === "lists") h = head("Playlists") + listsPanel();
    else if (H.panel === "creator") h = head(esc(creatorName(H.crk))) + creatorPanel(H.crk);
    else if (H.panel === "cont") { const rows = Object.entries(vpos).sort((a, b) => b[1].at - a[1].at).map(([yt, p]) => { const v = pool().find(x => x.yt === yt); return v ? [v.id, Object.assign(snap(v), {at:p.at, title:v.title + " · stopped at " + fmtT(p.t) + " of " + fmtT(p.d)})] : null; }).filter(Boolean);
      h = head("Continue watching") + `<p class="note" style="margin:0 0 6px">Videos over a minute that you stopped part-way. Kept on this phone and in your account.</p>` + listRows(rows, "Nothing to continue."); }
    else if (H.panel === "pladd") h = head("Add to playlist") + plAddPanel();
    else if (H.panel === "pledit") h = head("Edit playlist") + plEditPanel();
    else if (H.panel === "add") return addSheetFor();
    return `<div class="tt-sheet"><div class="tt-sheet-box" style="max-height:88%">${h}</div></div>`;
  }
  function overlayMsg(title, text, btn) { return `<section class="tt-slide tt-empty"><div><h2 style="color:#fff;margin:0 0 8px">${title}</h2><p style="color:#ddd;max-width:34ch;margin:0 auto 16px">${text}</p>${btn || ""}</div></section>`; }
  function view() {
    const reviewer = acct().admin || canAdd(), pend = reviewer && H.ready ? (acct().admin ? pendingChannels().length : 0) + suggestions().length : 0;
    const top = `<div class="tt-top">${window.STORIES ? STORIES.bubble() : ""}<div class="tt-tabs">${TOP.map(c => `<button data-hcat="${c[0]}" aria-pressed="${H.cat === c[0]}">${c[1]}</button>`).join("")}${TOP.some(c => c[0] === H.cat) ? "" : `<button data-hcat="${esc(H.cat)}" aria-pressed="true">${esc(H.cat.startsWith("ch:") ? "▶ " + creatorName(H.cat.slice(3)) : plOf(H.cat) ? "▶ " + plOf(H.cat).name : (CATS.find(c => c[0] === H.cat) || [0, H.cat])[1])}</button>`}<button data-hpanel="more" aria-label="More categories and feed settings">More ▾</button></div><button class="tt-add tt-search" data-explore="1" aria-label="Search">⌕</button>${reviewer && H.ready ? `<button class="tt-review" data-h="review" aria-label="Review">Review${pend ? ` <b>${pend}</b>` : ""}</button>` : ""}${H.ready ? `<button class="tt-add" data-h="add" aria-label="Add or suggest a video">＋</button>` : ""}</div>`;
    let body;
    if (!H.ready && !H.why) start();
    const fl = feedList();
    if (fl.length) body = `<div class="tt-pull" id="ttPull">↓ Pull for new videos</div>` + fl.slice(0, H.shown).map(slide).join("");
    else if (H.why === "noconfig") body = overlayMsg("Videos aren't switched on", "The app owner needs to finish setup.");
    else if (H.why === "signedout") body = overlayMsg("Sign in to watch", "Not signed in in this app. On iPhone, an app added to the Home Screen keeps its own sign-in, separate from Safari: sign in here once.", `<button class="btn" data-account="1">Sign in</button>`);
    else if (H.why === "nojoin") body = overlayMsg("Almost there", `Signed in as ${esc(acct().name || "you")}, but your account isn't set up for videos yet. Close the app completely and open it again. If this stays, ask the app admin.`, `<button class="btn" data-account="1">Account</button>`);
    else if (H.why) body = overlayMsg("Videos could not load", "Check your connection. If you're the admin, make sure update-3 was run in Supabase.", `<button class="btn" data-h="retry">Try again</button>`);
    else if (!H.ready) body = overlayMsg("Loading videos…", "");
    else body = H.cat.startsWith("ch:") ? overlayMsg("No videos from this creator", "They may have been removed.", `<button class="btn" data-hcat="all">Back to For you</button>`) : H.cat.startsWith("pl:") || H.cat.startsWith("sp:") ? overlayMsg(plOf(H.cat) ? "Nothing to play" : "Playlist not found", plOf(H.cat) ? "The videos in this playlist are no longer in the feed, or the list is empty. Add videos with ⋯ More → Add to playlist." : "It may have been deleted on another device.", `<button class="btn" data-hcat="all">Back to For you</button>`) : H.cat === "following" ? overlayMsg("No videos from people you follow", "In the feed, tap ⋯ More on a video, then Follow, to see that creator's videos here.") : overlayMsg("No videos yet", H.cat !== "all" ? "Nothing in this category yet. Try “For you”." : "Seen a good EOTC video? Tap ＋ to add it.");
    return `${top}<div class="tt-feed" id="ttFeed">${body}</div>${H.msg ? `<div class="tt-toast">${esc(H.msg)}</div>` : ""}${H.add ? addSheet() : ""}${H.menu ? menuSheet() : ""}${H.review ? reviewSheet() : ""}${H.panel ? panelSheet() : ""}`;
  }
  const IN = "width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px";
  function addSheetFor() { H.add = true; return addSheet(); }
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
    const mine = acct().admin || (v.byId && v.byId === acct().uid), k = creator(v), fol = !!follows[k], [, why] = score(v, interests(), seasonWords());
    const row = (attr, t, sub, col) => `<button class="btn ghost wide" ${attr} style="margin-top:8px;text-align:left;display:block;${col ? "color:" + col : ""}">${t}${sub ? `<br><span class="note">${sub}</span>` : ""}</button>`;
    return `<div class="tt-sheet" data-h="closemenu"><div class="tt-sheet-box"><b style="display:block;margin-bottom:4px">${esc(v.title)}</b>${v.channel || v.by ? `<span class="note">${esc(v.channel || v.by)}</span>` : ""}
      ${CHANT.includes(v.cat) && v.yt ? row(`data-hlearn="${esc(v.id)}"`, "🎓 Learn &amp; Practise", "Loop parts, slow it down, record yourself") : ""}
      ${k ? row(`data-hfollow="${esc(v.id)}"`, fol ? "✓ Following · tap to unfollow" : "＋ Follow " + esc(v.channel || v.by || "this creator"), fol ? "" : "Their videos appear in the Following tab") : ""}
      ${v.card ? "" : row(`data-hpladd="${esc(v.id)}"`, "▶ Add to playlist", liveLists().filter(([, x]) => x.items.some(i => i.id === v.id)).map(([, x]) => "In " + esc(x.name)).join(", ") || "Group videos to watch or practise in order")}
      ${v.yt && vpos[v.yt] ? row(`data-hrestart="${esc(v.id)}"`, "⟲ Start over", "You stopped at " + fmtT(vpos[v.yt].t) + " of " + fmtT(vpos[v.yt].d)) : ""}
      ${row(`data-hnotint="${esc(v.id)}"`, "Not interested", "Hide this video on this phone and show fewer from this creator")}
      ${row(`data-hreport="${esc(v.id)}"`, "Report", "Not Ethiopian Orthodox, inappropriate, or wrongly labelled", "var(--red)")}
      <details style="margin-top:10px"><summary class="note" style="cursor:pointer">Why am I seeing this?</summary><p class="note" style="margin:6px 0 0">${prefs.order === "new" ? "Your feed is set to newest first." : prefs.order === "shuffle" ? "Your feed is set to shuffle; nothing personal is used." : why.length ? "Shown earlier because " + esc(why.join("; ")) + ". " : "No personal reason: it is part of the shuffle of approved EOTC videos. "}Videos you haven't seen come before ones you have. Change this in More ▾ → Feed settings.</p></details>
      ${mine ? `<hr style="border:0;border-top:1px solid var(--line);margin:12px 0 4px"><button class="btn ghost wide" data-hhide="${esc(v.id)}" style="margin-top:8px">Remove for everyone${acct().admin ? " (admin)" : ""}</button>` : ""}
      ${acct().admin && !v.card ? (isFeat(v) ? `<button class="btn ghost wide" data-hfeat="${esc(v.id)}" data-v="0" style="margin-top:8px">⭐ Stop featuring (admin)</button>` : featLater(v) ? `<button class="btn ghost wide" data-hfeat="${esc(v.id)}" data-v="0" style="margin-top:8px">⭐ Scheduled from ${new Date(featLater(v).from).toLocaleDateString([], {day:"numeric", month:"short"})} · cancel (admin)</button>` : `<div style="margin-top:8px"><span class="note">Feature at the top of For you (admin), until each person has seen it. Starts</span> <input type="date" id="h_featfrom" min="${new Date().toISOString().slice(0, 10)}" aria-label="Start date (empty: today)" style="font-size:15px;padding:4px 6px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"> <span class="note">(empty: now), for</span><div class="seg" style="margin-top:4px">${[1, 3, 7].map(n => `<button data-hfeat="${esc(v.id)}" data-v="${n}">${n} day${n > 1 ? "s" : ""}</button>`).join("")}</div></div>`) : ""}
      ${v.channelId && acct().admin ? `<button class="btn ghost wide" data-hblock="${esc(v.channelId)}" style="margin-top:8px;color:var(--red)">Block channel “${esc(v.channel || "")}” (admin)</button>` : ""}
      <button class="btn wide" data-h="closemenu" style="margin-top:12px">Close</button></div></div>`;
  }

  function draw() {
    if (!root || !root.isConnected) return;
    const a = document.activeElement; if (a && root.contains(a) && /INPUT|SELECT/.test(a.tagName) && a.type !== "file") { clearTimeout(draw.t); draw.t = setTimeout(draw, 800); return; }
    if (H.cmt) { clearTimeout(draw.t); draw.t = setTimeout(draw, 1500); return; }
    if (H.playing && !H.add && !H.menu && !H.review && root.querySelector("#ttView iframe")) { clearTimeout(draw.t); draw.t = setTimeout(draw, 3000); return; } // never interrupt an embedded video that is playing
    const view_ = root.querySelector("#ttView"), feed = document.getElementById("ttFeed"), top = feed ? feed.scrollTop : 0;
    view_.innerHTML = view();
    const nf = document.getElementById("ttFeed"); if (nf) { nf.scrollTop = top; nf.onscroll = onScroll; bindPull(nf); }
    hydrate(view_); watch();
  }
  function hydrate(el) { el.querySelectorAll("video[data-vurl]").forEach(v => { if (!v.getAttribute("src")) window.__mediaUrl && window.__mediaUrl(v.dataset.vurl).then(u => { v.src = u; }).catch(() => {}); if (v.dataset.vposter && !v.getAttribute("poster")) window.__mediaUrl(v.dataset.vposter).then(u => { v.poster = u; }).catch(() => {}); v.muted = !H.sound; }); }
  function more() { // add the next slides when you get near the end (keeps the page light)
    const feed = document.getElementById("ttFeed"), fl = feedList(); if (!feed || H.shown >= fl.length) return;
    const add = fl.slice(H.shown, H.shown + 20); H.shown += add.length;
    feed.insertAdjacentHTML("beforeend", add.map(slide).join("")); hydrate(feed); watch();
  }
  function watch() { // which slide is on screen: start it, stop the others
    if (io) io.disconnect();
    const feed = document.getElementById("ttFeed"); if (!feed || !("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(es => es.forEach(e => {
      const id = e.target.dataset.vid, vid = e.target.querySelector("video");
      if (e.isIntersecting && e.intersectionRatio > .6) {
        if (H.active !== id) { H.active = id; clearTimeout(watch.seen); watch.seen = setTimeout(() => { if (H.active === id) markSeen(id); }, 2500); }
        if (vid) { vid.muted = !H.sound; vid.play().catch(() => {}); }
        const slides = [...feed.querySelectorAll(".tt-slide[data-vid]")]; if (slides.indexOf(e.target) > slides.length - 6) more();
        settle();
      } else {
        if (vid) vid.pause();
        if (H.playing === id) { H.playing = null; const f = e.target.querySelector(".tt-stage iframe"); if (f) { e.target.outerHTML = slide(findV(id) || {id}); watch(); } }
      }
    }), {root:feed, threshold:[0, .6, 1]});
    feed.querySelectorAll(".tt-slide[data-vid]").forEach(s => io.observe(s));
  }
  // ---- one YouTube player for the whole feed (YouTube's IFrame API). It sits exactly over the video area of the slide on screen;
  // nothing of ours covers it. It starts when more than half of it is visible and only one plays at a time, as YouTube requires.
  let YT_OK = false, ytLoad = null, player = null, playerReady = false, pbox = null, ytCur = "";
  function loadYT() {
    if (ytLoad) return ytLoad;
    ytLoad = new Promise(res => {
      if (window.YT && window.YT.Player) return res(true);
      const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch(e) {} res(true); };
      const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; sc.async = true; sc.onerror = () => res(false); document.head.appendChild(sc);
      setTimeout(() => res(!!(window.YT && window.YT.Player)), 12000);
    }).then(ok => { YT_OK = ok; return ok; });
    return ytLoad;
  }
  function ensurePlayer() {
    if (player || !YT_OK || !root) return;
    pbox = root.querySelector("#ttPlayerBox"); if (!pbox) return;
    player = new YT.Player("ttPlayer", {host:"https://www.youtube-nocookie.com", width:"100%", height:"100%",
      playerVars:{playsinline:1, controls:0, rel:0, modestbranding:1, iv_load_policy:3, fs:0, disablekb:1, mute:1},
      events:{
        onReady:() => { playerReady = true; settle(); },
        onStateChange:ev => { if (ev.data === 0 && ytCur && vpos[ytCur]) { delete vpos[ytCur]; put("geez-vpos", vpos); } if (ev.data === 0) { try { player.seekTo(0, true); player.playVideo(); } catch(e) {} } }, // loop, like other short-video apps
        onError:() => { if (ytCur) { const v = H.order && pool().find(x => x.yt === ytCur); if (v) { broken[v.id] = 1; try { localStorage.setItem("geez-broken-videos", JSON.stringify(broken)); } catch(e) {} } } next(); }}});
  }
  function next() { const f = document.getElementById("ttFeed"); if (f) f.scrollBy({top:f.clientHeight, behavior:"smooth"}); }
  function pausePlayer() { if (pbox) pbox.classList.remove("on"); if (player && playerReady) { try { player.pauseVideo(); } catch(e) {} } }
  function settle() { // after the swipe stops: load the video on screen into the player
    clearTimeout(settle.t); settle.t = setTimeout(() => {
      const feed = document.getElementById("ttFeed"), v = H.active && findV(H.active);
      if (v) countFor(v);
      if (!feed || !v || !v.yt || H.add || H.menu || H.review || H.cmt || H.panel || !root || !root.isConnected) return pausePlayer();
      if (prefs.lowdata && H.tapped !== v.id) return pausePlayer(); // low-data: nothing loads until you tap
      const s = feed.querySelector(`.tt-slide[data-vid="${CSS.escape(v.id)}"]`); if (!s || Math.abs(s.offsetTop - feed.scrollTop) > 6) return;
      if (!YT_OK) { loadYT().then(ok => { if (ok) { ensurePlayer(); settle(); } }); return; }
      ensurePlayer(); if (!playerReady) return;
      try {
        if (ytCur !== v.yt) { ytCur = v.yt; const ps = vpos[v.yt], from = ps && !H.fromStart ? Math.max(0, ps.t - 2) : 0; H.fromStart = false; player.loadVideoById({videoId:v.yt, startSeconds:from}); if (from) flash("Resuming at " + fmtT(from) + " · ⋯ More → Start over"); } else player.playVideo();
        clearInterval(settle.pos); settle.pos = setInterval(() => { try { if (!pbox || !pbox.classList.contains("on") || player.getPlayerState() !== 1) return; savePos(ytCur, player.getCurrentTime(), player.getDuration()); } catch(e) {} }, 5000);
        if (H.sound) player.unMute(); else player.mute();
      } catch(e) {}
      pbox.classList.add("on");
    }, 140);
  }
  function countFor(v) { // comment count for the slide on screen
    if (!window.COMMENTS) return; const k = cKey(v); if (countFor.k === k) return; countFor.k = k;
    COMMENTS.count(k).then(n => { if (n == null) return; root && root.querySelectorAll(`[data-ccount="${CSS.escape(k)}"]`).forEach(x => x.textContent = n ? String(n) : "Comment"); });
  }
  function onScroll() {
    const feed = document.getElementById("ttFeed"); if (!feed) return;
    const s = H.active && feed.querySelector(`.tt-slide[data-vid="${CSS.escape(H.active)}"]`);
    if (pbox && pbox.classList.contains("on") && (!s || Math.abs(s.offsetTop - feed.scrollTop) > 6)) pausePlayer();
    settle();
  }
  function bindPull(feed) { // pull down at the top for a fresh mix
    let y0 = null, dy = 0; const tip = () => document.getElementById("ttPull");
    feed.addEventListener("touchstart", e => { y0 = feed.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; }, {passive:true});
    feed.addEventListener("touchmove", e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; const t = tip(); if (t) { t.style.height = Math.min(70, Math.max(0, dy / 2)) + "px"; t.textContent = dy > 110 ? "↻ Release for new videos" : "↓ Pull for new videos"; } }, {passive:true});
    feed.addEventListener("touchend", () => { const t = tip(); if (t) t.style.height = "0"; if (y0 != null && dy > 110) refresh(); y0 = null; dy = 0; }, {passive:true});
  }
  const flash = m => { H.msg = m; draw(); setTimeout(() => { if (H.msg === m) { H.msg = ""; draw(); } }, 2500); };
  async function saveBlock(fn) { const b = {ids:[...(H.block.ids || [])], channels:[...(H.block.channels || [])], approved:[...(H.block.approved || [])], featured:(H.block.featured || []).filter(f => f.until > Date.now())}; fn(b); H.block = b; await H.db.doc("config/video-block").set(b); }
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
  let lastTap = {t:0, id:""};
  async function onClick(e) {
    const stage = e.target.closest(".tt-stage"), sl = stage && stage.closest(".tt-slide[data-vid]");
    if (sl && !e.target.closest("button:not([data-tap]),a,iframe")) { const now = Date.now(), id = sl.dataset.vid;
      if (now - lastTap.t < 330 && lastTap.id === id) { lastTap.t = 0; const r = sl.getBoundingClientRect(); burst(e.clientX - r.left, e.clientY - r.top, sl); if (!likes[id]) setLike(id, true); return; }
      lastTap = {t:now, id}; }
    const t = e.target.closest("[data-hfeat],[data-hcreator],[data-hfollowk],[data-hrestart],[data-hpladd],[data-hpltog],[data-hpl],[data-hplmv],[data-hplrm],[data-hlearn],[data-hfollow],[data-hnotint],[data-hreport],[data-hpanel],[data-hpin],[data-hord],[data-hsave],[data-hcmt],[data-hmore],[data-hcat],[data-hplay],[data-h],[data-hlike],[data-hshare],[data-hsound],[data-hmenu],[data-hhide],[data-hblock],[data-tap],[data-happrove],[data-hprev],[data-hok],[data-hno]"); if (!t) return;
    const d = t.dataset;
    if (d.hfeat) { if (!acct().admin) return; const id = d.hfeat, n = +d.v; H.menu = null;
      try { await saveBlock(b => { const fv = (document.getElementById("h_featfrom") || {}).value, from = fv ? new Date(fv + "T00:00:00").getTime() : 0, start = Math.max(Date.now(), from);
      b.featured = b.featured.filter(f => f.id !== id); if (n) b.featured.push(Object.assign({id, until:start + n * 864e5}, from > Date.now() ? {from} : {})); }); flash(!n ? "No longer featured" : (from > Date.now() ? "Scheduled from " + fv + " for " : "Featured for ") + n + " day" + (n > 1 ? "s" : "")); } catch(err) { flash("Couldn't save: " + ((err && err.message) || err)); }
      return draw(); }
    if (d.hcreator) { H.crk = d.hcreator; H.panel = "creator"; pausePlayer(); return draw(); }
    if (d.hfollowk) { const k = d.hfollowk; if (follows[k]) delete follows[k]; else follows[k] = {at:Date.now(), name:creatorName(k)}; put("geez-follows", follows); H.order = null; flash(follows[k] ? "Following " + creatorName(k) : "Unfollowed"); return draw(); }
    if (d.hrestart) { const v = findV(d.hrestart); H.menu = null; if (v && v.yt) { delete vpos[v.yt]; put("geez-vpos", vpos); if (ytCur === v.yt && player && playerReady) { try { player.seekTo(0, true); player.playVideo(); } catch(err) {} } else { H.fromStart = true; } } draw(); settle(); return; }
    if (d.hpladd) { H.menu = null; H.plv = d.hpladd; H.panel = "pladd"; pausePlayer(); return draw(); }
    if (plAct(d)) return;
    if (d.hlearn != null) { const v = findV(d.hlearn); H.menu = null; pausePlayer(); draw(); if (v && window.VPRACTICE) VPRACTICE.open(v); return; }
    if (d.hfollow) { const v = findV(d.hfollow), k = creator(v); if (!k) return; if (follows[k]) delete follows[k]; else follows[k] = {name:v.channel || v.by || "", at:Date.now()}; put("geez-follows", follows); H.order = null; flash(follows[k] ? "Following " + (v.channel || v.by || "") : "Unfollowed"); H.menu = null; return draw(); }
    if (d.hnotint) { const v = findV(d.hnotint); if (!v) return; notint[v.id] = {at:Date.now(), ch:creator(v)}; put("geez-notint", notint); H.menu = null; H.order = null; flash("Got it. You'll see less like this."); return draw(); }
    if (d.hreport) { const v = findV(d.hreport); H.menu = null; draw(); if (!v) return; const why = prompt("What is wrong with this video? (e.g. not Ethiopian Orthodox, inappropriate, wrong category)"); if (!why) return;
      try { if (!window.GEEZ_SB) throw new Error("offline"); const {error} = await GEEZ_SB.rpc("report_video", {vid:v.id, yt:v.yt || "", title:(v.title || "").slice(0, 300), why:why.slice(0, 500)}); if (error) throw error; flash("Reported. The admin will review it."); }
      catch(err) { flash("Could not send the report" + (/function|report_video/.test((err && err.message) || "") ? " (the database update isn't installed yet)" : "") + "."); } return; }
    if (d.hpanel != null) { if (d.hpanel === "add") { H.panel = null; H.add = true; } else H.panel = d.hpanel || null; if (H.panel || H.add) pausePlayer(); return draw(); }
    if (d.hpin) { H.panel = null; return HOME.pin(d.hpin); }
    if (d.hord) { prefs.order = d.hord; savePrefs(); H.order = null; return draw(); }
    if (d.h === "clearhist") { if (!confirm("Clear your watch history on this phone?")) return; Object.keys(seen).forEach(k => delete seen[k]); try { localStorage.setItem(SEEN_KEY, "{}"); } catch(err) {} H.seenSnap = null; return draw(); }
    if (d.h === "resetrec") { if (!confirm("Reset recommendations on this phone? Saved videos stay.")) return; [[likes, "geez-likes"], [likedMeta, "geez-liked-meta"], [follows, "geez-follows"], [notint, "geez-notint"]].forEach(([o, k]) => { Object.keys(o).forEach(x => delete o[x]); put(k, o); }); Object.keys(seen).forEach(k => delete seen[k]); try { localStorage.setItem(SEEN_KEY, "{}"); } catch(err) {} H.seenSnap = null; H.order = null; flash("Recommendations reset"); return draw(); }
    if (d.hcmt) { const v = findV(d.hcmt); if (!v || !window.COMMENTS) return; H.cmt = true; pausePlayer(); root.querySelectorAll("#ttView video").forEach(x => x.pause());
      COMMENTS.open(cKey(v), v.title || "", () => { H.cmt = false; settle(); }, n => root.querySelectorAll(`[data-ccount="${CSS.escape(cKey(v))}"]`).forEach(x => x.textContent = n ? String(n) : "Comment")); return; }
    if (d.hmore) { const v = findV(d.hmore), m = v && v.card && v.card.more; if (!m) return; pausePlayer();
      if (m.rd && window.READER) return READER.open(m.rd);
      if (m.topic && window.__geezOpenTopic) return window.__geezOpenTopic(m.topic);
      if (m.tab && window.__geezGo) return window.__geezGo(m.tab); return; }
    if (d.h === "review") { H.review = true; H.menu = null; H.playing = null; pausePlayer(); return draw(); }
    if (d.h === "closereview") { H.review = false; H.preview = null; return draw(); }
    if (d.hprev) { H.preview = d.hprev; return draw(); }
    if (d.hok) { try { await H.db.doc("videos/" + d.hok).update({status:"ok", created:Date.now()}); flash("Approved"); } catch(err) { flash("Could not approve (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.hno) { try { await H.db.doc("videos/" + d.hno).delete(); flash("Rejected"); } catch(err) { flash("Could not reject (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.h === "approveall") { const ids = pendingChannels().map(c => c.id); if (!ids.length || !confirm("Mark all " + ids.length + " channels as checked? You can still hide a video or block a channel later.")) return; try { await saveBlock(b => ids.forEach(id => { if (!b.approved.includes(id)) b.approved.push(id); })); flash(ids.length + " channels marked as checked"); } catch(err) { flash("Could not approve (" + ((err && (err.message || err.code)) || "error") + ")"); } return draw(); }
    if (d.happrove) { try { await saveBlock(b => { if (!b.approved.includes(d.happrove)) b.approved.push(d.happrove); }); flash("Channel approved"); } catch(err) { flash("Could not approve (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.h === "closemenu" && e.target !== t && t.classList.contains("tt-sheet")) return; // taps inside the sheet
    if (d.hcat) { H.panel = null; H.pinned = null; H.cat = d.hcat; H.playing = null; H.shown = 24; pausePlayer(); try { localStorage.setItem("geez-home-cat", H.cat); } catch(err) {} draw(); const f = document.getElementById("ttFeed"); if (f) f.scrollTop = 0; return; }
    if (d.hplay) { const pv = findV(d.hplay); H.tapped = d.hplay; if (pv && pv.yt && YT_OK) { H.active = d.hplay; settle(); return; } H.playing = d.hplay; const s = root.querySelector(`.tt-slide[data-vid="${CSS.escape(d.hplay)}"]`); if (s) { s.outerHTML = slide(findV(d.hplay)); watch(); } return; }
    if (d.tap) { const v = t; if (v.paused) v.play().catch(() => {}); else v.pause(); return; }
    if (d.hsound) { H.sound = !H.sound; root.querySelectorAll("#ttView video").forEach(v => { v.muted = !H.sound; }); const cur = root.querySelector(`.tt-slide[data-vid="${CSS.escape(H.active || "")}"] video`); if (cur && H.sound) cur.play().catch(() => {}); if (player && playerReady) { try { if (H.sound) { player.unMute(); player.setVolume(100); player.playVideo(); } else player.mute(); } catch(err) {} } root.querySelectorAll("[data-hsound]").forEach(b => { b.innerHTML = `<span>${H.sound ? "🔊" : "🔇"}</span><small>${H.sound ? "Sound on" : "Sound"}</small>`; }); return; }
    if (d.hlike) { setLike(d.hlike, !likes[d.hlike]); return; }
    if (d.hsave) { const v = findV(d.hsave); if (!v) return; const on = !saved[d.hsave]; if (on) saved[d.hsave] = snap(v); else delete saved[d.hsave]; put("geez-saved", saved);
      root.querySelectorAll(`[data-hsave="${CSS.escape(d.hsave)}"]`).forEach(b => { b.outerHTML = saveBtn(v); }); flash(on ? "Saved to your profile" : "Removed from saved"); return; }
    if (d.hshare) { const v = findV(d.hshare); if (!v) return; const url = v.link || (v.yt ? "https://youtu.be/" + v.yt : location.href.split("#")[0]);
      if (v.card && window.SHARECARD) { pausePlayer(); const r = await SHARECARD.share(SHARECARD.fromCard(v.card)).catch(() => ""); if (r === "saved") flash("Image saved"); return; }
      if (v.card) { const c = v.card, txt = (c.geez ? c.geez + "\n" : "") + (c.kind === "quote" || c.kind === "verse" ? "“" + c.text + "” — " + c.cite : (c.head || "") + "\n" + (c.text || "")); try { if (navigator.share) await navigator.share({title:"Ge'ez Daily", text:txt + "\n", url:(window.INVITE ? INVITE.link() : url)}); else { await navigator.clipboard.writeText(txt); flash("Copied"); } } catch(err) {} return; } try { if (navigator.share) await navigator.share({title:v.title, url}); else { await navigator.clipboard.writeText(url); flash("Link copied"); } } catch(err) {} return; }
    if (d.hmenu) { H.menu = d.hmenu; pausePlayer(); return draw(); }
    if (d.h === "closemenu") { H.menu = null; return draw(); }
    if (d.hhide) { const v = findV(d.hhide); H.menu = null; try { if (v && (v.auto || v.yt && /^st_/.test(v.id))) await saveBlock(b => b.ids.push(v.id)); else if (v) { await H.db.doc("videos/" + v.id).delete(); if (v.url && H.assets && H.assets.removeMedia) { H.assets.removeMedia(v.url); if (v.poster) H.assets.removeMedia(v.poster); } } flash("Video hidden"); } catch(err) { flash("Could not hide (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.hblock) { H.menu = null; H.preview = null; try { await saveBlock(b => { b.channels.push(d.hblock); b.approved = b.approved.filter(c => c !== d.hblock); }); flash("Channel blocked"); } catch(err) { flash("Could not block (" + ((err && (err.message || err.code)) || "error") + ")"); } return; }
    if (d.h === "retry") { H.why = ""; H.started = false; return draw(); }
    if (d.h === "add") { H.add = true; pausePlayer(); return draw(); }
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
    if (e.type === "change" && (t.dataset.hplc || t.dataset.hpls) && H.plshare) { const k = t.dataset.hplc ? "c" : "s", v = t.dataset.hplc || t.dataset.hpls; H.plshare[k] = t.checked ? [...new Set(H.plshare[k].concat(v))] : H.plshare[k].filter(y => y !== v); return; }
    if (e.type === "change" && t.dataset.hpref) { prefs[t.dataset.hpref] = t.checked; savePrefs(); H.order = null; H.tapped = null; return draw(); }
    if (e.type === "change" && t.dataset.hshow) { const h = new Set(prefs.hide || []); if (t.checked) h.delete(t.dataset.hshow); else h.add(t.dataset.hshow); prefs.hide = [...h]; savePrefs(); H.order = null; return; }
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
  let hiddenAt = 0; // coming back to the app after a while: a fresh mix, like opening it again
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { hiddenAt = Date.now(); pausePlayer(); } else if (hiddenAt && Date.now() - hiddenAt > 10 * 60e3 && root && root.isConnected) refresh(); else settle(); });
  return {
    reloadStores, _H:H,
    mount(el) { root = el; player = null; playerReady = false; ytCur = ""; root.innerHTML = `<div id="ttView" class="tt-view"></div><div id="ttPlayerBox" class="tt-pbox"><div id="ttPlayer"></div></div>`; root.addEventListener("click", onClick); root.addEventListener("input", onChange); root.addEventListener("change", onChange); loadYT(); draw(); loadStarter(); },
    stop() { if (io) io.disconnect(); pausePlayer(); root && root.querySelectorAll("video").forEach(v => v.pause()); },
    refresh() { if (root && root.isConnected) refresh(); },
    pause() { H.cmt = true; pausePlayer(); root && root.querySelectorAll("video").forEach(v => v.pause()); },
    resume() { H.cmt = false; if (root && root.isConnected) settle(); },
    items: () => pool(),
    panel(k) { const go = () => { H.panel = k === "add" ? null : k; if (k === "add") H.add = true; draw(); }; if (root && root.isConnected) go(); else setTimeout(go, 50); },
    find: id => findV(id), creatorOf: creator,
    pin(id) { H.pinned = id; H.cat = "all"; H.shown = 24; H.playing = null; H.active = null; if (!root || !root.isConnected) { if (window.__geezGo) __geezGo("today"); } else { draw(); } const f = document.getElementById("ttFeed"); if (f) f.scrollTop = 0; },
    _ytId:ytId, _parse:parseLink, _embed:embedUrl
  };
})();
