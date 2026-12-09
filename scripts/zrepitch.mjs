// Usage: node scripts/zrepitch.mjs <in.json> <out.json>
// Re-reads Known-zema reference melody lines with the app's current pitch tracker (pYIN, v103), so the stored line is
// measured the same way as a student's take. Keeps each item's clock: the new line is sampled on the old 0.05 s grid
// starting at the item's stored first-voice time `o`, with the same length, so phrase and word timings stay valid.
// in.json: [{key, url, o, n}] (n = frames in the stored line). Streams each clip once through ffmpeg; audio is not kept.
// Resumable: finished keys in out.json are skipped. Output: {key: [pitch*10 or -1, ...]}.
import fs from "fs";
import {execFileSync} from "child_process";
const [, , IN, OUT] = process.argv;
const src = fs.readFileSync(new URL("../js/zema.js", import.meta.url), "utf8");
const grab = name => { const i = src.indexOf("function " + name + "("); if (i < 0) throw new Error(name); let d = 0; for (let k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };
const line = re => src.match(re)[0];
const Z = new Function([line(/const midi = [^\n]+/), line(/const PY_W = [^\n]+/), grab("yin"), grab("down2"), grab("gateFor"), grab("pyinCands"), "async " + grab("pyinPath"),
  "return {down2, gateFor, pyinCands, pyinPath};"].join("\n"))();
async function contour(ch, rate) { // mirrors contourFromBuffer(buf, raw=true) in js/zema.js
  const sr = rate / 2, x = Z.down2(ch), N = 1024, hop = Math.max(64, Math.round(sr * 0.02)), lv = [], C = [], t = [];
  for (let s = 0; s + N < x.length; s += hop * 4) { let q = 0; for (let k = s; k < s + N; k++) q += x[k] * x[k]; lv.push(Math.sqrt(q / N)); }
  const gate = Z.gateFor(lv);
  for (let s = 0; s + N < x.length; s += hop) { C.push(Z.pyinCands(x.subarray(s, s + N), sr, gate)); t.push(s / sr); }
  return {t, m:await Z.pyinPath(C), step:hop / sr};
}
const cat = JSON.parse(fs.readFileSync(IN, "utf8"));
let done = {}; try { done = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch(e) {}
let n = 0;
for (const it of cat) {
  if (done[it.key]) continue;
  try {
    const raw = execFileSync("bash", ["-c", 'curl -sfL -m 120 "$1" | ffmpeg -v error -i pipe:0 -t 300 -ac 1 -ar 44100 -f f32le pipe:1', "_", it.url], {maxBuffer:1 << 30});
    const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2);
    if (pcm.length < 44100) { done[it.key] = {skip:"short"}; continue; }
    const {m, step} = await contour(pcm, 44100), v = [];
    for (let k = 0; k < it.n; k++) { const j = Math.round((it.o + k * 0.05) / step), p = j >= 0 && j < m.length ? m[j] : null; v.push(p == null ? -1 : Math.round(p * 10)); }
    done[it.key] = v;
  } catch(e) { done[it.key] = {skip:"fetch/decode"}; }
  if (++n % 10 === 0) { fs.writeFileSync(OUT, JSON.stringify(done)); process.stdout.write(n + " "); }
}
fs.writeFileSync(OUT, JSON.stringify(done)); console.log("\ndone", n);
