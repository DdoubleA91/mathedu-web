// MathEdu Fase 3 — mulai
window.addEventListener('popstate', () => { if (app.state.panelUjianBuka) app._tutupPanelNyata(); });
        window.addEventListener('message', (ev) => {   // sinyal "panel siap" dari aplikasi Ujian Online
            if (ev.data && ev.data.tipe === 'panel-ujian-siap' && /(^https:\/\/script\.google\.com$)|(\.googleusercontent\.com$)/.test(ev.origin || '')) app.panelSiapDiterima();
        });
        window.onload = () => {
            app.init();
            app.goPage('home', true);
        };

