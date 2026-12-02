// Usage: node zcontour.js <zema.js path> <catalog.json> <out.json> <cats,comma> [limitPerCat]
// Streams each clip once, decodes with ffmpeg in memory, runs the app's own YIN pitch code, keeps only the melody line.
const fs = require("fs"), {execFileSync} = require("child_process");
const [,, ZJS, CAT, OUT, CATS, LIM] = process.argv;
const src = fs.readFileSync(ZJS, "utf8");
const grab = name => { const i = src.indexOf("function " + name + "("); if (i < 0) throw new Error(name); let d = 0, j = src.indexOf("{", i); for (let k = j; k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}") { d--; if (!d) return src.slice(i, k + 1); } } };
const midiLine = src.match(/const midi = [^\n]+/)[0];
eval([grab("yin"), grab("down2"), grab("smooth"), grab("trim"), grab("encC"), midiLine.replace("const midi", "var midi")].join("\n"));
function contour(pcm, rate) { // mirrors contourFromBuffer (sync)
  const sr = rate / 2, x = down2(pcm), N = 1024, hop = Math.max(64, Math.round(sr * 0.02)), out = [];
  for (let s = 0; s + N < x.length; s += hop) { const f = yin(x.subarray(s, s + N), sr); out.push([s / sr, f > 60 && f < 1100 ? midi(f) : null]); }
  const sm = smooth(out), f = sm.find(p => p[1] != null);
  return {c: trim(sm), o: f ? Math.round(f[0] * 100) / 100 : 0};
}
// phrases: split at gaps of >= 0.45 s unvoiced, then merge into chunks of 6-22 s
function phrases(c) {
  const segs = []; let a = null, last = null, gap = 0;
  c.forEach(([t, m]) => { if (m != null) { if (a == null) a = t; if (last != null && t - last >= 0.45) { segs.push([a, last]); a = t; } last = t; } });
  if (a != null) segs.push([a, last]);
  const out = []; let cur = null;
  for (const s of segs) { if (!cur) cur = s.slice(); else if (s[1] - cur[0] <= 22 || cur[1] - cur[0] < 6) cur[1] = s[1]; else { out.push(cur); cur = s.slice(); } }
  if (cur) { if (out.length && cur[1] - cur[0] < 4) out[out.length - 1][1] = cur[1]; else out.push(cur); }
  return out.map(([x, y]) => [Math.round(x * 20) / 20, Math.round(y * 20) / 20]);
}
const cat = JSON.parse(fs.readFileSync(CAT, "utf8")), want = CATS.split(",");
let done = {}; try { done = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch(e) {}
const per = {}; let n = 0;
for (const it of cat) {
  if (!want.includes(it.cat)) continue; per[it.cat] = (per[it.cat] || 0) + 1; if (LIM && per[it.cat] > +LIM) continue;
  if (done[it.url]) continue;
  try {
    const raw = execFileSync("bash", ["-c", 'curl -sfL -m 90 "$1" | ffmpeg -v error -i pipe:0 -t 300 -ac 1 -ar 44100 -f f32le pipe:1', "_", it.url], {maxBuffer: 1 << 30});
    const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2);
    const {c, o} = contour(pcm, 44100), dur = pcm.length / 44100;
    if (c.length < 40) { done[it.url] = {skip: "no pitch"}; continue; }
    done[it.url] = {dur: Math.round(dur * 10) / 10, o, c: encC(c), ph: phrases(c)};
  } catch(e) { done[it.url] = {skip: "fetch/decode"}; }
  if (++n % 10 === 0) { fs.writeFileSync(OUT, JSON.stringify(done)); process.stdout.write(n + " "); }
}
fs.writeFileSync(OUT, JSON.stringify(done)); console.log("\ndone", n);
