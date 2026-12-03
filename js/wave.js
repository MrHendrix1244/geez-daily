// Waveform with drag-to-select, for recordings on this phone (kept takes).
// Drag across the waveform to mark a part; tap to play from a point. The marked part can be played once,
// looped, slowed down (pitch kept), or saved as a new take (a WAV file, made on the phone; nothing is uploaded).
// Keyboard: focus the waveform, ←/→ move the end of the mark by 0.1 s, Shift+←/→ move the start, Space plays.
var WAVE = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const W = {}; // id -> {buf, peaks, dur, a, b, loop, rate, err, el, raf}
  const fmt = t => (Math.floor(t / 60) + ":" + ("0" + (t % 60).toFixed(1)).slice(-4));
  let AC = null;
  const ctx = () => AC || (AC = new (window.AudioContext || window.webkitAudioContext)());
  async function decode(blob) { const ab = await blob.arrayBuffer(); return await new Promise((res, rej) => { const p = ctx().decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); }
  function peaksOf(buf, n) {
    const ch = buf.getChannelData(0), step = Math.max(1, Math.floor(ch.length / n)), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let m = 0; const s = i * step, e = Math.min(ch.length, s + step); for (let j = s; j < e; j += 4) { const v = Math.abs(ch[j]); if (v > m) m = v; } out[i] = m; }
    const top = Math.max(0.02, ...out); return out.map(v => v / top);
  }
  const sel = s => s.b - s.a > 0.05;
  // The markup: a canvas and the controls. attach(id, blob) draws into it after the page renders.
  function html(id) {
    const s = W[id] || {}, on = s.buf && sel(s), playing = s.el && !s.el.paused;
    return `<div data-wv="${esc(id)}" style="margin-top:10px">
      <canvas data-wvc="${esc(id)}" tabindex="0" role="slider" aria-label="Waveform. Drag to mark a part. Arrow keys move the end of the mark, Shift and arrows move the start." aria-valuetext="${on ? "Marked " + fmt(s.a) + " to " + fmt(s.b) : "Nothing marked"}" style="width:100%;height:84px;display:block;background:var(--bg);border-radius:10px;touch-action:none;cursor:crosshair"></canvas>
      ${s.err ? `<p class="note" style="color:var(--red);margin:6px 0 0">${esc(s.err)}</p>` : !s.buf ? `<p class="note" style="margin:6px 0 0">Reading the recording…</p>` : `
      <p class="note" style="margin:6px 0">${on ? `Marked <b>${fmt(s.a)}–${fmt(s.b)}</b> (${(s.b - s.a).toFixed(1)} s)` : "Drag across the waveform to mark a part. Tap to play from a point."} · ${fmt(s.dur)} in all</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <button class="btn ghost" data-wva="play" data-id="${esc(id)}" style="min-height:40px">${playing ? "■ Stop" : on ? "▶ Play the part" : "▶ Play"}</button>
        <button class="chip" data-wva="loop" data-id="${esc(id)}" aria-pressed="${!!s.loop}">🔁 Repeat</button>
        <span class="seg" role="group" aria-label="Speed">${[0.5, 0.75, 1].map(r => `<button data-wva="rate" data-v="${r}" data-id="${esc(id)}" aria-pressed="${(s.rate || 1) === r}">${r === 1 ? "1×" : r + "×"}</button>`).join("")}</span>
        ${on ? `<button class="chip" data-wva="clear" data-id="${esc(id)}">Clear the mark</button>${/^(les|off)/.test(String(id)) ? "" : `<button class="chip" data-wva="keep" data-id="${esc(id)}">💾 Keep the part as a new take</button>`}` : ""}
      </div>`}</div>`;
  }
  function paint(id) {
    const s = W[id], c = document.querySelector(`[data-wvc="${CSS.escape(id)}"]`); if (!s || !c) return;
    const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"), col = v => { c.style.color = "var(" + v + ")"; return getComputedStyle(c).color; }, gold = col("--gold"), mute = col("--mute"), ink = col("--ink");
    g.clearRect(0, 0, w, h); if (!s.peaks) return;
    const X = t => t / s.dur * w;
    if (sel(s)) { g.fillStyle = gold; g.globalAlpha = 0.18; g.fillRect(X(s.a), 0, X(s.b) - X(s.a), h); g.globalAlpha = 1; }
    const n = s.peaks.length, bw = w / n;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * s.dur, inSel = sel(s) && t >= s.a && t <= s.b, v = Math.max(1, s.peaks[i] * (h * 0.9)); g.fillStyle = inSel || !sel(s) ? gold : mute; g.fillRect(i * bw, (h - v) / 2, Math.max(1, bw - dpr), v); }
    if (sel(s)) { g.fillStyle = ink; [s.a, s.b].forEach(t => g.fillRect(X(t) - dpr, 0, 2 * dpr, h)); }
    if (s.el && !s.el.paused) { g.fillStyle = "#b8102a"; g.fillRect(X(s.el.currentTime) - dpr, 0, 2 * dpr, h); }
  }
  async function attach(id, blob) {
    const s = W[id] || (W[id] = {a:0, b:0, rate:1, loop:false});
    if (s.blob !== blob) { s.blob = blob; s.buf = null; s.err = ""; try { s.buf = await decode(blob); s.dur = s.buf.duration; s.peaks = peaksOf(s.buf, 300); } catch(e) { s.err = "Could not read this recording (" + ((e && e.message) || "decode failed") + ")."; } refresh(id); return; }
    paint(id);
  }
  function refresh(id) { const box = document.querySelector(`[data-wv="${CSS.escape(id)}"]`); if (box) { box.outerHTML = html(id); paint(id); } }
  function stop(id) { const s = W[id]; if (s && s.el) { s.el.pause(); cancelAnimationFrame(s.raf); s.el = null; } }
  function stopAll() { Object.keys(W).forEach(stop); }
  function play(id, from) {
    const s = W[id]; if (!s || !s.buf) return; Object.keys(W).filter(k => k !== id).forEach(stop);
    if (window.ZEMA && ZEMA._api && ZEMA._api.stopPlay) ZEMA._api.stopPlay();
    const on = sel(s), a = from != null ? from : on ? s.a : 0, b = on && (from == null || from < s.b) ? s.b : s.dur;
    stop(id); const el = new Audio(); el.setAttribute("playsinline", ""); el.src = s.url || (s.url = URL.createObjectURL(s.blob)); s.el = el;
    el.playbackRate = s.rate || 1; try { el.preservesPitch = true; el.webkitPreservesPitch = true; } catch(e) {}
    el.addEventListener("loadedmetadata", () => { try { el.currentTime = a; } catch(e) {} el.playbackRate = s.rate || 1; }, {once:true});
    const tick = () => { if (s.el !== el) return;
      if (el.currentTime >= b - 0.02 || el.ended) { if (s.loop) { try { el.currentTime = on ? s.a : 0; } catch(e) {} if (el.paused) el.play().catch(() => {}); } else { stop(id); refresh(id); return; } }
      paint(id); s.raf = requestAnimationFrame(tick); };
    el.play().then(() => { s.raf = requestAnimationFrame(tick); refresh(id); }).catch(() => { s.el = null; s.err = "Could not play (check the volume and the silent switch)."; refresh(id); });
  }
  // WAV of the marked part (16-bit mono)
  function wavOf(buf, a, b) {
    const sr = buf.sampleRate, s0 = Math.floor(a * sr), s1 = Math.min(buf.length, Math.ceil(b * sr)), n = Math.max(0, s1 - s0), chs = buf.numberOfChannels;
    const v = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
    const data = []; for (let c = 0; c < chs; c++) data.push(buf.getChannelData(c));
    for (let i = 0; i < n; i++) { let x = 0; for (let c = 0; c < chs; c++) x += data[c][s0 + i]; x = Math.max(-1, Math.min(1, x / chs)); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
    return new Blob([v], {type:"audio/wav"});
  }
  // ---- pointer: drag to mark, tap to play from a point ----
  let drag = null;
  document.addEventListener("pointerdown", e => {
    const c = e.target.closest && e.target.closest("[data-wvc]"); if (!c) return; const id = c.dataset.wvc, s = W[id]; if (!s || !s.buf) return;
    const r = c.getBoundingClientRect(), t = Math.max(0, Math.min(s.dur, (e.clientX - r.left) / r.width * s.dur));
    drag = {id, c, r, t0:t, x0:e.clientX, moved:false}; try { c.setPointerCapture(e.pointerId); } catch(err) {} e.preventDefault();
  });
  document.addEventListener("pointermove", e => {
    if (!drag) return; const s = W[drag.id]; if (Math.abs(e.clientX - drag.x0) > 6) drag.moved = true; if (!drag.moved) return;
    const t = Math.max(0, Math.min(s.dur, (e.clientX - drag.r.left) / drag.r.width * s.dur)); s.a = Math.min(drag.t0, t); s.b = Math.max(drag.t0, t); paint(drag.id);
  });
  document.addEventListener("pointerup", e => {
    if (!drag) return; const d = drag; drag = null; const s = W[d.id];
    if (!d.moved) { play(d.id, d.t0); return; }
    if (!sel(s)) { s.a = s.b = 0; } stop(d.id); refresh(d.id); const c = document.querySelector(`[data-wvc="${CSS.escape(d.id)}"]`); if (c) c.focus();
  });
  document.addEventListener("pointercancel", () => { drag = null; });
  document.addEventListener("keydown", e => {
    const c = e.target.closest && e.target.closest("[data-wvc]"); if (!c) return; const id = c.dataset.wvc, s = W[id]; if (!s || !s.buf) return;
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (s.el) { stop(id); refresh(id); } else play(id); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const dx = e.key === "ArrowLeft" ? -0.1 : 0.1;
      if (!sel(s)) { s.a = 0; s.b = Math.min(s.dur, 1); }
      if (e.shiftKey) s.a = Math.max(0, Math.min(s.b - 0.1, s.a + dx)); else s.b = Math.min(s.dur, Math.max(s.a + 0.1, s.b + dx));
      refresh(id); const c2 = document.querySelector(`[data-wvc="${CSS.escape(id)}"]`); if (c2) c2.focus(); }
  });
  window.addEventListener("resize", () => Object.keys(W).forEach(paint));
  // buttons; onKeep(id, blob, a, b) is given by the page that uses the waveform
  let keepFn = null;
  document.addEventListener("click", async e => {
    const t = e.target.closest && e.target.closest("[data-wva]"); if (!t) return; const id = t.dataset.id, s = W[id]; if (!s) return; e.stopPropagation();
    const a = t.dataset.wva;
    if (a === "play") { if (s.el) { stop(id); refresh(id); } else play(id); }
    else if (a === "loop") { s.loop = !s.loop; refresh(id); }
    else if (a === "rate") { s.rate = +t.dataset.v; if (s.el) s.el.playbackRate = s.rate; refresh(id); }
    else if (a === "clear") { s.a = s.b = 0; stop(id); refresh(id); }
    else if (a === "keep" && sel(s) && keepFn) { stop(id); await keepFn(id, wavOf(s.buf, s.a, s.b), s.a, s.b); }
  }, true);
  // for pages that keep their own list of parts (lesson phrases): read or set the mark, and play a part
  function sel_(id) { const s = W[id]; return s && sel(s) ? {a:s.a, b:s.b} : null; }
  function playPart(id, a, b, loop) { const s = W[id]; if (!s || !s.buf) return false; s.a = a; s.b = b; s.loop = !!loop; play(id); refresh(id); return true; }
  return {html, attach, paint, stopAll, sel:sel_, playPart, ready:id => !!(W[id] && W[id].buf), onKeep(f) { keepFn = f; }, _wavOf:wavOf, _peaksOf:peaksOf, _state:W};
})();
