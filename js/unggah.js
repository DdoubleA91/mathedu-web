// MathEdu Fase 3 — unggah
Object.assign(app, {
applyUploadModes(course) {
                const sCam = course.uploadSummary === 'camera', tCam = course.uploadTask === 'camera';
                document.getElementById('btn-summary-upload').innerHTML = sCam
                    ? '<i class="fa-solid fa-camera mr-1"></i> Ambil Foto dengan Kamera'
                    : '<i class="fa-solid fa-camera mr-1"></i> Pilih Foto / File';
                document.getElementById('btn-student-upload').innerHTML = tCam
                    ? '<i class="fa-solid fa-camera mr-1"></i> Ambil Foto Pekerjaan dengan Kamera'
                    : '<i class="fa-solid fa-upload mr-1"></i> Pilih File Pekerjaan';
                document.getElementById('student-upload-hint').innerText = tCam
                    ? 'Foto pekerjaanmu langsung dengan kamera. Bisa lebih dari satu lembar, semuanya digabung menjadi 1 PDF. Memilih dari galeri tidak diizinkan.'
                    : 'Pilih file untuk dikirim ke Google Drive Guru. Boleh pilih beberapa foto sekaligus, otomatis digabung menjadi 1 PDF.';
            },
            pickUpload(kind) {
                const course = this.state.courses.find(c => c.id === this.state.activeCourseId) || {};
                const cam = (kind === 'summary' ? course.uploadSummary : course.uploadTask) === 'camera';
                const input = document.getElementById(kind === 'summary' ? 'summary-upload' : 'student-upload');
                if (!cam) { input.click(); return; }
                this.camOpen(input, kind === 'summary' ? 'handleSummaryUpload' : 'handleStudentUpload');
            },
            async camOpen(input, handler) {
                this.state.cam = { input, handler, stream: null, blob: null, shots: [], torchOn: false };
                if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                    // Perangkat/browser tanpa akses kamera langsung: minta kamera bawaan HP lewat atribut capture.
                    const f = document.createElement('input');
                    f.type = 'file'; f.accept = 'image/*'; f.setAttribute('capture', 'environment');
                    f.onchange = () => { if (f.files[0]) this.camDeliver([f.files[0]]); };
                    f.click();
                    return;
                }
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
                    this.state.cam.stream = stream;
                    document.getElementById('cam-video').srcObject = stream;
                    this.camInitTorch(stream);
                    const m = document.getElementById('cam-modal'); m.classList.remove('hidden'); m.classList.add('flex');
                    this.camUI('live');
                    const sm = document.getElementById('sheet-modal'); sm.classList.add('hidden'); sm.classList.remove('flex');
                } catch (err) {
                    this.showToast('Kamera tidak bisa dibuka. Izinkan akses kamera di browser lalu coba lagi.', true);
                    if (this.state.sheets) this.sheetsShow();
                }
            },
            // Flash/senter: hanya tersedia di browser yang mendukung (umumnya Chrome Android, kamera belakang).
            camInitTorch(stream) {
                const check = () => {
                    const cam = this.state.cam;
                    if (!cam || cam.stream !== stream) return;
                    let ok = false;
                    try {
                        const t = stream.getVideoTracks()[0];
                        ok = !!(t && t.getCapabilities && t.getCapabilities().torch);
                    } catch (e) {}
                    document.getElementById('cam-flash').classList.toggle('hidden', !ok);
                    document.getElementById('cam-flash-note').classList.toggle('hidden', ok);
                    this.camFlashUI(!!cam.torchOn);
                };
                check();
                setTimeout(check, 700);   // sebagian HP baru melaporkan kemampuan setelah kamera menyala
            },
            camFlashUI(on) {
                document.getElementById('cam-flash-txt').innerText = on ? 'Flash: Nyala' : 'Flash: Mati';
                document.getElementById('cam-flash').classList.toggle('bg-yellow-400', on);
                document.getElementById('cam-flash').classList.toggle('text-gray-900', on);
                document.getElementById('cam-flash').classList.toggle('bg-black/60', !on);
                document.getElementById('cam-flash').classList.toggle('text-white', !on);
            },
            async camToggleFlash() {
                const cam = this.state.cam;
                if (!cam || !cam.stream) return;
                const track = cam.stream.getVideoTracks()[0];
                const next = !cam.torchOn;
                try {
                    await track.applyConstraints({ advanced: [{ torch: next }] });
                    cam.torchOn = next;
                    this.camFlashUI(next);
                } catch (e) {
                    this.showToast('Flash tidak bisa dinyalakan di perangkat ini.', true);
                }
            },
            camUI(mode) {
                const cam = this.state.cam; if (!cam) return;
                const n = cam.shots.length, live = mode === 'live';
                const show = (id, on) => document.getElementById(id).classList.toggle('hidden', !on);
                show('cam-video', live); show('cam-canvas', !live);
                show('cam-snap', live); show('cam-retake', !live); show('cam-add', !live);
                show('cam-send', !live || n > 0);
                document.getElementById('cam-send').innerText = 'Kirim ' + (live ? n : n + 1) + ' Lembar';
                document.getElementById('cam-count').innerText = n ? (n + ' lembar sudah diambil' + (live ? ' - ambil lagi atau kirim' : '')) : '';
                document.getElementById('cam-thumbs').innerHTML = cam.shots.map(sh => `<img src="${sh.url}" class="h-12 rounded border border-white/40">`).join('');
            },
            camSnap() {
                const v = document.getElementById('cam-video'), c = document.getElementById('cam-canvas');
                if (!v.videoWidth) return;
                c.width = v.videoWidth; c.height = v.videoHeight;
                c.getContext('2d').drawImage(v, 0, 0);
                this.state.cam.blob = null;
                c.toBlob(b => { this.state.cam.blob = b; }, 'image/jpeg', 0.9);
                this.camUI('review');
            },
            camRetake() {
                this.state.cam.blob = null;
                this.camUI('live');
            },
            camAdd() {
                const cam = this.state.cam;
                if (!cam || !cam.blob) { this.showToast('Foto belum siap, coba lagi.', true); return; }
                cam.shots.push({ blob: cam.blob, url: URL.createObjectURL(cam.blob) });
                cam.blob = null;
                this.camUI('live');
            },
            camSend() {
                const cam = this.state.cam; if (!cam) return;
                const blobs = cam.shots.map(sh => sh.blob);
                if (cam.blob) blobs.push(cam.blob);
                if (!blobs.length) { this.showToast('Foto belum siap, coba lagi.', true); return; }
                const t = Date.now();
                const files = blobs.map((b, i) => new File([b], 'foto_kamera_' + t + '_' + (i + 1) + '.jpg', { type: 'image/jpeg' }));
                this.camClose();
                this.camDeliver(files, cam);
            },
            camDeliver(files, cam) {
                cam = cam || this.state.cam;
                if (!cam) return;
                const dt = new DataTransfer();
                files.forEach(f => dt.items.add(f));
                cam.input.files = dt.files;
                this[cam.handler]();
            },
            camClose() {
                const cam = this.state.cam;
                if (cam && cam.stream) cam.stream.getTracks().forEach(t => t.stop());
                if (cam) cam.shots.forEach(sh => URL.revokeObjectURL(sh.url));
                const keep = cam && { input: cam.input, handler: cam.handler, shots: [] };
                const m = document.getElementById('cam-modal'); m.classList.add('hidden'); m.classList.remove('flex');
                document.getElementById('cam-video').srcObject = null;
                this.state.cam = keep || null;
                if (this.state.sheets && this.state.sheets.adding) this.sheetsShow();   // kembali ke daftar lembar
            },

            // ===== PRATINJAU LEMBAR (lihat, urutkan, hapus sebelum dikirim) =====
            sheetsIntercept(input, handler) {
                if (this.state.sheetsSending) return false;
                const incoming = [...input.files];
                const sh = this.state.sheets;
                const allImg = incoming.length > 0 && incoming.every(f => f.type.startsWith('image/'));
                if (sh && sh.input === input && sh.adding) {
                    sh.adding = false;
                    if (!allImg) this.showToast('Hanya foto yang bisa ditambahkan.', true);
                    else this.sheetsPush(incoming);
                    input.value = '';
                    this.sheetsShow();
                    return true;
                }
                if (incoming.length > 1 && allImg) {
                    input.value = '';
                    const course = this.state.courses.find(c => c.id === this.state.activeCourseId) || {};
                    const cam = (handler === 'handleSummaryUpload' ? course.uploadSummary : course.uploadTask) === 'camera';
                    this.state.sheets = { input, handler, cam, adding: false, items: [] };
                    this.sheetsPush(incoming);
                    this.sheetsShow();
                    return true;
                }
                return false;
            },
            sheetsPush(files) { files.forEach(f => this.state.sheets.items.push({ file: f, url: URL.createObjectURL(f) })); },
            sheetsShow() {
                if (!this.state.sheets) return;
                if (!this.state.sheets.items.length) { this.sheetsCancel(); return; }
                this.sheetsRender();
                const m = document.getElementById('sheet-modal'); m.classList.remove('hidden'); m.classList.add('flex');
            },
            sheetsRender() {
                const sh = this.state.sheets, n = sh.items.length;
                document.getElementById('sheet-list').innerHTML = sh.items.map((it, i) => `
                    <div class="flex items-center gap-3 border border-gray-200 rounded-lg p-2">
                        <img src="${it.url}" class="w-20 h-20 object-cover rounded border cursor-pointer" onclick="app.sheetsZoom(${i})">
                        <div class="flex-1"><p class="font-bold text-sm text-gray-800">Lembar ${i + 1}</p><p class="text-[10px] text-gray-500">Ketuk foto untuk memperbesar</p></div>
                        <div class="flex flex-col gap-1">
                            <button type="button" ${i === 0 ? 'disabled' : ''} onclick="app.sheetsMove(${i},-1)" class="px-2 py-0.5 border rounded text-xs disabled:opacity-30"><i class="fa-solid fa-arrow-up"></i></button>
                            <button type="button" ${i === n - 1 ? 'disabled' : ''} onclick="app.sheetsMove(${i},1)" class="px-2 py-0.5 border rounded text-xs disabled:opacity-30"><i class="fa-solid fa-arrow-down"></i></button>
                        </div>
                        <button type="button" onclick="app.sheetsRemove(${i})" class="text-red-500 px-2" title="Hapus lembar ini"><i class="fa-solid fa-trash"></i></button>
                    </div>`).join('');
                document.getElementById('sheet-send').innerText = 'Kirim ' + n + ' Lembar';
            },
            sheetsMove(i, d) {
                const it = this.state.sheets.items, j = i + d;
                if (j < 0 || j >= it.length) return;
                [it[i], it[j]] = [it[j], it[i]];
                this.sheetsRender();
            },
            sheetsRemove(i) {
                const sh = this.state.sheets;
                URL.revokeObjectURL(sh.items[i].url);
                sh.items.splice(i, 1);
                this.sheetsShow();
            },
            sheetsZoom(i) {
                document.getElementById('sheet-zoom-img').src = this.state.sheets.items[i].url;
                const z = document.getElementById('sheet-zoom'); z.classList.remove('hidden'); z.classList.add('flex');
            },
            sheetsAdd() {
                const sh = this.state.sheets; if (!sh) return;
                sh.adding = true;
                if (sh.cam) this.camOpen(sh.input, sh.handler); else sh.input.click();
            },
            sheetsCancel() {
                const sh = this.state.sheets;
                if (sh) sh.items.forEach(it => URL.revokeObjectURL(it.url));
                this.state.sheets = null;
                const m = document.getElementById('sheet-modal'); m.classList.add('hidden'); m.classList.remove('flex');
            },
            sheetsSend() {
                const sh = this.state.sheets;
                if (!sh || !sh.items.length) return;
                const dt = new DataTransfer();
                sh.items.forEach(it => dt.items.add(it.file));
                const { input, handler } = sh;
                this.sheetsCancel();
                input.files = dt.files;
                this.state.sheetsSending = true;
                try { this[handler](); } finally { this.state.sheetsSending = false; }
            },

            // Gabungkan beberapa foto menjadi 1 PDF (1 foto/1 file non-gambar dikirim apa adanya).
            async prepareUpload(files) {
                if (files.length === 1) return this.compressImageForUpload(files[0]);
                if (!files.every(f => f.type.startsWith('image/'))) throw new Error('Untuk banyak file, semuanya harus berupa foto.');
                if (!(window.jspdf && window.jspdf.jsPDF)) throw new Error('Pustaka PDF belum termuat, periksa internet lalu coba lagi.');
                const { jsPDF } = window.jspdf;
                let pdf = null;
                for (const f of files) {
                    const { base64 } = await this.compressImageForUpload(f, 1400, 0.7);
                    // Paksa jadi JPEG (jaga-jaga file asli PNG/WebP) sekaligus ambil ukurannya.
                    const dim = await new Promise((res, rej) => {
                        const im = new Image();
                        im.onload = () => {
                            const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
                            const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0);
                            res({ w: im.width, h: im.height, jpg: c.toDataURL('image/jpeg', 0.7) });
                        };
                        im.onerror = () => rej(new Error('Foto tidak bisa dibaca.')); im.src = base64;
                    });
                    const land = dim.w > dim.h;
                    const pw = land ? 297 : 210, ph = land ? 210 : 297, m = 5;
                    if (!pdf) pdf = new jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
                    else pdf.addPage('a4', land ? 'landscape' : 'portrait');
                    const r = Math.min((pw - 2 * m) / dim.w, (ph - 2 * m) / dim.h);
                    const w = dim.w * r, h = dim.h * r;
                    pdf.addImage(dim.jpg, 'JPEG', (pw - w) / 2, (ph - h) / 2, w, h);
                }
                return { base64: pdf.output('datauristring'), mimeType: 'application/pdf', fileName: 'Lembar_' + files.length + '_halaman.pdf' };
            }
});
