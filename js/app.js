{
// ---------- storage ----------
const KEY = "geez-daily-v1";
let S = {xp:0, streak:0, last:"", hearts:5, heartDay:"", done:{}, srs:{}, today:{date:"", xp:0}, best:0, lessons:0};
try { const r = localStorage.getItem(KEY); if (r) S = Object.assign(S, JSON.parse(r)); } catch(e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} if (window.SYNC) SYNC.soon(); };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isoDay = d => d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
const EVL = {T:"Tradition", H:"Historical", S:"Scripture"};

// ---------- calendar ----------
const EPOCH = 1723856;
const g2jdn = (y,m,d) => { const a=Math.floor((14-m)/12), yy=y+4800-a, mm=m+12*a-3; return d+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-Math.floor(yy/100)+Math.floor(yy/400)-32045; };
const j2jdn = (y,m,d) => { const a=Math.floor((14-m)/12), yy=y+4800-a, mm=m+12*a-3; return d+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-32083; };
const jdn2g = j => { const a=j+32044, b=Math.floor((4*a+3)/146097), c=a-Math.floor(146097*b/4), d=Math.floor((4*c+3)/1461), e=c-Math.floor(1461*d/4), m=Math.floor((5*e+2)/153); return {d:e-Math.floor((153*m+2)/5)+1, m:m+3-12*Math.floor(m/10), y:100*b+d-4800+Math.floor(m/10)}; };
const jdn2eth = j => { const r=(j-EPOCH)%1461, n=r%365+365*Math.floor(r/1460); return {y:4*Math.floor((j-EPOCH)/1461)+Math.floor(r/365)-Math.floor(r/1460), m:Math.floor(n/30)+1, d:n%30+1}; };
const eth2jdn = (y,m,d) => EPOCH+365+365*(y-1)+Math.floor(y/4)+30*m+d-31;
const easterJdn = y => { const a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7; const mo=Math.floor((d+e+114)/31), da=(d+e+114)%31+1; return j2jdn(y,mo,da); };
const todayJdn = () => { const n = new Date(); return g2jdn(n.getFullYear(), n.getMonth()+1, n.getDate()); };
const gNum = n => { const O="፩፪፫፬፭፮፯፰፱", T="፲፳፴፵፶፷፸፹፺"; const pair = x => (x>=10?T[Math.floor(x/10)-1]:"") + (x%10?O[x%10-1]:""); if (n < 100) return pair(n); const h=Math.floor(n/100), r=n%100; return (h===1?"":pair(h)) + "፻" + pair(r); };
const MON_EN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const WD_EN = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const gStr = j => { const g = jdn2g(j); return g.d + " " + MON_EN[g.m-1]; };

function info(j) {
  const e = jdn2eth(j), g = jdn2g(j), wd = (j + 1) % 7, off = j - easterJdn(g.y);
  const feasts = [];
  const mv = D.movable.find(x => x.o === off);
  if (mv) feasts.push(Object.assign({kind:"movable"}, mv));
  const gennaDay = e.y % 4 === 0 ? 28 : 29;
  let a = D.annual[e.m + "-" + e.d];
  if (e.m === 4 && e.d === gennaDay) a = {g:"ልደት · ገና", en:"Genna: Nativity of Christ", t:"nativity", major:1, s:"The birth of Christ in Bethlehem. Preceded by the Advent fast and the Gahad eve. Pilgrims gather at Lalibela, where priests chant on the rock above Bete Maryam; the evening game of genna (a hockey-like game) is linked by legend to the shepherds.", r:"Luke 2:1–20; Matt 2:1–12", ev:"H"};
  if (a) feasts.push(Object.assign({kind:"annual"}, a));
  const mo = D.monthly[e.d];
  if (mo && e.m !== 13 && !feasts.some(f => f.en === mo.en)) {
    const sn = mo.saint && D.saints[mo.saint];
    feasts.push(Object.assign({kind:"monthly", s: mo.d || (sn && sn.b), ev: sn ? sn.ev : "T"}, mo));
  }
  let fast = "";
  if (off >= -69 && off <= -67) fast = "Fast of Nineveh";
  else if (off >= -55 && off < 0) fast = "Great Lent";
  else if ((e.m === 3 && e.d >= 15) || (e.m === 4 && e.d < gennaDay)) fast = "Advent (Fast of the Prophets)";
  else if (e.m === 12 && e.d <= 15) fast = "Fast of the Assumption";
  else if (off >= 50 && off <= 120 && (e.m === 9 || e.m === 10 || (e.m === 11 && e.d < 5))) fast = "Fast of the Apostles";
  else if (!(off >= 1 && off <= 49) && (wd === 3 || wd === 5) && !(a && a.major)) fast = wd === 3 ? "Wednesday fast" : "Friday fast";
  return {j, e, g, wd, off, feasts, fast};
}

// ---------- transliteration ----------
const CONS = {0x1200:"h",0x1208:"l",0x1210:"ḥ",0x1218:"m",0x1220:"ś",0x1228:"r",0x1230:"s",0x1240:"q",0x1260:"b",0x1270:"t",0x1280:"ḫ",0x1290:"n",0x12A0:"ʾ",0x12A8:"k",0x12C8:"w",0x12D0:"ʿ",0x12D8:"z",0x12E8:"y",0x12F0:"d",0x1308:"g",0x1320:"ṭ",0x1330:"p̣",0x1338:"ṣ",0x1340:"ḍ",0x1348:"f",0x1350:"p"};
const VOW = ["a","u","i","ā","e","ə","o"];
const BASES = Object.keys(CONS).map(Number);
const ORDERS = ["ግዕዝ","ካዕብ","ሣልስ","ራብዕ","ኃምስ","ሳድስ","ሳብዕ"];
function parse(ch) { const c = ch.codePointAt(0); for (const b of BASES) if (c >= b && c <= b + 7) return {c:CONS[b], o:c-b, b}; return null; }
function translit(word) {
  return word.split(" ").map(w => { const chars = [...w]; let out = "";
    chars.forEach((ch, i) => { const p = parse(ch); if (!p) { out += ch; return; }
      if (p.o === 7) { out += p.c + "ʷā"; return; }
      out += p.c + (p.o === 5 && i === chars.length - 1 ? "" : VOW[p.o]); });
    return out; }).join(" ");
}

// ---------- progress ----------
function touchDay() { const t = isoDay(new Date()); if (S.heartDay !== t) { S.hearts = 5; S.heartDay = t; } if (S.today.date !== t) S.today = {date:t, xp:0}; }
function award(xp) {
  touchDay(); const t = isoDay(new Date()), y = isoDay(new Date(Date.now() - 864e5));
  if (S.last !== t) { S.streak = S.last === y ? S.streak + 1 : 1; S.last = t; }
  S.xp += xp; S.today.xp += xp; S.lessons++; S.maxStreak = Math.max(S.maxStreak || 0, S.streak);
  S.days = S.days || {}; S.days[t] = (S.days[t] || 0) + xp; const dk = Object.keys(S.days).sort(); if (dk.length > 90) dk.slice(0, dk.length - 90).forEach(k => delete S.days[k]);
  save(); stats();
}
function stats() { touchDay(); $("sXp").textContent = S.xp; $("sStreak").textContent = S.streak; }
// FSRS scheduling (js/fsrs.js). g: 1 forgot, 2 hard, 3 good, 4 easy. Old Leitner boxes {b, due} are converted on first use.
const card = id => { const r = S.srs[id]; return !r ? null : r.s ? r : FSRS.fromBox(r, Date.now()); };
function srsMark(id, ok, g) { // the first answer for a word in a lesson is the one that counts
  if (L && L.graded) { if (L.graded[id]) return; L.graded[id] = 1; }
  const c = FSRS.next(card(id), g || (ok ? 3 : 1)); c.at = c.last; S.srs[id] = c; }
