// Red Sea Run service worker: makes the game installable and playable offline
const CACHE = 'red-sea-run-v12', MEDIA = 'red-sea-run-media-v1'; // raise MEDIA when a file in voice/ or music/ changes
const FILES = ['./', './icons/icon-192.png','./icons/icon-512.png','./index.html','./js/board.js','./js/fx.js','./js/human.js','./js/main.js','./js/models.js','./js/music.js','./js/story.js','./js/voice.js','./voice/index.json','./music/sea.mp3','./lib/jsm/postprocessing/EffectComposer.js','./lib/jsm/postprocessing/MaskPass.js','./lib/jsm/postprocessing/OutputPass.js','./lib/jsm/postprocessing/Pass.js','./lib/jsm/postprocessing/RenderPass.js','./lib/jsm/postprocessing/ShaderPass.js','./lib/jsm/postprocessing/UnrealBloomPass.js','./lib/jsm/shaders/CopyShader.js','./lib/jsm/shaders/LuminosityHighPassShader.js','./lib/jsm/shaders/OutputShader.js','./lib/jsm/utils/BufferGeometryUtils.js','./lib/three.module.js','./manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== MEDIA).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url), fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin === location.origin && /\/(voice|music)\/[^/]+\.mp3$/.test(url.pathname)) { // hymns and narration: keep the first copy
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.status === 200) { const copy = r.clone(); caches.open(MEDIA).then(c => c.put(e.request, copy)); } return r; })));
    return;
  }
  if (url.origin !== location.origin && !fonts) return; // never store leaderboard replies
  e.respondWith(fetch(e.request).then(r => {
    if ((r.ok && url.origin === location.origin) || (fonts && (r.ok || r.type === 'opaque'))) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
