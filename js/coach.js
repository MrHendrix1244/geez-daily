// Personal Zema coach: a practice plan for today that fits the time you have (5, 10, 20 or 30 minutes).
// Built only from what this phone knows: chant lines due for review (FSRS), lines you've sung and their estimates,
// phrases you saved on feed videos, and today's misbak. No server or AI is involved, and the rules are below:
//   0. A lesson your priest sent that you haven't tried yet (the soonest due), about 5 minutes.
//   1. Review first: chant lines and Yared's signs that are due (about 1.5 and 2 minutes each).
//   2. Then weak spots: lines sung in the last 30 days with the lowest best estimate (a rough guide only, the
//      estimate isn't calibrated against teachers), and phrases you saved on videos you practised this fortnight.
//   3. Then something new: the next line of the chant you're learning, or today's misbak.
//   4. With 20 minutes or more: one line you've reached "sing from memory" on, sung from memory as a self-test.
var COACH = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "") || d; } catch(e) { return d; } };
  const day = () => new Date().toISOString().slice(0, 10), DAY = 864e5;
  const mins = () => +(localStorage.getItem("geez-coach-min") || 10);

  function plan(M) {
    const out = [], T = J("geez-known-titles", {}), H = J("geez-known-hist", {}), now = Date.now(); let used = 0;
    const add = (o, cost, cap) => { if (used + cost > (cap != null ? cap : M) + 0.01) return false; out.push(Object.assign({min:cost}, o)); used += cost; return true; };
    const pl = window.SOCIAL && SOCIAL.openLessons ? SOCIAL.openLessons() : [];
    if (pl.length && M >= 10) { const l = pl[0], dd = l.due ? Math.ceil((new Date(l.due) - now) / DAY) : null;
      add({id:"l:" + l.id, kind:"From your priest", t:esc(l.title), s:(dd == null ? "Listen, then sing it back" : dd < 0 ? "Overdue: listen, then sing it back" : dd === 0 ? "Due today: listen, then sing it back" : "Due in " + dd + " day" + (dd > 1 ? "s" : "") + ": listen, then sing it back") + (pl.length > 1 ? " · " + (pl.length - 1) + " more waiting" : ""), attr:`data-coachlesson="${esc(l.id)}"`}, 5); }
    const d = window.REVIEW ? REVIEW.due() : {zema:[], signs:[]};
    // 1. review
    d.zema.sort((a, b) => a.due - b.due).forEach(z => { const k = z.id.slice(5), t = T[k] || {}; add({id:"r:" + k, kind:"Review", t:`<span class="gz">${esc(t.t || "Chant line")}</span> · line ${t.l || "?"}`, s:REVIEW.LADDER[(z.m || {}).st || 0], attr:`data-rv="zema" data-k="${esc(k)}"`}, 1.5, M * 0.4); });
    if (d.signs.length) add({id:"signs", kind:"Review", t:`${d.signs.length} sign${d.signs.length > 1 ? "s" : ""} of Yared`, s:"Names and what each asks of the voice", attr:`data-rv="signs"`}, 2, Math.max(M * 0.4, 2));
    // 1b. phrases your priest marked in lessons, weakest first (never sung counts as weakest)
    const wp = window.SOCIAL && SOCIAL.weakPhrases ? SOCIAL.weakPhrases() : [];
    wp.slice(0, M >= 20 ? 3 : 1).forEach(x => add({id:"p:" + x.lesson + ":" + x.i, kind:"Lesson phrase", t:esc(x.title) + " · phrase " + (x.i + 1), s:x.n ? "Your best so far " + x.best + ". Loop it, then sing it." : "Not sung yet. Loop it, then sing it.", attr:`data-coachlesson="${esc(x.lesson)}" data-ph="1"`}, 2, M * 0.6));
    // 2. weak spots
    const recent = Object.keys(H).map(k => { const h = H[k] || [], last = h.length ? h[h.length - 1].t : 0, best = Math.max(...h.map(x => x.s || 0)); return {k, last, best, n:h.length}; })
      .filter(x => now - x.last < 30 * DAY && T[x.k] && !out.some(o => o.id === "r:" + x.k)).sort((a, b) => a.best - b.best);
    const weakCap = used + M * 0.35;
    recent.slice(0, 4).forEach(x => { const t = T[x.k]; add({id:"w:" + x.k, kind:"Weak spot", t:`<span class="gz">${esc(t.t)}</span> · line ${t.l}`, s:`Sung ${x.n} time${x.n > 1 ? "s" : ""}; lowest best estimate of your recent lines (rough guide). Slow it down, then echo it.`, attr:`data-rv="zema" data-k="${esc(x.k)}"`}, 2.5, weakCap); });
    const VP = J("geez-vp", {});
    Object.keys(VP).filter(y => VP[y].phrases && VP[y].phrases.length && now - (VP[y].at || 0) < 14 * DAY).sort((a, b) => VP[b].at - VP[a].at).slice(0, 2)
      .forEach(y => add({id:"v:" + y, kind:"Your phrases", t:`<span class="gz">${esc(VP[y].title)}</span>`, s:`Loop your ${VP[y].phrases.length} saved phrase${VP[y].phrases.length > 1 ? "s" : ""}, then record one`, attr:`data-coachvp="${esc(y)}"`}, 3, Math.min(weakCap + 3, M - (M >= 10 ? 4 : 0))));
    // 3. something new
    const learning = recent.slice().sort((a, b) => b.last - a.last)[0], lt = learning && T[learning.k];
    if (lt && lt.c != null) add({id:"n:" + learning.k, kind:"New", t:`<span class="gz">${esc(lt.t)}</span> · line ${lt.l + 1}`, s:"The next line of the chant you're learning: listen, then echo", attr:`data-coachline="${esc([lt.c, lt.g, lt.i, lt.l].join("|"))}"`}, 4);
    else add({id:"misbak", kind:"New", t:"Today's misbak", s:"The psalm verse of the day, line by line", attr:`data-zematoday="1"`}, 4);
    // 4. self-test
    if (M >= 20 && window.REVIEW) { const all = J("geez-review", {}), k = Object.keys(all).find(x => x.startsWith("zema:") && ((all[x].m || {}).st || 0) >= 2 && T[x.slice(5)] && !out.some(o => o.id.slice(2) === x.slice(5)));
      if (k) { const t = T[k.slice(5)]; add({id:"t:" + k, kind:"Self-test", t:`<span class="gz">${esc(t.t)}</span> · line ${t.l}`, s:"Sing it from memory first, then play the recording to check", attr:`data-rv="zema" data-k="${esc(k.slice(5))}"`}, 3); } }
    return {items:out, used:Math.round(used)};
  }
  function card() {
    const M = mins(), p = plan(M), done = J("geez-coach-done", {})[day()] || {};
    const n = p.items.filter(x => done[x.id]).length;
    return `<div class="card" style="border:1px solid var(--line)"><div style="display:flex;align-items:baseline;gap:8px"><h3 style="margin:0;flex:1">Today's practice</h3><span class="note">${n}/${p.items.length} done</span></div>
      <div class="seg" style="margin:8px 0" role="group" aria-label="Time available">${[5, 10, 20, 30].map(m => `<button data-coachmin="${m}" aria-pressed="${M === m}">${m} min</button>`).join("")}</div>
      ${p.items.length ? p.items.map(x => `<button ${x.attr} data-coachdone="${esc(x.id)}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:inherit;font:inherit;cursor:pointer;min-height:56px"><span aria-hidden="true" style="width:26px;height:26px;border-radius:50%;flex:none;display:grid;place-items:center;border:2px solid ${done[x.id] ? "var(--green)" : "var(--line)"};background:${done[x.id] ? "var(--green)" : "none"};color:#fff;font-size:14px">${done[x.id] ? "✓" : ""}</span><span style="flex:1;min-width:0"><span class="note">${x.kind} · ~${x.min} min</span><br><b>${x.t}</b><br><span class="note">${esc(x.s)}</span></span><span aria-hidden="true">›</span></button>`).join("")
        : `<p class="mute">Nothing yet. Start with Known zemas or tap 🎓 Learn &amp; Practise on a chant video.</p>`}
      <p class="note" style="margin:8px 0 0">About ${p.used} minutes. Built from your own practice on this phone: reviews first, then weak spots, then something new.</p></div>`;
  }
  document.addEventListener("click", e => {
    const t = e.target.closest && e.target.closest("[data-coachmin],[data-coachdone],[data-coachvp],[data-coachline],[data-coachlesson]"); if (!t) return;
    const d = t.dataset;
    if (d.coachmin) { try { localStorage.setItem("geez-coach-min", d.coachmin); } catch(err) {} if (window.ZEMA && ZEMA._api) ZEMA._api.draw(); return; }
    if (d.coachdone) { const all = J("geez-coach-done", {}), k = day(); all[k] = all[k] || {}; all[k][d.coachdone] = 1; Object.keys(all).filter(x => x !== k).forEach(x => delete all[x]); try { localStorage.setItem("geez-coach-done", JSON.stringify(all)); } catch(err) {} }
    if (d.coachvp) { const r = J("geez-vp", {})[d.coachvp] || {}, v = (window.HOME && HOME.items().find(x => x.yt === d.coachvp)) || {id:"vp_" + d.coachvp, yt:d.coachvp, title:r.title || "", cat:r.cat || ""}; if (window.VPRACTICE) VPRACTICE.open(v); return; }
    if (d.coachlesson && window.SOCIAL) { const S = SOCIAL._S; S.t.lesson = d.coachlesson; if (d.ph) S.t.phr = d.coachlesson; S.t.res = null; S.t.file = null; S.t.note = ""; return window.__geezGo && __geezGo("teach"); }
    if (d.coachline) { const [c, g, i, ph] = d.coachline.split("|"); if (window.ZKNOWN) ZKNOWN.select(c, g, i, ph); if (window.ZEMA) { ZEMA.open("known"); ZEMA._api.draw(); } return; }
  }, true); // capture: record the tick before the row's own action re-draws the page
  return {plan, card};
})();
