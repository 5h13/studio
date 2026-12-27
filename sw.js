/* 5H13studio service worker — app shell offline, everything else stale-while-revalidate */
const VERSION = '1.12.0';
const SHELL = `5h13-shell-${VERSION}`;
const RUNTIME = '5h13-runtime';
const SHELL_FILES = [
  "./",
  "./index.html",
  `./app.css?v=${VERSION}`,
  `./app.js?v=${VERSION}`,
  "./fonts/bricolage.woff2",
  "./fonts/inter.woff2",
  "./fonts/playfair-italic.woff2",
  "./fonts/playfair.woff2",
  "./fonts/space-grotesk.woff2",
  "./icons/apple-touch-icon.png",
  "./icons/brand-stamp.png",
  "./icons/favicon-32.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./manifest.webmanifest"
];
// Make and the first sample photo: kept when they can be loaded; the old addresses do not have them, and the app must still install there
const MAKE_FILES = ['make.css', 'desktop.css', 'make.js', 'engine.js'].map(f => `./${f}?v=${VERSION}`).concat('./samples/perfume.jpg');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES).then(() => Promise.allSettled(MAKE_FILES.map(f => c.add(f))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('5h13-shell-') && k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  const url = new URL(req.url);

  // Google AI (Gemini) requests are never cached: key checks and readings must always be live
  if (url.hostname.endsWith('googleapis.com')) return;

  // Page navigations: network first so updates arrive, cached shell when offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html', { ignoreSearch: true })));
    return;
  }

  // Own files: cache first. The AI remover's files (ai/, ~15 MB), Make's fonts and music, the sample photos and the room pictures are kept after their
  // first use, not at install.
  // The page asks for its code by version (?v=): another version kept on the device is used only when offline.
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: !url.searchParams.has('v') }).then(hit => hit || fetch(req).then(res => {
      if (res && res.status === 200 && /\/(ai|fonts|music|samples|rooms)\//.test(url.pathname)) { const copy = res.clone(); caches.open(RUNTIME).then(c => c.put(req, copy)); }
      return res;
    }).catch(err => caches.match(req, { ignoreSearch: true }).then(old => { if (old) return old; throw err; }))));
    return;
  }

  // CDN (OCR engine): stale-while-revalidate
  e.respondWith(
    caches.open(RUNTIME).then(async cache => {
      const hit = await cache.match(req);
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })
  );
});
