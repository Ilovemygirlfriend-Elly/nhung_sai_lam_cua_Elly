/* Service Worker của NYCkipedia: chỉ lưu "khung trang" (HTML, biểu tượng, manifest).
   Không bao giờ lưu dữ liệu, ảnh riêng tư, nhạc hay phản hồi từ Supabase:
   mọi yêu cầu khác tên miền (Supabase, CDN, font) đều bỏ qua và đi thẳng ra mạng. */
const VERSION = "nyc-shell-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "favicon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.headers.has("authorization") || url.pathname.endsWith("/sw.js")) return;
  // Mở trang: ưu tiên mạng (luôn có bản mới nhất), mất mạng thì dùng khung đã lưu
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put("index.html", copy)); }
      return res;
    }).catch(() => caches.match("index.html").then(r => r || caches.match("./"))));
    return;
  }
  // Biểu tượng, manifest: dùng bản đã lưu và cập nhật ngầm
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok && SHELL.some(s => url.pathname.endsWith(s.replace("./", "")))) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
