// Checking the app's chant feedback against teachers (admin only).
// Reads teachers' blind ratings (zema_ratings) and the app's estimates that students chose to share (take_estimates),
// and reports how well they agree. With few takes the numbers mean little, and the screen says so.
var VALIDATE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function ranks(a) { const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); let i = 0;
    while (i < idx.length) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1; } return r; }
  function spearman(x, y) { // rank correlation with ties averaged; null when it can't be computed
    if (x.length < 3) return null; const rx = ranks(x), ry = ranks(y), n = x.length, mx = rx.reduce((a, b) => a + b) / n, my = ry.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - my) ** 2; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; }
  // Where in the line was it wrong? Teachers mark quarters (0-3) blind; the app's estimate (v2) lists the quarters holding
  // a note it flagged. Per take, 4 yes/no decisions: agreement = share of decisions that match; precision = of the app's
  // flags, the share the teacher also marked; recall = of the teacher's marks, the share the app flagged.
  function partAgree(by, E) {
    let same = 0, all = 0, tp = 0, ap = 0, tm = 0, n = 0;
    Object.keys(by).forEach(k => { const e = E[k] && E[k].est; if (!e || !Array.isArray(e.parts)) return;
      by[k].forEach(r => { if (!Array.isArray(r.ratings.parts)) return; n++; const A = new Set(e.parts), T = new Set(r.ratings.parts);
        for (let q = 0; q < 4; q++) { all++; if (A.has(q) === T.has(q)) same++; } A.forEach(q => { ap++; if (T.has(q)) tp++; }); tm += T.size; }); });
    return {n, agree:all ? same / all : null, precision:ap ? tp / ap : null, recall:tm ? tp / tm : null};
  }
  function analyse(ratings, ests) {
    const by = {}; ratings.forEach(r => { (by[r.take_ref] = by[r.take_ref] || []).push(r); });
    const E = Object.fromEntries(ests.map(e => [e.msg_id, e]));
    const paired = Object.keys(by).filter(k => E[k] && E[k].est && E[k].est.overall != null).map(k => ({k, teacher:by[k].reduce((a, r) => a + (r.ratings.overall || 0), 0) / by[k].length, app:E[k].est.overall}));
    const multi = Object.values(by).filter(l => l.length >= 2), diffs = multi.map(l => Math.abs((l[0].ratings.overall || 0) - (l[1].ratings.overall || 0)));
    return {nRatings:ratings.length, nTakes:Object.keys(by).length, nPaired:paired.length, rho:spearman(paired.map(p => p.app), paired.map(p => p.teacher)),
      nMulti:multi.length, within1:diffs.length ? diffs.filter(d => d <= 1).length / diffs.length : null, meanDiff:diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : null,
      raterRho:spearman(multi.map(l => l[0].ratings.overall || 0), multi.map(l => l[1].ratings.overall || 0)), paired, parts:partAgree(by, E)};
  }
  function csv(ratings, ests) {
    const E = Object.fromEntries(ests.map(e => [e.msg_id, e])), q = v => { let x = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(x) && isNaN(+x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    const rows = [["take_ref", "item_key", "rater", "melody", "rhythm", "completion", "overall", "app_overall", "teacher_parts", "app_parts", "note", "rated_at"]];
    ratings.forEach(r => { const e = E[r.take_ref] || {}; rows.push([r.take_ref, e.item_key || r.item_key || "", String(r.rater).slice(0, 8), r.ratings.melody, r.ratings.rhythm, r.ratings.completion, r.ratings.overall, e.est ? e.est.overall : "", (r.ratings.parts || []).join(" "), e.est && e.est.parts ? e.est.parts.join(" ") : "", r.ratings.note || "", r.created_at]); });
    return rows.map(r => r.map(q).join(",")).join("\n");
  }
  async function open() {
    let el = document.getElementById("valOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "valOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Checking the app's feedback");
    el.style.cssText = "position:fixed;inset:0;z-index:85;background:var(--bg);color:var(--ink);overflow:auto";
    const shell = b => `<div style="max-width:720px;margin:0 auto;padding:calc(12px + env(safe-area-inset-top)) 16px 40px"><div style="display:flex;align-items:center;gap:8px"><button data-val="close" aria-label="Back" style="border:0;background:none;color:var(--ink);font-size:28px;min-width:44px;min-height:44px;cursor:pointer">‹</button><h1 style="margin:0;font-size:22px">Checking the app's feedback</h1></div>${b}</div>`;
    el.innerHTML = shell(`<p class="mute">Loading…</p>`); document.body.appendChild(el);
    el.onclick = e => { const b = e.target.closest("[data-val]"); if (!b) return; if (b.dataset.val === "close") el.remove();
      if (b.dataset.val === "csv" && el._csv) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([el._csv], {type:"text/csv"})); a.download = "zema-ratings.csv"; a.click(); } };
    if (!window.GEEZ_SB) { el.innerHTML = shell(`<p>Not connected.</p>`); return; }
    const [r1, r2] = await Promise.all([GEEZ_SB.from("zema_ratings").select("*").limit(5000), GEEZ_SB.from("take_estimates").select("*").limit(5000)]);
    if (r1.error || r2.error) { const m = (r1.error || r2.error).message; el.innerHTML = shell(`<p>${/relation|does not exist/.test(m) ? "Needs database updates 13 and 14." : esc(m)}</p>`); return; }
    const A = analyse(r1.data || [], r2.data || []), f = (x, d) => x == null ? "—" : x.toFixed(d);
    el._csv = csv(r1.data || [], r2.data || []);
    el.innerHTML = shell(`<p class="mute">Priests rate takes sent to them without seeing the app's estimate. Students may share the app's estimate for a take. This compares the two.</p>
      <div class="card"><b>So far</b><p style="margin:6px 0 0">${A.nRatings} rating${A.nRatings === 1 ? "" : "s"} of ${A.nTakes} take${A.nTakes === 1 ? "" : "s"} · ${A.nPaired} with the app's estimate · ${A.nMulti} rated by two or more priests</p></div>
      <div class="card"><b>Do priests agree with each other?</b><p style="margin:6px 0 0">Within 1 point: ${A.within1 == null ? "—" : Math.round(A.within1 * 100) + "%"} · average difference ${f(A.meanDiff, 2)} · rank correlation ${f(A.raterRho, 2)}</p><p class="note" style="margin:6px 0 0">If priests often disagree, no app can match "the" right answer; disagreement here also shows where legitimate variation exists.</p></div>
      <div class="card"><b>Does the app agree with priests?</b><p style="margin:6px 0 0">Rank correlation (Spearman) between the app's estimate and the priests' overall rating: <b>${f(A.rho, 2)}</b> over ${A.nPaired} takes.</p>
        <p class="note" style="margin:6px 0 0">${A.nPaired < 30 ? "Fewer than 30 takes: too few to judge. Keep collecting." : A.rho >= 0.7 ? "Strong agreement on this sample. Check it holds across singers, phones and noise before relying on it." : A.rho >= 0.4 ? "Moderate agreement: useful as a rough guide only." : "Weak agreement: the estimate should not be presented as a measure of skill."}</p></div>
      <div class="card"><b>Does the app find the same wrong notes?</b><p style="margin:6px 0 0">${A.parts.n} rating${A.parts.n === 1 ? "" : "s"} where the priest marked where the line went wrong. Same yes/no per quarter of the line: <b>${A.parts.agree == null ? "—" : Math.round(A.parts.agree * 100) + "%"}</b> · of the app's flags, the priest agreed with ${A.parts.precision == null ? "—" : Math.round(A.parts.precision * 100) + "%"} · of the priest's marks, the app found ${A.parts.recall == null ? "—" : Math.round(A.parts.recall * 100) + "%"}.</p>
        <p class="note" style="margin:6px 0 0">${A.parts.n < 30 ? "Fewer than 30: too few to judge." : "Compare with chance: a coin flip agrees on about 50% of quarters."}</p></div>
      <button class="btn ghost wide" data-val="csv" ${A.nRatings ? "" : "disabled"}>⇩ Download ratings (CSV)</button><p class="note">The download has shortened rater ids and no names or audio. See TESTING.md for the full study plan.</p>`);
  }
  return {open, _spearman:spearman, _analyse:analyse};
})();
