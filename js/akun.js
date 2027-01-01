// MathEdu Fase 3 — akun
Object.assign(app, {
async hashPassword(password) {
                const enc = new TextEncoder().encode(password);
                const hashBuffer = await crypto.subtle.digest('SHA-256', enc);
                return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
            },

            // 🗑️ Menghapus satu atau beberapa file dari Google Drive lewat Apps Script.
            // File dipindah ke Trash (bisa dipulihkan 30 hari), bukan dihapus permanen langsung.
            // Dipakai saat guru menghapus submission/siswa/modul supaya file tidak menumpuk di Drive.
            async deleteFilesFromDrive(fileIds) {
                const validIds = (fileIds || []).filter(id => !!id);
                if (validIds.length === 0) return;
                if (!appsScriptUrl || appsScriptUrl.includes('GANTI_DENGAN_URL') || appsScriptUrl.includes('URL_WEB_APP_APPS_SCRIPT')) return;

                try {
                    await fetch(appsScriptUrl, {
                        method: 'POST',
                        body: JSON.stringify({ action: 'deleteFiles', fileIds: validIds })
                    });
                } catch (err) {
                    // Kalau gagal terhubung, jangan hentikan proses hapus data di LMS -
                    // filenya mungkin tertinggal di Drive, tapi record di LMS tetap perlu bersih.
                    console.log('Gagal menghapus file di Drive:', err);
                }
            },

            // Fallback untuk submission lama yang belum menyimpan fileId secara eksplisit -
            // ambil ID-nya dari URL Drive (format .../d/FILE_ID/... atau ?id=FILE_ID).
            extractDriveFileId(url) {
                if (!url) return null;
                const m1 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
                if (m1) return m1[1];
                const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
                if (m2) return m2[1];
                return null;
            },

            getSubmissionFileId(submission) {
                if (!submission) return null;
                return submission.fileId || this.extractDriveFileId(submission.fileUrl);
            },

            openLoginModal() {
                this.openLoginPopup('siswa');
            },

            openLoginPopup(tab) {
                document.getElementById('login-form').reset();
                const fg = document.getElementById('login-form-guru');
                const fa = document.getElementById('login-form-admin');
                if (fg) fg.reset();
                if (fa) fa.reset();
                document.getElementById('modal-login').classList.remove('hidden');
                this.switchLoginTab(tab || 'siswa');
            },

            switchLoginTab(tab) {
                const tabs = ['siswa', 'guru', 'admin'];
                tabs.forEach(t => {
                    const btn = document.getElementById('login-tab-' + t);
                    const panel = document.getElementById('login-panel-' + t);
                    const active = t === tab;
                    if (btn) {
                        btn.classList.toggle('text-brand-blue', active);
                        btn.classList.toggle('border-brand-blue', active);
                        btn.classList.toggle('text-gray-400', !active);
                        btn.classList.toggle('border-transparent', !active);
                    }
                    if (panel) panel.classList.toggle('hidden', !active);
                });
                // Fokus input pertama
                const firstInput = document.querySelector('#login-panel-' + tab + ' input');
                if (firstInput) setTimeout(() => firstInput.focus(), 50);
            },

            async processLoginGuru() {
                const user = document.getElementById('login-guru-user').value.trim();
                const pass = document.getElementById('login-guru-pass').value;
                // Guru memakai kredensial yang sama dengan admin — username & password
                if (user === this.adminCreds.username && (await this.hashPassword(pass)) === this.adminCreds.passwordHash) {
                    this.setRole('admin', { nama: 'Bpk. Dody (Guru)', initial: 'D' });
                    sessionStorage.setItem('mathedu_session', JSON.stringify({ role: 'admin', nisn: user }));
                    this.closeModals();
                    this.showToast('Berhasil login sebagai Guru');
                    this.ujianLoginSenyap(pass);
                    return;
                }
                this.showToast('Username atau password salah!', true);
            },

            async processLoginAdmin() {
                const user = document.getElementById('login-admin-user').value.trim();
                const pass = document.getElementById('login-admin-pass').value;
                if (user === this.adminCreds.username && (await this.hashPassword(pass)) === this.adminCreds.passwordHash) {
                    this.setRole('admin', { nama: 'Bpk. Dody (Guru)', initial: 'D' });
                    sessionStorage.setItem('mathedu_session', JSON.stringify({ role: 'admin', nisn: user }));
                    this.closeModals();
                    this.showToast('Berhasil login sebagai Admin');
                    this.ujianLoginSenyap(pass);
                    return;
                }
                this.showToast('Username atau password salah!', true);
            },


                const nisn = document.getElementById('login-nisn').value;
                const pass = document.getElementById('login-password').value;

                if (nisn === this.adminCreds.username && (await this.hashPassword(pass)) === this.adminCreds.passwordHash) {
                    this.setRole('admin', { nama: 'Bpk. Dody (Guru)', initial: 'D' });
                    sessionStorage.setItem('mathedu_session', JSON.stringify({ role: 'admin', nisn: nisn }));
                    this.closeModals();
                    this.showToast('Berhasil login sebagai Admin');
                    this.ujianLoginSenyap(pass);   // satu kali login: kata sandi yang sama berlaku di Ujian Online
                    return;
                }

                const user = this.state.users.find(u => u.nisn === nisn);
                if (user) {
                    const enteredHash = await this.hashPassword(pass);
                    const matchesHash = user.password === enteredHash;
                    const matchesLegacyPlaintext = user.password === pass;

                    if (matchesHash || matchesLegacyPlaintext) {
                        if (matchesLegacyPlaintext && !matchesHash) {
                            // Password lama masih tersimpan mentah - migrasi otomatis ke hash saat ini juga.
                            user.password = enteredHash;
                            this.saveUsersToStorage();
                        }
                        this.setRole('student', user);
                        sessionStorage.setItem('mathedu_session', JSON.stringify({ role: 'student', nisn: nisn }));
                        this.closeModals();
                        this.showToast(`Selamat datang, ${user.nama}!`);
                        this.enforcePasswordChange();
                        return;
                    } else {
                        this.showToast('Password salah!', true);
                    }
                } else {
                    this.showToast('Akun tidak ditemukan!', true);
                }
            },

            logout() {
                this.state.forcePw = false;
                document.getElementById('modal-password').classList.add('hidden');
                sessionStorage.removeItem('mathedu_session');
                this.ujianTokenSet(null);
                this.setRole('guest', null);
                this.goHome();
                this.showToast('Berhasil keluar');
            },

            setRole(role, userData) {
                this.state.role = role;
                this.state.currentUser = userData;
                this.watchProgress();

                const authGuest = document.getElementById('auth-guest');
                const authUser = document.getElementById('auth-user');
                const adminControls = document.getElementById('admin-controls');

                // Sidebar: sembunyikan saat guest, tampilkan saat login
                const sidebar = document.getElementById('sidebar');
                const mainArea = document.getElementById('lms-main') ? document.getElementById('lms-main').parentElement : null;
                if (sidebar) {
                    if (role === 'guest') {
                        sidebar.classList.add('lg:hidden');
                        sidebar.classList.remove('lg:translate-x-0');
                        if (mainArea) mainArea.classList.remove('lg:pl-64');
                    } else {
                        sidebar.classList.remove('lg:hidden');
                        sidebar.classList.add('lg:translate-x-0');
                        if (mainArea) mainArea.classList.add('lg:pl-64');
                    }
                }

                if (role === 'guest') {
                    authGuest.classList.remove('hidden');
                    authUser.classList.add('hidden');
                    adminControls.classList.add('hidden');
                } else {
                    authGuest.classList.add('hidden');
                    authUser.classList.remove('hidden');
                    
                    document.getElementById('user-name').innerText = userData.nama;
                    document.getElementById('user-role').innerText = role === 'admin' ? 'Administrator' : 'Siswa';
                    document.getElementById('user-initial').innerText = role === 'admin' ? userData.initial : userData.nama.charAt(0).toUpperCase();

                    if (role === 'admin') {
                        adminControls.classList.remove('hidden');
                        adminControls.classList.add('flex');
                    } else {
                        adminControls.classList.add('hidden');
                    }
                }
                
                this.renderCourses();
                this.renderQuizzes();
                if (!document.getElementById('view-learning').classList.contains('hidden')) {
                   this.goHome();
                }
            },

            //... (Fungsi Manage Student tetap sama) ...
            openManageStudentsModal() {
                return this.goPage('siswa');
            },
            prepareStudentsPage() {
                this.renderStudentList();
            },

            // ---- Loading bertema grafik trigonometri ----
            animMini() {
                return '<svg viewBox="0 0 200 80" class="w-28 h-12 mx-auto"><line x1="5" y1="40" x2="195" y2="40" stroke="#cbd5e1" stroke-width="1"/><line x1="10" y1="5" x2="10" y2="75" stroke="#cbd5e1" stroke-width="1"/><path class="mt-kurva" pathLength="100" d="M10 40 C 30 0, 50 0, 70 40 S 110 80, 130 40 S 170 0, 190 40" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/><circle r="5" fill="#f97316"><animateMotion dur="1.8s" repeatCount="indefinite" calcMode="linear" keyPoints="0;1;1" keyTimes="0;0.7;1" path="M10 40 C 30 0, 50 0, 70 40 S 110 80, 130 40 S 170 0, 190 40"/></circle></svg>';
            },
            mulaiLoading(pesan) {
                this._loadingN = (this._loadingN || 0) + 1;
                document.getElementById('loading-pesan').innerText = pesan || 'Memproses...';
                if (this._loadingN === 1) {
                    // tampil setelah 150 ms agar proses yang sangat cepat tidak berkedip
                    this._loadingTimer = setTimeout(() => document.getElementById('loading-overlay').classList.remove('hidden'), 150);
                }
            },
            akhiriLoading() {
                this._loadingN = Math.max(0, (this._loadingN || 0) - 1);
                if (this._loadingN === 0) {
                    clearTimeout(this._loadingTimer);
                    document.getElementById('loading-overlay').classList.add('hidden');
                }
            }
});
