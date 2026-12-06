importScripts("/sw-release.js");
const prefix = "pic-converter-";
const version = prefix + self.PIC_RELEASE;
const offlinePage =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pic Converter offline</title><main><h1>This workspace is unavailable offline</h1><p>Open this page online once to cache it. You can return to a cached workspace now.</p><a href="/">Open Pic Converter</a></main></html>';
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll([
          "/",
          "/icon.svg",
          "/manifest.webmanifest",
          "/icon-192.png",
          "/icon-512.png",
        ]),
      ),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "ACTIVATE_RELEASE") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== version)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const { request } = event,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("RSC")
  )
    return;
  const asset = /^\/_next\/static\//.test(url.pathname);
  const route =
    request.mode === "navigate" &&
    /^\/(?:convert|compress|resize|crop|rotate|compare|batch|metadata|favicon|watermark|base64|about|privacy|settings)?\/?$/.test(
      url.pathname,
    );
  const shell =
    /^\/(?:icon(?:-192|-512)?\.(?:svg|png)|manifest\.webmanifest)$/.test(
      url.pathname,
    );
  if (!asset && !route && !shell) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      const key = route
        ? url.origin + (url.pathname.replace(/\/$/, "") || "/")
        : request;
      if (asset || shell) {
        const hit = await cache.match(key);
        if (hit) return hit;
      }
      try {
        const response = await fetch(request);
        if (response.ok && !response.redirected) {
          try {
            await cache.put(key, response.clone());
          } catch {
            /* Cache eviction must not block online use. */
          }
        }
        return response;
      } catch {
        const hit = await cache.match(key);
        if (hit) return hit;
        if (route)
          return new Response(offlinePage, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        return Response.error();
      }
    })(),
  );
});
