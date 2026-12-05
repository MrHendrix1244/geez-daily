// Usage: node scripts/zmelody.js <catalog.json> <out.json> [limit]
// Melody lines for recordings with accompaniment (choir, drums, organ), where the app's single-voice detector (YIN)
// finds a pitch in only 5-33% of the song. Predominant-melody tracking by sub-harmonic summation (after Hermes 1988):
// in each 50 ms frame, the candidate pitch (G2-G5, 0.1 semitone steps) whose harmonics are strongest in a whitened
// log spectrum. Checked on two Mezmure Tewahedo songs against the frames where YIN is confident: same pitch class in
// 94% and 98% of them (octave often differs: choirs sing men and women an octave apart; scoring folds octaves).
// The weakest 15% of frames per song count as gaps. Lines are cut every 6-12 s at the weakest moment.
// Like zcontour.js: streams each recording once through ffmpeg and keeps only the derived line, no audio.
const fs = require("fs"), {execFileSync} = require("child_process");
const [,, CAT, OUT, LIM] = process.argv;
const SR = 22050, W = 2048, NF = 4096, HOP = Math.round(SR * 0.05);
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, vr = re[q] * cr - im[q] * ci, vi = re[q] * ci + im[q] * cr; re[q] = re[p] - vr; im[q] = im[p] - vi; re[p] += vr; im[p] += vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
const hann = Float64Array.from({length:W}, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (W - 1)));
const CAND = []; for (let m = 43; m <= 79.001; m += 0.1) CAND.push(m);
const BIN = SR / NF, HALF = Math.round(100 / BIN);
function frame(x) {
  const re = new Float64Array(NF), im = new Float64Array(NF); for (let i = 0; i < W; i++) re[i] = x[i] * hann[i]; fft(re, im);
  const B = NF / 2, mag = new Float64Array(B); for (let k = 0; k < B; k++) mag[k] = Math.log1p(1000 * Math.hypot(re[k], im[k]));
  const cs = new Float64Array(B + 1); for (let k = 0; k < B; k++) cs[k + 1] = cs[k] + mag[k];
  const wh = new Float64Array(B); for (let k = 0; k < B; k++) { const a = Math.max(0, k - HALF), b = Math.min(B, k + HALF + 1); wh[k] = Math.max(0, mag[k] - (cs[b] - cs[a]) / (b - a)); }
  const at = f => { const b = f / BIN, i = Math.floor(b), fr = b - i; return i + 1 < B ? wh[i] * (1 - fr) + wh[i + 1] * fr : 0; };
  let best = -1, bm = 0;
  for (const m of CAND) { const f0 = 440 * 2 ** ((m - 69) / 12); let s = 0; for (let h = 1; h <= 10 && h * f0 < 5000; h++) s += 0.84 ** (h - 1) * at(h * f0); if (s > best) { best = s; bm = m; } }
  return [bm, best];
}
function melody(pcm) { // pcm: Float32 mono at 22050 Hz → {c:[[t, midi|null]], sal:[]}
  const fr = []; for (let s = 0; s + W < pcm.length; s += HOP) fr.push(frame(pcm.subarray(s, s + W)));
  const sal = fr.map(f => f[1]), cut = sal.slice().sort((a, b) => a - b)[Math.floor(sal.length * 0.15)];
  const out = [], recent = [];
  fr.forEach(([m, s], i) => {
    if (s <= cut) { out.push([i * 0.05, null]); return; }
    if (recent.length >= 5) { const md = recent.slice().sort((a, b) => a - b)[recent.length >> 1]; let bestM = m; for (const k of [-12, 12]) if (Math.abs(m + k - md) < Math.abs(bestM - md)) bestM = m + k; m = bestM; }
    recent.push(m); if (recent.length > 20) recent.shift();
    out.push([i * 0.05, Math.round(m * 10) / 10]);
  });
  // median of 5 over voiced values, as the app does
  const c = out.map((p, i) => { if (p[1] == null) return p; const w = []; for (let k = i - 2; k <= i + 2; k++) if (out[k] && out[k][1] != null) w.push(out[k][1]); w.sort((a, b) => a - b); return [p[0], w[w.length >> 1]]; });
  return {c, sal};
}
function lines(c, sal, t0) { // cut every 6-12 s at the weakest frame; c is already trimmed to start at t0
  const n = c.length, out = []; let a = 0;
  while (a < n - 40) {
    const lo = a + 120, hi = Math.min(n - 1, a + 240);
    if (n - a <= 280) { out.push([a, n - 1]); break; }
    let b = lo; for (let k = lo; k <= hi; k++) if (sal[k + t0] < sal[b + t0]) b = k;
    out.push([a, b]); a = b + 1;
  }
  return out.map(([x, y]) => [Math.round(x) / 20, Math.round(y) / 20]);
}
const cat = JSON.parse(fs.readFileSync(CAT, "utf8"));
let done = {}; try { done = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch(e) {}
let n = 0;
for (const it of cat) {
  if (LIM && n >= +LIM) break; if (done[it.url]) continue;
  try {
    const raw = execFileSync("bash", ["-c", 'curl -sfL -m 120 "$1" | ffmpeg -v error -i pipe:0 -t 360 -ac 1 -ar 22050 -f f32le pipe:1', "_", it.url], {maxBuffer: 1 << 30});
    const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2), dur = pcm.length / SR;
    const {c, sal} = melody(pcm), f = c.findIndex(p => p[1] != null);
    let l = c.length - 1; while (l > f && c[l][1] == null) l--;
    if (f < 0 || l - f < 200) { done[it.url] = {skip: "no melody"}; continue; }
    const tc = c.slice(f, l + 1).map(p => [Math.round((p[0] - c[f][0]) * 100) / 100, p[1]]);
    done[it.url] = {dur: Math.round(dur * 10) / 10, o: Math.round(c[f][0] * 100) / 100, c: tc.map(p => p[1] == null ? -1 : Math.round(p[1] * 10)), ph: lines(tc, sal, f), by: "shs"};
  } catch(e) { done[it.url] = {skip: "fetch/decode"}; }
  n++; fs.writeFileSync(OUT, JSON.stringify(done)); process.stdout.write(n + " ");
}
fs.writeFileSync(OUT, JSON.stringify(done)); console.log("\ndone", n);
