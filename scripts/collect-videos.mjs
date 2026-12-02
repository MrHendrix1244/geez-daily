// Collects Ethiopian Orthodox Tewahedo videos from YouTube (official Data API) into the app's feed.
// Only channels the admin has APPROVED appear in the feed. Searches only suggest new channels for review;
// approved channels are then followed directly through their upload lists.
// Short videos only (3 minutes or less), like TikTok. Runs on GitHub Actions every 6 hours. Only stores the video id and details; videos play through YouTube's embedded player.
// Needs: YT_API_KEY (YouTube Data API v3 key), SUPABASE_URL, SUPABASE_SECRET_KEY (Supabase secret/service key).
// Quota: each search costs 100 of YouTube's 10,000 free daily units; one run uses about 800.

const {YT_API_KEY, SUPABASE_URL, SUPABASE_SECRET_KEY, DRY_RUN} = process.env;

// Searches built on EOTC-specific Ge'ez/Amharic terms. Rotated so each run uses a different half.
export const QUERIES = [
  "ወረብ", "ዐቋቋም", "ማኅሌት ዜማ", "ቅዳሴ ግዕዝ", "ኦርቶዶክስ ተዋሕዶ ስብከት", "የኦርቶዶክስ መዝሙር", "ያሬዳዊ ዜማ", "ኦርቶዶክስ ትምህርት",
  "Ethiopian Orthodox Tewahedo zema", "Ethiopian Orthodox wereb", "Ethiopian Orthodox Tewahedo sermon", "EOTC teaching English",
  "ኪዳነ ምሕረት መዝሙር", "ጥምቀት ወረብ", "መስቀል ወረብ", "ኦርቶዶክስ ተዋሕዶ ዝማሬ",
  // hashtags people put on Shorts
  "#ወረብ #shorts", "#ኦርቶዶክስ #shorts", "#ተዋሕዶ", "#eotc", "#ethiopianorthodox", "#orthodoxtewahedo"
];
// "Orthodox" in English counts only together with "Ethiopian" (Greek, Russian, Coptic etc. use it too).
const ORTHODOX = /ኦርቶዶክስ|ተዋሕዶ|ተዋህዶ|ethiopian orthodox|ethiopian church|tewahe?do|tewahido|\beotc\b|ወረብ|ዐቋቋም|አቋቋም|ማኅሌት|ማሕሌት|ቅዳሴ|ያሬድ|ያሬዳዊ|ማኅበረ ቅዱሳን|ማህበረ ቅዱሳን|mahibere kidusan|ሰንበት ትምህርት ቤት|ቀሲስ|ዲያቆን|መምህር|ሊቀ ሊቃውንት|ሊቀ ጠበብት|መጋቤ|አቡነ|ብፁዕ|ኪዳነ ምሕረት|ኪዳነ ምህረት/i;
const STRONG = /ኦርቶዶክስ|ተዋሕዶ|ተዋህዶ|ethiopian orthodox|tewahe?do|tewahido|\beotc\b|ወረብ|ዐቋቋም|አቋቋም|ማኅሌት|ማሕሌት|ቅዳሴ|ያሬዳዊ|ማኅበረ ቅዱሳን|ማህበረ ቅዱሳን/i;
const NOT_EOTC = new RegExp([
  // Protestant / evangelical
  "ፕሮቴስታንት","protestant","ጴንጤ","pente","pastor","ፓስተር","ሐዋርያዊት","apostolic church","ሙሉ ወንጌል","mulu wongel","full gospel","መካነ ኢየሱስ","mekane yesus","ቃለ ሕይወት","ቃለ ህይወት","kale hiwot","kale heywet","meserete kristos","መሠረተ ክርስቶስ","መሰረተ ክርስቶስ","hallelujah church","worship night","praise and worship","gospel church","evangelical","ወንጌላዊት","ነቢይ ","prophet ","prophetess","apostle ","bishop ","healing service","deliverance","anointing service",
  // other churches and faiths
  "ካቶሊክ","catholic","greek orthodox","russian orthodox","coptic","serbian","romanian","antiochian","syriac","armenian","bulgarian","georgian orthodox","\\boca\\b","ኤርትራ","eritrea","muslim","ሙስሊም","ኢስላም","islam","ቁርአን","quran","ሀዲስ","nasheed","jehovah","mormon",
  // not teaching content
  "prank","tiktok compilation","comedy","ቀልድ","funny","music video","official video","remix","dj "
].join("|"), "i");
const CATS = [
  ["wereb", /ወረብ|wereb|woreb/i], ["aquaquam", /ዐቋቋም|አቋቋም|aqua?quam|akuakuam|aqwaqwam/i], ["kidase", /ቅዳሴ|kidase|qidase|liturgy/i],
  ["zema", /ዜማ|\bzema\b|ማኅሌት|ማሕሌት|mahlet|ድጓ|deggu?a|ያሬድ|yared/i], ["feast", /ጥምቀት|መስቀል|ገና|ፋሲካ|ትንሣኤ|ትንሳኤ|timket|timkat|meskel|genna|fasika|ፍልሰታ|ደብረ ታቦር|ቡሄ|ኅዳር ጽዮን|ህዳር ጽዮን/i],
  ["mezmur", /መዝሙር|mezmur|ዝማሬ|zmare|zimare/i], ["teaching", /ስብከት|sibket|sermon|ትምህርት|teaching|ጉባኤ|ወንጌል|bible study|ምክር/i]
];
export const classify = text => (CATS.find(([, re]) => re.test(text)) || ["teaching"])[0];
// A video is kept if its title/description/channel show EOTC context and nothing clearly non-EOTC.
// Mezmur and teaching need a strong Orthodox marker, because Protestant churches use the same words.
export function isEotc(v) {
  const text = [v.title, v.description, v.channel].join(" ");
  if (NOT_EOTC.test(text)) return false;
  const cat = classify(text);
  return (cat === "mezmur" || cat === "teaching") ? STRONG.test(text) : ORTHODOX.test(text);
}
export const MAX_SECONDS = 180;
export const secondsOf = iso => { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(String(iso || "")) || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
export const keepLength = secs => secs > 0 && secs <= MAX_SECONDS; // live streams and unknown lengths (0) are dropped
const decode = s => String(s || "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

async function yt(path, params) {
  const u = new URL("https://www.googleapis.com/youtube/v3/" + path);
  Object.entries(Object.assign({key:YT_API_KEY}, params)).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u); const j = await r.json();
  if (!r.ok) throw new Error("YouTube " + r.status + ": " + ((j.error && j.error.message) || "error"));
  return j;
}
function sbHeaders(extra) {
  const h = {apikey:SUPABASE_SECRET_KEY, "Content-Type":"application/json"};
  if (/^eyJ/.test(SUPABASE_SECRET_KEY)) h.Authorization = "Bearer " + SUPABASE_SECRET_KEY; // legacy service_role key
  return Object.assign(h, extra || {});
}
async function sb(path, opts) {
  const r = await fetch(SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/" + path, Object.assign({}, opts, {headers:sbHeaders(opts && opts.headers)}));
  const t = await r.text(); if (!r.ok) throw new Error("Supabase " + r.status + ": " + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}

async function uploadsOf(channelIds) { // newest uploads of approved channels: about 2 units per channel instead of 100 per search
  const out = [];
  for (let i = 0; i < channelIds.length; i += 50) {
    const c = await yt("channels", {part:"contentDetails,snippet", id:channelIds.slice(i, i + 50).join(",")});
    for (const ch of c.items || []) {
      const pl = ch.contentDetails && ch.contentDetails.relatedPlaylists && ch.contentDetails.relatedPlaylists.uploads; if (!pl) continue;
      const p = await yt("playlistItems", {part:"snippet", playlistId:pl, maxResults:30}).catch(() => ({items:[]}));
      for (const it of p.items || []) { const s = it.snippet || {}, id = s.resourceId && s.resourceId.videoId; if (id) out.push({id, title:decode(s.title), description:decode(s.description), channel:decode(s.channelTitle || ch.snippet.title), channelId:ch.id, published:s.publishedAt, approved:true}); }
    }
  }
  return out;
}
export async function main() {
  if (!YT_API_KEY || !SUPABASE_URL || !SUPABASE_SECRET_KEY) { console.log("Missing YT_API_KEY, SUPABASE_URL or SUPABASE_SECRET_KEY; nothing to do."); return; }
  const block = ((await sb("docs?col=eq.config&id=eq.video-block&select=data"))[0] || {data:{}}).data || {};
  const blockedIds = new Set(block.ids || []), blockedCh = new Set(block.channels || []), approved = (block.approved || []).filter(c => !blockedCh.has(c));
  const half = Math.floor(Date.now() / (6 * 3600e3)) % 2, picks = QUERIES.filter((_, i) => i % 2 === half);
  const found = new Map();
  for (const [i, q] of picks.entries()) {
    const res = await yt("search", {part:"snippet", q, type:"video", maxResults:50, videoDuration:"short", videoEmbeddable:"true", videoSyndicated:"true", safeSearch:"strict", order:i % 2 ? "date" : "relevance"});
    for (const it of res.items || []) {
      const s = it.snippet || {}, id = it.id && it.id.videoId; if (!id) continue;
      found.set(id, {id, title:decode(s.title), description:decode(s.description), channel:decode(s.channelTitle), channelId:s.channelId, published:s.publishedAt});
    }
  }
  // approved channels: followed directly (still skipping anything clearly not EOTC); search results: must pass the EOTC filter
  for (const v of await uploadsOf(approved)) found.set(v.id, v);
  const candidates = [...found.values()].filter(v => !blockedIds.has(v.id) && !blockedCh.has(v.channelId) && (v.approved ? !NOT_EOTC.test([v.title, v.description].join(" ")) : isEotc(v)));
  // exact length and shape: keep 3 minutes or less; note vertical (phone-shaped) videos
  for (let i = 0; i < candidates.length; i += 50) {
    const d = await yt("videos", {part:"contentDetails,player", maxWidth:360, id:candidates.slice(i, i + 50).map(v => v.id).join(",")});
    for (const it of d.items || []) { const v = candidates.find(x => x.id === it.id); if (!v) continue; v.secs = secondsOf(it.contentDetails.duration); const p = it.player || {}; v.vertical = +p.embedHeight > +p.embedWidth; }
  }
  const list = candidates.filter(v => keepLength(v.secs));
  const rows = list.map(v => ({col:"videos", id:"yt_" + v.id, owner:null, data:{title:v.title.slice(0, 160), cat:classify([v.title, v.description, v.channel].join(" ")), yt:v.id, channel:v.channel.slice(0, 80), channelId:v.channelId, published:v.published, created:Date.parse(v.published) || Date.now(), secs:v.secs, short:true, vertical:!!v.vertical, auto:true}}));
  console.log(`Followed ${approved.length} approved channels. Searched ${picks.length} queries, found ${found.size} videos, ${candidates.length} EOTC, kept ${rows.length} of 3 minutes or less (${rows.filter(r => r.data.vertical).length} vertical).`);
  const newCh = new Set(rows.filter(r => !approved.includes(r.data.channelId)).map(r => r.data.channelId));
  console.log(`${newCh.size} channels not yet approved: their videos wait for the admin's review in the app.`);
  if (DRY_RUN) { rows.slice(0, 40).forEach(r => console.log(r.data.cat.padEnd(9), r.data.channel, "|", r.data.title)); return; }
  if (rows.length) await sb("docs?on_conflict=col,id", {method:"POST", headers:{Prefer:"resolution=ignore-duplicates,return=minimal"}, body:JSON.stringify(rows)});
  console.log("Saved (existing videos were left unchanged).");
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1); });
