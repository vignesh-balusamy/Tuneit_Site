const CACHE_NAME = 'tuneit-v7-cache';
const AUDIO_BUFFER_CACHE = 'tuneit-drive-buffer';
const OFFLINE_CACHE = 'tuneit-offline-songs';

const ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/script.js',
  '/assets/logo.png',
  '/assets/album_art.png',
  '/manifest.json'
];

// Install Event
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate Event — keep audio caches intact across app updates
self.addEventListener('activate', event => {
  const keep = [CACHE_NAME, AUDIO_BUFFER_CACHE, OFFLINE_CACHE];
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => !keep.includes(key)).map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Helper: check all audio/media caches for a cached response
async function matchAnyCache(request) {
  const urlOnly = request.url;
  for (const name of [OFFLINE_CACHE, AUDIO_BUFFER_CACHE, CACHE_NAME]) {
    const cache = await caches.open(name);
    const hit = await cache.match(urlOnly);
    if (hit) return hit;
  }
  return null;
}

// Fetch Event
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // 1. API calls: Network First, fallback to Cache (works offline while driving)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.ok) {
            const resClone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, resClone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // 2. Cloudinary & iTunes Media (audio + movie posters): Cache First across buffer & offline caches
  if (url.hostname === 'res.cloudinary.com' || url.hostname === 'itunes.apple.com' || url.hostname.endsWith('mzstatic.com')) {
    event.respondWith(
      matchAnyCache(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          // Cache valid full responses (both CORS and opaque) for images/posters
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const isImage = url.pathname.includes('/image/upload/') || /\.(jpg|jpeg|png|webp)$/i.test(url.pathname);
            if (isImage) {
              const resClone = response.clone();
              caches.open(CACHE_NAME).then(cache => cache.put(event.request.url, resClone));
            }
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. App Shell (HTML, CSS, JS): Stale-While-Revalidate
  event.respondWith(
    caches.match(event.request).then(cached => {
      const fetchPromise = fetch(event.request)
        .then(networkRes => {
          if (networkRes && networkRes.ok) {
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, networkRes.clone()));
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
