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
console.log(n + " checks passed");
