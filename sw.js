/* Ta'limIjro service worker — app shell caching for the PWA. */
const CACHE_NAME = "talimijro-shell-v2";
const SCOPE = new URL("./", self.location.href);
const SHELL = [SCOPE.pathname, `${SCOPE.pathname}index.html`, `${SCOPE.pathname}manifest.webmanifest`];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Only handle same-origin assets; API calls go straight to the network.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;
  // Never cache the APK: an updated build must be downloadable immediately.
  if (url.pathname.toLowerCase().endsWith(".apk")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match(`${SCOPE.pathname}index.html`)),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});

/* ---------------------------------------------------------------
   Web Push: show reminders in the system tray when the app is closed
   --------------------------------------------------------------- */
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Ta'limIjro", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "Ta'limIjro";
  const options = {
    body: payload.body || "",
    icon: `${SCOPE.pathname}icons/icon-192.png`,
    badge: `${SCOPE.pathname}icons/icon-192.png`,
    tag: payload.tag || "talimijro",
    renotify: true,
    vibrate: [180, 80, 180],
    data: { url: payload.url || "#/notifications" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "#/notifications", SCOPE).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (client.url.startsWith(SCOPE.href)) {
          await client.focus();
          if ("navigate" in client) await client.navigate(target);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
