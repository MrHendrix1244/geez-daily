// Today's stories: a short daily set (feast, word, verse, Fathers, saint, challenge, misbak, your progress).
// Tap right/left to move, hold to pause, swipe down or ✕ to close. Built from the app's own content; nothing is uploaded.
var STORIES = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const DUR = 7000, KEY = "geez-stories-seen";
  let V = null, cache = null;
  const today = () => (window.__geez && __geez.isoDay ? __geez.isoDay(new Date()) : new Date().toDateString());
  const seenSet = () => { try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); return s.d === today() ? new Set(s.ids) : new Set(); } catch(e) { return new Set(); } };
  function markSeen(id) { const s = seenSet(); if (s.has(id)) return; s.add(id); try { localStorage.setItem(KEY, JSON.stringify({d:today(), ids:[...s]})); } catch(e) {} refreshRings(); }
  const dayNum = () => Math.floor(Date.now() / 864e5);
  const pick = (arr, salt) => arr.length ? arr[(dayNum() * 7 + (salt || 0)) % arr.length] : null;

  function build() {
    if (cache && cache.d === today()) return cache.list;
    const G = window.__geez, D = window.D || {}, out = [];
    if (G && G.today) {
      const T = G.today(), inf = T.inf, f = T.feast, e = inf.e;
      out.push({id:"day", icon:"☩", name:"Today", bg:"linear-gradient(160deg,#7a0e1f,#2a0a10)", art:f ? f.t : "general",
        html:`<div class="st-k">${esc(D.weekdays ? D.weekdays[inf.wd] : "")} · ${esc(D.months ? D.months[e.m - 1] : "")} ${G.gNum(e.d)} · ${G.gNum(e.y)}</div><div class="st-k2">${esc(D.monthsEn ? D.monthsEn[e.m - 1] : "")} ${e.d}, ${e.y} E.C.</div>
          <div class="st-g gz">${esc(f ? f.g : "ዕለት")}</div><div class="st-h">${esc(f ? f.en : "An ordinary day")}</div><div class="st-p">${inf.fast ? "Fast: " + esc(inf.fast) : "No fast today"}</div>`,
        cta:f ? ["Read about it", () => G.openDay(inf.j)] : ["Daily lesson", () => G.startFeastLesson()]});
      const th = T.theme, w = th.items[e.d % th.items.length];
      out.push({id:"word", icon:"ቃ", name:"Word", bg:"linear-gradient(160deg,#0b5e40,#06261b)",
        html:`<div class="st-k">Word of the day</div><div class="st-g gz" style="font-size:72px">${esc(w[0])}</div><div class="st-tr">${esc(G.translit(w[0]))}</div><div class="st-h">${esc(w[1])}</div>
          <div class="st-k" style="margin-top:28px">Phrase</div><div class="st-g gz" style="font-size:32px">${esc(th.phrase[0])}</div><div class="st-p">${esc(th.phrase[1])}</div>`,
        share:{label:"Word of the day", geez:w[0], tr:G.translit(w[0]), text:w[1]}, cta:["Practise today's words", () => G.startFeastLesson()]});
    }
    const v = pick(window.FEED_VERSES || [], 1);
    if (v) out.push({id:"verse", icon:"✝", name:"Verse", bg:"linear-gradient(160deg,#3b2a73,#120d24)",
      html:`<div class="st-k">Ge'ez Bible</div><div class="st-g gz" style="font-size:38px;line-height:1.5">${esc(v[4])}</div><div class="st-q">“${esc(v[5])}”</div><div class="st-c">— ${esc(v[1])} ${v[2]}:${v[3]}</div>`,
      share:{label:"Ge'ez Bible", geez:v[4], tr:window.__geez ? __geez.translit(v[4].replace(/[፡።፣፤]/g, " ").replace(/\s+/g, " ").trim()) : "", text:v[5], cite:v[1] + " " + v[2] + ":" + v[3], quote:true},
      cta:["Read " + v[1] + " in Ge'ez", () => window.READER && READER.open("geez:" + v[0])]});
    const quotes = []; (D.theo || []).forEach(t => (t.fathers || []).forEach(q => quotes.push([q, t])));
    const q = pick(quotes, 2);
    if (q) { const txt = String(q[0][0]).replace(/<[^>]+>/g, ""); out.push({id:"father", icon:"✠", name:"Fathers", bg:"linear-gradient(160deg,#8a5a06,#2b1c03)",
      html:`<div class="st-k">From the sources</div><div class="st-q" style="font-size:${txt.length > 260 ? 20 : 25}px">“${esc(txt)}”</div><div class="st-c">— ${esc(q[0][1])}</div>`,
      share:{label:"From the Fathers", text:txt, cite:q[0][1], quote:true}, cta:["In context: " + q[1].t, () => window.__geezOpenTopic && __geezOpenTopic(q[1].id)]}); }
    const sk = Object.keys(D.saints || {}), sid = pick(sk, 3);
    if (sid) { const s = D.saints[sid], b = String(s.b).replace(/<[^>]+>/g, ""); out.push({id:"saint", icon:"☦", name:"Saint", bg:"linear-gradient(160deg,#145a7a,#071f2a)", art:s.t,
      html:`<div class="st-k">Saint to know</div><div class="st-g gz">${esc(s.g)}</div><div class="st-h">${esc(s.n)}</div><div class="st-p">${esc(b.length > 330 ? b.slice(0, b.lastIndexOf(" ", 330)) + "…" : b)}</div>`,
      share:{label:"Saint to know", geez:s.g, head:s.n, text:b.slice(0, 400)}, cta:["Read more", () => window.__geez && __geez.openSaint(sid)]}); }
    if (window.CHAL) out.push({id:"chal", icon:"⚡", name:"Challenge", bg:"linear-gradient(160deg,#b8102a,#3a0611)",
      html:`<div class="st-k">Challenge of the day</div><div class="st-h" style="font-size:34px">8 hard questions</div><div class="st-p">Numerals, verb forms, suffixes, building words and reading real lines. The same questions for everyone today.</div><div style="font-size:90px;margin-top:18px">⚡</div>`,
      cta:["Take the challenge", () => CHAL.open()]});
    if (window.ZKNOWN) out.push({id:"misbak", icon:"♫", name:"Misbak", bg:"linear-gradient(160deg,#c98a06,#3b2702)",
      html:`<div class="st-k">Sing today</div><div class="st-h" style="font-size:34px">Today's misbak</div><div class="st-p">Listen to one line of today's psalm verse, sing it back and get a score on melody, rhythm and ornaments.</div><div class="gz" style="font-size:64px;margin-top:16px">ምስባክ</div>`,
      cta:["Open today's misbak", () => { if (window.ZEMA) ZEMA.open("known"); ZKNOWN.today(); window.__geezGo && __geezGo("zema"); }]});
    if (window.__geez && __geez.stats) { const st = __geez.stats(), pct = Math.min(100, Math.round(st.todayXp / st.goal * 100));
      out.push({id:"you", icon:"✦", name:"You", bg:"linear-gradient(160deg,#2b2622,#0d0b0a)",
        html:`<div class="st-k">Your day</div><div style="display:flex;gap:22px;align-items:center;margin:16px 0"><svg width="130" height="130" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="4.5"/><circle cx="18" cy="18" r="15" fill="none" stroke="#f2b632" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${pct * .942} 94.2" transform="rotate(-90 18 18)"/><text x="18" y="21" text-anchor="middle" font-size="8" font-weight="800" fill="#fff">${pct}%</text></svg><div><div class="st-h" style="font-size:44px">✦ ${st.streak}</div><div class="st-p" style="margin:0">day streak</div></div></div>
          <div class="st-p">${st.todayXp} of ${st.goal} XP today · ${st.learned} words known · ${st.xp} XP in total.</div><div class="st-p">${pct >= 100 ? "Daily goal reached. Well done." : st.streak ? "Do one lesson to keep your streak." : "Start a streak with one lesson today."}</div>`,
        cta:["Keep learning", () => window.__geezGo && __geezGo("learn")]}); }
    cache = {d:today(), list:out}; return out;
  }
  const allSeen = () => { const s = seenSet(); return build().every(x => s.has(x.id)); };
  function refreshRings() { const a = allSeen(), s = seenSet(); document.querySelectorAll("[data-stories]").forEach(b => { const i = b.dataset.stories; const seen = i === "all" ? a : s.has(i); b.classList.toggle("st-seen", seen); }); }
  function css() {
    if (document.getElementById("stCss")) return;
    const st = document.createElement("style"); st.id = "stCss";
    st.textContent = `.st-ring{--rs:62px;width:var(--rs);height:var(--rs);border-radius:50%;padding:3px;background:conic-gradient(#f2b632,#ff3b5c,#b8102a,#f2b632);border:0;cursor:pointer;flex:none;display:grid;place-items:center}
.st-ring.st-seen{background:var(--line)}.st-ring>span{width:100%;height:100%;border-radius:50%;display:grid;place-items:center;border:3px solid var(--bg);color:#fff;font-size:24px;font-weight:800}
.st-row{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 10px;margin:0 -4px 6px;scrollbar-width:none}.st-row::-webkit-scrollbar{display:none}
.st-item{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:600;color:var(--ink);background:none;border:0;cursor:pointer;padding:0;width:66px}
.st-ov{position:fixed;inset:0;z-index:80;background:#000;display:flex;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}
.st-box{position:relative;width:100%;max-width:520px;height:100%;overflow:hidden;color:#fff}
.st-bg{position:absolute;inset:0}.st-art{position:absolute;inset:auto 0 0 0;height:46%;opacity:.28;pointer-events:none}.st-art svg{width:100%;height:100%}
.st-bars{position:absolute;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);display:flex;gap:4px;z-index:3}.st-bars i{flex:1;height:3px;border-radius:3px;background:rgba(255,255,255,.35);overflow:hidden}.st-bars b{display:block;height:100%;width:0;background:#fff}
.st-head{position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 22px);display:flex;align-items:center;gap:10px;z-index:3;font-weight:700}
.st-head .st-av{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.2);display:grid;place-items:center;font-size:17px}.st-head small{opacity:.7;font-weight:500}
.st-head button{margin-left:auto;background:none;border:0;color:#fff;font-size:26px;cursor:pointer;padding:4px 8px}
.st-body{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 84px);bottom:120px;padding:10px 26px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;z-index:2;pointer-events:none}
.st-k{font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#f2b632}.st-k2{font-size:14px;opacity:.75;margin-top:4px}
.st-g{font-size:52px;line-height:1.25;margin:14px 0 6px}.st-h{font-size:26px;font-weight:800;line-height:1.2;margin:6px 0}.st-p{font-size:17px;line-height:1.5;opacity:.92;margin-top:10px}
.st-tr{font-style:italic;opacity:.75;font-size:18px}.st-q{font-size:23px;line-height:1.45;font-weight:500;margin:16px 0 10px}.st-c{color:#f2b632;font-weight:700}
.st-foot{position:absolute;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);display:flex;gap:10px;z-index:4}
.st-foot button{border:0;border-radius:14px;padding:14px 16px;font-weight:800;font-size:16px;cursor:pointer}.st-cta{flex:1;background:#fff;color:#111}.st-sh{background:rgba(255,255,255,.18);color:#fff}
.st-tap{position:absolute;top:70px;bottom:100px;z-index:3}.st-tl{left:0;width:32%}.st-tr2{right:0;width:68%}
.st-paused .st-bars b{animation-play-state:paused}`;
    document.head.appendChild(st);
  }
  function row() { // circles for the Learn page
    css(); const s = seenSet();
    return `<div class="st-row">${build().map((x, i) => `<button class="st-item" data-stopen="${i}"><span class="st-ring ${s.has(x.id) ? "st-seen" : ""}" data-stories="${x.id}"><span style="background:${x.bg}">${x.icon}</span></span>${esc(x.name)}</button>`).join("")}</div>`;
  }
  function bubble() { // one ring for the top of the feed
    css(); return `<button class="st-ring ${allSeen() ? "st-seen" : ""}" data-stories="all" data-stopen="first" aria-label="Today's stories" style="--rs:38px;padding:2px"><span style="background:linear-gradient(135deg,#b8102a,#5c0a17);font-size:16px;border-width:2px">☩</span></button>`;
  }
  function open(i) {
    css(); const L = build(); if (!L.length) return;
    if (i === "first") { const s = seenSet(); i = Math.max(0, L.findIndex(x => !s.has(x.id))); }
    close(); V = {L, i:+i || 0, t0:0, el:null, raf:0, paused:false, held:0, pausedAt:0, y0:null};
    if (window.HOME && HOME.pause) HOME.pause();
    const ov = document.createElement("div"); ov.className = "st-ov"; ov.id = "stOv"; document.body.appendChild(ov); V.el = ov;
    ov.addEventListener("pointerdown", down); ov.addEventListener("pointerup", up); ov.addEventListener("pointercancel", up); ov.addEventListener("click", click);
    document.addEventListener("keydown", key);
    show();
  }
  function show() {
    const s = V.L[V.i]; markSeen(s.id);
    V.el.innerHTML = `<div class="st-box" style="background:${s.bg}">${s.art && window.ART ? `<div class="st-art">${ART(s.art)}</div>` : ""}
      <div class="st-bars">${V.L.map((x, k) => `<i><b style="width:${k < V.i ? 100 : 0}%"></b></i>`).join("")}</div>
      <div class="st-head"><span class="st-av">${s.icon}</span><span>${esc(s.name)} <small>· today</small></span><button data-stx="1" aria-label="Close">✕</button></div>
      <div class="st-body">${s.html}</div><div class="st-tap st-tl" data-stgo="-1"></div><div class="st-tap st-tr2" data-stgo="1"></div>
      <div class="st-foot">${s.cta ? `<button class="st-cta" data-stcta="1">${esc(s.cta[0])} ›</button>` : ""}${s.share ? `<button class="st-sh" data-stsh="1" aria-label="Share as image">↗ Share</button>` : ""}</div></div>`;
    V.t0 = performance.now(); V.paused = false; cancelAnimationFrame(V.raf); tick();
  }
  function tick() {
    if (!V) return; const b = V.el.querySelectorAll(".st-bars b")[V.i];
    if (!V.paused) { const p = Math.min(1, (performance.now() - V.t0) / DUR); if (b) b.style.width = (p * 100) + "%"; if (p >= 1) return go(1); }
    V.raf = requestAnimationFrame(tick);
  }
  function pause(on) { if (!V) return; if (on && !V.paused) { V.paused = true; V.pausedAt = performance.now(); } else if (!on && V.paused) { V.paused = false; V.t0 += performance.now() - V.pausedAt; } }
  function go(d) { if (!V) return; const n = V.i + d; if (n < 0) { V.i = 0; return show(); } if (n >= V.L.length) return close(); V.i = n; show(); }
  function down(e) { if (!V) return; V.y0 = e.clientY; V.held = Date.now(); clearTimeout(V.ht); V.ht = setTimeout(() => pause(true), 220); }
  function up(e) { if (!V) return; clearTimeout(V.ht); const long = Date.now() - V.held > 220; if (V.y0 != null && e.clientY - V.y0 > 90) { V.y0 = null; return close(); } V.y0 = null; if (long) { pause(false); V.skipClick = true; } }
  function click(e) {
    if (!V) return; if (V.skipClick) { V.skipClick = false; return; }
    const t = e.target.closest("[data-stx],[data-stgo],[data-stcta],[data-stsh]"); if (!t) return;
    if (t.dataset.stx) return close();
    if (t.dataset.stgo) return go(+t.dataset.stgo);
    const s = V.L[V.i];
    if (t.dataset.stcta) { const fn = s.cta[1]; close(); try { fn(); } catch(err) {} return; }
    if (t.dataset.stsh && window.SHARECARD) { pause(true); SHARECARD.share(s.share).finally(() => pause(false)); }
  }
  function key(e) { if (!V) return; if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }
  function close() { if (!V) return; cancelAnimationFrame(V.raf); clearTimeout(V.ht); document.removeEventListener("keydown", key); V.el.remove(); V = null; refreshRings(); if (window.HOME && HOME.resume) HOME.resume(); }
  document.addEventListener("click", e => { const t = e.target.closest("[data-stopen]"); if (t && !V) { e.stopPropagation(); open(t.dataset.stopen); } }, true);
  return {row, bubble, open, close, list:build, isOpen:() => !!V};
})();
