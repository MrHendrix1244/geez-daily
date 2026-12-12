// Known zemas: practise against published recordings (ethiopianorthodox.org).
// The audio is NOT copied into the app: it streams from the source site. The app ships only titles, the source address
// and melody lines (pitch contours) measured from the recordings with the same detector used on your voice, so scores
// compare like with like. Data: data/zema/index.json, <cat>.json (titles, phrases), <cat>-<n>.json (contours).
var ZKNOWN = (function(){
  const K = {idx:null, cats:{}, chunks:{}, cat:null, g:0, i:0, ph:0, busy:"", msg:"", res:null, rec:false, load:"", rate:1, rep:0, gap:2, ab:null, echo:false, blob:null, tok:0, drill:false};
  try { const o = JSON.parse(localStorage.getItem("geez-known-opts") || "{}"); if (o.rate) K.rate = o.rate; if (o.rep != null) K.rep = o.rep; if (o.gap) K.gap = o.gap; } catch(e) {}
  const saveOpts = () => { try { localStorage.setItem("geez-known-opts", JSON.stringify({rate:K.rate, rep:K.rep, gap:K.gap})); } catch(e) {} };
  const POS = () => { try { return JSON.parse(localStorage.getItem("geez-known-pos") || "{}"); } catch(e) { return {}; } };
  const savePos = (u, t) => { try { const p = POS(); if (t > 5) p[u] = Math.round(t); else delete p[u]; const k = Object.keys(p); if (k.length > 60) delete p[k[0]]; localStorage.setItem("geez-known-pos", JSON.stringify(p)); } catch(e) {} };
  try { Object.assign(K, JSON.parse(localStorage.getItem("geez-known-sel") || "{}")); } catch(e) {}
  const A = () => ZEMA._api, esc = s => A().esc(s);
  const save = () => { try { localStorage.setItem("geez-known-sel", JSON.stringify({cat:K.cat, g:K.g, i:K.i, ph:K.ph})); } catch(e) {} };
  const hist = () => { try { return JSON.parse(localStorage.getItem("geez-known-hist") || "{}"); } catch(e) { return {}; } };
  const redraw = () => { if (A().z.sub === "known") A().draw(); };
  const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });

  // contour string → array of midi*10 (-1 = silence). See scripts/zbuild.py for the format.
  const ALPH = []; for (let c = 36; c < 127; c++) if (c !== 92) ALPH.push(String.fromCharCode(c)); ALPH.length = 90;
  const AI = {}; ALPH.forEach((ch, k) => AI[ch] = k);
  function dec(s) { const out = []; let prev = 0; for (let i = 0; i < s.length;) { const ch = s[i]; if (ch === "!") { out.push(-1); i++; continue; } if (ch === "#") { prev = AI[s[i+1]] * 90 + AI[s[i+2]]; i += 3; } else { prev += AI[ch] - 43; i++; } out.push(prev); } return out; }

  // Ethiopian calendar (Amete Mihret), via Julian day number
  function ethToday() {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    const jdn = day + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
    const r = (jdn - 1723856) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460);
    return {year:4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460), month:Math.floor(n / 30) + 1, day:(n % 30) + 1};
  }
  // group names spell the months many ways (Meskerem, Mekerem, tikemet, ...): one pattern per month, in calendar order
  const MONRX = [/m[ae]s?ke?r?e+m|mekerem|መስከረም/i, /ti?e?k[ie]?me?t|ጥቅምት/i, /hidar|ኅዳር|ህዳር/i, /tah?e?sa?s|ታኅሣሥ|ታህሳስ/i, /\bt[ie]r\b|ጥር/i, /yekatit|የካቲት/i, /megabit|መጋቢት/i,
    /mi?y?azi?y?a|ሚያዝያ/i, /g[ie]nbot|ግንቦት/i, /\bsene\b|ሰኔ/i, /hamle|ሐምሌ/i, /nehas+e|ነሐሴ/i, /pagume|ጳጉሜ/i];
  const monthGroups = C => { const r = MONRX[ethToday().month - 1]; return C.groups.map((g, k) => r.test(g[0]) ? k : -1).filter(k => k >= 0); };
  const MONTHS = ["Meskerem","Tikimt","Hidar","Tahsas","Tir","Yekatit","Megabit","Miyazya","Ginbot","Sene","Hamle","Nehase","Pagume"];

  function ensure() {
    if (!K.idx && !K.load) { K.load = "idx"; getJSON("data/zema/index.json").then(j => { K.idx = j; K.load = ""; if (!K.cat || K.cat === "mezmur" || !j.cats.some(c => c.cat === K.cat)) K.cat = j.cats[0].cat; redraw(); }).catch(e => { K.load = ""; K.msg = "Could not load the zema list (" + e.message + "). Check your connection."; redraw(); }); return; }
    if (K.idx && K.cat && !K.cats[K.cat] && K.load !== "cat:" + K.cat) { const c = K.cat; K.load = "cat:" + c; getJSON("data/zema/" + c + ".json").then(j => { K.cats[c] = j; K.load = ""; if (!j.groups[K.g]) { K.g = 0; K.i = 0; K.ph = 0; } if (!j.groups[K.g][1][K.i]) { K.i = 0; K.ph = 0; } if (c === "misbak" && K.wantToday) applyToday(j); redraw(); }).catch(e => { K.load = ""; K.msg = "Could not load " + c + " (" + e.message + ")."; redraw(); }); }
  }
  function todayIdx(C) { const e = ethToday(), m = MONTHS[e.month - 1], gi = C.groups.findIndex(g => g[0].startsWith(m) && /yearly/.test(g[0])), ii = gi < 0 ? -1 : C.groups[gi][1].findIndex(x => x[0].startsWith(m + " " + e.day + " ")); return gi >= 0 && ii >= 0 ? [gi, ii] : null; }
  function applyToday(C) { K.wantToday = false; const t = todayIdx(C); if (t) { K.g = t[0]; K.i = t[1]; K.ph = 0; K.res = null; save(); } }
  function item() { const C = K.cats[K.cat]; if (!C) return null; const g = C.groups[K.g]; if (!g) return null; const it = g[1][K.i]; if (!it) return null; const url = /^https?:/.test(it[1]) ? it[1] : C.base + it[1], tx = textRow(url), tph = tx && tx.status === "published" && tx.lines.length ? tx.lines.map(l => [l.t0, l.t1]) : null; return {C, g:g[0], title:it[0], url, dur:it[2], o:it[3], ph:tph || it[4], auto:it[4], k:it[5], rel:it[1], st:it[6] || 0}; }
  // ---------- words and line timings (update-12: zema_texts), written by priests, published by a verified priest ----------
  const sb = () => window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().signedIn && GEEZ_ACCOUNT.sb;
  const TX = {};
  function textRow(url) {
    if (TX[url] !== undefined) return TX[url] && TX[url].row;
    TX[url] = null; if (!sb()) return null;
    sb().from("zema_texts").select("*").eq("item_key", url).maybeSingle().then(async ({data, error}) => {
      if (error) { TX[url] = {row:null, missing:/zema_texts|relation|schema/i.test(error.message)}; return; }
      let who = ""; if (data && data.status === "published") { const r = await sb().rpc("zema_text_reviewer", {k:url}); who = r.data || ""; }
      TX[url] = {row:data, who}; if (data) redraw();
    }).catch(() => {});
    return null;
  }
  // Misbak words found in the app's Ge'ez Psalter by the title's opening words (scripts/build-misbak-words.py)
  // Words found automatically from the title's opening words: Misbak in the app's Ge'ez Psalter
  // (scripts/build-misbak-words.py), Aquaquam in Mahlete Tsige and Kidan in Tselote Kidan (scripts/build-zema-words.py)
  const FCATS = ["misbak", "aquaquam", "kidan", "tsige", "digua", "aqfeast", "zimare", "mewaseat", "meeraf", "mezaq", "wereb", "webmez"], FW = {}, fwLoad = {};
  let PSW = null; // kept for older checks: set once the current category's words have loaded
  function fwGet(cat) {
    if (FW[cat]) return FW[cat];
    if (!fwLoad[cat]) { fwLoad[cat] = true; getJSON("data/zema/" + cat + "-words.json").then(j => { FW[cat] = j; if (cat === K.cat) PSW = j; redraw(); }).catch(() => { FW[cat] = {}; }); }
    return null;
  }
  function psalter(it) {
    if (!it || !FCATS.includes(K.cat)) return null;
    const W = fwGet(K.cat); if (!W) return null; PSW = W;
    const m = W[it.rel]; if (!m) return null;
    return K.cat === "misbak" ? {ps:m[0], v:m[1], lines:m[2], label:"Psalm " + m[0] + ":" + m[1] + ", Ge'ez Psalter"} : {lines:m[1], label:m[0]};
  }
  // the words to sing: [{g, ph}] where ph is the recording line it belongs to (null when it can't be tied to one)
  function words(it) {
    const t = TX[it.url], row = t && t.row;
    if (row && row.lines.length && (row.status === "published" || canEdit()) && row.lines.some(l => (l.g || "").trim())) return {src:"priest", row, who:t.who, lines:row.lines.map((l, i) => ({g:l.g || "", en:l.en || "", ph:i}))};
    const p = psalter(it); if (!p) return null;
    const tie = p.lines.length === it.ph.length;   // only tie lines to recording lines when the counts agree
    return {src:"psalter", ps:p.ps, v:p.v, label:p.label, lines:p.lines.map((g, i) => ({g, en:"", ph:tie ? i : null}))};
  }
  // big words in the singing card: the current line when it is known, otherwise all lines
  // singing along with the recording: scored only with headphones, because a phone's microphone otherwise hears the recording
  function alongBox() {
    let hp = null; try { hp = localStorage.getItem("geez-along-hp"); } catch(e) {}
    if (K.askHp) return `<div role="group" aria-label="Headphones" style="margin:0 0 12px;padding:12px;border-radius:12px;border:2px solid var(--gold)"><b>Are you wearing headphones?</b><p class="note" style="margin:4px 0 10px">Singing along plays the line while you sing. Without headphones the microphone hears the recording as well as you, so the app can't score you fairly.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-zk="hp" data-v="1">🎧 Yes: sing along and score me</button><button class="btn ghost" data-zk="hp" data-v="0">No: just sing along</button></div></div>`;
    if (K.alongPlay) return `<p class="note" role="status" style="margin:0 0 10px">🎧 Sing along now. No score without headphones. <button data-zk="hpreset" style="border:0;background:none;padding:0;color:var(--red);font:inherit;text-decoration:underline;cursor:pointer">I have headphones</button></p>`;
    return hp != null ? `<p class="note" style="margin:0 0 10px">Sing along: ${hp === "1" ? "with headphones, scored" : "without headphones, not scored"} · <button data-zk="hpreset" style="border:0;background:none;padding:0;color:var(--red);font:inherit;text-decoration:underline;cursor:pointer">change</button></p>` : "";
  }
  function singWords(it) {
    const W = words(it); if (!W) return "";
    const cur = W.lines.filter(l => l.ph === K.ph), show = cur.length ? cur : W.lines;
    return `<div style="margin:0 0 12px;padding:10px 12px;border-radius:12px;background:var(--bg);border:1px solid var(--line)"><div class="note" style="margin-bottom:4px">${cur.length ? "Words of line " + (K.ph + 1) : "Words to sing"}${W.src === "psalter" ? ` · ${esc(W.label)}` : ""}</div>${show.map(l => `<div class="gz" lang="gez" style="font-size:24px;line-height:1.55;font-weight:600">${esc(l.g)}</div>${l.en ? `<div class="note">${esc(l.en)}</div>` : ""}`).join("")}</div>`;
  }
  // lines for the Sing screen: a priest's timed words (exact line timings) or the Psalter words spread over the recording's lines
  // Words a singer added for a mezmur on this phone (synced with their account): {url: {lines:[{a?, b?, g}], at}}.
  // a/b are seconds on the recording's own clock when the words were tapped along; without them they are spread out.
  const MW = "geez-mez-words";
  const myWords = url => { try { return (JSON.parse(localStorage.getItem(MW) || "{}"))[url] || null; } catch(e) { return null; } };
  function saveMyWords(url, lines) { let o = {}; try { o = JSON.parse(localStorage.getItem(MW) || "{}"); } catch(e) {} o[url] = {lines, at:Date.now()}; localStorage.setItem(MW, JSON.stringify(o)); if (window.SYNC) SYNC.soon(); }
  function editWords(it) {
    const m = myWords(it.url);
    SING.timeWords({title:it.title, src:it.url, text:m ? m.lines.map(l => l.g).join("\n") : "", untimed:true, saveLabel:"Save the words",
      blurb:"Include a chorus each time it is sung. They are saved on this phone (and your account, if signed in) and shown only to you.",
      onSave:async lines => { saveMyWords(it.url, lines); setTimeout(() => openSing(it), 60); }});
  }
  function singLines(it) {
    const m = myWords(it.url);
    if (m && m.lines.length && window.SING) {
      if (m.lines.every(l => l.a != null)) return {lines:m.lines.map(l => ({a:Math.max(0, l.a - it.o), b:l.b - it.o, g:l.g})).filter(l => l.b > l.a), approx:false, source:"Your words"};
      return {lines:SING.distribute(m.lines.map(l => l.g), it.ph), approx:true, source:"Your words (timing approximate: tap along to fix it)"};
    }
    const W = words(it); if (!W || !window.SING) return null;
    if (K.cat === "webmez" && W.src !== "priest") return {lines:mezLines(W.lines.map(l => l.g), it.auto), approx:true, source:"Words from " + W.label + " (spread over the recording by length, so the timing is approximate)"};
    if (W.src === "priest") return {lines:W.row.lines.filter(l => (l.g || "").trim()).map(l => ({a:l.t0, b:l.t1, g:l.g, en:l.en || "", m:l.m || null})), approx:false, source:W.row.source || "", who:"reviewed by " + (W.who || "a priest")};
    return {lines:SING.distribute(W.lines.map(l => l.g), it.auto), approx:true, source:K.cat === "webmez" ? "Words from " + W.label + " (spread over the recording, so the timing is approximate)" : W.label + " (found automatically)"};
  }
  // Mezmur words onto the recording's lines, whole text lines only: "አዝ" (chorus) is expanded to the first stanza,
  // a line marked /2/ or (፪) counts twice as long; a recording line with no new text keeps the line before (often a repeat).
  function mezLines(text, phrases) {
    const st = []; let cur = []; text.forEach(l => { if (!l) { if (cur.length) st.push(cur); cur = []; } else cur.push(l); }); if (cur.length) st.push(cur);
    const chorus = st[0] || [], isAz = l => /^አዝ[\s.…:።፡-]*$/.test(l.trim()), L = [];
    text.forEach(l => { if (!l) return; if (isAz(l)) L.push(...chorus); else L.push(l); });
    if (!L.length || !phrases.length) return [];
    const rep = l => { const m = l.match(/[/(]\s*([2-9]|[፪-፱])\s*[/)]/); return m ? ("23456789".indexOf(m[1]) + 2 || "፪፫፬፭፮፯፰፱".indexOf(m[1]) + 2) : 1; };
    const w = L.map(l => Math.max(1, l.replace(/[^ሀ-፿]/g, "").length) * rep(l)), tot = w.reduce((a, b) => a + b, 0);
    const durs = phrases.map(p => p[1] - p[0]), D = durs.reduce((a, b) => a + b, 0) || 1, out = phrases.map(p => ({a:p[0], b:p[1], g:[]}));
    let acc = 0, k = 0, edge = durs[0] / D;
    L.forEach((l, i) => { const mid = (acc + w[i] / 2) / tot; while (k < phrases.length - 1 && mid > edge) { k++; edge += durs[k] / D; } out[k].g.push(l); acc += w[i]; });
    let last = ""; return out.map(o => { const g = o.g.join("  ·  "); if (g) last = g; return {a:o.a, b:o.b, g:g || last}; });
  }
  // the recording's own scale (pitches it uses), from its whole melody line; once per recording
  const SCALES = {};
  function scaleFor(it) { return SCALES[it.url] || (SCALES[it.url] = contourOf(it).then(c => A().scaleOf(A().decC(octFix(c))))); }
  // what the app estimated for a take, kept with it so a teacher's blind rating can be compared later (validate.js):
  // overall score, and which quarters of the line held a flagged note (missed, >= 50 cents off, or far too long/short)
  function estOf(r) {
    const D = r.lineDur || 1, parts = [...new Set(A().noteIssues(r, r.scale).map(x => Math.min(3, Math.floor((x.n.t0 + x.n.t1) / 2 / D * 4))))].sort();
    const ns = A().noteSummary(r);
    return {overall:Math.round(r.overall), v:2, parts, notes:ns ? [ns.ok, ns.of] : null};
  }
  function openSing(it, line) {
    let D = singLines(it); if (!D || !D.lines.length) D = {lines:it.ph.map(p => ({a:p[0], b:p[1], g:""})), approx:false, source:""};
    SING.open({title:it.title, who:"the recording", src:it.url, offset:it.o, lines:D.lines, approx:D.approx, source:D.source, intro:it.st > 0 ? {skip:it.st, from:0} : null, startLine:line, reopen:{k:"k", cat:K.cat, g:K.g, i:K.i},
      score:async (i, take) => {
        const l = D.lines[i]; if (!take.contour) return null;
        const fv = octFix(take.contour.map(q => q[1] == null ? -1 : Math.round(q[1] * 10))), att = take.contour.map((q, k) => [q[0], fv[k] < 0 ? null : fv[k] / 10]);
        const ref = await refAt(it, l.a, l.b), res = A().detailed(ref, att); if (res.err) return {err:res.err};
        res.scale = await scaleFor(it).catch(() => null); const lead = ref.lead || 0, f = x => (x + lead).toFixed(2);
        return {overall:res.overall, tip:A().tip(res), est:estOf(res), html:A().observe(res, {who:"the recording", noScore:true, scale:res.scale, seg:(a, b) => `data-sing="seg" data-a="${f(a)}" data-b="${f(b)}"`})};
      },
      ref:async i => refAt(it, D.lines[i].a, D.lines[i].b),
      key:"k:" + it.url, onWords:K.cat === "mezmur" ? () => editWords(it) : null});
  }
  const me = () => (window.SOCIAL && SOCIAL.me && SOCIAL.me()) || {};
  const isAdmin = () => !!(window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().admin);
  const canEdit = () => isAdmin() || me().role === "priest", canPublish = () => isAdmin() || (me().role === "priest" && me().verified);
  function textBox(it) {
    const t = TX[it.url], row = t && t.row;
    if (K.edit && K.edit.url === it.url) return editor(it);
    if (!row || !row.lines.length || (row.status !== "published" && !canEdit())) {
      const W = words(it), add = canEdit() && sb() ? `<button class="btn ghost" data-zk="edittext" style="min-height:38px;margin:8px 0 0">✎ ${W ? "Correct and time these words, add milikit" : "Add the words, timings and milikit"}</button>` : "";
      if (!W) return add;
      return `<div class="card" style="background:var(--bg);margin:10px 0 0;padding:10px 12px"><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><b style="flex:1">Words</b><span class="note">${esc(W.label)}</span></div>
        <div style="display:grid;gap:2px;margin-top:6px">${W.lines.map(l => `<div class="gz" lang="gez" style="font-size:20px;line-height:1.5;padding:4px 8px;border-radius:10px;background:${l.ph === K.ph ? "color-mix(in srgb,var(--gold) 22%,transparent)" : "transparent"}">${esc(l.g)}</div>`).join("")}</div>
        <p class="note" style="margin:6px 0 0">${K.cat === "misbak" ? `Found automatically in the app's Ge'ez Psalter from the title's opening words (Ge'ez psalm numbering). A Misbak is usually these three lines; singers may repeat or lengthen words.${W.lines.some(l => l.ph != null) ? "" : " The lines are not tied to the recording's lines, so none is highlighted."} Check with your priest.` : `Found automatically: the title's opening words were looked up in ${esc(W.label)}, and the words run to the end of that stanza. The singers may repeat lines or sing only part, and the lines are spread over the recording, so the highlight is approximate. Check with your priest.`}</p>${add}</div>`;
    }
    return `<div class="card" style="background:var(--bg);margin:10px 0 0;padding:10px 12px"><div style="display:flex;align-items:baseline;gap:8px"><b style="flex:1">Words</b><span class="note">${row.status === "published" ? "✓ Reviewed by " + esc(t.who || "a priest") : "Draft, not yet reviewed"}</span></div>
      <div id="zk_lines" style="display:grid;gap:2px;margin-top:6px">${row.lines.map((l, i) => `<button data-zk="ph" data-v="${i}" id="zkl-${i}" style="text-align:left;border:0;border-radius:10px;padding:6px 8px;cursor:pointer;color:var(--ink);background:${i === K.ph ? "color-mix(in srgb,var(--gold) 22%,transparent)" : "transparent"}"><span class="gz" style="font-size:18px;line-height:${l.m && Object.keys(l.m).length ? 2.1 : 1.5}">${l.g ? marked(l) : "…"}</span>${l.en ? `<br><span class="note">${esc(l.en)}</span>` : ""}</button>`).join("")}</div>${row.lines.some(l => l.m && Object.keys(l.m).length) ? "" : `<p class="note" style="margin:6px 0 0">No milikit written for this recording yet.${canEdit() ? " Tap ✎ Edit, then a word, to add them from your book." : " A priest can add them from their book."}</p>`}
      ${row.source ? `<p class="note" style="margin:6px 0 0">Source: ${esc(row.source)}</p>` : ""}${canEdit() && (row.status !== "published" || canPublish()) ? `<button class="btn ghost" data-zk="edittext" style="min-height:36px;margin-top:6px">✎ Edit</button>` : ""}</div>`;
  }
  // Yared's signs over the words. A line may carry m: {wordIndex: marks}; words are split like the Sing screen (spaces and ፡).
  // The marks are the Unicode Ethiopic tonal marks; a priest or mergeta places them in the words editor, and they are
  // reviewed and published with the words. The app never guesses them.
  const MARKS = [["\u1390", "ይዘት"], ["\u1391", "ደረት"], ["\u1392", "ርክርክ"], ["\u1393", "short ርክርክ"], ["\u1394", "ድፋት"], ["\u1395", "ቅናት"], ["\u1396", "ጭረት"], ["\u1397", "ሂደት"], ["\u1398", "ደረት-ሂደት"], ["\u1399", "ቁርጥ"]];
  // v133: besides the ten marks, a priest can write the letter milikit (small Ge'ez letters, a melodic phrase each)
  // exactly as in their book. Kept in the same string: letters first, then up to two marks.
  const isMark = c => c >= "\u1390" && c <= "\u1399", MLOK = /[\u1200-\u137F:፡\-—]/u;
  const mSplit = v => { const a = [...String(v || "")]; return {lt:a.filter(c => !isMark(c)).join(""), mk:a.filter(isMark).join("")}; };
  const wsplit = g => String(g || "").split(/[\s፡]+/).filter(Boolean);
  const marked = (l, size) => { const m = l.m || {}; return wsplit(l.g).map((w, k) => m[k] ? `<ruby>${esc(w)}<rt style="font-size:${size || ".85em"};color:var(--red);font-weight:400">${esc(m[k])}</rt></ruby>` : esc(w)).join(" "); };
  function signRow(l, i) {
    const E = K.edit, W = wsplit(l.g); if (!W.length) return "";
    const pk = E.pick && E.pick.i === i ? E.pick.k : -1, m = l.m || {};
    return `<div style="margin-top:6px"><span class="note">Milikit: tap a word, then write its letters as in your book and/or pick a mark</span><div class="gz" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">${W.map((w, k) => `<button data-zk="spick" data-i="${i}" data-v="${k}" aria-pressed="${pk === k}" style="min-height:40px;padding:2px 8px;border-radius:10px;border:1px solid ${pk === k ? "var(--red)" : "var(--line)"};background:var(--card);color:var(--ink);font:inherit;font-size:17px;cursor:pointer;line-height:1.1">${m[k] ? `<span style="display:block;color:var(--red);font-size:20px">${esc(m[k])}</span>` : ""}${esc(w)}</button>`).join("")}</div>
      ${pk >= 0 ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;padding:8px;border-radius:12px;background:var(--card)"><label class="note" style="flex-basis:100%">Letter milikit over «<span class="gz">${esc(W[pk])}</span>» (up to 4 Ge'ez letters, as written in your book)<input class="gz" data-zkt="ml" data-i="${i}" value="${esc(mSplit(m[pk]).lt)}" maxlength="8" placeholder="e.g. as in the book" style="display:block;width:100%;font-size:20px;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></label><span class="note" style="flex-basis:100%;margin-top:4px">Marks:</span>${MARKS.map(([c, n]) => `<button data-zk="sset" data-i="${i}" data-v="${c}" title="${n}" aria-pressed="${(m[pk] || "").includes(c)}" style="min-width:52px;min-height:48px;border-radius:10px;border:1px solid ${(m[pk] || "").includes(c) ? "var(--red)" : "var(--line)"};background:var(--bg);color:var(--ink);cursor:pointer;line-height:1.1"><span class="gz" style="display:block;font-size:24px">${c}</span><span class="gz" style="font-size:11px">${n}</span></button>`).join("")}<button data-zk="sset" data-i="${i}" data-v="" style="min-height:48px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer">Clear</button></div>` : ""}</div>`;
  }
  function editor(it) {
    const E = K.edit, n = v => (Math.round(v * 100) / 100).toFixed(2);
    return `<div class="card" style="background:var(--bg);margin:10px 0 0;padding:12px"><b>Words and line timings</b><p class="note" style="margin:2px 0 8px">Start from the automatic line breaks. Type the words of each line exactly as sung, nudge the start and end until ▶ plays just that line, then save. ${canPublish() ? "Publishing shows it to everyone with your name as reviewer." : "A verified priest or the admin must review and publish it before students see it."}</p>
      ${E.lines.map((l, i) => `<div style="border-top:1px solid var(--line);padding:8px 0"><div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap"><b style="min-width:52px">Line ${i + 1}</b><button class="chip" data-zk="nudge" data-i="${i}" data-f="t0" data-v="-0.25">−</button><span class="note" style="font-variant-numeric:tabular-nums">${n(l.t0)}</span><button class="chip" data-zk="nudge" data-i="${i}" data-f="t0" data-v="0.25">+</button><span class="note">to</span><button class="chip" data-zk="nudge" data-i="${i}" data-f="t1" data-v="-0.25">−</button><span class="note" style="font-variant-numeric:tabular-nums">${n(l.t1)}</span><button class="chip" data-zk="nudge" data-i="${i}" data-f="t1" data-v="0.25">+</button><button class="chip" data-zk="eplay" data-i="${i}">▶</button><button class="chip" data-zk="esplit" data-i="${i}" title="Split this line in two">✂</button>${E.lines.length > 1 ? `<button class="chip" data-zk="edel" data-i="${i}" title="Join with the next line">⤵</button>` : ""}</div>
        <input class="gz" data-zkt="g" data-i="${i}" value="${esc(l.g || "")}" placeholder="Ge'ez words of line ${i + 1}" style="width:100%;font-size:18px;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin-top:6px">
        <input data-zkt="en" data-i="${i}" value="${esc(l.en || "")}" placeholder="English (optional)" style="width:100%;font-size:15px;padding:7px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin-top:4px">${signRow(l, i)}</div>`).join("")}
      <input data-zkt="source" value="${esc(E.source || "")}" placeholder="Where the words come from (book, page)" style="width:100%;font-size:15px;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin:6px 0">
      ${E.msg ? `<p class="note" style="color:var(--red)">${esc(E.msg)}</p>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-zk="esave" data-v="draft">Save draft</button>${canPublish() ? `<button class="btn" data-zk="esave" data-v="published">Publish</button>` : ""}<button class="btn ghost" data-zk="ecancel">Cancel</button></div></div>`;
  }
  async function saveText(it, status) {
    const E = K.edit; if (E.lines.some(l => !(l.g || "").trim()) && status === "published") { E.msg = "Every line needs its words before publishing."; return redraw(); }
    const cat = ((K.idx && K.idx.cats.find(c => c.cat === K.cat)) || {}).cat || K.cat;
    // keep only real marks on words that still exist (the words may have been edited after marking)
    const cleanM = l => { const n = wsplit(l.g).length, m = {}; Object.entries(l.m || {}).forEach(([k, v]) => { if (/^\d+$/.test(k) && +k < n && v && [...v].every(c => isMark(c) || MLOK.test(c))) { const p = mSplit(v), o = [...p.lt].slice(0, 4).join("") + [...p.mk].slice(0, 2).join(""); if (o) m[k] = o; } }); return m; };
    const row = {item_key:it.url, cat, title:it.title.slice(0, 300), lines:E.lines.map(l => { const o = {t0:+l.t0.toFixed(2), t1:+l.t1.toFixed(2), g:(l.g || "").trim().slice(0, 400), en:(l.en || "").trim().slice(0, 400)}, m = cleanM(l); if (Object.keys(m).length) o.m = m; if ((l.p || "").trim()) o.p = l.p.trim().slice(0, 400); return o; }), source:(E.source || "").slice(0, 500), status};
    const {data, error} = await sb().from("zema_texts").upsert(row, {onConflict:"item_key"}).select().maybeSingle();
    if (error) { E.msg = /zema_texts|relation/i.test(error.message) ? "This needs the database update (update-12)." : error.message; return redraw(); }
    K.edit = null; delete TX[it.url]; textRow(it.url); K.msg = data && data.status === "published" ? "" : "Saved as a draft. A verified priest or the admin can now review and publish it."; redraw();
  }
  async function contourOf(it) { // full trimmed contour of the item, decoded
    const key = K.cat + "-" + it.k[0];
    if (!K.chunks[key]) K.chunks[key] = getJSON("data/zema/" + key + ".json");
    const ch = await K.chunks[key]; return dec(ch[it.k[1]]);
  }
  function octFix(v) { // pitch trackers sometimes jump an octave; fold such jumps back towards the local median (±1 s)
    return v.map((x, i) => { if (x < 0) return x; const w = []; for (let j = Math.max(0, i - 20); j <= Math.min(v.length - 1, i + 20); j++) if (v[j] >= 0) w.push(v[j]); w.sort((a, b) => a - b); const m = w[w.length >> 1], d = x - m; return Math.abs(d) >= 90 && Math.abs(d) <= 150 ? x - Math.sign(d) * 120 : x; });
  }
  async function phraseRef(it, p) { return refAt(it, it.ph[p][0], it.ph[p][1]); }
  async function refAt(it, t0, t1) { const c = await contourOf(it), d = A().decC(octFix(c.slice(Math.round(t0 / 0.05), Math.round(t1 / 0.05) + 1))), out = A().trim(d); out.lead = (d.find(q => q[1] != null) || [0])[0]; return out; }
  const mmss = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const hkey = it => it.url + "#" + K.ph;
  // practice per book, from this phone's scored lines: chants and lines practised, average of the latest scores, days in a row
  function catStats() {
    let T = {}; try { T = JSON.parse(localStorage.getItem("geez-known-titles") || "{}"); } catch(e) {}
    const H = hist(), out = {}, dk = t => { const d = new Date(t); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); };
    for (const k in T) { const c = T[k].c, s = H[k]; if (!c || !s || !s.length) continue;
      const o = out[c] = out[c] || {chants:new Set(), lines:0, sum:0, days:new Set(), last:0};
      o.chants.add(k.split("#")[0]); o.lines++; o.sum += s[s.length - 1].s; s.forEach(x => { o.days.add(dk(x.t)); o.last = Math.max(o.last, x.t); }); }
    for (const c in out) { const o = out[c]; let n = 0, d = new Date(); if (!o.days.has(dk(d))) d.setDate(d.getDate() - 1);
      while (o.days.has(dk(d))) { n++; d.setDate(d.getDate() - 1); } o.streak = n; o.avg = Math.round(o.sum / o.lines); o.n = o.chants.size; }
    return out;
  }
  // the shared feedback speaks of "him" (a priest); here the reference is a recording
  const neutral = s => s.replace(/\bhis key\b/g, "the recording's key").replace(/\bhim\b/g, "the recording").replace(/\bhe moves\b/g, "the singer moves").replace(/\bhe lingers\b/g, "the singer lingers").replace(/\bHe\b/g, "The singer").replace(/\bhe\b/g, "the singer").replace(/\bhis\b/g, "the singer's");

  function refPlot(c) {
    const v = c.map(p => p[1]).filter(x => x != null); if (v.length < 2) return "";
    const lo = Math.min(...v) - 1, hi = Math.max(...v) + 1, T = c[c.length - 1][0] || 1;
    let d = "", pen = false; c.forEach(p => { if (p[1] == null) { pen = false; return; } d += (pen ? "L" : "M") + (p[0] / T * 600).toFixed(1) + "," + (95 - (p[1] - lo) / (hi - lo) * 90).toFixed(1); pen = true; });
    const ab = K.ab && K.ab.key === K.refFor2 ? `<rect x="${(K.ab.a * 600).toFixed(1)}" y="0" width="${((K.ab.b - K.ab.a) * 600).toFixed(1)}" height="100" fill="var(--gold)" opacity=".18"/>` : "";
    return `<svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-label="Melody line. Drag across it to mark a part to drill." style="touch-action:pan-y;cursor:crosshair;width:100%;height:70px;background:var(--bg);border-radius:10px;margin:8px 0">${ab}<path d="${d}" fill="none" stroke="var(--gold)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
  }

  function view() {
    ensure();
    const sel = "width:100%;min-width:0;font-size:16px;padding:11px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)";
    let h = `<h2 style="margin:8px 0 6px">Known zemas</h2><p class="mute" style="margin:0 0 12px">Choose a chant, listen to one line, then sing it back. The app tells you where your melody differed from the recording, so you can listen to that part again. It is a practice aid, not a judge.</p>`;
    if (K.msg) h += `<div class="card" style="background:var(--bad)">${esc(K.msg)}</div>`;
    if (!K.idx) return h + `<div class="card"><span class="qspin"></span> Loading the list…</div>`;
    const ST = catStats();
    h += `<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-bottom:10px">${K.idx.cats.filter(c => c.cat !== "mezmur").map(c => `<button class="chip ${c.cat === K.cat ? "on" : ""}" data-zk="cat" data-v="${c.cat}" style="flex:none;padding:8px 12px;border-radius:99px;border:1px solid ${c.cat === K.cat ? "var(--red)" : "var(--line)"};background:${c.cat === K.cat ? "var(--red)" : "var(--card)"};color:${c.cat === K.cat ? "#fff" : "var(--ink)"};font-weight:700;cursor:pointer">${esc(c.name)} <span style="opacity:.75;font-weight:500">${c.n}</span>${ST[c.cat] ? ` <span title="chants you have practised">· ✓${ST[c.cat].n}</span>` : ""}</button>`).join("")}</div>`;
    const C = K.cats[K.cat];
    if (!C) return h + `<div class="card"><span class="qspin"></span> Loading…</div>`;
    let today = "";
    if (K.cat === "misbak") { const e = ethToday(), m = MONTHS[e.month - 1], ti = todayIdx(C) || [-1, -1], gi = ti[0], ii = ti[1]; today = `<div class="note" style="margin:-2px 0 10px">Today is ${e.day} ${m} ${e.year} (Ethiopian calendar). ${ii >= 0 ? `<button data-zk="today" data-g="${gi}" data-i="${ii}" style="background:none;border:0;padding:0;color:var(--red);font-weight:700;cursor:pointer;text-decoration:underline">Open today's misbak</button>` : "No yearly misbak recording for today in this set."}</div>`; }
    // "This month": only the groups whose name has the current Ethiopian month (Deggwa, Wereb, Aquaquam for feasts ... follow the church year)
    const mg = K.cat === "misbak" ? [] : monthGroups(C), mon = MONTHS[ethToday().month - 1];
    if (K.mon && !mg.length) K.mon = false;
    const monChip = mg.length >= 2 ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="chip" data-zk="mon" aria-pressed="${!!K.mon}" style="padding:8px 12px;border-radius:99px;cursor:pointer;font-weight:700;border:1px solid ${K.mon ? "var(--red)" : "var(--line)"};background:${K.mon ? "var(--red)" : "var(--card)"};color:${K.mon ? "#fff" : "var(--ink)"}">📅 This month: ${mon} (${mg.length})</button>${K.mon ? `<span class="note">Showing ${mg.length} of ${C.groups.length} groups</span>` : ""}</div>` : "";
    const groupOpts = C => { // sections by the first part of the name ("Zezemene yohannes · ..."), so a long list is easier to scan
      const ks = K.mon ? mg : C.groups.map((_, k) => k), secs = [];
      ks.forEach(k => { const n = C.groups[k][0], cut = n.indexOf(" · "), sec = cut > 0 ? n.slice(0, cut) : "", lab = cut > 0 ? n.slice(cut + 3) : n; const last = secs[secs.length - 1]; if (!last || last.sec !== sec) secs.push({sec, o:[]}); secs[secs.length - 1].o.push(`<option value="${k}" ${k === K.g ? "selected" : ""}>${esc(lab)} (${C.groups[k][1].length})</option>`); });
      return secs.length > 1 || (secs[0] && secs[0].sec) ? secs.map(x => x.sec ? `<optgroup label="${esc(x.sec)}">${x.o.join("")}</optgroup>` : x.o.join("")).join("") : (secs[0] ? secs[0].o.join("") : "");
    };
    const done = new Set(); { const H0 = hist(); for (const k in H0) done.add(k.split("#")[0]); }
    if (K.mon && mg.length && !mg.includes(K.g)) { K.g = mg[0]; K.i = 0; K.ph = 0; }
    const st = ST[K.cat], ago = st ? Math.floor((Date.now() - st.last) / 864e5) : 0;
    const mine = st ? `<div class="card" style="padding:10px 12px;margin:0 0 10px;display:flex;gap:12px;flex-wrap:wrap;align-items:baseline"><b>Your ${esc(C.name.split(" (")[0])}</b><span>${st.n} chant${st.n === 1 ? "" : "s"} · ${st.lines} line${st.lines === 1 ? "" : "s"}</span><span>latest scores ${st.avg}% on average</span><span>${st.streak >= 2 ? `🔥 ${st.streak} days in a row` : ago === 0 ? "practised today" : ago === 1 ? "last practised yesterday" : `last practised ${ago} days ago`}</span></div>` : "";
    h += `<p class="note" style="margin:0 0 8px">${esc(C.desc)}</p>` + mine + today;
    h += `<div style="display:grid;gap:8px;margin-bottom:12px">${monChip}<select id="zk_g" aria-label="Group" style="${sel}">${groupOpts(C)}</select>
      <select id="zk_i" aria-label="Chant" style="${sel}" class="gz">${(C.groups[K.g] || ["", []])[1].map((x, k) => `<option value="${k}" ${k === K.i ? "selected" : ""}>${FW[K.cat] && FW[K.cat][x[1]] ? "📖 " : ""}${done.has(x[1]) ? "✓ " : ""}${esc(x[0])}</option>`).join("")}</select>${FCATS.includes(K.cat) ? `<p class="note" style="margin:0">📖 = words found for this chant (${FW[K.cat] ? Object.keys(FW[K.cat]).length : "…"} of ${C.groups.reduce((a, g) => a + g[1].length, 0)}).${done.size ? " ✓ = you have practised it." : ""}</p>` : ""}</div>`;
    const it = item(); if (!it) return h;
    { const gs = K.mon && mg.length ? mg : C.groups.map((_, k) => k), gp = gs.indexOf(K.g), nG = C.groups[K.g][1].length;
      const hasPrev = K.i > 0 || gp > 0, hasNext = K.i < nG - 1 || (gp >= 0 && gp < gs.length - 1);
      h += `<div style="display:flex;gap:8px;margin:-4px 0 12px"><button class="btn ghost" data-zk="pchant" ${hasPrev ? "" : "disabled"} style="flex:1;min-height:44px">‹ Previous chant</button><button class="btn ghost" data-zk="nchant" ${hasNext ? "" : "disabled"} style="flex:1;min-height:44px">Next chant ›</button></div>`; }
    const H = hist();
    const SL = singLines(it);
    const isSv = !!saved()[it.url];
    h += `<div class="card qcard"><div style="display:flex;gap:8px;align-items:flex-start"><div class="gz" style="flex:1;font-size:19px;font-weight:700;line-height:1.4">${esc(it.title)}</div><button data-zk="save" aria-pressed="${isSv}" aria-label="${isSv ? "Remove from saved chants" : "Save this chant"}" style="flex:none;min-width:44px;min-height:44px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:${isSv ? "var(--gold-ink)" : "var(--mute)"};font-size:22px;cursor:pointer">${isSv ? "★" : "☆"}</button></div>`;
    if (K.autoSing && SL && SL.lines.length) { K.autoSing = false; setTimeout(() => openSing(it), 0); } else if (K.autoSing && SL === null && (!FCATS.includes(K.cat) || FW[K.cat])) K.autoSing = false;
    if (SL && SL.lines.length) h += `<button class="btn wide" data-zk="sing" style="margin:10px 0 2px;min-height:56px;font-size:18px">🎤 Sing it: the words move with the chant</button>`;
    h += `<div class="note">${esc(it.g)} · ${it.dur >= 299 ? "over 5 min · lines from the first 5 min" : mmss(it.dur)} · ${it.ph.length} line${it.ph.length === 1 ? "" : "s"}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 4px">${it.ph.map((p, k) => { const s = (H[it.url + "#" + k] || []); const n = s.length; return `<button data-zk="ph" data-v="${k}" style="padding:8px 10px;border-radius:10px;border:2px solid ${k === K.ph ? "var(--red)" : "var(--line)"};background:${k === K.ph ? "var(--bg)" : "var(--card)"};color:var(--ink);cursor:pointer;font-weight:700;min-width:58px">Line ${k + 1}<br><span class="note" style="font-weight:500">${n ? "✓ " + n + "×" : mmss(p[0])}</span></button>`; }).join("")}</div>
      ${textBox(it)}
      <div id="zk_ref">${K.refHtml && K.refFor === hkey(it) ? K.refHtml : ""}</div>
      ${abControls(it)}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn ghost" data-zk="prev" ${K.ph ? "" : "disabled"} aria-label="Previous line" style="min-width:48px">‹</button><button class="btn" data-zk="listen" style="flex:1">${A().playing("zk") ? "■ Stop" : "▶ " + (abOn(it) ? "Play the marked part" : "Listen to line " + (K.ph + 1))}</button><button class="btn ghost" data-zk="next" ${K.ph < it.ph.length - 1 ? "" : "disabled"} aria-label="Next line" style="min-width:48px">›</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${A().playing("zkall") ? `<button class="btn ghost" data-zk="whole">■ Stop</button><button class="btn ghost" data-zk="back5">↺ 5 s</button>` : `<button class="btn ghost" data-zk="whole">▶ Whole chant${POS()[it.url] ? " from " + mmss(POS()[it.url]) : ""}</button>${POS()[it.url] ? `<button class="btn ghost" data-zk="restart">Start over</button>` : ""}`}</div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:10px"><span class="note" style="min-width:50px">Speed</span>${[[1, "1×"], [0.9, "0.9×"], [0.75, "¾×"], [0.6, "0.6×"], [0.5, "½×"]].map(r => `<button class="chip ${K.rate === r[0] ? "on" : ""}" data-zk="rate" data-v="${r[0]}" style="cursor:pointer">${r[1]}</button>`).join("")}</div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px"><span class="note" style="min-width:50px">Repeat</span>${[[0, "Once"], [3, "3×"], [5, "5×"], [-1, "∞"]].map(r => `<button class="chip ${K.rep === r[0] ? "on" : ""}" data-zk="rep" data-v="${r[0]}" style="cursor:pointer">${r[1]}</button>`).join("")}${K.rep ? `<span class="note" style="margin-left:6px">pause</span>${[1, 2, 4].map(g => `<button class="chip ${K.gap === g ? "on" : ""}" data-zk="gap" data-v="${g}" style="cursor:pointer">${g} s</button>`).join("")}` : ""}</div>
      <p class="note" style="margin:4px 0 0">Slow it down to hear every turn; the pitch stays the same. Repeat with a pause gives you time to sing along in your head.</p>
      <p class="note" style="margin:10px 0 0">Line ${K.ph + 1}: ${mmss(it.o + it.ph[K.ph][0])}–${mmss(it.o + it.ph[K.ph][1])} of the recording. Audio streams from <a href="${esc(C.page)}" target="_blank" rel="noopener">ethiopianorthodox.org</a>; you need a connection to listen.</p></div>`;
    if (!K.refHtml || K.refFor !== hkey(it)) setTimeout(() => { const key = hkey(it); phraseRef(it, K.ph).then(c => { K.refFor = key; K.refFor2 = key; K.refHtml = refPlot(c); K.refC = c; const el = document.getElementById("zk_ref"); if (el && hkey(item() || {}) === key) el.innerHTML = K.refHtml; }).catch(() => {}); }, 0);
    const micOk = A().hasMic();
    if (K.exam) return h + examCard(it);
    h += `<div class="card qcard"><b style="font-size:17px">Sing line ${K.ph + 1}</b><p class="mute" style="margin:6px 0 12px">Listen first. Then sing the same line in your own key; the key is allowed for. <b>Echo</b> works like learning from a teacher: the line plays${K.rate !== 1 ? " (at " + K.rate + "×)" : ""}, then the app records you singing it back.</p>${K.echo === "playing" && A().playing("zk") ? `<div class="note" style="margin-bottom:8px">🔊 Listen… recording starts when the line ends.</div>` : ""}
      ${singWords(it)}
      ${alongBox()}
      ${K.rec ? `<div style="display:flex;align-items:center;gap:10px"><button class="btn red" data-zk="stop">■ Stop</button><span id="zk_live" class="note">Listening…</span></div><svg viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:90px;background:var(--bg);border-radius:10px;margin-top:8px"><polyline id="zk_pl" fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`
        : `<div style="display:flex;gap:8px;flex-wrap:wrap">${micOk ? `<button class="btn" data-zk="echo" ${K.busy ? "disabled" : ""} title="Plays the line, then records you straight after">🗣 Echo: hear it, sing it</button><button class="btn ghost" data-zk="along" ${K.busy ? "disabled" : ""} title="Plays the line while you sing with it">🎧 Sing along</button><button class="btn ghost" data-zk="drill" ${K.busy ? "disabled" : ""} title="Listen, sing, then hear the recording and yourself">🔁 Drill</button><button class="btn red" data-zk="rec" ${K.busy ? "disabled" : ""}>● Record</button><button class="btn ghost" data-zk="exam" ${K.busy ? "disabled" : ""} title="Sing lines from memory without hearing them; results at the end">📝 Test from memory</button>` : ""}<label class="btn ghost" style="cursor:pointer">Upload a recording<input type="file" accept="audio/*" data-zkfile="1" hidden></label></div>${micOk ? "" : A().micHelp()}`}
      ${K.busy ? `<div style="display:flex;gap:10px;align-items:center;margin-top:10px"><span class="qspin"></span>${esc(K.busy)}</div>` : ""}${result(it)}</div>`;
    h += `<p class="note">Recordings © ethiopianorthodox.org, used for personal practice and linked to their pages; they are not copied into this app. Only melody lines measured from them are stored. Titles are as given on the site.</p>`;
    return h;
  }
  // ---------- test from memory ----------
  // No recording plays. You sing each line in turn; the app estimates each one and shows them together at the end,
  // with the weakest lines to practise. Lines it couldn't hear well are marked "record again", not scored.
  const EXAMS = "geez-known-exams", chantId = () => [K.cat, K.g, K.i].join("|");
  const exams = () => { try { return JSON.parse(localStorage.getItem(EXAMS) || "[]"); } catch(e) { return []; } };
  const PART = ["the start", "the first half", "the second half", "the end"];
  function examCard(it) {
    const E = K.exam, n = it.ph.length;
    if (!E.lines) return `<div class="card qcard"><b style="font-size:17px">📝 Test from memory</b><p class="mute" style="margin:6px 0 10px">The recording does not play. Sing each line from memory when asked; you see how each went at the end.</p>
      <div style="display:grid;gap:8px">${[[1, "Line " + (K.ph + 1) + " only"], [Math.min(4, n - K.ph), "Lines " + (K.ph + 1) + "–" + Math.min(n, K.ph + 4)], [n - K.ph, K.ph ? "From line " + (K.ph + 1) + " to the end (" + (n - K.ph) + " lines)" : "The whole chant (" + n + " lines)"]].filter((x, i, a) => x[0] > 0 && a.findIndex(y => y[0] === x[0]) === i).map(x => `<button class="btn ghost" data-zk="examgo" data-v="${x[0]}">${x[1]}</button>`).join("")}<button class="btn ghost" data-zk="examquit">Cancel</button></div></div>`;
    if (E.i < E.lines.length) { const l = E.lines[E.i], tx = textRow(it.url), line = tx && tx.status === "published" ? (tx.lines || [])[l] : null;
      return `<div class="card qcard"><div class="note">Test · line ${E.i + 1} of ${E.lines.length}</div><b style="font-size:19px">Sing line ${l + 1} from memory</b>${line && line.g ? `<p class="gz" style="font-size:20px;margin:8px 0 0">${esc(line.g)}</p>` : ""}
        ${K.rec ? `<div style="display:flex;align-items:center;gap:10px;margin-top:10px"><button class="btn red" data-zk="stop">■ Stop</button><span id="zk_live" class="note">Listening…</span></div><svg viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:90px;background:var(--bg);border-radius:10px;margin-top:8px"><polyline id="zk_pl" fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`
          : K.busy ? `<div style="display:flex;gap:10px;align-items:center;margin-top:10px"><span class="qspin"></span>${esc(K.busy)}</div>` : `<div style="display:flex;gap:8px;margin-top:12px"><button class="btn red" data-zk="examrec">● Sing</button><button class="btn ghost" data-zk="examquit">Stop the test</button></div>`}</div>`; }
    const R = E.res, ok = R.filter(r => r && !r.err), avg = ok.length ? Math.round(ok.reduce((a, r) => a + r.overall, 0) / ok.length) : null;
    const prev = exams().filter(x => x.c === chantId() && x.lines.join() === E.lines.join() && x.t < E.t).pop();
    const sorted = E.lines.map((l, k) => ({l, r:R[k]})).filter(x => x.r && !x.r.err).sort((a, b) => a.r.overall - b.r.overall);
    const weak = sorted.slice(0, Math.min(2, Math.max(sorted.length > 1 ? 1 : 0, sorted.length - 1))), bad = E.lines.filter((l, k) => !R[k] || (R[k].err && !/load/i.test(R[k].err)));
    const where = r => { const q = r.quarters; if (!q || !q.length) return ""; let bi = 0; q.forEach((v, i) => { if (Math.abs(v) > Math.abs(q[bi])) bi = i; }); return Math.abs(q[bi]) >= 0.5 ? " Most different around " + PART[bi] + " of the line." : ""; };
    return `<div class="card qcard"><b style="font-size:19px">Test finished</b><p class="note" style="margin:4px 0 10px">Estimates from the app's melody comparison, not a teacher's judgement. They show which lines to work on, not whether you sing zema correctly.</p>
      ${E.lines.map((l, k) => { const r = R[k]; return `<div style="display:flex;align-items:center;gap:10px;border-top:1px solid var(--line);padding:8px 0"><span style="flex:1">Line ${l + 1}</span>${r && !r.err ? `<span class="note">estimate</span> <b>${Math.round(r.overall)}</b>` : `<span class="note" style="color:var(--red)">${r && /load/i.test(r.err || "") ? "couldn't load the recording's melody (offline?)" : "couldn't hear it well: record again"}</span>`}<button class="chip" data-zk="exammine" data-v="${k}" ${E.blobs[k] ? "" : "disabled"}>▶ Me</button></div>`; }).join("")}
      ${avg != null ? `<p style="margin:10px 0 0">Average estimate <b>${avg}</b>${prev && prev.avg != null ? ` · last time on these lines <b>${prev.avg}</b> (${avg - prev.avg >= 0 ? "+" : ""}${avg - prev.avg})` : ""}</p>` : ""}
      ${weak.length || bad.length ? `<div style="margin-top:10px"><b>Practise next</b><ul style="padding-left:20px;margin:6px 0 0">${weak.map(x => `<li>Line ${x.l + 1}: listen at 0.75×, then Echo it three times.${where(x.r)}</li>`).join("")}${bad.map(l => `<li>Line ${l + 1}: sing it again closer to the phone, in a quieter place.</li>`).join("")}</ul></div>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${weak.length ? `<button class="btn" data-zk="examfix" data-v="${weak[0].l}">Practise line ${weak[0].l + 1}</button>` : ""}<button class="btn ghost" data-zk="examkeep" ${E.kept ? "disabled" : ""}>${E.kept ? "✓ Kept in My takes" : "💾 Keep all takes"}</button><button class="btn ghost" data-zk="examgo" data-v="${E.lines.length}" data-from="${E.lines[0]}">Test again</button><button class="btn ghost" data-zk="examquit">Done</button></div>
      <p class="note" style="margin:8px 0 0">To have your priest judge it, keep the takes and send them from My takes.</p></div>`;
  }
  function examSaved() { const E = K.exam, ok = E.res.filter(r => r && !r.err), all = exams();
    all.push({t:E.t, c:chantId(), title:(item() || {}).title || "", lines:E.lines, s:E.res.map(r => r && !r.err ? Math.round(r.overall) : null), avg:ok.length ? Math.round(ok.reduce((a, r) => a + r.overall, 0) / ok.length) : null});
    try { localStorage.setItem(EXAMS, JSON.stringify(all.slice(-60))); } catch(e) {} if (window.SYNC) SYNC.soon(); }
  function result(it) {
    const r = K.res; if (!r || r.zkey !== hkey(it)) return "";
    if (r.err) return `<div class="card" style="background:var(--bad);margin:12px 0 0">${esc(r.err)}</div>${K.blob ? `<button class="btn ghost" data-zk="me" style="margin-top:8px">${A().playing("zkme") ? "■ Stop" : "▶ Hear what was recorded"}</button>` : ""}`;
    const s = (hist()[hkey(it)] || []).slice(-8), prev = s.length > 1 ? Math.max(...s.slice(0, -1).map(x => x.s)) : null;
    return `${A().qualityHTML ? A().qualityHTML(r.q) : ""}${A().observe(r, {who:"the recording", prev, part:i => r.qt ? `data-zk="part" data-a="${(r.lead || 0) + r.qt[i][0]}" data-b="${(r.lead || 0) + r.qt[i][1]}"` : ""})}
      ${s.length > 1 ? `<div class="note">Attempts on this line: ${s.length}. Your own ear and your teacher matter more than the app's estimate.</div>` : ""}
      ${K.blob ? `<button class="btn ghost" data-zk="keep" style="margin-top:8px" ${K.kept === K.blob ? "disabled" : ""}>${K.kept === K.blob ? "✓ Kept in My takes" : "💾 Keep this take"}</button>` : ""}
      ${rateBox(it)}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost" data-zk="${K.lastMode === "echo" ? "echo" : K.lastMode === "along" ? "along" : "rec"}">Try again</button>${K.blob ? `<button class="btn ghost" data-zk="me">${A().playing("zkme") ? "■ Stop" : "▶ Hear yourself"}</button><button class="btn ghost" data-zk="cmp">${A().playing("zkcmp") || A().playing("zkme2") ? "■ Stop" : "▶ Recording, then you"}</button>` : ""}${K.ph < it.ph.length - 1 ? `<button class="btn" data-zk="next">Next line ›</button>` : ""}</div></div>`;
  }
  // memorisation: you rate how well you know the line; the review queue brings it back at the right time
  function rateBox(it) {
    if (!window.REVIEW) return "";
    const id = "zema:" + hkey(it), st = REVIEW.ladderOf(id), L = REVIEW.LADDER;
    if (K.rated === hkey(it)) return `<div class="card" style="background:var(--bg);margin:10px 0 0;padding:12px"><b>✓ In your review</b><p class="note" style="margin:4px 0 0">Next step: ${esc(L[REVIEW.ladderOf(id) || 0])}. It will come back in Review when it's due.</p></div>`;
    return `<div class="card" style="background:var(--bg);margin:10px 0 0;padding:12px"><b>How well do you know this line?</b>${st != null ? `<div class="note">Memorising: step ${st + 1} of ${L.length}, ${esc(L[st])}</div>` : `<div class="note">Rate it to add it to your review.</div>`}
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px">${[[1, "Not yet"], [2, "Shaky"], [3, "Know it"], [4, "Easy"]].map(r => `<button class="btn ghost" data-zk="rate4" data-v="${r[0]}" style="min-height:40px;padding:0 4px;font-size:14px">${r[1]}</button>`).join("")}</div></div>`;
  }
  async function score(att) {
    const it = item(); if (!it) return; const key = hkey(it);
    try {
      const fv = octFix(att.map(p => p[1] == null ? -1 : Math.round(p[1] * 10))); att = att.map((p, k) => [p[0], fv[k] < 0 ? null : fv[k] / 10]);
      const ref = await phraseRef(it, K.ph), r = A().detailed(ref, att); r.zkey = key;
      if (!r.err) { const H = hist(); (H[key] = H[key] || []).push({t:Date.now(), s:r.overall}); H[key] = H[key].slice(-30); try { localStorage.setItem("geez-known-hist", JSON.stringify(H)); const TT = JSON.parse(localStorage.getItem("geez-known-titles") || "{}"); TT[key] = {t:it.title, l:K.ph + 1, c:K.cat, g:K.g, i:K.i}; localStorage.setItem("geez-known-titles", JSON.stringify(TT)); } catch(e) {} if (window.award) try { const prior = H[key].slice(0, -1).map(x => x.s), best = prior.length ? Math.max(...prior) : null; award(best == null ? 3 : r.overall >= best + 4 ? 6 : 1); } catch(e) {} }
      if (K.qnext) { r.q = K.qnext; K.qnext = null; } K.res = r;
    } catch(e) { K.res = {zkey:key, err:"Could not load this chant's melody (" + ((e && e.message) || "error") + ")."}; }
    K.busy = "";
    if (K.exam && K.exam.lines && K.exam.i < K.exam.lines.length) { const E = K.exam; E.res[E.i] = K.res; E.blobs[E.i] = K.blob; K.res = null; E.i++; if (E.i >= E.lines.length) examSaved(); else K.ph = E.lines[E.i]; }
    redraw();
    if (K.drill) { K.drill = false; if (K.res && !K.res.err && K.blob) setTimeout(() => compareBack(it), 600); }
  }
  async function record(along) {
    const it = item(); if (!it) return; A().stopPlay();
    const [t0, t1] = it.ph[K.ph], [s0, s1] = seg(it), secs = along ? (s1 - s0) / (K.rate || 1) + 1.5 : (t1 - t0) * 1.4 + 3, pts = [];
    K.rec = true; K.res = null; redraw();
    if (along) A().playSrc(it.url, "zk", s0, s1, {rate:K.rate}).catch(() => {});
    try {
      const out = await A().recordLive(secs, (t, m) => { if (m != null) pts.push([t, m]); const pl = document.getElementById("zk_pl"), nt = document.getElementById("zk_live"); if (pl && pts.length > 1) { const v = pts.map(p => p[1]), lo = Math.min(...v) - 1, hi = Math.max(...v) + 1; pl.setAttribute("points", pts.map(p => (p[0] / secs * 600).toFixed(1) + "," + (115 - (p[1] - lo) / (hi - lo) * 110).toFixed(1)).join(" ")); } if (nt) nt.textContent = (m != null ? "Hearing " + A().nName(m) : "Listening…") + " · " + Math.max(0, Math.ceil(secs - t)) + " s"; });
      K.rec = false; K.blob = out.blob || null; K.qnext = out.quality || null; K.busy = "Comparing with the recording…"; redraw(); await score(out.contour);
    } catch(e) { K.rec = false; A().micFail(e); K.busy = ""; redraw(); }
  }
  const abOn = it => !!(K.ab && K.ab.key === hkey(it) && K.ab.b > K.ab.a);
  function abControls(it) {
    const on = abOn(it), v = on ? K.ab : {a:0, b:1};
    return `<details ${on ? "open" : ""} style="margin:2px 0 4px"><summary class="note" style="cursor:pointer">✂ Mark a part to drill (A–B)${on ? " · on" : ""}</summary>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:center;margin-top:6px"><span class="note">From</span><input type="range" min="0" max="100" value="${Math.round(v.a * 100)}" data-zkab="a" aria-label="Start of the part"><span class="note">To</span><input type="range" min="0" max="100" value="${Math.round(v.b * 100)}" data-zkab="b" aria-label="End of the part"></div>
      ${on ? `<button class="btn ghost" data-zk="abclear" style="min-height:36px;margin-top:6px">Clear the mark</button>` : `<p class="note" style="margin:4px 0 0">Drag across the melody line above, or move the sliders; the marked part is shaded on the melody line and Play repeats just that part.</p>`}</details>`;
  }
  function seg(it) {
    const [t0, t1] = it.ph[K.ph], L = t1 - t0;
    return abOn(it) ? [it.o + t0 + K.ab.a * L, it.o + t0 + K.ab.b * L + 0.15] : [it.o + t0, it.o + t1 + 0.3];
  }
  function media(it, what) {
    if (!("mediaSession" in navigator)) return;
    try {
      const cat = ((K.idx && K.idx.cats.find(c => c.cat === K.cat)) || {}).name || "Zema";
      navigator.mediaSession.metadata = new MediaMetadata({title:it.title + (what ? " · " + what : ""), artist:"ethiopianorthodox.org", album:cat, artwork:[{src:"icons/icon-192.png", sizes:"192x192", type:"image/png"}]});
      if (!media.set) { media.set = true; const h = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch(e) {} };
        h("play", () => { const x = item(); if (x) listenLine(x); }); h("pause", () => { K.tok++; A().stopPlay(); });
        h("previoustrack", () => { const x = item(); if (x && K.ph > 0) { K.ph--; K.res = null; save(); listenLine(x); } });
        h("nexttrack", () => { const x = item(); if (x && K.ph < x.ph.length - 1) { K.ph++; K.res = null; save(); listenLine(x); } });
        h("seekbackward", () => back(5)); }
    } catch(e) {}
  }
  function back(sec) { const el = A().curAudio && A().curAudio(); if (el) try { el.currentTime = Math.max(0, el.currentTime - sec); } catch(e) {} }
  function listenLine(it, left) {
    const tok = ++K.tok, ph = K.ph, [a, b] = seg(it); if (left == null) left = K.rep === -1 ? Infinity : Math.max(1, K.rep);
    media(it, "line " + (ph + 1));
    A().playSrc(it.url, "zk", a, b, {rate:K.rate, onEnd:() => { if (left > 1 && tok === K.tok && K.ph === ph) setTimeout(() => { if (tok === K.tok && K.ph === ph) listenLine(it, left - 1); }, K.gap * 1000); }}).catch(() => {});
  }
  function whole(it, from) {
    media(it, "whole chant");
    A().playSrc(it.url, "zkall", from || 0, null, {rate:K.rate, onEnd:() => savePos(it.url, 0)}).then(() => {
      const el = A().curAudio(); if (!el) return; let last = 0;
      el.addEventListener("timeupdate", () => { if (Date.now() - last > 3000) { last = Date.now(); savePos(it.url, el.currentTime); }
        const t = el.currentTime - it.o, i = it.ph.findIndex(p => t >= p[0] && t < p[1] + 0.3); document.querySelectorAll("#zk_lines [id^=zkl-]").forEach((b, k) => { b.style.background = k === i ? "color-mix(in srgb,var(--gold) 30%,transparent)" : "transparent"; }); });
      el.addEventListener("pause", () => savePos(it.url, el.ended ? 0 : el.currentTime));
    }).catch(() => {});
  }
  // guided drill: the line plays, you sing it back, then you hear the recording and yourself one after the other
  function compareBack(it) { const tok = ++K.tok, [a, b] = seg(it); A().playSrc(it.url, "zkcmp", a, b, {onEnd:() => { if (tok === K.tok && K.blob) setTimeout(() => { if (tok === K.tok) A().playSrc(URL.createObjectURL(K.blob), "zkme2").catch(() => {}); }, 500); }}).catch(() => {}); }
  function click(t) {
    const d = t.dataset; if (d.zk == null) return false;
    const it = item(), a = d.zk;
    if (a !== "rate4" && a !== "keep" && a !== "me" && a !== "cmp" && a !== "part") K.rated = null;
    if (K.exam && ["cat", "today", "ph", "next", "prev"].includes(a)) K.exam = null;
    if (a === "save" && it) { toggleSave(it); redraw(); return true; }
    if (a === "mon") { A().stopPlay(); K.mon = !K.mon; K.res = null;
      if (K.mon) { const C = K.cats[K.cat], mg = C ? monthGroups(C) : [], day = ethToday().day; // jump to the group for today's date, or the next one after it
        const dist = k => { const m = C.groups[k][0].match(/(?:^|[^0-9])([12]?[0-9]|30)(?![0-9])/); return m ? (+m[1] - day + 30) % 30 : 99; };
        if (mg.length) { const best = mg.reduce((x, k) => dist(k) < dist(x) ? k : x, mg[0]); K.g = best; K.i = 0; K.ph = 0; save(); } }
      redraw(); return true; }
    if (a === "pchant" || a === "nchant") { const C = K.cats[K.cat]; if (!C) return true; A().stopPlay(); const mg = K.mon ? monthGroups(C) : [], gs = mg.length ? mg : C.groups.map((_, k) => k), gp = gs.indexOf(K.g);
      if (a === "nchant") { if (K.i < C.groups[K.g][1].length - 1) K.i++; else if (gp >= 0 && gp < gs.length - 1) { K.g = gs[gp + 1]; K.i = 0; } }
      else { if (K.i > 0) K.i--; else if (gp > 0) { K.g = gs[gp - 1]; K.i = C.groups[K.g][1].length - 1; } }
      K.ph = 0; K.res = null; save(); redraw(); return true; }
    if (a === "exam") { K.tok++; A().stopPlay(); K.res = null; K.exam = {}; redraw(); }
    else if (a === "examgo" && it) { const from = d.from != null ? +d.from : K.ph, n = Math.min(+d.v, it.ph.length - from); K.exam = {lines:[...Array(n)].map((_, k) => from + k), i:0, res:[], blobs:[], t:Date.now()}; K.ph = from; K.res = null; redraw(); }
    else if (a === "examrec" && it && K.exam) { K.ph = K.exam.lines[K.exam.i]; record(); }
    else if (a === "examquit") { K.exam = null; K.res = null; redraw(); }
    else if (a === "exammine" && K.exam) { const b = K.exam.blobs[+d.v]; if (b) A().playSrc(URL.createObjectURL(b), "zkex" + d.v).catch(() => {}); }
    else if (a === "examfix") { K.exam = null; K.ph = +d.v; K.res = null; save(); redraw(); }
    else if (a === "examkeep" && it && K.exam && window.STUDIO) { const E = K.exam; (async () => { for (let k = 0; k < E.lines.length; k++) if (E.blobs[k]) await STUDIO.save({blob:E.blobs[k], key:it.url + "#" + E.lines[k], title:it.title + " (test)", line:E.lines[k] + 1, cat:K.cat, est:E.res[k] && !E.res[k].err ? {overall:Math.round(E.res[k].overall), v:1, exam:1} : null}); E.kept = true; redraw(); })().catch(() => { K.msg = "Could not save on this phone."; redraw(); }); }
    else if (a === "cat") { A().stopPlay(); K.cat = d.v; K.g = 0; K.i = 0; K.ph = 0; K.res = null; K.msg = ""; save(); redraw(); }
    else if (a === "today") { K.g = +d.g; K.i = +d.i; K.ph = 0; K.res = null; save(); redraw(); }
    else if (a === "ph") { K.tok++; A().stopPlay(); K.ph = +d.v; K.res = null; K.ab = null; save(); redraw(); }
    else if (a === "part" && it) { const ph = it.ph[K.ph], t0 = it.o + ph[0] + Math.max(0, +d.a - 0.4), t1 = Math.min(it.o + ph[1] + 0.3, it.o + ph[0] + +d.b + 0.4); K.tok++; A().playSrc(it.url, "zkpart", t0, t1, {rate:K.rate}).catch(() => {}); }
    else if (a === "next" && it) { K.tok++; A().stopPlay(); K.ph = Math.min(it.ph.length - 1, K.ph + 1); K.res = null; K.ab = null; save(); redraw(); }
    else if (a === "listen" && it) { if (A().playing("zk")) { K.tok++; A().stopPlay(); } else listenLine(it); }
    else if (a === "prev" && it && K.ph > 0) { K.tok++; A().stopPlay(); K.ph--; K.res = null; K.ab = null; save(); redraw(); }
    else if (a === "back5") back(5);
    else if (a === "keep" && it && K.blob && window.STUDIO) { const b = K.blob; STUDIO.save({blob:b, key:hkey(it), title:it.title, line:K.ph + 1, cat:K.cat, est:K.res && !K.res.err && K.res.overall != null ? {overall:Math.round(K.res.overall), v:1} : null}).then(() => { K.kept = b; redraw(); }).catch(() => { K.msg = "Could not save on this phone (storage full or private browsing)."; redraw(); }); }
    else if (a === "edittext" && it) { const row = (TX[it.url] || {}).row; K.edit = {url:it.url, source:row ? row.source : "", lines:(row && row.lines.length ? row.lines : it.auto.map((p, i) => { const P = psalter(it); return {t0:p[0], t1:p[1], g:P && P.lines[i] ? P.lines[i] : "", en:""}; })).map(l => Object.assign({}, l, {m:Object.assign({}, l.m || {})})), source:row ? row.source : (psalter(it) ? "Psalm " + psalter(it).ps + ":" + psalter(it).v + ", Ge'ez Psalter" : "")}; redraw(); }
    else if (a === "ecancel") { K.edit = null; redraw(); }
    else if (a === "spick" && K.edit) { const i = +d.i, k = +d.v; K.edit.pick = K.edit.pick && K.edit.pick.i === i && K.edit.pick.k === k ? null : {i, k}; redraw(); }
    else if (a === "sset" && K.edit && K.edit.pick) { const l = K.edit.lines[+d.i], k = K.edit.pick.k; l.m = l.m || {}; const {lt, mk} = mSplit(l.m[k]);
      if (!d.v) delete l.m[k]; else l.m[k] = lt + (mk.includes(d.v) ? mk.replace(d.v, "") : (mk + d.v).slice(-2)); if (l.m[k] === "") delete l.m[k]; redraw(); }
    else if (a === "nudge" && K.edit) { const l = K.edit.lines[+d.i]; l[d.f] = Math.max(0, Math.min(300, l[d.f] + +d.v)); if (l.t1 <= l.t0 + 0.3) l[d.f === "t0" ? "t0" : "t1"] = d.f === "t0" ? l.t1 - 0.3 : l.t0 + 0.3; redraw(); }
    else if (a === "eplay" && K.edit && it) { const l = K.edit.lines[+d.i]; K.tok++; A().playSrc(it.url, "zkedit", it.o + l.t0, it.o + l.t1).catch(() => {}); }
    else if (a === "esplit" && K.edit) { const i = +d.i, l = K.edit.lines[i], m = (l.t0 + l.t1) / 2; K.edit.lines.splice(i, 1, {t0:l.t0, t1:m, g:l.g, en:l.en}, {t0:m, t1:l.t1, g:"", en:""}); redraw(); }
    else if (a === "edel" && K.edit) { const i = +d.i, L2 = K.edit.lines; if (i < L2.length - 1) { L2[i].t1 = L2[i + 1].t1; L2[i].g = [L2[i].g, L2[i + 1].g].filter(Boolean).join(" "); L2[i].en = [L2[i].en, L2[i + 1].en].filter(Boolean).join(" "); L2.splice(i + 1, 1); } else { L2[i - 1].t1 = L2[i].t1; L2.splice(i, 1); } redraw(); }
    else if (a === "esave" && K.edit && it) saveText(it, d.v);
    else if (a === "rate4" && it && window.REVIEW) { REVIEW.grade("zema:" + hkey(it), +d.v, {t:it.title, l:K.ph + 1, c:K.cat}); K.rated = hkey(it); redraw(); }
    else if (a === "restart" && it) { savePos(it.url, 0); whole(it, 0); }
    else if (a === "abclear") { K.ab = null; K.refHtml = K.refC ? refPlot(K.refC) : K.refHtml; redraw(); }
    else if (a === "rate") { K.rate = +d.v; saveOpts(); if (A().playing("zk") && it) listenLine(it); else { const el = A().curAudio(); if (el && A().playing("zkall")) el.playbackRate = K.rate; redraw(); } }
    else if (a === "rep") { K.rep = +d.v; saveOpts(); if (!K.rep) K.tok++; redraw(); }
    else if (a === "gap") { K.gap = +d.v; saveOpts(); redraw(); }
    else if (a === "drill" && it) { if (A().isLive()) return true; K.drill = true; K.lastMode = "echo"; K.echo = "playing"; K.res = null; const tok = ++K.tok, [s0, s1] = seg(it); redraw();
      A().playSrc(it.url, "zk", s0, s1, {rate:K.rate, onEnd:() => { K.echo = false; if (tok !== K.tok) { K.drill = false; return redraw(); } setTimeout(() => record(), 250); }}).catch(() => { K.echo = false; K.drill = false; redraw(); }); }
    else if (a === "echo" && it) { if (A().isLive() || (K.echo && A().playing("zk"))) return true; K.lastMode = "echo"; K.echo = "playing"; K.res = null; const tok = ++K.tok; redraw();
      const [e0, e1] = seg(it); A().playSrc(it.url, "zk", e0, e1, {rate:K.rate, onEnd:() => { if (tok !== K.tok) { K.echo = false; return redraw(); } K.echo = false; setTimeout(() => record(), 250); }}).catch(() => { K.echo = false; redraw(); }); }
    else if (a === "me" && K.blob) { if (A().playing("zkme")) A().stopPlay(); else A().playSrc(URL.createObjectURL(K.blob), "zkme").catch(() => {}); }
    else if (a === "cmp" && it && K.blob) { if (A().playing("zkcmp") || A().playing("zkme2")) { K.tok++; A().stopPlay(); } else compareBack(it); }
    else if (a === "whole" && it) { if (A().playing("zkall")) A().stopPlay(); else whole(it, POS()[it.url] || 0); }
    else if (a === "along" && it) {
      if (A().isLive()) return true;
      let hp = null; try { hp = localStorage.getItem("geez-along-hp"); } catch(e) {}
      if (hp == null) { K.askHp = true; return redraw(); }
      K.lastMode = "along"; K.tok++;
      if (hp === "1") record(true); else { K.alongPlay = true; const [s0, s1] = seg(it); A().playSrc(it.url, "zk", s0, s1, {rate:K.rate, onEnd:() => { K.alongPlay = false; redraw(); }}).catch(() => { K.alongPlay = false; redraw(); }); redraw(); }
    }
    else if (a === "hp") { try { localStorage.setItem("geez-along-hp", d.v); } catch(e) {} K.askHp = false; redraw(); return click({dataset:{zk:"along"}}); }
    else if (a === "hpreset") { try { localStorage.removeItem("geez-along-hp"); } catch(e) {} K.askHp = true; redraw(); }
    else if (a === "sing" && it) { A().stopPlay(); openSing(it); }
    else if (a === "rec") { K.lastMode = "rec"; K.tok++; if (!A().isLive()) record(); }
    else if (a === "stop") A().stopLive();
    return true;
  }
  // drag across the melody line to mark the part to drill (same as the From/To sliders)
  let zdrag = null;
  const zfrac = (e, r) => Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  function zpaint() { if (!K.refC) return; K.refHtml = refPlot(K.refC); const el = document.getElementById("zk_ref"); if (el) el.innerHTML = K.refHtml; }
  document.addEventListener("pointerdown", e => { const el = e.target.closest && e.target.closest("#zk_ref"); if (!el || !K.refC) return; const it = item(); if (!it || K.refFor !== hkey(it)) return;
    const r = el.getBoundingClientRect(); zdrag = {r, f0:zfrac(e, r), x0:e.clientX, moved:false, key:hkey(it)}; try { el.setPointerCapture(e.pointerId); } catch(err) {} });
  document.addEventListener("pointermove", e => { if (!zdrag) return; if (Math.abs(e.clientX - zdrag.x0) > 6) zdrag.moved = true; if (!zdrag.moved) return; e.preventDefault();
    const f = zfrac(e, zdrag.r); K.ab = {key:zdrag.key, a:Math.min(zdrag.f0, f), b:Math.max(zdrag.f0, f)}; zpaint(); });
  document.addEventListener("pointerup", () => { if (!zdrag) return; const d = zdrag; zdrag = null; if (!d.moved) return; if (K.ab && K.ab.b - K.ab.a < 0.05) K.ab = null; zpaint(); redraw(); });
  document.addEventListener("pointercancel", () => { zdrag = null; });
  function change(t, e) {
    if (t.dataset && t.dataset.zkt === "ml" && K.edit && K.edit.pick) { const l = K.edit.lines[+t.dataset.i], k = K.edit.pick.k; l.m = l.m || {};
      const lt = [...t.value].filter(c => MLOK.test(c)).slice(0, 4).join(""), v = lt + mSplit(l.m[k]).mk; if (v) l.m[k] = v; else delete l.m[k];
      const b = document.querySelector(`[data-zk="spick"][data-i="${t.dataset.i}"][data-v="${k}"] span`); if (b) b.textContent = v; return true; }
    if (t.dataset && t.dataset.zkt && K.edit) { if (t.dataset.zkt === "source") K.edit.source = t.value; else K.edit.lines[+t.dataset.i][t.dataset.zkt] = t.value; return true; }
    if (t.dataset && t.dataset.zkab) { const it = item(); if (!it) return true; const cur = abOn(it) ? K.ab : {key:hkey(it), a:0, b:1}; cur[t.dataset.zkab] = +t.value / 100; if (cur.b - cur.a < 0.05) { if (t.dataset.zkab === "a") cur.a = Math.max(0, cur.b - 0.05); else cur.b = Math.min(1, cur.a + 0.05); } K.ab = cur;
      if (K.refC) { K.refHtml = refPlot(K.refC); const el = document.getElementById("zk_ref"); if (el) el.innerHTML = K.refHtml; }
      if (e.type === "change") redraw(); return true; }
    if (t.id === "zk_g") { A().stopPlay(); K.g = +t.value; K.i = 0; K.ph = 0; K.res = null; save(); redraw(); return true; }
    if (t.id === "zk_i") { A().stopPlay(); K.i = +t.value; K.ph = 0; K.res = null; save(); redraw(); return true; }
    if (t.dataset && t.dataset.zkfile) { if (e.type !== "change" || !t.files[0]) return true; const f = t.files[0]; K.blob = f; K.busy = "Reading your recording…"; K.res = null; redraw();
      A().decodeFile(f).then(A().contourFromBuffer).then(c => { K.busy = "Comparing with the recording…"; redraw(); return score(c); }).catch(err => { K.busy = ""; K.res = {zkey:hkey(item()), err:"Could not read that audio file (" + ((err && err.message) || "decode failed") + "). Try .m4a, .mp3 or .wav."}; redraw(); });
      return true; }
    return false;
  }
  function today() { A().stopPlay(); K.cat = "misbak"; K.res = null; K.msg = ""; if (K.cats.misbak) applyToday(K.cats.misbak); else K.wantToday = true; save(); }
  function select(cat, g, i, ph) { K.cat = cat; K.g = +g || 0; K.i = +i || 0; K.ph = +ph || 0; K.res = null; K.msg = ""; save(); }
  async function catalog() { // all titles, for search: [[cat, g, i, title, groupName]]
    const ix = K.idx || await getJSON("data/zema/index.json"); K.idx = K.idx || ix;
    const metas = await Promise.all(ix.cats.map(c => K.cats[c.cat] ? Promise.resolve(K.cats[c.cat]) : getJSON("data/zema/" + c.cat + ".json").then(j => (K.cats[c.cat] = j))));
    const out = []; metas.forEach((C, ci) => C.groups.forEach((g, gi) => g[1].forEach((x, ii) => out.push([ix.cats[ci].cat, gi, ii, x[0], g[0], ix.cats[ci].name])))); return out;
  }
  // one tap from the Zema tab: today's Misbak in the Sing screen (prefers today's chant whose words are known)
  async function loadFor(cat) {
    if (!K.idx) K.idx = await getJSON("data/zema/index.json");
    if (!K.cats[cat]) K.cats[cat] = await getJSON("data/zema/" + cat + ".json");
    if (FCATS.includes(cat) && !FW[cat]) { try { FW[cat] = await getJSON("data/zema/" + cat + "-words.json"); } catch(e) { FW[cat] = {}; } fwLoad[cat] = true; }
    if (cat === "misbak") PSW = FW.misbak;
  }
  // ★ saved chants (this phone + account): {url: {t, c, g, at}}; opened by url, so they survive the lists being rebuilt
  const SV = "geez-zk-saved";
  const saved = () => { try { return JSON.parse(localStorage.getItem(SV) || "{}"); } catch(e) { return {}; } };
  function toggleSave(it) { const o = saved(); if (o[it.url]) delete o[it.url]; else o[it.url] = {t:it.title, c:K.cat, g:it.g, at:Date.now()}; try { localStorage.setItem(SV, JSON.stringify(o)); } catch(e) {} if (window.SYNC) SYNC.soon(); }
  async function openUrl(cat, url) {
    await loadFor(cat); const C = K.cats[cat]; if (!C) return false;
    for (let g = 0; g < C.groups.length; g++) { const i = C.groups[g][1].findIndex(x => x[1] === url || (C.base || "") + x[1] === url || url.endsWith("/" + x[1])); if (i >= 0) { select(cat, g, i, 0); return true; } }
    return false;
  }
  // reopen a chant on the Sing screen at one line (from "Lines to work on")
  async function singAt(cat, g, i, line) {
    if (!window.SING) return false; await loadFor(cat);
    K.cat = cat; K.g = +g || 0; K.i = +i || 0; K.ph = 0; K.res = null; save();
    const it = item(); if (!it) return false; openSing(it, line); return true;
  }
  async function singToday() {
    if (!window.SING) return false;
    await loadFor("misbak");
    const C = K.cats.misbak, t = todayIdx(C); K.cat = "misbak";
    if (t) { const e = ethToday(), pre = MONTHS[e.month - 1] + " " + e.day + " ", its = C.groups[t[0]][1], cands = its.map((x, k) => [x, k]).filter(([x]) => x[0].startsWith(pre)), best = cands.find(([x]) => PSW[x[1]]) || cands[0]; K.g = t[0]; K.i = best ? best[1] : t[1]; }
    K.ph = 0; K.res = null; save();
    const it = item(); if (!it) return false; openSing(it); return true;
  }
  // ---------- Mezmur (data/zema/mezmur.json): the Mezmure Tewahedo albums follow the church year ----------
  // groups: 0 Lent→Pentecost, 1 New Year→Hidar 12 (St Michael), 2 Christmas, 3 Epiphany, 4 solo album (rotation only)
  function mezSeason() {
    const e = ethToday();
    try { if (typeof easterJdn === "function" && typeof todayJdn === "function" && typeof jdn2g === "function") { const j = todayJdn(), off = j - easterJdn(jdn2g(j).y); if (off >= -55 && off <= 49) return {g:0, why:"Lent to Pentecost"}; } } catch(err) {}
    if (e.month === 1 || e.month === 2 || (e.month === 3 && e.day <= 12)) return {g:1, why:"New Year to St Michael"};
    if ((e.month === 3 && e.day > 12) || e.month === 4) return {g:2, why:"the Christmas season"};
    if (e.month === 5) return {g:3, why:"the Epiphany season"};
    return {g:null, why:""};
  }
  const dayNo = () => Math.floor(Date.now() / 864e5);
  function mezPick(C) { // one song a day: from the season's album, otherwise rotating through all songs
    const s = mezSeason();
    const gi = s.g == null ? -1 : C.groups.findIndex(g => g[0].indexOf(["ቁ፩", "ቁ፪", "ቁ፫", "ቁ፬"][s.g]) >= 0); // album by its number, not its position
    if (gi >= 0) { const n = C.groups[gi][1].length; return {g:gi, i:dayNo() % n, why:s.why}; }
    const all = []; C.groups.forEach((g, gi) => g[1].forEach((x, ii) => all.push([gi, ii])));
    const [g, i] = all[dayNo() % all.length]; return {g, i, why:""};
  }
  async function mezmur() { await loadFor("mezmur"); const C = K.cats.mezmur, p = mezPick(C); return {groups:C.groups.map(g => ({name:g[0], songs:g[1].map(x => x[0])})), pick:p, title:C.groups[p.g][1][p.i][0], album:C.groups[p.g][0]}; }
  async function singMezmur(g, i) {
    if (!window.SING) return false; await loadFor("mezmur");
    const C = K.cats.mezmur, p = g == null ? mezPick(C) : {g:+g, i:+i};
    K.cat = "mezmur"; K.g = p.g; K.i = p.i; K.ph = 0; K.res = null; save();
    const it = item(); if (!it) return false; openSing(it); return true;
  }
  const todayTitle = () => { const C = K.cats.misbak; if (!C) return ""; const t = todayIdx(C); return t ? C.groups[t[0]][1][t[1]][0] : ""; };
  // Ge'ez mezmurs of the Tsige season (Aquaquam "Mezmur" groups) whose words were found: scored, with words
  async function gezMezmur() {
    await loadFor("aquaquam"); const C = K.cats.aquaquam, W = FW.aquaquam || {}, out = [];
    C.groups.forEach((g, gi) => { if (!/^Mezmur/.test(g[0])) return; g[1].forEach((x, ii) => { if (!W[x[1]]) return; const t = x[0].split("·")[0].replace(/^\s*\d+\s*-\s*/, "").trim(), eq = t.indexOf("=");
      out.push({g:gi, i:ii, title:eq >= 0 ? t.slice(eq + 1).trim() : t, style:eq >= 0 ? t.slice(0, eq).trim() : "", group:g[0].replace(/^Mezmur · /, "")}); }); });
    return out;
  }
  return {saved, openUrl, singToday, singAt, mezmur, singMezmur, gezMezmur, autoSing:() => { K.autoSing = true; }, view, click, change, today, select, catalog, _dec:dec, _eth:ethToday};
})();
