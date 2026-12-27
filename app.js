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
