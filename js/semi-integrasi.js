// MathEdu Fase 3 — semi-integrasi
// ===================== UJIAN SEMI-OFFLINE (kartu ujian, konfigurasi modul semi.js) =====================
        Object.assign(app, {
            htmlSemi(u, admin) {
                if (admin || !u.semi || u.status === 'selesai' || u.semi.status === 'dikirim') return '';
                const s = u.semi, id = this.escapeHtml(u.id), mulai = this.escapeHtml(this.fmtUjianWaktu(s.mulai));
                const lokal = s.status === 'diunduh' || s.status === 'mulai';
                const isi = lokal
                    ? `<button onclick="Semi.buka()" class="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition"><i class="fa-solid fa-play"></i> Buka Ujian Semi-offline</button><p class="text-[11px] text-gray-500 mt-1.5">Soal sudah diunduh. Jadwal mulai: ${mulai}.</p>`
                    : `<button onclick="app.unduhSemi('${id}')" class="inline-flex items-center gap-2 bg-white border border-indigo-300 text-indigo-700 hover:bg-indigo-50 text-sm font-bold px-4 py-2.5 rounded-xl transition"><i class="fa-solid fa-download"></i> Unduh soal untuk semi-offline</button><p class="text-[11px] text-gray-500 mt-1.5">Unduh saat ada internet, kerjakan tanpa internet. Jadwal mulai: ${mulai}.</p>`;
                return `<div class="mt-3 pt-3 border-t border-dashed border-indigo-200"><p class="text-[11px] font-bold text-indigo-700 mb-2"><i class="fa-solid fa-wifi-slash mr-1"></i> Mode semi-offline tersedia (cocok bila sinyal sulit)</p>${isi}</div>`;
            },
            async unduhSemi(id) {
                if (!window.Semi) { this.showToast('Modul semi-offline belum termuat. Muat ulang halaman.', true); return; }
                await Semi.buka();
                Semi.aksiUnduh(id);
            }
        });
        window.addEventListener('DOMContentLoaded', () => {
            if (!window.Semi) return;
            Semi.konfigurasi({
                ujianUrl: ujianUrl,
                getUser: () => (app.state.role === 'student' ? app.state.currentUser : null),
                getDaftar: () => app.state.ujianList,
                muatDaftar: () => { if (app.state.role === 'student') app.muatUjian(true); },
                toast: (m, err) => app.showToast(m, !!err),
                onClose: () => { if (app.state.role === 'student' && (app.state.page || 'home') === 'kuis') app.muatUjian(true); }
            });
        });

        
