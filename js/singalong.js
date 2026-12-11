// Sing screen: the words move with the chant. Line by line, the student hears the priest (the words light up as it plays),
// then it's their turn (the same words light up at the same pace while they sing), then the next line.
// Line timings come from the priest (lesson timings, or timed chant words). Within a line the highlight moves at an even
// pace through the syllables (one Ge'ez letter = one syllable); chant stretches syllables, so this is close, not exact.
// When lines were spread over the recording automatically, the screen says the timing is approximate.
var SING = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const syl = w => Math.max(1, (w.match(/[ሀ-፟]/g) || []).length || Math.ceil(w.length / 3));
  const splitWords = g => String(g || "").split(/[\s፡]+/).filter(Boolean);
  const E = () => window.ZEMA && ZEMA.engine, A = () => window.ZEMA && ZEMA._api;
  let S = null;
  const dead = tok => !S || tok !== S.tok;

  // spread text lines over the recording's phrases by syllable count (used when the counts don't match)
  function distribute(textLines, phrases) {
    const words = textLines.flatMap(l => splitWords(l)); if (!words.length || !phrases.length) return [];
    if (textLines.length === phrases.length) return phrases.map((p, i) => ({a:p[0], b:p[1], g:textLines[i]}));
    const tot = words.reduce((s, w) => s + syl(w), 0), durs = phrases.map(p => p[1] - p[0]), D = durs.reduce((s, d) => s + d, 0);
    const out = phrases.map(p => ({a:p[0], b:p[1], w:[]})); let acc = 0, k = 0, edge = durs[0] / D;
    words.forEach(w => { const mid = (acc + syl(w) / 2) / tot; while (k < phrases.length - 1 && mid > edge) { k++; edge += durs[k] / D; } out[k].w.push(w); acc += syl(w); });
    return out.filter(l => l.w.length).map(l => ({a:l.a, b:l.b, g:l.w.join(" ")}));
  }

  // ---- score history (this phone only): per chant, newest last ----
  const HK = "geez-sing-hist";
  const hist = () => { try { return JSON.parse(localStorage.getItem(HK) || "{}"); } catch(e) { return {}; } };
  const when = x => x.at || x.d || 0;
  function histAdd(key, title, s, n, of, lines, re, replace) { const h = hist(), L = h[key] = h[key] || []; const old = replace && L.length ? L.pop() : null; L.push({at:old && old.at ? old.at : Date.now(), s, n, of, t:String(title || "").slice(0, 120), lines, re}); h[key] = h[key].slice(-20); try { localStorage.setItem(HK, JSON.stringify(h)); } catch(e) {} }
  const dayN = d => Math.floor((d - new Date(d).getTimezoneOffset() * 60000) / 864e5);
  function summary(pred) { // for the Zema / Mezmur cards: last session, days in a row with a scored session (pred picks sessions)
    const all = Object.values(hist()).flat().filter(x => !pred || pred(x)).sort((a, b) => when(a) - when(b)); if (!all.length) return null;
    const days = [...new Set(all.map(x => dayN(when(x))))].sort((a, b) => b - a), today = dayN(Date.now()); let run = 0;
    if (days[0] >= today - 1) { run = 1; for (let k = 1; k < days.length && days[k] === days[k - 1] - 1; k++) run++; }
    return {last:all[all.length - 1], streak:run, today:days[0] === today, sessions:all.length, recent:all.slice(-12).map(x => x.s)};
  }
  // lines to work on: per chant, each line's most recent score; lines under 70 %, weakest first
  function weakLines(max) {
    const out = [], h = hist();
    Object.entries(h).forEach(([key, list]) => { const last = {}; list.slice().sort((a, b) => when(a) - when(b)).forEach(e => { (e.lines || []).forEach(([i, v, txt]) => { last[i] = {v, at:when(e), txt, title:e.t, re:e.re || list[list.length - 1].re}; }); });
      Object.entries(last).forEach(([i, x]) => { if (x.v < 70 && x.re) out.push(Object.assign({key, i:+i}, x)); }); });
    return out.sort((a, b) => a.v - b.v || b.at - a.at).slice(0, max || 3);
  }
  const tone = v => v >= 75 ? "var(--green)" : v >= 50 ? "var(--gold-ink)" : "var(--red)";
  const avgBest = () => { const v = Object.values(S.best); return v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length) : null; };

  // o: {title, who, src (URL or Blob), offset, lines:[{a,b,g,en}], approx, score:async(i, take) -> {overall, html, tip} | null, source,
  //     ref:async i -> pitch contour [[t, midi|null]] of line i (draws the melody lane), key: history key}
  async function open(o) {
    close();
    let hp = null; try { hp = localStorage.getItem("geez-along-hp"); } catch(e) {}
    let pref = {}; try { pref = JSON.parse(localStorage.getItem("geez-sing") || "{}"); } catch(e) {}
    S = Object.assign({i:0, phase:"ready", mode:pref.mode || "repeat", rate:pref.rate || 1, mic:pref.mic !== false, auto:!!pref.auto, cue:pref.cue !== false, hp, res:{}, best:{}, refC:{}, live:[], msg:"", tok:0}, o);
    S.lines = (o.lines || []).filter(l => l.b > l.a).map(l => Object.assign({}, l, {w:splitWords(l.g)}));
    // o.intro = {skip: seconds where the chant starts, from: where line 1 would start with the opening included}
    if (o.startLine != null && o.startLine < S.lines.length) { S.i = o.startLine; S.only = true; }
    S.intro = o.intro && o.intro.skip > o.intro.from && S.lines.length && Math.abs(S.lines[0].a - o.intro.skip) < 0.05 ? o.intro : null; S.withIntro = false;
    const el = document.createElement("div"); el.id = "singOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Sing");
    el.style.cssText = "position:fixed;inset:0;z-index:88;background:var(--bg);color:var(--ink);display:flex;flex-direction:column";
    document.body.appendChild(el); el.addEventListener("click", click);
    const url = o.src instanceof Blob ? URL.createObjectURL(o.src) : o.src;
    S.audio = new Audio(); S.audio.preload = "auto"; S.audio.src = url; S.audio.setAttribute("playsinline", ""); S.url = url;
    try { S.audio.preservesPitch = true; } catch(e) {}
    S.audio.addEventListener("error", () => { if (S) { S.msg = "The recording couldn't be loaded. Check your internet connection."; S.phase = "ready"; draw(); } });
    draw();
  }
  function close() {
    if (!S) { const el = document.getElementById("singOv"); if (el) el.remove(); return; }
    S.tok++; clearTimeout(S.warmT); cancelAnimationFrame(S.raf); try { S.audio.pause(); } catch(e) {} if (E() && E().recording()) E().stopRecording(); if (E() && E().cool) E().cool(); dropMe();
    if (S.src instanceof Blob && S.url) URL.revokeObjectURL(S.url);
    const el = document.getElementById("singOv"); if (el) el.remove(); const done = S.onExit; S = null; if (done) done(); else if (window.ZEMA && ZEMA._api && ZEMA._api.draw) ZEMA._api.draw();
  }
  const savePref = () => { try { localStorage.setItem("geez-sing", JSON.stringify({mode:S.mode, rate:S.rate, mic:S.mic, auto:S.auto, cue:S.cue})); } catch(e) {} };
  const canScore = () => S.mic && E() && E().mic() && S.score && (S.mode === "repeat" || S.hp === "1");

  // ---- drawing ----
  function lineHTML(l, i) {
    const cur = i === S.i, past = i < S.i;
    // Yared's signs placed by a priest (l.m: {wordIndex: marks}) sit above their word
    const words = l.w.map((w, k) => `<span data-w="${k}" style="transition:color .12s">${l.m && l.m[k] ? `<ruby>${esc(w)}<rt style="font-size:.85em;color:var(--red);font-weight:400;line-height:1">${esc(l.m[k])}</rt></ruby>` : esc(w)}</span>`).join(" ");
    return `<button id="sl${i}" data-singline="${i}" aria-label="Line ${i + 1}${cur ? ", current" : ""}" aria-current="${cur ? "true" : "false"}" style="display:block;width:100%;text-align:left;border:0;font:inherit;color:inherit;background:transparent;cursor:pointer;padding:${cur ? "14px 12px" : "6px 12px"};border-radius:16px;margin:4px 0;${cur ? "background:var(--card) !important;box-shadow:0 2px 10px rgba(0,0,0,.06)" : ""};opacity:${cur ? 1 : past ? .45 : .7}">
      <div class="gz" lang="gez" style="font-size:${cur ? 30 : 21}px;line-height:1.45;font-weight:${cur ? 700 : 500}">${l.w.length ? words : `<span class="note" style="font-size:inherit">♪ Line ${i + 1}</span>`}</div>${l.en ? `<div class="note" style="font-size:${cur ? 15 : 13}px">${esc(l.en)}</div>` : ""}</button>`;
  }
  function banner() {
    const n = S.lines.length, L = `line ${S.i + 1} of ${n}`;
    const r = S.res[S.i];
    if (S.phase === "listen") return `<b style="color:var(--green)">🎧 Listen to ${esc(S.who || "the priest")}</b> · ${L}`;
    if (S.phase === "cue") return `♪ Your starting note…`;
    if (S.phase === "wait") return `<b>Your turn.</b> Say ${L} back when you're ready.`;
    if (S.phase === "turn") return `<b style="color:var(--red)">🎤 Recording: sing ${L}</b>${canScore() ? (S.noMeter ? " · tap <b>Done</b> when you finish" : " · tap Done when you finish") : " (not recorded)"}`;
    if (S.phase === "along") return `<b style="color:var(--red)">🎤 Sing along</b> · ${L}`;
    if (S.phase === "scoring") return `<span class="qspin"></span> Comparing…`;
    if (S.phase === "result" && !r) return `Line ${S.i + 1} done.`;
    if (S.phase === "result" && r) return r.err ? `<span style="color:var(--red)">${esc(r.err)}</span>` : `<span style="display:block;font-size:40px;font-weight:800;line-height:1.05;color:${tone(r.overall)}">${Math.round(r.overall)}<span style="font-size:18px;color:var(--mute)"> / 100</span></span><span class="note">Line ${S.i + 1} · ${word(r.overall)}${r.ai ? " · 🤖 rated like a priest" : ""}${S.best[S.i] > r.overall ? ` · your best ${S.best[S.i]}` : ""} · <button data-sing="details" style="border:0;background:none;color:var(--red);text-decoration:underline;font:inherit;cursor:pointer;padding:0">details</button></span>${S.going ? `<br><span class="note">${S.only || S.i >= S.lines.length - 1 ? "Finishing…" : "Next line in a moment…"} Tap Try again to stay.</span>` : ""}`;
    if (S.phase === "done") { const avg = avgBest(), nb = Object.keys(S.best).length;
      if (avg == null) return `<b>✓ Finished.</b> ${S.mic ? "No line could be scored. Sing a little louder, closer to the phone." : "Turn on 🎤 Score me in Options to get a score."}`;
      const prev = S.prev, weak = Object.entries(S.best).filter(([, v]) => v < 75).sort((a, b) => a[1] - b[1])[0], link = (k, t) => `<button data-sing="${k}" style="border:0;background:none;color:var(--red);text-decoration:underline;font:inherit;cursor:pointer;padding:0">${t}</button>`;
      return `<span style="display:block;font-size:38px;font-weight:800;line-height:1.1;color:${tone(avg)}">${avg}<span style="font-size:18px;color:var(--mute)"> / 100</span></span><b>Your score</b> · ${nb} of ${S.lines.length} lines scored${Object.values(S.tries || {}).some(n => n > 1) ? " (best try per line)" : ""}
        ${prev ? `<br><span class="note">Last time ${prev.s}%${prev.best > prev.s ? ` · your best ${prev.best}%` : ""}${avg > prev.best ? " · <b>new best</b>" : avg > prev.s ? ` · up ${avg - prev.s}` : ""}</span>` : ""}
        <span style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0 4px">${S.lines.map((l, i) => `<button data-singline="${i}" aria-label="Line ${i + 1}: ${S.best[i] != null ? S.best[i] + "%" : "not scored"}" style="min-width:44px;min-height:36px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:${S.best[i] != null ? tone(S.best[i]) : "var(--mute)"};font:inherit;font-weight:700;cursor:pointer">${S.best[i] != null ? S.best[i] : "–"}</button>`).join("")}</span>
        ${fixList()}${weak ? link("weak", "Practise line " + (+weak[0] + 1) + " again") + " · " : ""}${link("main", "sing it all again")}`; }
    if (S.phase === "paused") return `Paused at ${L}`;
    return `${n} line${n === 1 ? "" : "s"}. ${S.mode === "repeat" ? "Tap ▶: hear a line, sing it back, get a score out of 100." : "Tap ▶ and sing with the recording."}<br><span class="note">Tap any line to start there.</span>`;
  }
  const word = v => v >= 85 ? "excellent" : v >= 70 ? "good" : v >= 50 ? "getting there" : "listen again and copy the shape";
  // where to work: the weakest lines (under 75 %), each with what went wrong in its last try
  function fixList() {
    const w = Object.entries(S.best).filter(([, v]) => v < 75).sort((a, b) => a[1] - b[1]).slice(0, 3); if (!w.length) return "";
    return `<span style="display:block;text-align:left;margin:6px 0 8px;padding:10px 12px;border-radius:12px;background:var(--card)"><b>Where to work</b>${w.map(([i, v]) => { const l = S.lines[i] || {}, r = S.res[i] || {}, g = (l.g || "").trim();
      return `<button data-singline="${i}" style="display:block;width:100%;text-align:left;border:0;border-top:1px solid var(--line);background:none;color:inherit;font:inherit;cursor:pointer;padding:8px 0;margin-top:6px"><b style="color:${tone(v)}">Line ${+i + 1} · ${v}%</b>${g ? ` <span class="gz">${esc(g.length > 40 ? g.slice(0, 40) + "…" : g)}</span>` : ""}<br><span class="note">${esc(r.tip || "Listen again and match the shape of the melody.")}</span></button>`; }).join("")}</span>`;
  }
  function draw() {
    const el = document.getElementById("singOv"); if (!el || !S) return; COL = {};
    const running = ["listen", "turn", "along", "scoring", "result"].includes(S.phase);
    const seg = (k, v, lab, cur) => `<button data-sing="${k}" data-v="${v}" aria-pressed="${cur}" style="flex:1;min-height:40px;border:0;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;background:${cur ? "var(--ink)" : "transparent"};color:${cur ? "var(--bg)" : "var(--ink)"}">${lab}</button>`;
    el.innerHTML = `<div style="display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line)"><button class="btn ghost" data-sing="close" style="min-height:40px">‹ Back</button><div style="flex:1;min-width:0;text-align:center"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(S.title || "Sing")}</b><span class="note">${esc(S.who || "")}${S.approx ? " · timing approximate" : ""}</span></div><span style="width:70px"></span></div>
      ${S.msg ? `<div class="card" role="alert" style="margin:10px 14px 0;background:var(--bad)">${esc(S.msg)}</div>` : ""}
      ${S.onWords && !running ? (S.lines.every(l => !(l.g || "").trim()) ? `<div style="display:flex;gap:10px;align-items:center;margin:10px 14px 0;padding:10px 12px;border-radius:14px;border:1px dashed var(--line)"><span class="note" style="flex:1">No words for this song yet. Add them once and they move with the singing.</span><button class="btn" data-sing="words" style="min-height:44px">✎ Add the words</button></div>` : `<div style="text-align:center;margin:6px 14px 0"><button data-sing="words" style="border:0;background:none;color:var(--mute);font:inherit;font-size:14px;text-decoration:underline;cursor:pointer;min-height:36px">✎ Edit the words</button></div>`) : ""}
      <div id="singWords" tabindex="0" aria-label="Words" style="flex:1;min-height:0;overflow-y:auto;padding:0 14px;max-width:680px;width:100%;margin:0 auto"><div style="height:24vh"></div>${S.lines.map(lineHTML).join("")}<div style="height:30vh"></div></div>
      <div id="singPanel" style="flex-shrink:0;border-top:1px solid var(--line);padding:10px 14px calc(env(safe-area-inset-bottom,0px) + 12px);max-width:680px;width:100%;margin:0 auto;max-height:64vh;overflow-y:auto">
        ${(S.ref || canScore()) && S.phase !== "done" ? `<canvas id="singLane" aria-hidden="true" style="display:block;width:100%;height:64px;margin-bottom:6px;border-radius:10px;background:var(--card)"></canvas>` : ""}
        ${S.phase !== "done" ? `<p id="singCap" class="note" hidden style="margin:-2px 0 6px;text-align:center;font-size:12px">Grey: melody · <span style="color:var(--green)">green</span>: in tune · <span style="color:var(--red)">red</span>: over 1½ semitones off</p>` : ""}
        <div id="singBar" style="height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin-bottom:8px"><div id="singFill" style="height:100%;width:0;background:${S.phase === "turn" || S.phase === "along" ? "var(--red)" : "var(--green)"}"></div></div>
        <p id="singMsg" role="status" style="margin:0 0 10px;min-height:22px;text-align:center">${banner()}</p>
        <div id="singCtl">${controls()}</div>
        <p id="singTip" style="margin:10px 0 0;text-align:center;line-height:1.4">${tipHTML()}</p>
        ${S.showDetails && S.res[S.i] && S.res[S.i].html ? `<div class="card" style="margin-top:10px">${S.res[S.i].html}</div>` : ""}
        <details style="margin-top:10px"${S.opts ? " open" : ""}><summary class="note" data-sing="opts" style="cursor:pointer;text-align:center">Options: ${S.mode === "repeat" ? (S.auto ? "always move on" : "move on at 70+") : "sing along"} · ${S.rate}× · ${S.mic ? "score me" : "no recording"}</summary>
          <div style="display:grid;gap:8px;margin-top:8px">
            <div style="display:flex;gap:4px;background:var(--card);border-radius:12px;padding:4px">${seg("mode", "repeat", "Listen → say it back", S.mode === "repeat")}${seg("mode", "along", "Sing along", S.mode === "along")}</div>
            ${S.mode === "repeat" ? `<div style="display:flex;gap:4px;background:var(--card);border-radius:12px;padding:4px">${seg("auto", "0", "Move on at 70+", !S.auto)}${seg("auto", "1", "Always move on", S.auto)}</div>
            <div style="display:flex;gap:4px;background:var(--card);border-radius:12px;padding:4px">${seg("cue", "1", "♪ Starting note first", S.cue)}${seg("cue", "0", "No starting note", !S.cue)}</div>` : ""}
            <div style="display:flex;gap:4px;background:var(--card);border-radius:12px;padding:4px">${[1, 0.75, 0.5].map(r => seg("rate", r, r + "×", S.rate === r)).join("")}</div>
            <div style="display:flex;gap:4px;background:var(--card);border-radius:12px;padding:4px">${seg("mic", "1", "🎤 Score me", S.mic)}${seg("mic", "0", "Just practise", !S.mic)}</div>
            ${S.mode === "along" && S.mic ? `<p class="note" style="margin:0">Singing along is scored only with headphones (otherwise the microphone hears the recording). Headphones: <b>${S.hp === "1" ? "yes" : "no"}</b> <button data-sing="hp" style="border:0;background:none;color:var(--red);text-decoration:underline;font:inherit;cursor:pointer;padding:0">change</button></p>` : ""}
            ${S.approx ? `<p class="note" style="margin:0">The words were spread over the recording automatically, so a line may start a little early or late. A priest can set exact timings.</p>` : `<p class="note" style="margin:0">Line timings set by ${esc(S.who || "the priest")}. Inside a line the highlight moves at an even pace.</p>`}
            ${S.intro ? `<p class="note" style="margin:0">${S.withIntro ? "Line 1 includes the spoken opening." : `Line 1 starts where the chant starts: the first ${Math.round(S.intro.skip - S.intro.from)} s sounded like speech and are skipped.`} <button data-sing="intro" style="border:0;background:none;color:var(--red);text-decoration:underline;font:inherit;cursor:pointer;padding:0">${S.withIntro ? "Skip it again" : "Include the opening"}</button></p>` : ""}
            ${S.share ? (() => { let on = true; try { on = localStorage.getItem(S.share.key) !== "0"; } catch(e) {} return `<p class="note" style="margin:0">${on ? `Your line scores (numbers only, no recordings) are shared with ${esc(S.share.who)}.` : `Your line scores are not shared with ${esc(S.share.who)}.`} <button data-sing="share" style="border:0;background:none;color:var(--red);text-decoration:underline;font:inherit;cursor:pointer;padding:0">${on ? "Stop sharing" : "Share again"}</button></p>`; })() : ""}
            ${S.source ? `<p class="note" style="margin:0">Words: ${esc(S.source)}</p>` : ""}</div></details></div>`;
    focusLine(false); lane(S.phase === "done" ? 1 : 0);
  }
  function focusLine(smooth) { const l = document.getElementById("sl" + S.i), box = document.getElementById("singWords"); if (l && box) box.scrollTo({top:l.offsetTop - box.clientHeight * 0.38, behavior:smooth ? "smooth" : "auto"}); }
  // light up words up to fraction p of the line
  // words move only while the recording is singing: time is mapped to the share of the line's sung (voiced) time so far,
  // so the highlight waits through silences and breaths instead of running on at an even pace
  function voicedFrac(p) {
    const c = S.refC[S.i]; if (!c || c.length < 4) return p;
    const W = S.wcache || (S.wcache = {}); let w = W[S.i];
    if (!w || w.c !== c) { const l = S.lines[S.i], t0 = c[0][0] - (c.lead || 0), T = (l.b - l.a) || 1, cum = [0]; for (let k = 1; k < c.length; k++) cum.push(cum[k - 1] + (c[k][1] != null && c[k - 1][1] != null ? c[k][0] - c[k - 1][0] : 0)); w = W[S.i] = {c, t0, T, cum, tot:cum[cum.length - 1]}; }
    if (w.tot < 0.3) return p;
    const t = w.t0 + Math.max(0, Math.min(1, p)) * w.T; let lo = 0, hi = c.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m][0] <= t) lo = m; else hi = m - 1; }
    return Math.min(1, w.cum[lo] / w.tot);
  }
  function paint(p) {
    const l = S.lines[S.i], row = document.getElementById("sl" + S.i); if (!l || !row) return;
    const tot = l.w.reduce((s, w) => s + syl(w), 0), q = p >= 1 ? 1 : voicedFrac(p); let acc = 0;
    row.querySelectorAll("[data-w]").forEach((sp, k) => { const a0 = acc / tot; acc += syl(l.w[k]); const a1 = acc / tot;
      sp.style.color = q >= a1 ? "var(--red)" : q > a0 ? "var(--red)" : ""; sp.style.textDecoration = q > a0 && q < a1 ? "underline" : ""; sp.style.textUnderlineOffset = "6px"; });
    const f = document.getElementById("singFill"); if (f) f.style.width = Math.round(Math.min(1, p) * 100) + "%";
    lane(p);
  }
  // melody lane: the line's melody shape in grey, your voice in red while you sing (both centred on their own middle
  // note, so singing in another key or octave still lines up)
  const med = v => { const a = v.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
  let COL = {}; // resolved theme colours for the canvas (cleared on every full redraw)
  function lane(p) {
    const cv = document.getElementById("singLane"); if (!cv || !S) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(cv.clientWidth * dpr), H = Math.round(64 * dpr); if (!W) return;
    if (cv.width !== W) { cv.width = W; cv.height = H; }
    const g = cv.getContext("2d"), col = n => COL[n] || (COL[n] = (() => { const sp = document.createElement("span"); sp.style.color = "var(" + n + ")"; cv.parentNode.appendChild(sp); const c = getComputedStyle(sp).color; sp.remove(); return c || "#888"; })()); g.clearRect(0, 0, W, H);
    const y = (m, c) => Math.max(3, Math.min(H - 3, H / 2 - (m - c) * H / 18)), ref = S.refC[S.i], singing = S.phase === "turn" || S.phase === "along";
    if (ref && ref.length > 1) { const pts = ref.filter(q => q[1] != null), t0 = ref[0][0], T = (ref[ref.length - 1][0] - t0) || 1, c = pts.length ? med(pts.map(q => q[1])) : 0;
      g.strokeStyle = col("--mute"); g.globalAlpha = .55; g.lineWidth = 5 * dpr; g.lineCap = "round"; g.beginPath(); let on = false;
      ref.forEach(q => { if (q[1] == null) { on = false; return; } const X = (q[0] - t0) / T * W, Y = y(q[1], c); on ? g.lineTo(X, Y) : g.moveTo(X, Y); on = true; }); g.stroke(); g.globalAlpha = 1; }
    else if (!singing) { g.fillStyle = col("--mute"); g.font = 13 * dpr + "px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(ref === null ? "Loading the melody…" : S.ref ? "" : "Your voice will show here", W / 2, H / 2 + 4 * dpr); }
    const tk = S.phase === "result" && S.res[S.i] && !S.res[S.i].err && S.last && S.last.contour, fit = tk && ref && ref.length > 1 ? overlay(g, W, H, dpr, ref, tk, col) : false;
    const cap = document.getElementById("singCap"); if (cap) cap.hidden = !fit;
    if (singing) { const L = S.live, T = S.liveT || 1;
      if (L.length) { const c = med(L.map(q => q[1])); g.strokeStyle = col("--red"); g.lineWidth = 3 * dpr; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); let last = -1;
        L.forEach((q, k) => { const sm = med([L[Math.max(0, k - 1)][1], q[1], L[Math.min(L.length - 1, k + 1)][1]]), X = Math.min(W - 2, q[0] / T * W), Y = Math.max(3, Math.min(H - 3, y(sm, c))); q[0] - last > 0.3 ? g.moveTo(X, Y) : g.lineTo(X, Y); last = q[0]; }); g.stroke(); }
      else { g.fillStyle = col("--mute"); g.font = 13 * dpr + "px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(canScore() ? "Listening for your voice…" : "", W / 2, H - 8 * dpr); } }
    g.fillStyle = col("--ink"); g.globalAlpha = .5; g.fillRect(Math.min(1, Math.max(0, p)) * W - dpr, 0, 2 * dpr, H); g.globalAlpha = 1;
  }
  // after a scored line: your take laid over the melody. Both are stretched to the same length (first to last sung note)
  // and centred on their own middle note, octaves folded; green within 1.5 semitones of the melody at that moment, red beyond
  function overlay(g, W, H, dpr, ref, tk, col) {
    const rv = ref.filter(q => q[1] != null), tv = tk.filter(q => q[1] != null); if (rv.length < 4 || tv.length < 4) return false;
    const t0 = ref[0][0], T = (ref[ref.length - 1][0] - t0) || 1, rc = med(rv.map(q => q[1])), tc = med(tv.map(q => q[1]));
    const r0 = rv[0][0], r1 = rv[rv.length - 1][0], a0 = tv[0][0], a1 = tv[tv.length - 1][0]; if (a1 - a0 < 0.3) return false;
    const y = m => Math.max(3, Math.min(H - 3, H / 2 - m * H / 18));
    let j = 0, prev = null; g.lineWidth = 3 * dpr; g.lineCap = "round";
    for (const q of tk) {
      if (q[1] == null || q[0] < a0 || q[0] > a1) { prev = null; continue; }
      const rt = r0 + (q[0] - a0) / (a1 - a0) * (r1 - r0); while (j < rv.length - 1 && Math.abs(rv[j + 1][0] - rt) <= Math.abs(rv[j][0] - rt)) j++;
      const want = rv[j][1] - rc; let m = q[1] - tc; while (m - want > 6) m -= 12; while (want - m > 6) m += 12;
      const X = (rt - t0) / T * W, Y = y(m), ok = Math.abs(m - want) <= 1.5;
      if (prev) { g.strokeStyle = col(ok && prev[2] ? "--green" : "--red"); g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(X, Y); g.stroke(); }
      prev = [X, Y, ok];
    }
    return true;
  }
  const RUN = ["listen", "cue", "turn", "along", "scoring"];
  function controls() {
    const pill = (k, label, aria, red) => `<button data-sing="${k}" aria-label="${aria}" style="flex:1;max-width:320px;min-height:64px;border-radius:32px;border:0;background:${red ? "var(--red)" : "var(--card)"};color:${red ? "light-dark(#fff,#2a0006)" : "var(--ink)"};font:inherit;font-size:20px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.15)">${label}</button>`;
    const small = (k, label, dis) => `<button class="btn ghost" data-sing="${k}" style="min-height:48px;flex:1;max-width:160px" ${dis ? "disabled" : ""}>${label}</button>`;
    const link = (k, label, dis) => `<button data-sing="${k}" style="border:0;background:none;color:var(--red);font:inherit;font-size:15px;font-weight:600;cursor:pointer;min-height:40px;padding:0 10px" ${dis ? "disabled" : ""}>${label}</button>`;
    const last = S.i >= S.lines.length - 1;
    if (S.phase === "wait") return `<div style="display:flex;justify-content:center">${pill("main", "🎤 Say it back", "Say it back", true)}</div><div style="display:flex;gap:8px;justify-content:center;margin-top:8px">${small("hear", "🎧 Hear again")}${small("next", last ? "Finish ›" : "Skip ›")}</div>`;
    if (S.phase === "turn") return `<div style="display:flex;justify-content:center">${pill("main", "■ Done", "Done singing", true)}</div><div style="display:flex;gap:8px;justify-content:center;margin-top:8px">${small("hear", "🎧 Hear again")}</div>`;
    if (S.phase === "result") return `<div style="display:flex;justify-content:center">${pill("main", last || S.only ? "See my score ›" : "Next line ›", last ? "See my score" : "Next line", true)}</div><div style="display:flex;gap:8px;justify-content:center;margin-top:8px">${small("say", "🎤 Try again")}${small("hear", "🎧 Hear again")}</div>${S.last && !(S.res[S.i] || {}).err ? `<div style="display:flex;gap:4px;justify-content:center;margin-top:6px">${link("me", "▶ Hear me")}${link("both", "⇄ Compare")}${window.STUDIO ? link("keep", S.kept === S.last ? "✓ Kept" : "💾 Keep", S.kept === S.last) : ""}</div>` : ""}`;
    const running = RUN.includes(S.phase);
    return `<div style="display:flex;align-items:center;justify-content:center;gap:14px">
          <button data-sing="main" aria-label="${running ? "Pause" : "Start"}" style="width:76px;height:76px;border-radius:50%;border:0;background:var(--red);color:light-dark(#fff,#2a0006);font-size:30px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18)" ${S.phase === "scoring" ? "disabled" : ""}>${running ? "❚❚" : "▶"}</button></div>`;
  }
  // the tip sits under the buttons, so Try again / Next line stay on screen on short phones
  const tipHTML = () => { const r = S.phase === "result" && S.res[S.i]; return r && !r.err ? (r.tip ? `<span style="font-size:15px">${esc(r.tip)}</span>` : "") + (r.q ? `${r.tip ? "<br>" : ""}<span class="note">🎙 ${esc(r.q)}</span>` : "") : ""; };
  const setMsg = () => { const m = document.getElementById("singMsg"); if (m) m.innerHTML = banner(); const tp = document.getElementById("singTip"); if (tp) tp.innerHTML = tipHTML();
    const c = document.getElementById("singCtl"); if (c) c.innerHTML = controls();
    const f = document.getElementById("singFill"); if (f) f.style.background = S.phase === "turn" || S.phase === "along" ? "var(--red)" : "var(--green)";
    if (S.phase === "result") lane(1); };

  // ---- running a line ----
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function playLine(tok) {
    const l = S.lines[S.i], a = (S.offset || 0) + l.a, b = (S.offset || 0) + l.b, au = S.audio;
    return new Promise(res => {
      au.playbackRate = S.rate; au.currentTime = a;
      let fixed = false;
      const tick = () => { if (dead(tok)) return res(false);
        if (!fixed && au.readyState >= 1) { fixed = true; if (au.currentTime < a - 0.25 || au.currentTime > b) au.currentTime = a; }
        const t = au.currentTime; if (!fixed) { S.raf = requestAnimationFrame(tick); return; } paint((t - a) / (b - a)); if (t >= b || au.ended) { au.pause(); paint(1); return res(true); } S.raf = requestAnimationFrame(tick); };
      au.play().then(() => { S.raf = requestAnimationFrame(tick); }).catch(e => { if (S) { S.msg = "Tap ▶ to start (the browser needs a tap before playing sound)."; S.phase = "paused"; draw(); } res(false); });
    });
  }
  function sweep(secs, tok, until) { const t0 = performance.now(); return new Promise(res => { const tick = () => { if (dead(tok) || (until && until())) return res(false); const p = (performance.now() - t0) / 1000 / secs; paint(p); if (p >= 1) return res(true); S.raf = requestAnimationFrame(tick); }; S.raf = requestAnimationFrame(tick); }); }
  function prepLine() {
    const li = S.i; S.msg = ""; S.showDetails = false; S.live = [];
    if (S.ref && !(li in S.refC)) { S.refC[li] = null; Promise.resolve().then(() => S.ref(li)).then(c => { if (S) { const lead = (c && c.lead) || 0; c = c && c.length && A() && A().cleanLine ? A().cleanLine(c) : c; if (c) c.lead = lead; S.refC[li] = c && c.length ? c : undefined; if (S.i === li && S.phase !== "turn") lane(0); } }, () => { if (S) S.refC[li] = undefined; }); }
  }
  // 1. hear the line
  async function listenLine() {
    const tok = ++S.tok, l = S.lines[S.i], dur = (l.b - l.a) / S.rate; S.going = false; prepLine(); draw(); focusLine(true);
    // open the mic only for the last ~1.2 s of the line (an open mic can make iPhone playback quieter), so it is ready
    // the moment the line ends; closed again while the next line plays
    clearTimeout(S.warmT); if (E() && E().cool && !E().recording()) E().cool();
    if (S.mode === "repeat" && canScore() && E().warm) S.warmT = setTimeout(() => { if (!dead(tok)) E().warm().catch(() => {}); }, Math.max(0, dur * 1000 - 1200));
    if (S.mode === "along") {
      S.phase = "along"; setMsg();
      if (canScore()) { S.liveT = dur + 0.8; S.vFirst = null; S.noMeter = false; const recP = E().recordFile(dur + 0.8, onVoice); const ok = await playLine(tok); let take = null, err = null; try { take = await recP; } catch(e) { err = e; } if (!ok || dead(tok)) return;
        if (err) { S.msg = micMsg(err); S.phase = "paused"; return draw(); }
        if (take && heard(take)) await scoreTake(take, tok); else { S.res[S.i] = {err:"I didn't hear you sing. With headphones on, sing along close to the phone's microphone."}; S.phase = "result"; setMsg(); } }
      else if (!await playLine(tok)) return;
      if (dead(tok)) return; await wait(S.phase === "result" ? 2600 : 500); if (dead(tok)) return; return advance();
    }
    S.phase = "listen"; setMsg(); if (!await playLine(tok)) return;
    if (dead(tok)) return; return sayBack(); // straight into recording, no pause
  }
  // 2. say it back: record until the singer stops (1.3 s of silence after singing) or taps Done
  async function sayBack() {
    const tok = ++S.tok, l = S.lines[S.i], dur = (l.b - l.a) / S.rate; prepLine();
    try { S.audio.pause(); } catch(e) {}
    const first = S.cue ? firstNote(S.refC[S.i]) : null;
    if (first != null && A() && A().tone) { S.phase = "cue"; draw(); paint(0); A().tone(first, 0.35); await wait(360); if (dead(tok)) return; }
    if (canScore() && E().warm) { try { await E().warm(); } catch(e) {} if (dead(tok)) return; } // "Recording" shows only once the mic is really on
    S.phase = "turn"; draw(); paint(0);
    if (!canScore()) { await sweep(dur + 0.6, tok); if (dead(tok)) return; S.phase = "result"; setMsg(); if (S.auto) { await wait(600); if (!dead(tok)) advance(); } return; }
    const max = dur * 1.8 + 3; S.liveT = Math.max(dur + 1.5, 2); S.noMeter = false; S.vFirst = null; S.vLast = null; S.recT0 = performance.now(); S.ended = false;
    let take = null; const recP = E().recordFile(max, onVoice); sweep(dur, tok, () => S.ended);
    try { take = await recP; } catch(e) { S.ended = true; if (dead(tok)) return; S.msg = micMsg(e); S.phase = "paused"; return draw(); }
    S.ended = true; if (dead(tok)) return;
    if (!heard(take)) { S.res[S.i] = {err:"I didn't hear you sing. Sing a little louder, about 30 cm from the phone, then tap Try again."}; S.phase = "result"; return setMsg(); }
    await scoreTake(take, tok); if (dead(tok)) return;
    // a good line (70+) moves on by itself after 2 s; below 70 it waits so you can try again (hands-free: always moves on)
    const r = S.res[S.i], pass = r && !r.err && r.overall >= 70;
    if (pass || S.auto) { S.going = true; setMsg(); await wait(pass ? 2000 : (r && r.tip ? 3200 : 2200)); if (dead(tok)) return; S.going = false; advance(); }
  }
  // a take counts as sung if the live meter heard a voice, or (phones with no live meter) the recorded file has some pitch
  const heard = take => S.vFirst != null || !!(take && take.contour && take.contour.filter(p => p[1] != null).length >= 8);
  function micMsg(e) {
    if (E() && E().micFail) E().micFail(e);
    const n = (e && e.name) || "", ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (n === "NotAllowedError" || n === "SecurityError") return ios ? "The microphone is blocked. On iPhone: Settings → Apps → Safari → Microphone → Allow (for the Home Screen app also Settings → Privacy & Security → Microphone). Then tap ▶ and choose Allow when asked." : "The microphone is blocked. Allow it for this site in the browser's settings, then tap ▶.";
    if (n === "NotReadableError" || n === "AbortError") return "The microphone is busy (a call, Voice Memos or another app). Close it, then tap ▶.";
    if (n === "NotFoundError") return "No microphone was found.";
    return "The microphone didn't start (" + (n || (e && e.message) || "error") + "). Tap ▶ to try again, or use Zema → Mic check.";
  }
  // the line's first steady note (median of its first 6 voiced frames), for the starting-note cue
  function firstNote(c) { if (!c) return null; const v = []; for (const q of c) { if (q[1] != null) v.push(q[1]); else if (v.length && v.length < 4) v.length = 0; if (v.length >= 6) break; } return v.length >= 4 ? med(v) : null; }
  function advance() {
    if (S.only) { S.only = false; return finishRun(); }
    if (S.i < S.lines.length - 1) { S.i++; listenLine(); } else finishRun();
  }
  const onVoice = (t, m) => {
    if (!S) return;
    if (m === undefined) { if (!S.noMeter && S.phase === "turn") { S.noMeter = true; setMsg(); } return; } // this phone gives no live pitch: the take is read after it stops
    const voiced = m != null && m > 30 && m < 100;
    if (voiced) { const rec = S.live.slice(-9).map(q => q[1]); let v = m;
      if (rec.length >= 3) { const md = med(rec), d = v - md; if (Math.abs(d) >= 9 && Math.abs(d) <= 15) v -= Math.sign(d) * 12; if (Math.abs(v - md) > 7) v = null; }
      if (v != null) S.live.push([t, v]); if (S.vFirst == null) S.vFirst = t; S.vLast = t; }
    if (S.phase !== "turn" || !E() || !E().recording()) return;
    const l = S.lines[S.i], dur = (l.b - l.a) / S.rate;
    // finished: sang for at least 40% of the line, then 1.3 s of silence; or never started within dur + 4 s
    if ((S.vFirst != null && t - S.vLast > 1.3 && S.vLast - S.vFirst > dur * 0.4) || (S.vFirst == null && t > dur + 4)) E().stopRecording();
  };
  function finishRun() {
    S.phase = "done";
    const avg = avgBest(), key = S.key || S.title;
    if (avg != null) { // first finish adds a session; finishing again (a line practised again) updates that session
      if (!S.saved) { const h = (hist()[key] || []); S.prev = h.length ? {s:h[h.length - 1].s, best:Math.max(...h.map(x => x.s))} : null; }
      histAdd(key, S.title, avg, Object.keys(S.best).length, S.lines.length, Object.entries(S.best).map(([i, v]) => [+i, v, (S.lines[i] && S.lines[i].g || "").slice(0, 60)]), S.reopen || null, S.saved); S.saved = true; }
    draw();
  }
  async function scoreTake(take, tok) {
    S.phase = "scoring"; setMsg();
    try { const r = await S.score(S.i, take); if (dead(tok)) return; S.res[S.i] = r || {err:"No score for this line."}; const qi = take && take.quality && take.quality.issues && take.quality.issues[0]; if (qi) S.res[S.i] = Object.assign({}, S.res[S.i], {q:qi[1]}); S.tries = S.tries || {}; S.tries[S.i] = (S.tries[S.i] || 0) + 1;
      // the trained zema AI rater (only present once it has beaten the current score against priests' ratings)
      if (r && r.overall != null && window.AITRAIN && AITRAIN.rater()) { const v = AITRAIN.rate(S.refC[S.i], take && take.contour); if (v != null) { r.measured = r.overall; r.overall = v; r.ai = true; } }
      if (r && r.overall != null) S.best[S.i] = Math.max(S.best[S.i] || 0, Math.round(r.overall));
      if (r && r.overall != null && window.AITRAIN && AITRAIN.on()) { const l = S.lines[S.i]; AITRAIN.collect({key:S.key || S.title, line:S.i, src:S.srcRef || (typeof S.src === "string" ? S.src : ""), a:(S.offset || 0) + l.a, b:(S.offset || 0) + l.b, title:S.title, words:l.g || "", take, refC:S.refC[S.i], score:r.overall}); } }
    catch(e) { if (dead(tok)) return; S.res[S.i] = {err:(e && e.message) || "Couldn't compare this take."}; }
    dropMe(); if (take) take.voiceAt = S.mode === "repeat" && S.vFirst != null ? S.vFirst : 0; S.last = take; S.phase = "result"; setMsg();
  }
  // play the student's own take for this line (kept in memory only, never uploaded)
  function playMe(tok) {
    if (!S.last) return Promise.resolve(false);
    if (!S.meA) { S.meU = URL.createObjectURL(S.last); S.meA = new Audio(S.meU); }
    const au = S.meA, t0 = Math.max(0, (S.last.voiceAt || 0) - 0.3);
    return new Promise(res => { let done = false; const end = ok => { if (done) return; done = true; au.onended = null; cancelAnimationFrame(S.raf); paint(1); res(ok && !dead(tok)); };
      au.onended = () => end(true); au.currentTime = t0;
      const tick = () => { if (dead(tok)) { au.pause(); return end(false); } const D = isFinite(au.duration) && au.duration > 0 ? au.duration : S.last.dur || 0; if (D) paint((au.currentTime - t0) / Math.max(0.1, D - t0)); S.raf = requestAnimationFrame(tick); };
      au.play().then(() => { S.raf = requestAnimationFrame(tick); }).catch(() => end(false)); });
  }
  function dropMe() { if (!S) return; try { if (S.meA) S.meA.pause(); } catch(e) {} if (S.meU) URL.revokeObjectURL(S.meU); S.meA = S.meU = null; }
  function stop() { S.tok++; S.going = false; clearTimeout(S.warmT); cancelAnimationFrame(S.raf); try { S.audio.pause(); } catch(e) {} try { if (S.meA) S.meA.pause(); } catch(e) {} if (E() && E().recording()) E().stopRecording(); }
  function click(e) {
    const t = e.target.closest("[data-sing],[data-singline]"); if (!t || !S) return; const a = t.dataset.sing, v = t.dataset.v;
    if (a === "words" && S.onWords) { const f = S.onWords; stop(); close(); f(); return; }
    if (t.dataset.singline != null && a == null) { const wasDone = S.phase === "done"; stop(); S.i = +t.dataset.singline; if (wasDone && S.saved) S.only = true; return listenLine(); } // tap a line: start there
    if (a === "close") return close();
    if (a === "main") {
      if (S.phase === "wait") return sayBack();
      if (S.phase === "turn") { if (E() && E().recording()) E().stopRecording(); else { stop(); S.phase = "result"; setMsg(); } return; }
      if (S.phase === "result") return advance();
      if (RUN.includes(S.phase)) { stop(); S.phase = "paused"; return draw(); }
      if (S.phase === "done") { S.i = 0; S.best = {}; S.res = {}; S.tries = {}; S.saved = false; S.prev = null; }
      return listenLine();
    }
    if (a === "say") { stop(); return sayBack(); }
    // one note of the recording (from the note-by-note feedback): data-a/data-b are seconds from the line's start
    if (a === "seg") { stop(); const l = S.lines[S.i], au = S.audio, t0 = Math.max(0, (S.offset || 0) + l.a + +t.dataset.a - 0.3), t1 = (S.offset || 0) + l.a + +t.dataset.b + 0.3;
      au.playbackRate = 1; au.currentTime = t0; au.play().catch(() => {}); clearTimeout(S.segT); S.segT = setTimeout(() => { try { au.pause(); } catch(e) {} }, (t1 - t0) * 1000); return; }
    // keep the take in Practice Studio (this phone only), from where the student may choose to send it to a teacher
    if (a === "keep" && S.last && window.STUDIO) { const r = S.res[S.i] || {}, take = S.last;
      STUDIO.save({blob:take, key:S.key || "", title:S.title, line:S.i + 1, cat:"sing", est:r.est || (r.overall != null ? {overall:Math.round(r.overall), v:1} : null)})
        .then(() => { if (S) { S.kept = take; S.msg = "Kept on this phone in Practice Studio (Create → Studio). From there you can send it to a teacher."; setMsg(); } })
        .catch(() => { if (S) { S.msg = "Couldn't keep it on this phone (storage full or private browsing)."; setMsg(); } }); return; }
    if ((a === "me" || a === "both") && S.phase === "result" && S.last) { stop(); const tok = S.tok; (async () => { if (a === "both") { if (!await playLine(tok)) return; await wait(450); if (dead(tok)) return; } await playMe(tok); })(); return; }
    if (a === "weak") { const w = Object.entries(S.best).filter(([, v]) => v < 75).sort((x, y) => x[1] - y[1])[0]; if (w) { stop(); S.i = +w[0]; S.only = true; return listenLine(); } return; }
    if (a === "hear" || a === "again") { stop(); return listenLine(); }
    if (a === "prev" && S.i) { stop(); S.i--; return listenLine(); }
    if (a === "next") { stop(); if (S.i < S.lines.length - 1) { S.i++; return listenLine(); } return finishRun(); }
    if (a === "details") { S.showDetails = !S.showDetails; return draw(); }
    if (a === "opts") { S.opts = !S.opts; return; }
    if (a === "mode") { stop(); S.mode = v; S.phase = "paused"; savePref(); S.opts = true; return draw(); }
    if (a === "intro" && S.intro) { stop(); S.withIntro = !S.withIntro; S.lines[0].a = S.withIntro ? S.intro.from : S.intro.skip; delete S.refC[0]; delete S.res[0]; delete S.best[0]; S.i = 0; S.phase = "paused"; S.opts = true; return draw(); }
    if (a === "share" && S.share) { try { localStorage.setItem(S.share.key, localStorage.getItem(S.share.key) === "0" ? "1" : "0"); } catch(err) {} S.opts = true; return draw(); }
    if (a === "cue") { S.cue = v === "1"; savePref(); S.opts = true; return draw(); }
    if (a === "auto") { S.auto = v === "1"; savePref(); S.opts = true; return draw(); }
    if (a === "rate") { S.rate = +v; savePref(); S.opts = true; return draw(); }
    if (a === "mic") { S.mic = v === "1"; savePref(); S.opts = true; return draw(); }
    if (a === "hp") { S.hp = S.hp === "1" ? "0" : "1"; try { localStorage.setItem("geez-along-hp", S.hp); } catch(err) {} S.opts = true; return draw(); }
  }
  document.addEventListener("keydown", e => { if (!S || /INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) return; if (e.key === "Escape") close(); else if (e.key === " ") { e.preventDefault(); const b = document.querySelector('#singOv [data-sing="main"]'); if (b) b.click(); } });

  // ---- priest: time the words by tapping as each line starts ----
  let T = null;
  async function timeWords(o) { // o: {title, src, text, onSave(lines), blurb?, saveLabel?, untimed? (offer saving without tapping: onSave(lines without a/b))}
    closeTimer();
    T = Object.assign({phase:"text", marks:[], rate:1}, o);
    const el = document.createElement("div"); el.id = "timeOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Time the words");
    el.style.cssText = "position:fixed;inset:0;z-index:88;background:var(--bg);color:var(--ink);overflow:auto";
    document.body.appendChild(el); el.addEventListener("click", tclick);
    T.url = o.src instanceof Blob ? URL.createObjectURL(o.src) : o.src; T.audio = new Audio(T.url); T.audio.preload = "auto";
    tdraw();
  }
  function closeTimer() { if (!T) return; try { T.audio.pause(); } catch(e) {} cancelAnimationFrame(T.raf); if (T.src instanceof Blob) URL.revokeObjectURL(T.url); const el = document.getElementById("timeOv"); if (el) el.remove(); T = null; }
  const tlines = () => (T.text || "").split(/\n+/).map(s => s.trim()).filter(Boolean);
  function tdraw() {
    const el = document.getElementById("timeOv"); if (!el || !T) return; const L = tlines(), k = T.marks.length;
    let h = `<div style="max-width:640px;margin:0 auto;padding:14px 16px 40px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><button class="btn ghost" data-tw="close" style="min-height:40px">‹ Back</button><b style="flex:1;text-align:center">Time the words</b><span style="width:70px"></span></div>`;
    if (T.msg) h += `<div class="card" role="alert" style="background:var(--bad)">${esc(T.msg)}</div>`;
    if (T.phase === "text") {
      h += `<p class="note">Step 1 of 2. Type or paste the words, <b>one sung line per row</b>, exactly as you sing them. ${T.blurb ? esc(T.blurb) : "Students will see these lines move with your recording."}</p>
        <textarea id="tw_text" class="gz" rows="10" style="width:100%;font-size:20px;line-height:1.5;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)">${esc(T.text || "")}</textarea>
        <button class="btn wide" data-tw="go" style="margin-top:10px">Next: tap along with the recording</button>${T.untimed ? `<button class="btn ghost wide" data-tw="untimed" style="margin-top:8px" ${T.saving ? "disabled" : ""}>Save without timing (lines spread over the song, approximate)</button>` : ""}`;
    } else if (T.phase === "tap" || T.phase === "ready") {
      const next = k < L.length ? `Line ${k + 1} starts now` : "The last line has ended";
      h += `<p class="note">Step 2 of 2. Press ▶ Play, then tap the big button <b>the moment each line starts</b>. After the last line, tap once more when it ends. ${T.rate !== 1 ? "Playing at " + T.rate + "× so you can keep up; times are saved for normal speed." : ""}</p>
        <div style="display:grid;gap:4px;margin:10px 0">${L.map((l, i) => `<div class="gz" style="padding:8px 10px;border-radius:10px;font-size:${i === k ? 22 : 17}px;font-weight:${i === k ? 700 : 400};background:${i === k ? "var(--card)" : "transparent"};opacity:${i < k ? .5 : 1}">${i < k ? "✓ " : ""}${esc(l)}${T.marks[i] != null ? ` <span class="note">${T.marks[i].toFixed(1)} s</span>` : ""}</div>`).join("")}</div>
        <div style="display:flex;gap:8px;margin-bottom:10px">${T.phase === "ready" ? `<button class="btn" data-tw="play" style="flex:1">▶ Play</button>` : `<button class="btn ghost" data-tw="restart" style="flex:1">↺ Start again</button>`}${[1, 0.75].map(r => `<button class="chip ${T.rate === r ? "on" : ""}" data-tw="rate" data-v="${r}">${r}×</button>`).join("")}</div>
        <button data-tw="mark" ${T.phase === "tap" ? "" : "disabled"} style="width:100%;min-height:110px;border-radius:20px;border:0;background:${T.phase === "tap" ? "var(--red)" : "var(--line)"};color:#fff;font:inherit;font-size:22px;font-weight:800;cursor:pointer">${esc(next)}</button>
        <button class="btn ghost wide" data-tw="undo" style="margin-top:8px" ${k ? "" : "disabled"}>Undo last tap</button>
        <button class="btn ghost wide" data-tw="back" style="margin-top:8px">‹ Edit the words</button>`;
    } else if (T.phase === "check") {
      h += `<p class="note">Check: play the lines one by one. If one starts too early or late, start again.</p>
        ${T.lines.map((l, i) => `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:8px 0"><button class="btn ghost" data-tw="hear" data-v="${i}" style="min-height:40px">▶</button><span class="gz" style="flex:1;font-size:18px">${esc(l.g)}</span><span class="note">${l.a.toFixed(1)}–${l.b.toFixed(1)} s</span></div>`).join("")}
        <button class="btn wide" data-tw="save" style="margin-top:12px" ${T.saving ? "disabled" : ""}>${T.saving ? "Saving…" : esc(T.saveLabel || "Save for students")}</button>
        <button class="btn ghost wide" data-tw="restart" style="margin-top:8px">↺ Tap again</button>`;
    }
    el.innerHTML = h + `</div>`;
  }
  async function tclick(e) {
    const t = e.target.closest("[data-tw]"); if (!t || !T) return; const a = t.dataset.tw; T.msg = "";
    if (a === "close") return closeTimer();
    if (a === "go") { T.text = (document.getElementById("tw_text") || {}).value || ""; const L = tlines(); if (!L.length) { T.msg = "Type at least one line."; return tdraw(); } if (L.length > 60) { T.msg = "Up to 60 lines."; return tdraw(); } T.phase = "ready"; T.marks = []; return tdraw(); }
    if (a === "back") { T.audio.pause(); T.phase = "text"; return tdraw(); }
    if (a === "untimed") { T.text = (document.getElementById("tw_text") || {}).value || ""; const L = tlines(); if (!L.length) { T.msg = "Type at least one line."; return tdraw(); } T.saving = true; tdraw(); try { await T.onSave(L.map(g => ({g:g.slice(0, 300)}))); closeTimer(); } catch(err) { T.saving = false; T.msg = "Not saved: " + ((err && err.message) || "error"); tdraw(); } return; }
    if (a === "rate") { T.rate = +t.dataset.v; T.audio.playbackRate = T.rate; return tdraw(); }
    if (a === "play" || a === "restart") { T.marks = []; T.audio.currentTime = 0; T.audio.playbackRate = T.rate; T.phase = "tap"; T.audio.play().catch(() => { T.msg = "The recording didn't play."; T.phase = "ready"; tdraw(); }); T.audio.onended = () => { if (T && T.phase === "tap" && T.marks.length === tlines().length) { T.marks.push(T.audio.duration); finish(); } }; return tdraw(); }
    if (a === "mark" && T.phase === "tap") { T.marks.push(T.audio.currentTime); if (T.marks.length > tlines().length) { T.audio.pause(); return finish(); } return tdraw(); }
    if (a === "undo") { T.marks.pop(); return tdraw(); }
    if (a === "hear") { const l = T.lines[+t.dataset.v]; T.audio.playbackRate = 1; T.audio.currentTime = l.a; T.audio.play().catch(() => {}); clearTimeout(T.stopT); T.stopT = setTimeout(() => T && T.audio.pause(), (l.b - l.a) * 1000); return; }
    if (a === "save") { T.saving = true; tdraw(); try { await T.onSave(T.lines); closeTimer(); } catch(err) { T.saving = false; T.msg = "Not saved: " + ((err && err.message) || "error"); tdraw(); } }
  }
  function finish() {
    const L = tlines(), m = T.marks.slice(0, L.length + 1);
    T.lines = L.map((g, i) => ({a:Math.round(m[i] * 100) / 100, b:Math.round((m[i + 1] != null ? m[i + 1] : m[i] + 4) * 100) / 100, g:g.slice(0, 300)})).filter(l => l.b > l.a + 0.2);
    T.phase = "check"; tdraw();
  }
  return {open, close, distribute, timeWords, summary, weakLines, history:k => hist()[k] || [], _state:() => S, _timer:() => T};
})();
