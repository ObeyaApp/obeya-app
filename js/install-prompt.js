// js/install-prompt.js
// Een kleine melding om de app op de telefoon of computer te zetten (PWA,
// manifest.webmanifest). Chrome en Edge geven met "beforeinstallprompt" zelf
// aan dat installeren kan; dan biedt de melding de knop Installeren. Op een
// iPhone of iPad bestaat dat niet; daar legt de melding uit hoe het via Deel
// gaat. Niet als de app al geïnstalleerd is, niet in de kamermodus, en na
// "Niet nu" dertig dagen niet (per browser). Pas na de eerste bewuste
// handeling in een sessie (keuze UX-designer, 4 december 2026), zodat de app
// eerst zichzelf laat zien; in het menu van de telefoon kan het altijd.

const ObeyaInstall = (function () {
  'use strict';

  const SLEUTEL = 'obeya-installeer-later';
  const DAGEN = 30;
  let uitgesteld = null; // het beforeinstallprompt-event van de browser
  let onChange = () => {};
  let gedaan = false; // al iets gedaan in deze sessie
  let gevraagd = false; // via het menu gevraagd: dan altijd tonen

  function lees() { try { return Number(localStorage.getItem(SLEUTEL)) || 0; } catch (e) { return 0; } }
  function schrijf(n) { try { localStorage.setItem(SLEUTEL, String(n)); } catch (e) { /* geen opslag */ } }

  // Puur, zodat het te testen is.
  function zichtbaar(s) {
    if (s.standalone || s.presentation || s.fileProtocol) return null;
    if (s.asked) return s.canPrompt ? 'prompt' : s.isIOS ? 'ios' : null;
    if (!s.handeling) return null;
    if (s.dismissedAt && s.now - s.dismissedAt < DAGEN * 86400000) return null;
    if (s.canPrompt) return 'prompt';
    if (s.isIOS) return 'ios';
    return null;
  }

  function staat(presentation) {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    const ua = nav.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
    const standalone = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || nav.standalone === true;
    return {
      standalone, presentation: !!presentation, isIOS, canPrompt: !!uitgesteld,
      fileProtocol: typeof location !== 'undefined' && location.protocol === 'file:',
      dismissedAt: lees(), now: Date.now(), handeling: gedaan, asked: gevraagd,
    };
  }

  // Kan deze browser de app installeren? Voor de regel in het menu.
  function kan() {
    const s = staat(false);
    return !s.standalone && !s.fileProtocol && (s.canPrompt || s.isIOS);
  }

  // De eerste bewuste handeling (een klik op iets in de app).
  function handeling() {
    if (gedaan) return;
    gedaan = true;
  }

  // Vanuit het menu: meteen installeren, of op een iPhone de uitleg tonen.
  function vanuitMenu() {
    if (uitgesteld) { installeer(); return; }
    gevraagd = true;
    onChange();
  }

  function banner(soort) {
    if (!soort) return '';
    const tekst = soort === 'ios'
      ? `Zet Obeya op je beginscherm: tik in Safari op <strong>Deel</strong> ${typeof ObeyaIcons !== 'undefined' ? ObeyaIcons.svg('share', { size: 16 }) : ''} en kies <strong>Zet op beginscherm</strong>.`
      : '<span class="install-banner__long">Zet Obeya op je telefoon of computer: hij opent dan als app, met een eigen icoon.</span><span class="install-banner__short">Zet Obeya als app op je beginscherm.</span>';
    return `<aside class="install-banner" role="region" aria-label="App installeren">
        <img src="img/favicon-obeya-192.png" alt="" width="40" height="40" class="install-banner__icon">
        <p class="install-banner__text">${tekst}</p>
        <div class="install-banner__buttons">
          ${soort === 'prompt' ? '<button type="button" class="btn btn--primary btn--small" data-action="install-app">Installeren</button>' : ''}
          <button type="button" class="btn btn--ghost btn--small" data-action="install-later">${soort === 'ios' ? 'Begrepen' : 'Niet nu'}</button>
        </div>
      </aside>`;
  }

  function render(presentation) {
    return banner(zichtbaar(staat(presentation)));
  }

  async function installeer() {
    if (!uitgesteld) return;
    const e = uitgesteld;
    uitgesteld = null;
    e.prompt();
    try { const k = await e.userChoice; if (k && k.outcome !== 'accepted') schrijf(Date.now()); } catch (err) { /* niets */ }
    onChange();
  }

  function later() {
    schrijf(Date.now());
    gevraagd = false;
    onChange();
  }

  function init(callback) {
    onChange = callback || onChange;
    if (typeof window === 'undefined') return;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); uitgesteld = e; onChange(); });
    window.addEventListener('appinstalled', () => { uitgesteld = null; onChange(); });
  }

  return { zichtbaar, banner, render, installeer, later, init, kan, handeling, vanuitMenu, DAGEN };
})();
