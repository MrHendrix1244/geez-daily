// Zema & Aquaquam: content, pitch lab (YIN pitch detection + DTW contour comparison), ear quiz, rhythm trainer, reference library.
var ZEMA = (function(){
  let zStartMsg = "", zWeak = [];
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-zweak]"); if (!t) return; const w = zWeak[+t.dataset.zweak]; if (!w || !w.re) return; zStartMsg = "";
    try { t.disabled = true; let ok = false;
      if (w.re.k === "k") ok = window.ZKNOWN && await ZKNOWN.singAt(w.re.cat, w.re.g, w.re.i, w.i);
      else if (w.re.k === "l") ok = !!(window.SOCIAL && SOCIAL.singLesson && await SOCIAL.singLesson(w.re.id, w.i));
      if (!ok) zStartMsg = w.re.k === "l" ? "That lesson isn't available. Sign in, or it may have been removed." : "Couldn't open that chant."; }
    catch(err) { zStartMsg = "Couldn't open that chant (" + ((err && err.message) || "no connection") + ")."; }
    t.disabled = false; if (zStartMsg && window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  // Zema | Mezmur switch at the top of the tab, remembered on this phone
  // YouTube lyric videos for the Mezmur tab (data/mezmur-yt.json): played in YouTube's own player through the practice studio
  // "Today in the church year": groups named for today's Ethiopian date (data/zema/calendar.json, built by scripts/zsearch.py)
  let zCal = null, zCalLoad = false, zCatN = {}, zDay = null, zDayShown = null;  // zDay: a day the user chose ({m, d}); null = today
  const ZMON = ["Meskerem","Tikimt","Hidar","Tahsas","Tir","Yekatit","Megabit","Miyazya","Ginbot","Sene","Hamle","Nehase","Pagume"];
  function todayCard(row) {
    if (!zCal && !zCalLoad) { zCalLoad = true; Promise.all([fetch("data/zema/calendar.json").then(r => r.json()), fetch("data/zema/index.json").then(r => r.json())])
      .then(([c, ix]) => { zCal = c; ix.cats.forEach(x => zCatN[x.cat] = x.name.split(" (")[0]); draw(); }).catch(() => { zCalLoad = false; }); }
    if (!zCal || !window.ZKNOWN) return "";
    let e = ZKNOWN._eth(), m = e.month, d = e.day, skip = 0, L = zCal[m + "-" + d];
    if (zDay) { m = zDay.m; d = zDay.d; L = zCal[m + "-" + d] || []; }
    else { while (!L && skip < 30) { skip++; d++; if (d > (m === 13 ? 6 : 30)) { d = 1; m = m % 13 + 1; } L = zCal[m + "-" + d]; } if (!L) L = []; }
    zDayShown = {m, d};
    const isToday = m === e.month && d === e.day, when = zDay ? d + " " + ZMON[m - 1] + (isToday ? " (today)" : "") : skip === 0 ? "Today, " + d + " " + ZMON[m - 1] : "Next: " + d + " " + ZMON[m - 1] + (skip === 1 ? " (tomorrow)" : ` (in ${skip} days)`);
    // that day's Misbak (psalm verses) from the search index, once it is loaded
    const mis = zDay && zIdx ? zIdx.filter(x => x.cat === "misbak" && x.t.startsWith(ZMON[m - 1] + " " + d + " ")) : [];
    if (zDay && !zIdx) zLoadIdx().then(draw, () => {});
    const sel = "min-height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;padding:0 8px";
    const nav = `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0 8px"><button class="btn ghost" data-zday="-1" aria-label="Previous day" style="min-width:44px;padding:0 10px">‹</button>
      <select id="zDayD" aria-label="Day" style="${sel}">${Array.from({length:m === 13 ? 6 : 30}, (_, k) => `<option value="${k + 1}"${k + 1 === d ? " selected" : ""}>${k + 1}${zCal[m + "-" + (k + 1)] ? " •" : ""}</option>`).join("")}</select>
      <select id="zDayM" aria-label="Month" style="${sel}">${ZMON.map((n, k) => `<option value="${k + 1}"${k + 1 === m ? " selected" : ""}>${n}</option>`).join("")}</select>
      <button class="btn ghost" data-zday="1" aria-label="Next day" style="min-width:44px;padding:0 10px">›</button>${zDay ? `<button class="btn ghost" data-zday="0" style="padding:0 10px">Today</button>` : ""}</div>`;
    const lab = x => x[2].split(" · ").slice(-1)[0].replace(/^=\s*/, "");
    const rows = L.slice().sort((a, b) => b[3] - a[3]);
    const r = x => row(`data-ztoday="${x[0]}:${x[1]}"`, "📅", lab(x), (zCatN[x[0]] || x[0]) + " · " + x[3] + " chant" + (x[3] === 1 ? "" : "s"));
    return `<div class="card" style="border:2px solid var(--gold);margin-bottom:14px"><h2 style="margin:4px 0 2px">${when}</h2>${nav}
      <p class="note" style="margin:0 0 6px">${L.length ? `Chants the recordings set for this day of the church year, from ${new Set(L.map(x => x[0])).size} book${new Set(L.map(x => x[0])).size === 1 ? "" : "s"}. Tap one to listen and sing it.` : "No recordings are named for this day. Days marked • have some."}</p>
      ${mis.map(x => row(`data-zs="${x.cat}:${x.g}:${x.i}"`, "🎤", x.t.split(" · ").slice(1).join(" · ") || x.t, "Misbak (psalm verses) for this day · sing it")).join("")}${rows.slice(0, 5).map(r).join("")}${rows.length > 5 ? `<details><summary class="note" style="cursor:pointer;padding:10px 0;text-align:center">More for this day (${rows.length - 5})</summary>${rows.slice(5).map(r).join("")}</details>` : ""}
      <p class="note" style="margin:8px 0 0">Found from the names the teachers gave their recordings on ethiopianorthodox.org, so a day's list may be incomplete.</p></div>`;
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zday]"); if (!t || !zDayShown) return; const k = +t.dataset.zday;
    if (!k) zDay = null; else { let {m, d} = zDayShown; d += k; const len = mm => mm === 13 ? 6 : 30; if (d < 1) { m = m === 1 ? 13 : m - 1; d = len(m); } else if (d > len(m)) { d = 1; m = m % 13 + 1; } zDay = {m, d}; }
    if (window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  document.addEventListener("change", e => { const id = e.target && e.target.id; if ((id !== "zDayD" && id !== "zDayM") || !zDayShown) return;
    const m = +document.getElementById("zDayM").value; zDay = {m, d:Math.min(+document.getElementById("zDayD").value, m === 13 ? 6 : 30)}; if (window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  function savedCard(row) {
    const o = window.ZKNOWN ? ZKNOWN.saved() : {}, L = Object.entries(o).sort((a, b) => b[1].at - a[1].at);
    if (!L.length) return "";
    const r = ([u, v]) => row(`data-zsaved="${esc(v.c)}" data-u="${esc(u)}"`, "★", v.t, (zCatN[v.c] || v.c) + (v.g ? " · " + v.g : ""));
    return `<div class="card" style="margin-bottom:14px"><h2 style="margin:4px 0 6px">Your saved chants (${L.length})</h2>${L.slice(0, 4).map(r).join("")}${L.length > 4 ? `<details><summary class="note" style="cursor:pointer;padding:10px 0;text-align:center">All saved (${L.length})</summary>${L.slice(4).map(r).join("")}</details>` : ""}</div>`;
  }
  document.addEventListener("click", async e => {
    const t = e.target.closest && e.target.closest("[data-ztoday],[data-zsaved]"); if (!t || !window.ZKNOWN || !window.ZEMA) return;
    let ok = true;
    if (t.dataset.ztoday) { const [c, g] = t.dataset.ztoday.split(":"); ZKNOWN.select(c, +g, 0, 0); }
    else { t.disabled = true; try { ok = await ZKNOWN.openUrl(t.dataset.zsaved, t.dataset.u); } catch(err) { ok = false; } t.disabled = false; }
    if (!ok) { zStartMsg = "Couldn't find that chant any more."; ZEMA._api.draw(); return; }
    ZEMA.open("known"); ZEMA._api.draw(); const m = document.getElementById("main"); if (m) m.scrollTop = 0;
  });
  // Sunday-school mezmur book on awdemehret.org (data/mezmur-ss.json: index of opening words only, scripts/build-ss-mezmur.py).
  // Tapping one shows the site's own page (its words) inside the app, with its audio when the site has some.
  let zSS = null, zSSLoad = false, zSSq = "", zSSc = -1, zSSn = 12, zSSopen = 0;
  const SSB = "https://www.awdemehret.org/apps/mezmur/";
  function ssList() {
    if (!zSS) return [];
    const toks = zNorm(zSSq).split(" ").filter(Boolean);
    return zSS.items.filter(x => (zSSc < 0 || x[1] === zSSc) && (!toks.length || toks.every(t => (x.n || (x.n = zNorm(x[2]))).includes(t))));
  }
  function ssRows() {
    const L = ssList(), esc2 = esc;
    if (!L.length) return `<p class="note" style="margin:8px 0 0">Nothing found${zSSq ? ` for “${esc2(zSSq)}”` : ""}. Try the first words of the mezmur.</p>`;
    return `<p class="note" style="margin:8px 0 2px">${L.length.toLocaleString()} mezmur${L.length === 1 ? "" : "s"}</p>` + L.slice(0, zSSn).map(x => {
      const open = zSSopen === x[0], cat = x[1] >= 0 ? zSS.cats[x[1]] : "";
      return `<div style="border-top:1px solid var(--line)"><button data-zss="${x[0]}" aria-expanded="${open}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">${x[3] ? "🔊" : "📖"}</span><span style="flex:1;min-width:0"><b class="gz">${esc2(x[2])}</b><br><span class="note">${esc2(cat)}${x[3] ? " · has audio" : ""}</span></span><span aria-hidden="true">${open ? "▾" : "›"}</span></button>
        ${open ? `<div style="padding:0 0 12px">${x[3] ? dockBtn(`data-zssplay="${x[0]}"`, "s" + x[0]) : `<p class="note" style="margin:0 0 8px">No audio for this one on the site. <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(x[2] + " መዝሙር")}" target="_blank" rel="noopener">Look for a recording on YouTube ↗</a></p>`}
          <div id="zSSw" style="padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);max-height:65vh;overflow:auto">${ssWordsHtml(x[0])}</div>
          <p class="note" style="margin:6px 0 0">Words${x[3] ? " and audio" : ""} from the Sunday-school mezmur book on awdemehret.org, loaded from their site each time. <a href="${SSB}viewMezmur.php?mid=${x[0]}" target="_blank" rel="noopener">Open there ↗</a></p></div>` : ""}</div>`;
    }).join("") + (L.length > zSSn ? `<button class="btn ghost" data-zssmore style="width:100%;margin-top:8px;min-height:44px">Show more (${(L.length - zSSn).toLocaleString()} left)</button>` : "");
  }
  const zSSW = {};  // mid → {title, lines} or {err}, for this session only (not saved)
  function ssWordsHtml(mid) {
    const w = zSSW[mid];
    if (!w) { loadSSWords(mid); return `<p class="note" style="margin:0">Loading the words…</p>`; }
    if (w.err) return `<p class="note" style="margin:0">Couldn't load the words (${esc(w.err)}). <a href="${SSB}viewMezmur.php?mid=${mid}" target="_blank" rel="noopener">Open them on awdemehret.org ↗</a></p>`;
    return (w.title ? `<div class="gz" style="font-size:20px;font-weight:700;margin-bottom:8px">${esc(w.title)}</div>` : "")
      + w.lines.map(l => l === "" ? `<div style="height:10px"></div>` : `<div class="gz" style="font-size:19px;line-height:1.6">${esc(l)}</div>`).join("");
  }
  async function loadSSWords(mid) {
    if (zSSW[mid] || loadSSWords[mid]) return; loadSSWords[mid] = true;
    try {
      const r = await fetch(SSB + "viewMezmur.php?mid=" + mid, {credentials:"omit", referrerPolicy:"no-referrer"}); if (!r.ok) throw new Error("HTTP " + r.status);
      const doc = new DOMParser().parseFromString(await r.text(), "text/html"), p = doc.getElementById("mezmurText"), h = doc.querySelector("#pageText h1");
      if (!p) throw new Error("no words on the page");
      const lines = p.textContent.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "").split(/\r?\n/).map(l => l.trim());
      while (lines.length && !lines[lines.length - 1]) lines.pop();
      zSSW[mid] = {title:h ? h.textContent.trim() : "", lines:lines.filter((l, i) => l || (i && lines[i - 1]))};
    } catch(e) { zSSW[mid] = {err:(e && e.message) || "no connection"}; }
    loadSSWords[mid] = false;
    const box = document.getElementById("zSSw"); if (box && zSSopen === +mid) box.innerHTML = ssWordsHtml(mid);
  }
  const ssRedraw = () => { const b = document.getElementById("zSSres"); if (b) b.innerHTML = ssRows(); };
  document.addEventListener("input", e => { if (e.target && e.target.id === "zSSq") { zSSq = e.target.value; zSSn = 12; clearTimeout(ssRedraw.t); ssRedraw.t = setTimeout(ssRedraw, 150); } });
  document.addEventListener("change", e => { if (e.target && e.target.id === "zSSc") { zSSc = +e.target.value; zSSn = 12; zSSopen = 0; ssRedraw(); } });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zss],[data-zssmore]"); if (!t) return;
    if (t.hasAttribute("data-zssmore")) zSSn += 24; else zSSopen = zSSopen === +t.dataset.zss ? 0 : +t.dataset.zss; ssRedraw(); });
  // One audio player that lives outside the redrawn screen (between the page and the tab bar), so a recording keeps playing
  // when the Zema screen redraws (sync, messages, loading) or while you scroll and read the words.
  const DOCK = (() => {
    let el = null, au = null, key = "";
    function ensure() {
      if (el && el.isConnected) return;
      const nav = document.querySelector("#app > nav"); if (!nav) return;
      el = document.createElement("div"); el.id = "mezDock"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Now playing");
      el.style.cssText = "display:none;border-top:1px solid var(--line);background:var(--card);padding:6px max(12px,env(safe-area-inset-left,0px)) 6px max(12px,env(safe-area-inset-right,0px))";
      el.innerHTML = `<div style="max-width:760px;margin:0 auto;display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:0"><div id="mezDockT" class="gz" style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div><audio id="mezDockA" controls preload="auto" style="width:100%;height:40px;display:block"></audio></div><button id="mezDockX" aria-label="Stop and close the player" style="flex:none;width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:18px;cursor:pointer">✕</button></div>`;
      nav.parentNode.insertBefore(el, nav); au = el.querySelector("audio");
      el.querySelector("#mezDockX").addEventListener("click", stop);
      ["play", "pause", "ended"].forEach(ev => au.addEventListener(ev, () => document.dispatchEvent(new CustomEvent("mezdock"))));
    }
    function play(src, title, k) {
      ensure(); if (!au) return;
      if (key !== k) { au.src = src; key = k; el.querySelector("#mezDockT").textContent = title; }
      el.style.display = ""; const p = au.play(); if (p && p.catch) p.catch(() => {});
      document.dispatchEvent(new CustomEvent("mezdock"));
    }
    function stop() { if (au) { au.pause(); au.removeAttribute("src"); au.load(); } key = ""; if (el) el.style.display = "none"; document.dispatchEvent(new CustomEvent("mezdock")); }
    return {play, stop, pause:() => { if (au) au.pause(); }, on:k => !!key && key === k, playing:k => !!au && key === k && !au.paused};
  })();
  const dockBtn = (attr, k) => DOCK.on(k) ? `<button class="btn ghost" ${attr} data-pause="1" style="width:100%;min-height:48px;margin-bottom:8px">${DOCK.playing(k) ? "⏸ Pause (player is at the bottom)" : "▶ Resume (player is at the bottom)"}</button>`
    : `<button class="btn" ${attr} style="width:100%;min-height:48px;margin-bottom:8px">▶ Play the recording</button>`;
  // Mezmurs with their words from Sunday-school websites (data/mezmur-web.json, scripts/build-web-mezmur.py).
  // Words are stored in the app with a link back; audio streams from the site's own mp3, video plays the site's YouTube embed.
  let zW = null, zWLoad = false, zWq = "", zWg = "", zWn = 12, zWopen = -1;
  const wLoad = then => { if (!zW && !zWLoad) { zWLoad = true; fetch("data/mezmur-web.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => { zW = d; zW.items.forEach((x, k) => { x.k = k; x.m = x[7] || null; x.n = zNorm(x[0] + " " + x[2] + " " + x[6].join(" ")); }); then(); }).catch(() => { zWLoad = false; then(); }); } };
  function wList() {
    if (!zW) return [];
    const K = zToks(zWq), toks = K.map(k => k.t), sk = x => x.sk || (x.sk = zSkPad(x.n));
    const L = zW.items.filter(x => (!zWg || x[2] === zWg) && K.every(k => zTokHit(k, x.n, sk(x))));
    if (!toks.length) return L;
    // title first (as typed, then sounds alike), then matches in the words
    const q1 = toks.join(" "), wt = x => x.nt || (x.nt = zNorm(x[0])), wts = x => x.skt || (x.skt = zSkPad(wt(x)));
    return L.map(x => [wt(x).startsWith(q1) ? 3 : toks.every(t => wt(x).includes(t)) ? 2 : K.every(k => zTokHit(k, wt(x), wts(x))) ? 1 : 0, x]).sort((a, b) => b[0] - a[0]).map(a => a[1]);
  }
  const isLatin = l => !/[ሀ-፿]/.test(l) && /[A-Za-z]/.test(l);
  function wWords(x) {
    return `<div class="gz" style="font-size:20px;font-weight:700;margin-bottom:8px">${esc(x[0])}</div>` + x[6].map(l => l === "" ? `<div style="height:10px"></div>`
      : isLatin(l) ? `<div style="font-size:14px;line-height:1.4;color:var(--mute);font-style:italic;margin-bottom:4px">${esc(l)}</div>` : `<div class="gz" style="font-size:19px;line-height:1.6">${esc(l)}</div>`).join("");
  }
  function wRows() {
    const L = wList();
    if (!L.length) return `<p class="note" style="margin:8px 0 0">Nothing found${zWq ? ` for “${esc(zWq)}”` : ""}. Try a word from the mezmur.</p>`;
    return `<p class="note" style="margin:8px 0 2px">${L.length} mezmur${L.length === 1 ? "" : "s"}</p>` + L.slice(0, zWn).map(x => {
      const open = zWopen === x.k, src = zW.sources[x[1]];
      const media = x[3] ? dockBtn(`data-zwplay="${x.k}"`, "w" + x.k) + (x.m ? `<button class="btn" data-zwsing="${x.k}" style="width:100%;min-height:52px;margin-bottom:8px">🎤 Hear a line, sing it back: score out of 100</button>` : "")
        : x[4] ? `<div style="position:relative;padding-top:56.25%;margin-bottom:8px;border-radius:12px;overflow:hidden"><iframe src="https://www.youtube-nocookie.com/embed/${esc(x[4])}?playsinline=1&rel=0" title="${esc(x[0])} (YouTube)" allow="encrypted-media; picture-in-picture" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div><p class="note" style="margin:0 0 8px">Plays from YouTube. No sing-back score for this one: YouTube's sound can't be analysed in the app.</p>`
        : `<p class="note" style="margin:0 0 8px">No recording on the site. <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(x[0] + " መዝሙር")}" target="_blank" rel="noopener">Look for one on YouTube ↗</a></p>`;
      return `<div style="border-top:1px solid var(--line)"><button data-zw="${x.k}" aria-expanded="${open}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">${x[3] ? "🔊" : x[4] ? "▶" : "📖"}</span><span style="flex:1;min-width:0"><b class="gz">${esc(x[0])}</b><br><span class="note">${esc(x[2])} · ${esc(src.short)}</span></span><span aria-hidden="true">${open ? "▾" : "›"}</span></button>
        ${open ? `<div style="padding:0 0 12px">${(sv => `<button data-zwstar="${x.k}" aria-pressed="${sv}" style="display:block;margin:0 0 8px auto;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:${sv ? "var(--gold-ink,#8a6a00)" : "var(--ink)"};font:inherit;font-weight:700;cursor:pointer">${sv ? "★ Saved" : "☆ Save"}</button>`)(!!wSaved()[x[5]])}${media}<div style="padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);max-height:65vh;overflow:auto">${wWords(x)}</div>
          <p class="note" style="margin:6px 0 0">Words${x[3] ? " and audio" : x[4] ? " and video" : ""} from ${esc(src.name)}. <a href="${esc(x[5])}" target="_blank" rel="noopener">Open their page ↗</a></p></div>` : ""}</div>`;
    }).join("") + (L.length > zWn ? `<button class="btn ghost" data-zwmore style="width:100%;margin-top:8px;min-height:44px">Show more (${L.length - zWn} left)</button>` : "");
  }
  // the next fixed feast (Ethiopian calendar) that has mezmurs here; movable feasts (Lent, Hosanna, Holy Week) are left out
  const WFEAST = [["ዐውደ ዓመት", 1, 1], ["መስቀል", 1, 17], ["ብዙኃን ማርያም", 1, 21], ["ዘመነ ጽጌ", 1, 26, 3, 6], ["አብርሃ ወአጽብሐ", 2, 4], ["ቅዱስ ሚካኤል", 3, 12], ["ልደት", 4, 29], ["ዘመነ ጥምቀት", 5, 11, 5, 30], ["ቃና ዘገሊላ", 5, 12]];
  function wNextFeast(groups) {
    let e = null; try { e = window.ZKNOWN && ZKNOWN._eth(); } catch(err) {} if (!e) return "";
    const today = (e.month - 1) * 30 + e.day; let best = null;
    WFEAST.forEach(([am, m, d, m2, d2]) => { const g = groups.find(x => x.startsWith(am)); if (!g) return; const a = (m - 1) * 30 + d, b = m2 ? (m2 - 1) * 30 + d2 : a;
      const wait = today >= a && today <= b ? 0 : (a - today + 390) % 390; if (!best || wait < best[0]) best = [wait, g]; });
    return best ? best[1] : "";
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zwfeast]"); if (!t) return; zWg = t.dataset.zwfeast; zWn = 12; zWopen = -1; draw(); });
  // ★ saved mezmurs, kept on this phone, keyed by the source page's address (stable when the list is rebuilt)
  const wSaved = () => { try { return JSON.parse(localStorage.getItem("geez-wsaved") || "{}"); } catch(e) { return {}; } };
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zwstar]"); if (!t || !zW) return; const x = zW.items[+t.dataset.zwstar]; if (!x) return;
    const o = wSaved(); if (o[x[5]]) delete o[x[5]]; else o[x[5]] = {t:x[0], at:Date.now()}; try { localStorage.setItem("geez-wsaved", JSON.stringify(o)); } catch(err) {} draw(); });
  function wSavedCard() {
    if (!zW) return ""; const o = wSaved(), L = Object.entries(o).sort((a, b) => b[1].at - a[1].at).map(([u]) => zW.items.find(x => x[5] === u)).filter(Boolean);
    if (!L.length) return "";
    const r = x => `<button data-zwgo="${x.k}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px;color:var(--gold-ink,#8a6a00)">★</span><span style="flex:1;min-width:0"><b class="gz">${esc(x[0])}</b><br><span class="note">${esc(x[2])}</span></span><span aria-hidden="true">›</span></button>`;
    return `<div class="card" style="margin-bottom:14px"><h2 style="margin:4px 0 6px">Your saved mezmurs (${L.length})</h2>${L.slice(0, 4).map(r).join("")}${L.length > 4 ? `<details><summary class="note" style="cursor:pointer;padding:10px 0;text-align:center">All saved (${L.length})</summary>${L.slice(4).map(r).join("")}</details>` : ""}</div>`;
  }
  // ---- Mezmur side sections ----
  const mRow = (attr, icon, t, sub) => `<button ${attr} style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">${icon}</span><span style="flex:1;min-width:0"><b class="gz">${esc(t)}</b>${sub ? `<br><span class="note">${esc(sub)}</span>` : ""}</span><span aria-hidden="true">›</span></button>`;
  function vMSaved() { wLoad(draw); if (!zW) return `<p class="note">Loading…</p>`; const c = wSavedCard(); return c || `<div class="card"><p style="margin:0">Nothing saved yet.</p><p class="note" style="margin:6px 0 0">Open a mezmur in <b>Sing it back</b> and tap ☆ Save. Saved mezmurs stay on this phone.</p></div>`; }
  function vMFeast() {
    wLoad(draw); if (!zW) return `<p class="note">Loading…</p>`;
    const cnt = {}; zW.items.forEach(x => cnt[x[2]] = (cnt[x[2]] || 0) + 1); const groups = Object.keys(cnt);
    let e = null; try { e = window.ZKNOWN && ZKNOWN._eth(); } catch(err) {} const today = e ? (e.month - 1) * 30 + e.day : 0;
    const dated = []; WFEAST.forEach(([am, m, d, m2, d2]) => { const g = groups.find(x => x.startsWith(am)); if (!g) return; const a = (m - 1) * 30 + d, b = m2 ? (m2 - 1) * 30 + d2 : a;
      dated.push([today >= a && today <= b ? 0 : (a - today + 390) % 390, g]); });
    dated.sort((x, y) => x[0] - y[0]); const used = new Set(dated.map(x => x[1])), rest = groups.filter(g => !used.has(g)).sort((a, b) => cnt[b] - cnt[a]);
    const when = w => !e ? "" : w === 0 ? "now" : w === 1 ? "tomorrow" : `in ${w} days`;
    return `<p class="mute">Mezmurs grouped by the feast or season they are sung for, the next one first. Tap one to see its mezmurs in Sing it back.</p>
      <div class="card"><h3 style="margin:0 0 4px">Feasts by date</h3>${dated.map(([w, g]) => mRow(`data-zwfeastgo="${esc(g)}"`, w === 0 ? "🟢" : "📅", g, cnt[g] + " mezmur" + (cnt[g] === 1 ? "" : "s") + (when(w) ? " · " + when(w) : ""))).join("")}</div>
      <div class="card"><h3 style="margin:0 0 4px">Moveable feasts, seasons and collections</h3>${rest.map(g => mRow(`data-zwfeastgo="${esc(g)}"`, "🎵", g, cnt[g] + " mezmur" + (cnt[g] === 1 ? "" : "s"))).join("")}</div>
      <p class="note">Moveable feasts (Lent, Palm Sunday, Holy Week) change date each year, so they are listed without a countdown.</p>`;
  }
  let zYtAll = false;
  function vMYt() {
    if (!zYt && !zYtLoad) { zYtLoad = true; fetch("data/mezmur-yt.json").then(r => r.json()).then(d => { zYt = d.videos || []; draw(); }).catch(() => { zYtLoad = false; draw(); }); }
    if (!zYt) return `<p class="note">Loading…</p>`;
    const L = zYt.map((v, k) => [k, v]).filter(([, v]) => zYtAll || v.lyr);
    return `<p class="mute">Mezmur videos on YouTube${zYtAll ? "" : " that show the words on screen"}. Watch, slow down, loop a part. No score: YouTube's sound can't be analysed in the app.</p>
      <div class="seg" style="margin-bottom:10px"><button data-zytall="0" aria-pressed="${!zYtAll}">With words (${zYt.filter(v => v.lyr).length})</button><button data-zytall="1" aria-pressed="${zYtAll}">All (${zYt.length})</button></div>
      <div class="card">${L.map(([k, v]) => mRow(`data-zyt="${k}"`, "▶", v.title, v.channel + (v.lyr ? " · 📝 words on screen" : v.lang === "en" ? " · English" : ""))).join("")}</div>`;
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zytall]"); if (!t) return; zYtAll = t.dataset.zytall === "1"; draw(); });
  let zKebSel = -1, MZB = null;
  function mezBeats() { if (!MZB) { MZB = "…"; fetch("data/mezmur-beats.json").then(r => r.json()).then(j => { MZB = j.grids || {}; draw(); }).catch(() => { MZB = {}; draw(); }); } return typeof MZB === "object" ? MZB : null; }
  function vMKeb() {
    wLoad(draw); if (!zW) return `<p class="note">Loading…</p>`;
    const A = zW.items.filter(x => x[3]); if (zKebSel < 0 && A.length) zKebSel = A[0].k;
    const groups = [...new Set(A.map(x => x[2]))], x = zW.items[zKebSel], G = mezBeats(), g = x && G && G[x[3]], r = z.rhythm, on = !!r.run;
    return `<p class="mute">Play a mezmur and keep time on the kebero. <b>Drum and score</b> plays 30 s and checks your hits against the beat the app found in the recording; <b>Just listen</b> plays it all for free drumming.</p>
      <div class="card"><label for="zKebSel" class="note">Mezmur (${A.length} with a recording)</label>
      <select id="zKebSel" class="gz" style="width:100%;font-size:16px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin:6px 0 10px">${groups.map(g => `<optgroup label="${esc(g)}">${A.filter(y => y[2] === g).map(y => `<option value="${y.k}"${y.k === zKebSel ? " selected" : ""}>${esc(y[0])}</option>`).join("")}</optgroup>`).join("")}</select>
      ${x && g ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><button class="btn ${on ? "ghost" : "red"}" data-z="${on ? "rstop" : "mkstart"}"${r.cal ? " disabled" : ""}>${on ? "■ Stop" : "🥁 Drum and score (30 s)"}</button></div><p class="note" style="margin:0 0 8px">About ${Math.round(g.bpm)} beats a minute.</p>` : x && G ? `<p class="note" style="margin:0 0 8px">No clear beat found in this recording, so no score; you can still drum along.</p>` : ""}
      ${x && !on ? dockBtn(`data-zwplay="${x.k}"`, "w" + x.k).replace("▶ Play the recording", "▶ Just listen (whole mezmur)").replace(`class="btn" `, `class="btn ghost" `) : ""}</div>${calCard()}${kebero(on || !!r.cal, "Tap the heads while the mezmur plays (the player stays at the bottom of the screen).")}${rResult(r.res)}`;
  }
  document.addEventListener("change", e => { if (e.target && e.target.id === "zKebSel") { zKebSel = +e.target.value; draw(); } });
  function webCard() {
    wLoad(draw);
    const sel = "width:100%;font-size:16px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)";
    const groups = zW ? [...new Set(zW.items.map(x => x[2]))] : [];
    return wSavedCard() + `<div class="card" id="zWcard" style="margin-bottom:14px;scroll-margin-top:12px"><h2 style="margin:4px 0 2px">Sing it back${zW ? ` (${zW.items.length} mezmurs)` : ""}</h2>
      <p class="note" style="margin:0 0 8px">Tap one: hear a line, sing it back, get a score out of 100.</p>
      ${zW && !zWg && !zWq ? (() => { const g = wNextFeast(groups); return g ? `<button class="btn ghost" data-zwfeast="${esc(g)}" style="display:block;width:100%;min-height:44px;margin-bottom:8px;text-align:left;line-height:1.35">📅 Coming up: <span class="gz">${esc(g)}</span></button>` : ""; })() : ""}
      ${zW ? `<div style="display:grid;gap:8px"><input id="zWq" type="search" value="${esc(zWq)}" placeholder="Any word, e.g. መስቀል or meskel" aria-label="Search mezmurs with words" class="gz" style="${sel}">
        <select id="zWg" aria-label="Season or feast" style="${sel}"><option value="">All seasons and feasts</option>${groups.map(g => `<option value="${esc(g)}" ${g === zWg ? "selected" : ""}>${esc(g)} (${zW.items.filter(x => x[2] === g).length})</option>`).join("")}</select></div>
        <div id="zWres">${wRows()}</div>` : `<p class="note">${zWLoad ? "Loading…" : "Couldn't load the list. Check your connection."}</p>`}</div>`;
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zwplay],[data-zssplay]"); if (!t) return;
    const k = t.dataset.zwplay != null ? "w" + t.dataset.zwplay : "s" + t.dataset.zssplay;
    if (t.dataset.pause) { if (DOCK.playing(k)) DOCK.pause(); else DOCK.play("", "", k); return; }
    if (t.dataset.zwplay != null) { const x = zW && zW.items[+t.dataset.zwplay]; if (x) DOCK.play(x[3], x[0], k); }
    else { const x = zSS && zSS.items.find(y => y[0] === +t.dataset.zssplay); if (x) DOCK.play(`https://awdemehret.org/apps/uploads/${x[3]}.mp3`, x[2], k); } });
  document.addEventListener("mezdock", () => { if (document.getElementById("zWres")) wRedraw(); if (document.getElementById("zSSres")) ssRedraw(); });
  // sing it back: the recording's melody line (data/zema/webmez.json, scripts/build-webmez.py) scored on the Sing screen
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-zwsing]"); if (!t || !zW) return;
    const x = zW.items[+t.dataset.zwsing]; if (!x || !x.m || !window.ZKNOWN) return; DOCK.stop(); t.disabled = true;
    let ok = false; try { ok = await ZKNOWN.singAt("webmez", x.m[0], x.m[1], 0); } catch(err) {}
    t.disabled = false; if (!ok) { t.textContent = "Couldn't open the singing screen. Check your connection."; } });
  const wRedraw = () => { const b = document.getElementById("zWres"); if (b) b.innerHTML = wRows(); };
  // ---------- Zema "Sing it back": the Known-zema lines that have words (data/zema/sing.json, scripts/build-zema-sing.py) ----------
  // Same steps as the Mezmur list: pick a collection and a feast month, read the words, hear a line, sing it back, score /100.
  let zS = null, zSLoad = false, zSErr = false, zSq = "", zSc = "", zSg = null, zSn = 12, zSopen = "";
  const zSW = {};
  const curMon = () => { try { return (window.ZKNOWN && ZKNOWN._eth().month) || 0; } catch(e) { return 0; } };
  function sLoad() {
    if (zS || zSLoad) return; zSLoad = true;
    fetch("data/zema/sing.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
      zS = {cats:d.cats.map(c => [c[0], c[1], c[3].length]), items:[]};
      d.cats.forEach(([cat, name, , groups]) => { let w = 0; groups.forEach(([gn, mon, rows], gk) => rows.forEach(([t, g, i, first]) => zS.items.push({cat, name, gn, gk, mon, t, g, i, first, w:w++, k:cat + ":" + g + ":" + i, n:zNorm(t + " " + first + " " + gn)}))); });
      zSLoad = false; draw(); }).catch(() => { zSLoad = false; zSErr = true; draw(); });
  }
  function sList() {
    if (!zS) return []; const m = curMon(), toks = zNorm(zSq).split(" ").filter(Boolean);
    return zS.items.filter(x => (!zSc || x.cat === zSc) && (zSg === "mon" ? x.mon === m : zSg != null && zSg !== "" ? x.gk === +zSg : true) && toks.every(t => x.n.includes(t)));
  }
  function sWords(x) {
    const W = zSW[x.cat];
    if (!W) { if (W !== false) { zSW[x.cat] = false; fetch("data/zema/sing-" + x.cat + ".json").then(r => r.json()).then(j => { zSW[x.cat] = j; sRedraw(); }).catch(() => { delete zSW[x.cat]; }); } return `<p class="note" style="margin:0">Loading the words…</p>`; }
    const w = W[x.w]; if (!w) return "";
    return `<div class="gz" style="font-size:20px;font-weight:700;margin-bottom:8px">${esc(x.t)}</div>` + (window.MLK ? MLK.use(x.k, w[1], sRedraw) : w[1].map(l => l.trim() ? `<div class="gz" style="font-size:19px;line-height:1.6">${esc(l)}</div>` : `<div style="height:10px"></div>`).join(""))
      + `<p class="note" style="margin:8px 0 0">Words: ${esc(w[0])}. Recording: ethiopianorthodox.org.</p>`;
  }
  function sRows() {
    const L = sList();
    if (!L.length) return `<p class="note" style="margin:8px 0 0">Nothing found${zSq ? ` for “${esc(zSq)}”` : ""}. Try another word, or choose all months.</p>`;
    return `<p class="note" style="margin:8px 0 2px">${L.length.toLocaleString()} zema line${L.length === 1 ? "" : "s"}</p>` + L.slice(0, zSn).map(x => {
      const open = zSopen === x.k;
      return `<div style="border-top:1px solid var(--line)"><button data-zsx="${esc(x.k)}" aria-expanded="${open}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">🎤</span><span style="flex:1;min-width:0"><b class="gz">${esc(x.t)}</b><br><span class="note">${esc(x.gn)} · ${esc(x.name)}</span></span><span aria-hidden="true">${open ? "▾" : "›"}</span></button>
        ${open ? `<div style="padding:0 0 12px"><button class="btn" data-zssing="${esc(x.k)}" style="width:100%;min-height:52px;margin-bottom:8px">🎤 Hear a line, sing it back: score out of 100</button><div style="padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);max-height:65vh;overflow:auto">${sWords(x)}</div></div>` : ""}</div>`;
    }).join("") + (L.length > zSn ? `<button class="btn ghost" data-zsmore style="width:100%;margin-top:8px;min-height:44px">Show more (${(L.length - zSn).toLocaleString()} left)</button>` : "");
  }
  function zemaSingCard() {
    sLoad();
    const sel = "width:100%;font-size:16px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)", m = curMon();
    if (zS && zSg == null) zSg = zS.items.some(x => x.mon === m) ? "mon" : "";
    const inCat = zS ? zS.items.filter(x => !zSc || x.cat === zSc) : [], monN = inCat.filter(x => x.mon === m).length;
    const groups = zS && zSc ? [...new Map(inCat.map(x => [x.gk, x.gn])).entries()] : [];
    return `<div class="card" style="margin-bottom:14px"><h2 style="margin:4px 0 2px">Sing it back${zS ? ` (${zS.items.length.toLocaleString()} zema lines)` : ""}</h2>
      <p class="note" style="margin:0 0 8px">Tap one: hear a line, sing it back, get a score out of 100. To find a word, use the search box above.</p>
      ${zS ? `<div style="display:grid;gap:8px">
        <select id="zSc" aria-label="Collection" style="${sel}"><option value="">All collections</option>${zS.cats.map(c => `<option value="${c[0]}" ${c[0] === zSc ? "selected" : ""}>${esc(c[1])} (${zS.items.filter(x => x.cat === c[0]).length})</option>`).join("")}</select>
        <select id="zSg" aria-label="Month or group" style="${sel}"><option value="">${zSc ? "All groups" : "All months"}</option>${m && monN ? `<option value="mon" ${zSg === "mon" ? "selected" : ""}>📅 This month: ${ZMON[m - 1]} (${monN})</option>` : ""}${groups.map(([gk, gn]) => `<option value="${gk}" ${String(gk) === String(zSg) ? "selected" : ""}>${esc(gn)}</option>`).join("")}</select></div>
        <div id="zSres">${sRows()}</div>` : `<p class="note">${zSErr ? "Couldn't load the list. Check your connection." : "Loading…"}</p>`}</div>`;
  }
  const sRedraw = () => { const b = document.getElementById("zSres"); if (b) b.innerHTML = sRows(); };
  document.addEventListener("input", e => { if (e.target && e.target.id === "zSq") { zSq = e.target.value; zSn = 12; clearTimeout(sRedraw.t); sRedraw.t = setTimeout(sRedraw, 150); } });
  document.addEventListener("change", e => { const id = e.target && e.target.id; if (id === "zSc") { zSc = e.target.value; zSg = ""; zSn = 12; zSopen = ""; draw(); } else if (id === "zSg") { zSg = e.target.value; zSn = 12; zSopen = ""; sRedraw(); } });
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-zsx],[data-zsmore],[data-zssing]"); if (!t) return;
    if (t.hasAttribute("data-zsmore")) { zSn += 24; return sRedraw(); }
    if (t.dataset.zsx != null) { zSopen = zSopen === t.dataset.zsx ? "" : t.dataset.zsx; return sRedraw(); }
    const [cat, g, i] = t.dataset.zssing.split(":"); if (!window.ZKNOWN) return; DOCK.stop(); t.disabled = true;
    let ok = false; try { ok = await ZKNOWN.singAt(cat, +g, +i, 0); } catch(err) {}
    t.disabled = false; if (!ok) t.textContent = "Couldn't open the singing screen. Check your connection."; });
  // ---------- side bar: the practice tools (a column on wide screens, a row of buttons on phones) ----------
  function sideBar(mode, cur) {
    const G = mode === "mezmur"
      ? [["Sing", [['data-zhome="zWcard"', "▶", "Sing it back", "Sing"], ['data-zt="msaved"', "★", "Saved mezmurs", "Saved"], ['data-zt="studio"', "🎙", "My takes", "Takes"], ['data-zmic="1"', "🎤", "Mic check", "Mic"]]],
         ["Find", [['data-zt="mfeast"', "📅", "By feast and season", "Feasts"], ['data-zt="myt"', "📺", "Videos with words", "Videos"]]],
         ["Practise", [['data-zt="mkeb"', "🥁", "Kebero along", "Kebero"]]],
         ["Your mezmurs", [['data-zmadd="1"', "＋", "Add a mezmur", "Add"], ['data-zmadd="mine"', "🎵", "Mezmurs I added", "Mine"], ['data-aitrain="1"', "🤖", "Teach the AI", "AI"]]]]
      // v133: seven plain-language places instead of fifteen tools; the tools live inside them
      : [["Aquaquam", [['data-zt="tsige"', "🌼", "Mahlete Tsige", "Tsige"], ['data-zt="wref"', "📜", "Wereb reference", "Wereb"]]],
         ["Sing", [['data-zt="practice"', "🎤", "Sing a chant", "Sing"], ['data-zt="known"', "☰", "All recordings", "All"], ['data-zt="studio"', "🎙", "My recordings", "Mine"]]],
         ["Get ready", [['data-zt="warm"', "🌅", "Warm up my voice", "Warm up"], ['data-zt="rhythm"', "🥁", "Kebero and aquaquam", "Kebero"]]],
         ["Understand", [['data-zt="learn"', "📖", "How zema works", "Learn"], ['data-zt="wereb"', "📚", "Werebs and books", "Books"], ['data-zt="mdb"', "🔣", "Milikit library", "Signs"]]],
         ["Teacher", [['data-zt="mypriest"', "🧑‍🏫", "My priest", "Priest"]]]];
    return `<nav class="zside" aria-label="Practice tools">${G.map(([h, T]) => `<div class="zside-g"><div class="zside-h">${esc(h)}</div><div class="zside-r">${T.map(([a, ic, t, sh]) => `<button ${a} class="zside-b" aria-label="${esc(t)}"${cur && a === `data-zt="${cur}"` ? ` aria-current="page"` : ""}><span aria-hidden="true" class="zside-i">${ic}</span><span class="zside-t" aria-hidden="true">${esc(t)}</span><span class="zside-s" aria-hidden="true">${esc(sh || t)}</span></button>`).join("")}</div></div>`).join("")}</nav>`;
  }
  const ZSIDE_CSS = `<style id="zsidecss">.zlayout{display:grid;grid-template-columns:58px minmax(0,1fr);gap:8px;align-items:start}
    .zside-t{display:none}.zside-s{display:block;font-size:11px}
    @media (max-width:599px){.zphone-hide{display:none!important}.zwu{padding:10px 12px!important;gap:10px!important}.zwu .zwu-n{width:34px!important;height:34px!important;font-size:16px!important}.zwu-why{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.zmain .card{padding-left:12px;padding-right:12px}}
    @media (min-width:600px){.zside-t{display:inline}.zside-s{display:none}}
    .zside{position:sticky;top:8px;margin:0;padding:6px 4px;border-radius:16px;background:var(--card);max-height:calc(100vh - 150px);overflow-y:auto;scrollbar-width:none}.zside::-webkit-scrollbar{display:none}
    .zside-g+.zside-g{border-top:1px solid var(--line);margin-top:4px;padding-top:4px}
    .zside-h{display:none;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--mute);margin:2px 8px 4px}
    .zside-r{display:flex;flex-direction:column;gap:2px}
    .zside-b{display:flex;flex-direction:column;gap:2px;align-items:center;width:100%;min-height:44px;padding:6px 2px;border:0;border-radius:12px;background:none;color:var(--ink);font:inherit;font-size:11px;line-height:1.15;font-weight:600;text-align:center;cursor:pointer}.zside-b:hover{background:var(--bg)}.zside-b[aria-current]{background:var(--bg);color:var(--red);box-shadow:inset 3px 0 0 var(--red)}
    .zside-i{font-size:20px;width:22px;text-align:center}
    @media (min-width:600px){.zlayout{grid-template-columns:220px minmax(0,1fr);gap:16px}.zside{padding:10px;max-height:none;overflow:visible}.zside-h{display:block}
      .zside-b{flex-direction:row;gap:8px;padding:8px 10px;font-size:15px;text-align:left}.zside-g+.zside-g{margin-top:8px;padding-top:8px}}
    @media (min-width:900px){.zlayout{grid-template-columns:240px minmax(0,1fr);gap:18px;width:min(1100px,calc(100vw - 48px));margin-left:calc((100% - min(1100px,calc(100vw - 48px))) / 2)}.zside{top:12px}}</style>`;
  const layout = (mode, main, cur) => ZSIDE_CSS + `<div class="zlayout">${sideBar(mode, cur)}<div class="zmain">${main}</div></div>`;
  document.addEventListener("pointerdown", e => { const k = e.target.closest && e.target.closest("[data-keb]"); if (k) { e.preventDefault(); tap(k.dataset.keb); } });  // finger down, not lift: click fires on release, 50-100 ms later
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zhome]"); if (!t) return; z.sub = "practice"; draw();
    setTimeout(() => { const el = document.getElementById(t.dataset.zhome); if (el) el.scrollIntoView({behavior:"smooth", block:"start"}); }, 60); });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zwfeastgo]"); if (!t) return; zWg = t.dataset.zwfeastgo; zWq = ""; zWn = 12; zWopen = -1; z.sub = "practice"; draw();
    setTimeout(() => { const el = document.getElementById("zWcard"); if (el) el.scrollIntoView({behavior:"smooth", block:"start"}); }, 60); });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zjump]"); if (!t) return; const el = document.getElementById(t.dataset.zjump); if (el) el.scrollIntoView({behavior:"smooth", block:"start"}); });
  document.addEventListener("input", e => { if (e.target && e.target.id === "zWq") { zWq = e.target.value; zWn = 12; clearTimeout(wRedraw.t); wRedraw.t = setTimeout(wRedraw, 150); } });
  document.addEventListener("change", e => { if (e.target && e.target.id === "zWg") { zWg = e.target.value; zWn = 12; zWopen = -1; wRedraw(); } });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zw],[data-zwmore]"); if (!t) return;
    if (t.hasAttribute("data-zwmore")) zWn += 24; else zWopen = zWopen === +t.dataset.zw ? -1 : +t.dataset.zw; wRedraw(); });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zwgo]"); if (!t || !zW) return;
    const x = zW.items[+t.dataset.zwgo]; if (!x) return;
    zWq = x[0]; zWg = ""; zWn = 12; zWopen = x.k; const q = document.getElementById("zWq"), c = document.getElementById("zWg"); if (q) q.value = zWq; if (c) c.value = ""; wRedraw();
    const b = document.getElementById("zWres"); if (b && b.scrollIntoView) b.scrollIntoView({block:"start", behavior:"smooth"}); });
  let zYt = null, zYtLoad = false, zYtF = "words", zGez = null, zGezLoad = false;
  // ---- search every zema and mezmur (data/zema/search.json, built by scripts/zsearch.py) ----
  let zIdx = null, zIdxLoad = null, zQ = "", zF = "all";
  const zIsWer = x => /wereb|ወረብ/i.test(x.t + " " + x.gn), zIsMez = x => (x.cat === "mezmur" || (x.cat === "aquaquam" && /^Mezmur/.test(x.gn))) && !zIsWer(x);
  const zRecent = () => { try { return JSON.parse(localStorage.getItem("geez-zrecent") || "[]"); } catch(e) { return []; } };
  const zRemember = () => { const q = zQ.trim(); if (!q) return; try { localStorage.setItem("geez-zrecent", JSON.stringify([q].concat(zRecent().filter(x => x !== q)).slice(0, 6))); } catch(e) {} };
  const FAMS = {"ሠ":"ሰ","ኀ":"ሀ","ሐ":"ሀ","ኸ":"ሀ","ዐ":"አ","ፀ":"ጸ","ኍ":"ሀ","ኵ":"ከ","ዉ":"ው","ቍ":"ቀ","ጕ":"ገ"};
  const zNorm = s => String(s || "").toLowerCase().replace(/[\u1200-\u137F]/g, c => { const o = c.charCodeAt(0); if (o >= 0x1369) return c; const b = String.fromCharCode(o - (o - 0x1200) % 8); return FAMS[b] || b; }).replace(/[፡።፣፤፥፦፧፨.,;:!?'"()\-=·/]+/g, " ").replace(/\s+/g, " ").trim();
  // Sound-alike key: consonants only, so "selam", "selaam" and ሰላም all give "slm"; lets people search Ge'ez words with an English keyboard.
  // Vowels, y, w and the vowel carriers አ/ዐ are dropped (spellings vary most there); doubled letters collapse.
  const SKC = {"ሀ":"h","ለ":"l","ሐ":"h","መ":"m","ሠ":"s","ረ":"r","ሰ":"s","ሸ":"x","ቀ":"k","ቐ":"k","በ":"b","ቨ":"v","ተ":"t","ቸ":"c","ኀ":"h","ነ":"n","ኘ":"n","አ":"","ከ":"k","ኸ":"h","ወ":"","ዐ":"","ዘ":"z","ዠ":"j","የ":"","ደ":"d","ዸ":"d","ጀ":"j","ገ":"g","ጘ":"g","ጠ":"t","ጨ":"c","ጰ":"p","ጸ":"s","ፀ":"s","ፈ":"f","ፐ":"p"};
  const zSkL = w => w.replace(/sh/g, "x").replace(/ch/g, "c").replace(/t[sz]/g, "s").replace(/ph/g, "f").replace(/ny/g, "n").replace(/zh/g, "j").replace(/kh/g, "h").replace(/q/g, "k").replace(/[aeiouəäyw'`]/g, "");
  const zSk = n => String(n || "").replace(/[a-zəä'`]+/g, zSkL).replace(/[\u1200-\u137F]/g, c => { const o = c.charCodeAt(0), k = SKC[String.fromCharCode(o - (o - 0x1200) % 8)]; return k == null ? "" : k; })
    .replace(/[0-9]/g, "").replace(/([a-z])\1+/g, "$1").replace(/\s+/g, " ").trim();
  // Only words typed in Latin letters get the sound-alike match (Ge'ez typed in Ge'ez is matched as typed). A short key (3 consonants or fewer)
  // must be a whole word ("slm" finds ሰላም, not ሰሎሞን); a longer one may start a word.
  const zToks = q => zNorm(q).split(" ").filter(Boolean).map(t => { const s = /[a-z]/.test(t) ? zSk(t) : ""; return {t, s:s.length < 2 ? "" : " " + s + (s.length <= 3 ? " " : "")}; });
  const zSkPad = n => " " + zSk(n) + " ";
  // 2 = the word as typed, 1 = sounds alike, 0 = no match
  const zTokHit = (k, n, sk) => n.includes(k.t) ? 2 : k.s && sk.includes(k.s) ? 1 : 0;
  function zLoadIdx() {
    if (!zIdxLoad) zIdxLoad = fetch("data/zema/search.json").then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(d => {
      const per = {}, gl = d.groups.map(([ci]) => (per[ci] = (per[ci] == null ? -1 : per[ci]) + 1)); // group's index inside its category
      zIdx = d.items.map(([gi, ii, t, w]) => { const [ci, gn] = d.groups[gi], [cat, cn] = d.cats[ci]; return {cat, cn, g:gl[gi], i:ii, t, w, gn, nt:zNorm(t), ni:zNorm(t.split("·")[0].split("=").pop()).replace(/^\d+ /, ""), nx:zNorm(gn + " " + cn + " " + w)}; }); zIdx.forEach(x => { x.skt = zSkPad(x.nt); x.sk = zSkPad(x.nx); });
      // full words of the chants whose words are longer than the index keeps; search works without them until they arrive
      fetch("data/zema/search-words.json").then(r => r.json()).then(F => { F.forEach(([k, w]) => { const x = zIdx[k]; if (x) { x.wf = w; x.nw = zNorm(w); x.skw = zSkPad(x.nw); } }); zSearchDraw(); }).catch(() => {});
    }).catch(e => { zIdxLoad = null; throw e; });
    if (!zYt && !zYtLoad) { zYtLoad = true; fetch("data/mezmur-yt.json").then(r => r.json()).then(d => { zYt = d.videos || []; zSearchDraw(); }).catch(() => { zYtLoad = false; }); }
    return zIdxLoad;
  }
  function zFind(q) {
    const K = zToks(q), toks = K.map(k => k.t); if (!toks.length || (!zIdx && zMode !== "mezmur")) return [];
    const hit = [];
    const mez = zMode === "mezmur", isMez = x => (x.cat === "mezmur" || (x.cat === "aquaquam" && /^Mezmur/.test(x.gn))) && !/wereb|ወረብ/i.test(x.t + " " + x.gn);
    if (!mez) for (const x of zIdx) { let score = 0, ok = true; for (const k of K) { if (x.nt.includes(k.t)) score += (" " + x.nt + " ").includes(" " + k.t + " ") ? 30 : 20; else if (k.s && x.skt.includes(k.s)) score += 16; else if (x.nx.includes(k.t)) score += 1.5; else if (k.s && x.sk.includes(k.s)) score += 1; else if (x.nw && x.nw.includes(k.t)) score += 1; else if (k.s && x.skw && x.skw.includes(k.s)) score += 0.8; else { ok = false; break; } } if (ok) { hit.push([score + (x.ni.startsWith(toks.join(" ")) ? 3 : 0) + (x.w ? 1 : 0), x]); } }
    hit.sort((a, b) => b[0] - a[0]);
    const yt = (zYt || []).map((v, k) => [k, v]).filter(([, v]) => { const n = v.n || (v.n = zNorm(v.title + " " + v.channel)), sk = v.sk || (v.sk = zSkPad(n)); return K.every(k => zTokHit(k, n, sk)); });
    const ss = mez && zSS ? zSS.items.filter(x => toks.every(t => (x.n || (x.n = zNorm(x[2]))).includes(t))) : [];
    const q1 = toks.join(" "), wt = x => x.nt || (x.nt = zNorm(x[0]));  // title matches first, then words matches
    const web = mez && zW ? zW.items.filter(x => K.every(k => zTokHit(k, x.n, x.sk || (x.sk = zSkPad(x.n))))).map(x => [wt(x).startsWith(q1) ? 2 : toks.every(t => wt(x).includes(t)) ? 1 : 0, x]).sort((a, b) => b[0] - a[0]).map(a => a[1]) : [];
    return {list:hit.map(h => h[1]), yt, ss, web};
  }
  function zSnip(x, q) {
    const K = zToks(q); if (K.some(k => x.nt.includes(k.t))) return "";
    const W = String(x.wf || x.w || "").split(/\s+/), i = W.findIndex(w => { const n = zNorm(w), sk = zSkPad(n); return K.some(k => n.includes(k.t) || (k.s && sk.includes(k.s))); });
    return i < 0 ? "" : (i > 3 ? "…" : "") + W.slice(Math.max(0, i - 3), i + 5).join(" ") + (i + 5 < W.length ? "…" : "");
  }
  function zSearchDraw() {
    const box = document.getElementById("zSearchRes"); if (!box) return;
    if (!zQ.trim()) { const R = zRecent(); box.innerHTML = R.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0 0"><span class="note">Recent:</span>${R.map(q => `<button class="chip" style="border:1px solid var(--line);color:var(--ink);font:inherit;font-weight:600;min-height:36px;cursor:pointer" data-zrq="${esc(q)}">${esc(q)}</button>`).join("")}<button class="chip" style="border:1px solid var(--line);color:var(--ink);font:inherit;font-weight:600;min-height:36px;cursor:pointer" data-zrq="" aria-label="Clear recent searches">✕</button></div>` : ""; return; }
    if (!zIdx && zMode !== "mezmur") { box.innerHTML = `<p class="note" style="margin:8px 0 0">Loading the list…</p>`; zLoadIdx().then(zSearchDraw, () => { box.innerHTML = `<p class="note" style="margin:8px 0 0;color:var(--red)">Couldn't load the list. Check your connection.</p>`; }); return; }
    if (zMode === "mezmur") wLoad(zSearchDraw);
    const r = zFind(zQ), LA = r.list || [], YA = zMode === "mezmur" ? [] : r.yt || [], W = r.web || [], SSr = zMode === "mezmur" ? [] : r.ss || [];
    // zema mode: filter the results to chants, werebs or mezmurs (YouTube videos count as mezmurs)
    const cnt = {all:LA.length + YA.length, chant:LA.filter(x => !zIsWer(x) && !zIsMez(x)).length, wereb:LA.filter(zIsWer).length, mezmur:LA.filter(zIsMez).length + YA.length};
    if (zMode === "mezmur" || !cnt[zF]) zF = "all";
    const L = zF === "all" ? LA : LA.filter(zF === "wereb" ? zIsWer : zF === "mezmur" ? zIsMez : x => !zIsWer(x) && !zIsMez(x)), Y = zF === "all" || zF === "mezmur" ? YA : [], n = L.length + W.length + Y.length + SSr.length;
    const chips = zMode === "mezmur" || cnt.all < 2 ? "" : `<div class="seg" style="flex-wrap:wrap;margin:8px 0 0" role="group" aria-label="Show">${[["all","All"],["chant","Chants"],["wereb","Werebs"],["mezmur","Mezmurs"]].filter(([k]) => k === "all" || cnt[k]).map(([k, l]) => `<button data-zf="${k}" aria-pressed="${zF === k}">${l} ${cnt[k]}</button>`).join("")}</div>`;
    const rowB = (attr, icon, t, sub) => `<button ${attr} style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">${icon}</span><span style="flex:1;min-width:0"><b class="gz">${esc(t)}</b><br><span class="note">${esc(sub)}</span></span><span aria-hidden="true">›</span></button>`;
    box.innerHTML = !n ? `<p class="note" style="margin:8px 0 0">Nothing found for “${esc(zQ)}”. Try fewer words, or the first words of the chant in Ge'ez.</p>`
      : chips + `<p class="note" style="margin:8px 0 2px">${n > 60 ? "First 60 of " + n : n} found${/[a-z]/i.test(zQ) && /[\u1200-\u137F]/.test(L.slice(0, 3).map(x => x.t).join("")) ? " · Latin letters also find Ge'ez words that sound alike" : ""}</p>` + L.slice(0, 60).map(x => rowB(`data-zs="${x.cat}:${x.g}:${x.i}"`, x.w ? "📖" : "🎤", x.t, x.cn + " · " + x.gn + ((sn => sn ? " · “" + sn + "”" : x.w ? " · " + x.w.slice(0, 40) : "")(zSnip(x, zQ))))).join("")
        + W.slice(0, 60).map(x => rowB(`data-zwgo="${x.k}"`, x[3] ? "🔊" : x[4] ? "▶" : "📖", x[0], "With words · " + x[2] + " · " + zW.sources[x[1]].short)).join("")
        + Y.slice(0, Math.max(0, 60 - L.length - W.length)).map(([k, v]) => rowB(`data-zyt="${k}"`, "▶", v.title, "YouTube" + (v.lyr ? " · 📝 words on screen" : v.lang === "en" ? " · English" : "") + " · " + v.channel + " · no score")).join("")
        + SSr.slice(0, Math.max(0, 60 - L.length - W.length - Y.length)).map(x => rowB(`data-zssgo="${x[0]}"`, x[3] ? "🔊" : "📖", x[2], "Sunday-school mezmur · " + (x[1] >= 0 ? zSS.cats[x[1]] : "awdemehret.org"))).join("");
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zssgo]"); if (!t || !zSS) return;
    const x = zSS.items.find(y => y[0] === +t.dataset.zssgo); if (!x) return;
    zSSq = x[2]; zSSc = -1; zSSn = 12; zSSopen = x[0]; const q = document.getElementById("zSSq"), c = document.getElementById("zSSc"); if (q) q.value = zSSq; if (c) c.value = "-1"; ssRedraw();
    const b = document.getElementById("zSSres"); if (b && b.scrollIntoView) b.scrollIntoView({block:"start", behavior:"smooth"}); });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zf],[data-zrq]"); if (!t) return;
    if (t.dataset.zf) { zF = t.dataset.zf; return zSearchDraw(); }
    if (!t.dataset.zrq) { try { localStorage.removeItem("geez-zrecent"); } catch(err) {} return zSearchDraw(); }
    zQ = t.dataset.zrq; const i = document.getElementById("zSearch"); if (i) i.value = zQ; zSearchDraw(); });
  // remember a search once a result from it is opened
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#zSearchRes [data-zs],#zSearchRes [data-zwgo],#zSearchRes [data-zyt],#zSearchRes [data-zssgo]")) zRemember(); }, true);
  document.addEventListener("input", e => { if (e.target && e.target.id === "zSearch") { zF = "all"; zQ = e.target.value; clearTimeout(zSearchDraw.t); zSearchDraw.t = setTimeout(zSearchDraw, 150); } });
  document.addEventListener("focusin", e => { if (e.target && e.target.id === "zSearch") zLoadIdx().catch(() => {}); });
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-zs]"); if (!t) return; const [cat, g, i] = t.dataset.zs.split(":"); zStartMsg = "";
    try { t.disabled = true; if (!(window.ZKNOWN && await ZKNOWN.singAt(cat, +g, +i, 0))) zStartMsg = "Couldn't open that chant."; } catch(err) { zStartMsg = "Couldn't load it (" + ((err && err.message) || "no connection") + ")."; }
    t.disabled = false; if (zStartMsg && window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  const zSearchCard = () => `<div class="card" style="margin-bottom:14px;padding:12px 14px"><label for="zSearch" class="note" style="display:block;margin-bottom:6px">${zMode === "mezmur" ? "Search mezmurs (no wereb or other zema)" : `Search all zema by any word, in Ge'ez or English letters${zIdx ? ` (${zIdx.length.toLocaleString()} recordings)` : ""}`}</label>
    <input id="zSearch" type="search" enterkeyhint="search" autocomplete="off" value="${esc(zQ)}" placeholder="${zMode === "mezmur" ? "e.g. መስቀል, meskel, ሚካኤል, Mary" : "e.g. ናሁ, selam, kidane mihret, wereb"}" style="width:100%;font-size:17px;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">
    <div id="zSearchRes" aria-live="polite"></div></div>`;
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-zgez]"); if (!t || !zGez) return; const v = zGez[+t.dataset.zgez]; if (!v) return; zStartMsg = "";
    try { t.disabled = true; if (!(window.ZKNOWN && await ZKNOWN.singAt("aquaquam", v.g, v.i, 0))) zStartMsg = "Couldn't open that mezmur."; } catch(err) { zStartMsg = "Couldn't load the mezmur (" + ((err && err.message) || "no connection") + ")."; }
    t.disabled = false; if (zStartMsg && window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  document.addEventListener("click", e => { const f = e.target.closest && e.target.closest("[data-zytf]"); if (f) { zYtF = f.dataset.zytf; draw(); } });
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-zyt]"); if (!t || !zYt) return; const v = zYt[+t.dataset.zyt]; if (v && window.VPRACTICE) VPRACTICE.open(Object.assign({cat:"mezmur"}, v)); });
  let zMode = (() => { try { return localStorage.getItem("geez-zmode") === "mezmur" ? "mezmur" : "zema"; } catch(e) { return "zema"; } })(), zMez = null, zMezLoad = false;
  document.addEventListener("click", async e => {
    const m = e.target.closest && e.target.closest("[data-zmode]");
    if (m) { zMode = m.dataset.zmode; zStartMsg = ""; try { localStorage.setItem("geez-zmode", zMode); } catch(err) {} if (window.ZEMA && ZEMA._api) ZEMA._api.draw(); return; }
    const t = e.target.closest && e.target.closest("[data-zmez]"); if (!t) return; zStartMsg = "";
    try { t.disabled = true; const v = t.dataset.zmez, ok = window.ZKNOWN && await (v === "pick" ? ZKNOWN.singMezmur() : ZKNOWN.singMezmur(...v.split(":"))); if (!ok) zStartMsg = "Couldn't open that mezmur."; }
    catch(err) { zStartMsg = "Couldn't load the mezmur (" + ((err && err.message) || "no connection") + ")."; }
    t.disabled = false; if (zStartMsg && window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-zstart]"); if (!t) return; const v = t.dataset.zstart; zStartMsg = "";
    if (v.indexOf("lesson:") === 0) { if (window.SOCIAL && SOCIAL.singLesson) SOCIAL.singLesson(v.slice(7)); return; }
    try { t.disabled = true; const ok = window.ZKNOWN && await ZKNOWN.singToday(); if (!ok) zStartMsg = "Couldn't open today's chant."; } catch(err) { zStartMsg = "Couldn't load today's chant (" + ((err && err.message) || "no connection") + ")."; }
    t.disabled = false; if (zStartMsg && window.ZEMA && ZEMA._api) ZEMA._api.draw(); });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const z = {sub:"practice", voice:"mid", res:null, guess:null, busy:"", micBlocked:false, refs:[], calib:{n:0, ok:0}, quiz:null, rhythm:{stage:0, clip:0, res:null}, pendingDel:null, form:{name:"", kind:"zema", mode:"ግዕዝ"}};
  try { const c = JSON.parse(localStorage.getItem("geez-zema-calib") || "null"); if (c) z.calib = c; } catch(e) {}
  let root = null, ac = null, live = null;
  const SILENT = "data:audio/wav;base64,UklGRvQHAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YdAHAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
  let unlockEl = null;
  const audio = () => {
    try { if (navigator.audioSession && !live) navigator.audioSession.type = "playback"; } catch(e) {}
    // iOS can leave a context "interrupted" (after the mic, a call or another app's audio) or closed: start a fresh one
    if (ac && (ac.state === "closed" || ac.state === "interrupted") && !live) { try { ac.close(); } catch(e) {} ac = null; }
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    // iOS: playing a real media clip moves sound to the media channel, so the ring/silent switch doesn't mute the tones
    try { if (!unlockEl) { unlockEl = new Audio(SILENT); unlockEl.setAttribute("playsinline", ""); } unlockEl.currentTime = 0; unlockEl.play().catch(() => {}); } catch(e) {}
    // a one-sample buffer played inside the tap unlocks the context on older iOS
    try { const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } catch(e) {}
    if (ac.state !== "running") ac.resume().catch(() => {});
    clearTimeout(audio.t); audio.t = setTimeout(() => { if (ac && ac.state !== "running") soundHint(); }, 900);
    return ac;
  };
  function soundHint() { if (document.getElementById("zSndHint")) return; const el = document.createElement("div"); el.id = "zSndHint"; el.setAttribute("role", "status");
    el.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:90;background:var(--ink);color:var(--bg);padding:12px 14px;border-radius:14px;font-size:15px;max-width:520px;margin:0 auto";
    el.textContent = "No sound? Turn off silent mode (the switch or Action button on the side of the iPhone), turn the volume up, then tap Play again.";
    document.body.appendChild(el); setTimeout(() => el.remove(), 7000); }
  const micAllowed = (() => { try { const p = document.permissionsPolicy || document.featurePolicy; return p && p.allowsFeature ? p.allowsFeature("microphone") : true; } catch(e) { return true; } })();
  const hasMic = () => micAllowed && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); // a refusal is shown with help, but every tap tries again

  // ---------- content ----------
  const TERMS = [["ዜማ","chant, melody"],["ዐቋቋም","aquaquam: chant with movement"],["መቋሚያ","prayer staff"],["ጸናጽል","sistrum"],["ከበሮ","drum"],["ማኅሌት","night hymnody (mahlet)"],["ደብተራ","debtera, trained cantor"],["መሪጌታ","mergeta, master of chant"],["ድጓ","Deggwa, hymnary"],["ምልክት","sign; notation mark"],["ግዕዝ","Ge'ez mode"],["ዕዝል","Ezel mode"],["አራራይ","Araray mode"],["ቅኔ","qene, sacred poetry"],["ወረብ","wereb, short antiphon with movement"]];
  const LEARN = `
  <div class="card"><h3>What zema is</h3><p>Zema (ዜማ) is the chant of the Ethiopian Church. Tradition credits it to <b>St Yared</b> (6th century, Aksum) and teaches that he received it by divine inspiration. It is learned orally in <b>Zema bet</b> (chant school) from a <b>mergeta</b> over many years. <span class="ev">Tradition</span></p>
  <p>Three modes (ዜማ ሦስቱ): <b class="gz">ግዕዝ</b> Ge'ez (plain, used on ordinary days), <b class="gz">ዕዝል</b> Ezel (solemn, for fasts and mourning), <b class="gz">አራራይ</b> Araray (lighter, for joy). Scholars describe the modes by their stock melodic formulas rather than as fixed Western scales. <span class="ev">Scholarly</span></p>
  <p>Main books: <b class="gz">ድጓ</b> Deggwa (hymns for the year), <b class="gz">ጾመ ድጓ</b> Tsome Deggwa (Lent), <b class="gz">ምዕራፍ</b> Mi'eraf (chants for the Psalter and offices), <b class="gz">ዝማሬ</b> Zimmare and <b class="gz">መዋሥዕት</b> Mewasit (Eucharistic and memorial chants).</p></div>
  <div class="card"><h3>Melekket: how zema is written</h3><p>Chant books carry small signs (<span class="gz">ምልክት</span>) written above the words. Most are abbreviated syllables from a model hymn and stand for a whole melodic phrase, not a single note. A small set of graphic signs is also taught; examples include <span class="gz">ይዘት</span>, <span class="gz">ደረት</span>, <span class="gz">ቅናት</span>, <span class="gz">ጭረት</span>, <span class="gz">ድፋት</span>, <span class="gz">ሂደት</span>, <span class="gz">ርክርክ</span>. The signs only remind a singer of what a teacher has already taught. That is why this app cannot replace a teacher, and why the pitch lab compares you against <b>a teacher's recording</b>. <span class="ev">Scholarly</span></p></div>
  <div class="card"><h3>What aquaquam is</h3><p>Aquaquam (<span class="gz">ዐቋቋም</span>, 'standing, posture') is the art of performing zema with ordered movement, especially in the night <b>mahlet</b> before feasts. Debteras stand in rows and keep time with the <b>mequamia</b> (T-shaped prayer staff) and <b>tsenatsil</b> (sistrum), with the <b>kebero</b> (drum) at festive moments. <span class="ev">Scholarly</span></p>
  <p>Each text is sung several times in a fixed order. The aquaquam recordings on ethiopianorthodox.org label them: <b class="gz">ቁም</b> qum (standing; voice only, no staff movement), <b class="gz">ጸናጽል</b> tsenatsil (with the sistrum), <b class="gz">መረግድ</b> meregd, then in the mezmur sets <b class="gz">ጽፋት</b> tsifat and <b class="gz">አመላለስ</b> amelales. <span class="ev">Church recordings</span> Writers describe tsifat as led by the drummers and name faster forms of meregd (ንዑስ መረግድ, ዓቢይ መረግድ); <b class="gz">ዝማሜ</b> zimame names the swaying with the staff. <span class="ev">Secondary sources</span> Regional schools differ (Gondar, Bethlehem in Begemder, Tegulet in Shewa are commonly named): check the movements with your mergeta.</p></div>
  <div class="card"><h3>Words</h3><div class="wl">${TERMS.map(t => `<div><span class="gz">${t[0]}</span><span class="note">${t[1]}</span></div>`).join("")}</div><button class="btn" data-z="termlesson">Practise these words</button></div>
  <div class="card"><h3>How to use the practice tools</h3><ol style="padding-left:20px;margin:0">
  <li><b>Pitch lab:</b> warm up by holding notes and echoing short patterns. These are voice-training patterns, <i>not</i> zema melodies.</li>
  <li><b>My references:</b> ask your mergeta or a cantor to sing a line, record it, and save it here. Then practise against it: the app compares the shape of your melody to theirs and tells you where you went higher or lower.</li>
  <li><b>Ear check:</b> train your ability to hear small pitch differences, then judge your own singing before the app tells you.</li>
  <li><b>Aquaquam rhythm:</b> tap the beat of real recordings of each stage (tsenatsil, meregd, tsifat, amelales, wereb) and see how steady you are.</li></ol>
  <p class="note" style="margin-top:8px">Sources: Shelemay, K. K. & Jeffery, P. (eds.) (1993–97), <i>Ethiopian Christian Liturgical Chant: An Anthology</i>, 3 vols, A-R Editions; Shelemay, K. K. (1982) 'Zema: A Concept of Sacred Music in Ethiopia', <i>The World of Music</i> 24(3), 52–67.</p></div>`;

  // ---------- pitch detection ----------
  // gate: frames quieter than this are treated as silence. Loud recordings keep 0.008; quiet ones (iPhone microphones
  // record at about a tenth of full scale with processing off) get a gate set from their own level, see gateFor().
  function yin(x, sr, gate) { // x: Float32Array, already downsampled; returns Hz or 0
    let rms = 0; for (let i = 0; i < x.length; i++) rms += x[i]*x[i]; rms = Math.sqrt(rms / x.length);
    if (rms < (gate || 0.008)) return 0;
    const W = Math.floor(x.length / 2), tMin = Math.floor(sr / 1000), tMax = Math.min(W - 1, Math.floor(sr / 65));
    const d = new Float32Array(tMax + 2); let run = 0;
    for (let t = 1; t <= tMax + 1; t++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[i] - x[i+t]; s += v*v; } run += s; d[t] = run ? s * t / run : 1; }
    let tau = -1;
    for (let t = tMin; t <= tMax; t++) if (d[t] < 0.15) { while (t + 1 <= tMax && d[t+1] < d[t]) t++; tau = t; break; }
    if (tau < 0) return 0;
    const a = d[tau-1], b = d[tau], c = d[tau+1], den = a + c - 2*b, sh = den ? (a - c) / (2*den) : 0;
    return sr / (tau + sh);
  }
  const midi = hz => 69 + 12 * Math.log2(hz / 440);
  // pYIN (Mauch & Dixon 2014, ICASSP): every YIN dip gets a probability from a Beta(2,18) prior over thresholds, then a
  // Viterbi path over (pitch bin, voiced/unvoiced) picks the most likely melody instead of one guess per frame.
  // On the Vocadito singing set (40 tracks, CC BY 4.0), tuned on tracks 1-20 and tested on 21-40, frames within 50 cents
  // of the hand-checked pitch rose from 86.4% to 91.8% (81.5% to 89.9% with room noise 10 dB below the voice).
  // Benchmark: scripts/pitch-bench.mjs. Used for finished recordings; the live meter keeps plain YIN (needs no lookahead).
  const PY_W = (() => { const w = []; let s = 0; for (let i = 1; i <= 100; i++) { const x = i / 100 - 0.005, v = x * Math.pow(1 - x, 17); w.push(v); s += v; } return w.map(v => v / s); })();
  function pyinCands(x, sr, gate) { // -> [[midi, probability]] for one frame
    let rms = 0; for (let i = 0; i < x.length; i++) rms += x[i]*x[i]; rms = Math.sqrt(rms / x.length);
    if (rms < gate) return [];
    const W = Math.floor(x.length / 2), tMin = Math.floor(sr / 1000), tMax = Math.min(W - 1, Math.floor(sr / 65));
    const d = new Float32Array(tMax + 2); let run = 0;
    for (let t = 1; t <= tMax + 1; t++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[i] - x[i+t]; s += v*v; } run += s; d[t] = run ? s * t / run : 1; }
    const mins = []; for (let t = Math.max(2, tMin); t < tMax; t++) if (d[t] < d[t-1] && d[t] <= d[t+1]) mins.push(t);
    const p = new Map();  // each threshold gives its weight to the first dip below it
    for (let i = 0; i < 100; i++) { const th = (i + 1) / 100, t = mins.find(t => d[t] < th); if (t != null) p.set(t, (p.get(t) || 0) + PY_W[i]); }
    const out = []; for (const [t, pr] of p) { const a = d[t-1], b = d[t], c = d[t+1], den = a + c - 2*b, sh = den ? (a - c) / (2*den) : 0, f = sr / (t + sh); if (f > 60 && f < 1100) out.push([midi(f), pr]); }
    return out;
  }
  async function pyinPath(C) { // C: per-frame candidates -> per-frame MIDI or null
    const LO = 35, ST = 0.2, NB = 255, J = 25, VW = 0.25, T = C.length, S = 2 * NB, lt = new Float64Array(J + 1);
    { let s = 0; for (let k = 0; k <= J; k++) { lt[k] = J + 1 - k; s += (k ? 2 : 1) * lt[k]; } for (let k = 0; k <= J; k++) lt[k] = Math.log(lt[k] / s); }
    const ls = Math.log(0.99), lw = Math.log(0.01), back = new Int16Array(T * S), obs = new Float64Array(S); let prev = new Float64Array(S), cur = new Float64Array(S);
    for (let t = 0; t < T; t++) {
      obs.fill(0); let sp = 0; for (const [m, p] of C[t]) { const b = Math.round((m - LO) / ST); if (b >= 0 && b < NB) { obs[b] += p; sp += p; } }
      const uv = Math.max(0, 1 - sp) / NB; for (let b = 0; b < NB; b++) { obs[b] = Math.log(obs[b] * VW + 1e-9); obs[NB + b] = Math.log(uv + 1e-9); }
      for (let v = 0; v < 2; v++) for (let b = 0; b < NB; b++) { let best = -Infinity, bi = 0;
        for (let k = -J; k <= J; k++) { const q = b + k; if (q < 0 || q >= NB) continue; const tr = lt[k < 0 ? -k : k], a = prev[q] + tr + (v ? lw : ls), c = prev[NB + q] + tr + (v ? ls : lw);
          if (a > best) { best = a; bi = q; } if (c > best) { best = c; bi = NB + q; } }
        cur[v * NB + b] = best + obs[v * NB + b]; back[t * S + v * NB + b] = bi; }
      [prev, cur] = [cur, prev]; if (t % 500 === 499) await new Promise(r => setTimeout(r));
    }
    let s = 0; for (let k = 1; k < S; k++) if (prev[k] > prev[s]) s = k;
    const out = new Array(T);
    for (let t = T - 1; t >= 0; t--) { if (s < NB) { const c = LO + s * ST; let m = c, dm = 1e9; for (const [mm] of C[t]) { const d = Math.abs(mm - c); if (d < dm) { dm = d; m = mm; } } out[t] = dm <= ST * 1.5 ? m : c; } else out[t] = null; s = back[t * S + s]; }
    return out;
  }
  const NOTE = ["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  const nName = m => NOTE[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);
  function down2(x) { const y = new Float32Array(x.length >> 1); for (let i = 0; i < y.length; i++) y[i] = (x[2*i] + x[2*i+1]) / 2; return y; }
  function smooth(c) { // median of 5 over voiced values
    return c.map((p, i) => { if (p[1] == null) return p; const w = []; for (let k = i-2; k <= i+2; k++) if (c[k] && c[k][1] != null) w.push(c[k][1]); w.sort((a,b) => a-b); return [p[0], w[w.length >> 1]]; });
  }
  async function contourFromBuffer(buf, raw) { // raw: keep the recording's own clock (no trimming of leading silence)
    const ch = buf.getChannelData(0), sr = buf.sampleRate / 2, x = down2(ch), N = 1024, hop = Math.max(64, Math.round(sr * 0.02)), out = [];
    const lv = []; for (let s = 0; s + N < x.length; s += hop * 4) { let q = 0; for (let k = s; k < s + N; k++) q += x[k] * x[k]; lv.push(Math.sqrt(q / N)); }
    const gate = gateFor(lv);
    const C = []; for (let s = 0; s + N < x.length; s += hop) { C.push(pyinCands(x.subarray(s, s + N), sr, gate)); out.push([s / sr, null]); if (out.length % 200 === 0) await new Promise(r => setTimeout(r)); }
    const m = await pyinPath(C); out.forEach((p, i) => { p[1] = m[i]; });
    return raw ? out : trim(out);
  }
  // a tenth of the recording's loud level (90th percentile frame), between 0.002 and the old fixed 0.008; YIN's own
  // periodicity test (d < 0.15) still rejects room noise that passes the gate
  function gateFor(lv) { if (!lv.length) return 0.008; const a = lv.slice().sort((p, q) => p - q), p90 = a[Math.min(a.length - 1, Math.floor(a.length * 0.9))]; return Math.max(0.002, Math.min(0.008, p90 * 0.1)); }
  function trim(c) { let a = c.findIndex(p => p[1] != null), b = c.length - 1; while (b > a && c[b][1] == null) b--; if (a < 0) return []; const t0 = c[a][0]; return c.slice(a, b + 1).map(p => [p[0] - t0, p[1]]); }
  // Decode audio without depending on the shared playback context (iPhones can leave it stalled after the mic,
  // and decoding on a stalled context can wait forever). An offline context first, then the shared one; never hangs.
  async function decodeAB(ab) {
    const run = C => new Promise((res, rej) => { try { const p = C.decodeAudioData(ab.slice(0), res, rej); if (p && p.then) p.then(res, rej); } catch(e) { rej(e); } });
    const limit = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("This phone took too long to read the recording. Try again.")), ms))]);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (OAC) { try { return await limit(run(new OAC(1, 44100, 44100)), 15000); } catch(e) {} }
    return await limit(run(audio()), 15000);
  }
  async function decodeFile(file) { return decodeAB(await file.arrayBuffer()); }

  // ---------- recording quality ----------
  // Per-frame level stats gathered while recording. Thresholds are common audio rules of thumb, not tuned on this
  // app's users: samples at or above 99% of full scale count as clipped; the noise floor is the 10th-percentile frame
  // level of frames with no pitched voice (median) and the singing level the 90th percentile of voiced frames; a gap under 12 dB between them means the room noise is close to the voice.
  function quality(fr) { // fr: [{rms, clip, voiced}]
    const n = fr.length; if (n < 10) return {issues:[]};
    const pct = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };
    const un = fr.filter(f => !f.voiced).map(f => f.rms), vo = fr.filter(f => f.voiced).map(f => f.rms);
    const sing = pct(vo.length ? vo : fr.map(f => f.rms), 0.9), noise = un.length >= 5 ? pct(un, 0.5) : null, snr = noise == null ? null : 20 * Math.log10((sing + 1e-6) / (noise + 1e-6)), clip = fr.filter(f => f.clip).length / n, voiced = fr.filter(f => f.voiced).length / n;
    const issues = [];
    if (clip > 0.02) issues.push(["loud", "Too loud: the sound distorted in " + Math.round(clip * 100) + "% of the recording. Hold the phone about 30 cm away or sing a little softer."]);
    if (sing < 0.005) issues.push(["quiet", "Very quiet: bring the phone closer (about 30 cm) or sing louder."]);
    else if (snr != null && snr < 12 && noise > 0.003) issues.push(["noisy", "Background noise is close to your voice (" + Math.round(snr) + " dB apart). A quieter room makes the comparison more reliable."]);
    if (voiced < 0.15 && sing >= 0.01) issues.push(["unclear", "Little clear singing was heard. Sing a held vowel close to the phone."]);
    return {issues, snr:snr == null ? null : Math.round(snr), clip:Math.round(clip * 1000) / 10, voiced:Math.round(voiced * 100), level:Math.round(sing * 1000) / 1000};
  }
  let lastQ = null;
  const qualityHTML = q => q && q.issues && q.issues.length ? `<div class="card" role="status" style="border-left:4px solid var(--gold);margin:8px 0"><b>Recording check</b>${q.issues.map(i => `<p style="margin:4px 0 0">${esc(i[1])}</p>`).join("")}<p class="note" style="margin:4px 0 0">The estimate below is less reliable for this take.</p></div>` : "";
  // the Sing screen and the Mic check show the issues themselves
  function qualityToast(q) { if (!q || !q.issues || !q.issues.length || document.getElementById("singOv") || document.getElementById("micOv")) return; const old = document.getElementById("zQHint"); if (old) old.remove(); const el = document.createElement("div"); el.id = "zQHint"; el.setAttribute("role", "status");
    el.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:90;background:var(--ink);color:var(--bg);padding:12px 14px;border-radius:14px;font-size:15px;max-width:520px;margin:0 auto";
    el.textContent = "Recording check: " + q.issues.map(i => i[1]).join(" "); el.addEventListener("click", () => el.remove()); document.body.appendChild(el); setTimeout(() => el.remove(), 9000); }

  // ---------- live mic ----------
  // Live recording: microphone → MediaRecorder (the take) + a pitch meter (live feedback, auto-stop).
  // iPhone home-screen apps: the playback context stalls when the mic switches on, so the meter gets its own context,
  // made after the mic is granted, and time comes from the page clock. If the meter still gets no samples, the
  // recording carries on and the pitch line is read from the recorded file afterwards (meter:false).
  let lastMic = null;
  // a warm microphone: kept open while the Sing screen is open, so each "say it back" starts recording at once
  // (opening the mic on iPhone takes about 0.5-1.5 s, and the first sung notes were lost in that gap)
  let warmS = null, warmP = null;
  const liveS = s => s && s.getTracks().some(t => t.readyState === "live");
  function warmMic() { if (liveS(warmS)) return Promise.resolve(warmS); if (warmP) return warmP;
    try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch(e) {}
    warmP = openMic().then(s => { warmS = s; warmP = null; warmCtx(s); return s; }, e => { warmP = null; throw e; }); return warmP; }
  // the audio graph for the warm stream is built once and reused by every take (a new AudioContext per take is slow
  // to start on iPhone, so the first part of a take arrived late)
  let warmA = null;
  function warmCtx(s) {
    if (warmA && warmA.s === s && warmA.A.state !== "closed") { if (warmA.A.state !== "running") warmA.A.resume().catch(() => {}); return warmA; }
    if (warmA) { try { warmA.A.close(); } catch(e) {} warmA = null; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { const A = new AC(), an = A.createAnalyser(), src = A.createMediaStreamSource(s); an.fftSize = 2048; src.connect(an); if (A.state !== "running") A.resume().catch(() => {}); warmA = {s, A, an, ring:[], ringN:0, cap:null};
      // the microphone is also captured continuously while warm: the take then starts 0.3 s before recording begins
      // (iPhone's MediaRecorder drops the first part of a take, which cut off the start of the singing)
      try { const W = warmA, sp = A.createScriptProcessor(2048, 1, 1), z = A.createGain(); z.gain.value = 0; src.connect(sp); sp.connect(z); z.connect(A.destination);
        sp.onaudioprocess = e => { const d = new Float32Array(e.inputBuffer.getChannelData(0)); if (W.cap) W.cap.push(d); W.ring.push(d); W.ringN += d.length; while (W.ring.length > 1 && W.ringN - W.ring[0].length >= A.sampleRate * 0.6) W.ringN -= W.ring.shift().length; };
        W.sp = sp; } catch(e) {}
    } catch(e) { warmA = null; }
    return warmA;
  }
  function pcmTake(W, chunks) { // -> {buf, blob} from the captured samples, or null if the capture heard nothing
    let n = 0; chunks.forEach(c => n += c.length); if (n < W.A.sampleRate * 0.5) return null;
    const x = new Float32Array(n); let o = 0, mx = 0; chunks.forEach(c => { x.set(c, o); o += c.length; }); for (let i = 0; i < n; i += 7) mx = Math.max(mx, Math.abs(x[i])); if (mx < 1e-4) return null;
    const sr = W.A.sampleRate, f = sr >= 44100 ? 2 : 1, m = Math.floor(n / f), osr = sr / f, v = new DataView(new ArrayBuffer(44 + m * 2)), str = (p, t) => [...t].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
    str(0, "RIFF"); v.setUint32(4, 36 + m * 2, true); str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, osr, true); v.setUint32(28, osr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, m * 2, true);
    for (let i = 0; i < m; i++) { let q = 0; for (let k = 0; k < f; k++) q += x[i * f + k]; q = Math.max(-1, Math.min(1, q / f)); v.setInt16(44 + i * 2, q < 0 ? q * 0x8000 : q * 0x7fff, true); }
    return {buf:{getChannelData:() => x, sampleRate:sr, length:n, numberOfChannels:1, duration:n / sr}, blob:new Blob([v], {type:"audio/wav"})};
  }
  function coolMic() { if (warmS) warmS.getTracks().forEach(t => { try { t.stop(); } catch(e) {} }); warmS = null; if (warmA) { try { warmA.A.close(); } catch(e) {} warmA = null; } if (!live) { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e) {} } }
  async function getMic() { if (liveS(warmS)) return warmS; if (warmP) { try { const s = await warmP; if (liveS(s)) return s; } catch(e) {} } return openMic(); }
  async function openMic() {
    const md = navigator.mediaDevices; if (!md || !md.getUserMedia) { const e = new Error("This browser can't use the microphone here."); e.name = "NotSupportedError"; throw e; }
    try { return await md.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}}); }
    catch(e) { if (e && (e.name === "OverconstrainedError" || e.name === "TypeError")) return await md.getUserMedia({audio:true}); throw e; }
  }
  async function recordLive(seconds, onFrame) {
    const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch(e) {} };
    session("play-and-record");
    let stream; try { stream = await getMic(); } catch(e) { if (!liveS(warmS)) session("playback"); lastMic = {ok:false, err:(e && e.name || "") + ": " + (e && e.message || e), at:Date.now()}; throw e; }
    z.micBlocked = false; z.micErr = "";
    const AC = window.AudioContext || window.webkitAudioContext; let A = null, an = null;
    const W = stream === warmS ? warmCtx(stream) : null;
    if (W) { A = W.A; an = W.an; if (W.sp) { let k = W.ring.length, got = 0; while (k > 0 && got < A.sampleRate * 0.25) got += W.ring[--k].length; W.cap = W.ring.slice(k); } }
    else { try { A = new AC(); const src = A.createMediaStreamSource(stream); an = A.createAnalyser(); an.fftSize = 2048; src.connect(an); if (A.state !== "running") A.resume().catch(() => {}); } catch(e) { an = null; } }
    let rec = null, chunks = [], mime = "";
    try { rec = new MediaRecorder(stream); mime = rec.mimeType || ""; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); }; rec.start(); } catch(e) { rec = null; }
    const stopAll = () => { if (stream !== warmS) { stream.getTracks().forEach(tr => { try { tr.stop(); } catch(e) {} }); session("playback"); } if (A && !(W && W.A === A)) { try { A.close(); } catch(e) {} } };
    if (!rec && !an) { stopAll(); throw new Error("This browser can't record sound."); }
    const buf = new Float32Array(2048), out = [], fr = [], T0 = performance.now(), me = {stop:false, meter:an ? null : false}; live = me;
    let samples = false;
    return new Promise(resolve => {
      const iv = setInterval(() => {
        const t = (performance.now() - T0) / 1000; let m;
        if (an && me.meter !== false) {
          an.getFloatTimeDomainData(buf); let ss = 0, cl = false;
          for (let k = 0; k < buf.length; k++) { const v = buf[k]; if (v !== 0) samples = true; ss += v * v; if (v >= 0.99 || v <= -0.99) cl = true; }
          if (samples) { me.meter = true; const r = Math.sqrt(ss / buf.length); me.peak = Math.max((me.peak || 0) * 0.995, r); const f = yin(down2(buf), A.sampleRate / 2, Math.max(0.002, Math.min(0.008, me.peak * 0.1))); m = f > 60 && f < 1100 ? midi(f) : null; out.push([t, m]); fr.push({rms:Math.sqrt(ss / buf.length), clip:cl, voiced:m != null}); }
          else if (t > 1.5) me.meter = false; // the meter gets nothing: keep recording, read the file afterwards
        }
        if (onFrame) onFrame(t, me.meter === true ? m : undefined); // undefined: no live pitch available
        if (t < seconds && !me.stop) return;
        clearInterval(iv); const capd = W && W.cap ? W.cap : null; if (W) W.cap = null; stopAll(); if (live === me) live = null;
        const done = async () => { try { await finish(); } catch(e) { resolve({contour:trim(smooth(out)), blob:chunks.length ? new Blob(chunks, {type:chunks[0].type || mime || "audio/mp4"}) : null, quality:{issues:[]}, meter:me.meter}); } };
        const finish = async () => {
          const blob = chunks.length ? new Blob(chunks, {type:chunks[0].type || mime || "audio/mp4"}) : null;
          let contour = trim(smooth(out)), q = fr.length >= 10 ? quality(fr) : {issues:[]}, how = "live";
          // the score always comes from the file read with pYIN (more accurate than the live frames); live frames are the fallback
          const P = capd ? pcmTake(W, capd) : null;
          if (P) { try { const c = await contourFromBuffer(P.buf); if (c.some(p => p[1] != null) || me.meter !== true) { contour = c; how = "pcm"; } } catch(e) {} }
          if (P && how === "pcm") { lastQ = q; if (me.meter === true) { try { qualityToast(q); } catch(e) {} }
            lastMic = {ok:true, at:Date.now(), secs:Math.round(t * 10) / 10, meter:me.meter, pitch:how, voiced:contour.filter(p => p[1] != null).length, frames:contour.length, type:"audio/wav", bytes:P.blob.size, rate:A ? A.sampleRate : 0, ctx:A ? A.state : "none", q};
            return resolve({contour, blob:P.blob, quality:q, meter:me.meter}); }
          if (blob) { try { const b = await decodeAB(await blob.arrayBuffer()), c = await contourFromBuffer(b); if (c.some(p => p[1] != null) || me.meter !== true) { contour = c; how = "file"; } } catch(e) { how = me.meter === true ? "live (file unreadable)" : "failed: " + (e && e.message || e); } }
          lastQ = q; if (me.meter === true) { try { qualityToast(q); } catch(e) {} }
          lastMic = {ok:true, at:Date.now(), secs:Math.round(t * 10) / 10, meter:me.meter, pitch:how, voiced:contour.filter(p => p[1] != null).length, frames:contour.length, type:blob ? blob.type : "none", bytes:blob ? blob.size : 0, rate:A ? A.sampleRate : 0, ctx:A ? A.state : "none", q};
          resolve({contour, blob, quality:q, meter:me.meter});
        };
        if (rec && rec.state !== "inactive") { let fired = false; const go = () => { if (!fired) { fired = true; done(); } }; rec.onstop = go; setTimeout(go, 2500); try { rec.stop(); } catch(e) { go(); } } else done();
      }, 33);
    });
  }

  // ---------- Mic check: a 4-second test that says what works on this phone, with a report the owner can send ----------
  let MC = null;
  function micCheck() {
    MC = {phase:"ready", note:"", res:null, url:null};
    let el = document.getElementById("micOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "micOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Mic check");
    el.style.cssText = "position:fixed;inset:0;z-index:89;background:var(--bg);color:var(--ink);overflow:auto";
    document.body.appendChild(el); el.addEventListener("click", mcClick); mcDraw();
  }
  function mcClose() { const el = document.getElementById("micOv"); if (el) el.remove(); if (MC && MC.url) URL.revokeObjectURL(MC.url); if (live) live.stop = true; MC = null; }
  const standalone = () => { try { return !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches); } catch(e) { return false; } };
  function mcReport() {
    const r = MC && MC.res || {}, m = lastMic || {};
    return ["Ge'ez Daily mic check " + new Date().toISOString().slice(0, 16), "browser " + navigator.userAgent, "home screen app: " + standalone(),
      "audioSession API: " + !!navigator.audioSession, "MediaRecorder: " + (typeof MediaRecorder !== "undefined"),
      "result: " + (r.err ? "error " + r.err : "ok"), "live meter: " + m.meter, "pitch read from: " + m.pitch, "voiced frames: " + m.voiced + " of " + m.frames,
      "recording: " + m.type + ", " + m.bytes + " bytes, " + m.secs + " s", "meter sample rate: " + m.rate, "decode: " + (r.decode || "-"), "level: " + (m.q && m.q.level), "issues: " + (m.q && m.q.issues ? m.q.issues.map(i => i[0]).join(",") : "")].join("\n");
  }
  function mcDraw() {
    const el = document.getElementById("micOv"); if (!el || !MC) return; const r = MC.res;
    const line = (ok, t) => `<p style="margin:6px 0"><span style="font-weight:800;color:${ok ? "var(--green)" : "var(--red)"}">${ok ? "✓" : "✗"}</span> ${t}</p>`;
    let h = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><button class="btn ghost" data-mc="close" style="min-height:40px">‹ Back</button></div>
      <h2 style="margin:0 0 4px">Mic check</h2><p class="note" style="margin:0 0 12px">Tap Start and sing or hum one steady note for 4 seconds, about 30 cm from the phone.</p>`;
    if (MC.phase === "rec") h += `<div class="card" role="status"><b style="color:var(--red)">🎤 Recording… ${MC.t || 0} s</b><div style="height:12px;border-radius:6px;background:var(--line);overflow:hidden;margin:10px 0"><div style="height:100%;width:8%;background:var(--green)"></div></div><p class="note" style="margin:0">${esc(MC.note)}</p></div>`;
    else if (MC.phase === "work") h += `<div class="card" role="status">Checking the recording…</div>`;
    else h += `<button class="btn" data-mc="go" style="min-height:56px;width:100%;font-size:19px">${r ? "▶ Test again" : "▶ Start the 4-second test"}</button>`;
    if (r) {
      h += `<div class="card" style="margin-top:12px">`;
      if (r.err) h += line(false, "The microphone didn't start: " + esc(r.err)) + `<p class="note">${esc(r.help || "")}</p>`;
      else {
        const m = lastMic || {};
        h += line(true, "Microphone allowed");
        h += line(m.meter === true, m.meter === true ? "Live pitch works (the Sing screen stops by itself when you stop singing)" : "No live pitch on this phone. Scoring still works from the recording, but tap ■ Done when you finish a line.");
        h += line(m.bytes > 0, m.bytes > 0 ? "Recording saved (" + esc(m.type) + ")" : "The phone didn't save a recording");
        h += line(m.voiced >= 8, m.voiced >= 8 ? "Your voice was heard" : "No singing was heard. Sing louder or closer, then test again.");
        if (r.decode) h += line(r.decode === "ok", r.decode === "ok" ? "The app can read the recording for scoring" : "The app couldn't read the recording: " + esc(r.decode));
        if (m.q && m.q.issues && m.q.issues.length) h += m.q.issues.map(i => `<p class="note" style="margin:4px 0">${esc(i[1])}</p>`).join("");
        if (MC.url) h += `<button class="btn ghost" data-mc="play" style="min-height:44px;margin-top:6px">▶ Hear the test</button>`;
      }
      h += `</div><div class="card"><b>Send this to the app owner</b><p class="note" style="margin:4px 0 8px">Technical details only (phone model, browser, what worked). No recording and nothing personal.</p><textarea readonly rows="7" style="width:100%;font:12px ui-monospace,monospace" aria-label="Report">${esc(mcReport())}</textarea><button class="btn ghost" data-mc="copy" style="min-height:44px;margin-top:6px">📋 Copy report</button>${MC.copied ? ` <span class="note">Copied</span>` : ""}</div>`;
    }
    el.innerHTML = `<div style="max-width:600px;margin:0 auto;padding:16px 16px 40px">${h}</div>`;
  }
  async function mcClick(e) {
    const t = e.target.closest("[data-mc]"); if (!t || !MC) return; const a = t.dataset.mc;
    if (a === "close") return mcClose();
    if (a === "copy") { const txt = mcReport(); try { await navigator.clipboard.writeText(txt); MC.copied = true; } catch(err) { const ta = document.querySelector("#micOv textarea"); if (ta) { ta.select(); try { document.execCommand("copy"); MC.copied = true; } catch(e2) {} } } return mcDraw(); }
    if (a === "play" && MC.url) { const au = new Audio(MC.url); au.setAttribute("playsinline", ""); au.play().catch(() => {}); return; }
    if (a === "go") {
      if (MC.url) { URL.revokeObjectURL(MC.url); MC.url = null; } MC.res = null; MC.copied = false; MC.phase = "rec"; MC.note = "Listening…"; mcDraw();
      let out;
      try { out = await recordLive(4, (tt, m) => { if (!MC) return; MC.t = Math.floor(tt); MC.note = m === undefined ? "Recording (no live pitch on this phone)" : m != null ? "Hearing " + nName(m) : "Listening…"; const bar = document.querySelector("#micOv [role=status] div div"); if (bar && m != null) bar.style.width = "60%"; if (bar && m == null) bar.style.width = "8%"; const b = document.querySelector("#micOv [role=status] b"); if (b) b.textContent = "🎤 Recording… " + MC.t + " s"; const n = document.querySelector("#micOv [role=status] p"); if (n) n.textContent = MC.note; }); }
      catch(err) { if (!MC) return; micFail(err); MC.phase = "ready"; MC.res = {err:((err && err.name) || "") + (err && err.message ? ": " + err.message : ""), help:micHelp().replace(/<[^>]+>/g, "")}; return mcDraw(); }
      if (!MC) return; MC.phase = "work"; mcDraw();
      const r = {};
      if (out.blob) { MC.url = URL.createObjectURL(out.blob); try { const b = await decodeAB(await out.blob.arrayBuffer()); r.decode = b && b.length ? "ok" : "empty"; } catch(err) { r.decode = (err && err.message) || "failed"; } }
      if (!MC) return; MC.res = r; MC.phase = "ready"; mcDraw();
    }
  }
  document.addEventListener("click", e => { const m = e.target.closest && e.target.closest("[data-zmic]"); if (!m) return; if (m.dataset.zwu != null) { wuMark(+m.dataset.zwu); z.wu = +m.dataset.zwu; } micCheck(); });
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-aitrain]") && window.AITRAIN) AITRAIN.open(); });

  // ---------- synth ----------
  const BASE = {low:45, mid:50, high:57}; // A2, D3, A3
  // Tones are drawn sample by sample here and played as an ordinary WAV clip through one <audio> element.
  // iPhones mute or stall Web Audio (silent switch, after using the mic), but play media clips reliably,
  // the same way the Known zemas recordings play.
  const SR = 22050, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  let toneEl = null, toneUrl = null;
  function wavUrl(f) {
    const n = f.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, Math.max(-1, Math.min(1, f[k])) * 32767, true);
    return URL.createObjectURL(new Blob([b], {type:"audio/wav"}));
  }
  function playClip(f) {
    try { if (navigator.audioSession && !live) navigator.audioSession.type = "playback"; } catch(e) {}
    if (!toneEl) { toneEl = new Audio(); toneEl.setAttribute("playsinline", ""); toneEl.preload = "auto"; }
    try { toneEl.pause(); } catch(e) {}
    if (toneUrl) URL.revokeObjectURL(toneUrl);
    toneUrl = wavUrl(f); toneEl.src = toneUrl; toneEl.currentTime = 0;
    const p = toneEl.play(); return Promise.resolve(p).then(() => toneEl).catch(e => { soundHint(); throw e; });
  }
  const stopTone = () => { if (toneEl) try { toneEl.pause(); } catch(e) {} };
  const tri = ph => { const x = ph - Math.floor(ph); return 4 * Math.abs(x - 0.5) - 1; };
  function playNotes(notes, base) {
    const lead = 0.05, total = lead + notes.reduce((a, n) => a + n.d, 0), N = Math.ceil((total + 0.05) * SR), f = new Float32Array(N);
    let t = lead, prev = base + notes[0].st, ph = 0;
    for (let k = 0; k < Math.floor(lead * SR); k++) f[k] = 0;
    notes.forEach(n => { const tgt = base + n.st, a = Math.floor(t * SR), e = Math.floor((t + n.d) * SR);
      for (let k = a; k < e && k < N; k++) { const x = (k - a) / Math.max(1, e - a), m = n.glide ? prev + (tgt - prev) * x : tgt, tt = k / SR;
        ph += (hz(m) + 3 * Math.sin(2 * Math.PI * 5 * tt)) / SR;
        const env = Math.min(1, (tt - lead) / 0.06, (total - tt) / 0.06);
        f[k] = 0.3 * Math.max(0, env) * tri(ph); }
      t += n.d; prev = tgt; });
    playClip(f).catch(() => {});
    return total;
  }
  function synthContour(notes, base) { const c = []; let t = 0, prev = base + notes[0].st; notes.forEach(n => { const tgt = base + n.st; for (let k = 0; k < n.d; k += 0.02) c.push([t + k, n.glide ? prev + (tgt - prev) * (k / n.d) : tgt]); t += n.d; prev = tgt; }); return c; }
  const EX = [
    {id:"hold", name:"Hold one note", abs:true, desc:"Listen, then sing the same note on 'ah' and hold it steady.", notes:[{st:0,d:3}]},
    {id:"step", name:"Three-step echo", desc:"Echo a rising and falling step pattern.", notes:[{st:0,d:.6},{st:2,d:.6},{st:4,d:.6},{st:2,d:.6},{st:0,d:1}]},
    {id:"penta", name:"Pentatonic echo", desc:"A five-note pattern of the kind common in Ethiopian music.", notes:[{st:0,d:.5},{st:3,d:.5},{st:5,d:.5},{st:7,d:.7},{st:5,d:.5},{st:3,d:.5},{st:0,d:1}]},
    {id:"glide", name:"Melisma glide", desc:"Slide smoothly up and back down on one vowel, as zema stretches syllables over many notes.", notes:[{st:0,d:.4},{st:5,d:1.2,glide:1},{st:5,d:.3},{st:0,d:1.2,glide:1}]},
    {id:"turn", name:"Ornament turn", desc:"A small turn around one note: up, back, down, back.", notes:[{st:0,d:.6},{st:2,d:.3},{st:0,d:.3},{st:-1,d:.3},{st:0,d:1}]}
  ];

  // ---------- comparison ----------
  const median = a => { const s = a.slice().sort((x,y) => x-y); return s.length ? s[s.length >> 1] : 0; };
  function resample(c, n) { const v = c.filter(p => p[1] != null); if (v.length <= n) return v; const out = []; for (let i = 0; i < n; i++) out.push(v[Math.floor(i * v.length / n)]); return out; }
  function compare(ref, att, absolute) {
    const R = resample(ref, 160), A = resample(att, 160);
    if (A.length < 12) return {err:"No clear pitch found. Sing louder and closer to the phone, on an open vowel like 'ah', in a quiet room."};
    const off = absolute ? 0 : bestOffset(R.map(p => p[1]), A.map(p => p[1]));
    const a = A.map(p => p[1] - off), r = R.map(p => p[1]);
    const n = r.length, m = a.length, D = Array.from({length:n+1}, () => new Float64Array(m+1).fill(Infinity)); D[0][0] = 0;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.abs(r[i-1] - a[j-1]) + Math.min(D[i-1][j], D[i][j-1], D[i-1][j-1]);
    const path = []; let i = n, j = m; while (i > 0 && j > 0) { path.push([i-1, j-1]); const c = [D[i-1][j-1], D[i-1][j], D[i][j-1]], k = c.indexOf(Math.min(...c)); if (k === 0) { i--; j--; } else if (k === 1) i--; else j--; }
    path.reverse();
    const diffs = path.map(([pi, pj]) => a[pj] - r[pi]), mAbs = diffs.reduce((s, d) => s + Math.abs(d), 0) / diffs.length;
    const quarters = [0,1,2,3].map(q => { const ds = path.filter(([pi]) => Math.floor(pi / n * 4) === q).map(([pi, pj]) => a[pj] - r[pi]); return ds.length ? ds.reduce((s,d) => s+d, 0) / ds.length : 0; });
    const endD = path.slice(-Math.max(3, Math.floor(path.length * .15))).map(([pi, pj]) => a[pj] - r[pi]);
    const mean = absolute ? diffs.reduce((s,d) => s+d, 0) / diffs.length : 0;
    const av = A.map(p => p[1]), mu = av.reduce((s,v) => s+v, 0) / av.length, sd = Math.sqrt(av.reduce((s,v) => s + (v-mu)**2, 0) / av.length) * 100;
    const tempo = (att[att.length-1][0] || 1) / (ref[ref.length-1][0] || 1);
    const qt = [0,1,2,3].map(q => [R[Math.floor(q * n / 4)][0] - R[0][0], R[Math.min(n - 1, Math.floor((q + 1) * n / 4))][0] - R[0][0]]);
    return {score:Math.max(0, Math.round(100 - mAbs * 55)), mAbs, off, quarters, qt, t0:R[0][0], end:endD.reduce((s,d) => s+d, 0) / endD.length, mean, sd, tempo, absolute, R, A, a};
  }
  function feedback(res, ex) {
    const out = [], st = x => Math.abs(x).toFixed(1) + " semitone" + (Math.abs(x).toFixed(1) === "1.0" ? "" : "s");
    if (res.absolute) {
      const c = Math.round(res.mean * 100);
      out.push(Math.abs(c) < 20 ? "On average you were on pitch (within 20 cents)." : `On average you were ${Math.abs(c)} cents ${c > 0 ? "sharp (too high)" : "flat (too low)"}.`);
      if (ex && ex.id === "hold") out.push(res.sd < 25 ? `Steady: your note varied by about ±${Math.round(res.sd)} cents.` : `Your note wavered by about ±${Math.round(res.sd)} cents. Breathe low and keep the airflow even.`);
    } else {
      if (Math.abs(res.off) >= 0.5) out.push(`You sang about ${st(res.off)} ${res.off < 0 ? "lower" : "higher"} than the reference. In chant the shape matters more than the starting note, so this is not counted against you.`);
      res.quarters.forEach((q, i) => { if (Math.abs(q) >= 0.5) out.push(`Part ${i+1} of the line: you were ${st(q)} too ${q > 0 ? "high" : "low"} compared to the reference's shape.`); });
      if (res.quarters.every(q => Math.abs(q) < 0.5)) out.push("The shape of your line follows the reference closely in every part.");
    }
    if (res.tempo > 1.25) out.push(`You took about ${Math.round((res.tempo - 1) * 100)}% longer than the reference.`);
    else if (res.tempo < 0.8) out.push(`You were about ${Math.round((1 - res.tempo) * 100)}% faster than the reference.`);
    return out;
  }
  function plot(res) {
    const all = res.R.map(p => p[1]).concat(res.a); const lo = Math.min(...all) - 1, hi = Math.max(...all) + 1;
    const y = v => (200 - (v - lo) / (hi - lo) * 190 - 5).toFixed(1);
    const line = (arr, col, w) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${arr.map((v, i) => (i / Math.max(1, arr.length - 1) * 600).toFixed(1) + "," + y(v)).join(" ")}"/>`;
    let grid = ""; for (let k = Math.ceil(lo); k <= hi; k++) grid += `<line x1="0" x2="600" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)" stroke-width="${k % 12 === 0 ? 2 : 1}" vector-effect="non-scaling-stroke"/>`;
    return `<svg viewBox="0 0 600 200" preserveAspectRatio="none" style="width:100%;height:180px;background:var(--bg);border-radius:12px">${grid}${line(res.R.map(p => p[1]), "var(--gold)", 4)}${line(res.a, "var(--red)", 2.5)}</svg><div class="note"><span style="color:var(--gold)">━</span> reference &nbsp; <span style="color:var(--red)">━</span> you${res.absolute ? "" : " (moved to the reference's key)"} · one line per semitone</div>`;
  }

  // ---------- reference library (IndexedDB, this device only) ----------
  function idb() { return new Promise((res, rej) => { try { const r = indexedDB.open("geez-zema", 1); r.onupgradeneeded = () => r.result.createObjectStore("refs", {keyPath:"id"}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch(e) { rej(e); } }); }
  async function dbAll() { try { const d = await idb(); return await new Promise(r => { const q = d.transaction("refs").objectStore("refs").getAll(); q.onsuccess = () => r(q.result || []); q.onerror = () => r([]); }); } catch(e) { return []; } }
  async function dbPut(o) { try { const d = await idb(); await new Promise(r => { const t = d.transaction("refs", "readwrite"); t.objectStore("refs").put(o); t.oncomplete = r; t.onerror = r; }); return true; } catch(e) { return false; } }
  async function dbDel(id) { try { const d = await idb(); await new Promise(r => { const t = d.transaction("refs", "readwrite"); t.objectStore("refs").delete(id); t.oncomplete = r; t.onerror = r; }); } catch(e) {} }

  // ---------- microphone failure: remember why, explain how to fix ----------
  function micFail(e) {
    z.micBlocked = true;
    const n = (e && e.name) || "", m = (e && e.message) || "";
    z.micErr = n === "NotAllowedError" || n === "SecurityError" ? "denied" : n === "NotReadableError" || n === "AbortError" ? "busy" : n === "NotFoundError" ? "none" : "other";
    z.micErrText = (n ? n + ": " : "") + m;
  }
  function micHelp() {
    const why = {
      denied:"Microphone permission was refused. On iPhone open <b>Settings → Apps → Safari → Microphone</b> and choose <b>Ask</b> or <b>Allow</b>. If you use the app from the Home Screen, also check <b>Settings → Privacy &amp; Security → Microphone</b>. Then tap Try again and choose <b>Allow</b> when asked.",
      busy:"The microphone is in use by something else (a call, Voice Memos, another recording app). Close it, then tap Try again.",
      none:"No microphone was found on this device.",
      other:"The microphone did not start."
    }[z.micErr || "other"];
    return `<div class="card" style="border:2px solid var(--gold);background:var(--bg)"><b>The microphone didn't start.</b><p class="mute" style="margin:6px 0">${why}</p>${z.micErrText ? `<p class="note" style="margin:0 0 8px">Details: ${esc(z.micErrText)}</p>` : ""}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-z="micretry">Try again</button></div><p class="note" style="margin:8px 0 0">You can still record in Voice Memos and use Upload.</p></div>`;
  }
  // ---------- shared chant library (shared database + recordings storage) ----------
  // lines: {title, text, mode, occasion, created}
  // recs:  {lineId, singer, role, assetUrl, assetId, c (contour, 20 fps, semitone*10 or -1), dur, created}
  const L2 = {db:null, assets:null, ready:false, failed:false, lines:[], recs:[], line:null, unsubL:null, unsubR:null, busy:"", msg:"", form:{title:"", text:"", trans:"", kind:"wereb", mode:"ግዕዝ", occasion:""}, hideWords:false, rform:{singer:"", role:"mergeta"}, res:null, guess:null, pick:"all"};
  const ROLES = {mergeta:"Mergeta", debtera:"Debtera / cantor", priest:"Priest", student:"Student"};
  function encC(c) { if (!c.length) return []; const dur = c[c.length-1][0], out = []; let j = 0; for (let t = 0; t <= dur; t += 0.05) { while (j < c.length - 1 && c[j+1][0] <= t) j++; const m = c[j][1]; out.push(m == null ? -1 : Math.round(m * 10)); } return out; }
  const decC = arr => arr.map((v, k) => [k * 0.05, v < 0 ? null : v / 10]);
  async function libInit() {
    if (L2.ready || L2.failed) return;
    try {
      const use = window.claude && window.claude.use;
      if (!use) { L2.failed = true; return libDraw(); }
      const [db, assets] = await Promise.all([use("db"), use("assets").catch(() => null)]);
      if (!db) { L2.failed = true; return libDraw(); }
      L2.db = db; L2.assets = assets; L2.ready = true;
      const timer = setTimeout(() => { if (!L2.lines.length) { L2.msg = "The library is taking long to load. Check your connection."; libDraw(); } }, 10000);
      L2.unsubL = db.collection("lines").orderBy("created", "desc").limit(300).onSnapshot(s => { clearTimeout(timer); L2.msg = ""; L2.lines = s.docs.map(d => Object.assign({id:d.id}, d.data())); libDraw(); }, e => { clearTimeout(timer); L2.msg = "Library unavailable (" + e.code + ")."; libDraw(); });
      libDraw();
    } catch(e) { L2.failed = true; libDraw(); }
  }
  function openLine(id) {
    L2.line = id; L2.res = null; L2.guess = null; L2.recs = []; L2.pick = "all";
    if (L2.unsubR) { L2.unsubR(); L2.unsubR = null; }
    if (L2.db) L2.unsubR = L2.db.collection("recs").where("lineId", "==", id).limit(100).onSnapshot(s => { L2.recs = s.docs.map(d => Object.assign({id:d.id}, d.data())).sort((a,b) => a.created - b.created); libDraw(); }, () => {});
    libDraw();
  }
  function libDraw() { if (z.sub === "priest" || z.sub === "practice") return pDraw(); if (z.sub !== "lib" && z.sub !== "wereb") return; const a = document.activeElement; if (a && root && root.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== "file") { clearTimeout(libDraw.t); libDraw.t = setTimeout(libDraw, 800); return; } draw(); }

  function align(r, a) { // DTW path between two arrays of numbers
    const n = r.length, m = a.length, D = Array.from({length:n+1}, () => new Float64Array(m+1).fill(Infinity)); D[0][0] = 0;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.abs(r[i-1] - a[j-1]) + Math.min(D[i-1][j], D[i][j-1], D[i-1][j-1]);
    const path = []; let i = n, j = m; while (i > 0 && j > 0) { path.push([i-1, j-1]); const c = [D[i-1][j-1], D[i-1][j], D[i][j-1]], k = c.indexOf(Math.min(...c)); if (k === 0) { i--; j--; } else if (k === 1) i--; else j--; }
    path.reverse(); path.cost = D[n][m]; return path;
  }
  function bestOffset(base, other) { // key estimate robust to wrong notes: search around the median for the shift with lowest DTW cost
    const m0 = median(other) - median(base); let best = m0, bc = Infinity;
    for (let d = m0 - 3; d <= m0 + 3.001; d += 0.25) { const c = align(base, other.map(v => v - d)).cost; if (c < bc) { bc = c; best = d; } }
    return best;
  }
  const voicedVals = (c, n) => resample(c, n).map(p => p[1]);
  function mapOnto(base, other) { // returns array (len base) of other's values aligned to base, key-normalised
    const off = bestOffset(base, other), o = other.map(v => v - off), out = base.map(() => []);
    align(base, o).forEach(([i, j]) => out[i].push(o[j]));
    return out.map(v => v.length ? v.reduce((s,x) => s+x, 0) / v.length : null);
  }
  function multiCompare(refs, att) {
    const A = voicedVals(att, 160);
    if (A.length < 12) return {err:"No clear pitch found. Sing louder and closer to the phone, on the vowels, in a quiet room."};
    const base = voicedVals(refs[0].c, 160);
    const lanes = refs.map((r, k) => k === 0 ? base.slice() : mapOnto(base, voicedVals(r.c, 160)));
    const band = base.map((_, i) => { const v = lanes.map(l => l[i]).filter(x => x != null); return {lo:Math.min(...v), hi:Math.max(...v), mean:v.reduce((s,x) => s+x, 0) / v.length}; });
    const off = bestOffset(base, A), me = mapOnto(base, A);
    const tol = 0.35;
    const dev = me.map((v, i) => v == null ? 0 : v > band[i].hi + tol ? v - band[i].hi - tol : v < band[i].lo - tol ? v - band[i].lo + tol : 0);
    const quarters = [0,1,2,3].map(q => { const seg = dev.filter((_, i) => Math.floor(i / dev.length * 4) === q); return seg.reduce((s,d) => s+d, 0) / Math.max(1, seg.length); });
    const meanAbs = dev.reduce((s,d) => s + Math.abs(d), 0) / dev.length;
    const per = refs.map(r => { const c = compare(r.c, att, false); return {singer:r.singer, role:r.role, score:c.err ? 0 : c.score}; }).sort((a,b) => b.score - a.score);
    const endSeg = dev.slice(-Math.max(3, Math.floor(dev.length * .15))), end = endSeg.reduce((s,d) => s+d, 0) / endSeg.length;
    const dur = att[att.length-1][0], rdur = refs.reduce((s,r) => s + r.c[r.c.length-1][0], 0) / refs.length;
    return {score:Math.max(0, Math.round(100 - meanAbs * 60)), band, me, dev, quarters, off, per, end, n:refs.length, tempo:dur / (rdur || 1)};
  }
  function bandPlot(r) {
    const vals = r.band.flatMap(b => [b.lo, b.hi]).concat(r.me.filter(v => v != null)); const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
    const y = v => (200 - (v - lo) / (hi - lo) * 190 - 5).toFixed(1), x = i => (i / Math.max(1, r.band.length - 1) * 600).toFixed(1);
    const poly = r.band.map((b, i) => x(i) + "," + y(b.hi + .35)).concat(r.band.map((b, i) => [i, b]).reverse().map(([i, b]) => x(i) + "," + y(b.lo - .35))).join(" ");
    let grid = ""; for (let k = Math.ceil(lo); k <= hi; k++) grid += `<line x1="0" x2="600" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>`;
    let flags = ""; r.dev.forEach((d, i) => { if (Math.abs(d) > 0.15) flags += `<line x1="${x(i)}" x2="${x(i)}" y1="0" y2="200" stroke="var(--red)" stroke-opacity=".12" stroke-width="4" vector-effect="non-scaling-stroke"/>`; });
    const me = r.me.map((v, i) => v == null ? null : x(i) + "," + y(v)).filter(Boolean).join(" ");
    return `<svg viewBox="0 0 600 200" preserveAspectRatio="none" style="width:100%;height:190px;background:var(--bg);border-radius:12px">${grid}${flags}<polygon points="${poly}" fill="var(--gold)" fill-opacity=".28"/><polyline fill="none" stroke="var(--gold)" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" points="${r.band.map((b, i) => x(i) + "," + y(b.mean)).join(" ")}"/><polyline fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke" points="${me}"/></svg><div class="note"><span style="color:var(--gold)">▮</span> range sung by ${r.n} reference singer${r.n>1?"s":""} &nbsp; <span style="color:var(--red)">━</span> you (moved to their key) &nbsp; red shading = outside the range</div>`;
  }
  function multiFeedback(r) {
    const out = [], st = x => Math.abs(x).toFixed(1) + " semitones";
    if (Math.abs(r.off) >= 0.5) out.push(`You sang about ${st(r.off)} ${r.off < 0 ? "lower" : "higher"} than the references. Starting pitch varies between singers, so this is not counted.`);
    r.quarters.forEach((q, i) => { if (Math.abs(q) >= 0.15) out.push(`Part ${i+1} of the line: you went ${q > 0 ? "higher" : "lower"} than ${r.n > 1 ? "any of the " + r.n + " reference singers" : "the reference"} (by up to ${st(Math.max(...r.dev.filter((_, k) => Math.floor(k / r.dev.length * 4) === i).map(Math.abs)) )}).`); });
    if (r.quarters.every(q => Math.abs(q) < 0.15)) out.push(`Your melody stays inside the range ${r.n > 1 ? "the " + r.n + " reference singers use" : "of the reference"} throughout.`);
    if (r.per.length) out.push(`Closest to: ${r.per[0].singer} (${ROLES[r.per[0].role] || r.per[0].role}), ${r.per[0].score}/100.`);
    if (r.tempo > 1.25) out.push(`You were about ${Math.round((r.tempo - 1) * 100)}% slower than the references on average.`); else if (r.tempo < 0.8) out.push(`You were about ${Math.round((1 - r.tempo) * 100)}% faster than the references on average.`);
    return out;
  }
  const ta = (id, val, ph) => `<textarea id="${id}" rows="4" placeholder="${esc(ph)}" style="width:100%;font-size:18px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-family:'Abyssinica SIL',Inter,serif">${esc(val)}</textarea>`;
  const inp = (id, val, ph) => `<input id="${id}" value="${esc(val)}" placeholder="${esc(ph)}" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">`;
  const sel = (id, opts, val) => `<select id="${id}" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${opts.map(o => `<option value="${esc(o[0])}" ${o[0]===val?"selected":""}>${esc(o[1])}</option>`).join("")}</select>`;
  function vLib() {
    if (!L2.ready && !L2.failed) { libInit(); return `<p class="mute">Loading the shared library…</p>`; }
    if (L2.failed) return `<div class="card"><h3>Sign in to use the shared library</h3><p class="mute" style="margin:0">The mergeta library is shared with your parish group. Sign in and join with your group's code. Your device-only recordings are under <b>On this phone</b>.</p><div style="margin-top:12px"><button class="btn" data-account="1">Sign in or join</button></div></div>`;
    if (L2.line) return vLine();
    const f = L2.form, wer = z.sub === "wereb";
    const shown = L2.lines.filter(l => wer ? l.kind === "wereb" : true);
    const intro = wer ? `<p class="mute">Werebs (<span class="gz">ወረብ</span>) are short chants sung with staff and sistrum at feasts. Enter a wereb <b>exactly as written in your mergeta's book</b>; texts here are your group's own, not checked by the app. For werebs checked by a chanter against the church's recordings, see the <button class="chip" data-zt="wref" style="min-height:36px">📜 Wereb reference</button>. For each wereb you can learn the words line by line, recite them from memory, and check your melody against your mergetas' recordings.</p>` : "";
    return intro + `<p class="mute">${wer ? "" : "Lines of chant with recordings by mergetas and other trained singers. Upload yourself singing a line and the app compares you with <b>all</b> of them: it only marks you wrong where you leave the range they sing."}</p>${L2.msg ? `<div class="card" style="background:var(--bad)">${esc(L2.msg)}</div>` : ""}
    ${shown.map(l => `<button class="card" data-zl="${esc(l.id)}" style="display:block;width:100%;text-align:left;border:0;color:inherit;cursor:pointer"><h3>${esc(l.title || "Untitled")}</h3>${l.text ? `<div class="gz" style="font-size:20px;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(l.text)}</div>` : ""}<div class="note">${l.kind === "wereb" ? "Wereb · " : ""}Mode <span class="gz">${esc(l.mode || "")}</span>${l.occasion ? " · " + esc(l.occasion) : ""}</div></button>`).join("") || `<div class="card"><b>${wer ? "No werebs yet." : "No lines yet."}</b><p class="mute" style="margin:0">Add ${wer ? "a wereb" : "the first line"} below, then ask your mergeta to record it.</p></div>`}
    <details class="card"><summary style="font-weight:700;cursor:pointer">${wer ? "Add a wereb" : "Add a line of chant"}</summary><div style="display:grid;gap:10px;margin-top:12px">
      <label>Title${inp("l_title", f.title, "e.g. Hidar Tsion mahlet, opening")}</label>
      ${wer ? "" : `<label>Type${sel("l_kind", [["wereb","Wereb ወረብ"],["zema","Zema line"],["aquaquam","Aquaquam"]], f.kind)}</label>`}
      <label>Ge'ez text, one line per row${ta("l_text", f.text, "copy exactly from the book")}</label>
      <label>English meaning, one line per row (optional)${ta("l_trans", f.trans, "line-by-line translation")}</label>
      <div class="grid2" style="gap:10px"><label>Mode${sel("l_mode", [["ግዕዝ","ግዕዝ Ge'ez"],["ዕዝል","ዕዝል Ezel"],["አራራይ","አራራይ Araray"],["—","Not sure"]], f.mode)}</label><label>Feast or book${inp("l_occ", f.occasion, "e.g. Deggwa, Timket")}</label></div>
      <button class="btn" data-z="addline">Add line</button></div></details>`;
  }
  function vLine() {
    const l = L2.lines.find(x => x.id === L2.line) || {title:"Line"}, rf = L2.rform;
    const refs = L2.recs.filter(r => r.role !== "student" && r.c && r.c.length > 20);
    return `<button class="btn ghost" data-z="lineback" style="min-height:40px;margin-bottom:12px">‹ All lines</button>
    <div class="card"><h3>${esc(l.title || "")}</h3><div class="note">${l.kind === "wereb" ? "Wereb · " : ""}Mode <span class="gz">${esc(l.mode || "")}</span>${l.occasion ? " · " + esc(l.occasion) : ""}</div></div>
    ${l.kind === "wereb" && window.ZWEREB ? ZWEREB.matchCard(l) : ""}
    ${wordsCard(l)}
    <h3>Reference singers (${refs.length})</h3>
    ${L2.recs.map(r => `<div class="list-row" style="cursor:default"><span style="flex:1"><b>${esc(r.singer || "Unnamed")}</b><br><span class="note">${esc(ROLES[r.role] || r.role)} · ${(r.dur || 0).toFixed(1)} s${r.assetUrl ? "" : " · melody line only"}</span></span><button class="btn ghost" data-z="playrec" data-id="${esc(r.id)}" style="min-height:40px">▶</button></div>`).join("") || `<p class="mute">No recordings yet.</p>`}
    <details class="card" style="margin-top:14px"><summary style="font-weight:700;cursor:pointer">Add a reference recording</summary><div style="display:grid;gap:10px;margin-top:12px">
      <p class="note" style="margin:0">For mergetas, debteras and priests. One line, sung clearly, recorded close to the phone. Voice Memos files (.m4a) keep their audio; other formats keep the melody line only.</p>
      <div class="grid2" style="gap:10px"><label>Singer's name${inp("r_singer", rf.singer, "e.g. Mergeta Kidane")}</label><label>Role${sel("r_role", Object.entries(ROLES), rf.role)}</label></div>
      <label class="btn red" style="cursor:pointer">⇪ Upload reference recording<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-zlref="1"></label></div></details>
    ${L2.busy ? `<p class="note">${esc(L2.busy)}</p>` : ""}${L2.msg ? `<div class="card" style="background:var(--bad)">${esc(L2.msg)}</div>` : ""}
    <h3 style="margin-top:18px">Practise this line</h3>
    ${refs.length ? `<div class="card"><p class="mute">Listen to a reference, record yourself in Voice Memos, then upload. You are compared with ${refs.length > 1 ? "all " + refs.length + " references" : "the reference"}.</p>
      <label class="btn" style="cursor:pointer">⇪ Upload my singing<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-zlatt="1"></label>${libResult()}</div>` : `<p class="mute">Practice opens once at least one mergeta, debtera or priest recording is added.</p>`}`;
  }
  const translit = s => (window.__geez && window.__geez.translit) ? window.__geez.translit(s) : "";
  const splitLines = s => String(s || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
  function wordsCard(l) {
    const lines = splitLines(l.text), tr = splitLines(l.trans);
    if (!lines.length) return `<div class="card"><p class="mute" style="margin:0">No text entered for this ${l.kind === "wereb" ? "wereb" : "line"} yet.</p></div>`;
    const hide = L2.hideWords;
    const word = w => hide ? `<span class="gz" data-zw="1" style="cursor:pointer;border-bottom:2px dotted var(--gold)">${esc([...w][0])}…</span>` : `<span class="gz">${esc(w)}</span>`;
    return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">Words</h3><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-z="hidewords" style="min-height:40px">${hide ? "Show all words" : "Recite from memory"}</button><button class="btn" data-z="wordlesson" style="min-height:40px">Practise the words</button></div></div>
      ${hide ? `<p class="note" style="margin:8px 0 0">Say each word aloud, then tap it to check. Only the first letter is shown.</p>` : ""}
      ${lines.map((ln, i) => `<div class="text-line" style="cursor:default"><div style="font-size:24px;line-height:1.5">${ln.split(/\s+/).map(w => `<span data-full="${esc(w)}">${word(w)}</span>`).join(" ")}</div>${hide ? "" : `<div class="tr">${esc(translit(ln))}</div>${tr[i] ? `<div class="en">${esc(tr[i])}</div>` : ""}`}</div>`).join("")}</div>`;
  }
  function libResult() {
    const r = L2.res; if (!r) return "";
    if (r.err) return `<div class="card" style="background:var(--bad);margin:12px 0 0">${esc(r.err)}</div>`;
    if (L2.guess == null) return `<div class="card" style="margin:12px 0 0;background:var(--bg);border:2px solid var(--gold)"><b>Question your pitch first.</b><p class="mute">At the end of the line, did you finish higher, lower, or inside what the references sing?</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-zlg="1">Higher</button><button class="btn ghost" data-zlg="0">Inside</button><button class="btn ghost" data-zlg="-1">Lower</button></div></div>`;
    const act = Math.abs(r.end) < 0.15 ? 0 : Math.sign(r.end), right = act === L2.guess, lbl = v => v === 0 ? "inside the range" : v > 0 ? "higher" : "lower";
    return `<div style="margin-top:12px"><div style="display:flex;gap:14px;align-items:center;margin-bottom:8px"><div style="font-size:40px;font-weight:800;color:${r.score >= 80 ? "var(--green)" : r.score >= 55 ? "var(--gold)" : "var(--red)"}">${r.score}</div><div><b>${r.quarters.every(q => Math.abs(q) < 0.15) ? "Sung as the references sing it" : r.score >= 65 ? "Close, with departures marked below" : "Several departures from the references"}</b><div class="note">Compared with ${r.n} reference singer${r.n>1?"s":""}</div></div></div>
      <div class="card" style="background:${right ? "var(--ok)" : "var(--bad)"};margin:0 0 10px;padding:12px"><b>Your judgement: ${right ? "correct" : "not quite"}.</b> You said ${lbl(L2.guess)}; you ended ${lbl(act)}.</div>
      ${bandPlot(r)}<ul style="padding-left:20px;margin:10px 0 0">${multiFeedback(r).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  }
  let synthStop = null;
  function playContour(c) { // hear a melody line as a tone
    if (synthStop) synthStop(); if (!c.length) return;
    const lead = 0.05, end = c[c.length - 1][0] + 0.25, N = Math.ceil((lead + end) * SR), f = new Float32Array(N);
    let idx = 0, g = 0, ph = 0, freq = hz(c.find(x => x[1] != null) ? c.find(x => x[1] != null)[1] : 60);
    const a = 1 - Math.exp(-1 / (0.02 * SR));
    for (let k = Math.floor(lead * SR); k < N; k++) { const tt = k / SR - lead;
      while (idx + 1 < c.length && c[idx + 1][0] <= tt) idx++;
      const m = tt <= c[c.length - 1][0] ? c[idx][1] : null, tgt = m == null ? 0 : 0.26; if (m != null) freq = hz(m);
      g += (tgt - g) * a; ph += freq / SR; f[k] = g * tri(ph); }
    playClip(f).catch(() => {}); synthStop = stopTone;
  }
  async function addRef(file) {
    const rf = L2.rform;
    if (!rf.singer.trim()) { L2.msg = "Enter the singer's name first."; return libDraw(); }
    L2.msg = ""; L2.busy = "Analysing the recording…"; libDraw();
    try {
      const buf = await decodeFile(file), c = await contourFromBuffer(buf);
      if (c.length < 20) throw new Error("No clear pitch found in that recording.");
      let assetUrl = "", assetId = "";
      if (L2.assets) {
        const ext = ((file.name || "").split(".").pop() || "").toLowerCase();
        const type = L2.assets.any ? (file.type || "audio/mp4") : /^video\//.test(file.type) ? file.type : (["m4a","mp4","aac"].includes(ext) || /mp4|m4a|aac/.test(file.type)) ? "video/mp4" : "";
        if (type) { L2.busy = "Uploading audio…"; libDraw(); try { const up = await L2.assets.upload(file, {type}); assetUrl = up.url; assetId = up.id; } catch(e) { assetUrl = ""; } }
      }
      const enc = encC(c);
      await L2.db.collection("recs").add({lineId:L2.line, singer:rf.singer.trim().slice(0, 80), role:rf.role, assetUrl, assetId, c:enc, dur:Math.round(c[c.length-1][0] * 10) / 10, created:Date.now()});
      L2.rform.singer = ""; L2.busy = ""; L2.msg = assetUrl ? "" : "Saved the melody line. The audio itself could not be stored, so ▶ plays the melody as a tone.";
    } catch(e) { L2.busy = ""; L2.msg = "Could not add that recording: " + ((e && (e.message || e.code)) || "unknown error"); }
    libDraw();
  }
  async function practiseLib(file) {
    L2.busy = "Analysing your singing…"; L2.res = null; libDraw();
    try {
      const c = await contourFromBuffer(await decodeFile(file));
      const refs = L2.recs.filter(r => r.role !== "student" && r.c && r.c.length > 20).map(r => ({singer:r.singer, role:r.role, c:decC(r.c).filter(p => true)}));
      L2.res = multiCompare(refs.map(r => Object.assign(r, {c:trim(r.c)})), c); L2.guess = null;
    } catch(e) { L2.res = {err:"Could not read that audio file (" + ((e && e.message) || "decode failed") + "). Try .m4a, .mp3 or .wav."}; }
    L2.busy = ""; libDraw();
  }
  function libClick(t) {
    const d = t.dataset;
    if (d.zl) { openLine(d.zl); return true; }
    if (d.zlg !== undefined) { L2.guess = +d.zlg; libDraw(); return true; }
    if (d.z === "hidewords") { L2.hideWords = !L2.hideWords; libDraw(); return true; }
    if (d.zw) { const s = t.parentElement; s.innerHTML = `<span class="gz" style="color:var(--green)">${esc(s.dataset.full)}</span>`; return true; }
    if (d.z === "wordlesson") { const l = L2.lines.find(x => x.id === L2.line); if (!l || !window.__geezLesson) return true; const lines = splitLines(l.text), tr = splitLines(l.trans); const items = lines.map((ln, i) => [ln, tr[i] || (l.title + ", line " + (i+1))]); const words = lines.flatMap(ln => ln.split(/\s+/)).filter((w, i, a) => a.indexOf(w) === i); if (items.length < 4) items.push(...words.slice(0, 8).map(w => [w, translit(w)])); window.__geezLesson(items); return true; }
    if (d.z === "lineback") { L2.line = null; if (L2.unsubR) { L2.unsubR(); L2.unsubR = null; } libDraw(); return true; }
    if (d.z === "addline") {
      const f = L2.form; if (!f.title.trim()) { L2.msg = "Give the line a title."; libDraw(); return true; }
      L2.db.collection("lines").add({title:f.title.trim().slice(0, 120), text:f.text.trim().slice(0, 2000), trans:f.trans.trim().slice(0, 2000), kind:(z.sub === "wereb" ? "wereb" : f.kind), mode:f.mode, occasion:f.occasion.trim().slice(0, 80), created:Date.now()})
        .then(ref => { L2.form = {title:"", text:"", trans:"", kind:"wereb", mode:"ግዕዝ", occasion:""}; L2.msg = ""; openLine(ref.id); })
        .catch(e => { L2.msg = "Could not add the line (" + (e.code || "error") + "). You may need edit access from the owner."; libDraw(); });
      return true;
    }
    if (d.z === "playrec") { const r = L2.recs.find(x => x.id === d.id); if (!r) return true; audio(); if (r.assetUrl) { Promise.resolve(window.__mediaUrl ? window.__mediaUrl(r.assetUrl) : r.assetUrl).then(u => new Audio(u).play()).catch(() => playContour(trim(decC(r.c)))); } else playContour(trim(decC(r.c))); return true; }
    return false;
  }
  function libChange(t, e) {
    const m = {l_title:["form","title"], l_text:["form","text"], l_trans:["form","trans"], l_kind:["form","kind"], l_mode:["form","mode"], l_occ:["form","occasion"], r_singer:["rform","singer"], r_role:["rform","role"]}[t.id];
    if (m) { L2[m[0]][m[1]] = t.value; return true; }
    if (e.type === "change" && t.dataset && t.dataset.zlref && t.files[0]) { addRef(t.files[0]); return true; }
    if (e.type === "change" && t.dataset && t.dataset.zlatt && t.files[0]) { practiseLib(t.files[0]); return true; }
    return false;
  }

  // ---------- My priest: teacher records, student imitates and is scored ----------
  const P = {mode:"student", name:"", title:"", text:"", busy:"", msg:"", res:null, guess:null, del:null, take:0, live:""};
  // live singing (works where the page may use the microphone, e.g. the installed app)
  const liveBox = () => `<div style="margin-top:10px"><div class="note" id="livenote">Listening… sing now</div><svg viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:110px;background:var(--bg);border-radius:12px"><polyline id="livepl" fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg></div>`;
  async function pLive(kind, seconds, done) {
    if (P.live) { if (live) live.stop = true; return; }
    P.live = kind; P.msg = ""; P.res = null; pDraw();
    const pts = [];
    try {
      const out = await recordLive(seconds, (t, m) => {
        if (m != null) pts.push([t, m]);
        const pl = document.getElementById("livepl"), nt = document.getElementById("livenote");
        if (pl && pts.length > 1) { const span = Math.max(4, t), lo = Math.min(...pts.map(p => p[1])) - 1, hi = Math.max(...pts.map(p => p[1])) + 1; pl.setAttribute("points", pts.map(p => (p[0] / span * 600).toFixed(1) + "," + (115 - (p[1] - lo) / (hi - lo) * 110).toFixed(1)).join(" ")); }
        if (nt) nt.textContent = (m != null ? "Hearing " + nName(m) : "Listening…") + " · " + t.toFixed(0) + " s · tap Stop when you finish";
      });
      P.live = "";
      if (!out.blob) { P.msg = "This phone could not save the recording. Use Upload instead."; return pDraw(); }
      const ext = /webm/.test(out.blob.type) ? "webm" : /ogg/.test(out.blob.type) ? "ogg" : /wav/.test(out.blob.type) ? "wav" : "m4a";
      done(new File([out.blob], "recording." + ext, {type:out.blob.type || "audio/mp4"}));
    } catch(e) { P.live = ""; micFail(e); P.msg = ""; pDraw(); }
  }
  try { P.mode = localStorage.getItem("geez-p-mode") || "student"; P.name = localStorage.getItem("geez-p-name") || ""; } catch(e) {}
  const pSave = (k, v) => { try { localStorage.setItem(k, v); } catch(e) {} };
  function pHist() { try { return JSON.parse(localStorage.getItem("geez-p-hist") || "{}"); } catch(e) { return {}; } }
  function pDraw() { if (z.sub !== "priest" && z.sub !== "practice") return; const a = document.activeElement; if (a && root && root.contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "file") { clearTimeout(pDraw.t); pDraw.t = setTimeout(pDraw, 800); return; } draw(); }
  function fileToB64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = () => rej(r.error); r.readAsDataURL(file); }); }
  const CH = 170000;
  async function storeChunks(file, recId) {
    if (file.size > 1.8e6) return 0;
    const b = await fileToB64(file), n = Math.ceil(b.length / CH);
    for (let i = 0; i < n; i++) await L2.db.collection("audio").add({recId, i, n, d:b.slice(i * CH, (i + 1) * CH)});
    return n;
  }
  const urlCache = {};
  async function recUrl(r) {
    if (r.assetUrl) return window.__mediaUrl ? await window.__mediaUrl(r.assetUrl) : r.assetUrl;
    if (!r.chunks) return "";
    if (urlCache[r.id]) return urlCache[r.id];
    const s = await L2.db.collection("audio").where("recId", "==", r.id).limit(20).get();
    const parts = s.docs.map(d => d.data()).sort((a, b) => a.i - b.i);
    if (parts.length < r.chunks) return "";
    const bin = atob(parts.map(p => p.d).join("")), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return urlCache[r.id] = URL.createObjectURL(new Blob([u8], {type:r.mime || "audio/mp4"}));
  }
  async function playRec(r) {
    audio(); P.msg = "";
    try { const u = await recUrl(r); if (u) { const el = new Audio(u); await el.play(); return; } } catch(e) {}
    playContour(trim(decC(r.c))); P.msg = "Playing his melody as a tone (the audio itself could not be played on this device)."; pDraw();
  }
  async function teacherAdd(file) {
    if (!P.name.trim()) { P.msg = "Enter your name first."; return pDraw(); }
    if (!P.title.trim()) { P.msg = "Give the chant a title first."; return pDraw(); }
    P.msg = ""; P.busy = "Analysing your recording…"; pDraw();
    try {
      const c = await contourFromBuffer(await decodeFile(file));
      if (c.length < 20) throw new Error("no clear pitch was found. Record closer to the phone in a quiet room");
      let assetUrl = "";
      if (L2.assets) { const ext = ((file.name || "").split(".").pop() || "").toLowerCase(); const type = L2.assets.any ? (file.type || "audio/mp4") : /^video\//.test(file.type) ? file.type : (["m4a","mp4","aac"].includes(ext) || /mp4|m4a|aac/.test(file.type)) ? "video/mp4" : ""; if (type) { P.busy = "Uploading audio…"; pDraw(); try { assetUrl = (await L2.assets.upload(file, {type})).url; } catch(e) {} } }
      const line = await L2.db.collection("lines").add({title:P.title.trim().slice(0, 120), text:P.text.trim().slice(0, 2000), kind:"teacher", teacher:P.name.trim().slice(0, 80), created:Date.now()});
      const rec = await L2.db.collection("recs").add({lineId:line.id, singer:P.name.trim().slice(0, 80), role:"priest", assetUrl, c:encC(c), dur:Math.round(c[c.length-1][0] * 10) / 10, mime:file.type || "audio/mp4", created:Date.now()});
      if (!assetUrl) { P.busy = "Saving audio…"; pDraw(); const n = await storeChunks(file, rec.id).catch(() => 0); if (n) await L2.db.doc("recs/" + rec.id).update({chunks:n}); else P.msg = "Saved. The recording was too large to store as audio, so students will hear the melody as a tone. Keep recordings under about 1 minute."; }
      P.title = ""; P.text = ""; P.busy = ""; if (!P.msg) P.msg = "Saved. Your student can now practise it.";
    } catch(e) { P.busy = ""; P.msg = "Could not save: " + ((e && (e.message || e.code)) || "unknown error") + "."; }
    pDraw();
  }
  // ---------- melody match (v69) ----------
  // Compares the melody of a take with a reference, independent of key and overall speed.
  // Both pitch lines go onto a 20 fps grid; voiced blips under 0.15 s are dropped, octave jumps of the tracker folded back,
  // then a 5-frame median. A banded dynamic time warping (±30 % of the line, small cost for stretching, per-point cost
  // capped at 2.5 semitones) aligns the two after the best key shift. Pitch = average closeness per reference point,
  // exp(-(error/0.9 st)^2); rhythm = how evenly the local durations follow the reference once the overall tempo is removed.
  // Checked on 98 lines from ethiopianorthodox.org recordings with simulated takes (transposed, 20 % slower/25 % faster,
  // noisy low-bitrate phone audio, part sung 2 semitones off, wrong melody, reversed, monotone): see TESTING.md.
  const MM = {sigma:0.9, cap:2.5, band:0.3, step:0.15, wP:0.75};
  function grid(c) { // nearest-sample onto a 20 fps grid
    if (!c.length) return []; const T = c[c.length - 1][0], out = []; let j = 0;
    for (let t = 0; t <= T + 1e-9; t += 0.05) { while (j < c.length - 1 && Math.abs(c[j + 1][0] - t) <= Math.abs(c[j][0] - t)) j++; out.push(c[j][1]); }
    return out; }
  function clean(v) {
    v = v.slice();
    // drop voiced blips shorter than 0.15 s
    for (let i = 0; i < v.length;) { if (v[i] == null) { i++; continue; } let j = i; while (j < v.length && v[j] != null) j++; if (j - i < 3) for (let k = i; k < j; k++) v[k] = null; i = j; }
    // fold octave jumps towards the local median (±1 s)
    const o = v.map((x, i) => { if (x == null) return x; const w = []; for (let k = Math.max(0, i - 20); k <= Math.min(v.length - 1, i + 20); k++) if (v[k] != null) w.push(v[k]); w.sort((a, b) => a - b); const m = w[w.length >> 1], d = x - m; return Math.abs(d) >= 9 && Math.abs(d) <= 15 ? x - Math.sign(d) * 12 : x; });
    return o.map((x, i) => { if (x == null) return x; const w = []; for (let k = i - 2; k <= i + 2; k++) if (o[k] != null) w.push(o[k]); w.sort((a, b) => a - b); return w[w.length >> 1]; });
  }
  const voicedIdx = v => v.map((x, i) => x == null ? -1 : i).filter(i => i >= 0);
  function thin(idx, n) { if (idx.length <= n) return idx; const out = []; for (let k = 0; k < n; k++) out.push(idx[Math.floor(k * idx.length / n)]); return out; }
  function dtw(r, a, off) { // banded DTW with capped cost and a small penalty for non-diagonal steps
    const n = r.length, m = a.length, INF = 1e18, D = new Float64Array((n + 1) * (m + 1)).fill(INF), W = m + 1; D[0] = 0;
    for (let i = 1; i <= n; i++) { const c0 = Math.max(1, Math.floor((i / n - MM.band) * m)), c1 = Math.min(m, Math.ceil((i / n + MM.band) * m));
      for (let j = c0; j <= c1; j++) { const c = Math.min(MM.cap, Math.abs(a[j - 1] - off - r[i - 1])); const d = D[(i - 1) * W + j - 1], u = D[(i - 1) * W + j] + MM.step, l = D[i * W + j - 1] + MM.step; D[i * W + j] = c + Math.min(d, u, l); } }
    const path = []; let i = n, j = m; if (D[n * W + m] >= INF) return null;
    while (i > 0 && j > 0) { path.push([i - 1, j - 1]); const d = D[(i - 1) * W + j - 1], u = D[(i - 1) * W + j] + MM.step, l = D[i * W + j - 1] + MM.step; if (d <= u && d <= l) { i--; j--; } else if (u <= l) i--; else j--; }
    path.reverse(); path.cost = D[n * W + m]; return path; }
  // ---------- notes (v101) ----------
  // A note = a steady stretch of the reference: at least 3 frames (0.15 s) within ±0.5 semitone of its running median,
  // one unvoiced frame allowed inside; neighbours on the same pitch (< 0.35 st apart, gap <= 0.15 s) are merged.
  // Everything between notes is a glide or ornament and is not judged note by note.
  function notesOf(v) {
    const out = []; let i = 0;
    while (i < v.length) {
      if (v[i] == null) { i++; continue; }
      const w = [v[i]], med = () => { const t = w.slice().sort((x, y) => x - y); return t[t.length >> 1]; }; let j = i, gap = 0;
      while (j + 1 < v.length) { const x = v[j + 1]; if (x == null) { if (gap) break; gap = 1; j++; continue; } if (Math.abs(x - med()) > 0.5) break; gap = 0; w.push(x); j++; }
      while (j > i && v[j] == null) j--;
      if (w.length >= 3) out.push({s:i, e:j, p:med()});
      i = j + 1;
    }
    const m = []; for (const n of out) { const l = m[m.length - 1]; if (l && n.s - l.e <= 3 && Math.abs(n.p - l.p) < 0.35) { l.e = n.e; l.p = (l.p + n.p) / 2; } else m.push(Object.assign({}, n)); }
    return m;
  }
  // Each reference note against the part of the take the alignment matched to it: pitch error in cents (after the key
  // shift), how long it was held (after removing the overall tempo), or "missed" when the take barely touched it.
  // 50 cents (a quarter tone) is the usual tolerance for a correct note in singing transcription evaluation (MIREX/mir_eval).
  function noteCompare(rv, av, rI, aI, path, a, off, tempo) {
    const N = notesOf(rv), byI = {}; path.forEach(([i, j]) => { (byI[i] = byI[i] || []).push(j); });
    return N.slice(0, 60).map((n, k) => {
      const js = []; rI.forEach((f, i) => { if (f >= n.s && f <= n.e && byI[i]) js.push(...byI[i]); });
      const t0 = Math.round(n.s * 5) / 100, t1 = Math.round((n.e + 1) * 5) / 100;
      if (!js.length) return {k, t0, t1, p:n.p, c:null, d:null, miss:true};
      const vals = js.map(j => a[j] - off).sort((x, y) => x - y); let med = vals[vals.length >> 1];
      if (Math.abs(med - n.p) >= 9) med -= 12 * Math.round((med - n.p) / 12); // sung an octave away (out of the singer's range): judge the note, not the octave
      const fr = new Set(js.map(j => aI[j])), dA = (Math.max(...fr) - Math.min(...fr) + 1) * 0.05 / (tempo || 1), dR = (n.e - n.s + 1) * 0.05;
      return {k, t0, t1, p:n.p, c:Math.round((med - n.p) * 100), d:Math.round(dA / dR * 100) / 100, miss:fr.size <= 1 && dR >= 0.3};
    });
  }
  // The pitches a recording actually uses (its scale as sung): peaks of a pitch-class histogram (10-cent bins) over the
  // steady notes of the whole recording, weighted by duration. For chant this is the mode as that singer sings it.
  function scaleOf(c) {
    const v = clean(grid(c)), N = notesOf(v), h = new Float64Array(120);
    N.forEach(n => { const b = Math.round((((n.p % 12) + 12) % 12) * 10) % 120; h[b] += n.e - n.s + 1; });
    const sm = h.map((_, i) => { let t = 0; for (let d = -3; d <= 3; d++) t += h[(i + d + 120) % 120] * (4 - Math.abs(d)); return t; });
    const mx = Math.max(...sm); if (!mx) return [];
    const pk = []; for (let i = 0; i < 120; i++) { const l = sm[(i + 119) % 120], r = sm[(i + 1) % 120]; if (sm[i] >= l && sm[i] > r && sm[i] >= mx * 0.12) pk.push(i / 10); }
    return pk.filter((x, i) => !pk.some((y, j) => j !== i && Math.abs(y - x) < 0.6 && sm[Math.round(y * 10) % 120] > sm[Math.round(x * 10) % 120]));
  }
  // where a sung pitch sits on that scale: the scale note nearest to it, and how far (in cents) it is from that note
  function onScale(scale, m) { if (!scale || !scale.length) return null; const pc = ((m % 12) + 12) % 12; let best = null;
    scale.forEach(x => { let d = pc - x; d -= 12 * Math.round(d / 12); if (!best || Math.abs(d) < Math.abs(best.d)) best = {x, d}; }); return {x:best.x, c:Math.round(best.d * 100)}; }
  // feedback items for the notes: worst first, each with where it is and what to do
  function noteIssues(r, scale) {
    if (!r.notes || !r.notes.length) return [];
    const out = [];
    r.notes.forEach(n => {
      const where = `Note ${n.k + 1} (at ${n.t0.toFixed(1)} s)`;
      if (n.miss) { out.push({w:1.3, n, t:`${where}: you skipped it or only touched it. Listen to it, then hold it for its full length.`}); return; }
      if (n.c != null && Math.abs(n.c) >= 50) {
        const st = Math.abs(n.c) >= 150 ? `${(Math.abs(n.c) / 100).toFixed(1)} semitones` : `${Math.abs(n.c)} cents`, dir = n.c > 0 ? "sharp (too high)" : "flat (too low)";
        let why = "";
        const sung = onScale(scale, n.p + n.c / 100), want = onScale(scale, n.p);
        if (sung && want) { if (Math.abs(sung.c) <= 30 && Math.abs(sung.x - want.x) >= 0.6) why = " You landed on a different note of the chant's scale: a wrong note, not just out of tune.";
          else if (Math.abs(sung.c) >= 35) why = " That is between two notes of the chant's scale: out of tune."; }
        const fix = Math.abs(n.c) >= 150 ? (n.c > 0 ? " Aim lower: hum the note with the recording first." : " Aim higher: hum the note with the recording first.") : (n.c > 0 ? " Ease down onto it." : " Lift up onto it; don't slide in from below.");
        out.push({w:Math.abs(n.c) / 100, n, t:`${where}: ${st} ${dir}.${why}${fix}`});
      }
      if (n.d != null && n.t1 - n.t0 >= 0.3) { if (n.d >= 1.8) out.push({w:0.55, n, t:`${where}: held about ${n.d.toFixed(1)}× as long as in the recording. Move on sooner.`}); else if (n.d <= 0.45) out.push({w:0.55, n, t:`${where}: much shorter than in the recording. Hold it longer.`}); }
    });
    return out.sort((x, y) => y.w - x.w);
  }
  const noteSummary = r => { const N = (r.notes || []).filter(n => !n.miss && n.c != null); return N.length ? {ok:N.filter(n => Math.abs(n.c) < 50).length, of:(r.notes || []).length} : null; };
  function melodyMatch(ref, att) {
    const rv = clean(grid(ref)), av = clean(grid(att)), ri = voicedIdx(rv), ai = voicedIdx(av);
    if (ri.length < 20) return {err:"ref"}; if (ai.length < 12) return {err:"No clear pitch found."};
    const rI = thin(ri, 220), aI = thin(ai, 220), r = rI.map(i => rv[i]), a = aI.map(i => av[i]);
    const m0 = median(a) - median(r); let best = null;
    for (let off = m0 - 3; off <= m0 + 3.001; off += 0.25) { const p = dtw(r, a, off); if (p && (!best || p.cost < best.p.cost)) best = {p, off}; }
    // refine
    const base = best.off; for (let off = base - 0.2; off <= base + 0.201; off += 0.05) { const p = dtw(r, a, off); if (p && p.cost < best.p.cost) best = {p, off}; }
    const {p, off} = best, n = r.length;
    const err = Array.from({length:n}, () => []); p.forEach(([i, j]) => err[i].push(a[j] - off - r[i]));
    const e = err.map(x => x.reduce((s, y) => s + y, 0) / x.length);
    const pitch = 100 * e.reduce((s, x) => s + Math.exp(-((Math.min(Math.abs(x), MM.cap) / MM.sigma) ** 2)), 0) / n;
    const quarters = [0, 1, 2, 3].map(q => { const s = e.filter((_, i) => Math.floor(i / n * 4) === q); return s.reduce((x, y) => x + y, 0) / Math.max(1, s.length); });
    // rhythm: compare local durations in time (seconds) along the path, after removing the overall tempo
    const tR = i => rI[i] * 0.05, tA = j => aI[j] * 0.05, durR = tR(n - 1) - tR(0) || 1, durA = tA(a.length - 1) - tA(0) || 1, tempo = durA / durR;
    const K = 10, seg = []; for (let k = 0; k < K; k++) { const i0 = Math.floor(k * (n - 1) / K), i1 = Math.floor((k + 1) * (n - 1) / K); const j0 = p.find(q => q[0] >= i0)[1], j1 = p.find(q => q[0] >= i1)[1];
      const dr = tR(i1) - tR(i0), da = tA(j1) - tA(j0); if (dr > 0.2) seg.push(Math.log2(Math.max(0.1, da / tempo) / dr)); }
    const rDev = seg.length ? seg.reduce((s, x) => s + Math.abs(x), 0) / seg.length : 0;
    const rhythm = Math.max(0, Math.round(100 - rDev * 120 - Math.max(0, Math.abs(Math.log2(tempo)) - 0.6) * 60));
    // how much of the line was sung (voiced time vs the reference, allowing for tempo)
    const cover = Math.min(1, (ai.length / ri.length) / Math.max(0.5, tempo));
    let overall = MM.wP * pitch + (1 - MM.wP) * rhythm; if (cover < 0.6) overall *= cover / 0.6;
    // range check (v100): DTW can stretch one held note along a moving melody, so a monotone scored 57-65 on lines that
    // move 5-7 semitones. If the line moves at least 2 semitones (10th-90th percentile) and the take covers under half
    // of that range, the score is scaled down (a single note keeps 30%).
    const spread = x => { const v = x.slice().sort((p, q) => p - q); return v[Math.floor(v.length * 0.9)] - v[Math.floor(v.length * 0.1)]; };
    const rs = spread(r), as = spread(a), span = rs >= 2 ? Math.min(1, as / rs / 0.5) : 1; overall *= 0.3 + 0.7 * span;
    const notes = noteCompare(rv, av, rI, aI, p, a, off, tempo);
    return {overall:Math.round(overall), pitch:Math.round(pitch), rhythm, quarters, tempo, off, cover, rDev, span:Math.round(span * 100) / 100, rs, as, notes, lineDur:rv.length * 0.05};
  }
  // ---------- where the chant starts (v69) ----------
  // Many recordings open with spoken words (a title, an announcement) before the chant. Sung notes hold steady pitch;
  // speech glides and breaks up (Gerhard 2003, speech vs singing from pitch). In 2 s windows every 0.5 s, the share of
  // voiced frames that sit on a steady note (4 frames within 0.6 semitone) is measured: >= 0.3 chant-like, < 0.2 speech-like.
  // If the first voiced window is speech-like, the chant starts at the first chant-like window that is followed by mostly
  // chant-like windows for about 3.5 s; only the first 30 s are searched. Returns seconds on the contour's own clock (0 = no intro).
  function chantStart(c) {
    if (!c || c.length < 2) return 0; const t0 = c[0][0], v = grid(c.map(p => [p[0] - t0, p[1]])), n = v.length;
    const held = v.map((_, i) => { if (i + 3 >= n) return 0; let lo = Infinity, hi = -Infinity; for (let k = i; k < i + 4; k++) { if (v[k] == null) return 0; lo = Math.min(lo, v[k]); hi = Math.max(hi, v[k]); } return hi - lo <= 0.6 ? 1 : 0; });
    const lab = []; for (let s = 0; s < Math.max(1, n - 40); s += 10) { let vo = 0, h = 0; for (let k = s; k < Math.min(n, s + 40); k++) { if (v[k] != null) vo++; h += held[k] || 0; } lab.push(vo < 10 ? null : h / vo >= 0.3 ? "c" : h / vo < 0.2 ? "s" : "m"); }
    const first = lab.findIndex(x => x); if (first < 0 || lab[first] === "c") return 0;
    for (let k = first; k < Math.min(lab.length, 60); k++) { const run = lab.slice(k, k + 7).filter(Boolean);
      if (lab[k] === "c" && run.length >= 4 && run.filter(x => x === "c").length / run.length >= 0.7) {
        let f = k * 10; while (f < n - 1 && !held[f]) f++; while (f > 0 && v[f - 1] != null) f--;
        return t0 + f * 0.05; } }
    return 0;
  }
  function detailed(refC, att) {
    const base = compare(refC, att, false); if (base.err) return base;
    const M = melodyMatch(refC, att); if (M.err) return {err:M.err === "ref" ? "The reference has too little clear singing to compare with." : M.err};
    // ornament energy: how far the voice moves around its local median (0.25 s window), both on the same 20 fps grid
    const orE = c => { const v = decC(encC(c)).map(p => p[1]); let s = 0, k = 0; for (let i = 0; i < v.length; i++) { if (v[i] == null) continue; const w = []; for (let j = i - 3; j <= i + 3; j++) if (v[j] != null) w.push(v[j]); w.sort((a, b) => a - b); const d = Math.abs(v[i] - w[w.length >> 1]); if (d < 1.5) { s += d; k++; } } return k ? s / k : 0; };
    const ornRatio = (orE(att) + 0.02) / (orE(refC) + 0.02), orn = Math.max(0, Math.round(100 - Math.abs(Math.log2(ornRatio)) * 55));
    const fold = M.off - 12 * Math.round(M.off / 12), key = Math.max(0, Math.round(100 - Math.abs(fold) * 25));
    // key and ornaments are reported but not scored: singing in your own key is normal, and the ornament measure is rough
    return Object.assign(base, {notes:M.notes, lineDur:M.lineDur, span:M.span, rs:M.rs, as:M.as, score:M.pitch, rhythm:M.rhythm, quarters:M.quarters, tempo:M.tempo, off:M.off, cover:M.cover, orn, ornRatio, key, fold, overall:M.overall, drift:M.rDev});
  }
  function detailFeedback(r) {
    const out = feedback(r).filter(t => !/starting note/.test(t));
    const f = Math.abs(r.fold);
    out.unshift(f < 0.5 ? "Pitch level: you sang in his key (or the same key an octave apart)." : `Pitch level: you were ${f.toFixed(1)} semitones ${r.fold < 0 ? "lower" : "higher"} than his key${Math.abs(r.off) >= 6 ? " (allowing for the octave)" : ""}. To match him exactly, start ${r.fold < 0 ? "higher" : "lower"}.`);
    if (r.rhythm < 80) out.push("Rhythm: some notes were held for different lengths than his. Listen to where he lingers and where he moves on.");
    if (r.ornRatio < 0.7) out.push("Ornaments: he moves more within the notes than you did. Copy the small turns and slides he makes.");
    else if (r.ornRatio > 1.4) out.push("Ornaments: your voice moved around more than his. Hold the notes steadier where he does.");
    return out;
  }
  // One short, specific thing to work on for a sung line (the largest problem the app measured), or praise if none.
  function tip(r) {
    if (!r || r.err) return "";
    const part = ["start", "second quarter", "third quarter", "end"], st = x => Math.abs(x).toFixed(1) + " semitone" + (Math.abs(x).toFixed(1) === "1.0" ? "" : "s");
    if (r.cover != null && r.cover < 0.6) return "Tip: you sang only part of the line. Keep going to the end of the words.";
    if (r.span != null && r.span < 0.5) return `Tip: the melody moves over about ${r.rs.toFixed(0)} semitones here, but you stayed within ${r.as.toFixed(1)}. Follow where it rises and falls.`;
    const NI = noteIssues(r, r.scale); if (NI.length && NI[0].w >= 0.5) return ((r.overall || 0) >= 85 ? "Very good. To polish: " : "Tip: ") + NI[0].t;
    if (r.span != null && r.span < 0.8) return `Tip: the melody moves over about ${r.rs.toFixed(0)} semitones here, but you stayed within ${r.as.toFixed(1)}. Follow where it rises and falls.`;
    const c = [], q = r.quarters || [];
    q.forEach((v, i) => { if (Math.abs(v) >= 0.6) c.push([Math.abs(v), `Tip: the ${part[i]} of the line was ${st(v)} ${v > 0 ? "high" : "low"}. Listen to that part again.`]); });
    if (r.tempo > 1.35) c.push([(r.tempo - 1) * 2, "Tip: you took longer than the recording. Keep moving where it moves on."]);
    else if (r.tempo < 0.7) c.push([(1 / r.tempo - 1) * 2, "Tip: you finished sooner than the recording. Hold the long notes longer."]);
    if (r.rhythm != null && r.rhythm < 70) c.push([(80 - r.rhythm) / 20, "Tip: some notes were held longer or shorter than in the recording."]);
    if (r.ornRatio != null && r.ornRatio < 0.6) c.push([0.7, "Tip: add the small turns inside the notes; your voice stayed flatter."]);
    if (!c.length) return (r.overall || 0) >= 70 ? "Good: your melody followed the recording's shape." : "";
    const t = c.sort((x, y) => y[0] - x[0])[0][1];
    return (r.overall || 0) >= 85 ? "Very good. To polish: " + t.replace(/^Tip: /, "").replace(/^./, ch => ch.toLowerCase()) : t;
  }
  // Honest feedback: specific things the app heard, each part replayable, no headline percentage.
  // The numbers come from a pitch tracker and have not been checked against teachers' judgements, so they sit
  // in a closed "Measurements" box as a rough guide. o.part(i) → attributes for a "hear this part" button.
  function observe(r, o) {
    o = o || {}; const who = o.who || "the reference", st = x => Math.abs(x).toFixed(1) + " semitone" + (Math.abs(x).toFixed(1) === "1.0" ? "" : "s");
    const parts = (r.quarters || []).map((q, i) => ({i, q})).filter(x => Math.abs(x.q) >= 0.5).sort((a, b) => Math.abs(b.q) - Math.abs(a.q));
    const fix = t => t.replace(/the reference's/g, who + "'s").replace(/the reference/g, who).replace(/\bhis\b/g, who + "'s").replace(/\bhim\b/g, who).replace(/\bhe\b/g, "the singer").replace(/\bHe\b/g, "The singer");
    const other = detailFeedback(r).filter(t => !/^Part \d|follows the reference closely/.test(t)).map(fix);
    const li = (txt, btn) => `<li style="margin:6px 0">${esc(txt)}${btn || ""}</li>`;
    const btn = i => o.part ? ` <button class="btn ghost" ${o.part(i)} style="min-height:34px;padding:0 10px;font-size:14px;margin-left:4px">▶ Hear part ${i + 1}</button>` : "";
    const NI = noteIssues(r, o.scale), NS = noteSummary(r), segB = n => o.seg ? ` <button class="btn ghost" ${o.seg(n.t0, n.t1)} style="min-height:34px;padding:0 10px;font-size:14px;margin-left:4px">▶ Hear note ${n.k + 1}</button>` : "";
    let notes = NS ? li(`${NS.ok} of ${NS.of} notes within a quarter tone (50 cents) of ${who}'s.`) : "";
    notes += NI.slice(0, 4).map(x => li(x.t.replace(/the recording/g, who), segB(x.n))).join("");
    if (!NI.length) notes += parts.slice(0, 3).map(x => li(`Part ${x.i + 1} of ${4}: about ${st(x.q)} too ${x.q > 0 ? "high" : "low"} compared with ${who}'s melody shape.`, btn(x.i))).join("");
    if (!parts.length && !NI.length) notes += li(`The shape of your melody followed ${who} in all four parts of the line.`);
    notes += other.slice(0, 3).map(t => li(t)).join("");
    let trend = "";
    if (o.prev != null && !r.err) { const d = r.overall - o.prev; trend = `<p style="margin:8px 0;font-weight:700;color:${d >= 4 ? "var(--green)" : "var(--ink)"}">${d >= 4 ? "▲ Closer than your best attempt on this line." : d > -4 ? "≈ About the same as your best attempt." : "Not as close as your best attempt. Listen again, then try."}</p>`; }
    const bars = bar("Melody", r.score) + bar("Rhythm", r.rhythm) + bar("Ornaments", r.orn) + bar("Pitch level", r.key) + (r.wScore != null ? bar("Sound similarity", r.wScore) : "");
    const sc = r.overall == null ? null : Math.max(0, Math.min(100, Math.round(r.overall))), col = sc >= 80 ? "var(--green)" : sc >= 55 ? "var(--gold-ink)" : "var(--red)";
    const word = sc >= 85 ? "Very close" : sc >= 70 ? "Good" : sc >= 50 ? "Partly there" : "Far from it";
    const big = sc == null || o.noScore ? "" : `<div role="status" style="display:flex;align-items:center;gap:14px;margin:12px 0 4px;padding:12px 14px;border-radius:16px;border:2px solid ${col}">
      <span style="font-size:46px;font-weight:800;line-height:1;color:${col};font-variant-numeric:tabular-nums">${sc}</span><span style="flex:1"><b style="font-size:18px">${word}</b><br><span class="note">out of 100${o.prev != null ? ` · your best before: ${Math.round(o.prev)}` : ""}</span></span></div>`;
    return big + `<div style="margin-top:12px"><div style="display:flex;align-items:baseline;gap:8px"><b style="flex:1;font-size:17px">What the app heard</b><span class="ev" title="Automatic estimate">Estimate</span></div>
      ${trend}<ol style="padding-left:22px;margin:8px 0">${notes}</ol>
      ${plot(r).replace("the reference's key", who + "'s key").replace("> reference", "> " + who)}
      <details style="margin:8px 0"><summary class="note" style="cursor:pointer">Measurements (rough guide)</summary><div style="padding:6px 0">${bars}</div>
      <p class="note" style="margin:4px 0 0">These come from a pitch tracker. They have not been tested against teachers' judgements, so your teacher's ear comes first. Good singing can score low (an unusual but correct ornament, background noise) and the numbers say nothing about pronunciation.</p></details></div>`;
  }
  const bar = (label, v) => `<div style="display:grid;grid-template-columns:96px minmax(0,1fr) 40px;gap:8px;align-items:center;margin:6px 0"><span class="note" style="color:var(--ink);font-weight:600">${label}</span><span style="height:10px;border-radius:99px;background:var(--line);overflow:hidden"><i style="display:block;height:100%;width:${v}%;background:${v >= 80 ? "var(--green)" : v >= 55 ? "var(--gold)" : "var(--red)"}"></i></span><b style="text-align:right;font-variant-numeric:tabular-nums">${v}</b></div>`;
  function wordsBox(w) {
    if (!w) return "";
    const head = `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b>Sound similarity</b><span class="ev">Experimental</span></div>`;
    if (w.err) return `<div class="card" style="background:var(--bg);margin:0 0 10px;padding:12px">${head}<p class="note" style="margin:6px 0 0">${esc(w.err)}</p></div>`;
    if (w.ratio > 0.88) return `<div class="card" style="background:var(--bad);margin:0 0 10px;padding:12px">${head}<p style="margin:6px 0 0">Your sounds were very different from his recording. Check you are singing the right chant, from the beginning. (This check is experimental and can be wrong.)</p></div>`;
    const flagged = new Set(w.spans.flatMap(s => s.words)), words = String(w.text || "").split(/\s+/).filter(Boolean);
    const textRow = words.length ? `<div style="font-size:24px;line-height:1.6;margin:8px 0">${words.map(x => flagged.has(x) ? `<span class="gz" style="color:var(--red);text-decoration:underline wavy;text-underline-offset:5px">${esc(x)}</span>` : `<span class="gz" style="color:var(--green)">${esc(x)}</span>`).join(" ")}</div>` : "";
    const fmt = s => s.a.toFixed(1) + "–" + s.b.toFixed(1) + " s";
    return `<div class="card" style="background:var(--bg);margin:0 0 10px;padding:12px">${head}${textRow}
      ${w.spans.length ? `<p style="margin:6px 0">Your sounds differed from his ${w.spans.length === 1 ? "in one place" : "in " + w.spans.length + " places"}. Listen to him there, then try again:</p>${w.spans.map(s => `<button class="btn ghost" data-pseg="${s.a},${s.b}" style="min-height:40px;margin:0 6px 6px 0">▶ ${s.words.length ? `<span class="gz">${esc(s.words.join(" "))}</span>` : fmt(s)}</button>`).join("")}` : `<p style="margin:6px 0;color:var(--green);font-weight:700">✓ Every part of your words matched his sounds.</p>`}
      <p class="note" style="margin:6px 0 0">Compares the sounds of your voice with his recording, ignoring melody. It has not been tested on Ge'ez chant: it cannot tell whether you pronounced a word correctly, only where your sounds differ from his. ${words.length ? "Word positions are estimated, so a flag may fall on the word next to the real one." : "Add the Ge'ez words to the chant to see which word was flagged."}</p></div>`;
  }
  function playSeg(a, b) {
    if (!P.segUrl) return;
    playSrc(P.segUrl, "seg", Math.max(0, a - 0.4), b + 0.3).catch(() => {});
  }
  function pResult(lineId) {
    const r = P.res; if (!r) return "";
    if (r.err) return `<div class="card" style="background:var(--bad);margin:12px 0 0">${esc(r.err)}</div>`;
    if (P.guess == null) return `<div class="card" style="margin:12px 0 0;background:var(--bg);border:2px solid var(--gold)"><b>Question yourself first.</b><p class="mute">How close do you think you were to him?</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-pg="90">Very close</button><button class="btn ghost" data-pg="70">Fairly close</button><button class="btn ghost" data-pg="45">Not close</button></div></div>`;
    const band = v => v >= 80 ? 90 : v >= 58 ? 70 : 45, est = band(r.overall);
    const h = (pHist()[lineId] || []).slice(-8), prev = h.length > 1 ? Math.max(...h.slice(0, -1).map(x => x.s)) : null;
    return `<div style="margin-top:12px"><p class="note" style="margin:0">You said: <b>${P.guess === 90 ? "very close" : P.guess === 70 ? "fairly close" : "not close"}</b>. The app's rough estimate: <b>${est === 90 ? "very close" : est === 70 ? "fairly close" : "not close"}</b>. ${est === P.guess ? "You agree." : "Listen to both again and decide for yourself; the app can be wrong."}</p>
      ${wordsBox(r.words)}
      ${observe(r, {who:"him", prev, part:i => r.qt && P.segUrl ? `data-pseg="${(r.t0 + r.qt[i][0]).toFixed(2)},${(r.t0 + r.qt[i][1]).toFixed(2)}"` : ""})}
      ${window.__geezSendForReview && P.lastFile ? `<button class="btn red" data-psend="1" style="margin:4px 0 10px">Send this attempt to my priest for review</button>` : ""}
</div>`;
  }
  async function studentTry(file, rec) {
    P.busy = "Comparing you with him…"; P.res = null; P.guess = null; pDraw();
    try {
      P.lastFile = file;
      const sbuf = await decodeFile(file), att = await contourFromBuffer(sbuf), r = detailed(trim(decC(rec.c)), att);
      if (!r.err && window.WORDS) {
        P.busy = "Checking the words…"; pDraw(); await new Promise(res => setTimeout(res, 30));
        const line = L2.lines.find(x => x.id === rec.lineId) || {};
        try {
          const url = await recUrl(rec);
          if (!url) r.words = {err:"His audio is not stored for this chant (only its melody), so the words cannot be compared."};
          else {
            const ab = await (await fetch(url)).arrayBuffer(), A = audio();
            const hbuf = await new Promise((res, rej) => { const p = A.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
            r.words = WORDS.compare(hbuf.getChannelData(0), hbuf.sampleRate, sbuf.getChannelData(0), sbuf.sampleRate, line.text || "");
            r.words.text = line.text || ""; P.segUrl = url;
          }
        } catch(e) { r.words = {err:"Could not compare the words (" + ((e && e.message) || "error") + ")."}; }
      }
      if (!r.err) { const H = pHist(); (H[rec.lineId] = H[rec.lineId] || []).push({t:Date.now(), s:r.overall}); H[rec.lineId] = H[rec.lineId].slice(-30); pSave("geez-p-hist", JSON.stringify(H)); }
      P.res = r;
    } catch(e) { P.res = {err:"Could not read that audio file (" + ((e && e.message) || "decode failed") + "). Try .m4a, .mp3 or .wav."}; }
    P.busy = ""; pDraw();
  }
  function vPriest() {
    if (!L2.ready && !L2.failed) { libInit(); return `<p class="mute">Loading…</p>`; }
    if (L2.failed) return `<div class="card"><h3>Sign in to practise with your priest</h3><p class="mute" style="margin:0">Your priest's recordings are shared with your parish group. Sign in and join with your group's code.</p><div style="margin-top:12px"><button class="btn" data-account="1">Sign in or join</button></div></div>`;
    const mine = L2.lines.filter(l => l.kind === "teacher");
    const modeSeg = `<div class="seg"><button data-pm="student" aria-pressed="${P.mode==="student"}">I'm practising</button><button data-pm="teacher" aria-pressed="${P.mode==="teacher"}">I'm the priest / teacher</button></div>`;
    const msg = (z.micBlocked ? micHelp() : "") + (P.msg ? `<div class="card" style="background:${/Saved\./.test(P.msg) ? "var(--ok)" : "var(--bad)"}">${esc(P.msg)}</div>` : ""), busy = P.busy ? `<p class="note">${esc(P.busy)}</p>` : "";
    if (P.mode === "teacher") return modeSeg + `<p class="mute">Record one chant or one line at a time, slowly and clearly, with the phone about 30 cm away. Your student will try to copy it and be scored against you.</p>${msg}
      <div class="card"><div style="display:grid;gap:10px">
        <label>Your name${inp("p_name", P.name, "e.g. Kesis Tesfaye")}</label>
        <label>Title of the chant${inp("p_title", P.title, "e.g. Genna wereb, line 1")}</label>
        <label>Words in Ge'ez (optional)${ta("p_text", P.text, "so the student can read along")}</label>
        ${hasMic() ? `<button class="btn red" data-plive="teacher">${P.live === "teacher" ? "■ Stop and save" : "● Record now"}</button>${P.live === "teacher" ? liveBox() : ""}` : ""}
        <label class="btn ${hasMic() ? "ghost" : "red"}" style="cursor:pointer">⇪ Upload a recording and save<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-pfile="1"></label>${busy}</div></div>
      <h3>Already added (${mine.length})</h3>${mine.map(l => `<div class="list-row" style="cursor:default"><span style="flex:1"><b>${esc(l.title)}</b><br><span class="note">${esc(l.teacher || "")}</span></span><button class="btn ghost" data-pdel="${esc(l.id)}" style="min-height:40px;color:var(--red)">${P.del === l.id ? "Confirm remove" : "Remove"}</button></div>`).join("") || `<p class="mute">Nothing yet.</p>`}`;
    if (L2.line) {
      const l = L2.lines.find(x => x.id === L2.line) || {}, takes = L2.recs.filter(r => r.role === "priest"), rec = takes[Math.min(P.take, takes.length - 1)];
      return modeSeg + `<button class="btn ghost" data-z="lineback" style="min-height:40px;margin-bottom:12px">‹ All chants</button>
        <div class="card"><h3>${esc(l.title || "")}</h3><div class="note">Sung by ${esc(l.teacher || "")}</div>${l.text ? `<div class="gz" style="font-size:24px;line-height:1.5;white-space:pre-line;margin-top:8px">${esc(l.text)}</div><div class="tr" style="color:var(--mute);font-style:italic;white-space:pre-line">${esc(String(l.text).split("\n").map(translit).join("\n"))}</div>` : ""}</div>
        ${rec ? `<div class="card"><b>1. Listen to him</b><p class="mute" style="margin:4px 0 10px">Listen several times. Notice where he goes up, where he holds, and the small turns.</p><button class="btn" data-pplay="1">▶ Play his recording</button>${takes.length > 1 ? `<div class="seg" style="margin-top:10px">${takes.map((t, i) => `<button data-ptake="${i}" aria-pressed="${i === Math.min(P.take, takes.length - 1)}">Take ${i+1}</button>`).join("")}</div>` : ""}</div>
        <div class="card"><b>2. Sing it back</b><p class="mute" style="margin:4px 0 10px">Same distance from the phone as him. You may sing in your own key; the score separates melody from pitch level.</p><div style="display:flex;gap:8px;flex-wrap:wrap">${hasMic() ? `<button class="btn red" data-plive="student">${P.live === "student" ? "■ Stop" : "● Sing now"}</button>` : ""}<label class="btn ${hasMic() ? "ghost" : "red"}" style="cursor:pointer">⇪ Upload a recording<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-patt="1"></label></div>${P.live === "student" ? liveBox() : ""}${busy}${msg}${pResult(L2.line)}</div>` : `<p class="mute">Loading his recording…</p>`}`;
    }
    const H = pHist();
    return modeSeg + `<p class="mute">Chants your priest has recorded for you. Listen, try to copy him, and see how close you are in melody, rhythm, ornaments, pitch and words.</p>${msg}` +
      (mine.map(l => { const h = H[l.id] || []; return `<button class="card" data-zl="${esc(l.id)}" style="display:block;width:100%;text-align:left;border:0;color:inherit;cursor:pointer"><h3>${esc(l.title)}</h3><div class="note">${esc(l.teacher || "")}${h.length ? ` · best ${Math.max(...h.map(x => x.s))} · ${h.length} attempt${h.length > 1 ? "s" : ""}` : " · not tried yet"}</div></button>`; }).join("") ||
      `<div class="card"><b>No chants yet.</b><p class="mute">Send your priest the app link and your group's join code. He signs in, opens Zema → My priest → "I'm the priest / teacher" and adds a recording.</p></div>`);
  }
  function priestClick(t) {
    const d = t.dataset;
    if (d.plive === "teacher") { if (!P.live && (!P.name.trim() || !P.title.trim())) { P.msg = !P.name.trim() ? "Enter your name first." : "Give the chant a title first."; pDraw(); return true; } pLive("teacher", 180, f => teacherAdd(f)); return true; }
    if (d.plive === "student") { pLive("student", 180, f => { const takes = L2.recs.filter(r => r.role === "priest"), r = takes[Math.min(P.take, takes.length - 1)]; if (r) studentTry(f, r); }); return true; }
    if (d.pm) { P.mode = d.pm; pSave("geez-p-mode", d.pm); P.msg = ""; L2.line = null; pDraw(); return true; }
    if (d.pg) { P.guess = +d.pg; pDraw(); return true; }
    if (d.psend && P.res && P.lastFile) { const r = P.res, l = L2.lines.find(x => x.id === L2.line) || {}, w = r.words; window.__geezSendForReview({title:l.title || "Practice attempt", file:P.lastFile, auto:{overall:r.overall, melody:r.score, rhythm:r.rhythm, orn:r.orn, key:r.key, words:w && !w.err ? (w.ratio > 0.88 ? "different words" : w.spans.length ? w.spans.length + " place(s) differ" : "all matched") : ""}}); return true; }
    if (d.pseg) { const [a, b] = d.pseg.split(",").map(Number); playSeg(a, b); return true; }
    if (d.ptake) { P.take = +d.ptake; P.res = null; pDraw(); return true; }
    if (d.pplay) { const takes = L2.recs.filter(r => r.role === "priest"), r = takes[Math.min(P.take, takes.length - 1)]; if (r) playRec(r); return true; }
    if (d.pdel) {
      if (P.del !== d.pdel) { P.del = d.pdel; pDraw(); return true; }
      const id = d.pdel; P.del = null;
      L2.db.collection("recs").where("lineId", "==", id).limit(50).get().then(s => Promise.all(s.docs.map(x => L2.db.doc("recs/" + x.id).delete()))).then(() => L2.db.doc("lines/" + id).delete()).catch(e => { P.msg = "Could not remove (" + (e.code || "error") + ")."; pDraw(); });
      return true;
    }
    if (d.zl && z.sub === "priest") { P.res = null; P.guess = null; P.take = 0; P.msg = ""; openLine(d.zl); return true; }
    if (d.z === "lineback" && z.sub === "priest") { L2.line = null; P.res = null; P.msg = ""; if (L2.unsubR) { L2.unsubR(); L2.unsubR = null; } pDraw(); return true; }
    return false;
  }
  function priestChange(t, e) {
    const m = {p_name:"name", p_title:"title", p_text:"text"}[t.id];
    if (m) { P[m] = t.value; if (m === "name") pSave("geez-p-name", t.value); return true; }
    if (e.type === "change" && t.dataset && t.dataset.pfile && t.files[0]) { teacherAdd(t.files[0]); return true; }
    if (e.type === "change" && t.dataset && t.dataset.patt && t.files[0]) { const takes = L2.recs.filter(r => r.role === "priest"), r = takes[Math.min(P.take, takes.length - 1)]; if (r) studentTry(t.files[0], r); return true; }
    return false;
  }

  // ---------- Simple practice: 1 priest records → 2 student records → 3 match rating ----------
  const Q = {sel:null, rec:"", busy:"", msg:"", res:null, attBlob:null, attFile:null, nameDraft:null};
  try { Q.sel = localStorage.getItem("geez-q-sel") || null; } catch(e) {}
  const qSave = () => { try { if (Q.sel) localStorage.setItem("geez-q-sel", Q.sel); else localStorage.removeItem("geez-q-sel"); } catch(e) {} };
  const shared = () => false; // sharing with a priest now happens in the teaching hub (social.js)
  function chants() {
    const out = [];
    if (shared()) L2.lines.filter(l => l.kind === "teacher").forEach(l => out.push({id:"s:" + l.id, lineId:l.id, title:l.title || "Chant", by:l.teacher || "", shared:true, created:l.created || 0, text:l.text || ""}));
    z.refs.filter(r => r.priest).forEach(r => out.push({id:"l:" + r.id, ref:r, title:r.name || "Chant", by:"", shared:false, created:r.created || 0, text:r.text || ""}));
    return out.sort((a, b) => b.created - a.created);
  }
  const current = () => chants().find(c => c.id === Q.sel) || null;
  function refOf(c) { // {contour, blob?, rec?} for the priest's recording of chant c
    if (!c) return null;
    if (!c.shared) return {contour:trim(c.ref.contour), blob:c.ref.blob, dur:(c.ref.contour[c.ref.contour.length - 1] || [0])[0]};
    if (L2.line !== c.lineId) return null;
    const takes = L2.recs.filter(r => r.role === "priest" && r.c && r.c.length > 20).sort((a, b) => b.created - a.created), r = takes[0];
    return r ? {contour:trim(decC(r.c)), rec:r, dur:r.dur || 0} : null;
  }
  function select(id) {
    Q.sel = id; Q.newMode = !id; Q.res = null; Q.msg = ""; Q.attBlob = null; Q.nameDraft = null; qSave();
    const c = current(); if (c && c.shared && L2.line !== c.lineId) openLine(c.lineId);
    draw();
  }
  function hist(id) { try { return (JSON.parse(localStorage.getItem("geez-q-hist") || "{}")[id] || []); } catch(e) { return []; } }
  function addHist(id, s) { try { const H = JSON.parse(localStorage.getItem("geez-q-hist") || "{}"); (H[id] = H[id] || []).push(s); H[id] = H[id].slice(-20); localStorage.setItem("geez-q-hist", JSON.stringify(H)); } catch(e) {} }

  async function savePriest(file) {
    Q.busy = "Saving the priest's recording…"; Q.msg = ""; draw();
    try {
      const c = await contourFromBuffer(await decodeFile(file));
      if (c.length < 20) throw new Error("No clear singing was heard. Sing closer to the phone in a quiet room, then record again");
      const cur = current(), title = (cur && cur.title) || "Chant " + (chants().length + 1);
      if (shared()) {
        let assetUrl = ""; if (L2.assets) { try { assetUrl = (await L2.assets.upload(file, {type:file.type || "audio/mp4"})).url; } catch(e) {} }
        let lineId = cur && cur.shared ? cur.lineId : null;
        if (!lineId) lineId = (await L2.db.collection("lines").add({title, text:"", kind:"teacher", teacher:(window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().name) || "", created:Date.now()})).id;
        const old = L2.recs.filter(r => r.lineId === lineId && r.role === "priest");
        const rec = await L2.db.collection("recs").add({lineId, singer:(window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().name) || "Priest", role:"priest", assetUrl, c:encC(c), dur:Math.round(c[c.length-1][0] * 10) / 10, mime:file.type || "audio/mp4", created:Date.now()});
        if (!assetUrl) { const n = await storeChunks(file, rec.id).catch(() => 0); if (n) await L2.db.doc("recs/" + rec.id).update({chunks:n}); }
        old.forEach(r => L2.db.doc("recs/" + r.id).delete().catch(() => {}));
        Q.sel = "s:" + lineId; qSave(); if (L2.line !== lineId) openLine(lineId);
      } else {
        const id = cur && !cur.shared ? cur.ref.id : String(Date.now());
        await dbPut({id, name:title, kind:"zema", mode:"—", priest:true, contour:c.map(p => [Math.round(p[0]*1000)/1000, p[1] == null ? null : Math.round(p[1]*100)/100]), blob:file, created:(cur && cur.created) || Date.now()});
        z.refs = (await dbAll()).sort((a, b) => b.created - a.created); Q.sel = "l:" + id; qSave();
      }
      Q.res = null; Q.busy = ""; Q.msg = "";
    } catch(e) { Q.busy = ""; Q.msg = (e && e.message) || "Could not save the recording."; }
    draw();
  }
  async function scoreStudent(file) {
    const c = current(), ref = refOf(c); if (!ref) return;
    Q.busy = "Comparing with the priest…"; Q.msg = ""; Q.res = null; Q.attFile = file; draw();
    try {
      const sbuf = await decodeFile(file), att = await contourFromBuffer(sbuf), r = detailed(ref.contour, att);
      if (r.err) throw new Error(r.err);
      let words = null;
      try {
        let hbuf = null;
        if (ref.blob) hbuf = await decodeFile(ref.blob);
        else if (ref.rec) { const u = await recUrl(ref.rec); if (u) { const ab = await (await fetch(u)).arrayBuffer(), A = audio(); hbuf = await new Promise((res, rej) => { const p = A.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); P.segUrl = u; } }
        if (hbuf && window.WORDS) { words = WORDS.compare(hbuf.getChannelData(0), hbuf.sampleRate, sbuf.getChannelData(0), sbuf.sampleRate, c.text || ""); words.text = c.text || ""; if (ref.blob) P.segUrl = URL.createObjectURL(ref.blob); }
      } catch(e) { words = null; }
      // The words check is unreliable when voices are very different (e.g. an octave apart). If the melody clearly matches but the
      // words look completely different, treat the words as "could not compare" rather than marking them wrong.
      if (words && !words.err && words.ratio > 0.88 && r.score >= 80) words = {err:"The words could not be compared reliably: your voice is very different from the priest's. Your melody matched well."};
      const wScore = !words || words.err ? null : words.ratio > 0.88 ? 0 : Math.max(30, 100 - 25 * words.spans.length);
      r.words = words; r.wScore = wScore;
      r.match = Math.round(wScore == null ? r.overall : r.overall * 0.85 + wScore * 0.15);
      Q.res = r; Q.attBlob = file; addHist(c.id, r.match);
    } catch(e) { Q.msg = (e && e.message) || "Could not analyse the recording."; }
    Q.busy = ""; draw();
  }
  async function qRecord(who) {
    if (Q.rec) { if (live) live.stop = true; return; }
    stopPlay();
    Q.rec = who; Q.msg = ""; if (who === "student") Q.res = null; draw();
    const pts = [];
    try {
      const out = await recordLive(300, (t, m) => {
        if (m != null) pts.push([t, m]);
        const pl = document.getElementById("livepl"), nt = document.getElementById("livenote");
        if (pl && pts.length > 1) { const span = Math.max(5, t), lo = Math.min(...pts.map(p => p[1])) - 1, hi = Math.max(...pts.map(p => p[1])) + 1; pl.setAttribute("points", pts.map(p => (p[0] / span * 600).toFixed(1) + "," + (115 - (p[1] - lo) / (hi - lo) * 110).toFixed(1)).join(" ")); }
        if (nt) nt.textContent = Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") + (m != null ? "  ·  hearing " + nName(m) : "  ·  listening…");
      });
      Q.rec = "";
      if (!out.blob) { Q.msg = "This phone could not save the recording. Use “upload a file” instead."; return draw(); }
      const ext = /webm/.test(out.blob.type) ? "webm" : /ogg/.test(out.blob.type) ? "ogg" : "m4a", f = new File([out.blob], who + "." + ext, {type:out.blob.type || "audio/mp4"});
      if (who === "priest") savePriest(f); else scoreStudent(f);
    } catch(e) { Q.rec = ""; micFail(e); draw(); }
  }
  function playBlob(blob, key) { if (!blob) return; playSrc(urlFor(blob), key).catch(() => { playBlobWebAudio(blob); }); }
  function playFile(f) { if (playing("me")) return stopPlay(); if (f) playBlob(f, "me"); }
  function playPriest() {
    if (playing("priest")) return stopPlay();
    const ref = refOf(current()); if (!ref) return;
    if (ref.blob) return playBlob(ref.blob, "priest");
    if (Q.priestUrl && Q.priestUrlFor === ref.rec.id) return playSrc(Q.priestUrl, "priest").catch(() => {});
    Q.msg = "Still loading the priest's recording. Try again in a moment."; draw(); prefetchPriest(ref);
  }
  function prefetchPriest(ref) { // shared recordings need a signed address first; fetch it before the tap so play() stays inside the tap
    if (!ref || !ref.rec || Q.priestUrlFor === ref.rec.id || Q.priestLoading === ref.rec.id) return;
    Q.priestLoading = ref.rec.id;
    recUrl(ref.rec).then(u => { Q.priestLoading = ""; if (u) { Q.priestUrl = u; Q.priestUrlFor = ref.rec.id; if (/Still loading/.test(Q.msg)) { Q.msg = ""; draw(); } } }).catch(() => { Q.priestLoading = ""; });
  }

  const MIC = `<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  const STOP = `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>`;
  const stepHead = (n, title, done, active) => `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><span style="width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;flex:none;${done ? "background:var(--green);color:#fff" : active ? "background:var(--ink);color:var(--bg)" : "background:var(--line);color:var(--mute)"}">${done ? "✓" : n}</span><h3 style="margin:0;font-size:19px">${title}</h3></div>`;
  function bigButton(who, label, color, enabled) {
    const on = Q.rec === who, mic = hasMic();
    if (!mic && !on) return `<label class="qbig" style="--qc:${color};${enabled ? "" : "opacity:.35;pointer-events:none"}">${MIC}<span>${label.replace("record", "upload a recording")}</span><input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-qfile="${who}"></label>`;
    return `<button class="qbig ${on ? "rec" : ""}" style="--qc:${color}" data-qrec="${who}" ${enabled && (!Q.rec || on) && !Q.busy ? "" : "disabled"}>${on ? STOP : MIC}<span>${on ? "Stop" : label}</span></button>
      ${on ? `<div style="margin-top:12px"><div id="livenote" class="note" style="text-align:center;font-variant-numeric:tabular-nums">0:00 · listening…</div><svg viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:90px;background:var(--bg);border-radius:12px;margin-top:6px"><polyline id="livepl" fill="none" stroke="${color}" stroke-width="3" vector-effect="non-scaling-stroke"/></svg></div>` : ""}
      ${mic && !on && enabled ? `<label class="note" style="display:block;text-align:center;margin-top:10px;cursor:pointer;text-decoration:underline">or upload a file<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-qfile="${who}"></label>` : ""}`;
  }
  const verdict = s => s >= 85 ? "Excellent: very close to the priest" : s >= 70 ? "Good: close, a few differences" : s >= 55 ? "Getting there" : "Keep listening and try again";
  const colorOf = s => s >= 80 ? "var(--green)" : s >= 58 ? "var(--gold)" : "var(--red)";
  function ring(s) { const c = 2 * Math.PI * 52, d = c * s / 100; return `<svg width="150" height="150" viewBox="0 0 120 120" aria-label="Match ${s} percent"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" stroke-width="12"/><circle cx="60" cy="60" r="52" fill="none" stroke="${colorOf(s)}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${d.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/><text x="60" y="64" text-anchor="middle" font-size="30" font-weight="800" fill="var(--ink)">${s}%</text><text x="60" y="84" text-anchor="middle" font-size="11" fill="var(--mute)">match</text></svg>`; }
  function vResult(c) {
    const r = Q.res, h = hist(c.id);
    const w = r.words, wLabel = !w ? "Not available" : w.err ? w.err : w.ratio > 0.88 ? "Different words" : w.spans.length ? w.spans.length + " place" + (w.spans.length > 1 ? "s" : "") + " differ" : "Match";
    const tips = detailFeedback(r).filter(t => !/follows the reference closely/.test(t)).slice(0, 3);
    if (w && !w.err && w.ratio <= 0.88 && w.spans.length) tips.unshift("Words: listen to the priest where your sounds differed (buttons below), then try again.");
    const prev = h.length > 1 ? Math.max(...h.slice(0, -1)) : null;
    return `${w && !w.err && w.ratio <= 0.88 && w.spans.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${w.spans.map(s => `<button class="btn ghost" data-pseg="${s.a},${s.b}" style="min-height:38px;font-size:14px">▶ Priest: ${s.words.length ? `<span class="gz">${esc(s.words.join(" "))}</span>` : s.a.toFixed(1) + "–" + s.b.toFixed(1) + " s"}</button>`).join("")}</div>` : ""}
      ${observe(r, {who:"the priest", prev, part:i => r.qt ? `data-pseg="${(r.t0 + r.qt[i][0]).toFixed(2)},${(r.t0 + r.qt[i][1]).toFixed(2)}"` : ""})}
      <div class="note" style="margin-bottom:10px">Sound similarity (experimental, not a pronunciation check): ${esc(wLabel)}.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn ghost" data-q="playpriest">${playing("priest") ? "■ Stop" : "▶ Priest"}</button><button class="btn ghost" data-q="playme">${playing("me") ? "■ Stop" : "▶ You"}</button></div>
      ${CA() ? (Q.sentFor === Q.res ? `<p style="text-align:center;margin:10px 0 0;color:var(--green);font-weight:700">✓ Sent to the priest. His feedback will appear on this chant.</p>` : `<button class="btn red wide" data-q="send" style="margin-top:10px" ${Q.sending ? "disabled" : ""}>${Q.sending ? "Sending…" : "Send to the priest for feedback"}</button>`) : shared() ? `<p class="note" style="text-align:center;margin-top:10px">To send attempts to the priest, open Messages once and choose your name.</p>` : ""}`;
  }
  // ---------- v133: simpler, more human entry points ----------
  const WU_KEY = () => "geez-wu-" + new Date().toISOString().slice(0, 10);
  const wuDone = () => { try { return JSON.parse(localStorage.getItem(WU_KEY()) || "[]"); } catch(e) { return []; } };
  const wuMark = i => { try { const d = wuDone(); if (!d.includes(i)) { d.push(i); localStorage.setItem(WU_KEY(), JSON.stringify(d)); } } catch(e) {} };
  // a teacher's warm-up: body and microphone, a steady note, the modes, the ear, then a chant
  const WU = [
    {zmic:1, ic:"🎤", t:"Check your microphone", why:"Hum for a few seconds. The app tells you if it can hear you clearly.", min:"30 s"},
    {zt:"lab", ic:"🌬", t:"Breathe and hold a steady note", why:"Stand or sit straight, breathe low, and hold a comfortable note, then echo short slides. These are voice exercises, not zema melodies.", min:"2 min"},
    {zt:"modes", ic:"🎧", t:"Listen to the three modes", why:"Hear Ge'ez, Ezil and Araray side by side so your ear knows which one you are about to sing.", min:"1 min"},
    {zt:"quiz", ic:"👂", t:"Ear check", why:"Was the second note higher or lower? Training the ear first makes singing back easier.", min:"1 min"},
    {zt:"practice", ic:"♫", t:"Now sing a chant", why:"Pick today's chant and sing it back line by line.", min:""}];
  function vWarm() {
    const done = wuDone(), n = done.length;
    return `<p class="mute" style="margin:0 0 12px">Five minutes, like the start of a lesson in Zema bet: breath, ear, then song. Go in order or tap any step.${n ? ` <b>${Math.min(n, WU.length)} of ${WU.length} done today.</b>` : ""}</p>
      ${WU.map((w, i) => `<button ${w.zmic ? 'data-zmic="1"' : `data-zt="${w.zt}"`} data-zwu="${i}" class="card zwu" style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;cursor:pointer;color:inherit;margin-bottom:10px;border:2px solid ${done.includes(i) ? "var(--green)" : "var(--line)"}"><span class="zwu-n" style="width:44px;height:44px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:800;font-size:${done.includes(i) ? 20 : 18}px;background:${done.includes(i) ? "var(--green)" : "var(--bg)"};color:${done.includes(i) ? "#fff" : "var(--ink)"}">${done.includes(i) ? "✓" : i + 1}</span><span style="flex:1"><b style="font-size:17px">${w.ic} ${esc(w.t)}</b>${w.min ? ` <span class="note">· ${w.min}</span>` : ""}<br><span class="note zwu-why">${esc(w.why)}</span></span><span aria-hidden="true" style="color:var(--mute);font-size:22px">›</span></button>`).join("")}`;
  }
  // shown on top of a tool opened from the warm-up, so the routine flows step to step
  function wuBanner() {
    if (z.wu == null || !WU[z.wu] || WU[z.wu].zt !== z.sub) return "";
    const nx = WU[z.wu + 1];
    return `<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:2px solid var(--gold);padding:10px 14px"><span style="flex:1;min-width:160px"><b>Warm-up step ${z.wu + 1} of ${WU.length}</b><br><span class="note">${esc(WU[z.wu].why)}</span></span>${nx ? `<button class="btn" ${nx.zmic ? 'data-zmic="1"' : `data-zt="${nx.zt}"`} data-zwu="${z.wu + 1}">Next: ${esc(nx.t)} ›</button>` : ""}</div>`;
  }
  function homeTiles() {
    const T = [['data-zjump="zStart"', "🎤", "Sing a chant", "Hear a line, sing it back"], ['data-zt="warm"', "🌅", "Warm up", "5 minutes, step by step"], ['data-zt="rhythm"', "🥁", "Kebero", "Drum and tap the beat"], ['data-zt="learn"', "📖", "How zema works", "Modes, milikit, aquaquam"]];
    return `<p class="zphone-hide" style="margin:0 0 8px;font-size:17px">Selam! What would you like to do?</p><div class="zphone-hide" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-bottom:14px">${T.map(([a, ic, t, s]) => `<button ${a} class="card" style="margin:0;padding:12px;text-align:left;cursor:pointer;color:inherit;min-height:84px"><span aria-hidden="true" style="font-size:26px;display:block">${ic}</span><b style="font-size:16px">${esc(t)}</b><br><span class="note">${esc(s)}</span></button>`).join("")}</div>`;
  }
  // featured first (v136): the church's Mahlete Tsige Aquaquam, browse, listen, test yourself
  const tsigeCard = () => `<button data-zt="tsige" class="card" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;cursor:pointer;color:inherit;border:2px solid var(--gold);margin-bottom:14px"><span aria-hidden="true" style="font-size:30px">🌼</span><span style="flex:1"><b style="font-size:17px">Mahlete Tsige Aquaquam</b> <span class="gz" style="color:var(--gold-ink)">ማኅሌተ ጽጌ</span><br><span class="note">Seven years of the church's recordings, week by week. Listen, test yourself, sing back.</span></span><span aria-hidden="true" style="color:var(--mute);font-size:22px">›</span></button>`;
  function priestMore() {
    const row = (a, ic, t, sub) => `<button ${a} style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">${ic}</span><span style="flex:1"><b>${esc(t)}</b><br><span class="note">${esc(sub)}</span></span><span aria-hidden="true">›</span></button>`;
    return `<div class="card"><h3 style="margin:0 0 4px">More with your priest</h3>${row('data-zt="priest"', "🎚", "Lines your priest recorded", "Your parish group's shared recordings")}${row('data-zt="refs"', "💾", "Recordings saved on this phone", "Lines a cantor sang for you, to practise against")}${row('data-aitrain="1"', "🤖", "Teach the AI", "Help the app learn to score like a priest (only with consent)")}</div>`;
  }
  function vPractice(only) {
    if (!L2.ready && !L2.failed) libInit();
    let list = chants();
    if (!Q.sel && !Q.newMode && list.length) { Q.sel = list[0].id; qSave(); }
    const c = current(); if (c && c.shared && L2.line !== c.lineId) setTimeout(() => openLine(c.lineId), 0);
    const ref = refOf(c), hasPriest = !!ref, loadingRef = c && c.shared && !ref;
    if (ref && ref.rec) prefetchPriest(ref);
    const picker = list.length ? `<div style="display:flex;gap:8px;align-items:center;margin-bottom:14px"><select id="q_sel" aria-label="Chant" style="flex:1;min-width:0;font-size:16px;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)"><option value="">＋ New chant</option>${list.map(x => `<option value="${esc(x.id)}" ${x.id === Q.sel ? "selected" : ""}>${esc(x.title)}${x.by ? " · " + esc(x.by) : ""}</option>`).join("")}</select></div>` : "";
    const where = shared() ? "Saved to your parish group, so it can be practised on any phone." : `Saved on this phone. <button data-account="1" style="background:none;border:0;padding:0;color:var(--red);font-weight:700;cursor:pointer;text-decoration:underline">Sign in</button> to share with other phones.`;
    const step1 = `<div class="card qcard">${stepHead(1, "Priest records", hasPriest, !hasPriest)}
      ${hasPriest && Q.rec !== "priest" ? `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><button class="btn" data-q="playpriest">${playing("priest") ? "■ Stop" : "▶ Listen to the priest"}</button><span class="note">${ref.dur ? ref.dur.toFixed(0) + " s" : ""}</span></div>
        <label style="display:block;margin-top:12px" class="note">Name of this chant<input id="q_name" value="${esc(Q.nameDraft != null ? Q.nameDraft : c.title)}" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label>
        <button data-qrec="priest" style="background:none;border:0;padding:0;margin-top:10px;color:var(--mute);text-decoration:underline;cursor:pointer;font-size:14px" ${Q.rec || Q.busy ? "disabled" : ""}>Record the priest again</button>`
      : loadingRef ? `<p class="mute">Loading the priest's recording…</p>` : `<p class="mute" style="margin:0 0 14px">Priest: tap the button, sing one line or one short chant, then tap Stop.</p>${bigButton("priest", "Priest: record", "#b8102a", true)}<p class="note" style="margin:10px 0 0;text-align:center">${where}</p>`}</div>`;
    const step2 = `<div class="card qcard" style="${hasPriest ? "" : "opacity:.55"}">${stepHead(2, "You sing it back", !!Q.res, hasPriest && !Q.res)}
      ${!hasPriest ? `<p class="mute" style="margin:0">Unlocks once the priest has recorded.</p>` : `<p class="mute" style="margin:0 0 14px">${Q.res && Q.rec !== "student" ? "Your match is below. Record again as often as you like." : "Listen to the priest first. Then tap the button and sing the same line. You can sing in your own key."}</p>${bigButton("student", Q.res ? "Student: record again" : "Student: record", "#0b5e40", true)}`}</div>`;
    const step3 = Q.res && c ? `<div class="card qcard">${stepHead(3, "Your match", true, false)}${vResult(c)}</div>` : hasPriest ? `<div class="card qcard" style="opacity:.55">${stepHead(3, "Your match", false, false)}<p class="mute" style="margin:0">Appears after you sing.</p></div>` : "";
    const status = (z.micBlocked ? micHelp() : "") + (Q.busy ? `<div class="card" style="display:flex;gap:10px;align-items:center"><span class="qspin"></span>${esc(Q.busy)}</div>` : "") + (Q.msg ? `<div class="card" style="background:var(--bad)">${esc(Q.msg)}</div>` : "");
    hookFeedback();
    const S = window.SOCIAL, priest = S && S.isPriest(), tc = S ? S.teachCount() : 0;
    const teachCard = `<button class="card qcard" data-goteach="1" style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;cursor:pointer;color:inherit;border:2px solid var(--green);margin-bottom:14px"><span style="width:52px;height:52px;border-radius:16px;background:var(--green);color:#fff;display:grid;place-items:center;font-size:24px;flex:none">${priest ? "✣" : "♪"}</span><span style="flex:1"><b style="font-size:18px">${priest ? "Priest dashboard" : "Learn with a priest"}</b><br><span class="note">${priest ? "Students, requests, classes, lessons and feedback" : "Find a priest, get lessons and voice feedback"}</span></span><span class="tcount" ${tc ? "" : "hidden"} style="background:var(--red);color:#fff;border-radius:99px;padding:2px 9px;font-weight:800">${tc}</span><span style="color:var(--mute);font-size:22px">›</span></button>`;
    const knownCard = `<button class="card qcard" data-zt="known" style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;cursor:pointer;color:inherit;border:2px solid var(--gold);margin-bottom:14px"><span style="width:52px;height:52px;border-radius:16px;background:var(--gold);color:#fff;display:grid;place-items:center;font-size:24px;flex:none">♫</span><span style="flex:1"><b style="font-size:18px">Known zemas</b><br><span class="note">Practise against 42,000+ recordings: Misbak, Kidan, Aquaquam, Deggwa, Wereb, Kidase, Meeraf and more</span></span><span style="color:var(--mute);font-size:22px">›</span></button>`;
    const isMez = x => !!(x.re && x.re.cat === "mezmur"), hist = window.SING && SING.summary ? SING.summary(x => !isMez(x)) : null, mHist = window.SING && SING.summary ? SING.summary(isMez) : null, singList = window.SOCIAL && SOCIAL.singLessons ? SOCIAL.singLessons() : [], first = singList.find(x => x.timed);
    const row = (attr, icon, t, sub) => `<button ${attr} style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span aria-hidden="true" style="font-size:20px">${icon}</span><span style="flex:1"><b>${esc(t)}</b>${sub ? `<br><span class="note">${esc(sub)}</span>` : ""}</span><span aria-hidden="true">›</span></button>`;
    const singCard = `<div id="zStart" class="card" style="border:2px solid var(--red);margin-bottom:14px;text-align:center;scroll-margin-top:12px">
      <h2 style="margin:4px 0 2px">Hear it. Sing it back.</h2><p class="note" style="margin:0 0 ${hist ? 8 : 14}px">Line by line, with a score for each line and at the end.</p>
      ${hist ? `<p style="margin:0 0 12px;font-size:15px">${hist.streak > 1 ? `🔥 <b>${hist.streak} days in a row</b> · ` : hist.today ? "✓ Practised today · " : ""}Last score <b>${hist.last.s}%</b> <span class="note">(${esc(hist.last.t)})</span></p>${spark(hist)}` : ""}
      <button data-zstart="${first ? "lesson:" + esc(first.id) : "today"}" style="width:100%;min-height:84px;border:0;border-radius:20px;background:var(--red);color:light-dark(#fff,#2a0006);font:inherit;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.15)"><span style="display:block;font-size:24px;font-weight:800">▶ Start</span><span style="display:block;font-size:14px">${first ? esc(first.title) + " · " + esc(first.who) : "Today's Misbak"}</span></button>
      ${zStartMsg ? `<p class="note" role="alert" style="color:var(--red);margin:8px 0 0">${esc(zStartMsg)}</p>` : ""}
      <button class="btn ghost" data-zmic="1" style="min-height:40px;margin-top:10px">🎤 Mic check</button>
      <details style="margin-top:12px;text-align:left"><summary class="note" style="cursor:pointer;text-align:center">Choose something else</summary>
        ${singList.filter(x => x !== first).map(x => row(`data-zsing="${esc(x.id)}"`, "🎤", x.title, x.who + (x.timed ? "" : " · timing approximate"))).join("")}
        ${first ? row('data-zstart="today"', "♫", "Today's Misbak", "From ethiopianorthodox.org") : ""}
        ${row('data-zt="known"', "☰", "All chants", "Deggwa, Wereb, Aquaquam, Kidase, Misbak, Kidan and more · 📅 this month's chants")}
        ${!singList.length ? `<p class="note" style="margin:8px 0 0">${window.SOCIAL && SOCIAL.ready && SOCIAL.ready() ? "Lessons from your priest appear here once they time the words." : "Sign in and join your priest's class to sing their lessons too."}</p>` : ""}</details></div>`;
    zWeak = (window.SING && SING.weakLines ? SING.weakLines(30) : []).filter(w => (w.re && w.re.cat === "mezmur") === (zMode === "mezmur")).slice(0, 3);
    const weakCard = zWeak.length ? `<div class="card" style="margin-bottom:14px"><h3 style="margin:0 0 2px">Lines to work on</h3><p class="note" style="margin:0 0 4px">Your lowest recent scores. Tap one to practise just that line.</p>
      ${zWeak.map((w, k) => `<button data-zweak="${k}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:52px"><span style="font-weight:800;min-width:44px;color:${w.v >= 50 ? "var(--gold-ink)" : "var(--red)"}">${w.v}%</span><span style="flex:1;min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(w.title || "Chant")} · line ${w.i + 1}</b>${w.txt ? `<span class="gz note" lang="gez" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(w.txt)}</span>` : ""}</span><span aria-hidden="true">›</span></button>`).join("")}</div>` : "";
    const tabs = `<div role="tablist" aria-label="Zema or Mezmur" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:16px;background:var(--line);margin-bottom:14px">${[["zema", "ዜማ", "Zema"], ["mezmur", "መዝሙር", "Mezmur"]].map(([k, g, en]) => `<button role="tab" aria-selected="${zMode === k}" data-zmode="${k}" style="min-height:48px;border:0;border-radius:12px;font:inherit;font-weight:800;cursor:pointer;background:${zMode === k ? "var(--card)" : "transparent"};color:${zMode === k ? (k === "mezmur" ? "var(--gold-ink)" : "var(--red)") : "var(--ink)"};box-shadow:${zMode === k ? "0 1px 4px rgba(0,0,0,.15)" : "none"}"><span class="gz">${g}</span> ${en}</button>`).join("")}</div>`;
    const h1 = document.querySelector("#zemaHead"); if (h1) h1.innerHTML = zMode === "mezmur" ? 'Mezmur <span class="gz" style="color:var(--gold-ink)">መዝሙር</span>' : 'Zema <span class="gz" style="color:var(--red)">ዜማ</span>';
    // v133: the priest's record-and-compare steps moved to "My priest"; home is: what to do, start, find, continue
    if (only === "priest") return teachCard + `<h3 id="zPriest" style="margin:6px 0 10px;scroll-margin-top:12px">Record with your priest on this phone</h3><p class="mute" style="margin:0 0 12px">Your priest sings a line here, you sing it back, and the app shows where your melody went higher or lower than theirs.</p>` + picker + status + vInbox() + step1 + step2 + step3 + vMyFeedback(c) + vLocalFeedback(c) + priestMore();
    if (zMode === "mezmur") { setTimeout(zSearchDraw, 0); return tabs + layout("mezmur", webCard() + (window.MEZADD ? MEZADD.card() : "")); }  // only mezmurs that can be sung back and scored (v103)
    // v104: the main section is the zema list with words (like Mezmur); every practice tool is in the side bar
    setTimeout(zSearchDraw, 0); return tabs + layout("zema", homeTiles() + singCard + tsigeCard() + zSearchCard() + zemaSingCard() + weakCard + todayCard(row) + savedCard(row) + (window.COACH ? COACH.card() : "") + (window.OFFL ? OFFL.card() : ""), "practice");
  }
  // Ge'ez mezmurs with words, sound and a score (Mahlete Tsige texts matched to ethiopianorthodox.org recordings)
  function gezCard(row) {
    if (!zGez && !zGezLoad && window.ZKNOWN && ZKNOWN.gezMezmur) { zGezLoad = true; ZKNOWN.gezMezmur().then(d => { zGez = d; draw(); }).catch(() => { zGezLoad = false; }); }
    const n = zGez ? zGez.length : 0;
    return `<div class="card" style="border:2px solid var(--gold);margin-bottom:14px"><h2 style="margin:4px 0 2px">Words, sound and a score</h2>
      <p class="note" style="margin:0 0 6px">Ge'ez mezmurs of the Tsige season${n ? ` (${n})` : ""}. Tap one: hear each line with its words on screen, say it back, get a score out of 100 and see where you went off.</p>
      ${zGez ? zGez.slice(0, 6).map((v, k) => row(`data-zgez="${k}"`, "🎤", v.title, v.group + (v.style ? " · " + v.style : ""))).join("") + (n > 6 ? `<details><summary class="note" style="cursor:pointer;padding:10px 0;text-align:center">More (${n - 6})</summary>${zGez.slice(6).map((v, k) => row(`data-zgez="${k + 6}"`, "🎤", v.title, v.group + (v.style ? " · " + v.style : ""))).join("")}</details>` : "") : `<p class="note">${zGezLoad ? "Loading…" : "Couldn't load the list. Check your connection."}</p>`}
      <p class="note" style="margin:10px 0 0">Recordings: ethiopianorthodox.org (Aquaquam, Tsige season). Words: Mahlete Tsige on awdemehret.org, found automatically from each title's opening words, so the line timing is approximate. Check with your priest.</p></div>`;
  }
  // your last sessions' scores as small bars (oldest left), so progress is visible at a glance
  function spark(h) {
    const v = (h && h.recent) || []; if (v.length < 2) return "";
    const bars = v.map((x, k) => `<rect x="${k * 14 + 2}" y="${40 - Math.max(2, x * 0.38)}" width="10" height="${Math.max(2, x * 0.38)}" rx="2" fill="${x >= 70 ? "var(--green)" : x >= 50 ? "var(--gold)" : "var(--red)"}"${k === v.length - 1 ? "" : ' opacity=".7"'}><title>${x}%</title></rect>`).join("");
    return `<figure style="margin:-6px 0 12px"><svg role="img" aria-label="Your last ${v.length} scores: ${v.join(", ")}" viewBox="0 0 ${v.length * 14 + 2} 40" style="height:40px;max-width:100%">${bars}</svg><figcaption class="note" style="font-size:12px">Your last ${v.length} sessions${v.length >= 4 ? ` · average ${Math.round(v.slice(-3).reduce((a, b) => a + b, 0) / 3)}% lately vs ${Math.round(v.slice(0, 3).reduce((a, b) => a + b, 0) / 3)}% at first` : ""}</figcaption></figure>`;
  }
  function mezCard(row, hist) {
    if (!zMez && !zMezLoad && window.ZKNOWN && ZKNOWN.mezmur) { zMezLoad = true; ZKNOWN.mezmur().then(d => { zMez = d; zMezLoad = false; draw(); }).catch(err => { zMezLoad = false; zStartMsg = "Couldn't load the mezmur list (" + ((err && err.message) || "no connection") + ")."; draw(); }); }
    const d = zMez, p = d && d.pick;
    return `<div class="card" style="border:2px solid var(--gold);margin-bottom:14px;text-align:center">
      <h2 style="margin:4px 0 2px">Hear the mezmur. Sing it back.</h2><p class="note" style="margin:0 0 ${hist ? 8 : 14}px">Line by line, with a score out of 100 for each line and at the end.</p>
      ${hist ? `<p style="margin:0 0 12px;font-size:15px">${hist.streak > 1 ? `🔥 <b>${hist.streak} days in a row</b> · ` : hist.today ? "✓ Practised today · " : ""}Last score <b>${hist.last.s}%</b> <span class="note">(${esc(hist.last.t)})</span></p>${spark(hist)}` : ""}
      <button data-zmez="pick" ${d ? "" : "disabled"} style="width:100%;min-height:84px;border:0;border-radius:20px;background:var(--gold);color:#241700;font:inherit;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.15)"><span style="display:block;font-size:24px;font-weight:800">▶ Start</span><span style="display:block;font-size:14px">${d ? "Today: " + esc(d.title) : "Loading the mezmur list…"}</span></button>
      ${p && p.why ? `<p class="note" style="margin:8px 0 0">From the album for ${esc(p.why)}: ${esc(d.album)}</p>` : d ? `<p class="note" style="margin:8px 0 0">A different mezmur each day, from all the albums.</p>` : ""}
      ${zStartMsg ? `<p class="note" role="alert" style="color:var(--red);margin:8px 0 0">${esc(zStartMsg)}</p>` : ""}
      <button class="btn ghost" data-zmic="1" style="min-height:40px;margin-top:10px">🎤 Mic check</button>
      ${d ? `<details style="margin-top:12px;text-align:left"><summary class="note" style="cursor:pointer;text-align:center">Choose another mezmur (${d.groups.reduce((a, g) => a + g.songs.length, 0)})</summary>
        ${d.groups.map((g, gi) => `<h4 style="margin:14px 0 2px">${esc(g.name)}</h4>` + g.songs.map((t, ii) => row(`data-zmez="${gi}:${ii}"`, "🎵", t, "")).join("")).join("")}
        <p class="note" style="margin:12px 0 0">Recordings: Mezmure Tewahedo series on ethiopianorthodox.org, streamed from their site. Titles as written there (Latin letters); where a title and its file name differ, both are shown. No words yet; lines are shown as ♪ Line 1, 2, ….</p></details>` : ""}</div>`;
  }
  function qClick(t) {
    const d = t.dataset;
    if (d.qrec) { if (d.qrec === "student") { Q.res = null; } qRecord(d.qrec); return true; }
    if (d.q === "playpriest") { playPriest(); return true; }
    if (d.q === "playme") { playFile(Q.attBlob); return true; }
    if (d.q === "send" && Q.res && Q.attFile && CA()) { const r = Q.res, w = r.words, c = current(); Q.sending = true; draw();
      CA().submit({title:(c && c.title) || "Practice", file:Q.attFile, chantId:c ? c.id : "", auto:{overall:r.match, melody:r.score, rhythm:r.rhythm, orn:r.orn, key:r.key, words:w && !w.err ? (w.ratio > 0.88 ? "different words" : w.spans.length ? w.spans.length + " place(s) differ" : "all matched") : ""}})
        .then(() => { Q.sending = false; Q.sentFor = r; toastZ("Sent to the priest"); draw(); }).catch(e => { Q.sending = false; Q.msg = "Could not send: " + ((e && (e.message || e.code)) || "error"); draw(); });
      return true; }
    if (d.q === "send" && Q.res && Q.attFile && window.__geezSendForReview) { const r = Q.res, w = r.words, c = current(); window.__geezSendForReview({title:(c && c.title) || "Practice", file:Q.attFile, auto:{overall:r.match, melody:r.score, rhythm:r.rhythm, orn:r.orn, key:r.key, words:w && !w.err ? (w.ratio > 0.88 ? "different words" : w.spans.length ? w.spans.length + " place(s) differ" : "all matched") : ""}}); return true; }
    return false;
  }
  function qChange(t, e) {
    if (t.id === "fb_text") { F.text = t.value; return true; }
    if (t.id === "q_sel" && e.type === "change") { select(t.value || null); return true; }
    if (t.id === "q_name") { Q.nameDraft = t.value; if (e.type === "change") renameCurrent(t.value); return true; }
    if (e.type === "change" && t.dataset && t.dataset.qfile && t.files[0]) { const f = t.files[0]; if (t.dataset.qfile === "priest") savePriest(f); else scoreStudent(f); return true; }
    return false;
  }
  async function renameCurrent(v) {
    const c = current(), title = String(v || "").trim().slice(0, 120); if (!c || !title) return;
    try { if (c.shared) await L2.db.doc("lines/" + c.lineId).update({title}); else { const r = c.ref; r.name = title; await dbPut(r); z.refs = (await dbAll()).sort((a, b) => b.created - a.created); } } catch(e) {}
    Q.nameDraft = null;
  }

  // ---------- Priest feedback by voice ----------
  const F = {open:null, text:"", file:null, busy:"", sending:false, localRec:false};
  const CA = () => (window.CHAT && CHAT.api && CHAT.api.ready()) ? CHAT.api : null;
  const RECR = () => window.CHAT && CHAT.api ? CHAT.api.recorder : null;
  let fbHooked = false;
  function hookFeedback() { if (fbHooked || !window.CHAT || !CHAT.api) return; fbHooked = true; CHAT.api.onChange(() => { if (z.sub === "practice") pDraw(); }); }
  const tm = t => window.CHAT ? CHAT.api.mmss(t) : t.toFixed(0) + " s";
  function recBtn(kind, label) { // kind: "sub:<id>" or "local"
    const R = RECR(), on = R && R.on() && F.recFor === kind;
    if (on) return `<button class="qbig rec" style="--qc:#b8102a;min-height:96px" data-fbrec="${esc(kind)}"><span style="font-size:18px">■ Stop · <span id="fbtime">0:00</span></span></button>`;
    return `<button class="qbig" style="--qc:#b8102a;min-height:96px" data-fbrec="${esc(kind)}" ${R && R.on() ? "disabled" : ""}>${MIC}<span style="font-size:18px">${label}</span></button>`;
  }
  function vInbox() {
    const A = CA(); if (!A || !A.isTeacher()) return "";
    const list = A.inbox(), waiting = list.filter(s => !s.reviews.length);
    setTimeout(() => list.slice(0, 8).forEach(s => A.warm("subs", s.from, s.id, s.mime)), 0);
    if (!list.length) return "";
    const item = s => {
      const open = F.open === s.id, a = s.auto;
      return `<div style="border-top:1px solid var(--line);padding:12px 0">
        <button data-fbopen="${esc(s.id)}" style="all:unset;cursor:pointer;display:flex;gap:10px;align-items:center;width:100%"><span style="width:10px;height:10px;border-radius:50%;flex:none;background:${s.reviews.length ? "var(--line)" : "var(--red)"}"></span><span style="flex:1;min-width:0"><b>${esc(A.nameOf(s.from))}</b> · ${esc(s.title)}<br><span class="note">${A.when(s.t)}${a ? " · app match " + a.overall + "%" : ""}${s.reviews.length ? " · feedback sent ✓" : ""}</span></span><span style="color:var(--mute)">${open ? "▾" : "›"}</span></button>
        ${open ? `<div style="display:grid;gap:10px;margin-top:12px">
          <button class="btn" data-qplay="subs|${esc(s.from)}|${esc(s.id)}|${esc(s.mime || "")}">▶ Listen to ${esc(A.nameOf(s.from))}</button>
          ${s.note ? `<p style="margin:0" class="mute">“${esc(s.note)}”</p>` : ""}
          ${a ? `<p class="note" style="margin:0">App: tone ${a.melody} · rhythm ${a.rhythm} · ornaments ${a.orn} · pitch ${a.key}${a.words ? " · words: " + esc(a.words) : ""}</p>` : ""}
          ${s.reviews.map(fbItem).join("")}
          ${F.file && F.recFor === "sub:" + s.id ? `<div class="card" style="background:var(--ok);margin:0;padding:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="flex:1">✓ Your voice feedback${F.file.dur ? " · " + tm(F.file.dur) : ""}</b><button class="btn ghost" data-fbcheck="1" style="min-height:40px">▶ Check</button><button class="btn ghost" data-fbdrop="1" style="min-height:40px">Record again</button></div>` : recBtn("sub:" + s.id, "Record voice feedback")}
          <label class="note">Written note (optional)<textarea id="fb_text" rows="2" placeholder="e.g. Hold the last word longer" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px;font-family:Inter,'Abyssinica SIL',sans-serif">${esc(F.text)}</textarea></label>
          <button class="btn wide" data-fbsend="${esc(s.id)}" data-fbto="${esc(s.from)}" ${F.sending ? "disabled" : ""}>${F.sending ? "Sending…" : "Send feedback"}</button></div>` : ""}</div>`;
    };
    return `<div class="card qcard" style="border:2px solid ${waiting.length ? "var(--red)" : "var(--line)"}"><div style="display:flex;align-items:center;gap:10px"><h3 style="margin:0;flex:1">Waiting for your feedback</h3>${waiting.length ? `<span style="background:var(--red);color:#fff;border-radius:99px;padding:2px 10px;font-weight:800">${waiting.length}</span>` : ""}</div>
      <p class="note" style="margin:4px 0 0">Students' attempts sent to you. Listen, then record your correction.</p>${list.slice(0, 15).map(item).join("")}</div>`;
  }
  function fbItem(v) {
    const A = window.CHAT && CHAT.api, by = A ? A.nameOf(v.by) : "Priest";
    const voice = v.url || v.chunks ? `<button class="btn" data-qplay="revs|${esc(v.by)}|${esc(v.id)}|${esc(v.mime || "")}" style="min-height:44px">▶ Voice feedback${v.dur ? " · " + tm(v.dur) : ""}</button>` : "";
    return `<div style="border-left:3px solid var(--red);padding:6px 0 6px 12px;margin:6px 0"><div class="note"><b style="color:var(--ink)">${esc(by)}</b> · ${A ? A.when(v.t) : ""}</div>${voice ? `<div style="margin-top:6px">${voice}</div>` : ""}${v.text ? `<div style="white-space:pre-wrap;margin-top:6px">${esc(v.text)}</div>` : ""}</div>`;
  }
  function vMyFeedback(c) { // feedback the priest sent on my attempts at this chant
    const A = CA(); if (!A || !c) return "";
    const mine = A.mine().filter(s => s.chantId ? s.chantId === c.id : s.title === c.title);
    if (!mine.length) return "";
    const revs = mine.flatMap(s => s.reviews.map(v => Object.assign({sub:s}, v))).sort((a, b) => b.t - a.t), waiting = mine.filter(s => !s.reviews.length).length;
    setTimeout(() => { revs.slice(0, 6).forEach(v => { if (v.url || v.chunks) A.warm("revs", v.by, v.id, v.mime); }); if (revs.length) A.seeReviews(); }, 0);
    return `<div class="card qcard" style="border:2px solid ${revs.length ? "var(--green)" : "var(--line)"}">${stepHead("✉", "Feedback from the priest", revs.length > 0, false)}
      ${revs.length ? revs.slice(0, 6).map(fbItem).join("") : ""}${waiting ? `<p class="note" style="margin:6px 0 0">${waiting} attempt${waiting > 1 ? "s" : ""} sent, waiting for feedback.</p>` : ""}</div>`;
  }
  function vLocalFeedback(c) { // one phone, no account: priest records feedback right after the student
    if (!c || c.shared) return "";
    const fb = (c.ref.feedback || []).slice().sort((a, b) => b.t - a.t);
    if (!Q.res && !fb.length) return "";
    return `<div class="card qcard">${stepHead("✉", "Priest's feedback", fb.length > 0, false)}
      ${Q.res ? `<p class="mute" style="margin:0 0 12px">Priest: listen to the student, then record your correction.</p>${recBtn("local", "Priest: record feedback")}` : ""}
      ${fb.map(f => `<div style="border-left:3px solid var(--red);padding:6px 0 6px 12px;margin:10px 0"><div class="note">${new Date(f.t).toLocaleString([], {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"})}</div><button class="btn" data-fbplay="${f.t}" style="min-height:44px;margin-top:6px">${playing("fb" + f.t) ? "■ Stop" : "▶ Voice feedback" + (f.dur ? " · " + tm(f.dur) : "")}</button></div>`).join("")}</div>`;
  }
  function fbClick(t) {
    const d = t.dataset;
    if (d.fbopen) { F.open = F.open === d.fbopen ? null : d.fbopen; F.text = ""; if (!(RECR() && RECR().on())) { F.file = null; F.recFor = null; } draw(); return true; }
    if (d.qplay) { const [k, o, p, m] = d.qplay.split("|"); stopPlay(); CHAT.api.play(k, o, p, m, t); return true; }
    if (d.fbrec) {
      const R = RECR(); if (!R) return true;
      if (R.on()) { R.stop().then(async f => { if (!f) return; if (d.fbrec === "local") { const c = current(); if (c && !c.shared) { const r = c.ref; r.feedback = (r.feedback || []).concat([{t:Date.now(), blob:f, dur:f.dur || 0}]); await dbPut(r); z.refs = (await dbAll()).sort((a, b) => b.created - a.created); } F.recFor = null; } else { F.file = f; } draw(); }); return true; }
      stopPlay(); F.recFor = d.fbrec; F.file = null;
      R.start(s => { const el = document.getElementById("fbtime"); if (el) el.textContent = tm(s); }).then(draw).catch(e => { F.recFor = null; micFail(e); draw(); });
      return true;
    }
    if (d.fbcheck && F.file) { playSrc(urlFor(F.file), "fbcheck").catch(() => {}); return true; }
    if (d.fbdrop) { F.file = null; draw(); return true; }
    if (d.fbplay) { const c = current(), f = c && c.ref && (c.ref.feedback || []).find(x => String(x.t) === d.fbplay); if (playing("fb" + d.fbplay)) stopPlay(); else if (f) playBlob(f.blob, "fb" + f.t); return true; }
    if (d.fbsend) {
      const A = CA(); if (!A) return true;
      if (!F.file && !F.text.trim()) { Q.msg = "Record voice feedback or write a note first."; draw(); return true; }
      F.sending = true; draw();
      A.review(d.fbsend, d.fbto, {text:F.text, file:F.file && F.recFor === "sub:" + d.fbsend ? F.file : null}).then(() => { F.sending = false; F.file = null; F.text = ""; F.open = null; F.recFor = null; Q.msg = ""; toastZ("Feedback sent"); draw(); })
        .catch(e => { F.sending = false; Q.msg = "Could not send the feedback: " + ((e && (e.message || e.code)) || "error"); draw(); });
      return true;
    }
    return false;
  }
  function toastZ(text) { const el = document.createElement("div"); el.textContent = text; el.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 60px);z-index:60;background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:14px;font-weight:700;font-size:14px"; document.body.appendChild(el); setTimeout(() => el.remove(), 3000); }

  // ---------- ear quiz ----------
  function quizNext() { const q = z.quiz; q.base = 48 + Math.floor(Math.random() * 10); q.dir = Math.random() < .5 ? 1 : -1; q.ans = null; }
  function quizPlay() { const q = z.quiz; playNotes([{st:0, d:.7}, {st:q.dir * q.cents / 100, d:.7}], q.base); }

  // ---------- rhythm ----------
  // Tap the beat of real aquaquam recordings from ethiopianorthodox.org (streamed). Beat grids: data/zema/aq-beats.json,
  // made by scripts/aq-beats.py (onset envelope + dynamic-programming beat tracking, clear-pulse clips only).
  // Stage order and labels are the church site's own (ቁም → ጸናጽል → መረግድ → ጽፋት → አመላለስ in each set); a listener may
  // feel the beat at twice or half the tracked rate, so taps are scored against all three levels and the best one is used.
  const AQS = [{k:"tsenatsil", g:"ጸናጽል", n:"Tsenatsil", d:"with the sistrum"}, {k:"meregd", g:"መረግድ", n:"Meregd", d:"after tsenatsil in each set"}, {k:"tsifat", g:"ጽፋት", n:"Tsifat", d:"in the mezmur sets, after meregd"}, {k:"amelales", g:"አመላለስ", n:"Amelales", d:"closing form"}, {k:"wereb", g:"ወረብ", n:"Wereb", d:"short chant with staff and sistrum"}];
  let AQB = null;
  function aqBeats() { if (!AQB) { AQB = "…"; fetch("data/zema/aq-beats.json").then(r => r.json()).then(j => { AQB = j.clips || []; draw(); }).catch(() => { AQB = []; draw(); }); } return Array.isArray(AQB) ? AQB : null; }
  function rhythmStartUrl(url, beats) {
    const from = Math.max(0, beats[0] - 2), to = Math.min(beats[beats.length - 1] + 0.3, from + 32), grid = beats.filter(b => b >= from + 1.5 && b <= to - 0.2);
    DOCK.stop(); const run = z.rhythm.run = {grid, taps:[], from, to}; z.rhythm.res = null; z.rhythm.calMsg = ""; draw();
    playSrc(url, "aqtap", from, to, {onEnd:() => { if (z.rhythm.run === run) finishRhythm(); }}).catch(() => { z.rhythm.run = null; draw(); });
  }
  function rhythmStart() {
    const C = aqBeats(); if (!C) return; const st = AQS[z.rhythm.stage], L = C.filter(c => c.lab === st.k), c = L[z.rhythm.clip % Math.max(1, L.length)]; if (!c) return;
    const from = Math.max(0, c.beats[0] - 2), to = Math.min(c.beats[c.beats.length - 1] + 0.3, from + 32), grid = c.beats.filter(b => b >= from + 1.5 && b <= to - 0.2);
    const run = z.rhythm.run = {c, grid, taps:[], from, to};
    playSrc((ZCAT_BASE || "https://www.ethiopianorthodox.org/") + c.path, "aqtap", from, to, {onEnd:() => { if (z.rhythm.run === run) finishRhythm(); }}).catch(() => { z.rhythm.run = null; draw(); });
  }
  let ZCAT_BASE = "https://www.ethiopianorthodox.org/";
  function tapLag() { try { const v = parseFloat(localStorage.getItem("geez-taplag")); return isFinite(v) ? v : 0; } catch(e) { return 0; } }
  // Tap-delay check: 10 clicks through the same audio path as the recordings (an <audio> element); the median offset of the taps is the phone's
  // audio + touch delay, subtracted from later taps. Clicks 1-2 are warm-up.
  function calStart() {
    if (z.rhythm.run || z.rhythm.cal) return; stopPlay(); const sr = 24000, lead = 1, per = 0.6, n = 10, len = Math.ceil((lead + per * n + 0.6) * sr), pcm = new Int16Array(len), clicks = [];
    for (let k = 0; k < n; k++) { const t0 = lead + k * per, i0 = Math.round(t0 * sr); clicks.push(t0); for (let i = 0; i < 0.03 * sr; i++) pcm[i0 + i] = Math.round(26000 * Math.exp(-i / (0.006 * sr)) * Math.sin(2 * Math.PI * (k < 2 ? 1000 : 1500) * i / sr)); }
    const head = new ArrayBuffer(44), v = new DataView(head), w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + len * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, len * 2, true);
    const url = URL.createObjectURL(new Blob([head, pcm.buffer], {type:"audio/wav"})), el = new Audio(url), cal = z.rhythm.cal = {el, clicks, taps:[], url};
    el.onended = () => calEnd(cal); el.play().then(draw, () => { z.rhythm.cal = null; URL.revokeObjectURL(url); z.rhythm.calMsg = "Couldn't play the clicks. Turn off silent mode and try again."; draw(); });
  }
  function calEnd(cal) {
    if (z.rhythm.cal !== cal) return; z.rhythm.cal = null; try { cal.el.pause(); } catch(e) {} URL.revokeObjectURL(cal.url);
    const offs = []; cal.clicks.slice(2).forEach(c => { let bd = 1e9; cal.taps.forEach(t => { if (Math.abs(t - c) < Math.abs(bd)) bd = t - c; }); if (Math.abs(bd) <= 0.3) offs.push(bd); });
    if (offs.length < 5) z.rhythm.calMsg = `Only ${offs.length} of 8 clicks had a tap near them. Tap on every click and try again.`;
    else { offs.sort((a, b) => a - b); const med = offs[offs.length >> 1], lag = Math.max(-0.05, Math.min(0.4, med)), sd = Math.sqrt(offs.reduce((a, b) => a + (b - med) ** 2, 0) / offs.length);
      try { localStorage.setItem("geez-taplag", lag.toFixed(3)); } catch(e) {}
      z.rhythm.calMsg = sd > 0.08 ? `Saved ${Math.round(lag * 1000)} ms, but your taps were uneven (±${Math.round(sd * 1000)} ms). Measure again for a better value.` : `Saved: your phone and fingers add ${Math.round(lag * 1000)} ms. Taps are corrected by that from now on.`; }
    draw();
  }
  function tap(side) { side = side || "big"; kHit(side); const b = root && root.querySelector(`[data-keb="${side}"]`), cal = z.rhythm.cal; if (b) { b.style.transform = "scale(.93)"; setTimeout(() => b.style.transform = "", 90); }
    if (cal) { cal.taps.push(cal.el.currentTime); return; }
    const r = z.rhythm.run; if (!r || !curEl || curKey !== "aqtap") return; r.taps.push(curEl.currentTime - tapLag()); }
  function scoreGrid(G, taps) {
    if (G.length < 2) return null; const per = (G[G.length - 1] - G[0]) / (G.length - 1), tol = Math.min(0.18, per * 0.3), used = new Set(), offs = [];
    taps.forEach(t => { let bi = -1, bd = 1e9; G.forEach((g, i) => { const d = Math.abs(t - g); if (d < bd && !used.has(i)) { bd = d; bi = i; } }); if (bi >= 0 && bd <= tol) { used.add(bi); offs.push((t - G[bi]) * 1000); } });
    const f = 2 * offs.length / (taps.length + G.length), mean = offs.length ? offs.reduce((a, b) => a + b, 0) / offs.length : 0, sd = offs.length ? Math.sqrt(offs.reduce((a, b) => a + (b - mean) ** 2, 0) / offs.length) : 0;
    return {f, hits:offs.length, of:G.length, mean:Math.round(mean), sd:Math.round(sd), bpm:Math.round(60 / per)};
  }
  function finishRhythm() {
    const r = z.rhythm.run; if (!r) return; z.rhythm.run = null; stopPlay();
    const G = r.grid, mids = G.slice(1).map((g, i) => (g + G[i]) / 2), dbl = G.concat(mids).sort((a, b) => a - b);
    const lv = [["on the beat", scoreGrid(G, r.taps)], ["twice per beat", scoreGrid(dbl, r.taps)], ["every other beat", scoreGrid(G.filter((_, i) => i % 2 === 0), r.taps)], ["every other beat", scoreGrid(G.filter((_, i) => i % 2 === 1), r.taps)], ["between the beats (off-beat)", scoreGrid(mids, r.taps)]].filter(x => x[1]);
    const best = lv.sort((a, b) => b[1].f - a[1].f)[0];
    z.rhythm.res = r.taps.length < 4 || !best ? {none:true} : Object.assign({level:best[0], taps:r.taps.length}, best[1]);
    draw();
  }

  // ---------- views ----------
  function vPitchLab() {
    const voice = `<div class="seg">${[["low","Low voice"],["mid","Middle"],["high","High voice"]].map(v => `<button data-zv="${v[0]}" aria-pressed="${z.voice===v[0]}">${v[1]}</button>`).join("")}</div>`;
    return `<p class="mute">Warm-up patterns for your voice. These are <b>not</b> zema melodies; use them to train accuracy, then practise real chant against your teacher's recordings.</p>${voice}` +
      EX.map(ex => `<div class="card"><h3>${ex.name}</h3><p class="mute" style="margin-bottom:10px">${ex.desc}</p>${attemptControls("ex:" + ex.id)}</div>`).join("");
  }
  function attemptControls(key) {
    const busy = z.busy === key;
    return `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-z="listen" data-k="${key}">▶ Listen</button>` +
      (hasMic() ? `<button class="btn red" data-z="${busy ? "stop" : "rec"}" data-k="${key}">${busy ? "■ Stop" : "● Sing now"}</button>` : "") +
      `<label class="btn ${hasMic() ? "ghost" : "red"}" style="cursor:pointer">⇪ Upload my recording<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-zfile="${key}"></label></div>` +
      (busy ? `<div id="livebox" style="margin-top:10px"><div class="note" id="livenote">Listening…</div><svg id="livesvg" viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:110px;background:var(--bg);border-radius:12px"><polyline id="livepl" fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg></div>` : "") +
      (z.busy === "analysing:" + key ? `<p class="note" style="margin-top:8px">Analysing pitch…</p>` : "") +
      (z.res && z.res.key === key ? resultBox() : "");
  }
  function resultBox() {
    const r = z.res;
    if (r.err) return `<div class="card" style="background:var(--bad);margin:12px 0 0">${esc(r.err)}</div>`;
    if (z.guess == null) return `<div class="card" style="margin:12px 0 0;background:var(--bg);border:2px solid var(--gold)"><b>Question your pitch first.</b><p class="mute">${r.absolute ? "Compared to the reference note, were you…" : "At the end of the line, compared to the reference's shape, did you finish…"}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-zg="1">${r.absolute ? "Too high" : "Higher"}</button><button class="btn ghost" data-zg="0">On pitch</button><button class="btn ghost" data-zg="-1">${r.absolute ? "Too low" : "Lower"}</button></div></div>`;
    const actual = r.absolute ? r.mean : r.end, act = Math.abs(actual) < (r.absolute ? 0.2 : 0.5) ? 0 : Math.sign(actual), right = act === z.guess;
    const lbl = v => v === 0 ? "on pitch" : v > 0 ? "high" : "low";
    return `<div style="margin-top:12px"><div style="display:flex;gap:14px;align-items:center;margin-bottom:8px"><div style="font-size:40px;font-weight:800;color:${r.score >= 80 ? "var(--green)" : r.score >= 55 ? "var(--gold)" : "var(--red)"}">${r.score}</div><div><b>${r.score >= 85 ? "Excellent" : r.score >= 70 ? "Good" : r.score >= 50 ? "Getting there" : "Keep practising"}</b><div class="note">Average distance from the line: ${r.mAbs.toFixed(2)} semitones</div></div></div>
      <div class="card" style="background:${right ? "var(--ok)" : "var(--bad)"};margin:0 0 10px;padding:12px"><b>Your judgement: ${right ? "correct" : "not quite"}.</b> You said ${lbl(z.guess)}; the measurement says ${lbl(act)}${act ? ` (${Math.abs(r.absolute ? Math.round(actual*100) + " cents" : actual.toFixed(1) + " semitones")})` : ""}. <span class="note">Self-check accuracy so far: ${z.calib.n ? Math.round(z.calib.ok / z.calib.n * 100) : 0}% of ${z.calib.n}</span></div>
      ${plot(r)}<ul style="padding-left:20px;margin:10px 0 0">${feedback(r, r.ex).map(t => `<li>${esc(t)}</li>`).join("")}</ul>${r.blob ? `<button class="btn ghost" data-z="playme" style="margin-top:10px">▶ Hear yourself</button>` : ""}</div>`;
  }
  function vRefs() {
    const f = z.form;
    return `<p class="mute">Record your mergeta, a cantor, or yourself after a lesson, and save it as a reference. Then practise against it. Saved on this device only.</p>
    <div class="card"><h3>Add a reference</h3>
      <div class="grid2" style="gap:10px;margin-bottom:10px"><label>Name<br><input id="zname" value="${esc(f.name)}" placeholder="e.g. Mahlet, Hidar Tsion, line 1" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"></label>
      <label>Type<br><select id="zkind" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"><option value="zema" ${f.kind==="zema"?"selected":""}>Zema</option><option value="aquaquam" ${f.kind==="aquaquam"?"selected":""}>Aquaquam</option></select></label>
      <label>Mode<br><select id="zmode" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${["ግዕዝ","ዕዝል","አራራይ","—"].map(m => `<option ${f.mode===m?"selected":""}>${m}</option>`).join("")}</select></label></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${hasMic() ? `<button class="btn red" data-z="${z.busy==="newref"?"stop":"recref"}">${z.busy==="newref"?"■ Stop":"● Record reference"}</button>` : ""}<label class="btn ${hasMic()?"ghost":"red"}" style="cursor:pointer">⇪ Upload reference audio<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" class="vh" data-zref="1"></label></div>
      ${z.busy === "newref" ? `<p class="note">Recording… up to 60 seconds.</p>` : ""}${z.busy === "saving" ? `<p class="note">Analysing and saving…</p>` : ""}</div>
    ${z.refs.length ? z.refs.map(r => `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><h3>${esc(r.name)}</h3><div class="note">${r.kind === "aquaquam" ? "Aquaquam" : "Zema"} · mode <span class="gz">${esc(r.mode)}</span> · ${r.contour.length ? (r.contour[r.contour.length-1][0]).toFixed(1) : 0} s</div></div><div style="display:flex;gap:6px">${r.blob ? `<button class="btn ghost" data-z="playref" data-id="${r.id}" style="min-height:40px">▶</button>` : ""}<button class="btn ghost" data-z="delref" data-id="${r.id}" style="min-height:40px;color:var(--red)">${z.pendingDel === r.id ? "Confirm delete" : "Delete"}</button></div></div><div style="margin-top:10px">${attemptControls("ref:" + r.id)}</div></div>`).join("") : `<div class="card"><b>No references yet.</b><p class="mute" style="margin:0">Ask your teacher to sing one line of a hymn slowly into your phone's Voice Memos app, then upload it here.</p></div>`}`;
  }
  function vQuiz() {
    const q = z.quiz;
    if (!q) return `<div class="card"><h3>Hear small pitch differences</h3><p class="mute">You hear two notes. Say whether the second is higher or lower. The gap shrinks when you are right and grows when you are wrong, until it finds your threshold. Zema ornaments move in small steps, so this matters.</p><button class="btn" data-z="qstart">Start 15 questions</button><p class="note" style="margin:8px 0 0">No sound on iPhone? Turn off silent mode and turn the volume up.</p></div>`;
    if (q.n >= 15) return `<div class="card"><h3>Your threshold: about ${Math.round(q.cents)} cents</h3><p class="mute">${q.cents <= 25 ? "Very fine pitch discrimination." : q.cents <= 60 ? "Good. Most trained singers hear 10–30 cents." : "Keep training: aim to hear a quarter of a semitone (25 cents)."} ${q.right} of 15 correct.</p><button class="btn" data-z="qstart">Try again</button></div>`;
    return `<div class="card"><div class="note">Question ${q.n + 1} of 15 · gap ${Math.round(q.cents)} cents</div><h3>Is the second note higher or lower?</h3><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn ghost" data-z="qplay">▶ Play</button><button class="btn" data-z="qans" data-v="1">Higher</button><button class="btn" data-z="qans" data-v="-1">Lower</button></div><p class="note" style="margin:8px 0 0">No sound on iPhone? Turn off silent mode and turn the volume up.</p>${q.msg ? `<p style="font-weight:700;color:${q.last ? "var(--green)" : "var(--red)"}">${q.msg}</p>` : ""}</div>`;
  }
  // Kebero: two heads. Default sound: a membrane model. Big side: base note 65 Hz (the deep hits measured in the church's aquaquam
  // recordings), small side 175 Hz; each rings at the overtones of a round skin (1, 1.59, 2.14, 2.30 x) with a short pitch drop as the
  // skin settles, plus a hand-slap noise. Not a sampled kebero: "Record your kebero" replaces each side with a real hit (kept on this phone).
  // Big side (v132), matched to the one church recording (of 179 mezmurs checked) whose big hits survive: stmaryeotc.org "ነይ ተመለሽ".
  // Its hits: ~59 Hz note, energy spread evenly 35-300 Hz, falling 12 dB by 500 Hz-1 kHz, and short (down 20 dB in ~0.1 s).
  // So: 58 Hz note kept quieter, a strong low-passed "thud" (the 100-300 Hz body phones can play), 0.4 s ring, no echo.
  const KMODES = [[1, 1], [1.59, 0.45], [2.14, 0.28], [2.30, 0.2], [2.65, 0.12]];
  let kSamp = {};  // side -> AudioBuffer made from the user's own recording
  function kLoadSamp(c) { ["small", "big"].forEach(side => { if (kSamp[side] && kSamp[side].sampleRate) return; try { const j = JSON.parse(localStorage.getItem("geez-keb-" + side) || "null"); if (!j) return;
    const bin = atob(j.d), n = bin.length >> 1, b = c.createBuffer(1, n, j.sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); d[i] = (v > 32767 ? v - 65536 : v) / 32768; } kSamp[side] = b; } catch(e) {} }); }
  // Output for the drum: a limiter so the louder big side does not distort on phone speakers.
  let kBus = null; const KDRIVE = 3.5, KSAT = 3, KSATOUT = 1.9, KTHUMP = 40, KTHUMPF = 250, KM = 0.25;
  function kOut(c) {
    if (kBus && kBus.c === c) return kBus;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = 0; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.25; lim.connect(c.destination);
    // Big side also goes through a soft clipper: it adds overtones of the 52 Hz note (104, 156, 260 Hz...), which phone speakers
    // can play, so the big hit stays loud and still reads as low on an iPhone (a phone speaker plays almost nothing at 52 Hz itself).
    const sat = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(KSAT * x) / Math.tanh(KSAT); }
    sat.curve = cv; sat.oversample = "4x"; const sg = c.createGain(); sg.gain.value = KSATOUT; sat.connect(sg); sg.connect(lim);
    return kBus = {c, lim, sat};
  }
  function kHit(side) {
    let c = ac && ac.state === "running" ? ac : audio(); if (!c) return; const t = c.currentTime + 0.003, big = side === "big";
    const bus = kOut(c), out = c.createGain(); out.gain.value = big ? KDRIVE : 2.4; if (big) { out.connect(bus.sat); } else out.connect(bus.lim);
    kLoadSamp(c); if (kSamp[side] && kSamp[side].sampleRate) { const s = c.createBufferSource(); s.buffer = kSamp[side]; s.connect(out); s.start(t); return; }
    const f0 = big ? 58 : 175, dur = big ? 0.4 : 0.3;
    KMODES.forEach(([r, amp], k) => { const o = c.createOscillator(), g = c.createGain(), d = dur / (1 + k * (big ? 0.9 : 0.6));
      o.frequency.setValueAtTime(f0 * r * 1.12, t); o.frequency.exponentialRampToValueAtTime(f0 * r, t + 0.04);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? (k > 1 ? amp * 0.5 : amp) * KM : amp, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); });
    const len = Math.round(c.sampleRate * (big ? 0.09 : 0.03)), nb = c.createBuffer(1, len, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, big ? 2 : 3);
    const n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain(); n.buffer = nb; f.type = big ? "lowpass" : "bandpass"; f.frequency.value = big ? KTHUMPF : 2200; f.Q.value = big ? 0.7 : 0.9;
    ng.gain.value = big ? KTHUMP : 0.6; n.connect(f); f.connect(ng); ng.connect(out); n.start(t);
  }
  // Record one hit of a real kebero for each side: 1.5 s from the mic, cut from the hit (first loud sample) for 0.7 s, saved as 16-bit.
  async function kRecord(side) {
    const st = z.rhythm; st.kmsg = ""; let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}}); } catch(e) { st.kmsg = "No microphone access. Allow the microphone for this site, then try again."; return draw(); }
    st.krec = side; draw();
    const mr = new MediaRecorder(stream), ch = []; mr.ondataavailable = e => e.data.size && ch.push(e.data);
    const done = new Promise(r => mr.onstop = r); mr.start(); await new Promise(r => setTimeout(r, 1600)); mr.stop(); await done; stream.getTracks().forEach(x => x.stop()); st.krec = null;
    try {
      const c = audio(), buf = await c.decodeAudioData(await new Blob(ch, {type:mr.mimeType}).arrayBuffer()), x = buf.getChannelData(0); let mx = 0; for (const v of x) mx = Math.max(mx, Math.abs(v));
      if (mx < 0.05) { st.kmsg = "Too quiet: hit the " + side + " side closer to the phone and try again."; return draw(); }
      let i0 = 0; while (i0 < x.length && Math.abs(x[i0]) < mx * 0.3) i0++; i0 = Math.max(0, i0 - Math.round(buf.sampleRate * 0.004));
      const n = Math.min(x.length - i0, Math.round(buf.sampleRate * 0.7)), g = 0.9 / mx; let bin = "";
      for (let i = 0; i < n; i++) { const fade = i > n - 400 ? (n - i) / 400 : 1, v = Math.max(-32767, Math.min(32767, Math.round(x[i0 + i] * g * fade * 32767))) & 0xffff; bin += String.fromCharCode(v & 255, v >> 8); }
      localStorage.setItem("geez-keb-" + side, JSON.stringify({sr:buf.sampleRate, d:btoa(bin)})); delete kSamp[side]; st.kmsg = "Saved the " + side + " side. Tap it to hear it."; kHit(side);
    } catch(e) { st.kmsg = "Couldn't save that recording (" + ((e && e.message) || "error") + ")."; }
    draw();
  }
  function kebero(counting, note) {
    const head = (side, px, gz, en) => `<button data-keb="${side}" aria-label="${en} side of the kebero" style="flex:none;width:${px};height:${px};border-radius:50%;border:7px solid #6b3f1d;background:radial-gradient(circle at 45% 40%,#f3e3c3,#d9bf8e 70%,#b99560);color:#4a2a10;font:inherit;font-weight:800;font-size:14px;line-height:1.2;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.25);touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:transform .06s"><span class="gz" style="font-size:17px">${gz}</span><br>${en}</button>`;
    return `<div style="margin:4px 0 14px"><div style="display:flex;align-items:center;justify-content:center;gap:0">${head("small", "clamp(84px,26vw,120px)", "ትንሹ", "Small")}
      <div aria-hidden="true" style="flex:none;width:clamp(28px,9vw,60px);height:clamp(78px,24vw,112px);margin:0 -4px;background:repeating-linear-gradient(60deg,#8a5a2b 0 8px,#f1e4c8 8px 10px),#8a5a2b;clip-path:polygon(0 12%,100% 0,100% 100%,0 88%)"></div>
      ${head("big", "clamp(108px,34vw,160px)", "ትልቁ", "Big")}</div>
      <p class="note" style="text-align:center;margin:8px 0 0">${counting ? "<b>Counting your hits.</b> Either side counts." : note || "Play it any time. Press ▶ Play and tap to play along with a recording and get a score."}${matchMedia("(pointer:fine)").matches ? " Keys: F small, J big, space big." : ""}</p>${kRecCard(counting)}</div>`;
  }
  function kRecCard(counting) {
    if (counting) return ""; const r = z.rhythm, has = side => { try { return !!localStorage.getItem("geez-keb-" + side); } catch(e) { return false; } };
    const own = has("small") || has("big");
    return `<details style="margin:10px 0 0"${r.krec || r.kmsg ? " open" : ""}><summary class="note" style="cursor:pointer;text-align:center;padding:6px 0">${own ? "Using your own kebero sound" + (has("small") && has("big") ? "" : " for one side") : "Sound: a drum model. Record your church's kebero for the real sound"}</summary>
      <p class="note" style="margin:6px 0">Hold the phone near the kebero. Tap a button, then hit that side once. The sound stays on this phone.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${["small", "big"].map(sd => `<button class="btn ghost" data-z="krec" data-v="${sd}" ${r.krec ? "disabled" : ""} style="min-height:44px">${r.krec === sd ? "🔴 Hit the " + sd + " side now…" : "🎤 Record " + (sd === "small" ? "ትንሹ small" : "ትልቁ big") + " side"}</button>`).join("")}${own ? `<button class="btn ghost" data-z="kreset" style="min-height:44px">Back to the drum model</button>` : ""}</div>
      ${r.kmsg ? `<p class="note" style="text-align:center;margin:6px 0 0">${esc(r.kmsg)}</p>` : ""}</details>`;
  }
  const rResult = R => R ? (R.none ? `<div class="card"><b>Not enough taps.</b><p class="mute" style="margin:4px 0 0">Tap along through the whole 30 seconds.</p></div>` : `<div class="card"><h3 style="margin:0 0 6px">${Math.round(R.f * 100)}% in time</h3><p style="margin:0">You tapped ${R.level} (${R.bpm} a minute): ${R.hits} of ${R.of} beats hit. ${Math.abs(R.mean) < 30 ? "Centred on the beat." : `On average ${Math.abs(R.mean)} ms ${R.mean < 0 ? "early (rushing)" : "late (dragging)"}.`} ${R.sd < 50 ? "Very steady." : `Spread ±${R.sd} ms: aim for under 50 ms.`}</p><p class="note" style="margin:6px 0 0">Beats were found by the app from the sound of the recording, so a few may be off. Phone audio delay can make taps look late.</p></div>`) : "";
  function calCard() {
    const r = z.rhythm, lag = tapLag(), has = (() => { try { return localStorage.getItem("geez-taplag") != null; } catch(e) { return false; } })();
    if (r.cal) return `<p class="note" style="text-align:center;margin:0 0 8px"><b>Tap on each click.</b> Two low clicks to get ready, then eight.</p>`;
    return `<div class="note" style="text-align:center;margin:0 0 10px">${r.calMsg ? esc(r.calMsg) + "<br>" : ""}${has ? `Tap delay: ${Math.round(lag * 1000)} ms corrected.` : "Phones (most of all with Bluetooth headphones) play sound late, so taps look late."} ${r.run ? "" : `<button class="btn ghost" data-z="calstart" style="min-height:36px;padding:4px 10px">${has ? "Measure again" : "Measure my tap delay (10 s)"}</button>${has ? ` <button class="btn ghost" data-z="calreset" style="min-height:36px;padding:4px 10px">Remove</button>` : ""}`}</div>`;
  }
  function vRhythm() {
    const r = z.rhythm, st = AQS[r.stage], C = aqBeats(), L = C ? C.filter(c => c.lab === st.k) : [], c = L[r.clip % Math.max(1, L.length)], on = !!r.run, R = r.res;
    return `<div class="card"><b>The stages, in the order sung</b><p class="mute" style="margin:6px 0 0">In each aquaquam set on ethiopianorthodox.org the same words are sung in this order: <span class="gz">ቁም</span> qum (standing, voice only, no beat) → <span class="gz">ጸናጽል</span> tsenatsil (with the sistrum) → <span class="gz">መረግድ</span> meregd → <span class="gz">ጽፋት</span> tsifat (mezmur sets) → <span class="gz">አመላለስ</span> amelales. Schools differ: check the movements with your mergeta.</p></div>
    <p class="mute">Tap the beat of a real recording. Listen for the sistrum or drum and tap with it, on the button or the space bar. Tap at whatever level you feel (every beat, twice per beat or every other beat); the app finds which one you followed.</p>
    <div class="seg" style="flex-wrap:wrap">${AQS.map((s, i) => `<button data-zrs="${i}" aria-pressed="${r.stage === i}"><span class="gz">${s.g}</span> ${s.n}</button>`).join("")}</div>
    ${!C ? `<p class="note">Loading…</p>` : !L.length ? `<p class="note">No recording with a clear enough beat for this stage yet.</p>` : `<div class="card"><div class="note">${esc(st.d)} · recording ${(r.clip % L.length) + 1} of ${L.length} · about ${Math.round(c.bpm)} beats a minute</div><b class="gz" style="display:block;margin:6px 0">${esc(c.title)}</b>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ${on ? "ghost" : "red"}" data-z="${on ? "rstop" : "rstart"}"${r.cal ? " disabled" : ""}>${on ? "■ Stop" : "▶ Play and tap (30 s)"}</button>${L.length > 1 && !on ? `<button class="btn ghost" data-z="rnext">Another recording ›</button>` : ""}</div>
      <p class="note" style="margin:8px 0 0">Streams from ethiopianorthodox.org; you need a connection.</p></div>`}
    ${calCard()}${kebero(on || !!r.cal)}
    ${rResult(R)}`;
  }
  function view() {
    if (z.sub === "practice") return vPractice();
    const inner = toolView(); return layout(zMode === "mezmur" ? "mezmur" : "zema", inner, z.sub);
  }
  const homeBtn = () => z.wu != null && WU[z.wu] && WU[z.wu].zt === z.sub ? `<button class="btn ghost" data-zt="warm" style="min-height:40px;margin-bottom:6px">‹ Warm-up</button>` : `<button class="btn ghost" data-zt="practice" style="min-height:40px;margin-bottom:6px">‹ Zema home</button>`;
  function learnHub() {
    const T = [['data-zt="modes"', "🎧", "The three modes", "Hear Ge'ez, Ezil and Araray"], ['data-zt="signs"', "ፍ", "Milikit: Yared's signs", "What the marks above the words mean, with a quiz"], ['data-zt="quiz"', "👂", "Ear check", "Higher or lower?"]];
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin-bottom:12px">${T.map(([a, ic, t, s]) => `<button ${a} class="card" style="margin:0;padding:12px;text-align:left;cursor:pointer;color:inherit"><span aria-hidden="true" style="font-size:24px">${ic}</span> <b>${esc(t)}</b><br><span class="note">${esc(s)}</span></button>`).join("")}</div>
      <div class="card"><h3>Milikit on the recordings</h3><p style="margin:0">Milikit (<span class="gz">ምልክት</span>) are written above the words in the chant books: mostly small Ge'ez letters, each standing for a melodic phrase learned from a teacher, plus the ten marks for how the voice moves. They are not printed in the online texts the app uses, so the app cannot read them from a book or work them out from the sound. When a priest or mergeta writes them in (open a chant in <b>Sing a chant</b>, then <b>✎ … add milikit</b>), they appear above each word while the recording plays and on the Sing screen. <span class="ev">Scholarly</span></p></div>`;
  }
  function toolView() {
    if (z.sub === "studio" && window.STUDIO) return homeBtn() + `<h2 style="margin:8px 0 12px">My recordings</h2>` + STUDIO.view();
    if (z.sub === "known" && window.ZKNOWN) return homeBtn() + ZKNOWN.view();
    if (z.sub === "mdb") return homeBtn() + `<h2 style="margin:8px 0 12px">Milikit library <span class="gz" lang="gez" style="color:var(--gold-ink)">ምልክት</span></h2>` + (window.ZMDB ? ZMDB.view() : "");
    if (z.sub === "wref") return homeBtn() + `<h2 style="margin:8px 0 12px">Wereb reference <span class="gz" lang="gez" style="color:var(--gold-ink)">ወረብ</span></h2>` + (window.ZWEREB ? ZWEREB.view() : "");
    if (z.sub === "tsige") return homeBtn() + `<h2 style="margin:8px 0 12px">Mahlete Tsige <span class="gz" style="color:var(--gold-ink)">ማኅሌተ ጽጌ</span></h2>` + (window.ZTSIGE ? ZTSIGE.view() : "");
    if (z.sub === "warm") return homeBtn() + `<h2 style="margin:8px 0 12px">Warm up my voice</h2>` + vWarm();
    if (z.sub === "mypriest") return homeBtn() + `<h2 style="margin:8px 0 12px">My priest</h2>` + vPractice("priest");
    const names = {msaved:"Saved mezmurs", mfeast:"By feast and season", myt:"Mezmur videos with words", mkeb:"Kebero along a mezmur", modes:"The three modes", signs:"Milikit: Yared's signs", priest:"My priest (advanced)", learn:"How zema works", wereb:"Werebs and books", lib:"Werebs and books", lab:"Breathe and hold a note", refs:"Saved on this phone", quiz:"Ear check", rhythm:"Kebero and aquaquam"};
    let b = z.sub === "msaved" ? vMSaved() : z.sub === "mfeast" ? vMFeast() : z.sub === "myt" ? vMYt() : z.sub === "mkeb" ? vMKeb() : z.sub === "modes" && window.ZTRAIN ? ZTRAIN.vModes() : z.sub === "signs" && window.ZTRAIN ? ZTRAIN.vSigns() : z.sub === "priest" ? vPriest() : z.sub === "learn" ? LEARN : (z.sub === "lib" || z.sub === "wereb") ? vLib() : z.sub === "lab" ? vPitchLab() : z.sub === "refs" ? vRefs() : z.sub === "quiz" ? vQuiz() : vRhythm();
    const micNote = hasMic() ? "" : z.micBlocked ? micHelp() : `<div class="card" style="border:2px solid var(--gold);background:var(--bg)"><b>This browser can't record live.</b><p class="mute" style="margin:0">Record in the Voice Memos app, then use <b>Upload</b>; the app analyses the file. Recording live works in Safari on iPhone and in Chrome.</p></div>`;
    if (z.sub === "learn") b = learnHub() + b;
    if ((z.sub === "wereb" || z.sub === "lib") && !L2.line) b = `<div class="seg" style="margin-bottom:12px" role="group" aria-label="Show"><button data-zt="wereb" aria-pressed="${z.sub === "wereb"}">Werebs</button><button data-zt="lib" aria-pressed="${z.sub === "lib"}">Mergeta library</button></div>` + b;
    return homeBtn() + wuBanner() + `<h2 style="margin:8px 0 12px">${names[z.sub] || ""}</h2>${(z.sub === "lab" || z.sub === "refs" || z.sub === "priest" || ((z.sub === "lib" || z.sub === "wereb") && L2.line)) ? micNote : ""}${b}`;
  }

  function draw() { if (!root || !root.isConnected) return; const y = document.getElementById("main").scrollTop, a = document.activeElement, sf = a && a.id === "zSearch" ? [a.selectionStart, a.selectionEnd] : null;
    root.innerHTML = view(); document.getElementById("main").scrollTop = y;
    if (sf) { const i = document.getElementById("zSearch"); if (i) { i.focus({preventScroll:true}); try { i.setSelectionRange(sf[0], sf[1]); } catch(e) {} } } } // keep typing in the search box across redraws

  // ---------- actions ----------
  function refFor(key) {
    if (key.startsWith("ex:")) { const ex = EX.find(e => e.id === key.slice(3)); return {contour:synthContour(ex.notes, BASE[z.voice]), absolute:!!ex.abs, ex, play:() => playNotes(ex.notes, BASE[z.voice]), dur:ex.notes.reduce((s,n) => s+n.d, 0)}; }
    const r = z.refs.find(x => x.id === key.slice(4)); return r && {contour:r.contour, absolute:false, play:() => playBlob(r.blob), dur:r.contour.length ? r.contour[r.contour.length-1][0] : 5};
  }
  // Recordings play through a media element: on iPhone, Web Audio output after using the microphone can go to the
  // quiet earpiece or stay paused. play() is called synchronously inside the tap, as iPhone requires.
  let curEl = null, curKey = "";
  const urlFor = (() => { const m = new WeakMap(); return b => { if (!m.has(b)) m.set(b, URL.createObjectURL(b)); return m.get(b); }; })();
  function playSrc(src, key, from, to, opts) { // opts: {rate (0.5–1, pitch kept), onEnd()}
    stopPlay(); opts = opts || {};
    try { if (navigator.audioSession && !live) navigator.audioSession.type = "playback"; } catch(e) {}
    const el = new Audio(); el.preload = "auto"; el.setAttribute("playsinline", ""); el.src = src; curEl = el; curKey = key || "";
    if (opts.rate && opts.rate !== 1) { el.playbackRate = opts.rate; el.defaultPlaybackRate = opts.rate; try { el.preservesPitch = true; el.webkitPreservesPitch = true; } catch(e) {} }
    if (from != null) el.addEventListener("loadedmetadata", () => { try { el.currentTime = from; } catch(e) {} if (opts.rate) el.playbackRate = opts.rate; }, {once:true});
    const fin = () => { if (curEl !== el) return; stopPlay(); if (opts.onEnd) opts.onEnd(); };
    el.addEventListener("timeupdate", () => { if (to != null && el.currentTime >= to) fin(); });
    el.addEventListener("ended", fin);
    const p = el.play(); draw();
    return Promise.resolve(p).catch(e => { if (curEl === el) { curEl = null; curKey = ""; Q.msg = "Could not play the recording (" + ((e && (e.name || e.message)) || "error") + "). Check the volume and that the phone is not on silent, then try again."; draw(); } throw e; });
  }
  function stopPlay() { if (curEl) { try { curEl.pause(); } catch(e) {} curEl = null; const had = curKey; curKey = ""; if (had) draw(); } }
  const playing = k => curKey === k && !!curEl;
  let curSrc = null;
  async function playBlobWebAudio(blob) { if (!blob) return; try { const A = audio(); if (curSrc) try { curSrc.stop(); } catch(e) {} const buf = await new Promise((res, rej) => { blob.arrayBuffer().then(ab => { const p = A.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); }); curSrc = A.createBufferSource(); curSrc.buffer = buf; curSrc.connect(A.destination); curSrc.start(); } catch(e) {} }
  function setResult(key, ref, att, blob) {
    const res = compare(ref.contour, att, ref.absolute); res.key = key; res.ex = ref.ex; res.blob = blob || null; z.res = res; z.guess = null; z.busy = ""; draw();
  }
  async function analyseFile(file, key) {
    z.busy = "analysing:" + key; z.res = null; draw();
    try { const buf = await decodeFile(file); const c = await contourFromBuffer(buf); setResult(key, refFor(key), c, file); }
    catch(e) { z.busy = ""; z.res = {key, err:"Could not read that audio file (" + ((e && (e.message || e.name)) || "decode failed") + "). Try an .m4a, .mp3 or .wav recording."}; draw(); }
  }
  async function recAttempt(key) {
    const ref = refFor(key); z.busy = key; z.res = null; draw();
    const pts = [];
    try {
      const out = await recordLive(ref.dur + 1.5, (t, m) => { if (m != null) pts.push([t, m]); const pl = document.getElementById("livepl"), nt = document.getElementById("livenote"); if (pl && pts.length > 1) { const lo = Math.min(...pts.map(p => p[1])) - 1, hi = Math.max(...pts.map(p => p[1])) + 1; pl.setAttribute("points", pts.map(p => (p[0] / (ref.dur + 1.5) * 600).toFixed(1) + "," + (115 - (p[1] - lo) / (hi - lo) * 110).toFixed(1)).join(" ")); } if (nt) nt.textContent = m != null ? "Hearing " + nName(m) : "Listening…"; });
      setResult(key, ref, out.contour, out.blob);
    } catch(e) { micFail(e); z.busy = ""; draw(); }
  }
  async function saveRef(contour, blob) {
    const f = z.form;
    if (contour.length < 10) { z.busy = ""; alertBox("No clear pitch in that recording. Try a quieter room and a closer phone."); return; }
    const o = {id:String(Date.now()), name:f.name.trim() || "Reference " + (z.refs.length + 1), kind:f.kind, mode:f.mode, contour:contour.map(p => [Math.round(p[0]*1000)/1000, p[1] == null ? null : Math.round(p[1]*100)/100]), blob:blob || null, created:Date.now()};
    await dbPut(o); z.refs = await dbAll(); z.refs.sort((a,b) => b.created - a.created); z.form.name = ""; z.busy = ""; draw();
  }
  function alertBox(msg) { draw(); if (root) root.insertAdjacentHTML("afterbegin", `<div class="card" style="background:var(--bad)">${esc(msg)}</div>`); }

  function onClick(e) {
    const t = e.target.closest("[data-keb],[data-tsx],[data-wrx],[data-mdx],[data-zm],[data-zk],[data-st],[data-qrec],[data-q],[data-qplay],[data-fbopen],[data-fbrec],[data-fbcheck],[data-fbdrop],[data-fbplay],[data-fbsend],[data-zt],[data-zv],[data-z],[data-zg],[data-zrs],[data-zl],[data-zlg],[data-zw],[data-pm],[data-pg],[data-ptake],[data-pplay],[data-pdel],[data-pseg],[data-psend],[data-plive]"); if (!t) return;
    if ((z.sub === "practice" || z.sub === "mypriest") && (qClick(t) || fbClick(t))) return;
    if (z.sub === "known" && window.ZKNOWN && ZKNOWN.click(t)) return;
    if (z.sub === "tsige" && window.ZTSIGE && ZTSIGE.click(t)) return;
    if (window.ZWEREB && ZWEREB.click(t)) return;
    if (z.sub === "mdb" && window.ZMDB && ZMDB.click(t)) return;
    if (z.sub === "studio" && window.STUDIO && t.dataset.st != null) { STUDIO.click(t); return; }
    if ((z.sub === "modes" || z.sub === "signs") && window.ZTRAIN && ZTRAIN.click(t)) return;
    if (priestClick(t)) return;
    if (libClick(t)) return;
    const d = t.dataset;
    if (d.zt) { if (d.zt !== "tsige" && window.ZTSIGE) ZTSIGE.stop(); if (window.ZWEREB) { if (d.zt === "wref") ZWEREB.home(); else ZWEREB.stop(); } if (d.zt !== "mdb" && window.ZMDB) ZMDB.stop(); if (d.zwu != null) { z.wu = +d.zwu; wuMark(z.wu); } else z.wu = null;
      if (d.zt !== z.sub && (d.zt === "wereb" || d.zt === "lib" || d.zt === "priest" || d.zt === "practice")) { L2.line = null; if (L2.unsubR) { L2.unsubR(); L2.unsubR = null; } } z.sub = d.zt; z.res = null; return draw(); }
    if (d.zv) { z.voice = d.zv; z.res = null; return draw(); }
    if (d.zrs != null) { if (z.rhythm.run) { z.rhythm.run = null; stopPlay(); } z.rhythm.stage = +d.zrs; z.rhythm.clip = 0; z.rhythm.res = null; return draw(); }
    if (d.zg !== undefined) { z.guess = +d.zg; const r = z.res, actual = r.absolute ? r.mean : r.end, act = Math.abs(actual) < (r.absolute ? 0.2 : 0.5) ? 0 : Math.sign(actual); z.calib.n++; if (act === z.guess) z.calib.ok++; try { localStorage.setItem("geez-zema-calib", JSON.stringify(z.calib)); } catch(e) {} return draw(); }
    const a = d.z;
    if (a === "micretry") { z.micBlocked = false; z.micErr = ""; z.micErrText = ""; return draw(); }
    if (a === "listen") { const r = refFor(d.k); r && r.play(); }
    if (a === "rec") recAttempt(d.k);
    if (a === "stop" && live) live.stop = true;
    if (a === "playme" && z.res) playBlob(z.res.blob);
    if (a === "recref") { z.busy = "newref"; draw(); recordLive(60).then(o => { z.busy = "saving"; draw(); saveRef(o.contour, o.blob); }).catch(e => { micFail(e); z.busy = ""; draw(); }); }
    if (a === "playref") { const r = z.refs.find(x => x.id === d.id); r && playBlob(r.blob); }
    if (a === "delref") { if (z.pendingDel === d.id) { dbDel(d.id).then(async () => { z.refs = await dbAll(); z.pendingDel = null; draw(); }); } else { z.pendingDel = d.id; draw(); } }
    if (a === "qstart") { z.quiz = {n:0, right:0, cents:200, msg:""}; quizNext(); draw(); quizPlay(); }
    if (a === "qplay") quizPlay();
    if (a === "qans" && z.quiz && z.quiz.n < 15) { const q = z.quiz, ok = +d.v === q.dir; q.last = ok; q.msg = ok ? "Correct" : `Not quite: it was ${q.dir > 0 ? "higher" : "lower"}.`; if (ok) { q.right++; q.cents = Math.max(5, q.cents * 0.7); } else q.cents = Math.min(400, q.cents * 1.6); q.n++; quizNext(); draw(); if (q.n < 15) setTimeout(quizPlay, 500); }
    if (a === "mkstart" && !z.rhythm.cal && !z.rhythm.run && zW) { const x = zW.items[zKebSel], G = mezBeats(), g = x && G && G[x[3]]; if (g) rhythmStartUrl(x[3], g.beats); return; }
    if (a === "rstart" && !z.rhythm.cal) { z.rhythm.res = null; z.rhythm.calMsg = ""; rhythmStart(); }
    if (a === "rstop") finishRhythm();
    if (a === "calstart") { z.rhythm.calMsg = ""; z.rhythm.res = null; calStart(); }
    if (a === "krec" && !z.rhythm.krec && !z.rhythm.run) { kRecord(t.dataset.v === "big" ? "big" : "small"); return; }
    if (a === "kreset") { try { localStorage.removeItem("geez-keb-small"); localStorage.removeItem("geez-keb-big"); } catch(e) {} kSamp = {}; z.rhythm.kmsg = "Back to the drum model."; return draw(); }
    if (a === "calreset") { try { localStorage.removeItem("geez-taplag"); } catch(e) {} z.rhythm.calMsg = "Correction removed."; return draw(); }
    if (a === "rnext") { z.rhythm.clip++; z.rhythm.res = null; return draw(); }
    if (t.dataset.keb && e.detail === 0) tap(t.dataset.keb);  // keyboard Enter/Space on a head; finger and mouse hits come from pointerdown
    if (a === "termlesson" && window.__geezLesson) window.__geezLesson(TERMS);
  }
  function onChange(e) {
    const t = e.target;
    if (z.sub === "practice" && qChange(t, e)) return;
    if (z.sub === "known" && window.ZKNOWN && ZKNOWN.change(t, e)) return;
    if (z.sub === "priest" && priestChange(t, e)) return;
    if (libChange(t, e)) return;
    if (t.id === "zname") z.form.name = t.value; if (t.id === "zkind") z.form.kind = t.value; if (t.id === "zmode") z.form.mode = t.value;
    if (e.type !== "change") return;
    if (t.dataset && t.dataset.zfile && t.files[0]) analyseFile(t.files[0], t.dataset.zfile);
    if (t.dataset && t.dataset.zref && t.files[0]) { const file = t.files[0]; z.busy = "saving"; draw(); decodeFile(file).then(contourFromBuffer).then(c => saveRef(c, file)).catch(() => { z.busy = ""; alertBox("Could not read that audio file. Try .m4a, .mp3 or .wav."); }); }
  }
  document.addEventListener("keydown", e => { if ((z.sub !== "rhythm" && z.sub !== "mkeb") || !root || !root.querySelector("[data-keb]") || /INPUT|SELECT|TEXTAREA|BUTTON/.test((document.activeElement || {}).tagName || "")) return;
    const side = e.code === "KeyF" ? "small" : e.code === "KeyJ" || e.code === "Space" ? "big" : ""; if (side && !e.repeat) { e.preventDefault(); tap(side); } });

  // ---------- engine shared with the teaching screens (social.js) ----------
  async function compareFiles(ref, att, text) { // ref: Blob or URL of the priest's recording; att: the student's Blob
    const rbuf = ref instanceof Blob ? await decodeFile(ref) : await (async () => { const ab = await (await fetch(ref)).arrayBuffer(), A = audio(); return await new Promise((res, rej) => { const p = A.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); })();
    const sbuf = await decodeFile(att), refC = await contourFromBuffer(rbuf), attC = await contourFromBuffer(sbuf);
    if (refC.length < 20) throw new Error("The priest's recording has no clear singing to compare with");
    const r = detailed(refC, attC); if (r.err) throw new Error(r.err);
    let words = null; try { if (window.WORDS) { words = WORDS.compare(rbuf.getChannelData(0), rbuf.sampleRate, sbuf.getChannelData(0), sbuf.sampleRate, text || ""); words.text = text || ""; if (words.ratio > 0.88 && r.score >= 80) words = {err:"Voices too different to compare words"}; } } catch(e) { words = null; }
    const wScore = !words || words.err ? null : words.ratio > 0.88 ? 0 : Math.max(30, 100 - 25 * words.spans.length);
    r.words = words; r.wScore = wScore; r.match = Math.round(wScore == null ? r.overall : r.overall * 0.85 + wScore * 0.15);
    return r;
  }
  const summary = r => ({match:r.match, melody:r.score, rhythm:r.rhythm, orn:r.orn, key:r.key, words:r.words && !r.words.err ? (r.words.ratio > 0.88 ? "different words" : r.words.spans.length ? r.words.spans.length + " place(s) differ" : "all matched") : ""});
  function resultHTML(r, o) { return observe(r, Object.assign({who:"the priest"}, o || {})); }
  async function recordFile(seconds, onTick) { // live recording → File (stop with stopRecording)
    const pts = [];
    const out = await recordLive(seconds, (t, m) => { if (m != null) pts.push([t, m]); onTick && onTick(t, m); });
    if (!out.blob) throw new Error("This phone could not save the recording");
    const ext = /webm/.test(out.blob.type) ? "webm" : /ogg/.test(out.blob.type) ? "ogg" : /wav/.test(out.blob.type) ? "wav" : "m4a";
    const f = new File([out.blob], "recording." + ext, {type:out.blob.type || "audio/mp4"}); f.contour = out.contour; f.quality = out.quality; f.dur = out.contour.length ? out.contour[out.contour.length - 1][0] : 0; return f;
  }
  return {
    engine:{compareFiles, summary, resultHTML, recordFile, stopRecording:() => { if (live) live.stop = true; }, recording:() => !!live, warm:warmMic, cool:coolMic, noteName:nName, mic:() => hasMic(), micFail:e => { micFail(e); return micHelp(); }},
    terms: TERMS,
    mount(el) { root = el; root.innerHTML = view(); root.addEventListener("click", onClick); root.addEventListener("input", onChange); root.addEventListener("change", onChange); dbAll().then(r => { z.refs = r.sort((a,b) => b.created - a.created); if (z.sub === "refs" || z.sub === "practice") draw(); }); },
    open(sub) { z.sub = sub || "learn"; },
    _test: {yin, pyinCands, pyinPath, midi, compare, melodyMatch, chantStart, synthContour, EX, BASE},
    _api: {zNorm, zToks, zTokHit, zSkPad, encC, notesOf, noteCompare, scaleOf, onScale, noteIssues, noteSummary, tone:(m, d) => playNotes([{st:0, d:d || 0.7}], m), tip, chantStart, cleanLine:c => { if (!c || !c.length) return []; const t0 = c[0][0]; return clean(grid(c.map(q => [q[0] - t0, q[1]]))).map((m, i) => [t0 + i * 0.05, m]); }, quality, qualityHTML, lastQuality:() => lastQ, curAudio:() => curEl, esc, z, decC, trim, detailed, detailFeedback, observe, plot, bar, recordLive, decodeFile, contourFromBuffer, playSrc, stopPlay, playing, micFail, micHelp, hasMic, nName, draw, stopLive:() => { if (live) live.stop = true; }, isLive:() => !!live}
  };
})();