const stab = id => { const c = card(id); return c ? c.s : 0; };
const ALL = (() => { const m = {}; D.units.forEach(u => u.items.forEach(i => m[i[0]] = i)); Object.values(D.themes).forEach(t => t.items.forEach(i => m[i[0]] = m[i[0]] || i)); return m; })();
const dueItems = () => Object.keys(S.srs).filter(k => S.srs[k].due <= Date.now() && ALL[k]).map(k => ALL[k]);
const learned = () => Object.keys(S.srs).filter(k => stab(k) >= 7).length;
function wordStats() {
  const ids = Object.keys(S.srs).filter(k => ALL[k]), now = Date.now(), st = ids.map(stab);
  const units = D.units.map(u => { const known = u.items.filter(i => stab(i[0]) >= 21).length; return {name:u.name, total:u.items.length, known, done:known === u.items.length}; }).filter(u => u.known || (S.done[D.units.find(x => x.name === u.name).id] || 0));
  return {learning:st.filter(x => x < 21).length, known:st.filter(x => x >= 21 && x < 90).length, mastered:st.filter(x => x >= 90).length,
    recall:ids.length ? Math.round(ids.reduce((n, k) => n + FSRS.recall(card(k), now), 0) / ids.length * 100) : null, units};
}
const unitOpen = i => i === 0 || (S.done[D.units[i-1].id] || 0) >= 1;
function nextUnit() { for (let i = 0; i < D.units.length; i++) if (unitOpen(i) && (S.done[D.units[i].id] || 0) < 3) return i; return D.units.length - 1; }

// ---------- shared bits ----------
const sceneBox = (t, cls) => `<div class="${cls||"art"}">${ART(t)}</div>`;
const evTag = ev => ev ? `<span class="ev">${EVL[ev] || ev}</span>` : "";
const mainFeast = inf => inf.feasts.find(f => f.major) || inf.feasts[0];

// ---------- TODAY ----------
function dailyParts() {
  const inf = info(todayJdn()), e = inf.e;
  const f = mainFeast(inf) || {g:"ዕለት", en:"An ordinary day", t:"general", s:"No feast is listed in this app's calendar for today. Keep your streak going with a lesson."};
  const others = inf.feasts.filter(x => x !== f);
  const th = D.themes[f.t] || D.themes.general;
  const w = th.items[e.d % th.items.length];
  const goal = S.goal || 50, pct = Math.min(100, Math.round(S.today.xp / goal * 100));
  const due = dueItems().length, ui = nextUnit(), u = D.units[ui], n = S.done[u.id] || 0;
  const ev = D.evangelists[e.y % 4];
  // upcoming feasts
  const up = []; for (let j = inf.j + 1; j < inf.j + 90 && up.length < 10; j++) { const x = info(j), m = x.feasts.find(f => f.major); if (m) up.push([j, m]); }
  const sk = Object.keys(D.saints), sid = sk[e.d % sk.length], sn = D.saints[sid];
  const html = `
  <section class="hero">
    ${sceneBox(f.t)}
    <div class="dt"><span class="tag gz">${D.weekdays[inf.wd]} · ${D.months[e.m-1]} ${gNum(e.d)} · ${gNum(e.y)}</span><span class="tag">${D.monthsEn[e.m-1]} ${e.d}, ${e.y} E.C.</span></div>
    <div class="in">
      <div class="gname gz">${esc(f.g)}</div>
      <div class="en">${esc(f.en)}</div>
      <div class="row" style="margin-bottom:10px">${inf.fast ? `<span class="tag">Fast: ${esc(inf.fast)}</span>` : `<span class="tag">No fast today</span>`}<span class="tag gz">${ev[0]}</span>${others.map(o => `<span class="tag"><span class="gz">${esc(o.g)}</span></span>`).join("")}</div>
      <div class="row"><button class="btn light" data-act="feast">${inf.feasts.length ? "Feast lesson" : "Daily lesson"}</button><button class="btn ghost" data-day="${inf.j}" style="background:rgba(255,255,255,.18);color:#fff;box-shadow:none">Read about it</button></div>
    </div>
  </section>

  <h2>Chant practice</h2>
  <button class="card continue" data-zema="1"><div class="thumb">${ART("apostle")}</div><div><span class="gz" style="color:var(--red);font-size:19px">ዜማ ወዐቋቋም</span><h3>Zema &amp; Aquaquam</h3><div class="mute">Pitch lab, your teacher's recordings, ear check and rhythm with staff and drum.</div></div></button>

  <button class="card continue" data-gomsg="1" style="grid-template-columns:52px 1fr"><div style="width:52px;height:52px;border-radius:16px;background:var(--green);display:grid;place-items:center"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></div><div><h3>Messages &amp; reviews</h3><div class="mute" id="todayMsg" style="${window.CHAT && CHAT.counts().total ? "color:var(--red);font-weight:700" : ""}">${msgSummary()}</div></div></button>
  <h2>Keep going</h2>
  <button class="card continue" data-unit="${u.id}">
    <div class="thumb">${ART(u.art)}</div>
    <div><div class="note">Unit ${ui+1} · <span class="gz">${u.g}</span></div><h2 class="h3">${esc(u.name)}</h2><div class="mute">${n >= 3 ? "Unit complete. Practise again" : "Lesson " + (n+1) + " of 3"}</div><div class="pbar"><i style="width:${n/3*100}%"></i></div></div>
  </button>
  <div class="grid2">
    <div class="card" style="display:flex;gap:16px;align-items:center;margin:0">
      <svg width="76" height="76" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="18" cy="18" r="15" fill="none" stroke="var(--gold)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${pct*0.942} 94.2" transform="rotate(-90 18 18)"/><text x="18" y="21" text-anchor="middle" font-size="9" font-weight="800" fill="var(--ink)">${pct}%</text></svg>
      <div><b>Daily goal</b><div class="mute">${S.today.xp} / ${goal} XP</div><div class="mute">${S.streak} day streak · ${learned()} words known</div></div>
    </div>
    <div class="card" style="margin:0"><b>Spaced review</b><div class="mute" style="margin-bottom:10px">${due} word${due===1?"":"s"} due now</div><button class="btn ghost wide" data-act="review" ${due?"":"disabled"}>${due ? "Review now" : "Nothing due"}</button></div>
  </div>

  <h2>${inf.feasts.length ? "Word of the feast" : "Word of the day"}</h2>
  <div class="grid2">
    <div class="card" style="margin:0"><div class="big-g gz">${esc(w[0])}</div><div class="mute"><i>${esc(translit(w[0]))}</i></div><b>${esc(w[1])}</b></div>
    <div class="card" style="margin:0"><div class="note">Phrase of the day</div><div class="gz" style="font-size:25px;line-height:1.35">${esc(th.phrase[0])}</div><div class="mute"><i>${esc(translit(th.phrase[0]))}</i></div><div>${esc(th.phrase[1])}</div></div>
  </div>

  <h2>Coming feasts</h2>
  <div class="strip">${up.map(([j, m]) => `<button class="mini" data-day="${j}"><div class="ph">${ART(m.t)}</div><div class="tx"><span class="note">${gStr(j)} · in ${j - inf.j} day${j-inf.j===1?"":"s"}</span><span class="gz" style="display:block">${esc(m.g)}</span><b>${esc(m.en)}</b></div></button>`).join("")}</div>

  <h2>Saint to study</h2>
  <button class="card continue" data-saint="${sid}"><div class="thumb">${ART(sn.t)}</div><div><span class="gz" style="color:var(--red);font-size:19px">${sn.g}</span><h3>${sn.n}</h3><div class="mute" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${sn.b}</div></div></button>
  `;
  const hero = html.slice(0, html.indexOf("</section>") + 10), rest = html.slice(html.indexOf("</section>") + 10);
  const cut = (s, from, to) => { const a0 = s.indexOf(from); if (a0 < 0) return ""; const b0 = to ? s.indexOf(to, a0 + 1) : s.length; return s.slice(a0, b0 < 0 ? s.length : b0); };
  return {hero, chant:cut(rest, "  <h2>Chant practice</h2>", "  <h2>Keep going</h2>"), keep:cut(rest, "  <h2>Keep going</h2>", "  <h2>Coming feasts</h2>"), coming:cut(rest, "  <h2>Coming feasts</h2>", "  <h2>Saint to study</h2>"), saint:cut(rest, "  <h2>Saint to study</h2>", null)};
}
// Home: the video feed and nothing else
// Home is always the video feed (v2). The daily plan moved to Learn → Today ("plan").
const homeMode = "feed";
function vToday() { return `<div id="homeRoot" class="feedroot"></div>`; }
const vPlan = () => `<div id="todayRoot">${window.TODAY ? TODAY.view() : ""}</div>`;
const tile = (t, g, name, sub) => `<button class="card" data-go="${t}"><span class="gz">${g}</span><b>${name}</b><span class="note">${sub}</span></button>`;
function vHub() {
  return `<h1>Learn</h1><div class="hubgrid">
    ${tile("plan", "ዛሬ", "Today", "Your plan: reviews, lesson, chant, feast")}
    ${tile("learn", "ግዕዝ", "Ge'ez course", "Fidel, words, grammar, review")}
    ${tile("lib", "መጻሕፍት", "Library", "Ge'ez Bible, books, prayers, saints")}
    ${tile("theo", "ነገረ", "Theology", "Topics, deep study, Church Fathers")}
    ${tile("cal", "በዓላት", "Calendar", "Feasts, fasts, saints of the day")}
    ${tile("teach", "ትምህርት", "Classes", "Your priest, class codes, lessons")}
  </div>`;
}
function vCreate() {
  const row = (attr, icon, name, sub) => `<button class="card" ${attr} style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;border:1px solid var(--line);margin:8px 0"><span style="font-size:24px;width:34px;text-align:center" aria-hidden="true">${icon}</span><span style="flex:1"><b>${name}</b><br><span class="note">${sub}</span></span><span aria-hidden="true">›</span></button>`;
  return `<h1>Create</h1>
    ${row('data-createact="video"', "▶", "Add or suggest a video", "A link from YouTube, TikTok, Instagram and others, or a video you recorded. Priests and the admin publish; others suggest.")}
    ${row('data-createact="sing"', "🎙", "Sing a chant line", "Record yourself against a recording in Known zemas and keep the take.")}
    ${row('data-createact="takes"', "💾", "My takes", "Recordings you kept. Send one to your priest.")}
    ${row('data-createact="ref"', "⏺", "Record a reference (teachers)", "Your own recording for students to practise against.")}
    ${row('data-createact="lesson"', "📝", "Assign a lesson (teachers)", "Words, a chant or a reading for your class, with a due date.")}`;
}
function vMe() {
  const row = (attr, icon, name, sub) => `<button class="card" ${attr} style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;border:1px solid var(--line);margin:8px 0"><span style="font-size:22px;width:34px;text-align:center" aria-hidden="true">${icon}</span><span style="flex:1"><b>${name}</b><br><span class="note">${sub}</span></span><span aria-hidden="true">›</span></button>`;
  return `<h1>Me</h1>
    ${window.ABOUT && ABOUT.installMode() ? row('data-install="1"', "📲", "Install the app", ABOUT.installMode() === "ios" ? "Add it to your Home Screen: opens full screen, works offline, gets notifications" : "One tap: opens full screen, works offline, gets notifications") : ""}
    ${row("data-profile=\"1\"", "👤", "Profile", "Your name, photo, posts and account")}
    ${row('data-rvopen="progress"', "📈", "My progress", (S.xp || 0) + " XP · " + (S.streak || 0) + "-day streak · words, chant lines, units")}
    ${row('data-meact="saved"', "🔖", "Saved videos", "Videos you saved from the feed")}
    ${row('data-meact="history"', "🕘", "Watch history", "Videos you have watched")}
    ${row('data-go="msg"', "💬", "Messages", "Your priest, classmates, requests")}
    ${row('data-meact="feedset"', "⚙", "Feed settings", "Order, categories, low-data mode, reset recommendations")}
    ${row('data-about=""', "ℹ", "About, privacy & help", "What is stored, who sees it, how to use the app")}
    ${window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.state().admin ? row('data-validate="1"', "📊", "Checking the app's feedback (admin)", "Priests' blind ratings compared with the app's chant estimates") : ""}`;
}

