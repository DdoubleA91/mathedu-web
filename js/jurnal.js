// MathEdu Fase 4 — Jurnal Mengajar (khusus guru/admin)
// Data baru di Firebase:
//   jurnal/<tahun>/<kelas>/<id> = { tgl, kelas, mapel, semester, jam, jp, jenis, terlaksana,
//       materi, kegiatan, catatan, tindak, hadir, total, absen:{ nisn:{ n, st, a } }, createdAt, updatedAt }
// Kehadiran diambil dari Presensi (attendance/...) sebagai salinan; Presensi tidak diubah.
Object.assign(app, {
    JR_JENIS: ['Tatap muka', 'Daring', 'Ulangan / asesmen', 'Penugasan'],
    JR_KEY_MAPEL: 'mathedu_jurnal_mapel',
    JR_KEY_JAM: 'mathedu_jurnal_jam',
    JR_NAMA_STATUS: { S: 'Sakit', I: 'Izin', A: 'Alpa' },

    // ---------- Pembantu ----------
    jrEl(id) { return document.getElementById(id); },
    jrTahunKey() { return this.tahunKey(this.periodNow().tahun); },
    jrTglPendek(ymd) {
        const p = String(ymd).split('-').map(Number);
        return `${this.NAMA_HARI[this.hariDariTgl(ymd)].slice(0, 3)}, ${p[2]} ${this.NAMA_BULAN[p[1] - 1].slice(0, 3)} ${p[0]}`;
    },
    jrTglNumerik(ymd) { const p = String(ymd).split('-'); return `${p[2]}/${p[1]}/${p[0]}`; },
    jrJamKey(jam) { const m = String(jam || '').match(/\d+/); return m ? parseInt(m[0], 10) : 99; },
    // "1-2" -> 2 JP, "3" -> 1, "1-2, 5" -> 3
    jrHitungJP(jam) {
        let n = 0;
        String(jam || '').replace(/[–—]/g, '-').replace(/(\d+)\s*-\s*(\d+)|(\d+)/g, (_, a, b, c) => {
            if (c !== undefined) n += 1;
            else { const x = parseInt(a, 10), y = parseInt(b, 10); if (y >= x) n += (y - x + 1); }
            return '';
        });
        return n;
    },
    jrBacaLocal(kunci) { try { return JSON.parse(localStorage.getItem(kunci) || '{}') || {}; } catch (e) { return {}; } },
    jrTulisLocal(kunci, obj) { try { localStorage.setItem(kunci, JSON.stringify(obj)); } catch (e) { /* abaikan */ } },
    jrNamaSiswa(nisn) {
        const u = (this.state.users || []).find(x => x && String(x.nisn) === String(nisn));
        return u ? String(u.nama || nisn) : String(nisn);
    },

    // ---------- Data ----------
    async jrLoad(paksa) {
        const tk = this.jrTahunKey();
        this.state.jrCache = this.state.jrCache || {};
        if (!paksa && this.state.jrCache[tk]) return this.state.jrCache[tk];
        try {
            const snap = await database.ref('jurnal/' + tk).once('value');
            const v = snap.val() || {}, items = {};
            Object.keys(v).forEach(kk => {
                const g = v[kk] || {};
                Object.keys(g).forEach(id => { const e = g[id]; if (e && typeof e === 'object') items[id] = Object.assign({}, e, { id, _kk: kk }); });
            });
            this.state.jrCache[tk] = items;
            return items;
        } catch (err) {
            console.error(err);
            this.showToast('Gagal memuat jurnal. Pastikan Rules Firebase untuk node "jurnal" sudah ditambahkan.', true);
            return {};
        }
    },
    jrItems() {
        const semester = this.periodNow().semester;
        return Object.values((this.state.jrCache || {})[this.jrTahunKey()] || {}).filter(e => (e.semester || '') === semester);
    },
    jrUrut(a) {
        return a.sort((x, y) => String(x.tgl).localeCompare(String(y.tgl)) || (this.jrJamKey(x.jam) - this.jrJamKey(y.jam))
            || String(x.kelas).localeCompare(String(y.kelas), 'id', { numeric: true }));
    },
    jrMapelOpsi() {
        const out = [], tambah = m => {
            m = String(m || '').trim();
            if (m && !out.some(x => this.mapelSlug(x) === this.mapelSlug(m))) out.push(m);
        };
        this.mapelList().forEach(tambah);
        (this.state.schedule || []).forEach(e => tambah(e.mapel));
        Object.values((this.state.jrCache || {})[this.jrTahunKey()] || {}).forEach(e => tambah(e.mapel));
        return out;
    },
    jrMapelAktif() {
        try { return localStorage.getItem(this.JR_KEY_MAPEL) || this.MAPEL_UTAMA; } catch (e) { return this.MAPEL_UTAMA; }
    },
    jrIsiOpsi(selectEl, daftar, nilai, depan) {
        const esc = t => this.escapeHtml(t);
        let html = (depan || []).map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('');
        html += daftar.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
        selectEl.innerHTML = html;
        if ([...selectEl.options].some(o => o.value === nilai)) selectEl.value = nilai;
    },

    // ---------- Halaman ----------
    jurnalBuka(kelas, tgl) {
        this.state.jrPending = { kelas, tgl: tgl || this.tglWIB() };
        this.state.jrTab = 'isi';
        this.goPage('jurnal');
    },
    async renderJurnal() {
        if (this.state.role !== 'admin') return;
        const p = this.periodNow();
        this.jrEl('jr-arsip').innerHTML = this.arsipBadgeHtml();
        this.jrEl('jr-sub').innerText = `Semester ${p.semester} ${p.tahun}`;
        if (!this._jrInit) {
            this._jrInit = true;
            this.jrEl('jr-absen').addEventListener('input', (e) => {
                const i = e.target.closest('[data-al]');
                if (i) { this.state.jr = this.state.jr || { alasan: {} }; this.state.jr.alasan[i.dataset.al] = i.value; }
            });
        }
        await this.jrLoad();
        this.jrTab(this.state.jrTab || 'isi');
    },
    jrTampilTab(t) {
        this.state.jrTab = t;
        ['isi', 'aktif', 'rekap'].forEach(x => {
            this.jrEl('jr-p-' + x).classList.toggle('hidden', x !== t);
            const b = document.querySelector(`[data-jt="${x}"]`);
            if (b) b.className = 'px-4 py-2 rounded-lg text-sm font-bold transition ' + (x === t ? 'bg-brand-blue text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50');
        });
    },
    jrTab(t) {
        this.jrTampilTab(t);
        if (t === 'isi') { this.jrSiapkanForm(); this.jrMuatForm(); }
        else if (t === 'aktif') this.akRender();
        else this.jrRenderRekap();
    },

    // ---------- Form isi jurnal ----------
    jrSiapkanForm() {
        const kelasList = this.classList(), pend = this.state.jrPending;
        const selK = this.jrEl('jr-kelas'), selM = this.jrEl('jr-mapel'), tg = this.jrEl('jr-tgl');
        const kelasNow = (pend && pend.kelas) || selK.value || '';
        const kopsi = kelasList.slice();
        if (kelasNow && !kopsi.includes(kelasNow)) kopsi.push(kelasNow);
        if (!kopsi.length) selK.innerHTML = '<option value="">(belum ada siswa)</option>';
        else this.jrIsiOpsi(selK, kopsi, kelasNow || kopsi[0]);
        const mapelNow = this.state.jrEditId ? selM.value : (selM.value || this.jrMapelAktif());
        const opsi = this.jrMapelOpsi();
        if (mapelNow && !opsi.some(x => this.mapelSlug(x) === this.mapelSlug(mapelNow))) opsi.push(mapelNow);
        const sel = opsi.find(x => this.mapelSlug(x) === this.mapelSlug(mapelNow)) || opsi[0];
        this.jrIsiOpsi(selM, opsi, sel, []);
        selM.insertAdjacentHTML('beforeend', '<option value="__baru">+ Mapel lain...</option>');
        selM.value = sel;
        tg.max = this.tglWIB();
        if (pend && pend.tgl) tg.value = pend.tgl; else if (!tg.value) tg.value = this.tglWIB();
        this.state.jrPending = null;
        const sj = this.jrEl('jr-jenis');
        if (!sj.options.length) sj.innerHTML = this.JR_JENIS.map(j => `<option>${j}</option>`).join('');
    },
    jrGantiMapel() {
        const selM = this.jrEl('jr-mapel');
        if (selM.value === '__baru') {
            const nama = String(window.prompt('Nama mata pelajaran baru (contoh: Matematika Wajib):') || '').trim();
            if (!nama) { selM.value = this.jrMapelAktif(); this.jrSiapkanForm(); return; }
            const ada = this.jrMapelOpsi().find(m => this.mapelSlug(m) === this.mapelSlug(nama));
            const final = ada || nama;
            if (!ada) {   // simpan di daftar mapel yang sama dengan Buku Nilai
                let extra = [];
                try { extra = JSON.parse(localStorage.getItem('mathedu_mapel_lain') || '[]'); } catch (e) { extra = []; }
                extra.push(final);
                try { localStorage.setItem('mathedu_mapel_lain', JSON.stringify(extra)); } catch (e) { /* abaikan */ }
            }
            try { localStorage.setItem(this.JR_KEY_MAPEL, final); } catch (e) { /* abaikan */ }
            selM.innerHTML = '';
            this.jrSiapkanForm();
            selM.value = final;
        } else {
            try { localStorage.setItem(this.JR_KEY_MAPEL, selM.value); } catch (e) { /* abaikan */ }
        }
        this.jrMuatForm();
    },
    // dipanggil saat kelas atau tanggal berubah
    jrGantiKelasTgl() {
        const kelas = this.jrEl('jr-kelas').value, tgl = this.jrEl('jr-tgl').value;
        if (this.state.jrEditId) this.state.jrRebuild = true;   // sedang mengubah: daftar tidak hadir dibangun ulang dari absen tanggal baru
        else if (kelas && tgl) {   // bila hari itu hanya ada satu jadwal untuk kelas ini, mapel dipilih otomatis
            const cocok = this.jrJadwalHari(kelas, tgl);
            if (cocok.length === 1 && cocok[0].mapel) this.jrPasangMapel(cocok[0].mapel);
        }
        this.jrMuatForm();
    },
    jrPasangMapel(nama) {
        const selM = this.jrEl('jr-mapel'), n = String(nama || '').trim();
        if (!n) return;
        let opt = [...selM.options].find(o => this.mapelSlug(o.value) === this.mapelSlug(n));
        if (!opt) {
            const baru = document.createElement('option');
            baru.value = n; baru.textContent = n;
            selM.insertBefore(baru, selM.querySelector('option[value="__baru"]'));
            opt = baru;
        }
        selM.value = opt.value;
        try { localStorage.setItem(this.JR_KEY_MAPEL, opt.value); } catch (e) { /* abaikan */ }
    },
    jrJadwalHari(kelas, tgl) {
        const hari = this.hariDariTgl(tgl);
        return (this.state.schedule || []).filter(e => Number(e.hari) === hari && String(e.kelas || '').trim() === kelas)
            .sort((a, b) => String(a.mulai).localeCompare(String(b.mulai)));
    },
    jrKunciJam(kelas, mapel, tgl) { return this.gradesKey(kelas) + '|' + this.mapelSlug(mapel) + '|' + this.hariDariTgl(tgl); },
    jrJamOtomatis() {
        const jam = this.jrEl('jr-jam').value;
        this.jrEl('jr-jp').value = this.jrHitungJP(jam) || '';
    },

    async jrMuatForm() {
        const kelas = this.jrEl('jr-kelas').value, tgl = this.jrEl('jr-tgl').value, mapel = this.jrEl('jr-mapel').value;
        const token = this._jrTok = (this._jrTok || 0) + 1;
        const f = this.state.jr = this.state.jr || { alasan: {} };
        const edit = !!this.state.jrEditId, bangunUlang = !!this.state.jrRebuild;
        this.state.jrRebuild = false;
        if (!kelas || !tgl) { f.rec = null; f.absen = []; f.total = 0; this.jrRenderAbsen(); return; }
        const tahun = this.periodNow().tahun;
        this.jrEl('jr-hadir-info').innerHTML = '<span class="text-gray-400">Memuat data absen...</span>';
        const att = await this.loadAtt(tahun, kelas);
        await this.jrLoad();
        if (token !== this._jrTok) return;
        f.rec = att[tgl] || null;

        // petunjuk jadwal untuk hari & kelas ini
        const jad = this.jrJadwalHari(kelas, tgl), esc = t => this.escapeHtml(t);
        this.jrEl('jr-jadwal').innerHTML = jad.length
            ? `<span class="text-xs text-gray-500 mr-1">Jadwal ${esc(this.NAMA_HARI[this.hariDariTgl(tgl)])}:</span>` + jad.map(e => `<button type="button" onclick="app.jrPasangMapel('${esc(String(e.mapel || '').replace(/'/g, "\\'"))}'); app.jrMuatForm()" class="px-2.5 py-1 rounded-full border text-xs font-bold ${this.warnaKelas(e.kelas)}">${esc(e.mulai)}–${esc(e.selesai)} · ${esc(e.mapel || 'Matematika')}</button>`).join(' ')
            : '<span class="text-xs text-gray-400">Tidak ada jadwal terdaftar untuk kelas ini pada hari tersebut.</span>';

        // jurnal yang sudah ada pada tanggal/kelas/mapel ini
        const ada = this.jrUrut(this.jrItems().filter(e => e.tgl === tgl && e.kelas === kelas && this.mapelSlug(e.mapel) === this.mapelSlug(mapel)));
        const ban = this.jrEl('jr-ada');
        if (edit) {
            ban.className = 'mb-3 text-xs bg-sky-50 border border-sky-200 text-sky-800 rounded-xl p-3';
            ban.innerHTML = `<i class="fa-solid fa-pen mr-1"></i> Anda sedang <b>mengubah</b> jurnal yang sudah tersimpan. <button type="button" onclick="app.jrBatalUbah()" class="underline font-bold ml-1">Batal ubah</button>`;
        } else if (ada.length) {
            ban.className = 'mb-3 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3';
            ban.innerHTML = `<i class="fa-solid fa-circle-info mr-1"></i> Sudah ada ${ada.length} jurnal pada tanggal ini: ` + ada.map(e => `<button type="button" onclick="app.jrEdit('${e.id}')" class="underline font-bold mr-2">Jam ${esc(e.jam || '-')} (ubah)</button>`).join('');
        } else { ban.className = 'hidden'; ban.innerHTML = ''; }

        if (!edit) {
            // pertemuan baru: isi otomatis dari jadwal, topik presensi, dan absen
            this.jrEl('jr-materi').value = (f.rec && f.rec.topik) ? f.rec.topik : '';
            const jenisRec = f.rec && f.rec.jenis;
            if (jenisRec && [...this.jrEl('jr-jenis').options].some(o => o.value === jenisRec)) this.jrEl('jr-jenis').value = jenisRec;
            const jamSimpan = this.jrBacaLocal(this.JR_KEY_JAM)[this.jrKunciJam(kelas, mapel, tgl)] || '';
            this.jrEl('jr-jam').value = jamSimpan;
            this.jrJamOtomatis();
            f.alasan = {};
            this.jrDariAbsen();
        } else if (bangunUlang) {
            f.alasan = {};
            this.jrDariAbsen();
        } else {
            this.jrRenderAbsen();
            this.jrInfoHadir();
        }
    },
    // bangun daftar siswa tidak hadir + jumlah hadir dari Presensi
    jrDariAbsen() {
        const f = this.state.jr, kelas = this.jrEl('jr-kelas').value, rec = f.rec;
        const absen = [];
        let h = 0, total = 0;
        if (rec && rec.status) {
            Object.keys(rec.status).forEach(n => {
                const st = rec.status[n];
                if (!st) return;
                total++;
                if (st === 'H') h++;
                else if (this.JR_NAMA_STATUS[st]) absen.push({ nisn: n, n: this.jrNamaSiswa(n), st });
            });
        }
        const urutSt = { S: 0, I: 1, A: 2 };
        absen.sort((a, b) => (urutSt[a.st] - urutSt[b.st]) || a.n.localeCompare(b.n, 'id'));
        f.absen = absen;
        f.total = rec ? total : this.siswaKelas(kelas).length;
        this.jrEl('jr-hadir').value = rec ? h : '';
        this.jrRenderAbsen();
        this.jrInfoHadir();
    },
    jrInfoHadir() {
        const f = this.state.jr, kelas = this.jrEl('jr-kelas').value, tgl = this.jrEl('jr-tgl').value;
        const box = this.jrEl('jr-hadir-info');
        this.jrEl('jr-total').innerText = f.total || 0;
        if (f.rec) {
            box.innerHTML = `<span class="text-green-700 font-bold"><i class="fa-solid fa-circle-check mr-1"></i>Terisi otomatis dari absen ${this.escapeHtml(this.jrTglPendek(tgl))}.</span> <button type="button" onclick="app.jrDariAbsen()" class="underline text-brand-blue font-bold ml-1">Muat ulang dari absen</button>`;
        } else {
            box.innerHTML = `<span class="text-orange-600 font-bold"><i class="fa-solid fa-circle-exclamation mr-1"></i>Belum ada absen untuk tanggal ini.</span> <button type="button" onclick="app.presBuka('${this.escapeHtml(String(kelas).replace(/'/g, "\\'"))}','${tgl}')" class="underline text-brand-blue font-bold ml-1">Isi absen dulu</button> <span class="text-gray-400">atau ketik jumlah hadir secara manual.</span>`;
        }
    },
    jrRenderAbsen() {
        const f = this.state.jr || {}, box = this.jrEl('jr-absen'), esc = t => this.escapeHtml(t);
        const list = f.absen || [];
        if (!list.length) {
            box.innerHTML = f.rec || this.state.jrEditId
                ? '<p class="text-xs text-green-700 py-2"><i class="fa-solid fa-circle-check mr-1"></i>Tidak ada siswa yang tidak hadir.</p>'
                : '<p class="text-xs text-gray-400 py-2">Daftar siswa tidak hadir akan muncul di sini setelah absen diisi.</p>';
            return;
        }
        box.innerHTML = `<p class="text-xs font-bold text-gray-600 mb-1">Siswa tidak hadir — tulis alasannya (opsional):</p>` + list.map(a => `<div class="flex items-center gap-2 py-1.5">
            <span class="flex-1 min-w-0 text-sm text-gray-800 truncate">${esc(a.n)}</span>
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${this.STATUS_HADIR[a.st][2]}">${this.STATUS_HADIR[a.st][0]}</span>
            <input type="text" data-al="${esc(a.nisn)}" maxlength="80" value="${esc((f.alasan || {})[a.nisn] || '')}" placeholder="Alasan, mis. demam" class="w-40 sm:w-56 border border-gray-300 rounded-lg px-2 py-1 text-xs">
        </div>`).join('');
    },
    // teks Keterangan untuk satu jurnal (dipakai tabel, Excel, dan cetak)
    jrKet(e) {
        const parts = [];
        const ab = e.absen || {};
        const urutSt = { S: 0, I: 1, A: 2 };
        Object.keys(ab).map(n => ab[n]).sort((a, b) => ((urutSt[a.st] || 0) - (urutSt[b.st] || 0)) || String(a.n).localeCompare(String(b.n), 'id'))
            .forEach(a => parts.push(`${a.n} (${this.JR_NAMA_STATUS[a.st] || a.st}${a.a ? ': ' + a.a : ''})`));
        if (e.catatan) parts.push(e.catatan);
        if (e.terlaksana === false && !e.catatan) parts.push('Pertemuan tidak terlaksana');
        return parts.join('; ');
    },

    // ---------- Simpan / ubah / hapus ----------
    jrSimpan() {
        const f = this.state.jr || { alasan: {} }, g = id => this.jrEl(id);
        const kelas = g('jr-kelas').value, mapel = g('jr-mapel').value, tgl = g('jr-tgl').value, jam = g('jr-jam').value.trim();
        const terlaksana = !g('jr-batal').checked, materi = g('jr-materi').value.trim(), tp = g('jr-tp').value.trim(), jp = Number(g('jr-jp').value) || 0;
        if (!kelas) { this.showToast('Pilih kelas dulu.', true); return; }
        if (!mapel || mapel === '__baru') { this.showToast('Pilih mata pelajaran.', true); return; }
        if (!tgl) { this.showToast('Isi tanggal.', true); return; }
        if (tgl > this.tglWIB()) { this.showToast('Tanggal tidak boleh di masa depan.', true); return; }
        let hadir = null, total = null;
        if (terlaksana) {
            if (!jam) { this.showToast('Isi "Jam ke-" (contoh: 1-2).', true); return; }
            if (jp < 1) { this.showToast('Isi jumlah JP (minimal 1).', true); return; }
            if (!tp) { this.showToast('Isi Tujuan Pembelajaran (TP).', true); return; }
            if (!materi) { this.showToast('Isi Materi / Topik.', true); return; }
            const hr = g('jr-hadir').value;
            if (hr === '') { this.showToast('Isi jumlah siswa yang hadir.', true); return; }
            hadir = Number(hr); total = Number(f.total) || 0;
            if (!(hadir >= 0) || !Number.isInteger(hadir)) { this.showToast('Jumlah hadir harus berupa bilangan bulat.', true); return; }
            if (total && hadir > total) { this.showToast(`Jumlah hadir (${hadir}) melebihi jumlah siswa (${total}).`, true); return; }
        } else if (!g('jr-catatan').value.trim()) {
            this.showToast('Tulis alasan pertemuan tidak terlaksana pada kolom Catatan.', true); return;
        }
        const absen = {};
        if (terlaksana) (f.absen || []).forEach(a => { absen[a.nisn] = { n: a.n, st: a.st, a: String((f.alasan || {})[a.nisn] || '').trim().substring(0, 80) }; });
        const entry = {
            tgl, kelas, mapel, semester: this.periodNow().semester, jam: terlaksana ? jam : (jam || ''), jp: terlaksana ? jp : 0,
            jenis: g('jr-jenis').value, terlaksana, tp, materi, kegiatan: g('jr-kegiatan').value.trim(), catatan: g('jr-catatan').value.trim(),
            tindak: g('jr-tindak').value.trim(), hadir, total, absen
        };
        const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
        const kembar = this.jrItems().find(e => e.id !== this.state.jrEditId && e.tgl === tgl && e.kelas === kelas
            && this.mapelSlug(e.mapel) === this.mapelSlug(mapel) && norm(e.jam) === norm(entry.jam) && entry.jam !== '');
        if (kembar) {
            this.showConfirm('Jurnal Sudah Ada', `Sudah ada jurnal ${kelas} pada ${this.jrTglPendek(tgl)} jam ke-${kembar.jam}. Perbarui jurnal itu dengan isian ini?`, () => this.jrTulis(entry, kembar.id));
            return;
        }
        this.jrTulis(entry, this.state.jrEditId);
    },
    jrTulis(entry, idTarget) {
        const tk = this.jrTahunKey(), kk = this.gradesKey(entry.kelas), cache = (this.state.jrCache = this.state.jrCache || {});
        cache[tk] = cache[tk] || {};
        const id = idTarget || database.ref('jurnal/' + tk + '/' + kk).push().key;
        const lama = cache[tk][id], now = new Date().toISOString();
        const simpan = Object.assign({}, entry, { createdAt: (lama && lama.createdAt) || now, updatedAt: now });
        const upd = {};
        if (lama && lama._kk !== kk) upd['jurnal/' + tk + '/' + lama._kk + '/' + id] = null;   // kelas diganti: pindahkan
        upd['jurnal/' + tk + '/' + kk + '/' + id] = simpan;
        this.mulaiLoading('Menyimpan jurnal...');
        database.ref().update(upd).then(() => {
            this.akhiriLoading();
            cache[tk][id] = Object.assign({}, simpan, { id, _kk: kk });
            if (entry.jam) {
                const peta = this.jrBacaLocal(this.JR_KEY_JAM);
                peta[this.jrKunciJam(entry.kelas, entry.mapel, entry.tgl)] = entry.jam;
                this.jrTulisLocal(this.JR_KEY_JAM, peta);
            }
            this.showToast('Jurnal tersimpan.');
            this.jrKosongkan();
            this.jrMuatForm();
        }).catch((err) => {
            this.akhiriLoading();
            console.error(err);
            this.showToast('Gagal menyimpan jurnal. Pastikan Rules Firebase untuk node "jurnal" sudah ditambahkan.', true);
        });
    },
    jrKosongkan() {
        this.state.jrEditId = null;
        ['jr-tp', 'jr-materi', 'jr-kegiatan', 'jr-catatan', 'jr-tindak'].forEach(id => { this.jrEl(id).value = ''; });
        this.jrEl('jr-batal').checked = false;
        this.jrToggleBatal();
        this.jrEl('jr-simpan-label').innerText = 'Simpan Jurnal';
        this.state.jr = { alasan: {} };
    },
    jrBatalUbah(diam) {
        this.jrKosongkan();
        this.jrEl('jr-jam').value = ''; this.jrEl('jr-jp').value = '';
        if (!diam) this.jrMuatForm();
    },
    jrToggleBatal() {
        const batal = this.jrEl('jr-batal').checked;
        this.jrEl('jr-blok-hadir').classList.toggle('hidden', batal);
    },
    jrEdit(id) {
        const tk = this.jrTahunKey(), e = ((this.state.jrCache || {})[tk] || {})[id];
        if (!e) return;
        this.jrKosongkan();
        this.state.jrEditId = id;
        this.state.jrPending = { kelas: e.kelas, tgl: e.tgl };
        this.jrEl('jr-mapel').innerHTML = `<option value="${this.escapeHtml(e.mapel)}">${this.escapeHtml(e.mapel)}</option>`;
        this.jrTampilTab('isi');
        this.jrSiapkanForm();
        this.jrPasangMapel(e.mapel);
        this.jrEl('jr-jam').value = e.jam || '';
        this.jrEl('jr-jp').value = e.jp || '';
        this.jrEl('jr-jenis').value = e.jenis || this.JR_JENIS[0];
        this.jrEl('jr-batal').checked = e.terlaksana === false;
        this.jrToggleBatal();
        this.jrEl('jr-tp').value = e.tp || '';
        this.jrEl('jr-materi').value = e.materi || '';
        this.jrEl('jr-kegiatan').value = e.kegiatan || '';
        this.jrEl('jr-catatan').value = e.catatan || '';
        this.jrEl('jr-tindak').value = e.tindak || '';
        this.jrEl('jr-hadir').value = (e.hadir === null || e.hadir === undefined) ? '' : e.hadir;
        const f = this.state.jr = { alasan: {}, rec: null, total: Number(e.total) || 0, absen: [] };
        Object.keys(e.absen || {}).forEach(n => { f.alasan[n] = e.absen[n].a || ''; f.absen.push({ nisn: n, n: e.absen[n].n, st: e.absen[n].st }); });
        this.jrEl('jr-simpan-label').innerText = 'Perbarui Jurnal';
        this.jrMuatForm();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    jrHapus(id) {
        const tk = this.jrTahunKey(), e = ((this.state.jrCache || {})[tk] || {})[id];
        if (!e) return;
        this.showConfirm('Hapus Jurnal', `Hapus jurnal ${e.kelas} tanggal ${this.jrTglPendek(e.tgl)} (jam ke-${e.jam || '-'})?`, () => {
            database.ref('jurnal/' + tk + '/' + e._kk + '/' + id).remove().then(() => {
                delete this.state.jrCache[tk][id];
                if (this.state.jrEditId === id) this.jrBatalUbah(true);
                this.showToast('Jurnal dihapus.');
                this.jrRenderRekap();
            }).catch(() => this.showToast('Gagal menghapus jurnal.', true));
        });
    },

    // ---------- Riwayat & Rekap ----------
    jrFilter() {
        const k = this.jrEl('jr-rk').value || '__semua', m = this.jrEl('jr-rm').value || '__semua';
        let a = this.jrItems();
        if (k !== '__semua') a = a.filter(e => e.kelas === k);
        if (m !== '__semua') a = a.filter(e => this.mapelSlug(e.mapel) === this.mapelSlug(m));
        return { list: this.jrUrut(a), kelas: k, mapel: m };
    },
    jrRingkas(list) {
        const peta = {};
        list.forEach(e => {
            const key = e.kelas + '||' + this.mapelSlug(e.mapel);
            const r = peta[key] = peta[key] || { kelas: e.kelas, mapel: e.mapel, ok: 0, batal: 0, jp: 0, hadir: 0, total: 0 };
            if (e.terlaksana === false) r.batal++;
            else { r.ok++; r.jp += Number(e.jp) || 0; if (Number(e.total) > 0) { r.hadir += Number(e.hadir) || 0; r.total += Number(e.total); } }
        });
        return Object.values(peta).sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), 'id', { numeric: true }) || String(a.mapel).localeCompare(String(b.mapel), 'id'));
    },
    jrRenderRekap() {
        const esc = t => this.escapeHtml(t);
        const rk = this.jrEl('jr-rk'), rm = this.jrEl('jr-rm');
        const kPrev = rk.value || this.jrEl('jr-kelas').value || '__semua', mPrev = rm.value || this.jrEl('jr-mapel').value || '__semua';
        const kelasOps = [...new Set([...this.classList(), ...this.jrItems().map(e => e.kelas)])].sort((a, b) => String(a).localeCompare(String(b), 'id', { numeric: true }));
        this.jrIsiOpsi(rk, kelasOps, kPrev, [['__semua', 'Semua kelas']]);
        const mp = this.jrMapelOpsi();
        const mSel = mp.find(x => this.mapelSlug(x) === this.mapelSlug(mPrev)) || (mPrev === '__semua' ? '__semua' : '');
        this.jrIsiOpsi(rm, mp, mSel, [['__semua', 'Semua mapel']]);
        const { list } = this.jrFilter();
        const ok = list.filter(e => e.terlaksana !== false), batal = list.length - ok.length;
        const jp = ok.reduce((s, e) => s + (Number(e.jp) || 0), 0);
        const hSum = ok.reduce((s, e) => s + (Number(e.total) > 0 ? (Number(e.hadir) || 0) : 0), 0), tSum = ok.reduce((s, e) => s + (Number(e.total) > 0 ? Number(e.total) : 0), 0);
        const kartu = [['Pertemuan terlaksana', ok.length, 'text-green-700'], ['Tidak terlaksana', batal, batal ? 'text-orange-600' : 'text-gray-700'],
            ['Total JP', jp, 'text-brand-blue'], ['Rata-rata kehadiran', tSum ? (Math.round(hSum / tSum * 1000) / 10 + '%').replace('.', ',') : '-', 'text-gray-700']];
        this.jrEl('jr-kartu').innerHTML = kartu.map(k => `<div class="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center"><div class="text-[11px] text-gray-500">${k[0]}</div><div class="text-xl font-extrabold ${k[2]}">${k[1]}</div></div>`).join('');

        const ring = this.jrRingkas(list);
        this.jrEl('jr-ringkas').innerHTML = ring.length ? `<table class="w-full text-xs border border-gray-200 rounded-lg"><thead class="bg-gray-50 text-gray-500"><tr><th class="text-left px-2 py-1.5">Kelas</th><th class="text-left px-2 py-1.5">Mapel</th><th class="px-2 py-1.5">Pertemuan</th><th class="px-2 py-1.5">JP</th><th class="px-2 py-1.5">Tidak terlaksana</th><th class="px-2 py-1.5">Rata-rata hadir</th></tr></thead><tbody>`
            + ring.map(r => `<tr class="border-t border-gray-100"><td class="px-2 py-1.5 font-bold">${esc(r.kelas)}</td><td class="px-2 py-1.5">${esc(r.mapel)}</td><td class="px-2 py-1.5 text-center">${r.ok}</td><td class="px-2 py-1.5 text-center">${r.jp}</td><td class="px-2 py-1.5 text-center">${r.batal || '-'}</td><td class="px-2 py-1.5 text-center">${r.total ? (Math.round(r.hadir / r.total * 1000) / 10 + '%').replace('.', ',') : '-'}</td></tr>`).join('') + '</tbody></table>' : '';

        const tb = this.jrEl('jr-tabel');
        if (!list.length) { tb.innerHTML = '<p class="text-center text-sm text-gray-400 py-8">Belum ada jurnal pada pilihan ini.</p>'; return; }
        tb.innerHTML = `<table class="w-full text-sm border-collapse min-w-[760px]"><thead class="bg-gray-100 text-gray-600 text-xs"><tr>
            <th class="border border-gray-200 px-2 py-2 w-10">No</th><th class="border border-gray-200 px-2 py-2">Tanggal</th><th class="border border-gray-200 px-2 py-2">Kelas</th><th class="border border-gray-200 px-2 py-2">Jam ke</th>
            <th class="border border-gray-200 px-2 py-2 text-left">Tujuan Pembelajaran</th><th class="border border-gray-200 px-2 py-2 text-left">Materi / Topik</th><th class="border border-gray-200 px-2 py-2">Hadir</th><th class="border border-gray-200 px-2 py-2 text-left">Keterangan</th><th class="border border-gray-200 px-2 py-2 w-20"></th></tr></thead><tbody>`
            + list.map((e, i) => {
                const batalRow = e.terlaksana === false;
                const hadir = batalRow ? '—' : (Number(e.total) > 0 ? `${e.hadir}/${e.total}` : esc(e.hadir));
                return `<tr class="${batalRow ? 'bg-orange-50' : ''} align-top"><td class="border border-gray-200 px-2 py-1.5 text-center text-gray-400">${i + 1}</td>
                    <td class="border border-gray-200 px-2 py-1.5 whitespace-nowrap">${esc(this.jrTglPendek(e.tgl))}</td>
                    <td class="border border-gray-200 px-2 py-1.5 text-center font-semibold">${esc(e.kelas)}<div class="text-[10px] font-normal text-gray-400">${esc(e.mapel)}</div></td>
                    <td class="border border-gray-200 px-2 py-1.5 text-center whitespace-nowrap">${esc(e.jam || '-')}</td>
                    <td class="border border-gray-200 px-2 py-1.5">${batalRow ? '<span class="text-[10px] font-bold uppercase bg-orange-200 text-orange-800 px-1.5 py-0.5 rounded mr-1">Tidak terlaksana</span>' : ''}${esc(e.tp || '')}</td>
                    <td class="border border-gray-200 px-2 py-1.5">${esc(e.materi || '')}</td>
                    <td class="border border-gray-200 px-2 py-1.5 text-center whitespace-nowrap">${hadir}</td>
                    <td class="border border-gray-200 px-2 py-1.5 text-xs text-gray-600">${esc(this.jrKet(e))}</td>
                    <td class="border border-gray-200 px-1 py-1.5 text-center whitespace-nowrap"><button onclick="app.jrEdit('${e.id}')" title="Ubah" class="text-brand-blue hover:bg-blue-50 rounded p-1.5"><i class="fa-solid fa-pen"></i></button><button onclick="app.jrHapus('${e.id}')" title="Hapus" class="text-red-500 hover:bg-red-50 rounded p-1.5"><i class="fa-solid fa-trash"></i></button></td></tr>`;
            }).join('') + '</tbody></table>';
    },
    jrNamaGuru() {
        const cu = this.state.currentUser;
        return cu && cu.nama ? String(cu.nama).replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';
    },
    jrJudulFile() {
        const { kelas, mapel } = this.jrFilter(), p = this.periodNow();
        const aman = t => String(t).replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '_');
        return `Jurnal_Mengajar_${mapel === '__semua' ? 'Semua_Mapel' : aman(mapel)}_${kelas === '__semua' ? 'Semua_Kelas' : aman(kelas)}_${this.tahunKey(p.tahun)}_${p.semester}`;
    },
    jrExcel() {
        const { list, kelas, mapel } = this.jrFilter();
        if (!list.length) { this.showToast('Belum ada jurnal untuk diunduh.', true); return; }
        if (typeof XLSX === 'undefined') { this.showToast('Pustaka Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman.', true); return; }
        const a1 = [['No', 'Tanggal', 'Hari', 'Kelas', 'Mata Pelajaran', 'Jam ke', 'JP', 'Jenis Pertemuan', 'Terlaksana', 'Tujuan Pembelajaran', 'Materi / Topik', 'Jumlah Hadir', 'Jumlah Siswa', 'Keterangan', 'Kegiatan / Metode', 'Tindak Lanjut']];
        list.forEach((e, i) => a1.push([i + 1, this.jrTglNumerik(e.tgl), this.NAMA_HARI[this.hariDariTgl(e.tgl)], e.kelas, e.mapel, e.jam || '', Number(e.jp) || 0, e.jenis || '',
            e.terlaksana === false ? 'Tidak' : 'Ya', e.tp || '', e.materi || '', e.hadir === null || e.hadir === undefined ? '' : e.hadir, Number(e.total) || '', this.jrKet(e), e.kegiatan || '', e.tindak || '']));
        const a2 = [['Kelas', 'Mata Pelajaran', 'Pertemuan Terlaksana', 'Total JP', 'Tidak Terlaksana', 'Rata-rata Kehadiran (%)']];
        this.jrRingkas(list).forEach(r => a2.push([r.kelas, r.mapel, r.ok, r.jp, r.batal, r.total ? Math.round(r.hadir / r.total * 1000) / 10 : '']));
        const ws1 = XLSX.utils.aoa_to_sheet(a1), ws2 = XLSX.utils.aoa_to_sheet(a2);
        ws1['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 9 }, { wch: 9 }, { wch: 24 }, { wch: 8 }, { wch: 5 }, { wch: 16 }, { wch: 10 }, { wch: 50 }, { wch: 11 }, { wch: 11 }, { wch: 50 }, { wch: 30 }, { wch: 30 }];
        ws2['!cols'] = [{ wch: 10 }, { wch: 26 }, { wch: 20 }, { wch: 10 }, { wch: 18 }, { wch: 22 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws1, 'Jurnal');
        XLSX.utils.book_append_sheet(wb, ws2, 'Ringkasan');
        XLSX.writeFile(wb, this.jrJudulFile() + '.xlsx');
    },
    jrCetak() {
        const { list, kelas, mapel } = this.jrFilter(), p = this.periodNow(), esc = t => this.escapeHtml(t);
        if (!list.length) { this.showToast('Belum ada jurnal untuk dicetak.', true); return; }
        const semuaMapel = mapel === '__semua';
        const guru = this.jrNamaGuru();
        const sub = [semuaMapel ? 'Semua mata pelajaran' : mapel, kelas === '__semua' ? 'Semua kelas' : 'Kelas ' + kelas, `Semester ${p.semester} ${p.tahun}`, guru ? 'Guru: ' + guru : ''].filter(Boolean).join(' · ');
        let h = `<table><thead><tr><th style="width:28px">No</th><th style="width:92px">Tanggal</th><th style="width:52px">Kelas</th>${semuaMapel ? '<th style="width:90px">Mata Pelajaran</th>' : ''}<th style="width:46px">Jam ke</th><th class="l">Tujuan Pembelajaran</th><th class="l">Materi / Topik</th><th style="width:70px">Jumlah Kehadiran</th><th class="l" style="width:28%">Keterangan</th></tr></thead><tbody>`;
        list.forEach((e, i) => {
            const batal = e.terlaksana === false;
            const hadir = batal ? '—' : (Number(e.total) > 0 ? `${e.hadir}/${e.total}` : esc(e.hadir));
            h += `<tr><td>${i + 1}</td><td>${esc(this.jrTglPendek(e.tgl))}</td><td>${esc(e.kelas)}</td>${semuaMapel ? `<td>${esc(e.mapel)}</td>` : ''}<td>${esc(e.jam || '-')}</td><td class="l">${batal ? '<b>[Tidak terlaksana]</b> ' : ''}${esc(e.tp || '')}</td><td class="l">${esc(e.materi || '')}</td><td>${hadir}</td><td class="l">${esc(this.jrKet(e))}</td></tr>`;
        });
        h += '</tbody></table>';
        const ok = list.filter(e => e.terlaksana !== false);
        h += `<p style="margin-top:10px;font-size:11px;color:#333">Pertemuan terlaksana: <b>${ok.length}</b> · Total JP: <b>${ok.reduce((s, e) => s + (Number(e.jp) || 0), 0)}</b> · Tidak terlaksana: <b>${list.length - ok.length}</b></p>`;
        this.cetakHtml('Jurnal Mengajar', sub, h, true);
    }
});
