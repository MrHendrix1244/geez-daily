// Progress synced to your account (update-10): XP, streak, words, saved and liked posts, chant scores, reading places.
// Works offline as before; when signed in, it merges this phone's progress with the account's and keeps them in step.
// SYNC.soon() after any change; SYNC.prefs() / SYNC.setPref({listed, remind_hour}) for league and reminder settings.
var SYNC = (function(){
  const KEYS = ["geez-saved", "geez-likes", "geez-liked-meta", "geez-known-hist", "geez-known-titles", "geez-reading", "geez-challenge", "geez-modes-best", "geez-signs-best", "geez-review", "geez-today-done", "geez-follows", "geez-notint", "geez-feed-prefs", "geez-vp", "geez-known-exams", "geez-playlists", "geez-vpos", "geez-lphr", "geez-mez-words", "geez-sing-hist", "geez-zk-saved"];
  const mainKey = () => (window.__geez && __geez.stateKey) || "geez-daily-v1";
  const sb = () => window.GEEZ_ACCOUNT && GEEZ_ACCOUNT.sb, uid = () => window.GEEZ_ACCOUNT ? GEEZ_ACCOUNT.state().uid : "";
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch(e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} };
  let ready = false, missing = false, timer = null, lastSent = "", P = {listed:false, remind_hour:null}, listeners = [];

  // ---------- merging two copies of the same progress ----------
  const isObj = v => v && typeof v === "object" && !Array.isArray(v);
  const stamp = v => isObj(v) ? (typeof v.at === "number" ? v.at : typeof v.t === "number" ? v.t : null) : null;
  function merge(a, b) {
    if (a == null) return b; if (b == null) return a;
    if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
    if (Array.isArray(a) && Array.isArray(b)) {
      const seen = new Map(); a.concat(b).forEach(x => { const k = stamp(x) != null ? "t" + stamp(x) : JSON.stringify(x); if (!seen.has(k)) seen.set(k, x); });
      const out = [...seen.values()]; if (out.every(x => stamp(x) != null)) out.sort((x, y) => stamp(x) - stamp(y));
      return out.slice(-Math.max(a.length, b.length, 30));
    }
    if (isObj(a) && isObj(b)) {
      const sa = stamp(a), sbb = stamp(b); if (sa != null && sbb != null) return sa >= sbb ? a : b; // a saved post, a reading place: keep the newer one whole
      const o = {}; new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => { o[k] = merge(a[k], b[k]); }); return o;
    }
    return a; // text and anything else: this phone's copy wins
  }
  function mergeMain(l, r) {
    if (!isObj(r)) return l; if (!isObj(l)) return r;
    const o = merge(l, r), newer = (r.last || "") > (l.last || "") ? r : l;
    o.last = newer.last; o.streak = (r.last || "") === (l.last || "") ? Math.max(l.streak || 0, r.streak || 0) : newer.streak;
    const lt = l.today || {}, rt = r.today || {};
    o.today = lt.date === rt.date ? {date:lt.date, xp:Math.max(lt.xp || 0, rt.xp || 0)} : ((rt.date || "") > (lt.date || "") ? rt : lt);
    o.hearts = l.hearts; o.heartDay = l.heartDay;
    return o;
  }
  // ---------- numbers for the league and reminders ----------
  function isoWeek(d) { // ISO week of a UTC date, e.g. 2026-W49 (matches the database's IYYY-"W"IW)
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
    return y + "-W" + String(w).padStart(2, "0");
  }
  function weekXp(S) { // XP from Monday (this phone's time) until today
    const days = S.days || {}, now = new Date(), mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const from = __geez.isoDay(mon); return Object.keys(days).filter(k => k >= from).reduce((n, k) => n + (days[k] || 0), 0);
  }
  function collect() { const d = {}; d[mainKey()] = read(mainKey()) || {}; KEYS.forEach(k => { const v = read(k); if (v != null) d[k] = v; }); return d; }
  function row(d) {
    const S = d[mainKey()] || {};
    return {user_id:uid(), data:d, xp:Math.min(S.xp || 0, 1e7), week:isoWeek(new Date()), week_xp:Math.min(weekXp(S), 50000), streak:S.streak || 0, last_day:S.last || "", tz_offset:new Date().getTimezoneOffset(), updated_at:new Date().toISOString()};
  }
  // ---------- talking to the account ----------
  async function pull() {
    if (!sb() || !uid()) return;
    const {data, error} = await sb().from("progress").select("data,listed,remind_hour").eq("user_id", uid()).maybeSingle();
    if (error) { if (/progress|relation|schema/i.test(error.message)) missing = true; return; }
    ready = true;
    if (data) { P = {listed:data.listed, remind_hour:data.remind_hour}; apply(data.data || {}); }
    await push(true); listeners.forEach(f => { try { f(); } catch(e) {} });
  }
  function apply(remote) {
    let changed = false;
    KEYS.forEach(k => { if (remote[k] == null) return; const l = read(k), m = merge(l, remote[k]); if (JSON.stringify(m) !== JSON.stringify(l)) { write(k, m); changed = true; } });
    const lm = read(mainKey()), mm = mergeMain(lm, remote[mainKey()]);
    if (JSON.stringify(mm) !== JSON.stringify(lm) && window.__geez && __geez.setState) { __geez.setState(mm); changed = true; }
    if (changed && window.HOME && HOME.reloadStores) HOME.reloadStores();
  }
  async function push(force) {
    if (!ready || !sb() || !uid()) return;
    const d = collect(), s = JSON.stringify(d); if (!force && s === lastSent) return;
    const {error} = await sb().from("progress").upsert(row(d), {onConflict:"user_id"});
    if (!error) lastSent = s;
  }
  function soon() { clearTimeout(timer); timer = setTimeout(() => push(), 4000); }
  async function setPref(o) {
    Object.assign(P, o); if (!ready || !sb()) return false;
    const {error} = await sb().from("progress").update(o).eq("user_id", uid()); return !error;
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(); else if (ready) pull(); });
  setInterval(() => { if (document.visibilityState === "visible") push(); }, 60000);
  (async () => { try { if (window.GEEZ_ACCOUNT) await GEEZ_ACCOUNT.ready; if (uid()) await pull(); } catch(e) {} })();
  return {soon, pull, push, setPref, prefs:() => Object.assign({}, P), ready:() => ready, missing:() => missing, onReady:f => listeners.push(f), _merge:merge, _mergeMain:mergeMain, _isoWeek:isoWeek};
})();