// ---------- LEARN ----------
let learnTab = "path", fSel = "ሀ";
function vLearn() {
  const seg = `<div class="seg">${[["path","Course"],["fidel","Fidel ፊደል"],["guide","Grammar guide"]].map(s => `<button data-lseg="${s[0]}" aria-pressed="${learnTab===s[0]}">${s[1]}</button>`).join("")}</div>`;
  if (learnTab === "fidel") return `<h1>Learn</h1>` + seg + vFidel();
  if (learnTab === "guide") return `<h1>Grammar guide</h1>` + seg + `<div class="card" role="note" style="border-left:4px solid var(--gold);margin:8px 0">📝 <b>Not yet reviewed by an EOTC teacher.</b> <span class="note">Written from the cited sources; a priest or scholar has not checked it yet. If something looks wrong, ask your priest.</span></div>` + D.units.filter(u => u.tip).map(u => `<div class="card"><div class="note">Unit ${D.units.indexOf(u)+1}</div><h3>${esc(u.name)} <span class="gz" style="color:var(--red)">${u.g}</span></h3>${u.tip}</div>`).join("");
  const cur = nextUnit();
  const dp = dailyParts();
  return `<h1>Learn</h1>` + (window.PLACE ? PLACE.card((S.done[D.units[0].id] || 0) >= 3) : "") + (window.STORIES ? STORIES.row() : "") + (window.CHAL ? CHAL.card() : "") + (window.LEAGUE ? LEAGUE.card() : "") + dp.keep.replace("<h2>Keep going</h2>", "") + `<p class="mute" style="margin-top:18px">${D.units.length} units · ${Object.keys(ALL).length} words and phrases. Lessons mix recognition, recall, matching and sentence building.</p>` + seg +
    D.sections.map(sec => `<div class="sect"><h2 style="margin:0">${sec.name}</h2><span class="gz">${sec.g}</span></div>` + sec.units.map(id => {
      const ui = D.units.findIndex(u => u.id === id), u = D.units[ui], n = S.done[u.id] || 0, open = unitOpen(ui);
      const offs = [0, 44, -44];
      return `<div class="unit" style="--uc:${u.color}">${sceneBox(u.art)}<div class="in"><div><span class="gz" style="font-size:20px">${u.g}</span><b>Unit ${ui+1}: ${esc(u.name)}</b><span style="opacity:.9">${n>=3?"Complete ✓":n+" / 3 lessons"} · ${u.items.length} items</span></div>${u.tip?`<button class="gbtn" data-guide="${u.id}">Guide</button>`:""}</div></div>` +
        `<div class="nodes">` + [0,1,2].map(k => `<button class="node gz ${ui===cur && k===n ? "cur" : ""}" style="background:${u.color};transform:translateX(${offs[k]}px)" data-unit="${u.id}" ${open && k <= n ? "" : "disabled"} aria-label="${esc(u.name)} lesson ${k+1}">${k < n ? "✓" : gNum(k+1)}<small>${k < n ? "done" : k === n && open ? "start" : "locked"}</small></button>`).join("") + `</div>`;
    }).join("")).join("");
}
function vFidel() {
  const head = "<tr><th></th>" + ORDERS.map((o,i) => `<th><span class="gz" style="font-size:13px">${o}</span><br>${VOW[i]}</th>`).join("") + "</tr>";
  const rows = BASES.map(b => "<tr><th>" + CONS[b] + "</th>" + [0,1,2,3,4,5,6].map(o => { const ch = String.fromCodePoint(b + o); return `<td class="${o===0?"base":""}"><button class="${ch===fSel?"sel":""}" data-f="${ch}">${ch}</button></td>`; }).join("") + "</tr>").join("");
  const p = parse(fSel), base = String.fromCodePoint(p.b);
  const nums = [1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,1000,10000].map(n => `<span style="display:inline-block;text-align:center;margin:4px 8px"><span class="gz" style="font-size:24px">${gNum(n)}</span><br><span class="note">${n}</span></span>`).join("");
  return `<p class="mute">26 consonants × 7 vowel orders. Tap any letter to watch it drawn. The 6th order (ሳድስ) is often silent at word end.</p>
  <div class="lookup"><svg class="draw" viewBox="0 0 76 76" id="drawsvg"><text x="38" y="58" text-anchor="middle">${fSel}</text></svg><div><b style="font-size:20px">${p.c + VOW[p.o]}</b><div class="mute"><span class="gz">${ORDERS[p.o]}</span> · order ${p.o+1}</div><div class="note">Letter name: <span class="gz">${D.letterNames[base] || ""}</span></div></div><button class="btn red" data-act="fdrill" style="margin-left:auto">Drill</button></div>
  <div class="scroll"><table class="fidel">${head}${rows}</table></div>
  <h2>Numerals <span class="gz">ኍልቍ</span></h2><div class="card" style="text-align:center">${nums}</div>
  <p class="note">Transliteration: Lambdin (1978). In traditional church reading ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ and ጸ/ፀ are pronounced alike; the spelling difference still matters for meaning and dictionaries.</p>`;
}

