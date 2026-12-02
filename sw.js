// Service Worker MathEdu
// Strategi: JARINGAN DULU, tetapi tidak menunggu jaringan yang lambat.
// - Jaringan baik: versi terbaru dari internet dipakai dan disimpan (update otomatis tiap deploy).
// - Jaringan sangat lambat (> TUNGGU_JARINGAN_MS) atau mati: salinan tersimpan dipakai, jadi aplikasi tetap terbuka
//   di sekolah dengan sinyal lemah dan dapat dipakai untuk Ujian Semi-offline.
// Hanya berkas statis (halaman, skrip, gaya, font, gambar) yang disimpan; panggilan data (Firebase, Apps Script) tidak.

const CACHE_NAME = 'mathedu-cache-v2';
const PRECACHE = ['./', './index.html', './semi.js', './manifest.json'];
const TUNGGU_JARINGAN_MS = 4000;
const STATIS = ['document', 'script', 'style', 'font', 'image', 'manifest'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => {})))   // gagal satu berkas tidak membatalkan pemasangan
  ));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const statis = req.mode === 'navigate' || STATIS.includes(req.destination);

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const tersimpan = statis ? await cache.match(req) : undefined;
    const jaringan = fetch(req).then((res) => {
      if (statis && res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    if (tersimpan) {
      return Promise.race([
        jaringan.catch(() => tersimpan),
        new Promise((r) => setTimeout(() => r(tersimpan), TUNGGU_JARINGAN_MS))
      ]);
    }
    return jaringan.catch(() => Response.error());
  })());
});
