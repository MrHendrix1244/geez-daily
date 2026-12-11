// Zema school: ear training for the three modes (ግዕዝ · ዕዝል · አራራይ) using the Kidan recordings,
// Yared's signs with a quiz, and a progress summary for the Zema tab.
// Audio streams from ethiopianorthodox.org (same terms as Known zemas: nothing is copied into the app).
var ZTRAIN = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const A = () => ZEMA._api;
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const xp = n => { try { if (typeof window.award === "function") window.award(n); } catch(e) {} };
  const T = {kidan:null, load:"", mq:null, sq:null, cmp:null};
  const redraw = () => { const z = A().z; if (z.sub === "modes" || z.sub === "signs") A().draw(); };

  // ---------- the three modes ----------
  const MODES = [
    {id:"geez", g:"ግዕዝ", n:"Ge'ez", re:/ge+ze|geez/i},
    {id:"ezil", g:"ዕዝል", n:"Ezil", re:/ezil/i},
    {id:"araray", g:"አራራይ", n:"Araray", re:/araray/i},
  ];
  const norm = t => String(t || "").replace(/^[\d\s\-.]+/, "").replace(/ይ\s*\.\s*[ካሕ]\s*=?/g, "").replace(/[\s.\-=()፡።፣፤፥0-9፩-፼]/g, "").replace(/·.*$/, "");
  async function loadKidan() {
    if (T.kidan || T.load === "loading") return; T.load = "loading";
    try {
      const C = await (await fetch("data/zema/kidan.json")).json(), pool = [];
      C.groups.forEach(g => { const m = MODES.find(x => x.re.test(g[0])); if (!m) return;
        g[1].forEach(it => it[4].forEach((ph, k) => { if (ph[1] - ph[0] >= 5) pool.push({mode:m.id, title:it[0], url:C.base + it[1], o:it[3], ph, k, group:g[0], key:norm(it[0])}); })); });
      T.kidan = {page:C.page, pool}; T.load = "";
    } catch(e) { T.load = "Could not load the recordings list. Check your connection."; }
    redraw();
  }
  const play = (s, key) => A().playSrc(s.url, key, s.o + s.ph[0], s.o + Math.min(s.ph[1], s.ph[0] + 14) + 0.3).catch(() => {});
  function newModeQuiz() {
    const P = T.kidan.pool, qs = [];
    for (let i = 0; i < 10; i++) { const m = MODES[i % 3].id, opts = P.filter(x => x.mode === m && !qs.some(q => q.s === x)); qs.push({s:opts[Math.floor(Math.random() * opts.length)], ans:null}); }
    T.mq = {qs:shuffle(qs), i:0, right:0};
  }
  function sameWords(s) { // the same text sung in the other modes
    return MODES.filter(m => m.id !== s.mode).map(m => T.kidan.pool.find(x => x.mode === m.id && x.key && x.key === s.key && x.k === s.k) || T.kidan.pool.find(x => x.mode === m.id && x.key && x.key === s.key)).filter(Boolean);
  }
  function vModes() {
    if (!T.kidan) { loadKidan(); return `<p class="mute">${esc(T.load && T.load !== "loading" ? T.load : "Loading the Kidan recordings…")}</p>`; }
    const best = get("geez-modes-best", 0);
    let h = `<p class="mute">Zema is sung in three modes attributed to Saint Yared: <span class="gz">ግዕዝ</span> Ge'ez, <span class="gz">ዕዝል</span> Ezil and <span class="gz">አራራይ</span> Araray. The fastest way to learn them is to hear the same words in each mode, then test your ear. Your mergeta will explain when each is used.</p>`;
    // compare
    const pairs = []; const seen = new Set();
    T.kidan.pool.forEach(s => { if (!s.key || seen.has(s.key) || s.k !== 0) return; const o = sameWords(s); if (o.length) { seen.add(s.key); pairs.push([s].concat(o)); } });
    let cmpH = `<div class="card"><h3 style="margin-top:0">Same words, different mode</h3><p class="note" style="margin-top:0">Tap each mode and listen to how the melody changes.</p>${pairs.slice(0, 6).map((p, pi) => `<div style="padding:10px 0;border-top:1px solid var(--line)"><div class="gz" style="font-weight:700;margin-bottom:6px">${esc(p[0].title.replace(/^[\d\s\-.]+/, "").slice(0, 60))}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${MODES.map(m => { const s = p.find(x => x.mode === m.id); if (!s) return ""; const key = "zmc" + pi + m.id; return `<button class="chip ${A().playing(key) ? "on" : ""}" data-zm="cmp" data-p="${pi}" data-m="${m.id}" style="cursor:pointer">${A().playing(key) ? "■" : "▶"} <span class="gz">${m.g}</span> ${m.n}</button>`; }).join("")}</div></div>`).join("") || `<p class="mute">No matching texts found.</p>`}</div>`;
    T.pairs = pairs;
    // quiz
    const q = T.mq;
    if (!q) h += `<div class="card"><h3 style="margin-top:0">🎧 Which mode is this?</h3><p class="mute">10 short clips from Kidan. Listen and choose the mode.${best ? ` Your best: <b>${best}/10</b>.` : ""}</p><button class="btn" data-zm="mstart">Start</button></div>`;
    else if (q.i >= q.qs.length) { h += `<div class="card"><h3 style="margin-top:0">${q.right} of ${q.qs.length} correct</h3><p class="mute">${q.right >= 8 ? "Your ear knows the modes well." : q.right >= 5 ? "Good start. Go back to the comparisons above, then try again." : "Listen to the comparisons above a few times, then try again."}</p><button class="btn" data-zm="mstart">Try again</button></div>`; }
    else {
      const c = q.qs[q.i], m = MODES.find(x => x.id === c.s.mode), key = "zmq" + q.i;
      h += `<div class="card"><div class="note">Clip ${q.i + 1} of ${q.qs.length} · ${q.right} correct</div><h3>Which mode is this?</h3>
        <button class="btn ghost" data-zm="mplay">${A().playing(key) ? "■ Stop" : "▶ Play the clip"}</button>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px">${MODES.map(x => { const st = c.ans == null ? "" : x.id === c.s.mode ? "background:var(--green);color:#fff;border-color:var(--green)" : x.id === c.ans ? "background:var(--red);color:#fff;border-color:var(--red)" : "opacity:.6"; return `<button data-zm="mans" data-v="${x.id}" ${c.ans != null ? "disabled" : ""} style="padding:12px 6px;border-radius:12px;border:2px solid var(--line);background:var(--card);color:var(--ink);font-weight:700;cursor:pointer;${st}"><span class="gz" style="font-size:20px">${x.g}</span><br>${x.n}</button>`; }).join("")}</div>
        ${c.ans != null ? `<div style="margin-top:12px"><b>${c.ans === c.s.mode ? "✓ Right" : "✗ It was " + m.n}</b><div class="note gz">${esc(c.s.title)} · ${esc(c.s.group)}</div>${sameWords(c.s).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><span class="note">Same words in:</span>${sameWords(c.s).map(s => { const mm = MODES.find(x => x.id === s.mode); return `<button class="chip" data-zm="mother" data-v="${s.mode}" style="cursor:pointer">▶ ${mm.n}</button>`; }).join("")}</div>` : ""}<button class="btn" data-zm="mnext" style="margin-top:10px">${q.i + 1 < q.qs.length ? "Next clip ›" : "See result"}</button></div>` : ""}</div>`;
    }
    h += cmpH;
    h += `<p class="note">Recordings © <a href="${esc(T.kidan.page)}" target="_blank" rel="noopener">ethiopianorthodox.org</a>, streamed from their site. Modes are taken from the site's own section names.</p>`;
    return h;
  }

  // ---------- Yared's signs ----------
  // Descriptions are the commonly published ones; sources differ on several (see notes), so the mergeta's teaching comes first.
  // [Ge'ez name, Latin name, meaning, other views, written mark, related marks]. The marks are the Unicode "Ethiopic tonal marks"
  // (U+1390-U+1399, Unicode 4.1), whose character names are the sign names. Dirs and Anbir are written with Ge'ez letters, not a mark.
  const SIGNS = [
    ["ይዘት", "Yizet", "Emphasis: the marked syllable or word is sung with a stronger, accented attack. Often compared to staccato.", "", "\u1390", ""],
    ["ደረት", "Deret", "Low and deep, sung from the chest.", "", "\u1391", ""],
    ["ርክርክ", "Rikrik", "A repeated, wavering movement that prolongs the note. Often compared to a tremolo.", "", "\u1392", "\u1393 short rikrik"],
    ["ድፋት", "Difat", "The voice drops down low.", "Some describe pushing the voice down into the throat; others say it moves down about an octave.", "\u1394", ""],
    ["ጭረት", "Chiret", "A downward slide from one pitch to another (glissando).", "Some sources instead describe it as a louder passage on certain words.", "\u1396", ""],
    ["ቅናት", "Qinat", "A rising, emphasised ending on the final syllable, then a sudden stop.", "Fewer sources describe this one.", "\u1395", ""],
    ["ሂደት", "Hidet", "A sustained line that keeps moving forward, stretched out.", "One source compares it to speeding up, getting louder and sliding together.", "\u1397", "\u1398 deret-hidet (both together)"],
    ["ቁርጥ", "Qurt", "A clean cut: a long note broken off by holding the breath.", "", "\u1399", ""],
    ["ድርስ", "Dirs", "One of two signs thought to have been added after Yared's original eight.", "Ask your mergeta how it is sung in your tradition."],
    ["አንብር", "Anbir", "The other sign thought to have been added later.", "Ask your mergeta how it is sung in your tradition."],
  ];
  function newSignQuiz(only) {
    const pick = only && only.length ? SIGNS.filter(x => only.includes(x[1])) : SIGNS.slice(0, 8);
    const qs = shuffle(pick).map((s, i) => { const dir = i % 2; const wrong = shuffle(SIGNS.slice(0, 8).filter(x => x !== s)).slice(0, 3); return {s, dir, opts:shuffle([s].concat(wrong)), ans:null}; });
    T.sq = {qs, i:0, right:0, review:!!(only && only.length)};
  }
  function reviewSigns(names) { newSignQuiz(names); }
  function vSigns() {
    const best = get("geez-signs-best", 0), q = T.sq;
    let h = `<p class="mute">Saint Yared's notation marks how a word is sung. These are the ten signs usually listed, each with the mark written above the text (the large black symbol). In chant books they are small; here they are enlarged. Learn the names and what they ask of the voice, then check yourself. How each is performed differs between schools (ቤት), so your mergeta's teaching comes first.</p>`;
    if (q && q.i < q.qs.length) {
      const c = q.qs[q.i];
      h += `<div class="card"><div class="note">Question ${q.i + 1} of ${q.qs.length} · ${q.right} correct</div>
        ${c.dir ? `<h3>Which sign is this?</h3><p style="font-size:17px">${esc(c.s[2])}</p>` : `<h3>What does this sign ask of the voice?</h3>${c.s[4] ? `<div class="gz" style="font-size:64px;line-height:1">${c.s[4]}</div>` : ""}<div class="gz" style="font-size:30px;color:var(--red)">${c.s[0]}</div><div class="note">${c.s[1]}</div>`}
        <div style="display:grid;gap:8px;margin-top:12px">${c.opts.map((o, k) => { const st = c.ans == null ? "" : o === c.s ? "background:var(--green);color:#fff;border-color:var(--green)" : k === c.ans ? "background:var(--red);color:#fff;border-color:var(--red)" : "opacity:.6"; return `<button data-zm="sans" data-v="${k}" ${c.ans != null ? "disabled" : ""} style="text-align:left;padding:12px;border-radius:12px;border:2px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;${st}">${c.dir ? `<span class="gz" style="font-size:20px">${o[0]}</span> ${o[1]}` : esc(o[2])}</button>`; }).join("")}</div>
        ${c.ans != null ? `<button class="btn" data-zm="snext" style="margin-top:12px">${q.i + 1 < q.qs.length ? "Next ›" : "See result"}</button>` : ""}</div>`;
      return h;
    }
    if (q) h += `<div class="card"><h3 style="margin-top:0">${q.right} of ${q.qs.length} correct</h3><button class="btn" data-zm="sstart">Try again</button></div>`;
    else h += `<div class="card" style="display:flex;gap:12px;align-items:center"><div style="flex:1"><b>Check yourself</b><div class="note">8 questions${best ? ` · your best ${best}/8` : ""}</div></div><button class="btn" data-zm="sstart">Start quiz</button></div>`;
    h += SIGNS.map(s => `<div class="card" style="display:flex;gap:14px;align-items:flex-start"><div style="text-align:center;min-width:76px">${s[4] ? `<div class="gz" aria-label="written mark of ${s[1]}" style="font-size:64px;line-height:1;color:var(--ink)">${s[4]}</div>` : `<div class="note" style="font-size:12px;padding:6px 0">written with Ge'ez letters</div>`}<div class="gz" style="font-size:22px;color:var(--red);line-height:1.2">${s[0]}</div><div class="note">${s[1]}</div></div><div style="flex:1"><div>${esc(s[2])}</div>${s[3] ? `<div class="note" style="margin-top:4px">${esc(s[3])}</div>` : ""}${s[5] ? `<div class="note" style="margin-top:4px">Also written: <span class="gz" style="font-size:20px;color:var(--ink)">${s[5].slice(0, 1)}</span> ${esc(s[5].slice(2))}</div>` : ""}</div></div>`).join("");
    h += `<details class="card"><summary style="cursor:pointer;font-weight:700">Sources</summary><p class="note">Written marks: The Unicode Standard, Ethiopic Supplement block, U+1390–U+1399 "Ethiopic tonal marks" (unicode.org/charts/PDF/U1380.pdf). Descriptions are drawn from published overviews, which do not fully agree: Wikipedia, "Ethiopian chant" (en.wikipedia.org/wiki/Ethiopian_chant); Tadias Magazine, "St. Yared: the great Ethiopian composer" (tadias.com, 2007); Learn Amharic UK, "St Yared, father of church music" (learnamharic.co.uk); Zemedu &amp; Assabie, "Concatenative Hymn Synthesis from Yared Notations" (researchgate.net/publication/300022207). For depth: Shelemay, Jeffery &amp; Monson, "Oral and Written Transmission in Ethiopian Christian Chant", Early Music History 12 (1993).</p></details>`;
    return h;
  }

  // ---------- progress summary for the Zema home ----------
  function progress() {
    const H = get("geez-known-hist", {}), lines = Object.keys(H).length, wk = Date.now() - 7 * 864e5;
    let week = 0, tries = 0; Object.values(H).forEach(a => { tries += a.length; week += a.filter(x => x.t >= wk).length; });
    return {lines, week, tries, modes:get("geez-modes-best", 0), signs:get("geez-signs-best", 0)};
  }
  function hub() {
    const p = progress(), stat = (n, l) => `<div style="flex:1;text-align:center"><div style="font-size:22px;font-weight:800">${n}</div><div class="note">${l}</div></div>`;
    const tile = (zt, icon, t, sub, col) => `<button data-zt="${zt}" style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;text-align:left;padding:14px;border-radius:18px;border:0;background:var(--card);color:var(--ink);cursor:pointer;min-height:112px"><span style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:${col};color:#fff;font-size:19px">${icon}</span><b style="font-size:15px">${t}</b><span class="note" style="font-size:12px;line-height:1.3">${sub}</span></button>`;
    return `<div class="card" style="padding:12px 8px;display:flex">${stat(p.lines, "lines practised")}${stat(p.tries, "tries in all")}${stat(p.week, "tries this week")}</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:16px">
      ${tile("known", "♫", "Known zemas", "Echo, slow down and compare with 1,610 recorded lines", "var(--gold)")}
      ${tile("studio", "🎙", "My takes", "Recordings you kept: replay, rename, send to your priest", "#0e7c86")}
      ${tile("modes", "🎧", "Hear the modes", "Ge'ez, Ezil, Araray: compare and test your ear" + (p.modes ? ` · best ${p.modes}/10` : ""), "#6a3fb5")}
      ${tile("signs", "ፍ", "Yared's signs", "The ten signs and what they ask of the voice" + (p.signs ? ` · best ${p.signs}/8` : ""), "var(--red)")}
      ${tile("lab", "↗", "Pitch warm-ups", "Train your voice before singing", "#1f7a5a")}
      ${tile("quiz", "👂", "Ear check", "Hear small pitch steps, as in ornaments", "#2a6fb0")}
      ${tile("rhythm", "🥁", "Aquaquam rhythm", "Tap the beat of real recordings", "#8a5a2b")}
      </div>`;
  }

  function click(t) {
    const d = t.dataset; if (d.zm == null) return false;
    const a = d.zm;
    if (a === "cmp") { const p = (T.pairs || [])[+d.p], s = p && p.find(x => x.mode === d.m), key = "zmc" + d.p + d.m; if (!s) return true; if (A().playing(key)) A().stopPlay(); else play(s, key); return true; }
    if (a === "mstart") { A().stopPlay(); newModeQuiz(); redraw(); return true; }
    if (a === "mplay") { const q = T.mq, key = "zmq" + q.i; if (A().playing(key)) A().stopPlay(); else play(q.qs[q.i].s, key); return true; }
    if (a === "mans") { const q = T.mq, c = q.qs[q.i]; if (c.ans != null) return true; c.ans = d.v; if (c.ans === c.s.mode) q.right++; redraw(); return true; }
    if (a === "mother") { const q = T.mq, s = sameWords(q.qs[q.i].s).find(x => x.mode === d.v); if (s) play(s, "zmo"); return true; }
    if (a === "mnext") { A().stopPlay(); const q = T.mq; q.i++; if (q.i >= q.qs.length) { if (q.right > get("geez-modes-best", 0)) put("geez-modes-best", q.right); xp(q.right * 2); } redraw(); return true; }
    if (a === "sstart") { newSignQuiz(); redraw(); return true; }
    if (a === "sans") { const q = T.sq, c = q.qs[q.i]; if (c.ans != null) return true; c.ans = +d.v; const ok = c.opts[c.ans] === c.s; if (ok) q.right++; if (window.REVIEW) REVIEW.grade("sign:" + c.s[1], ok ? 3 : 1, {t:c.s[0] + " " + c.s[1]}); redraw(); return true; }
    if (a === "snext") { const q = T.sq; q.i++; if (q.i >= q.qs.length) { if (!q.review && q.right > get("geez-signs-best", 0)) put("geez-signs-best", q.right); xp(q.right * 2); } redraw(); return true; }
    return true;
  }
  return {vModes, vSigns, hub, click, progress, reviewSigns, _signs:SIGNS, _norm:norm, _T:T};
})();
