// Lets the game open without internet. It only looks after the game, not the editor.
const CACHE = "data-keeper";
const FILES = [
  "play.html", "space-grotesk.woff2", "play/manifest.json", "play/icon.svg", "play/aim.js",
  "play/campaign.js", "play/controls.js", "play/draw.js", "play/guide.js", "play/install.js",
  "play/map.js", "play/play.css", "play/play.js", "play/progress.js", "play/ranking.js",
  "play/rules.js", "play/scenery.js", "play/scores.js", "play/screens.js", "play/shapes.js",
  "play/sideways.css", "play/sound.js", "play/story.js", "play/texts.js",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))));
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// The network comes first, so a new version arrives by itself; what was kept is only for when there is no network.
self.addEventListener("fetch", (event) => {
  const { request } = event, { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin || !FILES.includes(pathname.slice(1))) return;
  event.respondWith(answer(request, pathname, event));
});

async function answer(request, pathname, event) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) event.waitUntil(cache.put(pathname, response.clone()));
    return response;
  } catch (error) {
    const kept = await cache.match(pathname);
    if (kept) return kept;
    throw error;
  }
}
