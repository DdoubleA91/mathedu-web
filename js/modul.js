// MathEdu Fase 3 — modul
Object.assign(app, {
renderCourses() {
                const grid = document.getElementById('course-grid');
                grid.innerHTML = '';
                
                const searchQuery = document.getElementById('search-input').value.toLowerCase();
                const filtered = this.state.courses.filter(c => {
                    const matchesSearch = c.title.toLowerCase().includes(searchQuery) || c.category.toLowerCase().includes(searchQuery);
                    if (!matchesSearch) return false;
                    if (this.isLockedForCurrentUser(c)) return false;   // modul terkunci disembunyikan dari siswa

                    if (this.state.role === 'student' && this.state.currentUser && c.visibility && c.visibility.mode === 'selected') {
                        return (c.visibility.studentNisns || []).includes(this.state.currentUser.nisn);
                    }
                    return true;
                });

                if (this.state.role === 'admin') filtered.sort((x, y) => (this.isCourseLocked(x) ? 1 : 0) - (this.isCourseLocked(y) ? 1 : 0));   // modul terkunci di urutan akhir

                if (filtered.length === 0) {
                    grid.innerHTML = `<div class="col-span-full text-center py-10 text-gray-500">Tidak ada materi yang ditemukan.</div>`;
                    return;
                }

                filtered.forEach(course => {
                    const typeColor = course.type === 'Compulsory' ? 'bg-red-500' : 'bg-brand-blue';
                    const typeText = course.type === 'Compulsory' ? 'Wajib' : 'Peminatan';
                    
                    let isCompleted = false;
                    let badgeCompleted = '';
                    if (this.state.role === 'student' && this.state.currentUser) {
                        isCompleted = (course.completedBy || []).includes(this.state.currentUser.nisn);
                        if (isCompleted) {
                            badgeCompleted = `<div class="absolute top-3 right-3 bg-brand-green text-white text-xs font-bold px-2 py-1 rounded shadow-sm z-10"><i class="fa-solid fa-check"></i> Selesai</div>`;
                        }
                    }

                    let learnersCount = (course.completedBy || []).length;
                    if (course.visibility && course.visibility.mode === 'selected') {
                        // Hanya hitung siswa target saat ini (siswa angkatan lama tidak ikut terhitung).
                        learnersCount = (course.completedBy || []).filter(n => (course.visibility.studentNisns || []).includes(n)).length;
                    }
                    const lockBadge = (this.isCourseLocked(course) && this.state.role === 'admin') ? `<div class="absolute top-3 right-3 bg-gray-800 text-white text-xs font-bold px-2 py-1 rounded shadow-sm z-10"><i class="fa-solid fa-lock"></i> ${course.locked ? 'Terkunci' : 'Terkunci otomatis'}</div>` : '';
                    let visibilityBadge = '';
                    if (this.state.role === 'admin' && course.visibility && course.visibility.mode === 'selected') {
                        const targetCount = (course.visibility.studentNisns || []).length;
                        visibilityBadge = `<span class="flex items-center gap-1 text-purple-600"><i class="fa-solid fa-user-lock"></i> ${targetCount} Siswa Terpilih</span>`;
                    }
                    let deadlineBadgeHtml = '';
                    const myDl = this.myDeadline(course);
                    if (this.state.role === 'admin' && (course.classDeadlines || []).some(x => x.date)) {
                        deadlineBadgeHtml = `<div class="text-[10px] font-bold px-2 py-1 rounded inline-flex items-center gap-1 mb-2 bg-amber-50 text-amber-700"><i class="fa-solid fa-calendar-check"></i> Tenggat per kelas (${course.classDeadlines.filter(x => x.date).length} kelas)</div>`;
                    } else if (myDl && !isCompleted) {
                        const status = this.getDeadlineStatus(myDl);
                        if (status) {
                            deadlineBadgeHtml = `<div class="text-[10px] font-bold px-2 py-1 rounded inline-flex items-center gap-1 mb-2 ${status.cls}"><i class="fa-solid fa-calendar-days"></i> ${status.text}</div>`;
                        }
                    }
                    let actionButtons = `<button onclick="app.openCourse(${course.id})" class="bg-brand-orange hover:bg-orange-600 text-white font-bold py-2 px-4 rounded-lg text-sm w-full transition shadow-sm"><i class="fa-solid fa-${isCompleted ? 'check-double' : 'eye'} mr-1"></i> ${isCompleted ? 'Lihat Review' : 'Mulai / Lanjutkan'}</button>`;
                    if (this.state.role === 'admin' && (course.startAt || (course.classDeadlines || []).some(x => x.start))) {
                        deadlineBadgeHtml += `<div class="text-[10px] font-bold px-2 py-1 rounded inline-flex items-center gap-1 mb-2 ml-1 bg-blue-50 text-blue-700"><i class="fa-solid fa-hourglass-start"></i> Mulai terjadwal</div>`;
                    }
                    if (this.isNotStarted(course)) {
                        deadlineBadgeHtml = `<div class="text-[10px] font-bold px-2 py-1 rounded inline-flex items-center gap-1 mb-2 bg-blue-50 text-blue-700"><i class="fa-solid fa-hourglass-start"></i> Dibuka ${this.fmtStart(this.myStart(course))}</div>`;
                        actionButtons = `<button disabled class="bg-gray-200 text-gray-500 font-bold py-2 px-4 rounded-lg text-sm w-full cursor-not-allowed"><i class="fa-solid fa-hourglass-start mr-1"></i> Belum dibuka</button>`;
                    }
                    
                    if (this.state.role === 'admin') {
                        actionButtons = `
                            <div class="flex gap-2">
                                <button onclick="app.openCourse(${course.id})" class="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-3 rounded-lg text-sm flex-grow transition" title="Lihat"><i class="fa-solid fa-eye"></i></button>
                                <button onclick="app.toggleLock(${course.id})" class="${this.isCourseLocked(course) ? 'bg-yellow-100 hover:bg-yellow-200 text-yellow-700' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'} font-bold py-2 px-3 rounded-lg text-sm transition" title="${this.isCourseLocked(course) ? 'Buka kunci' : 'Kunci modul'}"><i class="fa-solid fa-${this.isCourseLocked(course) ? 'lock-open' : 'lock'}"></i></button>
                                <button onclick="app.copyCourse(${course.id})" class="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-3 rounded-lg text-sm transition" title="Salin modul"><i class="fa-solid fa-copy"></i></button>
                                <button onclick="app.openEditModal(${course.id})" class="bg-blue-100 hover:bg-blue-200 text-brand-blue font-bold py-2 px-3 rounded-lg text-sm transition" title="Edit"><i class="fa-solid fa-pen"></i></button>
                                <button onclick="app.confirmDeleteCourse(${course.id})" class="bg-red-100 hover:bg-red-200 text-red-600 font-bold py-2 px-3 rounded-lg text-sm transition" title="Hapus"><i class="fa-solid fa-trash"></i></button>
                            </div>
                        `;
                    }

                    grid.innerHTML += `
                        <div class="bg-white rounded-2xl shadow-sm hover:shadow-xl transition-shadow duration-300 border border-gray-100 overflow-hidden flex flex-col h-full group relative ${this.isCourseLocked(course) ? 'opacity-60' : ''}">
                            ${badgeCompleted}${lockBadge}${(this.isCourseLocked(course) && this.canReviewLocked(course)) ? '<div class="absolute bottom-3 left-3 bg-gray-800 text-white text-xs font-bold px-2 py-1 rounded shadow-sm z-10"><i class="fa-solid fa-lock"></i> Terkunci - hanya tinjau</div>' : ''}
                            <div class="h-40 overflow-hidden relative">
                                <div class="absolute top-3 left-3 ${typeColor} text-white text-[10px] font-bold px-2 py-1 rounded shadow-sm z-10">${typeText}</div>
                                <img src="${course.thumbnail}" alt="${course.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
                            </div>
                            <div class="p-5 flex flex-col flex-grow">
                                <div class="flex justify-between items-start mb-2">
                                    <span class="bg-blue-50 text-brand-blue text-[10px] font-bold px-2 py-1 rounded border border-blue-100 truncate max-w-[70%]">${course.category}</span>
                                    <span class="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-1 rounded"><i class="fa-regular fa-clock"></i> ${course.duration || '-'}</span>
                                </div>
                                ${deadlineBadgeHtml}
                                <h3 class="font-bold text-lg text-gray-800 mb-4 line-clamp-2">${course.title}</h3>
                                
                                <div class="mt-auto pt-4 border-t border-gray-50 flex justify-between items-center mb-4 text-xs text-gray-500">
                                    <span class="flex items-center gap-1"><i class="fa-solid fa-user-graduate"></i> ${learnersCount} Siswa Selesai</span>
                                    <div class="flex items-center gap-2">${visibilityBadge}</div>
                                </div>
                                
                                ${actionButtons}
                            </div>
                        </div>
                    `;
                });

                this.updateStudentProgressBanner();
            },

            updateStudentProgressBanner() {
                const banner = document.getElementById('student-progress-banner');
                if (this.state.role !== 'student' || !this.state.currentUser) {
                    banner.classList.add('hidden');
                    return;
                }

                const nisn = this.state.currentUser.nisn;
                const visibleCourses = this.state.courses.filter(c => {
                    if (this.isLockedForCurrentUser(c)) return false;
                    if (this.isNotStarted(c)) return false;
                    if (c.visibility && c.visibility.mode === 'selected') {
                        return (c.visibility.studentNisns || []).includes(nisn);
                    }
                    return true;
                });

                const total = visibleCourses.length;
                const doneCount = visibleCourses.filter(c => (c.completedBy || []).includes(nisn)).length;
                const percentage = total > 0 ? Math.round((doneCount / total) * 100) : 0;

                document.getElementById('progress-summary-text').innerText = `${doneCount} dari ${total} modul selesai`;
                document.getElementById('progress-summary-bar').style.width = `${percentage}%`;

                const nextCourse = visibleCourses.find(c => !(c.completedBy || []).includes(nisn));
                const continueBtn = document.getElementById('btn-continue-course');
                if (nextCourse) {
                    continueBtn.classList.remove('hidden');
                    continueBtn.onclick = () => this.openCourse(nextCourse.id);
                } else {
                    continueBtn.classList.add('hidden');
                }

                banner.classList.toggle('hidden', total === 0);
            },

            openCourse(id) {
                if (this.state.role === 'guest') {
                    this.showToast('Harap login terlebih dahulu.', true);
                    this.openLoginModal();
                    return;
                }

                const course = this.state.courses.find(c => c.id === id);
                if (!course) return;
                if (this.isNotStarted(course)) {
                    this.showToast('Modul ini baru dibuka ' + this.fmtStart(this.myStart(course)) + '.', true);
                    return;
                }
                if (this.isLockedForCurrentUser(course)) {
                    this.showToast(course.locked ? 'Modul ini sedang dikunci oleh Guru.' : 'Waktu pengerjaan modul ini sudah berakhir.', true);
                    return;
                }

                this.state.activeCourseId = id;

                // Cek submission yang sudah pernah dikirim sebelumnya (rangkuman/tugas),
                // supaya siswa yang sempat keluar sebelum modul selesai tidak dipaksa
                // upload ulang atau mengulang dari step 1.
                const nisnForResume = this.state.currentUser ? this.state.currentUser.nisn : null;
                const existingSub = (nisnForResume && course.submissions && course.submissions[nisnForResume]) || {};
                this.state.isSummaryUploaded = !!existingSub.rangkuman;
                this.state.isExerciseUploaded = !!existingSub.tugas;
                
                // Cek status tuntas siswa
                let isCompleted = false;
                if (this.state.role === 'student' && this.state.currentUser) {
                    isCompleted = (course.completedBy || []).includes(this.state.currentUser.nisn);
                }

                // Siswa yang sudah tuntas (dan guru) boleh berpindah bebas antar checkpoint.
                this.state.reviewNav = isCompleted || this.state.role === 'admin';
                this.state.lastStep = null;
                this.state.lastKind = null;
                this.renderStepper(course);

                document.getElementById('learn-title').innerText = course.title;
                const deadlineEl = document.getElementById('learn-deadline-info');
                const myDl = this.myDeadline(course);
                if (this.state.role === 'admin' && (course.classDeadlines || []).some(x => x.date)) {
                    const fd = d => this.fmtDl(d, false);
                    const parts = course.classDeadlines.filter(x => x.date).map(x => `${x.kelas}: ${fd(x.date)}`);
                    if (course.deadline) parts.push(`lainnya: ${fd(course.deadline)}`);
                    deadlineEl.innerHTML = '<i class="fa-solid fa-calendar-days mr-1"></i> Tenggat per kelas - ' + parts.join(' | ');
                    deadlineEl.className = 'text-xs font-bold mt-2 px-2 py-1 rounded inline-block bg-amber-50 text-amber-700';
                } else if (myDl && !isCompleted) {
                    const status = this.getDeadlineStatus(myDl);
                    const formattedDate = this.fmtDl(myDl, true, true);
                    deadlineEl.innerHTML = `<i class="fa-solid fa-calendar-days mr-1"></i> Tenggat: ${formattedDate} (${status.text})`;
                    deadlineEl.className = `text-xs font-bold mt-2 px-2 py-1 rounded inline-block ${status.cls}`;
                } else {
                    deadlineEl.classList.add('hidden');
                }
                document.getElementById('learn-category').innerText = course.category;
                document.getElementById('learn-guide').innerText = course.guide;
                const interactiveContainer = document.getElementById('learn-interactive-container');
                const interactiveFrame = document.getElementById('learn-interactive-frame');
                if (course.interactiveUrl) {
                    interactiveFrame.src = course.interactiveUrl;
                    interactiveContainer.classList.remove('hidden');
                } else {
                    interactiveFrame.src = '';
                    interactiveContainer.classList.add('hidden');
                }
                document.getElementById('learn-exercise').innerText = course.exercise;
                
                this.ivDestroy();
                this.state.videoDone = true;
                this.state.shownVideo = null;
                document.getElementById('learn-video').src = '';

                this.applyUploadModes(course);
                const summarySection = document.getElementById('summary-upload-section');
                if (course.requireSummary) summarySection.classList.remove('hidden');
                else summarySection.classList.add('hidden');

                // Konversi PDF Data URL menjadi Blob URL agar bisa dibaca di iframe Mobile
                const attachmentContainer = document.getElementById('learn-exercise-attachment');
                attachmentContainer.innerHTML = ''; 
                if (course.attachment) {
                    let embedHtml = '';
                    const fid = /^[\w-]{10,}$/.test(String(course.attachment.fileId || '')) ? String(course.attachment.fileId) : '';
                    let safeUrl = fid
                        ? (course.attachment.type.includes('pdf') ? 'https://drive.google.com/file/d/' + fid + '/preview' : 'https://drive.google.com/thumbnail?id=' + fid + '&sz=w1600')
                        : (course.attachment.dataUrl || '');
                    const downloadUrl = fid ? 'https://drive.google.com/uc?export=download&id=' + fid : safeUrl;

                    // Mengakali pemblokiran render iframe base64 di mobile
                    if (safeUrl.startsWith('data:application/pdf')) {
                        try {
                            const byteCharacters = atob(safeUrl.split(',')[1]);
                            const byteNumbers = new Array(byteCharacters.length);
                            for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
                            const byteArray = new Uint8Array(byteNumbers);
                            const blob = new Blob([byteArray], {type: 'application/pdf'});
                            safeUrl = URL.createObjectURL(blob);
                        } catch(e) { console.error("Error creating Blob URL", e); }
                    }

                    if (course.attachment.type.includes('pdf')) {
                        embedHtml = `
                            <div class="border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm mt-3 fade-in">
                                <div class="bg-gray-100 px-4 py-2 border-b border-gray-200 text-sm font-semibold flex items-center justify-between">
                                    <span class="text-gray-700 flex items-center gap-2"><i class="fa-solid fa-file-pdf text-red-500 text-lg"></i> <span class="truncate max-w-[200px] md:max-w-xs">${course.attachment.name}</span></span>
                                    <a href="${downloadUrl}" target="_blank" rel="noopener" download="${course.attachment.name}" class="text-brand-blue hover:text-blue-800 font-bold text-xs flex items-center gap-1 bg-blue-50 px-3 py-1 rounded-full"><i class="fa-solid fa-download"></i> Unduh</a>
                                </div>
                                <iframe src="${safeUrl}#toolbar=0" class="w-full h-[400px] md:h-[600px]" frameborder="0"></iframe>
                            </div>
                        `;
                    } else if (course.attachment.type.includes('image')) {
                        embedHtml = `
                            <div class="border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm mt-3 fade-in inline-block">
                                <div class="bg-gray-100 px-4 py-2 border-b border-gray-200 text-sm font-semibold flex items-center justify-between">
                                    <span class="text-gray-700 flex items-center gap-2"><i class="fa-solid fa-file-image text-brand-blue text-lg"></i> <span class="truncate max-w-[200px]">${course.attachment.name}</span></span>
                                    <a href="${downloadUrl}" target="_blank" rel="noopener" download="${course.attachment.name}" class="text-brand-blue hover:text-blue-800 font-bold text-xs flex items-center gap-1 bg-blue-50 px-3 py-1 rounded-full"><i class="fa-solid fa-download"></i> Unduh</a>
                                </div>
                                <img src="${safeUrl}" alt="Lampiran Tugas" class="max-w-full h-auto max-h-[600px] block">
                            </div>
                        `;
                    }
                    attachmentContainer.innerHTML = embedHtml;
                }

                document.getElementById('view-dashboard').classList.add('hidden');
                document.getElementById('view-learning').classList.remove('hidden');

                // JIKA MODUL SUDAH SELESAI
                if (isCompleted) {
                    this.state.isSummaryUploaded = true;
                    this.state.isExerciseUploaded = true;
                    
                    document.getElementById('learn-completed-banner').classList.remove('hidden');
                    document.getElementById('learn-container').classList.replace('rounded-t-2xl', 'rounded-t-none');
                    
                    document.getElementById('learn-review-input').value = "Modul telah diselesaikan.";
                    document.getElementById('learn-review-input').disabled = true;
                    
                    document.getElementById('btn-summary-upload').classList.add('hidden');
                    document.getElementById('btn-student-upload').classList.add('hidden');
                    document.getElementById('review-info-box').classList.add('hidden');
                    
                    document.getElementById('btn-finish').innerHTML = '<i class="fa-solid fa-arrow-left"></i> Kembali ke Dashboard';
                    
                    this.state.activeStep = this.stepInfo(course).review; // Langsung loncat ke Review
                    this.updateStepUI();
                } else {
                    // RESUME UNTUK MODUL BELUM SELESAI: lompat ke step sesuai submission yang sudah ada,
                    // jangan selalu paksa mulai dari step 1.
                    const info = this.stepInfo(course);
                    const prog = nisnForResume ? this.getProg(nisnForResume, course) : { step: 1, vDone: [], parts: [] };
                    // Video berpertanyaan yang belum tuntas menahan siswa di checkpoint video itu.
                    const vids = this.getVideos(course);
                    let firstUndone = -1;
                    for (let i = 0; i < vids.length; i++) {
                        if (vids[i].qs.length && this.ytId(vids[i].url) && !(prog.vDone && prog.vDone[i]) && (!this.state.isExerciseUploaded || prog.reopen)) { firstUndone = i; break; }
                    }
                    // Mulai dari Checkpoint 1. Naik hanya berdasarkan progres milik siswa ini sendiri
                    // atau bukti nyata berupa file yang sudah ia kumpulkan.
                    let resumeStep = prog.step;
                    const reopenPending = !!(prog.reopen && (prog.vDone || []).some(x => !x));   // ada video baru yang belum ditonton
                    if (this.state.isExerciseUploaded && !reopenPending) resumeStep = Math.max(resumeStep, info.review);
                    else if (this.state.isSummaryUploaded) resumeStep = Math.max(resumeStep, 2);
                    if (firstUndone >= 0) resumeStep = Math.min(resumeStep, 2 + firstUndone);
                    this.state.activeStep = Math.min(Math.max(resumeStep, 1), info.total);
                    document.getElementById('learn-completed-banner').classList.add('hidden');
                    document.getElementById('learn-container').classList.replace('rounded-t-none', 'rounded-t-2xl');
                    
                    document.getElementById('learn-review-input').value = ''; 
                    document.getElementById('learn-review-input').disabled = false;
                    
                    // Rangkuman: tampilkan status "sudah terkirim" kalau memang sudah pernah upload.
                    if (this.state.isSummaryUploaded && existingSub.rangkuman) {
                        document.getElementById('summary-upload-name').innerHTML = `<i class="fa-solid fa-check mr-1"></i> Terkirim: <a href="${existingSub.rangkuman.fileUrl}" target="_blank" class="underline text-brand-blue">Lihat File</a>`;
                        document.getElementById('summary-upload-name').classList.remove('hidden');
                        document.getElementById('btn-summary-upload').classList.add('hidden');
                    } else {
                        document.getElementById('summary-upload-name').classList.add('hidden');
                        document.getElementById('summary-upload').value = '';
                        document.getElementById('btn-summary-upload').classList.remove('hidden');
                    }

                    // Tugas: tampilkan status "sudah terkirim" kalau memang sudah pernah upload.
                    if (this.state.isExerciseUploaded && existingSub.tugas) {
                        document.getElementById('student-upload-name').innerHTML = `<i class="fa-solid fa-check mr-1"></i> Berhasil Terkirim! <a href="${existingSub.tugas.fileUrl}" target="_blank" class="underline text-brand-blue">Lihat File</a>`;
                        document.getElementById('student-upload-name').classList.remove('hidden');
                        document.getElementById('btn-student-upload').classList.add('hidden');
                    } else {
                        document.getElementById('student-upload-name').classList.add('hidden');
                        document.getElementById('student-upload').value = '';
                        document.getElementById('btn-student-upload').classList.remove('hidden');
                    }

                    document.getElementById('review-info-box').classList.remove('hidden');
                    
                    document.getElementById('btn-finish').innerHTML = '<i class="fa-solid fa-flag-checkered"></i> Selesaikan Materi';
                    
                    this.updateStepUI();
                }
                
                this.renderDiscussion(course.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
});
