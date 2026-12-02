// Search every book in the Library at once: the Ge'ez Bible (Ge'ez text and its English) and the English shelf.
// Books are fetched one at a time only when you search, kept in memory for this visit, and the search stops at
// 100 matches. Ge'ez matching ignores spelling variants (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) and word separators.
var LIBSEARCH = (function(){
  const H = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const MAX = 100, cache = {}, fold = s => (window.GEEZFOLD ? GEEZFOLD(s) : s).replace(/\s+/g, " ");
  let st = null; // {q, scope, hits, done, of, busy, run}
  const book = (kind, id) => cache[kind + id] || (cache[kind + id] = fetch(`books/${kind}/${id}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete cache[kind + id]; throw e; }));
  const index = kind => cache["ix" + kind] || (cache["ix" + kind] = fetch(`books/${kind}/index.json`).then(r => r.json()));
  function snip(text, at, len) { const a = Math.max(0, at - 60); return (a ? "…" : "") + text.slice(a, at + len + 80) + "…"; }
  async function run() {
    const q = st.q.trim(), my = st.run = (st.run || 0) + 1; st.hits = []; st.done = 0; st.busy = true; st.err = 0; draw();
    const isG = /[ሀ-᎟]/.test(q), fq = isG ? fold(q) : q.toLowerCase();
    const jobs = [];
    if (st.scope !== "en") (await index("geez").catch(() => [])).forEach(b => jobs.push(["geez", b.a, b.n]));
    if (st.scope !== "geez" && !isG) (await index("en").catch(() => [])).forEach(b => jobs.push(["en", b.id, b.t]));
    st.of = jobs.length; draw();
    for (const [kind, id, name] of jobs) {
      if (st.run !== my || st.hits.length >= MAX) break;
      let d; try { d = await book(kind, id); } catch(e) { st.err++; st.done++; continue; }
      if (st.run !== my) return;
      if (kind === "geez") d.ch.forEach((c, k) => c[1].forEach(v => { if (st.hits.length >= MAX) return;
        if (isG) { const f = fold(v[1]), i = f.indexOf(fq); if (i >= 0) st.hits.push({key:"geez:" + id, sec:k, h:`${name} ${c[0]}:${v[0]}`, s:snip(f, i, fq.length), g:1}); }
        else if (v[2]) { const i = v[2].toLowerCase().indexOf(fq); if (i >= 0) st.hits.push({key:"geez:" + id, sec:k, h:`${name} ${c[0]}:${v[0]}`, s:snip(v[2], i, fq.length)}); } }));
      else d.s.forEach((s, k) => s[1].forEach(p => { if (st.hits.length >= MAX) return; const i = p.toLowerCase().indexOf(fq); if (i >= 0) st.hits.push({key:"en:" + id, sec:k, h:`${name} · ${s[0]}`, s:snip(p, i, fq.length)}); }));
      st.done++; if (st.done % 4 === 0) draw();
    }
    if (st.run === my) { st.busy = false; draw(); }
  }
  function mark(s, q, g) { const e = H(s), qq = H(g ? fold(q) : q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); return qq ? e.replace(new RegExp(qq, "ig"), x => `<mark>${x}</mark>`) : e; }
  function draw() {
    const ov = document.getElementById("lsOv"); if (!ov || !st) return;
    const r = ov.querySelector(".ls-res"), q = st.q.trim();
    let h = "";
    if (q.length < 2) h = `<p class="note">Type a word in Ge'ez or English (at least 2 letters). Ge'ez searches the Ge'ez Bible; English searches the Bible's English and the English books.</p>`;
    else {
      h = `<p class="note">${st.busy ? `Searching… ${st.done} of ${st.of || "?"} books` : `${st.hits.length >= MAX ? "First " + MAX + " matches" : st.hits.length + " match" + (st.hits.length === 1 ? "" : "es")} in ${st.done} books`}${st.err ? ` · ${st.err} couldn't load (offline?)` : ""}</p>`;
      h += st.hits.map((x, i) => `<button class="rd-hit" data-lshit="${i}" style="display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--line);color:inherit;font:inherit;cursor:pointer"><b>${H(x.h)}</b><br><span class="${x.g ? "gz" : ""}">${mark(x.s, q, x.g)}</span></button>`).join("");
    }
    r.innerHTML = h;
  }
  function open(q) {
    close(); if (window.READER && READER.css) READER.css(); st = {q:q || "", scope:"all", hits:[], done:0, of:0};
    const ov = document.createElement("div"); ov.id = "lsOv"; ov.className = "rd-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Search all books");
    ov.innerHTML = `<div class="rd-top"><button data-ls="close" aria-label="Back">‹</button><b>Search all books</b></div><div class="rd-body">
      <input class="ls-q" type="search" placeholder="e.g. ሰላም or peace" value="${H(st.q)}" aria-label="Search all books" style="width:100%;font-size:18px;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);box-sizing:border-box">
      <div class="seg" style="margin:10px 0">${[["all","Everything"],["geez","Ge'ez Bible"],["en","English books"]].map(s => `<button data-lsscope="${s[0]}" aria-pressed="${s[0] === "all"}">${s[1]}</button>`).join("")}</div>
      <div class="ls-res"></div></div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector(".ls-q"); let t;
    inp.oninput = () => { st.q = inp.value; clearTimeout(t); st.run++; t = setTimeout(() => st.q.trim().length >= 2 ? run() : (st.busy = false, draw()), 450); };
    ov.onclick = e => { const b = e.target.closest("[data-ls],[data-lsscope],[data-lshit]"); if (!b) return;
      if (b.dataset.ls === "close") return close();
      if (b.dataset.lsscope) { st.scope = b.dataset.lsscope; ov.querySelectorAll("[data-lsscope]").forEach(x => x.setAttribute("aria-pressed", x === b)); if (st.q.trim().length >= 2) run(); return; }
      const x = st.hits[+b.dataset.lshit]; if (x && window.READER) { close(); READER.open(x.key, x.sec); } };
    if (st.q.trim().length >= 2) run(); else { draw(); inp.focus(); }
  }
  function close() { if (st) st.run = (st.run || 0) + 1; const o = document.getElementById("lsOv"); if (o) o.remove(); }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-lsopen]")) open(""); });
  return {open, close};
})();
