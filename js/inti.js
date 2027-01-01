// MathEdu Fase 3 — inti

        // 🔥 INISIALISASI FIREBASE CLOUD DATABASE 🔥
        const firebaseConfig = {
            apiKey: "AIzaSyAB22tHjaY9jCeZ4mLRph-rRFT30PIOLXE",
            authDomain: "mathedu-sman-3.firebaseapp.com",
            databaseURL: "https://mathedu-sman-3-default-rtdb.firebaseio.com",
            projectId: "mathedu-sman-3",
            storageBucket: "mathedu-sman-3.firebasestorage.app",
            messagingSenderId: "511812933483",
            appId: "1:511812933483:web:7486713c9dc2d83b6d1e2e"
        };
        
        firebase.initializeApp(firebaseConfig);
        const database = firebase.database();

        // 🔗 URL APLIKASI WEB (APPS SCRIPT) 🔗
        // PASTE URL DARI DEPLOYMENT APPS SCRIPT ANDA DI SINI
        // Ubah ke false jika ingin mematikan menu 'Lupa NISN?' di halaman login.
        const ENABLE_NISN_LOOKUP = true;
        const appsScriptUrl = 'https://script.google.com/macros/s/AKfycbxFsm_jicD1T91xZ5kwN4FatZZ4PZJkyw_PtGj6r9e--yjbuA9xNGRD7OYFus48-FZS/exec';
        const ujianUrl = 'https://script.google.com/macros/s/AKfycbwhiYOc-GfrHpYnLLQoF7FEdwPRpUCbtv_7k39Wbs32bV2GstF9WlhZQ0ZMrRCWuEE/exec';   // aplikasi Ujian Online (Apps Script) - mesin ujian terpisah

        const app = {
state: {
                role: 'guest',
                currentUser: null,
                users: [], 
                courses: [],
                activeCourseId: null,
                activeStep: 1,
                editingCourseId: null,
                tempAttachment: null, 
                tempVQ: [],
                reviewNav: false,
                lastKind: null,
                shownVideo: null,
                tempVideos: [],
                curVideo: 0,
                lastStep: null,
                vqFocus: null,
                forcePw: false,
                serverOffset: 0,
                sheets: null,
                sheetsSending: false,
                progress: {},
                cam: null,
                iv: null,
                videoDone: true,
                tempTargetNisns: [],
                confirmAction: null,
                isSummaryUploaded: false,
                isExerciseUploaded: false,
                sessionChecked: false,
                announcements: [],
                discussions: {},
                initialCoursesLoaded: false,
                initialUsersLoaded: false,
                gradeArchive: [],

                // === Kuis / Asesmen (menu terpisah dari Modul) ===
                dashboardTab: 'modul', // 'modul' | 'kuis'
                ujianList: null, ujianError: '', ujianLoading: false, ujianAt: 0, ujianToken: null,   // Ujian Online
                quizzes: [],
                initialQuizzesLoaded: false,
                editingQuizId: null,
                tempQuizBuilder: [],
                tempQuizTargetNisns: [],
                activeQuizId: null
            },

            adminCreds: {
                username: 'dody',
                // 🔒 Ini adalah hasil hash SHA-256 dari password, bukan password aslinya.
                // Password asli tidak lagi tersimpan di mana pun dalam kode ini.
                passwordHash: 'b9d6e799ce46ec58ad9c19b81434ca2bb9b79d02e5ba89e8e0c2bd1a94a95dfd'
            },

            defaultCourses: [],

            init() {
                database.ref('courses').on('value', (snapshot) => {
                    const data = snapshot.val();
                    if (data) {
                        this.state.courses = Array.isArray(data) ? data : Object.values(data);
                    } else {
                        this.state.courses = [];
                    }
                    this._srv.courses = JSON.stringify(this.state.courses);
                    this.renderCourses();
                    this.state.initialCoursesLoaded = true;
                    this.checkInitialLoadComplete();
                });

                database.ref('quizzes').on('value', (snapshot) => {
                    const data = snapshot.val();
                    if (data) {
                        this.state.quizzes = Array.isArray(data) ? data.filter(q => q) : Object.values(data);
                    } else {
                        this.state.quizzes = [];
                    }
                    this._srv.quizzes = JSON.stringify(this.state.quizzes);
                    this.renderQuizzes();
                    this.state.initialQuizzesLoaded = true;
                    this.checkInitialLoadComplete();
                }, (error) => {
                    console.error('Gagal membaca node "quizzes" dari Firebase:', error);
                    this.showToast('Gagal memuat data Kuis dari Cloud (kemungkinan Firebase Rules belum mengizinkan node "quizzes"). Hubungi admin sistem.', true);
                    this.state.initialQuizzesLoaded = true;
                    this.checkInitialLoadComplete();
                });

                database.ref('users').on('value', (snapshot) => {
                    const data = snapshot.val();
                    if (data) {
                        this.state.users = Array.isArray(data) ? data : Object.values(data);
                    } else {
                        this.state.users = [];
                    }
                    this._srv.users = JSON.stringify(this.state.users);
                    
                    if (!this.state.sessionChecked) {
                        this.checkSession();
                        this.state.sessionChecked = true;
                        this.bukaDariHash();
                    }
                    
                    if (this.state.page === 'siswa') {
                        this.renderStudentList();
                    }

                    this.state.initialUsersLoaded = true;
                    this.checkInitialLoadComplete();
                });

                // Progres TIDAK lagi didengarkan dari root: lihat watchProgress() (dipanggil di setRole).

                database.ref('.info/serverTimeOffset').on('value', (snapshot) => {
                    this.state.serverOffset = snapshot.val() || 0;
                });
                // Segarkan dashboard siswa otomatis saat ada modul yang baru terkunci karena deadline.
                setInterval(() => {
                    if (this.state.role !== 'student') return;
                    const sig = this.state.courses.filter(c => this.isLockedForCurrentUser(c) || this.isNotStarted(c)).map(c => c.id).join(',');
                    if (this.state.lockSig !== undefined && this.state.lockSig !== sig) {
                        this.renderCourses();
                        this.updateStudentProgressBanner();
                    }
                    this.state.lockSig = sig;
                }, 60000);

                database.ref('announcements').on('value', (snapshot) => {
                    const data = snapshot.val();
                    this.state.announcements = data
                        ? Object.keys(data).map(key => ({ id: key, ...data[key] })).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                        : [];
                    this.renderPublicAnnouncements();
                    if (!document.getElementById('modal-announcements').classList.contains('hidden')) {
                        this.renderAnnouncementsAdminList();
                    }
                });

                database.ref('discussions').on('value', (snapshot) => {
                    const data = snapshot.val() || {};
                    this.state.discussions = {};
                    Object.keys(data).forEach(courseId => {
                        this.state.discussions[courseId] = Object.keys(data[courseId])
                            .map(key => ({ id: key, ...data[courseId][key] }))
                            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
                    });
                    if (this.state.activeCourseId && !document.getElementById('view-learning').classList.contains('hidden')) {
                        this.renderDiscussion(this.state.activeCourseId);
                    }
                });

                database.ref('gradeArchive').on('value', (snapshot) => {
                    const data = snapshot.val();
                    this.state.gradeArchive = data
                        ? Object.keys(data).map(key => ({ id: key, ...data[key] })).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
                        : [];
                    if (!document.getElementById('modal-grade-archive').classList.contains('hidden')) {
                        this.renderGradeArchive();
                    }
                });

                // Jaga-jaga: kalau koneksi ke Firebase lambat/gagal, jangan biarkan layar
                // loading tertahan selamanya - paksa sembunyi setelah 8 detik.
                setTimeout(() => this.hideLoadingScreen(), 8000);
            },

            checkInitialLoadComplete() {
                if (this.state.initialCoursesLoaded && this.state.initialUsersLoaded && this.state.initialQuizzesLoaded) {
                    this.hideLoadingScreen();
                }
            },

            saveQuizzesToStorage() {
                this.patchList('quizzes', this.state.quizzes).catch((error) => {
                    console.error('Gagal menyimpan node "quizzes" ke Firebase:', error);
                    this.showToast('GAGAL menyimpan Kuis ke Cloud! (kemungkinan Firebase Rules belum mengizinkan node "quizzes"). Perubahan ini TIDAK tersimpan - hubungi admin sistem.', true);
                });
            },

            hideLoadingScreen() {
                const el = document.getElementById('app-loading-screen');
                if (!el) return;
                el.style.opacity = '0';
                el.style.pointerEvents = 'none';
                setTimeout(() => el.remove(), 500);
            },

            checkSession() {
                const sessionUser = sessionStorage.getItem('mathedu_session');
                if (sessionUser) {
                    const parsedSession = JSON.parse(sessionUser);
                    if (parsedSession.role === 'admin') {
                        this.setRole('admin', { nama: 'Guru (Admin)', initial: 'A' });
                    } else {
                        const user = this.state.users.find(u => u.nisn === parsedSession.nisn);
                        if (user) {
                            this.setRole('student', user);
                            this.enforcePasswordChange();
                        } else {
                            this.logout();
                        }
                    }
                } else {
                    // Tidak ada session — pastikan sidebar tersembunyi dan tampilan guest aktif
                    this.setRole('guest', null);
                }
            },

            saveCoursesToStorage() {
                this.patchList('courses', this.state.courses).catch(() => this.showToast('Gagal menyimpan modul ke Cloud. Muat ulang halaman lalu coba lagi.', true));
            },

            // 🗂️ Mencatat file rangkuman/tugas siswa ke dalam data modul, supaya guru
            // bisa melihatnya lagi lewat "Rekap Tugas Modul" tanpa buka Drive manual.
            saveSubmissionRecord(courseId, type, fileName, fileUrl, fileId) {
                if (!this.state.currentUser) return;
                const nisn = this.state.currentUser.nisn;
                const courseIndex = this.state.courses.findIndex(c => c.id === courseId);
                if (courseIndex === -1) return;

                if (!this.state.courses[courseIndex].submissions) this.state.courses[courseIndex].submissions = {};
                if (!this.state.courses[courseIndex].submissions[nisn]) this.state.courses[courseIndex].submissions[nisn] = {};
                this.state.courses[courseIndex].submissions[nisn][type] = {
                    fileName: fileName,
                    fileUrl: fileUrl,
                    fileId: fileId || null,
                    submittedAt: new Date().toISOString()
                };
                // Tulis hanya cabang milik siswa ini (bukan seluruh daftar modul) supaya tidak menimpa data siswa lain.
                const course = this.state.courses[courseIndex];
                this.setCourseProp(course, 'submissions/' + nisn + '/' + type, course.submissions[nisn][type]);
            },

            // Tambahkan NISN ke daftar tuntas secara aman (transaksi), tanpa menulis ulang seluruh modul.
            async addCompletedBy(course, nisn) {
                const idx = this.state.courses.findIndex(c => c.id === course.id);
                try {
                    if (idx < 0) throw new Error('index');
                    const chk = await database.ref('courses/' + idx + '/id').once('value');
                    if (chk.val() !== course.id) throw new Error('mismatch');
                    await database.ref('courses/' + idx + '/completedBy').transaction(cur => {
                        const a = Array.isArray(cur) ? cur.slice() : (cur ? Object.values(cur) : []);
                        if (!a.includes(nisn)) a.push(nisn);
                        return a;
                    });
                } catch (e) {
                    this.saveCoursesToStorage();   // cadangan: perilaku lama
                }
            },

            saveUsersToStorage() {
                this.patchList('users', this.state.users).catch(() => this.showToast('Gagal menyimpan data siswa ke Cloud. Muat ulang halaman lalu coba lagi.', true));
            },

            // Fase 1: hanya tulis item yang berubah (multi-path update), bukan set() seluruh array.
            // Perubahan guru/tab lain pada item yang tidak kita sentuh tetap aman.
            _srv: {},
            patchList(node, list) {
                const old = JSON.parse(this._srv[node] || '[]'), clean = JSON.parse(JSON.stringify(list || []));
                const patch = {};
                const n = Math.max(old.length, clean.length);
                for (let i = 0; i < n; i++) {
                    if (i >= clean.length) patch[i] = null;
                    else if (JSON.stringify(old[i]) !== JSON.stringify(clean[i])) patch[i] = clean[i];
                }
                if (!Object.keys(patch).length) return Promise.resolve();
                this._srv[node] = JSON.stringify(clean);
                return database.ref(node).update(patch);
            },

            // Siswa hanya mendengarkan progres miliknya; guru mendengarkan semua.
            watchProgress() {
                if (this._progRef) { this._progRef.off(); this._progRef = null; }
                const role = this.state.role, u = this.state.currentUser;
                this.state.progress = {};
                if (role === 'admin') {
                    this._progRef = database.ref('progress');
                    this._progRef.on('value', s => { this.state.progress = s.val() || {}; }, () => {});
                } else if (role === 'student' && u && u.nisn) {
                    const n = u.nisn;
                    this._progRef = database.ref('progress/' + n);
                    this._progRef.on('value', s => { this.state.progress = { [n]: s.val() || {} }; }, () => {});
                }
            }
};
