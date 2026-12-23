const CACHE_PREFIX = "nexus-animes-shell-";
const CACHE_VERSION = "24.23";
const SHELL_CACHE = `${CACHE_PREFIX}${CACHE_VERSION}`;
const IMAGE_CACHE = "nexus-animes-images-v1";
const MAX_IMAGE_CACHE_ITEMS = 2000;
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./assets/nexus-animes.png",
  "./css/style.css",
  "./js/core.js",
  "./js/library.js",
  "./js/details.js",
  "./js/statistics.js",
  "./js/rankings.js",
  "./js/app.js",
  "./js/backup.js",
  "./js/writing-style.js",
  "./js/reviews.js",
  "./js/firebase.js"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isAniListImage(url) {
  return url.protocol === "https:" &&
    (url.hostname === "anilist.co" || url.hostname.endsWith(".anilist.co"));
}

async function trimImageCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_IMAGE_CACHE_ITEMS;
  if (excess > 0) await Promise.all(keys.slice(0, excess).map(key => cache.delete(key)));
}

async function cacheAnimeImages(urls, client) {
  const cache = await caches.open(IMAGE_CACHE);
  const unique = [...new Set((Array.isArray(urls) ? urls : []).filter(value => {
    try { return isAniListImage(new URL(value)); } catch (_) { return false; }
  }))];
  let completed = 0, saved = 0, failed = 0;
  if (client) client.postMessage({ type: "ANIME_IMAGE_CACHE_STARTED", total: unique.length });
  const queue = [...unique];
  const worker = async () => {
    while (queue.length) {
      const value = queue.shift();
      try {
        const request = new Request(value, { mode: "no-cors", credentials: "omit" });
        const existing = await cache.match(request);
        if (!existing) {
          const response = await fetch(request);
          if (response && (response.ok || response.type === "opaque")) {
            await cache.put(request, response.clone());
            saved++;
          } else failed++;
        }
      } catch (_) { failed++; }
      completed++;
      if (client && completed % 8 === 0) {
        client.postMessage({ type: "ANIME_IMAGE_CACHE_PROGRESS", completed, total: unique.length, saved, failed });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  await trimImageCache(cache);
  if (client) client.postMessage({ type: "ANIME_IMAGE_CACHE_DONE", completed, total: unique.length, saved, failed });
}

self.addEventListener("message", event => {
  if (event.data?.type !== "CACHE_ANIME_IMAGES") return;
  event.waitUntil(cacheAnimeImages(event.data.urls, event.source));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    // Cacheia somente imagens do CDN do AniList; nunca intercepta vídeos ou APIs.
    if (request.destination !== "image" || !isAniListImage(url)) return;
    event.respondWith((async () => {
      const cache = await caches.open(IMAGE_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === "opaque")) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) { return Response.error(); }
    })());
    return;
  }

  // Não armazena OAuth, APIs ou requisições autenticadas.
  if (request.credentials === "include" || /\/(auth|oauth|ai)\//i.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put("./index.html", response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match("./index.html")) ||
          (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === "basic") {
        const cache = await caches.open(SHELL_CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch (_) { return Response.error(); }
  })());
});
