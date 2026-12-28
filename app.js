"use strict";
const clock = document.querySelector("[data-start]");
if (clock) {
  const start = Date.parse(clock.dataset.start), label = clock.querySelector("span"), big = clock.querySelector("b");
  const tick = () => {
    let s = Math.floor((start - Date.now()) / 1000);
    if (s <= 0) { label.textContent = "Season 1"; big.textContent = "Starting now"; return; }
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    big.textContent = `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
    setTimeout(tick, 1000 * (60 - new Date().getSeconds()));
  };
  tick();
  const when = document.querySelector("[data-when]");
  if (when) when.textContent = new Date(start).toLocaleString("en", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }) + ", your time";
}

// Plain totals only: which button, which wallpaper, which kind of site sent you. No cookie, no id. Off when the browser asks not to be tracked.
const home = document.querySelector("#today"), quiet = navigator.globalPrivacyControl || navigator.doNotTrack === "1" || /^(localhost|127\.)/.test(location.hostname);
const count = (k, w, x) => { if (!home || quiet) return; const e = { k }; if (w) e.w = w; if (x) e.x = x; fetch(home.dataset.api + "/rest/v1/rpc/log", { method: "POST", keepalive: true, headers: { apikey: home.dataset.key, "Content-Type": "application/json" }, body: JSON.stringify({ src: "site", info: { l: (navigator.language || "").slice(0, 2).toLowerCase(), v: "" }, events: [e] }) }).catch(() => {}); };
if (home) {
  const r = document.referrer, tag = new URLSearchParams(location.search).get("from") || "", known = ["instagram", "youtube", "facebook", "reddit", "pinterest", "threads", "whatsapp", "google", "bing"];
  if (!r.startsWith(location.origin)) { let host = ""; try { host = new URL(r).hostname; } catch {} count("visit", null, known.find(n => n === tag.toLowerCase()) || known.find(n => host.includes(n)) || (host ? "other site" : "direct")); }
  document.addEventListener("click", ev => {
    const a = ev.target.closest("a[download],a[href='walk/'],[data-scarf],[data-get]"); if (!a) return;
    if (a.getAttribute("href") === "walk/") return count("get_app", null, "iphone"); if (a.dataset.scarf) return count("scarf_try", null, a.dataset.scarf); if (a.dataset.get) return count("download", home.dataset.world, a.dataset.get);
    if (/\.(apk|exe)$/.test(a.href)) return count("get_app", null, a.href.endsWith("exe") ? "windows" : "android"); const m = a.href.match(/scarfwalker-([a-z]+)-(phone|desktop|dp)\.jpg$/); if (m) count("download", m[1], m[2]);
  });
}

// Live season: today's world and tomorrow's two roads. Pictures arrive locked; the server hands out a key only when a world is released.
const today = document.querySelector("#today");
if (today) (async () => {
  const { api, key } = today.dataset, $ = (q, el = document) => el.querySelector(q);
  const r = await fetch(api + "/rest/v1/rpc/season", { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: "{}" });
  if (!r.ok) return;
  const s = await r.json();
  const unlock = async (file, hex) => {
    const box = new Uint8Array(await (await fetch(`road/${file}.bin`)).arrayBuffer());
    const k = await crypto.subtle.importKey("raw", Uint8Array.from(hex.match(/../g), h => parseInt(h, 16)), "AES-GCM", false, ["decrypt"]);
    return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: box.slice(0, 12) }, k, box.slice(12))], { type: "image/jpeg" }));
  };
  if (s.poll) {
    for (const p of ["a", "b"]) {
      const card = $(`[data-${p}]`); $("b", card).textContent = s.poll[p]; const peek = s.poll["peek_" + p]; if (!peek) continue;
      unlock(peek.file, peek.key).then(u => { const i = $("img", card); i.src = u; i.alt = "Preview: " + s.poll[p]; i.hidden = false; }).catch(() => {});
    }
    const end = new Date(s.poll.closes).toLocaleString("en", { weekday: "long", hour: "numeric", minute: "2-digit" });
    $("[data-poll]").textContent = `The road with the most votes becomes ${s.poll.day === 1 ? "the first wallpaper of Season 1" : "the next wallpaper"}. The other is never released. Voting closes ${end}, your time.`;
  }
  const w = s.worlds[s.worlds.length - 1];
  if (!w) return;
  const open = kind => unlock(w.files[kind], w.key);
  $(".tag", today).textContent = `Season 1, day ${w.day}`; $("h2", today).textContent = w.title; $(".line", today).textContent = w.line;
  const img = $("img", today); img.alt = w.title; img.src = await open("phone"); today.dataset.world = w.id; today.hidden = false;
  const note = $("[data-note]", today);
  today.querySelectorAll("[data-get]").forEach(b => b.addEventListener("click", async () => {
    note.textContent = "Getting your wallpaper\u2026";
    try { const a = document.createElement("a"); a.href = await open(b.dataset.get); a.download = `scarfwalker-${w.id}-${b.dataset.get}.jpg`; a.click(); note.textContent = "Saved. Look in your downloads."; }
    catch { note.textContent = "That didn't work. Check your connection and try again."; }
  }));
})().catch(() => {});

// Put the app for this device first.
const mine = /Android/.test(navigator.userAgent) ? "android" : /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "iphone" : /Windows/.test(navigator.userAgent) ? "windows" : "", card = mine && document.querySelector(`[data-os=${mine}]`);
if (card) { card.parentNode.prepend(card); card.classList.add("mine"); }
