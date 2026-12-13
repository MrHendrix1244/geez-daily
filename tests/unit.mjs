// Unit checks that need no browser: node tests/unit.mjs
import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert/strict";
const load = (file, ctx) => { vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx); return ctx; };
let n = 0; const J = x => JSON.parse(JSON.stringify(x)); const t = (name, f) => { f(); n++; console.log("✓", name); };

// Ethiopic spelling variants fold to one form
const g = load("js/geezfold.js", {window:{}}).window.GEEZFOLD;
t("fold ሐ/ኀ/ሠ/ዐ/ፀ", () => assert.equal(g("ሠላም፡ሐዋርያ ዐቢይ ፀሐይ ኀጢአት"), g("ሰላም ሀዋርያ አቢይ ጸሀይ ሀጢአት")));
t("fold keeps other letters", () => assert.equal(g("ቃል"), "ቃል"));

// Progress merge (sync.js): numbers take the max, stamped objects keep the newer, streak follows the newer day
const store = {}, ctx = {window:{}, localStorage:{getItem:k => store[k] ?? null, setItem:(k, v) => store[k] = v}, document:{addEventListener(){}, visibilityState:"visible"}, setInterval(){}, setTimeout, clearTimeout, console};
ctx.window = ctx; load("js/sync.js", ctx);
const S = ctx.SYNC;
t("merge numbers", () => assert.equal(S._merge(3, 7), 7));
t("merge stamped objects", () => assert.deepEqual(J(S._merge({at:1, v:"old"}, {at:2, v:"new"})), {at:2, v:"new"}));
t("merge arrays by time", () => assert.deepEqual(J(S._merge([{t:1}, {t:3}], [{t:2}, {t:3}]).map(x => x.t)), [1, 2, 3]));
t("main state: newer day wins streak", () => { const o = S._mergeMain({last:"2026-12-01", streak:4, xp:10, today:{date:"2026-12-01", xp:5}}, {last:"2026-12-02", streak:5, xp:12, today:{date:"2026-12-02", xp:3}}); assert.equal(o.streak, 5); assert.equal(o.xp, 12); assert.equal(o.today.date, "2026-12-02"); });
t("ISO week", () => { assert.equal(S._isoWeek(new Date(Date.UTC(2026, 0, 1))), "2026-W01"); assert.equal(S._isoWeek(new Date(Date.UTC(2027, 0, 1))), "2026-W53"); });
// FSRS scheduling
const F = load("js/fsrs.js", {}).FSRS, DAY = 864e5;
t("FSRS: good reviews grow the interval", () => { let c = null, now = 0; const iv = []; for (let i = 0; i < 4; i++) { c = F.next(c, 3, now + 1); iv.push(Math.round((c.due - c.last) / DAY)); now = c.due; } assert.ok(iv[0] >= 2 && iv[1] > iv[0] && iv[2] > iv[1] && iv[3] > iv[2], iv.join(",")); });
t("FSRS: forgetting shortens stability", () => { let c = F.next(null, 3, 1); c = F.next(c, 3, c.due); const s = c.s; c = F.next(c, 1, c.due); assert.ok(c.s < s && c.lapses === 1 && c.due - c.last === 10 * 60e3); });
t("FSRS: recall is 90% at the due date", () => { const c = F.next(F.next(null, 3, 1), 3, 4 * DAY); assert.ok(Math.abs(F.recall(c, c.due) - 0.9) < 0.02, F.recall(c, c.due)); });
t("FSRS: old boxes convert", () => { const c = F.fromBox({b:3, due:10 * DAY}, 0); assert.equal(c.s, 7); });
// Validation statistics (validate.js)
const V = load("js/validate.js", {}).VALIDATE;
t("Spearman: perfect, reversed, ties", () => { assert.equal(V._spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1); assert.equal(V._spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1); assert.ok(Math.abs(V._spearman([1, 1, 2, 3], [1, 2, 3, 4]) - 0.9487) < 1e-3); assert.equal(V._spearman([1, 2], [1, 2]), null); });
t("analyse pairs ratings with estimates", () => { const r = [{take_ref:"a", ratings:{overall:2}}, {take_ref:"a", ratings:{overall:3}}, {take_ref:"b", ratings:{overall:4}}, {take_ref:"c", ratings:{overall:5}}], e = [{msg_id:"a", est:{overall:40}}, {msg_id:"b", est:{overall:70}}, {msg_id:"c", est:{overall:90}}];
  const A = V._analyse(r, e); assert.equal(A.nTakes, 3); assert.equal(A.nPaired, 3); assert.equal(A.rho, 1); assert.equal(A.nMulti, 1); assert.equal(A.within1, 1); });
