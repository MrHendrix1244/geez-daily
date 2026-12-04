// Usage: node scripts/zintro.js
// Skips spoken introductions in the Known-zema recordings. For every recording it runs the app's own chantStart()
// (js/zema.js) on the stored pitch line and, when the chant starts later than the recording, moves the first line's
// start there and drops lines that end before it. The start is stored as item[6] (seconds on the pitch line's clock).
// Safe to run again: lines are rebuilt from the stored start each time only if they still begin before it.
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = path.join(ROOT, "data/zema");
const noop = () => {}, el = () => ({style:{}, setAttribute:noop, addEventListener:noop, appendChild:noop, remove:noop, querySelector:() => null, querySelectorAll:() => [], classList:{add:noop, remove:noop}});
const ctx = {console, setTimeout, clearTimeout, Math, JSON, Float32Array, Float64Array, Int16Array, Uint8Array, ArrayBuffer, DataView, Promise,
  localStorage:{getItem:() => null, setItem:noop}, navigator:{userAgent:"node"}, location:{hash:"", search:""},
  document:{getElementById:() => null, createElement:el, addEventListener:noop, querySelector:() => null, querySelectorAll:() => [], body:el(), documentElement:el()},
  window:{addEventListener:noop}, requestAnimationFrame:noop, cancelAnimationFrame:noop, Audio:function(){ return el(); }, URL:{createObjectURL:() => ""}, Blob:function(){}};
ctx.window = Object.assign(ctx.window, ctx); vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/zema.js"), "utf8") + "\n;this.ZEMA = ZEMA;", ctx);
const chantStart = ctx.ZEMA._test.chantStart;
const ALPH = []; for (let c = 36; c < 127; c++) if (c !== 92) ALPH.push(String.fromCharCode(c)); const AI = {}; ALPH.slice(0, 90).forEach((c, i) => AI[c] = i);
const dec = s => { const out = []; let prev = 0; for (let i = 0; i < s.length;) { const ch = s[i]; if (ch === "!") { out.push(-1); i++; continue; } if (ch === "#") { prev = AI[s[i + 1]] * 90 + AI[s[i + 2]]; i += 3; } else { prev += AI[ch] - 43; i++; } out.push(prev); } return out; };
const idx = JSON.parse(fs.readFileSync(path.join(D, "index.json")));
let tot = 0, cut = 0, dropped = 0;
for (const {cat} of idx.cats) {
  const f = path.join(D, cat + ".json"), C = JSON.parse(fs.readFileSync(f)), chunks = {};
  for (const g of C.groups) for (const it of g[1]) {
    const k = it[5]; if (!k) continue; tot++;
    const ch = chunks[k[0]] || (chunks[k[0]] = JSON.parse(fs.readFileSync(path.join(D, cat + "-" + k[0] + ".json"))));
    const c = dec(ch[k[1]]).map((v, i) => [i * 0.05, v < 0 ? null : v / 10]);
    const st = Math.round(chantStart(c) * 20) / 20;
    while (it.length < 6) it.push(null);
    if (st <= 0) { it.length = 6; continue; }
    it[6] = st; cut++;
    const ph = it[4] || [], keep = ph.filter(p => p[1] > st + 2); dropped += ph.length - keep.length;
    if (keep.length && keep[0][0] < st) keep[0] = [st, keep[0][1]];
    if (keep.length) it[4] = keep;
  }
  fs.writeFileSync(f, JSON.stringify(C));
}
console.log(`recordings ${tot}, spoken start skipped in ${cut}, whole spoken lines dropped ${dropped}`);
