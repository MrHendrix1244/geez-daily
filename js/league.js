// Weekly league: who earned the most XP this week (resets Monday 00:00 UTC). Needs update-10. Opt-in (update-11):
// nobody is listed until they choose to join, and under-18s never appear in "Everyone".
// LEAGUE.card() on Learn; LEAGUE.open() full list with Everyone / Friends.
var LEAGUE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const sb = () => window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.sb, acct = () => window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state() : {};
  const L = {rows:{}, at:{}, scope:"all", open:false, busy:false, err:""};
  const medal = i => ["🥇", "🥈", "🥉"][i] || String(i + 1);
  function untilReset() { const n = new Date(), d = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + ((8 - (n.getUTCDay() || 7)) % 7 || 7))); const h = Math.round((d - n) / 36e5); return h > 48 ? Math.round(h / 24) + " days" : h + " h"; }
  async function load(scope, force) {
    if (!sb() || !acct().signedIn) return;
    if (!force && L.at[scope] && Date.now() - L.at[scope] < 60000) return;
    if (window.SYNC && SYNC.ready()) await SYNC.push(true); // make sure my own latest XP is in
    const {data, error} = await sb().rpc("leaderboard", {scope});
    if (error) { L.err = /leaderboard|function/i.test(error.message) ? "The league needs the database update (update-10). Ask the app admin." : error.message; return; }
    L.err = ""; L.rows[scope] = data || []; L.at[scope] = Date.now();
  }
  const avatar = r => r.avatar_url ? `<img src="${esc(r.avatar_url)}" alt="" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex:none">` : `<span style="width:36px;height:36px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,var(--gold),var(--red));color:#fff;font-weight:800">${esc((r.name || "?").slice(0, 1).toUpperCase())}</span>`;
  const line = (r, i) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;${r.me ? "background:color-mix(in srgb,var(--gold) 18%,transparent);" : ""}"><b style="width:28px;text-align:center;font-size:${i < 3 ? 20 : 15}px">${medal(i)}</b>${avatar(r)}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(r.me ? "You" : r.name)}</b>${r.streak ? ` <span class="note">✦ ${r.streak}</span>` : ""}</span><b style="color:var(--gold)">${r.week_xp} XP</b></div>`;
  function card() {
    const a = acct();
    if (!a.signedIn) return `<div class="card" style="display:flex;gap:12px;align-items:center"><span style="font-size:30px">🏆</span><div style="flex:1"><b>Weekly league</b><p class="mute" style="margin:2px 0 0">Sign in to compete with others each week and keep your progress on all your devices.</p></div><button class="btn" onclick="GEEZ_ACCOUNT.open()" style="min-height:40px">Sign in</button></div>`;
    if (window.SYNC && SYNC.ready() && !SYNC.prefs().listed) return `<div class="card" id="lgCard" style="display:flex;gap:12px;align-items:center"><span style="font-size:30px">🏆</span><div style="flex:1"><b>Weekly league</b><p class="mute" style="margin:2px 0 0">Optional. Compare weekly XP with others. Only your name, photo, weekly XP and streak are shown.</p></div><button class="btn ghost" data-lgjoin="1" style="min-height:40px">Join</button></div>`;
    const rows = L.rows.all;
    if (!rows && !L.err) { load("all").then(() => { const el = document.getElementById("lgCard"); if (el) el.outerHTML = card(); }); }
    const me = rows ? rows.findIndex(r => r.me) : -1, top = rows ? rows.slice(0, 3) : [];
    const body = L.err ? `<p class="mute" style="margin:6px 0 0">${esc(L.err)}</p>` : !rows ? `<p class="mute" style="margin:6px 0 0">Loading…</p>`
      : top.map(line).join("") + (me >= 3 ? `<div class="note" style="text-align:center">⋯</div>` + line(rows[me], me) : "") + (rows.length <= 1 ? `<p class="mute" style="margin:6px 0 0">No one else has XP yet this week. Invite a friend and race them.</p>` : "");
    return `<div class="card" id="lgCard" data-lgopen="1" style="cursor:pointer"><div style="display:flex;align-items:baseline;gap:8px"><b style="flex:1">🏆 This week's league</b><span class="note">resets in ${untilReset()}</span></div><div style="margin-top:6px">${body}</div><div class="note" style="text-align:right;margin-top:4px">See all ›</div></div>`;
  }
  function sheet() {
    const rows = L.rows[L.scope], P = window.SYNC ? SYNC.prefs() : {listed:false};
    return `<div style="display:flex;align-items:center;gap:8px"><h2 style="margin:0;flex:1">🏆 Weekly league</h2><button class="x" data-lgclose="1" aria-label="Close" style="border:0;background:var(--card);border-radius:50%;width:36px;height:36px;font-size:18px;cursor:pointer;color:var(--ink)">✕</button></div>
      <p class="mute" style="margin:4px 0 10px">XP earned since Monday. Resets in ${untilReset()}.</p>
      <div class="seg" style="margin-bottom:10px"><button data-lgscope="all" aria-pressed="${L.scope === "all"}">Everyone</button><button data-lgscope="friends" aria-pressed="${L.scope === "friends"}">Friends</button></div>
      <div style="display:grid;gap:2px;max-height:52vh;overflow:auto">${L.err ? `<p class="mute">${esc(L.err)}</p>` : !rows ? `<p class="mute">Loading…</p>` : rows.map(line).join("") || `<p class="mute">No one yet.</p>`}</div>
      ${L.scope === "friends" ? `<p class="note">Friends are people you share a chat or class with.</p>` : ""}
      <label style="display:flex;gap:10px;align-items:center;margin-top:12px"><input type="checkbox" data-lglisted="1" ${P.listed === true ? "checked" : ""} style="width:20px;height:20px"> Show me in the league</label>
      <p class="note" style="margin:4px 0 0">Others see only your name, photo, weekly XP and streak.</p>`;
  }
  function draw() { const p = document.getElementById("lgSheet"); if (p) p.querySelector(".pane").innerHTML = sheet(); }
  async function open() {
    if (!acct().signedIn) { if (window.GEEZ_ACCOUNT) GEEZ_ACCOUNT.open(); return; }
    let el = document.getElementById("lgSheet");
    if (!el) { el = document.createElement("div"); el.id = "lgSheet"; el.style.cssText = "position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center"; el.innerHTML = `<div class="pane" style="background:var(--bg);color:var(--ink);width:100%;max-width:560px;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))"></div>`; document.body.appendChild(el); el.addEventListener("click", e => { if (e.target === el) close(); }); }
    draw(); await load(L.scope, true); draw();
  }
  function close() { const el = document.getElementById("lgSheet"); if (el) el.remove(); }
  document.addEventListener("click", async e => {
    const t = e.target.closest && e.target.closest("[data-lgopen],[data-lgclose],[data-lgscope],[data-lgjoin]"); if (!t) return;
    if (t.dataset.lgjoin) { if (!(await SYNC.setPref({listed:true}))) return; L.at = {}; await load("all", true); const c = document.getElementById("lgCard"); if (c) c.outerHTML = card(); return; }
    if (t.dataset.lgopen) return open();
    if (t.dataset.lgclose) return close();
    if (t.dataset.lgscope) { L.scope = t.dataset.lgscope; draw(); await load(L.scope); draw(); }
  });
  document.addEventListener("change", async e => {
    const t = e.target; if (!t.dataset || !t.dataset.lglisted) return;
    if (window.SYNC) await SYNC.setPref({listed:t.checked}); L.at = {}; await load(L.scope, true); draw();
  });
  if (window.SYNC) SYNC.onReady(() => { L.at = {}; const el = document.getElementById("lgCard"); if (el) load("all", true).then(() => { const c = document.getElementById("lgCard"); if (c) c.outerHTML = card(); }); });
  return {card, open, close, load};
})();
