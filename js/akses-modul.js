// MathEdu Fase 3 — akses-modul
Object.assign(app, {
openNisnLookup() {
                if (!ENABLE_NISN_LOOKUP) return;
                document.getElementById('nisn-name').value = '';
                document.getElementById('nisn-result').innerHTML = '';
                const m = document.getElementById('nisn-modal'); m.classList.remove('hidden'); m.classList.add('flex');
                setTimeout(() => document.getElementById('nisn-name').focus(), 100);
            },
            closeNisnLookup() {
                const m = document.getElementById('nisn-modal'); m.classList.add('hidden'); m.classList.remove('flex');
            },
            useNisn(nisn) {
                document.getElementById('login-nisn').value = nisn;
                this.closeNisnLookup();
                const pw = document.getElementById('login-password'); if (pw) pw.focus();
            },
            searchNisn() {
                if (!ENABLE_NISN_LOOKUP) return;
                const out = document.getElementById('nisn-result');
                const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
                const norm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
                const now = Date.now();
                this.state.nisnTries = (this.state.nisnTries || []).filter(t => now - t < 120000);
                if (this.state.nisnTries.length >= 5) { out.innerHTML = '<p class="text-red-600">Terlalu banyak percobaan. Tunggu 2 menit lalu coba lagi, atau tanya Guru.</p>'; return; }
                const q = norm(document.getElementById('nisn-name').value);
                if (q.length < 5 || q.indexOf(' ') === -1) { out.innerHTML = '<p class="text-red-600">Ketik nama lengkap (minimal dua kata).</p>'; return; }
                this.state.nisnTries.push(now);
                const found = (this.state.users || []).filter(u => u && norm(u.nama) === q);
                if (!found.length) { out.innerHTML = '<p class="text-red-600">Nama tidak ditemukan. Periksa penulisan atau tanyakan ke Guru.</p>'; return; }
                out.innerHTML = found.map(u => `<div class="border border-green-200 bg-green-50 rounded-lg p-3 mb-2">
                    <p class="font-bold text-gray-800">${esc(u.nama)}</p>
                    <p class="text-xs text-gray-500">Kelas ${esc(u.kelas)}</p>
                    <p class="mt-1">NISN: <b class="font-mono text-lg text-brand-blue">${esc(u.nisn)}</b></p>
                    <button type="button" onclick="app.useNisn('${esc(u.nisn)}')" class="mt-2 text-xs bg-brand-green text-white font-bold px-3 py-1 rounded">Pakai NISN ini untuk login</button>
                </div>`).join('');
            },

            // Tulis satu field progres saja (bukan seluruh daftar modul) agar progres siswa lain tidak tertimpa.
            async saveCourseField(course, field, key, value) {
                const idx = this.state.courses.findIndex(c => c.id === course.id);
                try {
                    if (idx < 0) throw new Error('index');
                    const chk = await database.ref('courses/' + idx + '/id').once('value');
                    if (chk.val() !== course.id) throw new Error('mismatch');
                    await database.ref('courses/' + idx + '/' + field + '/' + key).set(value);
                } catch (e) {
                    this.saveCoursesToStorage();   // cadangan: perilaku lama
                }
            },

            // Waktu server Firebase (kebal terhadap jam HP siswa yang diubah-ubah).
            nowMs() { return Date.now() + (this.state.serverOffset || 0); },
            // ===== TENGGAT (tanggal + jam, WIB) =====
            // Format baru "YYYY-MM-DDTHH:mm". Data lama hanya "YYYY-MM-DD" = berlaku sampai 23.59 (tutup 00.00 hari berikutnya).
            dlMs(str) {
                if (!str) return null;
                return str.length <= 10
                    ? new Date(str + 'T00:00:00+07:00').getTime() + 86400000
                    : new Date(str.slice(0, 16) + ':00+07:00').getTime();
            },
            dlHasTime(str) { return !!str && str.length > 10; },
            dlDateOnly(str) { return str ? str.slice(0, 10) : ''; },
            dlInput(str) { return !str ? '' : (str.length <= 10 ? str + 'T23:59' : str.slice(0, 16)); },
            fmtDl(str, withYear, longMonth) {
                if (!str) return '';
                const d = new Date(this.dlDateOnly(str) + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: longMonth ? 'long' : 'short', ...(withYear ? { year: 'numeric' } : {}) });
                const t = str.length > 10 ? str.slice(11, 16).replace(':', '.') : '23.59';
                return d + ', ' + t + ' WIB';
            },
            // Tenggat efektif: tenggat khusus kelas jika ada, jika tidak tenggat umum modul.
            effectiveDeadline(course, kelas) {
                const cd = (course.classDeadlines || []).find(x => x.kelas === kelas && x.date);
                return cd ? cd.date : (course.deadline || null);
            },
            myDeadline(course) {
                const cu = this.state.currentUser;
                if (this.state.role === 'student' && cu) {
                    const u = this.state.users.find(x => x.nisn === cu.nisn) || cu;
                    return this.effectiveDeadline(course, u.kelas);
                }
                return course.deadline || null;
            },
            // Waktu mulai ("YYYY-MM-DDTHH:mm", dibaca sebagai WIB). Kelas bisa punya waktu mulai sendiri.
            startMs(str) { return str ? new Date(str + ':00+07:00').getTime() : null; },
            effectiveStart(course, kelas) {
                const cd = (course.classDeadlines || []).find(x => x.kelas === kelas && x.start);
                return cd ? cd.start : (course.startAt || null);
            },
            myStart(course) {
                const cu = this.state.currentUser;
                if (this.state.role !== 'student' || !cu) return null;
                const u = this.state.users.find(x => x.nisn === cu.nisn) || cu;
                return this.effectiveStart(course, u.kelas);
            },
            isNotStarted(course) {
                const st = this.myStart(course);
                return !!st && this.nowMs() < this.startMs(st);
            },
            fmtStart(str) {
                return new Date(str + ':00+07:00').toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
            },
            targetClasses(c) {
                const sel = c.visibility && c.visibility.mode === 'selected';
                const list = this.state.users.filter(u => !sel || (c.visibility.studentNisns || []).includes(u.nisn));
                return [...new Set(list.map(u => (u.kelas || '').trim()).filter(Boolean))];
            },
            isAutoLocked(c) {
                if (!c || !c.autoLock) return false;
                const passed = d => !!d && this.nowMs() >= this.dlMs(d);   // tepat pada jam tenggat (data lama: 00.00 WIB hari berikutnya)
                if (this.state.role === 'student' && this.state.currentUser) return passed(this.myDeadline(c));
                // Guru: terkunci otomatis hanya jika semua kelas sasaran sudah melewati tenggatnya.
                const kelas = this.targetClasses(c);
                if (!kelas.length) return passed(c.deadline);
                return kelas.every(k => passed(this.effectiveDeadline(c, k)));
            },
            isCourseLocked(c) { return !!(c && (c.locked || this.isAutoLocked(c))); },
            // Siswa yang sudah tuntas boleh meninjau modul terkunci jika guru mengizinkan.
            canReviewLocked(c) {
                const u = this.state.currentUser;
                return !!(c && c.reviewWhenLocked && this.state.role === 'student' && u && (c.completedBy || []).includes(u.nisn));
            },
            // True jika modul tidak boleh dilihat/dibuka oleh pengguna saat ini (admin selalu boleh).
            isLockedForCurrentUser(c) {
                return this.isCourseLocked(c) && this.state.role !== 'admin' && !this.canReviewLocked(c);
            },

            async setCourseProp(course, prop, value) {
                const idx = this.state.courses.findIndex(c => c.id === course.id);
                try {
                    if (idx < 0) throw new Error('index');
                    const chk = await database.ref('courses/' + idx + '/id').once('value');
                    if (chk.val() !== course.id) throw new Error('mismatch');
                    await database.ref('courses/' + idx + '/' + prop).set(value);
                } catch (e) {
                    this.saveCoursesToStorage();   // cadangan: perilaku lama
                }
            },
            toggleLock(id) {
                const course = this.state.courses.find(c => c.id === id);
                if (!course) return;
                if (this.isAutoLocked(course)) {
                    this.showToast('Modul terkunci otomatis karena deadline lewat. Ubah tanggal deadline (atau matikan kunci otomatis) lewat Edit.', true);
                    this.openEditModal(id);
                    return;
                }
                const unlocking = !!course.locked;
                const target = (course.visibility && course.visibility.mode === 'selected')
                    ? (course.visibility.studentNisns || []).length + ' siswa terpilih' : 'SEMUA siswa';
                const apply = () => {
                    course.locked = !unlocking;
                    this.setCourseProp(course, 'locked', !unlocking);
                    this.renderCourses();
                    this.showToast(unlocking ? 'Modul dibuka kuncinya.' : 'Modul dikunci dan disembunyikan dari siswa.');
                };
                if (unlocking) {
                    this.showConfirm('Buka Kunci Modul', `Modul akan langsung muncul untuk ${target}. Jika ingin mengganti siswa/kelas, klik Batal lalu Edit modul ini dulu (biarkan tetap terkunci sampai siap).`, apply);
                } else {
                    this.showConfirm('Kunci Modul', 'Modul akan disembunyikan dari dashboard semua siswa. Siswa yang sedang membuka modul tidak terputus. Data, nilai, dan file tidak dihapus.', apply);
                }
            },

            goHome() {
                document.getElementById('view-learning').classList.add('hidden');
                document.getElementById('view-quiz-attempt').classList.add('hidden');
                document.getElementById('view-dashboard').classList.remove('hidden');
                document.getElementById('learn-video').src = ''; 
                this.ivDestroy();
                this.renderCourses();
                this.renderQuizzes();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },

            goHomeQuiz() {
                this.goHome();
            }
});