// ---------- CALENDAR ----------
let calY = 0, calM = 0;
function vCal() {
  const t = info(todayJdn());
  if (!calY) { calY = t.e.y; calM = t.e.m; }
  const len = calM === 13 ? (calY % 4 === 3 ? 6 : 5) : 30;
  const j1 = eth2jdn(calY, calM, 1), start = (j1 + 1) % 7;
  let cells = WD_EN.map(w => `<div class="wd">${w}</div>`).join("") + "<div></div>".repeat(start);
  const list = [];
  for (let d = 1; d <= len; d++) {
    const j = j1 + d - 1, x = info(j), maj = x.feasts.some(f => f.major);
    if (x.feasts.length) list.push(x);
    cells += `<button class="day ${x.feasts.length?"f":""} ${maj?"M":""} ${x.fast?"fast":""} ${j===t.j?"today":""}" data-day="${j}" aria-label="${D.monthsEn[calM-1]} ${d}"><span class="n gz">${gNum(d)}</span><span class="gd">${gStr(j)}</span><span class="dot"></span></button>`;
  }
  const dp = dailyParts();
  const zToday = `<button class="card continue" data-zematoday="1" style="grid-template-columns:52px 1fr;text-align:left"><div style="width:52px;height:52px;border-radius:16px;background:var(--gold);display:grid;place-items:center;font-size:26px;color:#fff">♫</div><div><b>Chant for today</b><div class="note">Today's misbak, the psalm verse sung at the liturgy, from the yearly cycle. Listen and sing it line by line.</div></div></button>`;
  return (calY === t.e.y && calM === t.e.m ? dp.hero + zToday + dp.coming + `<h2>This month</h2>` : "") + `<div class="calhead"><button class="navb" data-cal="-1" aria-label="Previous month">‹</button><h1><span class="gz">${D.months[calM-1]}</span> <span style="font-size:20px" class="mute">${D.monthsEn[calM-1]} ${calY}</span></h1><button class="navb" data-cal="1" aria-label="Next month">›</button></div>
  <div class="cal">${cells}</div>
  <div class="legend"><span><i style="background:var(--red)"></i>Major feast</span><span><i style="background:var(--gold)"></i>Monthly feast</span><span><i style="background:#8a7a5a"></i>Fast day</span>${calY!==t.e.y||calM!==t.e.m?`<button class="seg" style="border:0;background:none;color:var(--red);font-weight:700;cursor:pointer;padding:0;margin:0" data-cal="0">Back to today</button>`:""}</div>
  <h2>This month</h2>${list.map(x => x.feasts.map(f => `<button class="list-row" data-day="${x.j}"><span class="d">${D.monthsEn[calM-1].slice(0,3)} ${x.e.d}<br><span class="note">${gStr(x.j)}</span></span><span style="flex:1"><span class="gz">${esc(f.g)}</span><br>${esc(f.en)}</span>${f.major?`<span class="ev" style="background:var(--red);color:#fff">Major</span>`:""}</button>`).join("")).join("")}
  <p class="note" style="margin-top:12px">Monthly days without verified commemorations are left blank on purpose.</p>`;
}

// ---------- LIBRARY ----------
let libTab = "books";
function vLib() {
  const seg = `<div class="seg">${[["books","Books"],["bible","Ge'ez Bible"],["texts","Prayers"],["saints","Saints"],["watch","Watch & listen"],["history","History"]].map(s => `<button data-libseg="${s[0]}" aria-pressed="${libTab===s[0]}">${s[1]}</button>`).join("")}</div>`;
  let b = "";
  if (libTab === "books") b = window.READER ? READER.shelf("en") : "";
  if (libTab === "bible") b = window.READER ? READER.shelf("geez") : "";
  if (libTab === "texts") b = `<p class="mute">Tap a line to hide the translation and test yourself.</p>` + D.texts.map(t => `<div class="card"><div class="gz" style="font-size:24px;color:var(--red)">${esc(t.g)}</div><b>${esc(t.en)}</b><div class="note">${esc(t.src)}</div>` + t.lines.map(l => `<div class="text-line"><div class="gz">${esc(l[0])}</div><div class="tr">${esc(translit(l[0]))}</div><div class="en">${esc(l[1])}</div></div>`).join("") + `<div style="margin-top:12px"><button class="btn ghost" data-text="${t.id}">Practise this text</button></div></div>`).join("");
  if (libTab === "saints") b = `<div class="grid2">` + Object.entries(D.saints).map(([k, s]) => `<button class="mini" data-saint="${k}"><div class="ph">${ART(s.t)}</div><div class="tx"><span class="gz">${s.g}</span><b>${s.n}</b></div></button>`).join("") + `</div>`;
  if (libTab === "watch") b = `<p class="mute">Opens YouTube search results, so links keep working when individual videos are removed.</p><div class="grid2">` + D.media.map(m => `<a class="mini" style="text-decoration:none;display:block" href="https://www.youtube.com/results?search_query=${encodeURIComponent(m.q)}" target="_blank" rel="noopener"><div class="ph" style="position:relative">${ART(m.art)}<span style="position:absolute;inset:0;display:grid;place-items:center"><svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="26" fill="rgba(0,0,0,.55)"/><path d="M22 17L38 27L22 37Z" fill="#fff"/></svg></span></div><div class="tx"><b>${esc(m.t)}</b><span class="note">${esc(m.d)}</span></div></a>`).join("") + `</div>`;
  if (libTab === "history") b = `<div class="tl">${D.timeline.map(t => `<div><b>${t[0] < 1000 ? "c. " : ""}${t[0]}</b> ${evTag(t[2])}<br>${esc(t[1])}</div>`).join("")}</div>`;
  return `<h1>Library</h1><button class="btn ghost wide" data-lsopen style="margin:0 0 10px">⌕ Search all books</button>` + seg + b;
}

