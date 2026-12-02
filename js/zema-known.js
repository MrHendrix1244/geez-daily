// Known zemas: practise against published recordings (ethiopianorthodox.org).
// The audio is NOT copied into the app: it streams from the source site. The app ships only titles, the source address
// and melody lines (pitch contours) measured from the recordings with the same detector used on your voice, so scores
// compare like with like. Data: data/zema/index.json, <cat>.json (titles, phrases), <cat>-<n>.json (contours).
var ZKNOWN = (function(){
  const K = {idx:null, cats:{}, chunks:{}, cat:null, g:0, i:0, ph:0, busy:"", msg:"", res:null, rec:false, load:"", rate:1, loop:false, echo:false, blob:null, tok:0};
  try { const o = JSON.parse(localStorage.getItem("geez-known-opts") || "{}"); if (o.rate) K.rate = o.rate; } catch(e) {}
  try { Object.assign(K, JSON.parse(localStorage.getItem("geez-known-sel") || "{}")); } catch(e) {}
  const A = () => ZEMA._api, esc = s => A().esc(s);
  const save = () => { try { localStorage.setItem("geez-known-sel", JSON.stringify({cat:K.cat, g:K.g, i:K.i, ph:K.ph})); } catch(e) {} };
  const hist = () => { try { return JSON.parse(localStorage.getItem("geez-known-hist") || "{}"); } catch(e) { return {}; } };
  const redraw = () => { if (A().z.sub === "known") A().draw(); };
  const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });

  // contour string → array of midi*10 (-1 = silence). See tools/zbuild.py for the format.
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
  const MONTHS = ["Meskerem","Tikimt","Hidar","Tahsas","Tir","Yekatit","Megabit","Miyazya","Ginbot","Sene","Hamle","Nehase","Pagume"];

  function ensure() {
    if (!K.idx && !K.load) { K.load = "idx"; getJSON("data/zema/index.json").then(j => { K.idx = j; K.load = ""; if (!K.cat || !j.cats.some(c => c.cat === K.cat)) K.cat = j.cats[0].cat; redraw(); }).catch(e => { K.load = ""; K.msg = "Could not load the zema list (" + e.message + "). Check your connection."; redraw(); }); return; }
    if (K.idx && K.cat && !K.cats[K.cat] && K.load !== "cat:" + K.cat) { const c = K.cat; K.load = "cat:" + c; getJSON("data/zema/" + c + ".json").then(j => { K.cats[c] = j; K.load = ""; if (!j.groups[K.g]) { K.g = 0; K.i = 0; K.ph = 0; } if (!j.groups[K.g][1][K.i]) { K.i = 0; K.ph = 0; } if (c === "misbak" && K.wantToday) applyToday(j); redraw(); }).catch(e => { K.load = ""; K.msg = "Could not load " + c + " (" + e.message + ")."; redraw(); }); }
  }
  function todayIdx(C) { const e = ethToday(), m = MONTHS[e.month - 1], ti = todayIdx(C) || [-1, -1], gi = ti[0], ii = ti[1]; return gi >= 0 && ii >= 0 ? [gi, ii] : null; }
  function applyToday(C) { K.wantToday = false; const t = todayIdx(C); if (t) { K.g = t[0]; K.i = t[1]; K.ph = 0; K.res = null; save(); } }
  function item() { const C = K.cats[K.cat]; if (!C) return null; const g = C.groups[K.g]; if (!g) return null; const it = g[1][K.i]; if (!it) return null; return {C, g:g[0], title:it[0], url:/^https?:/.test(it[1]) ? it[1] : C.base + it[1], dur:it[2], o:it[3], ph:it[4], k:it[5]}; }
  async function contourOf(it) { // full trimmed contour of the item, decoded
    const key = K.cat + "-" + it.k[0];
    if (!K.chunks[key]) K.chunks[key] = getJSON("data/zema/" + key + ".json");
    const ch = await K.chunks[key]; return dec(ch[it.k[1]]);
  }
  function octFix(v) { // pitch trackers sometimes jump an octave; fold such jumps back towards the local median (±1 s)
    return v.map((x, i) => { if (x < 0) return x; const w = []; for (let j = Math.max(0, i - 20); j <= Math.min(v.length - 1, i + 20); j++) if (v[j] >= 0) w.push(v[j]); w.sort((a, b) => a - b); const m = w[w.length >> 1], d = x - m; return Math.abs(d) >= 90 && Math.abs(d) <= 150 ? x - Math.sign(d) * 120 : x; });
  }
  async function phraseRef(it, p) { const c = await contourOf(it), [t0, t1] = it.ph[p]; return A().trim(A().decC(octFix(c.slice(Math.round(t0 / 0.05), Math.round(t1 / 0.05) + 1)))); }
  const mmss = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const hkey = it => it.url + "#" + K.ph;
  // the shared feedback speaks of "him" (a priest); here the reference is a recording
  const neutral = s => s.replace(/\bhis key\b/g, "the recording's key").replace(/\bhim\b/g, "the recording").replace(/\bhe moves\b/g, "the singer moves").replace(/\bhe lingers\b/g, "the singer lingers").replace(/\bHe\b/g, "The singer").replace(/\bhe\b/g, "the singer").replace(/\bhis\b/g, "the singer's");

  function refPlot(c) {
    const v = c.map(p => p[1]).filter(x => x != null); if (v.length < 2) return "";
    const lo = Math.min(...v) - 1, hi = Math.max(...v) + 1, T = c[c.length - 1][0] || 1;
    let d = "", pen = false; c.forEach(p => { if (p[1] == null) { pen = false; return; } d += (pen ? "L" : "M") + (p[0] / T * 600).toFixed(1) + "," + (95 - (p[1] - lo) / (hi - lo) * 90).toFixed(1); pen = true; });
    return `<svg viewBox="0 0 600 100" preserveAspectRatio="none" style="width:100%;height:70px;background:var(--bg);border-radius:10px;margin:8px 0"><path d="${d}" fill="none" stroke="var(--gold)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
  }

  function view() {
    ensure();
    const sel = "width:100%;min-width:0;font-size:16px;padding:11px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)";
    let h = `<h2 style="margin:8px 0 6px">Known zemas</h2><p class="mute" style="margin:0 0 12px">Choose a chant, listen to one line, then sing it back. You are scored on melody, rhythm, ornaments and pitch level against the recording.</p>`;
    if (K.msg) h += `<div class="card" style="background:var(--bad)">${esc(K.msg)}</div>`;
    if (!K.idx) return h + `<div class="card"><span class="qspin"></span> Loading the list…</div>`;
    h += `<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-bottom:10px">${K.idx.cats.map(c => `<button class="chip ${c.cat === K.cat ? "on" : ""}" data-zk="cat" data-v="${c.cat}" style="flex:none;padding:8px 12px;border-radius:99px;border:1px solid ${c.cat === K.cat ? "var(--red)" : "var(--line)"};background:${c.cat === K.cat ? "var(--red)" : "var(--card)"};color:${c.cat === K.cat ? "#fff" : "var(--ink)"};font-weight:700;cursor:pointer">${esc(c.name)} <span style="opacity:.75;font-weight:500">${c.n}</span></button>`).join("")}</div>`;
    const C = K.cats[K.cat];
    if (!C) return h + `<div class="card"><span class="qspin"></span> Loading…</div>`;
    let today = "";
    if (K.cat === "misbak") { const e = ethToday(), m = MONTHS[e.month - 1], ti = todayIdx(C) || [-1, -1], gi = ti[0], ii = ti[1]; today = `<div class="note" style="margin:-2px 0 10px">Today is ${e.day} ${m} ${e.year} (Ethiopian calendar). ${ii >= 0 ? `<button data-zk="today" data-g="${gi}" data-i="${ii}" style="background:none;border:0;padding:0;color:var(--red);font-weight:700;cursor:pointer;text-decoration:underline">Open today's misbak</button>` : "No yearly misbak recording for today in this set."}</div>`; }
    h += `<p class="note" style="margin:0 0 8px">${esc(C.desc)}</p>` + today;
    h += `<div style="display:grid;gap:8px;margin-bottom:12px"><select id="zk_g" aria-label="Group" style="${sel}">${C.groups.map((g, k) => `<option value="${k}" ${k === K.g ? "selected" : ""}>${esc(g[0])} (${g[1].length})</option>`).join("")}</select>
      <select id="zk_i" aria-label="Chant" style="${sel}" class="gz">${(C.groups[K.g] || ["", []])[1].map((x, k) => `<option value="${k}" ${k === K.i ? "selected" : ""}>${esc(x[0])}</option>`).join("")}</select></div>`;
    const it = item(); if (!it) return h;
    const H = hist();
    h += `<div class="card qcard"><div class="gz" style="font-size:19px;font-weight:700;line-height:1.4">${esc(it.title)}</div><div class="note">${esc(it.g)} · ${it.dur >= 299 ? "over 5 min · lines from the first 5 min" : mmss(it.dur)} · ${it.ph.length} line${it.ph.length === 1 ? "" : "s"}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 4px">${it.ph.map((p, k) => { const s = (H[it.url + "#" + k] || []); const best = s.length ? Math.max(...s.map(x => x.s)) : null; return `<button data-zk="ph" data-v="${k}" style="padding:8px 10px;border-radius:10px;border:2px solid ${k === K.ph ? "var(--red)" : "var(--line)"};background:${k === K.ph ? "var(--bg)" : "var(--card)"};color:var(--ink);cursor:pointer;font-weight:700;min-width:58px">Line ${k + 1}<br><span class="note" style="font-weight:500">${best != null ? "best " + best : mmss(p[0])}</span></button>`; }).join("")}</div>
      <div id="zk_ref">${K.refHtml && K.refFor === hkey(it) ? K.refHtml : ""}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn" data-zk="listen">${A().playing("zk") ? "■ Stop" : "▶ Listen to line " + (K.ph + 1)}</button><button class="btn ghost" data-zk="whole">${A().playing("zkall") ? "■ Stop" : "▶ Whole chant"}</button></div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:10px"><span class="note">Speed</span>${[[1, "1×"], [0.75, "¾×"], [0.6, "0.6×"]].map(r => `<button class="chip ${K.rate === r[0] ? "on" : ""}" data-zk="rate" data-v="${r[0]}" style="cursor:pointer">${r[1]}</button>`).join("")}<button class="chip ${K.loop ? "on" : ""}" data-zk="loop" style="cursor:pointer;margin-left:6px">🔁 Loop${K.loop ? " on" : ""}</button></div>
      <p class="note" style="margin:4px 0 0">Slow it down to hear every turn of the melody; the pitch stays the same. Loop repeats the line until you stop it.</p>
      <p class="note" style="margin:10px 0 0">Line ${K.ph + 1}: ${mmss(it.o + it.ph[K.ph][0])}–${mmss(it.o + it.ph[K.ph][1])} of the recording. Audio streams from <a href="${esc(C.page)}" target="_blank" rel="noopener">ethiopianorthodox.org</a>; you need a connection to listen.</p></div>`;
    if (!K.refHtml || K.refFor !== hkey(it)) setTimeout(() => { const key = hkey(it); phraseRef(it, K.ph).then(c => { K.refFor = key; K.refHtml = refPlot(c); const el = document.getElementById("zk_ref"); if (el && hkey(item() || {}) === key) el.innerHTML = K.refHtml; }).catch(() => {}); }, 0);
    const micOk = A().hasMic();
    h += `<div class="card qcard"><b style="font-size:17px">Sing line ${K.ph + 1}</b><p class="mute" style="margin:6px 0 12px">Listen first. Then sing the same line in your own key; the key is allowed for. <b>Echo</b> works like learning from a teacher: the line plays${K.rate !== 1 ? " (at " + K.rate + "×)" : ""}, then the app records you singing it back.</p>${K.echo === "playing" && A().playing("zk") ? `<div class="note" style="margin-bottom:8px">🔊 Listen… recording starts when the line ends.</div>` : ""}
      ${K.rec ? `<div style="display:flex;align-items:center;gap:10px"><button class="btn red" data-zk="stop">■ Stop</button><span id="zk_live" class="note">Listening…</span></div><svg viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:90px;background:var(--bg);border-radius:10px;margin-top:8px"><polyline id="zk_pl" fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`
        : `<div style="display:flex;gap:8px;flex-wrap:wrap">${micOk ? `<button class="btn" data-zk="echo" ${K.busy ? "disabled" : ""} title="Plays the line, then records you straight after">🗣 Echo: hear it, sing it</button><button class="btn red" data-zk="rec" ${K.busy ? "disabled" : ""}>● Record</button>` : ""}<label class="btn ghost" style="cursor:pointer">Upload a recording<input type="file" accept="audio/*" data-zkfile="1" hidden></label></div>${micOk ? "" : A().micHelp()}`}
      ${K.busy ? `<div style="display:flex;gap:10px;align-items:center;margin-top:10px"><span class="qspin"></span>${esc(K.busy)}</div>` : ""}${result(it)}</div>`;
    h += `<p class="note">Recordings © ethiopianorthodox.org, used for personal practice and linked to their pages; they are not copied into this app. Only melody lines measured from them are stored. Titles are as given on the site.</p>`;
    return h;
  }
  function result(it) {
    const r = K.res; if (!r || r.zkey !== hkey(it)) return "";
    if (r.err) return `<div class="card" style="background:var(--bad);margin:12px 0 0">${esc(r.err)}</div>${K.blob ? `<button class="btn ghost" data-zk="me" style="margin-top:8px">${A().playing("zkme") ? "■ Stop" : "▶ Hear what was recorded"}</button>` : ""}`;
    const s = (hist()[hkey(it)] || []).slice(-8), col = r.overall >= 80 ? "var(--green)" : r.overall >= 58 ? "var(--gold)" : "var(--red)";
    return `<div style="margin-top:14px"><div style="display:flex;gap:14px;align-items:center"><div style="font-size:46px;font-weight:800;color:${col}">${r.overall}</div><b>${r.overall >= 85 ? "Very close to the recording" : r.overall >= 70 ? "Close" : r.overall >= 55 ? "Getting there" : "Keep listening and trying"}</b></div>
      <div class="card" style="background:var(--bg);margin:10px 0;padding:12px">${A().bar("Melody", r.score)}${A().bar("Rhythm", r.rhythm)}${A().bar("Ornaments", r.orn)}${A().bar("Pitch level", r.key)}</div>
      ${A().plot(r).replace("reference's key", "recording's key").replace("> reference", "> recording")}<ul style="padding-left:20px;margin:10px 0">${A().detailFeedback(r).map(t => `<li>${esc(neutral(t))}</li>`).join("")}</ul>
      ${s.length > 1 ? `<div class="note">Your attempts on this line: ${s.map(x => x.s).join(" → ")}</div>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost" data-zk="${K.lastMode === "echo" ? "echo" : "rec"}">Try again</button>${K.blob ? `<button class="btn ghost" data-zk="me">${A().playing("zkme") ? "■ Stop" : "▶ Hear yourself"}</button><button class="btn ghost" data-zk="cmp">${A().playing("zkcmp") || A().playing("zkme2") ? "■ Stop" : "▶ Recording, then you"}</button>` : ""}${window.SHARECARD ? `<button class="btn ghost" data-zk="share">↗ Share score</button>` : ""}${K.ph < it.ph.length - 1 ? `<button class="btn" data-zk="next">Next line ›</button>` : ""}</div></div>`;
  }
  async function score(att) {
    const it = item(); if (!it) return; const key = hkey(it);
    try {
      const fv = octFix(att.map(p => p[1] == null ? -1 : Math.round(p[1] * 10))); att = att.map((p, k) => [p[0], fv[k] < 0 ? null : fv[k] / 10]);
      const ref = await phraseRef(it, K.ph), r = A().detailed(ref, att); r.zkey = key;
      if (!r.err) { const H = hist(); (H[key] = H[key] || []).push({t:Date.now(), s:r.overall}); H[key] = H[key].slice(-30); try { localStorage.setItem("geez-known-hist", JSON.stringify(H)); const TT = JSON.parse(localStorage.getItem("geez-known-titles") || "{}"); TT[key] = {t:it.title, l:K.ph + 1, c:K.cat, g:K.g, i:K.i}; localStorage.setItem("geez-known-titles", JSON.stringify(TT)); } catch(e) {} if (window.award) try { award(Math.round(r.overall / 10)); } catch(e) {} }
      K.res = r;
    } catch(e) { K.res = {zkey:key, err:"Could not load this chant's melody (" + ((e && e.message) || "error") + ")."}; }
    K.busy = ""; redraw();
  }
  async function record() {
    const it = item(); if (!it) return; A().stopPlay();
    const [t0, t1] = it.ph[K.ph], secs = (t1 - t0) * 1.4 + 3, pts = [];
    K.rec = true; K.res = null; redraw();
    try {
      const out = await A().recordLive(secs, (t, m) => { if (m != null) pts.push([t, m]); const pl = document.getElementById("zk_pl"), nt = document.getElementById("zk_live"); if (pl && pts.length > 1) { const v = pts.map(p => p[1]), lo = Math.min(...v) - 1, hi = Math.max(...v) + 1; pl.setAttribute("points", pts.map(p => (p[0] / secs * 600).toFixed(1) + "," + (115 - (p[1] - lo) / (hi - lo) * 110).toFixed(1)).join(" ")); } if (nt) nt.textContent = (m != null ? "Hearing " + A().nName(m) : "Listening…") + " · " + Math.max(0, Math.ceil(secs - t)) + " s"; });
      K.rec = false; K.blob = out.blob || null; K.busy = "Comparing with the recording…"; redraw(); await score(out.contour);
    } catch(e) { K.rec = false; A().micFail(e); K.busy = ""; redraw(); }
  }
  function listenLine(it) {
    const tok = ++K.tok, ph = K.ph;
    A().playSrc(it.url, "zk", it.o + it.ph[ph][0], it.o + it.ph[ph][1] + 0.3, {rate:K.rate, onEnd:() => { if (K.loop && tok === K.tok && K.ph === ph) setTimeout(() => { if (K.loop && tok === K.tok && K.ph === ph) listenLine(it); }, 900); }}).catch(() => {});
  }
  function click(t) {
    const d = t.dataset; if (d.zk == null) return false;
    const it = item(), a = d.zk;
    if (a === "cat") { A().stopPlay(); K.cat = d.v; K.g = 0; K.i = 0; K.ph = 0; K.res = null; K.msg = ""; save(); redraw(); }
    else if (a === "today") { K.g = +d.g; K.i = +d.i; K.ph = 0; K.res = null; save(); redraw(); }
    else if (a === "ph") { A().stopPlay(); K.ph = +d.v; K.res = null; save(); redraw(); }
    else if (a === "share" && it && K.res && !K.res.err) { const r = K.res, cat = ((K.idx && K.idx.cats.find(c => c.cat === K.cat)) || {}).name || "Zema";
      SHARECARD.share({label:"Zema practice · " + cat, head:r.overall + "%", big:true, text:"I sang " + it.title + ", line " + (K.ph + 1) + ", and matched the recording " + r.overall + "%. Melody " + r.score + " · Rhythm " + r.rhythm + " · Ornaments " + r.orn + ".", cite:"Practise against the recordings in Ge'ez Daily"}); }
    else if (a === "next" && it) { K.ph = Math.min(it.ph.length - 1, K.ph + 1); K.res = null; save(); redraw(); }
    else if (a === "listen" && it) { if (A().playing("zk")) { K.tok++; A().stopPlay(); } else listenLine(it); }
    else if (a === "rate") { K.rate = +d.v; try { localStorage.setItem("geez-known-opts", JSON.stringify({rate:K.rate})); } catch(e) {} if (A().playing("zk") && it) listenLine(it); else redraw(); }
    else if (a === "loop") { K.loop = !K.loop; if (!K.loop) K.tok++; redraw(); }
    else if (a === "echo" && it) { if (A().isLive() || (K.echo && A().playing("zk"))) return true; K.lastMode = "echo"; K.echo = "playing"; K.res = null; const tok = ++K.tok; redraw();
      A().playSrc(it.url, "zk", it.o + it.ph[K.ph][0], it.o + it.ph[K.ph][1] + 0.3, {rate:K.rate, onEnd:() => { if (tok !== K.tok) { K.echo = false; return redraw(); } K.echo = false; setTimeout(() => record(), 250); }}).catch(() => { K.echo = false; redraw(); }); }
    else if (a === "me" && K.blob) { if (A().playing("zkme")) A().stopPlay(); else A().playSrc(URL.createObjectURL(K.blob), "zkme").catch(() => {}); }
    else if (a === "cmp" && it && K.blob) { if (A().playing("zkcmp") || A().playing("zkme2")) { K.tok++; A().stopPlay(); } else { const tok = ++K.tok; A().playSrc(it.url, "zkcmp", it.o + it.ph[K.ph][0], it.o + it.ph[K.ph][1] + 0.3, {onEnd:() => { if (tok === K.tok) setTimeout(() => { if (tok === K.tok) A().playSrc(URL.createObjectURL(K.blob), "zkme2").catch(() => {}); }, 500); }}).catch(() => {}); } }
    else if (a === "whole" && it) { if (A().playing("zkall")) A().stopPlay(); else A().playSrc(it.url, "zkall").catch(() => {}); }
    else if (a === "rec") { K.lastMode = "rec"; K.tok++; if (!A().isLive()) record(); }
    else if (a === "stop") A().stopLive();
    return true;
  }
  function change(t, e) {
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
  return {view, click, change, today, select, catalog, _dec:dec, _eth:ethToday};
})();