// Placement test (placement.js): a learner who knows units 1..k is placed at k, for every k
const PC = {document:{addEventListener(){}}, localStorage:{getItem:() => null, setItem(){}}, window:{}}; load("js/data.js", PC); PC.window = PC; load("js/placement.js", PC);
t("placement finds the last known unit", () => { const T = PC.PLACE._test, N = PC.D.units.length;
  for (let k = -1; k < N; k++) { const P = T.start(); let guard = 0; while (!P.done && guard++ < 100) { const q = P.qs[P.i]; T.answer(P.unit <= k ? q.opts.indexOf(q.ok) : -1); T.advance(); } assert.equal(P.best, k, "k=" + k); assert.ok(P.log.length <= Math.ceil(Math.log2(N + 1)), "rounds " + P.log.length); } });
t("placement questions come from the course", () => { const T = PC.PLACE._test; PC.D.units.forEach((u, ui) => T.questions(ui).forEach(q => { assert.ok(u.items.some(x => x[0] === q.g && x[1] === q.ok)); assert.equal(new Set(q.opts).size, q.opts.length); assert.ok(q.opts.includes(q.ok)); })); });
// Recording quality (zema.js): clipping, quiet, noisy, clean
{ const ZC = {window:{}, document:{addEventListener(){}, getElementById:() => null}, navigator:{}, localStorage:{getItem:() => null, setItem(){}}, setTimeout, location:{hash:""}};
  ZC.window = ZC; let Q = null; try { load("js/zema.js", ZC); Q = ZC.ZEMA && ZC.ZEMA._api.quality; } catch(e) {}
  if (Q) {
    const mk = (n, f) => [...Array(n)].map((_, i) => f(i)), ids = r => r.issues.map(x => x[0]).sort().join(",");
    t("quality: clean singing passes", () => assert.equal(ids(Q(mk(100, i => ({rms:i < 20 ? 0.001 : 0.1, clip:false, voiced:i >= 20})))), ""));
    t("quality: clipping is caught", () => assert.equal(ids(Q(mk(100, i => ({rms:0.3, clip:i % 10 === 0, voiced:true})))), "loud"));
    t("quality: continuous singing is not called noisy", () => assert.equal(ids(Q(mk(100, () => ({rms:0.1, clip:false, voiced:true})))), ""));
    t("quality: too quiet", () => assert.equal(ids(Q(mk(100, () => ({rms:0.004, clip:false, voiced:true})))), "quiet"));
    t("quality: noisy room", () => assert.equal(ids(Q(mk(100, i => ({rms:i < 30 ? 0.03 : 0.06, clip:false, voiced:i >= 30})))), "noisy"));
    // pYIN: a sung-like tone (harmonics, vibrato, breath noise) A3 then silence then E4: right notes, silence unvoiced
    { const Zp = ZC.ZEMA._test, sr = 22050, seg = [[220, 1.2], [0, 0.5], [329.63, 1.2]], x = []; let ph = 0, sd = 7;
      const rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647 - 0.5);
      for (const [f, d] of seg) for (let i = 0; i < d * sr; i++) { const fi = f * (1 + 0.01 * Math.sin(2 * Math.PI * 5.5 * i / sr)); ph += 2 * Math.PI * fi / sr;
        x.push(f ? 0.2 * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph) + 0.15 * Math.sin(4 * ph)) + 0.004 * rn() : 0.001 * rn()); }
      const X = Float32Array.from(x), N = 1024, hop = 441, C = [], ts = []; for (let s = 0; s + N < X.length; s += hop) { C.push(Zp.pyinCands(X.subarray(s, s + N), sr, 0.004)); ts.push((s + N / 2) / sr); }
      const m = await Zp.pyinPath(C), at = (a, b) => m.filter((v, i) => ts[i] > a && ts[i] < b);
      t("pyin: A3 tone read as MIDI 57 within 50 cents", () => { const v = at(0.1, 1.1); assert.ok(v.every(q => q != null && Math.abs(q - 57) < 0.5), JSON.stringify(v.slice(0, 5))); });
      t("pyin: silence is unvoiced", () => assert.ok(at(1.3, 1.65).every(q => q == null)));
      t("pyin: E4 tone read as MIDI 64 within 50 cents", () => { const v = at(1.85, 2.8); assert.ok(v.every(q => q != null && Math.abs(q - 64) < 0.5)); }); }
    // melody match: same melody in another key and tempo scores high; a different melody low
    const Zt = ZC.ZEMA._test, notes = [0, 2, 4, 2, 5, 4, 2, 0, -1, 0, 3, 2], mel = (ns, k, sp, tr) => { const c = []; let t = 0; ns.forEach((st, i) => { const d = (0.5 + (i % 3) * 0.25) * sp; for (let x = 0; x < d; x += 1 / 60) c.push([t + x, 55 + k + st + (tr ? tr(i, ns.length) : 0) + 0.15 * Math.sin(30 * (t + x))]); t += d; c.push([t, null]); t += 1 / 60; }); return c; };
    const ref = mel(notes, 0, 1), sc = att => Zt.melodyMatch(ref, att).overall;
    t("melody match: same melody 3 semitones up and 30% slower scores >= 80", () => { const v = sc(mel(notes, 3, 1.3)); assert.ok(v >= 80, v); });
    t("melody match: a different melody scores < 50", () => { const v = sc(mel([4, 0, -1, 5, 0, 2, 4, 0, 3, -1, 2, 5], 0, 1)); assert.ok(v < 50, v); });
    t("melody match: second half 2 semitones off falls between", () => { const v = sc(mel(notes, 0, 1, (i, n) => i >= n / 2 ? 2 : 0)), hi = sc(mel(notes, 0, 1)); assert.ok(v < hi - 10 && v >= 40, v + " vs " + hi); });
    // notes (v101): the reference's notes are found, a note sung 70 cents flat is named, a monotone loses
    const A = ZC.ZEMA._api, M = (att) => Zt.melodyMatch(ref, att);
    t("notes: the reference's 12 notes are found (11-13 allowed: two neighbours may merge)", () => { const v = Zt.melodyMatch(ref, ref).notes.length; assert.ok(v >= 11 && v <= 13, v); });
    t("notes: same melody in another key: every note within 50 cents", () => { const r = M(mel(notes, 3, 1.3)), s = A.noteSummary(r); assert.ok(s && s.ok >= s.of - 1, JSON.stringify(s)); });
    t("notes: one note sung 70 cents flat is the top issue, named by number", () => { const r = M(mel(notes, 0, 1, i => i === 4 ? -0.7 : 0)), I = A.noteIssues(r, null);
      assert.ok(I.length && /flat/.test(I[0].t) && Math.abs(I[0].n.c + 70) <= 25, I.length ? I[0].t : "none"); });
    t("notes: the recording's scale is found (pitch classes of the melody)", () => { const sc = A.scaleOf(ref).map(x => Math.round(x)); [7, 9, 11, 0].forEach(pc => assert.ok(sc.some(x => (x - pc + 12) % 12 === 0), sc.join(","))); });
    // chant start: 3 s of speech-like gliding, broken pitch, then held notes
    const speech = []; for (let x = 0; x < 3; x += 0.05) speech.push([x, (x * 20 % 4) < 2.6 ? 52 + 3 * Math.sin(x * 9) + (x % 0.2) * 25 : null]);
    const sung = mel(notes, 0, 1).map(([tt, m]) => [tt + 3.4, m]);
    t("chant start: spoken opening is skipped", () => { const v = Zt.chantStart(speech.concat([[3.2, null]], sung)); assert.ok(v > 2.8 && v < 4, v); });
    t("chant start: a recording that begins with chant starts at 0", () => assert.equal(Zt.chantStart(mel(notes, 0, 1)), 0));
  } else console.log("(zema.js needs a browser; quality checks run in the smoke test instead)");
}
// Misbak words come only from the app's own Ge'ez Psalter, keyed by recordings that exist
{
  const W = JSON.parse(fs.readFileSync("data/zema/misbak-words.json", "utf8")), M = JSON.parse(fs.readFileSync("data/zema/misbak.json", "utf8"));
  const PS = JSON.parse(fs.readFileSync("books/geez/Ps.json", "utf8")), paths = new Set(M.groups.flatMap(g => g[1].map(it => it[1])));
  const plain = x => x.replace(/[^\u1200-\u135F]/g, ""), chapters = new Map(PS.ch.map(([c, vs]) => [c, plain(vs.map(v => v[1]).join(""))]));
  t("misbak words: keys are real recordings", () => assert.ok(Object.keys(W).every(k => paths.has(k))));
  t("misbak words: 1–3 lines each, copied from the stated psalm", () => assert.ok(Object.values(W).every(([c, v, lines]) => lines.length >= 1 && lines.length <= 3 && chapters.get(c) && chapters.get(c).includes(plain(lines.join(""))))));
}
// Aquaquam and Kidan words (scripts/build-zema-words.py): keyed by real recordings, Ge'ez text only, with a source
for (const cat of ["aquaquam", "kidan"]) {
  const W = JSON.parse(fs.readFileSync(`data/zema/${cat}-words.json`, "utf8")), M = JSON.parse(fs.readFileSync(`data/zema/${cat}.json`, "utf8"));
  const paths = new Set(M.groups.flatMap(g => g[1].map(it => it[1])));
  t(`${cat} words: real recordings, 1–14 Ge'ez lines, source named`, () => assert.ok(Object.entries(W).every(([k, [src, lines]]) => paths.has(k) && /\(.*\.org\)/.test(src) && lines.length >= 1 && lines.length <= 14 && lines.every(l => /[\u1200-\u135F]/.test(l) && !/[A-Za-z0-9*]/.test(l)))));
}
// Known-zema lines start at or after the detected chant start (scripts/zintro.js)
t("zema data: no line starts inside a skipped spoken opening", () => { for (const {cat} of JSON.parse(fs.readFileSync("data/zema/index.json", "utf8")).cats) for (const g of JSON.parse(fs.readFileSync("data/zema/" + cat + ".json", "utf8")).groups) for (const it of g[1]) if (it[6] > 0) assert.ok(it[4][0][0] >= it[6] - 1e-6, it[0]); });
// Mezmur data (scripts/zmelody.js + mezbuild.py): every song has lines inside its recording, each 3-15 s long
t("mezmur data: lines fit the recordings and are singable lengths", () => { const M = JSON.parse(fs.readFileSync("data/zema/mezmur.json", "utf8")); let songs = 0;
  for (const g of M.groups) for (const it of g[1]) { songs++; const [title, , dur, o, ph] = it; if (!ph.length) throw new Error(title + ": no lines");
    for (const [a, b] of ph) { if (b - a < 3 || b - a > 15) throw new Error(title + ": line " + a + "-" + b); if (o + b > dur + 0.5) throw new Error(title + ": line past the end"); } }
  if (songs < 10) throw new Error("only " + songs + " songs"); });
