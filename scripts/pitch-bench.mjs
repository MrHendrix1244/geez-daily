// Usage: node scripts/pitch-bench.mjs <vocadito dir> [noise dB below the voice] [first-last track]
// Measures the app's own pitch code (taken from js/zema.js) on Vocadito (Bittner et al. 2021, zenodo.org/records/5578807,
// CC BY 4.0: 40 solo singing tracks with hand-checked f0). Metrics as in mir_eval melody: voicing recall and false alarm,
// raw pitch accuracy (within 50 cents), raw chroma accuracy, overall accuracy. Optional pink-ish noise for a noisy room.
import fs from "fs";
const [, , DIR, NZ = "0", KS = "1-40"] = process.argv, NOISE = +NZ, [K0, K1] = KS.split("-").map(Number);
const src = fs.readFileSync(new URL("../js/zema.js", import.meta.url), "utf8");
const grab = name => { const i = src.indexOf("function " + name + "("); if (i < 0) throw new Error(name); let d = 0; for (let k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };
const line = re => src.match(re)[0];
const Z = new Function([line(/const midi = [^\n]+/), line(/const PY_W = [^\n]+/), grab("yin"), grab("down2"), grab("smooth"), grab("gateFor"), grab("pyinCands"), "async " + grab("pyinPath"),
  "return {yin, down2, smooth, gateFor, pyinCands, pyinPath, midi};"].join("\n"))();
function frames(ch, srIn) { const sr = srIn / 2, x = Z.down2(ch), N = 1024, hop = Math.max(64, Math.round(sr * 0.02)), lv = [];
  for (let s = 0; s + N < x.length; s += hop * 4) { let q = 0; for (let k = s; k < s + N; k++) q += x[k] * x[k]; lv.push(Math.sqrt(q / N)); }
  const fr = []; for (let s = 0; s + N < x.length; s += hop) fr.push([s, x.subarray(s, s + N)]); return {sr, N, fr, gate:Z.gateFor(lv)}; }
const TRACK = {
  yin(ch, rate) { const {sr, N, fr, gate} = frames(ch, rate); return Z.smooth(fr.map(([s, w]) => { const f = Z.yin(w, sr, gate); return [(s + N / 2) / sr, f > 60 && f < 1100 ? Z.midi(f) : null]; })); },
  async pyin(ch, rate) { const {sr, N, fr, gate} = frames(ch, rate), m = await Z.pyinPath(fr.map(([, w]) => Z.pyinCands(w, sr, gate))); return fr.map(([s], i) => [(s + N / 2) / sr, m[i]]); },
};
function wav(f) { const b = fs.readFileSync(f); let o = 12, ch = 1, sr = 0, data = null;
  while (o < b.length) { const id = b.toString("ascii", o, o + 4), n = b.readUInt32LE(o + 4); if (id === "fmt ") { ch = b.readUInt16LE(o + 10); sr = b.readUInt32LE(o + 12); } if (id === "data") data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  const n = data.length / 2 / ch, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = data.readInt16LE(i * 2 * ch) / 32768; return {x, sr}; }
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
for (const name of Object.keys(TRACK)) {
  const T = {vr:0, vn:0, fa:0, un:0, rpa:0, rca:0, oa:0, n:0}; seed = 1;
  for (let k = K0; k <= K1; k++) {
    const {x, sr} = wav(`${DIR}/Audio/vocadito_${k}.wav`);
    if (NOISE) { let p = 0; for (const v of x) p += v * v; const s = Math.sqrt(p / x.length / Math.pow(10, NOISE / 10)); let lp = 0; for (let i = 0; i < x.length; i++) { lp = 0.9 * lp + 0.1 * gauss(); x[i] += s * lp * 2.3; } }
    const est = await TRACK[name](x, sr); let j = 0;
    for (const [t, f] of fs.readFileSync(`${DIR}/Annotations/F0/vocadito_${k}_f0.csv`, "utf8").trim().split("\n").map(l => l.split(",").map(Number))) {
      while (j + 1 < est.length && Math.abs(est[j + 1][0] - t) <= Math.abs(est[j][0] - t)) j++;
      const e = est[j] && Math.abs(est[j][0] - t) < 0.03 ? est[j][1] : null; T.n++;
      if (f > 0) { T.vn++; if (e != null) { T.vr++; const d = Math.abs(e - (69 + 12 * Math.log2(f / 440))), c = d % 12; if (d < 0.5) { T.rpa++; T.oa++; } if (Math.min(c, 12 - c) < 0.5) T.rca++; } }
      else { T.un++; if (e != null) T.fa++; else T.oa++; }
    }
  }
  const r = v => (100 * v).toFixed(1).padStart(5);
  console.log(`${name.padEnd(5)} tracks ${KS} noise ${NOISE ? NOISE + " dB" : "none"}: voicing recall ${r(T.vr / T.vn)}  false alarm ${r(T.fa / T.un)}  pitch within 50 cents ${r(T.rpa / T.vn)}  chroma ${r(T.rca / T.vn)}  overall ${r(T.oa / T.n)}`);
}
