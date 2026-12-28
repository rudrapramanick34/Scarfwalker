/** Scarfwalker for iPhone, iPad and any other screen. Installed from the browser, no store needed. Votes and days only count in the installed app. */
import { scene } from "../live/scene.js";
const $ = q => document.querySelector(q), el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const box = localStorage, get = (k, or = null) => { try { return JSON.parse(box.getItem("sw-" + k)) ?? or; } catch { return or; } }, put = (k, v) => { try { v == null ? box.removeItem("sw-" + k) : box.setItem("sw-" + k, JSON.stringify(v)); } catch { } };
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches, API = document.body.dataset.api, KEY = document.body.dataset.key;
const FREE = [{ id: "desert", title: "The Desert", line: "The traveler wakes on a dune, wearing a red scarf. They don't remember putting it on." }, { id: "city", title: "The Drowned City", line: "Every window is lit. Nobody answers. The water only comes up to the ankles." }, { id: "space", title: "The Edge", line: "The road runs out. Something enormous is turning in the dark." }];
let start = Date.parse(document.body.dataset.start), road = null, at = 0, say = 0, busy = false, install = null, stage = null, awake = null;
const worlds = () => [...FREE, ...(road?.worlds || [])], started = () => Date.now() >= start, left = ms => { const s = Math.max(0, ms) / 6e4 | 0; return s >= 1440 ? `${s / 1440 | 0}d ${s % 1440 / 60 | 0}h` : `${s / 60 | 0}h ${s % 60}m`; };
const tell = t => { $("#say").textContent = t; clearTimeout(say); say = setTimeout(() => { $("#say").textContent = ""; }, 5000); };

// ---- the season. Answers that don't look right are refused.
const H24 = /^[0-9a-f]{24}$/, H64 = /^[0-9a-f]{64}$/;
const good = s => { if (!Array.isArray(s.worlds) || s.worlds.some(w => !/^[a-z0-9-]{1,40}$/.test(w.id) || !H64.test(w.key) || Object.values(w.files).some(f => !H24.test(f)))) throw new Error("bad season"); for (const p of [s.poll?.peek_a, s.poll?.peek_b]) if (p && (!H24.test(p.file) || !H64.test(p.key))) throw new Error("bad preview"); if (!["red", "blue", "gold"].includes(s.scarf)) s.scarf = "red"; return s; };
const call = async (fn, body = {}) => { const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("HTTP " + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };
const device = () => { let d = get("device"); if (!d) { d = crypto.randomUUID(); put("device", d); } return d; };
const save = s => { road = good(s); put("road", s); if (stage) stage.scarf = s.scarf; document.body.dataset.scarf = s.scarf; };
async function refresh() {
  try {
    if (installed && (started() || get("device"))) save(await call("walk", { device: device() }));
    else { const s = await call("season"), was = road; if (was) { s.walked = was.walked; s.scarf = was.scarf; if (s.poll && was.poll?.mine && was.poll.day === s.poll.day) { s.poll.mine = was.poll.mine; s.poll.percent_a = was.poll.percent_a; } } save(s); }
  } catch { return; }
  const id = shown?.id, l = worlds(); if (started() && l.length - 1 !== at && get("seen") !== l[l.length - 1].id) { at = l.length - 1; show(); } else at = Math.max(0, l.findIndex(w => w.id === id)); if (started()) put("seen", l[l.length - 1].id); labels(); flush();
}
const hex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
async function locked(name, key) { const r = await fetch(`../road/${name}.bin`); if (!r.ok) throw new Error("file"); const b = new Uint8Array(await r.arrayBuffer()), k = await crypto.subtle.importKey("raw", hex(key), "AES-GCM", false, ["decrypt"]); return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12))); }
async function picture(w, kind) { if (w.key) { const f = w.files[kind] || (kind.startsWith("dp") && w.files.dp); if (!f) throw new Error("file"); return locked(f, w.key); } const r = await fetch(kind.startsWith("live") ? `../live/${w.id}-${kind === "live" ? "phone" : "desktop"}.swlv` : `../get/scarfwalker-${w.id}-${kind.slice(0, 2) === "dp" ? "dp" : kind}.jpg`); if (!r.ok) throw new Error("file"); return new Uint8Array(await r.arrayBuffer()); }
const blob = b => new Blob([b], { type: "image/jpeg" }), decode = b => new Promise((ok, no) => { const u = URL.createObjectURL(blob(b)), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = no; i.src = u; });

