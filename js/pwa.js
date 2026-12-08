// MathEdu Fase 3 — pwa
// 📲 Tangkap event install PWA dari browser, tampilkan tombol Install manual
        window.addEventListener('beforeinstallprompt', (event) => {
            event.preventDefault();
            window.deferredInstallPrompt = event;
            const btn = document.getElementById('btn-install-pwa');
            btn.classList.remove('hidden');
            btn.classList.add('flex');
        });

        window.addEventListener('appinstalled', () => {
            document.getElementById('btn-install-pwa').classList.add('hidden');
            window.deferredInstallPrompt = null;
        });

        // 🔧 Daftarkan Service Worker untuk dukungan "Add to Home Screen"
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('sw.js').catch((err) => {
                    console.log('Pendaftaran Service Worker gagal:', err);
                });
            });
        }

        
