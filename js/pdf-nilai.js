// PDF lokal: hanya membaca kelas/periode yang sedang dimuat, tidak menulis Firebase.
Object.assign(app, {
    gradesPdfData() {
        const students = this.gradesStudents(this.state.gradesKelas);
        const cols = this.state.gradesCols;
        const head = ['No', 'NISN', 'Nama Siswa', ...cols.map((c, i) => c.title || 'Nilai ' + (i + 1)), 'Rata-rata', 'Nilai Akhir'];
        const body = students.map((u, i) => {
            const row = this.state.gradesScores[u.nisn] || {};
            const fin = this.nilaiAkhirSiswa(u.nisn);
            return [String(i + 1), String(u.nisn), u.nama,
                ...cols.map(c => row[c.id] === undefined ? '-' : String(row[c.id]).replace('.', ',')),
                this.fmtGrade(this.gradeAvg(u.nisn)) || '-',
                fin.val === null ? '-' : this.fmtGrade(fin.val) + (fin.lengkap ? '' : '*')];
        });
        return { head, body };
    },
    exportGradesToPdf() {
        if (this.state.role !== 'admin' || !this.state.gradesLoaded) {
            this.showToast('Pilih kelas dan tunggu nilai selesai dimuat.', true); return false;
        }
        if (this.state.gradesDirty) {
            this.showToast('Simpan perubahan nilai terlebih dahulu sebelum mengunduh PDF.', true); return false;
        }
        const Constructor = window.jspdf && window.jspdf.jsPDF;
        if (!Constructor) { this.showToast('Pustaka PDF belum termuat. Muat ulang LMS.', true); return false; }
        const data = this.gradesPdfData();
        if (!data.body.length) { this.showToast('Tidak ada siswa di kelas ini.', true); return false; }
        try {
            const pdf = new Constructor({ orientation: 'landscape', unit: 'mm', format: 'a4' });
            const p = this.periodNow();
            const title = 'Buku Nilai Kelas ' + this.state.gradesKelas;
            const subtitle = this.gradesMapel() + ' - Semester ' + p.semester + ' ' + p.tahun;
            pdf.autoTable({
                head: [data.head], body: data.body,
                margin: { top: 26, bottom: 16, left: 10, right: 10 },
                styles: { fontSize: 8, cellWidth: 22, overflow: 'linebreak' },
                columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 26 }, 2: { cellWidth: 48 } },
                horizontalPageBreak: true, horizontalPageBreakRepeat: [0, 1, 2],
                horizontalPageBreakBehaviour: 'afterAllRows',
                rowPageBreak: 'avoid', showHead: 'everyPage',
                didDrawPage: () => {
                    pdf.setFontSize(14); pdf.text(title, 10, 12);
                    pdf.setFontSize(9); pdf.text(subtitle, 10, 19);
                    pdf.setFontSize(8); pdf.text('* Nilai akhir sementara. Tanda - berarti belum ada nilai.', 10, 202);
                }
            });
            const count = pdf.internal.getNumberOfPages();
            for (let i = 1; i <= count; i++) {
                pdf.setPage(i); pdf.text('Halaman ' + i + ' / ' + count, 260, 202);
            }
            const safe = v => String(v).replace(/[\\/:*?"<>|]/g, '-');
            pdf.save('Buku_Nilai_' + this.mapelFileName() + '_' + safe(this.state.gradesKelas) + '_' + safe(p.tahun) + '_' + safe(p.semester) + '.pdf');
            this.showToast('PDF kelas ' + this.state.gradesKelas + ' berhasil dibuat.');
            return true;
        } catch (error) {
            console.error(error); this.showToast('PDF belum berhasil dibuat. Coba muat ulang LMS.', true); return false;
        }
    }
});