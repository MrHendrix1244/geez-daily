// Long-form reading: the Ge'ez Bible (84 books incl. Enoch, Jubilees, Meqabyan, Kebra Nagast) and a shelf of
// public-domain Church Fathers, councils and deuterocanonical books. Files load only when opened, then stay cached
// for offline reading. Remembers where you stopped, has contents, search, font size, and Ge'ez study modes.
var READER = (function(){
  const H = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const PKEY = "geez-reading", OKEY = "geez-reader-opts";
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} };
  let IDX = {en:null, geez:null}, loading = {}, R = null; // R: open book state
  const opts = Object.assign({fs:19, tr:true, en:true}, get(OKEY, {}));
  const tl = s => (typeof translit === "function" ? translit(s.replace(/[፡።፣፤፥፦፧፨]/g, " ").replace(/\s+/g, " ").trim()) : "");

  function idx(kind) {
    if (IDX[kind] || loading[kind]) return IDX[kind];
    loading[kind] = fetch(`books/${kind}/index.json`).then(r => r.json()).then(j => { IDX[kind] = j; if (typeof render === "function") render(true); })
      .catch(() => { loading[kind] = null; IDX[kind] = "err"; if (typeof render === "function") render(true); });
    return null;
  }
  const fmtW = w => w >= 1e5 ? Math.round(w / 1e3) + "k words" : w >= 1e3 ? (w / 1e3).toFixed(1).replace(".0", "") + "k words" : w + " words";
  const hrs = w => { const m = Math.round(w / 230); return m < 60 ? m + " min" : (m / 60).toFixed(m < 600 ? 1 : 0).replace(".0", "") + " h"; };

  function recent() { const p = get(PKEY, {}); return Object.entries(p).sort((a, b) => b[1].at - a[1].at).slice(0, 4); }
  function contCards() { const r = recent(); if (!r.length) return "";
    return `<h3 style="margin:14px 0 6px">Continue reading</h3><div style="display:grid;gap:8px">` + r.map(([k, v]) => `<button class="card" data-rdopen="${H(k)}" style="margin:0;text-align:left;font:inherit;color:inherit;cursor:pointer;display:flex;gap:10px;align-items:center;border:1px solid var(--line)"><span style="font-size:24px">${k.startsWith("geez:") ? "📜" : "📖"}</span><span style="flex:1"><b>${H(v.t)}</b><br><span class="note">${H(v.h || "")}</span></span><span class="note">${v.pct || 0}%</span></button>`).join("") + `</div>`; }

  function shelf(kind) { const ix = idx(kind);
    if (ix === "err") return `<div class="card">Couldn't load the book list. Check your connection and reopen Library.</div>`;
    if (!ix) return `<div class="card note">Loading books…</div>`;
    if (kind === "en") { const shelves = [...new Set(ix.map(b => b.shelf))], total = ix.reduce((a, b) => a + b.w, 0);
      return `<p class="mute">${ix.length} complete books · ${fmtW(total)} (about ${hrs(total)} of reading). Public-domain translations, loaded when you open them and kept for offline reading.</p>` + contCards() +
        shelves.map(s => `<h2 style="margin:20px 0 6px">${H(s)}</h2>` + ix.filter(b => b.shelf === s).map(b => `<button class="card" data-rdopen="en:${H(b.id)}" style="margin:6px 0;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;border:1px solid var(--line)"><b>${H(b.t)}</b><br><span class="note">${fmtW(b.w)} · ${b.c} sections · ~${hrs(b.w)}</span>${b.note ? `<div class="note" style="margin-top:4px;color:var(--red)">${H(b.note)}</div>` : ""}</button>`).join("")).join("") +
        `<p class="note" style="margin-top:16px">Texts: Ante-Nicene and Nicene & Post-Nicene Fathers (Roberts, Donaldson, Schaff, Wace, 1885–1900); R. H. Charles (Enoch 1917, Jubilees 1902); KJV Apocrypha; all public domain, via the patristica-texts collection. They are scanned editions, so expect occasional OCR typos. Notes in red are ours.</p>`; }
    const secs = [...new Set(ix.map(b => b.sec))];
    return `<p class="mute">The Bible in Ge'ez: ${ix.length} books, including books kept only by the Ethiopian Church (Enoch, Jubilees, Meqabyan, Kebra Nagast and more). Read in Ge'ez with transliteration; English where available.</p>` + contCards() +
      secs.map(s => `<h2 style="margin:20px 0 6px">${H(s)}</h2><div class="grid2">` + ix.filter(b => b.sec === s).map(b => `<button class="card" data-rdopen="geez:${H(b.a)}" style="margin:0;text-align:left;font:inherit;color:inherit;cursor:pointer;border:1px solid var(--line)"><span class="gz" style="font-size:17px;color:var(--red)">${H(b.g)}</span><br><b>${H(b.n)}</b><br><span class="note">${b.c} ch.${b.en ? ` · English ${b.en}%` : " · Ge'ez only"}</span></button>`).join("") + `</div>`).join("") +
      `<p class="note" style="margin-top:16px">Ge'ez text: Beta maṣāḥǝft project, Universität Hamburg, via the ethiopian-bible dataset (cpradmin), licensed CC BY-NC-SA 4.0; we changed only punctuation spacing. English: from that dataset where present (LXX/KJV/Charles); otherwise King James Version (public domain) matched by verse number only where the chapter has the same number of verses. Versification and wording can still differ from the Ge'ez; the Ge'ez is the text.</p>`; }

  // ---------- reader overlay ----------
  function css() { if (document.getElementById("rdCss")) return; const s = document.createElement("style"); s.id = "rdCss";
    s.textContent = `.rd-ov{position:fixed;inset:0;z-index:85;background:var(--bg);display:flex;flex-direction:column}
.rd-top{display:flex;gap:6px;align-items:center;padding:calc(env(safe-area-inset-top) + 8px) 12px 8px;border-bottom:1px solid var(--line)}
.rd-top b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rd-top button,.rd-nav button{min-height:40px;min-width:40px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;cursor:pointer;padding:0 10px}
.rd-body{flex:1;overflow-y:auto;padding:16px 18px 40px;-webkit-overflow-scrolling:touch}
.rd-body p{line-height:1.65;margin:0 0 1em}.rd-body h2{margin:0 0 12px;line-height:1.3}
.rd-nav{display:flex;gap:8px;padding:8px 12px calc(env(safe-area-inset-bottom) + 8px);border-top:1px solid var(--line)}.rd-nav button{flex:1}
.rd-v{padding:8px 0;border-bottom:1px solid var(--line)}.rd-v .gz{line-height:1.6}.rd-v sup{color:var(--red);font-weight:700;margin-right:4px}
.rd-v .t{font-style:italic;opacity:.75;font-size:.8em;margin-top:2px}.rd-v .e{font-size:.85em;margin-top:4px}.rd-v.hide .e,.rd-v.hide .t{filter:blur(5px)}
.rd-toc button{display:block;width:100%;text-align:left;padding:12px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);font:inherit;cursor:pointer}
.rd-chgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:8px}.rd-chgrid button{min-height:52px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:18px;cursor:pointer}
.rd-w{cursor:pointer;border-radius:4px}.rd-w:hover,.rd-w.on{background:rgba(200,160,40,.28)}
.rd-hit{padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer}.rd-hit mark{background:rgba(200,40,40,.25);color:inherit}`;
    document.head.appendChild(s); }

  async function open(key, at) {
    css(); const [kind, id] = key.split(":");
    const ov = document.createElement("div"); ov.className = "rd-ov"; ov.id = "rdOv"; ov.onclick = click;
    ov.innerHTML = `<div class="rd-top"><button data-rd="close" aria-label="Back">‹</button><b>Loading…</b></div><div class="rd-body"><p class="note">Loading the book…</p></div>`;
    document.body.appendChild(ov);
    try { const d = await fetch(`books/${kind}/${id}.json`).then(r => { if (!r.ok) throw 0; return r.json(); });
      const pos = get(PKEY, {})[key];
      R = {key, kind, id, d, sec: at != null ? at : pos ? pos.sec : (kind === "geez" ? -1 : 0), mode:"read", y: at == null && pos ? pos.y || 0 : 0};
      if (kind === "geez" && R.sec >= d.ch.length) R.sec = -1;
      if (kind === "en" && R.sec >= d.s.length) R.sec = 0;
      draw(true);
    } catch(e) { ov.querySelector(".rd-body").innerHTML = `<p>Couldn't load this book. Check your connection and try again.</p>`; ov.querySelector("b").textContent = "Offline"; }
  }
  function title() { return R.kind === "en" ? R.d.t : R.d.n; }
  function savePos() { if (!R || R.sec < 0) return; const b = document.querySelector("#rdOv .rd-body"), p = get(PKEY, {}), n = R.kind === "en" ? R.d.s.length : R.d.ch.length;
    p[R.key] = {t:title(), h:R.kind === "en" ? R.d.s[R.sec][0] : `${R.d.g} · chapter ${R.d.ch[R.sec][0]}`, sec:R.sec, y:b ? b.scrollTop : 0, at:Date.now(), pct:Math.round(100 * (R.sec + 1) / n)};
    const keys = Object.keys(p).sort((a, b) => p[b].at - p[a].at); keys.slice(30).forEach(k => delete p[k]); put(PKEY, p); }

  // ---------- tap a word ----------
  const fold = w => (window.GEEZFOLD ? GEEZFOLD(w) : w).replace(/\s+/g, "");
  const tokens = s => s.split(/[\s፡።፣፤፥፦፧፨]+/).filter(Boolean);
  let LEX = null; // folded Ge'ez → [word, English] from the course word list
  function lex() { if (LEX) return LEX; LEX = {}; const G = window.__geez; if (G && G.words) G.words().forEach(w => { const k = fold(w[0]); if (k && !LEX[k]) LEX[k] = w; }); return LEX; }
  const PREF = ["ወ", "ለ", "በ", "ዘ", "እም", "ከመ"];
  function lookup(w) { const L = lex(), k = fold(w); if (L[k]) return {w:L[k]};
    for (const p of PREF) { const fp = fold(p); if (k.startsWith(fp) && k.length > fp.length + 1 && L[k.slice(fp.length)]) return {w:L[k.slice(fp.length)], pre:p}; }
    return null; }
  function wordsHTML(s) { return H(s).replace(/[^\s፡።፣፤፥፦፧፨]+/g, m => /[ሀ-᎟]/.test(m) ? `<span class="rd-w" data-rdw="${m}">${m}</span>` : m); }
  function knownLine(c) { const ws = c[1].flatMap(v => tokens(v[1])); if (!ws.length || !window.__geez || !__geez.inReview) return "";
    const course = ws.filter(w => lookup(w)), studied = course.filter(w => __geez.inReview(lookup(w).w[0]));
    return `<p class="note" style="margin:0 0 8px">${ws.length} words · ${course.length} are in the course word list (${Math.round(100 * course.length / ws.length)}%) · you are studying ${studied.length} of them.</p>`; }
  function wordPop(w) { const r = lookup(w), k = fold(w);
    let n = 0, chs = new Set(); R.d.ch.forEach(c => c[1].forEach(v => tokens(v[1]).forEach(t => { if (fold(t) === k) { n++; chs.add(c[0]); } })));
    let h = `<div style="display:flex;align-items:center;gap:8px"><b class="gz" style="font-size:26px;flex:1">${H(w)}</b><button data-rd="wclose" aria-label="Close" style="border:0;background:var(--card);border-radius:50%;width:36px;height:36px;font-size:18px;cursor:pointer;color:var(--ink)">✕</button></div>
      <p style="margin:2px 0 8px;font-style:italic">${H(tl(w))}</p>`;
    if (r) { const inR = __geez.inReview(r.w[0]);
      h += `<div class="card" style="margin:6px 0"><b>${H(r.w[1])}</b>${r.pre ? `<p class="note" style="margin:4px 0 0">Matched <span class="gz">${H(r.w[0])}</span> after taking off the prefix <span class="gz">${H(r.pre)}</span>. Check the context: this may be wrong.</p>` : ""}
        <p class="note" style="margin:6px 0 0">From the app's course word list. Not yet reviewed by an EOTC teacher.</p>
        <button class="btn ${inR ? "ghost" : ""}" data-rd="wadd" data-w="${H(r.w[0])}" ${inR ? "disabled" : ""} style="margin-top:8px;min-height:40px">${inR ? "✓ In your review" : "+ Add to my review"}</button></div>`;
    } else h += `<p class="mute">Not in the course word list. The app has no dictionary for it yet, and it won't guess a meaning.</p>`;
    h += `<p class="note">${n} time${n === 1 ? "" : "s"} in ${H(R.d.n)}${chs.size > 1 ? `, in ${chs.size} chapters` : ""}.</p>
      <button class="btn ghost" data-rd="wsearch" data-w="${H(w)}" style="min-height:40px">Find in this book</button> <button class="btn ghost" data-rd="wall" data-w="${H(w)}" style="min-height:40px">Search all books</button>`;
    let el = document.getElementById("rdPop"); if (!el) { el = document.createElement("div"); el.id = "rdPop"; el.setAttribute("role", "dialog"); el.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:95;background:var(--bg);color:var(--ink);border-top:1px solid var(--line);border-radius:18px 18px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.25);padding:14px 16px calc(14px + env(safe-area-inset-bottom));max-width:560px;margin:0 auto;max-height:60vh;overflow:auto"; el.onclick = click; document.body.appendChild(el); }
    el.innerHTML = h; }
  const popClose = () => { const p = document.getElementById("rdPop"); if (p) p.remove(); };

  function draw(restore) { const ov = document.getElementById("rdOv"); if (!ov || !R) return; const d = R.d;
    const n = R.kind === "en" ? d.s.length : d.ch.length;
    let top = `<button data-rd="close" aria-label="Back">‹</button><b>${H(title())}</b>`;
    if (R.mode === "read" && R.sec >= 0) top += `<button data-rd="toc" aria-label="Contents">☰</button><button data-rd="find" aria-label="Search">⌕</button><button data-rd="aa" aria-label="Text size">Aa</button>`;
    let body = "", nav = "";
    if (R.mode === "toc" || (R.kind === "geez" && R.sec < 0 && R.mode === "read")) {
      body = R.kind === "en"
        ? `<h2>Contents</h2>${d.note ? `<p class="note" style="color:var(--red)">${H(d.note)}</p>` : ""}<p class="note">${H(d.tr)}</p><div class="rd-toc">${d.s.map((s, k) => `<button data-rdsec="${k}" ${k === R.sec ? 'style="font-weight:700"' : ""}>${H(s[0])}<br><span class="note">${s[1].reduce((a, p) => a + p.split(" ").length, 0).toLocaleString("en")} words</span></button>`).join("")}</div>`
        : `<h2><span class="gz" style="color:var(--red)">${H(d.g)}</span><br>${H(d.n)}</h2><p class="note">Choose a chapter.</p><div class="rd-chgrid">${d.ch.map((c, k) => `<button data-rdsec="${k}" class="gz" ${k === R.sec ? 'style="border-color:var(--red)"' : ""}>${typeof gNum === "function" ? gNum(c[0]) : c[0]}<br><span style="font-size:11px">${c[0]}</span></button>`).join("")}</div>`;
    } else if (R.mode === "find") {
      body = `<input class="rd-q" placeholder="Search this book" value="${H(R.q || "")}" style="width:100%;font-size:18px;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);box-sizing:border-box"><div class="rd-hits" style="margin-top:10px">${hits()}</div>`;
    } else {
      const fs = opts.fs;
      if (R.kind === "en") { const s = d.s[R.sec];
        body = `<div style="font-size:${fs}px"><p class="note" style="margin:0 0 6px">${R.sec + 1} / ${n}</p><h2 style="font-size:1.15em">${H(s[0])}</h2>${s[1].map(p => `<p>${H(p)}</p>`).join("")}</div>`;
      } else { const c = d.ch[R.sec];
        body = `<div style="font-size:${fs}px"><p class="note" style="margin:0 0 6px">${H(d.n)} · chapter ${c[0]} of ${d.ch[d.ch.length - 1][0]}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><button class="btn ghost" data-rd="tr" style="min-height:34px;font-size:14px">${opts.tr ? "✓ " : ""}Transliteration</button><button class="btn ghost" data-rd="en" style="min-height:34px;font-size:14px">${opts.en ? "✓ " : ""}English</button></div>
          <p class="note" style="margin:0 0 8px">Tap a word to look it up. Tap beside the words to blur the helps and test your reading.</p>${knownLine(c)}
          ${c[1].map(v => `<div class="rd-v" data-rdv><span class="gz" style="font-size:1.2em"><sup>${v[0]}</sup>${wordsHTML(v[1])}</span>${opts.tr ? `<div class="t">${H(tl(v[1]))}</div>` : ""}${opts.en && v[2] ? `<div class="e">${H(v[2])}</div>` : ""}</div>`).join("")}</div>`;
      }
      nav = `<div class="rd-nav"><button data-rd="prev" ${R.sec <= 0 ? "disabled" : ""}>‹ Previous</button><button data-rd="next" ${R.sec >= n - 1 ? "disabled" : ""}>Next ›</button></div>`;
    }
    if (R.mode !== "read") top = `<button data-rd="back" aria-label="Back to reading">‹</button><b>${R.mode === "toc" ? "Contents" : "Search"}</b>`;
    if (R.kind === "geez" && R.sec < 0 && R.mode === "read") top = `<button data-rd="close" aria-label="Back">‹</button><b>${H(title())}</b>`;
    ov.innerHTML = `<div class="rd-top">${top}</div><div class="rd-body">${body}</div>${nav}`;
    const b = ov.querySelector(".rd-body");
    b.onscroll = () => { clearTimeout(R.st); R.st = setTimeout(savePos, 400); };
    if (restore && R.y) b.scrollTop = R.y; else b.scrollTop = 0;
    const q = ov.querySelector(".rd-q"); if (q) { q.focus(); q.oninput = () => { R.q = q.value; clearTimeout(R.qt); R.qt = setTimeout(() => { ov.querySelector(".rd-hits").innerHTML = hits(); }, 250); }; }
    if (R.mode === "read" && R.sec >= 0) savePos();
  }
  function hits() { const q = (R.q || "").trim(); if (q.length < 3) return `<p class="note">Type at least 3 letters.</p>`;
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), out = [];
    const units = R.kind === "en" ? R.d.s.map((s, k) => [k, s[0], s[1]]) : R.d.ch.map((c, k) => [k, "Chapter " + c[0], c[1].map(v => v[0] + " " + v[1] + " " + v[2])]);
    for (const [k, h, ps] of units) { for (const p of ps) { const m = p.search(re); if (m < 0) continue;
      const a = Math.max(0, m - 70), snip = (a ? "…" : "") + p.slice(a, m + q.length + 90) + "…";
      out.push(`<div class="rd-hit" data-rdsec="${k}"><b>${H(h)}</b><br><span class="${R.kind === "geez" ? "gz" : ""}">${H(snip).replace(new RegExp(H(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), x => `<mark>${x}</mark>`)}</span></div>`);
      if (out.length >= 60) break; } if (out.length >= 60) break; }
    return out.length ? `<p class="note">${out.length >= 60 ? "First 60 matches" : out.length + " matches"}</p>` + out.join("") : `<p class="note">No matches.</p>`; }

  function click(e) { if (!R && !e.target.closest('[data-rd="close"]')) return; const t = e.target;
    const s = t.closest("[data-rdsec]"); if (s) { R.sec = +s.dataset.rdsec; R.mode = "read"; return draw(); }
    const w = t.closest("[data-rdw]"); if (w) { document.querySelectorAll(".rd-w.on").forEach(x => x.classList.remove("on")); w.classList.add("on"); return wordPop(w.dataset.rdw); }
    const v = t.closest("[data-rdv]"); if (v) { popClose(); v.classList.toggle("hide"); return; }
    const b = t.closest("[data-rd]"); if (!b) return; const a = b.dataset.rd;
    if (a === "wclose") return popClose();
    if (a === "wadd") { if (__geez.addWord(b.dataset.w)) { b.textContent = "✓ In your review"; b.disabled = true; b.classList.add("ghost"); } return; }
    if (a === "wsearch") { popClose(); R.q = b.dataset.w; R.mode = "find"; return draw(); }
    if (a === "wall") { popClose(); const q = b.dataset.w; savePos(); const o = document.getElementById("rdOv"); if (o) o.remove(); R = null; return window.LIBSEARCH && LIBSEARCH.open(q); }
    popClose();
    if (a === "close") { savePos(); const o = document.getElementById("rdOv"); if (o) o.remove(); R = null; if (typeof render === "function") render(true); return; }
    if (a === "toc") { R.mode = "toc"; return draw(); }
    if (a === "find") { R.mode = "find"; return draw(); }
    if (a === "back") { R.mode = "read"; if (R.kind === "geez" && R.sec < 0) R.sec = 0; return draw(); }
    if (a === "prev" && R.sec > 0) { R.sec--; return draw(); }
    if (a === "next") { R.sec++; return draw(); }
    if (a === "aa") { opts.fs = opts.fs >= 25 ? 15 : opts.fs + 2; put(OKEY, opts); const y = document.querySelector("#rdOv .rd-body").scrollTop; R.y = y; return draw(true); }
    if (a === "tr" || a === "en") { opts[a] = !opts[a]; put(OKEY, opts); R.y = document.querySelector("#rdOv .rd-body").scrollTop; return draw(true); }
  }
  document.addEventListener("click", e => { const o = e.target.closest("[data-rdopen]"); if (o && !document.getElementById("rdOv")) open(o.dataset.rdopen); });
  window.addEventListener("pagehide", savePos);
  return {shelf, open, idx, css};
})();
