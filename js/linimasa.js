// MathEdu — Linimasa Semester
// Menampilkan perjalanan belajar satu semester sebagai timeline vertikal.
// Membaca data dari: jurnal/<tahun>/<kelas> dan keaktifan/<periode>/<kelas__mapel>
// TIDAK mengubah struktur data yang sudah ada.
Object.assign(app, {

    // ─── Konstanta ────────────────────────────────────────────────────────────
    LM_IKON_JENIS: {
        'Tatap muka'        : { ico: 'fa-chalkboard-user', bg: 'bg-blue-100',   ring: 'border-blue-400',   tx: 'text-blue-700'   },
        'Daring'            : { ico: 'fa-laptop',          bg: 'bg-purple-100', ring: 'border-purple-400', tx: 'text-purple-700' },
        'Ulangan / asesmen' : { ico: 'fa-file-pen',        bg: 'bg-amber-100',  ring: 'border-amber-400',  tx: 'text-amber-700'  },
        'Penugasan'         : { ico: 'fa-clipboard-list',  bg: 'bg-green-100',  ring: 'border-green-400',  tx: 'text-green-700'  },
    },
    LM_DEFAULT_JENIS: { ico: 'fa-calendar-day', bg: 'bg-gray-100', ring: 'border-gray-300', tx: 'text-gray-600' },

    // ─── Halaman ──────────────────────────────────────────────────────────────
    async renderLinimasa() {
        const box = document.getElementById('lm-container');
        if (!box) return;
        box.innerHTML = this.lmSkeletonHtml();

        const isAdmin = this.state.role === 'admin';
        const isStudent = this.state.role === 'student';
        if (!isAdmin && !isStudent) {
            box.innerHTML = '<p class="text-center text-gray-400 py-16">Masuk terlebih dahulu untuk melihat linimasa.</p>';
            return;
        }

        // filter kelas
        const selKelas = document.getElementById('lm-kelas');
        const selMapel = document.getElementById('lm-mapel');
        const p = this.periodNow();

        // isi dropdown kelas
        const kelasList = this.classList();
        if (selKelas) {
            const prev = selKelas.value;
            const opts = isStudent
                ? [this.state.currentUser.kelas].filter(Boolean)
                : kelasList;
            selKelas.innerHTML = opts.map(k => `<option value="${this.escapeHtml(k)}">${this.escapeHtml(k)}</option>`).join('');
            if (prev && opts.includes(prev)) selKelas.value = prev;
            if (isStudent) { selKelas.value = this.state.currentUser.kelas; selKelas.disabled = true; }
        }

        const kelas = (selKelas && selKelas.value) || (isStudent ? this.state.currentUser.kelas : kelasList[0]) || '';
        if (!kelas) { box.innerHTML = '<p class="text-center text-gray-400 py-8">Belum ada data kelas.</p>'; return; }

        // muat jurnal & keaktifan sekaligus
        let jItems = [], akData = {};
        try {
            const tk = this.tahunKey(p.tahun);
            const kk  = this.gradesKey(kelas);
            const pk  = this.periodKey(p.tahun, p.semester);

            const [snapJ, snapAk] = await Promise.all([
                database.ref('jurnal/' + tk + '/' + kk).once('value'),
                database.ref('keaktifan/' + pk).once('value')
            ]);

            // kumpulkan jurnal semester ini untuk kelas ini
            const raw = snapJ.val() || {};
            Object.keys(raw).forEach(id => {
                const e = raw[id];
                if (e && typeof e === 'object' && e.semester === p.semester) jItems.push(Object.assign({}, e, { id }));
            });
            jItems.sort((a, b) => String(b.tgl).localeCompare(String(a.tgl)));   // terbaru di atas

            // keaktifan: { <kelas__mapel>: { <nisn>: { <tgl>: n } } }
            akData = snapAk.val() || {};
        } catch (err) {
            console.error(err);
            box.innerHTML = '<p class="text-center text-red-500 py-8">Gagal memuat data. Coba muat ulang halaman.</p>';
            return;
        }

        // isi dropdown mapel
        const mapelSet = [...new Set(jItems.map(e => e.mapel).filter(Boolean))].sort();
        if (selMapel) {
            const prev = selMapel.value;
            selMapel.innerHTML = '<option value="__semua">Semua mapel</option>' + mapelSet.map(m => `<option value="${this.escapeHtml(m)}">${this.escapeHtml(m)}</option>`).join('');
            if (prev && ([...(selMapel.options)].some(o => o.value === prev))) selMapel.value = prev;
        }
        const mapelFilter = (selMapel && selMapel.value !== '__semua') ? selMapel.value : null;
        const filtered = mapelFilter ? jItems.filter(e => this.mapelSlug(e.mapel) === this.mapelSlug(mapelFilter)) : jItems;

        if (!filtered.length) {
            box.innerHTML = `<div class="text-center py-16 text-gray-400"><i class="fa-solid fa-calendar-xmark text-4xl mb-3 block"></i>Belum ada jurnal untuk ${this.escapeHtml(kelas)} Semester ${p.semester}.</div>`;
            return;
        }

        // ringkasan atas
        const terlaksana = filtered.filter(e => e.terlaksana !== false);
        const totalJP    = terlaksana.reduce((s, e) => s + (Number(e.jp) || 0), 0);
        const totalHadir = terlaksana.reduce((s, e) => s + (e.total > 0 ? Number(e.hadir) || 0 : 0), 0);
        const totalTotal = terlaksana.reduce((s, e) => s + (Number(e.total) || 0), 0);
        const pctHadir   = totalTotal ? Math.round(totalHadir / totalTotal * 100) : null;

        const ringkasanHtml = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            ${this.lmStatTile('Pertemuan', filtered.length, 'fa-calendar-check', 'text-blue-600')}
            ${this.lmStatTile('JP Terlaksana', totalJP, 'fa-clock', 'text-purple-600')}
            ${this.lmStatTile('Rata Kehadiran', pctHadir !== null ? pctHadir + '%' : '—', 'fa-users', 'text-green-600')}
            ${this.lmStatTile('Tidak Terlaksana', filtered.length - terlaksana.length, 'fa-calendar-xmark', 'text-orange-500')}
        </div>`;

        // bangun HTML timeline
        const timelineHtml = filtered.map((e, idx) => this.lmKartuHtml(e, akData, kelas, isAdmin, isStudent, idx)).join('');

        box.innerHTML = ringkasanHtml + `<div class="relative">${timelineHtml}</div>`;
    },

    // ─── Satu kartu pertemuan ─────────────────────────────────────────────────
    lmKartuHtml(e, akData, kelas, isAdmin, isStudent, idx) {
        const esc = t => this.escapeHtml(t);
        const jenis = this.LM_IKON_JENIS[e.jenis] || this.LM_DEFAULT_JENIS;
        const batalRow = e.terlaksana === false;
        const tglLabel = this.lmTglPanjang(e.tgl);
        const noPert   = idx + 1;
        const nisn     = isStudent ? this.state.currentUser.nisn : null;

        // ── Kehadiran ─────────────────────────────────────────────────────────
        let hadirHtml = '';
        if (!batalRow) {
            if (isAdmin) {
                const absenList = Object.values(e.absen || {});
                const jmlAbsen  = absenList.length;
                hadirHtml = `<div class="flex items-center gap-2 flex-wrap text-xs mt-2">
                    <span class="inline-flex items-center gap-1 bg-green-50 text-green-700 px-2 py-0.5 rounded-full font-semibold">
                        <i class="fa-solid fa-circle-check"></i> Hadir ${esc(e.hadir ?? '—')}/${esc(e.total ?? '—')}
                    </span>`;
                if (jmlAbsen) {
                    hadirHtml += absenList.map(a =>
                        `<span class="inline-flex items-center gap-1 bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                            <i class="fa-solid fa-circle-xmark text-red-400"></i> ${esc(a.n || a.nisn)} <span class="text-gray-400">(${esc(this.JR_NAMA_STATUS[a.st] || a.st)}${a.a ? ': ' + esc(a.a) : ''})</span>
                        </span>`).join('');
                }
                hadirHtml += '</div>';
            } else {
                // siswa: lihat status dirinya sendiri
                const stSiswa = (e.absen && e.absen[nisn]) ? e.absen[nisn] : null;
                const stLabel = stSiswa
                    ? `<span class="inline-flex items-center gap-1 bg-red-50 text-red-700 px-2 py-0.5 rounded-full font-semibold"><i class="fa-solid fa-circle-xmark"></i> ${esc(this.JR_NAMA_STATUS[stSiswa.st] || stSiswa.st)}</span>`
                    : `<span class="inline-flex items-center gap-1 bg-green-50 text-green-700 px-2 py-0.5 rounded-full font-semibold"><i class="fa-solid fa-circle-check"></i> Hadir</span>`;
                hadirHtml = `<div class="mt-2">${stLabel}</div>`;
            }
        }

        // ── Keaktifan ─────────────────────────────────────────────────────────
        let aktifHtml = '';
        if (!batalRow && e.mapel) {
            const mapelKey = this.gradesMapelKey(this.gradesKey(kelas), e.mapel);
            const akPerMapel = akData[mapelKey] || {};

            if (isAdmin) {
                // nama-nama siswa aktif hari itu
                const aktifSiswa = [];
                Object.keys(akPerMapel).forEach(n => {
                    const jml = Number((akPerMapel[n] || {})[e.tgl]) || 0;
                    if (jml > 0) aktifSiswa.push({ nama: this.jrNamaSiswa(n), jml });
                });
                aktifSiswa.sort((a, b) => b.jml - a.jml);
                if (aktifSiswa.length) {
                    aktifHtml = `<div class="mt-2"><p class="text-xs font-semibold text-emerald-700 mb-1"><i class="fa-solid fa-star mr-1"></i>Aktif di pertemuan ini:</p>
                        <div class="flex flex-wrap gap-1.5">
                            ${aktifSiswa.map(s => `<span class="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2 py-0.5 font-medium">${esc(s.nama)} <span class="text-emerald-400">×${s.jml}</span></span>`).join('')}
                        </div></div>`;
                }
            } else {
                const jmlAktif = Number((akPerMapel[nisn] || {})[e.tgl]) || 0;
                if (jmlAktif > 0) {
                    aktifHtml = `<div class="mt-2"><span class="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full text-xs font-semibold"><i class="fa-solid fa-star"></i> Aktif ${jmlAktif}× di pertemuan ini</span></div>`;
                } else if (!batalRow) {
                    aktifHtml = `<div class="mt-1"><span class="text-xs text-gray-400 italic">Belum ada catatan keaktifan pertemuan ini.</span></div>`;
                }
            }
        }

        // ── Rangkuman materi ──────────────────────────────────────────────────
        let ringkasanHtml = '';
        if (e.ringkasan) {
            const url = String(e.ringkasan);
            const isPdf = url.toLowerCase().includes('.pdf') || url.toLowerCase().includes('export=download');
            ringkasanHtml = `<div class="mt-3 border border-dashed border-blue-200 rounded-xl p-3 bg-blue-50">
                <p class="text-xs font-bold text-blue-700 mb-2"><i class="fa-solid fa-file-lines mr-1"></i>Rangkuman Materi</p>
                ${isPdf
                    ? `<a href="${esc(url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 text-xs bg-white border border-blue-300 text-blue-700 font-semibold px-3 py-1.5 rounded-lg hover:bg-blue-100 transition"><i class="fa-solid fa-file-pdf text-red-500"></i> Unduh / Lihat PDF</a>`
                    : `<a href="${esc(url)}" target="_blank" rel="noopener" class="block"><img src="${esc(url)}" alt="Rangkuman" class="max-h-48 rounded-lg border border-blue-200 object-contain bg-white w-full" loading="lazy" onerror="this.parentElement.innerHTML='<span class=\\'text-xs text-gray-400\\'>Gambar tidak dapat ditampilkan. <a href=\\'${esc(url)}\\' target=\\'_blank\\' class=\\'underline text-blue-600\\'>Buka di tab baru</a></span>'"></a>`
                }</div>`;
        } else if (isAdmin && !batalRow) {
            ringkasanHtml = `<div class="mt-2">
                <button onclick="app.lmUploadRingkasan('${esc(e.id)}','${esc(e.tgl)}','${esc(e.kelas)}')" class="text-xs text-blue-600 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg px-3 py-1.5 font-semibold transition">
                    <i class="fa-solid fa-plus mr-1"></i>Tambah rangkuman materi
                </button></div>`;
        }

        // ── Tambahan kegiatan/catatan guru ─────────────────────────────────────
        let kegiatanHtml = '';
        if (e.kegiatan) kegiatanHtml += `<p class="text-xs text-gray-600 mt-1"><span class="font-semibold text-gray-700">Kegiatan:</span> ${esc(e.kegiatan)}</p>`;
        if (e.catatan)  kegiatanHtml += `<p class="text-xs text-gray-500 mt-0.5 italic"><span class="font-semibold not-italic text-gray-600">Catatan:</span> ${esc(e.catatan)}</p>`;

        // ── Tujuan Pembelajaran ────────────────────────────────────────────────
        const tpHtml = (e.materi && !batalRow)
            ? `<p class="text-sm text-gray-700 leading-relaxed mt-1">${esc(e.materi)}</p>` : '';

        // ── Ikon titik timeline ────────────────────────────────────────────────
        const dotClass = `w-10 h-10 rounded-full border-2 ${jenis.ring} ${jenis.bg} flex items-center justify-center flex-shrink-0 shadow-sm`;

        return `
        <div class="lm-item relative flex gap-4 pb-8 ${batalRow ? 'opacity-60' : ''}">
            <!-- garis vertikal -->
            <div class="absolute left-5 top-10 bottom-0 w-0.5 bg-gray-200 -z-10"></div>
            <!-- titik -->
            <div class="${dotClass}">
                <i class="fa-solid ${jenis.ico} ${jenis.tx} text-base"></i>
            </div>
            <!-- isi kartu -->
            <div class="flex-1 min-w-0 bg-white border border-gray-200 rounded-2xl shadow-sm p-4 hover:shadow-md transition">
                <div class="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                        <span class="text-[11px] font-bold uppercase tracking-wide ${jenis.tx} ${jenis.bg} px-2 py-0.5 rounded-full mr-2">${esc(e.jenis || 'Pertemuan')}</span>
                        ${batalRow ? '<span class="text-[11px] font-bold uppercase tracking-wide text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full">Tidak terlaksana</span>' : ''}
                        <span class="text-[11px] text-gray-400 ml-1">Pertemuan ke-${noPert}</span>
                    </div>
                    <div class="text-right flex-shrink-0">
                        <p class="text-xs font-semibold text-gray-700">${esc(tglLabel)}</p>
                        <p class="text-[11px] text-gray-400">${esc(e.jam ? 'Jam ' + e.jam + (e.jp ? ' · ' + e.jp + ' JP' : '') : '')}</p>
                    </div>
                </div>
                ${e.mapel ? `<p class="text-[11px] text-gray-500 mt-0.5"><i class="fa-solid fa-book-open mr-1"></i>${esc(e.mapel)}</p>` : ''}
                ${tpHtml}
                ${kegiatanHtml}
                ${hadirHtml}
                ${aktifHtml}
                ${ringkasanHtml}
            </div>
        </div>`;
    },

    // ─── Upload rangkuman (URL file Drive / link langsung) ────────────────────
    lmUploadRingkasan(jurnalId, tgl, kelas) {
        const url = String(window.prompt('Tempel URL file rangkuman (foto dari Drive atau PDF):\n\nCaranya: buka file di Google Drive → klik kanan → Bagikan → Siapa saja yang punya link → salin link tersebut.') || '').trim();
        if (!url) return;
        if (!url.startsWith('http')) { this.showToast('URL tidak valid.', true); return; }
        // ubah link share Drive menjadi link langsung yang bisa dilihat/diembed
        const finalUrl = this.lmDriveDirectUrl(url);
        const p = this.periodNow(), tk = this.tahunKey(p.tahun), kk = this.gradesKey(kelas);
        this.mulaiLoading('Menyimpan rangkuman...');
        database.ref('jurnal/' + tk + '/' + kk + '/' + jurnalId + '/ringkasan').set(finalUrl)
            .then(() => {
                this.akhiriLoading();
                this.showToast('Rangkuman berhasil disimpan!');
                this.renderLinimasa();
            })
            .catch(err => { this.akhiriLoading(); console.error(err); this.showToast('Gagal menyimpan.', true); });
    },
    lmHapusRingkasan(jurnalId, kelas) {
        this.showConfirm('Hapus Rangkuman', 'Hapus link rangkuman dari pertemuan ini?', () => {
            const p = this.periodNow(), tk = this.tahunKey(p.tahun), kk = this.gradesKey(kelas);
            database.ref('jurnal/' + tk + '/' + kk + '/' + jurnalId + '/ringkasan').remove()
                .then(() => { this.showToast('Rangkuman dihapus.'); this.renderLinimasa(); })
                .catch(() => this.showToast('Gagal menghapus.', true));
        });
    },

    // ubah link share Google Drive → link yang bisa ditampilkan langsung
    lmDriveDirectUrl(url) {
        const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
        if (m) {
            // coba deteksi apakah PDF dari ekstensi, kalau tidak bisa asumsikan gambar
            return 'https://drive.google.com/uc?export=view&id=' + m[1];
        }
        return url;
    },

    // ─── Pembantu UI ──────────────────────────────────────────────────────────
    lmTglPanjang(ymd) {
        if (!ymd) return '';
        const p = String(ymd).split('-').map(Number);
        const hari = this.NAMA_HARI ? this.NAMA_HARI[this.hariDariTgl(ymd)] : '';
        return `${hari}, ${p[2]} ${(this.NAMA_BULAN || [])[p[1] - 1] || ''} ${p[0]}`;
    },
    lmStatTile(label, nilai, ico, txColor) {
        return `<div class="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col items-center gap-1 shadow-sm">
            <i class="fa-solid ${ico} ${txColor} text-xl"></i>
            <span class="text-2xl font-extrabold text-gray-800">${this.escapeHtml(String(nilai))}</span>
            <span class="text-[11px] text-gray-500 text-center leading-tight">${this.escapeHtml(label)}</span>
        </div>`;
    },
    lmSkeletonHtml() {
        return Array.from({ length: 3 }, () =>
            `<div class="flex gap-4 pb-8 animate-pulse">
                <div class="w-10 h-10 rounded-full bg-gray-200 flex-shrink-0"></div>
                <div class="flex-1 bg-gray-100 rounded-2xl h-28"></div>
            </div>`).join('');
    }
});
