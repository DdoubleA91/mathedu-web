// Service Worker MathEdu
// Strategi: JARINGAN DULU, tetapi tidak menunggu jaringan yang lambat.
// - Jaringan baik: versi terbaru dari internet dipakai dan disimpan (update otomatis tiap deploy).
// - Jaringan sangat lambat (> TUNGGU_JARINGAN_MS) atau mati: salinan tersimpan dipakai, jadi aplikasi tetap terbuka
//   di sekolah dengan sinyal lemah dan dapat dipakai untuk Ujian Semi-offline.
// Hanya berkas statis (halaman, skrip, gaya, font, gambar) yang disimpan; panggilan data (Firebase, Apps Script) tidak.

const CACHE_NAME = 'mathedu-cache-fase2';
// KaTeX (gaya, skrip, dan semua font) ikut disimpan saat pemasangan agar rumus tetap tampil saat offline
const KATEX = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/';
const PRECACHE = ['./', './index.html', './semi.js', './manifest.json',
  KATEX + 'katex.min.css', KATEX + 'katex.min.js', KATEX + 'contrib/auto-render.min.js'].concat(
  ["AMS-Regular", "Caligraphic-Bold", "Caligraphic-Regular", "Fraktur-Bold", "Fraktur-Regular", "Main-Bold", "Main-BoldItalic", "Main-Italic", "Main-Regular", "Math-BoldItalic", "Math-Italic", "SansSerif-Bold", "SansSerif-Italic", "SansSerif-Regular", "Script-Regular", "Size1-Regular", "Size2-Regular", "Size3-Regular", "Size4-Regular", "Typewriter-Regular"].map((f) => KATEX + 'fonts/KaTeX_' + f + '.woff2'));
const TUNGGU_JARINGAN_MS = 4000;
const STATIS = ['document', 'script', 'style', 'font', 'image', 'manifest'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    Promise.all(PRECACHE.map((u) => cache.add(new Request(u, { mode: u.startsWith('http') ? 'cors' : 'same-origin' })).catch(() => {})))   // gagal satu berkas tidak membatalkan pemasangan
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
