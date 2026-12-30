/*
 * Service Worker — precarga de recursos para uso OFFLINE en navegador/PWA.
 * Nota: en la app empaquetada con Capacitor, los recursos ya son locales y el
 * SW es opcional. Aquí sirve para demostrar el patrón offline-first en la web.
 */
const CACHE = "pymobile-poc-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./assets/css/app.css",
  "./assets/bootstrap/css/bootstrap.min.css",
  "./assets/js/cap.bundle.js",
  "./assets/js/bridge.js",
  "./assets/js/device.js",
  "./assets/js/app.js",
  "./python/services.py",
  "./python/db.py",
  "./python/main.py",
  "./assets/pyodide/pyodide.js",
  "./assets/pyodide/pyodide.asm.js",
  "./assets/pyodide/pyodide.asm.wasm",
  "./assets/pyodide/python_stdlib.zip",
  "./assets/pyodide/pyodide-lock.json",
  "./assets/pyodide/sqlite3-1.0.0.zip",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request))
  );
});
