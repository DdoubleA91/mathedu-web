// MathEdu Fase 3 — navigasi
// ===================== TAMPILAN BARU: menu samping + halaman =====================
        // Bagian ini hanya mengatur tata letak. Semua logika belajar, video, unggah, kuis, kunci, dan jadwal
        // tetap memakai fungsi yang sama dengan versi sebelumnya.
        Object.assign(app, {
            toggleSidebar(open) {
                const sb = document.getElementById('sidebar'), ov = document.getElementById('sidebar-overlay');
                if (!sb || !ov) return;
                const show = open === undefined ? sb.classList.contains('-translate-x-full') : !!open;
                sb.classList.toggle('-translate-x-full', !show);
                ov.classList.toggle('hidden', !show);
            },

            // Pindah halaman di dalam kerangka. silent = jangan keluar dari tampilan belajar/kuis.
            goPage(page, silent) {
                const pages = ['home', 'modul', 'kuis', 'pengumuman', 'jadwal', 'presensi', 'jurnal', 'siswa', 'rekap', 'nilai', 'editor-modul', 'linimasa'];
                const teacherPages = ['siswa', 'rekap', 'nilai', 'jurnal', 'editor-modul'];
                if (teacherPages.includes(page) && this.state.role !== 'admin') page = 'home';
                if (this.state.page === 'nilai' && page !== 'nilai' && this.state.gradesDirty && this.state.role === 'admin') {
                    this.showConfirm('Perubahan Belum Disimpan', 'Ada nilai yang belum disimpan. Pindah halaman tanpa menyimpan?', () => {
                        this.setGradesDirty(false);
                        this.goPage(page, silent);
                    });
                    return false;
                }
                const previousPage = this.state.page;
                if (page === 'nilai' && previousPage !== 'nilai' && !this.prepareGradesPage()) return false;
                if (!pages.includes(page)) page = 'home';
                this.state.page = page;
                if (!silent) {
                    document.getElementById('view-learning').classList.add('hidden');
                    document.getElementById('view-quiz-attempt').classList.add('hidden');
                    document.getElementById('view-dashboard').classList.remove('hidden');
                    document.getElementById('learn-video').src = '';
                    this.ivDestroy();
                }
                pages.forEach(p => document.getElementById('page-' + p).classList.toggle('hidden', p !== page));
                const list = page === 'modul' || page === 'kuis';
                document.getElementById('list-toolbar').classList.toggle('hidden', !list);
                if (list) {
                    this.switchDashboardTab(page === 'kuis' ? 'kuis' : 'modul');
                    this.renderCourses();
                    this.renderQuizzes();
                }
                if (page === 'kuis') this.muatUjian(false);
                if (page === 'home') this.renderHome();
                if (page === 'pengumuman') this.renderAllAnnouncements();
                if (page === 'siswa') this.prepareStudentsPage();
                if (page === 'rekap') this.prepareReportsPage();
                if (page === 'jurnal') this.renderJurnal();
                if (page === 'linimasa') this.renderLinimasa();
                document.getElementById('lms-main').classList.toggle('lms-wide', teacherPages.includes(page));
                this.renderSidebar();
                this.toggleSidebar(false);
                window.scrollTo({ top: 0, behavior: 'auto' });
                return true;
            },

            renderSidebar() {
                const nav = document.getElementById('sidebar-nav'); if (!nav) return;
                const role = this.state.role, cur = this.state.page || 'home';
                const home = { page: 'home', icon: 'house', label: 'Beranda' };
                const modul = { page: 'modul', icon: 'book-open', label: 'Modul' };
                const kuis = { page: 'kuis', icon: 'clipboard-question', label: 'Ujian' };
                const pengumuman = { page: 'pengumuman', icon: 'bullhorn', label: 'Pengumuman' };
                const jadwal = { page: 'jadwal', icon: 'calendar-days', label: 'Jadwal' };
                const presensi = { page: 'presensi', icon: 'square-check', label: 'Presensi' };
                const kehadiran = { page: 'presensi', icon: 'square-check', label: 'Kehadiran' };
                const jurnal = { page: 'jurnal', icon: 'book-bookmark', label: 'Jurnal Mengajar' };
                const linimasa = { page: 'linimasa', icon: 'timeline', label: 'Linimasa Semester' };
                const siswa = { page: 'siswa', icon: 'users', label: 'Kelola Siswa' };
                const rekap = { page: 'rekap', icon: 'chart-column', label: 'Rekap Tugas' };
                const nilai = { page: 'nilai', icon: 'table-list', label: 'Buku Nilai' };
                let groups;
                if (role === 'admin') {
                    groups = [['Pembelajaran', [home, modul, kuis, linimasa]], ['Akademik', [jadwal, presensi, jurnal, nilai]], ['Administrasi', [siswa, rekap, pengumuman]]];
                } else if (role === 'student') {
                    groups = [['Pembelajaran', [home, modul, kuis]], ['Kelasku', [jadwal, kehadiran, pengumuman]]];
                } else {
                    groups = [['', [home, modul, kuis]]];
                }
                const btn = it => {
                    const active = it.page && it.page === cur;
                    const cls = active ? 'bg-white text-brand-blue shadow-sm' : 'text-blue-100 hover:bg-white/10 hover:text-white';
                    const click = it.action ? it.action + '; app.toggleSidebar(false)' : `app.goPage('${it.page}')`;
                    return `<button onclick="${click}" ${active ? 'aria-current="page"' : ''} class="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition ${cls}">
                        <i class="fa-solid fa-${it.icon} w-5 text-center ${active ? 'text-brand-orange' : ''}"></i><span class="flex-1 text-left">${it.label}</span>
                        ${it.soon ? '<span class="text-[9px] font-bold uppercase bg-white/15 text-blue-100 px-1.5 py-0.5 rounded">Segera</span>' : ''}
                    </button>`;
                };
                nav.innerHTML = groups.map(([title, items], gi) => `<div class="${gi ? 'pt-3' : ''}">
                    ${title ? `<p class="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-blue-300/80">${title}</p>` : ''}
                    <div class="space-y-0.5">${items.map(btn).join('')}</div></div>`).join('');
                const mi = document.getElementById('mobile-initial');
                if (mi) {
                    const u = this.state.currentUser;
                    mi.innerText = u ? (role === 'admin' ? (u.initial || 'A') : String(u.nama || '?').charAt(0).toUpperCase()) : '?';
                }
            },

            renderAnnSlot() {
                const role = this.state.role, key = role === 'admin' ? 'admin' : role === 'student' ? 'student' : 'guest';
                const slot = document.getElementById('ann-slot-' + key), sec = document.getElementById('announcements-section');
                if (slot && sec && sec.parentNode !== slot) slot.appendChild(sec);
                const has = (this.state.announcements || []).length > 0;
                ['home-ann-empty', 'home-ann-empty-admin'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.toggle('hidden', has); });
            },

            renderHome() {
                const role = this.state.role;
                const key = role === 'admin' ? 'admin' : role === 'student' ? 'student' : 'guest';
                ['guest', 'student', 'admin'].forEach(r => document.getElementById('home-' + r).classList.toggle('hidden', r !== key));
                this.renderAnnSlot();
                if (key === 'student' && this.state.currentUser) this.renderHomeStudent();
                else if (key === 'admin') this.renderHomeAdmin();
            },

            homeRow(icon, iconCls, title, meta, badge, button) {
                return `<div class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50/60">
                    <div class="w-10 h-10 flex-shrink-0 rounded-lg ${iconCls} flex items-center justify-center"><i class="fa-solid fa-${icon}"></i></div>
                    <div class="min-w-0 flex-1">
                        <p class="font-bold text-sm text-gray-800 truncate">${title}</p>
                        <p class="text-xs text-gray-500 truncate">${meta}</p>
                    </div>
                    ${badge || ''}${button || ''}
                </div>`;
            },
            homeEmpty(text) {
                return `<div class="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center text-sm text-gray-400">${text}</div>`;
            },

            renderHomeStudent() {
                const cu = this.state.currentUser, nisn = cu.nisn;
                const me = this.state.users.find(u => u.nisn === nisn) || cu;
                const esc = t => this.escapeHtml(t);
                const first = String(me.nama || '').trim().split(/\s+/)[0] || 'Siswa';
                document.getElementById('home-name').innerText = first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
                const today = new Date(this.nowMs()).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
                document.getElementById('home-sub').innerText = today + (me.kelas ? ' · Kelas ' + me.kelas : '');

                // Status semua modul siswa: yang belum selesai di atas (tenggat terdekat dulu), yang tuntas di bawah.
                // Tidak ada tombol di sini; pengerjaan dilakukan lewat menu Modul ("Lihat semua").
                const mine = this.state.courses.filter(c => !this.isLockedForCurrentUser(c)
                    && !(c.visibility && c.visibility.mode === 'selected' && !(c.visibility.studentNisns || []).includes(nisn)));
                const isDone = c => (c.completedBy || []).includes(nisn);
                const dl = c => this.dlMs(this.myDeadline(c)) || 8.64e15;
                const pending = mine.filter(c => !isDone(c)).sort((a, b) => dl(a) - dl(b));
                const ordered = [...pending, ...mine.filter(isDone)];
                const todo = document.getElementById('home-todo');
                const statusIcon = (icon, bg, txt, label) => `<div class="flex flex-col items-center flex-shrink-0 w-16 text-center leading-tight">
                    <div class="w-8 h-8 rounded-full ${bg} flex items-center justify-center"><i class="fa-solid fa-${icon}"></i></div>
                    <span class="text-[10px] font-bold mt-0.5 ${txt}">${label}</span></div>`;
                if (!ordered.length) {
                    todo.innerHTML = this.homeEmpty('Belum ada modul untuk kelasmu.');
                } else {
                    todo.innerHTML = ordered.slice(0, 6).map(c => {
                        const done = isDone(c), d = this.myDeadline(c), notStarted = !done && this.isNotStarted(c);
                        const st = (!done && !notStarted && d) ? this.getDeadlineStatus(d) : null;
                        const dateTxt = d ? this.fmtDl(d, true) : '';
                        const meta = done ? esc(c.category || 'Modul') + ' · selesai'
                            : notStarted ? 'Dibuka ' + this.fmtStart(this.myStart(c))
                            : esc(c.category || 'Modul') + (d ? ' · tenggat ' + dateTxt : ' · tanpa tenggat');
                        const badge = st ? `<span class="hidden sm:inline-block text-[11px] font-bold px-2 py-1 rounded-full whitespace-nowrap ${st.cls}">${st.text}</span>` : '';
                        const state = done ? statusIcon('check', 'bg-green-100 text-green-600', 'text-green-600', 'Tuntas')
                            : notStarted ? statusIcon('hourglass-start', 'bg-gray-200 text-gray-500', 'text-gray-500', 'Belum dibuka')
                            : statusIcon('hourglass-half', 'bg-orange-100 text-orange-500', 'text-orange-500', 'Belum');
                        return this.homeRow('book-open', done ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600', esc(c.title), meta, badge, state);
                    }).join('') + (ordered.length > 6 ? `<p class="text-xs text-gray-400 text-center pt-1">+ ${ordered.length - 6} modul lainnya ada di menu Modul</p>` : '');
                }

                // Ujian online yang sedang dibuka dan belum dikerjakan.
                this.renderUjianHome();
                this.muatUjian(false);
                // widget linimasa
                this.lmRenderWidget('hs-linimasa');
            },

            renderHomeAdmin() {
                const cs = this.state.courses || [], qs = this.state.quizzes || [], us = this.state.users || [];
                const esc = t => this.escapeHtml(t);
                const locked = cs.filter(c => this.isCourseLocked(c)).length;
                const kelas = new Set(us.map(u => (u.kelas || '').trim()).filter(Boolean));
                const set = (id, v) => { const e = document.getElementById(id); if (e) e.innerText = v; };
                set('ha-modul', cs.length); set('ha-modul-sub', locked ? locked + ' terkunci' : 'semua terbuka');
                this.renderUjianHome(); this.muatUjian(false); set('ha-siswa', us.length); set('ha-siswa-sub', kelas.size + ' kelas');
                set('ha-ann', (this.state.announcements || []).length);
                set('home-admin-sub', new Date(this.nowMs()).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }));
                const box = document.getElementById('ha-modul-list');
                if (!cs.length) { box.innerHTML = this.homeEmpty('Belum ada modul. Klik "Tambah Modul" untuk memulai.'); }
                else {
                    box.innerHTML = cs.slice(-5).reverse().map(c => {
                        const n = this.getVideos(c).length;
                        const meta = esc(c.category || 'Modul') + ' · ' + n + ' video · ' + (c.completedBy || []).length + ' siswa tuntas';
                        const badge = this.isCourseLocked(c) ? '<span class="text-[11px] font-bold px-2 py-1 rounded-full bg-gray-200 text-gray-600 whitespace-nowrap"><i class="fa-solid fa-lock"></i> Terkunci</span>' : '';
                        const btn = `<button onclick="app.openEditModal(${c.id})" class="px-3 py-2 rounded-lg border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-100 transition">Edit</button>`;
                        return this.homeRow('book-open', 'bg-blue-100 text-brand-blue', esc(c.title), meta, badge, btn);
                    }).join('');
                }
                // widget linimasa
                this.lmRenderWidget('ha-linimasa');
                // kartu pengingat jurnal
                this.haPengingatJurnal();
            },

            async haPengingatJurnal() {
                const box = document.getElementById('ha-pengingat-jurnal');
                if (!box) return;
                const today = this.tglWIB ? this.tglWIB() : new Date().toISOString().slice(0,10);
                const p = this.periodNow(), tk = this.tahunKey(p.tahun);
                const esc = t => this.escapeHtml(t);
                // ambil jadwal hari ini
                const jadwalHariIni = (this.state.schedule || []).filter(s => s.hari === this.hariDariTgl(today));
                if (!jadwalHariIni.length) { box.innerHTML = ''; return; }
                // ambil jurnal hari ini
                let jurnalHariIni = {};
                try {
                    const snap = await database.ref('jurnal/'+tk).once('value');
                    const raw = snap.val() || {};
                    Object.values(raw).forEach(kn => {
                        if (!kn||typeof kn!=='object') return;
                        Object.values(kn).forEach(e => {
                            if (e && e.tgl === today) {
                                const key = (e.kelas||'') + '__' + (e.mapel||'');
                                jurnalHariIni[key] = true;
                            }
                        });
                    });
                } catch(err) { box.innerHTML = ''; return; }
                // cari jadwal yang belum ada jurnalnya
                const belum = jadwalHariIni.filter(s => {
                    const key = (s.kelas||'') + '__' + (s.mapel||'');
                    return !jurnalHariIni[key];
                });
                if (!belum.length) { box.innerHTML = ''; return; }
                const items = belum.map(s => `<span class="inline-flex items-center gap-1 bg-white border border-orange-200 text-orange-700 text-xs font-semibold px-2.5 py-1 rounded-full">
                    <i class="fa-solid fa-clock text-orange-400"></i>${esc(s.kelas)} · ${esc(s.mapel)}
                </span>`).join('');
                box.innerHTML = `<div class="bg-orange-50 border border-orange-200 rounded-2xl p-4 mb-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <div class="flex-shrink-0 w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                        <i class="fa-solid fa-book-bookmark text-orange-500 text-lg"></i>
                    </div>
                    <div class="flex-1 min-w-0">
                        <p class="font-bold text-orange-800 text-sm mb-1">Jurnal mengajar hari ini belum terisi</p>
                        <div class="flex flex-wrap gap-1.5">${items}</div>
                    </div>
                    <button onclick="app.goPage('jurnal')" class="flex-shrink-0 text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 px-3 py-2 rounded-lg transition whitespace-nowrap">
                        <i class="fa-solid fa-pen mr-1"></i>Isi Jurnal
                    </button>
                </div>`;
            },

            // ===== Tahap 2: daftar modul berbentuk garis waktu =====
            renderCourses() {
                const grid = document.getElementById('course-grid');
                const q = (document.getElementById('search-input').value || '').toLowerCase();
                const role = this.state.role, cu = this.state.currentUser;
                let list = this.state.courses.filter(c => {
                    if (!(c.title || '').toLowerCase().includes(q) && !(c.category || '').toLowerCase().includes(q)) return false;
                    if (this.isLockedForCurrentUser(c)) return false;   // modul terkunci disembunyikan dari siswa
                    if (role === 'student' && cu && c.visibility && c.visibility.mode === 'selected') {
                        return (c.visibility.studentNisns || []).includes(cu.nisn);
                    }
                    return true;
                });
                list = list.map(c => ({ c, n: this.state.courses.indexOf(c) + 1 })).reverse();   // modul terbaru di atas
                if (role === 'admin') list.sort((a, b) => (this.isCourseLocked(a.c) ? 1 : 0) - (this.isCourseLocked(b.c) ? 1 : 0));
                if (!list.length) {
                    grid.innerHTML = '<div class="text-center py-10 text-gray-500">Tidak ada materi yang ditemukan.</div>';
                } else {
                    grid.innerHTML = list.map((it, i) => this.courseRowHtml(it.c, it.n, i === list.length - 1)).join('');
                }
                this.updateStudentProgressBanner();
            },

            courseRowHtml(course, n, isLast) {
                const role = this.state.role, cu = this.state.currentUser;
                const esc = t => this.escapeHtml(t);
                const chip = (text, cls, icon) => `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${cls}">${icon ? `<i class="fa-solid fa-${icon}"></i>` : ''}${text}</span>`;
                const fd = d => this.fmtDl(d, true);
                const isStudent = role === 'student' && !!cu;
                const isAdmin = role === 'admin';
                const done = isStudent && (course.completedBy || []).includes(cu.nisn);
                const locked = this.isCourseLocked(course);
                const notStarted = this.isNotStarted(course);
                const info = this.stepInfo(course);

                // Tanggal / tenggat
                let dateLine = '', statusChip = '';
                const myDl = this.myDeadline(course);
                if (isAdmin) {
                    const per = (course.classDeadlines || []).filter(x => x.date);
                    dateLine = per.length ? 'Tenggat per kelas (' + per.length + ' kelas)' : (course.deadline ? 'Tenggat ' + fd(course.deadline) : 'Tanpa tenggat');
                    if (course.startAt || (course.classDeadlines || []).some(x => x.start)) statusChip += chip('Mulai terjadwal', 'bg-blue-50 text-blue-700', 'hourglass-start');
                } else if (notStarted) {
                    dateLine = 'Dibuka ' + this.fmtStart(this.myStart(course));
                } else if (myDl) {
                    dateLine = 'Tenggat ' + fd(myDl);
                    const st = !done ? this.getDeadlineStatus(myDl) : null;
                    if (st) statusChip += chip(st.text, st.cls, 'calendar-days');
                } else {
                    dateLine = 'Tanpa tenggat';
                }
                if (done) statusChip = chip('Selesai', 'bg-green-100 text-green-700', 'check') + statusChip;
                if (locked && isAdmin) statusChip += chip(course.locked ? 'Terkunci' : 'Terkunci otomatis', 'bg-gray-800 text-white', 'lock');
                if (locked && this.canReviewLocked(course)) statusChip += chip('Terkunci - hanya tinjau', 'bg-gray-800 text-white', 'lock');

                // Penanda kecil: kategori, jumlah video, wajib/peminatan
                const tags = chip(esc(course.category || 'Modul'), 'bg-blue-50 text-brand-blue')
                    + chip(info.k + ' video', 'bg-gray-100 text-gray-600', 'film')
                    + chip(course.type === 'Compulsory' ? 'Wajib' : 'Peminatan', course.type === 'Compulsory' ? 'bg-red-50 text-red-600' : 'bg-indigo-50 text-indigo-600');

                // Progres checkpoint (siswa)
                let progress = '';
                if (isStudent && !done && !notStarted) {
                    const step = Math.min(this.getProg(cu.nisn, course).step, info.total);
                    const pct = Math.round(((step - 1) / (info.total - 1)) * 100);
                    progress = `<div class="mt-3"><div class="flex justify-between text-[11px] text-gray-500 mb-1"><span>${step === 1 ? 'Belum dimulai' : 'Checkpoint ' + step + ' dari ' + info.total}</span><span>${pct}%</span></div>
                        <div class="w-full bg-gray-100 rounded-full h-1.5"><div class="bg-brand-green h-1.5 rounded-full" style="width:${pct}%"></div></div></div>`;
                }

                // Tombol aksi
                let actions;
                if (isAdmin) {
                    let learners = (course.completedBy || []).length;
                    if (course.visibility && course.visibility.mode === 'selected') learners = (course.completedBy || []).filter(x => (course.visibility.studentNisns || []).includes(x)).length;
                    const target = (course.visibility && course.visibility.mode === 'selected') ? ' · ' + (course.visibility.studentNisns || []).length + ' siswa terpilih' : '';
                    actions = `<div class="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
                        <span class="text-xs text-gray-500"><i class="fa-solid fa-user-graduate mr-1"></i>${learners} siswa selesai${target}</span>
                        <div class="flex gap-1.5">
                            <button onclick="app.openCourse(${course.id})" class="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-1.5 px-3 rounded-lg text-xs transition" title="Lihat"><i class="fa-solid fa-eye"></i></button>
                            <button onclick="app.toggleLock(${course.id})" class="${locked ? 'bg-yellow-100 hover:bg-yellow-200 text-yellow-700' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'} font-bold py-1.5 px-3 rounded-lg text-xs transition" title="${locked ? 'Buka kunci' : 'Kunci modul'}"><i class="fa-solid fa-${locked ? 'lock-open' : 'lock'}"></i></button>
                            <button onclick="app.copyCourse(${course.id})" class="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-1.5 px-3 rounded-lg text-xs transition" title="Salin modul"><i class="fa-solid fa-copy"></i></button>
                            <button onclick="app.openEditModal(${course.id})" class="bg-blue-100 hover:bg-blue-200 text-brand-blue font-bold py-1.5 px-3 rounded-lg text-xs transition" title="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button onclick="app.confirmDeleteCourse(${course.id})" class="bg-red-100 hover:bg-red-200 text-red-600 font-bold py-1.5 px-3 rounded-lg text-xs transition" title="Hapus"><i class="fa-solid fa-trash"></i></button>
                        </div></div>`;
                } else if (notStarted) {
                    actions = '<button disabled class="mt-3 bg-gray-200 text-gray-500 font-bold py-2 px-4 rounded-lg text-xs cursor-not-allowed"><i class="fa-solid fa-hourglass-start mr-1"></i> Belum dibuka</button>';
                } else {
                    actions = `<button onclick="app.openCourse(${course.id})" class="mt-3 bg-brand-orange hover:bg-orange-600 text-white font-bold py-2 px-4 rounded-lg text-xs transition shadow-sm"><i class="fa-solid fa-${done ? 'check-double' : 'play'} mr-1"></i> ${done ? 'Lihat Review' : 'Mulai / Lanjutkan'}</button>`;
                }

                const circ = done ? 'border-brand-green text-brand-green bg-green-50' : (locked || notStarted) ? 'border-gray-300 text-gray-400' : 'border-brand-blue text-brand-blue';
                return `<div class="flex gap-3 sm:gap-4">
                    <div class="flex flex-col items-center flex-shrink-0">
                        <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 ${circ} bg-white flex flex-col items-center justify-center leading-none">
                            <span class="text-[8px] sm:text-[9px] font-bold tracking-wider">MODUL</span><span class="text-lg sm:text-xl font-bold">${n}</span>
                        </div>
                        ${isLast ? '' : '<div class="flex-1 w-0.5 bg-gray-200 my-1"></div>'}
                    </div>
                    <div class="flex-1 min-w-0 pb-4">
                        <div class="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition ${locked ? 'opacity-70' : ''}">
                            <div class="flex items-start justify-between gap-2">
                                <h3 class="font-bold text-base sm:text-lg text-gray-900 leading-snug">${esc(course.title)}</h3>
                                <div class="flex flex-wrap gap-1 justify-end flex-shrink-0">${statusChip}</div>
                            </div>
                            <p class="text-xs text-gray-500 mt-1">${dateLine}</p>
                            <div class="flex flex-wrap gap-1.5 mt-2">${tags}</div>
                            ${progress}
                            ${actions}
                        </div>
                    </div>
                </div>`;
            },

            renderAllAnnouncements() {
                const box = document.getElementById('announcements-all'); if (!box) return;
                const list = this.state.announcements || [];
                const mb = document.getElementById('btn-manage-ann');
                if (mb) { mb.classList.toggle('hidden', this.state.role !== 'admin'); mb.classList.toggle('flex', this.state.role === 'admin'); }
                box.innerHTML = list.length ? list.map(a => `<div class="bg-white border border-gray-200 rounded-xl p-4 flex items-start gap-3 shadow-sm">
                        <i class="fa-solid fa-bullhorn text-yellow-500 mt-1"></i>
                        <div><div class="text-sm text-gray-800">${this.formatPengumuman(a.text)}</div>${this.htmlLampiran(a)}<p class="text-xs text-gray-400 mt-1">${this.formatAnnouncementDate(a.createdAt)}${a.editedAt ? ' &middot; diedit' : ''}</p></div>
                    </div>`).join('') : '<p class="text-sm text-gray-500">Belum ada pengumuman.</p>';
            }
        });

        // Hubungkan kerangka baru dengan fungsi lama (tanpa mengubah logikanya).
        ['renderCourses', 'renderQuizzes'].forEach(fn => {
            const orig = app[fn];
            app[fn] = function () {
                const r = orig.apply(this, arguments);
                if ((this.state.page || 'home') === 'home') this.renderHome();
                return r;
            };
        });
        (function () {
            const origAnn = app.renderPublicAnnouncements;
            app.renderPublicAnnouncements = function () {
                origAnn.apply(this, arguments);
                this.renderAnnSlot();
                if (this.state.page === 'pengumuman') this.renderAllAnnouncements();
                if ((this.state.page || 'home') === 'home') this.renderHome();
            };
            const origRole = app.setRole;
            app.setRole = function (role, userData) {
                origRole.call(this, role, userData);
                this.goPage('home', true);
            };
            const origOpen = app.openCourse;
            app.openCourse = function (id) {
                origOpen.apply(this, arguments);
                const c = this.state.courses.find(x => x.id === id), m = document.getElementById('learn-meta');
                if (c && m) { const i = this.stepInfo(c); m.innerText = i.k + ' video · ' + i.total + ' checkpoint' + (c.type === 'Compulsory' ? ' · Wajib' : ''); }
            };
            const origHome = app.goHome;
            app.goHome = function () {
                origHome.call(this);
                this.goPage(this.state.page || 'home', true);
            };
        })();

        
