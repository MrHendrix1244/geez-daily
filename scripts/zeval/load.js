// loads js/zema.js in node with minimal stubs; exports ZEMA
const fs = require("fs"), vm = require("vm");
module.exports = function(path) {
  const noop = () => {}, el = () => ({style:{}, setAttribute:noop, addEventListener:noop, appendChild:noop, remove:noop, querySelector:() => null, querySelectorAll:() => [], classList:{add:noop, remove:noop, toggle:noop}});
  const ctx = {console, setTimeout, clearTimeout, Math, JSON, Float32Array, Float64Array, Int16Array, Uint8Array, ArrayBuffer, DataView, Promise, performance:{now:() => Date.now()},
    localStorage:{getItem:() => null, setItem:noop, removeItem:noop}, navigator:{userAgent:"node", mediaDevices:null}, location:{hash:"", search:""},
    document:{getElementById:() => null, createElement:el, addEventListener:noop, querySelector:() => null, querySelectorAll:() => [], body:el(), documentElement:el()},
    window:{addEventListener:noop}, requestAnimationFrame:noop, cancelAnimationFrame:noop, indexedDB:null, Audio:function(){ return el(); }, URL:{createObjectURL:() => "", revokeObjectURL:noop}, Blob:function(){}};
  ctx.window = Object.assign(ctx.window, ctx); vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path, "utf8") + "\n;this.ZEMA = ZEMA;", ctx);
  return ctx.ZEMA;
};
