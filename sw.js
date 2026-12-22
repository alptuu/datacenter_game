/*
 * Service worker — oyunun bütün dosyalarını önbelleğe alır.
 * İlk açılıştan sonra internet olmadan da çalışır.
 * Dosyalar güncellendiğinde SURUM değerini artırın.
 */
var SURUM = 'sunucu-v4';
var DOSYALAR = [
  './',
  'index.html',
  'skor.html',
  'config.js',
  'sw.js',
  'css/style.css',
  'css/skor.css',
  'js/logic.js',
  'js/bot.js',
  'js/storage.js',
  'js/audio.js',
  'js/render.js',
  'js/admin.js',
  'js/main.js',
  'js/skor-sayfa.js',
  'assets/acu-bilisim-logo.png'
];
var ISTEGE_BAGLI = ['assets/kulup-qr.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SURUM).then(function (c) {
    return c.addAll(DOSYALAR).then(function () {
      return Promise.all(ISTEGE_BAGLI.map(function (d) { return c.add(d).catch(function () {}); }));
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.filter(function (a) { return a.indexOf('sunucu-') === 0 && a !== SURUM; }).map(function (a) { return caches.delete(a); }));
  }).then(function () { return self.clients.claim(); }));
});

// Önce ağ (güncel dosyalar tek yenilemede gelir); ağ yoksa veya 3 sn içinde yanıt vermezse önbellek
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(SURUM).then(function (c) {
    var agdan = fetch(e.request).then(function (yanit) {
      if (yanit && yanit.ok) c.put(e.request, yanit.clone());
      return yanit;
    });
    var zamanAsimi = new Promise(function (_, red) { setTimeout(function () { red(new Error('zaman aşımı')); }, 3000); });
    return Promise.race([agdan, zamanAsimi]).catch(function () {
      return c.match(e.request, { ignoreSearch: true }).then(function (onbellekte) {
        return onbellekte || agdan;
      });
    });
  }));
});
