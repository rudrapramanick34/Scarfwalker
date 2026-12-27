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

// Live season: today's world and tomorrow's two roads. Pictures arrive locked; the server hands out a key only when a world is released.
const today = document.querySelector("#today");
if (today) (async () => {
  const { api, key } = today.dataset, $ = (q, el = document) => el.querySelector(q);
  const r = await fetch(api + "/rest/v1/rpc/season", { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: "{}" });
  if (!r.ok) return;
  const s = await r.json();
  if (s.poll) {
    $("[data-a]").textContent = s.poll.a; $("[data-b]").textContent = s.poll.b;
    const end = new Date(s.poll.closes).toLocaleString("en", { weekday: "long", hour: "numeric", minute: "2-digit" });
    $("[data-poll]").textContent = `The road with the most votes becomes ${s.poll.day === 1 ? "the first wallpaper of Season 1" : "the next wallpaper"}. The other is never released. Voting closes ${end}, your time.`;
  }
  const w = s.worlds[s.worlds.length - 1];
  if (!w) return;
  const open = async kind => {
    const box = new Uint8Array(await (await fetch(`road/${w.files[kind]}.bin`)).arrayBuffer());
    const k = await crypto.subtle.importKey("raw", Uint8Array.from(w.key.match(/../g), h => parseInt(h, 16)), "AES-GCM", false, ["decrypt"]);
    return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: box.slice(0, 12) }, k, box.slice(12))], { type: "image/jpeg" }));
  };
  $(".tag", today).textContent = `Season 1, day ${w.day}`; $("h2", today).textContent = w.title; $(".line", today).textContent = w.line;
  const img = $("img", today); img.alt = w.title; img.src = await open("phone"); today.hidden = false;
  const note = $("[data-note]", today);
  today.querySelectorAll("[data-get]").forEach(b => b.addEventListener("click", async () => {
    note.textContent = "Getting your wallpaper\u2026";
    try { const a = document.createElement("a"); a.href = await open(b.dataset.get); a.download = `scarfwalker-${w.id}-${b.dataset.get}.jpg`; a.click(); note.textContent = "Saved. Look in your downloads."; }
    catch { note.textContent = "That didn't work. Check your connection and try again."; }
  }));
})().catch(() => {});
