// Word check: compares the speech sounds (not the melody) of a student's recording with the teacher's.
// Method: MFCC features (pitch-independent spectral envelope) + per-utterance normalisation + DTW alignment.
// This is template matching against one teacher, not speech recognition: it finds where the sounds differ.
var WORDS = (function(){
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i+k], ui = im[i+k], vr = re[i+k+len/2] * cr - im[i+k+len/2] * ci, vi = re[i+k+len/2] * ci + im[i+k+len/2] * cr; re[i+k] = ur + vr; im[i+k] = ui + vi; re[i+k+len/2] = ur - vr; im[i+k+len/2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  const mel = f => 2595 * Math.log10(1 + f / 700), imel = m => 700 * (Math.pow(10, m / 2595) - 1);
  function features(x, sr, warp) {
    warp = warp || 1;
    const win = Math.round(0.025 * sr), hop = Math.round(0.01 * sr); let N = 1; while (N < win) N <<= 1;
    const nf = 26, lo = mel(120), hi = mel(Math.min(5000, sr / 2 - 100)), pts = [];
    for (let i = 0; i < nf + 2; i++) pts.push(Math.min(N / 2, Math.floor(imel(lo + (hi - lo) * i / (nf + 1)) * warp / sr * N)));
    const ham = new Float32Array(win); for (let i = 0; i < win; i++) ham[i] = 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (win - 1));
    const frames = [], energy = [];
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let s = 0; s + win < x.length; s += hop) {
      re.fill(0); im.fill(0); let e = 0;
      for (let i = 0; i < win; i++) { const v = (x[s+i] - 0.97 * (s + i > 0 ? x[s+i-1] : 0)) * ham[i]; re[i] = v; e += v * v; }
      fft(re, im);
      const p = new Float64Array(N / 2 + 1); for (let k = 0; k <= N / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
      const fb = new Float64Array(nf);
      for (let m = 1; m <= nf; m++) { let s2 = 0; for (let k = pts[m-1]; k < pts[m+1]; k++) { const w = k < pts[m] ? (k - pts[m-1]) / Math.max(1, pts[m] - pts[m-1]) : (pts[m+1] - k) / Math.max(1, pts[m+1] - pts[m]); s2 += w * p[k]; } fb[m-1] = Math.log(s2 + 1e-10); }
      const c = []; for (let q = 1; q <= 12; q++) { let s3 = 0; for (let m = 0; m < nf; m++) s3 += fb[m] * Math.cos(Math.PI * q * (m + 0.5) / nf); c.push(s3); }
      frames.push(c); energy.push(10 * Math.log10(e + 1e-12));
    }
    // keep speech frames only (within 30 dB of the loudest), then normalise each coefficient
    const top = Math.max(...energy), keep = [], times = [];
    frames.forEach((f, i) => { if (energy[i] > top - 30) { keep.push(f); times.push(i * 0.01); } });
    if (keep.length < 20) return null;
    for (let q = 0; q < 12; q++) { let mu = 0, sd = 0; keep.forEach(f => mu += f[q]); mu /= keep.length; keep.forEach(f => sd += (f[q] - mu) ** 2); sd = Math.sqrt(sd / keep.length) || 1; keep.forEach(f => f[q] = (f[q] - mu) / sd); }
    // deltas add how sounds change (consonant transitions)
    const out = keep.map((f, i) => { const a = keep[Math.max(0, i - 2)], b = keep[Math.min(keep.length - 1, i + 2)]; return f.concat(f.map((_, q) => (b[q] - a[q]) / 4)); });
    return {f:out, t:times};
  }
  function decimate(F, step) { const o = {f:[], t:[]}; for (let i = 0; i < F.f.length; i += step) { o.f.push(F.f[i]); o.t.push(F.t[i]); } return o; }
  const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
  function dtw(R, A) {
    const n = R.length, m = A.length, band = Math.max(Math.abs(n - m) + 10, Math.round(Math.max(n, m) * 0.35));
    const D = Array.from({length:n+1}, () => new Float64Array(m+1).fill(Infinity)), C = Array.from({length:n}, () => new Float64Array(m));
    D[0][0] = 0;
    for (let i = 1; i <= n; i++) { const jc = Math.round(i * m / n); for (let j = Math.max(1, jc - band); j <= Math.min(m, jc + band); j++) { const c = dist(R[i-1], A[j-1]); C[i-1][j-1] = c; D[i][j] = c + Math.min(D[i-1][j], D[i][j-1], D[i-1][j-1]); } }
    const path = []; let i = n, j = m;
    while (i > 0 && j > 0) { path.push([i-1, j-1]); const o = [D[i-1][j-1], D[i-1][j], D[i][j-1]], k = o.indexOf(Math.min(...o)); if (k === 0) { i--; j--; } else if (k === 1) i--; else j--; }
    path.reverse();
    const local = new Float64Array(n), cnt = new Float64Array(n); path.forEach(([a, b]) => { local[a] += C[a][b]; cnt[a]++; });
    for (let k = 0; k < n; k++) local[k] = cnt[k] ? local[k] / cnt[k] : 0;
    return {cost:path.reduce((s, [a, b]) => s + C[a][b], 0) / path.length, local};
  }
  function shuffled(F, seed) { // same speaker, same sounds, scrambled order in ~0.3 s chunks: the "wrong words" baseline
    const ch = 30, chunks = []; for (let i = 0; i < F.length; i += ch) chunks.push(F.slice(i, i + ch));
    let s = seed; for (let i = chunks.length - 1; i > 0; i--) { s = s * 16807 % 2147483647; const j = s % (i + 1); [chunks[i], chunks[j]] = [chunks[j], chunks[i]]; }
    return chunks.flat();
  }
  function compare(refX, refSr, attX, attSr, text) {
    const R0 = features(refX, refSr);
    if (!R0) return {err:"His recording has too little clear speech to compare words."};
    let best = null, bw = 1;
    for (const a of [0.8, 0.86, 0.92, 0.97, 1, 1.04, 1.1, 1.16, 1.23, 1.3]) { // vocal-tract length normalisation: coarse search for the warp that best fits his voice
      const A0 = features(attX, attSr, a); if (!A0) continue;
      const step = Math.max(1, Math.ceil(Math.max(R0.f.length, A0.f.length) / 220));
      const c = dtw(decimate(R0, step).f, decimate(A0, step).f).cost;
      if (!best || c < best) { best = c; bw = a; }
    }
    if (best != null) { const A0 = features(attX, attSr, bw), step = Math.max(1, Math.ceil(Math.max(R0.f.length, A0.f.length) / 500)), R = decimate(R0, step), A = decimate(A0, step); best = {d:dtw(R.f, A.f), R, A, step, warp:bw}; }
    if (!best) return {err:"Your recording has too little clear speech. Sing louder and closer to the phone."};
    const {d, R, A, step} = best;
    const base = [1, 2, 3].map(sd => dtw(shuffled(R.f, 7919 * sd), A.f));
    const bcost = base.reduce((s, b) => s + b.cost, 0) / base.length;
    const ratio = d.cost / bcost; // < 1: his words in his order fit much better than his sounds scrambled
    const score = Math.max(0, Math.min(100, Math.round((HI - ratio) / (HI - LO) * 100)));
    const w = Math.max(3, Math.round(30 / step)), sm = Array.from(d.local, (_, k) => { let s = 0, c = 0; for (let q = k - w; q <= k + w; q++) if (q >= 0 && q < d.local.length) { s += d.local[q]; c++; } return s / c; });
    const smed0 = sm.slice().sort((a, b) => a - b)[sm.length >> 1], thr = Math.max(smed0 * SPAN, bcost * 0.7), spans = []; let st = -1; // relative to this recording's own typical difference: robust to voice, noise and sample rate
    sm.forEach((v, k) => { if (v > thr && st < 0) st = k; if ((v <= thr || k === sm.length - 1) && st >= 0) { if (k - st >= w) spans.push([R.t[st], R.t[k]]); st = -1; } });
    const words = (text || "").split(/\s+/).filter(Boolean), t0 = R.t[0], total = (R.t[R.t.length - 1] - t0) || 1;
    const syl = words.map(x => [...x].length), sum = syl.reduce((a, b) => a + b, 0) || 1;
    let acc = 0; const wt = words.map(x => { const a = t0 + acc / sum * total; acc += [...x].length; return {w:x, a, b:t0 + acc / sum * total}; });
    const smax = Math.max(...sm), smed = sm.slice().sort((a, b) => a - b)[sm.length >> 1];
    return {smax:smax / bcost, smed:smed / bcost, score, ratio, cost:d.cost, bcost, warp:best.warp, spans:spans.map(([a, b]) => ({a, b, words:wt.filter(x => x.b > a + 0.05 && x.a < b - 0.05).map(x => x.w)}))};
  }
  let LO = 0.6, HI = 0.9, SPAN = 1.5;
  return {features, compare, _calib:(lo, hi, sp) => { LO = lo; HI = hi; SPAN = sp; }};
})();
if (typeof module !== "undefined") module.exports = WORDS;
