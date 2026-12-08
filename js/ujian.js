// MathEdu Fase 3 — ujian
Object.assign(app, {
ujianTokenGet() { try { return sessionStorage.getItem('mathedu_ujian_token'); } catch (e) { return null; } },
            ujianTokenSet(t) { try { if (t) sessionStorage.setItem('mathedu_ujian_token', t); else sessionStorage.removeItem('mathedu_ujian_token'); } catch (e) { /* abaikan */ } },
            async ujianLoginSenyap(pass) {
                // Kata sandi admin LMS juga berlaku di Ujian Online (dicocokkan lewat hash di server).
                try {
                    const j = await this.ujianPost({ action: 'login', password: pass });
                    this.ujianTokenSet(j && j.ok ? j.token : null);
                } catch (e) { console.warn('Login otomatis ke Ujian Online gagal:', e); }
            },
            bukaDariHash() {
                if (location.hash === '#ujian' && this.state.role && this.state.role !== 'guest') {
                    this.goPage('kuis');
                    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* abaikan */ }
                }
            },
            tampilUjianLogin(pesan) {
                document.getElementById('ujian-login-info').innerText = pesan || '';
                document.getElementById('ujian-login-pw').value = '';
                document.getElementById('modal-ujian-login').classList.remove('hidden');
                setTimeout(() => { const e = document.getElementById('ujian-login-pw'); if (e) e.focus(); }, 50);
            },
            tutupUjianLogin() {
                document.getElementById('modal-ujian-login').classList.add('hidden');
                this.state.aksiSetelahLoginUjian = null;
            },
            async submitUjianLogin() {
                const pw = document.getElementById('ujian-login-pw').value;
                if (!pw) return;
                const info = document.getElementById('ujian-login-info');
                info.innerText = 'Memeriksa kata sandi...';
                try {
                    const j = await this.ujianPost({ action: 'login', password: pw });
                    if (!j || !j.ok) { info.innerText = (j && j.pesan) || 'Kata sandi salah.'; return; }
                    this.ujianTokenSet(j.token);
                    document.getElementById('modal-ujian-login').classList.add('hidden');
                    const aksi = this.state.aksiSetelahLoginUjian;
                    this.state.aksiSetelahLoginUjian = null;
                    if (aksi) aksi();
                } catch (err) {
                    console.error(err);
                    info.innerText = 'Tidak dapat menghubungi aplikasi Ujian Online. Periksa koneksi internet.';
                }
            },
            // Meminta tiket sekali pakai (berlaku 60 detik) agar panel ujian terbuka tanpa login ulang.
            async mintaTiketUjian() {
                const token = this.ujianTokenGet();
                if (!token) return null;
                const j = await this.ujianPost({ action: 'tiket', token: token });
                if (j && j.ok) return j.tiket;
                if (j && /Sesi admin berakhir/.test(j.pesan || '')) { this.ujianTokenSet(null); return null; }
                throw new Error((j && j.pesan) || 'Gagal meminta tiket');
            },
            panelModeGet() { try { return localStorage.getItem('mathedu_panel_mode') === 'tab' ? 'tab' : 'dalam'; } catch (e) { return 'dalam'; } },
            panelModeSet(m) { try { if (m === 'tab') localStorage.setItem('mathedu_panel_mode', 'tab'); else localStorage.removeItem('mathedu_panel_mode'); } catch (e) { /* abaikan */ } },
            async bukaPanelUjian() {
                const modeTab = this.panelModeGet() === 'tab';
                const tab = modeTab ? window.open('', '_blank') : null;   // dibuka lebih dulu agar tidak diblokir pemblokir popup
                this.mulaiLoading('Membuka panel ujian...');
                let tiket = null;
                try { tiket = await this.mintaTiketUjian(); }
                catch (err) {
                    this.akhiriLoading();
                    if (tab) tab.close();
                    console.error(err);
                    this.showToast('Tidak dapat membuka panel ujian. Periksa koneksi internet.', true);
                    return;
                }
                this.akhiriLoading();
                if (!tiket) {   // sesi Ujian Online tidak ada / berakhir: minta kata sandi sekali
                    if (tab) tab.close();
                    this.state.aksiSetelahLoginUjian = () => this.bukaPanelUjian();
                    this.tampilUjianLogin('Sesi Ujian Online berakhir. Masukkan kata sandi admin.');
                    return;
                }
                if (modeTab) {
                    const url = ujianUrl + '?page=admin&tiket=' + encodeURIComponent(tiket);
                    if (tab) tab.location.href = url; else location.href = url;
                    return;
                }
                this._tampilPanelDalam(tiket);
            },
            _tampilPanelDalam(tiket) {
                const v = document.getElementById('view-panel-ujian');
                const f = document.getElementById('panel-ujian-frame');
                this.state.panelSiap = false;
                document.getElementById('panel-ujian-anim').innerHTML = this.animMini();
                document.getElementById('panel-ujian-anim').classList.remove('hidden');
                document.getElementById('panel-ujian-memuat').classList.remove('hidden');
                document.getElementById('panel-ujian-gagal').classList.add('hidden');
                document.getElementById('panel-ujian-loading').classList.remove('hidden');
                clearTimeout(this._panelTimer);
                // Panel mengirim sinyal "siap" setelah termuat. Tanpa sinyal (mis. Google menampilkan halaman galat) -> tawarkan tab baru.
                this._panelTimer = setTimeout(() => this.tampilPanelGagal(), this.PANEL_TUNGGU_MS || 8000);
                f.onload = null;
                f.src = ujianUrl + '?page=admin&embed=1&tiket=' + encodeURIComponent(tiket);
                v.classList.remove('hidden');
                v.classList.add('flex');
                this.state.panelUjianBuka = true;
                try { history.pushState({ panelUjian: true }, ''); } catch (e) { /* abaikan */ }   // tombol Kembali HP/browser menutup panel, bukan keluar dari LMS
            },
            panelSiapDiterima() {
                this.state.panelSiap = true;
                clearTimeout(this._panelTimer);
                document.getElementById('panel-ujian-loading').classList.add('hidden');
            },
            tampilPanelGagal() {
                if (this.state.panelSiap || !this.state.panelUjianBuka) return;
                document.getElementById('panel-ujian-anim').classList.add('hidden');
                document.getElementById('panel-ujian-memuat').classList.add('hidden');
                document.getElementById('panel-ujian-gagal').classList.remove('hidden');
            },
            async bukaPanelDiTabBaru(selalu) {
                const w = window.open('', '_blank');
                try {
                    const tiket = await this.mintaTiketUjian();
                    if (!tiket) { if (w) w.close(); this.showToast('Sesi Ujian Online berakhir. Buka panel dari tombol Buka Panel Ujian.', true); return; }
                    const url = ujianUrl + '?page=admin&tiket=' + encodeURIComponent(tiket);
                    if (w) w.location.href = url; else location.href = url;
                    if (selalu) { this.panelModeSet('tab'); this.tutupPanelUjian('kuis'); }
                } catch (err) { if (w) w.close(); this.showToast('Gagal membuka tab baru.', true); }
            },
            salinTautanUjian(id) {
                const u = (this.state.ujianList || []).find(x => x.id === id);
                if (!u) return;
                const url = this.ujianTautan(u);
                const ok = () => this.showToast('Tautan ujian disalin. Tempel di tab penyamaran bila perlu.');
                const cadangan = () => {
                    const ta = document.createElement('textarea');
                    ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
                    document.body.appendChild(ta); ta.select();
                    let berhasil = false;
                    try { berhasil = document.execCommand('copy'); } catch (e) { /* abaikan */ }
                    document.body.removeChild(ta);
                    if (berhasil) ok(); else window.prompt('Salin tautan ini (Ctrl+C):', url);
                };
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok).catch(cadangan); else cadangan();
            },
            tutupPanelUjian(tujuan) {
                this.state.tujuanSetelahPanel = tujuan || 'kuis';
                if (history.state && history.state.panelUjian) history.back();   // popstate menutup panel
                else this._tutupPanelNyata();
            },
            _tutupPanelNyata() {
                if (!this.state.panelUjianBuka) return;
                this.state.panelUjianBuka = false;
                clearTimeout(this._panelTimer);
                const v = document.getElementById('view-panel-ujian');
                const f = document.getElementById('panel-ujian-frame');
                f.onload = null;
                f.src = 'about:blank';
                v.classList.add('hidden');
                v.classList.remove('flex');
                this.goPage(this.state.tujuanSetelahPanel || 'kuis');
                if (this.state.role === 'admin') this.muatUjian(true);
            },

            // ===================== UJIAN ONLINE (mesin ujian = aplikasi Apps Script terpisah) =====================
            async ujianPost(body) {
                const res = await fetch(ujianUrl, { method: 'POST', body: JSON.stringify(body) });
                return await res.json();
            },
            ujianTautan(u) {
                const nisn = this.state.currentUser && this.state.currentUser.nisn ? this.state.currentUser.nisn : '';
                return ujianUrl + '?page=ujian&id=' + encodeURIComponent(u.id) + (nisn ? '&nisn=' + encodeURIComponent(nisn) : '');
            },
            fmtUjianWaktu(ms) {
                return new Date(ms).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
            },
            async muatUjian(force) {
                if (this.state.ujianLoading) return;
                if (!force && this.state.ujianList && Date.now() - this.state.ujianAt < 20000) { this.renderUjian(); this.renderUjianHome(); return; }
                this.state.ujianLoading = true;
                this.renderUjian();
                try {
                    const nisn = this.state.currentUser && this.state.currentUser.nisn ? this.state.currentUser.nisn : '';
                    const j = await this.ujianPost({ action: 'daftar', nisn: nisn });
                    if (!j || !j.ok) throw new Error((j && j.pesan) || 'Respons tidak valid');
                    this.state.ujianList = j.daftar || [];
                    this.state.ujianError = '';
                } catch (err) {
                    console.error('Gagal memuat Ujian Online:', err);
                    this.state.ujianError = 'Tidak dapat memuat daftar ujian. Periksa koneksi internet, lalu coba lagi.';
                }
                this.state.ujianLoading = false;
                this.state.ujianAt = Date.now();
                this.renderUjian();
                this.renderUjianHome();
            },
            renderUjian() {
                const grid = document.getElementById('ujian-grid');
                if (!grid) return;
                const esc = t => this.escapeHtml(t);
                const admin = this.state.role === 'admin';
                const panel = document.getElementById('ujian-admin-panel');
                if (panel) {
                    panel.classList.toggle('hidden', !admin);
                    if (admin) panel.innerHTML = `
                        <div class="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center gap-4 justify-between">
                            <div>
                                <h2 class="font-bold text-gray-800"><i class="fa-solid fa-gear text-teal-600 mr-2"></i> Panel Guru</h2>
                                <p class="text-xs text-gray-500 mt-1">Buat ujian, atur akses &amp; jadwal, edit soal (PG, PG kompleks, benar/salah, menjodohkan), dan lihat rekap di aplikasi Ujian Online. Daftar di bawah adalah ujian yang saat ini dibuka untuk siswa.</p>
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <button onclick="app.bukaPanelUjian()" class="bg-teal-600 text-white px-4 py-2.5 rounded-xl font-bold text-sm hover:bg-teal-700 transition"><i class="fa-solid fa-gear mr-1"></i> Buka Panel Ujian</button>
                                <button onclick="app.openGradesModal()" class="border border-gray-300 bg-white text-gray-700 px-4 py-2.5 rounded-xl font-bold text-sm hover:bg-gray-50 transition"><i class="fa-solid fa-table-list mr-1"></i> Buku Nilai</button>
                                <p class="w-full text-[11px] text-gray-400">${this.panelModeGet() === 'tab' ? 'Panel dibuka di tab baru. <button onclick="app.panelModeSet(null); app.renderUjian();" class="underline font-bold">Tampilkan di dalam LMS</button>' : 'Panel tidak tampil? <button onclick="app.panelModeSet(\'tab\'); app.renderUjian();" class="underline font-bold">Gunakan tab baru</button>'}</p>
                            </div>
                        </div>`;
                }
                const st = document.getElementById('ujian-status');
                if (!this.state.ujianList) {
                    grid.innerHTML = '';
                    st.innerHTML = this.state.ujianError
                        ? `<span class="text-red-500">${esc(this.state.ujianError)}</span> <button onclick="app.muatUjian(true)" class="underline font-bold text-brand-blue">Coba lagi</button>`
                        : this.animMini() + 'Memuat daftar ujian...';
                    return;
                }
                const list = this.state.ujianList;
                st.innerText = list.length ? '' : 'Belum ada ujian yang dibuka oleh guru.';
                const bantuan = document.getElementById('ujian-bantuan');
                if (bantuan) bantuan.classList.toggle('hidden', admin || !list.length);
                grid.innerHTML = list.map(u => {
                    let aksi;
                    if (admin) {
                        aksi = `<span class="text-xs text-gray-400">Pratinjau siswa tersedia lewat tautan ujian.</span>`;
                    } else if (u.status === 'selesai') {
                        aksi = `<span class="inline-flex items-center gap-1 bg-green-50 text-green-700 border border-green-200 text-xs font-bold px-3 py-2 rounded-lg"><i class="fa-solid fa-circle-check"></i> Sudah dikerjakan</span>`;
                    } else if (u.onlineTutup) {
                        aksi = '';
                    } else if (u.semi && (u.semi.status === 'diunduh' || u.semi.status === 'mulai')) {
                        aksi = `<span class="inline-flex bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold px-3 py-2 rounded-lg">Anda memakai mode semi-offline untuk ujian ini</span>`;
                    } else if (u.bisa) {
                        aksi = `<div class="flex items-center gap-4 flex-wrap"><a href="${this.ujianTautan(u)}" class="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition"><i class="fa-solid fa-play"></i> ${u.status === 'berjalan' ? 'Lanjutkan' : 'Kerjakan'}</a><button onclick="app.salinTautanUjian('${esc(u.id)}')" class="text-xs font-bold text-gray-500 hover:text-brand-blue underline">Salin tautan</button></div>`;
                    } else {
                        aksi = `<span class="inline-flex flex-col bg-gray-100 text-gray-500 text-xs font-bold px-3 py-2 rounded-lg">Belum dibuka${u.mulai ? '<span class="font-normal">' + esc(this.fmtUjianWaktu(u.mulai)) + '</span>' : ''}</span>`;
                    }
                    return `<div class="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm flex flex-col gap-3">
                        <div><h3 class="font-bold text-gray-800">${esc(u.judul)}</h3>
                        <p class="text-xs text-gray-500 mt-1">${u.jumlahSoal} soal &middot; ${u.durasi} menit${u.perluToken ? ' &middot; <i class="fa-solid fa-key"></i> perlu kode akses dari guru' : ''}</p></div>
                        ${aksi ? '<div>' + aksi + '</div>' : ''}${this.htmlSemi(u, admin)}</div>`;
                }).join('');
            },
            renderUjianHome() {
                const list = this.state.ujianList;
                if (this.state.role === 'admin') {
                    const e = document.getElementById('ha-kuis');
                    if (e) e.innerText = list ? list.filter(u => u.bisa).length : '-';
                    return;
                }
                const box = document.getElementById('home-quiz');
                if (!box) return;
                const esc = t => this.escapeHtml(t);
                if (!list) { box.innerHTML = this.homeEmpty(this.state.ujianError ? 'Daftar ujian belum bisa dimuat.' : 'Memuat ujian...'); return; }
                const aktif = list.filter(u => u.bisa && u.status !== 'selesai');
                if (!aktif.length) { box.innerHTML = this.homeEmpty(list.length ? 'Tidak ada ujian yang perlu dikerjakan sekarang.' : 'Belum ada ujian yang dibuka.'); return; }
                box.innerHTML = aktif.slice(0, 5).map(u => this.homeRow('circle-question', 'bg-teal-100 text-teal-600', esc(u.judul), u.jumlahSoal + ' soal \u00b7 ' + u.durasi + ' menit',
                    '', `<a href="${this.ujianTautan(u)}" class="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 transition whitespace-nowrap">${u.status === 'berjalan' ? 'Lanjutkan' : 'Kerjakan'}</a>`)).join('');
            },

            // ---- Tarik nilai Ujian Online ke Rekap Nilai ----
            openTarikUjian() {
                if (!this.state.gradesLoaded) { this.showToast('Tabel Buku Nilai belum selesai dimuat.', true); return; }
                document.getElementById('tarik-kelas').innerText = this.state.gradesKelas;
                document.getElementById('tarik-info').innerText = '';
                document.getElementById('modal-ujian-tarik').classList.remove('hidden');
                if (this.ujianTokenGet()) this.muatDaftarAdminUjian();
                else this.tampilTarikLogin();
            },
            closeTarikUjian() { document.getElementById('modal-ujian-tarik').classList.add('hidden'); },
            tampilTarikLogin(pesan) {
                document.getElementById('tarik-pilih').classList.add('hidden');
                document.getElementById('tarik-login').classList.remove('hidden');
                document.getElementById('tarik-info').innerText = pesan || '';
                document.getElementById('tarik-pw').value = '';
                setTimeout(() => { const e = document.getElementById('tarik-pw'); if (e) e.focus(); }, 50);
            },
            async loginUjianAdmin() {
                const pw = document.getElementById('tarik-pw').value;
                if (!pw) return;
                const info = document.getElementById('tarik-info');
                info.innerText = 'Memeriksa kata sandi...';
                try {
                    const j = await this.ujianPost({ action: 'login', password: pw });
                    if (!j || !j.ok) { info.innerText = (j && j.pesan) || 'Kata sandi salah.'; return; }
                    this.ujianTokenSet(j.token);
                    document.getElementById('tarik-pw').value = '';
                    await this.muatDaftarAdminUjian();
                } catch (err) {
                    console.error(err);
                    info.innerText = 'Tidak dapat menghubungi aplikasi Ujian Online. Periksa koneksi internet.';
                }
            },
            async muatDaftarAdminUjian() {
                const info = document.getElementById('tarik-info');
                info.innerText = 'Memuat daftar ujian...';
                try {
                    const j = await this.ujianPost({ action: 'daftarAdmin', token: this.ujianTokenGet() });
                    if (!j || !j.ok) {
                        if (j && /Sesi admin berakhir/.test(j.pesan || '')) { this.ujianTokenSet(null); this.tampilTarikLogin('Sesi berakhir. Masukkan kata sandi lagi.'); return; }
                        throw new Error((j && j.pesan) || 'Gagal');
                    }
                    const esc = t => this.escapeHtml(t);
                    const list = j.daftar || [];
                    document.getElementById('tarik-login').classList.add('hidden');
                    document.getElementById('tarik-pilih').classList.remove('hidden');
                    document.getElementById('tarik-list').innerHTML = list.length ? list.map(u => `
                        <label class="flex items-start gap-3 p-3 cursor-pointer hover:bg-purple-50">
                            <input type="checkbox" class="tarik-cek mt-1" value="${esc(u.id)}">
                            <span class="text-sm"><b class="text-gray-800">${esc(u.judul)}</b><br><span class="text-xs text-gray-500">${u.jumlahSoal} soal &middot; ${u.mode === 'buka' ? 'dibuka' : (u.mode === 'jadwal' ? 'terjadwal' : 'tertutup')}</span></span>
                        </label>`).join('') : '<p class="p-3 text-xs text-gray-400">Belum ada ujian.</p>';
                    info.innerText = '';
                } catch (err) {
                    console.error(err);
                    info.innerText = 'Gagal memuat daftar ujian. Periksa koneksi internet.';
                }
            },
            async tarikNilaiUjian() {
                const ids = Array.from(document.querySelectorAll('.tarik-cek:checked')).map(c => c.value);
                const info = document.getElementById('tarik-info');
                if (!ids.length) { info.innerText = 'Pilih minimal satu ujian.'; return; }
                const btn = document.getElementById('tarik-btn');
                btn.disabled = true;
                this.mulaiLoading('Menarik nilai dari Ujian Online...');
                const students = this.gradesStudents(this.state.gradesKelas);
                const nk = v => String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase().replace(/^0+(?=\d)/, '');
                const nm = v => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
                const byNisn = {}, byName = {};
                students.forEach((u, i) => { const k = nk(u.nisn); if (k) byNisn[k] = i; const n = nm(u.nama); byName[n] = (n in byName) ? -1 : i; });
                const laporan = [];
                try {
                    for (let e = 0; e < ids.length; e++) {
                        info.innerText = 'Menarik nilai... (' + (e + 1) + '/' + ids.length + ')\n' + laporan.join('\n');
                        const j = await this.ujianPost({ action: 'rekap', token: this.ujianTokenGet(), examId: ids[e] });
                        if (!j || !j.ok) {
                            if (j && /Sesi admin berakhir/.test(j.pesan || '')) { this.ujianTokenSet(null); this.tampilTarikLogin('Sesi berakhir. Masukkan kata sandi lagi.'); btn.disabled = false; this.akhiriLoading(); return; }
                            throw new Error((j && j.pesan) || 'Gagal menarik rekap');
                        }
                        const judul = String(j.judul || 'Ujian').trim();
                        let ci = this.state.gradesCols.findIndex(c => String(c.title || '').trim().toLowerCase() === judul.toLowerCase());
                        if (ci < 0) {
                            this.ensureGradeCols(this.state.gradesCols.length + 1);
                            ci = this.state.gradesCols.length - 1;
                            this.state.gradesCols[ci].title = judul;
                            this.state.gradesCols[ci].jenis = this.guessJenis(judul, 'ulangan');
                            this.state.gradesCols[ci].tgl = this.tglWIB();
                        }
                        const terisi = new Set();
                        let lain = 0;
                        (j.rows || []).forEach(r => {
                            if (!r.selesai || r.nilai === null || r.nilai === undefined) return;
                            let si;
                            const k = nk(r.nisn);
                            if (k) { if (k in byNisn) si = byNisn[k]; }
                            else { const n = nm(r.nama); if (n in byName && byName[n] >= 0) si = byName[n]; }
                            if (si === undefined) { lain++; return; }
                            this.setGradeCell(si, ci, r.nilai, students);
                            terisi.add(si);
                        });
                        laporan.push('\u2022 ' + judul + ': ' + terisi.size + ' siswa terisi' + ((students.length - terisi.size) ? ', ' + (students.length - terisi.size) + ' siswa kelas ini belum ada nilainya' : '') + (lain ? ', ' + lain + ' hasil dari kelas lain dilewati' : ''));
                    }
                    this.setGradesDirty(true);
                    this.renderGradesTable();
                    info.innerText = 'Selesai:\n' + laporan.join('\n') + '\n\nKlik Simpan di Buku Nilai agar tersimpan.';
                } catch (err) {
                    console.error(err);
                    info.innerText = 'Gagal menarik nilai: ' + (err.message || err) + (laporan.length ? '\n\nSudah masuk ke tabel:\n' + laporan.join('\n') : '');
                    if (laporan.length) { this.setGradesDirty(true); this.renderGradesTable(); }
                }
                btn.disabled = false;
                this.akhiriLoading();
            }
});
