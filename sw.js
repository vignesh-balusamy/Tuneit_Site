const CACHE_NAME = 'tuneit-v18-cache';
const AUDIO_BUFFER_CACHE = 'tuneit-drive-buffer';
const OFFLINE_CACHE = 'tuneit-offline-songs';

const ASSETS = [
  '/',
  '/index.html',
  '/style.css?v=18',
  '/script.js?v=18',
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

// Helper: check offline & drive-buffer caches for a cached audio response
async function matchAudioCache(urlOnly) {
  for (const name of [OFFLINE_CACHE, AUDIO_BUFFER_CACHE]) {
    const cache = await caches.open(name);
    const hit = await cache.match(urlOnly);
    if (hit && hit.status === 200 && hit.type !== 'opaque') return hit;
  }
  return null;
}

// Helper: properly serve HTTP 206 Partial Content for <audio> Range requests from cached audio
async function buildRangeResponse(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return cachedResponse;

  try {
    const arrayBuffer = await cachedResponse.arrayBuffer();
    const total = arrayBuffer.byteLength;
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (!match || total === 0) return cachedResponse;

    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
    if (isNaN(start) || isNaN(end) || start > end || start >= total) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${total}` }
      });
    }

    const sliced = arrayBuffer.slice(start, end + 1);
    const headers = new Headers();
    headers.set('Content-Type', cachedResponse.headers.get('Content-Type') || 'audio/mpeg');
    headers.set('Content-Length', String(sliced.byteLength));
    headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Access-Control-Allow-Origin', '*');

    return new Response(sliced, {
      status: 206,
      statusText: 'Partial Content',
      headers
    });
  } catch (e) {
    return fetch(request);
  }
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

  // 2. Cloudinary & iTunes Media
  if (url.hostname === 'res.cloudinary.com' || url.hostname === 'itunes.apple.com' || url.hostname.endsWith('mzstatic.com')) {
    const isImage = url.pathname.includes('/image/upload/') || /\.(jpg|jpeg|png|webp)$/i.test(url.pathname);
    if (isImage) {
      // Movie posters: Cache First
      event.respondWith(
        caches.open(CACHE_NAME).then(cache =>
          cache.match(event.request.url).then(cached => {
            if (cached) return cached;
            return fetch(event.request).then(response => {
              if (response && (response.status === 200 || response.type === 'opaque')) {
                cache.put(event.request.url, response.clone());
              }
              return response;
            });
          })
        )
      );
      return;
    }

    // Audio tracks: serve proper 206 Partial Content if cached; otherwise stream directly from network
    event.respondWith(
      matchAudioCache(event.request.url).then(cached => {
        if (cached) return buildRangeResponse(event.request, cached);
        return fetch(event.request);
      })
    );
    return;
  }

  // 3. App Shell (HTML, CSS, JS): Network First with Cache Fallback so Android WebView always gets fresh code
  event.respondWith(
    fetch(event.request)
      .then(networkRes => {
        if (networkRes && networkRes.ok) {
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, networkRes.clone()));
        }
        return networkRes;
      })
      .catch(() => caches.match(event.request))
  );
});