t("web mezmurs: every item has a title, Ge'ez words, a source link, https media and no wereb", () => { const D = JSON.parse(fs.readFileSync("data/mezmur-web.json", "utf8"));
  assert.ok(D.items.length >= 100, "only " + D.items.length);
  for (const [t, s, g, a, y, u, l] of D.items) { assert.ok(t && D.sources[s], t); assert.ok(l.some(x => /[\u1200-\u137F]/.test(x)), t + ": no words"); assert.ok(/^https:\/\//.test(u), t + ": link");
    assert.ok(!a || /^https:\/\/.+\.mp3$/.test(a), t + ": audio"); assert.ok(!y || /^[\w-]{11}$/.test(y), t + ": video"); assert.ok(!/ወረብ/.test(t + g), t + ": wereb"); assert.ok(a, t + ": no audio, so it cannot be sung back and scored"); } });
t("web mezmurs: every recording has a melody line to score against, and words to sing", () => { const D = JSON.parse(fs.readFileSync("data/mezmur-web.json", "utf8")), M = JSON.parse(fs.readFileSync("data/zema/webmez.json", "utf8")), W = JSON.parse(fs.readFileSync("data/zema/webmez-words.json", "utf8"));
  for (const x of D.items) { assert.ok(x[3] && x[7], x[0] + ": cannot be scored (no audio or melody)"); const it = M.groups[x[7][0]][1][x[7][1]]; assert.equal(it[0], x[0]);
    const ch = JSON.parse(fs.readFileSync(`data/zema/webmez-${it[5][0]}.json`, "utf8")); assert.ok(ch[it[5][1]] && ch[it[5][1]].length > 100, x[0] + ": contour"); assert.ok(it[4].length >= 2 && W[it[1]] && W[it[1]][1].some(Boolean), x[0]); } });
t("zema sing list: every line has words, a valid place in its collection, and a month 0-13", () => { const D = JSON.parse(fs.readFileSync("data/zema/sing.json", "utf8")); let n = 0;
  for (const [cat, name, base, groups] of D.cats) { const W = JSON.parse(fs.readFileSync(`data/zema/sing-${cat}.json`, "utf8")), C = JSON.parse(fs.readFileSync(`data/zema/${cat}.json`, "utf8")); let w = 0;
    for (const [gn, mon, rows] of groups) { assert.ok(mon >= 0 && mon <= 13, gn); for (const [t, g, i] of rows) { assert.equal(C.groups[g][1][i][0], t); assert.ok(W[w] && W[w][1].some(l => /[\u1200-\u137F]/.test(l)), t + ": words"); w++; n++; } }
    assert.equal(w, W.length, cat); }
  assert.ok(n > 1500, "only " + n); });
{ const MZ = load("js/mezadd.js", {window:{}, document:{addEventListener(){}}}).window.MEZADD, v = [];
  for (const [len, gap] of [[40, 12], [30, 6], [44, 2], [36, 0]]) { for (let k = 0; k < len; k++) v.push(600); for (let k = 0; k < gap; k++) v.push(-1); }
  t("add a mezmur: automatic timing cuts at the long pauses", () => { const L = MZ._autoLines(v, ["a", "b", "c", "d"]);
    assert.deepEqual(L.map(l => l.g), ["a", "b", "c", "d"]); assert.equal(L[0].a, 0); assert.ok(Math.abs(L[1].a - 46 * 0.05) < 0.2, L[1].a); assert.ok(Math.abs(L[2].a - 85 * 0.05) < 0.2, L[2].a); assert.ok(L[3].a > L[2].a && L[3].b > L[3].a); }); }
// Zema search: English letters find Ge'ez words that sound alike (zema.js sound-alike keys)
{ const src = fs.readFileSync(new URL("../js/zema.js", import.meta.url), "utf8"), Z = {}; vm.createContext(Z);
  vm.runInContext(src.slice(src.indexOf("  const FAMS"), src.indexOf("  function zLoadIdx")).replace(/^  const /gm, "var "), Z);
  const key = q => Z.zSk(Z.zNorm(q));
  t("search: Latin and Ge'ez give the same sound key", () => { for (const [a, b] of [["selam", "ሰላም"], ["kidane mihret", "ኪዳነ ምሕረት"], ["mariam", "ማርያም"], ["hosanna", "ሆሣዕና"], ["meskel", "መስቀል"], ["giorgis", "ጊዮርጊስ"], ["tsion", "ጽዮን"]]) assert.equal(key(a), key(b), a); });
  t("search: short keys match whole words only", () => { const k = Z.zToks("selam")[0]; assert.ok(Z.zSkPad(Z.zNorm("በእንተ ሰላም")).includes(k.s)); assert.ok(!Z.zSkPad(Z.zNorm("ሰሎሞን ጥቀ")).includes(k.s)); assert.equal(Z.zToks("ሰላም")[0].s, ""); }); }
{ const store = {}, ctx = load("js/milikit.js", {localStorage:{getItem:k => store[k] || null, setItem:(k, v) => { store[k] = v; }}, console}), MK = vm.runInContext("MLK", ctx);
  t("milikit: letters and marks kept, junk and stray positions dropped", () => assert.deepEqual(JSON.parse(JSON.stringify(MK.clean("ለትሩጽ እግዚኦ ምሕረትከ", {0:"ጎፍ᎐", 1:"ሌ", 2:"abc", 9:"ሌ", "0.5":"ሌ", "2.3":"ዓ᎔"}))), {0:"ጎፍ᎐", 1:"ሌ", "2.3":"ዓ᎔"}));
  t("milikit: at most 4 letters and 2 marks", () => assert.deepEqual(JSON.parse(JSON.stringify(MK.clean("አ", {0:"ልዕዓኑሌ᎑᎒᎖"}))), {0:"ልዕዓኑ᎑᎒"}));
  t("milikit: drawn over its own letter, marks above letters", () => { const h = MK.line("እስመ፡ ቅንአተ", {"1.2":"ዓ᎔"}); assert.ok(/^እስመ <span/.test(h), h); const st = h.match(/<span class="mlk">(.*?)<span class="mlk-b">(.)<\/span><\/span>/); assert.equal(st[2], "አ"); assert.ok(st[1].indexOf("᎔") < st[1].indexOf("ዓ")); });
  t("milikit: your own copy is kept per chant and line text, on the phone only", () => { MK.putMine("misbak:1:2", "እስመ፡ ቅንአተ፡", {"0.0":"ዓ"}); assert.deepEqual(JSON.parse(JSON.stringify(MK.mine("misbak:1:2", "እስመ ቅንአተ"))), {"0.0":"ዓ"}); assert.equal(MK.mine("misbak:1:3", "እስመ ቅንአተ"), null); MK.putMine("misbak:1:2", "እስመ ቅንአተ", {}); assert.equal(store["geez-ml-mine"], "{}"); }); }
{ const ctx = load("js/zema-tsige.js", {document:{addEventListener(){}}, localStorage:{getItem(){return null}, setItem(){}}, console}), TS = vm.runInContext("ZTSIGE", ctx);
  t("tsige: stage and opening words read from the source title only", () => { const a = TS._parse("12 - ጸናጽል = ናሁ አስተርአየ"); assert.equal(a.stage, "ጸናጽል"); assert.equal(a.inc, "ናሁ አስተርአየ");
    assert.equal(TS._parse("7 - የማኅለተ ጽጌ ማስገቢያ = ኀለፈ ክረምት").stage, ""); assert.equal(TS._parse("37 - ማኅ . ጽጌ").inc, ""); assert.equal(TS._parse("41 - ወረብ ዘበዓ = አመ ገቦሁ ቶማስ").stage, "ወረብ"); });
  const G = JSON.parse(fs.readFileSync(new URL("../data/zema/tsige-guide.json", import.meta.url), "utf8"));
  t("tsige: guide data is the source's 7 years, every recording titled", () => { assert.equal(G.years.length, 7); const all = G.years.flatMap(y => y.weeks.flatMap(w => w.items)); assert.ok(all.length > 2500, all.length); assert.ok(all.every(i => i[1].trim() && /\.mp3$/i.test(i[2]))); assert.ok(G.page.startsWith("https://www.ethiopianorthodox.org/")); });
  t("tsige: qum, tsenatsil and meregd of one text are grouped", () => { const L = G.years[0].weeks[0].items.slice(0, 3).map(i => Object.assign({t:i[1]}, TS._parse(i[1]))); const c = TS._chants(L); assert.equal(c.length, 1); assert.equal(c[0].items.length, 3); }); }
{ const ctx = load("js/zema-wereb.js", {document:{addEventListener(){}}, console}), WR = vm.runInContext("ZWEREB", ctx);
  t("wereb ref: matching ignores punctuation and letters pronounced alike, not vowels", () => { assert.equal(WR._sNorm("ጽጌ፡ አስተርአየ፡ ሠሪጾ፤"), WR._sNorm("ጽጌ አስተርአየ ሰሪጾ")); assert.equal(WR._sNorm("ዐቢይ"), WR._sNorm("አቢይ")); assert.notEqual(WR._sNorm("ጽጌ"), WR._sNorm("ጸጋ")); });
  const R = JSON.parse(fs.readFileSync(new URL("../data/zema/wereb-refs.json", import.meta.url), "utf8"));
  t("wereb ref: index is the source's wereb recordings, starter entry present, no verified data in the file", () => { assert.ok(R.items.length > 400); assert.ok(R.items.every(x => /ወረብ/.test(x.t.split("=")[0]) && /\.mp3$/.test(x.f))); const f = R.items.find(x => x.f.endsWith("kedamay%20senebet/15.mp3")); assert.ok(f && f.cand && f.cand.lines.length && f.ph.length); assert.ok(R.items.every(x => !("mode" in x) && !("p" in x) && !("m" in x))); });
  t("wereb ref: a field counts as verified only when a published row ticks it", () => { const W = WR._state, x = {u:"u1"}; W.rows = {u1:{status:"draft", lines:[{t0:0, t1:1, g:"ጽጌ", p:"ṣə-ge"}], meta:{mode:"ግዕዝ", checked:["text","timing","pron","mode"]}}};
    assert.equal(WR._fstate(x, "text"), "draft"); W.rows.u1.status = "published"; assert.equal(WR._fstate(x, "text"), "ok"); assert.equal(WR._fstate(x, "mode"), "ok"); W.rows.u1.meta.checked = ["text"]; assert.equal(WR._fstate(x, "pron"), "draft"); assert.equal(WR._fstate(x, "milikit"), ""); W.rows = null; }); }
{ const sql = fs.readFileSync(new URL("../supabase/update-25-milikit.sql", import.meta.url), "utf8"), seed = sql.slice(sql.indexOf("insert into public.milikit (id"));
  t("milikit db: seeds exactly the eight research IDs, unverified, unchecked, with nothing else filled in", () => { const ids = [...seed.matchAll(/\('(G\d+)',/g)].map(m => m[1]); assert.deepEqual(ids, ["G269","G200","G186","G88","G11","G60","G86","G17"]); assert.equal((seed.match(/, false, 'unverified'\)/g) || []).length, 8); assert.ok(/on conflict \(id\) do nothing/.test(seed)); assert.ok(!/symbol|mode|source_phrase/.test(seed.split("values")[0].replace("(id, ref, ref_checked, status)", ""))); });
  { const u = fs.readFileSync(new URL("../supabase/update-26-milikit-paper.sql", import.meta.url), "utf8");
    t("milikit db: paper check fills empty fields only, keeps entries unverified, leaves mode empty", () => { const ids = [...u.matchAll(/\('(G\d+)', '/g)].map(m => m[1]); assert.deepEqual(ids, ["G269","G200","G186","G88","G11","G60","G86","G17"]); assert.ok(!/status\s*=\s*'verified'/.test(u)); assert.ok(/and m\.status = 'unverified'/.test(u)); assert.ok(!/\bmode\s*=/.test(u)); for (const f of ["symbol","notes"]) assert.ok(new RegExp(f + " = case when m\\." + f + " = ''").test(u), f); }); }
  t("milikit db: AI training permission is separate and off by default", () => assert.ok(/ai_training_ok boolean not null default false/.test(sql))); }
console.log(n + " checks passed");
