// MathEdu Fase 4 — Keaktifan (khusus guru/admin)
// Data baru di Firebase:  keaktifan/<periode>/<kelas[__mapel]>/<nisn>/<tanggal> = jumlah kejadian (bilangan bulat)
//   <periode> dan <kelas[__mapel]> memakai kunci yang sama dengan Buku Nilai (bukuNilai/<periode>/<kelas[__mapel]>).
// Nilai Keaktifan (otomatis, komponen berbobot di Buku Nilai):
//   nilai = min(100, aktifDasar + aktifPer x jumlah kejadian)   [bawaan: 60 + 4 per kejadian]
//   Pengaturan tersimpan bersama bobot: bukuNilai/<periode>/_bobot = { ..., aktif, aktifDasar, aktifPer }
Object.assign(app, {
    AK_MAKS_HARI: 20,   // batas pengaman: kejadian per siswa per hari (mencegah ketukan beruntun yang tidak disengaja)

    // ---------- Perhitungan (dipakai Buku Nilai) ----------
    akJumlah(perTgl) { return Object.values(perTgl || {}).reduce((s, v) => s + (Number(v) || 0), 0); },
    akAda(data) { return Object.keys(data || {}).some(n => this.akJumlah(data[n]) > 0); },
    akJumlahSiswa(nisn) { return this.akJumlah((this.state.gradesAktif || {})[nisn]); },
    akNilai(jumlah, b) {
        const dasar = Number(b && b.aktifDasar), per = Number(b && b.aktifPer);
        const d = isFinite(dasar) ? dasar : 60, p = isFinite(per) ? per : 4;
        return Math.min(100, Math.max(0, d + p * jumlah));
    },
    // dipanggil nilaiJenisSiswa() untuk jenis yang dihitung otomatis
    nilaiHitungSiswa(k, nisn) {
        if (k !== 'aktif') return null;
        if (!this.state.gradesAktifAda) return null;   // belum ada satu pun catatan di kelas ini: komponen dianggap belum ada
        return this.akNilai(this.akJumlahSiswa(nisn), this.state.gradesBobot);
    },
    goKeaktifan() { this.state.jrTab = 'aktif'; this.goPage('jurnal'); },

    // ---------- Tab Keaktifan ----------
    async akRender() {
        if (this.state.role !== 'admin') return;
        const g = id => document.getElementById(id);
        await this.jrLoad();
        const kelasList = this.classList();
        const jk = g('jr-kelas').value, jm = g('jr-mapel').value;
        const kPrev = g('ak-kelas').value || jk || kelasList[0] || '';
        const kopsi = kelasList.slice();
        if (kPrev && !kopsi.includes(kPrev)) kopsi.push(kPrev);
        if (!kopsi.length) g('ak-kelas').innerHTML = '<option value="">(belum ada siswa)</option>';
        else this.jrIsiOpsi(g('ak-kelas'), kopsi, kPrev);
        const opsi = this.jrMapelOpsi();
        const mPrev = g('ak-mapel').value || (jm && jm !== '__baru' ? jm : '') || this.jrMapelAktif();
        if (mPrev && !opsi.some(x => this.mapelSlug(x) === this.mapelSlug(mPrev))) opsi.push(mPrev);
        this.jrIsiOpsi(g('ak-mapel'), opsi, opsi.find(x => this.mapelSlug(x) === this.mapelSlug(mPrev)) || opsi[0]);
        g('ak-tgl').max = this.tglWIB();
        if (!g('ak-tgl').value) g('ak-tgl').value = g('jr-tgl').value || this.tglWIB();
        await this.akMuat();
    },
    async akMuat() {
        const g = id => document.getElementById(id);
        const kelas = g('ak-kelas').value, mapel = g('ak-mapel').value, tgl = g('ak-tgl').value;
        const token = this._akTok = (this._akTok || 0) + 1;
        const box = g('ak-list');
        if (!kelas || !mapel) { box.innerHTML = '<p class="text-sm text-gray-400 py-6 text-center">Pilih kelas dan mata pelajaran.</p>'; return; }
        box.innerHTML = '<p class="text-sm text-gray-400 py-6 text-center">Memuat...</p>';
        const p = this.periodNow(), pk = this.periodKey(p.tahun, p.semester);
        const path = 'keaktifan/' + pk + '/' + this.gradesMapelKey(this.gradesKey(kelas), mapel);
        let data = {}, bobotVal = null, att = {}, galat = false;
        try {
            [data, bobotVal, att] = await Promise.all([
                database.ref(path).once('value').then(s => s.val() || {}),
                database.ref('bukuNilai/' + pk + '/_bobot').once('value').then(s => s.val()).catch(() => null),
                this.loadAtt(p.tahun, kelas).catch(() => ({}))
            ]);
        } catch (err) { console.error(err); galat = true; }
        if (token !== this._akTok) return;
        if (galat) {
            box.innerHTML = '<p class="text-sm text-red-600 py-6 text-center">Gagal memuat catatan keaktifan. Pastikan Rules Firebase untuk node <b>keaktifan</b> sudah ditambahkan.</p>';
            this.state.ak = null;
            return;
        }
        const prev = this.state.ak || {};
        this.state.ak = { kelas, mapel, tgl, path, data, bobot: Object.assign({}, this.BOBOT_DEFAULT, bobotVal || {}), rec: (att || {})[tgl] || null, open: prev.open || {} };
        this.akRenderList();
    },
    akRenderList() {
        const a = this.state.ak, box = document.getElementById('ak-list');
        if (!a || !box) return;
        const e = t => this.escapeHtml(t), students = this.gradesStudents(a.kelas);
        if (!students.length) { box.innerHTML = '<p class="text-sm text-gray-400 py-6 text-center">Tidak ada siswa di kelas ini.</p>'; return; }
        const status = (a.rec && a.rec.status) || {};
        let hariIni = 0;
        students.forEach(u => { hariIni += Number((a.data[u.nisn] || {})[a.tgl]) || 0; });
        const b = a.bobot, w = Number(b.aktif) || 0;
        const dasar = isFinite(Number(b.aktifDasar)) ? Number(b.aktifDasar) : 60, per = isFinite(Number(b.aktifPer)) ? Number(b.aktifPer) : 4;
        const info = `<div class="mb-3 text-xs text-gray-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3 leading-relaxed">
            Hari ini: <b>${hariIni}</b> kejadian. Nilai Keaktifan = <b>${dasar}</b> + <b>${per}</b> poin tiap kejadian (maks. 100).
            ${w > 0 ? `Bobot di nilai akhir: <b>${w}%</b>.` : '<span class="text-orange-600 font-bold">Bobot Keaktifan masih 0%</span> — atur di Buku Nilai → tab Nilai Akhir agar masuk ke nilai akhir.'}
            Ketuk nama untuk melihat riwayat tanggalnya.</div>`;
        const NAMA_ST = { S: 'Sakit', I: 'Izin', A: 'Alpa' };
        box.innerHTML = info + students.map((u, i) => {
            const per_tgl = a.data[u.nisn] || {}, hari = Number(per_tgl[a.tgl]) || 0, total = this.akJumlah(per_tgl);
            const st = status[u.nisn], absen = !!NAMA_ST[st];
            const dis = absen ? 'opacity-40 pointer-events-none' : '';
            const buka = a.open && a.open[u.nisn];
            const riwayat = buka ? `<div class="pl-8 pb-2 text-xs text-gray-500">${Object.keys(per_tgl).sort().reverse().map(t => `${this.tglSingkat(t)} <b>×${per_tgl[t]}</b>`).join(' · ') || 'Belum ada catatan.'}</div>` : '';
            return `<div class="border-b border-gray-100 last:border-0">
                <div class="flex items-center gap-2 py-2">
                    <span class="w-6 text-xs text-gray-400 text-right">${i + 1}</span>
                    <button type="button" onclick="app.akBuka('${e(u.nisn)}')" class="flex-1 min-w-0 text-left text-sm font-medium text-gray-800 truncate">${e(u.nama)}</button>
                    ${absen ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-500">${NAMA_ST[st]}</span>` : ''}
                    <span class="hidden sm:inline text-[11px] text-gray-500 whitespace-nowrap">Total ${total}× · nilai <b class="text-emerald-700">${this.fmtGrade(this.akNilai(total, b))}</b></span>
                    <div class="flex items-center gap-1 ${dis}">
                        <button type="button" onclick="app.akUbah('${e(u.nisn)}',-1)" ${hari <= 0 ? 'disabled' : ''} class="w-9 h-9 rounded-lg border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 disabled:opacity-30" aria-label="Kurangi">−</button>
                        <span class="w-7 text-center font-extrabold ${hari ? 'text-emerald-700' : 'text-gray-300'}">${hari}</span>
                        <button type="button" onclick="app.akUbah('${e(u.nisn)}',1)" class="w-11 h-9 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 active:scale-95" aria-label="Tambah">+1</button>
                    </div>
                </div>${riwayat}</div>`;
        }).join('');
    },
    akBuka(nisn) {
        const a = this.state.ak;
        if (!a) return;
        a.open = a.open || {};
        a.open[nisn] = !a.open[nisn];
        this.akRenderList();
    },
    akUbah(nisn, delta) {
        const a = this.state.ak;
        if (!a || !a.path) return;
        if (!a.tgl) { this.showToast('Pilih tanggal dulu.', true); return; }
        if (a.tgl > this.tglWIB()) { this.showToast('Tanggal tidak boleh di masa depan.', true); return; }
        const cur = Number((a.data[nisn] || {})[a.tgl]) || 0;
        if (delta < 0 && cur <= 0) return;
        if (delta > 0 && cur >= this.AK_MAKS_HARI) { this.showToast(`Maksimal ${this.AK_MAKS_HARI} kejadian per siswa per hari.`, true); return; }
        const baru = cur + delta;
        // tampilan diperbarui lebih dulu agar terasa cepat; tulis ke Firebase di belakang layar
        a.data[nisn] = a.data[nisn] || {};
        if (baru <= 0) delete a.data[nisn][a.tgl]; else a.data[nisn][a.tgl] = baru;
        if (!Object.keys(a.data[nisn]).length) delete a.data[nisn];
        this.akRenderList();
        const maks = this.AK_MAKS_HARI;
        database.ref(a.path + '/' + nisn + '/' + a.tgl).transaction(v => {
            const n = (Number(v) || 0) + delta;
            if (n < 0) return;
            return n <= 0 ? null : Math.min(n, maks);
        }).catch(err => {
            console.error(err);
            this.showToast('Gagal menyimpan keaktifan. Pastikan Rules Firebase untuk node "keaktifan" sudah ditambahkan.', true);
            this.akMuat();
        });
    }
});
