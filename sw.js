// Offline support. App files: network first (so updates arrive), cache when offline.
// Fonts: cache first. Supabase (messages, recordings) is never cached here.
const VERSION = "geez-daily-v19";
const SHELL = [
  "./", "./index.html", "./config.js", "./manifest.webmanifest",
  "./vendor/supabase.js",
  "./js/backend.js", "./js/data.js", "./js/content.js", "./js/theo.js", "./js/art.js",
  "./js/words.js", "./js/zema.js", "./js/chat.js", "./vendor/qrcode.js", "./js/invite.js", "./js/social.js", "./js/calls.js", "./js/starter-videos.js", "./js/home.js", "./js/challenge.js", "./js/app.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(VERSION + "-fonts").then(async c => (await c.match(req)) || fetch(req).then(r => { c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return r;
  }).catch(async () => (await caches.match(req, {ignoreSearch:true})) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
