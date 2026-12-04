// node evalz.js <zema.js> [tag]  → scores every take in set/, prints per-variant stats and AUC
const fs = require("fs"), path = require("path");
const Z = require(require("path").join(__dirname, "load.js"))(process.argv[2]), T = Z._test, A = Z._api;
function wav(f) { const b = fs.readFileSync(f); let o = 12, sr = 22050, data = null;
  while (o < b.length) { const id = b.toString("ascii", o, o + 4), sz = b.readUInt32LE(o + 4); if (id === "fmt ") sr = b.readUInt32LE(o + 12); if (id === "data") { data = b.subarray(o + 8, o + 8 + sz); break; } o += 8 + sz; }
  const x = new Float32Array(data.length >> 1); for (let i = 0; i < x.length; i++) x[i] = data.readInt16LE(i * 2) / 32768; return {x, sr}; }
// contour like the app: YIN on 1024-sample frames at ~22 kHz; hop 1/60 s (live mic) or 20 ms (decoded file)
function contour(f, hopS) { const {x, sr} = wav(f), N = 1024, hop = Math.round(sr * hopS), out = [];
  for (let s = 0; s + N < x.length; s += hop) { const fr = T.yin(x.subarray(s, s + N), sr); out.push([s / sr, fr > 60 && fr < 1100 ? T.midi(fr) : null]); }
  return out; }
const smooth = c => c.map((p, i) => { if (p[1] == null) return p; const w = []; for (let k = i - 2; k <= i + 2; k++) if (c[k] && c[k][1] != null) w.push(c[k][1]); w.sort((a, b) => a - b); return [p[0], w[w.length >> 1]]; });
function octFix(v) { return v.map((x, i) => { if (x < 0) return x; const w = []; for (let j = Math.max(0, i - 20); j <= Math.min(v.length - 1, i + 20); j++) if (v[j] >= 0) w.push(v[j]); w.sort((a, b) => a - b); const m = w[w.length >> 1], d = x - m; return Math.abs(d) >= 90 && Math.abs(d) <= 150 ? x - Math.sign(d) * 120 : x; }); }
const enc = c => { const dur = c[c.length - 1][0], out = []; let j = 0; for (let t = 0; t <= dur; t += 0.05) { while (j < c.length - 1 && c[j + 1][0] <= t) j++; const m = c[j][1]; out.push(m == null ? -1 : Math.round(m * 10)); } return out; };
const decC = a => a.map((v, k) => [k * 0.05, v < 0 ? null : v / 10]);
function refOf(f) { const c = A.trim(smooth(contour(f, 0.02))); if (c.filter(q => q[1] != null).length < 40) return null; return A.trim(decC(octFix(enc(c)))); }
function attOf(f) { const c = A.trim(smooth(contour(f, 1 / 60))); if (!c.length) return c; const fv = octFix(c.map(q => q[1] == null ? -1 : Math.round(q[1] * 10))); return c.map((q, k) => [q[0], fv[k] < 0 ? null : fv[k] / 10]); }
const score = process.env.SCORER ? require(path.resolve(process.env.SCORER)) : (ref, att) => { const r = A.detailed(ref, att); return r.err ? 0 : r.overall; };
const lines = JSON.parse(fs.readFileSync("set/lines.json")), res = {};
const cache = "cache_contours.json"; let C = {}; try { C = JSON.parse(fs.readFileSync(cache)); } catch(e) {}
for (const L of lines) { const d = "set/" + L.id; if (!fs.existsSync(d + "/ref.wav")) continue;
  if (!(d + "/ref" in C)) C[d + "/ref"] = refOf(d + "/ref.wav"); const ref = C[d + "/ref"]; if (!ref) continue;
  for (const f of fs.readdirSync(d)) { if (!f.endsWith(".wav") || f === "ref.wav") continue; const k = f.slice(0, -4);
    const att = C[d + "/" + k] || (C[d + "/" + k] = attOf(d + "/" + f));
    (res[k] = res[k] || []).push(score(ref, att, L)); } }
fs.writeFileSync(cache, JSON.stringify(C));
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const ks = Object.keys(res).sort(); ks.forEach(k => console.log(k.padEnd(12), "mean", mean(res[k]).toFixed(1).padStart(5), " min", Math.min(...res[k]).toFixed(0).padStart(3), " n", res[k].length));
const P = ks.filter(k => k[0] === "P").flatMap(k => res[k]), N = ks.filter(k => k[0] === "N").flatMap(k => res[k]);
let w = 0; P.forEach(p => N.forEach(n => { w += p > n ? 1 : p === n ? 0.5 : 0; })); console.log("AUC correct vs wrong melody:", (w / P.length / N.length).toFixed(3));
const pairs = res["P_trans+3"].map((p, i) => [p, res["W_half2st"][i]]); console.log("half-wrong scored below correct (same key):", (pairs.filter(([p, q]) => q < p).length / pairs.length * 100).toFixed(0) + "%");
// threshold view: share of correct takes >= 60 and wrong takes < 60
console.log("correct >= 60:", (P.filter(x => x >= 60).length / P.length * 100).toFixed(0) + "%", " wrong < 60:", (N.filter(x => x < 60).length / N.length * 100).toFixed(0) + "%");
