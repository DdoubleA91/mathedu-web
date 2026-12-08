// MathEdu Fase 3 — komunikasi
Object.assign(app, {
openAnnouncementsModal() {
                document.getElementById('new-announcement-text').value = '';
                this.renderAnnouncementsAdminList();
                document.getElementById('modal-announcements').classList.remove('hidden');
            },

            addAnnouncement() {
                const text = document.getElementById('new-announcement-text').value.trim();
                if (!text) {
                    this.showToast('Tulis isi pengumuman dulu.', true);
                    return;
                }
                database.ref('announcements').push({
                    text: text,
                    createdAt: new Date().toISOString()
                });
                document.getElementById('new-announcement-text').value = '';
                this.showToast('Pengumuman berhasil dikirim!');
            },

            deleteAnnouncement(id) {
                database.ref('announcements/' + id).remove();
                this.showToast('Pengumuman dihapus.');
            },

            formatAnnouncementDate(iso) {
                return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            },

            renderAnnouncementsAdminList() {
                const container = document.getElementById('announcements-admin-list');
                if (this.state.announcements.length === 0) {
                    container.innerHTML = '<p class="text-xs text-gray-400 text-center py-4">Belum ada pengumuman.</p>';
                    return;
                }
                container.innerHTML = this.state.announcements.map(a => `
                    <div class="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-start justify-between gap-2">
                        <div>
                            <div class="text-sm text-gray-800">${this.formatPengumuman(a.text)}</div>${this.htmlLampiran(a, true)}
                            <p class="text-xs text-gray-400 mt-1">${this.formatAnnouncementDate(a.createdAt)}${a.editedAt ? ' &middot; diedit' : ''}</p>
                        </div>
                        <div class="flex flex-col gap-2 flex-shrink-0 items-center">
                            <button onclick="app.annEdit('${a.id}')" class="text-brand-blue hover:text-blue-800" title="Edit pengumuman"><i class="fa-solid fa-pen"></i></button>
                            <button onclick="app.annSalin('${a.id}')" class="text-gray-500 hover:text-gray-800" title="Salin ke pengumuman baru"><i class="fa-solid fa-copy"></i></button>
                            <button onclick="app.deleteAnnouncement('${a.id}')" class="text-red-400 hover:text-red-600" title="Hapus"><i class="fa-solid fa-trash"></i></button>
                        </div>
                    </div>
                `).join('');
            },

            renderPublicAnnouncements() {
                const section = document.getElementById('announcements-section');
                const latest = this.state.announcements.slice(0, 3);
                if (latest.length === 0) {
                    section.classList.add('hidden');
                    section.innerHTML = '';
                    return;
                }
                section.innerHTML = latest.map(a => `
                    <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
                        <i class="fa-solid fa-bullhorn text-yellow-600 mt-1"></i>
                        <div class="flex-grow">
                            <div class="text-sm text-gray-800">${this.formatPengumuman(a.text)}</div>${this.htmlLampiran(a)}
                            <p class="text-xs text-gray-500 mt-1">${this.formatAnnouncementDate(a.createdAt)}${a.editedAt ? ' &middot; diedit' : ''}</p>
                        </div>
                    </div>
                `).join('');
                section.classList.remove('hidden');
            },

            escapeHtml(str) {
                const div = document.createElement('div');
                div.textContent = str == null ? '' : str;
                return div.innerHTML;
            },

            formatDiscussionDate(iso) {
                return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            },

            postDiscussionMessage() {
                const input = document.getElementById('discussion-input');
                const text = input.value.trim();
                if (!text) return;

                const courseId = this.state.activeCourseId;
                if (!courseId || !this.state.currentUser) return;

                const message = {
                    author: this.state.currentUser.nama,
                    role: this.state.role,
                    text: text,
                    createdAt: new Date().toISOString()
                };
                if (this.state.role === 'student') message.nisn = this.state.currentUser.nisn;

                database.ref(`discussions/${courseId}`).push(message);
                input.value = '';
            },

            deleteDiscussionMessage(courseId, messageId) {
                database.ref(`discussions/${courseId}/${messageId}`).remove();
            },

            renderDiscussion(courseId) {
                const container = document.getElementById('discussion-list');
                if (!container) return;
                const messages = this.state.discussions[courseId] || [];

                if (messages.length === 0) {
                    container.innerHTML = '<p class="text-xs text-gray-400 text-center py-6">Belum ada pertanyaan. Jadilah yang pertama bertanya!</p>';
                    return;
                }

                const myNisn = this.state.currentUser ? this.state.currentUser.nisn : null;
                const canModerate = this.state.role === 'admin';

                container.innerHTML = messages.map(m => {
                    const isAdminMsg = m.role === 'admin';
                    const isMine = isAdminMsg ? (this.state.role === 'admin') : (m.nisn === myNisn);
                    const authorSafe = this.escapeHtml(m.author);
                    const textSafe = this.escapeHtml(m.text);
                    const initial = (m.author || '?').charAt(0).toUpperCase();
                    const canDelete = canModerate || (this.state.role === 'student' && m.nisn === myNisn);

                    return `
                        <div class="flex gap-2 ${isMine ? 'flex-row-reverse' : ''}">
                            <div class="w-8 h-8 rounded-full ${isAdminMsg ? 'bg-brand-orange' : 'bg-brand-blue'} text-white flex items-center justify-center text-xs font-bold flex-shrink-0">${initial}</div>
                            <div class="max-w-[75%] ${isAdminMsg ? 'bg-orange-50' : 'bg-blue-50'} rounded-lg p-3">
                                <div class="flex items-center gap-2 mb-1 flex-wrap">
                                    <span class="text-xs font-bold text-gray-700">${authorSafe}</span>
                                    ${isAdminMsg ? '<span class="text-[9px] bg-brand-orange text-white px-1.5 py-0.5 rounded-full font-bold">GURU</span>' : ''}
                                </div>
                                <p class="text-sm text-gray-800 whitespace-pre-line">${textSafe}</p>
                                <div class="flex items-center gap-2 mt-1">
                                    <p class="text-[10px] text-gray-400">${this.formatDiscussionDate(m.createdAt)}</p>
                                    ${canDelete ? `<button onclick="app.deleteDiscussionMessage('${courseId}', '${m.id}')" class="text-[10px] text-red-400 hover:underline">Hapus</button>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');

                container.scrollTop = container.scrollHeight;
            }
});
