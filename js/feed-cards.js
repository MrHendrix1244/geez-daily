// Faith cards for the For You feed: Fathers' quotes, deep-theology teasers, saints, Ge'ez verses and prayers,
// church history, reading plans and Library books. Built from the app's own vetted content (theo.js, theo-deep.js,
// data.js, feed-verses.js, books/en/index.json). Each card is a feed item: {id, card:{...}, cat:"faith", title}.
var FEED_CARDS = (function(){
  const strip = h => String(h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const cut = (s, n) => s.length > n ? s.slice(0, s.lastIndexOf(" ", n)) + "…" : s;
  let cache = null, booksAdded = false;
  function build() {
    const D = window.D || {}, out = [];
    const add = (id, c) => out.push({id:"tc_" + id, cat:"faith", title:c.head || c.cite || "", card:c});
    (D.theo || []).forEach(t => {
      add("tp_" + t.id, {kind:"topic", label:t.lvl === "deep" ? "DEEP THEOLOGY" : "THEOLOGY", g:t.g, head:t.t, text:cut(strip(t.sum), 320), more:{topic:t.id}, moreLabel:"Read the whole topic"});
      (t.fathers || []).forEach((q, k) => add("q_" + t.id + "_" + k, {kind:"quote", label:"FROM THE SOURCES", text:strip(q[0]), cite:q[1], ev:q[2], more:{topic:t.id}, moreLabel:"In context: " + t.t}));
      (t.read || []).slice(0, 1).forEach(r => add("rd_" + t.id, {kind:"book", label:"READ THE SOURCE", head:r[0], text:"Part of the topic “" + t.t + "”. The full text is in your Library, with contents and search.", more:{rd:r[1]}, moreLabel:"Open in Library"}));
    });
    (D.fathers || []).forEach((f, k) => add("f_" + k, {kind:"father", label:"CHURCH FATHER", g:f.g, head:f.n, sub:f.d, text:strip(f.why), more:{tab:"theo"}, moreLabel:"More Church Fathers"}));
    Object.entries(D.saints || {}).forEach(([k, s]) => add("s_" + k, {kind:"saint", label:"SAINT", g:s.g, head:s.n, text:cut(strip(s.b), 320), more:{tab:"lib"}, moreLabel:"Saints in the Library"}));
    (D.texts || []).forEach(t => add("tx_" + t.id, {kind:"prayer", label:"PRAY IN GE'EZ", g:t.g, head:t.en, lines:t.lines.slice(0, 4), cite:t.src, more:{tab:"lib"}, moreLabel:"Practise this text"}));
    (D.timeline || []).forEach((t, k) => add("h_" + k, {kind:"history", label:"CHURCH HISTORY", head:(t[0] < 1000 ? "c. " : "") + t[0], text:strip(t[1]), ev:{H:"Historical", T:"Tradition", S:"Scripture"}[t[2]] || "", more:{tab:"lib"}, moreLabel:"Full timeline"}));
    (D.plans || []).forEach((p, k) => add("pl_" + k, {kind:"plan", label:"READING PLAN", head:p.t, text:p.d, list:p.items.map(i => i[0]).slice(0, 6), more:{tab:"theo"}, moreLabel:"Start the plan"}));
    (window.FEED_VERSES || []).forEach(v => add("v_" + v[0] + "_" + v[2] + "_" + v[3], {kind:"verse", label:"GE'EZ BIBLE", geez:v[4], text:v[5], cite:v[1] + " " + v[2] + ":" + v[3], more:{rd:"geez:" + v[0]}, moreLabel:"Read " + v[1] + " in Ge'ez"}));
    return out;
  }
  function books() { // Library books arrive once the reader's index has loaded
    const ix = window.READER && READER.idx && READER.idx("en");
    if (!Array.isArray(ix) || booksAdded) return [];
    booksAdded = true;
    return ix.map(b => ({id:"tc_bk_" + b.id, cat:"faith", title:b.t, card:{kind:"book", label:"FROM YOUR LIBRARY", head:b.t, text:(b.note ? b.note + " " : "") + Math.round(b.w / 1000) + "k words · about " + Math.max(1, Math.round(b.w / 230 / 60)) + " h of reading. " + b.shelf + ".", more:{rd:"en:" + b.id}, moreLabel:"Start reading"}}));
  }
  return function() { if (!cache) cache = build(); const more = books(); if (more.length) cache = cache.concat(more); return cache; };
})();
