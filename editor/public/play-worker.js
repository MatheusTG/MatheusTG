// The game moved to its own site. This takes the place of the worker that kept it here, and removes itself.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(caches.delete("data-keeper").then(() => self.registration.unregister())));
