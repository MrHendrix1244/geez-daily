// Supabase Edge Function "turn": gives signed-in users short-lived Cloudflare TURN credentials for calls.
// The long-term Cloudflare key stays here on the server (Edge Functions → Secrets):
//   CF_TURN_KEY_ID     = the "Turn Token ID" from Cloudflare
//   CF_TURN_API_TOKEN  = the "API Token" from Cloudflare
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const auth = req.headers.get("Authorization") || "";
  // Only real signed-in users: ask Supabase Auth who this token belongs to.
  // The app sends its public key in the "apikey" header; works with both old and new Supabase key types.
  const url = Deno.env.get("SUPABASE_URL"), apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!url || !apikey || !/^Bearer .+/.test(auth)) return json({ error: "sign in first" }, 401);
  const who = await fetch(url + "/auth/v1/user", { headers: { Authorization: auth, apikey } });
  if (!who.ok) return json({ error: "sign in first" }, 401);
  const keyId = Deno.env.get("CF_TURN_KEY_ID"), token = Deno.env.get("CF_TURN_API_TOKEN");
  if (!keyId || !token) return json({ error: "TURN secrets not set" }, 500);
  const base = `https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/`;
  const opts = { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ ttl: 14400 }) };
  let r = await fetch(base + "generate-ice-servers", opts);
  if (r.status === 404) r = await fetch(base + "generate", opts);  // older name of the same endpoint
  if (!r.ok) return json({ error: "Cloudflare said " + r.status }, 502);
  const d = await r.json();
  const list = Array.isArray(d.iceServers) ? d.iceServers : [d.iceServers];
  // Port 53 is blocked by many browsers; drop those addresses.
  const iceServers = list.filter(Boolean).map((s: { urls: string | string[] }) => ({
    ...s, urls: ([] as string[]).concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)),
  }));
  return json({ iceServers });
});
