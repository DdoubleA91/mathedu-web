// MathEdu Fase 3: seluruh skrip lokal wajib tersedia sebelum worker baru aktif.
// Data Firebase dan layanan ujian/unggah tidak pernah disimpan di cache.
const CACHE_NAME = 'mathedu-cache-fase4-aktif-v1';
const MODULES = ['inti','akun','ujian','nilai','komunikasi','siswa','modul','video','unggah','akses-modul','kuis','editor-modul','utilitas','pwa','navigasi','akademik','buku-nilai','pengumuman','semi-integrasi','pdf-nilai','mapel-nilai','jurnal','keaktifan','mulai'];
const CORE = ['./', './index.html', './semi.js', './manifest.json', './js/vendor/jspdf.umd.min.js?v=fase4-aktif-v1', './js/vendor/jspdf.plugin.autotable.min.js?v=fase4-aktif-v1', ...MODULES.map(n => './js/' + n + '.js?v=fase4-aktif-v1')];
const KATEX = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/';
const PRECACHE = [KATEX + 'katex.min.css', KATEX + 'katex.min.js', KATEX + 'contrib/auto-render.min.js',
  ...['AMS-Regular','Caligraphic-Bold','Caligraphic-Regular','Fraktur-Bold','Fraktur-Regular','Main-Bold','Main-BoldItalic','Main-Italic','Main-Regular','Math-BoldItalic','Math-Italic','SansSerif-Bold','SansSerif-Italic','SansSerif-Regular','Script-Regular','Size1-Regular','Size2-Regular','Size3-Regular','Size4-Regular','Typewriter-Regular'].map(f => KATEX + 'fonts/KaTeX_' + f + '.woff2')];
const TUNGGU_JARINGAN_MS = 4000;
const STATIS = ['document','script','style','font','image','manifest'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE); // gagal satu skrip = worker lama tetap aktif
    await Promise.all(PRECACHE.map(u => cache.add(new Request(u, {mode:'cors'})).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('mathedu-cache-') && n !== CACHE_NAME).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/(^|\.)(firebaseio\.com|firebasedatabase\.app|script\.google\.com|googleusercontent\.com)$/.test(url.hostname)) return;
  const statis = req.mode === 'navigate' || STATIS.includes(req.destination);
  if (!statis) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME), saved = await cache.match(req);
    // Berkas versi ini tidak dicampur dengan versi lain pada koneksi lambat.
    if (saved && url.origin === self.location.origin && url.searchParams.get('v') === 'fase4-aktif-v1') return saved;
    const network = fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone()).catch(() => {});
      return !res.ok && saved ? saved : res;
    });
    if (saved) return Promise.race([network.catch(() => saved), new Promise(r => setTimeout(() => r(saved), TUNGGU_JARINGAN_MS))]);
    return network.catch(() => Response.error());
  })());
});
