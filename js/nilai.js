// MathEdu Fase 3 — nilai
Object.assign(app, {
gradesKey(kelas) { return String(kelas || 'Tanpa Kelas').replace(/[.$#\[\]\/]/g, '_'); },
            gradesStudents(kelas) {
                return (this.state.users || [])
                    .filter(u => u && u.nisn && (u.kelas || 'Tanpa Kelas') === kelas)
                    .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
            },
            openGradesModal() {
                const kelasSet = [...new Set((this.state.users || []).filter(u => u && u.nisn).map(u => u.kelas || 'Tanpa Kelas'))]
                    .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
                const sel = document.getElementById('grades-class-select');
                if (!kelasSet.length) { this.showToast('Belum ada siswa terdaftar.', true); return; }
                const keep = sel.value;
                sel.innerHTML = kelasSet.map(k => `<option value="${this.escapeHtml(k)}">${this.escapeHtml(k)}</option>`).join('');
                if (keep && kelasSet.includes(keep)) sel.value = keep;
                document.getElementById('modal-grades').classList.remove('hidden');
                this.loadGrades();
            },
            onGradesClassChange() {
                if (this.state.gradesDirty) {
                    const sel = document.getElementById('grades-class-select');
                    const target = sel.value;
                    sel.value = this.state.gradesKelas;
                    this.showConfirm('Perubahan Belum Disimpan', 'Pindah kelas akan membuang perubahan nilai yang belum disimpan. Lanjutkan?', () => {
                        this.state.gradesDirty = false;
                        sel.value = target;
                        this.loadGrades();
                    });
                    return;
                }
                this.loadGrades();
            },
            setGradesDirty(v) {
                this.state.gradesDirty = v;
                const el = document.getElementById('grades-dirty');
                if (el) el.classList.toggle('hidden', !v);
            },
            loadGrades() {
                const kelas = document.getElementById('grades-class-select').value;
                this.state.gradesKelas = kelas;
                this.state.gradesLoaded = false;
                document.getElementById('grades-table-wrap').innerHTML = '<div class="py-6">' + this.animMini() + '<p class="text-sm text-gray-400 text-center">Memuat nilai...</p></div>';
                database.ref('manualGrades/' + this.gradesKey(kelas)).once('value').then(snap => {
                    if (this.state.gradesKelas !== kelas) return;
                    const d = snap.val() || {};
                    let cols = d.columns ? (Array.isArray(d.columns) ? d.columns : Object.values(d.columns)) : [];
                    cols = cols.filter(c => c && c.id).map(c => ({ id: c.id, title: c.title || '' }));
                    this.state.gradesCols = cols;
                    this.state.gradesScores = d.scores || {};
                    if (!cols.length) this.state.gradesCols = [{ id: 'c1', title: 'Nilai 1' }];
                    this.state.gradesLoaded = true;
                    this.setGradesDirty(false);
                    this.renderGradesTable();
                }).catch(err => {
                    console.error(err);
                    document.getElementById('grades-table-wrap').innerHTML = '<p class="text-sm text-red-600 py-6 text-center">Gagal memuat nilai. Pastikan aturan (Rules) Firebase untuk <b>manualGrades</b> sudah ditambahkan.</p>';
                });
            },
            gradeNum(v) {
                if (v === null || v === undefined || v === '') return null;
                const n = parseFloat(String(v).trim().replace(',', '.'));
                return isFinite(n) && /^[-+]?\d*[.,]?\d+$/.test(String(v).trim()) ? n : null;
            },
            gradeAvg(nisn) {
                const row = this.state.gradesScores[nisn] || {};
                const nums = this.state.gradesCols.map(c => this.gradeNum(row[c.id])).filter(n => n !== null);
                return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
            },
            fmtGrade(n) { return n === null ? '' : (Math.round(n * 100) / 100).toString().replace('.', ','); },
            renderGradesTable() {
                const wrap = document.getElementById('grades-table-wrap');
                const students = this.gradesStudents(this.state.gradesKelas);
                const cols = this.state.gradesCols;
                if (!students.length) { wrap.innerHTML = '<p class="text-sm text-gray-400 py-6 text-center">Tidak ada siswa di kelas ini.</p>'; return; }
                const e = t => this.escapeHtml(t);
                let h = `<table id="grades-table" class="text-sm border-collapse"><thead><tr class="bg-gray-100 text-xs text-gray-700">
                    <th class="border border-gray-200 px-2 py-2 sticky left-0 bg-gray-100 z-10">No</th>
                    <th class="border border-gray-200 px-2 py-2 sticky left-8 bg-gray-100 z-10 text-left min-w-[180px]">Nama</th>`;
                cols.forEach((c, ci) => {
                    h += `<th class="border border-gray-200 p-1 min-w-[110px]"><div class="flex items-center gap-1">
                        <input type="text" data-h="${ci}" value="${e(c.title)}" placeholder="Judul kolom" class="grades-h w-full border border-gray-200 rounded px-1 py-1 text-xs font-bold bg-white">
                        <button type="button" onclick="app.removeGradeColumn(${ci})" class="text-gray-400 hover:text-red-500 px-1" title="Hapus kolom"><i class="fa-solid fa-xmark"></i></button></div></th>`;
                });
                h += `<th class="border border-gray-200 px-2 py-2 min-w-[80px] bg-green-50 text-green-800">Rata-rata</th></tr></thead><tbody>`;
                students.forEach((u, ri) => {
                    const row = this.state.gradesScores[u.nisn] || {};
                    h += `<tr data-nisn="${e(u.nisn)}"><td class="border border-gray-200 px-2 py-1 text-center text-gray-500 sticky left-0 bg-white">${ri + 1}</td>
                        <td class="border border-gray-200 px-2 py-1 font-medium text-gray-800 sticky left-8 bg-white whitespace-nowrap">${e(u.nama)}</td>`;
                    cols.forEach((c, ci) => {
                        const v = row[c.id] === undefined ? '' : String(row[c.id]).replace('.', ',');
                        h += `<td class="border border-gray-200 p-0"><input type="text" inputmode="decimal" data-r="${ri}" data-c="${ci}" value="${e(v)}" class="grades-cell w-full px-2 py-1 text-center bg-transparent focus:bg-yellow-50 focus:outline focus:outline-2 focus:outline-blue-400"></td>`;
                    });
                    h += `<td class="border border-gray-200 px-2 py-1 text-center font-bold text-green-800 bg-green-50" id="grades-avg-${ri}">${this.fmtGrade(this.gradeAvg(u.nisn))}</td></tr>`;
                });
                h += '</tbody></table>';
                wrap.innerHTML = h;
                this.bindGradesTable();
            },
            bindGradesTable() {
                const table = document.getElementById('grades-table');
                if (!table) return;
                const students = this.gradesStudents(this.state.gradesKelas);
                table.addEventListener('input', ev => {
                    const t = ev.target;
                    if (t.dataset.h !== undefined) { this.state.gradesCols[+t.dataset.h].title = t.value; this.setGradesDirty(true); return; }
                    if (t.dataset.r !== undefined) { this.setGradeCell(+t.dataset.r, +t.dataset.c, t.value, students); this.setGradesDirty(true); }
                });
                table.addEventListener('keydown', ev => {
                    const t = ev.target;
                    if (t.dataset.r === undefined) return;
                    let dr = 0;
                    if (ev.key === 'Enter' || ev.key === 'ArrowDown') dr = 1;
                    else if (ev.key === 'ArrowUp') dr = -1;
                    else return;
                    ev.preventDefault();
                    const next = table.querySelector(`.grades-cell[data-r="${+t.dataset.r + dr}"][data-c="${t.dataset.c}"]`);
                    if (next) { next.focus(); next.select(); }
                });
                table.addEventListener('paste', ev => {
                    const t = ev.target;
                    const text = (ev.clipboardData || window.clipboardData).getData('text');
                    if (!text || !/[\t\n]/.test(text.replace(/\n$/, ''))) return;   // tempel satu nilai: biarkan perilaku normal
                    ev.preventDefault();
                    const rows = text.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(r => r.split('\t'));
                    if (t.dataset.h !== undefined) {                               // tempel judul kolom
                        let c0 = +t.dataset.h;
                        rows[0].forEach((val, k) => { this.ensureGradeCols(c0 + k + 1); this.state.gradesCols[c0 + k].title = val.trim(); });
                        this.setGradesDirty(true); this.renderGradesTable();
                        return;
                    }
                    if (t.dataset.r === undefined) return;
                    const r0 = +t.dataset.r, c0 = +t.dataset.c;
                    const maxW = Math.max(...rows.map(r => r.length));
                    this.ensureGradeCols(c0 + maxW);
                    let skipped = 0;
                    rows.forEach((cells, i) => {
                        if (r0 + i >= students.length) { skipped++; return; }
                        cells.forEach((val, k) => this.setGradeCell(r0 + i, c0 + k, val, students));
                    });
                    this.setGradesDirty(true);
                    this.renderGradesTable();
                    this.showToast(`Ditempel: ${rows.length - skipped} baris x ${maxW} kolom.` + (skipped ? ` ${skipped} baris lebih diabaikan (melebihi jumlah siswa).` : ''), skipped > 0);
                });
            },
            ensureGradeCols(n) {
                while (this.state.gradesCols.length < n) {
                    const k = this.state.gradesCols.length + 1;
                    let id = 'c' + k, i = k;
                    while (this.state.gradesCols.some(c => c.id === id)) id = 'c' + (++i);
                    this.state.gradesCols.push({ id, title: 'Nilai ' + k });
                }
            },
            setGradeCell(r, c, raw, students) {
                const u = students[r], col = this.state.gradesCols[c];
                if (!u || !col) return;
                const v = String(raw == null ? '' : raw).trim();
                if (!this.state.gradesScores[u.nisn]) this.state.gradesScores[u.nisn] = {};
                if (v === '') delete this.state.gradesScores[u.nisn][col.id];
                else { const n = this.gradeNum(v); this.state.gradesScores[u.nisn][col.id] = n !== null ? n : v; }
                const avgEl = document.getElementById('grades-avg-' + r);
                if (avgEl) avgEl.innerText = this.fmtGrade(this.gradeAvg(u.nisn));
            },
            // ---------- Unggah file Excel/CSV ----------
            triggerGradesUpload() {
                if (!this.state.gradesLoaded) { this.showToast('Tabel belum selesai dimuat.', true); return; }
                if (typeof XLSX === 'undefined') { this.showToast('Pustaka Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman.', true); return; }
                const inp = document.getElementById('grades-file-input');
                inp.value = '';
                inp.click();
            },
            handleGradesFile(ev) {
                const f = ev.target.files && ev.target.files[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = e => {
                    try {
                        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
                        const ws = wb.Sheets[wb.SheetNames[0]];
                        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
                        this.planGradesImport(rows, f.name);
                    } catch (err) {
                        console.error(err);
                        this.showToast('File tidak bisa dibaca. Gunakan format .xlsx, .xls, atau .csv.', true);
                    }
                };
                reader.onerror = () => this.showToast('Gagal membaca file.', true);
                reader.readAsArrayBuffer(f);
            },
            planGradesImport(rows, fileName) {
                const normH = v => String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
                const NISN_H = ['nisn', 'nis'], NAMA_H = ['nama', 'nama siswa', 'name'];
                const IGNORE_H = ['no', 'no.', 'nomor', 'kelas', 'rata-rata', 'rata rata', 'rerata', 'average', 'mean', 'jumlah', 'nilai akhir'];
                let hr = -1;
                for (let i = 0; i < Math.min(rows.length, 15); i++) {
                    if ((rows[i] || []).some(c => NISN_H.includes(normH(c)) || NAMA_H.includes(normH(c)))) { hr = i; break; }
                }
                if (hr < 0) { this.showToast('Baris judul tidak ditemukan. Pastikan ada kolom bernama "NISN" atau "Nama".', true); return; }
                const head = rows[hr];
                const iNisn = head.findIndex(c => NISN_H.includes(normH(c)));
                const iNama = head.findIndex(c => NAMA_H.includes(normH(c)));
                const gradeCols = [];
                head.forEach((c, i) => {
                    const t = String(c == null ? '' : c).trim();
                    if (!t || i === iNisn || i === iNama || IGNORE_H.includes(normH(t))) return;
                    gradeCols.push({ idx: i, title: t });
                });
                if (!gradeCols.length) { this.showToast('Tidak ada kolom nilai. Tambahkan kolom selain NISN/Nama, misalnya "Tugas 1".', true); return; }

                const students = this.gradesStudents(this.state.gradesKelas);
                const nNisn = v => String(v == null ? '' : v).trim().replace(/\D/g, '').replace(/^0+/, '');
                const nNama = v => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
                const byNisn = {}, byName = {};
                students.forEach((u, i) => {
                    const k = nNisn(u.nisn); if (k) byNisn[k] = i;
                    const m = nNama(u.nama); byName[m] = (m in byName) ? -1 : i;   // -1 = nama kembar, tidak dipakai
                });

                const updates = [], unmatched = [];
                let matched = 0;
                const seen = new Set();
                for (let r = hr + 1; r < rows.length; r++) {
                    const row = rows[r] || [];
                    const kn = iNisn >= 0 ? nNisn(row[iNisn]) : '', nm = iNama >= 0 ? nNama(row[iNama]) : '';
                    if (!kn && !nm) continue;
                    let si;
                    if (kn && kn in byNisn) si = byNisn[kn];
                    else if (nm && nm in byName && byName[nm] >= 0) si = byName[nm];
                    if (si === undefined) { unmatched.push(String(row[iNama >= 0 ? iNama : iNisn]).trim()); continue; }
                    if (seen.has(si)) continue;
                    seen.add(si); matched++;
                    gradeCols.forEach(gc => {
                        const v = row[gc.idx];
                        if (v === '' || v === null || v === undefined || String(v).trim() === '') return;
                        updates.push({ si, title: gc.title, val: v });
                    });
                }
                if (!matched) { this.showToast('Tidak ada baris yang cocok dengan siswa kelas ' + this.state.gradesKelas + ' (dicocokkan lewat NISN atau Nama).', true); return; }

                const existing = this.state.gradesCols.map(c => String(c.title || '').trim().toLowerCase());
                const newTitles = gradeCols.filter(gc => !existing.includes(gc.title.toLowerCase())).map(gc => gc.title);
                const msg = `File: ${fileName}\nKelas ${this.state.gradesKelas}: ${matched} dari ${students.length} siswa cocok, ${updates.length} nilai akan diisi.`
                    + `\nKolom: ${gradeCols.map(g => g.title).join(', ')}`
                    + (newTitles.length ? `\nKolom baru yang dibuat: ${newTitles.join(', ')}` : '')
                    + (unmatched.length ? `\n${unmatched.length} baris tidak ditemukan di kelas ini (mis. ${unmatched.slice(0, 3).join(', ')}) dan dilewati.` : '')
                    + `\nSel kosong di file tidak menghapus nilai yang sudah ada. Perubahan baru tersimpan setelah klik Simpan.`;
                this.showConfirm('Impor Nilai dari Excel', msg, () => {
                    const colIndexByTitle = {};
                    gradeCols.forEach(gc => {
                        const k = gc.title.toLowerCase();
                        if (k in colIndexByTitle) return;
                        let ci = this.state.gradesCols.findIndex(c => String(c.title || '').trim().toLowerCase() === k);
                        if (ci < 0) {
                            this.ensureGradeCols(this.state.gradesCols.length + 1);
                            ci = this.state.gradesCols.length - 1;
                            this.state.gradesCols[ci].title = gc.title;
                        }
                        colIndexByTitle[k] = ci;
                    });
                    updates.forEach(u => this.setGradeCell(u.si, colIndexByTitle[u.title.toLowerCase()], u.val, students));
                    this.setGradesDirty(true);
                    this.renderGradesTable();
                    this.showToast(`Impor selesai: ${matched} siswa. Klik Simpan untuk menyimpan.`);
                });
            },

            addGradeColumn() {
                if (!this.state.gradesLoaded) return;
                this.ensureGradeCols(this.state.gradesCols.length + 1);
                this.setGradesDirty(true);
                this.renderGradesTable();
            },
            removeGradeColumn(ci) {
                const col = this.state.gradesCols[ci];
                if (!col) return;
                this.showConfirm('Hapus Kolom Nilai', `Kolom "${col.title || 'tanpa judul'}" beserta semua nilai di dalamnya akan dihapus (efektif setelah Simpan). Lanjutkan?`, () => {
                    Object.keys(this.state.gradesScores).forEach(n => { delete this.state.gradesScores[n][col.id]; });
                    this.state.gradesCols.splice(ci, 1);
                    this.setGradesDirty(true);
                    this.renderGradesTable();
                });
            },
            saveGrades() {
                if (!this.state.gradesLoaded) { this.showToast('Tabel belum selesai dimuat.', true); return; }
                const kelas = this.state.gradesKelas;
                const valid = new Set(this.gradesStudents(kelas).map(u => u.nisn));
                const scores = {};
                Object.keys(this.state.gradesScores).forEach(n => {
                    if (!valid.has(n)) return;
                    const row = {};
                    Object.keys(this.state.gradesScores[n]).forEach(cid => { if (this.state.gradesCols.some(c => c.id === cid)) row[cid] = this.state.gradesScores[n][cid]; });
                    if (Object.keys(row).length) scores[n] = row;
                });
                const payload = { kelas, columns: this.state.gradesCols.map(c => ({ id: c.id, title: (c.title || '').trim() })), scores, updatedAt: new Date().toISOString() };
                this.mulaiLoading('Menyimpan nilai...');
                database.ref('manualGrades/' + this.gradesKey(kelas)).set(payload).then(() => {
                    this.akhiriLoading();
                    this.setGradesDirty(false);
                    this.showToast('Nilai kelas ' + kelas + ' tersimpan.');
                }).catch(err => {
                    this.akhiriLoading();
                    console.error(err);
                    this.showToast('Gagal menyimpan. Pastikan Rules Firebase untuk manualGrades sudah ditambahkan.', true);
                });
            },
            exportGradesToExcel() {
                if (!this.state.gradesLoaded) return;
                const students = this.gradesStudents(this.state.gradesKelas);
                const data = students.map((u, i) => {
                    const row = { 'No': i + 1, 'NISN': u.nisn, 'Nama': u.nama };
                    this.state.gradesCols.forEach((c, ci) => { const v = (this.state.gradesScores[u.nisn] || {})[c.id]; row[(c.title || ('Nilai ' + (ci + 1)))] = v === undefined ? '' : v; });
                    const avg = this.gradeAvg(u.nisn);
                    row['Rata-rata'] = avg === null ? '' : Math.round(avg * 100) / 100;
                    return row;
                });
                const ws = XLSX.utils.json_to_sheet(data);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai');
                XLSX.writeFile(wb, `Rekap_Nilai_${String(this.state.gradesKelas).replace(/[\\/:*?"<>|]/g, '-')}.xlsx`);
            },
            closeGradesModal() {
                const close = () => { this.state.gradesDirty = false; document.getElementById('modal-grades').classList.add('hidden'); };
                if (this.state.gradesDirty) this.showConfirm('Perubahan Belum Disimpan', 'Ada nilai yang belum disimpan dan akan hilang jika ditutup. Tutup tanpa menyimpan?', close);
                else close();
            },

            openReportsModal() {
                const select = document.getElementById('report-course-select');
                select.innerHTML = this.state.courses.map(c => `<option value="${c.id}">${c.title}</option>`).join('');

                if (this.state.courses.length > 0) {
                    this.renderReportTable();
                } else {
                    document.getElementById('report-table-body').innerHTML = '<tr><td colspan="6" class="text-center text-gray-400 py-4">Belum ada modul.</td></tr>';
                    document.getElementById('report-summary-line').innerText = '';
                }
                document.getElementById('modal-reports').classList.remove('hidden');
            },

            getReportRows(courseId) {
                const course = this.state.courses.find(c => c.id === courseId);
                if (!course) return [];

                // Siswa target: kalau modul dibatasi "Siswa Tertentu", cuma tampilkan siswa itu.
                let targetStudents = this.state.users;
                if (course.visibility && course.visibility.mode === 'selected') {
                    const nisns = course.visibility.studentNisns || [];
                    targetStudents = this.state.users.filter(u => nisns.includes(u.nisn));
                }

                return targetStudents.map(u => {
                    const sub = (course.submissions && course.submissions[u.nisn]) || {};
                    return {
                        nisn: u.nisn,
                        nama: u.nama,
                        kelas: u.kelas || '-',
                        rangkuman: sub.rangkuman || null,
                        tugas: sub.tugas || null,
                        selesai: (course.completedBy || []).includes(u.nisn)
                    };
                });
            },

            renderReportTable() {
                const courseId = parseInt(document.getElementById('report-course-select').value);
                const rows = this.getReportRows(courseId);
                const tbody = document.getElementById('report-table-body');

                if (rows.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-gray-400 py-4">Belum ada siswa target untuk modul ini.</td></tr>';
                    document.getElementById('report-summary-line').innerText = '';
                    return;
                }

                const doneCount = rows.filter(r => r.selesai).length;
                document.getElementById('report-summary-line').innerText = `${doneCount} dari ${rows.length} siswa telah menyelesaikan modul ini.`;

                tbody.innerHTML = rows.map(r => `
                    <tr>
                        <td class="px-3 py-2 font-medium text-gray-800">${r.nama}</td>
                        <td class="px-3 py-2 text-gray-500">${r.kelas}</td>
                        <td class="px-3 py-2 text-center">${r.rangkuman ? `<span class="inline-flex items-center gap-1.5"><a href="${r.rangkuman.fileUrl}" target="_blank" rel="noopener" class="text-brand-blue underline"><i class="fa-solid fa-check text-brand-green mr-1"></i>Lihat</a><button onclick="app.confirmDeleteSubmission(${courseId}, '${r.nisn}', 'rangkuman')" class="text-red-400 hover:text-red-600" title="Hapus file rangkuman"><i class="fa-solid fa-trash text-xs"></i></button></span>` : '<span class="text-gray-300">-</span>'}</td>
                        <td class="px-3 py-2 text-center">${r.tugas ? `<span class="inline-flex items-center gap-1.5"><a href="${r.tugas.fileUrl}" target="_blank" rel="noopener" class="text-brand-blue underline"><i class="fa-solid fa-check text-brand-green mr-1"></i>Lihat</a><button onclick="app.confirmDeleteSubmission(${courseId}, '${r.nisn}', 'tugas')" class="text-red-400 hover:text-red-600" title="Hapus file tugas"><i class="fa-solid fa-trash text-xs"></i></button></span>` : '<span class="text-gray-300">-</span>'}</td>
                        <td class="px-3 py-2 text-center">${r.selesai ? '<span class="bg-green-100 text-brand-green text-xs font-bold px-2 py-1 rounded">Tuntas</span>' : '<span class="bg-gray-100 text-gray-500 text-xs font-bold px-2 py-1 rounded">Belum</span>'}</td>
                    </tr>
                `).join('');
            },

            confirmDeleteSubmission(courseId, nisn, type) {
                const label = type === 'rangkuman' ? 'rangkuman' : 'tugas';
                this.showConfirm(
                    "Hapus File",
                    `Hapus file ${label} siswa ini? File di Google Drive akan dipindah ke Trash (bisa dipulihkan 30 hari), dan tautannya akan hilang dari tabel ini. Nilai/status tuntas modul TIDAK ikut terhapus.`,
                    async () => {
                        const courseIndex = this.state.courses.findIndex(c => c.id === courseId);
                        if (courseIndex === -1) return;
                        const submission = this.state.courses[courseIndex].submissions &&
                            this.state.courses[courseIndex].submissions[nisn] &&
                            this.state.courses[courseIndex].submissions[nisn][type];
                        if (!submission) return;

                        const fileId = this.getSubmissionFileId(submission);
                        if (fileId) await this.deleteFilesFromDrive([fileId]);

                        delete this.state.courses[courseIndex].submissions[nisn][type];
                        this.saveCoursesToStorage();
                        this.renderReportTable();
                        this.showToast('File dihapus dari Drive & tabel.');
                    }
                );
            },

            exportReportToExcel() {
                const courseId = parseInt(document.getElementById('report-course-select').value);
                const course = this.state.courses.find(c => c.id === courseId);
                if (!course) return;

                const rows = this.getReportRows(courseId);
                if (rows.length === 0) {
                    this.showToast('Tidak ada data untuk diekspor.', true);
                    return;
                }

                const dataForExcel = rows.map(r => ({
                    'Nama': r.nama,
                    'Kelas': r.kelas,
                    'Rangkuman': r.rangkuman ? 'Sudah' : 'Belum',
                    'Link Rangkuman': r.rangkuman ? r.rangkuman.fileUrl : '',
                    'Tugas': r.tugas ? 'Sudah' : 'Belum',
                    'Link Tugas': r.tugas ? r.tugas.fileUrl : '',
                    'Status': r.selesai ? 'Tuntas' : 'Belum Tuntas'
                }));

                const ws = XLSX.utils.json_to_sheet(dataForExcel);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Rekap Tugas');
                const safeTitle = course.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 40);
                XLSX.writeFile(wb, `Rekap_Tugas_${safeTitle}.xlsx`);
            },

            openGradeArchiveModal() {
                this.renderGradeArchive();
                document.getElementById('modal-grade-archive').classList.remove('hidden');
            },

            renderGradeArchive() {
                const container = document.getElementById('grade-archive-list');
                if (this.state.gradeArchive.length === 0) {
                    container.innerHTML = '<p class="text-xs text-gray-400 text-center py-6">Belum ada modul yang dihapus.</p>';
                    return;
                }

                container.innerHTML = this.state.gradeArchive.map(entry => {
                    const completedCount = (entry.completedBy || []).length;
                    const dateStr = new Date(entry.deletedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
                    return `
                        <div class="border border-gray-200 rounded-lg p-4">
                            <div class="flex justify-between items-start gap-2">
                                <div>
                                    <h4 class="font-bold text-gray-800">${entry.courseTitle}</h4>
                                    <p class="text-xs text-gray-500">${entry.category || '-'} &middot; Dihapus ${dateStr}</p>
                                </div>
                                <button onclick="app.exportArchiveEntry('${entry.id}')" class="text-xs font-bold text-brand-green hover:underline flex-shrink-0 whitespace-nowrap"><i class="fa-solid fa-file-excel mr-1"></i> Excel</button>
                            </div>
                            <p class="text-xs text-gray-600 mt-2">${completedCount} siswa tuntas</p>
                        </div>
                    `;
                }).join('');
            },

            exportArchiveEntry(entryId) {
                const entry = this.state.gradeArchive.find(e => e.id === entryId);
                if (!entry) return;

                const nisnSet = new Set([...(entry.completedBy || [])]);
                const dataForExcel = Array.from(nisnSet).map(nisn => {
                    const user = this.state.users.find(u => u.nisn === nisn);
                    return {
                        'NISN': nisn,
                        'Nama': user ? user.nama : '(Siswa tidak ditemukan/sudah dihapus)',
                        'Status': (entry.completedBy || []).includes(nisn) ? 'Tuntas' : 'Belum Tuntas'
                    };
                });

                if (dataForExcel.length === 0) {
                    this.showToast('Tidak ada data nilai untuk diekspor.', true);
                    return;
                }

                const ws = XLSX.utils.json_to_sheet(dataForExcel);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Arsip Nilai');
                const safeTitle = entry.courseTitle.replace(/[\\/:*?"<>|]/g, '-').slice(0, 40);
                XLSX.writeFile(wb, `Arsip_${safeTitle}.xlsx`);
            }
});
