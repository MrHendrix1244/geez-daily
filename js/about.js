// About, privacy and help: one screen reachable from Me. Every statement here describes what the code actually does;
// update it whenever a feature changes what is stored or which outside service is contacted.
var ABOUT = (function(){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const sec = (id, title, body) => `<details class="card" id="ab_${id}" style="margin:8px 0"><summary style="cursor:pointer;font-weight:700;font-size:17px">${title}</summary><div style="margin-top:8px;line-height:1.55">${body}</div></details>`;
  const ul = items => `<ul style="padding-left:20px;margin:6px 0">${items.map(i => `<li style="margin:4px 0">${i}</li>`).join("")}</ul>`;
  function html() {
    const contact = (window.GEEZ_CONFIG || {}).contact || "";
    return `<h2 style="margin:0 0 4px">About Ge'ez Daily</h2>
      <p class="note" style="margin:0 0 12px">A free app for learning Ge'ez, zema and the faith of the Ethiopian Orthodox Tewahedo Church. It is an independent project, not run by the Church. Teaching content comes from the sources named beside it; ask your priest when anything is unclear.</p>
      ${sec("privacy", "Privacy: what is stored and who sees it", `
        <p style="margin:0"><b>No ads, no analytics, no tracking, nothing sold.</b></p>
        <p><b>Without an account</b>, everything stays on this phone: your progress, settings, kept recordings and saved lessons. Nothing is sent anywhere.</p>
        <p style="margin-bottom:0"><b>With an account</b>, the following is stored on the app's server (Supabase):</p>
        ${ul([
          "Your email: used only to sign in. Other users never see it.",
          "Your name, username, photo and short bio: seen by other members.",
          "Your birth year: seen only by you and the app admin. Under 18s can message only their classmates and priests.",
          "Messages, voice notes, photos and practice videos: seen only by the people in that chat.",
          "Lessons, tries you send and your priest's feedback: seen by you and your priest.",
          "Your Sing-screen scores on a priest's lesson (numbers per line, no recordings): seen by you and the priest who made the lesson. Turn it off on the Sing screen → Options → Stop sharing.",
          "Your learning progress, for use on your other devices: seen only by you. This includes words you add to a mezmur.",
          "Posts and comments: seen by members."])}
        <p><b>Microphone and camera</b> are used only while you record or are in a call. Pitch is analysed on this phone. A recording leaves the phone only when you send it. Recordings are never used to train AI.</p>
        <p><b>Checking the app's feedback.</b> Priests can rate takes sent to them, without seeing the app's estimate. You can choose to share the app's estimate (numbers only) with a take. The admin compares the two to see how reliable the estimate is. No recordings are used for this.</p>
        <p style="margin-bottom:0"><b>Other services the app contacts</b>:</p>
        ${ul([
          "YouTube: feed videos play in YouTube's player (privacy-enhanced mode). When you play one, YouTube's own privacy policy applies.",
          "ethiopianorthodox.org: chant recordings are played straight from their site when you open Known zemas.",
          "Google Fonts: the app's fonts load from Google when it opens.",
          "Cloudflare: helps connect voice and video calls. The call itself goes between the two phones.",
          "Your browser's notification service, only if you turn notifications on.",
          "GitHub Pages: hosts the app itself."])}
        <p style="margin-bottom:0"><b>Deleting</b>: Account → Delete my account (<button data-account="1" style="border:0;background:none;padding:0;color:var(--red);font:inherit;text-decoration:underline;cursor:pointer">open Account</button>) removes your account, your files and everything linked to you. Words you wrote for chants and priests' ratings stay without your name. To clear this phone only, sign out and clear this site's data in your browser settings.</p>
        ${contact ? `<p style="margin-bottom:0">Questions: <a href="mailto:${esc(contact)}">${esc(contact)}</a></p>` : ""}`)}
      ${sec("help", "Help: how the app is laid out", ul([
          "<b>Home</b>: the video feed. Tap 🎓 Learn &amp; Practise on a chant video to loop it, slow it down and sing along. ⋯ More has playlists, Start over and Not interested.",
          "<b>Zema</b>: today's practice plan, Known zemas (sing along with real recordings and get an estimate), My takes, Saved lessons, and lessons from your priest.",
          "<b>Create</b>: post a video or photo, record a reference, or (priests) assign a lesson.",
          "<b>Learn</b>: Today's plan, the Ge'ez course with reviews, Library, Theology, Calendar and Classes.",
          "<b>Me</b>: profile and account, progress, saved videos, history, messages and feed settings.",
          "<b>Your priest</b>: in Messages, find your priest and send a request, or join their class with a class code. Then lessons, feedback and practice videos appear."]))}
      ${sec("estimates", "How far to trust the singing estimate", `<p style="margin:0">The app compares your melody with the recording: how close each part of the line is in pitch (75 % of the score) and whether you hold and move on where the singer does (25 %). Singing in your own key or at your own overall speed does not lower it. It does not judge pronunciation, ornaments or whether you sang the right zema for the day.</p>
        <p>On about 100 lines from real recordings, versions sung back in other keys, slower, faster or through a noisy phone scored 82–88 on average; a different melody scored about 35. Those were altered copies of the same singer, not students, so it is a practice aid, not a grade: your priest's judgement comes first. The admin is checking how well it agrees with priests.</p>
        <p style="margin-bottom:0">Many recordings begin with a few spoken words. The app finds where the chant starts and begins line 1 there. If it cuts too much, open Options on the Sing screen and tap "Include the opening".</p>
        <p style="margin-bottom:0"><b>Mezmur.</b> The Mezmur recordings have a choir with drums and instruments, where the voice detector finds a pitch in only 5–33 % of a song. Their melody lines are measured with a method made for music with accompaniment (it follows the strongest melody). Where the detector was sure, the two agreed on the note in 94–98 % of moments, often an octave apart (choirs sing men and women an octave apart; scoring allows for that). During instrumental breaks the line follows the instruments. Lines are cut every 6–12 seconds and do not follow the words.</p>`)}
      ${sec("offline", "Using it with weak or no internet", ul([
          "After the first visit the app opens without internet.",
          "The Ge'ez course, theology, calendar and My takes work offline. Library books work offline once you have opened them.",
          "Save a priest's lesson (⬇ Save on the lesson) to practise it offline.",
          "Feed videos, messages and Known zemas need internet. Feed settings → low-data mode uses smaller pictures."]))}
      ${sec("problems", "Something isn't working", ul([
          "No sound when recording: allow the microphone for this site in your browser settings, then reload.",
          "On iPhone: add the app to the Home Screen (Share → Add to Home Screen) for notifications and a full-screen app.",
          "Old version showing: close the app completely and open it again; it updates itself.",
          "Something harmful: long-press a message → Report; on a video, ⋯ More → Report; on a comment, Report. The admin reviews reports."]))}
      <p class="note" style="margin-top:12px" id="ab_ver"></p>`;
  }
  function open(section) {
    let el = document.getElementById("aboutOv"); if (el) el.remove();
    el = document.createElement("div"); el.id = "aboutOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "About, privacy and help");
    el.style.cssText = "position:fixed;inset:0;z-index:85;background:var(--bg);color:var(--ink);overflow:auto";
    el.innerHTML = `<div style="max-width:640px;margin:0 auto;padding:16px 16px 40px"><button class="btn ghost" data-abclose="1" style="min-height:40px;margin-bottom:10px">‹ Back</button>${html()}</div>`;
    el.addEventListener("click", e => { if (e.target.closest("[data-abclose],[data-account]")) el.remove(); });
    document.body.appendChild(el);
    if (section) { const d = document.getElementById("ab_" + section); if (d) { d.open = true; d.scrollIntoView(); } }
    const b = el.querySelector("[data-abclose]"); if (b) b.focus();
    try { caches.keys().then(k => { const v = k.find(x => /^geez-daily-v\d+$/.test(x)), n = document.getElementById("ab_ver"); if (v && n) n.textContent = "Version " + v.replace("geez-daily-", ""); }); } catch(e) {}
  }
  document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-about]"); if (t) open(t.dataset.about); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { const el = document.getElementById("aboutOv"); if (el) el.remove(); } });
  // ---- install as an app ----
  let deferred = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; if (window.__geezRerender) window.__geezRerender(); });
  window.addEventListener("appinstalled", () => { deferred = null; if (window.__geezRerender) window.__geezRerender(); });
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // what the Me row should offer: "prompt" (one tap), "ios" (instructions), or "" (installed / not possible)
  const installMode = () => standalone() ? "" : deferred ? "prompt" : ios() ? "ios" : "";
  async function install() {
    if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch(e) {} deferred = null; if (window.__geezRerender) window.__geezRerender(); return; }
    if (ios()) {
      let el = document.getElementById("instOv"); if (el) el.remove();
      el = document.createElement("div"); el.id = "instOv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Add to Home Screen");
      el.style.cssText = "position:fixed;inset:0;z-index:85;background:rgba(0,0,0,.45);display:grid;align-items:end";
      el.innerHTML = `<div style="background:var(--bg);color:var(--ink);border-radius:24px 24px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom,0px) + 24px);max-width:560px;width:100%;margin:0 auto">
        <h2 style="margin:0 0 8px">Add Ge'ez Daily to your Home Screen</h2>
        <ol style="padding-left:22px;line-height:1.6;margin:0 0 12px"><li>Open this page in <b>Safari</b> (not inside another app).</li><li>Tap <b>Share</b> (the square with an arrow, at the bottom or top).</li><li>Scroll and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open the app from the new icon. Notifications work only from there.</li></ol>
        <button class="btn wide" data-instclose="1">OK</button></div>`;
      el.addEventListener("click", e => { if (e.target === el || e.target.closest("[data-instclose]")) el.remove(); });
      document.body.appendChild(el); el.querySelector("[data-instclose]").focus();
    }
  }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-install]")) install(); });
  return {open, html, installMode, install};
})();