// ---------- THEOLOGY ----------
let theoTab = "topics";
function vTheo() {
  const seg = `<div class="seg">${[["topics","Topics"],["deep","Deep study"],["fathers","Church Fathers"],["refs","Sources"]].map(s => `<button data-seg="${s[0]}" aria-pressed="${theoTab===s[0]}">${s[1]}</button>`).join("")}</div>`;
  let body = "";
  const topic = t => `<details class="topic" id="tp-${t.id}"><summary><span class="gz">${t.g}</span>${esc(t.t)}${t.lvl === "deep" ? ` <span class="ev">Deep</span>` : ""}</summary><div class="body">${t.sum}` +
    (t.cmp.length ? `<h4>Comparison</h4><div class="scroll"><table class="cmp"><thead><tr>${t.cmp[0].map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${t.cmp.slice(1).map(r => `<tr>${r.map((c,i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>` : "") +
    (t.fathers.length ? `<h4>From the Fathers</h4>` + t.fathers.map(q => `<blockquote>${q[0]}<cite>${q[1]} <span class="ev">${q[2]}</span></cite></blockquote>`).join("") : "") +
    `<h4>Going deeper</h4>${t.deep}` +
    (t.read && t.read.length ? `<h4>Read the sources in full</h4>` + t.read.map(r => `<button class="btn ghost" data-rdopen="${r[1]}" style="display:block;width:100%;text-align:left;margin:6px 0;min-height:44px">📖 ${esc(r[0])}</button>`).join("") : "") + `</div></details>`;
  if (theoTab === "topics") body = D.theo.map(topic).join("");
  if (theoTab === "deep") body = `<p class="mute">In-depth topics with primary sources, the arguments on each side, and where the evidence is thin or disputed. Every 📖 button opens the full text in the Library.</p><h2>Reading plans</h2>` +
    (D.plans || []).map(pl => `<div class="card"><b style="font-size:17px">${esc(pl.t)}</b><p class="note" style="margin:4px 0 8px">${esc(pl.d)}</p>${pl.items.map((it, k) => `<button class="btn ghost" data-rdopen="${it[1]}" style="display:block;width:100%;text-align:left;margin:5px 0;min-height:42px">${k + 1}. ${esc(it[0])}</button>`).join("")}</div>`).join("") +
    `<h2>Deep topics</h2>` + D.theo.filter(t => t.lvl === "deep").map(topic).join("");
  if (theoTab === "fathers") body = D.fathers.map(f => `<div class="card"><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><b style="font-size:17px">${f.n}</b><span class="gz" style="color:var(--red);font-size:19px">${f.g}</span><span class="note">${f.d}</span></div><p style="margin:6px 0">${f.why}</p>${f.url ? `<a href="${f.url}" target="_blank" rel="noopener">Read: ${f.w}</a>` : (f.w ? `<span class="note">${f.w}</span>` : "")}</div>`).join("") +
    `<p class="note">Ethiopian patristic collections: <b>Haymanote Abew</b> (ሃይማኖተ አበው, 'Faith of the Fathers') and <b>Qerellos</b>. Traditional commentary: the <b>Andemta</b> (አንድምታ).</p>`;
  if (theoTab === "refs") body = `<ol class="refs">${D.refs.map(r => `<li>${r}</li>`).join("")}</ol><p class="note">Evidence labels: <span class="ev">Primary</span> council or patristic text; <span class="ev">Scholarly</span> academic consensus; <span class="ev">Tradition</span> church tradition, not independently verifiable.</p>`;
  return `<h1>Theology <span class="gz" style="color:var(--red)">ነገረ መለኮት</span></h1><div class="card" role="note" style="border-left:4px solid var(--gold);margin:8px 0">📝 <b>Not yet reviewed by an EOTC teacher.</b> <span class="note">Written from the cited sources; a priest or scholar has not checked it yet. If something looks wrong, ask your priest.</span></div><p class="mute">${D.theo.length} topics. Ethiopian Orthodox Tewahedo teaching compared with Eastern Orthodox, Catholic and Protestant positions.</p>` + seg + body;
}

// ---------- SHEET ----------
function sheet(html) { $("pane").innerHTML = html; $("sheet").hidden = false; $("pane").scrollTop = 0; }
const closeBtn = `<button class="close" data-close aria-label="Close">✕</button>`;
function openDay(j) {
  const x = info(j), fs = x.feasts;
  const f = mainFeast(x) || {g:"ዕለት", en:"No listed feast", t:"general", s:"No feast in this app's calendar for this day."};
  const th = D.themes[f.t] || D.themes.general;
  sheet(`<div class="ph">${ART(f.t)}${closeBtn}</div><div class="bd">
    <div class="note"><span class="gz">${D.weekdays[x.wd]} ${D.months[x.e.m-1]} ${gNum(x.e.d)} ${gNum(x.e.y)}</span> · ${D.monthsEn[x.e.m-1]} ${x.e.d} · ${WD_EN[x.wd]} ${gStr(j)} ${x.g.y}</div>
    ${(fs.length ? fs : [f]).map(ff => `<h1 class="gz" style="color:var(--red);margin-top:10px">${esc(ff.g)}</h1><h3>${esc(ff.en)} ${evTag(ff.ev)}</h3>${ff.s ? `<p>${esc(ff.s)}</p>` : ""}${ff.r ? `<p class="note">Scripture: ${esc(ff.r)}</p>` : ""}${ff.saint ? `<button class="btn ghost" data-saint="${ff.saint}" style="margin-bottom:12px">About ${esc(D.saints[ff.saint].n)}</button>` : ""}`).join("")}
    ${x.fast ? `<p><b>Fasting:</b> ${esc(x.fast)}</p>` : ""}
    <h4>Words for this feast</h4><div class="wl">${th.items.map(i => `<div><span class="gz">${esc(i[0])}</span><span class="note">${esc(i[1])}</span></div>`).join("")}</div>
    <button class="btn wide" data-act="feastj" data-j="${j}">Start feast lesson</button></div>`);
}
function openSaint(id) {
  const s = D.saints[id];
  sheet(`<div class="ph">${ART(s.t)}${closeBtn}</div><div class="bd"><h1 class="gz" style="color:var(--red)">${s.g}</h1><h3>${s.n} ${evTag(s.ev)}</h3><p>${s.b}</p></div>`);
}
function openGuide(id) {
  const u = D.units.find(x => x.id === id);
  sheet(`<div class="ph">${ART(u.art)}${closeBtn}</div><div class="bd"><div class="note">Guide</div><h1>${esc(u.name)} <span class="gz" style="color:var(--red)">${u.g}</span></h1>${u.tip}<h4>In this unit</h4><div class="wl">${u.items.map(i => `<div><span class="gz">${esc(i[0])}</span><span class="note">${esc(i[1])}</span></div>`).join("")}</div><button class="btn wide" data-unit="${u.id}">Start lesson</button></div>`);
}

// ---------- router ----------
let tab = "today";
const vZema = () => { let m = false; try { m = localStorage.getItem("geez-zmode") === "mezmur"; } catch(e) {} return `<h1 id="zemaHead">${m ? 'Mezmur <span class="gz" style="color:var(--gold-ink)">መዝሙር</span>' : 'Zema <span class="gz" style="color:var(--red)">ዜማ</span>'}</h1><div id="zemaRoot"></div>`; };
function msgSummary() {
  const c = window.CHAT ? CHAT.counts() : {total:0};
  if (!c.total) return "Talk with your priest and classmates; send recordings for review.";
  return [c.inbox && c.inbox + " recording" + (c.inbox > 1 ? "s" : "") + " to review", c.reviews && c.reviews + " new review" + (c.reviews > 1 ? "s" : ""), c.dm && c.dm + " direct message" + (c.dm > 1 ? "s" : ""), c.chat && c.chat + " group message" + (c.chat > 1 ? "s" : "")].filter(Boolean).join(" · ");
}
const vMsg = () => window.SOCIAL ? `<div id="socialRoot"></div>` : `<div id="chatRoot"></div>`;
const vTeach = () => `<div id="teachRoot"></div>`;
const VIEWS = {teach:vTeach, msg:vMsg, today:vToday, learn:vLearn, zema:vZema, cal:vCal, lib:vLib, theo:vTheo, plan:vPlan, hub:vHub, create:vCreate, me:vMe};
// which bottom tab lights up for each page
const NAV_OF = {today:"today", zema:"zema", create:"create", hub:"hub", plan:"hub", learn:"hub", lib:"hub", theo:"hub", cal:"hub", teach:"hub", me:"me", msg:"me"};
function render(keep) {
  stats(); const y = $("main").scrollTop;
  $("view").innerHTML = VIEWS[tab]();
  const zr = $("zemaRoot"); if (zr && window.ZEMA) ZEMA.mount(zr);
  const cr = $("chatRoot"); if (cr && window.CHAT) CHAT.mount(cr);
  const sr = $("socialRoot"); if (sr && window.SOCIAL) SOCIAL.mountMessages(sr);
  const tr = $("teachRoot"); if (tr && window.SOCIAL) SOCIAL.mountTeach(tr);
  $("main").classList.toggle("feedmode", tab === "today" && homeMode === "feed");
  if ((tab !== "today" || homeMode !== "feed") && window.HOME) HOME.stop();
  const hr = $("homeRoot"); if (hr && window.HOME) HOME.mount(hr);
  document.querySelectorAll("nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === (NAV_OF[tab] || tab)));
  $("main").scrollTop = keep ? y : 0;
}
function go(t) { tab = t; try { history.replaceState(null, "", "#" + t); } catch(e) {} render(); }

// ---------- lesson engine ----------
let L = null;
const pool = () => Object.values(ALL);
const distract = (item, n, from) => shuffle((from && from.length > n + 1 ? from : pool()).filter(x => x[0] !== item[0] && x[1] !== item[1])).slice(0, n);
const mcQ = (item, src, dir) => ({type:"mc", dir, item, opts:shuffle([item, ...distract(item, 3, src)])});
const buildQ = item => { const words = item[0].split(" "); return {type:"build", item, words, extra:shuffle(pool().filter(x => !x[0].includes(" ")).map(x => x[0]).filter(w => !words.includes(w))).slice(0, 2)}; };
const pairsQ = items => ({type:"pairs", items:items.slice(0, 4), item:items[0]});
// On-screen fidel keyboard: tap a consonant, then pick its vowel form.
function fidelKeys() {
  return `<div class="fkeys" style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;margin-top:12px">${BASES.map(b => `<button class="tile gz" data-fk="${b}" style="min-height:40px;padding:0;font-size:19px">${String.fromCodePoint(b)}</button>`).join("")}</div>
    <div id="fvow" style="min-height:52px;margin-top:8px">${vowelRow(null)}</div>
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:6px;margin-top:6px"><button class="tile" data-fx="sp" style="min-height:40px">space</button><button class="tile" data-fx="del" style="min-height:40px" aria-label="Delete">⌫</button></div>`;
}
function vowelRow(b) {
  if (b == null) return `<p class="note" style="text-align:center;margin:12px 0 0">Tap a letter, then choose its vowel form.</p>`;
  return `<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px">${[0,1,2,3,4,5,6].map(o => `<button class="tile gz" data-fv="${String.fromCodePoint(b + o)}" style="min-height:46px;padding:0;font-size:22px" aria-label="${CONS[b]}${VOW[o]}">${String.fromCodePoint(b + o)}<span class="note" style="display:block;font-size:10px;font-family:inherit">${CONS[b]}${VOW[o]}</span></button>`).join("")}</div>`;
}
function makeLesson(items, src, opts) {
  opts = opts || {}; const qs = [], singles = items.filter(i => !i[0].includes(" ") || i[0].split(" ").length < 3);
  shuffle(items).forEach((it, i) => {
    const wc = it[0].split(" ").length;
    if (wc >= 3 && wc <= 10) qs.push(buildQ(it));
    else if (opts.recall && wc <= 2 && [...it[0]].length <= 12 && (stab(it[0]) >= 3 || i % 2)) qs.push({type:"type", item:it, typed:[]});
    else qs.push(mcQ(it, src, i % 2 ? "en2ge" : "ge2en"));
  });
  if (singles.length >= 4) qs.splice(Math.min(3, qs.length), 0, pairsQ(shuffle(singles)));
  shuffle(items).slice(0, Math.min(3, items.length)).forEach(it => qs.push(it[0].split(" ").length >= 3 ? buildQ(it) : mcQ(it, src, "en2ge")));
  return {qs: qs.slice(0, opts.max || 12), i:0, ok:0, combo:0, best:0, sel:null, built:[], answered:false, onDone:opts.onDone, art:opts.art || "general"};
}
function fidelLesson() {
  const qs = [];
  for (let k = 0; k < 10; k++) {
    const b = BASES[Math.floor(Math.random()*BASES.length)], o = Math.floor(Math.random()*7), ch = String.fromCodePoint(b+o), ans = CONS[b] + VOW[o];
    const set = new Set([ans]); while (set.size < 4) { const b2 = BASES[Math.floor(Math.random()*BASES.length)], o2 = Math.random() < .5 ? o : Math.floor(Math.random()*7); set.add(CONS[b2] + VOW[o2]); }
    qs.push({type:"mc", dir:"fidel", item:[ch, ans], opts:shuffle([...set]).map(s => ["", s])});
  }
  return {qs, i:0, ok:0, combo:0, best:0, sel:null, built:[], answered:false, fidel:true, art:"apostle"};
}
function startLesson(l) {
  touchDay(); $("sheet").hidden = true; l.graded = {};
  L = l; $("lesson").hidden = false; drawQ();
}
function drawQ() {
  const q = L.qs[L.i];
  $("prog").style.width = (L.i / L.qs.length * 100) + "%"; $("combo").textContent = L.combo >= 3 ? L.combo + "×" : "";
  $("foot").className = ""; $("fmsg").textContent = ""; $("fdet").textContent = "";
  $("check").textContent = "Check"; $("check").disabled = true; L.answered = false; L.sel = null; L.built = [];
  let h = "";
  if (q.type === "mc" && q.dir === "fidel") h = `<div class="prompt-kind">What sound is this?</div><div class="big gz">${q.item[0]}</div><div class="sub"></div><div class="opts">${q.opts.map((o,i) => `<button class="opt" data-o="${i}">${esc(o[1])}</button>`).join("")}</div>`;
  else if (q.type === "mc" && q.dir === "ge2en") h = `<div class="prompt-kind">What does this mean?</div><div class="big gz">${esc(q.item[0])}</div><div class="sub">${esc(translit(q.item[0]))}</div><div class="opts">${q.opts.map((o,i) => `<button class="opt" data-o="${i}">${esc(o[1])}</button>`).join("")}</div>`;
  else if (q.type === "mc") h = `<div class="prompt-kind">Choose the Ge'ez for:</div><div class="big" style="font-size:30px;font-weight:800">${esc(q.item[1])}</div><div class="sub"></div><div class="opts">${q.opts.map((o,i) => `<button class="opt gz" data-o="${i}">${esc(o[0])}</button>`).join("")}</div>`;
  else if (q.type === "pairs") {
    q.left = shuffle(q.items.map((x,i) => i)); q.right = shuffle(q.items.map((x,i) => i)); q.matched = []; q.miss = 0; q.pick = null;
    h = `<div class="prompt-kind">Tap the matching pairs</div><div class="pairs"><div style="display:grid;gap:10px">${q.left.map(i => `<button class="pair gz" data-pl="${i}">${esc(q.items[i][0])}</button>`).join("")}</div><div style="display:grid;gap:10px">${q.right.map(i => `<button class="pair" data-pr="${i}">${esc(q.items[i][1])}</button>`).join("")}</div></div>`;
  } else if (q.type === "type") {
    h = `<div class="prompt-kind">Type it in Ge'ez</div><div style="font-size:24px;font-weight:800;margin-bottom:12px">${esc(q.item[1])}</div><div class="answer gz" id="ans" style="font-size:28px;min-height:52px;justify-content:center" aria-live="polite">${esc(q.typed.join("")) || "&nbsp;"}</div>${fidelKeys()}`;
  } else {
    q.tiles = shuffle([...q.words.map(w => ({w})), ...q.extra.map(w => ({w}))]);
    h = `<div class="prompt-kind">Build in Ge'ez:</div><div style="font-size:20px;font-weight:700;margin-bottom:14px">${esc(q.item[1])}</div><div class="answer" id="ans"></div><div class="tiles">${q.tiles.map((t,k) => `<button class="tile" data-k="${k}">${esc(t.w)}</button>`).join("")}</div>`;
  }
  $("qi").innerHTML = h;
}
function result(ok, q) {
  L.answered = true;
  if (!L.fidel && q.type !== "pairs") srsMark(q.item[0], ok);
  if (!L.fidel && q.type === "pairs") q.items.forEach(it => srsMark(it[0], true));
  if (ok) { L.ok++; L.combo++; L.best = Math.max(L.best, L.combo); $("foot").className = "ok"; $("fmsg").textContent = L.combo >= 3 ? L.combo + " in a row!" : ["Correct","ጥሩ! Good","Well done"][L.i % 3]; }
  else {
    L.combo = 0;
    $("foot").className = "bad"; $("fmsg").textContent = "Correct answer:";
    $("fdet").textContent = q.dir === "fidel" ? q.item[0] + " = " + q.item[1] : q.item[0] + " · " + translit(q.item[0]) + " · " + q.item[1];
    if (!L.fidel) L.qs.push(q.type === "mc" ? mcQ(q.item, null, q.dir) : q.type === "type" ? {type:"type", item:q.item, typed:[]} : q);
  }
  $("combo").textContent = L.combo >= 3 ? L.combo + "×" : "";
  save(); stats();
  $("check").textContent = "Continue"; $("check").disabled = false;
}
function checkQ() {
  const q = L.qs[L.i];
  if (L.answered) { if (L.dead) return finish(); L.i++; return L.i >= L.qs.length ? finish() : drawQ(); }
  let ok;
  if (q.type === "mc") ok = q.dir === "fidel" ? q.opts[L.sel][1] === q.item[1] : q.opts[L.sel][0] === q.item[0];
  else if (q.type === "type") { const f = x => window.GEEZFOLD(x).replace(/\s+/g, ""); ok = f(q.typed.join("")) === f(q.item[0]); }
  else ok = L.built.map(k => q.tiles[k].w).join(" ") === q.item[0];
  result(ok, q);
}
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("div"); c.className = "confetti";
  const cols = ["#b8102a","#0b5e40","#f2b632","#1f5fa8"];
  for (let i = 0; i < 60; i++) c.innerHTML += `<i style="left:${Math.random()*100}%;background:${cols[i%4]};animation-delay:${Math.random()*.6}s"></i>`;
  document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
}
function finish() {
  const total = L.qs.length, xp = L.ok * 2 + (L.dead ? 0 : 10), acc = Math.round(L.ok / Math.max(1, Math.min(L.i + 1, total)) * 100);
  if (!L.dead && L.onDone) L.onDone();
  award(xp); if (!L.dead) confetti();
  $("prog").style.width = "100%"; $("combo").textContent = "";
  $("qi").innerHTML = `<div class="done"><div class="ph">${ART(L.art)}</div><div class="gz" style="font-size:40px;color:var(--gold)">${L.dead ? "ጽንዕ" : "ስብሐት ለእግዚአብሔር"}</div><h1>${L.dead ? "Lesson stopped" : "Lesson complete"}</h1><div class="stats3"><div><b style="color:var(--gold)">+${xp}</b><span class="note">XP</span></div><div><b style="color:var(--green)">${Math.min(100, acc)}%</b><span class="note">accuracy</span></div><div><b style="color:var(--red)">${L.best}</b><span class="note">best combo</span></div></div><p class="mute">${L.dead ? "Hearts refill tomorrow." : "Missed words return in spaced review."}</p></div>`;
  $("foot").className = ""; $("fmsg").textContent = ""; $("fdet").textContent = "";
  $("check").textContent = "Finish"; $("check").disabled = false; L.finished = true;
}
function closeLesson() { $("lesson").hidden = true; L = null; render(true); }

function unitLesson(id) {
  const u = D.units.find(x => x.id === id), n = S.done[u.id] || 0, per = Math.ceil(u.items.length / 3), k = Math.min(n, 2);
  const fresh = n >= 3 ? shuffle(u.items).slice(0, 8) : shuffle(u.items.slice(per * k, per * (k + 1))).concat(shuffle(u.items.slice(0, per * k)).slice(0, 3));
  startLesson(makeLesson(fresh, u.items, {art:u.art, onDone: () => { S.done[u.id] = Math.min(3, (S.done[u.id] || 0) + 1); }}));
}
function feastLesson(j) { const f = mainFeast(info(j)) || {t:"general"}; const th = D.themes[f.t] || D.themes.general; startLesson(makeLesson(th.items.concat([th.phrase]), th.items, {art:f.t})); }

// ---------- events ----------
document.querySelector("nav").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.t === "today" && tab === "today" && homeMode === "feed" && window.HOME && HOME.refresh) return HOME.refresh(); go(b.dataset.t); });
function act(e) {
  const t = e.target.closest("[data-act],[data-unit],[data-f],[data-seg],[data-lseg],[data-libseg],[data-text],[data-day],[data-saint],[data-guide],[data-cal],[data-close],[data-zema],[data-zematoday],[data-gomsg],.text-line");
  if (!t) return;
  const d = t.dataset;
  if (t.classList.contains("text-line")) return t.classList.toggle("hideen");
  if ("close" in d) { $("sheet").hidden = true; return; }
  if (d.f) { fSel = d.f; return render(true); }
  if (d.seg) { theoTab = d.seg; return render(); }
  if (d.lseg) { learnTab = d.lseg; return render(); }
  if (d.libseg) { libTab = d.libseg; return render(); }
  if (d.cal !== undefined) { const k = +d.cal; if (k === 0) { calY = 0; } else { calM += k; if (calM < 1) { calM = 13; calY--; } if (calM > 13) { calM = 1; calY++; } } return render(true); }
  if (d.zema) return go("zema");
  if (d.zematoday) { if (window.ZEMA) ZEMA.open("known"); if (window.ZKNOWN) { ZKNOWN.today(); if (d.zsingtoday && ZKNOWN.autoSing) ZKNOWN.autoSing(); } return go("zema"); }
  if (d.gomsg) return go("msg");
  if (d.day) return openDay(+d.day);
  if (d.saint) return openSaint(d.saint);
  if (d.guide) return openGuide(d.guide);
  if (d.unit) return unitLesson(d.unit);
  if (d.text) { const tx = D.texts.find(x => x.id === d.text); return startLesson(makeLesson(tx.lines, tx.lines, {max:14, art:"apostle"})); }
  if (d.act === "feast") return feastLesson(todayJdn());
  if (d.act === "feastj") return feastLesson(+d.j);
  if (d.act === "review") { if (window.REVIEW) return REVIEW.open(); const due = shuffle(dueItems()).slice(0, 12); if (due.length) startLesson(makeLesson(due, null, {max:15, recall:true})); }
  if (d.act === "fdrill") startLesson(fidelLesson());
}
$("view").addEventListener("click", act);
$("pane").addEventListener("click", act);
$("sheet").addEventListener("click", e => { if (e.target.id === "sheet") $("sheet").hidden = true; });
$("qi").addEventListener("click", e => {
  if (!L || L.answered) return;
  const q = L.qs[L.i];
  const o = e.target.closest("[data-o]");
  if (o) { L.sel = +o.dataset.o; document.querySelectorAll(".opt").forEach(b => b.setAttribute("aria-pressed", b === o)); $("check").disabled = false; return; }
  const pl = e.target.closest("[data-pl],[data-pr]");
  if (pl && q.type === "pairs" && !pl.classList.contains("done")) {
    const side = pl.dataset.pl !== undefined ? "l" : "r", idx = +(pl.dataset.pl ?? pl.dataset.pr);
    if (!q.pick || q.pick.side === side) { document.querySelectorAll(`[data-p${side}]`).forEach(b => b.setAttribute("aria-pressed", "false")); q.pick = {side, idx, el:pl}; pl.setAttribute("aria-pressed", "true"); return; }
    if (q.pick.idx === idx) { [pl, q.pick.el].forEach(b => { b.classList.add("done"); b.setAttribute("aria-pressed", "false"); }); q.matched.push(idx); q.pick = null; if (q.matched.length === q.items.length) result(q.miss <= 1, q); }
    else { q.miss++; [pl, q.pick.el].forEach(b => { b.classList.add("no"); b.setAttribute("aria-pressed", "false"); setTimeout(() => b.classList.remove("no"), 350); }); q.pick = null; }
    return;
  }
  const fk = e.target.closest("[data-fk],[data-fv],[data-fx]");
  if (fk && q.type === "type") {
    if (fk.dataset.fk) { L.cons = +fk.dataset.fk; document.getElementById("fvow").innerHTML = vowelRow(L.cons); return; }
    if (fk.dataset.fv) { q.typed.push(fk.dataset.fv); L.cons = null; document.getElementById("fvow").innerHTML = vowelRow(null); }
    if (fk.dataset.fx === "sp") q.typed.push(" "); if (fk.dataset.fx === "del") q.typed.pop();
    $("ans").textContent = q.typed.join("") || "\u00a0"; $("check").disabled = !q.typed.length; return;
  }
  const tl = e.target.closest(".tile");
  if (tl) {
    const k = +tl.dataset.k;
    if (tl.parentElement.id === "ans") L.built = L.built.filter(x => x !== k); else if (!tl.disabled) L.built.push(k);
    $("ans").innerHTML = L.built.map(x => `<button class="tile" data-k="${x}">${esc(q.tiles[x].w)}</button>`).join("");
    document.querySelectorAll(".tiles .tile").forEach(b => b.disabled = L.built.includes(+b.dataset.k));
    $("check").disabled = L.built.length === 0;
  }
});
$("check").addEventListener("click", () => { if (!L) return; if (L.finished) return closeLesson(); checkQ(); });
$("quit").addEventListener("click", closeLesson);

