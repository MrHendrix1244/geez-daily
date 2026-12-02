// Share as image: draws a 1080×1920 card (the size phone stories and statuses use) and opens the phone's share sheet.
// SHARECARD.share({label, geez, tr, text, cite, head}) — any field may be empty.
var SHARECARD = (function(){
  const W = 1080, Hh = 1920, GZ = '"Abyssinica SIL","Noto Serif Ethiopic","Kefa",serif', SANS = 'Inter,system-ui,sans-serif';
  function wrap(ctx, text, max) { // words separated by spaces; very long words broken by character
    const out = []; let line = "";
    String(text || "").split(/\s+/).filter(Boolean).forEach(w => {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width <= max) { line = t; return; }
      if (line) out.push(line);
      if (ctx.measureText(w).width <= max) { line = w; return; }
      let part = ""; for (const ch of w) { if (ctx.measureText(part + ch).width > max) { out.push(part); part = ch; } else part += ch; } line = part;
    });
    if (line) out.push(line); return out;
  }
  function fit(ctx, text, font, max, maxLines, start, min) { // largest size (down to min) whose wrapped text fits in maxLines
    for (let s = start; s >= min; s -= 4) { ctx.font = font(s); const l = wrap(ctx, text, max); if (l.length <= maxLines) return {s, l}; }
    ctx.font = font(min); const l = wrap(ctx, text, max); return {s:min, l:l.slice(0, maxLines - 1).concat([l.slice(maxLines - 1).join(" ").slice(0, 60) + "…"])};
  }
  async function draw(c) {
    try { await Promise.all([document.fonts.load('80px "Abyssinica SIL"', "ግዕዝ"), document.fonts.load("700 40px Inter")]); } catch(e) {}
    const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh; const x = cv.getContext("2d");
    const g = x.createLinearGradient(0, 0, W * .4, Hh); g.addColorStop(0, "#5c0a17"); g.addColorStop(.55, "#1d0d10"); g.addColorStop(1, "#0d0b0a"); x.fillStyle = g; x.fillRect(0, 0, W, Hh);
    // soft cross pattern
    x.globalAlpha = .07; x.strokeStyle = "#f2b632"; x.lineWidth = 6; for (let i = 0; i < 6; i++) { const cx = 180 + (i % 3) * 360, cy = 300 + Math.floor(i / 3) * 1250; x.beginPath(); x.moveTo(cx - 60, cy); x.lineTo(cx + 60, cy); x.moveTo(cx, cy - 60); x.lineTo(cx, cy + 60); x.stroke(); } x.globalAlpha = 1;
    const M = 110, max = W - 2 * M; let y = 300;
    x.textBaseline = "alphabetic"; x.fillStyle = "#f2b632"; x.font = `800 34px ${SANS}`; x.fillText(String(c.label || "GE'EZ DAILY").toUpperCase(), M, y); y += 40;
    x.fillStyle = "#f2b632"; x.fillRect(M, y, 90, 6); y += 90;
    if (c.head) { const r = c.big ? fit(x, c.head, s => `900 ${s}px ${SANS}`, max, 1, 230, 120) : fit(x, c.head, s => `800 ${s}px ${SANS}`, max, 3, 64, 44); x.fillStyle = c.big ? "#f2b632" : "#fff"; r.l.forEach(l => { y += r.s * 1.1; x.fillText(l, M, y); }); y += 40; }
    if (c.geez) { const r = fit(x, c.geez, s => `${s}px ${GZ}`, max, 6, 96, 52); x.fillStyle = "#fff"; r.l.forEach(l => { y += r.s * 1.32; x.fillText(l, M, y); }); y += 26; }
    if (c.tr) { const r = fit(x, c.tr, s => `italic 500 ${s}px ${SANS}`, max, 3, 40, 30); x.fillStyle = "rgba(255,255,255,.7)"; r.l.forEach(l => { y += r.s * 1.3; x.fillText(l, M, y); }); y += 30; }
    if (c.text) { const room = Math.max(3, Math.floor((Hh - 420 - y) / 64)); const r = fit(x, (c.quote ? "“" + c.text + "”" : c.text), s => `500 ${s}px ${SANS}`, max, room, 54, 34); x.fillStyle = "#f6efe6"; r.l.forEach(l => { y += r.s * 1.38; x.fillText(l, M, y); }); y += 30; }
    if (c.cite) { x.font = `700 36px ${SANS}`; x.fillStyle = "#f2b632"; wrap(x, "— " + c.cite, max).slice(0, 2).forEach(l => { y += 50; x.fillText(l, M, y); }); }
    // footer
    x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(M, Hh - 250, max, 2);
    x.fillStyle = "#ff5a6e"; x.font = `64px ${GZ}`; x.fillText("ግዕዝ", M, Hh - 150);
    x.fillStyle = "#fff"; x.font = `800 38px ${SANS}`; x.fillText("Ge'ez Daily", M + 170, Hh - 168);
    x.fillStyle = "rgba(255,255,255,.65)"; x.font = `500 30px ${SANS}`; x.fillText("Learn Ge'ez, chant and the faith", M + 170, Hh - 124);
    return cv;
  }
  async function share(c) {
    const cv = await draw(c), blob = await new Promise(r => cv.toBlob(r, "image/png"));
    const file = new File([blob], "geez-daily.png", {type:"image/png"}), link = window.INVITE ? INVITE.link() : location.origin + location.pathname;
    try {
      if (navigator.canShare && navigator.canShare({files:[file]})) { await navigator.share({files:[file], text:"Ge'ez Daily " + link}); return "shared"; }
    } catch(e) { if (e && e.name === "AbortError") return "cancelled"; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "geez-daily.png"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return "saved";
  }
  // feed-card → share fields
  function fromCard(c) {
    const tr = window.__geez && c.geez ? __geez.translit(c.geez.replace(/[፡።፣፤]/g, " ").replace(/\s+/g, " ").trim()) : "";
    if (c.kind === "verse") return {label:"Ge'ez Bible", geez:c.geez, tr, text:c.text, cite:c.cite, quote:true};
    if (c.kind === "quote") return {label:"From the Fathers", text:c.text, cite:c.cite, quote:true};
    if (c.kind === "prayer") return {label:"Pray in Ge'ez", head:c.head, geez:c.lines.map(l => l[0]).join(" "), text:c.lines.map(l => l[1]).join(" "), cite:c.cite};
    return {label:c.label, geez:c.g, head:c.head, text:c.text};
  }
  return {share, draw, fromCard};
})();
