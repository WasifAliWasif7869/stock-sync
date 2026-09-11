/*
 * StockSync service worker.
 *
 * Deliberately conservative: only the offline shell, build assets and uploaded
 * images are ever cached. Nothing that carries business data — no API responses
 * and no rendered pages — is stored, so an offline or signed-out device can
 * never read back somebody's figures.
 */

const VERSION = "v1";
const SHELL_CACHE = `stocksync-shell-${VERSION}`;
const ASSET_CACHE = `stocksync-assets-${VERSION}`;
const IMAGE_CACHE = `stocksync-images-${VERSION}`;
const OFFLINE_URL = "/offline";

const SHELL_FILES = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/manifest.webmanifest",
];

const IMAGE_CACHE_LIMIT = 120;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // One bad URL must not abort the whole install.
      await Promise.allSettled(SHELL_FILES.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, ASSET_CACHE, IMAGE_CACHE]);
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => !keep.has(name)).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

const isAsset = (url) =>
  url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");

const isUploadedImage = (url) => url.pathname.startsWith("/api/files/");

async function trimCache(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  await Promise.all(keys.slice(0, keys.length - limit).map((key) => cache.delete(key)));
}

/** Serve from cache immediately, refresh in the background. */
async function staleWhileRevalidate(request, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response.ok && response.status === 200) {
        cache.put(request, response.clone()).then(() => {
          if (limit) trimCache(cacheName, limit);
        });
      }
      return response;
    })
    .catch(() => undefined);

  return cached ?? (await network) ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never touch auth, API data or dev tooling.
  if (url.pathname.startsWith("/api/") && !isUploadedImage(url)) return;
  if (url.pathname.startsWith("/__nextjs") || url.pathname.includes("hot-update")) return;

  if (request.mode === "navigate") {
    // Pages are always fetched fresh; offline falls back to a static shell page
    // rather than a stale, possibly private, render.
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(SHELL_CACHE);
          return (
            (await cache.match(OFFLINE_URL)) ??
            new Response("You are offline.", {
              status: 503,
              headers: { "content-type": "text/plain" },
            })
          );
        }
      })(),
    );
    return;
  }

  if (isAsset(url)) {
    event.respondWith(staleWhileRevalidate(request, ASSET_CACHE));
    return;
  }

  if (isUploadedImage(url)) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE, IMAGE_CACHE_LIMIT));
  }
});
