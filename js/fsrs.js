// FSRS-5 spaced repetition scheduler (Free Spaced Repetition Scheduler, open-spaced-repetition project, MIT).
// Written from the published formulas with the default parameters; no network, no dependencies.
// A card is {s: stability in days, d: difficulty 1–10, last: ms of last review, due: ms, reps, lapses}.
// Ratings: 1 Again (forgot), 2 Hard, 3 Good, 4 Easy. Target retention 90%: the next review is when recall
// probability is predicted to fall to 0.9.
var FSRS = (function(){
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5, FACTOR = 19 / 81, RETAIN = 0.9, DAY = 864e5, MAX_DAYS = 3650;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const retrievability = (days, s) => Math.pow(1 + FACTOR * days / s, DECAY);
  const interval = s => clamp(Math.round(s / FACTOR * (Math.pow(RETAIN, 1 / DECAY) - 1)), 1, MAX_DAYS);
  const d0 = g => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);
  function nextD(d, g) { const dp = d + (-W[6] * (g - 3)) * (10 - d) / 9; return clamp(W[7] * d0(4) + (1 - W[7]) * dp, 1, 10); }
  function recallS(d, s, r, g) { return s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1) + 1); }
  function forgetS(d, s, r) { return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r))); }
  const shortS = (s, g) => s * Math.exp(W[17] * (g - 3 + W[18]));
  function next(card, g, now) {
    now = now || Date.now(); g = clamp(Math.round(g), 1, 4);
    let c = card && card.s ? Object.assign({}, card) : null;
    if (!c) c = {s:W[g - 1], d:d0(g), reps:0, lapses:0};
    else {
      const days = Math.max(0, (now - (c.last || now)) / DAY);
      if (days < 1) c.s = shortS(c.s, g); // reviewed again the same day
      else { const r = retrievability(days, c.s); c.s = g === 1 ? forgetS(c.d, c.s, r) : recallS(c.d, c.s, r, g); }
      c.d = nextD(c.d, g);
    }
    c.s = clamp(c.s, 0.1, 36500); c.reps = (c.reps || 0) + 1; if (g === 1) c.lapses = (c.lapses || 0) + 1;
    c.last = now; c.due = now + (g === 1 ? 10 * 60e3 : interval(c.s) * DAY); // a forgotten item comes back in 10 minutes
    return c;
  }
  // Old Leitner boxes {b, due} → an FSRS card with the stability the box implied.
  function fromBox(r, now) { const days = [0, 1, 3, 7, 16, 35][r.b || 0] || 1, last = Math.max((r.due || now) - days * DAY, now - (days + 60) * DAY); return {s:days, d:5, last, due:r.due || now, reps:r.b || 0, lapses:0}; }
  const recall = (card, now) => card && card.s ? retrievability(Math.max(0, ((now || Date.now()) - card.last) / DAY), card.s) : 0;
  return {next, fromBox, recall, interval, _W:W};
})();
