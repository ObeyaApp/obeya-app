// js/toolbar.js
// Header (title + vision + status legend), view tabs, filter bar and the
// import/export/reset toolbar.

const ObeyaToolbar = (function () {
  'use strict';
  const H = ObeyaUI;

  // Pictogrammen in de hoofdbalk (js/icons.js, Lucide); de knop zelf draagt
  // de naam (aria-label) en een tooltip.
  const ICONS = {
    vision: H.icon('target'),
    pull: H.icon('download'),
    push: H.icon('upload'),
    print: H.icon('printer'),
    help: H.icon('circle-help'),
    settings: H.icon('settings'),
  };

  // De kop (ontwerp UX-designer, 12 oktober 2026): een hoofdbalk met links de
  // teamnaam en klein het versienummer, rechts de status van het team als één
  // chip (met details in een paneel), Afdrukken en Instellingen; daaronder de
  // visie op één regel met rechts de peildatum. Zonder state (in tests en
  // waar alleen de naam telt) alleen naam, versie en visie.
  function renderHeader(dataset, state) {
    const meta = dataset.meta || {};
    const nieuw = !!(state && state.hasUnseenVersion && state.hasUnseenVersion());
    const blad = state && state.getOpenSheet ? state.getOpenSheet() : null;
    return `
      <header class="app-header">
        <div class="app-topbar">
          <div class="app-topbar__brand">
            <span class="app-topbar__meta"><span class="app-topbar__version" title="Versie van de app">v${H.escapeHtml(OBEYA_APP_VERSION)}${nieuw ? ` <button class="app-topbar__new" data-action="open-help" data-page="nieuw" title="Er is een nieuwe versie: bekijk wat er nieuw is">Nieuw</button>` : ''}</span>${meta.lastUpdated ? `<span class="app-topbar__date">Peildatum <strong>${H.formatDate(meta.lastUpdated)}</strong></span>` : ''}</span>
            <h1 class="app-header__title">${H.escapeHtml(meta.name || 'Obeya')}</h1>
          </div>
          ${state ? `<div class="app-topbar__actions">
            ${state.getInbox ? ObeyaInboxView.topbarCounter(state.getInbox(), state.isGitConfigured()) : ''}
            ${renderTeamStatus(state)}
            ${meta.vision ? `<button class="topbar-btn topbar-btn--labeled topbar-btn--vision topbar-btn--wide" data-action="open-vision" aria-haspopup="dialog" title="De visie groot in beeld">${ICONS.vision}<span>Visie</span></button>` : ''}
            <button class="topbar-btn topbar-btn--icon topbar-btn--wide" data-action="open-print" title="Afdrukken: muurvellen om op te hangen" aria-label="Afdrukken">${ICONS.print}</button>
            <button class="topbar-btn topbar-btn--icon topbar-btn--wide" data-action="open-settings" data-section="board" title="Instellingen: bord, eigenaren, statuslabels, weergave, team en data" aria-label="Instellingen">${ICONS.settings}</button>
            ${ObeyaFeedbackView.button()}
            ${helpButton(state)}
            <button type="button" class="topbar-btn topbar-btn--icon topbar-btn--phone" id="phone-add" data-action="new-item" aria-label="Toevoegen" title="Een doel, meetbaar resultaat, project of actie toevoegen">${H.icon('plus')}</button>
            <button type="button" class="topbar-btn topbar-btn--icon topbar-btn--phone topbar-btn--menu" id="menu-btn" data-action="open-sheet" data-sheet="menu" aria-haspopup="dialog" aria-expanded="${blad === 'menu'}" aria-label="Menu${nieuw ? ' (er is een nieuwe versie)' : ''}" title="Menu">${H.icon('menu')}${nieuw ? '<span class="topbar-btn__dot" aria-hidden="true"></span>' : ''}</button>
          </div>` : ''}
        </div>
        ${state && blad === 'menu' ? renderMenuSheet(dataset, state, nieuw) : ''}
      </header>`;
  }

  // Het menu van de telefoon (≡, telefoonvoorstel 4 december 2026): wat op
  // een groter scherm in de kop en de werkbalk staat, als blad van onderen.
  // De kamermodus hoort niet op een telefoon; staat hij toch aan, dan is hij
  // hier uit te zetten.
  function renderMenuSheet(dataset, state, nieuw) {
    const meta = dataset.meta || {};
    const rij = (attrs, icoon, tekst) => `<li><button type="button" class="menu-row" ${attrs}>${H.icon(icoon)}<span>${tekst}</span></button></li>`;
    const installeren = typeof ObeyaInstall !== 'undefined' && ObeyaInstall.kan && ObeyaInstall.kan();
    const sessie = [
      state.canUndo && state.canUndo() ? rij('data-action="undo"', 'undo-2', `Ongedaan maken: ${H.escapeHtml(state.getUndoLabel())}`) : '',
      rij('data-action="open-review"', 'list-checks', state.getReview && state.getReview() ? 'Verder met beoordelen' : 'Beoordelingsronde'),
      meta.vision ? rij('data-action="open-vision" aria-haspopup="dialog"', 'target', 'Visie') : '',
      state.isPresentationMode && state.isPresentationMode() ? rij('data-action="toggle-presentation" aria-pressed="true"', 'presentation', 'Kamer-modus uit') : '',
    ].join('');
    const app = [
      rij('data-action="open-settings" data-section="board"', 'settings', 'Instellingen'),
      rij('data-action="open-help"', 'circle-help', 'Hulp'),
      rij('data-action="open-feedback"', 'message-circle', 'Feedback geven'),
      installeren ? rij('data-action="install-menu"', 'smartphone', 'Als app installeren') : '',
    ].join('');
    return `
        <div class="sheet-backdrop" data-action="close-sheet"></div>
        <div class="bottom-sheet" id="menu-sheet" role="dialog" aria-modal="true" aria-labelledby="menu-sheet-title">
          <div class="bottom-sheet__head">
            <h2 class="bottom-sheet__title" id="menu-sheet-title" tabindex="-1">Menu</h2>
            <button type="button" class="icon-btn bottom-sheet__close" data-action="close-sheet" aria-label="Sluiten">${H.icon('x')}</button>
          </div>
          <div class="bottom-sheet__body">
            <ul class="menu-list">${sessie}</ul>
            <ul class="menu-list menu-list--sep">${app}</ul>
            <p class="menu-foot">Versie ${H.escapeHtml(OBEYA_APP_VERSION)}${meta.lastUpdated ? ` · Peildatum ${H.formatDate(meta.lastUpdated)}` : ''}${nieuw ? ' <button type="button" class="app-topbar__new" data-action="open-help" data-page="nieuw">Nieuw</button>' : ''}</p>
          </div>
        </div>`;
  }

  const TABS = H.TABS;

  function viewLabel(view) {
    const tab = TABS.find(([id]) => id === view);
    return tab ? tab[1] : 'Bord';
  }

  // Hulp (idee 68): de "?" opent meteen het hoofdstuk van de weergave waar je
  // bent; de tooltip zegt welk. Op de pagina Hulp zelf is hij actief.
  function helpButton(state) {
    const view = state.getView ? state.getView() : 'board';
    const opHulp = view === 'help';
    const titel = opHulp ? 'Hulp (Escape: terug)' : `Hulp bij ${viewLabel(view)}: handleiding, de Obeya-methode en wat er nieuw is`;
    return `<button class="topbar-btn topbar-btn--icon topbar-btn--wide ${opHulp ? 'topbar-btn--active' : ''}" data-action="open-help" title="${titel}" aria-label="Hulp"${opHulp ? ' aria-current="page"' : ''}>${ICONS.help}</button>`;
  }

  // Uitgezette tabbladen (Instellingen → Weergave, idee 83) staan niet in de
  // balk, behalve het tabblad waar je nu bent (bijvoorbeeld via een gedeeld adres).
  // Stukken alleen voor wie ze mag zien (opts.documents), ook als je er al bent.
  function renderTabs(view, dataset, opts) {
    const verborgen = dataset ? ObeyaData.getDisplaySettings(dataset).hiddenViews : [];
    const stukken = !!(opts && opts.documents);
    const tabs = TABS.filter(([id]) => (id !== 'documents' || stukken) && (id === view || !verborgen.includes(id)));
    return `<div class="tabs" role="tablist">
      ${tabs.map(([id, label]) => `<button class="tab ${view === id ? 'tab--active' : ''}" role="tab" aria-selected="${view === id}" data-view="${id}">${label}</button>`).join('')}
    </div>`;
  }

  // Welke filters een weergave werkelijk toepast. De filterbalk toont alleen
  // die, zodat er nooit een filter in beeld staat die niets doet.
  // tests/filters-per-view.test.js houdt deze lijst eerlijk: per weergave moet
  // elke getoonde filter de weergave veranderen, en elke verborgen niet.
  const ALLE_FILTERS = ['themes', 'status', 'owner', 'period', 'teamPlan', 'search', 'principle'];
  function filtersForView(view, opts) {
    const o = opts || {};
    // De eigenaar × thema-matrix telt per thema alle items op; alleen de
    // themakeuze verandert wat er staat.
    if (view === 'matrix' && o.matrixMode === 'owner') return new Set(['themes']);
    // De Agenda toont altijd alle bespreekpunten: wat gemarkeerd is plus alles
    // wat nog gekoppeld moet worden.
    if (view === 'agenda') return new Set();
    // Het teamplan is het hele plan, zoals het team het koos.
    if (view === 'teamplan') return new Set();
    // Stukken zijn tekst, geen bord-items: filters doen daar niets.
    if (view === 'documents' || view === 'help') return new Set();
    // De planning (idee 130) is zelf de tijd: het filter Periode doet daar niets.
    if (view === 'timeline' && o.timelineMode === 'planning') return new Set(ALLE_FILTERS.filter((f) => f !== 'period'));
    return new Set(ALLE_FILTERS);
  }

  // De actieve filters in woorden, elk met de sleutel om alleen die weg te
  // halen. Zoeken staat al zichtbaar in het zoekveld en telt alleen mee.
  // Wat er nog te zien is, of (als dat korter is) wat er weggelaten is.
  function keuzeTekst(soort, aan, uit) {
    if (!aan.length) return `${soort}: geen`;
    return uit.length < aan.length ? `${soort}: zonder ${uit.join(', ')}` : `${soort}: ${aan.join(', ')}`;
  }

  // Het gekozen perspectief in woorden (idee 131): de naam van een groep van
  // rollen als de keuze daar precies mee samenvalt, anders de namen, en bij
  // veel mensen alleen het aantal.
  function peopleLabel(dataset, people) {
    const namen = Array.from(people);
    const groep = ObeyaData.roleGroups(dataset).find((g) => g.names.length === namen.length && g.names.every((n) => people.has(n)));
    if (groep) return `${groep.name} (${namen.length})`;
    return namen.length <= 3 ? namen.join(', ') : `${namen.length} mensen`;
  }

  function activeFilterChips(dataset, filters, toon) {
    const chips = [];
    if (toon.has('themes') && filters.themeIds !== null && filters.themeIds.size !== dataset.themes.length) {
      const naam = (t) => t.name;
      chips.push(['themes', keuzeTekst('Thema', dataset.themes.filter((t) => filters.themeIds.has(t.id)).map(naam), dataset.themes.filter((t) => !filters.themeIds.has(t.id)).map(naam))]);
    }
    if (toon.has('status') && filters.status !== null) {
      const label = (s) => ObeyaData.statusLabelFor('objective', s, dataset);
      chips.push(['status', keuzeTekst('Status', ObeyaData.STATUS_VALUES.filter((s) => filters.status.has(s)).map(label), ObeyaData.STATUS_VALUES.filter((s) => !filters.status.has(s)).map(label))]);
    }
    if (toon.has('owner') && filters.people) chips.push(['owner', `Gezien vanuit ${peopleLabel(dataset, filters.people)}, als ${filters.peopleScope === 'involved' ? 'eigenaar of betrokken' : 'eigenaar'}`]);
    if (toon.has('period') && filters.year !== null) chips.push(['year', `Jaar: ${filters.year}`]);
    if (toon.has('period') && filters.quarter !== null) chips.push(['quarter', `Kwartaal: Q${filters.quarter}`]);
    if (toon.has('teamPlan') && filters.teamPlanOnly) chips.push(['teamPlan', 'Alleen teamplan']);
    if (toon.has('principle') && filters.principle) {
      const p = ObeyaData.getPrinciples(dataset).find((x) => x.id === filters.principle);
      chips.push(['principle', filters.principle === ObeyaData.NO_PRINCIPLE ? 'Zonder principe' : `Principe: ${p ? p.name : 'onbekend'}`]);
    }
    return chips;
  }

  // De filterbalk als één rij knoppen (idee 99, advies UX-designer 1 december
  // 2026): Thema, Status, Eigenaar, Periode en Meer openen elk een klein
  // paneel met vinkjes of keuzerondjes, de knop zegt wat er gekozen is.
  // Daarnaast het zoekveld; eronder, alleen als er iets actief is, de
  // actieve filters om één voor één weg te halen. Een vinkje betekent "tonen";
  // de oude schakelaar Uitsluiten/Insluiten is weg.
  function menuKnop(id, label, waarde, open, actief) {
    return `<button type="button" class="filter-menu__btn${actief ? ' filter-menu__btn--on' : ''}" id="fm-btn-${id}" data-action="toggle-filter-menu" data-menu="${id}" aria-expanded="${open ? 'true' : 'false'}" aria-controls="fm-${id}">${H.escapeHtml(label)}${waarde ? `<span class="filter-menu__sep">: </span><strong>${H.escapeHtml(waarde)}</strong>` : ''} ${H.icon('chevron-down', { size: 16, className: 'filter-menu__chevron' })}</button>`;
  }

  function menu(id, label, waarde, open, actief, inhoud) {
    return `<div class="filter-menu${open ? ' filter-menu--open' : ''}">
      ${menuKnop(id, label, waarde, open, actief)}
      <div class="filter-menu__panel" id="fm-${id}" role="group" aria-label="${H.escapeHtml(label)}" ${open ? '' : 'hidden'}>${inhoud}</div>
    </div>`;
  }

  function vink(id, naam, waarde, aan, label, extra) {
    return `<label class="filter-menu__option"><input type="checkbox" id="${id}" name="${naam}" value="${H.escapeHtml(waarde)}" ${aan ? 'checked' : ''}> ${extra || ''}<span>${H.escapeHtml(label)}</span></label>`;
  }

  function keuze(id, naam, waarde, aan, label) {
    return `<label class="filter-menu__option"><input type="radio" id="${id}" name="${naam}" value="${H.escapeHtml(waarde)}" ${aan ? 'checked' : ''}> <span>${H.escapeHtml(label)}</span></label>`;
  }

  function allesNiets(key) {
    // Met een id, zodat de focus na het opnieuw tekenen op de knop blijft.
    return `<div class="filter-menu__quick"><button type="button" class="link-btn" id="fm-${key}-alles" data-action="filter-all" data-filter-key="${key}">Alles</button><button type="button" class="link-btn" id="fm-${key}-niets" data-action="filter-none" data-filter-key="${key}">Niets</button></div>`;
  }

  function telling(gekozen, alle, naam) {
    if (gekozen === null || gekozen.length === alle.length) return '';
    if (!gekozen.length) return 'geen';
    if (gekozen.length === 1) return naam(gekozen[0]);
    return `${gekozen.length} van ${alle.length}`;
  }

  // phone (optioneel): { sheet: 'filter' als het blad open is, searchOpen,
  // zoom: het zoomniveau als Overzicht/Detail in het blad hoort, extra: html
  // onder Weergave (de legenda van Samenhang) }.
  function renderFilterBar(dataset, filters, hasActive, chipMode, available, openMenu, phone) {
    const p = phone || {};
    const toon = new Set(available || ALLE_FILTERS);
    if (!ObeyaData.getPrinciples(dataset).length) toon.delete('principle');
    if (!toon.size) return '';
    const years = ObeyaData.getAvailableYears(dataset);
    const actief = activeFilterChips(dataset, filters, toon);
    const knoppen = [];
    if (toon.has('themes')) {
      const gekozen = filters.themeIds === null ? null : dataset.themes.filter((t) => filters.themeIds.has(t.id));
      const waarde = telling(gekozen && gekozen.map((t) => t.id), dataset.themes, (id) => dataset.themes.find((t) => t.id === id).name);
      knoppen.push(menu('themes', 'Thema', waarde, openMenu === 'themes', !!waarde, `${allesNiets('themes')}
        ${dataset.themes.map((t) => vink(`filter-theme-${H.escapeHtml(t.id)}`, 'filter-theme', t.id, filters.themeIds === null || filters.themeIds.has(t.id), t.name, H.themeSwatch(t))).join('')}`));
    }
    if (toon.has('status')) {
      const alle = ObeyaData.STATUS_VALUES;
      const gekozen = filters.status === null ? null : alle.filter((st) => filters.status.has(st));
      const waarde = telling(gekozen, alle, (st) => ObeyaData.statusLabelFor('objective', st, dataset));
      knoppen.push(menu('status', 'Status', waarde, openMenu === 'status', !!waarde, `${allesNiets('status')}
        ${alle.map((st) => vink(`filter-status-${st}`, 'filter-status', st, filters.status === null || filters.status.has(st), ObeyaData.statusLabelFor('objective', st, dataset), `<span class="status-dot status-dot--${st}" aria-hidden="true"></span>`)).join('')}`));
    }
    if (toon.has('owner')) {
      // Het perspectief (idee 131): één of meer mensen, een groep van rollen
      // of jezelf, als eigenaar of ook als betrokkene.
      const groepen = ObeyaData.ownersByRole(dataset);
      const mensen = filters.people;
      const snel = (id, namen, label) => {
        const aan = !!mensen && mensen.size === namen.length && namen.every((n) => mensen.has(n));
        return `<button type="button" class="btn btn--ghost btn--small people-quick${aan ? ' people-quick--on' : ''}" id="${id}" data-action="filter-people" data-people="${H.escapeHtml(namen.join('\n'))}" aria-pressed="${aan}">${H.escapeHtml(label)}</button>`;
      };
      const ik = p.me && ObeyaData.getOwnerOptions(dataset).includes(p.me) ? snel('filter-people-me', [p.me], `Alleen ik (${p.me})`) : '';
      const rolgroepen = ObeyaData.roleGroups(dataset).map((g, i) => snel(`filter-people-group-${i}`, g.names, `${g.name} (${g.names.length})`)).join('');
      knoppen.push(menu('owner', 'Eigenaar', mensen ? peopleLabel(dataset, mensen) : '', openMenu === 'owner', !!mensen, `
        ${ik || rolgroepen ? `<div class="filter-menu__people-quick">${ik}${rolgroepen}</div>` : ''}
        <div class="filter-menu__quick"><button type="button" class="link-btn" id="fm-owner-alles" data-action="clear-filter" data-filter-key="owner">Iedereen</button></div>
        <div role="group" aria-label="Mensen">
        ${groepen.map((g) => `${g.label ? `<p class="filter-menu__group">${H.escapeHtml(g.label)}</p>` : ''}${g.names.map((o, i) => vink(`filter-person-${H.escapeHtml(g.label || '')}-${i}`.replace(/\s+/g, '-'), 'filter-person', o, !!mensen && mensen.has(o), o)).join('')}`).join('')}
        </div>
        <fieldset class="filter-menu__set filter-menu__set--scope"><legend>Telt mee als</legend>
          ${keuze('filter-people-scope-owner', 'filter-people-scope', 'owner', filters.peopleScope !== 'involved', 'Eigenaar')}
          ${keuze('filter-people-scope-involved', 'filter-people-scope', 'involved', filters.peopleScope === 'involved', 'Eigenaar of betrokken')}
        </fieldset>`));
    }
    if (toon.has('period')) {
      const waarde = [filters.year || '', filters.quarter ? `Q${filters.quarter}` : ''].filter(Boolean).join(' ');
      knoppen.push(menu('period', 'Periode', waarde, openMenu === 'period', !!waarde, `
        <fieldset class="filter-menu__set"><legend>Jaar</legend>
          ${keuze('filter-year-alle', 'filter-year', '', !filters.year, 'Alle jaren')}
          ${years.map((y) => keuze(`filter-year-${y}`, 'filter-year', y, filters.year === y, String(y))).join('')}
        </fieldset>
        <fieldset class="filter-menu__set"><legend>Kwartaal</legend>
          ${keuze('filter-quarter-alle', 'filter-quarter', '', !filters.quarter, 'Alle kwartalen')}
          ${[1, 2, 3, 4].map((q) => keuze(`filter-quarter-${q}`, 'filter-quarter', q, filters.quarter === q, `Q${q}`)).join('')}
        </fieldset>`));
    }
    if (toon.has('principle') || toon.has('teamPlan')) {
      const aantal = (toon.has('principle') && filters.principle ? 1 : 0) + (toon.has('teamPlan') && filters.teamPlanOnly ? 1 : 0);
      knoppen.push(menu('more', 'Meer', aantal ? String(aantal) : '', openMenu === 'more', !!aantal, `
        ${toon.has('teamPlan') ? `<label class="filter-menu__option"><input type="checkbox" id="filter-teamplan" ${filters.teamPlanOnly ? 'checked' : ''}> <span>Alleen teamplan</span></label>` : ''}
        ${toon.has('principle') ? `<fieldset class="filter-menu__set"><legend>Principe</legend>
          ${keuze('filter-principle-alle', 'filter-principle', '', !filters.principle, 'Alle principes')}
          ${ObeyaData.getPrinciples(dataset).map((p, i) => keuze(`filter-principle-${i}`, 'filter-principle', p.id, filters.principle === p.id, p.name)).join('')}
          ${keuze('filter-principle-geen', 'filter-principle', ObeyaData.NO_PRINCIPLE, filters.principle === ObeyaData.NO_PRINCIPLE, 'Zonder principe')}
        </fieldset>` : ''}`));
    }
    // Op de telefoon (telefoonvoorstel, 4 december 2026): één knop Filter die
    // een blad van onderen opent met dezelfde menu's als uitklapregels, en
    // zoeken achter een icoon. Op een groter scherm blijft de rij keuzelijsten.
    const bladOpen = p.sheet === 'filter';
    const zoekOpen = !!p.searchOpen;
    // Weergave en legenda alleen in het open blad: elders staan ze al in beeld.
    const weergave = bladOpen && p.zoom ? `<p class="bottom-sheet__label">Weergave</p>${renderZoomToggle(p.zoom)}` : '';
    const extra = bladOpen && p.extra ? p.extra : '';
    return `
      <div class="filter-bar${bladOpen ? ' filter-bar--sheet-open' : ''}${zoekOpen ? ' filter-bar--search-open' : ''}">
        <div class="filter-bar__row">
          <button type="button" class="btn filter-sheet-btn${actief.length ? ' filter-sheet-btn--on' : ''}" id="filter-sheet-btn" data-action="open-sheet" data-sheet="filter" aria-haspopup="dialog" aria-expanded="${bladOpen}">${H.icon('sliders-horizontal')}<span>Filter${actief.length ? ` (${actief.length})` : ''}</span></button>
          ${toon.has('search') && !zoekOpen ? `<button type="button" class="btn phone-search-btn" id="search-open-btn" data-action="open-search" aria-label="Zoeken" title="Zoeken">${H.icon('search')}</button>` : ''}
          ${bladOpen ? '<div class="sheet-backdrop" data-action="close-sheet"></div>' : ''}
          <div class="filter-sheet" id="filter-sheet"${bladOpen ? ' role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title"' : ''}>
            <div class="bottom-sheet__head filter-sheet__head">
              <h2 class="bottom-sheet__title" id="filter-sheet-title" tabindex="-1">Filter en weergave</h2>
              <button type="button" class="icon-btn bottom-sheet__close" data-action="close-sheet" aria-label="Sluiten">${H.icon('x')}</button>
            </div>
            <div class="filter-sheet__body">
              ${weergave}${extra}
              <div class="filter-bar__menus" role="group" aria-label="Filters">${knoppen.join('')}</div>
            </div>
            <div class="bottom-sheet__foot filter-sheet__foot">
              ${hasActive ? '<button type="button" class="btn btn--ghost" data-action="clear-filters">Filters wissen</button>' : ''}
              <button type="button" class="btn btn--primary" id="filter-sheet-done" data-action="close-sheet"><span class="filter-sheet__count">Toon de items</span></button>
            </div>
          </div>
          ${toon.has('search') ? `<input type="search" id="filter-search" placeholder="Zoeken..." value="${H.escapeHtml(filters.search)}" aria-label="Zoeken in de Obeya">${zoekOpen ? `<button type="button" class="icon-btn phone-search-close" data-action="close-search" aria-label="Zoeken sluiten" title="Zoeken sluiten">${H.icon('x')}</button>` : ''}` : ''}
        </div>
        ${actief.length || hasActive ? `<div class="filter-active" role="group" aria-label="Actieve filters">
          ${actief.map(([key, label]) => `<span class="filter-active__chip${key === 'owner' ? ' filter-active__chip--perspective' : ''}">${key === 'owner' ? H.icon('user', { size: 14 }) : ''}${H.escapeHtml(label)}<button class="filter-active__remove" data-action="clear-filter" data-filter-key="${key}" aria-label="Filter ${H.escapeHtml(label)} weghalen" title="Weghalen">${H.icon('x', { size: 14 })}</button></span>`).join('')}
          ${hasActive ? '<button class="link-btn" data-action="clear-filters">Filters wissen</button>' : ''}
        </div>` : ''}
      </div>`;
  }

  const SOURCE_LABELS = {
    seed: () => 'Voorbeelddata uit data/obeya.json',
    storage: () => 'Hersteld uit een eerdere sessie in deze browser',
    import: (detail) => (detail ? `Geïmporteerd bestand: ${H.escapeHtml(detail)}` : 'Geïmporteerd bestand'),
    git: () => 'Van het team (GitHub)',
  };

  // Een ander tabblad heeft de data gewijzigd: dit tabblad is verouderd.
  function renderStaleTabNotice(state) {
    if (!(state.isStaleTab && state.isStaleTab())) return '';
    return `
      <div class="callout callout--version" role="alert">
        <strong>Dit bord is in een ander tabblad gewijzigd.</strong>
        Wat je hier ziet is verouderd; om te voorkomen dat het het andere werk overschrijft, wordt er in dit tabblad niets meer opgeslagen of gedeeld.
        <span class="callout__actions"><button class="btn btn--small" data-action="reload-page">Herladen</button></span>
      </div>`;
  }

  // Melding bij een bord waar voorbeelddata tussen de eigen data staat.
  function renderDemoMixNotice(state) {
    const info = state.getDemoMix ? state.getDemoMix() : null;
    if (!info) return '';
    return `
      <div class="callout callout--version" role="status">
        <strong>Er staan ${info.demoItems} items uit de voorbeelddata tussen de ${info.ownItems} items van dit bord.</strong>
        Waarschijnlijk zijn die er bij het ophalen van het team per ongeluk in gekomen. Verwijderen haalt precies die items weg (ook als je er iets aan hebt veranderd); wat je zelf hebt toegevoegd, blijft staan. Ongedaan maken kan.
        <span class="callout__actions">
          <button class="btn btn--small" data-action="remove-demo-items">Voorbeelddata verwijderen</button>
          <button class="btn btn--ghost btn--small" data-action="dismiss-demo-mix">Niet nu</button>
        </span>
      </div>`;
  }

  function renderVersionNotice(state) {
    const info = state.getVersionInfo();
    if (!info.mismatch) return '';
    return `
      <div class="callout callout--version" role="status">
        Deze data is bijgewerkt met app-versie ${H.escapeHtml(info.dataVersion)}; hier draait nog versie ${H.escapeHtml(info.appVersion)}. Haal de nieuwste versie van de app op (in VS Code: <em>Pull</em>, of <code>git pull</code>) en herlaad de pagina, anders mis je functies.
      </div>`;
  }

  // Weergave-dichtheid op Bord/Lijst — "Overzicht" laat aantallen/kolommen
  // weg voor een bestuurlijke blik, "Detail" is de volledige weergave. Regelt
  // geen toegang: alle tabbladen en detailschermen blijven in beide standen
  // bereikbaar. Zie ROADMAP idee 7/39.
  // Alleen op Bord en Lijst: daar regelt het de dichtheid; elders verandert
  // het niets en hoort het dus niet in beeld (net als de filters, zie
  // filtersForView).
  function renderZoomToggle(zoomLevel) {
    const level = zoomLevel === 'overview' ? 'overview' : 'detail';
    const opt = (value, label, title) => `
      <button class="zoom-toggle__btn ${level === value ? 'zoom-toggle__btn--active' : ''}" data-action="set-zoom" data-zoom="${value}" aria-pressed="${level === value}" title="${title}">${label}</button>`;
    return `
      <div class="zoom-toggle" role="group" aria-label="Weergaveniveau">
        ${opt('overview', 'Overzicht', 'Compacte kaarten en tabel, zonder aantallen — bestuurlijke blik')}
        ${opt('detail', 'Detail', 'Volledige kaarten en tabel, met aantallen — team/operationeel')}
      </div>`;
  }

  // De status van het team als één chip rechtsboven (idee 4+49, zie
  // js/git-backend.js): staat dit bord veilig en gedeeld? Symbool én tekst,
  // nooit alleen kleur. Een klik opent een paneel met de details en de
  // knoppen; op een breed scherm staan repo en knoppen er ook naast, op een
  // telefoon blijft alleen het symbool. De uitkomst van de laatste actie staat
  // in één live-regio die altijd in de pagina staat.
  function teamState(state) {
    if (!state.isGitConfigured()) return { key: 'local', icon: 'cloud-off', text: 'Alleen in deze browser' };
    const status = state.getGitStatus();
    if (status.busy) return { key: 'busy', icon: 'refresh-cw', text: 'Bezig…' };
    if (status.lastError) return { key: 'error', icon: 'triangle-alert', text: 'Mislukt' };
    // Vanzelf ophalen kon niet (je was bezig, of het botst): jij kiest.
    if (status.remoteNewer) return { key: 'newer', icon: 'cloud-download', text: 'Nieuwe versie van het team' };
    if (state.hasUnsharedChanges && state.hasUnsharedChanges()) return { key: 'unshared', icon: 'cloud-upload', text: 'Niet gedeeld' };
    // Verbonden, maar nog nooit opgehaald: dan is er niets gedeeld om te melden.
    if (state.hasGitBase && !state.hasGitBase()) return { key: 'notfetched', icon: 'cloud-download', text: 'Nog niet opgehaald' };
    const tijd = status.lastSyncedAt ? ` · ${status.lastSyncedAt.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}` : '';
    return { key: 'ok', icon: 'cloud', text: `Gedeeld${tijd}` };
  }

  function renderTeamStatus(state) {
    const t = teamState(state);
    const configured = state.isGitConfigured();
    const status = configured ? state.getGitStatus() : { busy: false };
    const cfg = configured ? ObeyaGitBackend.getConfig() : null;
    const identity = configured && state.getGitIdentity ? state.getGitIdentity() : null;
    const busy = status.busy;
    // "Jij bent" (stap 2 van docs/wijzigingslog-plan.md), alleen in deze browser.
    const me = state.getMe ? state.getMe() : null;
    const wie = me ? `${me.name} · ` : '';
    const repo = cfg ? `${H.escapeHtml(cfg.owner)}/${H.escapeHtml(cfg.repo)}${identity ? ` · als @${H.escapeHtml(identity.login)}` : ''}` : '';
    const syncLabel = configured ? (status.lastSyncedAt ? `laatst gesynchroniseerd ${status.lastSyncedAt.toLocaleTimeString('nl-NL')}` : 'nog niet gesynchroniseerd deze sessie') : '';
    const knoppen = configured ? `
          <button class="btn btn--ghost btn--small" data-action="git-pull" ${busy ? 'disabled' : ''}>${busy ? 'Bezig…' : 'Ophalen van team'}</button>
          <button class="btn btn--small" data-action="git-push" ${busy ? 'disabled' : ''}>${busy ? 'Bezig…' : 'Delen met team'}</button>` : '';
    return `
      <div class="team-status team-status--${t.key}">
        <details class="team-status__menu">
          <summary class="team-chip" aria-label="${H.escapeHtml(wie)}Team: ${H.escapeHtml(t.text)}" title="${H.escapeHtml(wie)}Team: ${H.escapeHtml(t.text)}">
            <span class="team-chip__sym" aria-hidden="true">${H.icon(t.icon)}</span>
            ${me ? `<span class="team-chip__who">${H.escapeHtml(me.name)}</span>` : ''}
            <span class="team-chip__text">${H.escapeHtml(t.text)}</span>
            ${repo ? `<span class="team-chip__repo">${repo}</span>` : ''}
          </summary>
          <div class="team-status__panel" role="group" aria-label="Team en opslag">
            ${configured ? `
            <p><strong>${repo}</strong> <span class="muted">(${H.escapeHtml(cfg.branch)})</span></p>
            <p class="muted">${H.escapeHtml(syncLabel)}${identity ? ` · delen gebeurt op naam van ${H.escapeHtml(identity.name)}` : ''}</p>
            ${status.remoteNewer ? '<p><strong>Het team heeft iets nieuws gedeeld.</strong> Kies <em>Ophalen van team</em> als je klaar bent; botst iets, dan kies je per onderdeel.</p>' : ''}
            ${state.hasUnsharedChanges && state.hasUnsharedChanges() ? '<p><strong class="git-unshared">niet gedeelde wijzigingen</strong></p>' : ''}
            ${status.lastError ? `<p class="team-status__error">Fout bij de laatste poging: ${H.escapeHtml(H.gitErrorMessage(status.lastError, status.lastErrorDetail))}</p>` : ''}` : '<p>Dit bord staat alleen in deze browser. Verbind met de data-repo van het team om samen te werken.</p>'}
            <p class="muted">${renderSaveIndicator(state)}</p>
            <p>${me ? `Jij bent <strong>${H.escapeHtml(me.name)}</strong>${me.source === 'github' ? ' (via je GitHub-login)' : ''}.` : 'Je hebt nog niet gekozen wie je bent.'} <button type="button" class="doc-link" data-action="open-settings" data-section="team">${me ? 'Wijzigen' : 'Kiezen'}</button></p>
            <div class="team-status__buttons">
              ${knoppen}
              <button class="btn ${configured ? 'btn--ghost' : ''} btn--small" data-action="git-configure">${configured ? 'Verbinding wijzigen' : 'Verbinden met team'}</button>
            </div>
          </div>
        </details>
        ${configured ? `<span class="team-status__quick">
          <button class="topbar-btn topbar-btn--icon" data-action="git-pull" ${busy ? 'disabled' : ''} aria-label="Ophalen van team" title="Ophalen van team: de laatste versie van het team binnenhalen">${ICONS.pull}</button>
          <button class="topbar-btn topbar-btn--icon${t.key === 'unshared' ? ' topbar-btn--strong' : ''}" data-action="git-push" ${busy ? 'disabled' : ''} aria-label="Delen met team${t.key === 'unshared' ? ' (er zijn niet gedeelde wijzigingen)' : ''}" title="Delen met team: jouw wijzigingen naar het team">${ICONS.push}</button>
        </span>` : ''}
        <span class="sr-only git-notice" role="status">${status.notice ? H.escapeHtml(status.notice) : ''}</span>
      </div>`;
  }

  // Waar de data vandaan komt en wanneer die lokaal is opgeslagen; staat in de kop.
  function renderSaveIndicator(state) {
    const saved = state.getLastSavedAt();
    const source = state.getDatasetSource();
    const sourceLabel = (SOURCE_LABELS[source.kind] || SOURCE_LABELS.seed)(source.detail);
    const savedLabel = saved ? `laatst lokaal opgeslagen ${saved.toLocaleTimeString('nl-NL')}` : 'nog niet lokaal opgeslagen';
    const fullExplanation = `Bron: ${sourceLabel}. ${savedLabel}. Wijzigingen worden automatisch lokaal in deze browser bewaard (niet gedeeld met anderen) totdat je bewust exporteert of deelt.`;
    return `
      <span class="save-indicator" title="${H.escapeHtml(fullExplanation)}">
        <span class="save-indicator__dot"></span>${sourceLabel} · ${savedLabel}
      </span>`;
  }

  // Er staat een nieuwere versie van de app online (js/update-check.js).
  function renderUpdateNotice() {
    const v = typeof ObeyaUpdate !== 'undefined' ? ObeyaUpdate.available() : null;
    if (!v) return '';
    return `
      <div class="callout callout--update" role="status">
        <span>Er is een nieuwe versie van de app (${H.escapeHtml(v)}).</span>
        <button type="button" class="btn btn--small" data-action="reload-app">Verversen</button>
      </div>`;
  }

  // Meldingen die om een handeling vragen, boven de bediening.
  function renderNotices(state) {
    return `${renderUpdateNotice()}${renderVersionNotice(state)}${renderStaleTabNotice(state)}${renderDemoMixNotice(state)}`;
  }

  // Naast de tabbladen: wat je in een sessie met één klik nodig hebt
  // (weergave, beoordelen, ongedaan maken, kamermodus). Team, afdrukken en
  // instellingen staan in de hoofdbalk erboven.
  function renderToolbar(state) {
    return `
      <div class="toolbar">
        <div class="toolbar__group" role="group" aria-label="Weergave en sessie">
          ${['board', 'list'].includes(state.getView ? state.getView() : 'board') ? renderZoomToggle(state.getZoomLevel()) : ''}
          <button class="btn btn--primary btn--small" data-action="new-item" title="Een doel, meetbaar resultaat, project of actie toevoegen; je kiest zelf waar het onder komt">+ Toevoegen</button>
          <button class="btn btn--ghost btn--small" data-action="open-review" title="Eén voor één langs wat nog geen oordeel, &quot;Klaar als&quot; of duidelijke eigenaar heeft, of te laat is">${state.getReview && state.getReview() ? 'Verder met beoordelen' : 'Beoordelingsronde'}</button>
          ${state.canUndo() ? `<button class="btn btn--ghost btn--small" data-action="undo" title="Ongedaan maken: ${H.escapeHtml(state.getUndoLabel())}. Werkt ook met Ctrl/Cmd+Z." aria-label="Ongedaan maken: ${H.escapeHtml(state.getUndoLabel())}">${H.icon('undo-2', { size: 20 })}</button>` : ''}
          ${(() => { const aan = !!(state.isPresentationMode && state.isPresentationMode()); return `<button class="btn btn--small" data-action="toggle-presentation" aria-pressed="${aan}" title="${aan ? 'Terug naar de gewone weergave (ook met Escape)' : 'Vergrote weergave zonder bediening, voor een vergaderscherm'}">${aan ? 'Kamer-modus uit' : 'Kamer-modus'}</button>`; })()}
        </div>

        <input type="file" id="import-file" accept="application/json" hidden>
      </div>`;
  }

  // De actieve filters van een weergave in woorden, voor de feedback (idee 100).
  function activeFilterLabels(dataset, filters, view, opts) {
    const toon = filtersForView(view, opts);
    const labels = activeFilterChips(dataset, filters, toon).map(([, label]) => label);
    if (toon.has('search') && filters.search) labels.push(`Zoeken: ${filters.search}`);
    return labels;
  }

  return { activeFilterLabels, renderHeader, renderMenuSheet, renderTabs, renderFilterBar, renderToolbar, renderNotices, renderVersionNotice, filtersForView, viewLabel };
})();
