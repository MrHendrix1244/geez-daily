// Collects EOTC mezmur lyric videos (the words shown in the video) from YouTube's official Data API into data/mezmur-yt.json,
// for the Mezmur tab's "With the words on screen" list. Videos play only through YouTube's embedded player.
// Kept: embeddable, title or description says lyrics (lyrics / በግጥም / ከግጥም ጋር / ግጥም), passes the feed's EOTC filter
// (strong Orthodox marker, nothing clearly non-EOTC), 1 to 15 minutes long. Amharic or English, marked by the title.
// Needs YT_API_KEY. Quota: 30 searches x 100 units = 3,000 of the free 10,000 daily units (the feed collector uses about 6,400).
// Not scheduled yet: needs YT_API_KEY (a GitHub secret), so it needs a workflow the owner approves. Videos already in the file are kept unless now unplayable.
import fs from "node:fs";
import {isEotc, secondsOf} from "./collect-videos.mjs";
const {YT_API_KEY, DRY_RUN} = process.env, FILE = "data/mezmur-yt.json";
const QUERIES = [
  // Amharic
  "ኦርቶዶክስ መዝሙር በግጥም", "መዝሙር ከግጥም ጋር ኦርቶዶክስ", "ተዋሕዶ መዝሙር lyrics", "ethiopian orthodox mezmur lyrics", "new orthodox mezmur lyrics",
  "orthodox mezmur with lyrics", "የእመቤታችን መዝሙር በግጥም", "የንስሐ መዝሙር በግጥም", "የቅዱስ ሚካኤል መዝሙር በግጥም", "የቅዱስ ገብርኤል መዝሙር በግጥም",
  "የጥምቀት መዝሙር በግጥም", "የመስቀል መዝሙር በግጥም", "የልደት መዝሙር በግጥም ኦርቶዶክስ", "የትንሣኤ መዝሙር በግጥም", "የስቅለት መዝሙር በግጥም",
  "የኪዳነ ምሕረት መዝሙር በግጥም", "የሥላሴ መዝሙር በግጥም", "የመድኃኔዓለም መዝሙር በግጥም", "ዘማሪ ዲያቆን አቤል መክብብ በግጥም", "ዘማሪት ምርትነሽ ጥላሁን lyrics",
  "ሊቀ መዘምራን ቴዎድሮስ ዮሴፍ በግጥም", "ዘማሪ ይልማ ኃይሉ በግጥም", "ዘማሪ ሄኖክ መሳይ መዝሙር በግጥም", "የሰንበት ትምህርት ቤት መዝሙር በግጥም",
  // English
  "english orthodox tewahedo mezmur lyrics", "ethiopian orthodox english mezmur", "tewahedo english hymn lyrics", "EOTC english mezmur",
  "orthodox tewahedo youth english mezmur", "english mezmur st mary tewahedo"
];
const LYRIC = /lyrics?|ግጥም|with words/i;
async function yt(path, params) {
  const u = new URL("https://www.googleapis.com/youtube/v3/" + path);
  Object.entries(Object.assign({key:YT_API_KEY}, params)).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u); const j = await r.json();
  if (!r.ok) { const e = new Error("YouTube " + r.status + ": " + ((j.error && j.error.message) || "error")); e.quota = /quota/i.test(e.message); throw e; }
  return j;
}
const decode = s => String(s || "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const lang = t => /english/i.test(t) || (!/[ሀ-፿]/.test(t) && !/mezmur|zemari|zemarit|lyrics?\s*$/i.test(t.replace(/\(.*?\)/g, ""))) ? "en" : "am";
async function main() {
  if (!YT_API_KEY) throw new Error("YT_API_KEY is not set");
  let old = {videos:[]}; try { old = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch(e) {}
  const found = new Map();
  for (const q of QUERIES) {
    try {
      const r = await yt("search", {part:"snippet", q, type:"video", maxResults:50, videoEmbeddable:"true", safeSearch:"strict"});
      for (const it of r.items || []) { const s = it.snippet || {}, id = it.id && it.id.videoId; if (id && !found.has(id)) found.set(id, {id, title:decode(s.title), description:decode(s.description), channel:decode(s.channelTitle)}); }
    } catch(e) { console.log(q, "→", e.message); if (e.quota) break; }
  }
  const cand = [...found.values()].filter(v => LYRIC.test(v.title + " " + v.description.slice(0, 200)) && isEotc(v));
  const ids = [...new Set(cand.map(v => v.id).concat(old.videos.map(v => v.yt)))], keep = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const d = await yt("videos", {part:"contentDetails,status,snippet,player", maxWidth:360, id:ids.slice(i, i + 50).join(",")});
    for (const it of d.items || []) {
      const secs = secondsOf(it.contentDetails.duration), st = it.status || {}, s = it.snippet || {};
      if (!st.embeddable || st.privacyStatus !== "public" || secs < 60 || secs > 900) continue;
      const p = it.player || {}, title = decode(s.title).replace(/\s+/g, " ").trim().slice(0, 140);
      keep.set(it.id, {yt:it.id, title, channel:decode(s.channelTitle).trim(), lang:lang(title), secs, ...(+p.embedHeight > +p.embedWidth ? {vertical:true} : {})});
    }
  }
  // old entries first (stable order for people who know the list), then new ones
  const list = old.videos.filter(v => keep.has(v.yt)).map(v => keep.get(v.yt)).concat(cand.filter(v => keep.has(v.id) && !old.videos.some(o => o.yt === v.id)).map(v => keep.get(v.id)));
  const out = {checked:new Date().toISOString().slice(0, 10), note:"Mezmur lyric videos found with YouTube's Data API (scripts/collect-lyric-mezmur.mjs): title or description says lyrics, passes the app's EOTC filter, embeddable, 1-15 minutes. Played only in YouTube's own player.", videos:list};
  console.log(`Searched ${QUERIES.length}, found ${found.size}, lyric + EOTC ${cand.length}, kept ${list.length} (${list.filter(v => v.lang === "en").length} English)`);
  if (DRY_RUN) { list.slice(0, 30).forEach(v => console.log(v.lang, v.channel, "|", v.title)); return; }
  fs.writeFileSync(FILE, JSON.stringify(out, null, 0).replace(/\},\{/g, "},\n{"));
}
main().catch(e => { console.error(e.message); process.exit(1); });
