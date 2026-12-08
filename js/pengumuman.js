// MathEdu Fase 3 — pengumuman
// ===================== PENGUMUMAN: bullet, numbering, tebal =====================
        // Teks disimpan apa adanya (tetap kompatibel dengan pengumuman lama). Format dibaca saat ditampilkan:
        //   "- butir" / "* butir" -> bullet,  "1. butir" / "1) butir" -> numbering,  **teks** -> tebal,  https://... -> tautan.
        Object.assign(app, {
            formatPengumuman(text) {
                const esc = t => this.escapeHtml(t);
                const inline = t => {
                    let x = esc(t);
                    x = x.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
                    x = x.replace(/(https?:\/\/[^\s<"']*[^\s<"'.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener" class="text-brand-blue underline break-all">$1</a>');
                    return x;
                };
                const reB = /^\s*[-*\u2022]\s+(.*)$/, reN = /^\s*(\d+)[.)]\s+(.*)$/;
                const lines = String(text == null ? '' : text).replace(/\r/g, '').split('\n');
                let html = '', i = 0;
                const spacer = '<div class="h-2"></div>';
                while (i < lines.length) {
                    const L = lines[i];
                    if (reB.test(L)) {
                        let items = '';
                        while (i < lines.length && reB.test(lines[i])) { items += '<li>' + inline(lines[i].match(reB)[1]) + '</li>'; i++; }
                        html += '<ul class="list-disc pl-5 my-1 space-y-0.5">' + items + '</ul>';
                    } else if (reN.test(L)) {
                        const mulai = parseInt(L.match(reN)[1], 10);
                        let items = '';
                        while (i < lines.length && reN.test(lines[i])) { items += '<li>' + inline(lines[i].match(reN)[2]) + '</li>'; i++; }
                        html += '<ol class="list-decimal pl-5 my-1 space-y-0.5" start="' + mulai + '">' + items + '</ol>';
                    } else if (L.trim() === '') {
                        if (html && !html.endsWith(spacer)) html += spacer;
                        i++;
                    } else {
                        html += '<div>' + inline(L) + '</div>';
                        i++;
                    }
                }
                while (html.endsWith(spacer)) html = html.slice(0, -spacer.length);
                return html;
            },

            // Beri / lepas penanda daftar pada baris yang dipilih (atau baris tempat kursor berada).
            annToggleList(v, s, e, jenis) {
                const ls = v.lastIndexOf('\n', s - 1) + 1;
                const ee = (e > s && v[e - 1] === '\n') ? e - 1 : e;
                let le = v.indexOf('\n', ee); if (le === -1) le = v.length;
                const lines = v.slice(ls, le).split('\n');
                const reB = /^(\s*)[-*\u2022]\s+/, reN = /^(\s*)\d+[.)]\s+/;
                const terisi = lines.filter(l => l.trim() !== '');
                const semuaB = terisi.length > 0 && terisi.every(l => reB.test(l));
                const semuaN = terisi.length > 0 && terisi.every(l => reN.test(l));
                const lepas = (jenis === 'bullet' && semuaB) || (jenis === 'number' && semuaN);
                let n = 0;
                const baru = lines.map(l => {
                    if (l.trim() === '' && lines.length > 1) return l;
                    const dasar = l.replace(reB, '$1').replace(reN, '$1');
                    if (lepas) return dasar;
                    const ind = dasar.match(/^\s*/)[0];
                    n++;
                    return ind + (jenis === 'bullet' ? '- ' : n + '. ') + dasar.slice(ind.length);
                }).join('\n');
                const kursor = lines.length === 1 && s === e;
                return { value: v.slice(0, ls) + baru + v.slice(le), start: kursor ? ls + baru.length : ls, end: ls + baru.length };
            },

            // Enter di dalam daftar: lanjutkan butir berikutnya; Enter di butir kosong: akhiri daftar.
            annEnter(v, caret) {
                const ls = v.lastIndexOf('\n', caret - 1) + 1;
                const sebelum = v.slice(ls, caret);
                let le = v.indexOf('\n', caret); if (le === -1) le = v.length;
                const sesudahKosong = v.slice(caret, le).trim() === '';
                let m = sebelum.match(/^(\s*)([-*\u2022])\s+(.*)$/);
                if (m) {
                    if (m[3].trim() === '' && sesudahKosong) return { value: v.slice(0, ls) + v.slice(le), caret: ls };
                    const mk = m[1] + m[2] + ' ';
                    return { value: v.slice(0, caret) + '\n' + mk + v.slice(caret), caret: caret + 1 + mk.length };
                }
                m = sebelum.match(/^(\s*)(\d+)([.)])\s+(.*)$/);
                if (m) {
                    if (m[4].trim() === '' && sesudahKosong) return { value: v.slice(0, ls) + v.slice(le), caret: ls };
                    const mk = m[1] + (parseInt(m[2], 10) + 1) + m[3] + ' ';
                    return { value: v.slice(0, caret) + '\n' + mk + v.slice(caret), caret: caret + 1 + mk.length };
                }
                return null;
            },

            annTerapkan(jenis) {
                const ta = document.getElementById('new-announcement-text');
                const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
                let r;
                if (jenis === 'bold') {
                    if (s === e) { r = { value: v.slice(0, s) + '**teks**' + v.slice(e), start: s + 2, end: s + 6 }; }
                    else { r = { value: v.slice(0, s) + '**' + v.slice(s, e) + '**' + v.slice(e), start: s + 2, end: e + 2 }; }
                } else {
                    r = this.annToggleList(v, s, e, jenis);
                }
                ta.value = r.value;
                ta.focus();
                ta.setSelectionRange(r.start, r.end);
                this.annPreview();
            },

            annKeydown(ev) {
                if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
                const ta = ev.target;
                if (ta.selectionStart !== ta.selectionEnd) return;
                const r = this.annEnter(ta.value, ta.selectionStart);
                if (!r) return;
                ev.preventDefault();
                ta.value = r.value;
                ta.setSelectionRange(r.caret, r.caret);
                this.annPreview();
            },

            annPreview() {
                const ta = document.getElementById('new-announcement-text'), box = document.getElementById('ann-preview');
                if (!ta || !box) return;
                const v = ta.value.trim();
                box.innerHTML = v ? this.formatPengumuman(v) : '<span class="text-gray-400">Pratinjau pengumuman muncul di sini.</span>';
            }
        });
        // ===================== PENGUMUMAN: edit, salin, lampiran gambar / PDF =====================
        // Lampiran diunggah ke Google Drive lewat endpoint Apps Script yang sama dengan unggahan gambar soal.
        // Di pengumuman hanya disimpan { id, name, type } sehingga data Firebase tetap kecil.
        Object.assign(app, {
            ANN_MAKS_LAMPIRAN: 5,
            ANN_MAKS_PDF_MB: 8,
            ANN_TIPE_UPLOAD: ['pengumuman', 'soal-video'],   // jika tipe pertama ditolak server, dicoba tipe kedua

            annFileIdOk(id) { return /^[\w-]{10,}$/.test(String(id || '')); },
            annFilesOf(a) {
                const f = a && a.files;
                if (!f) return [];
                return (Array.isArray(f) ? f : Object.values(f)).filter(x => x && this.annFileIdOk(x.id))
                    .map(x => ({ id: String(x.id), name: String(x.name || 'Lampiran').slice(0, 80), type: x.type === 'pdf' ? 'pdf' : 'image' }));
            },
            annUrlLihat(id) { return 'https://drive.google.com/file/d/' + id + '/view'; },
            annUrlGambar(id) { return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1000'; },
            annGambarGagal(img) {
                const s = document.createElement('span');
                s.className = 'text-xs text-gray-400';
                s.innerText = 'Gambar tidak dapat ditampilkan. Klik untuk membuka di Google Drive.';
                img.replaceWith(s);
            },
            htmlLampiran(a, ringkas) {
                const files = this.annFilesOf(a);
                if (!files.length) return '';
                const esc = t => this.escapeHtml(t).replace(/"/g, '&quot;');
                if (ringkas) {
                    return '<div class="flex flex-wrap gap-1 mt-1.5">' + files.map(f =>
                        `<span class="inline-flex items-center gap-1 text-[11px] bg-white border border-gray-200 rounded px-2 py-0.5 text-gray-600"><i class="fa-solid fa-${f.type === 'pdf' ? 'file-pdf text-red-500' : 'image text-brand-blue'}"></i> ${esc(f.name)}</span>`).join('') + '</div>';
                }
                return '<div class="mt-2 space-y-2">' + files.map(f => f.type === 'pdf'
                    ? `<a href="${this.annUrlLihat(f.id)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 max-w-full"><i class="fa-solid fa-file-pdf text-red-500 text-base"></i><span class="truncate">${esc(f.name)}</span><span class="text-brand-blue flex-shrink-0">Buka PDF</span></a>`
                    : `<a href="${this.annUrlLihat(f.id)}" target="_blank" rel="noopener" class="block"><img src="${this.annUrlGambar(f.id)}" alt="${esc(f.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="app.annGambarGagal(this)" class="max-h-64 max-w-full rounded-lg border border-gray-200 bg-white"></a>`).join('') + '</div>';
            },

            // ---------- status editor ----------
            annDraftBaru() { return { editId: null, files: [], asli: [], uploaded: [] }; },
            annDipakaiLain(fid, exceptId) {
                return (this.state.announcements || []).some(x => x.id !== exceptId && this.annFilesOf(x).some(f => f.id === fid));
            },
            annHapusDrive(ids, exceptId) {
                const aman = (ids || []).filter(fid => !this.annDipakaiLain(fid, exceptId));
                if (aman.length) this.deleteFilesFromDrive(aman);
            },
            // Unggahan yang belum diterbitkan dibuang dari Drive (kecuali dipakai pengumuman lain).
            annBersihkanUpload() {
                const d = this.state.annDraft;
                if (!d) return;
                const hapus = d.uploaded.filter(fid => !this.annDipakaiLain(fid, null));
                if (hapus.length) this.deleteFilesFromDrive(hapus);
                d.uploaded = [];
            },
            annBersihkanDraft() { this.annBersihkanUpload(); this.state.annDraft = this.annDraftBaru(); },
            annRenderDraftUI() {
                const d = this.state.annDraft, ed = !!d.editId;
                const esc = t => this.escapeHtml(t).replace(/"/g, '&quot;');
                const banner = document.getElementById('ann-edit-banner');
                if (banner) banner.classList.toggle('hidden', !ed);
                const btn = document.getElementById('btn-kirim-ann');
                if (btn) btn.innerHTML = ed ? '<i class="fa-solid fa-floppy-disk mr-1"></i> Simpan Perubahan' : '<i class="fa-solid fa-paper-plane mr-1"></i> Kirim Pengumuman';
                const box = document.getElementById('ann-files');
                if (box) box.innerHTML = d.files.map((f, i) => `<div class="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg pl-1 pr-2 py-1 max-w-full">
                    ${f.type === 'pdf' ? '<div class="w-10 h-10 flex items-center justify-center bg-red-50 text-red-500 rounded"><i class="fa-solid fa-file-pdf"></i></div>'
                        : `<img src="${this.annUrlGambar(f.id)}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'" class="w-10 h-10 object-cover rounded border">`}
                    <span class="text-xs text-gray-700 truncate max-w-[10rem]">${esc(f.name)}</span>
                    <button type="button" onclick="app.annHapusFile(${i})" class="text-gray-400 hover:text-red-500" title="Lepas lampiran"><i class="fa-solid fa-xmark"></i></button></div>`).join('');
                this.annPreview();
            },

            // ---------- edit / salin ----------
            annEdit(id) {
                const a = (this.state.announcements || []).find(x => x.id === id);
                if (!a) return;
                this.annBersihkanUpload();
                const files = this.annFilesOf(a);
                this.state.annDraft = { editId: id, files: files.map(f => ({ ...f })), asli: files.map(f => ({ ...f })), uploaded: [] };
                const ta = document.getElementById('new-announcement-text');
                ta.value = a.text || '';
                document.getElementById('ann-perbarui-tgl').checked = false;
                document.getElementById('ann-edit-tgl').innerText = this.formatAnnouncementDate(a.createdAt);
                this.annRenderDraftUI();
                ta.focus();
                const b = document.getElementById('ann-edit-banner');
                if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
            },
            annSalin(id) {
                const a = (this.state.announcements || []).find(x => x.id === id);
                if (!a) return;
                this.annBersihkanUpload();
                const files = this.annFilesOf(a);
                this.state.annDraft = { editId: null, files: files.map(f => ({ ...f })), asli: [], uploaded: [] };
                const ta = document.getElementById('new-announcement-text');
                ta.value = a.text || '';
                this.annRenderDraftUI();
                ta.focus();
                this.showToast('Isi pengumuman disalin ke editor. Ubah seperlunya, lalu klik Kirim Pengumuman.');
            },
            annBatalEdit() {
                this.annBersihkanUpload();
                this.state.annDraft = this.annDraftBaru();
                document.getElementById('new-announcement-text').value = '';
                this.annRenderDraftUI();
            },

            // ---------- lampiran ----------
            async annUnggah(file) {
                const gambar = /^image\/(jpeg|png|webp|gif)$/.test(file.type), pdf = file.type === 'application/pdf';
                if (!gambar && !pdf) throw new Error('hanya gambar (JPG, PNG, WebP, GIF) atau PDF');
                if (pdf && file.size > this.ANN_MAKS_PDF_MB * 1024 * 1024) throw new Error('PDF maksimal ' + this.ANN_MAKS_PDF_MB + ' MB');
                let base64, mimeType, fileName;
                if (gambar) {
                    ({ base64, mimeType, fileName } = await this.compressImageForUpload(file, 1600, 0.8));
                } else {
                    base64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('gagal membaca file')); r.readAsDataURL(file); });
                    mimeType = 'application/pdf'; fileName = file.name;
                }
                let galat = 'tidak diketahui';
                for (const tipe of this.ANN_TIPE_UPLOAD) {
                    try {
                        const res = await fetch(appsScriptUrl, { method: 'POST', body: JSON.stringify({
                            fileName: 'Pengumuman_' + Date.now() + '_' + fileName, mimeType: mimeType, base64Data: base64.split(',')[1],
                            courseTitle: 'Pengumuman', uploadType: tipe }) });
                        const r = await res.json();
                        const fid = r && (r.fileId || this.extractDriveFileId(r.fileUrl || r.url));
                        if (r && r.status === 'success' && this.annFileIdOk(fid)) return { id: String(fid), name: String(file.name).slice(0, 80), type: pdf ? 'pdf' : 'image' };
                        galat = (r && (r.message || r.error)) || galat;
                    } catch (e) { galat = (e && e.message) || String(e); }
                }
                throw new Error(galat);
            },
            async annPilihFile(input) {
                const list = Array.from(input.files || []);
                input.value = '';
                if (!list.length) return;
                const d = this.state.annDraft;
                let ditambah = 0; const gagal = [];
                this.mulaiLoading('Mengunggah lampiran...');
                try {
                    for (const file of list) {
                        if (d.files.length >= this.ANN_MAKS_LAMPIRAN) { gagal.push(file.name + ' (maksimal ' + this.ANN_MAKS_LAMPIRAN + ' lampiran)'); continue; }
                        try { const f = await this.annUnggah(file); d.files.push(f); d.uploaded.push(f.id); ditambah++; }
                        catch (e) { gagal.push(file.name + ': ' + ((e && e.message) || e)); }
                    }
                } finally { this.akhiriLoading(); }
                this.annRenderDraftUI();
                if (gagal.length) this.showToast('Sebagian lampiran gagal: ' + gagal.join('; '), true);
                else if (ditambah) this.showToast(ditambah + ' lampiran ditambahkan. Klik tombol di bawah untuk menerbitkan.');
            },
            annHapusFile(i) {
                const d = this.state.annDraft, f = d.files[i];
                if (!f) return;
                d.files.splice(i, 1);
                const k = d.uploaded.indexOf(f.id);
                if (k >= 0) {   // unggahan baru yang belum diterbitkan: langsung dibuang dari Drive
                    d.uploaded.splice(k, 1);
                    if (!this.annDipakaiLain(f.id, null)) this.deleteFilesFromDrive([f.id]);
                }
                this.annRenderDraftUI();
            },

            // ---------- simpan / hapus ----------
            addAnnouncement() {
                const d = this.state.annDraft;
                const text = document.getElementById('new-announcement-text').value.trim();
                if (!text && !d.files.length) { this.showToast('Tulis isi pengumuman atau lampirkan file dulu.', true); return; }
                const now = new Date().toISOString();
                const files = d.files.map(f => ({ id: f.id, name: f.name, type: f.type }));
                const selesai = (pesan) => {
                    d.uploaded = [];   // sudah diterbitkan: jangan dibersihkan lagi
                    this.state.annDraft = this.annDraftBaru();
                    document.getElementById('new-announcement-text').value = '';
                    this.annRenderDraftUI();
                    this.showToast(pesan);
                };
                const gagal = (err) => { console.error(err); this.showToast('Gagal menyimpan pengumuman. Periksa koneksi internet.', true); };
                if (d.editId) {
                    const editId = d.editId;
                    if (!(this.state.announcements || []).find(x => x.id === editId)) { this.showToast('Pengumuman yang diedit sudah tidak ada.', true); this.annBatalEdit(); return; }
                    const upd = { text: text, files: files.length ? files : null, editedAt: now };
                    if (document.getElementById('ann-perbarui-tgl').checked) upd.createdAt = now;
                    const dihapus = d.asli.map(f => f.id).filter(fid => !files.some(f => f.id === fid));
                    database.ref('announcements/' + editId).update(upd).then(() => {
                        this.annHapusDrive(dihapus, editId);
                        selesai('Perubahan pengumuman disimpan.');
                    }).catch(gagal);
                } else {
                    const data = { text: text, createdAt: now };
                    if (files.length) data.files = files;
                    database.ref('announcements').push(data).then(() => selesai('Pengumuman berhasil dikirim!')).catch(gagal);
                }
            },
            deleteAnnouncement(id) {
                const a = (this.state.announcements || []).find(x => x.id === id);
                if (!a) return;
                const files = this.annFilesOf(a);
                if (!window.confirm('Hapus pengumuman ini?' + (files.length ? '\n' + files.length + ' lampiran di Google Drive juga akan dipindah ke Trash.' : ''))) return;
                database.ref('announcements/' + id).remove();
                this.annHapusDrive(files.map(f => f.id), id);
                if (this.state.annDraft && this.state.annDraft.editId === id) this.annBatalEdit();
                this.showToast('Pengumuman dihapus.');
            }
        });
        app.state.annDraft = app.annDraftBaru();
        (function () {
            const bukaAsli = app.openAnnouncementsModal, tutupAsli = app.closeModals;
            app.openAnnouncementsModal = function () {
                bukaAsli.apply(this, arguments);
                this.state.annDraft = this.annDraftBaru();
                this.annRenderDraftUI();
            };
            app.closeModals = function () {
                const m = document.getElementById('modal-announcements');
                if (m && !m.classList.contains('hidden')) this.annBersihkanDraft();   // buang unggahan yang tidak jadi diterbitkan
                return tutupAsli.apply(this, arguments);
            };
        })();


        
