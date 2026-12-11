// Notifications for calls and messages when the app is closed (Web Push).
// Android/desktop: works in the browser. iPhone/iPad: only after "Add to Home Screen" (iOS 16.4+), opened from the icon.
// PUSH.card() → settings card; PUSH.sync() keeps this phone registered; PUSH.notify("call"|"msg", id) asks the server to alert the others.
var PUSH = (function(){
  const sb = () => window.SOCIAL && SOCIAL._S && SOCIAL._S.sb, uid = () => window.SOCIAL && SOCIAL.uid && SOCIAL.uid();
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let busy = false, note = "", synced = false;
  const fromB64u = s => { const t = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)); return Uint8Array.from(t, c => c.charCodeAt(0)); };
  const toB64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const sameKey = (sub, key) => { try { const k = sub.options && sub.options.applicationServerKey; return !k || toB64u(k) === key; } catch(e) { return true; } };
  function state() {
    if (!supported()) return ios && !standalone() ? "ios-home" : "unsupported";
    if (Notification.permission === "denied") return "blocked";
    try { if (localStorage.getItem("geez-push") === "on" && Notification.permission === "granted") return "on"; } catch(e) {}
    return "off";
  }
  async function serverKey() {
    const {data, error} = await sb().functions.invoke("push", {body:{action:"key"}});
    if (!error && data && data.key) return data.key;
    // say what actually went wrong: the server's own message, the HTTP status, or that the request never got there
    let st = 0, msg = ""; try { st = error && error.context && error.context.status || 0; const j = error && error.context && await error.context.clone().json(); msg = (j && j.error) || ""; } catch(e) {}
    if (st === 404 || /404|not found/i.test(String((error && error.message) || ""))) throw new Error("The notification service isn't set up yet (the push function needs deploying).");
    if (st === 401) throw new Error("Your sign-in has expired. Sign out and in again, then try once more.");
    if (st) throw new Error("The notification service answered with an error (" + st + (msg ? ": " + String(msg).slice(0, 160) : "") + "). Send a screenshot of this to the app admin.");
    throw new Error(error && error.name === "FunctionsFetchError" ? "Could not reach the notification service: no connection, or something on this device blocked it." : "Could not reach the notification service." + (error && error.message ? " (" + String(error.message).slice(0, 120) + ")" : ""));
    return data.key;
  }
  async function register() {
    const key = await serverKey(), reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub, key)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:fromB64u(key)});
    const j = sub.toJSON(), {error} = await sb().rpc("save_push_sub", {ep:j.endpoint, k:j.keys.p256dh, a:j.keys.auth});
    if (error) throw new Error(/save_push_sub|function/i.test(error.message) ? "Notifications need the database update (update-9). Ask the app admin." : error.message);
    try { localStorage.setItem("geez-push", "on"); } catch(e) {}
  }
  async function enable() {
    if (busy) return; if (!sb() || !uid()) { note = "Sign in first."; return redraw(); }
    busy = true; note = ""; redraw();
    try {
      const p = await Notification.requestPermission();
      if (p !== "granted") note = p === "denied" ? "Notifications are blocked for this site. Allow them in your browser's site settings, then try again." : "Not turned on.";
      else { await register(); note = "✓ On. You'll get calls and messages on this device even when the app is closed."; if (window.SYNC && SYNC.ready() && SYNC.prefs().remind_hour == null) await SYNC.setPref({remind_hour:19}); }
    } catch(e) { note = (e && e.message) || "Could not turn on notifications."; }
    busy = false; redraw();
  }
  async function disable() {
    busy = true; redraw();
    try {
      const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub) { if (sb()) await sb().from("push_subs").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); }
    } catch(e) {}
    try { localStorage.removeItem("geez-push"); } catch(e) {}
    busy = false; note = "Turned off on this device."; redraw();
  }
  // On every start while signed in: if this device was turned on, make sure the server still has its current address
  // (browsers change it now and then, and a different person may have signed in on this phone).
  async function sync() {
    if (synced || state() !== "on" || !sb() || !uid()) return; synced = true;
    try { await register(); } catch(e) { synced = false; }
  }
  // Before signing out: stop sending this person's notifications to this device.
  async function drop() {
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub && sb()) await sb().from("push_subs").delete().eq("endpoint", sub.endpoint); } catch(e) {}
  }
  function notify(action, id) {
    if (!sb() || !id) return;
    sb().functions.invoke("push", {body:{action, id}}).catch(() => {});
  }
  // ---------- settings card ----------
  const host = () => document.querySelectorAll("[data-pushcard]");
  function redraw() { host().forEach(el => { el.innerHTML = inner(); }); }
  function inner() {
    const s = state(), btn = (a, t, cls) => `<button class="btn ${cls || ""}" data-push="${a}" ${busy ? "disabled" : ""} style="min-height:40px;margin-top:8px">${busy ? "…" : t}</button>`;
    let body = "";
    if (s === "on") body = `<p class="mute" style="margin:4px 0 0">On for this device. Calls and messages arrive even when the app is closed.</p>${remindRow()}${btn("test", "Send a test", "ghost")} ${btn("off", "Turn off", "ghost")}`;
    else if (s === "ios-home") body = `<p class="mute" style="margin:4px 0 0">On iPhone, first add the app to your Home Screen: tap <b>Share</b> → <b>Add to Home Screen</b>, then open it from the new icon and come back here.</p>`;
    else if (s === "unsupported") body = `<p class="mute" style="margin:4px 0 0">This browser can't show notifications when the app is closed. Try Chrome on Android, or Safari on iPhone after adding the app to the Home Screen.</p>`;
    else if (s === "blocked") body = `<p class="mute" style="margin:4px 0 0">Notifications are blocked for this site. Allow them in your browser's site settings (the icon left of the address), then reload.</p>`;
    else body = `<p class="mute" style="margin:4px 0 0">Get a notification when someone calls or messages you, even when the app is closed.</p>${btn("on", "Turn on notifications", "red")}`;
    return `<div style="display:flex;gap:10px;align-items:flex-start"><span style="font-size:24px">🔔</span><div style="flex:1"><b>Call & message alerts</b>${body}${note ? `<p class="note" style="margin:8px 0 0">${note}</p>` : ""}</div></div>`;
  }
  function remindRow() {
    if (!window.SYNC || !SYNC.ready()) return "";
    const h = SYNC.prefs().remind_hour, opt = (v, t) => `<option value="${v}" ${String(h == null ? "" : h) === String(v) ? "selected" : ""}>${t}</option>`;
    const hrs = [6, 7, 8, 12, 17, 18, 19, 20, 21, 22].map(x => opt(x, (x % 12 || 12) + (x < 12 ? " am" : " pm"))).join("");
    return `<label style="display:flex;align-items:center;gap:8px;margin-top:10px">🔥 Daily reminder <select data-pushremind="1" style="font-size:15px;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${opt("", "Off")}${hrs}</select></label><p class="note" style="margin:2px 0 0">Only if you haven't practised yet that day.</p>`;
  }
  document.addEventListener("change", async e => {
    const t = e.target; if (!t.dataset || !t.dataset.pushremind) return;
    const v = t.value === "" ? null : +t.value, ok = window.SYNC && await SYNC.setPref({remind_hour:v});
    note = ok ? (v == null ? "Daily reminder off." : "✓ Daily reminder at " + t.selectedOptions[0].textContent + ".") : "Could not save. Reminders need the database update (update-10)."; redraw();
  });
  function card(opts) {
    const s = state(); if (opts && opts.onlyIfOff && (s === "on" || s === "unsupported")) return "";
    return `<div class="card" data-pushcard="1">${inner()}</div>`;
  }
  async function test() {
    try { const reg = await navigator.serviceWorker.ready; await reg.showNotification("🔔 Ge'ez Daily", {body:"Notifications work on this device.", icon:"icons/icon-192.png", badge:"icons/icon-192.png", tag:"test"}); note = "✓ Sent. If nothing appeared, check that notifications aren't silenced for your browser in the phone's settings."; }
    catch(e) { note = "Could not show a notification: " + ((e && e.message) || e); }
    redraw();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-push]"); if (!b) return;
    e.preventDefault(); const a = b.dataset.push;
    if (a === "on") enable(); else if (a === "off") disable(); else if (a === "test") test();
  });
  // Tapped a notification while the app was already open: go to the conversation.
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { const d = e.data || {}; if (d.push) openFrom(d.push); });
  function openFrom(d) {
    if (d && d.t === "remind" && window.__geezGo) return window.__geezGo("learn");
    if (!d || !d.conv) return;
    const S = window.SOCIAL && SOCIAL._S; if (!S) return;
    S.m.conv = d.conv; S.m.view = "thread"; S.m.note = "";
    if (window.__geezGo) window.__geezGo("msg"); else SOCIAL.redraw();
  }
  // Opened from a notification (app was closed): the link carries ?conv=…
  function fromUrl() {
    const q = new URLSearchParams(location.search), conv = q.get("conv"); if (!conv || !/^[0-9a-f-]{36}$/.test(conv)) return;
    history.replaceState(null, "", location.pathname + location.hash);
    let n = 0; const t = setInterval(() => { if (window.SOCIAL && SOCIAL.ready()) { clearInterval(t); openFrom({conv}); } else if (++n > 40) clearInterval(t); }, 250);
  }
  fromUrl();
  return {state, card, enable, disable, sync, drop, notify, supported};
})();
