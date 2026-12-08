// MathEdu Fase 3 — video
Object.assign(app, {
ytId(url) {
                const m = String(url || '').match(/(?:embed\/|watch\?v=|youtu\.be\/)([\w-]{11})/);
                return m ? m[1] : null;
            },
            normalizeVideoUrl(v) {
                v = v.trim();
                const ed = v.match(/edpuzzle\.com\/(?:embed\/)?(?:media|assignments)\/([\w-]+)/i);
                if (ed && /media\//i.test(v)) return 'https://edpuzzle.com/embed/media/' + ed[1];
                if (v.includes('youtube.com/watch?v=')) return v.replace('watch?v=', 'embed/').split('&')[0];
                if (v.includes('youtu.be/')) return v.replace('youtu.be/', 'youtube.com/embed/').split('?')[0];
                return v;
            },
            // ===== EDITOR BANYAK VIDEO (tab Video 1, Video 2, ...) =====
            vtInit(course) {
                const toWatch = u => (u && u.includes('youtube.com/embed/')) ? u.replace('embed/', 'watch?v=') : (u || '');
                if (course) {
                    this.state.tempVideos = this.getVideos(course).map(v => ({ title: v.title, url: toWatch(v.url), failMode: v.failMode, start: this.fmtTime(v.start), end: this.fmtTime(v.end), questions: JSON.parse(JSON.stringify(v.qs)) }));
                } else {
                    this.state.tempVideos = [{ title: '', url: '', failMode: 'start', start: '', end: '', questions: [] }];
                }
                this.vtLoad(0);
            },
            vtLoad(i) {
                const v = this.state.tempVideos[i]; if (!v) return;
                this.state.curVideo = i;
                this.state.tempVQ = v.questions;
                document.getElementById('f-video').value = v.url || '';
                document.getElementById('f-video-title').value = v.title || '';
                document.getElementById('f-video-start').value = v.start || '';
                document.getElementById('f-video-end').value = v.end || '';
                document.getElementById('f-vq-mode').value = v.failMode || 'start';
                document.getElementById('f-video-no').innerText = i + 1;
                this.renderVQ();
                this.renderVideoTabs();
            },
            vtStore() {
                const v = this.state.tempVideos[this.state.curVideo]; if (!v) return;
                this.readVQ();
                v.questions = this.state.tempVQ;
                v.url = document.getElementById('f-video').value;
                v.title = document.getElementById('f-video-title').value;
                v.start = document.getElementById('f-video-start').value;
                v.end = document.getElementById('f-video-end').value;
                v.failMode = document.getElementById('f-vq-mode').value;
            },
            vtSelect(i) { this.vtStore(); this.vtLoad(i); },
            vtAdd() {
                this.vtStore();
                this.state.tempVideos.push({ title: '', url: '', failMode: 'start', start: '', end: '', questions: [] });
                this.vtLoad(this.state.tempVideos.length - 1);
            },
            vtRemove() {
                if (this.state.tempVideos.length <= 1) return;
                const i = this.state.curVideo;
                if (!confirm('Hapus Video ' + (i + 1) + ' dari modul ini? Soal-soal di dalam video ini ikut terhapus saat modul disimpan.')) return;
                this.vtStore();
                this.state.tempVideos.splice(i, 1);
                this.vtLoad(Math.max(0, i - 1));
            },
            renderVideoTabs() {
                const el = document.getElementById('f-video-tabs'); if (!el) return;
                const cur = this.state.curVideo, n = this.state.tempVideos.length;
                el.innerHTML = this.state.tempVideos.map((v, i) => `<button type="button" onclick="app.vtSelect(${i})" class="px-3 py-1 rounded-md text-xs font-bold border ${i === cur ? 'bg-brand-blue text-white border-brand-blue' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}">Video ${i + 1}</button>`).join('')
                    + `<button type="button" onclick="app.vtAdd()" class="px-3 py-1 rounded-md text-xs font-bold border border-dashed border-green-500 text-green-700 hover:bg-green-50"><i class="fa-solid fa-plus mr-1"></i> Tambah Video</button>`
                    + (n > 1 ? `<button type="button" onclick="app.vtRemove()" class="px-3 py-1 rounded-md text-xs font-bold border border-red-300 text-red-600 hover:bg-red-50 ml-auto"><i class="fa-solid fa-trash mr-1"></i> Hapus Video ${cur + 1}</button>` : '');
            },

            addVQ() { this.readVQ(); this.state.tempVQ.push({ time: 30, type: 'mc', ans: '', q: '', qImg: null, options: ['', '', '', '', ''], optImgs: [null, null, null, null, null], answer: 0 }); this.renderVQ(); },
            delVQ(i) { this.readVQ(); this.state.tempVQ.splice(i, 1); this.renderVQ(); },
            readVQ() {
                const box = document.getElementById('f-vq-list');
                if (!box) return;
                const prev = this.state.tempVQ || [];
                this.state.tempVQ = [...box.querySelectorAll('[data-vq]')].map((el, i) => {
                    const p = prev[i] || {};
                    const opts = [...el.querySelectorAll('.vq-o')].map(o => o.value);
                    const ans = el.querySelector('.vq-a'), sa = el.querySelector('.vq-ans');
                    return {
                        time: parseInt(el.querySelector('.vq-t').value) || 0,
                        type: el.querySelector('.vq-type').value,
                        q: el.querySelector('.vq-q').value,
                        qImg: p.qImg || null,
                        options: opts.length ? opts : (p.options || ['', '', '', '', '']),
                        optImgs: p.optImgs || [null, null, null, null, null],
                        answer: ans ? (parseInt(ans.value) || 0) : (p.answer || 0),
                        ans: sa ? sa.value : (p.ans || '')
                    };
                });
            },
            vqType(i, v) { this.readVQ(); this.state.tempVQ[i].type = v; this.renderVQ(); },
            vqPaste(e, i, slot) {
                const items = (e.clipboardData && e.clipboardData.items) || [];
                for (const it of items) {
                    if (it.type && it.type.indexOf('image') === 0) {
                        const f = it.getAsFile();
                        if (f) { e.preventDefault(); this.vqUploadFile(i, slot, f); return; }
                    }
                }
            },
            normAns(t) { return String(t || '').toLowerCase().replace(/\$/g, '').replace(/\s+/g, '').replace(/,/g, '.').replace(/\.$/, ''); },
            numVal(t) {
                const m = t.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
                if (m) return parseFloat(m[2]) ? parseFloat(m[1]) / parseFloat(m[2]) : null;
                return /^-?\d+(?:\.\d+)?$/.test(t) ? parseFloat(t) : null;
            },
            checkShort(q, val) {
                const v = this.normAns(val); if (!v) return false;
                const vn = this.numVal(v);
                return String(q.ans || '').split(';').some(a => {
                    const n = this.normAns(a); if (!n) return false;
                    if (n === v) return true;
                    const an = this.numVal(n);
                    return an !== null && vn !== null && Math.abs(an - vn) < 1e-9;
                });
            },
            vqImgUrl(img) { return img && img.fileId ? 'https://drive.google.com/thumbnail?id=' + img.fileId + '&sz=w1000' : ''; },
            mathText(t) {
                // Teks aman (di-escape) + baris baru. Rumus ditulis dengan $...$ lalu dirender KaTeX.
                return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
            },
            renderMath(el) {
                if (!el) return;
                if (window.renderMathInElement) {
                    try { renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); } catch (e) {}
                } else {
                    setTimeout(() => this.renderMath(el), 400);   // KaTeX belum selesai dimuat
                }
            },
            vqInsert(i, snippet) {
                const el = this.state.vqFocus && this.state.vqFocus.i === i ? this.state.vqFocus.el : document.querySelector(`[data-vq="${i}"] .vq-q`);
                if (!el) return;
                const st = el.selectionStart || 0, en = el.selectionEnd || 0;
                el.value = el.value.slice(0, st) + snippet + el.value.slice(en);
                const cur = el.value.indexOf('{}', st);
                el.focus();
                el.setSelectionRange(st + snippet.length, st + snippet.length);
                this.vqPreview(i);
            },
            vqPreview(i) {
                const root = document.querySelector(`[data-vq="${i}"]`); if (!root) return;
                const rows = [this.mathText(root.querySelector('.vq-q').value)];
                root.querySelectorAll('.vq-o').forEach((o, k) => { if (o.value) rows.push('<b>' + 'ABCDE'[k] + '.</b> ' + this.mathText(o.value)); });
                const pv = root.querySelector('.vq-pv');
                pv.innerHTML = rows.filter(r => r).map(r => `<div>${r}</div>`).join('');
                this.renderMath(pv);
            },
            vqUpload(i, slot, input) {
                const file = input.files[0]; input.value = '';
                if (file) this.vqUploadFile(i, slot, file);
            },
            async vqUploadFile(i, slot, file) {
                this.readVQ();
                this.showToast('Mengunggah gambar ke Google Drive...');
                try {
                    const { base64, mimeType, fileName } = await this.compressImageForUpload(file);
                    const res = await fetch(appsScriptUrl, { method: 'POST', body: JSON.stringify({
                        fileName: 'Soal_' + Date.now() + '_' + fileName, mimeType: mimeType, base64Data: base64.split(',')[1],
                        courseTitle: (document.getElementById('f-title').value || 'Umum'), uploadType: 'soal-video'
                    }) });
                    const r = await res.json();
                    if (r.status !== 'success') throw new Error(r.message || 'gagal');
                    const q = this.state.tempVQ[i];
                    if (slot === 'q') q.qImg = { fileId: r.fileId };
                    else q.optImgs[slot] = { fileId: r.fileId };
                    this.renderVQ();
                    this.showToast('Gambar terpasang.');
                } catch (err) {
                    this.showToast('Gagal upload gambar: ' + (err.message || err), true);
                }
            },
            vqRemoveImg(i, slot) {
                this.readVQ();
                const q = this.state.tempVQ[i];
                const img = slot === 'q' ? q.qImg : q.optImgs[slot];
                if (img && img.fileId && !this.isFileShared(img.fileId, this.state.editingCourseId)) this.deleteFilesFromDrive([img.fileId]);
                if (slot === 'q') q.qImg = null; else q.optImgs[slot] = null;
                this.renderVQ();
            },
            renderVQ() {
                const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                const syms = [['a/b', '\\frac{a}{b}'], ['x²', '^{2}'], ['xₙ', '_{n}'], ['√', '\\sqrt{x}'], ['π', '\\pi '], ['×', '\\times '], ['÷', '\\div '], ['≤', '\\leq '], ['≥', '\\geq '], ['≠', '\\neq '], ['±', '\\pm '], ['∞', '\\infty '], ['°', '^{\\circ}'], ['θ', '\\theta '], ['Σ', '\\sum_{i=1}^{n}'], ['∫', '\\int_{a}^{b}'], ['sin', '\\sin ']];
                const imgBox = (img, i, slot) => img
                    ? `<span class="inline-flex items-center gap-1"><img src="${this.vqImgUrl(img)}" class="h-12 rounded border"><button type="button" onclick="app.vqRemoveImg(${i},'${slot}')" class="text-red-500 text-xs"><i class="fa-solid fa-xmark"></i></button></span>`
                    : `<label class="text-[11px] text-brand-blue cursor-pointer whitespace-nowrap"><i class="fa-solid fa-image"></i> Gambar<input type="file" accept="image/*" class="hidden" onchange="app.vqUpload(${i},${typeof slot === 'number' ? slot : "'q'"},this)"></label>`;
                this.state.tempVQ.forEach(x => {
                    x.optImgs = x.optImgs || [];
                    while (x.options.length < 5) x.options.push('');
                    while (x.optImgs.length < 5) x.optImgs.push(null);
                });
                document.getElementById('f-vq-list').innerHTML = this.state.tempVQ.map((x, i) => `
                    <div data-vq="${i}" class="bg-white border border-green-200 rounded-md p-2 space-y-1">
                        <div class="flex items-center gap-2 text-xs">
                            <b>Soal ${i + 1}</b> muncul di detik ke-
                            <input type="number" min="1" class="vq-t border rounded p-1 w-20" value="${x.time}">
                            <select class="vq-type border rounded p-1" onchange="app.vqType(${i},this.value)"><option value="mc" ${(x.type || 'mc') === 'mc' ? 'selected' : ''}>Pilihan ganda</option><option value="short" ${x.type === 'short' ? 'selected' : ''}>Isian singkat</option></select>
                            <button type="button" onclick="app.delVQ(${i})" class="ml-auto text-red-500"><i class="fa-solid fa-trash"></i></button>
                        </div>
                        <div class="flex flex-wrap gap-1">${syms.map(sy => `<button type="button" onclick='app.vqInsert(${i}, ${JSON.stringify(sy[1]).replace(/'/g, "&#39;")})' class="px-1.5 py-0.5 text-xs border rounded bg-gray-50 hover:bg-gray-200">${sy[0]}</button>`).join('')}</div>
                        <p class="text-[10px] text-gray-500">Tulis rumus di antara tanda dolar, contoh: <code>$\\frac{x+1}{2}$</code>. Klik kolom, lalu klik tombol simbol untuk menyisipkan.</p>
                        <textarea class="vq-q w-full border rounded p-1 text-sm" rows="2" placeholder="Pertanyaan... (boleh berisi rumus $x^2+1$)" onfocus="app.state.vqFocus={i:${i},el:this}" onpaste="app.vqPaste(event,${i},'q')" oninput="app.vqPreview(${i})">${esc(x.q)}</textarea>
                        <p class="text-[10px] text-gray-500">Tip: salin gambar lalu tekan Ctrl+V di kolom ini untuk menempelkannya sebagai gambar soal.</p>
                        <div class="text-xs">Gambar soal: ${imgBox(x.qImg, i, 'q')}</div>
                        ${x.type === 'short' ? `<label class="text-xs block">Jawaban benar (pisahkan dengan <b>;</b> jika ada beberapa bentuk benar, mis. <code>1/2; 0,5</code>)
                            <input class="vq-ans w-full border rounded p-1 text-sm mt-1" value="${esc(x.ans || '')}" placeholder="Contoh: 12"></label>` : `${x.options.map((o, k) => `<div class="flex items-center gap-2"><input class="vq-o flex-1 border rounded p-1 text-sm" placeholder="Pilihan ${'ABCDE'[k]} (boleh rumus atau kosong jika hanya gambar)" value="${esc(o)}" onfocus="app.state.vqFocus={i:${i},el:this}" onpaste="app.vqPaste(event,${i},${k})" oninput="app.vqPreview(${i})">${imgBox(x.optImgs[k], i, k)}</div>`).join('')}
                        <label class="text-xs">Jawaban benar:
                            <select class="vq-a border rounded p-1">${['A', 'B', 'C', 'D', 'E'].map((l, k) => `<option value="${k}" ${x.answer === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
                        </label>`}
                        <div class="vq-pv border-t border-dashed mt-1 pt-1 text-sm text-gray-700 bg-gray-50 rounded p-1" title="Pratinjau"></div>
                    </div>`).join('');
                this.state.tempVQ.forEach((x, i) => this.vqPreview(i));
            },

            ivLoadAPI() {
                return new Promise(res => {
                    if (window.YT && YT.Player) return res();
                    const prev = window.onYouTubeIframeAPIReady;
                    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
                    if (!document.getElementById('yt-api')) {
                        const t = document.createElement('script');
                        t.id = 'yt-api'; t.src = 'https://www.youtube.com/iframe_api';
                        document.head.appendChild(t);
                    }
                });
            },
            // ===== LAYAR PENUH =====
            // Yang diperbesar adalah KOTAK video (bersama lapisan pencegah lompat dan soal), bukan hanya pemutar YouTube,
            // sehingga aturan tidak bisa skip dan soal interaktif tetap aktif di layar penuh.
            ivFullscreen() {
                const box = document.getElementById('iv-box'); if (!box) return;
                if (box.classList.contains('iv-fs')) { this.ivExitFs(); return; }
                if (!this._fsBound) {
                    this._fsBound = true;
                    const onChange = () => {
                        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
                        const b = document.getElementById('iv-box');
                        if (fsEl && b && fsEl === b) this._fsNative = true;
                        else if (!fsEl && this._fsNative) { this._fsNative = false; this.ivExitFs(); }   // keluar lewat Esc / gestur kembali
                    };
                    document.addEventListener('fullscreenchange', onChange);
                    document.addEventListener('webkitfullscreenchange', onChange);
                }
                box.classList.add('iv-fs');   // layar penuh buatan sendiri (juga jalan di iPhone)
                document.body.style.overflow = 'hidden';
                const req = box.requestFullscreen || box.webkitRequestFullscreen;
                if (req) {
                    try {
                        const r = req.call(box);
                        if (r && r.then) {
                            r.then(() => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {});
                        }
                    } catch (e) {}
                }
                const b = document.getElementById('iv-fs-btn'); if (b) b.innerHTML = '<i class="fa-solid fa-compress"></i>';
                this.ivSyncHud();
                if (window.innerHeight > window.innerWidth) this.showToast('Putar HP ke mode lanskap agar video lebih besar.');
            },
            ivExitFs() {
                const box = document.getElementById('iv-box'); if (!box) return;
                const was = box.classList.contains('iv-fs');
                box.classList.remove('iv-fs');
                document.body.style.overflow = '';
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
                if (fsEl) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} }
                if (was) { try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {} }
                const b = document.getElementById('iv-fs-btn'); if (b) b.innerHTML = '<i class="fa-solid fa-expand"></i>';
                this.ivSyncHud();
            },
            // Bilah kontrol kecil di dalam layar penuh (hanya untuk siswa yang belum tuntas; yang tuntas memakai kontrol YouTube).
            ivSyncHud() {
                const box = document.getElementById('iv-box'), hud = document.getElementById('iv-hud'), q = document.getElementById('iv-question');
                if (!box || !hud || !q) return;
                const iv = this.state.iv;
                hud.classList.toggle('hidden', !(box.classList.contains('iv-fs') && iv && !iv.free && q.classList.contains('hidden')));
            },

            ivDestroy() {
                try { this.ivExitFs(); } catch (e) {}
                const iv = this.state.iv;
                if (iv) { clearInterval(iv.timer); try { iv.player.destroy(); } catch (e) {} }
                this.state.iv = null;
                const w = document.getElementById('iv-wrap');
                if (w) {
                    w.classList.add('hidden');
                    const old = document.getElementById('iv-player');
                    if (!old) { const d = document.createElement('div'); d.id = 'iv-player'; d.className = 'absolute inset-0 w-full h-full'; document.getElementById('iv-shield').before(d); }
                }
            },
            async ivStart(course, vi = 0) {
                this.ivDestroy();
                const V = this.getVideos(course)[vi] || this.getVideos(course)[0];
                const nisn = this.state.currentUser ? this.state.currentUser.nisn : null;
                const prog = nisn ? this.getProg(nisn, course) : null;
                const done = !!(prog && prog.vDone[vi]) || !!(nisn && (course.completedBy || []).includes(nisn));
                this.state.videoDone = done || this.state.role === 'admin';
                const qs = [...V.qs].sort((a, b) => a.time - b.time);
                const part = (!done && prog && prog.parts[vi]) || null;
                const segStart = V.start || 0, segEnd = V.end || 0;
                const startIdx = part ? Math.min(part.idx || 0, qs.length) : 0;
                const startTime = Math.max(part ? (part.time || 0) : 0, segStart);
                const iv = this.state.iv = { qs, idx: startIdx, max: startTime, wait: false, course, vi, start: segStart, end: segEnd, mode: V.failMode || 'start', player: null, timer: null };
                document.getElementById('iv-wrap').classList.remove('hidden');
                document.getElementById('iv-q-text').parentElement.parentElement.classList.add('hidden');
                // Siswa yang sudah tuntas (dan guru) memakai pemutar YouTube biasa: bisa dipercepat, diulang, dan dilompati.
                const free = done || this.state.role === 'admin';
                iv.free = free;
                document.getElementById('iv-shield').classList.toggle('hidden', free);
                document.getElementById('iv-bar-wrap').classList.toggle('hidden', free);
                const segNote = (segStart || segEnd) ? ' Bagian video yang ditonton: ' + (this.fmtTime(segStart) || '0:00') + ' - ' + (segEnd ? this.fmtTime(segEnd) : 'akhir') + '.' : '';
                this.ivStatus((free ? 'Video sudah tuntas. Kamu bebas menonton ulang: bisa dipercepat, diulang, dan dilompati seperti video YouTube biasa.' : (part ? 'Progres tersimpan: video dilanjutkan dari soal terakhir yang sudah kamu jawab benar.' : 'Tonton video sampai selesai dan jawab semua soal dengan benar. Video tidak bisa dipercepat/dilewati.')) + segNote);
                await this.ivLoadAPI();
                if (this.state.iv !== iv) return;
                const pv = { start: Math.floor(startTime), controls: free ? 1 : 0, disablekb: free ? 0 : 1, rel: 0, modestbranding: 1, fs: free ? 1 : 0, playsinline: 1, cc_load_policy: 0, iv_load_policy: 3 };
                if (segEnd) pv.end = Math.floor(segEnd);
                iv.player = new YT.Player('iv-player', {
                    videoId: this.ytId(V.url),
                    playerVars: pv,
                    events: {
                        onReady: e => this.ivNoCaptions(e.target),
                        onStateChange: e => { if (e.data === 1) this.ivNoCaptions(e.target); this.ivState(e); }
                    }
                });
                iv.timer = setInterval(() => this.ivTick(), 250);
            },
            // Tampilkan video ke-vi pada area video bersama (judul, pemutar, rangkuman hanya di video terakhir).
            showVideoStep(course, vi) {
                const vids = this.getVideos(course), V = vids[vi] || vids[0], k = vids.length;
                this.state.shownVideo = vi;
                const esc = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
                const label = k > 1 ? 'Video ' + (vi + 1) + (V.title ? ': ' + V.title : '') : (V.title || 'Video Pembelajaran');
                document.getElementById('learn-video-heading').innerHTML = '<i class="fa-solid fa-play text-brand-blue mr-2"></i> ' + esc(label);
                let vidUrl = V.url || '';
                if (vidUrl.includes('watch?v=')) vidUrl = vidUrl.replace('watch?v=', 'embed/');
                const isYT = !!this.ytId(vidUrl);
                if (isYT) {
                    vidUrl = 'https://www.youtube.com/embed/' + this.ytId(vidUrl) + '?rel=0&cc_load_policy=0&iv_load_policy=3&enablejsapi=1' + (V.start ? '&start=' + V.start : '') + (V.end ? '&end=' + V.end : '');
                }
                const hasIV = V.qs.length && this.ytId(vidUrl);
                const frameBox = document.getElementById('learn-video').parentElement;
                this.ivDestroy();
                this.state.videoDone = true;
                if (hasIV) {
                    frameBox.classList.add('hidden');
                    document.getElementById('learn-video').src = '';
                    this.ivStart(course, vi);
                } else {
                    frameBox.classList.remove('hidden');
                    const lf = document.getElementById('learn-video');
                    lf.onload = isYT ? () => this.plainNoCaptions(lf) : null;
                    lf.src = vidUrl;
                }
                document.getElementById('summary-upload-section').style.display = (vi === k - 1) ? '' : 'none';
            },
            // ===== PROGRES SISWA (node Firebase tersendiri: progress/<nisn>/<idModul>) =====
            // Dipisah dari data modul supaya tidak tertimpa saat guru/siswa lain menyimpan daftar modul.
            // ===== BANYAK VIDEO (setiap video = 1 checkpoint) =====
            getVideos(course) {
                const list = [{ title: course.videoTitle || '', url: course.videoUrl, qs: course.videoQuestions || [], failMode: course.videoFailMode || 'start', start: course.videoStart || 0, end: course.videoEnd || 0 }];
                (course.extraVideos || []).forEach(v => list.push({ title: v.title || '', url: v.url, qs: v.videoQuestions || [], failMode: v.failMode || 'start', start: v.start || 0, end: v.end || 0 }));
                return list;
            },
            // "1:30" -> 90 detik; kosong -> null; format salah -> NaN
            parseTime(str) {
                const t = String(str || '').trim();
                if (!t) return null;
                if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return NaN;
                const parts = t.split(':').map(Number);
                if (parts.slice(1).some(n => n > 59)) return NaN;
                return parts.reduce((a, n) => a * 60 + n, 0);
            },
            fmtTime(sec) {
                if (!sec) return '';
                const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60);
                return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
            },
            // Pesan error jika rentang/soal tidak valid; null jika aman.
            checkVideoRange(no, st, en, qs) {
                if (st !== null && en !== null && en <= st) return `Video ${no}: waktu "Berhenti di" harus lebih besar dari "Mulai dari".`;
                const lo = st || 0, hi = en ? en - 1 : Infinity;
                const bad = (qs || []).find(x => x.time < lo || x.time > hi);
                if (bad) return `Video ${no}: soal di detik ke-${bad.time} berada di luar rentang video yang ditampilkan (${this.fmtTime(lo) || '0:00'} - ${en ? this.fmtTime(en) : 'akhir'}). Ubah waktu soal atau rentang videonya.`;
                return null;
            },
            stepInfo(course) {
                const k = course ? this.getVideos(course).length : 1;
                return { k, total: k + 3, exercise: k + 2, review: k + 3 };
            },
            stepKind(course, step) {
                const info = this.stepInfo(course);
                if (step <= 1) return { kind: 'guide' };
                if (step <= 1 + info.k) return { kind: 'video', vi: step - 2 };
                if (step === info.exercise) return { kind: 'exercise' };
                return { kind: 'review' };
            },
            // Progres disimpan sebagai NAMA tahap (g, v1, v2, ..., l, r) supaya tetap benar walau jumlah video diubah guru.
            stageOf(course, step) {
                const x = this.stepKind(course, step);
                return x.kind === 'guide' ? 'g' : x.kind === 'video' ? 'v' + (x.vi + 1) : x.kind === 'exercise' ? 'l' : 'r';
            },
            stepOfStage(course, stage) {
                const info = this.stepInfo(course);
                if (stage === 'g') return 1;
                if (stage === 'l') return info.exercise;
                if (stage === 'r') return info.review;
                const m = /^v(\d+)$/.exec(stage || '');
                if (m) { const n = parseInt(m[1]); return n <= info.k ? 1 + n : info.exercise; }
                return 1;
            },
            vKeys(vi) { return vi === 0 ? { done: 'videoDone', idx: 'vIdx', time: 'vTime' } : { done: 'videoDone_' + (vi + 1), idx: 'vIdx_' + (vi + 1), time: 'vTime_' + (vi + 1) }; },

            getProg(nisn, course) {
                const n = String(nisn), cid = String(course.id);
                const p = (this.state.progress && this.state.progress[n] && this.state.progress[n][cid]) || {};
                const legacyStages = ['g', 'g', 'v1', 'l', 'r'];   // nomor checkpoint lama (4 tahap) -> nama tahap
                const fromNum = num => { const v = parseInt(num) || 0; return v ? this.stepOfStage(course, legacyStages[Math.min(v, 4)]) : 0; };
                const stepP = p.stage ? this.stepOfStage(course, p.stage) : fromNum(p.step);
                const stepL = fromNum(course.stepProgress && course.stepProgress[n]);
                const step = Math.max(stepP, stepL) || 1;
                const vids = this.getVideos(course);
                const vDone = vids.map((v, i) => {
                    const kk = this.vKeys(i);
                    const flag = !!p[kk.done] || (i === 0 && !!(course.videoProgress && course.videoProgress[n]));
                    return flag || step > i + 2;   // sudah melewati checkpoint video ini
                });
                const parts = vids.map((v, i) => {
                    const kk = this.vKeys(i);
                    if (p[kk.idx] !== undefined) return { idx: p[kk.idx], time: p[kk.time] || 0 };
                    return i === 0 ? ((course.videoPartial && course.videoPartial[n]) || null) : null;
                });
                return { step, vDone, parts, videoDone: vDone[0], part: parts[0], reopen: !!p.reopen };
            },
            setProg(nisn, course, patch) {
                const n = String(nisn), cid = String(course.id);
                if (!this.state.progress) this.state.progress = {};
                if (!this.state.progress[n]) this.state.progress[n] = {};
                this.state.progress[n][cid] = Object.assign({}, this.state.progress[n][cid], patch);
                database.ref('progress/' + n + '/' + cid).update(patch).catch(() => {
                    // Cadangan jika aturan Firebase menolak node baru: simpan di data modul seperti sebelumnya.
                    if (patch.step !== undefined) this.saveCourseField(course, 'stepProgress', n, patch.step);
                    if (patch.videoDone) this.saveCourseField(course, 'videoProgress', n, { completedAt: new Date().toISOString() });
                    if (patch.vIdx !== undefined) this.saveCourseField(course, 'videoPartial', n, { idx: patch.vIdx, time: patch.vTime || 0 });
                });
            },
            // Daftar NISN yang sudah tuntas / sudah sampai Latihan-Review pada modul ini (dipakai saat guru menambah video baru).
            studentsPastVideos(course, oldK) {
                const cid = String(course.id), oldExercise = oldK + 2;
                const set = new Set((course.completedBy || []).map(String));
                Object.keys(this.state.progress || {}).forEach(n => {
                    const p = this.state.progress[n] && this.state.progress[n][cid];
                    if (p && (p.stage === 'l' || p.stage === 'r' || (!p.stage && parseInt(p.step) >= oldExercise))) set.add(n);
                });
                Object.keys(course.submissions || {}).forEach(n => { const s = course.submissions[n]; if (s && s.tugas) set.add(String(n)); });
                return [...set];
            },
            // Arahkan siswa tersebut kembali ke video baru pertama; video lama tetap dianggap selesai.
            reopenForNewVideos(course, oldK, list) {
                const cid = String(course.id);
                const patch = { stage: 'v' + (oldK + 1), step: oldK + 2, reopen: true };
                if (!this.state.progress) this.state.progress = {};
                list.forEach(n => {
                    if (!this.state.progress[n]) this.state.progress[n] = {};
                    this.state.progress[n][cid] = Object.assign({}, this.state.progress[n][cid], patch);
                    try { database.ref('progress/' + n + '/' + cid).update(patch).catch(() => {}); } catch (e) {}
                });
            },
            saveStepProgress(course, step) {
                const nisn = this.state.currentUser && this.state.currentUser.nisn;
                if (!course || !nisn || this.state.role === 'admin') return;
                if (this.getProg(nisn, course).step >= step) return;
                this.setProg(nisn, course, { stage: this.stageOf(course, step), step: step });
            },
            saveVideoPartial(idx, time) {
                const iv = this.state.iv, nisn = this.state.currentUser && this.state.currentUser.nisn;
                if (!iv || !nisn || this.state.role === 'admin') return;
                const kk = this.vKeys(iv.vi || 0);
                this.setProg(nisn, iv.course, { [kk.idx]: idx, [kk.time]: time });
            },
            // Matikan subtitle otomatis YouTube (menutupi layar/rumus). Memakai perintah pemutar, diulang tiap beberapa detik.
            ivNoCaptions(p) {
                try { p.unloadModule('captions'); } catch (e) {}
                try { p.unloadModule('cc'); } catch (e) {}
            },
            plainNoCaptions(frame) {
                const send = () => {
                    try {
                        const w = frame.contentWindow; if (!w) return;
                        w.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
                        ['captions', 'cc'].forEach(m => w.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: [m] }), '*'));
                    } catch (e) {}
                };
                send(); setTimeout(send, 1500); setTimeout(send, 4000);
            },
            ivStatus(t) { document.getElementById('iv-status').innerText = t; },
            ivToggle() {
                const iv = this.state.iv; if (!iv || !iv.player || iv.wait) return;
                try { iv.player.getPlayerState() === 1 ? iv.player.pauseVideo() : iv.player.playVideo(); } catch (e) {}
            },
            ivState(e) {
                const iv = this.state.iv; if (!iv) return;
                const pp = `<i class="fa-solid fa-${e.data === 1 ? 'pause' : 'play'}"></i>`;
                document.getElementById('iv-btn').innerHTML = pp;
                const hb = document.getElementById('iv-hud-btn'); if (hb) hb.innerHTML = pp;
                if (e.data === 0 && !iv.wait) this.ivFinish();
            },
            ivTick() {
                const iv = this.state.iv; if (!iv || !iv.player || !iv.player.getCurrentTime || iv.wait) return;
                iv._n = (iv._n || 0) + 1;
                if (iv._n % 20 === 0) this.ivNoCaptions(iv.player);   // cek ulang tiap ~5 detik
                const t = iv.player.getCurrentTime(), dur = iv.player.getDuration() || 1;
                const done = this.state.videoDone;
                if (!done && iv.start && t < iv.start - 0.5) { iv.player.seekTo(iv.start, true); return; }   // tidak boleh sebelum titik mulai
                if (!done && iv.end && t >= iv.end - 0.25 && iv.idx >= iv.qs.length) { iv.player.pauseVideo(); this.ivFinish(); return; }   // batas akhir
                if (!done && t > iv.max + 1.2) { iv.player.seekTo(iv.max, true); return; }   // anti-skip
                if (t > iv.max) iv.max = t;
                if (!done && iv.player.getPlaybackRate() !== 1) iv.player.setPlaybackRate(1);   // anti-speedup (hanya untuk yang belum tuntas)
                const base = iv.start || 0, top = iv.end || dur, span = Math.max(1, top - base);
                document.getElementById('iv-bar').style.width = (Math.max(0, Math.min(t, top) - base) / span * 100) + '%';
                const f = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
                document.getElementById('iv-time').innerText = f(Math.max(0, t - base)) + ' / ' + f(span);
                const hbar = document.getElementById('iv-hud-bar'); if (hbar) hbar.style.width = document.getElementById('iv-bar').style.width;
                const htime = document.getElementById('iv-hud-time'); if (htime) htime.innerText = document.getElementById('iv-time').innerText;
                this.ivSyncHud();
                if (!done && iv.idx < iv.qs.length && t >= iv.qs[iv.idx].time) this.ivAsk(iv.qs[iv.idx]);
            },
            ivAsk(q) {
                const iv = this.state.iv; iv.wait = true; iv.player.pauseVideo();
                const box = document.getElementById('iv-question');
                document.getElementById('iv-q-num').innerText = (iv.idx + 1) + '/' + iv.qs.length;
                const qt = document.getElementById('iv-q-text');
                qt.innerHTML = this.mathText(q.q) + (q.qImg ? `<img src="${this.vqImgUrl(q.qImg)}" class="mt-3 max-w-full max-h-64 rounded border mx-auto block">` : '');
                this.renderMath(qt);
                document.getElementById('iv-q-feedback').classList.add('hidden');
                const ob = document.getElementById('iv-q-options');
                const oi = q.optImgs || [];
                ob.innerHTML = q.options.map((o, k) => (o || oi[k]) ? `<button type="button" onclick="app.ivAnswer(${k})" class="w-full text-left border-2 border-gray-200 hover:border-brand-blue rounded-lg p-3 text-sm font-medium"><b>${'ABCDE'[k]}.</b> ${this.mathText(o)}${oi[k] ? `<img src="${this.vqImgUrl(oi[k])}" class="mt-2 max-h-32 max-w-full rounded border">` : ''}</button>` : '').join('');
                this.renderMath(ob);
                if (q.type === 'short') {
                    ob.innerHTML = `<input id="iv-short" type="text" autocomplete="off" class="w-full border-2 border-gray-300 focus:border-brand-blue rounded-lg p-3 text-sm outline-none" placeholder="Ketik jawabanmu di sini..." onkeydown="if(event.key==='Enter')app.ivSubmitShort()">
                        <button type="button" id="iv-short-btn" onclick="app.ivSubmitShort()" class="mt-2 bg-brand-blue text-white px-5 py-2 rounded-lg font-bold">Jawab</button>`;
                    setTimeout(() => { const f = document.getElementById('iv-short'); if (f) f.focus(); }, 100);
                }
                box.classList.remove('hidden');
                this.ivSyncHud();
            },
            ivSubmitShort() {
                const iv = this.state.iv; if (!iv) return;
                const f = document.getElementById('iv-short');
                if (!f || !f.value.trim()) { this.showToast('Ketik jawabanmu dulu.', true); return; }
                f.disabled = true; document.getElementById('iv-short-btn').disabled = true;
                this.ivResult(this.checkShort(iv.qs[iv.idx], f.value));
            },
            ivAnswer(k) {
                const _q = this.state.iv && this.state.iv.qs[this.state.iv.idx];
                this.ivResult(!!_q && k === _q.answer);
            },
            ivResult(correct) {
                const iv = this.state.iv; if (!iv) return;
                const q = iv.qs[iv.idx], fb = document.getElementById('iv-q-feedback');
                document.querySelectorAll('#iv-q-options button, #iv-q-options input').forEach(b => b.disabled = true);
                fb.classList.remove('hidden');
                if (correct) {
                    fb.className = 'mt-4 text-sm font-bold text-brand-green';
                    fb.innerText = 'Benar! Video dilanjutkan...';
                    this.saveVideoPartial(iv.idx + 1, q.time);
                    setTimeout(() => { iv.idx++; iv.wait = false; document.getElementById('iv-question').classList.add('hidden'); iv.player.playVideo(); }, 1000);
                } else {
                    fb.className = 'mt-4 text-sm font-bold text-red-600';
                    fb.innerText = iv.mode === 'segment' ? 'Jawaban salah. Kamu harus mengulang bagian video sebelumnya.' : 'Jawaban salah. Video belum tuntas, kamu harus mengulang dari awal.';
                    setTimeout(() => {
                        const back = iv.mode === 'segment' && iv.idx > 0 ? iv.qs[iv.idx - 1].time : (iv.start || 0);
                        iv.idx = iv.mode === 'segment' ? Math.max(0, iv.idx) : 0;
                        iv.max = back; iv.wait = false;
                        this.saveVideoPartial(iv.idx, back);
                        iv.player.seekTo(back, true); iv.player.playVideo();
                        document.getElementById('iv-question').classList.add('hidden');
                    }, 2200);
                }
            },
            ivFinish() {
                const iv = this.state.iv; if (!iv || this.state.videoDone) return;
                if (iv.idx < iv.qs.length) { iv.player.seekTo(iv.max, true); return; }
                this.state.videoDone = true;
                const course = iv.course, nisn = this.state.currentUser && this.state.currentUser.nisn;
                if (nisn && this.state.role !== 'admin') {
                    this.setProg(nisn, course, { [this.vKeys(iv.vi || 0).done]: true });
                }
                this.ivStatus('Video tuntas! Kamu bisa lanjut ke tahap berikutnya.');
                this.showToast('Video tuntas!');
            }
});
