// Your profile: name, stats, a 7-day activity chart, achievements, and grids of what you saved, liked and sang.
// Everything here is read from this phone (localStorage); nothing is sent anywhere.
var PROFILE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch(e) { return d; } };
  const P = {tab:"saved", el:null};
  function css() {
    if (document.getElementById("pfCss")) return;
    const st = document.createElement("style"); st.id = "pfCss";
    st.textContent = `.pf-ov{position:fixed;inset:0;z-index:65;background:var(--bg);color:var(--ink);overflow-y:auto;padding:calc(env(safe-area-inset-top,0px) + 8px) 0 calc(env(safe-area-inset-bottom,0px) + 30px)}
.pf-in{max-width:640px;margin:0 auto;padding:0 16px}
.pf-bar{display:flex;align-items:center;gap:8px;padding:6px 0 10px}.pf-bar b{font-size:20px;margin-right:auto}.pf-bar button{background:none;border:0;color:var(--ink);font-size:24px;cursor:pointer;padding:6px 8px}
.pf-head{display:flex;gap:18px;align-items:center}
.pf-av{width:86px;height:86px;border-radius:50%;padding:3px;background:conic-gradient(#f2b632,#ff3b5c,#b8102a,#f2b632);flex:none}.pf-av span{width:100%;height:100%;border-radius:50%;border:3px solid var(--bg);display:grid;place-items:center;background:var(--card);font-size:34px;font-weight:800;color:var(--red);background-size:cover;background-position:center}
.pf-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));flex:1;text-align:center}.pf-stats b{display:block;font-size:20px;font-variant-numeric:tabular-nums}.pf-stats small{color:var(--mute);font-size:12px}
.pf-name{margin:12px 0 2px;font-weight:800;font-size:17px}.pf-bio{color:var(--mute);margin:0 0 12px;font-size:14px}
.pf-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px}.pf-btns button{border:0;border-radius:10px;padding:10px;font-weight:700;background:var(--card);color:var(--ink);cursor:pointer;font-size:14px}
.pf-week{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:90px;margin:6px 0 2px}.pf-week i{display:block;border-radius:6px 6px 2px 2px;background:var(--gold);min-height:4px}.pf-week i.z{background:var(--line)}
.pf-wl{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;font-size:11px;color:var(--mute)}
.pf-hl{display:flex;gap:14px;overflow-x:auto;padding:8px 0 14px;scrollbar-width:none}.pf-hl::-webkit-scrollbar{display:none}
.pf-badge{flex:none;width:68px;text-align:center;font-size:11px;font-weight:600;line-height:1.25}.pf-badge span{width:60px;height:60px;border-radius:50%;margin:0 auto 5px;display:grid;place-items:center;font-size:26px;border:2px solid var(--gold);background:var(--card)}
.pf-badge.off{opacity:.42}.pf-badge.off span{border-color:var(--line);filter:grayscale(1)}
.pf-tabs{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid var(--line);margin-top:4px}.pf-tabs button{background:none;border:0;border-top:2px solid transparent;margin-top:-1px;padding:12px 0;font-weight:700;color:var(--mute);cursor:pointer;font-size:14px}.pf-tabs button[aria-pressed=true]{border-top-color:var(--ink);color:var(--ink)}
.pf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}
.pf-t{aspect-ratio:4/5;border:0;color:#fff;cursor:pointer;position:relative;overflow:hidden;padding:8px;text-align:left;display:flex;flex-direction:column;justify-content:flex-end;font-size:12px;font-weight:700;line-height:1.25;background-size:cover;background-position:center}
.pf-t .gz{font-size:18px;font-weight:400;margin-bottom:4px}.pf-t .k{position:absolute;top:6px;left:8px;font-size:10px;letter-spacing:.06em;opacity:.85}
.pf-t span.c{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.pf-z{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line);width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left;color:inherit;font:inherit;cursor:pointer}.pf-z b.s{font-size:22px;min-width:46px;text-align:right}`;
    document.head.appendChild(st);
  }
  function who() {
    const a = window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {}, me = window.SOCIAL && SOCIAL.me ? SOCIAL.me() : null;
    return {name:(me && (me.display_name || me.username)) || a.name || "You", user:me && me.username, avatar:me && me.avatar_url, signedIn:!!a.signedIn, verified:me && me.verified};
  }
  function knownStats() { const H = get("geez-known-hist", {}); let best = 0, n = 0, good = 0; Object.values(H).forEach(a => a.forEach(x => { n++; best = Math.max(best, x.s); if (x.s >= 80) good++; })); return {best, n, good, lines:Object.keys(H).length}; }
  function badges(st) {
    const saved = Object.keys(get("geez-saved", {})).length, reading = Object.keys(get("geez-reading", {})).length, ch = get("geez-challenge", {}), ks = knownStats();
    const chDays = ch.hist ? Object.keys(ch.hist).length : (ch.streak || 0);
    return [
      ["✍", "First lesson", st.lessons >= 1, ""], ["🔥", "7-day streak", st.maxStreak >= 7, st.maxStreak + "/7"], ["☀", "30-day streak", st.maxStreak >= 30, st.maxStreak + "/30"],
      ["✦", "1,000 XP", st.xp >= 1000, st.xp + "/1000"], ["ቃ", "100 words", st.learned >= 100, st.learned + "/100"], ["⚡", "Challenger", chDays >= 7, chDays + "/7"],
      ["♫", "Singer", ks.good >= 1, "score 80+"], ["🎼", "Cantor", ks.good >= 25, ks.good + "/25"], ["📖", "Reader", reading >= 5, reading + "/5 books"], ["🔖", "Collector", saved >= 10, saved + "/10"]
    ];
  }
  function tile(x) {
    if (x.yt) return `<button class="pf-t" data-pfopen="${esc(x.id)}" style="background-image:linear-gradient(transparent 50%,rgba(0,0,0,.7)),url('https://i.ytimg.com/vi/${esc(x.yt)}/hqdefault.jpg')"><span class="c">${esc(x.title)}</span></button>`;
    const bg = {verse:"#3b2a73", quote:"#8a5a06", saint:"#145a7a", prayer:"#0b5e40", topic:"#b8102a", book:"#5c3d1e", history:"#3a3330", plan:"#1d4f6e", father:"#6b3b08"}[x.kind] || "#2b2622";
    return `<button class="pf-t" data-pfopen="${esc(x.id)}" style="background:linear-gradient(160deg,${bg},#0d0b0a)"><span class="k">${esc((x.label || x.kind || "").toUpperCase())}</span>${x.g ? `<span class="gz">${esc(String(x.g).split(" ").slice(0, 4).join(" "))}</span>` : ""}<span class="c">${esc(x.title || x.text || "")}</span></button>`;
  }
  function grid(kind) {
    if (kind === "zema") {
      const H = get("geez-known-hist", {}), T = get("geez-known-titles", {});
      const rows = Object.entries(H).map(([k, a]) => [k, a, T[k]]).filter(r => r[2]).sort((a, b) => b[1][b[1].length - 1].t - a[1][a[1].length - 1].t);
      if (!rows.length) return `<p class="mute" style="text-align:center;padding:30px 10px">Lines you sing in Zema → Known zemas appear here with your best score.</p>`;
      return rows.map(([k, a, t]) => { const best = Math.max(...a.map(x => x.s)); return `<button class="pf-z" data-pfz="${esc(k)}"><span style="flex:1;min-width:0"><b class="gz" style="display:block">${esc(t.t)}</b><small class="mute">Line ${t.l} · ${a.length} attempt${a.length === 1 ? "" : "s"} · last ${a[a.length - 1].s}</small></span><b class="s" style="color:${best >= 80 ? "var(--green)" : best >= 58 ? "var(--gold)" : "var(--red)"}">${best}</b></button>`; }).join("");
    }
    const src = get(kind === "saved" ? "geez-saved" : "geez-liked-meta", {}), likes = get("geez-likes", {});
    let list = Object.entries(src).map(([id, m]) => Object.assign({id}, m));
    if (kind === "liked") list = list.filter(x => likes[x.id]);
    list.sort((a, b) => (b.at || 0) - (a.at || 0));
    if (!list.length) return `<p class="mute" style="text-align:center;padding:30px 10px">${kind === "saved" ? "Tap 🔖 on any video or card in the feed to keep it here." : "Double-tap or tap ♥ in the feed. Your likes collect here."}</p>`;
    return `<div class="pf-grid">${list.map(tile).join("")}</div>`;
  }
  function view() {
    const w = who(), st = window.__geez && __geez.stats ? __geez.stats() : {xp:0, streak:0, maxStreak:0, lessons:0, learned:0, days:{}};
    const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); days.push([d, (st.days || {})[__geez.isoDay(d)] || 0]); }
    const mx = Math.max(50, ...days.map(x => x[1])), wk = days.reduce((s, x) => s + x[1], 0);
    const initial = esc((w.name || "?").trim().charAt(0).toUpperCase() || "?");
    const ks = knownStats(), B = badges(st), got = B.filter(b => b[2]).length;
    return `<div class="pf-in"><div class="pf-bar"><b>${esc(w.user ? "@" + w.user : "Profile")}</b><button data-pfx="1" aria-label="Close">✕</button></div>
      <div class="pf-head"><div class="pf-av"><span style="${w.avatar ? `background-image:url('${esc(w.avatar)}');color:transparent` : ""}">${initial}</span></div>
        <div class="pf-stats"><div><b>${st.streak}</b><small>streak</small></div><div><b>${st.xp}</b><small>XP</small></div><div><b>${st.learned}</b><small>words</small></div><div><b>${ks.best || "–"}</b><small>best chant</small></div></div></div>
      <div class="pf-name">${esc(w.name)}${w.verified ? ` <span style="color:var(--green)">✔</span>` : ""}</div><p class="pf-bio">${st.lessons} lessons · longest streak ${st.maxStreak} days · ${got} of ${B.length} badges</p>
      <div class="pf-btns"><button data-pfacct="1">${w.signedIn ? (w.user ? "Edit profile" : "Set up profile") : "Sign in"}</button><button data-pfinvite="1">Invite friends</button></div>
      ${w.signedIn && window.PUSH ? `<div style="margin:0 0 14px">${PUSH.card()}</div>` : ""}
      <div style="display:flex;justify-content:space-between;align-items:baseline"><b>This week</b><span class="note">${wk} XP</span></div>
      <div class="pf-week">${days.map(x => `<i class="${x[1] ? "" : "z"}" style="height:${Math.max(4, Math.round(x[1] / mx * 86))}px" title="${x[1]} XP"></i>`).join("")}</div>
      <div class="pf-wl">${days.map((x, i) => `<span style="${i === 6 ? "color:var(--ink);font-weight:800" : ""}">${["S","M","T","W","T","F","S"][x[0].getDay()]}</span>`).join("")}</div>
      <div class="pf-hl" style="margin-top:12px">${B.map(b => `<div class="pf-badge ${b[2] ? "" : "off"}"><span>${b[0]}</span>${esc(b[1])}${b[2] || !b[3] ? "" : `<br><small class="mute">${esc(b[3])}</small>`}</div>`).join("")}</div>
      <div class="pf-tabs">${[["saved","🔖 Saved"],["liked","♥ Liked"],["zema","♫ Chants"]].map(t => `<button data-pftab="${t[0]}" aria-pressed="${P.tab === t[0]}">${t[1]}</button>`).join("")}</div>
      <div id="pfGrid">${grid(P.tab)}</div></div>`;
  }
  function draw() { if (P.el) P.el.innerHTML = view(); }
  function open(tab) { css(); close(); if (tab) P.tab = tab; if (window.HOME && HOME.pause) HOME.pause(); const ov = document.createElement("div"); ov.className = "pf-ov"; ov.id = "pfOv"; document.body.appendChild(ov); P.el = ov; ov.addEventListener("click", click); draw(); }
  function close() { if (!P.el) return; P.el.remove(); P.el = null; if (window.HOME && HOME.resume) HOME.resume(); }
  function click(e) {
    const t = e.target.closest("[data-pfx],[data-pftab],[data-pfopen],[data-pfacct],[data-pfinvite],[data-pfz]"); if (!t) return; const d = t.dataset;
    if (d.pfx) return close();
    if (d.pftab) { P.tab = d.pftab; const g = document.getElementById("pfGrid"); if (g) g.innerHTML = grid(P.tab); P.el.querySelectorAll("[data-pftab]").forEach(b => b.setAttribute("aria-pressed", b.dataset.pftab === P.tab)); return; }
    if (d.pfopen) { close(); if (window.HOME && HOME.pin) HOME.pin(d.pfopen); return; }
    if (d.pfz) { const T = get("geez-known-titles", {})[d.pfz]; close(); if (T && window.ZKNOWN) { ZKNOWN.select(T.c, T.g, T.i, T.l - 1); if (window.ZEMA) ZEMA.open("known"); window.__geezGo && __geezGo("zema"); } return; }
    if (d.pfacct) { close(); const w = who(); if (!w.signedIn) { const b = document.querySelector("[data-account]") || null; if (window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.open) GEEZ_ACCOUNT.open(); else if (b) b.click(); else window.__geezGo && __geezGo("msg"); } else window.__geezGo && __geezGo("msg"); return; }
    if (d.pfinvite) { if (window.INVITE) INVITE.open(); return; }
  }
  return {open, close};
})();