// ---- counting. Without a yes these carry no number for this phone. Browsers that ask not to be tracked are left alone.
const quiet = navigator.globalPrivacyControl || navigator.doNotTrack === "1" || /^(localhost|127\.)/.test(location.hostname); let queue = [];
const note = (k, w, x) => { if (quiet) return; const e = { k }; if (w) e.w = w; if (x) e.x = x; queue.push(e); queue = queue.slice(-60); };
const flush = () => { if (quiet || !queue.length) return; const q = queue; queue = []; const b = { src: ios ? "iphone" : "webapp", info: { v: "1.0.0", l: (navigator.language || "").slice(0, 2).toLowerCase() }, events: q }; if (get("share")) b.device = device(); fetch(`${API}/rest/v1/rpc/log`, { method: "POST", keepalive: true, headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(b) }).catch(() => { queue = [...q, ...queue].slice(-60); }); };

// ---- the walk
const wide = () => innerWidth > innerHeight, canvas = $("#world"), calm = matchMedia("(prefers-reduced-motion:reduce)"); let shown = null, turn = 0, t = 100 + Math.random() * 400, last = 0;
// lifts the picture while the buttons show, so the traveler stands above them
const lift = () => { const up = wide() || document.body.classList.contains("bare") ? 0 : Math.max(0, Math.min(innerHeight * .34, innerHeight * .75 - $(".nav").getBoundingClientRect().top + 14)); for (const e of [canvas, $("#flat")]) e.style.transform = `translateY(${-up}px)`; };
const size = () => { const k = Math.min(devicePixelRatio || 1, 1000 / Math.min(innerWidth, innerHeight)); canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k); };
async function show() {
  const w = worlds()[at], me = ++turn; labels(); shown = w;
  try { const b = await picture(w, wide() ? "live-desktop" : "live"); if (String.fromCharCode(...b.slice(0, 4)) !== "SWLV") throw new Error("not a world"); const n = new DataView(b.buffer, b.byteOffset).getUint32(4); if (n > 4000) throw new Error("bad length"); const meta = JSON.parse(new TextDecoder().decode(b.slice(8, 8 + n))), img = await decode(b.slice(8 + n)); if (me !== turn) return; if (stage) stage.show(img, meta, calm.matches); else { const i = $("#flat"); i.src = URL.createObjectURL(blob(await picture(w, wide() ? "desktop" : "phone"))); i.hidden = false; canvas.hidden = true; } }
  catch (e) { if (me === turn) tell("Couldn't load this world. Check your connection."); note("error", null, String(e.name).slice(0, 40)); }
}
function frame(now) { requestAnimationFrame(frame); if (document.hidden || !stage) return; if (now - last < 30) return; const dt = Math.min(.1, (now - last) / 1000); last = now; if (!calm.matches) t += dt; else if (now % 1000 > 40 && !stage.walking) return; const d = new Date(); try { stage.draw(t, dt, d.getHours() + d.getMinutes() / 60); } catch { } }
async function light() { const [frag, man] = await Promise.all([fetch("../live/walk.frag").then(r => r.text()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "../live/walker.png"; })]); stage = scene(canvas, frag, man); stage.scarf = road?.scarf || "red"; }
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stage = null; }); canvas.addEventListener("webglcontextrestored", async () => { await light(); show(); });
async function bare(on) { document.body.classList.toggle("bare", on); lift(); try { if (on && navigator.wakeLock) awake = await navigator.wakeLock.request("screen"); else { await awake?.release(); awake = null; } } catch { } if (on && !get("bare")) { put("bare", 1); tell("Tap anywhere to bring the buttons back."); } }

// ---- words on the buttons
function labels() {
  const l = worlds(); at = Math.min(at, l.length - 1); const w = l[at], p = road?.poll; $("#title").textContent = w.title; $("#line").textContent = w.line; $("#count").textContent = `${at + 1} of ${l.length}`; canvas.setAttribute("aria-label", `${w.title}: a lone traveler in a ${road?.scarf || "red"} scarf, walking`); document.body.dataset.scarf = road?.scarf || "red";
  $("#clock").textContent = !started() ? "Season 1 in " + left(start - Date.now()) : road?.day ? "Season 1, day " + road.day : "Season 1"; $("#vote").textContent = p?.mine ? "You voted \u2713" : p?.day === 1 ? "Vote for day 1" : "Vote for tomorrow"; $("#add").hidden = installed; $("#save").className = installed ? "main" : ""; lift();
}
const go = by => { const n = worlds().length; at = (at + by + n) % n; show(); note("view", worlds()[at].id); };
const D = $("dialog"); function sheet(head, ...kids) { const x = el("button", "\u2715", "x"); x.setAttribute("aria-label", "Close"); x.onclick = () => D.close(); D.replaceChildren(el("h2", head), x, ...kids.filter(Boolean)); if (!D.open) D.showModal(); D.scrollTop = 0; }
const act = (...b) => { const d = el("div", null, "do"); d.append(...b.filter(Boolean).map(([t, f, main]) => { const e = el("button", t, main ? "main" : ""); e.onclick = f; return e; })); return d; };
D.addEventListener("click", e => { if (e.target === D) { const r = D.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left) D.close(); } });

