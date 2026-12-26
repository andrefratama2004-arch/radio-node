const CACHE_NAME = "jbradio-pwa-v13";
const STATIC_ASSETS = ["./", "./index.html", "./style.css", "./app.js", "./mini-studio.js", "./jbradio-logo.png", "./app-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Jangan pernah cache request API atau live audio stream
  if (
    event.request.method !== "GET" ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/uploads/") ||
    url.hostname.includes("jogjabelajar.org")
  ) {
    return;
  }

  // Network-first (no-store untuk halaman HTML agar PWA selalu langsung dapat tampilan terbaru)
  const reqToFetch =
    event.request.mode === "navigate"
      ? new Request(event.request.url, { cache: "no-store" })
      : event.request;

  event.respondWith(
    fetch(reqToFetch)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});


// =====================================================
// WEB PUSH NOTIFICATION HANDLER (Muncul walau app ditutup)
// =====================================================
self.addEventListener("push", (event) => {
  let data = { title: "JB Radio", body: "Ada pembaruan jadwal siaran untuk Anda.", url: "./" };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {
    if (event.data) data.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "./app-icon-192.png?v=2",
      badge: "./app-icon-192.png?v=2",
      vibrate: [200, 100, 200],
      data: { url: data.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
