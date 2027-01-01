// Cache only the static study page. Authenticated responses never enter Cache Storage.
const cacheName = "words-shell-v1";
const page = "/revision.html";
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.add(page)));
});
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    ![page, "/", "/account/home", "/account/words", "/account/test"].includes(
      url.pathname,
    )
  )
    return;
  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(page)) ?? Response.error();
    }),
  );
});
