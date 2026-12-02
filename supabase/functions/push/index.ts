// Supabase Edge Function "push": sends phone notifications for calls and messages, even when the app is closed.
// Uses standard Web Push (RFC 8030/8291/8292) with no outside libraries.
// No secrets to set: the first time it runs it makes its own signing keys and keeps them in the
// push_config table, which only this function (service role) can read. Needs update-9-push.sql.
//
//   {action:"key"}             -> {key}  public key phones subscribe with
//   {action:"call", id}        -> rings the other members of the call's conversation
//   {action:"msg",  id}        -> tells the other members of the message's conversation
//   {action:"remind"} + header x-cron  -> daily practice reminders (called every 15 min by pg_cron, update-10).
//      For this one call the gateway's JWT check must be off: Edge Functions → push → Details →
//      "Verify JWT" / "Enforce JWT verification" off. Every other action still checks the signed-in user here.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = new TextEncoder();

export const b64u = (b: Uint8Array) => {
  let s = ""; for (const c of b) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = (s: string) => {
  const t = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(t, (c) => c.charCodeAt(0));
};
const cat = (...a: Uint8Array[]) => {
  const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0;
  for (const x of a) { o.set(x, i); i += x.length; } return o;
};
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
}

// New signing key pair: public key as the raw 65-byte point (what browsers want), private as JWK.
export async function makeKeys() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return {
    pub: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey))),
    priv: await crypto.subtle.exportKey("jwk", kp.privateKey),
  };
}