const SHARE = "<svg width='20' height='22' viewBox='0 0 20 22' fill='none' stroke='currentColor' stroke-width='2' aria-hidden='true'><path d='M6 8H3v12h14V8h-3M10 14V2M6 6l4-4 4 4'/></svg>";
function add() {
  if (install) { const q = install; install = null; q.prompt().catch(add); return; } const o = el("ol"), step = (a, svg, b) => { const i = el("li", a); if (svg) i.insertAdjacentHTML("beforeend", svg); i.append(b || ""); o.append(i); };
  if (ios) { step("Open this page in Safari, if you aren't there already."); step("Tap the Share button ", SHARE, " in Safari."); step("Choose Add to Home Screen, then tap Add."); step("Open Scarfwalker from your Home Screen."); } else { step("Open your browser's menu."); step("Choose Install app, or Add to Home Screen."); step("Open Scarfwalker from there."); }
  sheet("Put it on your Home Screen", el("p", "It's free and takes a few seconds. In the installed app you can vote and earn your scarf."), o, act(["Got it", () => D.close(), 1]));
}
async function keep(w, kind, name, what) {
  if (busy) return; busy = true; const b = $("#save"), was = b.textContent; b.textContent = "Getting it\u2026";
  try { const file = new File([blob(await picture(w, kind))], name, { type: "image/jpeg" }); busy = false; b.textContent = was; if (navigator.canShare?.({ files: [file] }) && (ios || navigator.maxTouchPoints)) { const send = () => navigator.share({ files: [file] }).then(() => { note(what, w.id, "photos"); D.close(); after(kind); }); try { await send(); } catch (e) { if (e.name === "NotAllowedError") sheet("Your picture is ready", act(["Save it", () => send().catch(() => { }), 1])); else if (e.name !== "AbortError") throw e; } }
    else { const a = el("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); note(what, w.id, "file"); tell("Saved. Look in your downloads."); } }
  catch { busy = false; b.textContent = was; tell("That didn't work. Check your connection and try again."); }
}
const after = kind => { if (kind.startsWith("dp")) return tell("Now choose it as your profile picture."); if (!ios) return; const o = el("ol"); for (const s of ["Open Photos and tap the picture.", "Tap the Share button, then Use as Wallpaper.", "Tap Add."]) o.append(el("li", s)); sheet("Now put it on your screen", o, act(["Got it", () => { D.close(); ask(); }, 1])); };
const need = () => sheet("Install it to vote", el("p", "Votes and walked days only count in the installed app, so each phone gets one vote. It's free."), act(["Show me how", add, 1], ["Not now", () => D.close()]));
function ask() { if (get("share") !== null || quiet || !installed) return; const set = v => () => { put("share", v); D.close(); tell(v ? "Thank you." : "OK, only totals."); }; sheet("Help us make it better?", el("p", "Say yes and we link what you do in the app to this phone's random number: worlds you view, save and vote for. It never includes your name, contacts, photos or location."), el("p", "Say no and we only add to plain totals. You can change this any time under ?."), act(["Yes, share", set(true), 1], ["No thanks", set(false)])); }
function vote() {
  const p = road?.poll; if (!p || Date.parse(p.closes) <= Date.now()) return sheet("No vote right now", el("p", "Voting opens again soon. Check your internet connection, then look again."), act(["Look again", async () => { await refresh(); if (road?.poll && Date.parse(road.poll.closes) > Date.now()) vote(); else tell("Not open yet."); }, 1]));
  if (!p.mine) note("vote_open"); const two = el("div", null, "two");
  for (const k of ["a", "b"]) { const on = p.mine === k, d = el("div", null, on ? "on" : ""), i = el("img"), b = el("button", on ? "\u2713 Your vote" : p.mine ? "Switch" : "Vote", "main"); i.alt = "Preview: " + p[k]; b.setAttribute("aria-label", (on ? "Your vote: " : "Vote: ") + p[k]); const peek = p["peek_" + k]; if (peek) locked(peek.file, peek.key).then(x => { i.src = URL.createObjectURL(blob(x)); }).catch(() => { });
    b.onclick = async () => { if (on) return; if (!installed) return need(); b.disabled = true; b.textContent = "Voting\u2026"; try { save(await call("vote", { device: device(), day: p.day, path: k })); labels(); vote(); } catch { b.disabled = false; b.textContent = "Vote"; tell("Your vote didn't go through. Check your connection."); } }; d.append(i, el("b", p[k])); if (p.mine) d.append(el("strong", (k === "a" ? p.percent_a : 100 - p.percent_a) + "%")); d.append(b); two.append(d); }
  sheet(p.mine ? "Your vote is in" : "Where should they go?", el("p", `${p.day === 1 ? "This picks the first world of Season 1." : "This picks tomorrow's world."} Voting closes in ${left(Date.parse(p.closes) - Date.now())}.`), two, el("p", p.mine ? "Changed your mind? You can switch until voting closes." : "The road that loses is never released."));
}
function scarf() {
  const w = worlds()[at], s = road?.scarf || "red", n = road?.walked || 0, kind = !w.key || s === "red" ? "dp" : "dp-" + s, goal = n >= 7 ? 30 : 7; note("scarf_open"); const i = el("img", null, "dp"); i.alt = w.title + " profile picture"; picture(w, kind).then(b => { i.src = URL.createObjectURL(blob(b)); }).catch(() => { }); const bar = el("progress"); bar.max = goal; bar.value = n; bar.setAttribute("aria-label", "Days walked");
  sheet(`Your ${s} scarf`, i, bar, el("p", !installed ? "Install the app to start walking. 7 days earns the blue scarf, 30 days the gold." : !started() ? `Season 1 starts in ${left(start - Date.now())}. Open the app once a day to walk: 7 days earns the blue scarf.` : n >= 30 ? "You walked all 30 days. The gold scarf is yours." : `${n} ${n === 1 ? "day" : "days"} walked. ${goal - n} more for the ${goal === 7 ? "blue" : "gold"} scarf.`), !w.key && s !== "red" && el("p", `This early world only comes in red. Pick a Season 1 world to wear ${s}.`), act(["Save as profile picture", () => keep(w, kind, `scarfwalker-${w.id}-profile.jpg`, "save_dp"), 1], !installed && ["Install the app", add]));
}
function help() {
  note("help"); const k = []; for (const [a, b] of [["1. Watch them walk", "Tap the picture to hide the buttons. Good for a desk stand or by your bed: the screen stays on."], ["2. Save the wallpaper", ios ? "Apple doesn't let any app change your wallpaper or make it move, so save the picture and set it in Photos." : "Save the picture, then set it as your wallpaper."], ["3. Vote for tomorrow", "Two roads, one vote. The winner becomes the next world."], ["4. Come back every day", "Each day you open the installed app counts as a day walked. 7 days earns the blue scarf, 30 days the gold."]]) k.push(el("h3", a), el("p", b));
  const on = get("share"); sheet("How it works", ...k, act(["Got it", () => D.close(), 1], !installed && ["Install the app", add], on !== null && [on ? "Stop sharing my activity" : "Share my activity", () => { put("share", !on); D.close(); tell(on ? "OK, only totals." : "Thank you."); }], get("device") && ["Delete my data", erase], ["Privacy", () => { location.href = "../privacy.html"; }]));
}
const erase = () => sheet("Delete your data?", el("p", "This deletes your votes, days and shared activity. Your scarf goes back to red. It can't be undone."), act(["Delete them", async () => { try { await call("forget", { device: get("device") }); for (const k of ["device", "share", "road"]) put(k, null); road = null; queue = []; D.close(); await refresh(); if (stage) stage.scarf = "red"; labels(); tell("Deleted."); } catch { tell("Couldn't delete them. Check your connection."); } }, 1], ["Keep them", () => D.close()]));

$("#back").onclick = () => go(-1); $("#next").onclick = () => go(1); $("#save").onclick = () => { const w = worlds()[at]; keep(w, wide() ? "desktop" : "phone", `scarfwalker-${w.id}.jpg`, "set"); }; $("#add").onclick = add; $("#vote").onclick = vote; $("#scarf").onclick = scarf; $("#help").onclick = help; $("#hide").onclick = () => bare(true);
let down = null; canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; }); canvas.addEventListener("pointerup", e => { if (!down) return; const x = e.clientX - down[0], y = e.clientY - down[1]; down = null; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) go(x < 0 ? 1 : -1); else if (Math.hypot(x, y) < 12) bare(!document.body.classList.contains("bare")); });
addEventListener("keydown", e => { if (D.open) return; if (e.key === "Escape") bare(false); if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); }); addEventListener("beforeinstallprompt", e => { e.preventDefault(); install = e; });
let was = wide(); addEventListener("resize", () => { size(); lift(); if (was !== wide()) { was = wide(); show(); } }); let seen = Date.now(); document.addEventListener("visibilitychange", () => { if (document.hidden) return flush(); if (Date.now() - seen > 6e4) { seen = Date.now(); note("open"); refresh(); } }); setInterval(labels, 30000);
(async () => {
  try { const s = get("road"); if (s) save(s); } catch { put("road", null); } at = started() ? worlds().length - 1 : 0; size(); labels(); try { await light(); } catch (e) { stage = null; note("error", null, "no webgl"); } requestAnimationFrame(frame); note("open"); await show(); await refresh(); $("body").classList.add("ready");
  if (installed && !get("met")) { put("met", 1); help(); } if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
})();