const h0 = (location.hash || "").slice(1); if (VIEWS[h0]) tab = h0;
window.addEventListener("hashchange", () => { const x = location.hash.slice(1); if (VIEWS[x] && x !== tab) { tab = x; render(); } });
render();
$("msgBtn").addEventListener("click", () => go("msg"));
window.__geezGo = t => go(t);
window.__geezRerender = () => { if (tab === "me") render(true); };
// a picture that fails to load (no signal, removed video) is hidden rather than shown as a broken-image icon
document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG") t.style.visibility = "hidden"; }, true);
window.__geezOpenTopic = id => { const t = D.theo.find(x => x.id === id); theoTab = t && t.lvl === "deep" ? "deep" : "topics"; go("theo"); setTimeout(() => { const el = document.getElementById("tp-" + id); if (el) { el.open = true; el.scrollIntoView({block:"start"}); } }, 60); };
document.addEventListener("click", e => { if (e.target.closest("[data-goteach]")) go("teach"); });
if (window.SOCIAL) {
  SOCIAL.onBadge(n => { const b = $("msgBadge"); if (b) { b.hidden = !n; b.textContent = n > 99 ? "99+" : n; } try { document.title = (n ? "(" + n + ") " : "") + "Ge'ez Daily"; } catch(e) {} const z = document.querySelector("[data-goteach] .tcount"); if (z) { const c = SOCIAL.teachCount(); z.hidden = !c; z.textContent = c; } });
  setTimeout(() => SOCIAL.start(), 300);
} else if (window.CHAT) {
  CHAT.onBadge(c => { const b = $("msgBadge"); if (b) { b.hidden = !c.total; b.textContent = c.total > 99 ? "99+" : c.total; } const t = $("todayMsg"); if (t) { t.textContent = msgSummary(); t.style.color = c.total ? "var(--red)" : ""; t.style.fontWeight = c.total ? "700" : ""; } });
  setTimeout(() => CHAT.init(), 300);
}
window.__geezSendForReview = p => { if (window.CHAT) { CHAT.attach(p); go("msg"); } };
window.__geezLesson = items => startLesson(makeLesson(items, items, {art:"apostle"}));
window.__geez = {info, gNum, translit, jdn2eth, g2jdn, jdn2g, eth2jdn, isoDay,
  placeAt: b => { for (let i = 0; i <= b && i < D.units.length; i++) S.done[D.units[i].id] = 3; save(); stats(); go("learn"); },
  today: () => { const inf = info(todayJdn()), f = mainFeast(inf); return {inf, feast:f, theme:D.themes[(f && f.t) || "general"] || D.themes.general}; },
  stats: () => { touchDay(); return {xp:S.xp, streak:S.streak, maxStreak:Math.max(S.maxStreak || 0, S.streak), lessons:S.lessons, todayXp:S.today.xp, goal:S.goal || 50, learned:learned(), hearts:S.hearts, days:Object.assign({}, S.days || {})}; },
  words: () => Object.values(ALL), openSaint, openDay, startFeastLesson: () => feastLesson(todayJdn()),
  plan: () => { const inf = info(todayJdn()), f = mainFeast(inf), ui = nextUnit(), u = D.units[ui], e = inf.e; return {jdn:inf.j, feast:f, fast:inf.fast, due:dueItems().length, unit:u, unitNo:ui + 1, unitDone:S.done[u.id] || 0, unitTotal:3, dateEn:D.monthsEn[e.m-1] + " " + e.d + ", " + e.y + " E.C.", dateG:D.weekdays[inf.wd] + " · " + D.months[e.m-1] + " " + gNum(e.d), topics:Object.fromEntries(D.theo.map(t => [t.id, t]))}; },
  openTopic: id => window.__geezOpenTopic(id),
  dueWords: () => dueItems().length, inReview: id => !!S.srs[id], addWord: id => { if (!ALL[id] || S.srs[id]) return false; S.srs[id] = {b:0, due:Date.now()}; save(); return true; }, wordStats, setGoal: g => { S.goal = g; save(); stats(); },
  startReview: () => { const due = shuffle(dueItems()).slice(0, 12); if (due.length) startLesson(makeLesson(due, null, {max:15, recall:true})); },
  homeMode: m => go(m === "feed" ? "today" : "plan"),
  stateKey: KEY, getState: () => JSON.parse(JSON.stringify(S)),
  setState: o => { S = Object.assign(S, o); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} stats(); if (!document.getElementById("lesson") || document.getElementById("lesson").hidden) render(true); }};
document.addEventListener("click", e => { if (e.target.closest("[data-profile]") && window.PROFILE) PROFILE.open(); });
// v2 navigation: Learn hub tiles, Create and Me actions
document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-go],[data-createact],[data-meact],[data-validate]"); if (!t) return;
  const d = t.dataset;
  if (d.validate) return window.VALIDATE && VALIDATE.open();
  const z = sub => { if (window.ZEMA) ZEMA.open(sub); go("zema"); };
  if (d.go) return go(d.go);
  if (d.createact === "video") { go("today"); return window.HOME && HOME.panel("add"); }
  if (d.createact === "sing") return z("known");
  if (d.createact === "takes") return z("studio");
  if (d.createact === "ref") return z("lib");
  if (d.createact === "lesson") return go("teach");
  if (d.meact) { go("today"); return window.HOME && HOME.panel(d.meact); }
});
if (tab === "plan") render(true); // the Today plan needs window.__geez, defined just above
}
