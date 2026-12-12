// 点数道場のオフライン用 Service Worker。
// アプリのファイルを更新したら CACHE_VERSION を上げる。
const CACHE_VERSION = "v7";
const CACHE_NAME = `mahjong-score-trainer-${CACHE_VERSION}`;

const TILE_FILES = [
  ...Array.from({ length: 9 }, (_, i) => `assets/tiles/p_ms${i + 1}_1.gif`),
  ...Array.from({ length: 9 }, (_, i) => `assets/tiles/p_ps${i + 1}_1.gif`),
  ...Array.from({ length: 9 }, (_, i) => `assets/tiles/p_ss${i + 1}_1.gif`),
  "assets/tiles/p_ji_e_1.gif",
  "assets/tiles/p_ji_s_1.gif",
  "assets/tiles/p_ji_w_1.gif",
  "assets/tiles/p_ji_n_1.gif",
  "assets/tiles/p_no_1.gif",
  "assets/tiles/p_ji_h_1.gif",
  "assets/tiles/p_ji_c_1.gif",
  "assets/tiles/p_bk_1.gif"
];

const PRECACHE_FILES = [
  "./",
  "index.html",
  "styles.css",
  "scoring.js",
  "hands.js",
  "yaku-data.js",
  "tile-renderer.js",
  "app.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  ...TILE_FILES
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("mahjong-score-trainer-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// 同じオリジンのファイルはキャッシュを先に返し、裏で最新版に更新する。
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // ?v=1 などのクエリ違いで同じファイルが増えないよう、パスだけをキーにする。
  const cacheKey = url.origin + url.pathname;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(cacheKey);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(cacheKey, response.clone());
          return response;
        })
        .catch(() => undefined);

      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      const response = await network;
      if (response) return response;
      if (request.mode === "navigate") {
        return cache.match("index.html");
      }
      return Response.error();
    })
  );
});
