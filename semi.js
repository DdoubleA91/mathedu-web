/* =====================================================================
   MathEdu - Ujian Semi-offline (sisi siswa)
   Alur: unduh paket terenkripsi (online) -> masuk dengan token 15 menit -> kerjakan tanpa internet ->
         jawaban dikirim ke server saat ada jaringan. Penilaian dilakukan di server (kunci tidak ada di perangkat).
   Data disimpan di IndexedDB peramban (tidak hilang saat halaman ditutup / HP mati).
   ===================================================================== */
(function (g) {
    'use strict';
    const Semi = {};
    g.Semi = Semi;
    const enc = new TextEncoder(), dec = new TextDecoder();
    const cfg = { ujianUrl: '', getUser: () => null, getDaftar: () => null, muatDaftar: () => {}, toast: (m) => { try { alert(m); } catch (e) {} }, onClose: () => {} };
    Semi.konfigurasi = function (c) { Object.assign(cfg, c || {}); };

    const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const $ = id => document.getElementById(id);
    const pad = n => String(n).padStart(2, '0');
    const fmtJam = ms => { const d = new Date(ms + 25200000); return pad(d.getUTCHours()) + '.' + pad(d.getUTCMinutes()); };
    const fmtTgl = ms => new Date(ms).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
    const fmtDur = s => { s = Math.max(0, Math.round(s)); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); };

    // ---------------------------------------------------------------- penyimpanan
    let _db = null;
    function bukaDb() {
        if (_db) return Promise.resolve(_db);
        return new Promise((res, rej) => {
            const r = indexedDB.open('mathedu_semi', 1);
            r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('paket', { keyPath: 'sesiId' }); d.createObjectStore('state', { keyPath: 'sesiId' }); };
            r.onsuccess = () => { _db = r.result; res(_db); };
            r.onerror = () => rej(r.error || new Error('IndexedDB tidak tersedia'));
        });
    }
    function tx(store, mode, fn) {
        return bukaDb().then(db => new Promise((res, rej) => {
            const t = db.transaction(store, mode), s = t.objectStore(store), r = fn(s);
            t.oncomplete = () => res(r && r.result !== undefined ? r.result : undefined);
            t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
        }));
    }
    const idbStore = {
        get: (s, k) => tx(s, 'readonly', st => st.get(k)),
        put: (s, v) => tx(s, 'readwrite', st => st.put(v)),
        del: (s, k) => tx(s, 'readwrite', st => st.delete(k)),
        all: (s) => tx(s, 'readonly', st => st.getAll()).then(x => x || [])
    };
    let store = idbStore;

    // ---------------------------------------------------------------- kripto (Web Crypto)
    const subtle = () => (g.crypto && g.crypto.subtle) || null;
    function b64ToU8(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
    async function hmacSign(keyU8, msgU8) {
        const k = await subtle().importKey('raw', keyU8, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        return new Uint8Array(await subtle().sign('HMAC', k, msgU8));
    }
    const samaByte = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };
    function gabung(...a) { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; }
    // amplop = iv16 | mac32 | ciphertext
    async function bukaAmplop(u8, kunciEnc, kunciMac) {
        if (u8.length < 49) return null;
        const iv = u8.subarray(0, 16), mac = u8.subarray(16, 48), ct = u8.subarray(48);
        if (!samaByte(await hmacSign(kunciMac, gabung(iv, ct)), mac)) return null;
        const k = await subtle().importKey('raw', kunciEnc, 'AES-CTR', false, ['decrypt']);
        return new Uint8Array(await subtle().decrypt({ name: 'AES-CTR', counter: iv, length: 64 }, k, ct));
    }
    async function bukaDenganToken(b64, tokenNorm, label) {
        const W = await hmacSign(enc.encode(tokenNorm), enc.encode('wrap|' + label)), M = await hmacSign(W, enc.encode('mac'));
        return bukaAmplop(b64ToU8(b64), W, M);
    }
    const normToken = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    // jenis: 'masuk' (membuka paket) | 'reset' (membuka kunci pelanggaran). Hanya jendela yang sedang berlaku (toleransi 60 dtk setelah pergantian).
    async function cobaToken(man, tokenNorm, nowMs, jenis) {
        if (tokenNorm.length !== 8) return { ok: false };
        for (const w of (jenis === 'masuk' ? man.ws : man.reset) || []) {
            if (nowMs < w.a || nowMs > w.b + 60000) continue;
            const p = await bukaDenganToken(w.w, tokenNorm, jenis + '|' + man.examId + '|' + w.a);
            if (p) return { ok: true, plain: p, jendela: w };
        }
        return { ok: false };
    }

    // ---------------------------------------------------------------- logika murni
    function hitungPakai(st, now) {   // waktu berjalan terus walau aplikasi ditutup; jam yang dimundurkan tidak menambah sisa waktu
        let d = now - st.lastMs;
        if (d < 0) { st.jamMundur = true; d = 0; }
        st.pakaiMs += d; st.lastMs = now;
        return st;
    }
    const sisaDetik = (st, durasiMenit) => Math.max(0, Math.ceil((durasiMenit * 60000 - st.pakaiMs) / 1000));
    function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
    function rngSeed(seed) { let a = hashStr(String(seed)); return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function acak(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    // urutan tampil yang stabil per siswa (seed = kode sesi), sehingga tampilan sama setelah dimuat ulang
    function susunTampilan(data, sesiId) {
        const rng = rngSeed(sesiId);
        const items = data.soal.map((s, qi) => {
            const t = s.t || 'pg';
            if (t === 'bs') return { qi, t, q: s.q, items: s.items || [] };
            if (t === 'jodoh') return { qi, t, q: s.q, kiri: s.kiri || [], kanan: acak(s.kanan || [], rng) };
            return { qi, t, q: s.q, opts: acak((s.opts || []).map((text, oi) => ({ text, oi })).filter(o => String(o.text).trim() !== ''), rng) };
        });
        return acak(items, rng);
    }
    function sudahDijawab(j, item) {
        if (!j) return false;
        if (item.t === 'pgk') return (j.sel || []).length > 0;
        if (item.t === 'bs') return (j.bs || []).some(x => x === true || x === false);
        if (item.t === 'jodoh') return (j.jd || []).some(x => !!x);
        return j.oi !== undefined && j.oi !== null && j.oi >= 0;
    }

    // ---------------------------------------------------------------- jaringan
    let post = async function (body) {
        const res = await fetch(cfg.ujianUrl, { method: 'POST', body: JSON.stringify(body) });
        return await res.json();
    };

    // pengiriman jawaban: jeda acak 0-3 dtk agar siswa tidak mengirim bersamaan saat bel, lalu coba ulang bertahap (3x)
    const tidur = ms => new Promise(r => setTimeout(r, ms));
    async function postAntre(body, jitterMs) {
        await tidur(Math.random() * (jitterMs == null ? 3000 : jitterMs));
        let galat;
        for (let i = 0; i < 3; i++) {
            try {
                const j = await post(body);
                if (j && !j.ok && !j.permanen && /sibuk/i.test(j.pesan || '') && i < 2) { await tidur(2000 * Math.pow(2, i) + Math.random() * 1000); continue; }
                return j;
            } catch (e) { galat = e; if (i < 2) await tidur(2000 * Math.pow(2, i) + Math.random() * 1000); }
        }
        throw galat || new Error('Gagal mengirim');
    }
    // berkas jawaban darurat: MEBAK1.<base64 JSON>.<checksum> — diserahkan ke guru bila internet tidak ada sama sekali
    function u8ToB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
    function kodeDarurat(p, st) {
        const isi = u8ToB64(enc.encode(JSON.stringify(Object.assign(susunKirim(p, st), { nama: p.nama, kelas: p.kelas, judul: p.judul, dibuatMs: Date.now() }))));
        return 'MEBAK1.' + isi + '.' + hashStr(isi).toString(16);
    }
    // ---------------------------------------------------------------- operasi data (tanpa DOM, bisa diuji)
    async function panaskanOffline() {
        try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* abaikan */ }
        try {   // render rumus sekali agar font KaTeX masuk cache (service worker) dan tersedia saat offline
            if (typeof document !== 'undefined' && g.renderMathInElement) {
                const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:-9999px;top:0';
                d.innerHTML = '$\\sqrt{x^2}+\\frac{a}{b}=\\sin\\theta\\;\\sum_{i=1}^{n}$ $$\\int_a^b f(x)\\,dx$$'; document.body.appendChild(d);
                g.renderMathInElement(d, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false });
                await new Promise(r => setTimeout(r, 1200)); document.body.removeChild(d);
            }
        } catch (e) { /* abaikan */ }
    }
    async function unduh(examId) {
        const u = cfg.getUser();
        if (!u || !u.nisn) throw new Error('Login ke LMS dulu untuk mengunduh soal.');
        if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('Perangkat sedang offline. Sambungkan ke internet untuk mengunduh.');
        const j = await post({ action: 'semiUnduh', nisn: u.nisn, examId: examId });
        if (!j || !j.ok) throw new Error((j && j.pesan) || 'Gagal mengunduh paket.');
        for (const p of await store.all('paket')) {   // paket lama dari sesi yang sudah dicabut guru dibuang
            if (p.examId === examId && p.nisn === j.nisn && p.sesiId !== j.sesiId) { await store.del('paket', p.sesiId); await store.del('state', p.sesiId); }
        }
        const paket = { sesiId: j.sesiId, examId: examId, nisn: j.nisn, nama: j.nama, kelas: j.kelas, judul: j.manifest.judul, manifest: j.manifest, blob: j.blob, unduhMs: Date.now(), unduhKe: j.unduhKe, maksUnduh: j.maksUnduh };
        await store.put('paket', paket);
        await panaskanOffline();
        return paket;
    }
    async function segarkanManifest(p) {   // jadwal/token diperbarui guru (soal tidak berubah)
        try {
            const j = await post({ action: 'semiManifest', nisn: p.nisn, examId: p.examId });
            if (j && j.ok && j.manifest && j.manifest.versi === p.manifest.versi) { p.manifest = j.manifest; await store.put('paket', p); return true; }
        } catch (e) { /* offline: pakai yang ada */ }
        return false;
    }
    let salahToken = 0, blokirSampai = 0;
    async function verifikasiMulai(sesiId, tokenInput) {
        const p = await store.get('paket', sesiId);
        if (!p) return { ok: false, pesan: 'Paket tidak ditemukan di perangkat ini.' };
        const lama = await store.get('state', sesiId);
        if (lama) return { ok: true, state: lama, lanjut: true };   // sudah pernah dimulai: tidak perlu token lagi
        const now = Date.now(), man = p.manifest;
        if (now < blokirSampai) return { ok: false, pesan: 'Terlalu banyak salah. Coba lagi dalam ' + Math.ceil((blokirSampai - now) / 1000) + ' detik.' };
        if (now < man.mulai - 60000) return { ok: false, pesan: 'Ujian belum dimulai. Jadwal: ' + fmtTgl(man.mulai) + '.' };
        if (now > man.mulai + man.masukMenit * 60000 + 60000) return { ok: false, pesan: 'Batas waktu masuk sudah lewat. Hubungi guru.' };
        const r = await cobaToken(man, normToken(tokenInput), now, 'masuk');
        if (!r.ok) {
            if (++salahToken >= 5) { blokirSampai = now + 30000; salahToken = 0; }
            return { ok: false, pesan: 'Token salah atau sudah kedaluwarsa. Token berganti tiap 15 menit; mintalah token yang sedang ditampilkan guru.' };
        }
        salahToken = 0;
        const plain = await bukaAmplop(b64ToU8(p.blob), r.plain.subarray(0, 32), r.plain.subarray(32));
        if (!plain) return { ok: false, pesan: 'Paket soal rusak atau tidak cocok. Unduh ulang paket ini saat online.' };
        const data = JSON.parse(dec.decode(plain));
        const st = { sesiId: sesiId, mulaiMs: now, lastMs: now, pakaiMs: 0, jawaban: {}, pelanggaran: 0, kunciSampai: 0, log: [], aktif: false, selesai: false, selesaiMs: 0, terkirim: false, hasil: null, jamMundur: false, kirimPesan: '', data: data };
        await store.put('state', st);
        return { ok: true, state: st, lanjut: false };
    }
    async function bukaKunciDenganToken(sesiId, tokenInput) {
        const p = await store.get('paket', sesiId);
        const r = await cobaToken(p.manifest, normToken(tokenInput), Date.now(), 'reset');
        return !!(r.ok && dec.decode(r.plain) === 'RESET-OK');
    }
    function susunKirim(p, st) {
        return { action: 'semiKirim', nisn: p.nisn, sesiId: p.sesiId, versi: p.manifest.versi, jumlahSoal: p.manifest.jumlahSoal,
            jawaban: Object.keys(st.jawaban).map(k => st.jawaban[k]), pelanggaran: st.pelanggaran, pakaiDetik: Math.round(st.pakaiMs / 1000),
            mulaiMs: st.mulaiMs, jamMundur: !!st.jamMundur,
            log: (st.log || []).slice(0, 40).map(e => ({ t: e.t, jenis: e.jenis, detail: e.detail, detik: e.detik, id: e.id })) };
    }
    async function kirim(sesiId) {
        const p = await store.get('paket', sesiId), st = await store.get('state', sesiId);
        if (!p || !st || !st.selesai || st.terkirim) return { ok: !!(st && st.terkirim) };
        let j;
        try { j = await postAntre(susunKirim(p, st)); }
        catch (e) { st.kirimPesan = 'Belum ada koneksi ke server. Jawaban aman di perangkat; coba lagi saat ada jaringan.'; await store.put('state', st); return { ok: false, jaringan: true }; }
        if (j && j.ok) { st.terkirim = true; st.hasil = { skor: j.skor, maks: j.maks, benar: j.benar, jumlah: j.jumlah }; st.kirimPesan = ''; st.kirimPermanen = false; }
        else { st.kirimPesan = (j && j.pesan) || 'Gagal mengirim.'; st.kirimPermanen = !!(j && j.permanen); }
        await store.put('state', st);
        return j || { ok: false };
    }
    async function kirimTertunda() {
        let n = 0;
        try { for (const st of await store.all('state')) if (st.selesai && !st.terkirim && !st.kirimPermanen) { const r = await kirim(st.sesiId); if (r && r.ok) n++; } } catch (e) { /* abaikan */ }
        return n;
    }
    function lapor(p, st, tipe) {   // laporan ringan agar guru bisa memantau; gagal = abaikan
        try { post({ action: 'semiLapor', nisn: p.nisn, sesiId: p.sesiId, tipe: tipe, mulaiMs: st.mulaiMs, pelanggaran: st.pelanggaran }).catch(() => {}); } catch (e) { /* abaikan */ }
    }

    Semi._t = { postAntre, kodeDarurat, normToken, cobaToken, bukaAmplop, bukaDenganToken, hitungPakai, sisaDetik, rngSeed, acak, susunTampilan, sudahDijawab, unduh, verifikasiMulai, bukaKunciDenganToken, susunKirim, kirim, kirimTertunda, segarkanManifest,
        setStore: s => { store = s; }, setPost: f => { post = f; }, getStore: () => store };
    if (typeof document === 'undefined') return;   // di luar peramban (uji): berhenti di sini

    // ================================================================ ANTARMUKA
    const R = { paket: null, st: null, items: [], timer: null, simpanT: null, kejadian: null, blurT: null, kunciT: null, lis: [], wake: null, fsAktif: false };
    function root() {
        let el = $('view-semi');
        if (!el) { el = document.createElement('div'); el.id = 'view-semi'; el.className = 'fixed inset-0 z-[85] bg-slate-100 overflow-y-auto hidden'; document.body.appendChild(el); }
        return el;
    }
    const gaya = document.createElement('style');
    gaya.textContent = '.semi-btn{padding:.6rem 1rem;border-radius:.6rem;font-weight:700;font-size:.85rem}.semi-card{background:#fff;border:1px solid #e2e8f0;border-radius:.9rem;padding:1rem}';
    document.head.appendChild(gaya);
    function renderMath(el) { if (g.renderMathInElement && el) { try { g.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false }], throwOnError: false }); } catch (e) { /* abaikan */ } } }
    function dialog(pesan, tanya, ya) {
        return new Promise(res => {
            let d = $('semi-dlg');
            if (!d) { d = document.createElement('div'); d.id = 'semi-dlg'; d.className = 'hidden fixed inset-0 z-[120] bg-slate-900/60 flex items-center justify-center p-4'; d.innerHTML = '<div class="bg-white rounded-xl max-w-sm w-full p-6 shadow-2xl space-y-4"><p id="semi-dlg-p" class="text-sm text-slate-700 whitespace-pre-line leading-relaxed"></p><div class="flex justify-end gap-2"><button id="semi-dlg-n" class="semi-btn bg-slate-200 text-slate-700 hidden">Batal</button><button id="semi-dlg-y" class="semi-btn bg-indigo-600 text-white">OK</button></div></div>'; document.body.appendChild(d); }
            $('semi-dlg-p').innerText = pesan; $('semi-dlg-y').innerText = ya || 'OK'; $('semi-dlg-n').classList.toggle('hidden', !tanya); d.classList.remove('hidden');
            const tutup = v => { d.classList.add('hidden'); res(v); };
            $('semi-dlg-y').onclick = () => tutup(true); $('semi-dlg-n').onclick = () => tutup(false);
        });
    }
    function sibuk(teks) { let b = $('semi-busy'); if (!b) { b = document.createElement('div'); b.id = 'semi-busy'; b.className = 'hidden fixed inset-0 z-[130] bg-slate-900/50 flex items-center justify-center p-4'; b.innerHTML = '<div class="bg-white rounded-2xl px-8 py-6 text-center shadow-2xl"><p id="semi-busy-t" class="text-sm font-semibold text-slate-700"></p><p class="text-xs text-slate-400 mt-1">Mohon tunggu, jangan tutup halaman</p></div>'; document.body.appendChild(b); } if (teks) { $('semi-busy-t').innerText = teks; b.classList.remove('hidden'); } else b.classList.add('hidden'); }

    // ---------------------------------------------------------------- beranda
    Semi.buka = async function () {
        const el = root(); el.classList.remove('hidden'); document.body.style.overflow = 'hidden';
        window.addEventListener('online', onOnline);
        try { if (store === idbStore) await bukaDb(); } catch (e) { el.innerHTML = '<div class="p-6 max-w-md mx-auto text-center"><p class="font-bold text-red-600">Penyimpanan lokal tidak tersedia</p><p class="text-sm text-slate-600 mt-2">Browser ini tidak mendukung penyimpanan data (mungkin mode privat). Gunakan Chrome biasa, bukan jendela penyamaran.</p><button onclick="Semi.tutup()" class="semi-btn bg-slate-200 mt-4">Tutup</button></div>'; return; }
        await berandaRender();
        kirimTertunda().then(n => { if (n) { cfg.toast(n + ' jawaban ujian berhasil terkirim.'); berandaRender(); } });
    };
    Semi.tutup = function () { const el = root(); el.classList.add('hidden'); document.body.style.overflow = ''; cfg.onClose(); };
    function onOnline() { kirimTertunda().then(n => { if (n) { cfg.toast(n + ' jawaban ujian berhasil terkirim.'); if (!R.st || R.st.selesai) Semi.muatUlang(); } }); }
    Semi.muatUlang = function () { if (R.mode === 'hasil') return hasilRender(); return berandaRender(); };

    async function cekPerangkat() {
        const ok = [], masalah = [];
        (typeof indexedDB !== 'undefined' ? ok : masalah).push('Penyimpanan lokal');
        (subtle() ? ok : masalah).push('Enkripsi (perlu HTTPS)');
        const sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
        (sw ? ok : masalah).push(sw ? 'Aplikasi siap offline' : 'Aplikasi belum siap offline (buka LMS sekali lagi saat online)');
        (document.fullscreenEnabled || document.webkitFullscreenEnabled ? ok : masalah).push(document.fullscreenEnabled || document.webkitFullscreenEnabled ? 'Layar penuh' : 'Layar penuh tidak didukung (pelanggaran tetap dicatat)');
        return { ok, masalah };
    }
    async function berandaRender() {
        R.mode = 'beranda';
        const el = root(), u = cfg.getUser(), online = navigator.onLine !== false;
        const pakets = (await store.all('paket')).sort((a, b) => b.unduhMs - a.unduhMs), sts = {};
        for (const p of pakets) sts[p.sesiId] = await store.get('state', p.sesiId);
        const daftar = cfg.getDaftar() || [];
        const unduhan = daftar.filter(x => x.semi && x.status !== 'selesai' && (!pakets.some(p => p.examId === x.id) || x.semi.status === 'dicabut'));
        const cek = await cekPerangkat();
        let h = '<div class="max-w-2xl mx-auto px-4 py-5 pb-20 space-y-4">' +
            '<div class="flex items-center justify-between gap-2"><div><h1 class="text-xl font-bold text-slate-800"><i class="fa-solid fa-wifi-slash mr-1 text-indigo-600"></i> Ujian Semi-offline</h1><p class="text-xs text-slate-500">Soal diunduh dulu saat ada internet, dikerjakan tanpa internet, jawaban dikirim sesudahnya.</p></div><button onclick="Semi.tutup()" class="semi-btn bg-white border border-slate-300 text-slate-700 whitespace-nowrap"><i class="fa-solid fa-xmark mr-1"></i> Tutup</button></div>' +
            '<div class="text-xs ' + (online ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-amber-800 bg-amber-50 border-amber-200') + ' border rounded-lg px-3 py-2">' + (online ? '<i class="fa-solid fa-circle text-[8px] mr-1"></i> Terhubung ke internet' : '<i class="fa-solid fa-circle text-[8px] mr-1"></i> Tidak ada internet. Anda tetap bisa mengerjakan paket yang sudah diunduh.') + '</div>';
        // paket di perangkat
        h += '<div><h2 class="font-bold text-slate-700 mb-2 text-sm">Paket di perangkat ini</h2>';
        if (!pakets.length) h += '<div class="semi-card text-sm text-slate-400 text-center">Belum ada paket soal yang diunduh.</div>';
        for (const p of pakets) {
            const st = sts[p.sesiId], man = p.manifest, now = Date.now();
            let status, aksi = '', warna = 'bg-slate-100 text-slate-600';
            if (st && st.terkirim) { status = 'Terkirim' + (st.hasil ? ' &middot; nilai ' + Math.round(st.hasil.skor / st.hasil.maks * 1000) / 10 : ''); warna = 'bg-emerald-100 text-emerald-700'; aksi = '<button onclick="Semi.aksiHapus(\'' + p.sesiId + '\')" class="semi-btn bg-white border border-slate-300 text-slate-600">Hapus dari perangkat</button>'; }
            else if (st && st.selesai) { status = 'Selesai &middot; belum terkirim'; warna = 'bg-amber-100 text-amber-800'; aksi = '<button onclick="Semi.aksiKirim(\'' + p.sesiId + '\')" class="semi-btn bg-indigo-600 text-white">Kirim jawaban</button>' + (st.kirimPesan ? '<p class="text-xs ' + (st.kirimPermanen ? 'text-red-600' : 'text-amber-700') + ' mt-2">' + esc(st.kirimPesan) + '</p>' : ''); }
            else if (st) { const sisa = sisaDetik(hitungPakai(Object.assign({}, st), now), man.durasi); status = 'Sedang dikerjakan &middot; sisa ' + fmtDur(sisa); warna = 'bg-blue-100 text-blue-700'; aksi = '<button onclick="Semi.aksiLanjut(\'' + p.sesiId + '\')" class="semi-btn bg-indigo-600 text-white">Lanjutkan ujian</button>'; }
            else { const belum = now < man.mulai - 60000, lewat = now > man.mulai + man.masukMenit * 60000 + 60000; status = lewat ? 'Batas masuk terlewat' : belum ? 'Belum dimulai' : 'Siap dikerjakan'; warna = lewat ? 'bg-red-100 text-red-700' : belum ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-700'; aksi = lewat ? '<p class="text-xs text-red-600">Hubungi guru untuk membuka kembali.</p>' : '<button onclick="Semi.aksiToken(\'' + p.sesiId + '\')" class="semi-btn bg-indigo-600 text-white">Masukkan token &amp; mulai</button>'; }
            h += '<div class="semi-card mb-3"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="font-bold text-slate-800">' + esc(p.judul) + '</p><p class="text-xs text-slate-500 mt-0.5">' + esc(p.nama) + ' &middot; ' + esc(p.kelas) + ' &middot; ' + man.durasi + ' menit</p><p class="text-xs text-slate-500">Jadwal mulai: ' + esc(fmtTgl(man.mulai)) + '</p></div><span class="text-[11px] font-bold px-2 py-1 rounded-full whitespace-nowrap ' + warna + '">' + status + '</span></div><div class="mt-3">' + aksi + '</div></div>';
        }
        h += '</div>';
        // unduhan baru
        h += '<div><h2 class="font-bold text-slate-700 mb-2 text-sm">Unduh soal</h2>';
        if (!u || !u.nisn) h += '<div class="semi-card text-xs text-slate-500">Untuk mengunduh soal baru, tutup halaman ini lalu login ke LMS (butuh internet). Paket yang sudah diunduh tetap bisa dikerjakan tanpa login.</div>';
        else if (!unduhan.length) h += '<div class="semi-card text-xs text-slate-400 text-center">Tidak ada paket baru yang tersedia untuk diunduh.' + (online ? ' <button onclick="Semi.aksiMuatDaftar()" class="underline font-bold text-indigo-600 ml-1">Muat ulang daftar</button>' : '') + '</div>';
        else unduhan.forEach(x => { h += '<div class="semi-card mb-3 flex items-center justify-between gap-3"><div class="min-w-0"><p class="font-bold text-slate-800">' + esc(x.judul) + '</p><p class="text-xs text-slate-500">' + x.jumlahSoal + ' soal &middot; ' + x.durasi + ' menit &middot; mulai ' + esc(fmtTgl(x.semi.mulai)) + '</p></div><button ' + (online ? '' : 'disabled') + ' onclick="Semi.aksiUnduh(\'' + esc(x.id) + '\')" class="semi-btn ' + (online ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-400') + ' whitespace-nowrap"><i class="fa-solid fa-download mr-1"></i> Unduh</button></div>'; });
        h += '</div>';
        // kesiapan perangkat
        h += '<div class="semi-card text-xs"><p class="font-bold text-slate-700 mb-1">Kesiapan perangkat</p>' + cek.ok.map(x => '<p class="text-emerald-700"><i class="fa-solid fa-check mr-1"></i>' + esc(x) + '</p>').join('') + cek.masalah.map(x => '<p class="text-amber-700"><i class="fa-solid fa-triangle-exclamation mr-1"></i>' + esc(x) + '</p>').join('') + '<p class="text-slate-400 mt-1">Jam perangkat: ' + esc(new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' })) + ' WIB. Pastikan jam otomatis (jangan diubah manual).</p></div></div>';
        el.innerHTML = h;
        if (online) pakets.forEach(p => { const st = sts[p.sesiId]; if (!st) segarkanManifest(p); });
    }
    Semi.aksiMuatDaftar = function () { cfg.muatDaftar(); setTimeout(berandaRender, 1500); };
    Semi.aksiUnduh = async function (examId) {
        sibuk('Mengunduh paket soal...');
        try { const p = await unduh(examId); cfg.toast('Paket "' + p.judul + '" berhasil diunduh. Siap dikerjakan sesuai jadwal.'); }
        catch (e) { await dialog('Gagal mengunduh: ' + (e && e.message ? e.message : e)); }
        sibuk(); berandaRender(); cfg.muatDaftar(true);
    };
    Semi.aksiHapus = async function (sesiId) { if (await dialog('Hapus paket ini dari perangkat? Jawaban Anda sudah tersimpan di server.', true, 'Hapus')) { await store.del('paket', sesiId); await store.del('state', sesiId); berandaRender(); } };
    Semi.aksiKirim = async function (sesiId) {
        sibuk('Mengirim jawaban...'); const r = await kirim(sesiId); sibuk();
        if (r && r.ok) cfg.toast('Jawaban terkirim.'); else if (r && r.jaringan) await dialog('Belum ada koneksi ke server. Jawaban Anda aman di perangkat ini. Coba lagi saat ada internet.');
        if (R.mode === 'hasil') hasilRender(); else berandaRender();
    };

    // ---------------------------------------------------------------- token
    Semi.aksiToken = async function (sesiId) {
        R.mode = 'token';
        const p = await store.get('paket', sesiId), man = p.manifest;
        root().innerHTML = '<div class="max-w-md mx-auto px-4 py-8 space-y-4"><button onclick="Semi.buka()" class="text-xs text-indigo-700 underline">&larr; Kembali</button>' +
            '<div class="semi-card space-y-3"><h2 class="font-bold text-slate-800 text-lg">' + esc(p.judul) + '</h2><p class="text-xs text-slate-500">' + esc(p.nama) + ' (' + esc(p.kelas) + ') &middot; ' + man.durasi + ' menit &middot; maks. ' + man.maks + ' pelanggaran</p>' +
            '<div class="bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-xs text-indigo-900 leading-relaxed"><b>Aturan ujian:</b><ul class="list-disc pl-4 mt-1 space-y-0.5"><li>Ujian berjalan di layar penuh. Jangan berpindah tab/aplikasi.</li><li>Setiap keluar dari halaman ujian tercatat sebagai pelanggaran' + (man.kunciMenit ? ' dan ujian <b>terkunci ' + man.kunciMenit + ' menit</b> (waktu tetap berjalan)' : '') + '.</li><li>' + man.maks + ' pelanggaran = ujian dihentikan dan jawaban disimpan.</li><li>Jangan menutup atau memuat ulang halaman saat ujian berlangsung.</li></ul></div>' +
            '<label class="block text-sm font-semibold text-slate-700">Token ujian dari guru</label>' +
            '<input id="semi-token" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" class="w-full px-4 py-3 border border-slate-300 rounded-lg text-center text-2xl font-mono tracking-[0.3em] uppercase focus:ring-2 focus:ring-indigo-500 focus:outline-none" placeholder="XXXX-XXXX" onkeydown="if(event.key===\'Enter\')Semi.aksiMulai(\'' + sesiId + '\')">' +
            '<p class="text-[11px] text-slate-400">Token berganti tiap 15 menit. Ketik token yang sedang ditampilkan guru.</p><p id="semi-token-err" class="hidden text-sm text-red-600 font-semibold"></p>' +
            '<label class="flex items-start gap-2 text-sm text-slate-700"><input id="semi-setuju" type="checkbox" class="mt-0.5 w-4 h-4"> <span>Saya sudah membaca dan menyetujui aturan di atas.</span></label>' +
            '<button onclick="Semi.aksiMulai(\'' + sesiId + '\')" class="semi-btn bg-indigo-600 text-white w-full py-3">Mulai Ujian</button></div></div>';
        setTimeout(() => { const i = $('semi-token'); if (i) i.focus(); }, 50);
    };
    // bunyi peringatan (Web Audio, tanpa berkas & tanpa internet) agar pengawas mendengar saat siswa keluar dari ujian
    let _audio = null;
    function siapkanAudio() { try { const A = g.AudioContext || g.webkitAudioContext; if (!A) return; if (!_audio) _audio = new A(); if (_audio.state === 'suspended') _audio.resume(); } catch (e) { /* abaikan */ } }
    function bunyiPeringatan() {
        try {
            siapkanAudio(); if (!_audio) return;
            const t0 = _audio.currentTime;
            [0, 0.35, 0.7].forEach(dt => { const o = _audio.createOscillator(), gn = _audio.createGain(); o.type = 'square'; o.frequency.value = 880; gn.gain.setValueAtTime(0.25, t0 + dt); gn.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.25); o.connect(gn); gn.connect(_audio.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.26); });
            if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        } catch (e) { /* abaikan */ }
    }
    function layarPenuh() { siapkanAudio(); try { const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (f && !document.fullscreenElement && !document.webkitFullscreenElement) { const r = f.call(e); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* abaikan */ } }
    Semi.aksiMulai = async function (sesiId) {
        const err = $('semi-token-err'); err.classList.add('hidden');
        if (!$('semi-setuju').checked) { err.innerText = 'Centang pernyataan persetujuan aturan ujian terlebih dahulu.'; err.classList.remove('hidden'); return; }
        const tk = $('semi-token').value;
        layarPenuh();   // harus dipanggil saat sentuhan siswa masih berlaku
        sibuk('Membuka paket soal...');
        let r; try { r = await verifikasiMulai(sesiId, tk); } catch (e) { r = { ok: false, pesan: 'Gagal membuka paket: ' + (e && e.message ? e.message : e) }; }
        sibuk();
        if (!r.ok) { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* abaikan */ } err.innerText = r.pesan; err.classList.remove('hidden'); return; }
        masuk(sesiId);
    };
    Semi.aksiLanjut = function (sesiId) { layarPenuh(); masuk(sesiId); };

    // ---------------------------------------------------------------- ujian
    function simpan(segera) {
        if (!R.st) return;
        const f = () => { try { store.put('state', R.st); } catch (e) { /* abaikan */ } };
        if (segera) { clearTimeout(R.simpanT); f(); } else { clearTimeout(R.simpanT); R.simpanT = setTimeout(f, 400); }
    }
    async function masuk(sesiId) {
        R.paket = await store.get('paket', sesiId); R.st = await store.get('state', sesiId); R.mode = 'ujian';
        if (!R.st) return Semi.aksiToken(sesiId);
        if (R.st.selesai) return hasilRender();
        hitungPakai(R.st, Date.now());
        if (sisaDetik(R.st, R.paket.manifest.durasi) <= 0) return selesaiUjian('Waktu habis');
        R.items = susunTampilan(R.st.data, sesiId);
        const adaKejadian = R.st.aktif;   // true = halaman sempat ditutup / dimuat ulang saat ujian berjalan
        R.st.aktif = true; simpan(true);
        ujianRender();
        pasangPengawas();
        lapor(R.paket, R.st, 'mulai');
        if (adaKejadian) pelanggaran('muat_ulang', 'Halaman ujian ditutup atau dimuat ulang');
        else if (R.st.kunciSampai > Date.now()) kunciRender();
        mintaWake();
    }
    const pm = () => R.paket.manifest;
    function kartuHtml(it, no) {
        const H = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        let isi = '', ket = '';
        if (it.t === 'pg' || it.t === 'pgk') {
            const jenis = it.t === 'pgk' ? 'checkbox' : 'radio';
            if (it.t === 'pgk') ket = '<p class="text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 mb-3">Pilih <b>semua</b> jawaban yang benar (boleh lebih dari satu).</p>';
            isi = '<div class="space-y-2">' + it.opts.map((o, k) => '<label class="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-indigo-50/50 cursor-pointer"><input type="' + jenis + '" name="q' + it.qi + '" value="' + o.oi + '" class="w-4 h-4"><span class="font-semibold text-slate-600 min-w-[20px]">' + H[k] + '.</span><span class="text-slate-800">' + fmtOpsi(o.text) + '</span></label>').join('') + '</div>';
        } else if (it.t === 'bs') {
            ket = '<p class="text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 mb-3">Tentukan setiap pernyataan <b>Benar</b> atau <b>Salah</b>.</p>';
            isi = '<div class="overflow-x-auto"><table class="w-full text-sm border border-slate-200"><thead class="bg-slate-50 text-xs text-slate-600"><tr><th class="text-left px-3 py-2">Pernyataan</th><th class="px-3 w-16">Benar</th><th class="px-3 w-16">Salah</th></tr></thead><tbody>' + it.items.map((s, k) => '<tr class="border-t border-slate-100"><td class="px-3 py-2">' + s + '</td><td class="text-center"><input type="radio" name="q' + it.qi + '_' + k + '" value="B" class="w-4 h-4"></td><td class="text-center"><input type="radio" name="q' + it.qi + '_' + k + '" value="S" class="w-4 h-4"></td></tr>').join('') + '</tbody></table></div>';
        } else {
            ket = '<p class="text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 mb-3">Pasangkan tiap butir di kiri dengan pilihan jawaban (pilih hurufnya).</p>';
            isi = '<div class="space-y-2">' + it.kiri.map((l, i) => '<div class="flex items-center gap-3 p-3 border border-slate-200 rounded-lg"><span class="font-bold text-slate-500 w-6">' + (i + 1) + '.</span><span class="flex-grow">' + l + '</span><select data-i="' + i + '" class="border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white"><option value="">Pilih</option>' + it.kanan.map((k, ki) => '<option value="' + esc(k.id) + '">' + H[ki] + '</option>').join('') + '</select></div>').join('') + '</div><div class="mt-3 p-3 bg-slate-50 rounded-lg border text-sm space-y-1"><div class="font-semibold text-slate-600 text-xs">Pilihan jawaban:</div>' + it.kanan.map((k, ki) => '<div class="flex gap-2"><span class="font-bold text-slate-500 w-5">' + H[ki] + '.</span><span>' + k.text + '</span></div>').join('') + '</div>';
        }
        return '<div class="bg-white p-5 rounded-xl shadow border border-slate-200" data-qi="' + it.qi + '"><div class="flex items-center justify-between border-b pb-2 mb-3"><span class="font-bold text-indigo-600 text-sm bg-indigo-50 px-3 py-1 rounded-full">Soal Nomor ' + no + '</span><span class="text-xs text-slate-400">Bobot: ' + R.st.data.poin + ' poin</span></div><div class="text-base text-slate-800 mb-3 font-medium leading-relaxed">' + it.q + '</div>' + ket + isi + '</div>';
    }
    const fmtOpsi = t => { const s = String(t); return (/^\s*\$/.test(s) || /<img\b/i.test(s)) ? s : '$' + s + '$'; };
    function bacaKartu(card, it) {
        const qi = it.qi;
        if (it.t === 'pgk') { const sel = []; card.querySelectorAll('input[name="q' + qi + '"]:checked').forEach(c => sel.push(parseInt(c.value, 10))); return { qi, sel }; }
        if (it.t === 'bs') return { qi, bs: it.items.map((_, k) => { const c = card.querySelector('input[name="q' + qi + '_' + k + '"]:checked'); return c ? c.value === 'B' : null; }) };
        if (it.t === 'jodoh') return { qi, jd: it.kiri.map((_, i) => { const s = card.querySelector('select[data-i="' + i + '"]'); return s ? s.value : ''; }) };
        const c = card.querySelector('input[name="q' + qi + '"]:checked'); return { qi, oi: c ? parseInt(c.value, 10) : -1 };
    }
    function pulihkan(card, it, j) {
        if (!j) return; const qi = it.qi;
        if (it.t === 'pgk') (j.sel || []).forEach(oi => { const c = card.querySelector('input[name="q' + qi + '"][value="' + oi + '"]'); if (c) c.checked = true; });
        else if (it.t === 'bs') (j.bs || []).forEach((v, k) => { if (v === true || v === false) { const c = card.querySelector('input[name="q' + qi + '_' + k + '"][value="' + (v ? 'B' : 'S') + '"]'); if (c) c.checked = true; } });
        else if (it.t === 'jodoh') (j.jd || []).forEach((v, i) => { const s = card.querySelector('select[data-i="' + i + '"]'); if (s && v) s.value = v; });
        else if (j.oi >= 0) { const c = card.querySelector('input[name="q' + qi + '"][value="' + j.oi + '"]'); if (c) c.checked = true; }
    }
    function ujianRender() {
        const d = R.st.data, man = pm();
        root().innerHTML = '<div class="max-w-3xl mx-auto px-4 pb-20 select-none">' +
            '<header class="bg-indigo-700 text-white rounded-b-xl px-4 py-4 mb-4 shadow-lg"><div class="flex flex-wrap items-center justify-between gap-2"><div class="min-w-0"><h1 class="text-lg font-bold truncate">' + esc(d.judul) + '</h1><p class="text-xs text-indigo-200">' + esc(R.paket.nama) + ' (' + esc(R.paket.kelas) + ')</p></div>' +
            '<div class="flex items-center gap-2 text-xs"><span id="semi-pel" class="bg-red-100 text-red-700 font-bold px-3 py-1 rounded-full border border-red-200 ' + (d.pengawasan === 'ketat' ? '' : 'hidden') + '">Pelanggaran: <span id="semi-pel-n">0</span>/' + man.maks + '</span><span id="semi-timer" class="bg-white text-indigo-800 font-mono font-bold px-3 py-1 rounded-lg shadow-sm">--:--:--</span><span id="semi-net" class="px-2 py-1 rounded-full text-[10px] font-bold"></span></div></div></header>' +
            '<div id="semi-soal" class="space-y-5">' + R.items.map((it, i) => kartuHtml(it, i + 1)).join('') + '</div>' +
            '<div class="bg-white p-5 rounded-xl shadow mt-6 text-center"><p id="semi-prog" class="text-xs text-slate-500 mb-3"></p><button onclick="Semi.aksiSelesai()" class="semi-btn bg-emerald-600 text-white px-8 py-3">Selesai &amp; simpan jawaban</button></div></div>' +
            '<div id="semi-kunci" class="hidden fixed inset-0 z-[110] bg-black flex items-center justify-center p-6"></div>';
        const wrap = $('semi-soal');
        R.items.forEach(it => { const c = wrap.querySelector('[data-qi="' + it.qi + '"]'); pulihkan(c, it, R.st.jawaban[it.qi]); });
        wrap.addEventListener('change', ev => {
            const c = ev.target.closest('[data-qi]'); if (!c) return;
            const it = R.items.find(x => x.qi === parseInt(c.dataset.qi, 10)); R.st.jawaban[it.qi] = bacaKartu(c, it); simpan(); progres();
        });
        renderMath(wrap); progres(); jaringan(); $('semi-pel-n').innerText = R.st.pelanggaran;
        clearInterval(R.timer); R.timer = setInterval(tick, 1000); tick();
        pasangWatermark();
    }
    function progres() { const n = R.items.filter(it => sudahDijawab(R.st.jawaban[it.qi], it)).length, e = $('semi-prog'); if (e) e.innerText = 'Terjawab ' + n + ' dari ' + R.items.length + ' soal. Jawaban tersimpan otomatis di perangkat ini.'; }
    function jaringan() { const e = $('semi-net'); if (!e) return; const on = navigator.onLine !== false; e.className = 'px-2 py-1 rounded-full text-[10px] font-bold ' + (on ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'); e.innerText = on ? 'ONLINE' : 'OFFLINE'; }
    let _tick = 0;
    function tick() {
        if (!R.st || R.st.selesai) return;
        hitungPakai(R.st, Date.now());
        const sisa = sisaDetik(R.st, pm().durasi), t = $('semi-timer');
        if (t) { t.innerText = fmtDur(sisa); if (sisa <= 600) t.className = 'bg-red-600 text-white font-mono font-bold px-3 py-1 rounded-lg shadow-sm animate-pulse'; }
        if (++_tick % 5 === 0) { simpan(true); jaringan(); }
        if (sisa <= 0) { dialog('WAKTU HABIS. Jawaban Anda disimpan dan akan dikirim.'); selesaiUjian('Waktu habis'); }
    }
    Semi.aksiSelesai = async function () {
        const n = R.items.filter(it => sudahDijawab(R.st.jawaban[it.qi], it)).length;
        const msg = n < R.items.length ? 'Anda baru menjawab ' + n + ' dari ' + R.items.length + ' soal. Yakin ingin menyelesaikan ujian sekarang?' : 'Semua soal sudah dijawab (' + n + '/' + R.items.length + '). Selesaikan ujian sekarang?';
        if (await dialog(msg, true, 'Ya, selesai')) selesaiUjian('Selesai');
    };
    function selesaiUjian(alasan) {
        if (!R.st || R.st.selesai) return;
        hitungPakai(R.st, Date.now());
        R.st.selesai = true; R.st.selesaiMs = Date.now(); R.st.aktif = false; R.st.alasanSelesai = alasan;
        akhiriKejadian(); simpan(true); lepasPengawas(); clearInterval(R.timer); clearInterval(R.kunciT);
        const k = $('semi-kunci'); if (k) k.classList.add('hidden');
        try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* abaikan */ }
        hasilRender(); kirim(R.st.sesiId).then(() => { if (R.mode === 'hasil') hasilRender(); });
    }

    // ---------------------------------------------------------------- hasil
    async function hasilRender() {
        R.mode = 'hasil';
        if (R.paket) { try { const baru = await store.get('state', R.paket.sesiId); if (baru) R.st = baru; } catch (e) { /* pakai salinan memori */ } }   // kirim() menyimpan status terbaru ke penyimpanan
        const st = R.st && R.st.selesai ? R.st : null, p = R.paket;
        if (!st || !p) return berandaRender();
        const nilai = st.hasil ? Math.round(st.hasil.skor / st.hasil.maks * 1000) / 10 : null;
        root().innerHTML = '<div class="max-w-md mx-auto px-4 py-10"><div class="semi-card text-center space-y-3">' +
            '<div class="w-16 h-16 mx-auto rounded-full flex items-center justify-center text-3xl ' + (st.terkirim ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600') + '">' + (st.terkirim ? '&#10003;' : '&#8987;') + '</div>' +
            '<h2 class="text-xl font-bold text-slate-800">Ujian Selesai</h2><p class="text-sm text-slate-600">' + esc(p.judul) + '</p>' +
            (st.terkirim ? '<p class="text-sm text-emerald-700 font-semibold">Jawaban sudah terkirim ke server.</p><div class="bg-slate-50 border rounded-xl p-4"><p class="text-xs text-slate-500 uppercase font-semibold">Nilai Anda</p><p class="text-5xl font-extrabold text-indigo-600">' + String(nilai).replace('.', ',') + '</p></div>'
                : '<p class="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">Jawaban Anda <b>aman tersimpan di perangkat ini</b> tetapi belum terkirim. Sambungkan ke internet; pengiriman dicoba otomatis. Jangan hapus data aplikasi sebelum terkirim.</p>' + (st.kirimPesan ? '<p class="text-xs ' + (st.kirimPermanen ? 'text-red-600' : 'text-amber-700') + '">' + esc(st.kirimPesan) + '</p>' : '') + '<button onclick="Semi.aksiKirim(\'' + p.sesiId + '\')" class="semi-btn bg-indigo-600 text-white w-full py-3">Kirim jawaban sekarang</button>' +
                '<div class="border-t pt-3 space-y-2 text-left"><p class="text-xs text-slate-500"><b>Tidak ada internet sama sekali?</b> Simpan berkas jawaban lalu serahkan ke guru (kirim lewat Bluetooth, WhatsApp, atau flashdisk). Guru mengunggahnya di panel ujian.</p>' +
                '<div class="grid grid-cols-2 gap-2"><button onclick="Semi.aksiEkspor(\'' + p.sesiId + '\')" class="semi-btn bg-white border border-slate-300 text-slate-700">Simpan berkas (.mebak)</button><button onclick="Semi.aksiSalinKode(\'' + p.sesiId + '\')" class="semi-btn bg-white border border-slate-300 text-slate-700">Salin kode jawaban</button></div></div>') +
            '<p class="text-xs text-slate-400">Waktu pengerjaan: ' + fmtDur(st.pakaiMs / 1000) + ' &middot; Pelanggaran: ' + st.pelanggaran + '</p>' +
            '<button onclick="Semi.buka()" class="semi-btn bg-white border border-slate-300 text-slate-700 w-full">Kembali ke menu semi-offline</button></div></div>';
    }
    Semi.aksiEkspor = async function (sesiId) {
        const p = await store.get('paket', sesiId), st = await store.get('state', sesiId); if (!p || !st || !st.selesai) return;
        const blob = new Blob([kodeDarurat(p, st)], { type: 'text/plain' }), url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = 'jawaban_' + String(p.nisn) + '_' + String(p.examId).slice(-6) + '.mebak'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
        cfg.toast('Berkas jawaban disimpan di folder Unduhan. Serahkan ke guru.');
    };
    Semi.aksiSalinKode = async function (sesiId) {
        const p = await store.get('paket', sesiId), st = await store.get('state', sesiId); if (!p || !st || !st.selesai) return;
        const kode = kodeDarurat(p, st);
        try { await navigator.clipboard.writeText(kode); cfg.toast('Kode jawaban disalin. Tempel di pesan WhatsApp ke guru.'); }
        catch (e) { try { prompt('Salin kode jawaban ini secara manual:', kode); } catch (x) { Semi.aksiEkspor(sesiId); } }
    };
    // pengiriman ulang berkala selama halaman hasil terbuka
    setInterval(() => { if (R.mode === 'hasil' && R.st && R.st.selesai && !R.st.terkirim && !R.st.kirimPermanen && navigator.onLine !== false) kirim(R.st.sesiId).then(() => { if (R.mode === 'hasil') hasilRender(); }); }, 30000);

    // ---------------------------------------------------------------- anti pelanggaran
    function pasang(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); R.lis.push([t, ev, fn, opt]); }
    function lepasPengawas() { R.lis.forEach(([t, ev, fn, opt]) => t.removeEventListener(ev, fn, opt)); R.lis = []; clearTimeout(R.blurT); try { if (R.wake) R.wake.release(); } catch (e) { /* abaikan */ } R.wake = null; const w = $('semi-wm'); if (w) w.remove(); }
    const ketat = () => R.st && R.st.data.pengawasan === 'ketat' && !R.st.selesai;
    const fsAda = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    const normal = () => !document.hidden && document.hasFocus() && (!fsAda() || document.fullscreenElement || document.webkitFullscreenElement);
    function pasangPengawas() {
        lepasPengawas();
        pasang(window, 'beforeunload', e => { if (R.st && !R.st.selesai) { e.preventDefault(); e.returnValue = 'Ujian sedang berlangsung.'; return e.returnValue; } });
        pasang(window, 'online', jaringan); pasang(window, 'offline', jaringan);
        pasang(document, 'visibilitychange', () => { if (!ketat()) return; if (document.hidden) { clearTimeout(R.blurT); pelanggaran('tab_hidden', 'Berpindah tab atau membuka aplikasi lain'); } else { if (normal()) akhiriKejadian(); mintaWake(); } });
        pasang(window, 'blur', () => { if (!ketat()) return; clearTimeout(R.blurT); R.blurT = setTimeout(() => { if (!document.hidden && !document.hasFocus()) pelanggaran('window_blur', 'Layar ujian kehilangan fokus (jendela lain atau notifikasi aktif)'); }, 300); });
        pasang(window, 'focus', () => { clearTimeout(R.blurT); if (normal()) akhiriKejadian(); });
        const fsc = () => { if (!ketat() || !fsAda()) return; if (!document.fullscreenElement && !document.webkitFullscreenElement) pelanggaran('exit_fullscreen', 'Keluar dari mode layar penuh'); };
        pasang(document, 'fullscreenchange', fsc); pasang(document, 'webkitfullscreenchange', fsc);
        pasang(document, 'pointerdown', () => { if (R.kejadian && normal()) akhiriKejadian(); }, true);
        const blok = e => { if (ketat()) e.preventDefault(); };
        ['contextmenu', 'copy', 'paste', 'cut'].forEach(ev => pasang(document, ev, blok));
        pasang(document, 'keydown', e => { if (!ketat()) return; if (e.key === 'F12' || e.key === 'F5' || e.key === 'Meta' || e.key === 'OS' || e.key === 'ContextMenu' || e.altKey || (e.ctrlKey && e.shiftKey && 'IiJjCcSs'.includes(e.key)) || (e.ctrlKey && 'uUcCvVsSaApPrR'.includes(e.key)) || (e.metaKey && 'cCvVsSpP'.includes(e.key))) e.preventDefault(); });
        const cetakLayar = e => { if (!ketat() || e.key !== 'PrintScreen') return; e.preventDefault(); try { navigator.clipboard && navigator.clipboard.writeText(''); } catch (x) { /* abaikan */ } R.st.log.push({ t: Date.now(), jenis: 'tangkap_layar', detail: 'Menekan tombol PrintScreen (dicatat, tidak dihitung)' }); simpan(); bunyiPeringatan(); };
        pasang(document, 'keydown', cetakLayar); pasang(document, 'keyup', cetakLayar);
        pasang(g, 'beforeprint', () => { if (ketat()) { R.st.log.push({ t: Date.now(), jenis: 'cetak', detail: 'Mencoba mencetak halaman ujian' }); simpan(); } });
    }
    async function mintaWake() { try { if ('wakeLock' in navigator && !R.wake && R.st && !R.st.selesai) R.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* abaikan */ } }
    function pasangWatermark() {
        if ($('semi-wm')) return;
        const teks = [R.paket.nama, R.paket.nisn, String(R.paket.sesiId).slice(-6)].filter(Boolean).join(' · '), e = esc(teks), w = Math.max(300, teks.length * 10 + 50);
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="170"><text x="' + w / 2 + '" y="85" text-anchor="middle" transform="rotate(-25 ' + w / 2 + ' 85)" font-family="Arial" font-size="15" font-weight="600" fill="#334155" fill-opacity="0.14">' + e + '</text></svg>';
        const d = document.createElement('div'); d.id = 'semi-wm'; d.style.cssText = 'position:fixed;inset:0;z-index:100;pointer-events:none;background-image:url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'; document.body.appendChild(d);
    }
    // satu "kejadian" = satu rangkaian aksi keluar dari ujian; pemicu ganda dalam 2 menit digabung (tidak dihitung)
    function pelanggaran(jenis, detail) {
        if (!ketat()) return;
        const now = Date.now();
        if (R.kejadian && now - R.kejadian.mulai < 120000) { R.st.log.push({ t: now, jenis, detail: detail + ' (digabung dengan kejadian sebelumnya, tidak dihitung)' }); simpan(); return; }
        R.st.pelanggaran++; bunyiPeringatan();
        R.kejadian = { mulai: now, idx: R.st.log.length };
        R.st.log.push({ t: now, jenis, detail, id: 'e' + R.st.pelanggaran + '_' + now.toString(36) });
        const menit = pm().kunciMenit || 0;
        if (menit > 0) R.st.kunciSampai = now + menit * 60000;
        simpan(true); const n = $('semi-pel-n'); if (n) n.innerText = R.st.pelanggaran;
        lapor(R.paket, R.st, 'pelanggaran');
        if (R.st.pelanggaran >= pm().maks) { dialog('Batas pelanggaran tercapai. Ujian dihentikan dan jawaban Anda disimpan.'); selesaiUjian('Batas pelanggaran tercapai'); return; }
        kunciRender();
    }
    function akhiriKejadian() { if (!R.kejadian || !R.st) return; const e = R.st.log[R.kejadian.idx]; if (e) e.detik = Math.round((Date.now() - R.kejadian.mulai) / 1000); R.kejadian = null; simpan(true); }
    function kunciRender() {
        const k = $('semi-kunci'); if (!k || !R.st || R.st.selesai) return;
        $('semi-soal').style.visibility = 'hidden';
        const man = pm(), tiapDetik = () => {
            const sisa = Math.ceil((R.st.kunciSampai - Date.now()) / 1000), kunci = sisa > 0;
            k.innerHTML = '<div class="max-w-md w-full text-center space-y-3"><div class="w-16 h-16 bg-red-600/20 text-red-400 rounded-full flex items-center justify-center mx-auto text-3xl">&#9888;&#65039;</div><h3 class="text-xl font-bold text-red-400">Terdeteksi Pelanggaran</h3>' +
                '<p class="text-slate-200 text-sm leading-relaxed">Anda keluar dari halaman ujian. Pelanggaran ke-' + R.st.pelanggaran + ' dari ' + man.maks + '. Sisa toleransi: ' + Math.max(0, man.maks - R.st.pelanggaran) + ' kali sebelum ujian dihentikan.</p>' +
                (kunci ? '<div class="bg-white/10 rounded-xl p-4"><p class="text-xs text-slate-300">Ujian terkunci. Waktu ujian tetap berjalan.</p><p class="text-4xl font-mono font-bold text-white mt-1">' + fmtDur(sisa).slice(3) + '</p></div>' +
                    '<div class="space-y-2"><p class="text-xs text-slate-300">Atau minta <b>token buka kunci</b> dari guru:</p><input id="semi-reset" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" class="w-full px-3 py-2 rounded-lg text-center font-mono text-lg tracking-widest uppercase text-slate-900" placeholder="XXXX-XXXX"><button onclick="Semi.aksiBukaKunci()" class="semi-btn bg-white text-slate-900 w-full">Buka kunci</button><p id="semi-reset-err" class="text-xs text-red-300 hidden"></p></div>'
                    : '<button onclick="Semi.aksiKembali()" class="semi-btn bg-red-600 text-white w-full py-3">Saya mengerti &amp; kembali ke ujian</button>') + '</div>';
            if (!kunci) clearInterval(R.kunciT);
        };
        k.classList.remove('hidden'); clearInterval(R.kunciT); tiapDetik(); R.kunciT = setInterval(() => { if (!$('semi-reset') || document.activeElement !== $('semi-reset')) tiapDetik(); }, 1000);
    }
    Semi.aksiKembali = function () { layarPenuh(); $('semi-kunci').classList.add('hidden'); $('semi-soal').style.visibility = ''; clearInterval(R.kunciT); akhiriKejadian(); mintaWake(); };
    Semi.aksiBukaKunci = async function () {
        const v = $('semi-reset').value, err = $('semi-reset-err');
        let ok = false; try { ok = await bukaKunciDenganToken(R.st.sesiId, v); } catch (e) { /* abaikan */ }
        if (!ok) { err.innerText = 'Token salah atau kedaluwarsa.'; err.classList.remove('hidden'); return; }
        R.st.kunciSampai = 0; R.st.log.push({ t: Date.now(), jenis: 'buka_kunci', detail: 'Kunci dibuka dengan token dari guru (tidak dihitung)' }); simpan(true); Semi.aksiKembali();
    };
})(typeof window !== 'undefined' ? window : globalThis);
