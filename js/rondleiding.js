// js/rondleiding.js
// De rondleiding (idee 128): korte routes per rol op het oefenbord (een eigen
// tabblad met de voorbeelddata, zie js/oefenbord.js), in een vast paneel
// rechtsonder (op de telefoon onderin) met een rand om het onderdeel waar de
// stap over gaat.
//
// Ontwerp (11 december 2026):
// - obeya-coach: elke stap begint met een vraag over de manier van werken,
//   pas daarna de knop; iedereen begint met "Het bord lezen";
// - ux-designer: een vast paneel in plaats van zwevende ballonnen, hooguit
//   vijf stappen per route, alleen in "Je eigen items bijwerken" doe je zelf
//   iets en ook dan kan elke stap gewoon met Volgende; de tekst verwijst naar
//   de Hulp in plaats van een tweede handleiding te worden;
// - data-guardian: alleen op het oefenbord, nooit op je eigen bord.
//
// ROUTES is gewone data (getest in tests/rondleiding.test.js: elke stap heeft
// een vraag, een tekst en een kop in de Hulp die bestaat). Het paneel leeft
// buiten #app, zodat het opnieuw tekenen van de app het niet raakt.

const ObeyaRondleiding = (function () {
  // Uit de voorbeelddata (data/obeya.json): een doel met een resultaat dat
  // Buiten koers staat, zonder notities; daar loop je de lus.
  const DEMO_DOEL = 'obj-b1';
  const DEMO_RESULTAAT = 'mr-doorlooptijd-tekst';

  // Per stap: doel (CSS-selector; het eerste zichtbare element krijgt de
  // rand), klaar (wat de app eerst laat zien: een weergave, en eventueel een
  // item open), vraag, tekst en hulp ([pagina, kop] in handleiding/).
  const ROUTES = [
    {
      id: 'lezen',
      titel: 'Het bord lezen',
      voor: 'Voor iedereen. Begin hier.',
      slot: 'Weet je nu waar jullie staan, wat afwijkt en wie het oppakt?',
      stappen: [
        {
          doel: '.theme-col',
          klaar: { view: 'board' },
          vraag: 'Waar werken we aan?',
          tekst: 'Elke kolom is een strategisch thema. De kaarten eronder zijn de doelen: wat jullie willen bereiken.',
          hulp: ['bord', 'wat-je-ziet'],
        },
        {
          doel: '.objective-card .status-pill',
          klaar: { view: 'board' },
          vraag: 'Liggen we op koers?',
          tekst: 'De status zegt of een doel op koers ligt: Op koers, Aandacht nodig, Buiten koers of Niet beoordeeld. Altijd met een symbool of woord, niet alleen een kleur.',
          hulp: ['obeya-methode', 'status-op-koers-niet-bezig'],
        },
        {
          doel: '.objective-card .owner-badge',
          klaar: { view: 'board' },
          vraag: 'Wie pakt het op?',
          tekst: 'Elk doel heeft één eigenaar. Die houdt het actueel en brengt het in het overleg.',
          hulp: ['obeya-methode', 'een-eigenaar-per-item'],
        },
        {
          doel: '.modal .chain',
          klaar: { view: 'board', open: ['objective', DEMO_DOEL] },
          vraag: 'Wanneer is het doel gehaald?',
          tekst: 'Onder een doel staan de meetbare resultaten, elk met "Klaar als". Daaronder het werk: projecten en acties. Samen is dat de keten.',
          hulp: ['obeya-methode', 'de-keten-in-dit-bord'],
        },
        {
          doel: '.timeline-wrap .modal-section',
          klaar: { view: 'agenda' },
          vraag: 'Wat vraagt aandacht?',
          tekst: 'De Agenda zet op een rij wat besproken moet worden: wat iemand op de agenda zette, en de gaten in de keten.',
          hulp: ['agenda', 'de-agenda'],
        },
      ],
    },
    {
      id: 'bijwerken',
      titel: 'Je eigen items bijwerken',
      voor: 'Als je eigenaar bent van een doel, resultaat, project of actie.',
      slot: 'Staat bij jouw items wat er speelt en wat je eraan doet?',
      stappen: [
        {
          doel: '.modal--detail .modal__title',
          klaar: { view: 'board', open: ['measurableResult', DEMO_RESULTAAT] },
          vraag: 'Wat is van jou?',
          tekst: 'Dit meetbare resultaat heeft een eigenaar. Als eigenaar houd jij het actueel, zodat het bord klopt als het team ernaar kijkt.',
          hulp: ['items', 'bekijken-en-bewerken'],
        },
        {
          doel: '.modal .prop__select--status',
          klaar: { view: 'board', open: ['measurableResult', DEMO_RESULTAAT] },
          vraag: 'Klopt de status nog?',
          tekst: 'Status gaat over koers, niet over hoe hard er gewerkt wordt. Probeer het: kies een andere status.',
          hulp: ['obeya-methode', 'status-op-koers-niet-bezig'],
        },
        {
          doel: '#toggle-note-form',
          klaar: { view: 'board', open: ['measurableResult', DEMO_RESULTAAT] },
          vraag: 'Waarom wijkt het af?',
          tekst: 'Bij Aandacht nodig of Buiten koers hoort een notitie Obstakel: wat houdt het tegen? Probeer het met + Notitie.',
          hulp: ['items', 'notities'],
        },
        {
          doel: '#toggle-note-form',
          klaar: { view: 'board', open: ['measurableResult', DEMO_RESULTAAT] },
          vraag: 'Wat doe je eraan?',
          tekst: 'Een notitie Maatregel zegt wat er over twee weken anders is. Wat het overleg besluit, leg je vast als Besluit, met een actie en een eigenaar.',
          hulp: ['obeya-methode', 'rood-mag-rood-zonder-aanpak-niet'],
        },
        {
          doel: '#chip-owner',
          klaar: { view: 'board', open: ['measurableResult', DEMO_RESULTAAT] },
          vraag: 'Kun je het zelf niet oppakken?',
          tekst: 'Draag het dan over met Eigenaar, in plaats van het te laten liggen. Een item zonder eigenaar raakt uit beeld.',
          hulp: ['items', 'status-en-eigenaar'],
        },
      ],
    },
    {
      id: 'overleg',
      titel: 'Het overleg leiden',
      voor: 'Als je het overleg aan het bord voorzit.',
      slot: 'Weet je hoe je het overleg op de afwijkingen stuurt?',
      stappen: [
        {
          doel: '.timeline-wrap .modal-section',
          klaar: { view: 'agenda' },
          vraag: 'Waar begin je?',
          tekst: 'Het overleg gaat over afwijkingen, niet over een rondje langs alles. De Agenda is je volgorde.',
          hulp: ['obeya-methode', 'het-overleg-aan-het-bord'],
        },
        {
          doel: '.objective-card .card__flag',
          klaar: { view: 'board' },
          vraag: 'Wat moet besproken worden?',
          tekst: 'Met de punaise zet iemand een item op de Agenda. Haal hem eraf als het besproken is.',
          hulp: ['items', 'markeren-en-teamplan'],
        },
        {
          doel: '[data-action="open-review"]',
          klaar: { view: 'board' },
          vraag: 'Is alles beoordeeld?',
          tekst: 'De beoordelingsronde loopt één voor één langs wat nog Niet beoordeeld is, of geen "Klaar als" of eigenaar heeft.',
          hulp: ['overleg', 'de-beoordelingsronde'],
        },
        {
          doel: '[data-action="toggle-presentation"]',
          klaar: { view: 'board' },
          vraag: 'Kan iedereen het zien?',
          tekst: 'De Kamer-modus maakt het bord groot en rustig, voor het scherm in de ruimte. Escape zet hem weer uit.',
          hulp: ['overleg', 'kamermodus'],
        },
        {
          doel: '[data-action="open-print"]',
          klaar: { view: 'board' },
          vraag: 'Wat spreken jullie af?',
          tekst: 'Leg elk besluit vast als notitie Besluit, met een actie en een eigenaar. Werken jullie aan een echte muur, druk het bord dan af als muurvellen.',
          hulp: ['afdrukken', 'muurvellen'],
        },
      ],
    },
  ];

  const UITNODIGING_SLEUTEL = 'obeya-rondleiding';

  function route(id) {
    return ROUTES.find((r) => r.id === id) || null;
  }

  // Het adres van het oefenbord bij dit adres: dezelfde pagina, met
  // ?oefenbord en het Bord.
  function oefenbordAdres(loc) {
    return `${loc.pathname}?oefenbord#/bord`;
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // --- in de browser ----------------------------------------------------

  let staat = null; // { scherm: 'kies' | 'stap' | 'slot', route, stap }
  let terugFocus = null;

  function opOefenbord() {
    return typeof ObeyaOefenbord !== 'undefined' && ObeyaOefenbord.actief;
  }

  // Vanaf je eigen bord: het oefenbord in een nieuw tabblad. Lukt dat niet
  // (een blokkade van pop-ups), dan in dit tabblad; je eigen bord blijft dan
  // gewoon in de opslag staan.
  function openOefenbord() {
    bewaarUitnodiging();
    const adres = oefenbordAdres(location);
    const venster = window.open(adres, '_blank');
    if (venster) { try { venster.opener = null; } catch (e) { /* laat staan */ } } else location.href = adres;
  }

  function terugNaarEigenBord() {
    window.close();
    // Een tabblad dat je zelf opende, sluit een script niet: dan hier het
    // gewone adres (het eigen bord, uit de opslag van deze browser).
    setTimeout(() => { location.replace(location.pathname); }, 300);
  }

  function zichtbaar(el) {
    return !!(el && el.getClientRects().length && !el.closest('[inert]'));
  }

  function zoekDoel(selector) {
    return Array.from(document.querySelectorAll(selector)).find(zichtbaar) || null;
  }

  function markeer(scroll) {
    document.querySelectorAll('[data-tour-doel]').forEach((el) => el.removeAttribute('data-tour-doel'));
    if (!staat || staat.scherm !== 'stap') return null;
    const stap = route(staat.route).stappen[staat.stap];
    const el = zoekDoel(stap.doel);
    if (el) {
      el.setAttribute('data-tour-doel', '');
      if (scroll) el.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
    return el;
  }

  function zetKlaar(klaar) {
    const S = ObeyaState;
    if (S.isPresentationMode && S.isPresentationMode()) S.togglePresentationMode();
    if (S.getOpenSheet && S.getOpenSheet()) S.closeSheet();
    if (S.getView() !== klaar.view) S.setView(klaar.view);
    const sel = S.getSelection();
    if (klaar.open) {
      if (!sel || sel.type !== klaar.open[0] || sel.id !== klaar.open[1] || sel.mode !== 'view') S.select(klaar.open[0], klaar.open[1], 'view', {});
    } else if (sel) {
      S.closeSelection();
    }
  }

  function paneel() {
    let el = document.getElementById('rondleiding');
    if (!el) {
      el = document.createElement('section');
      el.id = 'rondleiding';
      el.className = 'tour';
      el.setAttribute('aria-labelledby', 'tour-vraag');
      el.addEventListener('click', klik);
      el.addEventListener('keydown', toets);
      document.body.appendChild(el);
    }
    return el;
  }

  function knop(attrs, tekst, soort) {
    return `<button type="button" class="btn btn--small${soort ? ` btn--${soort}` : ''}" ${attrs}>${tekst}</button>`;
  }

  function tekenPaneel() {
    const el = paneel();
    const kop = `<div class="tour__kop"><p class="tour__label">Oefenbord · Rondleiding</p><button type="button" class="icon-btn tour__sluit" data-tour="stop" aria-label="Rondleiding stoppen" title="Stoppen">${typeof ObeyaUI !== 'undefined' ? ObeyaUI.icon('x') : '×'}</button></div>`;
    if (staat.scherm === 'kies' || staat.scherm === 'slot') {
      markeer(false);
      const r = staat.scherm === 'slot' ? route(staat.route) : null;
      const andere = ROUTES.filter((x) => !r || x.id !== r.id);
      el.innerHTML = `${kop}
        <h2 class="tour__vraag" id="tour-vraag" tabindex="-1">${r ? esc(r.slot) : 'Wat ga je doen?'}</h2>
        <p class="tour__tekst">${r ? 'Wil je nog een route doen?' : 'Op dit oefenbord kun je alles proberen: niets wordt bewaard of gedeeld. Kies waar je mee begint.'}</p>
        <ul class="tour__routes">${andere.map((x) => `<li><button type="button" class="tour__route" data-tour="route" data-route="${x.id}"><strong>${esc(x.titel)}</strong><span>${esc(x.voor)} ${x.stappen.length} stappen.</span></button></li>`).join('')}</ul>
        <div class="tour__voet">${knop('data-tour="terug"', 'Terug naar je bord')}${knop('data-tour="stop"', r ? 'Klaar' : 'Zelf rondkijken')}</div>`;
      return;
    }
    const r = route(staat.route);
    const stap = r.stappen[staat.stap];
    const doel = markeer(true);
    const telefoon = window.matchMedia && window.matchMedia('(max-width: 640px), (max-height: 500px) and (pointer: coarse)').matches;
    const nietInBeeld = doel ? '' : `<p class="tour__extra">${telefoon ? 'Op de telefoon staat dit in het menu ≡.' : 'Dit onderdeel is nu niet in beeld.'}</p>`;
    const laatste = staat.stap === r.stappen.length - 1;
    el.innerHTML = `${kop}
      <h2 class="tour__vraag" id="tour-vraag" tabindex="-1">${esc(stap.vraag)}</h2>
      <p class="tour__tekst">${esc(stap.tekst)}</p>
      ${nietInBeeld}
      <p class="tour__hulp"><button type="button" class="doc-link" data-tour="hulp">Meer hierover in de Hulp</button></p>
      <p class="tour__stap" aria-live="polite">${esc(r.titel)} · stap ${staat.stap + 1} van ${r.stappen.length}</p>
      <div class="tour__voet">
        ${staat.stap > 0 ? knop('data-tour="vorige"', 'Vorige') : ''}
        ${knop('data-tour="volgende"', laatste ? 'Afronden' : 'Volgende', 'primary')}
      </div>`;
  }

  function focusKop() {
    const kop = document.getElementById('tour-vraag');
    if (kop) kop.focus({ preventScroll: true });
  }

  function toon(nieuw) {
    staat = nieuw;
    if (staat.scherm === 'stap') zetKlaar(route(staat.route).stappen[staat.stap].klaar);
    tekenPaneel();
    koppelAanVenster();
    focusKop();
  }

  function kies() {
    if (!terugFocus) terugFocus = document.activeElement;
    toon({ scherm: 'kies' });
  }

  function begin(id) {
    if (!route(id)) return;
    toon({ scherm: 'stap', route: id, stap: 0 });
  }

  function volgende() {
    const r = route(staat.route);
    if (staat.stap < r.stappen.length - 1) toon({ ...staat, stap: staat.stap + 1 });
    else {
      ObeyaState.closeSelection();
      toon({ scherm: 'slot', route: staat.route });
    }
  }

  function vorige() {
    if (staat.stap > 0) toon({ ...staat, stap: staat.stap - 1 });
  }

  function stop() {
    staat = null;
    markeer(false);
    koppelAanVenster();
    const el = document.getElementById('rondleiding');
    if (el) el.remove();
    // Terug naar waar je vandaan kwam; startte de rondleiding vanzelf (de
    // focus stond nergens), dan naar de knop Rondleiding in de balk.
    // Staat er een venster open, dan in het venster: de balk ligt dan onder de
    // overlay (review UX-designer, WCAG 2.4.11).
    const venster = document.querySelector('#app [role="dialog"][aria-modal="true"]');
    const terug = venster
      ? venster.querySelector('button, [href], input, select, textarea')
      : (terugFocus && terugFocus !== document.body && document.contains(terugFocus) ? terugFocus : document.querySelector('[data-tour="kies"]'));
    terugFocus = null;
    if (terug && terug.focus) terug.focus({ preventScroll: true });
  }

  function openHulp() {
    const [pagina, kop] = route(staat.route).stappen[staat.stap].hulp;
    ObeyaState.openHelp(pagina);
    setTimeout(() => {
      const h = document.getElementById(`h-${kop}`);
      if (h) h.scrollIntoView({ block: 'start' });
    }, 0);
  }

  function klik(e) {
    const t = e.target.closest('[data-tour]');
    if (!t) return;
    const wat = t.dataset.tour;
    if (wat === 'stop') stop();
    else if (wat === 'route') begin(t.dataset.route);
    else if (wat === 'volgende') volgende();
    else if (wat === 'vorige') vorige();
    else if (wat === 'hulp') openHulp();
    else if (wat === 'terug') terugNaarEigenBord();
  }

  // Escape stopt, pijltjes bladeren; de app zelf krijgt deze toetsen niet
  // als de focus in het paneel staat (anders sluit Escape ook het venster).
  function toets(e) {
    if (e.key === 'Escape') { e.stopPropagation(); stop(); return; }
    if (!staat || staat.scherm !== 'stap') return;
    if (e.key === 'ArrowRight') { e.stopPropagation(); e.preventDefault(); volgende(); }
    if (e.key === 'ArrowLeft') { e.stopPropagation(); e.preventDefault(); vorige(); }
  }

  // De balk bovenaan het oefenbord: wat dit is, en de weg terug.
  function balk() {
    if (document.querySelector('.oefenbord-balk')) return;
    const el = document.createElement('div');
    el.className = 'oefenbord-balk';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Oefenbord');
    el.innerHTML = `<p class="oefenbord-balk__tekst"><strong>Oefenbord</strong><span class="oefenbord-balk__uitleg">: niets wordt bewaard of gedeeld.</span></p>
      <div class="oefenbord-balk__knoppen">${knop('data-tour="kies"', 'Rondleiding')}<span class="oefenbord-balk__terug">${knop('data-tour="terug"', 'Terug naar je bord')}</span></div>`;
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tour]');
      if (!t) return;
      if (t.dataset.tour === 'kies') { terugFocus = t; kies(); }
      if (t.dataset.tour === 'terug') terugNaarEigenBord();
    });
    const app = document.getElementById('app');
    document.body.insertBefore(el, app || document.body.firstChild);
    document.title = `Oefenbord · ${document.title}`;
  }

  // --- de uitnodiging op je eigen bord ----------------------------------

  function uitnodigingGezien() {
    try { return localStorage.getItem(UITNODIGING_SLEUTEL) === 'gezien'; } catch (e) { return true; }
  }

  function bewaarUitnodiging() {
    try { localStorage.setItem(UITNODIGING_SLEUTEL, 'gezien'); } catch (e) { /* dan volgende keer weer */ }
    const el = document.querySelector('.tour-uitnodiging');
    if (el) el.remove();
  }

  // Eén keer per browser, nooit in de Kamer-modus, nooit boven een open
  // venster of de melding om te installeren.
  function uitnodiging() {
    const S = ObeyaState;
    const mag = !uitnodigingGezien() && !S.isPresentationMode() && !S.getSelection() && S.getView() !== 'help'
      && !document.querySelector('.install-banner');
    const el = document.querySelector('.tour-uitnodiging');
    if (!mag) { if (el) el.remove(); return; }
    if (el) return;
    const n = document.createElement('aside');
    n.className = 'tour-uitnodiging';
    n.setAttribute('aria-label', 'Rondleiding');
    n.innerHTML = `<p class="tour-uitnodiging__tekst"><strong>Nieuw hier?</strong> Leer het bord kennen in een korte rondleiding, op een oefenbord. Je eigen bord blijft zoals het is.</p>
      <div class="tour-uitnodiging__knoppen">${knop('data-tour="start"', 'Rondleiding', 'primary')}${knop('data-tour="niet-nu"', 'Niet nu', 'ghost')}</div>`;
    n.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.tour === 'niet-nu') bewaarUitnodiging();
      else openOefenbord();
    });
    document.body.appendChild(n);
  }

  // Na het opstarten van de app.
  function init() {
    if (!opOefenbord()) return;
    balk();
    if (ObeyaState.clearFilters) ObeyaState.clearFilters();
    kies();
  }

  // Een open venster is aria-modal: een schermlezer komt dan niet buiten het
  // venster. Met aria-owns hoort het paneel er zolang de rondleiding loopt
  // bij (review UX-designer); Tab doet hetzelfde in app.js (houdTabBinnen).
  function koppelAanVenster() {
    document.querySelectorAll('[role="dialog"][aria-modal="true"]').forEach((d) => {
      if (staat && document.getElementById('rondleiding')) d.setAttribute('aria-owns', 'rondleiding');
      else if (d.getAttribute('aria-owns') === 'rondleiding') d.removeAttribute('aria-owns');
    });
  }

  // Na elk tekenen van de app: de rand terug op het onderdeel (het is een
  // nieuw element), het paneel bij een open venster, en de uitnodiging tonen
  // of weghalen.
  function naTekenen() {
    if (opOefenbord()) { markeer(false); koppelAanVenster(); return; }
    uitnodiging();
  }

  // De knop "Rondleiding" in de Hulp en in de uitnodiging.
  function starten() {
    if (opOefenbord()) kies();
    else openOefenbord();
  }

  function isActief() {
    return !!staat;
  }

  return { ROUTES, DEMO_DOEL, DEMO_RESULTAAT, UITNODIGING_SLEUTEL, route, oefenbordAdres, init, naTekenen, starten, isActief };
})();
