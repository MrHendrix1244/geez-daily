// Explore: one search across everything in the app (words, verses, Fathers, saints, theology, books, chants, videos),
// plus browse tiles. EXPLORE.open(query?)
var EXPLORE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const strip = h => String(h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const TYPES = {word:["Words","ቃ","#0b5e40"], verse:["Verses","✝","#3b2a73"], quote:["Fathers","✠","#8a5a06"], saint:["Saints","☦","#145a7a"], topic:["Theology","☩","#b8102a"], book:["Books","📖","#5c3d1e"], zema:["Chants","♫","#c98a06"], video:["Videos","▶","#111"]};
  const E = {q:"", type:"", el:null, zema:null, zemaLoading:false, word:null, limit:60};
  let items = null;
  const tr = g => (window.__geez ? __geez.translit(String(g).replace(/[፡።፣፤]/g, " ").replace(/\s+/g, " ").trim()) : "");
  function build() {
    const D = window.D || {}, out = [];
    (window.__geez && __geez.words ? __geez.words() : []).forEach(w => out.push({type:"word", g:w[0], t:w[1], sub:tr(w[0]), w}));
    (window.FEED_VERSES || []).forEach(v => out.push({type:"verse", g:v[4], t:v[5], sub:v[1] + " " + v[2] + ":" + v[3], go:() => window.READER && READER.open("geez:" + v[0])}));
    (D.theo || []).forEach(t => {
      out.push({type:"topic", g:t.g, t:t.t, sub:strip(t.sum).slice(0, 140), go:() => window.__geezOpenTopic && __geezOpenTopic(t.id)});
      (t.fathers || []).forEach(q => out.push({type:"quote", t:strip(q[0]), sub:q[1], go:() => window.__geezOpenTopic && __geezOpenTopic(t.id)}));
    });
    (D.fathers || []).forEach(f => out.push({type:"quote", g:f.g, t:f.n, sub:strip(f.why).slice(0, 140), go:() => window.__geezGo && __geezGo("theo")}));
    Object.entries(D.saints || {}).forEach(([k, s]) => out.push({type:"saint", g:s.g, t:s.n, sub:strip(s.b).slice(0, 140), go:() => window.__geez && __geez.openSaint(k)}));
    return out;
  }
  function dynamic() { // things that load later: books, videos, chants
    const out = [];
    const en = window.READER && READER.idx("en"); if (Array.isArray(en)) en.forEach(b => out.push({type:"book", t:b.t, sub:(b.shelf || "") + (b.note ? " · " + b.note : ""), go:() => READER.open("en:" + b.id)}));
    const gz = window.READER && READER.idx("geez"); if (Array.isArray(gz)) gz.forEach(b => out.push({type:"book", g:b.g, t:b.n + " (Ge'ez)", sub:"Ge'ez Bible", go:() => READER.open("geez:" + b.a)}));
    (window.HOME && HOME.items ? HOME.items() : []).forEach(v => out.push({type:"video", t:v.title, sub:v.channel || v.by || "", yt:v.yt, go:() => HOME.pin(v.id)}));
    (E.zema || []).forEach(z => out.push({type:"zema", g:z[3], t:z[4], sub:z[5], go:() => { if (window.ZKNOWN) ZKNOWN.select(z[0], z[1], z[2]); if (window.ZEMA) ZEMA.open("known"); window.__geezGo && __geezGo("zema"); }}));
    return out;
  }
  const norm = s => window.GEEZFOLD(String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, ""));
  function search() {
    if (!items) items = build();
    const all = items.concat(dynamic()), q = norm(E.q.trim());
    let list = E.type ? all.filter(x => x.type === E.type) : all;
    if (q) {
      const words = q.split(/\s+/);
      list = list.map(x => { const hay = norm([x.g, x.t, x.sub, x.g ? tr(x.g) : ""].join(" ")); if (!words.every(w => hay.includes(w))) return null;
        const head = norm(x.t + " " + (x.g || "")); return [x, (head.startsWith(q) ? 3 : head.includes(q) ? 2 : 1) + (x.type === "word" ? .5 : 0)]; }).filter(Boolean).sort((a, b) => b[1] - a[1]).map(a => a[0]);
    } else if (E.type) { const seed = Math.floor(Date.now() / 864e5); list = list.slice().sort((a, b) => ((a.t.length * 31 + seed) % 97) - ((b.t.length * 31 + seed) % 97)); }
    return list;
  }
  function css() {
    if (document.getElementById("exCss")) return;
    const st = document.createElement("style"); st.id = "exCss";
    st.textContent = `.ex-ov{position:fixed;inset:0;z-index:70;background:var(--bg);color:var(--ink);display:flex;flex-direction:column}
.ex-top{display:flex;gap:8px;align-items:center;padding:calc(env(safe-area-inset-top,0px) + 10px) 16px 10px;border-bottom:1px solid var(--line)}
.ex-top input{flex:1;min-width:0;font-size:16px;padding:12px 14px;border-radius:14px;border:0;background:var(--card);color:var(--ink)}
.ex-top button{background:none;border:0;color:var(--ink);font-weight:700;font-size:16px;cursor:pointer;padding:8px}
.ex-body{flex:1;overflow-y:auto;padding:12px 16px calc(env(safe-area-inset-bottom,0px) + 24px)}
.ex-chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:10px;scrollbar-width:none}.ex-chips::-webkit-scrollbar{display:none}
.ex-chips button{flex:none;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:99px;padding:7px 13px;font-weight:700;cursor:pointer}.ex-chips button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ex-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:4px}
.ex-tile{aspect-ratio:1;border:0;border-radius:6px;color:#fff;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;padding:10px;text-align:left;font-weight:800;font-size:15px;position:relative;overflow:hidden}
.ex-tile.big{grid-column:span 2;grid-row:span 2;font-size:22px}.ex-tile .i{position:absolute;top:8px;left:10px;font-size:28px;opacity:.9}.ex-tile .gz{font-size:30px;position:absolute;top:30%;left:10px;right:10px;opacity:.95;font-weight:400;line-height:1.2}
.ex-row{display:flex;gap:12px;align-items:flex-start;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--line);padding:12px 0;color:inherit;font:inherit;cursor:pointer}
.ex-ic{width:44px;height:44px;border-radius:12px;flex:none;display:grid;place-items:center;color:#fff;font-size:20px;background-size:cover;background-position:center}
.ex-row b{display:block;line-height:1.3}.ex-row .gz{color:var(--red);font-size:18px;display:block}.ex-row small{color:var(--mute);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ex-word{background:var(--card);border-radius:18px;padding:18px;margin:6px 0 14px}`;
    document.head.appendChild(st);
  }
  function tiles() {
    const D = window.D || {}, v = (window.FEED_VERSES || [])[Math.floor(Date.now() / 864e5) % Math.max(1, (window.FEED_VERSES || []).length)];
    const t = (type, label, sub, cls, extra) => `<button class="ex-tile ${cls || ""}" data-extype="${type}" style="background:linear-gradient(160deg,${TYPES[type][2]},#0d0b0a)"><span class="i">${TYPES[type][1]}</span>${extra || ""}<span>${label}</span><span style="font-weight:500;font-size:12px;opacity:.8">${sub}</span></button>`;
    return `<div class="ex-grid">${t("verse", "Verses", "Ge'ez with English", "big", v ? `<span class="gz">${esc(v[4].split(" ").slice(0, 6).join(" "))}</span>` : "")}${t("quote", "Fathers", "Quotes & sources")}${t("saint", "Saints", Object.keys(D.saints || {}).length + " lives")}
      ${t("zema", "Chants", "1,600 recordings")}${t("topic", "Theology", (D.theo || []).length + " topics")}${t("book", "Books", "Library")}${t("word", "Words", "Every word in the course", "big", `<span class="gz">ቃለ ሕይወት</span>`)}${t("video", "Videos", "From the feed")}</div>`;
  }
  function rowHtml(x, k) {
    const T = TYPES[x.type], ic = x.yt ? `<span class="ex-ic" style="background-image:url('https://i.ytimg.com/vi/${esc(x.yt)}/default.jpg')"></span>` : `<span class="ex-ic" style="background:${T[2]}">${T[1]}</span>`;
    return `<button class="ex-row" data-exi="${k}">${ic}<span style="min-width:0;flex:1">${x.g ? `<span class="gz">${esc(x.g)}</span>` : ""}<b>${esc(x.t)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span></button>`;
  }
  function wordCard(x) { const w = x.w; return `<div class="ex-word"><div class="gz" style="font-size:54px;color:var(--red);line-height:1.2">${esc(w[0])}</div><div style="font-style:italic;color:var(--mute)">${esc(tr(w[0]))}</div><div style="font-size:20px;font-weight:700;margin:6px 0 12px">${esc(w[1])}</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-exsharew="1">↗ Share as image</button><button class="btn ghost" data-exwclose="1">Close</button></div></div>`; }
  function body() {
    if (E.type === "zema" || (E.q && !E.zema)) loadZema();
    const chips = `<div class="ex-chips"><button data-extype="" aria-pressed="${!E.type}">All</button>${Object.entries(TYPES).map(([k, v]) => `<button data-extype="${k}" aria-pressed="${E.type === k}">${v[0]}</button>`).join("")}</div>`;
    if (!E.q && !E.type) return chips + tiles();
    const list = search(); E.list = list;
    const note = E.type === "zema" && !E.zema ? `<p class="mute">Loading chants…</p>` : E.type === "book" && !Array.isArray(window.READER && READER.idx("en")) ? `<p class="mute">Loading the library…</p>` : "";
    return chips + (E.word ? wordCard(E.word) : "") + note + (list.length ? `<div class="note" style="margin:2px 0 4px">${list.length > E.limit ? "Showing " + E.limit + " of " + list.length : list.length + " result" + (list.length === 1 ? "" : "s")}</div>` + list.slice(0, E.limit).map(rowHtml).join("") + (list.length > E.limit ? `<button class="btn ghost wide" data-exmore="1" style="margin-top:12px">Show more</button>` : "") : (note ? "" : `<p class="mute" style="margin-top:20px">Nothing found for “${esc(E.q)}”. Try English or Ge'ez, e.g. “Mary”, “ማርያም”, “Cyril”, “misbak”.</p>`));
  }
  function loadZema() { if (E.zema || E.zemaLoading || !window.ZKNOWN) return; E.zemaLoading = true; ZKNOWN.catalog().then(z => { E.zema = z; draw(); }).catch(() => { E.zemaLoading = false; }); }
  function draw() { if (!E.el) return; const b = E.el.querySelector(".ex-body"), y = b.scrollTop; b.innerHTML = body(); b.scrollTop = y; }
  function open(q) {
    css(); close(); if (window.HOME && HOME.pause) HOME.pause();
    if (window.READER) { READER.idx("en"); READER.idx("geez"); }
    E.q = q || ""; E.type = ""; E.word = null; E.limit = 60;
    const ov = document.createElement("div"); ov.className = "ex-ov"; ov.id = "exOv";
    ov.innerHTML = `<div class="ex-top"><input id="exQ" type="search" placeholder="Search words, verses, saints, chants…" autocomplete="off" enterkeyhint="search" value="${esc(E.q)}"><button data-exclose="1">Cancel</button></div><div class="ex-body"></div>`;
    document.body.appendChild(ov); E.el = ov; draw();
    ov.addEventListener("click", click);
    ov.querySelector("#exQ").addEventListener("input", e => { E.q = e.target.value; E.word = null; E.limit = 60; clearTimeout(E.t); E.t = setTimeout(draw, 120); });
    let tries = 0; const poll = setInterval(() => { if (!E.el || ++tries > 20) return clearInterval(poll); if (E.q || E.type) draw(); }, 1500); // books and videos arrive later
  }
  function click(e) {
    const t = e.target.closest("[data-exclose],[data-extype],[data-exi],[data-exmore],[data-exsharew],[data-exwclose]"); if (!t) return; const d = t.dataset;
    if (d.exclose) return close();
    if (d.extype != null) { E.type = d.extype; E.word = null; E.limit = 60; draw(); E.el.querySelector(".ex-body").scrollTop = 0; return; }
    if (d.exmore) { E.limit += 60; return draw(); }
    if (d.exwclose) { E.word = null; return draw(); }
    if (d.exsharew && E.word && window.SHARECARD) { const w = E.word.w; return SHARECARD.share({label:"Ge'ez word", geez:w[0], tr:tr(w[0]), text:w[1]}); }
    if (d.exi != null) { const x = E.list[+d.exi]; if (!x) return; if (x.type === "word") { E.word = x; draw(); E.el.querySelector(".ex-body").scrollTop = 0; return; } close(); try { x.go(); } catch(err) {} }
  }
  function close() { if (!E.el) return; E.el.remove(); E.el = null; if (window.HOME && HOME.resume) HOME.resume(); }
  document.addEventListener("click", e => { if (e.target.closest("[data-explore]")) { e.stopPropagation(); open(); } }, true);
  return {open, close};
})();
