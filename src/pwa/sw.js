// Działanie bez internetu: najpierw sieć (świeża wersja), a bez sieci kopia z pamięci telefonu.
const CACHE = "storklift-v6";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./manifest-dark.webmanifest", "./manifest-pomost.webmanifest", "./manifest-brand.webmanifest", "./manifest-brand-dark.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).hostname.endsWith(".supabase.co")) return; // dane konta: zawsze z sieci, bez kopii w pamięci podręcznej
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}); return res; })
      .catch(() => caches.match(e.request).then((r) => r || (e.request.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
// minutnik przerw: dotknięcie powiadomienia „Koniec przerwy” otwiera aplikację
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => (ws.length ? ws[0].focus() : self.clients.openWindow("./"))));
});
