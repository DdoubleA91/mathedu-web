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
        const ujianUrl = 'https://script.google.com/macros/s/AKfycbwhiYOc-GfrHpYnLLQoF7FEdwPRpUCbtv_7k39Wbs32bV2GstF9WlhZQ0ZMrRCWuEE/exec';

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
                dashboardTab: 'modul',
                ujianList: null, ujianError: '', ujianLoading: false, ujianAt: 0, ujianToken: null,
                quizzes: [],
                initialQuizzesLoaded: false,
                editingQuizId: null,
                tempQuizBuilder: [],
                tempQuizTargetNisns: [],
                activeQuizId: null
            },

            // 🔐 Email Firebase Auth untuk akun admin.
            // Isi dengan email yang Anda daftarkan di Firebase Console → Authentication.
            adminEmail: dydoprian@gmail.com',

            // Password admin disimpan sementara di memori (bukan disk) untuk keperluan
            // re-login setelah membuat akun siswa baru via createUserWithEmailAndPassword.
            _adminPassTemp: null,

            defaultCourses: [],

            init() {
                // Offset waktu server bisa dibaca tanpa auth.
                database.ref('.info/serverTimeOffset').on('value', (snapshot) => {
                    this.state.serverOffset = snapshot.val() || 0;
                });

                // Jaga-jaga: kalau koneksi ke Firebase lambat/gagal, jangan biarkan
                // layar loading tertahan selamanya — paksa sembunyi setelah 8 detik.
                setTimeout(() => this.hideLoadingScreen(), 8000);

                // 🔐 Sesi dikelola Firebase Auth. onAuthStateChanged dipanggil otomatis:
                // - saat halaman pertama kali dibuka (resume sesi yang masih aktif)
                // - setelah signIn / signOut
                firebase.auth().onAuthStateChanged(async (user) => {
                    if (user) {
                        const uid = user.uid;
                        // Cek apakah UID ini adalah admin.
                        const snap = await database.ref('admin_uid').once('value');
                        if (snap.val() === uid) {
                            this.pasangListener('admin', null);
                            this.setRole('admin', { nama: 'Bpk. Dody (Guru)', initial: 'D' });
                            return;
                        }
                        // Bukan admin — cari record siswa berdasarkan UID == NISN.
                        // Karena rules membatasi akses, kita baca node users dulu
                        // (saat ini rules masih memberi akses read untuk auth != null pada users/$idx).
                        const usersSnap = await database.ref('users').once('value');
                        const usersData = usersSnap.val();
                        const list = usersData
                            ? (Array.isArray(usersData) ? usersData : Object.values(usersData))
                            : [];
                        const siswa = list.find(u => u && u.nisn === uid);
                        if (siswa) {
                            this.pasangListener('student', siswa);
                            this.setRole('student', siswa);
                            this.enforcePasswordChange();
                        } else {
                            // Akun Auth ada tapi record users tidak ditemukan — tolak.
                            await firebase.auth().signOut();
                        }
                    } else {
                        // Tidak ada sesi aktif — tampilkan halaman sebagai tamu.
                        this.lepasListener();
                        this.state.users = [];
                        this.state.courses = [];
                        this.state.quizzes = [];
                        this.state.role = 'guest';
                        this.state.currentUser = null;
                        this.watchProgress();
                        this.renderCourses();
                        this.renderQuizzes();
                        this.hideLoadingScreen();
                    }
                });
            },

            // Pasang semua listener RTDB — dipanggil hanya setelah login berhasil.
            pasangListener(role, userData) {
                if (this._listenersOn) return;
                this._listenersOn = true;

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

                if (role === 'admin') {
                    // Admin: dengarkan seluruh daftar users.
                    database.ref('users').on('value', (snapshot) => {
                        const data = snapshot.val();
                        if (data) {
                            this.state.users = Array.isArray(data) ? data : Object.values(data);
                        } else {
                            this.state.users = [];
                        }
                        this._srv.users = JSON.stringify(this.state.users);
                        if (this.state.page === 'siswa') {
                            this.renderStudentList();
                        }
                        this.state.initialUsersLoaded = true;
                        this.checkInitialLoadComplete();
                    });
                } else {
                    // Siswa: hanya baca entry miliknya sendiri.
                    // Tandai loaded segera agar layar loading tidak menunggu.
                    if (userData) {
                        this.state.users = [userData];
                        this._srv.users = JSON.stringify(this.state.users);
                    }
                    this.state.initialUsersLoaded = true;
                    this.checkInitialLoadComplete();
                }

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
            },

            // Lepas semua listener RTDB saat logout.
            lepasListener() {
                if (!this._listenersOn) return;
                this._listenersOn = false;
                ['courses', 'quizzes', 'users', 'announcements', 'discussions', 'gradeArchive'].forEach(n => {
                    database.ref(n).off();
                });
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

            saveCoursesToStorage() {
                this.patchList('courses', this.state.courses).catch(() => this.showToast('Gagal menyimpan modul ke Cloud. Muat ulang halaman lalu coba lagi.', true));
            },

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
                const course = this.state.courses[courseIndex];
                this.setCourseProp(course, 'submissions/' + nisn + '/' + type, course.submissions[nisn][type]);
            },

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
                    this.saveCoursesToStorage();
                }
            },

            saveUsersToStorage() {
                this.patchList('users', this.state.users).catch(() => this.showToast('Gagal menyimpan data siswa ke Cloud. Muat ulang halaman lalu coba lagi.', true));
            },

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
