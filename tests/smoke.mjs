// Browser smoke test: every tab renders without script errors, a lesson can be answered, and axe finds no
// WCAG A/AA problems on the main tabs (light and dark). Run: node tests/smoke.mjs  (needs playwright + axe-core)
import fs from "node:fs"; import {createRequire} from "node:module"; import {serve} from "./serve.mjs";
const require = createRequire(import.meta.url), {chromium} = require("playwright"), axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const PORT = 8799, server = await serve(PORT), browser = await chromium.launch(), fails = [];
const check = (ok, msg) => { console.log((ok ? "✓ " : "✗ ") + msg); if (!ok) fails.push(msg); };
try {
  for (const scheme of ["light", "dark"]) {
    const p = await browser.newPage({colorScheme:scheme}), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // no outside network in tests
    await p.goto(`http://localhost:${PORT}/`, {waitUntil:"load"}); await p.waitForTimeout(800);
    for (const tab of ["today", "learn", "zema", "cal", "lib", "theo", "hub", "plan", "create", "me"]) {
      await p.evaluate(t => window.__geezGo(t), tab); await p.waitForTimeout(500);
      const text = await p.evaluate(() => document.getElementById("main").innerText.trim().length);
      check(text > 40, `${scheme} ${tab}: renders`);
      await p.addScriptTag({content:axe});
      const v = await p.evaluate(async () => (await axe.run(document, {runOnly:["wcag2a", "wcag2aa"]})).violations.map(x => x.id + "×" + x.nodes.length));
      check(!v.length, `${scheme} ${tab}: accessibility ${v.join(", ") || "clean"}`);
    }
    if (scheme === "light") {
      await p.evaluate(() => window.__geezGo("zema")); await p.waitForTimeout(300);
      await p.click('[data-zt="known"]'); await p.waitForTimeout(800);
      check(await p.$('[data-zk="listen"]') != null, "known zemas: player shows");
      await p.evaluate(() => window.__geezGo("cal")); await p.waitForTimeout(300);
      await p.click("[data-zematoday]"); await p.waitForTimeout(800);
      check(await p.evaluate(() => /yearly/.test((document.getElementById("zk_g") || {selectedOptions:[{text:""}]}).selectedOptions[0].text)), "calendar → today's misbak");
    }
    check(!errs.length, `${scheme}: no script errors ${errs.join(" | ")}`);
    await p.close();
  }
} finally { await browser.close(); server.close(); }
if (fails.length) { console.error(fails.length + " failed"); process.exit(1); }
console.log("all passed");
