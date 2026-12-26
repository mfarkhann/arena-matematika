/* Service worker: simpan semua berkas aplikasi agar bisa dibuka tanpa sinyal. */
var CACHE = 'arena-mtk-20261226d';
var FILES = ['./', 'index.html', 'css/app.css', 'js/soal.js', 'js/app.js', 'js/sync.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Ambil dari simpanan dulu (cepat & offline), lalu perbarui simpanan di belakang layar.
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  // berkas aplikasi sendiri dan pustaka Firebase (www.gstatic.com) disimpan untuk offline; koneksi ke server data tidak
  if (e.request.method !== 'GET' || (url.origin !== location.origin && url.hostname !== 'www.gstatic.com')) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) {
      // berkas sendiri diambil tanpa cache HTTP supaya versi baru cepat sampai
      var req = url.origin === location.origin ? new Request(e.request.url, { cache: 'no-cache' }) : e.request;
      var net = fetch(req).then(function (res) { if (res && res.ok) c.put(e.request, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
