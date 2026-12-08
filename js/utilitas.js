// MathEdu Fase 3 — utilitas
Object.assign(app, {
showConfirm(title, message, actionCallback) {
                document.getElementById('confirm-title').innerText = title;
                document.getElementById('confirm-message').innerText = message;
                this.state.confirmAction = actionCallback;
                
                const btnYes = document.getElementById('btn-confirm-yes');
                const newBtn = btnYes.cloneNode(true);
                btnYes.parentNode.replaceChild(newBtn, btnYes);
                
                newBtn.addEventListener('click', () => {
                    if (this.state.confirmAction) this.state.confirmAction();
                    this.closeConfirmModal();
                });

                document.getElementById('modal-confirm').classList.remove('hidden');
            },

            closeConfirmModal() {
                document.getElementById('modal-confirm').classList.add('hidden');
                this.state.confirmAction = null;
            },

            confirmDeleteCourse(id) {
                this.showConfirm(
                    "Hapus Modul", 
                    "Yakin menghapus modul ini secara permanen? Semua file tugas/rangkuman siswa di modul ini akan dihapus dari Drive. Riwayat nilai & status tuntas akan diarsipkan lebih dulu supaya tidak ikut hilang.", 
                    async () => {
                        const course = this.state.courses.find(c => c.id === id);
                        if (!course) return;

                        // Arsipkan ringkasan nilai SEBELUM modul & filenya dihapus.
                        database.ref('gradeArchive').push({
                            courseTitle: course.title,
                            category: course.category || '',
                            completedBy: course.completedBy || [],
                            deletedAt: new Date().toISOString()
                        });

                        // Kumpulkan semua fileId dari submissions modul ini untuk dihapus dari Drive.
                        const fileIdsToDelete = [];
                        if (course.submissions) {
                            Object.values(course.submissions).forEach(byType => {
                                ['tugas', 'rangkuman'].forEach(type => {
                                    const sub = byType[type];
                                    if (sub) {
                                        const fid = this.getSubmissionFileId(sub);
                                        if (fid) fileIdsToDelete.push(fid);
                                    }
                                });
                            });
                        }
                        [...(course.videoQuestions || []), ...((course.extraVideos || []).flatMap(v => v.videoQuestions || []))].forEach(x => [x.qImg, ...(x.optImgs || [])].forEach(im => { if (im && im.fileId) fileIdsToDelete.push(im.fileId); }));
                        const safeToDelete = fileIdsToDelete.filter(fid => !this.isFileShared(fid, id));   // jangan hapus file yang dipakai salinan modul
                        if (safeToDelete.length > 0) {
                            await this.deleteFilesFromDrive(safeToDelete);
                        }

                        this.state.courses = this.state.courses.filter(c => c.id !== id);
                        this.saveCoursesToStorage();
                        this.showToast('Modul dihapus. Nilai diarsipkan, file di Drive dipindah ke Trash.');
                    }
                );
            },

            // Membersihkan seluruh jejak satu NISN dari semua modul (submissions,
            // completedBy, daftar visibility) TANPA menyentuh Firebase - hanya memodifikasi
            // this.state.courses di memori. Mengembalikan daftar fileId Drive yang perlu dihapus.
            // Dipakai baik untuk hapus satu siswa maupun hapus massal per kelas.
            purgeStudentDataFromCourses(nisn) {
                const fileIdsToDelete = [];
                this.state.courses.forEach(course => {
                    if (course.submissions && course.submissions[nisn]) {
                        ['tugas', 'rangkuman'].forEach(type => {
                            const sub = course.submissions[nisn][type];
                            if (sub) {
                                const fid = this.getSubmissionFileId(sub);
                                if (fid) fileIdsToDelete.push(fid);
                            }
                        });
                        delete course.submissions[nisn];
                    }
                    if (course.completedBy) {
                        course.completedBy = course.completedBy.filter(n => n !== nisn);
                    }
                    if (course.visibility && course.visibility.studentNisns) {
                        course.visibility.studentNisns = course.visibility.studentNisns.filter(n => n !== nisn);
                    }
                    ['stepProgress', 'videoProgress', 'videoPartial'].forEach(k => {
                        if (course[k] && course[k][nisn] !== undefined) delete course[k][nisn];
                    });
                });
                try { database.ref('progress/' + nisn).remove(); if (this.state.progress) delete this.state.progress[nisn]; } catch (e) {}
                return fileIdsToDelete;
            },

            // Hapus sisa progres (checkpoint & video) milik NISN tertentu, tanpa menyentuh data lain.
            clearProgressForNisn(nisn) {
                try { database.ref('progress/' + nisn).remove(); if (this.state.progress) delete this.state.progress[nisn]; } catch (e) {}
                let changed = false;
                this.state.courses.forEach(course => {
                    ['stepProgress', 'videoProgress', 'videoPartial'].forEach(k => {
                        if (course[k] && course[k][nisn] !== undefined) { delete course[k][nisn]; changed = true; }
                    });
                });
                if (changed) this.saveCoursesToStorage();
            },

            // Sama seperti purgeStudentDataFromCourses tapi untuk node 'quizzes' yang terpisah:
            // menghapus hasil kuis siswa & mencoret dia dari target visibility kuis tertentu.
            purgeStudentDataFromQuizzes(nisn) {
                this.state.quizzes.forEach(quiz => {
                    if (quiz.results && quiz.results[nisn]) {
                        delete quiz.results[nisn];
                    }
                    if (quiz.visibility && quiz.visibility.studentNisns) {
                        quiz.visibility.studentNisns = quiz.visibility.studentNisns.filter(n => n !== nisn);
                    }
                });
            },

            confirmDeleteStudent(nisn) {
                this.showConfirm(
                    "Hapus Siswa", 
                    `Yakin menghapus siswa (${nisn})? Seluruh riwayat modul, file tugas/rangkuman di Drive, dan nilai kuis siswa ini di SEMUA modul akan ikut terhapus permanen.`, 
                    async () => {
                        const fileIdsToDelete = this.purgeStudentDataFromCourses(nisn);
                        this.purgeStudentDataFromQuizzes(nisn);

                        if (fileIdsToDelete.length > 0) {
                            await this.deleteFilesFromDrive(fileIdsToDelete);
                        }
                        this.saveCoursesToStorage();
                        this.saveQuizzesToStorage();

                        this.state.users = this.state.users.filter(u => u.nisn !== nisn);
                        this.saveUsersToStorage();

                        this.showToast('Siswa & seluruh riwayat datanya dihapus.');
                    }
                );
            },

            populateBulkDeleteClassDropdown() {
                const select = document.getElementById('bulk-delete-kelas-select');
                if (!select) return;
                const classes = [...new Set(this.state.users.map(u => u.kelas).filter(k => k))].sort();
                const currentVal = select.value;
                select.innerHTML = '<option value="">-- Pilih Kelas --</option>' + classes.map(k => `<option value="${k.replace(/"/g, '&quot;')}">${k}</option>`).join('');
                if (classes.includes(currentVal)) select.value = currentVal;
            },

            confirmBulkDeleteByClass() {
                const kelas = document.getElementById('bulk-delete-kelas-select').value;
                if (!kelas) {
                    this.showToast('Pilih kelas yang ingin dihapus dulu.', true);
                    return;
                }

                const studentsInClass = this.state.users.filter(u => u.kelas === kelas);
                if (studentsInClass.length === 0) {
                    this.showToast('Tidak ada siswa di kelas ini.', true);
                    return;
                }

                this.showConfirm(
                    "Hapus Semua Siswa di Kelas Ini",
                    `Yakin menghapus SEMUA ${studentsInClass.length} siswa di kelas "${kelas}"? Seluruh riwayat modul, file di Drive, dan nilai kuis mereka di SEMUA modul akan ikut terhapus permanen. Tindakan ini tidak bisa dibatalkan.`,
                    async () => {
                        let allFileIds = [];
                        studentsInClass.forEach(u => {
                            allFileIds = allFileIds.concat(this.purgeStudentDataFromCourses(u.nisn));
                            this.purgeStudentDataFromQuizzes(u.nisn);
                        });

                        if (allFileIds.length > 0) {
                            await this.deleteFilesFromDrive(allFileIds);
                        }
                        this.saveCoursesToStorage();
                        this.saveQuizzesToStorage();

                        const nisnsToRemove = new Set(studentsInClass.map(u => u.nisn));
                        this.state.users = this.state.users.filter(u => !nisnsToRemove.has(u.nisn));
                        this.saveUsersToStorage();

                        this.showToast(`${studentsInClass.length} siswa di kelas "${kelas}" berhasil dihapus.`);
                    }
                );
            },

            confirmResetPassword(nisn) {
                this.showConfirm(
                    "Reset Password", 
                    `Kembalikan password (${nisn}) ke default (123456)?`, 
                    async () => {
                        const userIndex = this.state.users.findIndex(u => u.nisn === nisn);
                        if(userIndex > -1) {
                            this.state.users[userIndex].password = await this.hashPassword('123456');
                            this.saveUsersToStorage();
                            this.showToast('Password direset di Cloud.');
                        }
                    }
                );
            },

            closeModals() {
                document.getElementById('modal-login').classList.add('hidden');
                document.getElementById('modal-students').classList.add('hidden');
                document.getElementById('modal-course-form').classList.add('hidden');
                document.getElementById('modal-password').classList.add('hidden');
                document.getElementById('modal-reports').classList.add('hidden');
                document.getElementById('modal-grades').classList.add('hidden');
                document.getElementById('modal-ujian-tarik').classList.add('hidden');
                document.getElementById('modal-ujian-login').classList.add('hidden');
                document.getElementById('modal-announcements').classList.add('hidden');
                document.getElementById('modal-grade-archive').classList.add('hidden');
                document.getElementById('modal-quiz-form').classList.add('hidden');
                document.getElementById('modal-quiz-results').classList.add('hidden');
                document.getElementById('modal-edit-student').classList.add('hidden');
                document.getElementById('modal-jadwal').classList.add('hidden');
                document.getElementById('modal-penilaian').classList.add('hidden');
                this.closeConfirmModal();
                if (this.state.forcePw) document.getElementById('modal-password').classList.remove('hidden');
            },

            showToast(message, isError = false) {
                const toast = document.getElementById('toast');
                const icon = document.getElementById('toast-icon');
                
                document.getElementById('toast-message').innerHTML = message;
                
                if (isError) {
                    toast.className = 'fixed bottom-5 right-5 transform translate-y-0 opacity-100 transition-all duration-300 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-lg text-white font-medium bg-red-500';
                    icon.className = 'fa-solid fa-triangle-exclamation text-xl';
                } else {
                    toast.className = 'fixed bottom-5 right-5 transform translate-y-0 opacity-100 transition-all duration-300 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-lg text-white font-medium bg-gray-800';
                    icon.className = 'fa-solid fa-check-circle text-xl text-brand-green';
                }

                setTimeout(() => {
                    toast.classList.replace('translate-y-0', 'translate-y-20');
                    toast.classList.replace('opacity-100', 'opacity-0');
                }, 3500);
            },

            installPwa() {
                if (!window.deferredInstallPrompt) return;
                window.deferredInstallPrompt.prompt();
                window.deferredInstallPrompt.userChoice.then(() => {
                    window.deferredInstallPrompt = null;
                    document.getElementById('btn-install-pwa').classList.add('hidden');
                });
            }
});
