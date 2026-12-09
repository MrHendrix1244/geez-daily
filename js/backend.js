// Backend: connects the app to Supabase and exposes the small interface the app's modules use
// (window.claude.use("db" | "user" | "assets")), plus the account screen.
(function(){
  const cfg = window.GEEZ_CONFIG || {};
  const sb = (cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase) ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}}) : null;
  const A = {sb, session:null, role:null, name:"", recovery:false};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const mapErr = e => { const m = (e && e.message) || "error"; return {code:/row-level security|permission|42501/i.test(m + (e && e.code)) ? "invalid_argument" : /fetch|network/i.test(m) ? "unavailable" : (e && e.code) || "unavailable", message:m}; };

  A.ready = (async () => {
    if (!sb) return;
    try {
      const {data} = await sb.auth.getSession(); A.session = data.session;
      if (A.session) {
        const r = await sb.from("members").select("role").eq("user_id", A.session.user.id).maybeSingle();
        A.role = r.data ? r.data.role : null;
        if (!A.role) { try { const j = await sb.rpc("join_open"); if (!j.error && (j.data === "member" || j.data === "admin")) A.role = j.data; } catch(e) {} }
        const p = await sb.from("docs").select("data").eq("col", "people").eq("id", A.session.user.id).maybeSingle();
        A.name = (p.data && p.data.data && p.data.data.name) || (A.session.user.user_metadata || {}).name || (A.session.user.email || "").split("@")[0];
      }
    } catch(e) {}
  })();
  if (sb) sb.auth.onAuthStateChange((ev, s) => {
    if (ev === "PASSWORD_RECOVERY") { A.recovery = true; setTimeout(() => openAccount(), 300); }
    // No reload here: supabase-js also reports SIGNED_IN at start-up for a stored session, which caused a reload loop.
  });

  // ---------- documents ----------
  async function rows(col, filters, lim) {
    let q = sb.from("docs").select("id,data,owner,updated_at").eq("col", col);
    filters.forEach(([f, v]) => { q = q.filter("data->>" + f, "eq", String(v)); });
    const {data, error} = await q.order("updated_at", {ascending:false}).limit(lim || 500);
    if (error) throw mapErr(error);
    return data || [];
  }
  function snap(list, order) {
    let docs = list.map(r => ({id:r.id, exists:true, data:() => r.data, metadata:{fromCache:false, hasPendingWrites:false}}));
    if (order) { const [f, dir] = order; docs.sort((a, b) => { const x = a.data()[f], y = b.data()[f]; return (x > y ? 1 : x < y ? -1 : 0) * (dir === "desc" ? -1 : 1); }); }
    return {docs, size:docs.length, empty:!docs.length, docChanges:() => [], metadata:{fromCache:false, hasPendingWrites:false}};
  }
  async function upsert(col, id, data) { const {error} = await sb.from("docs").upsert({col, id, data}, {onConflict:"col,id"}); if (error) throw mapErr(error); }
  function live(col, run) { // realtime push, plus a slow poll as a safety net
    let t = null; const kick = () => { clearTimeout(t); t = setTimeout(run, 150); };
    const ch = sb.channel("c" + uuid()).on("postgres_changes", {event:"*", schema:"public", table:"docs", filter:"col=eq." + col}, kick).subscribe();
    const poll = setInterval(run, 20000), vis = () => { if (document.visibilityState === "visible") kick(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(poll); clearTimeout(t); document.removeEventListener("visibilitychange", vis); try { sb.removeChannel(ch); } catch(e) {} };
  }
  function query(col, filters, order, lim) {
    filters = filters || [];
    return {
      path:col,
      where:(f, op, v) => query(col, filters.concat([[f, v]]), order, lim),
      orderBy:(f, dir) => query(col, filters, [f, dir || "asc"], lim),
      limit:n => query(col, filters, order, n),
      get:async () => snap(await rows(col, filters, lim), order),
      onSnapshot(next, error) {
        let alive = true;
        const run = async () => { try { const r = await rows(col, filters, lim); if (alive) next(snap(r, order)); } catch(e) { if (alive && error) error(e); } };
        run(); const stop = live(col, run);
        return () => { alive = false; stop(); };
      },
      add:async data => { const id = uuid(); await upsert(col, id, data); return docRef(col + "/" + id); },
      doc:id => docRef(col + "/" + (id || uuid()))
    };
  }
  function docRef(path) {
    const i = path.lastIndexOf("/"), col = path.slice(0, i), id = path.slice(i + 1);
    const get = async () => { const {data, error} = await sb.from("docs").select("data").eq("col", col).eq("id", id).maybeSingle(); if (error) throw mapErr(error); return {id, exists:!!data, data:() => data ? data.data : undefined, metadata:{fromCache:false, hasPendingWrites:false}}; };
    return {
      id, path, get,
      set:data => upsert(col, id, data),
      update:async data => { const cur = await get(); if (!cur.exists) throw {code:"invalid_argument", message:"document does not exist"}; await upsert(col, id, Object.assign({}, cur.data(), data)); },
      delete:async () => { const {error} = await sb.from("docs").delete().eq("col", col).eq("id", id); if (error) throw mapErr(error); },
      onSnapshot(next, error) { let alive = true; const run = async () => { try { const s = await get(); if (alive) next(s); } catch(e) { if (alive && error) error(e); } }; run(); const stop = live(col, run); return () => { alive = false; stop(); }; },
      collection:sub => query(path + "/" + sub)
    };
  }
  const db = {collection:p => query(p), doc:p => docRef(p)};

  // ---------- people ----------
  const user = {
    id:async () => A.session.user.id,
    name:async () => A.name,
    email:async () => A.session.user.email,
    me:async () => ({id:A.session.user.id, name:A.name, avatarUrl:"", email:A.session.user.email, guest:false}),
    isOwner:async () => A.role === "admin",
    canEdit:async () => A.role === "admin",
    can:async () => null,
    search:async () => [],
    profiles:async ids => {
      const list = [...new Set([].concat(ids))], out = {};
      list.forEach(i => out[i] = {id:i, name:"", avatarUrl:"", email:null, guest:false, roles:null});
      try { const {data} = await sb.from("docs").select("id,data").eq("col", "people").in("id", list); (data || []).forEach(r => { out[r.id].name = (r.data && r.data.name) || ""; }); } catch(e) {}
      return out;
    }
  };

  // ---------- recordings: private storage bucket ----------
  const EXT = {"audio/mpeg":"mp3","audio/mp3":"mp3","audio/wav":"wav","audio/x-wav":"wav","audio/webm":"webm","audio/ogg":"ogg","audio/aac":"aac","image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/heic":"heic","video/quicktime":"mov","video/webm":"webm","video/mp4v":"mp4","audio/mp4":"m4a","audio/x-m4a":"m4a","audio/m4a":"m4a","video/mp4":"m4a","audio/aac":"aac","audio/mpeg":"mp3","audio/mp3":"mp3","audio/wav":"wav","audio/x-wav":"wav","audio/wave":"wav","audio/webm":"webm","audio/ogg":"ogg"};
  const assets = {
    any:true,
    async upload(blob, opts) {
      const type = (blob.type || (opts && opts.type) || "audio/mp4").split(";")[0], path = A.session.user.id + "/" + uuid() + "." + (EXT[type] || "m4a");
      const {error} = await sb.storage.from("audio").upload(path, blob, {contentType:type, upsert:false});
      if (error) throw {code:"upload_failed", message:error.message};
      return {id:path, url:"sb:" + path, sizeBytes:blob.size, contentType:type};
    },
    async uploadMedia(blob, opts) { // photos and videos: private "media" bucket
      const type = (blob.type || (opts && opts.type) || "application/octet-stream").split(";")[0];
      const ext = /^video\/mp4/.test(type) ? "mp4" : (EXT[type] || (type.split("/")[1] || "bin").slice(0, 5));
      const path = A.session.user.id + "/" + uuid() + "." + ext;
      const {error} = await sb.storage.from("media").upload(path, blob, {contentType:type, upsert:false});
      if (error) throw {code:"upload_failed", message:/exceed|too large|size/i.test(error.message) ? "The file is larger than 50 MB. Record a shorter clip." : error.message};
      return {id:path, url:"sbm:" + path, sizeBytes:blob.size, contentType:type};
    },
    async uploadPrivate(blob, opts) { // voice messages, photos, lessons, attempts, feedback: readable only by the people allowed (database rules)
      const type = (blob.type || (opts && opts.type) || "application/octet-stream").split(";")[0];
      const ext = (opts && opts.ext) || EXT[type] || (type.split("/")[1] || "bin").replace(/[^a-z0-9]/g, "").slice(0, 5);
      const path = A.session.user.id + "/" + uuid() + "." + ext;
      const {error} = await sb.storage.from("private").upload(path, blob, {contentType:type, upsert:false});
      if (error) throw {code:"upload_failed", message:/bucket/i.test(error.message) ? "Private storage is missing: run update-5 in Supabase." : error.message};
      return {url:"sbp:" + path};
    },
    async removeMedia(url) { const p = String(url || "").replace(/^sbm:/, ""); const {error} = await sb.storage.from("media").remove([p]); return {deleted:!error}; },
    async delete(id) { const {error} = await sb.storage.from("audio").remove([String(id).replace(/^sb:/, "")]); return {deleted:!error}; },
    async list() { return {assets:[], usage:{files:0, bytes:0, maxFiles:0, maxBytes:0}}; }
  };
  const signed = {};
  const bucketOf = u => u.startsWith("sbm:") ? ["media", 4] : u.startsWith("sbp:") ? ["private", 4] : ["audio", 3];
  window.__mediaUrlNow = u => { u = String(u || ""); const [bucket, cut] = bucketOf(u), k = u.slice(cut), c = signed[bucket + "/" + k]; return c && c.until > Date.now() ? c.url : ""; };
  window.__mediaUrl = async u => {
    u = String(u || ""); if (!sb || !/^sb[mp]?:/.test(u)) return u;
    const [bucket, cut] = bucketOf(u), k = u.slice(cut), key = bucket + "/" + k, c = signed[key]; if (c && c.until > Date.now()) return c.url;
    const {data, error} = await sb.storage.from(bucket).createSignedUrl(k, 3600); if (error) throw new Error(error.message);
    signed[key] = {url:data.signedUrl, until:Date.now() + 50 * 60000}; return data.signedUrl;
  };

  // ---------- capability gate used by the app's modules ----------
  window.claude = {use:async name => {
    await A.ready;
    if (!sb || !A.session || !A.role) return null;
    return name === "db" ? db : name === "user" ? user : name === "assets" ? assets : null;
  }};

  // ---------- account screen ----------
  const S = {tab:"in", msg:"", busy:false, email:"", name:""};
  function shell(inner) {
    let el = document.getElementById("acct");
    if (!el) { el = document.createElement("div"); el.id = "acct"; el.style.cssText = "position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.45);display:grid;align-items:end"; document.body.appendChild(el);
      el.addEventListener("click", onClick); el.addEventListener("submit", e => e.preventDefault()); }
    el.innerHTML = `<div style="background:var(--bg);border-radius:24px 24px 0 0;max-height:92%;overflow-y:auto;width:100%;max-width:560px;margin:0 auto;padding:20px max(18px,env(safe-area-inset-left,0px)) calc(env(safe-area-inset-bottom,0px) + 24px)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h2 style="margin:0">Account</h2><button data-a="close" aria-label="Close" style="width:40px;height:40px;border-radius:50%;border:0;background:var(--card);color:var(--ink);font-size:18px;cursor:pointer">✕</button></div>${S.msg ? `<div class="card" style="background:${/^✓/.test(S.msg) ? "var(--ok)" : "var(--bad)"};padding:12px">${esc(S.msg)}</div>` : ""}${inner}</div>`;
  }
  const IN = "width:100%;font-size:16px;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px";
  const field = (id, label, type, val, ac) => `<label style="display:block;margin-bottom:10px">${label}<input id="${id}" type="${type}" value="${esc(val || "")}" autocomplete="${ac || "off"}" style="${IN}"></label>`;
  function render() {
    if (!sb) return shell(`<p>Sharing features (messages, reviews, the chant library) are not switched on yet. The app owner needs to add the Supabase settings to <code>config.js</code>.</p><p class="mute">Lessons, the calendar, the library, theology and the pitch lab work without an account.</p>`);
    if (A.recovery) return shell(`<p>Choose a new password.</p>${field("a_pw", "New password (at least 8 characters)", "password", "", "new-password")}<button class="btn wide" data-a="setpw">Save new password</button>`);
    if (!A.session) {
      const up = S.tab === "up";
      return shell(`<div class="seg"><button data-a="tab-in" aria-pressed="${!up}">Sign in</button><button data-a="tab-up" aria-pressed="${up}">Create account</button></div>
        ${up ? field("a_name", "Your name", "text", S.name, "name") : ""}${field("a_email", "Email", "email", S.email, "email")}${field("a_pw", up ? "Password (at least 8 characters)" : "Password", "password", "", up ? "new-password" : "current-password")}
        <button class="btn wide" data-a="${up ? "signup" : "signin"}" ${S.busy ? "disabled" : ""}>${up ? "Create account" : "Sign in"}</button>
        ${up ? "" : `<button data-a="forgot" style="background:none;border:0;color:var(--red);font-weight:700;margin-top:14px;cursor:pointer;padding:0">Forgot password?</button>`}
        <p class="note" style="margin-top:14px">You need an account only for messages, reviews and your priest's recordings. Your email is used to sign in and is never shown to other users.</p>`);
    }
    if (!A.role) return shell(`<p>Signed in as <b>${esc(A.session.user.email)}</b>.</p><p>Enter the join code from your priest or the app owner to join your parish group.</p>${field("a_code", "Join code", "text", "", "off")}<button class="btn wide" data-a="join" ${S.busy ? "disabled" : ""}>Join group</button><button class="btn ghost wide" data-a="signout" style="margin-top:12px">Sign out</button>${delBox()}`);
    return shell(`<p>Signed in as <b>${esc(A.name)}</b> <span class="note">(${esc(A.session.user.email)})</span>${A.role === "admin" ? ` <span class="ev">Admin</span>` : ""}</p>
      <button class="btn ghost wide" data-a="signout">Sign out</button>
      ${A.role !== "admin" ? `<details style="margin-top:20px"><summary style="cursor:pointer;font-weight:700">Have an admin code?</summary><p class="note">The app owner's code gives admin rights: approve videos and channels, remove any post.</p>${field("a_code", "Admin code", "text", "", "off")}<button class="btn wide" data-a="join" ${S.busy ? "disabled" : ""}>Become admin</button></details>` : ""}
      ${delBox()}`);
  }
  const delBox = () => `<details style="margin-top:20px"${S.delOpen ? " open" : ""}><summary style="cursor:pointer;color:var(--red);font-weight:700">Delete my account</summary>
    <p class="note">This permanently deletes your account and everything linked to it on the server: your profile, messages, posts, comments, recordings, photos, lessons, classes, test tries and reviews. Words and chants you wrote for others stay, without your name. It also clears this app's data on this phone. It cannot be undone.</p>
    <p class="note">Messages you sent are removed for the people you sent them to as well.</p>${field("a_del", "Type DELETE to confirm", "text", "", "off")}<button class="btn red wide" data-a="delete" ${S.busy ? "disabled" : ""}>Delete my account permanently</button>${S.delStep ? `<p class="note" role="status">${esc(S.delStep)}</p>` : ""}</details>`;
  // remove every file in the user's own folder of each bucket (Supabase does not allow deleting storage files from SQL)
  async function removeMyFiles(uid) {
    let left = 0;
    for (const b of ["audio", "media", "private"]) {
      for (let round = 0; round < 20; round++) {
        const {data, error} = await sb.storage.from(b).list(uid, {limit:100});
        if (error || !data || !data.length) { if (error) left++; break; }
        const names = data.filter(f => f.name && f.id !== null).map(f => uid + "/" + f.name); if (!names.length) break;
        const r = await sb.storage.from(b).remove(names); if (r.error) { left++; break; }
      }
    }
    return left;
  }
  // clear this app's data on the phone: settings, progress, takes, saved lessons, cached chant recordings
  async function clearLocal() {
    try { Object.keys(localStorage).filter(k => /^geez/i.test(k)).forEach(k => localStorage.removeItem(k)); } catch(err) {}
    for (const n of ["geez-studio", "geez-offline", "geez-zema"]) await new Promise(ok => { try { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = () => ok(); } catch(err) { ok(); } });
  }
  const val = id => ((document.getElementById(id) || {}).value || "").trim();
  async function onClick(e) {
    if (e.target.id === "acct") return close();
    const t = e.target.closest("[data-a]"); if (!t) return;
    const a = t.dataset.a; S.msg = "";
    if (a === "close") return close();
    if (a === "tab-in" || a === "tab-up") { S.email = val("a_email") || S.email; S.tab = a.slice(4); return render(); }
    const F = {name:val("a_name"), email:val("a_email"), pw:val("a_pw"), code:val("a_code"), del:val("a_del")}; // read the form before it is redrawn
    const run = async fn => { S.busy = true; render(); try { await fn(); } catch(err) { S.msg = (err && err.message) || "Something went wrong."; } S.busy = false; render(); };
    if (a === "signin") return run(async () => { S.email = F.email; const {error} = await sb.auth.signInWithPassword({email:S.email, password:F.pw}); if (error) throw new Error(/confirm/i.test(error.message) ? "Please confirm your email first: open the link we sent you, then sign in here." : "Wrong email or password."); location.reload(); });
    if (a === "signup") return run(async () => {
      S.name = F.name; S.email = F.email; const pw = F.pw;
      if (!S.name) throw new Error("Enter your name."); if (pw.length < 8) throw new Error("Use at least 8 characters for the password.");
      const {data, error} = await sb.auth.signUp({email:S.email, password:pw, options:{data:{name:S.name}, emailRedirectTo:location.origin + location.pathname}});
      if (error) throw new Error(error.message);
      if (data.session) location.reload(); else { S.tab = "in"; S.msg = "✓ Account created. Open the confirmation email we sent to " + S.email + ", then come back and sign in."; }
    });
    if (a === "forgot") return run(async () => { S.email = F.email; if (!S.email) throw new Error("Enter your email above first."); const {error} = await sb.auth.resetPasswordForEmail(S.email, {redirectTo:location.origin + location.pathname}); if (error) throw new Error(error.message); S.msg = "✓ We sent a password reset link to " + S.email + "."; });
    if (a === "setpw") return run(async () => { const pw = F.pw; if (pw.length < 8) throw new Error("Use at least 8 characters."); const {error} = await sb.auth.updateUser({password:pw}); if (error) throw new Error(error.message); A.recovery = false; S.msg = "✓ Password changed."; setTimeout(() => location.reload(), 1200); });
    if (a === "join") return run(async () => { const {data, error} = await sb.rpc("join_group", {code:F.code}); if (error) throw new Error(error.message); if (data === "wrong_code") throw new Error(A.role ? "That admin code is not right. Check the app_config table in Supabase." : "That join code is not right. Check it with your priest."); location.reload(); });
    if (a === "signout") return run(async () => { if (window.PUSH) await PUSH.drop(); await sb.auth.signOut(); location.reload(); });
    if (a === "delete") { S.delOpen = true; return run(async () => {
      if (F.del !== "DELETE") throw new Error("Type DELETE in capitals to confirm.");
      const uid = A.session.user.id;
      S.delStep = "Removing your files…"; render(); const left = await removeMyFiles(uid);
      S.delStep = "Deleting your account…"; render();
      const {error} = await sb.rpc("delete_my_account"); if (error) { S.delStep = ""; throw new Error("Your files were removed, but your account was not deleted (" + error.message + "). Try again, or ask the app owner."); }
      if (window.PUSH) try { await PUSH.drop(); } catch(err) {}
      try { await sb.auth.signOut(); } catch(err) {}
      await clearLocal();
      try { sessionStorage.setItem("geez-deleted", left ? "files" : "1"); } catch(err) {}
      location.reload();
    }); }
  }
  function openAccount() { render(); }
  function close() { const el = document.getElementById("acct"); if (el) el.remove(); }
  document.addEventListener("click", e => { if (e.target.closest("[data-account]")) { e.preventDefault(); openAccount(); } });
  // after a deletion the page reloads; say plainly what happened
  try { const d = sessionStorage.getItem("geez-deleted"); if (d) { sessionStorage.removeItem("geez-deleted"); Promise.resolve(A.ready).then(() => { S.msg = d === "files" ? "✓ Your account and data were deleted. Some files could not be removed from here; the app owner will remove them." : "✓ Your account, your files and this app's data on this phone were deleted."; render(); }); } } catch(err) {}
  window.GEEZ_SB = sb; window.GEEZ_ASSETS = assets;
  window.GEEZ_ACCOUNT = {sb, open:openAccount, state:() => ({configured:!!sb, signedIn:!!A.session, member:!!A.role, admin:A.role === "admin", name:A.name, uid:A.session ? A.session.user.id : ""}), ready:A.ready};
})();
