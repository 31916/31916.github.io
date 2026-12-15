"use strict";

const CACHE = "syukei-shell-v19";
const SHELL = [
  "/syukei/",
  "/syukei/style.css?v=20261208-responsive",
  "/syukei/app.js?v=20261208-credit",
  "/syukei/gesture-utils.mjs",
  "/syukei/fingerspelling-model.json?v=50",
  "/syukei/fingerspelling.mjs?v=50",
  "/syukei/supported-handshapes.svg",
  "/syukei/manifest.webmanifest",
  "/assets/art/favicon.svg?v=20261111-mist-dot",
  "/css/styles.css?v=20261207-fluid-layout",
  "/google-forms-profile/style.css?v=20261205-title-category",
  "/css/cursors.css?v=5",
  "/css/footer.css?v=20261124-footer-desktop",
  "/css/mobile-typography.css?v=20261126-nav-equal",
  "/js/scripts.js?v=20261121-clean-urls",
  "/js/i18n.js?v=20261215-browser-language",
  "/assets/translations.json?v=20261121-resume-transfer",
  "/assets/identity/31916-transparent.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("syukei-shell-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("/syukei/", copy));
          return response;
        })
        .catch(() => caches.match("/syukei/")),
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      if (response.ok && url.pathname.startsWith("/syukei/")) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
      }
      return response;
    })),
  );
});
