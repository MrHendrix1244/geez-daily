// Inviting people: a personal link (…/?invite=username), the phone's share sheet, WhatsApp/Telegram/SMS/email, and a QR code
// to scan in person (e.g. at church). Someone who opens an invite link sees who invited them and can message that person.
var INVITE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KEY = "geez-invited-by";
  // remember who invited this person, then tidy the address bar
  try {
    const q = new URLSearchParams(location.search), who = (q.get("invite") || "").toLowerCase();
    if (/^[a-z0-9_.]{3,20}$/.test(who)) { localStorage.setItem(KEY, who); q.delete("invite"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
  } catch(e) {}
  const invitedBy = () => { try { return localStorage.getItem(KEY) || ""; } catch(e) { return ""; } };
  const me = () => (window.SOCIAL && SOCIAL.me && SOCIAL.me()) || null;
  function link() { const u = me(); return location.origin + location.pathname + (u && u.username ? "?invite=" + encodeURIComponent(u.username) : ""); }
  function text() { const u = me(); return "Learn Ge'ez, zema, wereb and the faith with me on Ge'ez Daily (free). " + (u ? "Find me there: @" + u.username + "\n" : ""); }
  function qr(url) {
    try { const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({cellSize:5, margin:2, scalable:true}); } catch(e) { return ""; }
  }
  function open() {
    const url = link(), msg = text(), enc = encodeURIComponent, full = msg + url;
    const d = document.createElement("div"); d.className = "ig-menu"; d.id = "inviteSheet";
    d.innerHTML = `<div class="ig-menu-box" style="padding:18px;max-height:90vh;overflow-y:auto">
      <h2 style="margin:0 0 4px">Invite people</h2>
      <p class="mute" style="margin:0 0 12px">Send your link. When they join, they'll see you invited them and can message you straight away.</p>
      ${navigator.share ? `<button class="btn" data-inv="share" style="width:100%">Share invite…</button>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        <a class="btn ghost" style="min-height:44px" target="_blank" rel="noopener" href="https://wa.me/?text=${enc(full)}">WhatsApp</a>
        <a class="btn ghost" style="min-height:44px" target="_blank" rel="noopener" href="https://t.me/share/url?url=${enc(url)}&text=${enc(msg)}">Telegram</a>
        <a class="btn ghost" style="min-height:44px" href="sms:?&body=${enc(full)}">Text message</a>
        <a class="btn ghost" style="min-height:44px" href="mailto:?subject=${enc("Join me on Ge'ez Daily")}&body=${enc(full)}">Email</a>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px"><input readonly value="${esc(url)}" style="flex:1;min-width:0;font-size:14px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"><button class="btn ghost" data-inv="copy" style="min-height:42px">Copy</button></div>
      <h3 style="margin:16px 0 6px">Scan to join</h3>
      <p class="note" style="margin:0 0 8px">Show this to someone next to you: they point their phone camera at it.</p>
      <div style="background:#fff;padding:10px;border-radius:14px;width:min(240px,100%);margin:0 auto">${qr(url)}</div>
      <button class="btn ghost" data-inv="close" style="width:100%;margin-top:14px">Done</button></div>`;
    d.onclick = async e => {
      const b = e.target.closest("[data-inv]"); if (e.target === d || (b && b.dataset.inv === "close")) return d.remove(); if (!b) return;
      if (b.dataset.inv === "share") { try { await navigator.share({title:"Ge'ez Daily", text:msg, url}); } catch(err) {} }
      if (b.dataset.inv === "copy") { try { await navigator.clipboard.writeText(url); b.textContent = "Copied ✓"; } catch(err) { d.querySelector("input").select(); } }
    };
    document.body.appendChild(d);
  }
  // card shown in Messages to someone who joined through an invite
  function card(people, uid, hasDM) {
    const who = invitedBy(); if (!who) return "";
    try { if (localStorage.getItem(KEY + "-done")) return ""; } catch(e) {}
    const p = Object.values(people || {}).find(x => x.username === who); if (!p || p.id === uid || hasDM(p.id)) return "";
    return `<div class="card" style="display:flex;gap:12px;align-items:center;margin:6px 0 10px"><span style="font-size:28px">👋</span><span style="flex:1"><b>${esc(p.display_name)}</b> (@${esc(p.username)}) invited you.<br><span class="note">Say selam!</span></span><button class="btn" data-sinvdm="${esc(p.id)}" style="min-height:40px">Message</button></div>`;
  }
  function done() { try { localStorage.setItem(KEY + "-done", "1"); } catch(e) {} }
  return {open, link, invitedBy, card, done};
})();
