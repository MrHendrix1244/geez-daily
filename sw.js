// Offline support. App files: network first (so updates arrive), cache when offline.
// Fonts: cache first. Supabase (messages, recordings) is never cached here.
const VERSION = "geez-daily-v139";
const SHELL = [
  "./", "./index.html", "./config.js", "./manifest.webmanifest",
  "./vendor/supabase.js",
  "./js/backend.js", "./js/data.js", "./js/content.js", "./js/theo.js", "./js/theo-deep.js", "./js/art.js",
  "./js/words.js", "./js/zema.js", "./js/zema-known.js", "./js/zema-train.js", "./js/milikit.js", "./js/zema-tsige.js", "./js/zema-wereb.js", "./js/milikit-db.js", "./js/mezadd.js", "./js/aitrain.js", "./js/wave.js", "./js/studio.js", "./js/placement.js", "./js/offline.js", "./js/vpractice.js", "./js/coach.js", "./js/validate.js", "./js/chat.js", "./vendor/qrcode.js", "./js/invite.js", "./js/singalong.js", "./js/vmsg.js", "./js/about.js", "./js/social.js", "./js/calls.js", "./js/push.js", "./js/sync.js", "./js/league.js", "./js/starter-videos.js", "./js/feed-verses.js", "./js/feed-cards.js", "./js/feed-comments.js", "./js/sharecard.js", "./js/stories.js", "./js/geezfold.js", "./js/explore.js", "./js/profile.js", "./js/today.js", "./js/home.js", "./js/challenge.js", "./js/reader.js", "./js/libsearch.js", "./js/fsrs.js", "./js/review.js", "./js/app.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== "geez-books").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(VERSION + "-fonts").then(async c => (await c.match(req)) || fetch(req).then(r => { c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/books/") || url.pathname.includes("/data/zema/")) { // long books: keep across app updates for offline reading, refresh when online
    e.respondWith(caches.open("geez-books").then(async c => { try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; } catch(err) { return (await c.match(req)) || Response.error(); } }));
    return;
  }
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return r;
  }).catch(async () => (await caches.match(req, {ignoreSearch:true})) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});

// ---------- notifications for calls and messages (sent by the "push" Edge Function) ----------
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch(err) {}
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    const looking = wins.some(w => w.visibilityState === "visible" && w.focused);
    if (d.t === "msg" && looking) return; // the open app already shows new messages
    if (d.t === "remind") {
      if (looking) return;
      return self.registration.showNotification(d.streak > 0 ? "🔥 Keep your " + d.streak + "-day streak" : "📖 Your daily Ge'ez", {
        body: d.streak > 0 ? "One short lesson today keeps it going." : "A few minutes of Ge'ez today. Your lesson is ready.",
        icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "remind", data: {t: "remind"}});
    }
    const call = d.t === "call", who = d.name || "Someone", where = d.group ? " · " + d.group : "";
    const title = call ? (d.kind === "video" ? "🎥 " : "📞 ") + who + (d.group ? " is calling " + d.group : " is calling you") : who + where;
    await self.registration.showNotification(title, {
      body: call ? "Tap to answer" + (d.kind === "video" ? " (video call)" : "") : (d.body || "New message"),
      icon: "icons/icon-192.png", badge: "icons/icon-192.png",
      tag: call ? "call-" + d.id : "msg-" + d.conv, renotify: true, requireInteraction: call,
      vibrate: call ? [600, 300, 600, 300, 600, 300, 600, 300, 600] : [200, 100, 200],
      timestamp: Date.now(), data: {conv: d.conv, t: d.t, id: d.id}
    });
    if (call) setTimeout(() => self.registration.getNotifications({tag: "call-" + d.id}).then(ns => ns.forEach(n => n.close())), 45000);
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {}, url = new URL("./" + (d.conv ? "?conv=" + d.conv : d.t === "remind" ? "#learn" : ""), self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    const w = wins.find(x => x.url.startsWith(self.registration.scope));
    if (w) { await w.focus(); w.postMessage({push: d}); return; }
    await self.clients.openWindow(url);
  })());
});
