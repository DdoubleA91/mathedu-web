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
                    aktifHtml = `<div class="mt-1"><span class="text-xs text-gray-400 italic">Belum tercatat aktif di pertemuan ini.</span></div>`;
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

        // ── Tujuan Pembelajaran & Materi ───────────────────────────────────────
        const tpHtml = (e.tp && !batalRow)
            ? `<p class="text-xs font-semibold text-indigo-700 mt-1"><i class="fa-solid fa-bullseye mr-1"></i>TP: <span class="font-normal text-gray-700">${esc(e.tp)}</span></p>` : '';
        const materiHtml = (e.materi && !batalRow)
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
                ${materiHtml}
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
    },

    // ─── Widget beranda live ───────────────────────────────────────────────────
    async lmRenderWidget(boxId) {
        const box = document.getElementById(boxId);
        if (!box) return;
        const isAdmin = this.state.role === 'admin';
        const isStudent = this.state.role === 'student';
        if (!isAdmin && !isStudent) { box.innerHTML = ''; return; }
        const kelas = isStudent ? (this.state.currentUser && this.state.currentUser.kelas) : null;
        const p = this.periodNow(), esc = t => this.escapeHtml(t);

        box.innerHTML = `<div class="bg-white border border-gray-200 rounded-2xl shadow-sm p-5 mb-2">
            <div class="flex items-center justify-between mb-3">
                <h2 class="font-bold text-gray-800"><i class="fa-solid fa-timeline text-brand-blue mr-2"></i>Linimasa Semester ${esc(p.semester)} ${esc(p.tahun)}</h2>
                <span class="text-xs text-gray-400 animate-pulse">Memuat...</span>
            </div>
            <div class="flex gap-3">${Array.from({length:3},()=>'<div class="flex-1 bg-gray-100 rounded-xl h-20 animate-pulse"></div>').join('')}</div>
        </div>`;

        let jItems = [], akData = {}, usedSemester = p.semester;
        try {
            const tk = this.tahunKey(p.tahun);
            // Coba semester aktif dulu, jika kosong fallback ke semester lain
            const semesterList = [p.semester, p.semester === 'Ganjil' ? 'Genap' : 'Ganjil'];
            let snapJ;
            if (isAdmin) {
                snapJ = (await database.ref('jurnal/'+tk).once('value')).val() || {};
            } else {
                const kk = this.gradesKey(kelas);
                snapJ = (await database.ref('jurnal/'+tk+'/'+kk).once('value')).val() || {};
            }

            for (const smt of semesterList) {
                const found = [];
                if (isAdmin) {
                    Object.values(snapJ).forEach(kn => {
                        if (!kn||typeof kn!=='object') return;
                        Object.keys(kn).forEach(id => { const e=kn[id]; if(e&&typeof e==='object'&&e.semester===smt) found.push(Object.assign({},e,{id})); });
                    });
                } else {
                    Object.keys(snapJ).forEach(id => { const e=snapJ[id]; if(e&&typeof e==='object'&&e.semester===smt) found.push(Object.assign({},e,{id})); });
                }
                if (found.length) { jItems = found; usedSemester = smt; break; }
            }

            jItems.sort((a,b) => String(b.tgl).localeCompare(String(a.tgl)));
            const pk = this.periodKey(p.tahun, usedSemester);
            akData = (await database.ref('keaktifan/'+pk).once('value')).val() || {};
        } catch(err) { box.innerHTML = ''; return; }

        if (!jItems.length) { box.innerHTML = ''; return; }

        const terlaksana = jItems.filter(e => e.terlaksana !== false);
        const totalJP = terlaksana.reduce((s,e) => s+(Number(e.jp)||0), 0);
        const totalH  = terlaksana.reduce((s,e) => s+(e.total>0?Number(e.hadir)||0:0), 0);
        const totalT  = terlaksana.reduce((s,e) => s+(Number(e.total)||0), 0);
        const pctH    = totalT ? Math.round(totalH/totalT*100) : null;
        const nisn    = isStudent ? this.state.currentUser.nisn : null;
        const TARGET  = 17;
        const pctSmt  = Math.min(100, Math.round(terlaksana.length/TARGET*100));

        const statHtml = `<div class="grid grid-cols-3 gap-2 mb-4">
            <div class="bg-blue-50 rounded-xl p-3 text-center">
                <p class="text-xl font-extrabold text-blue-700">${jItems.length}</p>
                <p class="text-[11px] text-blue-500 leading-tight">Pertemuan</p>
            </div>
            <div class="bg-purple-50 rounded-xl p-3 text-center">
                <p class="text-xl font-extrabold text-purple-700">${totalJP}</p>
                <p class="text-[11px] text-purple-500 leading-tight">JP Terlaksana</p>
            </div>
            <div class="bg-green-50 rounded-xl p-3 text-center">
                <p class="text-xl font-extrabold text-green-700">${pctH!==null?pctH+'%':'—'}</p>
                <p class="text-[11px] text-green-500 leading-tight">${isAdmin?'Rata Kehadiran':'Kehadiran Saya'}</p>
            </div>
        </div>
        <div class="mb-4">
            <div class="flex justify-between text-xs text-gray-500 mb-1">
                <span><i class="fa-solid fa-timeline mr-1 text-brand-blue"></i>Progres semester</span>
                <span class="font-bold text-brand-blue">${pctSmt}%</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2.5">
                <div class="bg-gradient-to-r from-blue-500 to-blue-400 h-2.5 rounded-full" style="width:${pctSmt}%"></div>
            </div>
            <p class="text-[11px] text-gray-400 mt-1">${terlaksana.length} dari estimasi ${TARGET} pertemuan terlaksana</p>
        </div>`;

        const recent = jItems.slice(0, 8);
        const cards = recent.map(e => {
            const j = this.LM_IKON_JENIS[e.jenis] || this.LM_DEFAULT_JENIS;
            const batal = e.terlaksana === false;
            let extra = '';
            if (isStudent && !batal) {
                const stSiswa = e.absen && e.absen[nisn];
                extra = stSiswa
                    ? `<span class="block text-[10px] text-red-500 font-bold mt-0.5">${esc(this.JR_NAMA_STATUS[stSiswa.st]||stSiswa.st)}</span>`
                    : `<span class="block text-[10px] text-green-600 font-semibold mt-0.5">Hadir</span>`;
                if (e.mapel) {
                    const kk2 = this.gradesMapelKey(this.gradesKey(e.kelas||kelas), e.mapel);
                    const jml = Number(((akData[kk2]||{})[nisn]||{})[e.tgl]) || 0;
                    if (jml>0) extra += `<span class="block text-[10px] text-emerald-600 font-semibold">★ Aktif ${jml}×</span>`;
                }
            } else if (isAdmin && !batal) {
                extra = `<span class="block text-[10px] text-gray-500 mt-0.5">${(e.hadir??'?')}/${(e.total||'?')} hadir</span>`;
            }
            return `<div class="flex flex-col items-center w-24 flex-shrink-0 ${batal?'opacity-50':''}">
                <div class="w-11 h-11 rounded-full border-2 ${j.ring} ${j.bg} flex items-center justify-center shadow-sm"><i class="fa-solid ${j.ico} ${j.tx}"></i></div>
                <div class="w-0.5 h-2 bg-gray-200"></div>
                <div class="bg-white border border-gray-200 rounded-xl p-2 w-full text-center shadow-sm">
                    <p class="text-[10px] font-bold text-gray-500">${esc(this.lmTglSingkat(e.tgl))}</p>
                    <p class="text-[11px] font-semibold text-gray-700 leading-tight line-clamp-2">${batal?'<span class="text-orange-500">Batal</span>':esc((e.materi||e.tp||'').substring(0,24)+((e.materi||e.tp||'').length>24?'…':''))}</p>
                    ${extra}
                </div>
            </div>`;
        });
        cards.push(`<div class="flex flex-col items-center w-24 flex-shrink-0 self-start mt-0">
            <button onclick="app.goPage('linimasa')" class="w-11 h-11 rounded-full border-2 border-dashed border-blue-300 bg-blue-50 flex items-center justify-center hover:bg-blue-100 transition"><i class="fa-solid fa-ellipsis text-blue-400"></i></button>
            <p class="text-[10px] text-blue-500 font-semibold mt-2 text-center">Lihat semua</p>
        </div>`);

        const sep = `<div class="flex items-center self-start mt-4"><div class="w-5 h-0.5 bg-gray-200"></div></div>`;
        const miniHtml = `<div class="overflow-x-auto pb-2"><div class="flex gap-0 items-start" style="min-width:max-content">${cards.join(sep)}</div></div>`;

        const smtLabel = usedSemester + (usedSemester !== p.semester ? ' <span class="text-[11px] text-orange-400 font-normal">(data tersedia)</span>' : '');
        const bannerUjian = isStudent ? this.lmBannerUjianHtml(kelas) : '';
        box.innerHTML = `<div class="bg-white border border-gray-200 rounded-2xl shadow-sm p-5 mb-2">
            <div class="flex items-center justify-between mb-3">
                <h2 class="font-bold text-gray-800"><i class="fa-solid fa-timeline text-brand-blue mr-2"></i>Linimasa Semester ${smtLabel} ${esc(p.tahun)}</h2>
                <button onclick="app.goPage('linimasa')" class="text-xs font-bold text-brand-blue hover:underline">${isAdmin?'Kelola &amp; Edit':'Lihat lengkap'}</button>
            </div>
            ${bannerUjian}${statHtml}${miniHtml}
        </div>`;
    },

    lmTglSingkat(ymd) {
        if (!ymd) return '';
        const p = String(ymd).split('-').map(Number);
        return `${p[2]} ${(this.NAMA_BULAN||[])[p[1]-1]||''}`;
    },

    // ─── Banner ujian mendatang untuk siswa ───────────────────────────────────
    lmBannerUjianHtml(kelas) {
        // Ambil kuis yang sudah ada di state (dimuat saat init)
        const today = this.tglWIB ? this.tglWIB() : new Date().toISOString().slice(0,10);
        const esc = t => this.escapeHtml(t);
        const quizzes = (this.state.quizzes || []).filter(q => {
            if (!q.startDate) return false;
            if (q.startDate <= today) return false;  // hanya masa depan
            // cek apakah kelas siswa termasuk
            const targets = q.targetKelas || q.kelas || [];
            if (!targets.length) return true;  // semua kelas
            return targets.includes(kelas);
        });
        if (!quizzes.length) return '';
        quizzes.sort((a,b) => String(a.startDate).localeCompare(String(b.startDate)));
        const items = quizzes.slice(0,3).map(q => {
            const tgl = this.lmTglPanjang ? this.lmTglPanjang(q.startDate) : q.startDate;
            return `<div class="flex items-center gap-2 py-1.5 border-b border-amber-100 last:border-0">
                <i class="fa-solid fa-file-pen text-amber-500 flex-shrink-0"></i>
                <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-gray-800 truncate">${esc(q.title||'Ujian')}</p>
                    <p class="text-xs text-gray-500">${esc(tgl)}</p>
                </div>
            </div>`;
        }).join('');
        return `<div class="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <p class="text-xs font-bold text-amber-700 mb-2"><i class="fa-solid fa-bell mr-1"></i>Ujian / Asesmen Mendatang</p>
            ${items}
        </div>`;
    }
});
