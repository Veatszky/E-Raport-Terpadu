/* Service worker: cache aset statis (stale-while-revalidate). API Apps Script TIDAK pernah di-cache. */
var V = 'er-v1', ASET = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/ikon.js', 'js/core.js', 'js/hal-umum.js', 'js/hal-nilai.js', 'js/hal-wali.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== V; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(function (c) { return c.match(r).then(function (hit) {
    var net = fetch(r).then(function (res) { if (res.ok) c.put(r, res.clone()); return res; }).catch(function () { return hit; });
    return hit || net;
  }); }));
});
