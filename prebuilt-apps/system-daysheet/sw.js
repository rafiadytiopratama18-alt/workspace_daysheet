/* ============================================================================
 * DaySheet Workspace — PWA & Background Web Push Service Worker (v5)
 * 1. Enables full Progressive Web App installability on Android & iOS.
 * 2. Never caches index.html or /assets/* bundles so new deployments NEVER
 *    cause missing/broken CSS or JS hash mismatches.
 * 3. Receives encrypted Web Push messages even when the browser/app is closed
 *    and displays native heads-up pop-up notifications with instant deep-link.
 * ============================================================================ */

const CACHE_VERSION = 'daysheet-pwa-v6';
const ICON_PRECACHE_URLS = [
  '/logo-daysheet.png',
  '/icons/icon-192.png',
  '/icons/badge-72.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(ICON_PRECACHE_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept cross-origin calls, API/uploads, /sw.js, or Vite hashed /assets/* bundles
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/fimo-media/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/sw.js'
  ) {
    return;
  }

  // Navigation requests: always fetch fresh HTML from network (never serve stale index.html with old CSS hashes)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            '<!doctype html><html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>DaySheet — Offline</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}.card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;max-width:320px;box-shadow:0 10px 30px -10px rgba(15,23,42,.12)}h1{font-size:16px;margin:0 0 8px}p{font-size:13px;color:#64748b;margin:0 0 16px}button{background:#0284c7;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:700;font-size:13px;cursor:pointer}</style></head><body><div class="card"><h1>Sedang Offline</h1><p>Periksa koneksi internet Anda lalu muat ulang DaySheet.</p><button onclick="location.reload()">Muat Ulang</button></div></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
      )
    );
    return;
  }

  // Static brand icons only (strictly validate image/* MIME so HTML fallback is NEVER cached!)
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/logo-daysheet.png' ||
    url.pathname === '/logo-daymoment.svg'
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            const ct = (res.headers.get('content-type') || '').toLowerCase();
            if (res && res.ok && ct.startsWith('image/')) {
              const copy = res.clone();
              caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'DaySheet Workspace',
    body: 'Ada pembaruan tugas atau informasi baru.',
    url: '/calendar',
    tag: `daysheet-${Date.now()}`,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || '/icons/icon-192.png',
    badge: payload.badge || '/icons/badge-72.png',
    tag: payload.tag || `daysheet-${Date.now()}`,
    renotify: true,
    silent: false,
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    requireInteraction: false,
    data: {
      url: payload.url || '/calendar',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/calendar';
  const resolved = new URL(rawUrl, self.location.origin);
  const targetHref = resolved.href;
  const targetPath = `${resolved.pathname}${resolved.search}${resolved.hash}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      // Prefer a visible/existing same-origin PWA/browser window
      const matching = windowClients.filter((c) => c.url && c.url.startsWith(self.location.origin));
      const client = matching.find((c) => c.focused) || matching[0];

      if (client) {
        try {
          await client.focus();
        } catch {
          // ignore focus restrictions
        }

        // Send SPA deep-link with a short MessageChannel ACK; if the tab is frozen or old, fall back to navigate()
        const acked = await new Promise((resolve) => {
          let settled = false;
          const finish = (val) => {
            if (!settled) {
              settled = true;
              resolve(val);
            }
          };
          const timer = setTimeout(() => finish(false), 350);
          try {
            const channel = new MessageChannel();
            channel.port1.onmessage = () => {
              clearTimeout(timer);
              finish(true);
            };
            client.postMessage({ type: 'PUSH_NAVIGATE', url: targetPath }, [channel.port2]);
          } catch {
            clearTimeout(timer);
            finish(false);
          }
        });

        if (acked) {
          return client;
        }

        try {
          if ('navigate' in client) {
            return await client.navigate(targetHref);
          }
        } catch {
          // ignore navigate failure
        }
        return client;
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetHref);
      }
      return undefined;
    })
  );
});
