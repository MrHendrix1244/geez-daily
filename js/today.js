// Today plan: what to do today, in a few taps. Opens first on Home; the video feed is one tap away.
// Every item links to something already in the app; nothing here is new religious content.
var TODAY = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch(e) { return d; } };
  const dayKey = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const ticks = () => { const t = get("geez-today-done", {}); return t.d === dayKey() ? t : {d:dayKey()}; };
  const tick = k => { const t = ticks(); t[k] = 1; try { localStorage.setItem("geez-today-done", JSON.stringify(t)); } catch(e) {} };
  // feast theme → a theology topic that is already in the app
  const TOPIC = {mary:"mary", trinity:"trinity", saviour:"christ", emmanuel:"christ", nativity:"christ", baptism:"christ", pascha:"christ", cross:"christ", michael:"angels", gabriel:"angels", fast:"fasting", monk:"monastic", martyr:"death", apostle:"tradition", general:"liturgy"};
  function sangToday() { const H = get("geez-known-hist", {}), T = get("geez-known-titles", {}), t0 = startOfDay(); return Object.keys(H).some(k => (H[k] || []).some(x => x.t >= t0) && T[k] && T[k].c === "misbak"); }
  function plan() {
    const G = window.__geez, st = G.stats(), info = G.plan(), tk = ticks(), ch = get("geez-challenge", {}), items = [];
    const rv = window.REVIEW ? REVIEW.due() : {total:info.due, words:info.due, signs:[], zema:[]};
    if (rv.total) items.push({k:"review", icon:"↻", t:`Review ${rv.total} item${rv.total === 1 ? "" : "s"}`, s:[rv.words && rv.words + " words", rv.signs.length && rv.signs.length + " signs", rv.zema.length && rv.zema.length + " chant lines"].filter(Boolean).join(" · ") + ", just before you'd forget them", act:`data-rvopen="queue"`, done:false});
    const pl = window.SOCIAL && SOCIAL.openLessons ? SOCIAL.openLessons() : [];
    if (pl.length) { const l = pl[0], d = l.due ? Math.ceil((new Date(l.due) - Date.now()) / 864e5) : null; items.push({k:"priest", icon:"✣", t:"From your priest: " + l.title, s:(d == null ? "New lesson" : d < 0 ? "Overdue" : d === 0 ? "Due today" : "Due in " + d + " day" + (d === 1 ? "" : "s")) + (pl.length > 1 ? " · " + (pl.length - 1) + " more" : ""), act:`data-sopenlesson="${esc(l.id)}"`, done:false}); }
    items.push({k:"lesson", icon:"✍", t:`Lesson: ${info.unit.name}`, s:`Unit ${info.unitNo} · ${info.unitDone}/${info.unitTotal} lessons done`, act:`data-unit="${esc(info.unit.id)}"`, done:st.todayXp >= st.goal});
    items.push({k:"chant", icon:"♫", t:"Sing today's misbak", s:"The psalm verse of the day, line by line, from the recording", act:`data-zematoday="1"`, done:sangToday()});
    items.push({k:"read", icon:"☩", t:info.feast ? "Read about " + info.feast.en : "Read about today", s:"The feast and saints commemorated today", act:`data-day="${info.jdn}" data-todaytick="read"`, done:!!tk.read});
    if (window.CHAL) items.push({k:"chal", icon:"⚡", t:"Hard Ge'ez challenge", s:"One set of harder questions a day", act:`data-chopen="1"`, done:!!(ch.days && ch.days[dayKey()])});
    return {items, st, info};
  }
  function view() {
    if (!window.__geez || !__geez.plan) return `<p class="mute">Loading…</p>`;
    const {items, st, info} = plan(), done = items.filter(x => x.done).length, pct = Math.min(100, Math.round(st.todayXp / st.goal * 100));
    const f = info.feast, topic = TOPIC[(f && f.t) || "general"] || "liturgy", tname = (info.topics[topic] || {}).t;
    return `<div class="seg" style="margin:4px 0 12px"><button aria-pressed="true">Today</button><button data-homemode="feed">Videos</button></div>
      <div class="card" style="display:flex;gap:14px;align-items:center"><div style="flex:1"><div class="note">${esc(info.dateEn)} · <span class="gz">${esc(info.dateG)}</span></div><h1 style="margin:2px 0 0;font-size:24px">${done === items.length ? "All done today ✓" : "Today's plan"}</h1><div class="note">${done}/${items.length} done · ${st.todayXp}/${st.goal} XP · 🔥 ${st.streak} · <button data-rvopen="progress" style="border:0;background:none;padding:0;color:var(--red);font:inherit;text-decoration:underline;cursor:pointer">progress</button></div></div>
        <div style="width:58px;height:58px;border-radius:50%;background:conic-gradient(var(--green) ${pct * 3.6}deg,var(--line) 0);display:grid;place-items:center" aria-label="${pct}% of today's goal"><span style="width:44px;height:44px;border-radius:50%;background:var(--card);display:grid;place-items:center;font-weight:800;font-size:13px">${pct}%</span></div></div>
      <div style="display:grid;gap:8px">${items.map(x => `<button class="card" ${x.act} style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;margin:0;font:inherit;color:inherit;cursor:pointer;border:0;${x.done ? "opacity:.65" : ""}"><span style="width:42px;height:42px;border-radius:12px;flex:none;display:grid;place-items:center;font-size:20px;background:${x.done ? "var(--green)" : "var(--bg)"};color:${x.done ? "#fff" : "var(--ink)"}">${x.done ? "✓" : x.icon}</span><span style="flex:1;min-width:0"><b style="display:block">${esc(x.t)}</b><span class="note">${esc(x.s)}</span></span><span aria-hidden="true" style="color:var(--mute)">›</span></button>`).join("")}</div>
      <h2>${f ? `<span class="gz">${esc(f.g)}</span> · ${esc(f.en)}` : "Today in the Church"}</h2>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
        <button class="btn ghost" data-day="${info.jdn}" style="min-height:64px;flex-direction:column;gap:2px;font-size:14px"><span style="font-size:20px">☩</span>Feast & saints</button>
        <button class="btn ghost" data-zematoday="1" style="min-height:64px;flex-direction:column;gap:2px;font-size:14px"><span style="font-size:20px">♫</span>Chant</button>
        <button class="btn ghost" data-todaytopic="${topic}" style="min-height:64px;flex-direction:column;gap:2px;font-size:14px"><span style="font-size:20px">✦</span>Theology</button></div>
      ${tname ? `<p class="note" style="margin:6px 0 0">Theology: ${esc(tname)}</p>` : ""}
      ${info.fast ? `<p class="note">Fast today: ${esc(info.fast)}</p>` : ""}
      <button class="card" data-homemode="feed" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;margin-top:16px;font:inherit;color:inherit;cursor:pointer;border:0"><span style="font-size:26px">▶</span><span style="flex:1"><b>Videos and faith cards</b><br><span class="note">Sermons, mezmur and short teachings</span></span><span aria-hidden="true">›</span></button>`;
  }
  document.addEventListener("click", e => {
    const L = e.target.closest && e.target.closest("#todayRoot [data-sopenlesson]");
    if (L && window.SOCIAL) { const S = SOCIAL._S; S.t.lesson = L.dataset.sopenlesson; S.t.res = null; S.t.file = null; S.t.note = ""; return window.__geezGo && __geezGo("teach"); }
    const t = e.target.closest && e.target.closest("[data-todaytick],[data-todaytopic],[data-homemode]"); if (!t) return;
    if (t.dataset.todaytick) tick(t.dataset.todaytick);
    if (t.dataset.todaytopic && window.__geez) { e.preventDefault(); __geez.openTopic(t.dataset.todaytopic); }
    if (t.dataset.homemode && window.__geez) { e.preventDefault(); __geez.homeMode(t.dataset.homemode); }
  });
  return {view, _plan:plan};
})();
