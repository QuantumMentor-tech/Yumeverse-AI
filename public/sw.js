const CACHE_NAME = "yume-shell-v1";
const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable.png",
];

const NEVER_CACHE_PREFIXES = [
  "/api/",
  "/chat",
  "/memories",
  "/settings",
  "/admin",
  "/character",
  "/my-characters",
  "/profile",
  "/create",
  "/login",
  "/signup",
  "/onboarding",
  "/accept-legal",
  "/logout",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (event.data && event.data.type === "CLEAR_ALL_CACHES") {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
      return;
    }

    const isStaticShellAsset =
      url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/offline";

    if (isStaticShellAsset) {
      event.respondWith(
        caches.match(req).then(
          (cached) =>
            cached ||
            fetch(req).then((res) => {
              if (res && res.status === 200) {
                const clone = res.clone();
                caches.open(CACHE_NAME).then((c) => c.put(req, clone));
              }
              return res;
            })
        )
      );
      return;
    }

    if (req.mode === "navigate") {
      event.respondWith(
        fetch(req).catch(() => caches.match("/offline"))
      );
    }
  }
});
