// MathEdu Fase 3 — kuis
Object.assign(app, {
switchDashboardTab(tab) {
                this.state.dashboardTab = tab;
                const isModul = tab === 'modul';
                document.getElementById('modul-tab-content').classList.toggle('hidden', !isModul);
                document.getElementById('kuis-tab-content').classList.toggle('hidden', isModul);

                document.getElementById('tab-btn-modul').className = 'flex-1 sm:flex-none px-5 py-2.5 rounded-lg font-bold text-sm transition flex items-center justify-center gap-2 ' + (isModul ? 'bg-white text-brand-blue shadow-sm' : 'text-gray-500 hover:text-gray-700');
                document.getElementById('tab-btn-kuis').className = 'flex-1 sm:flex-none px-5 py-2.5 rounded-lg font-bold text-sm transition flex items-center justify-center gap-2 ' + (!isModul ? 'bg-white text-brand-blue shadow-sm' : 'text-gray-500 hover:text-gray-700');

                if (this.state.role === 'admin') {
                    document.getElementById('btn-add-course').classList.toggle('hidden', !isModul);
                }
            },

            renderQuizzes() {
                const grid = document.getElementById('quiz-grid');
                if (!grid) return;
                grid.innerHTML = '';

                const searchQuery = (document.getElementById('search-input').value || '').toLowerCase();
                const filtered = this.state.quizzes.filter(q => {
                    const matchesSearch = (q.title || '').toLowerCase().includes(searchQuery);
                    if (!matchesSearch) return false;
                    if (this.state.role === 'student' && this.state.currentUser && q.visibility && q.visibility.mode === 'selected') {
                        return (q.visibility.studentNisns || []).includes(this.state.currentUser.nisn);
                    }
                    return true;
                });

                if (filtered.length === 0) {
                    grid.innerHTML = `<div class="col-span-full text-center py-10 text-gray-500">Belum ada kuis tersedia.</div>`;
                    return;
                }

                filtered.forEach(quiz => {
                    const totalQuestions = (quiz.questions || []).length;
                    let resultBadge = '';
                    let actionButtons = '';

                    if (this.state.role === 'student' && this.state.currentUser) {
                        const result = (quiz.results || {})[this.state.currentUser.nisn];
                        const isDone = !!result;
                        if (isDone) {
                            resultBadge = `<div class="absolute top-3 right-3 ${result.passed ? 'bg-brand-green' : 'bg-brand-orange'} text-white text-xs font-bold px-2 py-1 rounded shadow-sm z-10"><i class="fa-solid fa-check"></i> ${result.score}%</div>`;
                        }
                        actionButtons = `<button onclick="app.${isDone ? 'retakeQuiz' : 'openQuiz'}(${quiz.id})" class="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-lg text-sm w-full transition shadow-sm"><i class="fa-solid fa-${isDone ? 'rotate-right' : 'pen'} mr-1"></i> ${isDone ? 'Kerjakan Lagi' : 'Kerjakan Kuis'}</button>`;
                    } else if (this.state.role === 'admin') {
                        const resultsCount = Object.keys(quiz.results || {}).length;
                        actionButtons = `
                            <div class="flex gap-2">
                                <button onclick="app.openQuizResultsModal(${quiz.id})" class="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-3 rounded-lg text-sm flex-grow transition" title="Lihat Hasil"><i class="fa-solid fa-chart-column"></i> ${resultsCount}</button>
                                <button onclick="app.openEditQuizModal(${quiz.id})" class="bg-blue-100 hover:bg-blue-200 text-brand-blue font-bold py-2 px-3 rounded-lg text-sm transition" title="Edit"><i class="fa-solid fa-pen"></i></button>
                                <button onclick="app.confirmDeleteQuiz(${quiz.id})" class="bg-red-100 hover:bg-red-200 text-red-600 font-bold py-2 px-3 rounded-lg text-sm transition" title="Hapus"><i class="fa-solid fa-trash"></i></button>
                            </div>`;
                    }

                    let visibilityBadge = '';
                    if (this.state.role === 'admin' && quiz.visibility && quiz.visibility.mode === 'selected') {
                        const targetCount = (quiz.visibility.studentNisns || []).length;
                        visibilityBadge = `<span class="flex items-center gap-1 text-purple-600"><i class="fa-solid fa-user-lock"></i> ${targetCount} Siswa Terpilih</span>`;
                    }

                    grid.innerHTML += `
                        <div class="bg-white rounded-2xl shadow-sm hover:shadow-xl transition-shadow duration-300 border border-gray-100 overflow-hidden flex flex-col h-full relative">
                            ${resultBadge}
                            <div class="h-3 bg-teal-500"></div>
                            <div class="p-5 flex flex-col flex-grow">
                                <span class="bg-teal-50 text-teal-700 text-[10px] font-bold px-2 py-1 rounded border border-teal-100 inline-block w-fit mb-2"><i class="fa-solid fa-clipboard-question mr-1"></i> ${totalQuestions} Soal</span>
                                <h3 class="font-bold text-lg text-gray-800 mb-2 line-clamp-2">${quiz.title}</h3>
                                ${quiz.description ? `<p class="text-xs text-gray-500 mb-3 line-clamp-2">${quiz.description}</p>` : ''}
                                <div class="mt-auto pt-4 border-t border-gray-50 flex justify-between items-center mb-4 text-xs text-gray-500">
                                    <span class="flex items-center gap-1"><i class="fa-solid fa-check-double"></i> Lulus ${quiz.passingScore}%</span>
                                    <div class="flex items-center gap-2">${visibilityBadge}</div>
                                </div>
                                ${actionButtons}
                            </div>
                        </div>
                    `;
                });
            },

            confirmDeleteQuiz(id) {
                const quiz = this.state.quizzes.find(q => q.id === id);
                if (!quiz) return;
                this.showConfirm(
                    "Hapus Kuis",
                    `Yakin ingin menghapus kuis "${quiz.title}"? Semua hasil pengerjaan siswa untuk kuis ini akan ikut terhapus.`,
                    () => {
                        this.state.quizzes = this.state.quizzes.filter(q => q.id !== id);
                        this.saveQuizzesToStorage();
                        this.showToast('Kuis dihapus.');
                    }
                );
            },

            // === Target siswa (visibility) untuk form Kuis - pola sama seperti target siswa Modul ===
            quizToggleVisibilityMode() {
                const isSelected = document.getElementById('q-visibility-selected').checked;
                document.getElementById('q-student-target-wrapper').classList.toggle('hidden', !isSelected);
                if (isSelected) this.quizRenderStudentTargetOptions();
            },

            quizOnTargetCheckboxChange(nisn, checked) {
                if (checked) {
                    if (!this.state.tempQuizTargetNisns.includes(nisn)) this.state.tempQuizTargetNisns.push(nisn);
                } else {
                    this.state.tempQuizTargetNisns = this.state.tempQuizTargetNisns.filter(n => n !== nisn);
                }
            },

            quizToggleClassCheckboxes(kelas) {
                const studentsInClass = this.state.users.filter(u => (u.kelas || 'Tanpa Kelas') === kelas);
                const allSelected = studentsInClass.length > 0 && studentsInClass.every(u => this.state.tempQuizTargetNisns.includes(u.nisn));
                if (allSelected) {
                    this.state.tempQuizTargetNisns = this.state.tempQuizTargetNisns.filter(n => !studentsInClass.some(u => u.nisn === n));
                } else {
                    studentsInClass.forEach(u => {
                        if (!this.state.tempQuizTargetNisns.includes(u.nisn)) this.state.tempQuizTargetNisns.push(u.nisn);
                    });
                }
                this.quizRenderStudentTargetOptions();
            },

            quizRenderStudentTargetOptions() {
                const listEl = document.getElementById('q-student-target-list');
                const query = (document.getElementById('q-student-search').value || '').toLowerCase();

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
                            <button type="button" onclick="app.quizToggleClassCheckboxes('${kelas.replace(/'/g, "\\'")}')" class="text-brand-blue hover:underline font-semibold normal-case">Pilih Semua</button>
                        </div>`;
                    studentsInClass.forEach(u => {
                        const checked = this.state.tempQuizTargetNisns.includes(u.nisn) ? 'checked' : '';
                        html += `<label class="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                            <input type="checkbox" class="q-target-student-checkbox" value="${u.nisn}" ${checked} onchange="app.quizOnTargetCheckboxChange('${u.nisn}', this.checked)">
                            <span>${u.nama} <span class="text-gray-400 text-xs">(${u.nisn})</span></span>
                        </label>`;
                    });
                    html += `</div>`;
                });

                listEl.innerHTML = html || '<p class="text-gray-400 text-xs p-2">Tidak ada siswa yang cocok dengan pencarian.</p>';
            },

            openAddQuizModal() {
                this.state.editingQuizId = null;
                this.state.tempQuizBuilder = [];
                this.state.tempQuizTargetNisns = [];
                document.getElementById('quiz-modal-title-text').innerHTML = '<i class="fa-solid fa-plus-circle text-teal-600 mr-2"></i> Tambah Kuis Baru';
                document.getElementById('btn-save-quiz').innerHTML = '<i class="fa-solid fa-save mr-2"></i> Simpan Kuis';
                document.getElementById('q-title').value = '';
                document.getElementById('q-description').value = '';
                document.getElementById('q-passing').value = 70;
                document.getElementById('q-visibility-all').checked = true;
                document.getElementById('q-student-target-wrapper').classList.add('hidden');
                document.getElementById('q-student-search').value = '';
                this.renderQBEditor();
                document.getElementById('modal-quiz-form').classList.remove('hidden');
            },

            openEditQuizModal(id) {
                const quiz = this.state.quizzes.find(q => q.id === id);
                if (!quiz) return;
                this.state.editingQuizId = id;
                document.getElementById('quiz-modal-title-text').innerHTML = '<i class="fa-solid fa-pen text-teal-600 mr-2"></i> Edit Kuis';
                document.getElementById('btn-save-quiz').innerHTML = '<i class="fa-solid fa-save mr-2"></i> Update Kuis';
                document.getElementById('q-title').value = quiz.title || '';
                document.getElementById('q-description').value = quiz.description || '';
                document.getElementById('q-passing').value = quiz.passingScore ?? 70;
                document.getElementById('q-student-search').value = '';

                const vis = quiz.visibility;
                if (vis && vis.mode === 'selected') {
                    document.getElementById('q-visibility-selected').checked = true;
                    document.getElementById('q-student-target-wrapper').classList.remove('hidden');
                    this.state.tempQuizTargetNisns = [...(vis.studentNisns || [])];
                } else {
                    document.getElementById('q-visibility-all').checked = true;
                    document.getElementById('q-student-target-wrapper').classList.add('hidden');
                    this.state.tempQuizTargetNisns = [];
                }
                this.quizRenderStudentTargetOptions();

                this.state.tempQuizBuilder = JSON.parse(JSON.stringify(quiz.questions || []));
                this.renderQBEditor();

                document.getElementById('modal-quiz-form').classList.remove('hidden');
            },

            // === Builder Soal (4 tipe: mc_single, mc_complex, true_false, matching) ===
            qbDefaultQuestion(type) {
                if (type === 'mc_single') return { type, text: '', image: null, options: ['', '', '', '', ''], correct: 0 };
                if (type === 'mc_complex') return { type, text: '', image: null, options: [{ text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }] };
                if (type === 'true_false') return { type, text: '', image: null, correctAnswer: true };
                if (type === 'matching') return { type, text: '', image: null, pairs: [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }] };
                return { type: 'mc_single', text: '', image: null, options: ['', '', '', '', ''], correct: 0 };
            },

            addQBQuestion(type) {
                this.syncQBFromDOM();
                this.state.tempQuizBuilder.push(this.qbDefaultQuestion(type));
                this.renderQBEditor();
            },

            removeQBQuestion(index) {
                this.syncQBFromDOM();
                this.state.tempQuizBuilder.splice(index, 1);
                this.renderQBEditor();
            },

            addQBOption(qIndex) {
                this.syncQBFromDOM();
                const q = this.state.tempQuizBuilder[qIndex];
                if (q && q.options && q.options.length < 8) q.options.push({ text: '', isCorrect: false });
                this.renderQBEditor();
            },

            removeQBOption(qIndex, optIndex) {
                this.syncQBFromDOM();
                const q = this.state.tempQuizBuilder[qIndex];
                if (q && q.options && q.options.length > 2) q.options.splice(optIndex, 1);
                this.renderQBEditor();
            },

            addQBPair(qIndex) {
                this.syncQBFromDOM();
                const q = this.state.tempQuizBuilder[qIndex];
                if (q && q.pairs && q.pairs.length < 8) q.pairs.push({ left: '', right: '' });
                this.renderQBEditor();
            },

            removeQBPair(qIndex, pairIndex) {
                this.syncQBFromDOM();
                const q = this.state.tempQuizBuilder[qIndex];
                if (q && q.pairs && q.pairs.length > 2) q.pairs.splice(pairIndex, 1);
                this.renderQBEditor();
            },

            handleQBQuestionImage(index, event) {
                const file = event.target.files[0];
                if (!file) return;
                if (file.size > 1.5 * 1024 * 1024) {
                    this.showToast('Ukuran gambar maksimal 1.5MB.', true);
                    event.target.value = '';
                    return;
                }
                this.syncQBFromDOM();
                const reader = new FileReader();
                reader.onload = (e) => {
                    if (!this.state.tempQuizBuilder[index]) return;
                    this.state.tempQuizBuilder[index].image = e.target.result;
                    this.renderQBEditor();
                };
                reader.readAsDataURL(file);
            },

            removeQBQuestionImage(index) {
                this.syncQBFromDOM();
                if (this.state.tempQuizBuilder[index]) this.state.tempQuizBuilder[index].image = null;
                this.renderQBEditor();
            },

            syncQBFromDOM() {
                document.querySelectorAll('#q-questions .qb-block').forEach((block, index) => {
                    const q = this.state.tempQuizBuilder[index];
                    if (!q) return;
                    const textEl = block.querySelector('.qb-text');
                    if (textEl) q.text = textEl.value;

                    if (q.type === 'mc_single') {
                        q.options = Array.from(block.querySelectorAll('.qb-option')).map(inp => inp.value);
                        const correctInput = block.querySelector('.qb-correct:checked');
                        q.correct = correctInput ? parseInt(correctInput.value) : 0;
                    } else if (q.type === 'mc_complex') {
                        const rows = block.querySelectorAll('.qb-opt-row');
                        q.options = Array.from(rows).map(row => ({
                            text: row.querySelector('.qb-opt-text').value,
                            isCorrect: row.querySelector('.qb-opt-correct').checked
                        }));
                    } else if (q.type === 'true_false') {
                        const checkedInput = block.querySelector('.qb-tf-answer:checked');
                        q.correctAnswer = checkedInput ? checkedInput.value === 'true' : true;
                    } else if (q.type === 'matching') {
                        const rows = block.querySelectorAll('.qb-pair-row');
                        q.pairs = Array.from(rows).map(row => ({
                            left: row.querySelector('.qb-pair-left').value,
                            right: row.querySelector('.qb-pair-right').value
                        }));
                    }
                });
            },

            renderQBEditor() {
                const container = document.getElementById('q-questions');
                if (this.state.tempQuizBuilder.length === 0) {
                    container.innerHTML = '<p class="text-xs text-gray-400">Belum ada soal. Klik salah satu tombol "+ ..." di atas untuk menambah soal.</p>';
                    return;
                }

                const typeLabels = {
                    mc_single: 'Pilihan Ganda',
                    mc_complex: 'PG Kompleks (Skor Parsial)',
                    true_false: 'Benar / Salah',
                    matching: 'Menjodohkan'
                };

                container.innerHTML = this.state.tempQuizBuilder.map((q, index) => {
                    const imageBlock = `
                        <div class="mb-2">
                            ${q.image ? `
                                <div class="relative inline-block">
                                    <img src="${q.image}" class="max-h-28 rounded border border-gray-300" alt="Gambar soal">
                                    <button type="button" onclick="app.removeQBQuestionImage(${index})" class="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600"><i class="fa-solid fa-times"></i></button>
                                </div>
                            ` : `
                                <label class="inline-flex items-center gap-2 text-xs font-medium text-teal-700 border border-dashed border-teal-300 rounded-md px-3 py-1.5 cursor-pointer hover:bg-teal-50">
                                    <i class="fa-solid fa-image"></i> Tambah Gambar (Opsional)
                                    <input type="file" accept="image/*" class="hidden" onchange="app.handleQBQuestionImage(${index}, event)">
                                </label>
                            `}
                        </div>
                    `;

                    let bodyHtml = '';

                    if (q.type === 'mc_single') {
                        bodyHtml = `
                            <div class="space-y-2">
                                ${[0, 1, 2, 3, 4].map(i => `
                                    <div class="flex items-center gap-2">
                                        <input type="radio" name="qb-correct-${index}" class="qb-correct" value="${i}" ${(q.correct || 0) === i ? 'checked' : ''}>
                                        <input type="text" class="flex-1 border border-gray-300 rounded-md p-1.5 text-sm qb-option" placeholder="Pilihan ${String.fromCharCode(65 + i)}" value="${((q.options && q.options[i]) || '').replace(/"/g, '&quot;')}">
                                    </div>
                                `).join('')}
                            </div>
                            <p class="text-[10px] text-gray-400 mt-1">Pilih radio di samping jawaban yang benar. Skor: 1 jika benar, 0 jika salah.</p>
                        `;
                    } else if (q.type === 'mc_complex') {
                        bodyHtml = `
                            <div class="space-y-2">
                                ${(q.options || []).map((opt, i) => `
                                    <div class="flex items-center gap-2 qb-opt-row">
                                        <input type="checkbox" class="qb-opt-correct w-4 h-4" ${opt.isCorrect ? 'checked' : ''} title="Centang jika opsi ini BENAR">
                                        <input type="text" class="flex-1 border border-gray-300 rounded-md p-1.5 text-sm qb-opt-text" placeholder="Opsi ${String.fromCharCode(65 + i)}" value="${(opt.text || '').replace(/"/g, '&quot;')}">
                                        ${q.options.length > 2 ? `<button type="button" onclick="app.removeQBOption(${index}, ${i})" class="text-red-400 hover:text-red-600 text-xs"><i class="fa-solid fa-trash"></i></button>` : ''}
                                    </div>
                                `).join('')}
                                <button type="button" onclick="app.addQBOption(${index})" class="text-xs font-bold text-teal-700 hover:underline"><i class="fa-solid fa-plus mr-1"></i> Tambah Opsi</button>
                            </div>
                            <p class="text-[10px] text-gray-400 mt-1">Centang SEMUA opsi yang benar (bisa lebih dari satu). Skor dihitung parsial: (jumlah opsi yang ditandai siswa dengan tepat) &divide; (jumlah opsi).</p>
                        `;
                    } else if (q.type === 'true_false') {
                        bodyHtml = `
                            <div class="flex gap-4">
                                <label class="flex items-center gap-2 text-sm cursor-pointer">
                                    <input type="radio" name="qb-tf-${index}" class="qb-tf-answer" value="true" ${q.correctAnswer !== false ? 'checked' : ''}> Benar
                                </label>
                                <label class="flex items-center gap-2 text-sm cursor-pointer">
                                    <input type="radio" name="qb-tf-${index}" class="qb-tf-answer" value="false" ${q.correctAnswer === false ? 'checked' : ''}> Salah
                                </label>
                            </div>
                            <p class="text-[10px] text-gray-400 mt-1">Tulis pernyataan di kotak soal, lalu tandai jawaban yang benar di atas.</p>
                        `;
                    } else if (q.type === 'matching') {
                        bodyHtml = `
                            <div class="space-y-2">
                                ${(q.pairs || []).map((p, i) => `
                                    <div class="flex items-center gap-2 qb-pair-row">
                                        <input type="text" class="flex-1 border border-gray-300 rounded-md p-1.5 text-sm qb-pair-left" placeholder="Kiri (soal)" value="${(p.left || '').replace(/"/g, '&quot;')}">
                                        <i class="fa-solid fa-arrow-right-arrow-left text-gray-400 text-xs"></i>
                                        <input type="text" class="flex-1 border border-gray-300 rounded-md p-1.5 text-sm qb-pair-right" placeholder="Kanan (jawaban)" value="${(p.right || '').replace(/"/g, '&quot;')}">
                                        ${q.pairs.length > 2 ? `<button type="button" onclick="app.removeQBPair(${index}, ${i})" class="text-red-400 hover:text-red-600 text-xs"><i class="fa-solid fa-trash"></i></button>` : ''}
                                    </div>
                                `).join('')}
                                <button type="button" onclick="app.addQBPair(${index})" class="text-xs font-bold text-teal-700 hover:underline"><i class="fa-solid fa-plus mr-1"></i> Tambah Pasangan</button>
                            </div>
                            <p class="text-[10px] text-gray-400 mt-1">Siswa mencocokkan tiap item Kiri dengan pilihan di kolom Kanan (urutan Kanan diacak otomatis). Skor dihitung parsial per pasangan yang benar.</p>
                        `;
                    }

                    return `
                        <div class="bg-white border border-gray-200 rounded-md p-3 qb-block" data-index="${index}">
                            <div class="flex justify-between items-center mb-2">
                                <span class="text-xs font-bold text-gray-500">Soal #${index + 1} &middot; <span class="text-teal-600">${typeLabels[q.type] || q.type}</span></span>
                                <button type="button" onclick="app.removeQBQuestion(${index})" class="text-red-500 hover:text-red-700 text-xs"><i class="fa-solid fa-trash"></i></button>
                            </div>
                            <textarea rows="2" class="w-full border border-gray-300 rounded-md p-2 text-sm mb-2 qb-text" placeholder="${q.type === 'matching' ? 'Instruksi menjodohkan (opsional)...' : 'Tulis pertanyaan / pernyataan soal...'}">${q.text || ''}</textarea>
                            ${imageBlock}
                            ${bodyHtml}
                        </div>
                    `;
                }).join('');
            },

            saveQuiz() {
                const title = document.getElementById('q-title').value.trim();
                const description = document.getElementById('q-description').value.trim();
                const passingScore = parseInt(document.getElementById('q-passing').value) || 70;

                if (!title) {
                    this.showToast('Judul kuis wajib diisi.', true);
                    return;
                }

                const visibilityMode = document.getElementById('q-visibility-selected').checked ? 'selected' : 'all';
                let visibility = { mode: 'all', studentNisns: [] };
                if (visibilityMode === 'selected') {
                    if (this.state.tempQuizTargetNisns.length === 0) {
                        this.showToast('Pilih minimal satu siswa, atau gunakan mode "Semua Siswa".', true);
                        return;
                    }
                    visibility = { mode: 'selected', studentNisns: [...this.state.tempQuizTargetNisns] };
                }

                this.syncQBFromDOM();

                const validQuestions = [];
                for (const q of this.state.tempQuizBuilder) {
                    const text = (q.text || '').trim();
                    if (q.type === 'mc_single') {
                        const options = (q.options || []).map(o => (o || '').trim());
                        if (!text && !q.image) continue;
                        if (options.filter(o => o).length < 2) { this.showToast('Ada soal Pilihan Ganda dengan opsi kurang dari 2. Lengkapi dulu.', true); return; }
                        validQuestions.push({ type: 'mc_single', text, image: q.image || null, options, correct: q.correct || 0 });
                    } else if (q.type === 'mc_complex') {
                        const options = (q.options || []).map(o => ({ text: (o.text || '').trim(), isCorrect: !!o.isCorrect }));
                        if (!text && !q.image) continue;
                        if (options.filter(o => o.text).length < 2) { this.showToast('Ada soal PG Kompleks dengan opsi kurang dari 2. Lengkapi dulu.', true); return; }
                        if (!options.some(o => o.isCorrect)) { this.showToast('Ada soal PG Kompleks yang belum punya jawaban benar. Centang minimal satu opsi.', true); return; }
                        validQuestions.push({ type: 'mc_complex', text, image: q.image || null, options });
                    } else if (q.type === 'true_false') {
                        if (!text && !q.image) continue;
                        validQuestions.push({ type: 'true_false', text, image: q.image || null, correctAnswer: q.correctAnswer !== false });
                    } else if (q.type === 'matching') {
                        const pairs = (q.pairs || []).map(p => ({ left: (p.left || '').trim(), right: (p.right || '').trim() })).filter(p => p.left && p.right);
                        if (pairs.length < 2) { this.showToast('Ada soal Menjodohkan dengan pasangan kurang dari 2. Lengkapi dulu.', true); return; }
                        validQuestions.push({ type: 'matching', text, image: q.image || null, pairs });
                    }
                }

                if (validQuestions.length === 0) {
                    this.showToast('Tambahkan minimal satu soal yang valid.', true);
                    return;
                }

                if (this.state.editingQuizId) {
                    const index = this.state.quizzes.findIndex(q => q.id === this.state.editingQuizId);
                    if (index > -1) {
                        this.state.quizzes[index] = {
                            ...this.state.quizzes[index],
                            title, description, passingScore, visibility,
                            questions: validQuestions
                        };
                        this.showToast('Kuis diperbarui ke Cloud!');
                    }
                } else {
                    this.state.quizzes.unshift({
                        id: Date.now(),
                        title, description, passingScore, visibility,
                        questions: validQuestions,
                        results: {}
                    });
                    this.showToast('Kuis baru tersimpan di Cloud!');
                }

                this.saveQuizzesToStorage();
                this.closeModals();
            },

            // === Mengerjakan Kuis (Siswa) ===
            openQuiz(id) {
                if (this.state.role === 'guest') {
                    this.showToast('Harap login terlebih dahulu.', true);
                    this.openLoginModal();
                    return;
                }
                const quiz = this.state.quizzes.find(q => q.id === id);
                if (!quiz) return;

                this.state.activeQuizId = id;
                document.getElementById('quiz-attempt-title').innerText = quiz.title;
                document.getElementById('quiz-attempt-desc').innerText = quiz.description || '';

                document.getElementById('view-dashboard').classList.add('hidden');
                document.getElementById('view-quiz-attempt').classList.remove('hidden');

                const nisn = this.state.currentUser ? this.state.currentUser.nisn : null;
                const existingResult = nisn && quiz.results ? quiz.results[nisn] : null;

                if (existingResult && this.state.role === 'student') {
                    document.getElementById('quiz-attempt-container').innerHTML = this.renderQuizResultHtml(existingResult, quiz);
                } else {
                    this.renderQuizAttempt(quiz);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },

            retakeQuiz(id) {
                const quiz = this.state.quizzes.find(q => q.id === id);
                if (!quiz) return;
                this.state.activeQuizId = id;
                document.getElementById('quiz-attempt-title').innerText = quiz.title;
                document.getElementById('quiz-attempt-desc').innerText = quiz.description || '';
                document.getElementById('view-dashboard').classList.add('hidden');
                document.getElementById('view-quiz-attempt').classList.remove('hidden');
                this.renderQuizAttempt(quiz);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },

            renderQuizAttempt(quiz) {
                const container = document.getElementById('quiz-attempt-container');
                let html = '';

                (quiz.questions || []).forEach((q, qIndex) => {
                    html += `<div class="border border-gray-200 rounded-lg p-4 quiz-attempt-block" data-qindex="${qIndex}" data-qtype="${q.type}">
                        <p class="font-bold text-gray-800 mb-2">${qIndex + 1}. ${q.text || ''}</p>
                        ${q.image ? `<img src="${q.image}" class="max-h-56 rounded border border-gray-200 mb-3" alt="Gambar soal">` : ''}
                    `;

                    if (q.type === 'mc_single') {
                        html += `<div class="space-y-2">`;
                        (q.options || []).forEach((opt, i) => {
                            if (!opt) return;
                            html += `<label class="flex items-center gap-2 border border-gray-200 rounded-md p-2 cursor-pointer hover:bg-gray-50">
                                <input type="radio" name="attempt-${qIndex}" class="attempt-mc-single" value="${i}">
                                <span>${opt}</span>
                            </label>`;
                        });
                        html += `</div>`;
                    } else if (q.type === 'mc_complex') {
                        html += `<p class="text-xs text-gray-400 mb-2">Bisa pilih lebih dari satu jawaban.</p><div class="space-y-2">`;
                        (q.options || []).forEach((opt, i) => {
                            html += `<label class="flex items-center gap-2 border border-gray-200 rounded-md p-2 cursor-pointer hover:bg-gray-50">
                                <input type="checkbox" class="attempt-mc-complex" data-oindex="${i}">
                                <span>${opt.text}</span>
                            </label>`;
                        });
                        html += `</div>`;
                    } else if (q.type === 'true_false') {
                        html += `<div class="flex gap-4">
                            <label class="flex items-center gap-2 border border-gray-200 rounded-md px-4 py-2 cursor-pointer hover:bg-gray-50">
                                <input type="radio" name="attempt-${qIndex}" class="attempt-tf" value="true"> Benar
                            </label>
                            <label class="flex items-center gap-2 border border-gray-200 rounded-md px-4 py-2 cursor-pointer hover:bg-gray-50">
                                <input type="radio" name="attempt-${qIndex}" class="attempt-tf" value="false"> Salah
                            </label>
                        </div>`;
                    } else if (q.type === 'matching') {
                        const rightOptions = (q.pairs || []).map((p, i) => ({ i, text: p.right }));
                        const shuffled = [...rightOptions].sort(() => Math.random() - 0.5);
                        html += `<div class="space-y-2">`;
                        (q.pairs || []).forEach((p, i) => {
                            html += `<div class="flex items-center gap-2">
                                <span class="flex-1 border border-gray-200 rounded-md p-2 bg-gray-50">${p.left}</span>
                                <i class="fa-solid fa-arrow-right text-gray-400 text-xs"></i>
                                <select class="flex-1 border border-gray-300 rounded-md p-2 text-sm attempt-matching" data-pindex="${i}">
                                    <option value="">-- Pilih Jawaban --</option>
                                    ${shuffled.map(r => `<option value="${r.i}">${r.text}</option>`).join('')}
                                </select>
                            </div>`;
                        });
                        html += `</div>`;
                    }

                    html += `</div>`;
                });

                html += `<button onclick="app.submitQuizAttempt()" class="bg-brand-blue text-white px-6 py-2.5 rounded-lg font-bold hover:bg-blue-800 transition shadow-md w-full md:w-auto"><i class="fa-solid fa-paper-plane mr-2"></i> Kumpulkan Jawaban</button>`;

                container.innerHTML = html;
            },

            submitQuizAttempt() {
                const quiz = this.state.quizzes.find(q => q.id === this.state.activeQuizId);
                if (!quiz) return;
                const nisn = this.state.currentUser ? this.state.currentUser.nisn : null;
                if (!nisn) return;

                const blocks = document.querySelectorAll('#quiz-attempt-container .quiz-attempt-block');
                let totalScoreFraction = 0;
                const totalQuestions = (quiz.questions || []).length;

                blocks.forEach(block => {
                    const qIndex = parseInt(block.dataset.qindex);
                    const q = quiz.questions[qIndex];
                    if (!q) return;

                    if (q.type === 'mc_single') {
                        const checked = block.querySelector('.attempt-mc-single:checked');
                        const selected = checked ? parseInt(checked.value) : -1;
                        totalScoreFraction += (selected === q.correct) ? 1 : 0;
                    } else if (q.type === 'mc_complex') {
                        const checkboxes = block.querySelectorAll('.attempt-mc-complex');
                        let matches = 0;
                        checkboxes.forEach(cb => {
                            const oIndex = parseInt(cb.dataset.oindex);
                            const opt = q.options[oIndex];
                            if (cb.checked === !!(opt && opt.isCorrect)) matches++;
                        });
                        totalScoreFraction += checkboxes.length > 0 ? (matches / checkboxes.length) : 0;
                    } else if (q.type === 'true_false') {
                        const checked = block.querySelector('.attempt-tf:checked');
                        const selected = checked ? (checked.value === 'true') : null;
                        totalScoreFraction += (selected === q.correctAnswer) ? 1 : 0;
                    } else if (q.type === 'matching') {
                        const selects = block.querySelectorAll('.attempt-matching');
                        let matches = 0;
                        selects.forEach(sel => {
                            const pIndex = parseInt(sel.dataset.pindex);
                            if (sel.value !== '' && parseInt(sel.value) === pIndex) matches++;
                        });
                        totalScoreFraction += selects.length > 0 ? (matches / selects.length) : 0;
                    }
                });

                const score = totalQuestions > 0 ? Math.round((totalScoreFraction / totalQuestions) * 100) : 0;
                const passed = score >= (quiz.passingScore || 70);
                const result = { score, passed, submittedAt: new Date().toISOString() };

                const quizIndex = this.state.quizzes.findIndex(q => q.id === quiz.id);
                if (quizIndex > -1) {
                    if (!this.state.quizzes[quizIndex].results) this.state.quizzes[quizIndex].results = {};
                    this.state.quizzes[quizIndex].results[nisn] = result;
                    this.saveQuizzesToStorage();
                }

                document.getElementById('quiz-attempt-container').innerHTML = this.renderQuizResultHtml(result, quiz);
                this.showToast(passed ? 'Kuis selesai! Kamu lulus.' : 'Kuis selesai. Nilai belum mencapai batas lulus.');
            },

            renderQuizResultHtml(result, quiz) {
                const passed = result.passed;
                return `
                    <div class="text-center py-8">
                        <div class="w-20 h-20 rounded-full ${passed ? 'bg-green-100 text-brand-green' : 'bg-orange-100 text-brand-orange'} flex items-center justify-center mx-auto mb-4 text-3xl">
                            <i class="fa-solid fa-${passed ? 'circle-check' : 'circle-exclamation'}"></i>
                        </div>
                        <h3 class="text-2xl font-bold text-gray-800 mb-1">Skor Kamu: ${result.score}%</h3>
                        <p class="text-sm ${passed ? 'text-brand-green' : 'text-brand-orange'} font-bold mb-4">${passed ? 'Selamat, kamu Lulus!' : `Belum mencapai nilai minimal lulus (${quiz.passingScore}%).`}</p>
                        <button onclick="app.retakeQuiz(${quiz.id})" class="bg-brand-blue text-white px-6 py-2.5 rounded-lg font-bold hover:bg-blue-800 transition shadow-md">
                            <i class="fa-solid fa-rotate-right mr-2"></i> Kerjakan Ulang
                        </button>
                    </div>
                `;
            },

            // === Hasil Kuis (Admin) ===
            openQuizResultsModal(id) {
                const quiz = this.state.quizzes.find(q => q.id === id);
                if (!quiz) return;
                document.getElementById('quiz-results-title').innerText = quiz.title;

                let targetStudents = this.state.users;
                if (quiz.visibility && quiz.visibility.mode === 'selected') {
                    const nisns = quiz.visibility.studentNisns || [];
                    targetStudents = this.state.users.filter(u => nisns.includes(u.nisn));
                }

                const tbody = document.getElementById('quiz-results-body');
                if (targetStudents.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-gray-400 py-4">Belum ada siswa target untuk kuis ini.</td></tr>';
                } else {
                    tbody.innerHTML = targetStudents.map(u => {
                        const result = (quiz.results || {})[u.nisn];
                        return `<tr>
                            <td class="px-3 py-2 font-medium text-gray-800">${u.nama}</td>
                            <td class="px-3 py-2 text-gray-500">${u.kelas || '-'}</td>
                            <td class="px-3 py-2 text-center">${result ? `<span class="font-bold ${result.passed ? 'text-brand-green' : 'text-brand-orange'}">${result.score}%</span>` : '<span class="text-gray-300">-</span>'}</td>
                            <td class="px-3 py-2 text-center">${result ? (result.passed ? '<span class="bg-green-100 text-brand-green text-xs font-bold px-2 py-1 rounded">Lulus</span>' : '<span class="bg-orange-100 text-brand-orange text-xs font-bold px-2 py-1 rounded">Belum Lulus</span>') : '<span class="bg-gray-100 text-gray-500 text-xs font-bold px-2 py-1 rounded">Belum Kerjakan</span>'}</td>
                        </tr>`;
                    }).join('');
                }

                document.getElementById('modal-quiz-results').classList.remove('hidden');
            }
});