// RFC 8291: encrypt the message for one browser subscription (aes128gcm, single record).
export async function encrypt(payload: Uint8Array, p256dh: string, auth: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPub = unb64u(p256dh), authSecret = unb64u(auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, cat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(payload, new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  return cat(head, asPub, ct);
}

// RFC 8292: short signed token that proves the message comes from this app's server.
export async function vapid(endpoint: string, pub: string, priv: JsonWebKey) {
  const key = await crypto.subtle.importKey("jwk", priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (o: unknown) => b64u(enc.encode(JSON.stringify(o)));
  const body = part({ typ: "JWT", alg: "ES256" }) + "." + part({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: "https://mrhendrix1244.github.io/geez-daily/",
  });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(body)));
  return `vapid t=${body}.${b64u(sig)}, k=${pub}`;
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };
async function sendOne(s: Sub, data: unknown, keys: { pub: string; priv: JsonWebKey }, ttl: number, topic?: string) {
  const body = await encrypt(enc.encode(JSON.stringify(data)), s.p256dh, s.auth);
  const headers: Record<string, string> = {
    Authorization: await vapid(s.endpoint, keys.pub, keys.priv),
    "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
    TTL: String(ttl), Urgency: "high",
  };
  if (topic) headers.Topic = topic;
  const r = await fetch(s.endpoint, { method: "POST", headers, body });
  return r.status;
}

type Db = (path: string, init?: RequestInit) => Promise<any>;
// Who should get a reminder now: chose this hour (in their own time zone), hasn't practised today, not reminded today.
export function dueForReminder(rows: { user_id: string; streak: number; last_day: string; tz_offset: number; remind_hour: number; last_reminded: string }[], now = Date.now()) {
  const out: { user_id: string; day: string; streak: number }[] = [];
  for (const r of rows) {
    const local = new Date(now - r.tz_offset * 60000), day = local.toISOString().slice(0, 10);
    const yday = new Date(now - r.tz_offset * 60000 - 864e5).toISOString().slice(0, 10);
    if (local.getUTCHours() !== r.remind_hour || r.last_day === day || r.last_reminded === day) continue;
    out.push({ user_id: r.user_id, day, streak: r.last_day === yday ? r.streak : 0 });
  }
  return out;
}
async function remind(db: Db, keys: () => Promise<{ pub: string; priv: JsonWebKey }>) {
  const rows = await db("progress?remind_hour=not.is.null&select=user_id,streak,last_day,tz_offset,remind_hour,last_reminded");
  const due = dueForReminder(rows);
  if (!due.length) return { due: 0, sent: 0 };
  let sent = 0; const k = await keys();
  for (let i = 0; i < due.length; i += 100) {
    const part = due.slice(i, i + 100), ids = part.map((d) => d.user_id).join(",");
    const subs = await db(`push_subs?user_id=in.(${ids})&select=id,user_id,endpoint,p256dh,auth`) as (Sub & { user_id: string })[];
    await Promise.all(subs.map(async (s) => {
      const d = part.find((x) => x.user_id === s.user_id)!;
      try {
        const st = await sendOne(s, { t: "remind", streak: d.streak }, k, 4 * 3600, "remind");
        if (st === 404 || st === 410) await db(`push_subs?id=eq.${s.id}`, { method: "DELETE" }); else if (st < 300) sent++;
      } catch (_) { /* skip this phone */ }
    }));
    for (const d of part) await db(`progress?user_id=eq.${d.user_id}`, { method: "PATCH", body: JSON.stringify({ last_reminded: d.day }) });
  }
  return { due: due.length, sent };
}

if (typeof Deno !== "undefined") Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = Deno.env.get("SUPABASE_URL") || "";
  // server key: newer projects provide SUPABASE_SECRET_KEYS ({"default":"sb_secret_..."}), older ones SUPABASE_SERVICE_ROLE_KEY
  let service = "";
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); service = k.default || Object.values(k)[0] || ""; } catch (_) { /* not set */ }
  if (!service) service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "", auth = req.headers.get("Authorization") || "";
  if (!url || !service) return json({ error: "server not configured" }, 500);
  // database access as the server (bypasses row security; every check below is done by hand)
  const H: Record<string, string> = { apikey: service, "Content-Type": "application/json" };
  if (service.startsWith("eyJ")) H.Authorization = "Bearer " + service;
  const db = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(url + "/rest/v1/" + path, { ...init, headers: { ...H, ...(init.headers || {}) } });
    if (!r.ok) throw new Error(path.split("?")[0] + " " + r.status + " " + (await r.text()).slice(0, 200));
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const keys = async () => {
    let row = (await db("push_config?id=eq.1&select=pub,priv"))[0];
    if (!row) {
      const k = await makeKeys();
      await db("push_config", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ id: 1, ...k }) });
      row = (await db("push_config?id=eq.1&select=pub,priv"))[0];  // another request may have won the race: use whichever was saved
    }
    return row as { pub: string; priv: JsonWebKey };
  };

  let p: { action?: string; id?: string } = {};
  try { p = await req.json(); } catch (_) { /* empty body */ }
  if (p.action === "remind") {
    try {
      const sec = ((await db("push_cron?id=eq.1&select=secret"))[0] || {}).secret;
      if (!sec || req.headers.get("x-cron") !== sec) return json({ error: "not allowed" }, 403);
      return json(await remind(db, keys));
    } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
  }
  if (!/^Bearer .+/.test(auth)) return json({ error: "sign in first" }, 401);
  const who = await fetch(url + "/auth/v1/user", { headers: { Authorization: auth, apikey } });
  if (!who.ok) return json({ error: "sign in first" }, 401);
  const uid = (await who.json()).id as string;

  try {
    if (p.action === "key") return json({ key: (await keys()).pub });
    if ((p.action !== "call" && p.action !== "msg") || !/^[0-9a-f-]{36}$/.test(p.id || "")) return json({ error: "bad request" }, 400);
    const fresh = (t: string) => Date.now() - new Date(t).getTime() < 90_000;
    let conv = "", data: Record<string, unknown>, ttl = 60, topic: string | undefined;
    if (p.action === "call") {
      const c = (await db(`calls?id=eq.${p.id}&select=conversation_id,caller_id,kind,status,created_at`))[0];
      if (!c || c.caller_id !== uid || c.status !== "ringing" || !fresh(c.created_at)) return json({ sent: 0, why: "not a new call of yours" });
      conv = c.conversation_id; data = { t: "call", id: p.id, conv, kind: c.kind }; ttl = 45; topic = "call";
    } else {
      const m = (await db(`messages?id=eq.${p.id}&select=conversation_id,sender_id,kind,body,created_at`))[0];
      if (!m || m.sender_id !== uid || m.kind === "call" || !fresh(m.created_at)) return json({ sent: 0, why: "not a new message of yours" });
      conv = m.conversation_id;
      const text = m.kind === "voice" ? "🎤 Voice message" : m.kind === "photo" ? "📷 Photo" + (m.body ? ": " + m.body : "") : m.kind === "lesson" ? "📘 New lesson: " + m.body : m.body;
      data = { t: "msg", id: p.id, conv, body: String(text).slice(0, 140) }; ttl = 24 * 3600;
    }
    const [me] = await db(`profiles?id=eq.${uid}&select=display_name`);
    const cv = (await db(`conversations?id=eq.${conv}&select=kind,class_id`))[0] || {};
    let group = "";
    if (cv.kind === "class" && cv.class_id) group = ((await db(`classes?id=eq.${cv.class_id}&select=name`))[0] || {}).name || "Class";
    data.name = (me && me.display_name) || "Someone"; if (group) data.group = group;
    let to = ((await db(`conversation_members?conversation_id=eq.${conv}&user_id=neq.${uid}&select=user_id`)) as { user_id: string }[]).map((r) => r.user_id);
    if (!to.length) return json({ sent: 0 });
    const blockedMe = ((await db(`blocks?blocked=eq.${uid}&blocker=in.(${to.join(",")})&select=blocker`)) as { blocker: string }[]).map((r) => r.blocker);
    to = to.filter((u) => !blockedMe.includes(u));
    if (!to.length) return json({ sent: 0 });
    const subs = (await db(`push_subs?user_id=in.(${to.join(",")})&select=id,endpoint,p256dh,auth`)) as Sub[];
    const k = await keys();
    let sent = 0;
    await Promise.all(subs.map(async (s) => {
      try {
        const st = await sendOne(s, data, k, ttl, topic);
        if (st === 404 || st === 410) await db(`push_subs?id=eq.${s.id}`, { method: "DELETE" });  // phone unsubscribed or app removed
        else if (st < 300) sent++;
      } catch (_) { /* one bad phone must not stop the others */ }
    }));
    return json({ sent, of: subs.length });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
