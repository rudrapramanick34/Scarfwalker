"use strict";
// Keeps the app working without internet. Locked pictures never change, so they come from the phone first; everything else asks the site first.
const NOW = "walk-1", BASE = ["./", "walk.css", "walk.js", "../live/scene.js", "../live/walk.frag", "../live/walker.png", "../live/desert-phone.swlv", "../fonts/big-shoulders.woff2", "../fonts/hanken-grotesk.woff2", "../img/icon-180.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(NOW).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("walk-") && n !== NOW).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NOW), had = await c.match(e.request, { ignoreSearch: true }); if (had && /\/road\/[0-9a-f]{24}\.bin$/.test(u.pathname)) return had;
    try { const r = await fetch(e.request); if (r.ok && r.status === 200) { await c.put(e.request, r.clone()); if (u.pathname.includes("/road/")) { const old = (await c.keys()).filter(q => q.url.includes("/road/")); for (const q of old.slice(0, -24)) await c.delete(q); } } return r; } catch (x) { if (had) return had; throw x; }
  })());
});
