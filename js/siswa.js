// MathEdu Fase 3 — siswa
Object.assign(app, {
async addStudent() {
                const nisn = document.getElementById('s-nisn').value;
                const nama = document.getElementById('s-nama').value;
                const kelas = document.getElementById('s-kelas').value;

                if (this.state.users.find(u => u.nisn === nisn)) {
                    this.showToast('NISN sudah terdaftar!', true);
                    return;
                }

                const hashedPassword = await this.hashPassword('123456');
                this.clearProgressForNisn(nisn);
                this.state.users.push({ nisn: nisn, nama: nama, kelas: kelas, password: hashedPassword });
                this.saveUsersToStorage();
                document.getElementById('form-add-student').reset();

                // 🔐 Buat akun Firebase Auth siswa baru dengan password default 123456.
                // Jika gagal (mis. tidak ada koneksi), tidak masalah — akun Auth akan
                // dibuat otomatis saat siswa pertama kali login.
                try {
                    await firebase.auth().createUserWithEmailAndPassword(nisn + '@mathedu.siswa', '123456');
                    // Kembali ke sesi admin setelah membuat akun siswa.
                    await firebase.auth().signOut();
                    if (this.adminEmail && this._adminPassTemp) {
                        await firebase.auth().signInWithEmailAndPassword(this.adminEmail, this._adminPassTemp);
                    }
                } catch (e) {
                    // auth/email-already-in-use berarti akun sudah ada — tidak perlu dibuat ulang.
                    if (e.code !== 'auth/email-already-in-use') {
                        console.warn('Firebase Auth createUser gagal (akan dicoba saat siswa pertama login):', e.message);
                    }
                    // Jika signOut/signIn gagal, paksa reload agar guru tidak terjebak di sesi siswa.
                    if (!firebase.auth().currentUser || firebase.auth().currentUser.uid !== (await database.ref('admin_uid').once('value')).val()) {
                        window.location.reload();
                    }
                }

                this.showToast('Siswa berhasil ditambahkan');
            },

            processExcel(event) {
                const file = event.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const data = new Uint8Array(e.target.result);
                        const workbook = XLSX.read(data, {type: 'array'});
                        const firstSheetName = workbook.SheetNames[0];
                        const worksheet = workbook.Sheets[firstSheetName];
                        const json = XLSX.utils.sheet_to_json(worksheet, {header: 1});

                        let addedCount = 0; let updatedCount = 0; let unchangedCount = 0;
                        const hashedDefaultPassword = await this.hashPassword('123456');

                        for (let i = 1; i < json.length; i++) {
                            const row = json[i];
                            if (row && row.length >= 3 && row[0] !== undefined) {
                                const nisn = String(row[0]).trim();
                                const nama = String(row[1]).trim();
                                const kelas = String(row[2]).trim();

                                if (nisn && nama && kelas) {
                                    const existingIndex = this.state.users.findIndex(u => u.nisn === nisn);
                                    if (existingIndex === -1) {
                                        this.clearProgressForNisn(nisn);
                                        this.state.users.push({ nisn: nisn, nama: nama, kelas: kelas, password: hashedDefaultPassword });
                                        addedCount++;
                                    } else {
                                        // NISN sudah terdaftar - perbarui nama/kelasnya (mis. naik kelas/pindah jurusan)
                                        // Password & seluruh riwayat nilai TIDAK disentuh.
                                        const existing = this.state.users[existingIndex];
                                        if (existing.nama !== nama || existing.kelas !== kelas) {
                                            existing.nama = nama;
                                            existing.kelas = kelas;
                                            updatedCount++;
                                        } else {
                                            unchangedCount++;
                                        }
                                    }
                                }
                            }
                        }

                        if (addedCount > 0 || updatedCount > 0) {
                            this.saveUsersToStorage();
                        }

                        const parts = [];
                        if (addedCount > 0) parts.push(`${addedCount} siswa baru`);
                        if (updatedCount > 0) parts.push(`${updatedCount} siswa diperbarui`);
                        if (unchangedCount > 0) parts.push(`${unchangedCount} tidak berubah`);
                        this.showToast(parts.length > 0 ? parts.join(', ') + '.' : 'Tidak ada data valid ditemukan di file.', parts.length === 0);
                        // Catatan: akun Firebase Auth untuk siswa yang diimpor via Excel akan
                        // dibuat otomatis saat mereka pertama kali login (processLogin menanganinya).
                    } catch (error) {
                        this.showToast('Gagal membaca file.', true);
                    } finally {
                        event.target.value = '';
                    }
                };
                reader.readAsArrayBuffer(file);
            },

            openChangePasswordModal() {
                this.state.forcePw = false;
                document.getElementById('new-password').value = '';
                document.getElementById('new-password2').value = '';
                document.getElementById('pw-title').innerText = 'Ubah Password';
                document.getElementById('pw-force-msg').classList.add('hidden');
                const c = document.getElementById('pw-cancel');
                c.innerText = 'Batal'; c.setAttribute('onclick', 'app.closeModals()');
                document.getElementById('modal-password').classList.remove('hidden');
            },

            // Siswa yang masih memakai password awal (123456) wajib membuat password baru.
            async enforcePasswordChange() {
                if (this.state.role !== 'student' || !this.state.currentUser) return;
                const u = this.state.users.find(x => x.nisn === this.state.currentUser.nisn);
                if (!u) return;
                const defHash = await this.hashPassword('123456');
                if (u.password !== defHash && u.password !== '123456') return;
                this.openChangePasswordModal();
                this.state.forcePw = true;
                document.getElementById('pw-title').innerText = 'Buat Password Baru';
                document.getElementById('pw-force-msg').classList.remove('hidden');
                const c = document.getElementById('pw-cancel');
                c.innerText = 'Keluar'; c.setAttribute('onclick', 'app.logout()');
            },

            async saveUserField(nisn, field, value) {
                const idx = this.state.users.findIndex(u => u.nisn === nisn);
                try {
                    if (idx < 0) throw new Error('index');
                    const chk = await database.ref('users/' + idx + '/nisn').once('value');
                    if (String(chk.val()) !== String(nisn)) throw new Error('mismatch');
                    await database.ref('users/' + idx + '/' + field).set(value);
                } catch (e) {
                    this.saveUsersToStorage();   // cadangan: perilaku lama
                }
            },

            async changePassword() {
                const p1 = document.getElementById('new-password').value;
                const p2 = document.getElementById('new-password2').value;
                if (this.state.role !== 'student' || !this.state.currentUser) return;
                const nisn = this.state.currentUser.nisn;
                if (p1.length < 6) { this.showToast('Password minimal 6 karakter.', true); return; }
                if (p1 !== p2) { this.showToast('Ulangi password harus sama.', true); return; }
                if (p1 === '123456' || p1 === String(nisn)) { this.showToast('Password terlalu mudah ditebak. Pilih yang lain.', true); return; }
                const userIndex = this.state.users.findIndex(u => u.nisn === nisn);
                if (userIndex < 0) return;
                const hash = await this.hashPassword(p1);
                this.state.users[userIndex].password = hash;
                await this.saveUserField(nisn, 'password', hash);

                // 🔐 Sinkronkan password baru ke Firebase Auth.
                const currentUser = firebase.auth().currentUser;
                if (currentUser) {
                    try {
                        await currentUser.updatePassword(p1);
                    } catch (e) {
                        // Jika token kadaluarsa, Auth butuh re-auth — tidak kritis,
                        // sinkronisasi akan terjadi otomatis saat login berikutnya.
                        console.warn('Auth updatePassword gagal (akan sinkron saat login berikutnya):', e.message);
                    }
                }

                this.state.forcePw = false;
                this.showToast('Password berhasil diubah!');
                this.closeModals();
            }
});
