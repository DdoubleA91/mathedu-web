// MathEdu v4 — pilihan mata pelajaran Buku Nilai.
// Mapel utama memakai jalur lama bukuNilai/<periode>/<kelas> agar nilai yang sudah ada tetap terbaca.
// Mapel lain disimpan terpisah di bukuNilai/<periode>/<kelas>__<kode-mapel>. Bobot & KKM tetap per periode.
Object.assign(app, {
    MAPEL_UTAMA: 'Matematika Tingkat Lanjut',
    MAPEL_BAWAAN: ['Matematika Tingkat Lanjut', 'Matematika'],
    mapelSlug(nama) {
        return String(nama || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'mapel';
    },
    mapelList() {
        let extra = [];
        try { extra = JSON.parse(localStorage.getItem('mathedu_mapel_lain') || '[]'); } catch (e) { extra = []; }
        const out = [...this.MAPEL_BAWAAN];
        (Array.isArray(extra) ? extra : []).forEach(m => {
            m = String(m || '').trim();
            if (m && !out.some(x => this.mapelSlug(x) === this.mapelSlug(m))) out.push(m);
        });
        return out;
    },
    gradesMapel() {
        const sel = document.getElementById('grades-mapel-select');
        const v = (sel && sel.value) || this.state.gradesMapel;
        if (v && v !== '__baru') return v;
        try { return localStorage.getItem('mathedu_mapel_aktif') || this.MAPEL_UTAMA; } catch (e) { return this.MAPEL_UTAMA; }
    },
    isMapelUtama(nama) {
        return this.mapelSlug(nama === undefined ? this.gradesMapel() : nama) === this.mapelSlug(this.MAPEL_UTAMA);
    },
    gradesMapelKey(kelasKey, nama) {
        const m = nama === undefined ? this.gradesMapel() : nama;
        return this.isMapelUtama(m) ? kelasKey : kelasKey + '__' + this.mapelSlug(m);
    },
    mapelFileName() { return String(this.gradesMapel()).trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '_'); },
    renderMapelSelect() {
        const sel = document.getElementById('grades-mapel-select');
        if (!sel) return;
        const aktif = this.gradesMapel(), list = this.mapelList();
        if (!list.includes(aktif)) list.push(aktif);
        const esc = v => this.escapeHtml(v);
        sel.innerHTML = list.map(m => `<option value="${esc(m)}">${esc(m)}${this.isMapelUtama(m) ? ' (utama)' : ''}</option>`).join('')
            + '<option value="__baru">+ Mapel lain...</option>';
        sel.value = aktif;
        this.state.gradesMapel = aktif;
    },
    terapkanMapel(nama) {
        this.state.gradesMapel = nama;
        try { localStorage.setItem('mathedu_mapel_aktif', nama); } catch (e) {}
        this.renderMapelSelect();
        this.loadGrades();
    },
    onGradesMapelChange() {
        const sel = document.getElementById('grades-mapel-select');
        let target = sel.value;
        const sebelum = this.state.gradesMapel || this.MAPEL_UTAMA;
        sel.value = sebelum;
        if (target === '__baru') {
            const nama = String(window.prompt('Nama mata pelajaran baru (contoh: Matematika Wajib):') || '').trim();
            if (!nama) return;
            target = this.mapelList().find(m => this.mapelSlug(m) === this.mapelSlug(nama)) || nama;
            if (!this.mapelList().includes(target)) {
                let extra = [];
                try { extra = JSON.parse(localStorage.getItem('mathedu_mapel_lain') || '[]'); } catch (e) {}
                extra.push(target);
                try { localStorage.setItem('mathedu_mapel_lain', JSON.stringify(extra)); } catch (e) {}
            }
        }
        if (target === sebelum) { this.renderMapelSelect(); return; }
        if (this.state.gradesDirty) {
            this.showConfirm('Perubahan Belum Disimpan', 'Pindah mata pelajaran akan membuang perubahan nilai yang belum disimpan. Lanjutkan?', () => {
                this.state.gradesDirty = false;
                this.terapkanMapel(target);
            });
            return;
        }
        this.terapkanMapel(target);
    }
});
