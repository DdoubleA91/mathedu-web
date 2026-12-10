// MathEdu Fase 3 — editor-modul
Object.assign(app, {
getDeadlineStatus(deadlineStr) {
                if (!deadlineStr) return null;
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const due = new Date(this.dlDateOnly(deadlineStr) + 'T00:00:00');
                const diffDays = Math.round((due - today) / 86400000);

                if (this.dlHasTime(deadlineStr) && diffDays >= 0 && this.nowMs() >= this.dlMs(deadlineStr)) return { text: 'Waktu tenggat habis', cls: 'bg-red-50 text-red-600' };
                if (this.dlHasTime(deadlineStr) && diffDays === 0) return { text: 'Tenggat hari ini, ' + deadlineStr.slice(11, 16).replace(':', '.'), cls: 'bg-orange-50 text-orange-600' };
                if (diffDays < 0) return { text: `Terlambat ${Math.abs(diffDays)} hari`, cls: 'bg-red-50 text-red-600' };
                if (diffDays === 0) return { text: 'Tenggat hari ini', cls: 'bg-orange-50 text-orange-600' };
                if (diffDays === 1) return { text: 'Tenggat besok', cls: 'bg-orange-50 text-orange-600' };
                if (diffDays <= 3) return { text: `${diffDays} hari lagi`, cls: 'bg-orange-50 text-orange-600' };
                return { text: `${diffDays} hari lagi`, cls: 'bg-gray-50 text-gray-500' };
            },

            // Tampilan checkpoint: biasa untuk 1-3 video; ringkas (4 lingkaran + titik nomor video) untuk 4 video atau lebih.
            renderStepper(course) {
                const row = document.getElementById('stepper-row'); if (!row) return;
                const info = this.stepInfo(course);
                const compact = info.k >= 4;
                row.querySelectorAll('.step-indicator').forEach(e => e.remove());
                const items = compact
                    ? [
                        { kind: 'guide', lo: 1, hi: 1, label: 'Panduan' },
                        { kind: 'video', lo: 2, hi: 1 + info.k, label: 'Video' },
                        { kind: 'exercise', lo: info.exercise, hi: info.exercise, label: 'Latihan' },
                        { kind: 'review', lo: info.review, hi: info.review, label: 'Review' }
                    ]
                    : Array.from({ length: info.total }, (_, x) => {
                        const i = x + 1, kd = this.stepKind(course, i);
                        const label = kd.kind === 'guide' ? 'Panduan' : kd.kind === 'video' ? (info.k > 1 ? 'Video ' + (kd.vi + 1) : 'Video') : kd.kind === 'exercise' ? 'Latihan' : 'Review';
                        return { kind: kd.kind, lo: i, hi: i, label };
                    });
                items.forEach(it => {
                    const el = document.createElement('div');
                    el.className = 'step-indicator';
                    el.dataset.step = it.lo; el.dataset.lo = it.lo; el.dataset.hi = it.hi;
                    el.dataset.kind = it.kind; el.dataset.compact = compact ? '1' : '0';
                    el.innerHTML = '<div></div><div>' + it.label + '</div>';
                    row.appendChild(el);
                });
                let dots = document.getElementById('video-dots');
                if (!dots) { dots = document.createElement('div'); dots.id = 'video-dots'; row.parentNode.appendChild(dots); }
                dots.className = compact ? 'mt-10 flex flex-wrap justify-center gap-1.5 max-w-3xl mx-auto' : 'hidden';
                dots.innerHTML = '';
            },
            updateStepUI() {
                const course = this.state.courses.find(c => c.id === this.state.activeCourseId);
                const info = course ? this.stepInfo(course) : { k: 1, total: 4, exercise: 3, review: 4 };
                const totalSteps = info.total;
                const compact = !!course && info.k >= 4;
                const active = this.state.activeStep;
                const icons = { guide: 'book-open', video: 'play', exercise: 'pen-clip', review: 'check-double' };
                const many = !compact && totalSteps > 5;
                const circ = many ? 'w-8 h-8 text-xs' : 'w-10 h-10';
                const lbl = many ? 'absolute -ml-3 w-14 text-[9px] leading-tight' : 'absolute -ml-4 w-20 text-xs';

                const cur = course ? this.stepKind(course, active) : { kind: 'guide' };
                let pct;
                if (compact) {
                    pct = cur.kind === 'guide' ? 0 : cur.kind === 'video' ? ((1 + cur.vi / info.k) / 3) * 100 : cur.kind === 'exercise' ? (2 / 3) * 100 : 100;
                } else {
                    pct = ((active - 1) / (totalSteps - 1)) * 100;
                }
                document.getElementById('progress-line').style.width = `${pct}%`;

                const activeContent = { guide: 1, video: 2, exercise: 3, review: 4 }[cur.kind];
                for (let c = 1; c <= 4; c++) document.getElementById(`content-step-${c}`).classList.toggle('hidden', c !== activeContent);

                const nav = !!this.state.reviewNav;
                document.querySelectorAll('.step-indicator').forEach(ind => {
                    const lo = parseInt(ind.dataset.lo), hi = parseInt(ind.dataset.hi), kind = ind.dataset.kind;
                    const iconBg = ind.querySelector('div:first-child');
                    const text = ind.querySelector('div:last-child');
                    const state = active > hi ? 'done' : (active >= lo ? 'active' : 'pending');
                    if (state === 'done') {
                        iconBg.className = circ + ' rounded-full bg-brand-green text-white flex items-center justify-center font-bold shadow-md ring-4 ring-white transition-all';
                        iconBg.innerHTML = '<i class="fa-solid fa-check"></i>';
                        text.className = 'font-semibold mt-2 text-brand-green text-center ' + lbl;
                    } else if (state === 'active') {
                        iconBg.className = circ + ' rounded-full bg-brand-blue text-white flex items-center justify-center font-bold shadow-md ring-4 ring-white transition-all';
                        iconBg.innerHTML = `<i class="fa-solid fa-${icons[kind]}"></i>`;
                        text.className = 'font-bold mt-2 text-brand-blue text-center ' + lbl;
                    } else {
                        iconBg.className = circ + ' rounded-full bg-gray-200 text-gray-500 flex items-center justify-center font-bold shadow-sm ring-4 ring-white transition-all';
                        iconBg.innerHTML = `<i class="fa-solid fa-${icons[kind]}"></i>`;
                        text.className = 'font-medium mt-2 text-gray-500 text-center ' + lbl;
                    }
                    if (compact && kind === 'video') text.innerText = (state === 'active' && cur.kind === 'video') ? `Video ${cur.vi + 1}/${info.k}` : 'Video';
                    const tgt = (ind.dataset.compact === '1' && kind === 'video') ? (cur.kind === 'video' ? active : 2) : parseInt(ind.dataset.step);
                    ind.style.cursor = nav ? 'pointer' : '';
                    ind.onclick = nav ? () => this.gotoStep(tgt) : null;
                });

                // Titik nomor video (mode ringkas): hijau = selesai, biru = sedang dibuka, abu = belum.
                const dots = document.getElementById('video-dots');
                if (dots && compact) {
                    dots.innerHTML = Array.from({ length: info.k }, (_, i) => {
                        const st = active > i + 2 ? 'done' : active === i + 2 ? 'active' : 'pending';
                        const cls = st === 'done' ? 'bg-brand-green text-white' : st === 'active' ? 'bg-brand-blue text-white ring-2 ring-blue-200' : 'bg-gray-200 text-gray-500';
                        return `<button type="button" ${nav ? `onclick="app.gotoStep(${i + 2})"` : ''} title="Video ${i + 1}" class="w-7 h-7 rounded-full text-xs font-bold transition ${cls} ${nav ? 'cursor-pointer' : 'pointer-events-none'}">${i + 1}</button>`;
                    }).join('');
                }

                document.getElementById('btn-prev-step').classList.toggle('hidden', !(nav && active > 1));
                document.getElementById('btn-prev-step').classList.toggle('flex', nav && active > 1);
                document.getElementById('review-nav-hint').classList.toggle('hidden', !nav);

                if (this.state.lastKind === 'video' && cur.kind !== 'video') this.leaveVideo();   // video berhenti saat pindah checkpoint
                this.state.lastKind = cur.kind;
                if (course && cur.kind === 'video' && this.state.shownVideo !== cur.vi) this.showVideoStep(course, cur.vi);

                if (active === totalSteps) {
                    document.getElementById('btn-next-step').classList.add('hidden');
                    document.getElementById('btn-finish').classList.remove('hidden');
                    document.getElementById('btn-finish').classList.add('flex');
                } else {
                    document.getElementById('btn-next-step').classList.remove('hidden');
                    document.getElementById('btn-finish').classList.add('hidden');
                    document.getElementById('btn-finish').classList.remove('flex');
                }
            },

            gotoStep(n) {
                const course = this.state.courses.find(c => c.id === this.state.activeCourseId);
                const total = this.stepInfo(course).total;
                if (!this.state.reviewNav || n < 1 || n > total) return;
                this.state.activeStep = n;
                this.updateStepUI();
            },
            prevStep() { this.gotoStep(Math.max(1, this.state.activeStep - 1)); },
            leaveVideo() {
                try { this.ivExitFs(); } catch (e) {}
                const iv = this.state.iv;
                if (iv && iv.player && iv.player.pauseVideo) { try { iv.player.pauseVideo(); } catch (e) {} }
                const f = document.getElementById('learn-video');
                if (f && f.getAttribute('src') && f.parentElement && !f.parentElement.classList.contains('hidden')) {
                    const u = f.getAttribute('src'); f.setAttribute('src', ''); f.setAttribute('src', u);   // hentikan video iframe biasa
                }
            },

            nextStep() {
              try {
                const course = this.state.courses.find(c => c.id === this.state.activeCourseId);
                const info = this.stepInfo(course);
                const cur = this.stepKind(course, this.state.activeStep);

                if (cur.kind === 'video') {
                    if (!this.state.videoDone) {
                        this.showToast('Selesaikan video interaktif dulu (tonton sampai habis & jawab semua soal dengan benar).', true);
                        return;
                    }
                    // Rangkuman diminta di video terakhir.
                    if (cur.vi === info.k - 1 && course && course.requireSummary && !this.state.isSummaryUploaded) {
                        this.showToast('Wajib upload foto rangkuman!', true);
                        const summaryForm = document.getElementById('summary-upload-section');
                        summaryForm.classList.add('ring-4', 'ring-red-400', 'animate-pulse');
                        setTimeout(() => summaryForm.classList.remove('ring-4', 'ring-red-400', 'animate-pulse'), 1500);
                        return;
                    }
                }

                if (cur.kind === 'exercise' && !this.state.isExerciseUploaded) {
                    this.showToast('Wajib mengumpulkan file tugas!', true);
                    const taskForm = document.getElementById('student-upload-section');
                    taskForm.classList.add('ring-4', 'ring-red-400', 'animate-pulse');
                    setTimeout(() => taskForm.classList.remove('ring-4', 'ring-red-400', 'animate-pulse'), 1500);
                    return; 
                }

                if (this.state.activeStep < info.total) {
                    this.state.activeStep++;
                    this.updateStepUI();
                    this.saveStepProgress(course, this.state.activeStep);
                }
              } catch (err) {
                console.error('Error di nextStep():', err);
                this.showToast('Terjadi error saat pindah tahap: ' + err.message + ' (cek Console F12 untuk detail, laporkan ke admin).', true);
              }
            },
            
            // ✨ Fungsi Upload Real ke Google Drive via fetch() ✨
            // Kompres foto sebelum dikirim ke Drive supaya lebih kecil & tahan di koneksi lemah.
            // File non-gambar (PDF dll) dikirim apa adanya karena tidak bisa dikompres lewat Canvas.
            compressImageForUpload(file, maxDimension = 1600, quality = 0.72) {
                if (!file.type.startsWith('image/')) {
                    return new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve({ base64: e.target.result, mimeType: file.type, fileName: file.name });
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                }

                return new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        const originalDataUrl = e.target.result;
                        const img = new Image();
                        img.onload = () => {
                            let width = img.width;
                            let height = img.height;
                            if (width > maxDimension || height > maxDimension) {
                                if (width > height) {
                                    height = Math.round(height * (maxDimension / width));
                                    width = maxDimension;
                                } else {
                                    width = Math.round(width * (maxDimension / height));
                                    height = maxDimension;
                                }
                            }
                            try {
                                const canvas = document.createElement('canvas');
                                canvas.width = width;
                                canvas.height = height;
                                const ctx = canvas.getContext('2d');
                                ctx.fillStyle = '#ffffff';
                                ctx.fillRect(0, 0, width, height);
                                ctx.drawImage(img, 0, 0, width, height);
                                const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

                                if (compressedDataUrl.length >= originalDataUrl.length) {
                                    resolve({ base64: originalDataUrl, mimeType: file.type, fileName: file.name });
                                } else {
                                    const newName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
                                    resolve({ base64: compressedDataUrl, mimeType: 'image/jpeg', fileName: newName });
                                }
                            } catch (err) {
                                // Kalau kompresi gagal (mis. canvas diblokir), kirim file asli saja.
                                resolve({ base64: originalDataUrl, mimeType: file.type, fileName: file.name });
                            }
                        };
                        img.onerror = () => resolve({ base64: originalDataUrl, mimeType: file.type, fileName: file.name });
                        img.src = originalDataUrl;
                    };
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
            },

            handleSummaryUpload() {
                const fileInput = document.getElementById('summary-upload');
                if (this.sheetsIntercept(fileInput, 'handleSummaryUpload')) return;
                const files = [...fileInput.files];
                const file = files[0];
                if (!file) return;

                if (appsScriptUrl === 'URL_WEB_APP_APPS_SCRIPT_ANDA_DI_SINI') {
                    this.showToast('Error: URL Apps Script belum dipasang di kode (hubungi Guru).', true);
                    return;
                }

                if (files.some(f => f.size > 15 * 1024 * 1024)) {
                    this.showToast('Ukuran file terlalu besar (maks 15MB). Pilih foto/file yang lebih kecil.', true);
                    fileInput.value = '';
                    return;
                }

                document.getElementById('summary-upload-overlay').classList.remove('hidden');
                document.getElementById('summary-upload-overlay').classList.add('flex');
                document.getElementById('summary-upload-name').classList.add('hidden');

                this.prepareUpload(files).then(async ({ base64, mimeType, fileName }) => {
                    const userName = this.state.currentUser ? this.state.currentUser.nama.replace(/\s+/g, '_') : 'Guest';
                    const nisn = this.state.currentUser ? this.state.currentUser.nisn : '000';
                    const courseName = document.getElementById('learn-title').innerText.replace(/\s+/g, '_');

                    const payload = {
                        fileName: `Rangkuman_${nisn}_${userName}_${courseName}_${fileName}`,
                        mimeType: mimeType,
                        base64Data: base64.split(',')[1]
                    };

                    try {
                        const response = await fetch(appsScriptUrl, {
                            method: 'POST',
                            body: JSON.stringify(payload)
                        });
                        const result = await response.json();

                        if (result.status === 'success') {
                            const link = result.fileUrl || result.url;
                            this.state.isSummaryUploaded = true;
                            document.getElementById('summary-upload-name').innerHTML = `<i class="fa-solid fa-check mr-1"></i> Terkirim: <a href="${link}" target="_blank" class="underline text-brand-blue">Lihat File</a>`;
                            document.getElementById('summary-upload-name').classList.remove('hidden');
                            document.getElementById('btn-summary-upload').classList.add('hidden');
                            this.showToast('Rangkuman berhasil terkirim ke Google Drive!');
                            this.saveSubmissionRecord(this.state.activeCourseId, 'rangkuman', fileName, link, result.fileId);
                        } else {
                            this.showToast('Gagal upload: ' + (result.message || result.error || 'Tidak diketahui'), true);
                            fileInput.value = '';
                        }
                    } catch (error) {
                        console.error(error);
                        // Upload benar-benar gagal terkirim ke Drive - JANGAN tandai sebagai selesai,
                        // supaya siswa tahu harus coba lagi dan tidak ada tugas yang "hilang diam-diam".
                        this.showToast('Gagal terhubung ke Google Drive (' + (error && error.message ? error.message : error) + '). Cek koneksi internet lalu coba lagi.', true);
                        fileInput.value = '';
                    } finally {
                        document.getElementById('summary-upload-overlay').classList.add('hidden');
                        document.getElementById('summary-upload-overlay').classList.remove('flex');
                    }
                }).catch((error) => {
                    console.error(error);
                    this.showToast('Gagal memproses file: ' + (error && error.message ? error.message : 'coba pilih file lain') + '.', true);
                    document.getElementById('summary-upload-overlay').classList.add('hidden');
                    document.getElementById('summary-upload-overlay').classList.remove('flex');
                });
            },

            finishCourse() {
                // Cek apakah modul sudah pernah selesai
                const course = this.state.courses.find(c => c.id === this.state.activeCourseId);
                if (this.state.role === 'student' && this.state.currentUser && course) {
                    if ((course.completedBy || []).includes(this.state.currentUser.nisn)) {
                        this.goHome(); // Jika sudah selesai, tutup saja.
                        return; 
                    }
                }

                const reviewText = document.getElementById('learn-review-input').value.trim();
                if (!reviewText) {
                    this.showToast('Wajib mengisi review & refleksi!', true);
                    document.getElementById('learn-review-input').focus();
                    return;
                }

                if (this.state.role === 'student' && this.state.currentUser) {
                    const courseIndex = this.state.courses.findIndex(c => c.id === this.state.activeCourseId);
                    if (courseIndex > -1) {
                        if (!this.state.courses[courseIndex].completedBy) {
                            this.state.courses[courseIndex].completedBy = [];
                        }
                        const nisn = this.state.currentUser.nisn;
                        if (!this.state.courses[courseIndex].completedBy.includes(nisn)) {
                            this.state.courses[courseIndex].completedBy.push(nisn);
                            this.addCompletedBy(this.state.courses[courseIndex], nisn);
                        }
                    }
                }
                
                this.showToast('Materi selesai! Data tersimpan di Cloud.');
                this.goHome();
            },

            async handleStudentUpload() {
                const fileInput = document.getElementById('student-upload');
                if (this.sheetsIntercept(fileInput, 'handleStudentUpload')) return;
                const files = [...fileInput.files];
                const file = files[0];
                if(!file) return;

                if (appsScriptUrl === 'URL_WEB_APP_APPS_SCRIPT_ANDA_DI_SINI') {
                    this.showToast('Error: URL Apps Script belum dipasang di kode (hubungi Guru).', true);
                    return;
                }

                if (files.some(f => f.size > 15 * 1024 * 1024)) {
                    this.showToast('Ukuran file terlalu besar (maks 15MB). Pilih file yang lebih kecil.', true);
                    fileInput.value = '';
                    return;
                }

                // Tampilkan overlay loading
                document.getElementById('upload-overlay').classList.remove('hidden');
                document.getElementById('upload-overlay').classList.add('flex');

                try {
                    const { base64, mimeType, fileName } = await this.prepareUpload(files);
                    const userName = this.state.currentUser ? this.state.currentUser.nama.replace(/\s+/g, '_') : 'Guest';
                    const nisn = this.state.currentUser ? this.state.currentUser.nisn : '000';
                    const courseName = document.getElementById('learn-title').innerText.replace(/\s+/g, '_');

                    const payload = {
                        fileName: `Tugas_${nisn}_${userName}_${courseName}_${fileName}`,
                        mimeType: mimeType,
                        base64Data: base64.split(',')[1] // Ambil murni kode base64 nya saja
                    };

                    const response = await fetch(appsScriptUrl, {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    });
                    const result = await response.json();

                    if(result.status === 'success') {
                        const link = result.fileUrl || result.url;
                        this.state.isExerciseUploaded = true;
                        document.getElementById('student-upload-name').innerHTML = `<i class="fa-solid fa-check mr-1"></i> Terkirim: <a href="${link}" target="_blank" class="underline text-brand-blue">Lihat File</a>`;
                        document.getElementById('student-upload-name').classList.remove('hidden');
                        document.getElementById('btn-student-upload').classList.add('hidden');
                        this.showToast('Berhasil mengirim tugas ke Google Drive!');
                        this.saveSubmissionRecord(this.state.activeCourseId, 'tugas', fileName, link, result.fileId);
                    } else {
                        this.showToast('Gagal upload: ' + (result.message || result.error || 'Tidak diketahui'), true);
                        fileInput.value = '';
                    }
                } catch(error) {
                     console.error(error);
                     // Upload benar-benar gagal terkirim ke Drive - JANGAN tandai sebagai selesai,
                     // supaya tidak ada tugas yang "hilang diam-diam" tanpa sepengetahuan siswa/guru.
                     this.showToast('Gagal terhubung ke Google Drive (' + (error && error.message ? error.message : error) + '). Cek koneksi internet lalu coba lagi.', true);
                     fileInput.value = '';
                } finally {
                    document.getElementById('upload-overlay').classList.add('hidden');
                    document.getElementById('upload-overlay').classList.remove('flex');
                }
            },

            //... (Fungsi Form Course Admin dst sama) ...
            openAddCourseModal() {
                if (this.state.role !== 'admin' || !this.goPage('editor-modul')) return;
                this.state.editingCourseId = null;
                this.state.tempAttachment = null;
                this._moduleAttachmentFile = null;
                this.state.tempTargetNisns = [];
                this.state.tempVQ = [];
                document.getElementById('modal-title-text').innerHTML = '<i class="fa-solid fa-plus-circle text-brand-orange mr-2"></i> Tambah Modul Baru';
                document.getElementById('btn-save-course').innerHTML = '<i class="fa-solid fa-save mr-2"></i> Simpan Modul';
                document.getElementById('course-form').reset();
                document.getElementById('f-deadline').value = '';
                document.getElementById('f-start').value = '';
                this.vtInit(null);
                this.renderClassDeadlines(null);
                document.getElementById('f-require-summary').checked = false;
                document.getElementById('f-visibility-all').checked = true;
                document.getElementById('f-student-target-wrapper').classList.add('hidden');
                document.getElementById('f-student-search').value = '';
                this.renderStudentTargetOptions();
                
                document.getElementById('f-attachment-name').innerText = 'Belum ada file';
                document.getElementById('btn-remove-attachment').classList.add('hidden');
            },

            // File di Drive (mis. gambar soal video) bisa dipakai bersama oleh modul asli dan salinannya.
            // Jangan hapus file selama masih dipakai modul lain.
            isFileShared(fileId, exceptCourseId) {
                if (!fileId) return false;
                return this.state.courses.some(c => c.id !== exceptCourseId && JSON.stringify(c).includes(fileId));
            },

            // Salin modul: isi formulir dari modul asli lalu disimpan sebagai modul BARU (jadwal, kunci, dan siswa sasaran dikosongkan).
            copyCourse(id) {
                const course = this.state.courses.find(c => c.id === id);
                if (!course) return;
                if (!this.openEditModal(id)) return;
                this.state.editingCourseId = null;
                document.getElementById('modal-title-text').innerHTML = '<i class="fa-solid fa-copy text-brand-blue mr-2"></i> Salin Modul';
                document.getElementById('btn-save-course').innerHTML = '<i class="fa-solid fa-save mr-2"></i> Simpan Salinan';
                document.getElementById('f-title').value = course.title + ' (Salinan)';
                document.getElementById('f-deadline').value = '';
                document.getElementById('f-start').value = '';
                document.getElementById('f-locked').checked = false;
                document.getElementById('f-auto-lock').checked = false;
                this.renderClassDeadlines(null);
                // Siswa sasaran dikosongkan supaya salinan tidak terbuka untuk siapa pun sebelum Anda memilih kelas tujuan.
                document.getElementById('f-visibility-selected').checked = true;
                document.getElementById('f-student-target-wrapper').classList.remove('hidden');
                this.state.tempTargetNisns = [];
                this.renderStudentTargetOptions();
                this.showToast('Salinan siap diedit. Pilih siswa tujuan, atur jadwal dan jumlah video, lalu simpan.');
            },

            openEditModal(id) {
                const course = this.state.courses.find(c => c.id === id);
                if (!course) return;
                if (this.state.role !== 'admin' || !this.goPage('editor-modul')) return;

                this.state.editingCourseId = id;
                document.getElementById('modal-title-text').innerHTML = '<i class="fa-solid fa-pen text-brand-blue mr-2"></i> Edit Modul';
                document.getElementById('btn-save-course').innerHTML = '<i class="fa-solid fa-save mr-2"></i> Perbarui Modul';

                document.getElementById('f-title').value = course.title;
                document.getElementById('f-category').value = course.category;
                document.getElementById('f-type').value = course.type === 'Compulsory' ? 'Wajib' : 'Peminatan';
                document.getElementById('f-duration').value = course.duration || '';
                document.getElementById('f-deadline').value = this.dlInput(course.deadline);
                document.getElementById('f-start').value = course.startAt || '';
                
                document.getElementById('f-require-summary').checked = course.requireSummary || false;
                document.getElementById('f-upload-summary').value = course.uploadSummary || 'file';
                document.getElementById('f-upload-task').value = course.uploadTask || 'file';
                document.getElementById('f-locked').checked = !!course.locked;
                document.getElementById('f-auto-lock').checked = !!course.autoLock;
                document.getElementById('f-review-locked').checked = !!course.reviewWhenLocked;
                
                let imgVal = course.thumbnail;
                if(imgVal.includes('placehold.co')) imgVal = '';
                document.getElementById('f-image').value = imgVal;
                
                let normalUrl = course.videoUrl;
                if(normalUrl.includes('youtube.com/embed/')) normalUrl = normalUrl.replace('embed/', 'watch?v=');
                this.vtInit(course);
                this.renderClassDeadlines(course);
                
                document.getElementById('f-guide').value = course.guide;
                document.getElementById('f-interactive-url').value = course.interactiveUrl || '';
                document.getElementById('f-exercise').value = course.exercise;

                const vis = course.visibility;
                document.getElementById('f-student-search').value = '';
                if (vis && vis.mode === 'selected') {
                    document.getElementById('f-visibility-selected').checked = true;
                    document.getElementById('f-student-target-wrapper').classList.remove('hidden');
                    this.state.tempTargetNisns = [...(vis.studentNisns || [])];
                } else {
                    document.getElementById('f-visibility-all').checked = true;
                    document.getElementById('f-student-target-wrapper').classList.add('hidden');
                    this.state.tempTargetNisns = [];
                }
                this.renderStudentTargetOptions();

                this._moduleAttachmentFile = null;
                this.state.tempAttachment = course.attachment || null;
                if (this.state.tempAttachment) {
                    document.getElementById('f-attachment-name').innerText = this.state.tempAttachment.name;
                    document.getElementById('btn-remove-attachment').classList.remove('hidden');
                } else {
                    document.getElementById('f-attachment-name').innerText = 'Belum ada file';
                    document.getElementById('btn-remove-attachment').classList.add('hidden');
                }
                document.getElementById('f-attachment').value = '';

                return true;
            },

            // File dipilih dulu; unggah hanya setelah validasi form saat Simpan.
            handleAdminFileUpload(event) {
                const file = event.target.files[0];
                if (!file) return;

                if (!/^(application\/pdf|image\/(png|jpeg))$/.test(file.type)) {
                    this.showToast('Lampiran harus PDF, PNG atau JPG.', true);
                    event.target.value = ''; return;
                }
                if (file.size > 2 * 1024 * 1024) {
                    this.showToast('Ukuran lampiran maksimal 2 MB.', true);
                    event.target.value = ''; return;
                }
                this._moduleAttachmentFile = file;
                this.state.tempAttachment = { name: file.name, type: file.type };
                document.getElementById('f-attachment-name').innerText = file.name;
                document.getElementById('btn-remove-attachment').classList.remove('hidden');
            },

            async uploadModuleAttachment(attachment, file, courseTitle) {
                if (!attachment || (!file && !String(attachment.dataUrl || '').startsWith('data:'))) return attachment;
                let dataUrl = attachment.dataUrl;
                if (file) dataUrl = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () => reject(new Error('Berkas tidak dapat dibaca.'));
                    reader.readAsDataURL(file);
                });
                const match = String(dataUrl || '').match(/^data:(application\/pdf|image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\r\n]+)$/);
                if (!match) throw new Error('Format lampiran lama tidak didukung. Pilih ulang berkas PDF/PNG/JPG.');
                const mimeType = match[1], base64Data = match[2].replace(/\s/g, '');
                const size = base64Data.length * 3 / 4 - (base64Data.endsWith('==') ? 2 : base64Data.endsWith('=') ? 1 : 0);
                if (size > 2 * 1024 * 1024) throw new Error('Ukuran lampiran maksimal 2 MB.');
                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 90000);
                try {
                    const res = await fetch(appsScriptUrl, { method: 'POST', signal: controller.signal, body: JSON.stringify({
                        fileName: 'Lampiran_' + Date.now() + '_' + attachment.name,
                        mimeType: mimeType, base64Data: base64Data,
                        courseTitle: courseTitle || 'Umum', uploadType: 'lampiran-modul'
                    }) });
                    if (!res.ok) throw new Error('Layanan Drive belum dapat menerima unggahan.');
                    const result = await res.json();
                    if (result.status !== 'success' || !/^[\w-]{10,}$/.test(String(result.fileId || ''))) throw new Error(result.message || 'ID berkas Drive tidak valid.');
                    // Hanya metadata kecil masuk courses; jangan simpan base64 di Firebase.
                    return { name: attachment.name, type: mimeType, fileId: String(result.fileId) };
                } finally { clearTimeout(timeout); }
            },

            removeAdminAttachment() {
                this._moduleAttachmentFile = null;
                this.state.tempAttachment = null;
                document.getElementById('f-attachment').value = '';
                document.getElementById('f-attachment-name').innerText = 'Belum ada file';
                document.getElementById('btn-remove-attachment').classList.add('hidden');
            },

            populateCopyTargets() {
                const sel = document.getElementById('f-copy-from'); if (!sel) return;
                const prev = sel.value;
                const label = v => {
                    const n = (v.visibility.studentNisns || []);
                    const kelas = [...new Set(n.map(x => { const u = this.state.users.find(u => u.nisn === x); return u ? (u.kelas || '-') : null; }).filter(Boolean))].sort();
                    return `${n.length} siswa${kelas.length ? ' · ' + kelas.join(', ') : ''}`;
                };
                const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
                const hasSel = x => x.visibility && x.visibility.mode === 'selected' && (x.visibility.studentNisns || []).length;
                const mods = this.state.courses.filter(c => c.id !== this.state.editingCourseId && hasSel(c));
                const quizzes = (this.state.quizzes || []).filter(hasSel);
                let html = '<option value="">- Pilih sumber -</option>';
                if (mods.length) html += '<optgroup label="Modul">' + mods.map(c => `<option value="m:${c.id}">${esc(c.title)} (${label(c)})</option>`).join('') + '</optgroup>';
                if (quizzes.length) html += '<optgroup label="Kuis">' + quizzes.map(q => `<option value="q:${q.id}">${esc(q.title)} (${label(q)})</option>`).join('') + '</optgroup>';
                if (!mods.length && !quizzes.length) html = '<option value="">Belum ada modul/kuis dengan siswa tertentu</option>';
                sel.innerHTML = html;
                if (prev) sel.value = prev;
            },
            copyTargetsFrom(mode) {
                const v = document.getElementById('f-copy-from').value;
                if (!v) { this.showToast('Pilih modul/kuis sumber dulu.', true); return; }
                const [kind, id] = v.split(':');
                const src = kind === 'q' ? (this.state.quizzes || []).find(x => String(x.id) === id) : this.state.courses.find(x => String(x.id) === id);
                if (!src || !src.visibility) { this.showToast('Sumber tidak ditemukan.', true); return; }
                // Hanya siswa yang masih terdaftar (yang sudah dihapus dilewati).
                const valid = (src.visibility.studentNisns || []).filter(n => this.state.users.some(u => u.nisn === n));
                this.state.tempTargetNisns = mode === 'add' ? [...new Set([...this.state.tempTargetNisns, ...valid])] : [...valid];
                this.renderStudentTargetOptions();
                this.showToast(`${valid.length} siswa disalin dari "${src.title}". Total terpilih: ${this.state.tempTargetNisns.length}.`);
            },

            renderClassDeadlines(course) {
                const box = document.getElementById('f-class-deadlines'); if (!box) return;
                const saved = {};
                ((course && course.classDeadlines) || []).forEach(x => { saved[x.kelas] = x; });
                const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                const kelas = [...new Set([...this.state.users.map(u => (u.kelas || '').trim()).filter(Boolean), ...Object.keys(saved)])]
                    .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
                box.innerHTML = kelas.length
                    ? kelas.map(k => { const v = saved[k] || {}; return `<div class="cd-row border border-amber-200 bg-white rounded-md p-1.5" data-kelas="${esc(k)}">
                        <span class="text-xs font-bold text-gray-700">${esc(k)}</span>
                        <div class="grid grid-cols-2 gap-1.5 mt-1">
                            <label class="text-[10px] text-gray-500">Mulai<input type="datetime-local" class="cs-start w-full border border-gray-300 rounded-md p-1 text-xs" value="${esc(v.start)}"></label>
                            <label class="text-[10px] text-gray-500">Tenggat (tanggal &amp; jam)<input type="datetime-local" class="cd-date w-full border border-gray-300 rounded-md p-1 text-xs" value="${esc(this.dlInput(v.date))}"></label>
                        </div></div>`; }).join('')
                    : '<p class="text-[10px] text-gray-500">Belum ada data kelas siswa.</p>';
            },

            toggleVisibilityMode() {
                const isSelected = document.getElementById('f-visibility-selected').checked;
                document.getElementById('f-student-target-wrapper').classList.toggle('hidden', !isSelected);
                if (isSelected) this.renderStudentTargetOptions();
            },

            onTargetCheckboxChange(nisn, checked) {
                if (checked) {
                    if (!this.state.tempTargetNisns.includes(nisn)) this.state.tempTargetNisns.push(nisn);
                } else {
                    this.state.tempTargetNisns = this.state.tempTargetNisns.filter(n => n !== nisn);
                }
                this.updateTargetCount();
            },

            selectClassCheckboxes(kelas) {
                this.state.users.filter(u => (u.kelas || 'Tanpa Kelas') === kelas).forEach(u => {
                    if (!this.state.tempTargetNisns.includes(u.nisn)) this.state.tempTargetNisns.push(u.nisn);
                });
                this.renderStudentTargetOptions();
            },
            clearClassCheckboxes(kelas) {
                const ids = new Set(this.state.users.filter(u => (u.kelas || 'Tanpa Kelas') === kelas).map(u => u.nisn));
                this.state.tempTargetNisns = this.state.tempTargetNisns.filter(n => !ids.has(n));
                this.renderStudentTargetOptions();
            },
            selectAllTargets() {
                this.state.tempTargetNisns = [...new Set([...this.state.tempTargetNisns, ...this.state.users.map(u => u.nisn)])];
                this.renderStudentTargetOptions();
            },
            clearAllTargets() {
                this.state.tempTargetNisns = [];
                this.renderStudentTargetOptions();
                this.showToast('Semua pilihan siswa dihapus. Silakan pilih ulang.');
            },
            updateTargetCount() {
                const el = document.getElementById('f-target-count');
                if (el) el.innerText = this.state.tempTargetNisns.length + ' siswa dipilih';
            },
            toggleClassCheckboxes(kelas) {
                const studentsInClass = this.state.users.filter(u => (u.kelas || 'Tanpa Kelas') === kelas);
                const allSelected = studentsInClass.length > 0 && studentsInClass.every(u => this.state.tempTargetNisns.includes(u.nisn));
                if (allSelected) {
                    this.state.tempTargetNisns = this.state.tempTargetNisns.filter(n => !studentsInClass.some(u => u.nisn === n));
                } else {
                    studentsInClass.forEach(u => {
                        if (!this.state.tempTargetNisns.includes(u.nisn)) this.state.tempTargetNisns.push(u.nisn);
                    });
                }
                this.renderStudentTargetOptions();
            },

            renderStudentTargetOptions() {
                this.populateCopyTargets();
                const listEl = document.getElementById('f-student-target-list');
                const query = (document.getElementById('f-student-search').value || '').toLowerCase();

                if (this.state.users.length === 0) {
                    listEl.innerHTML = '<p class="text-gray-400 text-xs p-2">Belum ada data siswa. Tambahkan siswa dulu di menu Manajemen Siswa.</p>';
                    return;
                }

                const groups = {};
                this.state.users.forEach(u => {
                    const kelas = u.kelas || 'Tanpa Kelas';
                    if (!groups[kelas]) groups[kelas] = [];
                    groups[kelas].push(u);
                });

                let html = '';
                Object.keys(groups).sort().forEach(kelas => {
                    const studentsInClass = groups[kelas].filter(u =>
                        u.nama.toLowerCase().includes(query) || kelas.toLowerCase().includes(query)
                    );
                    if (studentsInClass.length === 0) return;

                    html += `<div class="mb-2">
                        <div class="flex items-center justify-between bg-gray-100 px-2 py-1 rounded font-bold text-gray-700 text-xs">
                            <span>${kelas}</span>
                            <span class="flex gap-3">
                                <button type="button" onclick="app.selectClassCheckboxes('${kelas.replace(/'/g, "\\'")}')" class="text-brand-blue hover:underline font-semibold normal-case">Pilih Semua</button>
                                <button type="button" onclick="app.clearClassCheckboxes('${kelas.replace(/'/g, "\\'")}')" class="text-red-600 hover:underline font-semibold normal-case">Hapus Semua</button>
                            </span>
                        </div>`;
                    studentsInClass.forEach(u => {
                        const checked = this.state.tempTargetNisns.includes(u.nisn) ? 'checked' : '';
                        html += `<label class="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                            <input type="checkbox" class="f-target-student-checkbox" value="${u.nisn}" ${checked} onchange="app.onTargetCheckboxChange('${u.nisn}', this.checked)">
                            <span>${u.nama} <span class="text-gray-400 text-xs">(${u.nisn})</span></span>
                        </label>`;
                    });
                    html += `</div>`;
                });

                listEl.innerHTML = html || '<p class="text-gray-400 text-xs p-2">Tidak ada siswa yang cocok dengan pencarian.</p>';
                this.updateTargetCount();
            },

            async saveCourse() {
                if (this._moduleSaving) return;
                this.vtSelect(0);   // pastikan isi Video 1 ada di form sebelum membaca field
                const title = document.getElementById('f-title').value;
                const category = document.getElementById('f-category').value;
                const type = document.getElementById('f-type').value;
                const duration = document.getElementById('f-duration').value;
                const deadline = document.getElementById('f-deadline').value || null;
                const startAt = document.getElementById('f-start').value || null;
                const classDeadlines = [...document.querySelectorAll('#f-class-deadlines .cd-row')].map(r => ({
                    kelas: r.dataset.kelas,
                    date: r.querySelector('.cd-date').value || null,
                    start: r.querySelector('.cs-start').value || null
                })).filter(x => x.date || x.start);
                // Waktu mulai harus sebelum tenggat (umum dan per kelas).
                const eod = d => this.dlMs(d);
                const badStart = (label, st, dl) => (st && dl && this.startMs(st) >= eod(dl)) ? `${label}: waktu mulai harus sebelum tenggat.` : null;
                const startErr = badStart('Pengaturan umum', startAt, deadline)
                    || classDeadlines.map(x => badStart('Kelas ' + x.kelas, x.start || startAt, x.date || deadline)).find(Boolean);
                if (startErr) { this.showToast(startErr, true); return; }
                if (document.getElementById('f-auto-lock').checked && !deadline && !classDeadlines.some(x => x.date)) {
                    this.showToast('Isi tenggat umum atau tenggat per kelas dulu untuk memakai kunci otomatis.', true);
                    return;
                }
                const image = document.getElementById('f-image').value;
                let video = document.getElementById('f-video').value;
                const requireSummary = document.getElementById('f-require-summary').checked;
                const guide = document.getElementById('f-guide').value;
                const interactiveUrl = document.getElementById('f-interactive-url').value.trim() || null;
                const exercise = document.getElementById('f-exercise').value;

                if (!title || !category || !video || !guide || !exercise) {
                    this.showToast('Harap isi semua field wajib', true);
                    return;
                }

                const visibilityMode = document.getElementById('f-visibility-selected').checked ? 'selected' : 'all';
                let visibility = { mode: 'all', studentNisns: [] };
                if (visibilityMode === 'selected') {
                    if (this.state.tempTargetNisns.length === 0) {
                        this.showToast('Pilih minimal satu siswa, atau gunakan mode "Semua Siswa".', true);
                        return;
                    }
                    visibility = { mode: 'selected', studentNisns: [...this.state.tempTargetNisns] };
                }

                const embedUrl = this.normalizeVideoUrl(video);
                this.readVQ();
                const hasOpt = (x, k) => (x.options[k] || '').trim() || (x.optImgs && x.optImgs[k]);
                const videoQuestions = this.state.tempVQ.filter(x => (x.q.trim() || x.qImg) && (x.type === 'short' ? (x.ans || '').trim() : [0, 1, 2, 3, 4].filter(k => hasOpt(x, k)).length >= 2));
                if (videoQuestions.length && !this.ytId(embedUrl)) {
                    this.showToast('Soal interaktif di dalam video hanya bisa untuk link YouTube.', true);
                    return;
                }
                if (videoQuestions.some(x => x.type !== 'short' && !hasOpt(x, x.answer))) {
                    this.showToast('Jawaban benar pada salah satu soal video menunjuk pilihan yang kosong.', true);
                    return;
                }
                const videoFailMode = document.getElementById('f-vq-mode').value;
                const videoTitle = (document.getElementById('f-video-title').value || '').trim();
                const vqIds = list => (list || []).flatMap(x => [x.qImg, ...(x.optImgs || [])]).filter(Boolean).map(i => i.fileId);
                const mainStart = this.parseTime(document.getElementById('f-video-start').value);
                const mainEnd = this.parseTime(document.getElementById('f-video-end').value);
                if (Number.isNaN(mainStart) || Number.isNaN(mainEnd)) { this.showToast('Format waktu Video 1 salah. Gunakan menit:detik, contoh 1:30.', true); return; }
                if ((mainStart || mainEnd) && !this.ytId(embedUrl)) { this.showToast('Pemotongan waktu hanya untuk link YouTube (Video 1).', true); return; }
                const mainErr = this.checkVideoRange(1, mainStart, mainEnd, videoQuestions);
                if (mainErr) { this.showToast(mainErr, true); return; }
                // Video tambahan (Video 2, 3, ...)
                const extraVideos = [];
                for (let i = 1; i < this.state.tempVideos.length; i++) {
                    const t = this.state.tempVideos[i];
                    const url = this.normalizeVideoUrl((t.url || '').trim());
                    if (!url) { this.showToast('URL Video ' + (i + 1) + ' belum diisi.', true); this.vtLoad(i); return; }
                    const qs = (t.questions || []).filter(x => (x.q.trim() || x.qImg) && (x.type === 'short' ? (x.ans || '').trim() : [0, 1, 2, 3, 4].filter(k => hasOpt(x, k)).length >= 2));
                    if (qs.length && !this.ytId(url)) { this.showToast('Soal interaktif Video ' + (i + 1) + ' hanya bisa untuk link YouTube.', true); this.vtLoad(i); return; }
                    if (qs.some(x => x.type !== 'short' && !hasOpt(x, x.answer))) { this.showToast('Jawaban benar pada salah satu soal Video ' + (i + 1) + ' menunjuk pilihan yang kosong.', true); this.vtLoad(i); return; }
                    const st = this.parseTime(t.start), en = this.parseTime(t.end);
                    if (Number.isNaN(st) || Number.isNaN(en)) { this.showToast('Format waktu Video ' + (i + 1) + ' salah. Gunakan menit:detik, contoh 1:30.', true); this.vtLoad(i); return; }
                    if ((st || en) && !this.ytId(url)) { this.showToast('Pemotongan waktu hanya untuk link YouTube (Video ' + (i + 1) + ').', true); this.vtLoad(i); return; }
                    const err = this.checkVideoRange(i + 1, st, en, qs);
                    if (err) { this.showToast(err, true); this.vtLoad(i); return; }
                    extraVideos.push({ title: (t.title || '').trim(), url: url, videoQuestions: qs, failMode: t.failMode || 'start', start: st || null, end: en || null });
                }
                // Jika guru MENAMBAH video pada modul yang sudah dikerjakan: siswa yang sudah tuntas / sudah sampai Latihan
                // dilanjutkan ke video baru, dan status tuntasnya jadi "Belum Tuntas" sampai video baru selesai.
                let reopenList = [], reopenOldK = 0;
                if (this.state.editingCourseId) {
                    const prev = this.state.courses.find(c => c.id === this.state.editingCourseId);
                    if (prev) {
                        reopenOldK = this.getVideos(prev).length;
                        if (1 + extraVideos.length > reopenOldK) {
                            let pool = this.studentsPastVideos(prev, reopenOldK);
                            if (visibility.mode === 'selected') pool = pool.filter(n => visibility.studentNisns.includes(n));
                            reopenList = pool;
                        }
                    }
                    if (reopenList.length && !this.state.reopenConfirmed) {
                        this.showConfirm('Video Baru Ditambahkan',
                            reopenList.length + ' siswa sudah tuntas / sudah sampai tahap Latihan. Jika dilanjutkan, mereka akan otomatis dilanjutkan ke video baru saja (video lama tidak diulang), status di Rekap berubah menjadi Belum Tuntas sampai video baru selesai, dan tugas yang sudah dikumpulkan tetap tersimpan. Lanjutkan menyimpan?',
                            () => { this.state.reopenConfirmed = true; this.saveCourse(); });
                        return;
                    }
                }
                // Lampiran lama turut dipindahkan ketika modul ini disimpan ulang.
                const draftAttachment = this.state.tempAttachment;
                const draftId = this.state.editingCourseId;
                this._moduleSaving = true;
                const saveButton = document.getElementById('btn-save-course');
                saveButton.disabled = true;
                this.mulaiLoading('Menyimpan lampiran modul ke Drive...');
                try {
                    const uploaded = await this.uploadModuleAttachment(draftAttachment, this._moduleAttachmentFile, title);
                    if (this.state.tempAttachment !== draftAttachment || this.state.editingCourseId !== draftId) {
                        this.showToast('Form berubah selama unggahan. Periksa lampiran lalu simpan ulang.', true); return;
                    }
                    this.state.tempAttachment = uploaded;
                    this._moduleAttachmentFile = null;
                } catch (err) {
                    this.showToast('Modul belum disimpan: ' + (err.message || err) + '. Coba lagi saat koneksi stabil.', true);
                    return;
                } finally { this._moduleSaving = false; saveButton.disabled = false; this.akhiriLoading(); }
                this.state.reopenConfirmed = false;
                const allQ = (c) => [...(c.videoQuestions || []), ...((c.extraVideos || []).flatMap(v => v.videoQuestions || []))];
                if (this.state.editingCourseId) {
                    const old = this.state.courses.find(c => c.id === this.state.editingCourseId);
                    const keep = new Set(vqIds(allQ({ videoQuestions: videoQuestions, extraVideos: extraVideos })));
                    const orphan = vqIds(old ? allQ(old) : []).filter(id => !keep.has(id));
                    const toDel = orphan.filter(fid => !this.isFileShared(fid, this.state.editingCourseId));
                    if (toDel.length) this.deleteFilesFromDrive(toDel);
                }

                if (this.state.editingCourseId) {
                    const index = this.state.courses.findIndex(c => c.id === this.state.editingCourseId);
                    if (index > -1) {
                        if (reopenList.length) {
                            this.reopenForNewVideos(this.state.courses[index], reopenOldK, reopenList);
                        }
                        this.state.courses[index] = {
                            ...this.state.courses[index],
                            ...(reopenList.length ? { completedBy: (this.state.courses[index].completedBy || []).filter(n => !reopenList.includes(String(n))) } : {}),
                            title: title,
                            category: category,
                            type: type === 'Wajib' ? 'Compulsory' : 'Advanced',
                            thumbnail: image || `https://placehold.co/600x400/2563eb/ffffff?text=${encodeURIComponent(title)}`,
                            duration: duration,
                            deadline: deadline,
                            classDeadlines: classDeadlines,
                            startAt: startAt,
                            guide: guide,
                            interactiveUrl: interactiveUrl,
                            videoUrl: embedUrl,
                            videoQuestions: videoQuestions,
                            videoFailMode: videoFailMode,
                            videoTitle: videoTitle,
                            videoStart: mainStart || null,
                            videoEnd: mainEnd || null,
                            extraVideos: extraVideos,
                            requireSummary: requireSummary,
                            uploadSummary: document.getElementById('f-upload-summary').value,
                            uploadTask: document.getElementById('f-upload-task').value,
                            locked: document.getElementById('f-locked').checked,
                            autoLock: document.getElementById('f-auto-lock').checked,
                            reviewWhenLocked: document.getElementById('f-review-locked').checked,
                            exercise: exercise,
                            attachment: this.state.tempAttachment,
                            visibility: visibility
                        };
                        this.showToast(reopenList.length ? ('Modul diperbarui. ' + reopenList.length + ' siswa dilanjutkan ke video baru (status: Belum Tuntas).') : 'Modul diperbarui ke Cloud!');
                    }
                } else {
                    const newCourse = {
                        id: Date.now(),
                        title: title,
                        category: category,
                        type: type === 'Wajib' ? 'Compulsory' : 'Advanced',
                        thumbnail: image || `https://placehold.co/600x400/2563eb/ffffff?text=${encodeURIComponent(title)}`,
                        duration: duration,
                        deadline: deadline,
                        classDeadlines: classDeadlines,
                        startAt: startAt,
                        completedBy: [],
                        guide: guide,
                        interactiveUrl: interactiveUrl,
                        videoUrl: embedUrl,
                        videoQuestions: videoQuestions,
                        videoFailMode: videoFailMode,
                        videoTitle: videoTitle,
                        videoStart: mainStart || null,
                        videoEnd: mainEnd || null,
                        extraVideos: extraVideos,
                        requireSummary: requireSummary,
                            uploadSummary: document.getElementById('f-upload-summary').value,
                            uploadTask: document.getElementById('f-upload-task').value,
                            locked: document.getElementById('f-locked').checked,
                            autoLock: document.getElementById('f-auto-lock').checked,
                            reviewWhenLocked: document.getElementById('f-review-locked').checked,
                        exercise: exercise,
                        attachment: this.state.tempAttachment,
                        visibility: visibility
                    };
                    this.state.courses.unshift(newCourse);
                    this.showToast('Modul baru tersimpan di Cloud!');
                }

                this.saveCoursesToStorage();
                this.closeModals();
                this.goPage('modul');
            }
});
